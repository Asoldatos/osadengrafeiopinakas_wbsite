'use client';
import { useEffect, useRef } from 'react';

/** Δωροκάρτα σε 3D: γέρνει προς τον δείκτη/δάχτυλο, με ολογραφική λάμψη. Χωρίς σήματα εταιρειών: χρώματα + όνομα (ή εικόνα της σύνταξης). */
export function GiftCard({ card, value, selected = false, small = false, tilt = true, onClick, as = 'div', ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el || !tilt || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const move = (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el.style.setProperty('--rx', `${(-y * 16).toFixed(2)}deg`); el.style.setProperty('--ry', `${(x * 20).toFixed(2)}deg`); el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`); el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`); }); };
    const leave = () => { cancelAnimationFrame(raf); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, [tilt]);
  const Tag = as;
  return (
    <Tag ref={ref} className={`gc${selected ? ' is-sel' : ''}${small ? ' sm' : ''}`} style={{ '--c1': card.c1, '--c2': card.c2 }} onClick={onClick} {...rest}>
      <span className="gc-in">
        {card.img ? <img className="gc-img" src={card.img} alt="" /> : <span className="gc-pattern" aria-hidden="true" />}
        <span className="gc-chip" aria-hidden="true" />
        <span className="gc-kind">{card.cat === 'stores' ? 'Δωροκάρτα καταστήματος' : 'Δωροκάρτα'}</span>
        <span className="gc-name">{card.name}</span>
        {value && <span className="gc-val">{value}</span>}
        <span className="gc-shine" aria-hidden="true" />
        {selected && <span className="gc-check" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
      </span>
    </Tag>
  );
}

/** Κουτί δώρου σε 3D (CSS): περιστρέφεται αργά· open = το καπάκι πετάγεται. */
export function GiftBox({ open = false, size = 150 }) {
  return (
    <div className={`gbox${open ? ' is-open' : ''}`} style={{ '--s': `${size}px` }} aria-hidden="true">
      <div className="gbox-spin">
        <div className="gbox-body">{['f', 'b', 'l', 'r', 'd'].map((k) => <i key={k} className={`gb-face gb-${k}`} />)}</div>
        <div className="gbox-lid">{['t', 'f', 'b', 'l', 'r'].map((k) => <i key={k} className={`gl-face gl-${k}`} />)}<i className="gl-bow a" /><i className="gl-bow b" /></div>
      </div>
      <div className="gbox-glow" />
    </div>
  );
}

/** Κομφετί σε canvas (σταματά μόνο του, σέβεται το «λιγότερη κίνηση»). */
export function Confetti({ run, colors = ['#FFC21F', '#E5231B', '#00C8E0', '#9B2CFF', '#1FA0FF', '#2C9A5C'] }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!run || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current, ctx = cv.getContext('2d'); let raf, t = 0;
    const fit = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; }; fit(); addEventListener('resize', fit);
    const P = Array.from({ length: 180 }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height * 0.6, w: (6 + Math.random() * 8) * devicePixelRatio, h: (8 + Math.random() * 10) * devicePixelRatio,
      vx: (Math.random() - 0.5) * 3, vy: (2 + Math.random() * 3) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, c: colors[(Math.random() * colors.length) | 0] }));
    const tick = () => { t++; ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of P) { p.x += p.vx + Math.sin((t + p.r * 40) / 30); p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(t / 8 + p.r)); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); }
      if (t < 420) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, cv.width, cv.height); };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', fit); };
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="gw-confetti" aria-hidden="true" />;
}
/** Πεσμένα «αστεράκια/χιόνι» του φόντου (CSS). */
export function Sparkles({ n = 26 }) {
  return <div className="gw-sparks" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${6 + (i % 7)}s`, '--dl': `${-(i * 0.7) % 9}s`, '--z': `${0.4 + (i % 5) / 6}` }} />)}</div>;
}
