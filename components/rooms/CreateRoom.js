'use client';
import { useState } from 'react';
import Icon from '../Icons';
import { saveSession } from '@/lib/roomClient';

/** Μικρό κουμπί/φόρμα «Νέα αίθουσα»: φτιάχνει αίθουσα και ανοίγει τον προσωρινό σύνδεσμό της (ο δημιουργός μπαίνει ως οικοδεσπότης). */
export default function CreateRoom({ defaultName = '', compact = false, onCreated }) {
  const [open, setOpen] = useState(false), [title, setTitle] = useState(''), [waiting, setWaiting] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const create = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/rooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, waiting, name: defaultName }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      saveSession({ roomId: j.room.id, pid: j.pid, token: j.token, title: j.room.title, name: defaultName, host: true, link: j.room.code });
      const url = `/r/${j.room.code}`;
      if (onCreated) onCreated(j, url); else window.location.href = url;
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (!open) return <button type="button" className={compact ? 'btn btn-primary sm' : 'mini mini-big c-room'} onClick={() => setOpen(true)}>{compact ? <><Icon name="video" size={16} /> Νέα αίθουσα</> : <><span aria-hidden="true"><Icon name="video" size={26} /></span><b>Νέα αίθουσα</b><small>Online συνάντηση με βίντεο και κοινά έγγραφα</small></>}</button>;
  return (
    <div className="rm-modal-back" onClick={() => !busy && setOpen(false)}><form className="rm-modal cr" onSubmit={create} onClick={(e) => e.stopPropagation()}>
      <h2>Νέα αίθουσα</h2>
      <p className="rm-muted">Θα πάρεις έναν προσωρινό σύνδεσμο. Όποιος τον έχει, μπαίνει με το όνομά του, χωρίς λογαριασμό.</p>
      <label className="rh-l" htmlFor="cr-title">Θέμα συνάντησης</label>
      <input id="cr-title" className="rh-in" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="π.χ. Συμβούλιο τάξης Β2" autoFocus />
      <label className="rh-check"><input type="checkbox" checked={waiting} onChange={(e) => setWaiting(e.target.checked)} /><span><b>Αίθουσα αναμονής</b><small>Όποιος ανοίγει τον σύνδεσμο περιμένει να τον δεχτείς (προτείνεται).</small></span></label>
      {err && <p className="rh-err" role="alert">{err}</p>}
      <div className="rm-mbtns"><button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Άκυρο</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Δημιουργία…' : 'Δημιουργία και είσοδος'}</button></div>
    </form></div>
  );
}
