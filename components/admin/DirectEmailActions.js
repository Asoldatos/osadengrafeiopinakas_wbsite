'use client';
import { useState } from 'react';
import { api, toast } from '@/lib/clientUpload';
import Mascot from '../Mascot';

/** Προεπισκόπηση, δοκιμή στον εαυτό σου, αποστολή στον έναν παραλήπτη, αντιγραφή ως πρότυπο. */
export default function DirectEmailActions({ row, reload, canSend, myEmail }) {
  const [m, setM] = useState(null), [html, setHtml] = useState(''), [mobile, setMobile] = useState(false), [to, setTo] = useState(myEmail || ''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const close = () => { if (!busy) { setM(null); reload?.(); } };
  const open = async (k) => {
    setErr(''); setM(k);
    if (k === 'preview') { setHtml(''); try { setHtml((await api('/api/admin/direct-email/preview', { method: 'POST', body: { id: row.id } })).html); } catch (e) { setErr(e.message); } }
  };
  const test = async () => { setBusy(true); setErr(''); try { await api('/api/admin/direct-email/test', { method: 'POST', body: { id: row.id, to } }); toast('Η δοκιμή στάλθηκε! Έλεγξε το email σου (και τα ανεπιθύμητα).', 'celebrate'); setBusy(false); setM(null); } catch (e) { setErr(e.message); setBusy(false); } };
  const send = async () => { setBusy(true); setErr(''); try { await api('/api/admin/direct-email/send', { method: 'POST', body: { id: row.id } }); toast(`Στάλθηκε στο ${row.to_email}!`, 'celebrate'); setBusy(false); setM(null); reload?.(); } catch (e) { setErr(e.message); setBusy(false); } };
  const dup = async () => { try { await api('/api/admin/direct-email/duplicate', { method: 'POST', body: { id: row.id } }); toast('Δημιουργήθηκε αντίγραφο (πρόχειρο, χωρίς παραλήπτη). Άνοιξέ το για να διαλέξεις παραλήπτη.'); reload?.(); } catch (e) { toast(e.message, 'oops'); } };
  const canGo = row.status === 'draft' || row.status === 'failed';
  return (
    <>
      <button type="button" className="btn btn-ghost sm" onClick={() => open('preview')}>Προεπισκόπηση</button>
      <button type="button" className="btn btn-ghost sm" onClick={() => open('test')}>Δοκιμή</button>
      <button type="button" className="btn btn-ghost sm" onClick={dup} title="Νέο πρόχειρο με το ίδιο περιεχόμενο, για άλλον παραλήπτη">Αντιγραφή</button>
      {canSend && canGo && <button type="button" className="btn btn-primary sm" onClick={() => open('send')}>{row.status === 'failed' ? 'Ξαναδοκιμή' : 'Αποστολή'}</button>}
      {m && <div className="modal-back" onClick={close}><div className={`modal${m === 'preview' ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={row.subject} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" onClick={close} aria-label="Κλείσιμο">✕</button>
        {m === 'preview' && <><h3>Προεπισκόπηση: {row.subject}</h3><p className="small muted">Προς: {row.to_name ? `${row.to_name} · ` : ''}{row.to_email || '(δεν έχει οριστεί παραλήπτης)'}</p>
          <div className="seg mb"><button type="button" className={!mobile ? 'on' : ''} onClick={() => setMobile(false)}>Υπολογιστής</button><button type="button" className={mobile ? 'on' : ''} onClick={() => setMobile(true)}>Κινητό</button></div>
          {err && <p className="err">{err}</p>}{html ? <iframe title="Προεπισκόπηση email" className={`mailprev${mobile ? ' mobile' : ''}`} sandbox="" srcDoc={html} /> : !err && <p>Φόρτωση…</p>}</>}
        {m === 'test' && <><h3>Δοκιμή</h3><p>Στείλ' το πρώτα στον εαυτό σου, για να δεις πώς φαίνεται. Ο παραλήπτης δεν λαμβάνει τίποτα.</p>
          <div className="fld"><label htmlFor="dt">Email για τη δοκιμή</label><input id="dt" type="email" value={to} onChange={(e) => setTo(e.target.value)} autoFocus /></div>
          {err && <p className="err" role="alert">{err}</p>}<button type="button" className="btn btn-primary" onClick={test} disabled={busy || !to}>{busy ? 'Αποστολή…' : 'Στείλε δοκιμή'}</button></>}
        {m === 'send' && <><div className="center"><Mascot mood={busy ? 'work' : 'phone'} size={90} /></div><h3>Αποστολή προσωπικού email</h3>
          <p>Θα σταλεί <b>τώρα</b> στο:</p><p className="dm-big"><b>{row.to_name || '—'}</b><br />{row.to_email || <span className="err">Λείπει το email: άνοιξε «Επεξεργασία» και διάλεξε παραλήπτη.</span>}</p>
          <p className="small"><b>Θέμα:</b> {row.subject}</p>
          <p className="muted small">Στέλνεται μία φορά και δεν ανακαλείται. Έχεις στείλει δοκιμή στον εαυτό σου;</p>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="btns"><button type="button" className="btn btn-primary" onClick={send} disabled={busy || !row.to_email}>{busy ? 'Αποστολή…' : 'Αποστολή τώρα'}</button></div></>}
      </div></div>}
    </>
  );
}
