'use client';
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Mascot from '@/components/Mascot';
import { fmtWhen, areaOf, adOn } from '@/lib/giveaway.mjs';

/* =====================================================================================
   Καμπάνια του διαγωνισμού μέσα στον ιστότοπο: μπάρα, αναδυόμενο, κουμπί, διαφημίσεις και οδηγίες
   στο άρθρο με τις κρυμμένες λέξεις. Οδηγεί τον επισκέπτη σε δύο βήματα: άρθρο → φόρμα συμμετοχής.
   Η πρόοδος (διάβασε το άρθρο / έστειλε) κρατιέται μόνο σε αυτή τη συσκευή.
   ===================================================================================== */
export const SUBMIT = '/contact?kind=giveaway#cf';
export const articleHref = (p) => (p.article ? `/articles/${p.article.slug}` : null);
const sget = (s, k) => { try { return s.getItem(k); } catch { return null; } };
const sset = (s, k, v) => { try { s.setItem(k, v); } catch {} };
const ls = () => (typeof window !== 'undefined' ? window.localStorage : null), ss = () => (typeof window !== 'undefined' ? window.sessionStorage : null);
const ping = () => { try { window.dispatchEvent(new Event('gwp')); } catch {} };
/** Σημειώνει ότι ο επισκέπτης διάβασε το άρθρο / έστειλε συμμετοχή (το καλεί και η φόρμα επικοινωνίας). */
export const markRead = (p) => { sset(ls(), `gwp:${p.key}:read`, '1'); ping(); };
export const markSent = (giveawayId) => { sset(ls(), `gwp:sent:${giveawayId}`, '1'); ping(); };

/** Πού βρίσκεται ο επισκέπτης στη διαδρομή: { read, sent }. */
export function useProgress(p, preview = false) {
  const [st, setSt] = useState({ read: false, sent: false });
  useEffect(() => {
    if (preview || !p) return;
    const f = () => setSt({ read: sget(ls(), `gwp:${p.key}:read`) === '1', sent: sget(ls(), `gwp:sent:${p.id}`) === '1' });
    f(); window.addEventListener('gwp', f); window.addEventListener('storage', f);
    return () => { window.removeEventListener('gwp', f); window.removeEventListener('storage', f); };
  }, [p, preview]);
  return st;
}
const left = (iso) => { const ms = new Date(iso) - Date.now(); if (!(ms > 0)) return null; return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 }; };
function useLeft(to) {
  const [t, setT] = useState(null);
  useEffect(() => { if (!to) return; const f = () => setT(left(to)); f(); const iv = setInterval(f, 1000); return () => clearInterval(iv); }, [to]);
  return t;
}
const short = (t) => (!t ? '' : t.d > 0 ? `${t.d} ${t.d === 1 ? 'μέρα' : 'μέρες'} ${t.h} ώρ.` : t.h > 0 ? `${t.h} ώρ. ${t.m} λεπ.` : `${t.m} λεπ. ${String(t.s).padStart(2, '0')} δευτ.`);
function Clock({ to, label }) {
  const t = useLeft(to); if (!t) return null;
  return <div className="gwp-clock" role="timer" aria-label={label}>{[['d', 'μέρες'], ['h', 'ώρες'], ['m', 'λεπτά'], ['s', 'δευτ.']].map(([k, l]) => <span key={k}><b>{String(t[k]).padStart(2, '0')}</b><small>{l}</small></span>)}</div>;
}

