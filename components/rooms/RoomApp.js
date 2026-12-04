'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../Icons';
import Mascot from '../Mascot';
import { roomApi, connectRoom, DocSync, saveSession, dropSession } from '@/lib/roomClient';
import { Mesh } from '@/lib/roomRtc';
import { blip } from '@/lib/chatClient';
import CoWork from './CoWork';
import { Tile, useSpeaking } from './Tiles';
import { useMediaPerm, PermNote, MicMeter } from './MediaPerm';
import { getTrack, addTrack, dropTrack, releaseMedia, unblockSteps } from '@/lib/roomMedia';

/* =====================================================================================
   Η αίθουσα: συνάντηση (βίντεο/ήχος/οθόνη), Co-Work (κοινά έγγραφα + εργασίες), συνομιλία, συμμετέχοντες.
   Όλα τρέχουν ταυτόχρονα: η κλήση δεν κόβεται όταν περνάς στο Co-Work ή ανοίγεις τη συνομιλία.
   ===================================================================================== */
const REACTIONS = ['👍', '👏', '❤️', '😂', '😮', '🎉', '🤔', '✅'];
const I = ({ d, s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const PATH = {
  screen: 'M3 5h18v11H3zM8 20h8M12 16v4M9.5 10.5 12 8l2.5 2.5M12 8v5', hand: 'M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7c0 4.5-3 8-7 8-3 0-4.5-1.6-6-4l-1.6-2.8a1.4 1.4 0 0 1 2.4-1.4L8 15',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', exitFull: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  crown: 'M4 18h16M5 16 3.5 7l5 3.5L12 5l3.5 5.5 5-3.5L19 16z', copy: 'M8 8h11v13H8zM5 16V3h11', smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01',
  pin: 'M12 17v5M9 3h6l-1 6 3 3H7l3-3z', dl: 'M12 4v11M7 10l5 5 5-5M5 20h14',
};
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function RoomApp({ session, onExit, logo = '/brand/logo_text.png', siteName = '' }) {
  const api = useMemo(() => roomApi(session.roomId, session.token), [session.roomId, session.token]);
  const [phase, setPhase] = useState('loading'), [err, setErr] = useState('');
  const [room, setRoom] = useState(null), [me, setMe] = useState(null), [people, setPeople] = useState([]), [docs, setDocs] = useState([]), [cats, setCats] = useState([]), [tasks, setTasks] = useState([]), [msgs, setMsgs] = useState([]);
  const [live, setLive] = useState(false), [view, setView] = useState('meeting'), [panel, setPanel] = useState(null), [unread, setUnread] = useState(0);
  const [mic, setMic] = useState(false), [cam, setCam] = useState(false), [share, setShare] = useState(false), [hand, setHand] = useState(false);
  const [remote, setRemote] = useState({}), [conn, setConn] = useState({}), [floats, setFloats] = useState([]), [cursors, setCursors] = useState({});
  const [pinned, setPinned] = useState(null), [menu, setMenu] = useState(null), [modal, setModal] = useState(null), [toasts, setToasts] = useState([]), [full, setFull] = useState(false), [since, setSince] = useState(0);
  const [lobby, setLobby] = useState({ mic: true, cam: true }), [docRev, setDocRev] = useState(0), [permKind, setPermKind] = useState('audio');
  const root = useRef(null), mesh = useRef(null), seenE = useRef(new Set()), seenS = useRef(new Set()), lastE = useRef(0), lastS = useRef(0);
  const tracks = useRef({ audio: null, cam: null, screen: null }), syncs = useRef(new Map()), meRef = useRef(null), panelRef = useRef(null), ice = useRef([]), startedAt = useRef(Date.now());
  meRef.current = me; panelRef.current = panel;
  const waitRef = useRef(false); waitRef.current = people.some((p) => p.status === 'waiting');
  const presentRef = useRef([]); presentRef.current = people.filter((p) => p.status === 'in').map((p) => p.id);
  const fns = useRef({}), liveRef = useRef(false); liveRef.current = live;

  const toast = useCallback((msg, kind = '') => { const id = Math.random(); setToasts((t) => [...t.slice(-3), { id, msg, kind }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200); }, []);
  const upsert = (p) => setPeople((ps) => { const i = ps.findIndex((x) => x.id === p.id); if (i < 0) return [...ps, p]; const n = [...ps]; n[i] = { ...n[i], ...p }; return n; });

  /* ---------- φόρτωση κατάστασης ---------- */
  const load = useCallback(async () => {
    try {
      const s = await api('');
      if (s.waiting) { setMe(s.me); setRoom(s.room); setPhase('waiting'); return; }
      setRoom(s.room); setMe(s.me); setPeople(s.people); setTasks(s.tasks); setMsgs(s.msgs); ice.current = s.ice;
      lastE.current = Math.max(lastE.current, s.lastEvent); lastS.current = Math.max(lastS.current, s.lastSignal);
      const m = new Map(); for (const d of s.docs) { const old = syncs.current.get(d.id); if (old) { old.dead = true; } m.set(d.id, new DocSync({ api, doc: d, me: s.me.id, onText: () => setDocRev((x) => x + 1), onResync: () => toast('Το έγγραφο συγχρονίστηκε ξανά.') })); }
      syncs.current = m; setDocs(s.docs.map(({ body, version, ...meta }) => meta)); setCats(s.categories || []);
      saveSession({ ...session, title: s.room.title, host: s.me.role === 'host' });
      setPhase((p) => (p === 'in' ? 'in' : 'lobby'));
    } catch (e) {
      if (e.data?.gone || e.data?.ended || e.data?.kicked || e.data?.denied) dropSession(session.roomId);
      setErr(e.message); setPhase(e.data?.ended ? 'ended' : e.data?.kicked ? 'kicked' : e.data?.network || e.status >= 500 ? 'neterr' : 'error');
    }
  }, [api]); // eslint-disable-line
  useEffect(() => { load(); }, [load]);

  /* ---------- γεγονότα αίθουσας ---------- */
  const onEvent = useCallback((name, d) => {
    if (d?._e) { if (seenE.current.has(d._e)) return; seenE.current.add(d._e); if (d._e > lastE.current) lastE.current = d._e; }
    const myId = meRef.current?.id;
    switch (name) {
      case 'person': {
        const p = d.p; upsert(p);
        if (p.id === myId) setMe((m) => ({ ...m, ...p }));
        else if (p.status === 'waiting' && meRef.current?.role === 'host') { toast(`${p.name} περιμένει να μπει.`, 'knock'); blip(740, 0.18, 0.1); }
        break;
      }
      case 'left': setPeople((ps) => ps.filter((x) => x.id !== d.pid)); mesh.current?.drop(d.pid); if (d.pid === myId && d.kicked) setPhase('kicked'); break;
      case 'chat': setMsgs((m) => (m.some((x) => x.id === d.m.id) ? m : [...m.slice(-300), d.m])); if (d.m.pid !== myId) { if (panelRef.current !== 'chat') { setUnread((u) => u + 1); blip(920, 0.08, 0.05); } } break;
      case 'react': { const id = Math.random(); setFloats((f) => [...f.slice(-14), { id, pid: d.pid, e: d.e, x: 10 + Math.random() * 80 }]); setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 2600); break; }
      case 'task': setTasks((ts) => { const i = ts.findIndex((x) => x.id === d.t.id); if (i < 0) return [...ts, d.t]; const n = [...ts]; n[i] = d.t; return n; }); break;
      case 'task_del': setTasks((ts) => ts.filter((x) => x.id !== d.id)); break;
      case 'doc': if (!syncs.current.has(d.d.id)) { syncs.current.set(d.d.id, new DocSync({ api, doc: d.d, me: myId, onText: () => setDocRev((x) => x + 1) })); setDocs((ds) => [...ds, (({ body, version, ...meta }) => meta)(d.d)]); } break;
      case 'doc_title': setDocs((ds) => ds.map((x) => (x.id === d.id ? { ...x, title: d.title } : x))); break;
      case 'doc_meta': { const { id: did, by, _e, ...rest } = d; setDocs((ds) => ds.map((x) => (x.id === did ? { ...x, ...rest } : x))); break; }
      case 'doc_del': syncs.current.delete(d.id); setDocs((ds) => ds.filter((x) => x.id !== d.id)); break;
      case 'op': { const s = syncs.current.get(d.doc); if (s) s.server(d.v, d.op, d.pid, d.cid || null); if (d.sel && d.pid !== myId) setCursors((c) => ({ ...c, [d.pid]: { doc: d.doc, a: d.sel[0], b: d.sel[1], v: d.v, at: Date.now() } })); break; }
      case 'cursor': if (d.pid !== myId) setCursors((c) => ({ ...c, [d.pid]: { doc: d.doc, a: d.a, b: d.b, v: d.v, at: Date.now() } })); break;
      case 'room': setRoom((r) => ({ ...r, ...d.r })); break;
      case 'ended': setPhase('ended'); dropSession(session.roomId); break;
      default:
    }
  }, [api]); // eslint-disable-line
  const onSignal = useCallback((s) => {
    if (s.id) { if (seenS.current.has(s.id)) return; seenS.current.add(s.id); if (s.id > lastS.current) lastS.current = s.id; }
    if (['offer', 'answer', 'ice', 'hello', 'bye'].includes(s.kind)) { mesh.current?.onSignal(s.from, s.kind, s.data); return; }
    if (s.kind === 'knock') return; // (η ειδοποίηση εμφανίζεται ήδη από το γεγονός «person»)
    if (s.kind === 'status') { if (s.data.status === 'kicked') setPhase('kicked'); else if (s.data.status === 'denied') setPhase('denied'); else if (s.data.status === 'in') load(); return; }
    if (s.kind === 'cmd') {
      if (s.data.do === 'mute') { fns.current.setMicOn(false); toast('Ο οικοδεσπότης έκλεισε το μικρόφωνό σου.'); }
      if (s.data.do === 'cam_off') { fns.current.setCamOn(false); toast('Ο οικοδεσπότης έκλεισε την κάμερά σου.'); }
      if (s.data.do === 'stop_share') { fns.current.stopShare(); toast('Ο οικοδεσπότης σταμάτησε την κοινή χρήση της οθόνης σου.'); }
    }
  }, [load]); // eslint-disable-line

  /* ---------- αναμονή έγκρισης ---------- */
  useEffect(() => {
    if (phase !== 'waiting') return;
    const t = setInterval(async () => { try { const r = await api('/poll'); if (r.status === 'in') load(); } catch (e) { if (e.data?.denied) setPhase('denied'); else if (e.data?.ended) setPhase('ended'); } }, 1200);
    return () => clearInterval(t);
  }, [phase, api, load]);

  /* ---------- μέσα στην αίθουσα: ζωντανή σύνδεση + εφεδρικό polling + παλμός ---------- */
  useEffect(() => {
    if (phase !== 'in') return;
    let alive = true;
    const stop = connectRoom({ api, onState: setLive, onEvent: (ch, name, d) => { if (name === 'sig') onSignal(d); else onEvent(name, d); } });
    const tick = async () => {
      try { const r = await api(`/poll?e=${lastE.current}&s=${lastS.current}`); if (!alive) return; r.events.forEach((e) => onEvent(e.name, { ...e.data, _e: e.id })); r.signals.forEach(onSignal); }
      catch (e) { if (e.data?.ended) setPhase('ended'); else if (e.data?.kicked) setPhase('kicked'); else if (e.data?.gone) { setErr(e.message); setPhase('error'); } else console.warn('poll', e?.message || e); }
    };
    // γρήγορος έλεγχος (1″) χωρίς Ably· με Ably κάθε 3″ ως δίχτυ ασφαλείας (και 1″ όταν κάποιος περιμένει έγκριση)
    let t; const loop = async () => { await tick(); if (alive) t = setTimeout(loop, liveRef.current && !waitRef.current ? 3000 : 1000); };
    loop();
    return () => { alive = false; clearTimeout(t); stop(); };
  }, [phase, api, onEvent, onSignal]);

  /* ---------- WebRTC ---------- */
  useEffect(() => {
    if (phase !== 'in' || !me) return;
    const m = new Mesh({ me: me.id, ice: ice.current, signal: (to, kind, data) => api('/act', { method: 'POST', body: { type: 'signal', to, kind, data } }).catch(() => {}),
      onRemote: (id, s) => setRemote((r) => { const n = { ...r }; if (s) n[id] = s; else delete n[id]; return n; }), onState: (id, st) => setConn((c) => ({ ...c, [id]: st })) });
    m.ready = false; mesh.current = m;
    m.setTracks({ audio: tracks.current.audio, video: tracks.current.screen || tracks.current.cam });
    // Αν ξαναμπαίνουμε (π.χ. ανανέωση σελίδας), λέμε πρώτα «γεια» ώστε οι άλλοι να πετάξουν την παλιά σύνδεση·
    // ΜΕΤΑ ξεκινούν οι νέες κλήσεις (η σειρά των σημάτων είναι εγγυημένη από τον διακομιστή).
    const others = people.filter((p) => p.status === 'in' && p.id !== me.id);
    (async () => {
      if (session.entered) await Promise.all(others.map((p) => api('/act', { method: 'POST', body: { type: 'signal', to: p.id, kind: 'hello', data: {} } }).catch(() => {})));
      if (m.closed) return; m.ready = true; m.sync(presentRef.current); saveSession({ ...session, entered: true });
    })();
    return () => { m.close(); if (mesh.current === m) mesh.current = null; };
  }, [phase, me?.id]); // eslint-disable-line
  const present = people.filter((p) => p.status === 'in');
  const presentKey = present.map((p) => p.id).join(',');
  useEffect(() => { mesh.current?.sync(present.map((p) => p.id)); }, [presentKey]); // eslint-disable-line

  /* ---------- μικρόφωνο / κάμερα / οθόνη ---------- */
  // η τρέχουσα κατάσταση μέσων σε ref + αποστολή με σειρά, ώστε να μη «νικήσει» ποτέ μια παλιότερη τιμή
  const media = useRef({ mic: false, cam: false, sharing: false }), chain = useRef(Promise.resolve());
  const report = (o) => { Object.assign(media.current, o); const body = { type: 'media', ...media.current }; chain.current = chain.current.then(() => api('/act', { method: 'POST', body }).then((r) => r?.p && upsert(r.p)).catch(() => {})); };
  // σφάλμα από getUserMedia: αν ο browser αρνήθηκε, εξηγούμε ΕΔΩ τι να κάνει (και ξαναρωτάμε με ένα πάτημα)
  const mediaErr = (e, kind) => {
    const n = e?.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') { setPermKind(kind); setModal('perm'); }
    else if (n === 'NotFoundError' || n === 'OverconstrainedError') toast(kind === 'audio' ? 'Δεν βρέθηκε μικρόφωνο σε αυτή τη συσκευή.' : 'Δεν βρέθηκε κάμερα σε αυτή τη συσκευή.', 'err');
    else if (n === 'NotReadableError' || n === 'AbortError') toast(kind === 'audio' ? 'Το μικρόφωνο χρησιμοποιείται από άλλη εφαρμογή.' : 'Η κάμερα χρησιμοποιείται από άλλη εφαρμογή (π.χ. Zoom, Teams).', 'err');
    else toast(kind === 'audio' ? 'Το μικρόφωνο δεν άνοιξε. Δοκίμασε ξανά.' : 'Η κάμερα δεν άνοιξε. Δοκίμασε ξανά.', 'err');
  };
  const setMicOn = async (on) => {
    try {
      if (on && (!tracks.current.audio || tracks.current.audio.readyState !== 'live')) { tracks.current.audio = getTrack('audio') || await addTrack('audio'); await mesh.current?.setTracks({ audio: tracks.current.audio }); }
      if (tracks.current.audio) tracks.current.audio.enabled = on;
      setMic(on); report({ mic: on });
    } catch (e) { mediaErr(e, 'audio'); }
  };
  const setCamOn = async (on) => {
    try {
      if (on) { if (!tracks.current.cam || tracks.current.cam.readyState !== 'live') tracks.current.cam = getTrack('video') || await addTrack('video'); if (!tracks.current.screen) await mesh.current?.setTracks({ video: tracks.current.cam }); }
      else { dropTrack('video'); tracks.current.cam?.stop(); tracks.current.cam = null; if (!tracks.current.screen) await mesh.current?.setTracks({ video: null }); }
      setCam(on); report({ cam: on });
    } catch (e) { mediaErr(e, 'video'); }
  };
  const stopShare = async () => {
    const t = tracks.current.screen; if (!t) return; t.onended = null; t.stop(); tracks.current.screen = null;
    if (mesh.current) { mesh.current.screen = false; await mesh.current.setTracks({ video: tracks.current.cam }); }
    setShare(false); report({ sharing: false });
  };
  const startShare = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) { toast('Η κοινή χρήση οθόνης δεν υποστηρίζεται σε αυτή τη συσκευή.', 'err'); return; }
    if (present.some((p) => p.sharing && p.id !== me.id)) { toast('Κάποιος άλλος δείχνει ήδη την οθόνη του.'); return; }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }); const t = s.getVideoTracks()[0];
      t.contentHint = 'detail'; t.onended = () => stopShare(); tracks.current.screen = t;
      if (mesh.current) { mesh.current.screen = true; await mesh.current.setTracks({ video: t }); }
      setShare(true); setView('meeting'); report({ sharing: true });
    } catch { /* ο χρήστης ακύρωσε */ }
  };
  fns.current = { setMicOn, setCamOn, stopShare };
  const raise = async () => { const up = !hand; setHand(up); try { const r = await api('/act', { method: 'POST', body: { type: 'hand', up } }); upsert(r.p); } catch {} };
  useEffect(() => { if (me) setHand(!!people.find((p) => p.id === me.id)?.hand); }, [people, me?.id]); // eslint-disable-line
  const react = (e) => { api('/act', { method: 'POST', body: { type: 'react', e } }).catch(() => {}); setMenu(null); };

  /* ---------- είσοδος από το «λόμπι» ---------- */
  // η άδεια ζητιέται ΑΜΕΣΩΣ: ήδη στη σελίδα του συνδέσμου, αλλιώς μόλις φανεί το λόμπι ή η αναμονή
  const [perm, askPerm, setPerm] = useMediaPerm(phase === 'lobby' || phase === 'waiting' || phase === 'in');
  const lobbyAudio = perm.audio ? getTrack('audio') : null, lobbyVideo = perm.video ? getTrack('video') : null;
  useEffect(() => { if (perm.state === 'ok' || perm.state === 'partial') setLobby((l) => ({ mic: perm.audio ? l.mic : false, cam: perm.video ? l.cam : false })); }, [perm.state, perm.audio, perm.video]);
  const lobbyToggle = async (kind) => {
    const k = kind === 'audio' ? 'mic' : 'cam', has = kind === 'audio' ? perm.audio : perm.video;
    if (lobby[k]) { setLobby((l) => ({ ...l, [k]: false })); return; }
    if (!has) { try { await addTrack(kind); setPerm((p) => ({ ...p, state: 'ok', [kind]: true })); } catch (e) { const r = await askPerm(true); if (!r[kind]) { mediaErr(e, kind); return; } } }
    setLobby((l) => ({ ...l, [k]: true }));
  };
  const enter = async () => {
    const a = getTrack('audio'), v = getTrack('video');
    tracks.current.audio = a || null; if (a) a.enabled = lobby.mic;
    if (v && lobby.cam) tracks.current.cam = v; else { dropTrack('video'); tracks.current.cam = null; }
    startedAt.current = Date.now(); setPhase('in');
    const m = !!(a && lobby.mic), c = !!tracks.current.cam; setMic(m); setCam(c); report({ mic: m, cam: c });
  };

  /* ---------- χρονόμετρο, πλήρης οθόνη, αποχώρηση ---------- */
  useEffect(() => { if (phase !== 'in') return; const t = setInterval(() => setSince(Math.floor((Date.now() - startedAt.current) / 1000)), 1000); return () => clearInterval(t); }, [phase]);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else root.current?.requestFullscreen?.().catch(() => toast('Η πλήρης οθόνη δεν υποστηρίζεται εδώ.')); };
  const stopAll = () => { Object.values(tracks.current).forEach((t) => t?.stop()); tracks.current = { audio: null, cam: null, screen: null }; releaseMedia(); mesh.current?.close(); };
  useEffect(() => () => stopAll(), []); // eslint-disable-line
  useEffect(() => { const f = () => { if (phase === 'in') fetch(`/api/rooms/${session.roomId}/act`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'x-room-token': session.token }, body: JSON.stringify({ type: 'media', mic: false, cam: false, sharing: false }) }); }; window.addEventListener('pagehide', f); return () => window.removeEventListener('pagehide', f); }, [phase]); // eslint-disable-line
  const leave = async (end = false) => {
    setModal(null);
    try { if (end) await api('/host', { method: 'POST', body: { type: 'end' } }); else await api('/act', { method: 'POST', body: { type: 'leave' } }); } catch {}
    stopAll(); if (document.fullscreenElement) document.exitFullscreen?.();
    if (end) { setPhase('ended'); dropSession(session.roomId); } else { dropSession(session.roomId); onExit(true); }
  };
  const host = (type, extra = {}) => api('/host', { method: 'POST', body: { type, ...extra } }).then((r) => { if (r?.r) setRoom((x) => ({ ...x, ...r.r })); return r; }).catch((e) => toast(e.message, 'err'));

  /* ---------- πληκτρολόγιο ---------- */
  useEffect(() => {
    if (phase !== 'in') return;
    const k = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable; if (typing || !e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'α') { e.preventDefault(); setMicOn(!mic); } if (key === 'v' || key === 'ω') { e.preventDefault(); setCamOn(!cam); }
      if (key === 'h' || key === 'η') { e.preventDefault(); raise(); } if (key === 'c' || key === 'ψ') { e.preventDefault(); setPanel((p) => (p === 'chat' ? null : 'chat')); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }); // eslint-disable-line

  useEffect(() => { if (panel === 'chat') setUnread(0); }, [panel]);
  const speaking = useSpeaking(useMemo(() => ({ ...remote, ...(tracks.current.audio && mic ? { [me?.id]: new MediaStream([tracks.current.audio]) } : {}) }), [remote, mic, me?.id]));
  const isHost = me?.role === 'host';
  const waitingPeople = people.filter((p) => p.status === 'waiting');
  const sharer = present.find((p) => p.sharing);
  const download = () => {
    const out = [`${room.title}\n${new Date().toLocaleString('el-GR')}\nΣυμμετέχοντες: ${present.map((p) => p.name).join(', ')}\n`];
    for (const d of docs) out.push(`\n==== ${d.title} ====\n${syncs.current.get(d.id)?.text || ''}`);
    if (tasks.length) out.push(`\n==== Εργασίες ====\n${tasks.map((t) => `[${t.done ? 'x' : ' '}] ${t.text}${t.assignee ? ` (${t.assignee})` : ''}`).join('\n')}`);
    if (msgs.length) out.push(`\n==== Συνομιλία ====\n${msgs.map((m) => `${new Date(m.at).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })} ${m.name}: ${m.body}`).join('\n')}`);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/plain;charset=utf-8' })); a.download = `${room.title.replace(/[^\p{L}\p{N}]+/gu, '-')}-praktika.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  /* =============================== οθόνες εκτός αίθουσας =============================== */
  const Shell = ({ children }) => <div className="rm-shell"><div className="rm-shell-card">{children}</div></div>;
  if (phase === 'loading') return <Shell><div className="rm-spin" /><p>Σύνδεση στην αίθουσα…</p></Shell>;
  if (phase === 'neterr') return <Shell><Mascot mood="confused" size={110} /><h2>Η σύνδεση δεν ολοκληρώθηκε</h2><p>{err}</p><div className="rm-shell-btns"><button type="button" className="btn btn-primary" onClick={() => { setPhase('loading'); load(); }}>Ξαναδοκίμασε</button></div></Shell>;
  if (phase === 'error' || phase === 'kicked' || phase === 'denied') return <Shell><Mascot mood="confused" size={120} /><h2>{phase === 'kicked' ? 'Βγήκες από την αίθουσα' : phase === 'denied' ? 'Δεν έγινε δεκτή η είσοδος' : 'Δεν ήταν δυνατή η είσοδος'}</h2><p>{phase === 'kicked' ? 'Ο οικοδεσπότης σε αφαίρεσε από τη συνάντηση.' : phase === 'denied' ? 'Ο οικοδεσπότης δεν σε δέχτηκε σε αυτή τη συνάντηση.' : err}</p><button type="button" className="btn btn-primary" onClick={() => { dropSession(session.roomId); onExit(true); }}>Επιστροφή</button></Shell>;
  if (phase === 'ended') return <Shell><Mascot mood="wave" size={120} /><h2>Η συνάντηση τελείωσε</h2><p>Ευχαριστούμε που ήρθες!{room && ' Μπορείς να κατεβάσεις τα πρακτικά (έγγραφα, εργασίες, συνομιλία) πριν φύγεις.'}</p><div className="rm-shell-btns">{room && docs.length > 0 && <button type="button" className="btn btn-ghost" onClick={download}><I d={PATH.dl} s={18} /> Κατέβασε τα πρακτικά</button>}<button type="button" className="btn btn-primary" onClick={() => { stopAll(); onExit(true); }}>Κλείσιμο</button></div></Shell>;
  if (phase === 'waiting') return <Shell><Mascot mood="reading" size={120} /><h2>Περιμένεις να σε βάλει ο οικοδεσπότης</h2><p>Αίθουσα «{room?.title}». Μόλις σε δεχτεί, θα μπεις αυτόματα.</p><div className="rm-dots"><i /><i /><i /></div><PermNote perm={perm} onAsk={askPerm} /><button type="button" className="btn btn-ghost" onClick={() => leave(false)}>Ακύρωση</button></Shell>;
  if (phase === 'lobby') return (
    <div className="rm-shell"><div className="rm-lobby">
      <div className="rm-lobby-prev">{lobbyVideo && lobby.cam ? <video autoPlay muted playsInline ref={(el) => { if (el && el.srcObject?.getVideoTracks()[0] !== lobbyVideo) el.srcObject = new MediaStream([lobbyVideo]); }} /> : <div className="rm-lobby-off"><span className="rm-av" style={{ '--pc': me?.color }}>{(me?.name || '?').slice(0, 1)}</span><small>{perm.state === 'asking' ? 'Περιμένουμε την άδεια του browser…' : 'Η κάμερα είναι κλειστή'}</small></div>}
        {lobbyAudio && lobby.mic && <div className="rm-lobby-lv"><Icon name="mic" size={14} /><MicMeter track={lobbyAudio} /></div>}
        <div className="rm-lobby-ctl">
          <button type="button" className={`rm-cb${lobby.mic ? ' on' : ' off'}`} onClick={() => lobbyToggle('audio')} aria-pressed={lobby.mic} aria-label={lobby.mic ? 'Κλείσιμο μικροφώνου' : 'Άνοιγμα μικροφώνου'}><Icon name={lobby.mic ? 'mic' : 'micOff'} /></button>
          <button type="button" className={`rm-cb${lobby.cam ? ' on' : ' off'}`} onClick={() => lobbyToggle('video')} aria-pressed={lobby.cam} aria-label={lobby.cam ? 'Κλείσιμο κάμερας' : 'Άνοιγμα κάμερας'}><Icon name={lobby.cam ? 'video' : 'videoOff'} /></button></div></div>
      <div className="rm-lobby-side"><p className="rm-k">Έτοιμος/η;</p><h2>{room?.title}</h2><p className="rm-muted">Θα μπεις ως <b>{me?.name}</b>{me?.role === 'host' && ' (οικοδεσπότης)'}. {present.length > 1 ? `Μέσα είναι ήδη ${present.filter((p) => p.id !== me?.id).map((p) => p.name).slice(0, 3).join(', ')}${present.length > 4 ? ' και άλλοι' : ''}.` : 'Είσαι ο πρώτος/η πρώτη.'}</p>
        <PermNote perm={perm} onAsk={askPerm} />
        <button type="button" className="btn btn-primary rm-enter" onClick={enter}>Είσοδος στη συνάντηση</button>
        <button type="button" className="btn btn-ghost" onClick={() => { stopAll(); onExit(false); }}>Πίσω</button>
        <p className="rm-small rm-keys">Μπορείς να ανοίγεις/κλείνεις μικρόφωνο και κάμερα όποτε θέλεις. Συντομεύσεις: Alt+A μικρόφωνο, Alt+V κάμερα, Alt+H χέρι.</p></div>
    </div></div>
  );

  /* =============================== η αίθουσα =============================== */
  const tiles = present.map((p) => ({ p, stream: p.id === me.id ? null : remote[p.id], local: p.id === me.id }));
  const localVideo = tracks.current.screen || tracks.current.cam;
  const tileProps = (t) => ({ p: t.p, stream: t.stream, local: t.local, localTrack: t.local ? localVideo : null, mirror: t.local && !share, speaking: speaking.has(t.p.id), conn: conn[t.p.id], isMe: t.local, me, onPin: () => setPinned(pinned === t.p.id ? null : t.p.id), pinned: pinned === t.p.id });
  const focus = sharer ? tiles.find((t) => t.p.id === sharer.id) : pinned ? tiles.find((t) => t.p.id === pinned) : null;
  const cols = tiles.length <= 1 ? 1 : tiles.length <= 4 ? 2 : tiles.length <= 9 ? 3 : 4;

  return (
    <div className={`rm${full ? ' rm-full' : ''}${panel ? ' rm-panel-open' : ''}`} ref={root}>
      <header className="rm-top">
        <a href="/" className="rm-brand" aria-label={siteName || 'Αρχική'} onClick={(e) => { e.preventDefault(); setModal('leave'); }}><img src={logo} alt="" /></a>
        <div className="rm-title"><b>{room.title}</b><span><i className={`rm-live${live ? ' on' : ''}`} />{live ? 'Ζωντανά' : 'Συγχρονισμός'} · {fmtTime(since)}{room.locked && ' · κλειδωμένη'}</span></div>
        <button type="button" className="rm-invite" onClick={() => setModal('invite')} title="Σύνδεσμος πρόσκλησης"><Icon name="userPlus" size={17} /><span>Πρόσκληση</span></button>
        <span className="grow" />
        <div className="rm-views" role="tablist" aria-label="Προβολή">
          <button type="button" role="tab" aria-selected={view === 'meeting'} className={view === 'meeting' ? 'on' : ''} onClick={() => setView('meeting')}><I d={PATH.grid} s={17} /><span>Συνάντηση</span></button>
          <button type="button" role="tab" aria-selected={view === 'cowork'} className={view === 'cowork' ? 'on' : ''} onClick={() => setView('cowork')}><I d={PATH.doc} s={17} /><span>Co-Work</span></button>
        </div>
        <button type="button" className="rm-ib" onClick={toggleFull} title={full ? 'Έξοδος από πλήρη οθόνη' : 'Πλήρης οθόνη'}><I d={full ? PATH.exitFull : PATH.full} s={18} /></button>
      </header>

      {isHost && waitingPeople.length > 0 && <div className="rm-knock"><Icon name="userPlus" size={18} /><span><b>{waitingPeople[0].name}</b>{waitingPeople.length > 1 ? ` και ${waitingPeople.length - 1} ακόμα περιμένουν` : ' περιμένει'} να μπει</span>
        <button type="button" className="rm-kb yes" onClick={() => host('admit', { pid: waitingPeople[0].id })}>Δεκτός/ή</button><button type="button" className="rm-kb" onClick={() => host('deny', { pid: waitingPeople[0].id })}>Όχι</button>
        {waitingPeople.length > 1 && <button type="button" className="rm-kb" onClick={() => host('admit_all')}>Όλοι μέσα</button>}</div>}

      <div className="rm-body">
        <main className="rm-main">
          {view === 'meeting' ? (
            focus ? (
              <div className="rm-stage-focus">
                <div className="rm-focus"><Tile {...tileProps(focus)} big screen={!!sharer} /></div>
                <div className="rm-strip">{tiles.filter((t) => t !== focus).map((t) => <Tile key={t.p.id} {...tileProps(t)} small />)}</div>
              </div>
            ) : <div className="rm-grid" style={{ '--cols': cols, '--colsm': tiles.length <= 2 ? 1 : 2 }}>{tiles.map((t) => <Tile key={t.p.id} {...tileProps(t)} />)}</div>
          ) : (
            <div className="rm-cw-wrap">
              <div className="rm-mini">{tiles.map((t) => <Tile key={t.p.id} {...tileProps(t)} mini />)}</div>
              <CoWork api={api} categories={cats} me={me} people={present} docs={docs} syncs={syncs.current} rev={docRev} tasks={tasks} cursors={cursors} isHost={isHost} onToast={toast} onDownload={download} />
            </div>
          )}
          <div className="rm-floats" aria-hidden="true">{floats.map((f) => <span key={f.id} style={{ left: `${f.x}%` }}><b>{f.e}</b><small>{people.find((p) => p.id === f.pid)?.name}</small></span>)}</div>
        </main>
        {panel && <aside className="rm-side" aria-label={panel === 'chat' ? 'Συνομιλία' : 'Συμμετέχοντες'}>
          <div className="rm-side-tabs"><button type="button" className={panel === 'chat' ? 'on' : ''} onClick={() => setPanel('chat')}>Συνομιλία</button><button type="button" className={panel === 'people' ? 'on' : ''} onClick={() => setPanel('people')}>Συμμετέχοντες <em>{present.length}</em></button><button type="button" className="rm-ib" onClick={() => setPanel(null)} aria-label="Κλείσιμο"><Icon name="x" size={18} /></button></div>
          {panel === 'chat' ? <Chat api={api} me={me} msgs={msgs} people={people} onToast={toast} /> : <People people={people} me={me} isHost={isHost} host={host} speaking={speaking} />}
        </aside>}
      </div>

      <footer className="rm-bar">
        <div className="rm-bar-g">
          <button type="button" className={`rm-cb${mic ? ' on' : ' off'}`} onClick={() => setMicOn(!mic)} aria-pressed={mic} title="Μικρόφωνο (Alt+A)"><Icon name={mic ? 'mic' : 'micOff'} /><span>{mic ? 'Σίγαση' : 'Ήχος'}</span></button>
          <button type="button" className={`rm-cb${cam ? ' on' : ' off'}`} onClick={() => setCamOn(!cam)} aria-pressed={cam} title="Κάμερα (Alt+V)"><Icon name={cam ? 'video' : 'videoOff'} /><span>Κάμερα</span></button>
          <button type="button" className={`rm-cb${share ? ' act' : ''}`} onClick={() => (share ? stopShare() : startShare())} aria-pressed={share} title="Κοινή χρήση οθόνης"><I d={PATH.screen} /><span>{share ? 'Διακοπή' : 'Οθόνη'}</span></button>
        </div>
        <div className="rm-bar-g">
          <button type="button" className={`rm-cb${hand ? ' act' : ''}`} onClick={raise} aria-pressed={hand} title="Σήκωσε χέρι (Alt+H)"><I d={PATH.hand} /><span>Χέρι</span></button>
          <div className="rm-pop-w"><button type="button" className="rm-cb" onClick={() => setMenu(menu === 'react' ? null : 'react')} aria-expanded={menu === 'react'} title="Αντιδράσεις"><I d={PATH.smile} /><span>Αντίδραση</span></button>
            {menu === 'react' && <div className="rm-pop rm-reacts">{REACTIONS.map((e) => <button key={e} type="button" onClick={() => react(e)}>{e}</button>)}</div>}</div>
          <button type="button" className={`rm-cb${panel === 'chat' ? ' act' : ''}`} onClick={() => setPanel(panel === 'chat' ? null : 'chat')} title="Συνομιλία (Alt+C)"><Icon name="chat" /><span>Συνομιλία</span>{unread > 0 && <em className="rm-badge">{unread}</em>}</button>
          <button type="button" className={`rm-cb${panel === 'people' ? ' act' : ''}`} onClick={() => setPanel(panel === 'people' ? null : 'people')} title="Συμμετέχοντες"><Icon name="users" /><span>{present.length}</span>{isHost && waitingPeople.length > 0 && <em className="rm-badge">{waitingPeople.length}</em>}</button>
          {isHost && <div className="rm-pop-w"><button type="button" className={`rm-cb${menu === 'host' ? ' act' : ''}`} onClick={() => setMenu(menu === 'host' ? null : 'host')} aria-expanded={menu === 'host'} title="Έλεγχοι οικοδεσπότη"><I d={PATH.crown} /><span>Οικοδεσπότης</span></button>
            {menu === 'host' && <div className="rm-pop rm-hostmenu" onClick={() => setMenu(null)}>
              <button type="button" onClick={() => host('mute_all')}><Icon name="micOff" size={18} />Σίγαση όλων</button>
              <button type="button" onClick={() => host('lower_all')}><I d={PATH.hand} s={18} />Κατέβασμα όλων των χεριών</button>
              <button type="button" onClick={() => host('lock', { on: !room.locked })}><Icon name="lock" size={18} />{room.locked ? 'Ξεκλείδωμα αίθουσας' : 'Κλείδωμα αίθουσας'}</button>
              <button type="button" onClick={() => host('waiting', { on: !room.waiting })}><Icon name="clock" size={18} />Αίθουσα αναμονής: {room.waiting ? 'ενεργή' : 'ανενεργή'}</button>
              <button type="button" onClick={() => host('new_code').then(() => toast('Νέος σύνδεσμος! Ο παλιός δεν ισχύει πια.'))}><Icon name="shield" size={18} />Νέος σύνδεσμος πρόσκλησης</button>
              <button type="button" onClick={() => setModal('rename')}><Icon name="edit" size={18} />Μετονομασία</button>
              <button type="button" className="danger" onClick={() => setModal('end')}><Icon name="hangup" size={18} />Τέλος για όλους</button>
            </div>}</div>}
        </div>
        <div className="rm-bar-g"><button type="button" className="rm-leave" onClick={() => setModal('leave')}><Icon name="hangup" /><span>Αποχώρηση</span></button></div>
      </footer>

      {menu && <div className="rm-scrim" onClick={() => setMenu(null)} />}
      {modal && <div className="rm-modal-back" onClick={() => setModal(null)}><div className="rm-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {modal === 'perm' && <><h2>{permKind === 'audio' ? 'Χρειάζεται άδεια για το μικρόφωνο' : 'Χρειάζεται άδεια για την κάμερα'}</h2>
          <p className="rm-muted">Ο browser δεν επέτρεψε {permKind === 'audio' ? 'το μικρόφωνο' : 'την κάμερα'}. Πάτα «Ζήτα ξανά» και μετά «Να επιτρέπεται» στο παράθυρο που θα εμφανιστεί.</p>
          <details className="mp-help"><summary>Δεν εμφανίζεται παράθυρο;</summary><p>Αν κάποτε πατήθηκε «Αποκλεισμός», ο browser δεν ξαναρωτάει μόνος του. Τότε:</p><ol>{unblockSteps().map((x) => <li key={x}>{x}</li>)}</ol></details>
          <div className="rm-mbtns"><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Όχι τώρα</button><button type="button" className="btn btn-primary" onClick={() => { setModal(null); (permKind === 'audio' ? setMicOn : setCamOn)(true); }}>Ζήτα ξανά</button></div></>}
        {modal === 'invite' && <Invite room={room} isHost={isHost} onNew={() => host('new_code')} onClose={() => setModal(null)} />}
        {modal === 'leave' && <><h2>Αποχώρηση από τη συνάντηση;</h2><p className="rm-muted">{isHost ? 'Μπορείς να φύγεις μόνο εσύ (η συνάντηση συνεχίζεται) ή να την τερματίσεις για όλους.' : 'Μπορείς να ξαναμπείς από τον ίδιο σύνδεσμο όσο η αίθουσα είναι ανοιχτή.'}</p>
          <div className="rm-mbtns"><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Ακύρωση</button>{isHost && <button type="button" className="btn btn-danger" onClick={() => leave(true)}>Τέλος για όλους</button>}<button type="button" className="btn btn-primary" onClick={() => leave(false)}>Αποχώρηση</button></div></>}
        {modal === 'end' && <><h2>Τέλος συνάντησης για όλους;</h2><p className="rm-muted">Όλοι θα αποσυνδεθούν και ο σύνδεσμος θα πάψει να ισχύει. Τα έγγραφα, οι εργασίες και η συνομιλία αποθηκεύονται στο αρχείο της σύνταξης.</p>
          <div className="rm-mbtns"><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Ακύρωση</button><button type="button" className="btn btn-ghost" onClick={download}><I d={PATH.dl} s={18} /> Πρακτικά</button><button type="button" className="btn btn-danger" onClick={() => leave(true)}>Τέλος για όλους</button></div></>}
        {modal === 'rename' && <form onSubmit={(e) => { e.preventDefault(); host('title', { title: e.currentTarget.t.value }); setModal(null); }}><h2>Μετονομασία αίθουσας</h2><input name="t" className="rm-in" defaultValue={room.title} maxLength={60} autoFocus /><div className="rm-mbtns"><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Ακύρωση</button><button type="submit" className="btn btn-primary">Αποθήκευση</button></div></form>}
      </div></div>}
      <div className="rm-toasts" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`rm-toast ${t.kind}`}>{t.msg}</div>)}</div>
    </div>
  );
}

