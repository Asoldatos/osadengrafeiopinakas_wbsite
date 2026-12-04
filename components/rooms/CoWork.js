'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../Icons';
import { fromDiff, transformIndex } from '@/lib/ot.mjs';
import { mdToHtml, words } from '@/lib/md.mjs';

/* =====================================================================================
   Co-Work: η ομάδα γράφει ΜΑΖΙ ΑΡΘΡΑ για την εφημερίδα (τίτλος, υπότιτλος, κατηγορία, κείμενο με
   μορφοποίηση), βλέπει ζωντανά τι γράφει ο καθένας και, όταν είναι έτοιμο, ο οικοδεσπότης το στέλνει
   στη σύνταξη ως πρόχειρο. Υπάρχουν και απλές «Σημειώσεις» για τη συνάντηση, και κοινές εργασίες.
   ===================================================================================== */
export default function CoWork({ api, me, people, docs, syncs, rev, tasks, cursors, isHost, onToast, onDownload, categories = [] }) {
  const [docId, setDocId] = useState(docs[0]?.id), [tab, setTab] = useState('docs'), [menu, setMenu] = useState(false), [zen, setZen] = useState(false);
  useEffect(() => { if (!docs.some((d) => d.id === docId)) setDocId(docs[0]?.id); }, [docs, docId]);
  const doc = docs.find((d) => d.id === docId), sync = syncs.get(docId);
  const newDoc = async (kind) => { setMenu(false); try { const r = await api('/act', { method: 'POST', body: { type: 'doc_new', kind, title: kind === 'article' ? 'Νέο άρθρο' : 'Σημειώσεις' } }); setDocId(r.d.id); } catch (e) { onToast(e.message, 'err'); } };
  const delDoc = async (id) => { try { await api('/act', { method: 'POST', body: { type: 'doc_del', doc: id } }); } catch (x) { onToast(x.message, 'err'); } };
  const editors = (id) => people.filter((p) => p.id !== me.id && cursors[p.id]?.doc === id && Date.now() - cursors[p.id].at < 20000);
  const openTasks = tasks.filter((t) => !t.done).length;
  return (
    <div className={`cw cw-tab-${tab}${zen ? ' cw-zen' : ''}`}>
      <div className="cw-mtabs" role="tablist"><button type="button" role="tab" aria-selected={tab === 'docs'} className={tab === 'docs' ? 'on' : ''} onClick={() => setTab('docs')}>Άρθρα & σημειώσεις</button><button type="button" role="tab" aria-selected={tab === 'tasks'} className={tab === 'tasks' ? 'on' : ''} onClick={() => setTab('tasks')}>Εργασίες <em>{openTasks}</em></button></div>
      <section className="cw-docs" aria-label="Κοινά άρθρα">
        <div className="cw-tabs" role="tablist">
          {docs.map((d) => (
            <div key={d.id} className={`cw-dtab${d.id === docId ? ' on' : ''}`}>
              <button type="button" role="tab" aria-selected={d.id === docId} onClick={() => setDocId(d.id)}>
                <span className={`cw-kind ${d.kind === 'article' ? 'art' : 'notes'}`}>{d.kind === 'article' ? 'Άρθρο' : 'Σημ.'}</span>
                <span className="cw-dt">{d.title || 'Χωρίς τίτλο'}</span>
                {d.article_id && <Icon name="checks" size={14} className="cw-sent" title="Στάλθηκε στη σύνταξη" />}
                {editors(d.id).length > 0 && <span className="cw-dots">{editors(d.id).slice(0, 3).map((p) => <i key={p.id} style={{ background: p.color }} />)}</span>}</button>
              {isHost && d.id === docId && docs.length > 1 && <button type="button" className="cw-x" onClick={() => delDoc(d.id)} aria-label={`Διαγραφή ${d.title}`} title="Διαγραφή"><Icon name="x" size={14} /></button>}
            </div>))}
          <div className="cw-new-w"><button type="button" className="cw-new" onClick={() => setMenu(!menu)} title="Νέο άρθρο ή σημειώσεις" aria-expanded={menu}><Icon name="plus" size={16} /></button>
            {menu && <div className="cw-newmenu"><button type="button" onClick={() => newDoc('article')}><b>Νέο άρθρο</b><small>Για την εφημερίδα: τίτλος, υπότιτλος, κείμενο</small></button><button type="button" onClick={() => newDoc('notes')}><b>Σημειώσεις</b><small>Πρακτικά, ιδέες, πρόχειρα</small></button></div>}</div>
          <span className="grow" />
          <button type="button" className="cw-tool" onClick={onDownload} title="Κατέβασε όλα τα κείμενα, τις εργασίες και τη συνομιλία"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg><span>Πρακτικά</span></button>
        </div>
        {sync && doc ? <DocEditor key={docId} doc={doc} sync={sync} me={me} people={people} cursors={cursors} api={api} editors={editors(docId)} categories={categories} isHost={isHost} onToast={onToast} zen={zen} setZen={setZen} /> : <p className="cw-empty">Δεν υπάρχουν κείμενα.</p>}
      </section>
      <Tasks api={api} tasks={tasks} people={people} onToast={onToast} />
    </div>
  );
}

