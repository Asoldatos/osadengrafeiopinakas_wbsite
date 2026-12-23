'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, toast } from '@/lib/clientUpload';
import GiveawayLive from './GiveawayLive';

const MOODS = { happy: 'Χαρούμενος', excited: 'Ενθουσιασμένος', think: 'Σκέφτεται', nervous: 'Αγχωμένος', oops: 'Ωχ' };
const SAY = ['Γεια σας!', 'Γράψτε στο chat!', 'Πάμε!', 'Ευχαριστούμε!', 'Καλά Χριστούγεννα!'];
const TOPICS = ['Καλώς ήρθατε!', 'Η χριστουγεννιάτικη έκδοση', 'Βρες τις λέξεις!', 'Ώρα για τον νικητή!', 'Ερωτήσεις από το chat'];
const short = (s) => s.replace(/^\d+ · /, '');

/**
 * Χειριστήριο live για το κινητό: ό,τι πατηθεί εδώ το εκτελεί το OBS του υπολογιστή
 * (το dock «ΟΔΓΠ» διαβάζει την κατάσταση από το site κάθε ~0,7″).
 */
export default function LiveRemote({ scriptHref = '/obs/script' }) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(''), [say, setSay] = useState(''), [topic, setTopic] = useState(''), [tab, setTab] = useState('scenes');
  const skew = useRef(0);
  const load = useCallback(() => api('/api/admin/live/control').then((r) => { skew.current = Date.now() - new Date(r.now).getTime(); setD(r); }).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 2500); return () => clearInterval(t); }, [load]);
  useEffect(() => { document.body.classList.add('lr-on'); return () => document.body.classList.remove('lr-on'); }, []);
  const send = async (patch, key = 'x') => {
    setBusy(key); if (navigator.vibrate) navigator.vibrate(12);
    setD((x) => (x ? { ...x, state: { ...x.state, ...Object.fromEntries(Object.entries(patch).filter(([k]) => !['say', 'wave', 'jump', 'replay'].includes(k))) } } : x));
    try { const r = await api('/api/admin/live/control', { method: 'POST', body: patch }); setD(r); } catch (e) { toast(e.message, 'oops'); }
    setBusy('');
  };
  const s = d?.state || {}, W = d?.giveaway?.words || 7, N = d?.articles || 8;
  const pcAge = d?.pc_seen ? (Date.now() - skew.current - new Date(d.pc_seen).getTime()) / 1000 : Infinity;
  const pcOk = pcAge < 15;
  const TABS = [['scenes', 'Σκηνές'], ['kimo', 'Κιμωλάκης'], ['show', 'Άρθρα & λέξεις'], ['winner', 'Νικητής']];
  return (
    <div className="lr">
      <header className="lr-top">
        <a href="/editor-panel" className="lr-back" aria-label="Πίσω στη διαχείριση">‹</a>
        <b>ΟΔΓΠ Live</b>
        <a href={scriptHref} className="lr-script">Σενάριο</a>
        <span className={`lr-pc ${pcOk ? 'ok' : ''}`}><i />{pcOk ? 'Ο υπολογιστής ακούει' : 'Ο υπολογιστής δεν ακούει'}</span>
      </header>
      {!pcOk && d && <p className="lr-warn">Άνοιξε το OBS στον υπολογιστή με το dock «ΟΔΓΠ». Μόλις συνδεθεί, εδώ γίνεται πράσινο.</p>}
      <nav className="lr-tabs">{TABS.map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</nav>

      {tab === 'scenes' && <section className="lr-sec">
        <div className="lr-scenes">{(d?.scenes || []).map((n, i) => <button key={n} type="button" className={`lr-scene ${s.scene === n ? 'on' : ''}`} disabled={busy === 'scene'} onClick={() => send({ scene: n }, 'scene')}><small>{(n.match(/^(\d+) · /) || [])[1] || (n.startsWith('Chat') ? 'Chat' : 'Έκτακτη')}</small>{short(n.replace(/^Chat · /, ''))}</button>)}</div>
        <p className="lr-hint">Η σκηνή αλλάζει στο OBS σε περίπου ένα δευτερόλεπτο.</p>
        <button type="button" className={`lr-big lr-full ${s.chat !== false ? 'on' : ''}`} style={{ marginTop: 12 }} onClick={() => send({ chat: s.chat === false })}>Live chat στην οθόνη: {s.chat !== false ? 'ναι' : 'όχι'}</button>
        {d?.youtube && <a className="lr-chat" href={`https://www.youtube.com/live_chat?v=${d.youtube}&is_popout=1`} target="_blank" rel="noopener noreferrer">Άνοιγμα του chat του YouTube</a>}
      </section>}

      {tab === 'kimo' && <section className="lr-sec">
        <h3>Διάθεση</h3>
        <div className="lr-row">{Object.entries(MOODS).map(([k, l]) => <button key={k} type="button" className={s.mood === k ? 'on' : ''} onClick={() => send({ mood: k })}>{l}</button>)}</div>
        <div className="lr-row"><button type="button" className="lr-big y" onClick={() => send({ wave: 1 })}>Χαιρέτα</button><button type="button" className="lr-big" onClick={() => send({ jump: 1 })}>Χοροπήδα</button></div>
        <h3>Συννεφάκι</h3>
        <form className="lr-in" onSubmit={(e) => { e.preventDefault(); if (say.trim()) { send({ say }); setSay(''); } }}><input value={say} onChange={(e) => setSay(e.target.value)} maxLength={140} placeholder="Τι λέει ο Κιμωλάκης…" /><button type="submit" className="y">Πες το</button></form>
        <div className="lr-row">{SAY.map((t) => <button key={t} type="button" onClick={() => send({ say: t })}>{t}</button>)}</div>
        <h3>Θέμα στο Στούντιο</h3>
        <form className="lr-in" onSubmit={(e) => { e.preventDefault(); if (topic.trim()) { send({ topic }); setTopic(''); } }}><input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} placeholder={s.topic || 'π.χ. Ερωτήσεις από το chat'} /><button type="submit" className="y">Αλλαγή</button></form>
        <div className="lr-row">{TOPICS.map((t) => <button key={t} type="button" className={s.topic === t ? 'on' : ''} onClick={() => send({ topic: t })}>{t}</button>)}</div>
      </section>}

      {tab === 'show' && <section className="lr-sec">
        <h3>Άρθρα <span>{(s.article || 0) + 1} / {N}</span></h3>
        <div className="lr-row"><button type="button" className="lr-big" onClick={() => send({ article: (s.article || 0) - 1 })}>Προηγούμενο</button><button type="button" className="lr-big y" onClick={() => send({ article: (s.article || 0) + 1 })}>Επόμενο</button></div>
        <div className="lr-nums">{Array.from({ length: N }, (_, i) => <button key={i} type="button" className={(s.article || 0) === i ? 'on' : ''} onClick={() => send({ article: i })}>{i + 1}</button>)}</div>
        <div className="lr-row"><button type="button" className={s.auto !== false ? 'on' : ''} onClick={() => send({ auto: s.auto === false })}>Αυτόματη εναλλαγή: {s.auto !== false ? 'ναι' : 'όχι'}</button></div>
        <h3>Βρες τις λέξεις <span>{s.words || 0} / {W}</span></h3>
        <button type="button" className="lr-big y lr-full" disabled={(s.words || 0) >= W} onClick={() => send({ words: (s.words || 0) + 1 })}>Επόμενη λέξη</button>
        <div className="lr-row"><button type="button" onClick={() => send({ words: W })}>Όλες</button><button type="button" onClick={() => send({ words: 0 })}>Από την αρχή</button></div>
      </section>}

      {tab === 'winner' && <section className="lr-sec lr-win">
        <div className="lr-row"><button type="button" className="lr-big" onClick={() => send({ scene: '6 · Ο νικητής' }, 'scene')}>Πήγαινε στη σκηνή 6</button><button type="button" className="lr-big" onClick={() => send({ replay: 1 })}>Επανάληψη animation</button></div>
        <GiveawayLive />
      </section>}
    </div>
  );
}
