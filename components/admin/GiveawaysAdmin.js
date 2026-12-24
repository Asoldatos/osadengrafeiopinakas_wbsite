'use client';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, toast } from '@/lib/clientUpload';
import { ImageField } from './Fields';
import GiveawayCard from '../giveaway/GiveawayCard';
import { GiftCard } from '../giveaway/Visuals';
import { GW_CARDS, GW_CATEGORIES, GW_STYLES, GW_DEFAULTS, cardsFor, REVEAL_DEFAULT, PROMO_ADS, PROMO_AREAS, PROMO_EVERY, PROMO_TEXT, cleanCampaign, fillPromo, scoreAnswers } from '@/lib/giveaway.mjs';
import { PromoBar, PromoCard, PromoBanner, PromoTarget } from '../giveaway/Promo';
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
  // κατά τους όρους: πρώτα η πρώτη πλήρης και σωστή συμμετοχή κατά ώρα· κλήρωση μόνο αν δεν υπάρχει καμία
  const draw = async () => { const r = await act('first'); if (!r) return; setDrawn({ ...r.entry, how: 'first' }); setW((x) => ({ ...x, entry_id: r.entry.id, winner_name: r.entry.name || '', winner_email: r.entry.email })); };
  // αν ΚΑΝΕΙΣ δεν τις βρήκε όλες: κλήρωση (ένας λαχνός ανά άτομο) με «κύλισμα» ονομάτων για το live
  const lottery = async () => {
    const r = await act('draw'); if (!r) return; setDrawn(null);
    const names = [...new Set((d?.entries || []).filter((e) => !e.test && e.verdict !== 'invalid').map((e) => e.name || e.email))];
    const t0 = Date.now(); await new Promise((res) => { const tick = () => { const k = (Date.now() - t0) / 4000; if (k >= 1) { setRolling(''); res(); return; } setRolling(names[Math.floor(Math.random() * names.length)] || '…'); setTimeout(tick, 60 + k * k * 380); }; tick(); });
    setDrawn({ ...r.entry, how: 'draw', total: r.total }); setW((x) => ({ ...x, entry_id: r.entry.id, winner_name: r.entry.name || '', winner_email: r.entry.email }));
  };
  const answersOk = String(g?.config?.words?.answers || '').split('\n').map((x) => x.trim()).filter(Boolean);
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
          <div className="gwa-tabs" role="tablist">{[['setup', 'Ρυθμίσεις & εμφάνιση'], ['terms', 'Όροι'], ['cards', 'Δωροκάρτες'], ['entries', `Συμμετοχές (${d?.entries?.length || 0})`], ['winner', 'Νικητής & παράδοση'], ['promo', g.config?.campaign?.on ? 'Καμπάνια (ενεργή)' : 'Καμπάνια'], ['test', 'Δοκιμή']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

          {tab === 'setup' && <div className="gwa-split">
            <div className="gwa-form card">
              {d?.giveaway?.config?.campaign?.started_at && <AdsSwitch on={!!d.giveaway.config.campaign.on} busy={busy} onChange={async (v) => { const r = await act('campaign', { campaign: { ...d.giveaway.config.campaign, on: v } }); if (r?.giveaway) { setG((x) => ({ ...x, config: { ...x.config, campaign: r.giveaway.config.campaign } })); toast(v ? 'Οι διαφημίσεις τρέχουν ξανά.' : 'Οι διαφημίσεις σταμάτησαν. Ο διαγωνισμός συνεχίζει κανονικά.'); } }} onEdit={() => setTab('promo')} />}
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

          {tab === 'test' && <TestLab g={g} d={d} id={id} act={act} busy={busy} />}

          {tab === 'promo' && <Campaign g={g} d={d} id={id} act={act} busy={busy} onSaved={(c) => setG((x) => ({ ...x, config: { ...x.config, campaign: c } }))} />}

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
            <div className="gwa-draw"><button type="button" className="btn btn-primary" disabled={busy || !d?.entries?.length || !!rolling} onClick={draw}>1. Βρες την πρώτη σωστή συμμετοχή</button>
              <button type="button" className="btn btn-ghost" disabled={busy || !d?.entries?.length || !!rolling} onClick={lottery}>2. Κλήρωση (αν κανείς δεν τις βρήκε όλες)</button>
              <small className="muted">Πρώτα κερδίζει η πρώτη συμμετοχή με όλες σωστές. Μόνο αν δεν υπάρχει καμία, κάνε κλήρωση ζωντανά: ένας λαχνός ανά άτομο, χωρίς δοκιμαστικές και άκυρες.</small>
              {rolling && <span className="gwa-roll" aria-live="polite">{rolling}</span>}
              {drawn && !rolling && <span className="gwa-won">{drawn.how === 'draw' ? `Κλήρωση ανάμεσα σε ${drawn.total} άτομα: ` : 'Πρώτη σωστή συμμετοχή: '}<b>{drawn.name || drawn.email}</b> ({drawn.email}) <button type="button" className="btn btn-primary sm" onClick={() => { setW((x) => ({ ...x, entry_id: drawn.id, winner_name: drawn.name || '', winner_email: drawn.email, headline: x.headline || `Συγχαρητήρια, ${drawn.name || ''}!` })); setTab('winner'); }}>Ορισμός ως νικητή</button></span>}</div>
            {!d?.entries?.length ? <p className="muted">Καμία συμμετοχή ακόμα. Οι αναγνώστες στέλνουν τις λέξεις από τη σελίδα Επικοινωνία, όσο ο διαγωνισμός είναι «Ανοιχτός» και ορατός.</p> :
              <table className="tbl gwa-etbl"><thead><tr><th>#</th><th>Ώρα καταχώρισης</th><th>Όνομα / Email</th><th>Λέξεις</th><th>Έλεγχος</th><th>Συζήτηση</th><th /></tr></thead><tbody>{d.entries.map((e, i) => { const okE = e.verdict === 'valid' || (e.verdict === 'auto' && e.correct === true); return <tr key={e.id} className={okE ? 'ok' : e.verdict === 'invalid' || e.correct === false ? 'no' : ''}>
                <td>{i + 1}</td><td><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString('el-GR', { timeZone: 'Europe/Athens', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}.{String(new Date(e.created_at).getMilliseconds()).padStart(3, '0')}</time></td>
                <td><b>{e.name || '—'}</b><br /><small>{e.email}</small></td><td>{(e.answers || []).filter(Boolean).join(' · ') || '—'}{answersOk.length > 0 && <small className="gwa-score"> {scoreAnswers(e.answers || [], answersOk)}/{answersOk.length} σωστές</small>}</td>
                <td><select value={e.verdict} aria-label="Έλεγχος συμμετοχής" onChange={(ev) => act('verdict', { entry_id: e.id, verdict: ev.target.value })}><option value="auto">{e.correct === true ? 'Αυτόματα: σωστή' : e.correct === false ? 'Αυτόματα: λάθος' : 'Αυτόματα: —'}</option><option value="valid">Έγκυρη (χειροκίνητα)</option><option value="invalid">Άκυρη (αποκλεισμός)</option></select></td>
                <td>{e.ticket_id ? <a href={`/editor-panel/tickets?id=${e.ticket_id}`}>#{e.ticket_id}</a> : '—'}</td>
                <td><button type="button" className="btn btn-ghost sm" onClick={() => { setW((x) => ({ ...x, entry_id: e.id, winner_name: e.name || '', winner_email: e.email, headline: `Συγχαρητήρια, ${e.name || ''}!` })); setTab('winner'); }}>Νικητής</button> <a className="btn btn-ghost sm" href={`/editor-panel/messages?to=${encodeURIComponent(e.email || '')}&name=${encodeURIComponent(e.name || '')}`} title="Προσωπικό email σε αυτόν τον άνθρωπο">Email</a></td></tr>; })}</tbody></table>}
          </div>}

          {tab === 'winner' && <div className="card gwa-livecta" style={{ display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 16 }}><div><b>Ανακοίνωση στο live</b><p className="muted" style={{ margin: '4px 0 0' }}>Ντραμς και αποκάλυψη του νικητή από εδώ: εμφανίζεται αμέσως στο overlay του OBS.</p></div><a className="btn btn-primary" href={`/editor-panel/giveaways/live?id=${id}`}>Άνοιγμα οθόνης live</a></div>}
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

/* ================= Δοκιμή: όλη η εμπειρία, χωρίς να επηρεάζεται ο πραγματικός διαγωνισμός ================= */
const STATES = [['before', 'Πριν την αποκάλυψη (δέχεται συμμετοχές)'], ['closed', 'Έκλεισαν οι συμμετοχές'], ['after', 'Μετά το live (αποκάλυψη)']];
function TestLab({ g, d, id, act, busy }) {
  const [st, setSt] = useState('before'), [pv, setPv] = useState(null), [te, setTe] = useState({ name: 'Δοκιμή', email: '', answers: [] }), [res, setRes] = useState(null);
  const [tc, setTc] = useState({ name: 'Δοκιμαστικός νικητής', email: '', send: false }), [tlink, setTlink] = useState('');
  useEffect(() => { api(`/api/admin/giveaways/${id}?preview=${st}`).then((r) => setPv(r.giveaway)).catch(() => setPv(null)); }, [id, st, d]);
  const cfg = g.config || {}, words = String(cfg.words?.answers || '').split('\n').map((x) => x.trim()).filter(Boolean), need = Math.max(+cfg.words?.count || 0, words.length);
  const rev = cfg.reveal_at ? new Date(cfg.reveal_at) : null, ends = g.ends_at ? new Date(g.ends_at) : null;
  const checks = [
    [cfg.visible !== false, 'Ορατό στη σελίδα Επικοινωνία', 'Ενεργοποίησέ το στις Ρυθμίσεις όταν είσαι έτοιμος/η.'],
    [g.status === 'open', 'Κατάσταση «Ανοιχτό»', 'Αλλιώς δεν δέχεται συμμετοχές.'],
    [need > 0, `Πλήθος κρυμμένων λέξεων: ${need || 'δεν έχει οριστεί'}`, 'Χωρίς αυτό η φόρμα δείχνει ένα μόνο πεδίο.'],
    [words.length > 0 && words.length === need, words.length ? `Σωστές λέξεις: ${words.length}` : 'Σωστές λέξεις: καμία', 'Χωρίς αυτές δεν γίνεται αυτόματος έλεγχος.'],
    [!!cfg.youtube, 'Σύνδεσμος YouTube', 'Η κάρτα δεν θα δείχνει κουμπί για το κανάλι.'],
    [rev && rev > new Date(), rev ? `Αποκάλυψη: ${rev.toLocaleString('el-GR', { hourCycle: 'h23' })}` : 'Ημερομηνία αποκάλυψης', 'Πρέπει να είναι στο μέλλον.'],
    [!ends || !rev || ends <= rev, 'Οι συμμετοχές κλείνουν πριν (ή όταν) αρχίζει το live', 'Αλλιώς θα δέχεται συμμετοχές μετά την αποκάλυψη.'],
    [!!d?.mail, d?.mail ? 'Η αποστολή email λειτουργεί' : 'Η αποστολή email ΔΕΝ είναι ρυθμισμένη', 'Ο νικητής δεν θα πάρει email.'],
    [!!cfg.email, `Email αποστολής: ${cfg.email || '—'}`, ''],
  ];
  const ready = checks.filter((c) => c[0]).length;
  return (
    <div className="gwa-test">
      <div className="card"><h3>Έλεγχος πριν το άνοιγμα <small className="muted">{ready}/{checks.length}</small></h3>
        <ul className="gwa-checks">{checks.map(([ok, l, h]) => <li key={l} className={ok ? 'ok' : 'no'}><span aria-hidden="true">{ok ? '✓' : '!'}</span><div><b>{l}</b>{!ok && h && <small>{h}</small>}</div></li>)}</ul></div>

      <div className="card"><h3>1. Η σελίδα Επικοινωνία, όπως τη βλέπουν οι μαθητές</h3>
        <p className="muted">Δοκίμασε κάθε στιγμή του διαγωνισμού, ακόμη κι αν είναι κρυφός ή πρόχειρος. Στη σελίδα που ανοίγει μπορείς να στείλεις κανονικά λέξεις: η συμμετοχή μετράει ως δοκιμαστική.</p>
        <div className="row wrap gwa-states">{STATES.map(([k, l]) => <button key={k} type="button" className={`tuted-chip${st === k ? ' on' : ''}`} onClick={() => setSt(k)}>{l}</button>)}</div>
        <div className="gwa-pv">{pv && <GiveawayCard g={pv} />}</div>
        <a className="btn btn-primary" href={`/contact?gwpreview=${id}&gwstate=${st}#cf`} target="_blank" rel="noreferrer">Άνοιγμα της πραγματικής σελίδας σε αυτή την κατάσταση</a>
        <a className="btn btn-ghost" href="/giveaway/terms" target="_blank" rel="noreferrer">Οι Όροι όπως φαίνονται</a></div>

      <div className="card gwa-form"><h3>2. Δοκιμαστική συμμετοχή</h3>
        <p className="muted">Γράψε λέξεις όπως θα τις έγραφε ένας μαθητής (με λάθη στους τόνους, κεφαλαία κ.λπ.) και δες αν ο έλεγχος τις δέχεται.</p>
        <div className="gwa-2"><label>Όνομα<input value={te.name} onChange={(e) => setTe({ ...te, name: e.target.value })} /></label><label>Email<input value={te.email} onChange={(e) => setTe({ ...te, email: e.target.value })} placeholder="test@…" /></label></div>
        <div className="cf-wgrid">{Array.from({ length: Math.max(1, need) }, (_, i) => <input key={i} aria-label={`Λέξη ${i + 1}`} placeholder={`Λέξη ${i + 1}`} value={te.answers[i] || ''} onChange={(e) => { const a = [...te.answers]; a[i] = e.target.value; setTe({ ...te, answers: a }); }} />)}</div>
        <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { const r = await act('test_entry', te); if (r) setRes(r.correct); }}>Στείλε δοκιμαστικά</button>
          {res !== null && <span className={`gwa-res ${res === true ? 'ok' : 'no'}`} role="status">{res === true ? 'ΣΩΣΤΕΣ: θα μετρούσε ως έγκυρη συμμετοχή' : res === false ? 'ΛΑΘΟΣ: δεν θα μετρούσε' : 'Δεν έχουν οριστεί σωστές λέξεις'}</span>}</div>
        {d?.test?.entries?.length > 0 && <ul className="gwa-tlist">{d.test.entries.slice(0, 8).map((e) => <li key={e.id}><span className={e.correct ? 'ok' : 'no'}>{e.correct ? '✓' : e.correct === false ? '✗' : '–'}</span>{(e.answers || []).join(' · ')}<small>{e.name}</small></li>)}</ul>}
      </div>

      <div className="card gwa-form"><h3>3. Δοκιμαστική σελίδα νικητή</h3>
        <p className="muted">Περπάτησε όλη τη διαδρομή του νικητή: επιλογή κάρτας, 1ος έλεγχος, στοιχεία με δοκιμαστικό email, τελικός έλεγχος, «κράτα πατημένο». Η σελίδα γράφει «ΔΟΚΙΜΗ», δεν ειδοποιεί τη σύνταξη και δεν πειράζει τον πραγματικό νικητή.</p>
        <div className="gwa-2"><label>Όνομα<input value={tc.name} onChange={(e) => setTc({ ...tc, name: e.target.value })} /></label><label>Email (για να έρθει και το email «Κέρδισες»)<input value={tc.email} onChange={(e) => setTc({ ...tc, email: e.target.value })} placeholder="το δικό σου email" /></label></div>
        <label className="chk"><input type="checkbox" checked={tc.send} disabled={!tc.email} onChange={(e) => setTc({ ...tc, send: e.target.checked })} /> Στείλε μου και το email του νικητή (με [ΔΟΚΙΜΗ] στο θέμα)</label>
        <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={busy} onClick={async () => { const r = await act('test_claim', tc); if (r?.link) setTlink(r.link); }}>Νέα δοκιμαστική σελίδα νικητή</button></div>
        {tlink && <div className="gwa-link"><span><b>Δοκιμαστικός σύνδεσμος</b></span><code>{tlink}</code><span><a className="btn btn-primary sm" href={tlink} target="_blank" rel="noreferrer">Άνοιγμα</a><button type="button" className="btn btn-ghost sm" onClick={() => { navigator.clipboard?.writeText(tlink); toast('Αντιγράφηκε: άνοιξέ το και στο κινητό σου.'); }}>Αντιγραφή (για το κινητό)</button></span></div>}
        {d?.test?.claims?.length > 0 && <ul className="gwa-tlist">{d.test.claims.map((c) => <li key={c.id}><span className={c.step === 'done' ? 'ok' : ''}>{c.step === 'done' ? '✓' : '…'}</span>{c.winner_name}: {STEP[c.step]}{c.choice && ` · ${c.choice.name}`}{c.mail_check && ` · email: ${c.mail_check === 'inbox' ? 'Εισερχόμενα' : 'Ανεπιθύμητα'}`}</li>)}</ul>}
      </div>

      <div className="card"><h3>4. Καθαρισμός</h3><p className="muted">Δοκιμαστικές συμμετοχές: {d?.test?.entries?.length || 0} · δοκιμαστικές σελίδες νικητή: {d?.test?.claims?.length || 0}. Δεν φαίνονται στις «Συμμετοχές» και δεν μετράνε ποτέ.</p>
        <button type="button" className="btn btn-ghost danger" disabled={busy || !(d?.test?.entries?.length || d?.test?.claims?.length)} onClick={() => window.confirm('Να διαγραφούν όλες οι δοκιμές;') && act('test_clear')}>Διαγραφή όλων των δοκιμών</button></div>
    </div>
  );
}

