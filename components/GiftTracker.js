'use client';
import { useEffect, useState } from 'react';
import Mascot from './Mascot';
import { TRACK_STEPS } from '@/lib/giftTrack.mjs';

const fmt = (d) => new Date(d).toLocaleString('el-GR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Athens' });
const left = (ms) => { if (ms <= 0) return 'από στιγμή σε στιγμή'; const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4); return h ? `σε περίπου ${h} ώρ${h === 1 ? 'α' : 'ες'} και ${m}′` : `σε περίπου ${m} λεπτά`; };

/** Ζωντανή παρακολούθηση: ανανεώνεται μόνη της κάθε 15″. */
export default function GiftTracker({ initial }) {
  const [t, setT] = useState(initial), [now, setNow] = useState(Date.now()), [pulse, setPulse] = useState(false);
  useEffect(() => {
    const iv = setInterval(async () => {
      try { const r = await fetch(`/api/track/${initial.code}`, { cache: 'no-store' }); if (r.ok) { const j = await r.json(); setT((o) => { if (o.step !== j.step) { setPulse(true); setTimeout(() => setPulse(false), 2500); } return j; }); } } catch {}
    }, 15000);
    const c = setInterval(() => setNow(Date.now()), 30000);
    return () => { clearInterval(iv); clearInterval(c); };
  }, [initial.code]);
  const done = t.step >= 5, mood = done ? 'celebrate' : t.step >= 4 ? 'happy' : 'work';
  return (
    <div className={`gt${pulse ? ' gt-pulse' : ''}`}>
      <header className="gt-head">
        <Mascot mood={mood} size={110} />
        <div><p className="gt-kicker">Παρακολούθηση δώρου</p><h1 className="h1">{t.prize || 'Το δώρο σου'}</h1>
          <p className="lede">{t.recipient ? `Για: ${t.recipient}` : ''}<span className="gt-no">Αρ. παρακολούθησης <b>{t.code}</b></span></p></div>
      </header>
      {t.eta && t.step < 4 && <div className="gt-eta card"><b>Αναμένεται:</b> έως {fmt(t.eta)} <span className="muted">({left(new Date(t.eta) - now)})</span></div>}
      {t.note && <p className="gt-note card">{t.note}</p>}
      <ol className="gt-steps">
        {TRACK_STEPS.map((s) => {
          const st = s.n < t.step || (s.n === t.step && done) ? 'done' : s.n === t.step ? 'now' : 'todo', at = t.times?.[s.n];
          return (<li key={s.n} className={`gt-step ${st}`}><span className="gt-dot" aria-hidden="true">{st === 'done' ? '✓' : s.n}</span>
            <div><b>{s.t}</b>{st !== 'todo' && <p>{s.d}</p>}{at && st !== 'todo' && <small>{fmt(at)}</small>}{st === 'now' && !done && <small className="gt-live">σε εξέλιξη</small>}</div></li>);
        })}
      </ol>
      <p className="muted small gt-foot"><span className="gt-livedot" aria-hidden="true" /> Η σελίδα ενημερώνεται αυτόματα · τελευταία αλλαγή {fmt(t.updated_at)}. Απορίες; <a href="/contact">Γράψε μας</a>.</p>
    </div>
  );
}