/* ---------------- πρόσκληση ---------------- */
function Invite({ room, isHost, onNew, onClose }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window !== 'undefined' && room.code ? `${location.origin}/r/${room.code}` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };
  const share = async () => { try { await navigator.share({ title: room.title, text: `Έλα στη συνάντηση «${room.title}»`, url: link }); } catch {} };
  const exp = room.codeExpires ? new Date(room.codeExpires) : null;
  return (<>
    <h2>Πρόσκληση στην αίθουσα</h2>
    <p className="rm-muted">Στείλε αυτόν τον σύνδεσμο σε όσους θέλεις να μπουν. Ανοίγουν τον σύνδεσμο, γράφουν το όνομά τους και μπαίνουν, χωρίς λογαριασμό.</p>
    <div className="rm-linkrow"><input readOnly value={link} className="rm-in" onFocus={(e) => e.target.select()} aria-label="Σύνδεσμος πρόσκλησης" /><button type="button" className="btn btn-primary sm" onClick={copy}>{copied ? 'Αντιγράφηκε' : 'Αντιγραφή'}</button></div>
    {exp && <p className="rm-small">Προσωρινός σύνδεσμος: ισχύει μέχρι {exp.toLocaleString('el-GR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} ή μέχρι να τελειώσει η συνάντηση{room.waiting ? ' · όποιος μπαίνει περιμένει να τον δεχτείς' : ''}{room.locked ? ' · η αίθουσα είναι κλειδωμένη' : ''}.</p>}
    <div className="rm-mbtns">{typeof navigator !== 'undefined' && navigator.share && <button type="button" className="btn btn-ghost" onClick={share}>Κοινοποίηση…</button>}{isHost && <button type="button" className="btn btn-ghost" onClick={onNew} title="Ο παλιός σύνδεσμος παύει να ισχύει">Νέος σύνδεσμος</button>}<button type="button" className="btn btn-dark" onClick={onClose}>Κλείσιμο</button></div>
  </>);
}

/* ---------------- συνομιλία ---------------- */
function Chat({ api, me, msgs, onToast }) {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), box = useRef(null);
  useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs.length]);
  const send = async (e) => { e.preventDefault(); const t = v.trim(); if (!t || busy) return; setBusy(true); try { await api('/act', { method: 'POST', body: { type: 'chat', body: t } }); setV(''); } catch (x) { onToast(x.message, 'err'); } setBusy(false); };
  let prev = null;
  return (
    <div className="rm-chat">
      <div className="rm-msgs" ref={box}>{msgs.length === 0 ? <p className="rm-empty">Κανένα μήνυμα ακόμα. Πες ένα γεια!</p> : msgs.map((m) => {
        const first = !prev || prev.pid !== m.pid || new Date(m.at) - new Date(prev.at) > 120000; prev = m; const mine = m.pid === me.id;
        return <div key={m.id} className={`rm-msg${mine ? ' mine' : ''}${first ? ' first' : ''}`}>{first && <div className="rm-msg-h"><b style={{ color: m.color }}>{mine ? 'Εσύ' : m.name}</b><time>{new Date(m.at).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })}</time></div>}<p>{m.body}</p></div>;
      })}</div>
      <form className="rm-chat-f" onSubmit={send}><input className="rm-in" value={v} onChange={(e) => setV(e.target.value)} placeholder="Μήνυμα σε όλους…" maxLength={1000} aria-label="Μήνυμα" /><button type="submit" className="rm-send" disabled={!v.trim() || busy} aria-label="Αποστολή"><Icon name="send" size={18} /></button></form>
    </div>
  );
}

