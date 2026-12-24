'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/clientUpload';

/** Παραλήπτης: γράψε email/όνομα ή βρες τον από συνδρομητές, νικητές/συμμετοχές giveaway και λογαριασμούς μαθητών. */
export default function RecipientPicker({ form, setField }) {
  const [s, setS] = useState(''), [res, setRes] = useState([]), [hist, setHist] = useState(null);
  useEffect(() => {
    if (s.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => api(`/api/admin/direct-email/search?q=${encodeURIComponent(s.trim())}`).then(setRes).catch(() => setRes([])), 250);
    return () => clearTimeout(t);
  }, [s]);
  const email = String(form.to_email || '').trim().toLowerCase();
  useEffect(() => {
    if (!/@.+\./.test(email)) { setHist(null); return; }
    const t = setTimeout(() => api(`/api/admin/direct-email/history?email=${encodeURIComponent(email)}`).then((r) => setHist(r.filter((x) => x.id !== form.id))).catch(() => setHist(null)), 400);
    return () => clearTimeout(t);
  }, [email, form.id]);
  return (
    <div className="fld dm-to">
      <label htmlFor="dm-find">Παραλήπτης<small>Ένας άνθρωπος. Βρες τον ή γράψε το email του.</small></label>
      <input id="dm-find" type="search" placeholder="Αναζήτηση: όνομα ή email (συνδρομητές, giveaways, μαθητές)…" value={s} onChange={(e) => setS(e.target.value)} />
      {res.length > 0 && <ul className="dm-res">{res.map((r, i) => (
        <li key={i}><button type="button" onClick={() => { setField('to_email', r.email); setField('to_name', r.name || ''); setS(''); setRes([]); }}>
          <b>{r.name || r.email}</b> <span>{r.email}</span> <em>{r.source}</em></button></li>))}</ul>}
      <div className="dm-row">
        <div><label htmlFor="dm-email" className="small">Email</label><input id="dm-email" type="email" value={form.to_email || ''} onChange={(e) => setField('to_email', e.target.value)} placeholder="onoma@example.com" /></div>
        <div><label htmlFor="dm-name" className="small">Όνομα (για το «Γεια σου …!»)</label><input id="dm-name" type="text" value={form.to_name || ''} onChange={(e) => setField('to_name', e.target.value)} placeholder="π.χ. Αντρέας" /></div>
      </div>
      {hist && hist.length > 0 && <div className="dm-hist small"><b>Προηγούμενα μηνύματα σε αυτό το email:</b>
        <ul>{hist.slice(0, 5).map((h) => <li key={h.id}>{h.status === 'sent' ? 'Εστάλη: ' : h.status === 'failed' ? 'Απέτυχε: ' : 'Πρόχειρο: '}{h.subject}{h.sent_at && <> · {new Date(h.sent_at).toLocaleDateString('el-GR')}</>}</li>)}</ul></div>}
    </div>
  );
}
