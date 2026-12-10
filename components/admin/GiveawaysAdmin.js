'use client';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, toast } from '@/lib/clientUpload';
import { ImageField } from './Fields';
import GiveawayCard from '../giveaway/GiveawayCard';
import { GiftCard } from '../giveaway/Visuals';
import { GW_CARDS, GW_CATEGORIES, GW_STYLES, GW_DEFAULTS, cardsFor, REVEAL_DEFAULT } from '@/lib/giveaway.mjs';
import { defaultTerms } from '@/lib/giveawayTerms.mjs';
import { fmtDate } from '@/lib/util';

const STATUS = { draft: 'Πρόχειρο', open: 'Ανοιχτό (δέχεται συμμετοχές)', closed: 'Κλειστό', drawn: 'Έγινε κλήρωση' };
const CLAIM = { pending: 'Δεν έχει ανοίξει ακόμα', choosing: 'Διαλέγει', confirmed: 'Επιβεβαίωσε την επιλογή', ordered: 'Η δωροκάρτα παραγγέλθηκε', delivered: 'Παραδόθηκε' };
const STEP = { choose: 'Επιλογή κάρτας', review1: '1ος έλεγχος', contact: 'Στοιχεία επικοινωνίας', review2: 'Τελικός έλεγχος', done: 'Ολοκληρώθηκε' };
const toForm = (x) => ({ ...x, ends_at: local(x.ends_at), config: { ...x.config, reveal_at: local(x.config?.reveal_at || REVEAL_DEFAULT), words: { count: x.config?.words?.count || 0, answers: (x.config?.words?.answers || []).join('\n') } } });
const iso = (v) => (v ? new Date(v).toISOString() : null);
const local = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '');

