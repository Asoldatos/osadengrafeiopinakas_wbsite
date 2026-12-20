'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { MascotSay } from '../Mascot';
import Pic from '../Pic';
import NewsletterForm from '../NewsletterForm';
import { PromoBanner } from '../giveaway/Promo';
import { fmtDate } from '@/lib/util';
import { sourceOf } from '@/lib/landing.mjs';
import LandingMusic from './LandingMusic';

/* =====================================================================================
   Σελίδα υποδοχής διαφημίσεων (/welcome). Ένας επισκέπτης που δεν μας ξέρει πρέπει μέσα
   σε 5 δευτερόλεπτα να καταλάβει τι είμαστε και να πατήσει κάτι.
   ===================================================================================== */

/* ---- μετρητής: επισκέψεις / κλικ / εγγραφές (μόνο αθροίσματα, τίποτα προσωπικό) ---- */
let SRC = 'direct';
function hit(kind) {
  try { fetch('/api/landing/hit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, src: SRC }), keepalive: true }).catch(() => {}); } catch {}
}
function useTrack() {
  useEffect(() => {
    try {
      const p = Object.fromEntries(new URLSearchParams(window.location.search));
      SRC = sourceOf(p);
      const key = `osa:lp:${SRC}`;
      if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); hit('visit'); }
    } catch { hit('visit'); }
  }, []);
}

/* ---- αριθμός που μετράει προς τα πάνω όταν φανεί ---- */
function Count({ to }) {
  const el = useRef(null), [v, setV] = useState(0);
  useEffect(() => {
    const node = el.current; if (!node) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(to); return; }
    let raf;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const f = (now) => { const k = Math.min(1, (now - t0) / 1400); setV(Math.round(to * (1 - Math.pow(1 - k, 4)))); if (k < 1) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
    }, { threshold: 0.4 });
    io.observe(node); return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={el}>{v.toLocaleString('el-GR')}</span>;
}

/* ---- εμφάνιση στοιχείων όταν μπαίνουν στην οθόνη ---- */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll('.lp [data-rv]');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('rv-on')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('rv-on'); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, []);
}

const Cta = ({ href, children, kind = '', onClick }) => {
  const cls = `btn ${kind}`.trim(), click = () => { hit('click'); onClick?.(); };
  if (href.startsWith('#')) return <a className={cls} href={href} onClick={click}>{children}</a>;
  if (href.startsWith('/')) return <Link className={cls} href={href} onClick={click}>{children}</Link>;
  return <a className={cls} href={href} onClick={click} rel="noopener">{children}</a>;
};
const Tag = ({ a }) => (a.category_name ? <span className="tag" style={{ '--c': a.category_color || '#00C8E0' }}>{a.category_name}</span> : null);

/* ---- κιμωλιές που «ζωγραφίζονται» στον πίνακα ---- */
const Doodles = () => (
  <svg className="lp-doodles" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
    <path d="M60 520c40-30 80-30 120 0s80 30 120 0" /><path d="M1040 90l30 30m0-30l-30 30" /><circle cx="1110" cy="470" r="26" />
    <path d="M90 110l14 30 32 4-24 22 6 32-28-16-28 16 6-32-24-22 32-4z" /><path d="M980 540q40-60 100-20t110-30" />
  </svg>);

