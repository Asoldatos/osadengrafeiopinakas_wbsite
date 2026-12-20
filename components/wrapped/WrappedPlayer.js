'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { grainDataUrl } from './fx';
import LiquidBg, { newPointer, pointerMove, pointerDown } from './LiquidBg';
import { PALETTES, fmtNum, palKey } from '@/lib/wrapped.mjs';

/* =====================================================================================
   Osaden Wrapped: η διαδραστική ιστορία. Δύο τρόποι: «ιστορίες» (σύρε/πάτα, σαν Reels) και «κύλιση».
   Μουσική με ανάλυση ήχου (τα εφέ πάλλονται στον ρυθμό), κόκκος, κινητικά γράμματα, 10 είδη σκηνών.
   ===================================================================================== */
const palOf = (s) => PALETTES[palKey(s?.pal)] || PALETTES.holo;
const cssPal = (p) => ({ '--wbg': p.bg, '--wfg': p.fg, '--wa': p.a, '--wb': p.b, '--wc': p.c || p.b });
const split = (t) => Array.from(String(t || ''));
let grainOk = false;
/** Κόκκος (θόρυβος) μία φορά για όλη τη σελίδα. */
export function ensureGrain() { if (grainOk || typeof document === 'undefined') return; grainOk = true; const g = grainDataUrl(); if (g) document.documentElement.style.setProperty('--wr-grain', `url(${g})`); }
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------------- μουσική + «ενέργεια» ήχου για τα εφέ ---------------- */
export function useMusic(music) {
  const R = useRef({ el: null, an: null, data: null, e: 0, avg: 0.2, beat: false, playing: false, muted: false });
  const [muted, setMuted] = useState(false), [playing, setPlaying] = useState(false);
  const has = !!music?.url;
  const start = useCallback(() => {
    const S = R.current; if (!has) return;
    if (!S.el) {
      const make = (cors) => { const a = new Audio(); if (cors) a.crossOrigin = 'anonymous'; a.src = music.url; a.loop = true; a.volume = music.volume ?? 0.8; a.preload = 'auto'; a.muted = S.muted; return a; };
      const el = make(true); S.el = el;
      try { const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); const src = ac.createMediaElementSource(el); const an = ac.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = 0.6; src.connect(an); an.connect(ac.destination); S.ac = ac; S.an = an; S.data = new Uint8Array(an.frequencyBinCount); } catch {}
      // αν ο διακομιστής του αρχείου δεν επιτρέπει ανάλυση (CORS), παίζουμε απλά τη μουσική με «εικονικό» ρυθμό
      el.addEventListener('error', () => { if (S.fb) return; S.fb = true; S.an = null; const e2 = make(false); try { e2.currentTime = music.start || 0; } catch {} S.el = e2; if (S.playing) e2.play().catch(() => {}); }, { once: true });
      el.addEventListener('loadedmetadata', () => { try { if (music.start) el.currentTime = music.start; } catch {} }, { once: true });
    }
    S.ac?.resume?.(); S.playing = true; setPlaying(true);
    S.el.play().catch(() => {});
  }, [has, music?.url, music?.volume, music?.start]);
  const pause = useCallback(() => { const S = R.current; S.playing = false; setPlaying(false); S.el?.pause(); }, []);
  const toggleMute = useCallback(() => { const S = R.current; S.muted = !S.muted; setMuted(S.muted); if (S.el) S.el.muted = S.muted; }, []);
  useEffect(() => () => { const S = R.current; S.el?.pause(); S.ac?.close?.(); }, []);
  /** 0..1, ομαλοποιημένη ένταση μπάσων + αν μόλις «χτύπησε» ο ρυθμός */
  const sample = useCallback((t) => {
    const S = R.current;
    let lo;
    if (S.an && S.playing && !S.muted) { S.an.getByteFrequencyData(S.data); let sum = 0; for (let i = 1; i < 12; i++) sum += S.data[i]; lo = sum / (11 * 255); }
    else if (S.playing && !S.muted) { const ph = (t * 2) % 1; lo = 0.32 + 0.45 * Math.pow(1 - ph, 6); }   // ~120 bpm
    else lo = 0.12 + 0.06 * Math.sin(t * 1.3);
    S.avg = S.avg * 0.96 + lo * 0.04; S.beat = lo > S.avg * 1.22 && lo > 0.3; S.e = S.e * 0.6 + lo * 0.4;
    return { energy: Math.min(1, S.e * 1.15), beat: S.beat };
  }, []);
  return { has, start, pause, toggleMute, muted, playing, sample };
}

