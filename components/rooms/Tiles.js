'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '../Icons';

/** Ποιοι μιλάνε τώρα (ανάλυση έντασης ήχου με WebAudio, ελαφριά: 4 φορές το δευτερόλεπτο). */
export function useSpeaking(streams) {
  const [set, setSet] = useState(new Set()), ctx = useRef(null), nodes = useRef(new Map());
  useEffect(() => {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    const c = (ctx.current ||= new AC());
    const ids = new Set(Object.keys(streams));
    for (const [id, n] of nodes.current) if (!ids.has(id) || n.stream !== streams[id]) { try { n.src.disconnect(); } catch {} nodes.current.delete(id); }
    for (const id of ids) {
      const st = streams[id]; if (!st || nodes.current.has(id) || !st.getAudioTracks().length) continue;
      try { const src = c.createMediaStreamSource(st), an = c.createAnalyser(); an.fftSize = 512; src.connect(an); nodes.current.set(id, { src, an, stream: st, buf: new Uint8Array(an.fftSize), lvl: 0 }); } catch {}
    }
  }, [streams]);
  useEffect(() => {
    const t = setInterval(() => {
      if (ctx.current?.state === 'suspended') ctx.current.resume().catch(() => {});
      const on = new Set();
      for (const [id, n] of nodes.current) { n.an.getByteTimeDomainData(n.buf); let s = 0; for (const v of n.buf) s += (v - 128) * (v - 128); const rms = Math.sqrt(s / n.buf.length); n.lvl = n.lvl * 0.5 + rms * 0.5; if (n.lvl > 6) on.add(+id); }
      setSet((old) => (old.size === on.size && [...on].every((x) => old.has(x)) ? old : on));
    }, 250);
    return () => clearInterval(t);
  }, []);
  return set;
}

/** Ένα «παράθυρο» συμμετέχοντα: βίντεο ή αρχικό γράμμα, όνομα, μικρόφωνο, χέρι, ποιότητα σύνδεσης. */
export function Tile({ p, stream, local, localTrack, mirror, speaking, conn, onPin, pinned, big, small, mini, screen }) {
  const v = useRef(null), a = useRef(null);
  const [hasVideo, setHasVideo] = useState(false);
  useEffect(() => {
    const el = v.current; if (!el) return;
    const s = local ? (localTrack ? new MediaStream([localTrack]) : null) : stream;
    if (el.srcObject !== s) el.srcObject = s;
    const check = () => setHasVideo(!!s && s.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted));
    check(); const tr = s?.getVideoTracks() || []; tr.forEach((t) => { t.addEventListener('mute', check); t.addEventListener('unmute', check); t.addEventListener('ended', check); });
    s?.addEventListener?.('addtrack', check); s?.addEventListener?.('removetrack', check);
    const iv = setInterval(check, 1500);
    return () => { clearInterval(iv); tr.forEach((t) => { t.removeEventListener('mute', check); t.removeEventListener('unmute', check); t.removeEventListener('ended', check); }); };
  }, [stream, local, localTrack]);
  // ο ήχος των άλλων παίζει σε ξεχωριστό <audio> (ώστε να ακούγεται και όταν το βίντεο είναι κρυφό)
  useEffect(() => { const el = a.current; if (!el || local) return; if (el.srcObject !== stream) el.srcObject = stream || null; el.play?.().catch(() => {}); }, [stream, local]);
  const showVideo = hasVideo && (p.cam || p.sharing);
  const bad = !local && (conn === 'failed' || conn === 'disconnected');
  const connecting = !local && !stream && conn !== 'connected';
  return (
    <figure className={`rm-tile${speaking ? ' talk' : ''}${big ? ' big' : ''}${small ? ' small' : ''}${mini ? ' mini' : ''}${showVideo ? ' vid' : ''}${screen && p.sharing ? ' scr' : ''}`} style={{ '--pc': p.color }} onDoubleClick={onPin}>
      <video ref={v} autoPlay playsInline muted className={mirror ? 'mirror' : ''} hidden={!showVideo} />
      {!local && <audio ref={a} autoPlay />}
      {!showVideo && <span className="rm-av">{p.name.slice(0, 1)}</span>}
      <figcaption>
        {!p.mic && <Icon name="micOff" size={14} />}
        <b>{p.name}{local && ' (εσύ)'}</b>
        {p.role === 'host' && !mini && <em>οικοδεσπότης</em>}
        {p.sharing && !mini && <em>οθόνη</em>}
      </figcaption>
      {p.hand && <span className="rm-tile-hand" title="Σήκωσε χέρι"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4.5-3 8-7 8-3 0-4.5-1.6-6-4l-1.6-2.8a1.4 1.4 0 0 1 2.4-1.4L8 15" /></svg></span>}
      {(bad || connecting) && !mini && <span className="rm-tile-net">{bad ? 'Σύνδεση…' : 'Σύνδεση με ' + p.name + '…'}</span>}
      {onPin && !mini && !small && <button type="button" className={`rm-pin${pinned ? ' on' : ''}`} onClick={onPin} aria-label={pinned ? 'Ξεκαρφίτσωμα' : 'Καρφίτσωμα'} title={pinned ? 'Ξεκαρφίτσωμα' : 'Μεγάλο στην οθόνη'}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3z" /></svg></button>}
    </figure>
  );
}
