'use client';
import { useEffect, useState } from 'react';
import { audio } from '../audio/engine';

/**
 * Μουσική της σελίδας διαφημίσεων. Περνάει από την κεντρική μηχανή ήχου του ιστοτόπου,
 * οπότε σέβεται το κουμπί ήχου/σίγασης της κεφαλίδας. Οι browsers δεν αφήνουν ήχο πριν από
 * το πρώτο πάτημα: η μουσική «περιμένει» και ξεκινά με το πρώτο κλικ/άγγιγμα του επισκέπτη.
 */
export default function LandingMusic({ music }) {
  const [st, setSt] = useState(null);
  useEffect(() => {
    if (!music?.on || !music.url) return;
    const A = audio(), off = A.subscribe(setSt); setSt(A.state());
    // λίγο μετά τη φόρτωση, ώστε να μην τη σταματήσει η μουσική εποχιακού θέματος που ελέγχεται πιο πάνω
    const t = setTimeout(() => A.startMusic({ url: music.url, volume: music.volume, fadeInMs: music.fadeInMs }), 60);
    return () => { clearTimeout(t); off(); A.stopMusic(700); };
  }, [music?.on, music?.url, music?.volume, music?.fadeInMs]);
  if (!music?.on || !music.url || !st) return null;
  const playing = st.musicOn && st.running && !st.muted, waiting = !st.running || st.musicPending;
  const toggle = async () => { const A = audio(); if (st.muted) A.setMuted(false); else if (waiting) await A.unlock(); else A.setMuted(true); };
  const label = playing ? 'Σίγαση μουσικής' : 'Άναψε τη μουσική';
  return (
    <button type="button" className={`lp-music${playing ? ' on' : ''}`} onClick={toggle} aria-label={label} title={label} aria-pressed={playing}>
      <span className="lp-eq" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="lp-mt"><b>{music.title || 'Μουσική'}</b><small>{playing ? 'Παίζει τώρα · πάτα για σίγαση' : st.muted ? 'Σε σίγαση · πάτα για ήχο' : 'Πάτα για ήχο'}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true">{playing
        ? <path d="M4 9v6h4l5 4V5L8 9H4zm11.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor" />
        : <path d="M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z" fill="currentColor" />}</svg>
    </button>);
}
