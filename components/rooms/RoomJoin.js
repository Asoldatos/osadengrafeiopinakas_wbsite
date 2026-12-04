'use client';
import { useEffect, useState } from 'react';
import Mascot from '../Mascot';
import Icon from '../Icons';
import { saveSession, allSessions, dropSession } from '@/lib/roomClient';
import RoomApp from './RoomApp';
import { useMediaPerm, PermNote } from './MediaPerm';

/** Είσοδος από σύνδεσμο πρόσκλησης (/r/…): μόνο όνομα και «Είσοδος». Χωρίς λογαριασμό, χωρίς κωδικό. */
export default function RoomJoin({ link, logo, siteName, defaultName = '' }) {
  const [session, setSession] = useState(null), [info, setInfo] = useState(null), [err, setErr] = useState(''), [name, setName] = useState(''), [busy, setBusy] = useState(false), [ready, setReady] = useState(false);
  // άδεια για μικρόφωνο/κάμερα: τη ζητάμε ΑΜΕΣΩΣ μόλις φανεί ότι ο σύνδεσμος ισχύει (όχι αργότερα)
  const [perm, ask] = useMediaPerm(!!info);
  useEffect(() => {
    try { setName(localStorage.getItem('osaden-room-name') || defaultName); } catch { setName(defaultName); }
    const s = allSessions().find((x) => x.link === link); // ήμασταν ήδη μέσα (ή είμαστε ο οικοδεσπότης): συνέχεια
    if (s) { setSession(s); setReady(true); return; }
    fetch(`/api/rooms/join?link=${encodeURIComponent(link)}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setInfo(j); }).catch((e) => setErr(e.message)).finally(() => setReady(true));
  }, [link]); // eslint-disable-line
  const join = async (e) => {
    e.preventDefault(); setErr('');
    if (name.trim().length < 2) { setErr('Γράψε το όνομά σου, για να ξέρουν οι άλλοι ποιος είσαι.'); return; }
    if (perm.state === 'blocked' || perm.state === 'other') ask(true); // με το πάτημα ο browser ξαναρωτά
    setBusy(true);
    try {
      const r = await fetch('/api/rooms/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link, name }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      try { localStorage.setItem('osaden-room-name', name.trim()); } catch {}
      const s = { roomId: j.roomId, pid: j.pid, token: j.token, title: j.title, name: name.trim(), link }; saveSession(s); setSession(s);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (session) return <RoomApp logo={logo} siteName={siteName} session={session} onExit={(ended) => { if (ended) dropSession(session.roomId); window.location.href = '/'; }} />;
  return (
    <div className="rm-shell rj">
      <form className="rm-shell-card rj-card" onSubmit={join}>
        <img src={logo} alt={siteName} className="rj-logo" />
        {!ready ? <div className="rm-spin" /> : info ? <>
          <Mascot mood="wave" size={92} />
          <p className="rm-k">Πρόσκληση σε συνάντηση</p>
          <h1 className="rj-t">{info.title}</h1>
          <p className="rm-muted">Οικοδεσπότης: <b>{info.host}</b>{info.waiting && ' · θα σε δεχτεί μόλις μπεις'}</p>
          <label className="rh-l" htmlFor="rj-name">Το όνομά σου</label>
          <input id="rj-name" className="rh-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder="π.χ. Μαρία Π." autoComplete="nickname" autoFocus />
          <PermNote perm={perm} onAsk={ask} compact />
          {err && <p className="rh-err" role="alert">{err}</p>}
          <button type="submit" className="btn btn-primary rh-go" disabled={busy || info.locked}>{info.locked ? 'Η αίθουσα είναι κλειδωμένη' : busy ? 'Γίνεται είσοδος…' : 'Είσοδος'}{!info.locked && !busy && <Icon name="arrowRight" size={18} />}</button>
          <p className="rh-small"><Icon name="lock" size={14} /> Δεν χρειάζεσαι λογαριασμό. Ο σύνδεσμος είναι προσωρινός.</p>
        </> : <>
          <Mascot mood="confused" size={96} />
          <h1 className="rj-t">Ο σύνδεσμος δεν ισχύει</h1>
          <p className="rm-muted">{err || 'Η αίθουσα έκλεισε ή ο οικοδεσπότης έφτιαξε νέο σύνδεσμο.'} Ζήτα καινούριο σύνδεσμο από αυτόν που σε κάλεσε.</p>
          <a className="btn btn-ghost" href="/">Στην αρχική</a>
        </>}
      </form>
    </div>
  );
}