/* ---------- μικρά εικονίδια (χωρίς emoji) ---------- */
export const Gift = ({ s = 20 }) => <svg viewBox="0 0 24 24" width={s} height={s} aria-hidden="true"><path fill="currentColor" d="M20 8h-2.2A3 3 0 0 0 12 4.8 3 3 0 0 0 6.2 8H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h.5v7a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-7h.5a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1Zm-5-2a1 1 0 1 1 0 2h-2a2 2 0 0 1 2-2ZM9 6a2 2 0 0 1 2 2H9a1 1 0 1 1 0-2Zm-4 4h6v1H5v-1Zm1.5 3H11v6H6.5v-6ZM13 19v-6h4.5v6H13Zm6-8h-6v-1h6v1Z" /></svg>;
const Arrow = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M13.3 5.3a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4l-6 6a1 1 0 1 1-1.4-1.4l4.3-4.3H4a1 1 0 1 1 0-2h13.6l-4.3-4.3a1 1 0 0 1 0-1.4Z" /></svg>;
const Check = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M9.5 16.6 5.2 12.3a1 1 0 1 1 1.4-1.4l2.9 2.9 7.9-7.9a1 1 0 1 1 1.4 1.4l-9.3 9.3Z" /></svg>;
const X = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6.3 6.3a1 1 0 0 1 1.4 0L12 10.6l4.3-4.3a1 1 0 1 1 1.4 1.4L13.4 12l4.3 4.3a1 1 0 0 1-1.4 1.4L12 13.4l-4.3 4.3a1 1 0 0 1-1.4-1.4l4.3-4.3-4.3-4.3a1 1 0 0 1 0-1.4Z" /></svg>;
const YT = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z" /></svg>;
const wrapCls = (p, extra) => `gw gw-s-${p.style || 'festive'} ${extra}`;
const accent = (p) => (p.accent ? { '--gacc': p.accent } : undefined);

/** Τρεις «μυστικές» κάρτες με ερωτηματικό (το δώρο μένει μυστικό). */
export function MysteryCards({ size = 1 }) {
  return <div className="gwp-cards" style={{ '--k': size }} aria-hidden="true"><span>?</span><span>?</span><span>?</span></div>;
}

/** Τα δύο βήματα που ζητάμε από τον επισκέπτη, με σημάδι σε ό,τι έχει κάνει. */
function Steps({ p, prog }) {
  const when = fmtWhen(p.reveal_at);
  return (
    <ol className="gwp-steps">
      <li className={prog.read ? 'done' : 'now'}><i>{prog.read ? <Check /> : 1}</i><span>{p.article ? <>Διάβασε το άρθρο <b>«{p.article.title}»</b> και βρες {p.words ? <b>τις {p.words} κρυμμένες λέξεις</b> : 'τις κρυμμένες λέξεις'}</> : <>Βρες {p.words ? <b>τις {p.words} κρυμμένες λέξεις</b> : 'τις κρυμμένες λέξεις'} στην εφημερίδα</>}</span></li>
      <li className={prog.sent ? 'done' : prog.read ? 'now' : ''}><i>{prog.sent ? <Check /> : 2}</i><span>Στείλε <b>όσες βρήκες</b> από τη φόρμα: κερδίζει ο πρώτος με όλες σωστές, αλλιώς <b>κλήρωση ανάμεσα σε όλους</b></span></li>
      <li><i>3</i><span>Δες ποιος κέρδισε και τι κέρδισε <b>ζωντανά στο YouTube</b>, {when}</span></li>
    </ol>);
}
/** Τα κουμπιά: πρώτα το άρθρο, μετά τη φόρμα (ανάλογα με το πού βρίσκεται ο επισκέπτης). */
function Ctas({ p, prog, onGo, small = false }) {
  const art = articleHref(p);
  if (p.phase !== 'open') return p.youtube ? <div className="gwp-btns"><a className={`gw-btn${small ? ' sm' : ''}`} href={p.youtube} target="_blank" rel="noopener noreferrer" onClick={onGo}><YT />{p.phase === 'live' ? 'Δες το live τώρα' : 'Το κανάλι μας στο YouTube'}</a></div> : null;
  if (prog.sent) return <div className="gwp-btns"><span className="gwp-sent"><Check /> Η συμμετοχή σου καταχωρίστηκε</span>{p.youtube && <a className={`gw-btn ghost${small ? ' sm' : ''}`} href={p.youtube} target="_blank" rel="noopener noreferrer" onClick={onGo}><YT />Το κανάλι μας</a>}</div>;
  const first = art && !prog.read;
  return (
    <div className="gwp-btns">
      {first && <a className={`gw-btn${small ? ' sm' : ''}`} href={art} onClick={onGo}>{p.text.ctaArticle}<Arrow /></a>}
      <a className={`gw-btn${first ? ' ghost' : ''}${small ? ' sm' : ''}`} href={SUBMIT} onClick={onGo}>{p.text.ctaSubmit}{!first && <Arrow />}</a>
      {art && !first && <a className={`gw-btn ghost${small ? ' sm' : ''}`} href={art} onClick={onGo}>Ξανά στο άρθρο</a>}
    </div>);
}

