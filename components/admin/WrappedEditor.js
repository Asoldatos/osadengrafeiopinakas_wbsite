'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageField } from './Fields';
import { toast, uploadAudio, isAudioFile } from '@/lib/clientUpload';
import { SCENES, PALETTES, palKey, FX, MAX_SCENES, makeScene, cleanStory, templateStory, totalDur, newId } from '@/lib/wrapped.mjs';
import { Story, useMusic } from '../wrapped/WrappedPlayer';

/** Μικρογραφία παλέτας: «υγρές» κηλίδες από τα 7 χρώματα της παλέτας. */
const holoBg = (p) => { const r = p.ramp; return `radial-gradient(circle at 22% 28%, ${r[3]} 0 18%, transparent 46%), radial-gradient(circle at 78% 35%, ${r[4]} 0 16%, transparent 44%), radial-gradient(circle at 40% 80%, ${r[2]} 0 18%, transparent 48%), radial-gradient(circle at 85% 85%, ${r[5]} 0 12%, transparent 40%), radial-gradient(circle at 10% 95%, ${r[1]} 0 14%, transparent 42%), ${p.bg}`; };

/* =====================================================================================
   Wrapped studio: χρονολόγιο σκηνών, έτοιμα πρότυπα, χρώματα, εφέ, μουσική και ζωντανή προεπισκόπηση.
   ===================================================================================== */
