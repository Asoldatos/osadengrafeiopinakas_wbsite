'use client';
import { useState } from 'react';
import Link from 'next/link';
import Mascot from '../Mascot';
import { api } from '@/lib/clientUpload';
import { TICKET_KINDS } from '@/lib/community.mjs';
import GiveawayCard from '../giveaway/GiveawayCard';
import { markSent } from '../giveaway/Promo';

/** Φόρμα επικοινωνίας → αίτημα (ticket) με αριθμό και σύνδεσμο παρακολούθησης. */
export default function ContactForm({ student, initialKind = 'idea', giveaway = null, testGiveawayId = 0 }) {
  const KINDS = Object.entries(TICKET_KINDS).filter(([k]) => k !== 'giveaway' || giveaway);
  const [f, setF] = useState({ kind: KINDS.some(([k]) => k === initialKind) ? initialKind : 'idea', name: student?.nickname || '', email: '', subject: '', message: '', consent: false, website: '', answers: [], terms: false });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const send = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      // προεπισκόπηση της σύνταξης: η συμμετοχή γίνεται ΔΟΚΙΜΑΣΤΙΚΗ (δεν μετράει, δεν στέλνει email, δεν ανοίγει αίτημα)
      if (testGiveawayId && f.kind === 'giveaway') {
        if (!f.terms) throw new Error('Για να πάρεις μέρος, αποδέξου τους Όρους και Προϋποθέσεις του διαγωνισμού.');
        const r = await api(`/api/admin/giveaways/${testGiveawayId}`, { method: 'POST', body: { a: 'test_entry', name: f.name, email: f.email, answers: f.answers } });
        setDone({ ok: true, ref: 'ΔΟΚΙΜΗ', giveaway: true, test: true, correct: r.correct });
      } else {
        const r = await api('/api/contact', { method: 'POST', body: f });
        if (r?.giveaway && giveaway?.id) markSent(giveaway.id);   // η καμπάνια σταματά να του ζητά συμμετοχή
        setDone(r);
      }
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (done) return (
    <div className="cf-done card" role="status"><Mascot mood="celebrate" size={130} />
      {done.giveaway ? <div>{done.test && <p className="gw-testnote"><b>ΔΟΚΙΜΗ:</b> οι λέξεις ήταν {done.correct === true ? 'ΣΩΣΤΕΣ' : done.correct === false ? 'ΛΑΘΟΣ' : 'αδύνατο να ελεγχθούν (δεν έχουν οριστεί οι σωστές)'}. Ο μαθητής δεν το βλέπει αυτό.</p>}<h2 className="h3">Η συμμετοχή σου καταχωρίστηκε!</h2><p>Η συμμετοχή σου καταχωρίστηκε (#{done.ref}) με ώρα {new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}. Ο νικητής και το δώρο αποκαλύπτονται ζωντανά στο YouTube. Αν κερδίσεις, θα σου γράψουμε από το <b>{giveaway?.email || 'contact@osaden.gr'}</b>: κοίτα και στα <b>Ανεπιθύμητα (Spam)</b>.</p>
        <div className="btns">{done.link && <Link className="btn btn-primary sm" href={done.link}>Η συζήτησή σου με τη σύνταξη</Link>}</div></div> :
      <div><h2 className="h3">Το μήνυμά σου στάλθηκε</h2><p>Ο αριθμός του αιτήματός σου είναι <b>#{done.ref}</b>. Σου στείλαμε email με έναν σύνδεσμο για να βλέπεις τις απαντήσεις μας.</p>
        <div className="btns">{done.link && <Link className="btn btn-primary sm" href={done.link}>Δες το αίτημα</Link>}<button type="button" className="btn btn-ghost sm" onClick={() => { setDone(null); setF((x) => ({ ...x, subject: '', message: '', answers: [] })); }}>Νέο μήνυμα</button></div></div>}
    </div>);
  const hint = { idea: 'Ποιο θέμα θα ήθελες να διαβάσεις στην εφημερίδα; Πες μας τι, γιατί και πού να ψάξουμε!', article: 'Γράψε μας για τι θέλεις να γράψεις και από ποια τάξη είσαι. Θα σε βοηθήσουμε σε όλα τα βήματα!', question: 'Ρώτα μας ό,τι θέλεις για την εφημερίδα ή τον ιστότοπο.', bug: 'Τι δεν δουλεύει; Σε ποια σελίδα και από ποια συσκευή (κινητό/υπολογιστής);', other: 'Γράψε μας ελεύθερα.' }[f.kind];
  return (
    <form className="cf card" onSubmit={send} noValidate>
      <fieldset className="cf-kinds"><legend className="fld-l">Τι θέλεις να μας πεις;</legend>
        {KINDS.map(([k, l]) => <label key={k} className={`cf-kind${f.kind === k ? ' on' : ''}`}><input type="radio" name="kind" value={k} checked={f.kind === k} onChange={set('kind')} />{l}</label>)}</fieldset>
      {f.kind === 'giveaway' && giveaway ? <GiveawayCard g={giveaway} compact /> : <p className="cf-hint">{hint}</p>}
      {f.kind === 'giveaway' && giveaway && <fieldset className="cf-words"><legend className="fld-l">Οι κρυμμένες λέξεις: γράψε όσες βρήκες *</legend>
        <p className="cf-wnote">Δεν τις βρήκες όλες; Στείλε όσες έχεις! Αν δεν τις βρει κανείς όλες, γίνεται κλήρωση ανάμεσα σε όλες τις συμμετοχές.</p>
        <div className="cf-wgrid">{Array.from({ length: Math.max(1, giveaway.words || 1) }, (_, i) => <input key={i} aria-label={`Λέξη ${i + 1}`} placeholder={`Λέξη ${i + 1}`} value={f.answers[i] || ''} maxLength={60} autoComplete="off" spellCheck={false}
          onChange={(e) => setF((x) => { const a = [...x.answers]; a[i] = e.target.value; return { ...x, answers: a }; })} />)}</div>
        {!giveaway.words && <small className="muted">Αν βρήκες περισσότερες, γράψ’ τες όλες στο μήνυμα.</small>}</fieldset>}
      <div className="cf-row">
        <div className="fld"><label htmlFor="cf-n">Όνομα <small>(προαιρετικό)</small></label><input id="cf-n" value={f.name} onChange={set('name')} maxLength={80} autoComplete="name" /></div>
        {student ? <div className="fld"><label>Email</label><p className="cf-me">Θα απαντήσουμε στο email του λογαριασμού σου.</p></div>
          : <div className="fld"><label htmlFor="cf-e">Email *</label><input id="cf-e" type="email" required value={f.email} onChange={set('email')} maxLength={254} autoComplete="email" /></div>}
      </div>
      {f.kind !== 'giveaway' && <div className="fld"><label htmlFor="cf-s">Θέμα *</label><input id="cf-s" required value={f.subject} onChange={set('subject')} maxLength={140} /></div>}
      <div className="fld"><label htmlFor="cf-m">{f.kind === 'giveaway' ? <>Μήνυμα <small>(προαιρετικό)</small></> : 'Μήνυμα *'}</label><textarea id="cf-m" required={f.kind !== 'giveaway'} rows={f.kind === 'giveaway' ? 3 : 7} value={f.message} onChange={set('message')} maxLength={4000} /><small className="muted">{f.message.length}/4000</small></div>
      <div className="hp" aria-hidden="true"><label htmlFor="cf-w">Ιστότοπος</label><input id="cf-w" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></div>
      <label className="chk"><input type="checkbox" checked={f.consent} onChange={set('consent')} /> Συμφωνώ να κρατηθεί το email μου μόνο για να μου απαντήσετε.</label>
      {f.kind === 'giveaway' && giveaway && <label className="chk"><input type="checkbox" checked={f.terms} onChange={set('terms')} /><span>Διάβασα και αποδέχομαι τους <a href="/giveaway/terms" target="_blank" rel="noopener">Όρους και Προϋποθέσεις</a> του διαγωνισμού. Αν είμαι κάτω από 18, το γνωρίζει ο γονέας ή κηδεμόνας μου.</span></label>}
      {f.kind === 'giveaway' && giveaway && <p className="gw-mailnote">Αν κερδίσεις, θα σου γράψουμε από το <b>{giveaway.email}</b>. Πρόσθεσέ το στις επαφές σου και κοίτα και στα <b>Ανεπιθύμητα (Spam)</b>.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Αποστολή…' : f.kind === 'giveaway' ? 'Στείλε τις λέξεις' : 'Αποστολή μηνύματος'}</button>
    </form>
  );
}
