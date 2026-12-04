'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../Icons';
import { askMedia, inAppBrowser, isAndroid, unblockSteps, chromeIntent } from '@/lib/roomMedia';

/** Ζητά άδεια για μικρόφωνο/κάμερα μόλις auto γίνει true (μία φορά) και κρατά την κατάσταση. */
export function useMediaPerm(auto) {
  const [st, setSt] = useState({ state: 'idle', audio: false, video: false });
  const asked = useRef(false);
  const ask = useCallback(async (force = false) => {
    setSt((s) => ({ ...s, state: 'asking' }));
    const r = await askMedia({ force });
    const state = r.error ? (inAppBrowser() && r.error !== 'busy' ? 'inapp' : r.error) : r.audio && r.video ? 'ok' : 'partial';
    setSt({ state, audio: r.audio, video: r.video });
    return r;
  }, []);
  useEffect(() => { if (auto && !asked.current) { asked.current = true; ask(); } }, [auto, ask]);
  return [st, ask, setSt];
}

/** Μικρό ζωντανό «VU meter»: δείχνει ότι το μικρόφωνο ακούει. */
export function MicMeter({ track }) {
  const bar = useRef(null);
  useEffect(() => {
    if (!track) return;
    let ctx, raf;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(new MediaStream([track])).connect(an); const d = new Uint8Array(an.frequencyBinCount);
      const f = () => { an.getByteFrequencyData(d); let s = 0; for (const x of d) s += x; const v = Math.min(1, (s / d.length) / 60); if (bar.current) bar.current.style.setProperty('--lv', v.toFixed(2)); raf = requestAnimationFrame(f); }; f();
    } catch {}
    return () => { cancelAnimationFrame(raf); try { ctx?.close(); } catch {} };
  }, [track]);
  return <span className="mp-meter" ref={bar} aria-hidden="true"><i /><i /><i /><i /><i /></span>;
}

/** Κατάσταση άδειας + τι να κάνει ο χρήστης. compact: μία γραμμή (σελίδα εισόδου). */
export function PermNote({ perm, onAsk, compact = false }) {
  const [copied, setCopied] = useState(false);
  const s = perm.state;
  if (s === 'idle') return null;
  if (s === 'asking') return <div className="mp mp-ask" role="status"><span className="mp-pulse"><Icon name="mic" size={16} /></span><span><b>Ο browser ζητά άδεια.</b> Πάτα «Να επιτρέπεται» (ή «Allow») στο παράθυρο που εμφανίστηκε, για μικρόφωνο και κάμερα.</span></div>;
  if (s === 'ok') return <div className="mp mp-ok" role="status"><Icon name="checks" size={16} /><span>Μικρόφωνο και κάμερα: έτοιμα</span></div>;
  if (s === 'partial') return <div className="mp mp-ok" role="status"><Icon name="checks" size={16} /><span>{perm.audio ? 'Μικρόφωνο έτοιμο · δεν βρέθηκε κάμερα (ή δεν επιτράπηκε)' : 'Κάμερα έτοιμη · δεν βρέθηκε μικρόφωνο (ή δεν επιτράπηκε)'}</span>{!compact && <button type="button" className="mp-btn ghost" onClick={() => onAsk(true)}>Ξαναδοκίμασε</button>}</div>;
  if (s === 'nodevice') return <div className="mp mp-warn" role="status"><Icon name="micOff" size={16} /><span>Δεν βρέθηκε μικρόφωνο ή κάμερα σε αυτή τη συσκευή. Μπορείς να μπεις κανονικά και να γράφεις στη συνομιλία και στα άρθρα.</span></div>;
  if (s === 'busy') return <div className="mp mp-warn" role="alert"><Icon name="videoOff" size={16} /><span>Η κάμερα ή το μικρόφωνο χρησιμοποιείται από άλλη εφαρμογή (π.χ. Zoom, Teams). Κλείσε την και πάτα:</span><button type="button" className="mp-btn" onClick={() => onAsk(true)}>Ξαναδοκίμασε</button></div>;
  if (s === 'insecure') return <div className="mp mp-err" role="alert"><Icon name="lock" size={16} /><span>Για μικρόφωνο και κάμερα η σελίδα πρέπει να ανοίγει με <b>https://</b>. Άνοιξε τον σύνδεσμο όπως τον πήρες.</span></div>;
  if (s === 'inapp') {
    const url = typeof location !== 'undefined' ? location.href : '';
    const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };
    return <div className="mp mp-err" role="alert"><Icon name="videoOff" size={16} /><span><b>Η εφαρμογή που άνοιξε τον σύνδεσμο δεν επιτρέπει μικρόφωνο και κάμερα.</b> Άνοιξέ τον σε Chrome ή Safari.</span>
      <span className="mp-row">{isAndroid() && <a className="mp-btn" href={chromeIntent(url)}>Άνοιγμα στο Chrome</a>}<button type="button" className="mp-btn ghost" onClick={copy}>{copied ? 'Αντιγράφηκε' : 'Αντιγραφή συνδέσμου'}</button></span></div>;
  }
  // blocked / other: ο browser δεν ρώτησε ή κάποιος πάτησε «Αποκλεισμός»
  return <div className="mp mp-err" role="alert"><Icon name="micOff" size={16} /><span><b>Δεν δόθηκε άδεια για μικρόφωνο και κάμερα.</b> Πάτα το κουμπί για να ρωτήσει ξανά ο browser.</span>
    <span className="mp-row"><button type="button" className="mp-btn" onClick={() => onAsk(true)}>Επίτρεψε μικρόφωνο και κάμερα</button></span>
    {<details className="mp-help"><summary>Δεν εμφανίζεται παράθυρο;</summary><p>Αν κάποτε πατήθηκε «Αποκλεισμός», ο browser δεν ξαναρωτάει μόνος του. Τότε:</p><ol>{unblockSteps().map((x) => <li key={x}>{x}</li>)}</ol></details>}</div>;
}