export default function WrappedEditor({ value, onChange, form }) {
  const st = useMemo(() => cleanStory(value && value.scenes ? value : {}), [value]);
  const [sel, setSel] = useState(0), [adding, setAdding] = useState(false), [full, setFull] = useState(false), [play, setPlay] = useState(false), [up, setUp] = useState(null);
  const file = useRef(null);
  const set = (p) => onChange({ ...st, ...p });
  const scenes = st.scenes, cur = scenes[Math.min(sel, scenes.length - 1)];
  const setScene = (p) => set({ scenes: scenes.map((s, i) => (i === sel ? { ...s, ...p } : s)) });
  const music = useMusic(st.music);
  useEffect(() => { if (!full) return; const k = (e) => e.key === 'Escape' && setFull(false); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [full]);
  if (form?.theme !== 'wrapped') return null;

  const add = (type) => { if (scenes.length >= MAX_SCENES) return toast(`Έως ${MAX_SCENES} σκηνές.`, 'oops'); const a = [...scenes]; a.splice(sel + 1, 0, makeScene(type)); set({ scenes: a }); setSel(Math.min(sel + 1, a.length - 1)); setAdding(false); };
  const move = (d) => { const j = sel + d; if (j < 0 || j >= scenes.length) return; const a = [...scenes]; [a[sel], a[j]] = [a[j], a[sel]]; set({ scenes: a }); setSel(j); };
  const dup = () => { const a = [...scenes]; a.splice(sel + 1, 0, { ...JSON.parse(JSON.stringify(cur)), id: newId() }); set({ scenes: a }); setSel(sel + 1); };
  const del = () => { if (!window.confirm('Να διαγραφεί αυτή η σκηνή;')) return; const a = scenes.filter((_, i) => i !== sel); set({ scenes: a }); setSel(Math.max(0, sel - 1)); };
  const loadTemplate = () => { if (scenes.length && !window.confirm('Να αντικατασταθούν οι σκηνές με το πρότυπο «Osaden Wrapped 2026»; Η μουσική μένει.')) return; set({ ...templateStory(), music: st.music }); setSel(0); };
  const pickMusic = async (f) => {
    if (!f) return; if (!isAudioFile(f)) return toast('Διάλεξε αρχείο ήχου (MP3, M4A, OGG, WAV).', 'oops');
    try { setUp(0); const url = await uploadAudio(f, { onProgress: setUp }); set({ music: { ...st.music, url, title: st.music.title || f.name.replace(/\.[^.]+$/, '') } }); toast('Η μουσική ανέβηκε.'); }
    catch (e) { toast(e.message, 'oops'); } finally { setUp(null); if (file.current) file.current.value = ''; }
  };
  const S = cur ? SCENES[cur.type] : null;

  const ui = (
    <div className={`wre${full ? ' full' : ''}`} role={full ? 'dialog' : undefined} aria-modal={full ? 'true' : undefined} aria-label={full ? 'Wrapped studio' : undefined}>
      <div className="wre-main">
        <div className="wre-head"><h3>Wrapped studio</h3>
          <div className="wre-row"><button type="button" className="btn btn-ghost sm" onClick={loadTemplate}>Πρότυπο «Osaden Wrapped 2026»</button>
            <button type="button" className="btn btn-ghost sm" onClick={() => setFull((x) => !x)}>{full ? 'Κλείσιμο πλήρους οθόνης' : 'Πλήρης οθόνη'}</button></div></div>
        <p className="muted">Το άρθρο γίνεται διαδραστική ιστορία: οι αναγνώστες βλέπουν μια κάρτα «Πάμε» και μετά τις σκηνές σε πλήρη οθόνη, με μουσική. Το «Κείμενο» του άρθρου μένει από κάτω, για όσους θέλουν να το διαβάσουν απλά, και για τις μηχανές αναζήτησης.</p>

        <div className="wre-g">
          <div className="fld"><label htmlFor="wre-brand">Όνομα εμπειρίας</label><input id="wre-brand" value={st.brand} maxLength={60} onChange={(e) => set({ brand: e.target.value })} /></div>
          <div className="fld"><label htmlFor="wre-mode">Τρόπος</label><select id="wre-mode" value={st.mode} onChange={(e) => set({ mode: e.target.value })}><option value="stories">Ιστορίες (πάτα/σύρε, σαν Reels)</option><option value="scroll">Κύλιση (μία σκηνή ανά οθόνη)</option></select></div>
          <div className="fld chk"><label><input type="checkbox" checked={st.auto} onChange={(e) => set({ auto: e.target.checked })} /> Αυτόματη αλλαγή σκηνής</label></div>
          <div className="fld chk"><label><input type="checkbox" checked={st.grain} onChange={(e) => set({ grain: e.target.checked })} /> Κόκκος (υφή φιλμ)</label></div>
        </div>

        <h4>Μουσική</h4>
        <div className="wre-music">
          <input ref={file} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac" hidden onChange={(e) => pickMusic(e.target.files?.[0])} />
          <button type="button" className="btn btn-primary sm" disabled={up !== null} onClick={() => file.current?.click()}>{up !== null ? `Ανέβασμα… ${Math.round(up * 100)}%` : st.music.url ? 'Αλλαγή μουσικής' : 'Ανέβασε μουσική'}</button>
          {st.music.url && <><audio src={st.music.url} controls preload="none" /><button type="button" className="btn btn-ghost sm" onClick={() => set({ music: { ...st.music, url: '' } })}>Αφαίρεση</button></>}
          {st.music.url && <div className="wre-row"><label>Τίτλος <input value={st.music.title} maxLength={80} onChange={(e) => set({ music: { ...st.music, title: e.target.value } })} /></label>
            <label>Ένταση <input type="range" min="0" max="1" step="0.05" value={st.music.volume} onChange={(e) => set({ music: { ...st.music, volume: +e.target.value } })} /></label>
            <label>Ξεκινά από (δευτ.) <input type="number" min="0" max="3600" value={st.music.start} onChange={(e) => set({ music: { ...st.music, start: +e.target.value || 0 } })} style={{ width: 80 }} /></label></div>}
          <small className="muted">Τα εφέ «πάλλονται» στον ρυθμό της μουσικής. Χρησιμοποίησε μουσική που έχετε δικαίωμα να βάλετε στο site.</small>
        </div>

        <h4>Σκηνές <small className="muted">({scenes.length} · περίπου {Math.round(totalDur(st))} δευτερόλεπτα)</small></h4>
        <div className="wre-tl" role="listbox" aria-label="Σκηνές">
          {scenes.map((s, i) => { const p = PALETTES[palKey(s.pal)] || PALETTES.holo; return (
            <button key={s.id} type="button" role="option" aria-selected={i === sel} className={`wre-sc${i === sel ? ' on' : ''}`} style={{ background: holoBg(p), color: p.fg }} onClick={() => setSel(i)}>
              <span className="n">{i + 1}</span><span><b>{SCENES[s.type]?.label}</b><br /><small>{(s.title || s.kicker || s.word || s.pre || s.lines || s.text || '').toString().split('\n')[0].slice(0, 40)}</small></span><small>{s.dur}″ · {FX[s.fx]?.label.split(' ')[0]}</small>
            </button>); })}
          <button type="button" className="wre-add" onClick={() => setAdding((x) => !x)} aria-expanded={adding}>+ Σκηνή</button>
        </div>
        {adding && <div className="wre-presets">{Object.entries(SCENES).map(([k, x]) => <button key={k} type="button" onClick={() => add(k)}><b>{x.label}</b><small>{x.desc}</small></button>)}</div>}

        {!scenes.length ? <p className="muted">Δεν υπάρχουν σκηνές. Πάτα «Πρότυπο Osaden Wrapped 2026» για να ξεκινήσεις από έτοιμη ιστορία, ή «+ Σκηνή».</p> : cur && (
          <div className="card wre-scene">
            <div className="wre-head"><h4 style={{ margin: 0 }}>{sel + 1}. {S.label}</h4>
              <div className="wre-row"><button type="button" className="btn btn-ghost sm" disabled={sel === 0} onClick={() => move(-1)} aria-label="Μετακίνηση αριστερά">←</button><button type="button" className="btn btn-ghost sm" disabled={sel === scenes.length - 1} onClick={() => move(1)} aria-label="Μετακίνηση δεξιά">→</button>
                <button type="button" className="btn btn-ghost sm" onClick={dup}>Διπλότυπο</button><button type="button" className="btn btn-ghost sm" onClick={del}>Διαγραφή</button></div></div>
            <div className="wre-g">
              <div className="fld"><label htmlFor="wre-type">Είδος</label><select id="wre-type" value={cur.type} onChange={(e) => { const n = makeScene(e.target.value); setScene({ ...n, id: cur.id, pal: cur.pal }); }}>{Object.entries(SCENES).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select></div>
              <div className="fld"><label htmlFor="wre-fx">Επιπλέον εφέ (πάνω από το υγρό χρώμα)</label><select id="wre-fx" value={cur.fx} onChange={(e) => setScene({ fx: e.target.value })}>{Object.entries(FX).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select></div>
              <div className="fld"><label htmlFor="wre-dur">Διάρκεια: {cur.dur} δευτ.</label><input id="wre-dur" type="range" min="3" max="20" step="0.5" value={cur.dur} onChange={(e) => setScene({ dur: +e.target.value })} /></div>
            </div>
            <div className="fld"><label>Χρώματα</label><div className="wre-pal" role="radiogroup" aria-label="Χρώματα">{Object.entries(PALETTES).map(([k, p]) => <button key={k} type="button" role="radio" aria-checked={(palKey(cur.pal) === k)} title={p.label} aria-label={p.label} className={(palKey(cur.pal) === k) ? 'on' : ''} style={{ background: holoBg(p) }} onClick={() => setScene({ pal: k })}><i style={{ background: p.fg }} /></button>)}</div></div>
            {S.fields.map(([k, t, label, sub]) => <SceneField key={k} k={k} t={t} label={label} sub={sub} value={cur[k]} onChange={(v) => setScene({ [k]: v })} />)}
          </div>)}
      </div>

      <div className="wre-prev">
        <div className="wre-phone"><Story story={st} embed music={music} index={sel} onIndex={setSel} autoplay={play} shareUrl={null} /></div>
        <div className="wre-pbar">
          <button type="button" className="btn btn-primary sm" onClick={() => setPlay((x) => !x)}>{play ? 'Παύση' : 'Αναπαραγωγή'}</button>
          {st.music.url && <button type="button" className="btn btn-ghost sm" onClick={() => (music.playing ? music.pause() : music.start())}>{music.playing ? 'Σταμάτα τη μουσική' : 'Με μουσική'}</button>}
        </div>
        <p className="muted" style={{ textAlign: 'center', fontSize: '.85rem' }}>Ζωντανή προεπισκόπηση. Πάτα πάνω της ή σύρε για να αλλάξεις σκηνή.</p>
      </div>
    </div>
  );
  // πλήρης οθόνη: έξω από το συρτάρι επεξεργασίας (αλλιώς «κλειδώνει» μέσα του)
  return full && typeof document !== 'undefined' ? createPortal(ui, document.body) : ui;
}

function SceneField({ k, t, label, sub, value, onChange }) {
  const id = `wre-f-${k}`;
  if (t === 'text') return <div className="fld"><label htmlFor={id}>{label}</label><input id={id} value={value || ''} maxLength={140} onChange={(e) => onChange(e.target.value)} /></div>;
  if (t === 'area') return <div className="fld"><label htmlFor={id}>{label}</label><textarea id={id} rows={3} value={value || ''} maxLength={600} onChange={(e) => onChange(e.target.value)} /></div>;
  if (t === 'num') return <div className="fld"><label htmlFor={id}>{label}</label><input id={id} type="number" value={value ?? 0} onChange={(e) => onChange(e.target.value === '' ? 0 : +e.target.value)} /></div>;
  if (t === 'image') return <div className="fld"><label>{label}</label><ImageField value={value || ''} onChange={onChange} noVideo /></div>;
  if (t === 'links') {
    const L = Array.isArray(value) ? value : [];
    return <div className="fld"><label htmlFor={id}>{label}</label><textarea id={id} rows={3} placeholder="Διάβασε τα άρθρα | /articles" value={L.map((l) => `${l.label} | ${l.url}`).join('\n')}
      onChange={(e) => onChange(e.target.value.split('\n').map((ln) => { const [a, ...b] = ln.split('|'); return { label: (a || '').trim(), url: b.join('|').trim() }; }).filter((l) => l.label || l.url))} /><small className="muted">Διευθύνσεις που ξεκινούν με / (στο site) ή https://</small></div>;
  }
  if (t === 'list') {
    const L = Array.isArray(value) ? value : [];
    const upd = (i, p) => onChange(L.map((x, j) => (j === i ? { ...x, ...p } : x)));
    return (
      <div className="fld"><label>{label}</label>
        <div className="wre-list">{L.map((it, i) => (
          <div key={i} className="wre-item">
            {sub.map(([kk, tt, ll]) => tt === 'image'
              ? <div key={kk} className="fld"><label>{ll}</label><ImageField value={it[kk] || ''} onChange={(v) => upd(i, { [kk]: v })} noVideo /></div>
              : <div key={kk} className="fld"><label htmlFor={`${id}-${i}-${kk}`}>{ll}</label><input id={`${id}-${i}-${kk}`} value={it[kk] || ''} maxLength={120} onChange={(e) => upd(i, { [kk]: e.target.value })} /></div>)}
            <div className="wre-row"><button type="button" className="btn btn-ghost sm" disabled={!i} aria-label="Πάνω" onClick={() => { const a = [...L]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onChange(a); }}>↑</button><button type="button" className="btn btn-ghost sm" aria-label="Αφαίρεση" onClick={() => onChange(L.filter((_, j) => j !== i))}>Αφαίρεση</button></div>
          </div>))}</div>
        {L.length < 8 && <button type="button" className="btn btn-ghost sm" onClick={() => onChange([...L, {}])}>+ Προσθήκη</button>}
      </div>);
  }
  return null;
}