/** Λογότυπο σαν «2026WRAPPED»: λέξεις χωρίς κενά, οι πρώτες/αριθμοί βαριές, οι άλλες πλάγιες λεπτές. */
export function Lockup({ text, cls = '', animate = false, base = 0 }) {
  const ws = String(text || '').trim().split(/\s+/).filter(Boolean);
  let k = 0;
  return (
    <span className={`wr-lock ${cls}`} aria-label={text}>
      <span className="wr-lock-w" aria-hidden="true">{ws.map((w, i) => { const heavy = i === 0 || /\d/.test(w); const ch = Array.from(w.toUpperCase()); return (
        <span key={i} className={heavy ? 'wr-lk-h' : 'wr-lk-l'}>{animate ? ch.map((c, j) => <span key={j} className="wr-l" style={{ '--d': `${base + (k++) * 0.045}s` }}>{c}</span>) : w.toUpperCase()}</span>); })}</span>
    </span>);
}

/* ---------------- κινητικό κείμενο ---------------- */
function Letters({ text, cls = '', base = 0, step = 0.035 }) {
  return <span className={`wr-letters ${cls}`} aria-label={text}>{split(text).map((ch, i) => <span key={i} aria-hidden="true" className="wr-l" style={{ '--d': `${base + i * step}s` }}>{ch === ' ' ? '\u00A0' : ch}</span>)}</span>;
}
function Words({ text, hl = '', base = 0, step = 0.09 }) {
  const ws = String(text || '').split(/\s+/).filter(Boolean), key = hl.trim().toLowerCase();
  return <>{ws.map((w, i) => { const isH = key && w.toLowerCase().replace(/[.,!;:«»"]/g, '') === key; return <span key={i}><span className="wr-wmask"><span className={`wr-w${isH ? ' wr-hl' : ''}`} style={{ '--d': `${base + i * step}s` }}>{w}</span></span>{' '}</span>; })}</>;
}
function Count({ value, on, dur = 1.8 }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) { setV(0); return; }
    if (reduced()) { setV(value); return; }
    let raf; const t0 = performance.now() + 350;
    const f = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / (dur * 1000))); setV(Math.round(value * (1 - Math.pow(2, -10 * k)))); if (k < 1) raf = requestAnimationFrame(f); else setV(value); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [on, value, dur]);
  return <>{fmtNum(v)}</>;
}
const Img = ({ src, alt = '', cls = '' }) => (src ? <img className={cls} src={src} alt={alt} loading="lazy" draggable="false" /> : <span className={`${cls} wr-ph`} aria-hidden="true" />);

/* ---------------- οι σκηνές ---------------- */
function SceneBody({ s, on, onReplay, shareUrl }) {
  switch (s.type) {
    case 'intro': return (
      <div className="wr-body wr-center">
        {s.kicker && <p className="wr-kick wr-up" style={{ '--d': '.2s' }}>{s.kicker}</p>}
        <h2 className="wr-giant"><Lockup text={s.title} animate base={0.35} /></h2>
        {s.sub && <p className="wr-sub wr-up" style={{ '--d': `${0.7 + split(s.title).length * 0.045}s` }}>{s.sub}</p>}
      </div>);
    case 'statement': return (
      <div className="wr-body wr-left">
        <h2 className="wr-big">{String(s.lines || '').split('\n').filter(Boolean).map((ln, i, arr) => { const before = arr.slice(0, i).join(' ').split(/\s+/).length; return <span key={i} className="wr-line"><Words text={ln} hl={s.hl} base={0.25 + before * 0.09} /></span>; })}</h2>
      </div>);
    case 'number': return (
      <div className="wr-body wr-center">
        {s.pre && <p className="wr-sub wr-up" style={{ '--d': '.15s' }}>{s.pre}</p>}
        <p className="wr-num wr-chrome wr-stretch" style={{ '--d': '.3s' }}><Count value={s.value || 0} on={on} /></p>
        {s.unit && <p className="wr-unit wr-up" style={{ '--d': '.9s' }}>{s.unit}</p>}
        {s.post && <p className="wr-post wr-up" style={{ '--d': '2.1s' }}>{s.post}</p>}
      </div>);
    case 'top': return (
      <div className="wr-body wr-top">
        <h2 className="wr-h wr-grad wr-up" style={{ '--d': '.15s' }}>{s.title}</h2>
        <ol className="wr-list">{(s.items || []).map((it, i) => (
          <li key={i} className={`wr-row${i === 0 ? ' wr-row1' : ''}`} style={{ '--d': `${0.5 + i * 0.22}s` }}>
            <b className="wr-rank">{i + 1}</b><Img src={it.image} cls="wr-thumb" /><span className="wr-rt"><b>{it.label}</b>{it.meta && <small>{it.meta}</small>}</span>
          </li>))}</ol>
      </div>);
    case 'cards': { const n = (s.items || []).length || 1; return (
      <div className="wr-body wr-cardsw">
        <h2 className="wr-h wr-grad wr-up" style={{ '--d': '.1s' }}>{s.title}</h2>
        <div className="wr-pack" aria-hidden="true"><span>OSADEN</span><i>WRAPPED</i></div>
        <div className="wr-deck">{(s.items || []).map((it, i) => { const k = i - (n - 1) / 2; return (
          <div key={i} className="wr-tc" style={{ '--d': `${1.3 + i * 0.45}s`, '--x': `${k * 88}%`, '--r': `${k * 7}deg`, '--z': n - Math.abs(Math.round(k)) }}>
            <div className="wr-tc-in">
              <div className="wr-tc-back" aria-hidden="true"><b>O</b></div>
              <div className="wr-tc-front"><Img src={it.image} cls="wr-tc-img" /><div className="wr-tc-t"><b>{it.label}</b>{it.meta && <small>{it.meta}</small>}</div>{it.stat && <span className="wr-tc-stat">{it.stat}</span>}<i className="wr-holo" aria-hidden="true" /></div>
            </div>
          </div>); })}</div>
      </div>); }
    case 'receipt': return (
      <div className="wr-body wr-center">
        <div className="wr-receipt">
          <p className="wr-rc-h">{s.title}</p><p className="wr-rc-s">osaden.gr · {new Date().getFullYear()}</p>
          <hr />
          {(s.items || []).map((it, i) => <p key={i} className="wr-rc-row" style={{ '--d': `${0.7 + i * 0.18}s` }}><span>{it.label}</span><i /><span>{it.meta}</span></p>)}
          <hr />
          {s.total && <p className="wr-rc-row wr-rc-tot" style={{ '--d': `${0.9 + (s.items || []).length * 0.18}s` }}><span>{s.total}</span><i /><span>{s.totalValue}</span></p>}
          <div className="wr-bar" aria-hidden="true" />
          {s.foot && <p className="wr-rc-f">{s.foot}</p>}
        </div>
      </div>);
    case 'timeline': return (
      <div className="wr-body wr-top">
        <h2 className="wr-h wr-grad wr-up" style={{ '--d': '.1s' }}>{s.title}</h2>
        <ol className="wr-tl"><i className="wr-tl-line" aria-hidden="true" />{(s.items || []).map((it, i) => (
          <li key={i} style={{ '--d': `${0.6 + i * 0.55}s` }}><span className="wr-tl-dot" aria-hidden="true" /><b>{it.label}</b><span>{it.meta}</span></li>))}</ol>
      </div>);
    case 'photo': return (
      <div className="wr-body wr-photo">
        <div className="wr-ph-img"><Img src={s.image} alt={s.caption || ''} /></div>
        <h2 className="wr-giant wr-outline"><Letters text={s.word} base={0.5} step={0.05} /></h2>
        {s.caption && <p className="wr-sub wr-up" style={{ '--d': '1.2s' }}>{s.caption}</p>}
      </div>);
    case 'quote': return (
      <div className="wr-body wr-left">
        <span className="wr-qm wr-pop" style={{ '--d': '.1s' }} aria-hidden="true">“</span>
        <blockquote className="wr-big wr-q"><Words text={s.text} base={0.4} step={0.07} /></blockquote>
        {s.who && <p className="wr-who wr-up" style={{ '--d': '1.6s' }}>{s.image && <img src={s.image} alt="" />}<span>{s.who}</span></p>}
      </div>);
    case 'outro': return (
      <div className="wr-body wr-center">
        <h2 className="wr-giant wr-grad"><Letters text={s.title} base={0.2} /></h2>
        {s.text && <p className="wr-sub wr-up" style={{ '--d': '1s' }}>{s.text}</p>}
        <div className="wr-btns wr-up" style={{ '--d': '1.4s' }}>
          {(s.links || []).map((l, i) => <a key={i} className={`wr-btn${i ? ' ghost' : ''}`} href={l.url}>{l.label}</a>)}
          {shareUrl && <button type="button" className="wr-btn ghost" onClick={async () => { try { if (navigator.share) await navigator.share({ title: 'Osaden Wrapped 2026', url: shareUrl }); else { await navigator.clipboard.writeText(shareUrl); alertCopied(); } } catch {} }}>Μοιράσου το</button>}
          {onReplay && <button type="button" className="wr-btn ghost" onClick={onReplay}>Ξανά από την αρχή</button>}
        </div>
      </div>);
    default: return null;
  }
}
function alertCopied() { try { window.dispatchEvent(new CustomEvent('toast', { detail: { msg: 'Ο σύνδεσμος αντιγράφηκε.', mood: 'happy' } })); } catch {} }

/* ---------------- η ιστορία ---------------- */
export function Story({ story, embed = false, startAt = 0, index: ctrl, onIndex, music, onExit, shareUrl, autoplay = true }) {
  const scenes = story.scenes || [], n = scenes.length, mode = embed ? 'stories' : story.mode;
  const [idx, setIdx] = useState(Math.min(startAt, Math.max(0, n - 1))), [held, setHeld] = useState(false), [paused, setPaused] = useState(!autoplay), [visit, setVisit] = useState({}), [prev, setPrev] = useState(-1), [ended, setEnded] = useState(false);
  const bars = useRef([]), el = useRef(0), pointer = useRef(newPointer()), wrap = useRef(null), scroller = useRef(null);
  const go = useCallback((i, from = 'user') => {
    setIdx((cur) => {
      const nx = Math.max(0, Math.min(n - 1, i));
      if (nx !== cur) { setPrev(cur); setTimeout(() => setPrev(-1), 700); el.current = 0; setVisit((v) => ({ ...v, [nx]: (v[nx] || 0) + 1 })); setEnded(false); }
      if (mode === 'scroll' && from === 'user') scroller.current?.children[nx]?.scrollIntoView({ behavior: 'smooth' });
      return nx;
    });
  }, [n, mode]);
  useEffect(() => { if (typeof ctrl === 'number' && ctrl !== idx) go(ctrl, 'ctrl'); }, [ctrl]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onIndex?.(idx); }, [idx, onIndex]);
  useEffect(() => { setPaused(!autoplay); }, [autoplay]);
  // χρόνος σκηνής + μπάρες προόδου (απευθείας στο DOM για ομαλότητα)
  useEffect(() => {
    let raf, last = performance.now();
    const f = (now) => {
      raf = requestAnimationFrame(f);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const s = scenes[idx]; if (!s) return;
      const P = pointer.current, W = wrap.current;
      if (W) { W.style.setProperty('--e', (P.e || 0).toFixed(3)); W.style.setProperty('--mx', (P.x - 0.5).toFixed(3)); W.style.setProperty('--my', (P.y - 0.5).toFixed(3)); }
      if (!held && !paused && story.auto && mode === 'stories') el.current += dt;
      const k = Math.min(1, el.current / (s.dur || 6));
      bars.current.forEach((b, i) => { if (b) b.style.transform = `scaleX(${i < idx ? 1 : i > idx ? 0 : (mode === 'scroll' ? 1 : k)})`; });
      if (k >= 1 && mode === 'stories' && story.auto) { if (idx < n - 1) go(idx + 1, 'auto'); else setEnded(true); }
    };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [idx, held, paused, story.auto, mode, n, scenes, go]);
  // πλήκτρα
  useEffect(() => {
    if (embed) return;
    const k = (e) => { if (e.target.closest?.('input,textarea')) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && mode === 'stories')) { e.preventDefault(); go(idx + 1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(idx - 1); }
      else if (e.key === 'Escape') onExit?.();
      else if (e.key.toLowerCase() === 'm') music.toggleMute(); else if (e.key.toLowerCase() === 'p') setPaused((p) => !p); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [idx, go, embed, onExit, music, mode]);
  // αφή: πάτημα αριστερά/δεξιά, κράτημα = παύση, σύρσιμο πάνω/κάτω
  const down = useRef(null), wheelT = useRef(0);
  const onPointerMove = (e) => { if (!wrap.current) return; pointerMove(pointer.current, wrap.current, e); if (e.buttons || e.pointerType === 'touch') pointer.current.touch = Math.min(1, pointer.current.touch + 0.06); };
  const onPointerDown = (e) => {
    if (!wrap.current) return; pointerDown(pointer.current, wrap.current, e);
    const r = wrap.current.getBoundingClientRect(); wrap.current.style.setProperty('--tx', `${((e.clientX - r.left) / r.width) * 100}%`); wrap.current.style.setProperty('--ty', `${((e.clientY - r.top) / r.height) * 100}%`);
    if (mode !== 'stories' || e.target.closest('a,button,input,select,textarea')) return; down.current = { x: e.clientX, y: e.clientY, t: Date.now(), hold: setTimeout(() => setHeld(true), 230) }; };
  const onPointerUp = (e) => {
    const d = down.current; down.current = null; if (!d) return; clearTimeout(d.hold);
    const dx = e.clientX - d.x, dy = e.clientY - d.y, wasHeld = held; setHeld(false);
    if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx)) { go(idx + (dy < 0 ? 1 : -1)); return; }
    if (Math.abs(dx) > 60) { go(idx + (dx < 0 ? 1 : -1)); return; }
    if (wasHeld || Date.now() - d.t > 400) return;
    const r = wrap.current.getBoundingClientRect(); go(idx + ((e.clientX - r.left) / r.width < 0.3 ? -1 : 1));
  };
  const onWheel = (e) => { if (mode !== 'stories' || embed) return; const now = Date.now(); if (Math.abs(e.deltaY) < 25 || now - wheelT.current < 650) return; wheelT.current = now; go(idx + (e.deltaY > 0 ? 1 : -1)); };
  // λειτουργία κύλισης: ποια σκηνή φαίνεται
  useEffect(() => {
    if (mode !== 'scroll' || !scroller.current) return;
    const io = new IntersectionObserver((es) => { for (const en of es) if (en.isIntersecting && en.intersectionRatio > 0.55) { const i = +en.target.dataset.i; setIdx((cur) => { if (cur !== i) { setVisit((v) => ({ ...v, [i]: (v[i] || 0) + 1 })); } return i; }); } }, { root: scroller.current, threshold: [0.55, 0.8] });
    [...scroller.current.children].forEach((c) => io.observe(c)); return () => io.disconnect();
  }, [mode, n]);
  useEffect(() => { ensureGrain(); }, []);
  const cur = scenes[idx], pal = palOf(cur);
  if (!n) return <div className="wr-empty">Πρόσθεσε σκηνές για να ξεκινήσει η ιστορία.</div>;
  const state = (i) => (i === idx ? 'cur' : i < idx ? 'past' : 'next');
  const near = (i) => Math.abs(i - idx) <= 1 || i === prev;
  return (
    <div ref={wrap} className={`wr-story wr-m-${mode}${held ? ' wr-paused' : ''}`} style={{ ...cssPal(pal), background: pal.bg }}
      onPointerMove={onPointerMove} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { if (down.current) clearTimeout(down.current.hold); down.current = null; setHeld(false); }} onWheel={onWheel}
      onContextMenu={(e) => e.preventDefault()} aria-roledescription="ιστορία" aria-label={story.brand}>
      <div ref={scroller} className="wr-scenes">
        {scenes.map((s, i) => (
          <section key={s.id} data-i={i} className={`wr-sc wr-t-${s.type} wr-${state(i)} wr-halo${palOf(s).fg === '#FFFFFF' ? ' wr-dark' : ''}`} style={{ ...cssPal(palOf(s)), background: palOf(s).bg }} aria-hidden={i !== idx} aria-label={`Σκηνή ${i + 1} από ${n}`}>
            {(mode === 'scroll' ? Math.abs(i - idx) <= 1 : near(i)) && <>
              <LiquidBg pal={palKey(s.pal) || 'holo'} overlay={s.fx} pointer={pointer} energy={music.sample} seed={i * 1.37} active={i === idx || i === prev} className="wr-fx" />
              <div key={visit[i] || 0} className={`wr-content${i === idx ? ' on' : ''}`}><div className="wr-float"><SceneBody s={s} on={i === idx} shareUrl={shareUrl} onReplay={i === n - 1 && mode === 'stories' ? () => go(0) : null} /></div></div>
            </>}
          </section>))}
      </div>
      {story.grain && <div className="wr-grain" aria-hidden="true" />}
      <div className="wr-ui">
        <div className="wr-bars" aria-hidden="true">{scenes.map((s, i) => <span key={s.id}><i ref={(r) => { bars.current[i] = r; }} /></span>)}</div>
        <div className="wr-top-ui">
          <span className="wr-brand"><Lockup text={story.brand} /></span>
          <span className="wr-tools">
            {mode === 'stories' && <button type="button" className="wr-ic" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Συνέχεια' : 'Παύση'}>{paused ? <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg>}</button>}
            {music.has && <button type="button" className="wr-ic" onClick={() => { if (!music.playing) music.start(); else music.toggleMute(); }} aria-label={music.muted || !music.playing ? 'Ήχος' : 'Σίγαση'}>{music.muted || !music.playing ? <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4zm11.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM13 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z" fill="currentColor" /></svg>}</button>}
            {onExit && <button type="button" className="wr-ic" onClick={onExit} aria-label="Κλείσιμο"><svg viewBox="0 0 24 24"><path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z" fill="currentColor" /></svg></button>}
          </span>
        </div>
        {mode === 'stories' && idx === 0 && !embed && <p className="wr-hint" aria-hidden="true">Πάτα δεξιά ή σύρε προς τα πάνω</p>}
        {ended && mode === 'stories' && !embed && <button type="button" className="wr-replay" onClick={() => go(0)}>Ξανά από την αρχή</button>}
        <p className="sr-only" aria-live="polite">Σκηνή {idx + 1} από {n}</p>
      </div>
    </div>
  );
}

/* ---------------- στο άρθρο: κάρτα-εξώφυλλο → πλήρης οθόνη ---------------- */
export default function WrappedPlayer({ story, title, shareUrl }) {
  const music = useMusic(story.music);
  const [open, setOpen] = useState(false);
  const first = story.scenes?.[0], pal = palOf(first || { pal: 'violet' });
  const pointer = useRef(newPointer());
  useEffect(() => { ensureGrain(); }, []);
  const start = () => { setOpen(true); music.start(); };
  const exit = useCallback(() => { setOpen(false); music.pause(); }, [music]);
  useEffect(() => { if (!open) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, [open]);
  return (
    <>
      <div className="wr-cover wr-halo" style={{ ...cssPal(PALETTES.holo), background: PALETTES.holo.bg }} onPointerMove={(e) => { pointerMove(pointer.current, e.currentTarget, e); e.currentTarget.style.setProperty('--mx', (pointer.current.tx - 0.5).toFixed(3)); e.currentTarget.style.setProperty('--my', (pointer.current.ty - 0.5).toFixed(3)); }} onPointerLeave={(e) => { e.currentTarget.style.setProperty('--mx', 0); e.currentTarget.style.setProperty('--my', 0); }} onPointerDown={(e) => pointerDown(pointer.current, e.currentTarget, e)}>
        <LiquidBg pal="holo" pointer={pointer} active={!open} className="wr-fx" />
        <div className="wr-grain" aria-hidden="true" />
        <div className="wr-cover-in">
          <h2 className="wr-cover-t"><Lockup text={story.brand} /></h2>
          <p className="wr-cover-a">{title}</p>
          <p className="wr-cover-s">{story.scenes?.length || 0} σκηνές · {story.music?.url ? 'με μουσική' : 'χωρίς ήχο'}</p>
          <button type="button" className="wr-btn wr-go" onClick={start} disabled={!story.scenes?.length}>Πάμε</button>
          {story.music?.url && <small className="wr-cover-n">Άνοιξε τον ήχο για την πλήρη εμπειρία</small>}
        </div>
      </div>
      {open && <div className="wr-full" role="dialog" aria-modal="true" aria-label={story.brand}>
        <div className="wr-blur" style={{ background: pal.bg }} aria-hidden="true" />
        <div className="wr-phone"><Story story={story} music={music} onExit={exit} shareUrl={shareUrl} /></div>
      </div>}
    </>
  );
}