/* ---------------- κοινός επεξεργαστής (άρθρο ή σημειώσεις) ---------------- */
const TOOLS = [
  ['h2', 'Τίτλος ενότητας', 'Τ'], ['h3', 'Υπότιτλος', 'τ'], ['sep'], ['b', 'Έντονα', 'B'], ['i', 'Πλάγια', 'I'], ['u', 'Υπογράμμιση', 'U'], ['sep'],
  ['ul', 'Λίστα'], ['ol', 'Αριθμημένη λίστα'], ['quote', 'Παράθεμα'], ['sep'], ['link', 'Σύνδεσμος'], ['img', 'Εικόνα (από διεύθυνση)'], ['hr', 'Διαχωριστική γραμμή'],
];
const TI = { ul: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', ol: 'M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 9h3M4 14.5c0-1 2.8-1 2.8.3 0 1-2.8 2.2-2.8 3.2h3', quote: 'M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', hr: 'M4 12h16', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5h.01' };
/** Πλατιά οθόνη; (για το «δίπλα-δίπλα») */
function useWide(px = 1250) { const [w, setW] = useState(true); useEffect(() => { const m = window.matchMedia(`(min-width:${px}px)`); const f = () => setW(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [px]); return w; }
const grow = (el) => { if (!el) return; el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
function DocEditor({ doc, sync, me, people, cursors, api, editors, categories, isHost, onToast, zen, setZen }) {
  const article = doc.kind === 'article', wide = useWide();
  const ta = useRef(null), mirror = useRef(null), scroller = useRef(null), titleRef = useRef(null), subRef = useRef(null), curs = useRef({}), lastSent = useRef(''), sendT = useRef(0);
  const [text, setText] = useState(sync.text), [saved, setSaved] = useState(true), [mode, setModeRaw] = useState('auto'), [sending, setSending] = useState(false);
  const setMode = setModeRaw; const view = mode === 'auto' ? 'write' : mode === 'split' && !wide ? 'write' : mode;
  const [title, setTitle] = useState(doc.title), [sub, setSub] = useState(doc.subtitle || ''), tT = useRef(0), sT = useRef(0), focus = useRef('');
  useEffect(() => { if (focus.current !== 'title') setTitle(doc.title); }, [doc.title]);
  useEffect(() => { if (focus.current !== 'sub') setSub(doc.subtitle || ''); }, [doc.subtitle]);
  const paint = () => {
    const t = ta.current, m = mirror.current; if (!t || !m) return;
    const tx = t.value, marks = [];
    for (const p of people) { const c = curs.current[p.id]; if (!c || p.id === me.id) continue; const a = Math.min(tx.length, Math.max(0, Math.min(c.a, c.b))), b = Math.min(tx.length, Math.max(c.a, c.b)); marks.push({ p, a, b }); }
    marks.sort((x, y) => x.a - y.a);
    m.textContent = ''; let pos = 0;
    const add = (s) => { if (s) m.appendChild(document.createTextNode(s)); };
    for (const k of marks) {
      if (k.a < pos) continue;
      add(tx.slice(pos, k.a));
      if (k.b > k.a) { const mk = document.createElement('mark'); mk.style.setProperty('--pc', k.p.color); mk.textContent = tx.slice(k.a, k.b); m.appendChild(mk); pos = k.b; } else pos = k.a;
      const c = document.createElement('span'); c.className = 'cw-caret'; c.style.setProperty('--pc', k.p.color); c.dataset.name = k.p.name; m.appendChild(c);
    }
    add(tx.slice(pos) + '\n');
    const sc = scroller.current, top = sc?.scrollTop; grow(t); if (sc && top != null) sc.scrollTop = top;
  };
  useLayoutEffect(() => {
    const t = ta.current; if (t) t.value = sync.text; paint();
    return sync.subscribe((tx, op) => {
      setText(tx); const t2 = ta.current; if (!t2) return;
      const focused = document.activeElement === t2, s = t2.selectionStart, e = t2.selectionEnd;
      if (op) for (const id in curs.current) { const c = curs.current[id]; curs.current[id] = { a: transformIndex(op, c.a), b: transformIndex(op, c.b) }; }
      t2.value = tx; if (focused && op) t2.setSelectionRange(transformIndex(op, s), transformIndex(op, e)); paint();
    });
  }, [sync, view]); // eslint-disable-line
  useEffect(() => { for (const p of people) { const c = cursors[p.id]; if (c && c.doc === sync.id) curs.current[p.id] = { a: c.a, b: c.b }; else if (c) delete curs.current[p.id]; } paint(); }, [cursors, people]); // eslint-disable-line
  useEffect(() => { const r = new ResizeObserver(paint); if (scroller.current) r.observe(scroller.current); return () => r.disconnect(); }, [view]); // eslint-disable-line
  useLayoutEffect(() => { grow(titleRef.current); grow(subRef.current); }, [title, sub, view, wide]);
  useEffect(() => { const t = setInterval(() => setSaved(!sync.pending && !sync.buffer), 400); return () => clearInterval(t); }, [sync]);
  const sendCursor = () => {
    const t = ta.current; if (!t) return; const key = `${t.selectionStart}:${t.selectionEnd}`; if (key === lastSent.current) return;
    clearTimeout(sendT.current); sendT.current = setTimeout(() => { lastSent.current = key; api('/act', { method: 'POST', body: { type: 'cursor', doc: sync.id, a: t.selectionStart, b: t.selectionEnd, v: sync.v } }).catch(() => {}); }, 350);
  };
  const onInput = () => {
    const t = ta.current, op = fromDiff(sync.text, t.value);
    for (const id in curs.current) { const c = curs.current[id]; curs.current[id] = { a: transformIndex(op, c.a), b: transformIndex(op, c.b) }; }
    sync.local(t.value, [t.selectionStart, t.selectionEnd]); lastSent.current = `${t.selectionStart}:${t.selectionEnd}`; setText(t.value); paint(); setSaved(false);
  };
  /* ----- μορφοποίηση (Markdown από κάτω, ώστε να συγχρονίζεται σωστά για όλους) ----- */
  const put = (str, selFrom, selTo) => { const t = ta.current; t.focus({ preventScroll: true }); document.execCommand('insertText', false, str); if (selFrom != null) { const base = t.selectionStart - str.length; t.setSelectionRange(base + selFrom, base + (selTo ?? selFrom)); } };
  const tool = (k) => {
    const t = ta.current; if (!t) return; t.focus({ preventScroll: true });
    const s = t.selectionStart, e = t.selectionEnd, v = t.value, selTxt = v.slice(s, e);
    const lineStart = v.lastIndexOf('\n', s - 1) + 1, lineEndIdx = v.indexOf('\n', e), lineEnd = lineEndIdx < 0 ? v.length : lineEndIdx;
    const wrap = (m, ph) => { const inner = selTxt || ph; put(m + inner + m, m.length, m.length + inner.length); };
    const prefixLines = (fn) => { t.setSelectionRange(lineStart, lineEnd); const block = v.slice(lineStart, lineEnd); const out = block.split('\n').map(fn).join('\n'); put(out); };
    if (k === 'b') return wrap('**', 'έντονο κείμενο');
    if (k === 'i') return wrap('*', 'πλάγιο κείμενο');
    if (k === 'u') return wrap('__', 'υπογραμμισμένο');
    if (k === 'h2' || k === 'h3') { const mk = k === 'h2' ? '## ' : '### '; return prefixLines((l) => (l.startsWith(mk) ? l.slice(mk.length) : mk + l.replace(/^#{1,4}\s+/, ''))); }
    if (k === 'ul') return prefixLines((l) => (/^\s*[-*•]\s/.test(l) ? l.replace(/^\s*[-*•]\s/, '') : `- ${l}`));
    if (k === 'ol') { let n = 0; return prefixLines((l) => (/^\s*\d+[.)]\s/.test(l) ? l.replace(/^\s*\d+[.)]\s/, '') : `${++n}. ${l}`)); }
    if (k === 'quote') return prefixLines((l) => (l.startsWith('> ') ? l.slice(2) : `> ${l}`));
    if (k === 'hr') { t.setSelectionRange(e, e); return put(`${v[e - 1] && v[e - 1] !== '\n' ? '\n' : ''}\n---\n\n`); }
    if (k === 'img') { const pre = v[s - 1] && v[s - 1] !== '\n' ? '\n\n' : ''; const str = `${pre}![Περιγραφή εικόνας](https://)\n`; return put(str, pre.length + 21, pre.length + 29); }
    if (k === 'link') { const txt = selTxt || 'κείμενο συνδέσμου'; const str = `[${txt}](https://)`; put(str, txt.length + 3, txt.length + 11); }
  };
  const onKeyDown = (e) => {
    const t = e.currentTarget;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && ['b', 'i', 'u', 'k'].includes(e.key.toLowerCase())) { e.preventDefault(); tool(e.key.toLowerCase() === 'k' ? 'link' : e.key.toLowerCase()); return; }
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); return; }
    if (e.key === 'Enter' && !e.shiftKey) {
      const s = t.selectionStart, line = t.value.slice(t.value.lastIndexOf('\n', s - 1) + 1, s), m = line.match(/^(\s*)(-|\*|•|\d+[.)]|>|\[[ x]\])\s+/);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[0].trim()) { t.setSelectionRange(s - line.length, s); document.execCommand('insertText', false, ''); return; }
        const next = /^\d+/.test(m[2]) ? m[2].replace(/\d+/, (n) => String(+n + 1)) : m[2] === '[x]' ? '[ ]' : m[2];
        document.execCommand('insertText', false, `\n${m[1]}${next} `);
      }
    }
  };
  /* ----- πεδία άρθρου (τελευταία αλλαγή κερδίζει) ----- */
  const saveTitle = (v) => { setTitle(v); clearTimeout(tT.current); tT.current = setTimeout(() => v.trim() && api('/act', { method: 'POST', body: { type: 'doc_rename', doc: doc.id, title: v } }).catch((x) => onToast(x.message, 'err')), 500); };
  const saveSub = (v) => { setSub(v); clearTimeout(sT.current); sT.current = setTimeout(() => api('/act', { method: 'POST', body: { type: 'doc_meta', doc: doc.id, subtitle: v } }).catch(() => {}), 500); };
  const saveCat = (v) => api('/act', { method: 'POST', body: { type: 'doc_meta', doc: doc.id, category: v ? +v : 0 } }).catch(() => {});
  const submit = async () => { setSending(true); try { await api('/act', { method: 'POST', body: { type: 'doc_submit', doc: doc.id } }); onToast(doc.article_id ? 'Το πρόχειρο στη σύνταξη ενημερώθηκε!' : 'Το άρθρο στάλθηκε στη σύνταξη ως πρόχειρο!'); } catch (x) { onToast(x.message, 'err'); } setSending(false); };
  const w = words(text), mins = Math.max(1, Math.round(w / 200));
  const catName = categories.find((c) => c.id === doc.category_id)?.name;
  const checks = article ? [['Τίτλος', title.trim().length >= 3], ['Υπότιτλος', sub.trim().length > 0], ['Κατηγορία', !!doc.category_id || !categories.length], [w >= 150 ? `${w} λέξεις` : `${w}/150 λέξεις`, w >= 150]] : [];
  const modes = [['write', 'Γραφή'], ...(wide ? [['split', 'Δίπλα-δίπλα']] : []), ['preview', article ? 'Όπως στην εφημερίδα' : 'Προβολή']];
  const fieldKey = (next) => (e) => { if (e.key === 'Enter') { e.preventDefault(); (next?.current || ta.current)?.focus({ preventScroll: true }); } };
  return (
    <div className={`cw-ed cw-mode-${view}${article ? ' is-article' : ''}`}>
      <div className="cw-ed-top">
        <div className="cw-modes" role="tablist" aria-label="Προβολή">{modes.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div>
        <span className={`cw-saved${saved ? '' : ' busy'}`} title={saved ? 'Όλες οι αλλαγές αποθηκεύτηκαν' : 'Αποθήκευση…'}><span>{saved ? 'Αποθηκεύτηκε' : 'Αποθήκευση…'}</span></span>
        <span className="cw-wc">{w} λέξεις<span className="cw-wc-m"> · ~{mins}′ ανάγνωση</span></span>
        <span className="grow" />
        {editors.length > 0 ? <span className="cw-who"><span className="cw-avs">{editors.slice(0, 4).map((p) => <i key={p.id} style={{ '--pc': p.color }} title={p.name}>{p.name.slice(0, 1)}</i>)}</span><span className="cw-who-t">{editors.length === 1 ? `${editors[0].name} γράφει εδώ` : `${editors.length} γράφουν εδώ`}</span></span> : <span className="cw-who dim"><span className="cw-who-t">Μόνο εσύ εδώ τώρα</span></span>}
        <button type="button" className={`cw-zenb${zen ? ' on' : ''}`} onClick={() => setZen(!zen)} aria-pressed={zen} title={zen ? 'Έξοδος από την εστίαση' : 'Εστίαση: κρύβει βίντεο και εργασίες, για να γράφεις άνετα'}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={zen ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} /></svg><span>{zen ? 'Κανονικά' : 'Εστίαση'}</span></button>
      </div>
      {view !== 'preview' && <div className="cw-fmt" role="toolbar" aria-label="Μορφοποίηση">{TOOLS.map((t, i) => t[0] === 'sep' ? <span key={i} className="cw-sep" /> : <button key={t[0]} type="button" title={t[1]} aria-label={t[1]} onMouseDown={(e) => e.preventDefault()} onClick={() => tool(t[0])} className={`cw-fb f-${t[0]}`}>{t[2] || <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={TI[t[0]]} /></svg>}</button>)}</div>}
      <div className="cw-split">
        {view !== 'preview' && <div className="cw-write" ref={scroller}>
          <div className="cw-sheet">
            {article && <div className="cw-head">
              {categories.length > 0 && <select className={`cw-cat${doc.category_id ? ' set' : ''}`} value={doc.category_id || ''} onChange={(e) => saveCat(e.target.value)} aria-label="Κατηγορία"><option value="">Διάλεξε κατηγορία</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
              <textarea ref={titleRef} rows={1} className="cw-title" value={title} maxLength={120} placeholder="Τίτλος άρθρου" onFocus={() => { focus.current = 'title'; }} onBlur={() => { focus.current = ''; }} onChange={(e) => saveTitle(e.target.value.replace(/\n/g, ' '))} onKeyDown={fieldKey(subRef)} aria-label="Τίτλος άρθρου" />
              <textarea ref={subRef} rows={1} className="cw-sub" value={sub} maxLength={240} placeholder="Υπότιτλος: μια πρόταση που κάνει τον αναγνώστη να θέλει να διαβάσει" onFocus={() => { focus.current = 'sub'; }} onBlur={() => { focus.current = ''; }} onChange={(e) => saveSub(e.target.value.replace(/\n/g, ' '))} onKeyDown={fieldKey(null)} aria-label="Υπότιτλος" />
              <p className="cw-byline">Ομαδικό άρθρο · {people.map((p) => p.name).join(', ')}</p>
            </div>}
            <div className="cw-paper">
              <div ref={mirror} className="cw-text cw-mirror" aria-hidden="true" />
              <textarea ref={ta} className="cw-text" spellCheck lang="el" onInput={onInput} onKeyDown={onKeyDown} onSelect={sendCursor} onKeyUp={sendCursor} onClick={sendCursor}
                placeholder={article ? 'Γράψτε εδώ το άρθρο, όλοι μαζί. Ό,τι γράφει ο καθένας εμφανίζεται αμέσως στους άλλους.\n\nΤα κουμπιά από πάνω βάζουν τίτλους ενοτήτων, έντονα, λίστες, παραθέματα, συνδέσμους και εικόνες.' : 'Σημειώσεις της συνάντησης: θέματα, ιδέες, αποφάσεις…'} aria-label={article ? 'Κείμενο άρθρου' : 'Σημειώσεις'} />
            </div>
          </div>
        </div>}
        {view !== 'write' && <div className="cw-preview">
          <article className="cw-article">
            {article && <>{catName && <span className="tag">{catName}</span>}<h1>{title || 'Τίτλος άρθρου'}</h1>{sub && <p className="cw-lede">{sub}</p>}
              <p className="cw-by">Ομαδικό άρθρο · {people.map((p) => p.name).join(', ')}</p></>}
            {text.trim() ? <div className="prose big" dangerouslySetInnerHTML={{ __html: mdToHtml(text) }} /> : <p className="cw-empty">Η προεπισκόπηση εμφανίζεται εδώ καθώς γράφετε.</p>}
          </article>
        </div>}
      </div>
      {article && <div className="cw-foot">
        <div className="cw-checks" aria-label="Έτοιμο για τη σύνταξη;">{checks.map(([l, ok]) => <span key={l} className={`cw-chk${ok ? ' on' : ''}`}>{ok ? <Icon name="checks" size={13} /> : <i />}{l}</span>)}</div>
        {doc.article_id ? <span className="cw-sentmsg"><Icon name="checks" size={16} /> Στάλθηκε στη σύνταξη{doc.sent_at ? ` (${new Date(doc.sent_at).toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit' })})` : ''}</span>
          : <span className="cw-hint">{isHost ? 'Όταν είναι έτοιμο, στείλ’ το στη σύνταξη. Δεν δημοσιεύεται αυτόματα.' : 'Όταν είναι έτοιμο, ο οικοδεσπότης το στέλνει στη σύνταξη.'}</span>}
        {isHost && <button type="button" className="btn btn-primary sm" onClick={submit} disabled={sending}>{sending ? 'Αποστολή…' : doc.article_id ? 'Ενημέρωση στη σύνταξη' : 'Στείλε στη σύνταξη'}</button>}
      </div>}
    </div>
  );
}

/* ---------------- κοινές εργασίες ---------------- */
function Tasks({ api, tasks, people, onToast }) {
  const [text, setText] = useState(''), [who, setWho] = useState(''), [filter, setFilter] = useState('all'), [edit, setEdit] = useState(null);
  const add = async (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(''); try { await api('/act', { method: 'POST', body: { type: 'task_add', text: t, assignee: who } }); } catch (x) { onToast(x.message, 'err'); setText(t); } };
  const upd = (id, patch) => api('/act', { method: 'POST', body: { type: 'task_update', id, ...patch } }).catch((x) => onToast(x.message, 'err'));
  const del = (id) => api('/act', { method: 'POST', body: { type: 'task_del', id } }).catch(() => {});
  const done = tasks.filter((t) => t.done).length, list = tasks.filter((t) => (filter === 'open' ? !t.done : filter === 'done' ? t.done : true)).sort((a, b) => a.done - b.done || a.sort - b.sort);
  const names = [...new Set(people.map((p) => p.name))];
  return (
    <section className="cw-tasks" aria-label="Κοινές εργασίες">
      <div className="cw-tasks-h"><h3>Εργασίες</h3><span className="cw-prog"><i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} /></span><small>{done}/{tasks.length}</small></div>
      <form className="cw-add" onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Νέα εργασία…" maxLength={200} aria-label="Νέα εργασία" />
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Ποιος την αναλαμβάνει"><option value="">Κανείς</option>{names.map((n) => <option key={n} value={n}>{n}</option>)}</select>
        <button type="submit" disabled={!text.trim()} aria-label="Προσθήκη"><Icon name="plus" size={18} /></button>
      </form>
      <div className="cw-filter">{[['all', 'Όλες'], ['open', 'Ανοιχτές'], ['done', 'Έγιναν']].map(([k, l]) => <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
      <ul className="cw-list">
        {list.length === 0 && <li className="cw-empty">{tasks.length ? 'Τίποτα εδώ.' : 'Χωρίστε τη δουλειά: γράψτε τι πρέπει να γίνει και ποιος το αναλαμβάνει.'}</li>}
        {list.map((t) => (
          <li key={t.id} className={`cw-task${t.done ? ' done' : ''}`}>
            <button type="button" className="cw-check" onClick={() => upd(t.id, { done: !t.done })} aria-pressed={t.done} aria-label={t.done ? 'Σημείωσε ως ανοιχτή' : 'Σημείωσε ως ολοκληρωμένη'}>{t.done && <Icon name="checks" size={14} />}</button>
            {edit === t.id ? <input className="cw-tedit" autoFocus defaultValue={t.text} maxLength={200} onBlur={(e) => { setEdit(null); if (e.target.value.trim() && e.target.value !== t.text) upd(t.id, { text: e.target.value }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEdit(null); }} />
              : <span className="cw-ttext" onDoubleClick={() => setEdit(t.id)} title="Διπλό κλικ για αλλαγή">{t.text}</span>}
            <select className="cw-tas" value={t.assignee} onChange={(e) => upd(t.id, { assignee: e.target.value })} aria-label="Υπεύθυνος"><option value="">—</option>{[...new Set([...names, t.assignee].filter(Boolean))].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            <button type="button" className="cw-tdel" onClick={() => del(t.id)} aria-label="Διαγραφή εργασίας"><Icon name="trash" size={15} /></button>
          </li>))}
      </ul>
    </section>
  );
}