/** Giveaways: ρυθμίσεις με ζωντανή προεπισκόπηση, κάρτες, συμμετοχές, κλήρωση, σελίδα νικητή και παράδοση. */
export default function GiveawaysAdmin() {
  const sp = useSearchParams();
  const [list, setList] = useState(null), [id, setId] = useState(+sp.get('id') || 0), [d, setD] = useState(null), [g, setG] = useState(null), [tab, setTab] = useState('setup'), [busy, setBusy] = useState(false);
  const [drawn, setDrawn] = useState(null), [rolling, setRolling] = useState(''), [w, setW] = useState({ winner_name: '', winner_email: '', headline: '', message: '', value: '', send: true }), [link, setLink] = useState('');
  const loadList = useCallback(() => api('/api/admin/giveaways').then(setList).catch((e) => toast(e.message, 'oops')), []);
  const load = useCallback((x = id) => { if (!x) return; api(`/api/admin/giveaways/${x}`).then((r) => { setD(r); setG(toForm(r.giveaway)); }).catch((e) => toast(e.message, 'oops')); }, [id]);
  useEffect(() => { loadList(); }, [loadList]);
  useEffect(() => { setLink(''); setDrawn(null); load(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async () => { try { const r = await api('/api/admin/giveaways', { method: 'POST', body: { ...GW_DEFAULTS } }); await loadList(); setId(r.id); setTab('setup'); } catch (e) { toast(e.message, 'oops'); } };
  const save = async (patch = {}) => { setBusy(true); try { const m = { ...g, ...patch }; const body = { ...m, ends_at: iso(m.ends_at), config: { ...m.config, reveal_at: iso(m.config.reveal_at) } }; const r = await api(`/api/admin/giveaways/${id}`, { method: 'PUT', body }); setD(r); setG(toForm(r.giveaway)); loadList(); toast('Αποθηκεύτηκε.'); } catch (e) { toast(e.message, 'oops'); } setBusy(false); };
  const act = async (a, extra = {}) => { setBusy(true); try { const r = await api(`/api/admin/giveaways/${id}`, { method: 'POST', body: { a, ...extra } }); if (r.giveaway) { setD(r); } if (r.link) setLink(r.link); if (r.mailed) toast('Στάλθηκε email στον νικητή.'); loadList(); return r; } catch (e) { toast(e.message, 'oops'); return null; } finally { setBusy(false); } };
  const del = async () => { if (!window.confirm('Να διαγραφεί οριστικά αυτό το giveaway με τις συμμετοχές του;')) return; await api(`/api/admin/giveaways/${id}`, { method: 'DELETE' }); setId(0); setD(null); loadList(); };
  // κατά τους όρους: ΟΧΙ κλήρωση, η πρώτη πλήρης και σωστή συμμετοχή κατά ώρα
  const draw = async () => { const r = await act('first'); if (!r) return; setDrawn(r.entry); setW((x) => ({ ...x, entry_id: r.entry.id, winner_name: r.entry.name || '', winner_email: r.entry.email })); };
  const setCard = (cid, p) => setG((x) => ({ ...x, config: { ...x.config, cards: { ...(x.config?.cards || {}), [cid]: { ...((x.config?.cards || {})[cid] || {}), ...p } } } }));
  const claim = d?.claims?.[0];
  const preview = g ? { ...g, email: g.config?.email || GW_DEFAULTS.config.email, rules: g.config?.rules || GW_DEFAULTS.config.rules, open: true, revealed: false, reveal_at: iso(g.config?.reveal_at) || REVEAL_DEFAULT, youtube: g.config?.youtube || '', words: Math.max(+g.config?.words?.count || 0, String(g.config?.words?.answers || '').split('\n').filter((x) => x.trim()).length), ends_at: iso(g.ends_at) } : null;
  const cfgSet = (p) => setG((x) => ({ ...x, config: { ...x.config, ...p } }));

  return (
    <div className="gwa">
      <aside className="gwa-list">
        <button type="button" className="btn btn-primary sm" onClick={create}>+ Νέο giveaway</button>
        {list === null ? <p className="muted">Φόρτωση…</p> : !list.length ? <p className="muted">Κανένα giveaway ακόμα.</p> :
          <ul>{list.map((x) => <li key={x.id}><button type="button" className={x.id === id ? 'on' : ''} onClick={() => setId(x.id)}><b>{x.title}</b><small>{STATUS[x.status]} · {x.entries} συμμετοχές{x.claim_status ? ` · ${CLAIM[x.claim_status]}` : ''}</small></button></li>)}</ul>}
      </aside>
      {!g ? <div className="gwa-empty card"><h2>Giveaways</h2><p className="muted">Φτιάξε ένα giveaway: εμφανίζεται στη σελίδα Επικοινωνία, οι αναγνώστες δηλώνουν συμμετοχή, κάνεις κλήρωση και ο νικητής διαλέγει δωροκάρτα στη δική του σελίδα.</p><button type="button" className="btn btn-primary" onClick={create}>Νέο giveaway</button></div> : (
        <div className="gwa-main">
          <div className="gwa-tabs" role="tablist">{[['setup', 'Ρυθμίσεις & εμφάνιση'], ['terms', 'Όροι'], ['cards', 'Δωροκάρτες'], ['entries', `Συμμετοχές (${d?.entries?.length || 0})`], ['winner', 'Νικητής & παράδοση']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

          {tab === 'setup' && <div className="gwa-split">
            <div className="gwa-form card">
              <label className="gwa-vis"><input type="checkbox" checked={g.config?.visible !== false} onChange={(e) => cfgSet({ visible: e.target.checked })} /><span><b>Ορατό στη σελίδα Επικοινωνία</b><small>Αν το κλείσεις, η κάρτα και η επιλογή συμμετοχής εξαφανίζονται αμέσως.</small></span></label>
              <label>Τίτλος<input value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} /></label>
              <label>Υπότιτλος<input value={g.subtitle} onChange={(e) => setG({ ...g, subtitle: e.target.value })} /></label>
              <div className="gwa-2"><label>Έπαθλο (κρυφό μέχρι την αποκάλυψη)<input value={g.prize} onChange={(e) => setG({ ...g, prize: e.target.value })} placeholder="Δωροκάρτα 25 €" /></label><label>Αξία κάρτας<input value={g.value} onChange={(e) => setG({ ...g, value: e.target.value })} placeholder="25 €" /></label></div>
              <label>Περιγραφή<textarea rows={3} value={g.body} onChange={(e) => setG({ ...g, body: e.target.value })} /></label>
              <div className="gwa-2"><label>Αποκάλυψη στο live (YouTube)<input type="datetime-local" value={g.config?.reveal_at || ''} onChange={(e) => cfgSet({ reveal_at: e.target.value })} /><small className="muted">Μέχρι τότε το δώρο μένει μυστικό. Αν αλλάξει, ενημέρωσε με το ενημερωτικό.</small></label>
                <label>Κανάλι ή live στο YouTube<input value={g.config?.youtube || ''} onChange={(e) => cfgSet({ youtube: e.target.value })} placeholder="https://www.youtube.com/@…" /></label></div>
              <div className="gwa-2"><label>Πόσες κρυμμένες λέξεις<input type="number" min="0" max="30" value={g.config?.words?.count || 0} onChange={(e) => cfgSet({ words: { ...g.config.words, count: e.target.value } })} /></label>
                <label>Σωστές λέξεις (μία ανά γραμμή, μυστικές)<textarea rows={3} value={g.config?.words?.answers || ''} onChange={(e) => cfgSet({ words: { ...g.config.words, answers: e.target.value } })} placeholder={'π.χ.\nχιόνι\nκιμωλία'} /><small className="muted">Για αυτόματο έλεγχο. Δεν φαίνονται πουθενά δημόσια· τόνοι και κεφαλαία δεν μετράνε.</small></label></div>
              <div className="gwa-2"><label>Λήξη συμμετοχών<input type="datetime-local" value={g.ends_at || ''} onChange={(e) => setG({ ...g, ends_at: e.target.value })} /></label>
                <label>Κατάσταση<select value={g.status} onChange={(e) => setG({ ...g, status: e.target.value })}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
              <fieldset className="gwa-styles"><legend>Στυλ</legend>{Object.entries(GW_STYLES).map(([k, s]) => <button key={k} type="button" className={`gw gw-s-${k} gwa-sty${g.style === k ? ' on' : ''}`} onClick={() => setG({ ...g, style: k })} aria-pressed={g.style === k}><b>{s.label}</b><small>{s.desc}</small></button>)}</fieldset>
              <div className="gwa-2"><label>Χρώμα έμφασης (προαιρετικό)<span className="gwa-color"><input type="color" value={g.accent || '#FFC21F'} onChange={(e) => setG({ ...g, accent: e.target.value })} />{g.accent && <button type="button" className="btn btn-ghost sm" onClick={() => setG({ ...g, accent: '' })}>Του στυλ</button>}</span></label>
                <div><span className="fld-l">Εικόνα φόντου (προαιρετική)</span><ImageField value={g.cover || ''} onChange={(u) => setG({ ...g, cover: u })} noVideo /></div></div>
              <div className="gwa-2"><label>Email αποστολής<input value={g.config?.email || ''} onChange={(e) => setG({ ...g, config: { ...g.config, email: e.target.value } })} placeholder="contact@osaden.gr" /></label>
                <label>Τηλέφωνο κλήσης (το βλέπει μόνο ο νικητής)<input value={g.config?.phone || ''} onChange={(e) => setG({ ...g, config: { ...g.config, phone: e.target.value } })} placeholder="6946335528" /></label></div>
              <label>Κανόνες<textarea rows={3} value={g.config?.rules || ''} onChange={(e) => setG({ ...g, config: { ...g.config, rules: e.target.value } })} /></label>
              <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => save()}>Αποθήκευση</button>
                {g.status !== 'open' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => save({ status: 'open' })}>Αποθήκευση και άνοιγμα</button>}
                <button type="button" className="btn btn-ghost danger" onClick={del}>Διαγραφή</button></div>
            </div>
            <div className="gwa-prev"><p className="fld-l">Ζωντανή προεπισκόπηση (σελίδα Επικοινωνία)</p>{preview && <GiveawayCard g={preview} />}</div>
          </div>}

          {tab === 'terms' && <div className="card gwa-form">
            <p className="muted">Οι Όροι φαίνονται στη σελίδα <a href="/giveaway/terms" target="_blank" rel="noreferrer">/giveaway/terms</a> και οι συμμετέχοντες τους αποδέχονται πριν στείλουν. Αν το πεδίο μείνει κενό, χρησιμοποιούνται οι προεπιλεγμένοι, με τις ημερομηνίες, την αξία, το email και το κανάλι από τις ρυθμίσεις. Γραμμές που ξεκινούν με «Α. », «Β. »… γίνονται επικεφαλίδες, με «- » κουκκίδες.</p>
            <textarea className="gwa-terms" rows={24} value={g.config?.terms || ''} placeholder={defaultTerms({ reveal: iso(g.config?.reveal_at) || REVEAL_DEFAULT, value: g.value, email: g.config?.email, youtube: g.config?.youtube })} onChange={(e) => cfgSet({ terms: e.target.value })} />
            <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => save()}>Αποθήκευση όρων</button>
              <button type="button" className="btn btn-ghost" onClick={() => cfgSet({ terms: defaultTerms({ reveal: iso(g.config?.reveal_at) || REVEAL_DEFAULT, value: g.value, email: g.config?.email, youtube: g.config?.youtube }) })}>Φόρτωσε τους προεπιλεγμένους για επεξεργασία</button>
              {g.config?.terms && <button type="button" className="btn btn-ghost" onClick={() => cfgSet({ terms: '' })}>Επαναφορά στους προεπιλεγμένους</button>}</div>
          </div>}

          {tab === 'cards' && <div className="card">
            <p className="muted">Ενεργοποίησε ή κρύψε κάρτες, βάλε δική σου εικόνα (π.χ. φωτογραφία της κάρτας), σημείωση και χρώματα. Ο νικητής βλέπει μόνο τις ενεργές.</p>
            {Object.entries(GW_CATEGORIES).map(([cat, c]) => <div key={cat}><h3>{c.label}</h3><div className="gwa-cards">
              {cardsFor(g.config || {}).filter((x) => x.cat === cat).map((x) => { const o = (g.config?.cards || {})[x.id] || {}; return (
                <div key={x.id} className={`gwa-card${x.on ? '' : ' off'}`}>
                  <GiftCard card={x} value={g.value} small />
                  <label className="chk"><input type="checkbox" checked={x.on} onChange={(e) => setCard(x.id, { on: e.target.checked })} /> Εμφανίζεται</label>
                  <label>Σημείωση<input value={o.note || ''} placeholder={GW_CARDS.find((k) => k.id === x.id).note} onChange={(e) => setCard(x.id, { note: e.target.value })} /></label>
                  <div className="gwa-2"><label>Χρώμα 1<input type="color" value={x.c1} onChange={(e) => setCard(x.id, { c1: e.target.value })} /></label><label>Χρώμα 2<input type="color" value={x.c2} onChange={(e) => setCard(x.id, { c2: e.target.value })} /></label></div>
                  <details><summary>Εικόνα κάρτας</summary><ImageField value={o.img || ''} onChange={(u) => setCard(x.id, { img: u })} noVideo /></details>
                </div>); })}
            </div></div>)}
            <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => save()}>Αποθήκευση καρτών</button></div>
          </div>}

          {tab === 'entries' && <div className="card">
            <div className="gwa-draw"><button type="button" className="btn btn-primary" disabled={busy || !d?.entries?.length || !!rolling} onClick={draw}>Βρες την πρώτη σωστή συμμετοχή</button><small className="muted">Χωρίς κλήρωση: κερδίζει η πρώτη πλήρης και σωστή, κατά ώρα καταχώρισης.</small>
              {rolling && <span className="gwa-roll" aria-live="polite">{rolling}</span>}
              {drawn && !rolling && <span className="gwa-won">Πρώτη σωστή συμμετοχή: <b>{drawn.name || drawn.email}</b> ({drawn.email}) <button type="button" className="btn btn-primary sm" onClick={() => { setW((x) => ({ ...x, entry_id: drawn.id, winner_name: drawn.name || '', winner_email: drawn.email, headline: x.headline || `Συγχαρητήρια, ${drawn.name || ''}!` })); setTab('winner'); }}>Ορισμός ως νικητή</button></span>}</div>
            {!d?.entries?.length ? <p className="muted">Καμία συμμετοχή ακόμα. Οι αναγνώστες στέλνουν τις λέξεις από τη σελίδα Επικοινωνία, όσο ο διαγωνισμός είναι «Ανοιχτός» και ορατός.</p> :
              <table className="tbl gwa-etbl"><thead><tr><th>#</th><th>Ώρα καταχώρισης</th><th>Όνομα / Email</th><th>Λέξεις</th><th>Έλεγχος</th><th>Συζήτηση</th><th /></tr></thead><tbody>{d.entries.map((e, i) => { const okE = e.verdict === 'valid' || (e.verdict === 'auto' && e.correct === true); return <tr key={e.id} className={okE ? 'ok' : e.verdict === 'invalid' || e.correct === false ? 'no' : ''}>
                <td>{i + 1}</td><td><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString('el-GR', { timeZone: 'Europe/Athens', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}.{String(new Date(e.created_at).getMilliseconds()).padStart(3, '0')}</time></td>
                <td><b>{e.name || '—'}</b><br /><small>{e.email}</small></td><td>{(e.answers || []).join(' · ') || '—'}</td>
                <td><select value={e.verdict} aria-label="Έλεγχος συμμετοχής" onChange={(ev) => act('verdict', { entry_id: e.id, verdict: ev.target.value })}><option value="auto">{e.correct === true ? 'Αυτόματα: σωστή' : e.correct === false ? 'Αυτόματα: λάθος' : 'Αυτόματα: —'}</option><option value="valid">Έγκυρη (χειροκίνητα)</option><option value="invalid">Άκυρη (αποκλεισμός)</option></select></td>
                <td>{e.ticket_id ? <a href={`/editor-panel/tickets?id=${e.ticket_id}`}>#{e.ticket_id}</a> : '—'}</td>
                <td><button type="button" className="btn btn-ghost sm" onClick={() => { setW((x) => ({ ...x, entry_id: e.id, winner_name: e.name || '', winner_email: e.email, headline: `Συγχαρητήρια, ${e.name || ''}!` })); setTab('winner'); }}>Νικητής</button></td></tr>; })}</tbody></table>}
          </div>}

          {tab === 'winner' && <div className="gwa-split">
            <div className="card gwa-form">
              <h3>{claim ? 'Νέος νικητής (αντικαθιστά τον τωρινό)' : 'Ορισμός νικητή'}</h3>
              <p className="muted">Ένας (1) νικητής. Φτιάχνεται προσωπική σελίδα, όπου διαλέγει δωροκάρτα με δύο ελέγχους.</p>
              <div className="gwa-2"><label>Όνομα<input value={w.winner_name} onChange={(e) => setW({ ...w, winner_name: e.target.value })} /></label><label>Email<input value={w.winner_email} onChange={(e) => setW({ ...w, winner_email: e.target.value })} /></label></div>
              <label>Τίτλος σελίδας<input value={w.headline} onChange={(e) => setW({ ...w, headline: e.target.value })} placeholder={`Συγχαρητήρια, ${w.winner_name || '…'}!`} /></label>
              <label>Προσωπικό μήνυμα<textarea rows={3} value={w.message} onChange={(e) => setW({ ...w, message: e.target.value })} placeholder="π.χ. Κέρδισες στο χριστουγεννιάτικο giveaway μας! Διάλεξε τη δωροκάρτα που σου αρέσει." /></label>
              <label>Αξία<input value={w.value} onChange={(e) => setW({ ...w, value: e.target.value })} placeholder={g.value} /></label>
              <label className="chk"><input type="checkbox" checked={w.send} onChange={(e) => setW({ ...w, send: e.target.checked })} /> Στείλε email στον νικητή με τον σύνδεσμο</label>
              <button type="button" className="btn btn-primary" disabled={busy || w.winner_name.trim().length < 2} onClick={() => { if (!claim || window.confirm('Υπάρχει ήδη νικητής. Να αντικατασταθεί;')) act('winner', w); }}>{claim ? 'Αντικατάσταση νικητή' : 'Ορισμός νικητή'}</button>
              {link && <div className="gwa-link"><span><b>Σύνδεσμος νικητή</b> (φαίνεται μόνο τώρα: αντέγραψέ τον)</span><code>{link}</code><span><button type="button" className="btn btn-ghost sm" onClick={() => { navigator.clipboard?.writeText(link); toast('Αντιγράφηκε.'); }}>Αντιγραφή</button><a className="btn btn-ghost sm" href={link} target="_blank" rel="noreferrer">Άνοιγμα</a></span></div>}
            </div>
            {claim && <div className="card gwa-claim">
              <h3>{claim.winner_name} <small className="muted">{claim.winner_email}</small></h3>
              <ol className="gwa-tl">{Object.entries(STEP).map(([k, l], i) => { const at = Object.keys(STEP).indexOf(claim.step); return <li key={k} className={i < at ? 'done' : i === at ? 'now' : ''}>{l}</li>; })}</ol>
              <p><b>Κατάσταση:</b> {CLAIM[claim.status]}{claim.confirmed_at && ` · ${fmtDate(claim.confirmed_at)}`}</p>
              {claim.choice && <div className="gwa-choice"><GiftCard card={cardsFor(g.config || {}).find((x) => x.id === claim.choice.id) || { ...claim.choice, c1: '#333', c2: '#000' }} value={claim.value} small /><div><b>{claim.choice.name}</b><span>{claim.value}</span></div></div>}
              {claim.contact && <dl className="gwa-dl"><dt>Όνομα</dt><dd>{claim.contact.name}</dd><dt>Τηλέφωνο</dt><dd><a href={`tel:${claim.contact.phone?.replace(/\s/g, '')}`}>{claim.contact.phone}</a></dd><dt>Email</dt><dd>{claim.contact.email}</dd>{claim.contact.guardian && <><dt>Κηδεμόνας</dt><dd>{claim.contact.guardian}</dd></>}<dt>Δοκιμαστικό email</dt><dd>{claim.mail_check === 'inbox' ? 'Ήρθε στα Εισερχόμενα' : claim.mail_check === 'spam' ? 'Ήρθε στα Ανεπιθύμητα: ο νικητής το σημείωσε «όχι spam»' : '—'}</dd></dl>}
              <label>Σημείωση σύνταξης<input defaultValue={claim.staff_note} onBlur={(e) => e.target.value !== claim.staff_note && act('status', { status: claim.status === 'pending' || claim.status === 'choosing' ? 'confirmed' : claim.status, note: e.target.value })} placeholder="π.χ. παραγγέλθηκε από…" /></label>
              <div className="gwa-save">
                <button type="button" className="btn btn-primary sm" disabled={busy || claim.step !== 'done'} onClick={() => act('status', { status: 'ordered' })}>Παραγγέλθηκε</button>
                <button type="button" className="btn btn-primary sm" disabled={busy || claim.step !== 'done'} onClick={() => act('status', { status: 'delivered' })}>Παραδόθηκε</button>
                <button type="button" className="btn btn-ghost sm" disabled={busy} onClick={() => act('relink', { send: window.confirm('Να σταλεί και email με τον νέο σύνδεσμο;') })}>Νέος σύνδεσμος</button>
                {claim.step === 'done' && <button type="button" className="btn btn-ghost sm" disabled={busy} onClick={() => window.confirm('Ο νικητής θα μπορεί να διαλέξει ξανά από την αρχή. Συνέχεια;') && act('unlock')}>Ξεκλείδωμα επιλογής</button>}
              </div>
            </div>}
          </div>}
        </div>)}
    </div>
  );
}