/* ---------------- συμμετέχοντες ---------------- */
function People({ people, me, isHost, host, speaking }) {
  const [open, setOpen] = useState(null);
  const inRoom = people.filter((p) => p.status === 'in').sort((a, b) => (b.hand ? 1 : 0) - (a.hand ? 1 : 0) || (a.hand && b.hand ? new Date(a.hand) - new Date(b.hand) : 0));
  const waiting = people.filter((p) => p.status === 'waiting');
  return (
    <div className="rm-people">
      {isHost && waiting.length > 0 && <section><h3>Στην αναμονή <em>{waiting.length}</em>{waiting.length > 1 && <button type="button" className="rm-link" onClick={() => host('admit_all')}>Όλοι μέσα</button>}</h3>
        {waiting.map((p) => <div key={p.id} className="rm-person"><span className="rm-av sm" style={{ '--pc': p.color }}>{p.name.slice(0, 1)}</span><b>{p.name}</b><span className="grow" /><button type="button" className="rm-kb yes" onClick={() => host('admit', { pid: p.id })}>Δεκτός/ή</button><button type="button" className="rm-kb" onClick={() => host('deny', { pid: p.id })}>Όχι</button></div>)}</section>}
      <section><h3>Στη συνάντηση <em>{inRoom.length}</em></h3>
        {inRoom.map((p) => (
          <div key={p.id} className={`rm-person${speaking.has(p.id) ? ' talk' : ''}`}>
            <span className="rm-av sm" style={{ '--pc': p.color }}>{p.name.slice(0, 1)}</span>
            <span className="rm-pn"><b>{p.name}{p.id === me.id && ' (εσύ)'}</b><small>{p.role === 'host' ? 'Οικοδεσπότης' : p.online === false ? 'Χάθηκε η σύνδεση…' : p.sharing ? 'Δείχνει την οθόνη του' : 'Συμμετέχων'}</small></span>
            {p.hand && <span className="rm-hand" title="Σήκωσε χέρι"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PATH.hand} /></svg></span>}
            <Icon name={p.mic ? 'mic' : 'micOff'} size={17} className={p.mic ? '' : 'rm-off'} /><Icon name={p.cam ? 'video' : 'videoOff'} size={17} className={p.cam ? '' : 'rm-off'} />
            {isHost && p.id !== me.id && <div className="rm-pop-w"><button type="button" className="rm-ib sm" onClick={() => setOpen(open === p.id ? null : p.id)} aria-label={`Ενέργειες για ${p.name}`}><Icon name="more" size={18} /></button>
              {open === p.id && <div className="rm-pop rm-pmenu" onClick={() => setOpen(null)}>
                {p.mic && <button type="button" onClick={() => host('mute', { pid: p.id })}>Σίγαση</button>}
                {p.cam && <button type="button" onClick={() => host('cam_off', { pid: p.id })}>Κλείσιμο κάμερας</button>}
                {p.sharing && <button type="button" onClick={() => host('stop_share', { pid: p.id })}>Διακοπή οθόνης</button>}
                {p.hand && <button type="button" onClick={() => host('lower_hand', { pid: p.id })}>Κατέβασμα χεριού</button>}
                {p.role !== 'host' && <button type="button" onClick={() => host('make_host', { pid: p.id })}>Κάνε τον/την συν-οικοδεσπότη</button>}
                <button type="button" className="danger" onClick={() => host('kick', { pid: p.id })}>Αφαίρεση από την αίθουσα</button>
              </div>}</div>}
          </div>))}
      </section>
    </div>
  );
}