/* ================= Καμπάνια: ο διαγωνισμός παντού στον ιστότοπο (μπάρα, αναδυόμενο, διαφημίσεις) ================= */
const WIZ = ['Άρθρο με τις λέξεις', 'Πού θα φαίνεται', 'Έναρξη'];
function Campaign({ g, d, id, act, busy, onSaved }) {
  const saved = d?.giveaway?.config?.campaign || null;
  const [c, setC] = useState(() => cleanCampaign(saved || {}, saved || {})), [arts, setArts] = useState(null), [qs, setQs] = useState(''), [step, setStep] = useState(0), [pv, setPv] = useState('popup');
  useEffect(() => { api(`/api/admin/giveaways/${id}?articles=1`).then((r) => setArts(r.articles)).catch(() => setArts([])); }, [id]);
  useEffect(() => { setC(cleanCampaign(saved || {}, saved || {})); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const started = !!saved?.started_at, art = arts?.find((a) => a.id === c.article_id);
  const send = async (patch = {}) => { const r = await act('campaign', { campaign: { ...c, ...patch } }); if (r?.giveaway) { onSaved(r.giveaway.config.campaign); toast(patch.on === true && !started ? 'Η καμπάνια ξεκίνησε!' : patch.on === false && saved?.on ? 'Οι διαφημίσεις σταμάτησαν. Ο διαγωνισμός συνεχίζει κανονικά.' : patch.on === true && !saved?.on ? 'Οι διαφημίσεις τρέχουν ξανά.' : 'Αποθηκεύτηκε.'); } return r; };
  const setGrid = (grid) => setC((x) => ({ ...x, grid }));
  const setText = (k, v) => setC((x) => ({ ...x, text: { ...x.text, [k]: v } }));
  const open = g.status === 'open', visible = g.config?.visible !== false, n = +g.config?.words?.count || 0;
  // ζωντανή προεπισκόπηση με τα τωρινά (μη αποθηκευμένα) κείμενα
  const T = {}; for (const [k, v] of Object.entries(c.text)) T[k] = fillPromo(v || PROMO_TEXT[k], n);
  const P = { id: 0, key: 'preview', phase: 'open', style: g.style, accent: g.accent, title: g.title, words: n, ends_at: g.ends_at ? new Date(g.ends_at).toISOString() : REVEAL_DEFAULT, reveal_at: g.config?.reveal_at ? new Date(g.config.reveal_at).toISOString() : REVEAL_DEFAULT, youtube: g.config?.youtube || '', article: art ? { id: art.id, slug: art.slug, title: art.title } : null, grid: c.grid, every: c.every, delay: c.delay, text: T };
  const list = (arts || []).filter((a) => !qs || a.title.toLowerCase().includes(qs.toLowerCase()));
  const strip = (x) => JSON.stringify({ ...x, started_at: null, on: null });
  const dirty = started && strip(c) !== strip(cleanCampaign(saved || {}, saved || {}));
  const warn = [!visible && 'Ο διαγωνισμός είναι κρυφός (Ρυθμίσεις → «Ορατό»): η καμπάνια δεν θα φαίνεται.', !open && 'Ο διαγωνισμός δεν είναι «Ανοιχτός»: οι διαφημίσεις θα δείχνουν μόνο το live, όχι συμμετοχή.', art && !art.live && 'Το άρθρο δεν είναι δημοσιευμένο ακόμα.'].filter(Boolean);

  const Picker = (
    <div className="gwc-pick">
      <input type="search" placeholder="Αναζήτηση άρθρου…" value={qs} onChange={(e) => setQs(e.target.value)} aria-label="Αναζήτηση άρθρου" />
      {arts === null ? <p className="muted">Φόρτωση άρθρων…</p> : !list.length ? <p className="muted">Δεν βρέθηκε άρθρο. Γράψε πρώτα την ανακοίνωση με τις κρυμμένες λέξεις στα Άρθρα.</p> :
        <ul className="gwc-arts" role="listbox" aria-label="Άρθρα">{list.slice(0, 60).map((a) => <li key={a.id}><button type="button" role="option" aria-selected={c.article_id === a.id} className={c.article_id === a.id ? 'on' : ''} onClick={() => setC((x) => ({ ...x, article_id: a.id }))}>
          <b>{a.title}</b><small>{a.live ? 'Δημοσιευμένο' : a.status === 'draft' ? 'Πρόχειρο: δημοσίευσέ το πρώτα' : 'Δεν έχει βγει ακόμα'} · /articles/{a.slug}</small></button></li>)}</ul>}
    </div>);
  const Places = <AdMatrix grid={c.grid} onChange={setGrid} />;
  const Freq = (
    <div className="gwa-2"><label>Αναδυόμενο: κάθε πότε<select value={c.every} onChange={(e) => setC({ ...c, every: e.target.value })}>{Object.entries(PROMO_EVERY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><small className="muted">Δεν ξαναβγαίνει σε όποιον έχει ήδη στείλει συμμετοχή.</small></label>
      <label>Καθυστέρηση (δευτερόλεπτα)<input type="number" min="1" max="30" value={c.delay} onChange={(e) => setC({ ...c, delay: e.target.value })} /></label></div>);
  const Preview = (
    <div className="gwc-prev"><div className="row wrap gwa-states">{[['popup', 'Αναδυόμενο'], ['bar', 'Μπάρα'], ['home', 'Αρχική'], ['article', 'Άλλα άρθρα'], ['target', 'Άρθρο διαγωνισμού']].map(([k, l]) => <button key={k} type="button" className={`tuted-chip${pv === k ? ' on' : ''}`} onClick={() => setPv(k)}>{l}</button>)}</div>
      <div className="gwc-stage">
        {pv === 'popup' && <PromoCard p={P} prog={{ read: false, sent: false }} preview />}
        {pv === 'bar' && <PromoBar p={P} preview />}
        {pv === 'home' && <PromoBanner p={P} variant="home" preview />}
        {pv === 'article' && <PromoBanner p={P} variant="article" preview />}
        {pv === 'target' && <><PromoTarget p={P} where="top" preview /><p className="muted gwc-dots">… το κείμενο του άρθρου …</p><PromoTarget p={P} where="bottom" preview /></>}
      </div></div>);

  if (!started) return (   // ΠΡΩΤΗ ΕΝΑΡΞΗ: οδηγός σε τρία βήματα, ξεκινά με την επιλογή του άρθρου
    <div className="gwc">
      <div className="card gwa-form"><h3>Ξεκίνα την καμπάνια του διαγωνισμού</h3>
        <p className="muted">Ο διαγωνισμός θα φαίνεται σε όλο τον ιστότοπο: μπάρα στην κορυφή, αναδυόμενο παράθυρο, κουμπί, διαφημίσεις στην αρχική και στα άρθρα. Όλα οδηγούν τους μαθητές με τη σειρά: <b>άρθρο με τις λέξεις → φόρμα συμμετοχής</b>.</p>
        <ol className="gwc-wiz">{WIZ.map((l, i) => <li key={l} className={i < step ? 'done' : i === step ? 'now' : ''}><i>{i + 1}</i>{l}</li>)}</ol>
        {step === 0 && <><h4>Ποιο άρθρο έχει τις κρυμμένες λέξεις;</h4>{Picker}
          <div className="gwa-save"><button type="button" className="btn btn-primary" disabled={!c.article_id} onClick={() => setStep(1)}>Συνέχεια</button>{art && !art.live && <span className="gwc-warn">Το άρθρο δεν είναι δημοσιευμένο: δημοσίευσέ το πριν την έναρξη.</span>}</div></>}
        {step === 1 && <><h4>Ποια διαφήμιση τρέχει πού;</h4>{Places}{Freq}
          <div className="gwa-save"><button type="button" className="btn btn-ghost" onClick={() => setStep(0)}>Πίσω</button><button type="button" className="btn btn-primary" onClick={() => setStep(2)}>Συνέχεια</button></div></>}
        {step === 2 && <><h4>Έλεγχος και έναρξη</h4>
          <ul className="gwa-checks">{[[!!art, art ? `Άρθρο: «${art.title}»` : 'Άρθρο: δεν επιλέχθηκε'], [!!art?.live, 'Το άρθρο είναι δημοσιευμένο'], [visible, 'Ο διαγωνισμός είναι ορατός'], [open, 'Ο διαγωνισμός δέχεται συμμετοχές («Ανοιχτό»)'], [n > 0, `Κρυμμένες λέξεις: ${n || 'δεν ορίστηκε πλήθος'}`], [Object.values(c.grid).some((row) => Object.values(row).some(Boolean)), `Διαφημίσεις: ${Object.entries(c.grid).filter(([, row]) => Object.values(row).some(Boolean)).map(([k]) => PROMO_ADS[k].label).join(', ') || 'καμία'}`]].map(([ok, l]) =>
            <li key={l} className={ok ? 'ok' : 'no'}><span aria-hidden="true">{ok ? '✓' : '!'}</span><div><b>{l}</b></div></li>)}</ul>
          <div className="gwa-save"><button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>Πίσω</button>
            <button type="button" className="btn btn-primary" disabled={busy || !art?.live} onClick={() => send({ on: true })}>Έναρξη καμπάνιας</button></div></>}
      </div>
      <div className="card"><h3>Προεπισκόπηση</h3>{Preview}</div>
    </div>);

  return (
    <div className="gwc">
      <div className="card gwa-form">
        <AdsSwitch on={!!saved.on} busy={busy || (!saved.on && !art?.live)} onChange={(v) => send({ on: v })} />
        <NowPanel now={d?.now} />
        {dirty && <div className="gwc-dirty gwc-dirty-top" role="status"><b className="gwc-dirty-t">Έχεις αλλαγές που ΔΕΝ αποθηκεύτηκαν: οι επισκέπτες δεν τις βλέπουν ακόμα.</b>
          <button type="button" className="btn btn-primary sm" disabled={busy} onClick={() => send({ on: saved.on })}>Αποθήκευση τώρα</button>
          <button type="button" className="btn btn-ghost sm" onClick={() => setC(cleanCampaign(saved || {}, saved || {}))}>Ακύρωση αλλαγών</button></div>}
        <p className="muted gwc-since">Η καμπάνια ξεκίνησε {new Date(saved.started_at).toLocaleString('el-GR', { timeZone: 'Europe/Athens', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} και σβήνει μόνη της 3 ώρες μετά την αποκάλυψη. Οι αλλαγές παρακάτω (πίνακας, κείμενα) αποθηκεύονται με «Αποθήκευση».</p>
        {warn.map((w) => <p key={w} className="gwc-warn">{w}</p>)}
        <h4>Το άρθρο με τις κρυμμένες λέξεις</h4>
        {art ? <p className="gwc-art"><b>«{art.title}»</b> <a href={`/articles/${art.slug}`} target="_blank" rel="noreferrer">Άνοιγμα</a></p> : <p className="gwc-warn">Το άρθρο δεν βρέθηκε (ίσως διαγράφηκε). Διάλεξε άλλο.</p>}
        <details><summary>Αλλαγή άρθρου</summary>{Picker}</details>
        <h4>Ποια διαφήμιση τρέχει πού</h4>{Places}{Freq}
        <h4>Κείμενα</h4>
        <p className="muted">Το <code>{'{n}'}</code> γίνεται το πλήθος των λέξεων ({n || '—'}).</p>
        <label>Μπάρα<input value={c.text.bar} maxLength={160} onChange={(e) => setText('bar', e.target.value)} /></label>
        <label>Τίτλος αναδυόμενου και διαφημίσεων<input value={c.text.title} maxLength={160} onChange={(e) => setText('title', e.target.value)} /></label>
        <label>Κείμενο<textarea rows={3} maxLength={400} value={c.text.text} onChange={(e) => setText('text', e.target.value)} /></label>
        <div className="gwa-2"><label>Κουμπί άρθρου<input value={c.text.ctaArticle} maxLength={40} onChange={(e) => setText('ctaArticle', e.target.value)} /></label><label>Κουμπί φόρμας<input value={c.text.ctaSubmit} maxLength={40} onChange={(e) => setText('ctaSubmit', e.target.value)} /></label></div>
        <label>Σημείωση στην αρχή του άρθρου του διαγωνισμού<textarea rows={2} maxLength={400} value={c.text.note} onChange={(e) => setText('note', e.target.value)} /></label>
        <div className={`gwa-save${dirty ? ' gwc-dirty' : ''}`}>{dirty && <b className="gwc-dirty-t" role="status">Έχεις αλλαγές που ΔΕΝ αποθηκεύτηκαν: οι επισκέπτες δεν τις βλέπουν ακόμα.</b>}
          <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={() => send({ on: saved.on })}>{dirty ? 'Αποθήκευση' : 'Αποθηκεύτηκε'}</button>
          {dirty && <button type="button" className="btn btn-ghost" onClick={() => setC(cleanCampaign(saved || {}, saved || {}))}>Ακύρωση αλλαγών</button>}
          <button type="button" className="btn btn-ghost" onClick={() => setC((x) => ({ ...x, text: { ...PROMO_TEXT } }))}>Προεπιλεγμένα κείμενα</button></div>
      </div>
      <div className="card"><h3>Προεπισκόπηση</h3>{Preview}<p className="muted">Οι επισκέπτες βλέπουν πρώτα «{T.ctaArticle}» και, αφού ανοίξουν το άρθρο, «{T.ctaSubmit}». Όποιος στείλει συμμετοχή δεν ξαναβλέπει το αναδυόμενο.</p></div>
    </div>);
}

/** Ο γενικός διακόπτης: σταματά ΟΛΕΣ τις διαφημίσεις, ο διαγωνισμός συνεχίζει κανονικά. */
function AdsSwitch({ on, busy, onChange, onEdit }) {
  return (
    <div className={`gwc-master${on ? ' on' : ''}`}>
      <button type="button" role="switch" aria-checked={on} className="gwc-sw" disabled={busy} onClick={() => onChange(!on)}><span /></button>
      <div><b>{on ? 'Οι διαφημίσεις τρέχουν' : 'Οι διαφημίσεις είναι σταματημένες'}</b>
        <small>{on ? 'Μπάρα, αναδυόμενο, κουμπί και κάρτες φαίνονται όπως ορίζει ο πίνακας. Κλείσ’ το για να σταματήσουν όλες μαζί.' : 'Κανένας επισκέπτης δεν βλέπει διαφήμιση. Ο διαγωνισμός συνεχίζει κανονικά: η κάρτα στην Επικοινωνία και οι συμμετοχές δεν επηρεάζονται.'}</small></div>
      {onEdit && <button type="button" className="btn btn-ghost sm" onClick={onEdit}>Ρυθμίσεις διαφημίσεων</button>}
    </div>);
}

/** Πίνακας «ποια διαφήμιση τρέχει πού»: γραμμές = είδη, στήλες = περιοχές του ιστότοπου. */
const PRESETS = {
  all: ['Παντού', () => true],
  calm: ['Διακριτικά (χωρίς αναδυόμενο)', (ad) => ad !== 'popup'],
  main: ['Μόνο αρχική και άρθρα', (ad, a) => ['home', 'list', 'target', 'article'].includes(a)],
  min: ['Ελάχιστα (κάρτες και οδηγίες)', (ad) => ad === 'card' || ad === 'guide'],
};
function AdMatrix({ grid, onChange }) {
  const areas = Object.keys(PROMO_AREAS), ads = Object.keys(PROMO_ADS);
  const can = (ad, a) => PROMO_ADS[ad].allow.includes(a);
  const set = (ad, a, v) => onChange({ ...grid, [ad]: { ...grid[ad], [a]: v } });
  const row = (ad, v) => { const n = { ...grid[ad] }; for (const a of PROMO_ADS[ad].allow) n[a] = v && !(ad === 'bar' && a === 'contact'); onChange({ ...grid, [ad]: n }); };
  const preset = (f) => { const n = {}; for (const ad of ads) { n[ad] = {}; for (const a of PROMO_ADS[ad].allow) n[ad][a] = !!f(ad, a) && (ad !== 'bar' || a !== 'contact'); } onChange(n); };
  const count = ads.reduce((k, ad) => k + Object.values(grid[ad]).filter(Boolean).length, 0);
  return (
    <div className="gwc-mx">
      <div className="row wrap gwc-presets"><span className="muted">Γρήγορα:</span>{Object.entries(PRESETS).map(([k, [l, f]]) => <button key={k} type="button" className="tuted-chip" onClick={() => preset(f)}>{l}</button>)}
        <button type="button" className="tuted-chip" onClick={() => preset(() => false)}>Καμία</button><span className="muted">{count} ενεργές θέσεις</span></div>
      <div className="gwc-mx-scroll"><table className="gwc-mx-t">
        <thead><tr><th scope="col" className="gwc-mx-c0">Διαφήμιση \ Σελίδα</th>{areas.map((a) => <th key={a} scope="col" title={PROMO_AREAS[a].label}><span className="gwc-mx-h">{PROMO_AREAS[a].short}</span></th>)}</tr></thead>
        <tbody>{ads.map((ad) => <tr key={ad}><th scope="row" className="gwc-mx-c0"><div className="gwc-mx-r"><b>{PROMO_ADS[ad].label}</b><small>{PROMO_ADS[ad].desc}</small>
            <span className="gwc-mx-rb"><button type="button" aria-label={`${PROMO_ADS[ad].label}: παντού`} onClick={() => row(ad, true)}>Παντού</button><button type="button" aria-label={`${PROMO_ADS[ad].label}: πουθενά`} onClick={() => row(ad, false)}>Πουθενά</button></span></div></th>
          {areas.map((a) => <td key={a}>{can(ad, a) ? <label className={`gwc-cell${grid[ad][a] ? ' on' : ''}`}><input type="checkbox" checked={!!grid[ad][a]} onChange={(e) => set(ad, a, e.target.checked)} aria-label={`${PROMO_ADS[ad].label}: ${PROMO_AREAS[a].label}`} /></label> : <span className="gwc-na" title="Δεν γίνεται εδώ">–</span>}</td>)}</tr>)}</tbody>
      </table></div>
      <small className="muted">Πράσινο = τρέχει. Τα «Παντού / Πουθενά» αλλάζουν όλη τη γραμμή. Μετά πάτα «Αποθήκευση». Το αναδυόμενο δεν βγαίνει ποτέ στη φόρμα συμμετοχής ούτε στο ίδιο το άρθρο του διαγωνισμού.</small>
    </div>);
}

/** «Τι βλέπουν τώρα οι επισκέπτες»: η πραγματική εικόνα από τον διακομιστή, με τον λόγο αν δεν φαίνεται τίποτα. */
function NowPanel({ now }) {
  if (!now) return null;
  const ads = Object.entries(now.ads || {});
  return (
    <div className={`gwc-now ${now.active ? 'ok' : 'no'}`} role="status">
      <b>{now.active ? (now.phase === 'open' ? 'Οι επισκέπτες βλέπουν τώρα:' : now.phase === 'soon' ? 'Οι συμμετοχές έκλεισαν. Οι επισκέπτες βλέπουν:' : 'ΖΩΝΤΑΝΑ: οι επισκέπτες βλέπουν:') : 'Οι επισκέπτες ΔΕΝ βλέπουν καμία διαφήμιση τώρα'}</b>
      {ads.length > 0 && <ul>{ads.map(([ad, areas]) => <li key={ad}><b>{PROMO_ADS[ad].label}:</b> {areas.length === PROMO_ADS[ad].allow.length || (ad === 'bar' && areas.length === PROMO_ADS[ad].allow.length - 1 && !areas.includes('contact')) ? 'παντού' : areas.map((a) => PROMO_AREAS[a].short).join(', ')}</li>)}</ul>}
      {now.why?.length > 0 && <ul className="gwc-why">{now.why.map((w) => <li key={w}>{w}</li>)}</ul>}
    </div>);
}
