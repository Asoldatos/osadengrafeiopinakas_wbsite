'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../Icons';
import { fromDiff, transformIndex } from '@/lib/ot.mjs';

/* =====================================================================================
   Co-Work: κοινά έγγραφα (ζωντανή συγγραφή με κέρσορες των άλλων) + κοινές εργασίες.
   ===================================================================================== */
export default function CoWork({ api, me, people, docs, syncs, rev, tasks, cursors, isHost, onToast, onDownload }) {
  const [docId, setDocId] = useState(docs[0]?.id), [tab, setTab] = useState('docs'), [rename, setRename] = useState(null);
  useEffect(() => { if (!docs.some((d) => d.id === docId)) setDocId(docs[0]?.id); }, [docs, docId]);
  const sync = syncs.get(docId);
  const newDoc = async () => { try { const r = await api('/act', { method: 'POST', body: { type: 'doc_new', title: `Έγγραφο ${docs.length + 1}` } }); setDocId(r.d.id); setRename({ id: r.d.id, title: r.d.title }); } catch (e) { onToast(e.message, 'err'); } };
  const saveTitle = async (e) => { e?.preventDefault(); const r = rename; setRename(null); if (!r?.title.trim()) return; try { await api('/act', { method: 'POST', body: { type: 'doc_rename', doc: r.id, title: r.title } }); } catch (x) { onToast(x.message, 'err'); } };
  const delDoc = async (id) => { try { await api('/act', { method: 'POST', body: { type: 'doc_del', doc: id } }); } catch (x) { onToast(x.message, 'err'); } };
  const editors = (id) => people.filter((p) => p.id !== me.id && cursors[p.id]?.doc === id && Date.now() - cursors[p.id].at < 20000);
  const openTasks = tasks.filter((t) => !t.done).length;
  return (
    <div className={`cw cw-tab-${tab}`}>
      <div className="cw-mtabs" role="tablist"><button type="button" role="tab" aria-selected={tab === 'docs'} className={tab === 'docs' ? 'on' : ''} onClick={() => setTab('docs')}>Έγγραφα</button><button type="button" role="tab" aria-selected={tab === 'tasks'} className={tab === 'tasks' ? 'on' : ''} onClick={() => setTab('tasks')}>Εργασίες <em>{openTasks}</em></button></div>
      <section className="cw-docs" aria-label="Κοινά έγγραφα">
        <div className="cw-tabs" role="tablist">
          {docs.map((d) => (
            <div key={d.id} className={`cw-dtab${d.id === docId ? ' on' : ''}`}>
              {rename?.id === d.id ? <form onSubmit={saveTitle}><input autoFocus value={rename.title} maxLength={60} onChange={(e) => setRename({ ...rename, title: e.target.value })} onBlur={saveTitle} aria-label="Τίτλος εγγράφου" /></form>
                : <button type="button" role="tab" aria-selected={d.id === docId} onClick={() => setDocId(d.id)} onDoubleClick={() => setRename({ id: d.id, title: d.title })} title="Διπλό κλικ για μετονομασία">
                  {d.title}{editors(d.id).length > 0 && <span className="cw-dots">{editors(d.id).slice(0, 3).map((p) => <i key={p.id} style={{ background: p.color }} />)}</span>}</button>}
              {isHost && d.id === docId && docs.length > 1 && rename?.id !== d.id && <button type="button" className="cw-x" onClick={() => delDoc(d.id)} aria-label={`Διαγραφή ${d.title}`} title="Διαγραφή εγγράφου"><Icon name="x" size={14} /></button>}
            </div>))}
          <button type="button" className="cw-new" onClick={newDoc} title="Νέο έγγραφο"><Icon name="plus" size={16} /></button>
          <span className="grow" />
          <button type="button" className="cw-tool" onClick={onDownload} title="Κατέβασε όλα τα έγγραφα, τις εργασίες και τη συνομιλία"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg><span>Πρακτικά</span></button>
        </div>
        {sync ? <DocEditor key={docId} sync={sync} me={me} people={people} cursors={cursors} api={api} editors={editors(docId)} rev={rev} /> : <p className="cw-empty">Δεν υπάρχουν έγγραφα.</p>}
      </section>
      <Tasks api={api} tasks={tasks} people={people} onToast={onToast} />
    </div>
  );
}

