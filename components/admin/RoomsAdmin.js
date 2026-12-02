'use client';
import { useEffect, useState } from 'react';
import { api, toast } from '@/lib/clientUpload';
import CreateRoom from '../rooms/CreateRoom';

/** Πίνακας σύνταξης → Αίθουσες: τι γίνεται τώρα, αρχείο συναντήσεων (έγγραφα/εργασίες/συνομιλία), ρυθμίσεις. */
export default function RoomsAdmin() {
  const [made, setMade] = useState(null), [copied, setCopied] = useState(false);
  const [data, setData] = useState(null), [open, setOpen] = useState(null), [cfg, setCfg] = useState(null), [busy, setBusy] = useState(false);
  const load = () => api('/api/admin/rooms').then((d) => { setData(d); setCfg((c) => c || d.settings); }).catch((e) => toast(e.message, 'oops'));
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []); // eslint-disable-line
  const act = async (action, id, msg) => { try { await api('/api/admin/rooms', { method: 'POST', body: { action, id } }); toast(msg); if (open?.room?.id === id && action === 'delete') setOpen(null); load(); } catch (e) { toast(e.message, 'oops'); } };
  const view = async (id) => { try { setOpen(await api(`/api/admin/rooms?id=${id}`)); } catch (e) { toast(e.message, 'oops'); } };
  const saveCfg = async (e) => { e.preventDefault(); setBusy(true); try { const r = await api('/api/admin/rooms', { method: 'POST', body: { action: 'settings', settings: cfg } }); setCfg(r.settings); toast('Οι ρυθμίσεις αποθηκεύτηκαν.', 'celebrate'); } catch (x) { toast(x.message, 'oops'); } setBusy(false); };
  const dt = (d) => (d ? new Date(d).toLocaleString('el-GR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const exportTxt = (o) => {
    const out = [`${o.room.title}\n${dt(o.room.created_at)} · οικοδεσπότης: ${o.room.host_name}\nΣυμμετέχοντες: ${o.people.map((p) => p.name).join(', ')}\n`];
    for (const d of o.docs) out.push(`\n==== ${d.title} ====\n${d.body}`);
    if (o.tasks.length) out.push(`\n==== Εργασίες ====\n${o.tasks.map((t) => `[${t.done ? 'x' : ' '}] ${t.text}${t.assignee ? ` (${t.assignee})` : ''}`).join('\n')}`);
    if (o.msgs.length) out.push(`\n==== Συνομιλία ====\n${o.msgs.map((m) => `${dt(m.created_at)} ${m.name}: ${m.body}`).join('\n')}`);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/plain;charset=utf-8' })); a.download = `aithousa-${o.room.id}.txt`; a.click();
  };
  if (!data) return <p className="muted">Φόρτωση…</p>;
  const live = data.rows.filter((r) => r.status === 'open'), past = data.rows.filter((r) => r.status !== 'open');
  const Row = ({ r }) => (
    <tr><td><b>{r.title}</b><br /><small className="muted">{r.host_name} · {r.host_kind === 'staff' ? 'σύνταξη' : 'μαθητής'}</small></td>
      <td>{r.status === 'open' ? <><span className="pill published">Ανοιχτή</span>{r.code && <><br /><a href={`/r/${r.code}`} target="_blank" rel="noopener noreferrer"><small>σύνδεσμος</small></a></>}{r.locked && <><br /><small>κλειδωμένη</small></>}</> : <span className="pill draft">Έληξε</span>}</td>
      <td>{r.status === 'open' ? <><b>{r.online}</b> τώρα<br /><small className="muted">{r.people} συνολικά</small></> : `${r.people} άτομα`}</td>
      <td><small>{dt(r.created_at)}{r.ended_at && <><br />έως {dt(r.ended_at)}</>}</small></td>
      <td className="actions"><button type="button" className="btn btn-ghost sm" onClick={() => view(r.id)}>Αρχείο</button>
        {r.status === 'open' && <button type="button" className="btn btn-ghost sm" onClick={() => act('end', r.id, 'Η συνάντηση τερματίστηκε.')}>Τέλος</button>}
        <button type="button" className="btn btn-danger sm" onClick={() => act('delete', r.id, 'Η αίθουσα διαγράφηκε.')}>Διαγραφή</button></td></tr>);
  return (<>
    <div className="card"><h2>Νέα συνάντηση</h2>
      <p className="muted">Φτιάξε αίθουσα και στείλε τον προσωρινό σύνδεσμο. Όποιος τον ανοίγει γράφει το όνομά του και μπαίνει (χωρίς λογαριασμό).</p>
      <CreateRoom compact defaultName="Σύνταξη" onCreated={(j, url) => { setMade({ title: j.room.title, url: `${location.origin}${url}` }); load(); }} />
      {made && <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: '#E8F4EE' }}><b>«{made.title}» είναι έτοιμη.</b> Σύνδεσμος πρόσκλησης:
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}><input readOnly value={made.url} onFocus={(e) => e.target.select()} style={{ flex: 1, minWidth: 220 }} />
          <button type="button" className="btn btn-ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(made.url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Αντιγράφηκε' : 'Αντιγραφή'}</button>
          <a className="btn btn-primary sm" href={made.url} target="_blank" rel="noopener noreferrer">Μπες ως οικοδεσπότης</a></div></div>}
    </div>
    <div className="card"><h2>Τώρα σε εξέλιξη ({live.length})</h2>
      {live.length ? <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Αίθουσα</th><th>Κατάσταση</th><th>Άτομα</th><th>Ώρα</th><th /></tr></thead><tbody>{live.map((r) => <Row key={r.id} r={r} />)}</tbody></table></div> : <p className="muted">Καμία ανοιχτή αίθουσα αυτή τη στιγμή.</p>}</div>
    <div className="card"><h2>Αρχείο συναντήσεων</h2>
      {past.length ? <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Αίθουσα</th><th>Κατάσταση</th><th>Άτομα</th><th>Ώρα</th><th /></tr></thead><tbody>{past.map((r) => <Row key={r.id} r={r} />)}</tbody></table></div> : <p className="muted">Δεν υπάρχουν ακόμα παλιές συναντήσεις.</p>}</div>
    {cfg && <form className="card" onSubmit={saveCfg}><h2>Ρυθμίσεις αιθουσών</h2>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '8px 0', fontWeight: 600 }}><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Οι αίθουσες είναι ενεργές</label>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '8px 0', fontWeight: 600 }}><input type="checkbox" checked={cfg.studentsCreate} onChange={(e) => setCfg({ ...cfg, studentsCreate: e.target.checked })} /> Και οι συνδεδεμένοι μαθητές μπορούν να δημιουργούν αίθουσες (αλλιώς μόνο η σύνταξη)</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, margin: '12px 0' }}>
        <div className="fld"><label>Μέγιστα άτομα ανά αίθουσα</label><input type="number" min="2" max="16" value={cfg.maxPeople} onChange={(e) => setCfg({ ...cfg, maxPeople: +e.target.value })} /><small className="muted">Το βίντεο πηγαίνει απευθείας από άτομο σε άτομο· πάνω από 8–10 με κάμερες ανοιχτές «βαραίνει» στα αδύναμα δίκτυα.</small></div>
        <div className="fld"><label>Διάρκεια ισχύος συνδέσμου (ώρες)</label><input type="number" min="1" max="168" value={cfg.codeHours} onChange={(e) => setCfg({ ...cfg, codeHours: +e.target.value })} /></div>
        <div className="fld"><label>Διατήρηση αρχείου (ημέρες)</label><input type="number" min="1" max="365" value={cfg.keepDays} onChange={(e) => setCfg({ ...cfg, keepDays: +e.target.value })} /></div>
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Αποθήκευση…' : 'Αποθήκευση'}</button></form>}
    {open && <div className="drawer-back" onClick={() => setOpen(null)}><div className="drawer" onClick={(e) => e.stopPropagation()}>
      <div className="drawer-h"><h2>{open.room.title}</h2><span className="grow" /><button type="button" className="btn btn-ghost sm" onClick={() => exportTxt(open)}>Λήψη .txt</button><button type="button" className="icon-btn" onClick={() => setOpen(null)} aria-label="Κλείσιμο">✕</button></div>
      <div className="drawer-b">
        <p className="muted">{dt(open.room.created_at)} · οικοδεσπότης: {open.room.host_name} · {open.people.length} άτομα: {open.people.map((p) => p.name).join(', ')}</p>
        {open.docs.map((d) => <section key={d.id}><h3>{d.title}</h3><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--f-literata), Georgia, serif', background: '#FBF9F4', padding: 14, borderRadius: 10 }}>{d.body || '(κενό)'}</pre></section>)}
        <h3>Εργασίες</h3>{open.tasks.length ? <ul>{open.tasks.map((t) => <li key={t.id}>{t.done ? '✓ ' : ''}{t.text}{t.assignee && <small className="muted"> · {t.assignee}</small>}</li>)}</ul> : <p className="muted">Καμία.</p>}
        <h3>Συνομιλία</h3>{open.msgs.length ? <ul className="plain">{open.msgs.map((m) => <li key={m.id}><small className="muted">{dt(m.created_at)}</small> <b>{m.name}:</b> {m.body}</li>)}</ul> : <p className="muted">Κανένα μήνυμα.</p>}
      </div></div></div>}
  </>);
}