export default function Landing({ L, articles = [], stats = {}, promo, siteName }) {
  useTrack(); useReveal();
  const [bar, setBar] = useState(false);
  useEffect(() => {
    const f = () => setBar(window.scrollY > window.innerHeight * 0.8);
    f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f);
  }, []);
  const S = L.sections, stack = [...articles.filter((a) => a.cover_url), ...articles.filter((a) => !a.cover_url)].slice(0, 3);
  const nums = [
    [stats.articles, stats.articles === 1 ? 'άρθρο' : 'άρθρα', 'var(--c1)'], [stats.editions, stats.editions === 1 ? 'τεύχος' : 'τεύχη', 'var(--c3)'],
    [stats.writers, stats.writers === 1 ? 'συντάκτης' : 'συντάκτες', 'var(--c6)'], [stats.views, 'αναγνώσεις', 'var(--c4)'],
  ].filter(([v]) => v > 0);
  const features = [
    ['/play', 'Παιχνίδια', 'Κουίζ, κρεμάλα και το 3D παιχνίδι του Κιμωλάκη.', 'var(--c3)', 'M6 12h4m-2-2v4m7-1h.01M18 11h.01M7 6h10a5 5 0 0 1 5 5v2a4 4 0 0 1-7 2.6L14 14h-4l-1 1.6A4 4 0 0 1 2 13v-2a5 5 0 0 1 5-5z'],
    ['/videos', 'Βίντεο', 'Ρεπορτάζ και παρασκήνια από την ομάδα μας.', 'var(--c2)', 'M4 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm14 5 4-3v10l-4-3'],
    ['/editions', 'Τεύχη', 'Ξεφύλλισε ολόκληρα τα τεύχη της εφημερίδας.', 'var(--c1)', 'M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 8h10M7 16h7M7 8h5'],
    ['/categories', 'Κατηγορίες', 'Σχολείο, αθλητικά, τεχνολογία, τέχνες και άλλα.', 'var(--c5)', 'M3 7l9-4 9 4-9 4-9-4zm0 5 9 4 9-4M3 17l9 4 9-4'],
  ];
  return (
    <div className="lp">
      {/* ---------------- ΠΡΩΤΗ ΟΘΟΝΗ ---------------- */}
      <section className="lp-hero board">
        <Doodles />
        <div className="wrap lp-hero-in">
          <div className="lp-hero-t">
            {L.kicker && <p className="lp-kick lp-in" style={{ '--d': '.05s' }}>{L.kicker}</p>}
            <h1 className="lp-title lp-in" style={{ '--d': '.15s' }}>{L.title}</h1>
            <svg className="lp-squig" viewBox="0 0 240 16" aria-hidden="true"><path d="M3 10c20-10 40-10 60 0s40 10 60 0 40-10 60 0 40 10 54 0" /></svg>
            {L.sub && <p className="lp-sub lp-in" style={{ '--d': '.35s' }}>{L.sub}</p>}
            <div className="btns lp-in" style={{ '--d': '.5s' }}>
              <Cta href={L.ctaHref} kind="lp-main">{L.cta}<span aria-hidden="true" className="lp-arr">→</span></Cta>
              {L.cta2 && <Cta href={L.cta2Href} kind="btn-light">{L.cta2}</Cta>}
            </div>
            <ul className="lp-trust lp-in" style={{ '--d': '.65s' }}><li>Δωρεάν</li><li>Χωρίς λογαριασμό</li><li>Γραμμένο από μαθητές</li></ul>
          </div>
          <div className="lp-hero-v" aria-hidden={!stack.length}>
            <div className="lp-stack">{stack.map((a, i) => (
              <Link key={a.id} href={`/articles/${a.slug}`} className={`lp-pin lp-pin${i}`} onClick={() => hit('click')} tabIndex={-1}>
                {a.cover_url ? <Pic src={a.cover_url} alt="" ratio="16/10" sizes="300px" priority={i === 0} /> : <span className="lp-pin-ph" style={{ '--c': a.category_color || ['#00C8E0', '#FFC21F', '#E5231B'][i] }}>{a.category_name || 'Άρθρο'}</span>}<b>{a.title}</b></Link>))}
            </div>
            {L.mascot && <div className="lp-mascot"><MascotSay mood="happy" text={L.mascot} size={110} /></div>}
          </div>
        </div>
        <a href="#lp-more" className="lp-down" aria-label="Δες περισσότερα"><span /></a>
      </section>

      <div id="lp-more" />
      {/* ---------------- ΑΡΙΘΜΟΙ ---------------- */}
      {S.stats && nums.length > 1 && (
        <section className="lp-nums" aria-label="Η εφημερίδα σε αριθμούς">
          <div className="wrap lp-nums-in">{nums.map(([v, l, c], i) => (
            <div key={l} className="lp-num" data-rv style={{ '--c': c, '--d': `${i * 0.08}s` }}><b><Count to={v} /></b><span>{l}</span></div>))}</div>
        </section>)}

      {/* ---------------- GIVEAWAY ---------------- */}
      {S.giveaway && promo && <div className="wrap lp-gw" data-rv><PromoBanner p={promo} variant="home" /></div>}

      {/* ---------------- ΑΡΘΡΑ ---------------- */}
      {S.articles && articles.length > 0 && (
        <section id="arthra" className="wrap lp-sec">
          <div className="lp-head" data-rv><h2 className="h2">{L.articlesTitle}</h2><Link href="/articles" className="lp-all" onClick={() => hit('click')}>Όλα τα άρθρα <span aria-hidden="true">→</span></Link></div>
          <div className="lp-grid">{articles.map((a, i) => (
            <Link key={a.id} href={`/articles/${a.slug}`} className={`acard lp-card${i === 0 ? ' lp-card1' : ''}`} data-rv style={{ '--d': `${(i % 3) * 0.08}s` }} onClick={() => hit('click')}>
              <Pic src={a.cover_url} alt="" ratio={i === 0 ? '16/9' : '16/10'} sizes="(max-width:800px) 100vw, 33vw" />
              <div className="acard-b"><Tag a={a} /><h3>{a.title}</h3>{i === 0 && a.subtitle && <p>{a.subtitle}</p>}<p className="meta">{a.author_name && <>{a.author_name} · </>}{fmtDate(a.date)}</p></div>
            </Link>))}</div>
        </section>)}

      {/* ---------------- ΓΙΑΤΙ ---------------- */}
      {S.why && L.why.length > 0 && (
        <section className="lp-why-w">
          <div className="wrap lp-sec">
            <h2 className="h2 lp-center" data-rv>Γιατί να μας διαβάσεις</h2>
            <div className="lp-why">{L.why.map((w, i) => (
              <div key={i} className="lp-why-c" data-rv style={{ '--c': ['var(--c1)', 'var(--c3)', 'var(--c2)'][i % 3], '--d': `${i * 0.1}s` }}>
                <span className="lp-why-n" aria-hidden="true">{i + 1}</span><h3>{w.t}</h3><p>{w.d}</p></div>))}</div>
          </div>
        </section>)}

      {/* ---------------- ΤΙ ΑΛΛΟ ---------------- */}
      {S.features && (
        <section className="wrap lp-sec">
          <h2 className="h2" data-rv>Δεν είναι μόνο άρθρα</h2>
          <div className="lp-feat">{features.map(([href, t, d, c, path], i) => (
            <Link key={href} href={href} className="lp-tile" data-rv style={{ '--c': c, '--d': `${i * 0.07}s` }} onClick={() => hit('click')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg><b>{t}</b><span>{d}</span><i aria-hidden="true">→</i></Link>))}</div>
        </section>)}

      {/* ---------------- NEWSLETTER ---------------- */}
      {S.newsletter && (
        <section id="newsletter" className="lp-nl-w board">
          <div className="wrap lp-nl" data-rv>
            <div><h2 className="h2">{L.nlTitle}</h2>{L.nlText && <p className="lede">{L.nlText}</p>}</div>
            <div className="lp-nl-f"><NewsletterForm button="Θέλω!" onDone={() => hit('signup')} /></div>
          </div>
        </section>)}

      {/* ---------------- ΣΥΧΝΕΣ ΕΡΩΤΗΣΕΙΣ ---------------- */}
      {S.faq && L.faq.length > 0 && (
        <section className="narrow lp-sec lp-faq-w">
          <h2 className="h2" data-rv>Συχνές ερωτήσεις</h2>
          <div className="lp-faq">{L.faq.map((f, i) => <details key={i} data-rv><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        </section>)}

      {/* ---------------- ΤΕΛΟΣ ---------------- */}
      <section className="wrap lp-end" data-rv>
        <p className="lp-end-k">{siteName}</p>
        <h2 className="h2">Το επόμενο άρθρο σε περιμένει.</h2>
        <div className="btns center"><Cta href="/" kind="lp-main">Πάμε στην αρχική<span aria-hidden="true" className="lp-arr">→</span></Cta></div>
      </section>

      <LandingMusic music={L.music} />

      {/* κουμπί που μένει κάτω στο κινητό */}
      <div className={`lp-bar${bar ? ' on' : ''}`} aria-hidden={!bar}>
        <Cta href={L.ctaHref === '#arthra' && !(S.articles && articles.length) ? '/articles' : L.ctaHref} kind="lp-main">{L.cta}</Cta>
      </div>
    </div>
  );
}