/* ---------------- επεξεργαστής κοινού εγγράφου ---------------- */
function DocEditor({ sync, me, people, cursors, api, editors }) {
  const ta = useRef(null), mirror = useRef(null), curs = useRef({}), lastSent = useRef(''), sendT = useRef(0), [stats, setStats] = useState({ w: 0 }), [saved, setSaved] = useState(true);
  const paint = () => {
    const t = ta.current, m = mirror.current; if (!t || !m) return;
    const text = t.value, marks = [];
    for (const p of people) { const c = curs.current[p.id]; if (!c || p.id === me.id) continue; const a = Math.min(text.length, Math.max(0, Math.min(c.a, c.b))), b = Math.min(text.length, Math.max(c.a, c.b)); marks.push({ p, a, b }); }
    marks.sort((x, y) => x.a - y.a);
    m.textContent = '';
    let pos = 0;
    const add = (s) => { if (s) m.appendChild(document.createTextNode(s)); };
    for (const k of marks) {
      if (k.a < pos) continue;
      add(text.slice(pos, k.a));
      if (k.b > k.a) { const mk = document.createElement('mark'); mk.style.setProperty('--pc', k.p.color); mk.textContent = text.slice(k.a, k.b); m.appendChild(mk); pos = k.b; } else pos = k.a;
      const c = document.createElement('span'); c.className = 'cw-caret'; c.style.setProperty('--pc', k.p.color); c.dataset.name = k.p.name; m.appendChild(c);
    }
    add(text.slice(pos) + '\n');
    m.scrollTop = t.scrollTop;
  };
  const words = () => setStats({ w: (ta.current?.value.match(/[\p{L}\p{N}]+/gu) || []).length });
  // αρχική τιμή + αλλαγές από τους άλλους (διατηρεί τη δική μας επιλογή/κέρσορα)
  useLayoutEffect(() => {
    const t = ta.current; t.value = sync.text; paint(); words();
    return sync.subscribe((text, op) => {
      const focused = document.activeElement === t, s = t.selectionStart, e = t.selectionEnd, sc = t.scrollTop;
      if (op) { for (const id in curs.current) { const c = curs.current[id]; curs.current[id] = { ...c, a: transformIndex(op, c.a), b: transformIndex(op, c.b) }; } }
      t.value = text;
      if (focused && op) { t.setSelectionRange(transformIndex(op, s), transformIndex(op, e)); }
      t.scrollTop = sc; paint(); words();
    });
  }, [sync]); // eslint-disable-line
  // κέρσορες που ήρθαν από τον διακομιστή
  useEffect(() => { for (const p of people) { const c = cursors[p.id]; if (c && c.doc === sync.id) curs.current[p.id] = { a: c.a, b: c.b }; else if (c && c.doc !== sync.id) delete curs.current[p.id]; } paint(); }, [cursors, people]); // eslint-disable-line
  useEffect(() => { const r = new ResizeObserver(paint); if (ta.current) r.observe(ta.current); return () => r.disconnect(); }, []); // eslint-disable-line
  useEffect(() => { const t = setInterval(() => setSaved(!sync.pending && !sync.buffer), 400); return () => clearInterval(t); }, [sync]);
  const sendCursor = () => {
    const t = ta.current; if (!t) return; const key = `${t.selectionStart}:${t.selectionEnd}`; if (key === lastSent.current) return;
    clearTimeout(sendT.current); sendT.current = setTimeout(() => { lastSent.current = key; api('/act', { method: 'POST', body: { type: 'cursor', doc: sync.id, a: t.selectionStart, b: t.selectionEnd, v: sync.v } }).catch(() => {}); }, 350);
  };
  const onInput = () => {
    const t = ta.current, before = sync.text, after = t.value;
    const op = fromDiff(before, after);
    for (const id in curs.current) { const c = curs.current[id]; curs.current[id] = { ...c, a: transformIndex(op, c.a), b: transformIndex(op, c.b) }; }
    sync.local(after, [t.selectionStart, t.selectionEnd]); lastSent.current = `${t.selectionStart}:${t.selectionEnd}`;
    paint(); words(); setSaved(false);
  };
  const onKeyDown = (e) => {
    // Tab = εσοχή (όπως σε κανονικό επεξεργαστή), Enter σε λίστα = συνέχεια λίστας
    const t = e.currentTarget;
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); return; }
    if (e.key === 'Enter' && !e.shiftKey) {
      const s = t.selectionStart, line = t.value.slice(t.value.lastIndexOf('\n', s - 1) + 1, s), m = line.match(/^(\s*)(-|\*|•|\d+[.)]|\[[ x]\])\s+/);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[0].trim()) { t.setSelectionRange(s - line.length, s); document.execCommand('insertText', false, ''); return; } // κενό στοιχείο → τέλος λίστας
        const next = /^\d+/.test(m[2]) ? m[2].replace(/\d+/, (n) => String(+n + 1)) : m[2] === '[x]' ? '[ ]' : m[2];
        document.execCommand('insertText', false, `\n${m[1]}${next} `);
      }
    }
  };
  return (
    <div className="cw-ed">
      <div className="cw-ed-top">
        <span className={`cw-saved${saved ? '' : ' busy'}`}>{saved ? 'Αποθηκεύτηκε' : 'Αποθήκευση…'}</span>
        <span className="cw-wc">{stats.w} λέξεις</span>
        <span className="grow" />
        {editors.length > 0 ? <span className="cw-who"><span className="cw-avs">{editors.slice(0, 4).map((p) => <i key={p.id} style={{ '--pc': p.color }} title={p.name}>{p.name.slice(0, 1)}</i>)}</span>{editors.length === 1 ? `${editors[0].name} γράφει εδώ` : `${editors.length} άτομα γράφουν εδώ`}</span> : <span className="cw-who dim">Μόνο εσύ σε αυτό το έγγραφο</span>}
      </div>
      <div className="cw-paper">
        <div ref={mirror} className="cw-text cw-mirror" aria-hidden="true" />
        <textarea ref={ta} className="cw-text" spellCheck lang="el" onInput={onInput} onKeyDown={onKeyDown} onSelect={sendCursor} onKeyUp={sendCursor} onClick={sendCursor} onScroll={() => { if (mirror.current) mirror.current.scrollTop = ta.current.scrollTop; }}
          placeholder="Γράψτε εδώ όλοι μαζί… Ό,τι γράφεις το βλέπουν αμέσως οι υπόλοιποι. Ξεκίνα γραμμή με «- » για λίστα ή «[ ] » για checklist." aria-label="Κοινό έγγραφο" />
      </div>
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