/* ================= Μπάρα στην κορυφή ================= */
export function PromoBar({ p, preview = false, onOpen }) {
  const prog = useProgress(p, preview), t = useLeft(p.phase === 'open' ? p.ends_at : null);
  const [hide, setHide] = useState(false);
  useEffect(() => { if (!preview && sget(ss(), `gwp:${p.key}:bar`)) setHide(true); }, [p.key, preview]);
  if (hide) return null;
  const close = () => { sset(ss(), `gwp:${p.key}:bar`, '1'); setHide(true); };
  const when = fmtWhen(p.reveal_at), art = articleHref(p);
  let msg, cta = null;
  if (p.phase === 'live') { msg = <><span className="gw-dot" /><b>ΖΩΝΤΑΝΑ ΤΩΡΑ:</b> η αποκάλυψη του δώρου και του νικητή!</>; cta = p.youtube && <a className="gwp-bar-cta" href={p.youtube} target="_blank" rel="noopener noreferrer">Δες το live<Arrow /></a>; }
  else if (p.phase === 'soon') { msg = <><b>Οι συμμετοχές έκλεισαν.</b> Αποκάλυψη ζωντανά στο YouTube, {when}.</>; cta = p.youtube && <a className="gwp-bar-cta" href={p.youtube} target="_blank" rel="noopener noreferrer">Το κανάλι μας<Arrow /></a>; }
  else if (prog.sent) msg = <><Check /> <b>Η συμμετοχή σου καταχωρίστηκε.</b> Τα λέμε στο live, {when}!</>;
  else {
    msg = <><span className="gwp-bar-t">{p.text.bar}</span>{t && <span className="gwp-bar-left">Λήγει σε <b>{short(t)}</b></span>}</>;
    cta = <a className="gwp-bar-cta" href={art && !prog.read ? art : SUBMIT}>{art && !prog.read ? p.text.ctaArticle : p.text.ctaSubmit}<Arrow /></a>;
  }
  return (
    <div className={wrapCls(p, 'gwp-bar')} style={accent(p)} role="region" aria-label="Διαγωνισμός">
      <button type="button" className="gwp-bar-in" onClick={onOpen} disabled={!onOpen} aria-label="Περισσότερα για τον διαγωνισμό"><span className="gwp-bar-ic"><Gift s={18} /></span><span className="gwp-bar-msg">{msg}</span></button>
      {cta}
      {!preview && <button type="button" className="gwp-x" onClick={close} aria-label="Κλείσιμο"><X /></button>}
    </div>);
}

/* ================= Το αναδυόμενο (κάρτα) ================= */
export function PromoCard({ p, prog, onClose, onGo, preview = false }) {
  return (
    <div className={wrapCls(p, 'gwp-pop')} style={accent(p)} role={preview ? undefined : 'dialog'} aria-modal={preview ? undefined : 'true'} aria-labelledby="gwp-t">
      <div className="gwp-pop-art"><MysteryCards /><div className="gwp-pop-m"><Mascot mood={prog.sent ? 'celebrate' : 'wave'} size={110} /></div></div>
      <div className="gwp-pop-b">
        <p className="gw-kicker">{p.phase === 'live' ? 'Ζωντανά τώρα' : 'Διαγωνισμός'}</p>
        <h2 id="gwp-t" className="gwp-h">{p.phase === 'open' ? p.text.title : p.title}</h2>
        {p.phase === 'open' && <p className="gwp-p">{p.text.text}</p>}
        {p.phase === 'open' ? <Steps p={p} prog={prog} /> : <p className="gwp-p">{p.phase === 'live' ? 'Η αποκάλυψη του δώρου και του νικητή γίνεται τώρα, ζωντανά στο YouTube.' : `Οι συμμετοχές έκλεισαν. Ο νικητής και το δώρο αποκαλύπτονται ζωντανά στο YouTube, ${fmtWhen(p.reveal_at)}.`}</p>}
        {p.phase === 'open' && <Clock to={p.ends_at} label="Χρόνος μέχρι να κλείσουν οι συμμετοχές" />}
        <Ctas p={p} prog={prog} onGo={onGo} />
        <a className="gwp-terms" href="/giveaway/terms" onClick={onGo}>Όροι συμμετοχής</a>
      </div>
      {onClose && <button type="button" className="gwp-x" onClick={onClose} aria-label="Κλείσιμο"><X /></button>}
    </div>);
}

