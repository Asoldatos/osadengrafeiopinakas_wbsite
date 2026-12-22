'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, toast } from '@/lib/clientUpload';

const LABEL = { waiting: 'Αναμονή', drumroll: 'Ντραμς…', revealed: 'Ανακοινώθηκε' };

/** Κουμπί που θέλει παρατεταμένο πάτημα (για να μη γίνει ανακοίνωση κατά λάθος στο live). */
function HoldButton({ ms = 1200, onDone, disabled, className = '', children }) {
  const [p, setP] = useState(0); const t = useRef(null);
  const stop = () => { cancelAnimationFrame(t.current); setP(0); };
  const start = (e) => {
    e.preventDefault(); if (disabled) return; const t0 = performance.now();
    const f = (now) => { const k = Math.min(1, (now - t0) / ms); setP(k); if (k >= 1) { setP(0); onDone(); return; } t.current = requestAnimationFrame(f); };
    t.current = requestAnimationFrame(f);
  };
  return <button type="button" className={`gwl-hold ${className}`} disabled={disabled} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e); }} onKeyUp={stop}>
    <span className="gwl-fill" style={{ transform: `scaleX(${p})` }} /><span className="gwl-lbl">{children}</span></button>;
}

/**
 * Οθόνη «ζωντανής ανακοίνωσης»: ασφαλής για να φανεί στο live (κανένα email/τηλέφωνο).
 * Ό,τι πατηθεί εδώ το βλέπει αμέσως το overlay του OBS μέσω του /api/giveaway/live.
 */
export default function GiveawayLive() {
  const sp = useSearchParams();
  const [id, setId] = useState(+sp.get('id') || 0), [list, setList] = useState(null);
  const [s, setS] = useState(null), [busy, setBusy] = useState(false), [peek, setPeek] = useState(false), [full, setFull] = useState(false), [test, setTest] = useState(false);
  useEffect(() => { api('/api/admin/giveaways').then((l) => { setList(l); if (!id && l[0]) setId(l[0].id); }).catch((e) => toast(e.message, 'oops')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const op = useCallback(async (o) => {
    if (!id) return null; if (o !== 'status') setBusy(true);
    try { const r = await api(`/api/admin/giveaways/${id}`, { method: 'POST', body: { a: 'live', op: o } }); setS(r); return r; }
    catch (e) { toast(e.message, 'oops'); return null; } finally { setBusy(false); }
  }, [id]);
  useEffect(() => { if (!id) return; op('status'); const t = setInterval(() => op('status'), 4000); return () => clearInterval(t); }, [id, op]);
  useEffect(() => { document.body.classList.toggle('gwl-full-on', full); return () => document.body.classList.remove('gwl-full-on'); }, [full]);

  const st = s?.live?.state || 'waiting', c = s?.candidate;
  const shown = st === 'revealed' ? s.live.name : '';
  return (
    <div className={`gwl ${full ? 'gwl-full' : ''} gwl-${st}`}>
      <header className="gwl-top">
        <div><p className="gwl-kick">Ζωντανή ανακοίνωση</p><h1>{s?.title || 'Giveaway'}</h1></div>
        <div className="gwl-chips">
          <span className={`gwl-state gwl-st-${st}`}><i />{LABEL[st]}{s?.live?.test ? ' (δοκιμή)' : ''}</span>
          {list?.length > 1 && <select value={id} onChange={(e) => setId(+e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select>}
          <button type="button" className="btn btn-ghost sm" onClick={() => setFull(!full)}>{full ? 'Έξοδος από πλήρη οθόνη' : 'Πλήρης οθόνη'}</button>
        </div>
      </header>

      <div className="gwl-stage">
        {st === 'revealed' ? <div className="gwl-reveal"><p>Ο νικητής είναι</p><b>{shown}</b>{s?.prize && <span>{s.prize}</span>}</div>
          : st === 'drumroll' ? <div className="gwl-drum"><span /><span /><span /><p>Ντραμς στο live…</p></div>
          : <div className="gwl-wait"><p>Έτοιμο για ανακοίνωση</p><small>Το overlay του live περιμένει την εντολή σου.</small></div>}
      </div>

      <div className="gwl-peek">
        <span>Νικητής από τη βάση{c?.source === 'claim' ? ' (ορισμένος νικητής)' : c?.source === 'first' ? ' (πρώτη πλήρης σωστή συμμετοχή)' : ''}:</span>
        {c?.display ? <button type="button" className={`gwl-secret ${peek ? 'on' : ''}`} onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)}>{peek ? c.display : 'Κράτα πατημένο για να το δεις (μόνο εσύ)'}</button>
          : <b className="gwl-none">Δεν υπάρχει ακόμα σωστή συμμετοχή ή ορισμένος νικητής.</b>}
      </div>

      <div className="gwl-actions">
        <HoldButton className="gwl-b1" disabled={busy || !id} onDone={() => op(test ? 'test_drumroll' : 'drumroll')}>1. Ντραμς<small>κράτα πατημένο</small></HoldButton>
        <HoldButton className="gwl-b2" ms={1600} disabled={busy || !id || (!test && !c?.display)} onDone={() => op(test ? 'test_reveal' : 'reveal')}>2. Αποκάλυψη νικητή<small>κράτα πατημένο</small></HoldButton>
      </div>
      <div className="gwl-foot">
        <label className="gwl-test"><input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} /> Δοκιμή (πρόβα: δείχνει «Δοκιμή Δ.» και ΔΕΝ ανακοινώνει τίποτα στο site)</label>
        <button type="button" className="btn btn-ghost sm" disabled={busy} onClick={() => op('reset')}>Επαναφορά σε αναμονή</button>
      </div>
      <p className="gwl-note muted"><a href="/editor-panel/live">Χειριστήριο live (σκηνές, Κιμωλάκης, άρθρα, λέξεις) για κινητό</a>. Στην αποκάλυψη το όνομα (μικρό + αρχικό επωνύμου) εμφανίζεται στο live και στην κάρτα του διαγωνισμού στο site. Email και τηλέφωνα δεν εμφανίζονται ποτέ εδώ, οπότε η οθόνη αυτή μπορεί να φανεί στο live.</p>
    </div>
  );
}
