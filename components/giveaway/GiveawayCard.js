'use client';
import { useEffect, useState } from 'react';
import { GiftBox, Sparkles } from './Visuals';
import { fmtWhen } from '@/lib/giveaway.mjs';

const left = (iso) => { const ms = new Date(iso) - Date.now(); if (!(ms > 0)) return null; return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 }; };
function Count({ to }) {
  const [t, setT] = useState(null);
  useEffect(() => { const f = () => setT(left(to)); f(); const iv = setInterval(f, 1000); return () => clearInterval(iv); }, [to]);
  return t ? <div className="gw-count" role="timer" aria-label="Χρόνος μέχρι την αποκάλυψη">{[['d', 'μέρες'], ['h', 'ώρες'], ['m', 'λεπτά'], ['s', 'δευτ.']].map(([k, l]) => <span key={k}><b>{String(t[k]).padStart(2, '0')}</b><small>{l}</small></span>)}</div> : null;
}
const YT = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3Z" /></svg>;

/**
 * Ο διαγωνισμός στη σελίδα Επικοινωνία. ΜΥΣΤΗΡΙΟ: πριν την αποκάλυψη δεν λέει τίποτα για το δώρο,
 * μόνο πώς παίρνεις μέρος, πότε είναι το live στο YouTube και πώς θα επικοινωνήσουμε. compact: μέσα στη φόρμα.
 */
export default function GiveawayCard({ g, compact = false }) {
  const when = fmtWhen(g.reveal_at);
  // κρατά τυχόν παραμέτρους (π.χ. προεπισκόπηση της σύνταξης) όταν ανοίγει τη φόρμα συμμετοχής
  const [href, setHref] = useState('/contact?kind=giveaway#cf');
  useEffect(() => { try { const u = new URL(location.href); u.searchParams.set('kind', 'giveaway'); u.hash = 'cf'; setHref(u.pathname + u.search + u.hash); } catch {} }, []);
  if (compact) return (
    <div className={`gw gw-s-${g.style} gw-mini`} style={g.accent ? { '--gacc': g.accent } : undefined}>
      <div><p className="gw-kicker">Διαγωνισμός</p><b className="gw-mini-t">{g.words ? `Γράψε όσες από τις ${g.words} κρυμμένες λέξεις βρήκες` : 'Γράψε τις κρυμμένες λέξεις που βρήκες'}</b>
        <p>Γράψε όσες βρήκες! Κερδίζει ο πρώτος με όλες σωστές· αν δεν τις βρει κανείς όλες, κλήρωση ανάμεσα σε όλους. Το δώρο αποκαλύπτεται ζωντανά στο YouTube, {when}.</p></div>
      <span className="gw-q" aria-hidden="true">?</span>
    </div>);
  return (
    <section className={`gw gw-s-${g.style} gw-banner gw-mystery`} style={g.accent ? { '--gacc': g.accent } : undefined} aria-labelledby="gw-t">
      <Sparkles n={18} />
      {g.cover && <img className="gw-cover" src={g.cover} alt="" />}
      <div className="gw-banner-in">
        <div className="gw-banner-t">
          <p className="gw-kicker">Διαγωνισμός</p>
          <h2 id="gw-t" className="gw-h">{g.title}</h2>
          {g.subtitle && <p className="gw-lede">{g.subtitle}</p>}
          {g.revealed ? <><p className="gw-live"><span className="gw-dot" /><span>Η αποκάλυψη έγινε στο live!</span></p>{g.winner && <p className="gw-winner"><span>Νικητής</span><b>{g.winner}</b>{g.prize && <small>{g.prize}</small>}</p>}</>
            : <><p className="gw-live"><span className="gw-dot" /><span>Αποκάλυψη δώρου και νικητή: <b>ζωντανά στο YouTube</b>, {when}</span></p><Count to={g.reveal_at} /></>}
          {g.body && <p className="gw-body">{g.body}</p>}
          <ol className="gw-how">
            <li><span>Βρες {g.words ? <b>τις {g.words} λέξεις</b> : 'τις λέξεις'} που έχουν κρυφτεί στην ανακοίνωση.</span></li>
            <li><span>Στείλε <b>όσες βρήκες</b> από τη φόρμα παρακάτω. Δεν χρειάζεται να τις βρεις όλες!</span></li>
            <li><span>Κερδίζει ο <b>πρώτος</b> με όλες σωστές. Αν δεν τις βρει κανείς όλες, <b>κλήρωση</b> ανάμεσα σε όλες τις συμμετοχές.</span></li>
          </ol>
          <div className="gw-btns">
            {g.open && <a className="gw-btn" href={href}>Στείλε τις λέξεις</a>}
            {!g.open && !g.revealed && <span className="gw-closed">Οι συμμετοχές έκλεισαν</span>}
            {g.youtube && <a className="gw-btn ghost" href={g.youtube} target="_blank" rel="noopener noreferrer"><YT />{g.revealed ? 'Δες το live' : 'Το κανάλι μας'}</a>}
          </div>
          <div className="gw-contact"><b>Επικοινωνία</b><span>Ο νικητής θα ειδοποιηθεί από το <a href={`mailto:${g.email}`}>{g.email}</a>. Κοίτα και στα <b>Ανεπιθύμητα (Spam)</b>.</span>
            <span>Απορίες; Γράψε μας από τη φόρμα παρακάτω ή στο {g.email}.</span></div>
          <a className="gw-terms-l" href="/giveaway/terms">Όροι και Προϋποθέσεις του διαγωνισμού</a>
        </div>
        <div className="gw-mbox" aria-hidden="true"><GiftBox size={170} /><span className="gw-q">?</span></div>
      </div>
    </section>);
}
