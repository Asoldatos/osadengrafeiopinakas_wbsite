'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/clientUpload';
import { GiftCard, GiftBox, Confetti, Sparkles } from './Visuals';
import { fmtPhone, money0 } from '@/lib/giveaway.mjs';

const STEPS = [['choose', 'Επιλογή'], ['review1', '1ος έλεγχος'], ['contact', 'Στοιχεία'], ['review2', 'Τελικός έλεγχος'], ['done', 'Έτοιμο']];

/** Η προσωπική σελίδα του νικητή: διαλέγει δωροκάρτα, ελέγχει ΔΥΟ φορές σαν «πληρωμή» 0,00 €, δίνει στοιχεία επικοινωνίας. */
export default function GiveawayClaim({ token }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const [cat, setCat] = useState('games'), [pick, setPick] = useState(null);
  const [f, setF] = useState({ name: '', email: '', phone: '', guardian: '', mailCheck: '', callOk: false }), [fieldErr, setFieldErr] = useState('');
  const [typed, setTyped] = useState(''), [sure, setSure] = useState(false), [mailInfo, setMailInfo] = useState(null);
  const top = useRef(null);

  const load = () => api(`/api/giveaway/claim?t=${encodeURIComponent(token)}`).then((x) => { setD(x); if (x.choice) { setPick(x.choice.id); setCat(x.choice.cat); } if (x.contact) setF((o) => ({ ...o, ...x.contact, phone: x.contact.phone || o.phone })); if (x.mailCheck) setF((o) => ({ ...o, mailCheck: x.mailCheck })); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (a, extra = {}, scroll = true) => {
    setBusy(true); setMsg(''); setFieldErr('');
    try { const x = await api('/api/giveaway/claim', { method: 'POST', body: { t: token, a, ...extra } }); setD(x); if (scroll) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return x; }
    catch (e) { setMsg(e.message); setFieldErr(e.data?.field || ''); if (e.data?.step) setD(e.data); return null; }
    finally { setBusy(false); }
  };

  if (err) return <div className="gw gw-s-festive gw-page"><div className="gw-wrap"><div className="gw-panel gw-center"><h1 className="gw-h">Ο σύνδεσμος δεν άνοιξε</h1><p>{err}</p><p className="gw-muted">Αν νομίζεις ότι είναι λάθος, γράψε μας από τη σελίδα Επικοινωνία.</p></div></div></div>;
  if (!d) return <div className="gw gw-s-festive gw-page"><div className="gw-wrap gw-center"><GiftBox size={110} /><p className="gw-muted">Φόρτωση του δώρου σου…</p></div></div>;

  const g = d.giveaway, cards = d.cards, chosen = cards.find((c) => c.id === (d.choice?.id || pick)), stepI = STEPS.findIndex(([k]) => k === d.step);
  const phone = fmtPhone(d.phone), value = d.value;
  const sumRow = (l, v, cls = '') => <div className={`gw-row ${cls}`}><span>{l}</span><b>{v}</b></div>;
  const Checkout = ({ final }) => (
    <div className="gw-checkout">
      <div className="gw-line"><GiftCard card={chosen} value={value} small tilt={false} /><div><b className="gw-item">Δωροκάρτα {chosen?.name}</b><span className="gw-muted">{d.categories[chosen?.cat]?.short} · Ποσότητα 1</span><span className="gw-muted">{chosen?.note}</span></div><b className="gw-price">{value}</b></div>
      {sumRow('Αξία δωροκάρτας', value)}{sumRow('Δώρο giveaway', `− ${value}`, 'gw-disc')}
      <div className="gw-total"><span>Πληρώνεις</span><b>{money0}</b></div>
      {final && d.contact && <div className="gw-who"><h3>Θα επικοινωνήσουμε μαζί σου</h3>{sumRow('Όνομα', d.contact.name)}{sumRow('Email', d.contact.email)}{sumRow('Τηλέφωνο', d.contact.phone)}{d.contact.guardian && sumRow('Γονέας/κηδεμόνας', d.contact.guardian)}</div>}
      <p className="gw-fine">Δεν χρειάζεται κάρτα, κωδικός ή χρήματα. Κανείς από εμάς δεν θα σου ζητήσει ποτέ τέτοια στοιχεία.</p>
    </div>
  );

  return (
    <div className={`gw gw-s-${g.style || 'festive'} gw-page`} style={g.accent ? { '--gacc': g.accent } : undefined}>
      <Sparkles /><Confetti run={d.step === 'done'} />
      {d.test && <div className="gw-testbar" role="status"><b>ΔΟΚΙΜΗ</b> Δοκιμαστική σελίδα νικητή για τη σύνταξη: λειτουργεί κανονικά, αλλά τίποτα δεν παραγγέλνεται και δεν ειδοποιείται κανείς.</div>}
      <div className="gw-wrap" ref={top}>
        <header className="gw-hero">
          <GiftBox open={d.step === 'done'} size={130} />
          <div className="gw-hero-t"><p className="gw-kicker">{g.title}</p><h1 className="gw-h">{d.headline || `Συγχαρητήρια, ${d.winner}!`}</h1>
            <p className="gw-lede">{d.message || <>Κέρδισες <b>{g.prize}</b>! Διάλεξε τη δωροκάρτα που θέλεις και θα σου την πάρουμε εμείς.</>}</p></div>
        </header>
        <ol className="gw-steps" aria-label="Βήματα">{STEPS.map(([k, l], i) => <li key={k} className={i < stepI || d.step === 'done' ? 'done' : i === stepI ? 'now' : ''} aria-current={i === stepI ? 'step' : undefined}><span>{i < stepI || d.step === 'done' ? '✓' : i + 1}</span>{l}</li>)}</ol>
        {msg && <p className="gw-err" role="alert">{msg}</p>}

        {d.step === 'choose' && <section className="gw-panel gw-anim" key="choose">
          <h2 className="gw-h2">Ποια δωροκάρτα θέλεις;</h2><p className="gw-muted">Διάλεξε <b>μία</b>. Μετά θα την ελέγξεις δύο φορές πριν την επιβεβαιώσεις.</p>
          <div className="gw-tabs" role="tablist">{Object.entries(d.categories).map(([k, c]) => <button key={k} type="button" role="tab" aria-selected={cat === k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{c.label}</button>)}</div>
          <p className="gw-muted gw-cblurb">{d.categories[cat]?.blurb}</p>
          <div className="gw-grid" role="radiogroup" aria-label={d.categories[cat]?.label}>
            {cards.filter((c) => c.cat === cat).map((c) => <GiftCard key={c.id} as="button" type="button" role="radio" aria-checked={pick === c.id} aria-label={`Δωροκάρτα ${c.name}`} card={c} value={value} selected={pick === c.id} onClick={() => setPick(c.id)} />)}
          </div>
          <div className="gw-bar"><span>{chosen && pick ? <>Επέλεξες: <b>{chosen.name}</b></> : 'Δεν έχεις διαλέξει ακόμα'}</span><button type="button" className="gw-btn" disabled={!pick || busy} onClick={() => act('choose', { card: pick })}>Συνέχεια</button></div>
        </section>}

        {d.step === 'review1' && chosen && <section className="gw-panel gw-anim" key="r1">
          <p className="gw-badge">Έλεγχος 1 από 2</p><h2 className="gw-h2">Είναι αυτή η δωροκάρτα που θέλεις;</h2>
          <Checkout />
          <div className="gw-actions"><button type="button" className="gw-btn ghost" disabled={busy} onClick={() => act('back')}>Αλλαγή επιλογής</button><button type="button" className="gw-btn" disabled={busy} onClick={() => act('review1')}>Ναι, αυτή θέλω</button></div>
        </section>}

        {d.step === 'contact' && <section className="gw-panel gw-anim" key="contact">
          <h2 className="gw-h2">Πώς θα σε βρούμε;</h2><p className="gw-muted">Θα επικοινωνήσουμε μαζί σου <b>και με τηλέφωνο και με email</b> για να σου δώσουμε τη δωροκάρτα.</p>
          <div className="gw-form">
            <label className={fieldErr === 'name' ? 'bad' : ''}>Ονοματεπώνυμο<input value={f.name} autoComplete="name" onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="π.χ. Μαρία Παπαδοπούλου" /></label>
            <label className={fieldErr === 'phone' ? 'bad' : ''}>Κινητό τηλέφωνο<input value={f.phone} inputMode="tel" autoComplete="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="69xxxxxxxx" /></label>
            <label className={fieldErr === 'email' ? 'bad' : ''}>Email<input value={f.email} type="email" autoComplete="email" onChange={(e) => { setF({ ...f, email: e.target.value, mailCheck: '' }); setMailInfo(null); }} placeholder="το-email-σου@…" /></label>
            <label><span>Όνομα γονέα/κηδεμόνα <small>(αν είσαι κάτω από 18)</small></span><input value={f.guardian} onChange={(e) => setF({ ...f, guardian: e.target.value })} /></label>
          </div>
          <div className={`gw-check${fieldErr === 'mail' ? ' bad' : ''}`}>
            <h3>1. Έλεγχος email</h3>
            <p>Θα σου γράψουμε από το <b className="gw-addr">{d.email}</b>. Στείλε ένα δοκιμαστικό και δες αν φτάνει στα <b>Εισερχόμενα</b> ή στα <b>Ανεπιθύμητα (Spam)</b>.</p>
            <button type="button" className="gw-btn sm" disabled={busy || !f.email} onClick={async () => { const x = await act('testmail', { email: f.email }, false); if (x) setMailInfo(x.sent ? 'sent' : x.configured === false ? 'off' : 'fail'); }}>{mailInfo ? 'Στείλε ξανά' : 'Στείλε μου δοκιμαστικό email'}</button>
            {mailInfo === 'sent' && <p className="gw-ok">Στάλθηκε στο {f.email}. Άνοιξε το email σου (και τον φάκελο Ανεπιθύμητα).</p>}
            {mailInfo === 'off' && <p className="gw-warn">Η αποστολή email δεν είναι ενεργή αυτή τη στιγμή. Πρόσθεσε το {d.email} στις επαφές σου για να μη χαθεί το μήνυμά μας.</p>}
            {mailInfo === 'fail' && <p className="gw-warn">Δεν στάλθηκε. Έλεγξε ότι το email είναι σωστό και δοκίμασε ξανά.</p>}
            <div className="gw-radios" role="radiogroup" aria-label="Πού βρήκες το δοκιμαστικό email;">
              {[['inbox', 'Το βρήκα στα Εισερχόμενα'], ['spam', 'Ήταν στα Ανεπιθύμητα (Spam)'], ['none', 'Δεν ήρθε']].map(([k, l]) => <label key={k} className={f.mailCheck === k ? 'on' : ''}><input type="radio" name="mc" checked={f.mailCheck === k} onChange={() => setF({ ...f, mailCheck: k })} />{l}</label>)}
            </div>
            {f.mailCheck === 'spam' && <p className="gw-tip">Πάτα «Δεν είναι ανεπιθύμητο» (Not spam) πάνω στο email και πρόσθεσε το {d.email} στις επαφές σου. Έτσι το επόμενο μήνυμά μας θα έρθει στα Εισερχόμενα.</p>}
            {f.mailCheck === 'none' && <p className="gw-tip">Περίμενε ένα λεπτό και κοίταξε και στα Ανεπιθύμητα, στις Προωθήσεις ή στα Κοινωνικά δίκτυα. Έλεγξε ότι το email είναι σωστό και πάτα «Στείλε ξανά».</p>}
          </div>
          <div className={`gw-check${fieldErr === 'call' ? ' bad' : ''}`}>
            <h3>2. Τηλεφωνική κλήση</h3>
            <p>Θα σε καλέσουμε από το <b className="gw-addr">{phone}</b>. Αποθήκευσέ το στις επαφές σου (π.χ. «Εφημερίδα σχολείου»), για να το αναγνωρίσεις.</p>
            <button type="button" className="gw-btn sm ghost" onClick={() => { try { navigator.clipboard.writeText(d.phone); setMsg(''); } catch {} }}>Αντιγραφή αριθμού</button>
            <label className="gw-tick"><input type="checkbox" checked={f.callOk} onChange={(e) => setF({ ...f, callOk: e.target.checked })} />Θα απαντήσω όταν με καλέσει το {phone}.</label>
          </div>
          <div className="gw-actions"><button type="button" className="gw-btn ghost" disabled={busy} onClick={() => act('back')}>Πίσω</button>
            <button type="button" className="gw-btn" disabled={busy || f.mailCheck === 'none'} onClick={() => act('contact', f)}>Συνέχεια στον τελικό έλεγχο</button></div>
        </section>}

        {d.step === 'review2' && chosen && <section className="gw-panel gw-anim" key="r2">
          <p className="gw-badge">Έλεγχος 2 από 2 · Τελευταίος</p><h2 className="gw-h2">Τελικός έλεγχος: είσαι σίγουρος/η;</h2>
          <p className="gw-muted">Μετά την επιβεβαίωση <b>δεν αλλάζει</b>: η σύνταξη θα αγοράσει ακριβώς αυτή τη δωροκάρτα.</p>
          <Checkout final />
          <div className={`gw-confirm${fieldErr === 'typed' ? ' bad' : ''}`}>
            <label><span>Γράψε <b>«{chosen.name}»</b> για επιβεβαίωση</span><input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={chosen.name} autoComplete="off" /></label>
            <label className="gw-tick"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />Είμαι σίγουρος/η ότι θέλω τη δωροκάρτα <b>{chosen.name}</b> ({value}).</label>
          </div>
          <div className="gw-actions"><button type="button" className="gw-btn ghost" disabled={busy} onClick={() => act('back')}>Πίσω στα στοιχεία</button>
            <HoldButton disabled={busy || !sure || typed.trim().toLowerCase() !== chosen.name.toLowerCase()} onDone={() => act('confirm', { sure, typed })}>Κράτα πατημένο για επιβεβαίωση</HoldButton></div>
        </section>}

        {d.step === 'done' && chosen && <section className="gw-panel gw-anim gw-done" key="done">
          <h2 className="gw-h2">Έγινε! Η δωροκάρτα σου είναι καθ’ οδόν.</h2>
          <div className="gw-done-card"><GiftCard card={chosen} value={value} /></div>
          <ol className="gw-next">
            <li><b>Η σύνταξη την αγοράζει</b><span>Παραγγέλνουμε τη δωροκάρτα {chosen.name} ({value}).</span></li>
            <li><b>Σε παίρνουμε τηλέφωνο</b><span>από το <b>{phone}</b> στο {d.contact?.phone}.</span></li>
            <li><b>Σου στέλνουμε email</b><span>από το <b>{d.email}</b> στο {d.contact?.email}. Κοίτα και στα Ανεπιθύμητα.</span></li>
          </ol>
          <p className="gw-fine">Κόστος για σένα: {money0}. {d.status === 'ordered' ? 'Η δωροκάρτα έχει παραγγελθεί.' : d.status === 'delivered' ? 'Η δωροκάρτα έχει παραδοθεί. Καλή διασκέδαση!' : ''}</p>
        </section>}
      </div>
    </div>
  );
}

/** Κουμπί «κράτα πατημένο» (1,2″): αποτρέπει την κατά λάθος επιβεβαίωση. Λειτουργεί με ποντίκι, αφή και πληκτρολόγιο (Space/Enter). */
function HoldButton({ children, onDone, disabled }) {
  const [p, setP] = useState(0); const t = useRef(null), start = useRef(0);
  const begin = () => { if (disabled || t.current) return; start.current = performance.now(); const step = () => { const v = Math.min(1, (performance.now() - start.current) / 1200); setP(v); if (v >= 1) { stop(); onDone(); } else t.current = requestAnimationFrame(step); }; t.current = requestAnimationFrame(step); };
  const stop = () => { cancelAnimationFrame(t.current); t.current = null; setP(0); };
  return <button type="button" className="gw-btn gw-hold" disabled={disabled} style={{ '--p': p }}
    onPointerDown={begin} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin(); } }} onKeyUp={stop}
    onContextMenu={(e) => e.preventDefault()}><span className="gw-hold-fill" aria-hidden="true" /><span className="gw-hold-t">{p > 0 ? 'Κράτα…' : children}</span></button>;
}
