'use client';
import { useEffect, useState } from 'react';
import { api, toast, uploadAudio, isAudioFile } from '@/lib/clientUpload';
import { LANDING_SECTIONS } from '@/lib/landing.mjs';

/** Πίνακας: σελίδα υποδοχής διαφημίσεων (/welcome) — κείμενα, ενότητες, σύνδεσμος για Google Ads και στατιστικά. */
export default function LandingAdmin() {
  const [up, setUp] = useState(-1);
  const [d, setD] = useState(null), [s, setS] = useState(null), [dirty, setDirty] = useState(false), [src, setSrc] = useState('google');
  const load = () => api('/api/admin/landing').then((r) => { setD(r); setS(r.settings); setDirty(false); }).catch((e) => toast(e.message, 'oops'));
  useEffect(() => { load(); }, []);
  if (!s) return <p className="muted">Φόρτωση…</p>;
  const set = (patch) => { setS({ ...s, ...patch }); setDirty(true); };
  const save = async () => { try { const r = await api('/api/admin/landing', { method: 'PUT', body: s }); setS(r.settings); setDirty(false); toast('Αποθηκεύτηκε!'); } catch (e) { toast(e.message, 'oops'); } };
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://osaden.gr';
  const url = `${origin}/welcome${src ? `?utm_source=${encodeURIComponent(src)}` : ''}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Ο σύνδεσμος αντιγράφηκε.'); } catch { toast('Αντίγραψέ τον με το χέρι.', 'oops'); } };
  const F = ({ k, l, area, max }) => (
    <div className="fld"><label htmlFor={`lp-${k}`}>{l}</label>
      {area ? <textarea id={`lp-${k}`} rows={3} maxLength={max} value={s[k]} onChange={(e) => set({ [k]: e.target.value })} />
        : <input id={`lp-${k}`} maxLength={max} value={s[k]} onChange={(e) => set({ [k]: e.target.value })} />}</div>);
  const days = d?.days || [], max = Math.max(1, ...days.map((x) => x.visits));
  const sum = (k) => days.reduce((a, x) => a + (x[k] || 0), 0), V = sum('visits');
  const pct = (a) => (V ? `${Math.round((a / V) * 100)}%` : '–');
  const M = s.music || {}, setM = (patch) => set({ music: { ...M, ...patch } });
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (!isAudioFile(f)) return toast('Διάλεξε αρχείο ήχου (MP3, M4A, OGG, WAV…).', 'oops');
    setUp(0);
    try { const url = await uploadAudio(f, { onProgress: (k) => setUp(k) }); setM({ url, on: true, title: M.title || f.name.replace(/\.[^.]+$/, '').slice(0, 80) }); toast('Η μουσική ανέβηκε. Πάτα Αποθήκευση.'); }
    catch (x) { toast(x.message, 'oops'); }
    setUp(-1);
  };
  const item = (key, i, patch) => set({ [key]: s[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  return (
    <div className="lpa">
      <section className="card lpa-top">
        <label className="lpa-switch"><input type="checkbox" checked={s.on} onChange={(e) => set({ on: e.target.checked })} /><span><b>{s.on ? 'Η σελίδα είναι ενεργή' : 'Η σελίδα είναι κλειστή'}</b><small>{s.on ? 'Όποιος ανοίγει το /welcome τη βλέπει.' : 'Το /welcome πηγαίνει στην αρχική.'}</small></span></label>
        <div className="lpa-url">
          <div className="fld"><label htmlFor="lp-src">Πηγή (για να ξεχωρίζεις από πού ήρθαν)</label>
            <select id="lp-src" value={src} onChange={(e) => setSrc(e.target.value)}><option value="google">Google Ads</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="poster">Αφίσα / QR</option><option value="">Χωρίς πηγή</option></select></div>
          <div className="fld lpa-grow"><label htmlFor="lp-u">Τελική διεύθυνση URL για τη διαφήμιση</label><input id="lp-u" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
          <button type="button" className="btn btn-ghost sm" onClick={copy}>Αντιγραφή</button>
          <a className="btn btn-ghost sm" href={url} target="_blank" rel="noopener noreferrer">Προβολή ↗</a>
        </div>
        <p className="muted">Στο Google Ads βάλε αυτή τη διεύθυνση ως «Τελική διεύθυνση URL». Αν είναι ενεργή η αυτόματη επισήμανση (gclid), η πηγή μετράει ως «google» ακόμα και χωρίς utm_source.</p>
      </section>

      <section className="card"><h2>Τελευταίες 30 ημέρες</h2>
        <div className="lpa-kpis">
          <div><b>{V}</b><span>επισκέψεις</span></div>
          <div><b>{sum('clicks')}</b><span>κλικ σε κουμπιά/άρθρα · {pct(sum('clicks'))}</span></div>
          <div><b>{sum('signups')}</b><span>εγγραφές newsletter · {pct(sum('signups'))}</span></div>
        </div>
        <div className="lpa-chart" role="img" aria-label={`Επισκέψεις ανά ημέρα, σύνολο ${V}`}>{days.map((x) => (
          <span key={x.day} title={`${x.day.slice(8)}/${x.day.slice(5, 7)}: ${x.visits} επισκέψεις, ${x.clicks} κλικ, ${x.signups} εγγραφές`}><i style={{ height: `${(x.visits / max) * 100}%` }} /></span>))}</div>
        {d.bySrc?.length > 0 && <table className="tbl lpa-src"><thead><tr><th>Πηγή</th><th>Επισκέψεις</th><th>Κλικ</th><th>Εγγραφές</th></tr></thead>
          <tbody>{d.bySrc.map((r) => <tr key={r.src}><td>{r.src}</td><td>{r.visits}</td><td>{r.clicks}</td><td>{r.signups}</td></tr>)}</tbody></table>}
        <p className="muted">Μετράμε μόνο αθροίσματα ανά ημέρα: καμία διεύθυνση IP, κανένα cookie, τίποτα προσωπικό. Μια επίσκεψη μετράει μία φορά ανά καρτέλα.</p>
      </section>

      <section className="card"><h2>Πρώτη οθόνη</h2>
        {F({ k: 'kicker', l: 'Μικρή ετικέτα πάνω από τον τίτλο', max: 120 })}
        {F({ k: 'title', l: 'Τίτλος', max: 90 })}
        {F({ k: 'sub', l: 'Υπότιτλος', area: true, max: 300 })}
        <div className="lpa-2">{F({ k: 'cta', l: 'Κύριο κουμπί', max: 40 })}{F({ k: 'ctaHref', l: '…πηγαίνει σε (#arthra, /articles, /giveaway…)', max: 300 })}</div>
        <div className="lpa-2">{F({ k: 'cta2', l: 'Δεύτερο κουμπί (κενό = χωρίς)', max: 40 })}{F({ k: 'cta2Href', l: '…πηγαίνει σε', max: 300 })}</div>
        {F({ k: 'mascot', l: 'Τι λέει ο Κιμωλάκης (κενό = χωρίς)', max: 140 })}
      </section>


      <section className="card"><h2>Μουσική</h2>
        <p className="muted">Παίζει στο παρασκήνιο της σελίδας. Οι browsers δεν αφήνουν ήχο πριν πατήσει κάτι ο επισκέπτης, οπότε ξεκινά με το πρώτο του κλικ ή άγγιγμα (ή από το κουμπί μουσικής κάτω δεξιά). Ακολουθεί το κουμπί ήχου/σίγασης του ιστοτόπου.</p>
        <label className="lpa-switch"><input type="checkbox" checked={!!M.on} disabled={!M.url} onChange={(e) => setM({ on: e.target.checked })} /><span><b>{M.on ? 'Η μουσική είναι ενεργή' : 'Χωρίς μουσική'}</b><small>{M.url ? 'Μπορείς να την κλείσεις χωρίς να σβήσεις το αρχείο.' : 'Ανέβασε πρώτα ένα κομμάτι.'}</small></span></label>
        <div className="lpa-url">
          <label className="btn btn-ghost sm lpa-up">{up >= 0 ? `Ανέβασμα… ${Math.round(up * 100)}%` : M.url ? 'Αλλαγή κομματιού' : 'Ανέβασε μουσική'}<input type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac" onChange={pick} disabled={up >= 0} hidden /></label>
          <div className="fld lpa-grow"><label htmlFor="lp-mu">…ή διεύθυνση αρχείου (https://)</label><input id="lp-mu" value={M.url || ''} onChange={(e) => setM({ url: e.target.value })} placeholder="https://…/music.mp3" /></div>
          {M.url && <button type="button" className="btn btn-ghost sm" onClick={() => setM({ url: '', on: false })}>Αφαίρεση</button>}
        </div>
        {M.url && <audio className="lpa-audio" src={M.url} controls preload="none" />}
        <div className="lpa-2">
          <div className="fld"><label htmlFor="lp-mt">Τίτλος που φαίνεται (π.χ. «Wrapped in Brass»)</label><input id="lp-mt" maxLength={80} value={M.title || ''} onChange={(e) => setM({ title: e.target.value })} /></div>
          <div className="fld"><label htmlFor="lp-mv">Ένταση: {Math.round((M.volume ?? 0.6) * 100)}%</label><input id="lp-mv" type="range" min={0.05} max={1} step={0.05} value={M.volume ?? 0.6} onChange={(e) => setM({ volume: +e.target.value })} /></div>
          <div className="fld"><label htmlFor="lp-mf">Σταδιακή είσοδος: {((M.fadeInMs ?? 2000) / 1000).toFixed(1)} δευτ.</label><input id="lp-mf" type="range" min={0} max={8000} step={250} value={M.fadeInMs ?? 2000} onChange={(e) => setM({ fadeInMs: +e.target.value })} /></div>
        </div>
        <p className="muted">Χρησιμοποίησε μουσική που έχετε δικαίωμα να βάλετε στον ιστότοπο (δική σας ή ελεύθερη χρήσης).</p>
      </section>

      <section className="card"><h2>Ενότητες</h2><p className="muted">Διάλεξε τι εμφανίζεται, από πάνω προς τα κάτω.</p>
        <div className="lpa-secs">{LANDING_SECTIONS.map(([k, l]) => <label key={k} className="chk"><input type="checkbox" checked={!!s.sections[k]} onChange={(e) => set({ sections: { ...s.sections, [k]: e.target.checked } })} /> {l}</label>)}</div>
        <div className="lpa-2">
          {F({ k: 'articlesTitle', l: 'Τίτλος ενότητας άρθρων', max: 80 })}
          <div className="fld"><label htmlFor="lp-am">Ποια άρθρα</label><select id="lp-am" value={s.articlesMode} onChange={(e) => set({ articlesMode: e.target.value })}><option value="popular">Τα πιο διαβασμένα</option><option value="recent">Τα πιο πρόσφατα</option><option value="featured">Τα προβεβλημένα (και μετά τα πρόσφατα)</option></select></div>
          <div className="fld"><label htmlFor="lp-ac">Πόσα (3–12)</label><input id="lp-ac" type="number" min={3} max={12} value={s.articlesCount} onChange={(e) => set({ articlesCount: e.target.value })} /></div>
        </div>
        <h3>Τρεις λόγοι να μείνεις</h3>
        {s.why.map((w, i) => <div key={i} className="lpa-2"><div className="fld"><label htmlFor={`lp-wt${i}`}>Λόγος {i + 1}</label><input id={`lp-wt${i}`} maxLength={60} value={w.t} onChange={(e) => item('why', i, { t: e.target.value })} /></div>
          <div className="fld"><label htmlFor={`lp-wd${i}`}>Περιγραφή</label><input id={`lp-wd${i}`} maxLength={220} value={w.d} onChange={(e) => item('why', i, { d: e.target.value })} /></div></div>)}
        <h3>Newsletter</h3>
        <div className="lpa-2">{F({ k: 'nlTitle', l: 'Τίτλος', max: 90 })}{F({ k: 'nlText', l: 'Κείμενο', max: 240 })}</div>
        <h3>Συχνές ερωτήσεις</h3>
        {s.faq.map((f, i) => <div key={i} className="lpa-faq">
          <div className="fld"><label htmlFor={`lp-fq${i}`}>Ερώτηση {i + 1}</label><input id={`lp-fq${i}`} maxLength={140} value={f.q} onChange={(e) => item('faq', i, { q: e.target.value })} /></div>
          <div className="fld"><label htmlFor={`lp-fa${i}`}>Απάντηση</label><textarea id={`lp-fa${i}`} rows={2} maxLength={600} value={f.a} onChange={(e) => item('faq', i, { a: e.target.value })} /></div>
          <button type="button" className="btn btn-ghost sm" onClick={() => set({ faq: s.faq.filter((_, j) => j !== i) })}>Αφαίρεση</button></div>)}
        {s.faq.length < 8 && <button type="button" className="btn btn-ghost sm" onClick={() => set({ faq: [...s.faq, { q: '', a: '' }] })}>+ Ερώτηση</button>}
      </section>

      <div className={`lpa-save${dirty ? ' on' : ''}`}><span>{dirty ? 'Έχεις αλλαγές που δεν αποθηκεύτηκαν.' : 'Όλα αποθηκευμένα.'}</span>
        <button type="button" className="btn btn-ghost sm" onClick={load} disabled={!dirty}>Ακύρωση</button><button type="button" className="btn btn-primary sm" onClick={save} disabled={!dirty}>Αποθήκευση</button></div>
    </div>
  );
}