/* ================= Ό,τι μπαίνει σε όλες τις σελίδες: μπάρα + αναδυόμενο + κουμπί ================= */
export default function PromoLayer({ p }) {
  const path = usePathname() || '';
  const prog = useProgress(p), [pop, setPop] = useState(false);
  const art = articleHref(p);
  const area = areaOf(path, art || ''), onTarget = area === 'target', onForm = area === 'contact', skip = path.startsWith('/giveaway') || path.startsWith('/editor-panel') || path.startsWith('/account/login');
  const runs = (ad) => adOn(p.grid, ad, area);   // ο πίνακας «ποια διαφήμιση τρέχει πού» της σύνταξης
  // αναδυόμενο: μετά από λίγα δευτερόλεπτα, με τη συχνότητα που όρισε η σύνταξη, όχι πάνω σε άλλο παράθυρο
  useEffect(() => {
    if (!runs('popup') || p.phase === 'soon' || skip || onTarget || onForm) return;
    if (sget(ls(), `gwp:sent:${p.id}`) === '1') return;
    const seenK = `gwp:${p.key}:pop`, last = +sget(ls(), seenK) || 0;
    if (p.every === 'once' && last) return;
    if (p.every === 'day' && Date.now() - last < 20 * 36e5) return;
    if (sget(ss(), seenK)) return;   // ποτέ δύο φορές στην ίδια επίσκεψη
    let tries = 0, tm;
    const tryOpen = () => {
      if (document.querySelector('[aria-modal="true"], .cine, .g3d-pop-back')) { if (++tries < 8) tm = setTimeout(tryOpen, 2500); return; }
      sset(ss(), seenK, '1'); sset(ls(), seenK, String(Date.now())); setPop(true);
    };
    tm = setTimeout(tryOpen, (p.delay || 4) * 1000);
    return () => clearTimeout(tm);
  }, [p, path, skip, onTarget, onForm]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => setPop(false), []);
  useEffect(() => { if (!pop) return; const k = (e) => e.key === 'Escape' && close(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [pop, close]);
  if (skip) return null;
  const showFab = runs('fab') && p.phase === 'open' && !onForm && !prog.sent;
  return (
    <>
      {runs('bar') && <PromoBar p={p} onOpen={() => setPop(true)} />}
      {showFab && (onTarget
        ? <a className={wrapCls(p, 'gwp-fab')} style={accent(p)} href={SUBMIT}><Gift /><span>Τις βρήκες; <b>{p.text.ctaSubmit}</b></span></a>
        : <button type="button" className={wrapCls(p, 'gwp-fab')} style={accent(p)} onClick={() => setPop(true)} aria-haspopup="dialog"><Gift /><span>Διαγωνισμός</span><i className="gwp-fab-dot" aria-hidden="true" /></button>)}
      {pop && <div className="gwp-back" onClick={close}><div className="gwp-wrap" onClick={(e) => e.stopPropagation()}><PromoCard p={p} prog={prog} onClose={close} onGo={close} /></div></div>}
    </>);
}

/* ================= Διαφήμιση μέσα στη σελίδα (αρχική, λίστα άρθρων, άλλα άρθρα) ================= */
export function PromoBanner({ p, variant = 'home', preview = false }) {
  const prog = useProgress(p, preview);
  if (!preview && prog.sent && variant !== 'home') return null;
  return (
    <section className={wrapCls(p, `gwp-ban gwp-ban-${variant}`)} style={accent(p)} aria-label="Διαγωνισμός">
      <div className="gwp-ban-art"><MysteryCards size={variant === 'home' ? 1 : .8} /></div>
      <div className="gwp-ban-b">
        <p className="gw-kicker">{p.phase === 'live' ? 'Ζωντανά τώρα' : 'Διαγωνισμός'}</p>
        <h2 className="gwp-h">{p.phase === 'open' ? p.text.title : p.title}</h2>
        {variant !== 'article' && p.phase === 'open' && <p className="gwp-p">{p.text.text}</p>}
        {p.phase === 'open' && variant !== 'article' && <Steps p={p} prog={prog} />}
        {p.phase === 'open' && variant === 'article' && <p className="gwp-p">{p.article ? <>Οι {p.words || ''} κρυμμένες λέξεις είναι στο άρθρο <b>«{p.article.title}»</b>. Βρες τις και στείλ’ τις πρώτος/η.</> : p.text.text}</p>}
        {p.phase !== 'open' && <p className="gwp-p">Ο νικητής και το δώρο αποκαλύπτονται ζωντανά στο YouTube, {fmtWhen(p.reveal_at)}.</p>}
        <div className="gwp-ban-row"><Ctas p={p} prog={prog} small={variant === 'article'} />{p.phase === 'open' && variant === 'home' && <Clock to={p.ends_at} label="Χρόνος μέχρι να κλείσουν οι συμμετοχές" />}</div>
      </div>
      {variant === 'home' && <div className="gwp-ban-m" aria-hidden="true"><Mascot mood="celebrate" size={130} /></div>}
    </section>);
}

/* ================= Στο ίδιο το άρθρο του διαγωνισμού: οδηγίες πάνω, «Στείλ’ τις» κάτω ================= */
export function PromoTarget({ p, where = 'top', preview = false }) {
  const prog = useProgress(p, preview);
  useEffect(() => { if (!preview && where === 'top' && p.phase === 'open') markRead(p); }, [p, where, preview]);
  if (p.phase !== 'open') return null;
  if (where === 'top') return (
    <aside id="gwp" className={wrapCls(p, 'gwp-note')} style={accent(p)}>
      <span className="gwp-note-ic"><Gift s={26} /></span>
      <div><p className="gw-kicker">Το άρθρο του διαγωνισμού</p><p className="gwp-note-t">{p.text.note}</p>
        <p className="gwp-note-s">Δεν χρειάζεται να τις βρεις όλες: <a href={SUBMIT}>{p.text.ctaSubmit}</a> όσες βρεις · αν κανείς δεν τις βρει όλες, κλήρωση!</p></div>
    </aside>);
  return (
    <section className={wrapCls(p, 'gwp-end')} style={accent(p)} aria-label="Στείλε τις λέξεις">
      <MysteryCards size={.7} />
      <div className="gwp-end-b">
        <h2 className="gwp-h">{prog.sent ? 'Η συμμετοχή σου καταχωρίστηκε!' : 'Βρήκες έστω και μία λέξη;'}</h2>
        <p className="gwp-p">{prog.sent ? `Τα λέμε στο live, ${fmtWhen(p.reveal_at)}.` : `Στείλ’ τες τώρα! Κερδίζει ο πρώτος με όλες σωστές· αν δεν τις βρει κανείς όλες, γίνεται κλήρωση ανάμεσα σε όλες τις συμμετοχές. Αποκάλυψη ζωντανά στο YouTube, ${fmtWhen(p.reveal_at)}.`}</p>
        {!prog.sent && <a className="gw-btn" href={SUBMIT}>{p.text.ctaSubmit}<Arrow /></a>}
      </div>
    </section>);
}

/** Σήμα πάνω στην κάρτα του άρθρου του διαγωνισμού (λίστα άρθρων). */
export function PromoFlag({ p }) { return <span className={wrapCls(p, 'gwp-flag')} style={accent(p)}><Gift s={15} />Διαγωνισμός: εδώ κρύβονται οι λέξεις</span>; }

/** Στη σελίδα Επικοινωνία: «Δεν τις βρήκες ακόμα;» με σύνδεσμο στο άρθρο. */
export function PromoHint({ p }) {
  if (p.phase !== 'open' || !p.article) return null;
  return <p className="gwp-hint"><Gift s={18} /><span>Οι λέξεις κρύβονται στο άρθρο <a href={articleHref(p)}>«{p.article.title}»</a>. Δεν τις βρήκες ακόμα; Διάβασέ το πρώτα.</span></p>;
}
