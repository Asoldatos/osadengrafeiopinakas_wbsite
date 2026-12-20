'use client';
import { useEffect, useRef } from 'react';
import { createLiquid } from './liquid';
import { drawFx } from './fx';
import { PALETTES, rampOf } from '@/lib/wrapped.mjs';

/* =====================================================================================
   Υγρό ολόγραμμα + «αναταραχή» από ποντίκι/δάχτυλο (δίνη, σπρώξιμο, κυματάκι στο κλικ).
   Ένα κοινό κομμάτι για τις σκηνές του Wrapped, την κάρτα στο άρθρο και τη σελίδα διαφημίσεων.
   ===================================================================================== */
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Κατάσταση δείκτη με «φυσική»: ομαλή θέση, ταχύτητα, δίνη που σβήνει σιγά σιγά. */
export function newPointer() { return { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, vx: 0, vy: 0, swirl: 0, touch: 0, cx: 0.5, cy: 0.5, c0: -1e9, e: 0, last: 0 }; }
export function pointerMove(P, el, e) {
  const r = el.getBoundingClientRect(); if (!r.width) return;
  P.tx = (e.clientX - r.left) / r.width; P.ty = (e.clientY - r.top) / r.height;
}
export function pointerDown(P, el, e) { pointerMove(P, el, e); P.cx = P.tx; P.cy = P.ty; P.c0 = performance.now(); P.touch = Math.min(1, P.touch + 0.6); }
function stepPointer(P, now) {
  const dt = Math.min(0.1, (now - (P.last || now)) / 1000) || 0.016; P.last = now;
  const ox = P.x, oy = P.y;
  P.x += (P.tx - P.x) * Math.min(1, dt * 10); P.y += (P.ty - P.y) * Math.min(1, dt * 10);
  const vx = (P.x - ox) / dt, vy = (P.y - oy) / dt;
  P.vx = P.vx * 0.82 + vx * 0.18 * 0.12; P.vy = P.vy * 0.82 + vy * 0.18 * 0.12;
  const sp = Math.hypot(vx, vy), dir = Math.sign(vx * (0.5 - P.y) - vy * (0.5 - P.x)) || 1;
  P.swirl = Math.max(-3.2, Math.min(3.2, P.swirl * 0.93 + dir * Math.min(sp, 6) * 0.09));
  P.touch *= 0.95;
}

/**
 * Καμβάς υγρού. pal: κλειδί παλέτας. overlay: επιπλέον 2D εφέ (contour, rings, globe, iris) σαν «μελάνι».
 * pointer: ref από newPointer(). energy: (t) => {energy, beat} ή null. seed: διαφορετικό σχήμα ανά σκηνή.
 */
export default function LiquidBg({ pal = 'holo', overlay = 'none', pointer, energy, seed = 0, active = true, className = '' }) {
  const gl = useRef(null), ov = useRef(null), own = useRef(null), Lr = useRef(undefined);
  useEffect(() => () => { Lr.current?.dispose(); Lr.current = undefined; }, []);
  if (!own.current) own.current = newPointer();
  useEffect(() => {
    if (!active) return;
    const P = (pointer || own).current, p = PALETTES[pal] || PALETTES.holo, ramp = rampOf(p), still = reduced(), t0 = performance.now();
    const c = gl.current, o = ov.current; if (!c) return;
    if (Lr.current === undefined) { try { Lr.current = createLiquid(c); } catch { Lr.current = null; } }
    const L = Lr.current;
    const g2 = o && overlay !== 'none' ? o.getContext('2d') : null, fb = !L ? c.getContext('2d') : null;
    const ink = { bg: p.bg, fg: p.fg, a: p.fg, b: p.fg, c: p.fg };
    let raf, last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 30) return; last = now;
      stepPointer(P, now);
      const t = still ? 2 : now / 1000, m = energy ? energy(t) : { energy: 0.15 + 0.05 * Math.sin(t * 1.4), beat: false };
      P.e = m.energy;
      const W = Math.round(c.clientWidth * 0.5), H = Math.round(c.clientHeight * 0.5);
      if (!W || !H) return; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      const clk = (now - P.c0) / 1000;
      if (L) L.draw({ t: t + 40, energy: still ? 0.2 : m.energy, touch: P.touch, px: P.x, py: P.y, vx: P.vx, vy: P.vy, swirl: still ? 0 : P.swirl, clk: clk < 3 ? clk : -1, cx: P.cx, cy: P.cy, seed, ramp, streak: !!p.streak, bias: p.bias || 0 });
      else if (fb) { fb.fillStyle = p.bg; fb.fillRect(0, 0, W, H); drawFx(fb, W, H, { fx: 'aura', pal: { ...p, a: ramp[3], b: ramp[2], c: ramp[4] }, t, age: 9, energy: m.energy, px: P.x, py: P.y, touch: P.touch }); }
      if (g2) {
        const k = Math.min(window.devicePixelRatio || 1, 1.25), W2 = Math.round(o.clientWidth * k), H2 = Math.round(o.clientHeight * k);
        if (o.width !== W2 || o.height !== H2) { o.width = W2; o.height = H2; }
        drawFx(g2, W2, H2, { fx: overlay, pal: ink, t, age: (now - t0) / 1000, energy: m.energy, beat: m.beat, px: P.x, py: P.y, touch: P.touch });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, pal, overlay, seed, pointer, energy]);
  return (
    <div className={`lq ${className}`} aria-hidden="true">
      <canvas ref={gl} className="lq-gl" />
      {overlay !== 'none' && <canvas ref={ov} className="lq-ov" />}
    </div>);
}
