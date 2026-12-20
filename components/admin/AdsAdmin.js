'use client';
import { useEffect, useState } from 'react';
import { api, toast } from '@/lib/clientUpload';
import { AD_PLACES, CLIENT_RE } from '@/lib/ads.mjs';

/** Πίνακας: ρυθμίσεις AdSense (μόνο Superadmin — ελέγχεται και στον διακομιστή). */
export default function AdsAdmin() {
  const [s, setS] = useState(null), [err, setErr] = useState(''), [dirty, setDirty] = useState(false);
  const load = () => api('/api/admin/ads').then((r) => { setS(r.settings); setDirty(false); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  if (err) return <p className="card">{err}</p>;
  if (!s) return <p className="muted">Φόρτωση…</p>;
  const set = (p) => { setS({ ...s, ...p }); setDirty(true); };
  const save = async () => {
    if (s.client && !CLIENT_RE.test(s.client.replace(/^pub-/, 'ca-pub-'))) return toast('Ο κωδικός εκδότη μοιάζει με ca-pub- και 16 ψηφία.', 'oops');
    try { const r = await api('/api/admin/ads', { method: 'PUT', body: s }); setS(r.settings); setDirty(false); toast('Αποθηκεύτηκε!'); } catch (e) { toast(e.message, 'oops'); }
  };
  const ready = AD_PLACES.filter(([k]) => s.places[k] && s.slots[k]).length;
  const steps = [
    [!!s.client, 'Κωδικός εκδότη'], [ready > 0, 'Τουλάχιστον μία θέση με κωδικό μονάδας'], [s.on, 'Διαφημίσεις ενεργές'], [s.on && !s.test, 'Εκτός δοκιμαστικής λειτουργίας'],
  ];
  return (
    <div className="lpa">
      <section className="card">
        <h2>Κατάσταση</h2>
        <ol className="ads-steps">{steps.map(([ok, l]) => <li key={l} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '·'}</span>{l}</li>)}</ol>
        <label className="lpa-switch"><input type="checkbox" checked={s.on} disabled={!s.client} onChange={(e) => set({ on: e.target.checked })} />
          <span><b>{s.on ? 'Οι διαφημίσεις είναι ενεργές' : 'Οι διαφημίσεις είναι κλειστές'}</b><small>{s.client ? 'Με ένα κλικ τις κλείνεις παντού, χωρίς να χάσεις τις ρυθμίσεις.' : 'Βάλε πρώτα τον κωδικό εκδότη.'}</small></span></label>
        <label className="lpa-switch"><input type="checkbox" checked={s.verify || s.on} disabled={s.on || !s.client} onChange={(e) => set({ verify: e.target.checked })} />
          <span><b>Κώδικας AdSense στις σελίδες</b><small>{s.on ? 'Φορτώνεται πάντα όσο οι διαφημίσεις είναι ανοιχτές.' : 'Χρειάζεται για να επαληθεύσει η Google τον ιστότοπο. Μόνος του δεν δείχνει διαφημίσεις (κράτα κλειστές τις «Αυτόματες διαφημίσεις» στο AdSense).'}</small></span></label>
        <label className="lpa-switch"><input type="checkbox" checked={s.test} onChange={(e) => set({ test: e.target.checked })} />
          <span><b>Δοκιμαστική λειτουργία</b><small>Οι διαφημίσεις φαίνονται αλλά δεν μετράνε (ούτε πληρώνουν). Κλείσ’ την όταν η Google εγκρίνει τον ιστότοπο.</small></span></label>
      </section>

      <section className="card"><h2>Λογαριασμός AdSense</h2>
        <div className="fld"><label htmlFor="ad-c">Κωδικός εκδότη (Publisher ID)</label>
          <input id="ad-c" value={s.client} onChange={(e) => set({ client: e.target.value.trim() })} placeholder="ca-pub-0000000000000000" spellCheck={false} />
          <small className="muted">Στο AdSense: Λογαριασμός → Πληροφορίες λογαριασμού. Με αυτόν, ο ιστότοπος βάζει αυτόματα το meta επιβεβαίωσης και το /ads.txt.</small></div>
        {s.client && <p className="muted">Έλεγχος: <a href="/ads.txt" target="_blank" rel="noopener noreferrer">/ads.txt ↗</a></p>}
        <div className="fld"><label htmlFor="ad-age">Ηλικία αναγνωστών (για την Google)</label>
          <select id="ad-age" value={s.age} onChange={(e) => set({ age: +e.target.value })}><option value={1}>Παιδιά (το πιο αυστηρό — προτείνεται)</option><option value={2}>Έφηβοι</option></select>
          <small className="muted">Οι αναγνώστες μας είναι 12–15 ετών, οπότε κάθε διαφήμιση ζητιέται «για ανήλικους»: χωρίς παρακολούθηση και διαφημίσεις με βάση ενδιαφέροντα, με φιλτραρισμένο περιεχόμενο. Δεν κλείνει.</small></div>
        <div className="fld"><label htmlFor="ad-l">Ετικέτα πάνω από κάθε διαφήμιση</label><input id="ad-l" maxLength={30} value={s.label} onChange={(e) => set({ label: e.target.value })} /></div>
      </section>

      <section className="card"><h2>Θέσεις</h2>
        <p className="muted">Για κάθε θέση φτιάξε στο AdSense μια «Μονάδα διαφήμισης → Display» και επικόλλησε εδώ τον αριθμό από το <code>data-ad-slot</code>. Μπορείς να βάλεις τον ίδιο αριθμό σε πολλές θέσεις.</p>
        <table className="tbl ads-tbl"><thead><tr><th>Θέση</th><th>Ενεργή</th><th>Κωδικός μονάδας (data-ad-slot)</th></tr></thead>
          <tbody>{AD_PLACES.map(([k, l]) => (
            <tr key={k}><td>{l}</td><td><input type="checkbox" aria-label={`Ενεργή: ${l}`} checked={!!s.places[k]} onChange={(e) => set({ places: { ...s.places, [k]: e.target.checked } })} /></td>
              <td><input value={s.slots[k]} inputMode="numeric" placeholder="π.χ. 1234567890" aria-label={`Κωδικός μονάδας: ${l}`} onChange={(e) => set({ slots: { ...s.slots, [k]: e.target.value.replace(/\D/g, '').slice(0, 12) } })} /></td></tr>))}</tbody></table>
        <div className="lpa-2">
          <div className="fld"><label htmlFor="ad-e">Λίστα άρθρων: μία διαφήμιση κάθε</label><select id="ad-e" value={s.every} onChange={(e) => set({ every: +e.target.value })}>{[3, 4, 6, 8, 9, 12].map((n) => <option key={n} value={n}>{n} άρθρα</option>)}</select></div>
          <div className="fld"><label htmlFor="ad-m">Άρθρο: «μέσα στο κείμενο» μετά από</label><select id="ad-m" value={s.midAfter} onChange={(e) => set({ midAfter: +e.target.value })}>{[2, 3, 4, 5, 6, 8].map((n) => <option key={n} value={n}>{n} παραγράφους</option>)}</select></div>
        </div>
        <label className="chk"><input type="checkbox" checked={s.landing} onChange={(e) => set({ landing: e.target.checked })} /> Διαφημίσεις και στη σελίδα υποδοχής /welcome (όχι προτεινόμενο: εκεί έρχονται όσοι πατάνε τις δικές μας διαφημίσεις)</label>
        <p className="muted">Ποτέ διαφημίσεις: στον πίνακα σύνταξης, στους λογαριασμούς μαθητών, στα παιχνίδια, στη φόρμα επικοινωνίας, στο giveaway, στα μηνύματα και στο Wrapped.</p>
      </section>

      <section className="card ads-help"><h2>Πριν τις ανοίξεις</h2>
        <ol>
          <li>Ο λογαριασμός AdSense πρέπει να είναι στο όνομα ενήλικα (18+) και τα χρήματα πάνε σε εκείνον.</li>
          <li>Ζήτα την έγκριση του Διευθυντή/του Συλλόγου Διδασκόντων: είναι μαθητική εφημερίδα δημόσιου σχολείου και οι διαφημίσεις σε σχολικές δραστηριότητες μπορεί να έχουν περιορισμούς. Συμφωνήστε και πού θα πάνε τα έσοδα.</li>
          <li>Στο AdSense → Απόρρητο και μηνύματα, ενεργοποίησε το μήνυμα για τους «Ευρωπαϊκούς κανονισμούς» (συγκατάθεση cookies). Η Google το απαιτεί για επισκέπτες από την Ευρώπη και εμφανίζεται αυτόματα.</li>
          <li>Πρόσθεσε στη σελίδα «Απόρρητο» ότι ο ιστότοπος δείχνει διαφημίσεις Google για ανήλικους, χωρίς εξατομίκευση.</li>
          <li>Στο AdSense → Ιστότοποι, πρόσθεσε το osaden.gr και πάτα «Αίτημα ελέγχου». Η έγκριση παίρνει από λίγες μέρες έως μερικές εβδομάδες.</li>
          <li>Άφησε κλειστές τις «Αυτόματες διαφημίσεις» στο AdSense: τις θέσεις τις ελέγχεις από εδώ.</li>
        </ol>
      </section>

      <div className={`lpa-save${dirty ? ' on' : ''}`}><span>{dirty ? 'Έχεις αλλαγές που δεν αποθηκεύτηκαν.' : 'Όλα αποθηκευμένα.'}</span>
        <button type="button" className="btn btn-ghost sm" onClick={load} disabled={!dirty}>Ακύρωση</button><button type="button" className="btn btn-primary sm" onClick={save} disabled={!dirty}>Αποθήκευση</button></div>
    </div>);
}
