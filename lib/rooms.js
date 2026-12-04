import crypto from 'node:crypto';
import { q } from './db';
import { json } from './guard';
import { ablyPublish } from './ably';
import { moderate } from './community.mjs';
import { apply, transform, valid, isNoop, baseLen } from './ot.mjs';

/* =====================================================================================
   Ψηφιακές αίθουσες: βοηθητικά διακομιστή.
   Ταυτότητα συμμετέχοντα = τυχαίο token που δίνεται στην είσοδο με τον 6ψήφιο κωδικό (στη βάση μόνο το hash του).
   Κάθε γεγονός γράφεται στο room_events (για όσους κάνουν polling) ΚΑΙ στέλνεται μέσω Ably (για άμεση παράδοση).
   ===================================================================================== */
export const COLORS = ['#2C5E4A', '#C8372D', '#1F6FB2', '#8E44AD', '#D9821E', '#14897A', '#B5367A', '#4E5BA6', '#7A8B1E', '#A0522D', '#0E7490', '#BE123C'];
export const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const roomCh = (id) => `room:${id}`;
export const personCh = (pid) => `rp:${pid}`;

/** Νέος προσωρινός σύνδεσμος πρόσκλησης: τυχαίο token 16 χαρακτήρων (αδύνατον να μαντευτεί). Αποθηκεύεται στη στήλη code. */
export async function freshCode() {
  for (let i = 0; i < 10; i++) {
    const c = crypto.randomBytes(12).toString('base64url');
    const r = await q("select 1 from rooms where code=$1 and status='open'", [c]);
    if (!r.length) return c;
  }
  throw json({ error: 'Δοκίμασε ξανά.' }, 503);
}
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
export function checkName(name) {
  if (name.length < 2) throw json({ error: 'Γράψε ένα όνομα (τουλάχιστον 2 γράμματα).' }, 400);
  if (moderate(name, { level: 'aggressive', soft: 'block' }).error) throw json({ error: 'Διάλεξε ένα πιο ευγενικό όνομα.' }, 400);
}

/** Συμμετέχων από το token του αιτήματος (κεφαλίδα x-room-token). allowWaiting: για όσους περιμένουν έγκριση. */
export async function roomAuth(req, roomId, { allowWaiting = false, hostOnly = false } = {}) {
  const tok = req.headers.get('x-room-token') || '';
  if (!tok || !Number.isInteger(roomId)) throw json({ error: 'Δεν είσαι μέσα στην αίθουσα.', gone: true }, 401);
  const r = await q(`select p.*, r.status as room_status, r.title as room_title, r.locked, r.waiting, r.code, r.code_expires, r.max_people
    from room_people p join rooms r on r.id=p.room_id where p.room_id=$1 and p.token_hash=$2`, [roomId, sha(tok)]);
  const me = r[0];
  if (!me) throw json({ error: 'Δεν είσαι μέσα στην αίθουσα.', gone: true }, 401);
  if (me.room_status !== 'open') throw json({ error: 'Η συνάντηση έχει τελειώσει.', ended: true }, 410);
  if (me.status === 'kicked') throw json({ error: 'Ο οικοδεσπότης σε αφαίρεσε από την αίθουσα.', kicked: true }, 403);
  if (me.status === 'denied') throw json({ error: 'Ο οικοδεσπότης δεν σε δέχτηκε.', denied: true }, 403);
  if (me.status === 'waiting' && !allowWaiting) throw json({ error: 'Περιμένεις ακόμα έγκριση από τον οικοδεσπότη.', waiting: true }, 403);
  if (hostOnly && me.role !== 'host') throw json({ error: 'Μόνο ο οικοδεσπότης μπορεί να το κάνει αυτό.' }, 403);
  return me;
}
/** Περιτύλιγμα για τα API της αίθουσας (έλεγχος origin για POST, σφάλματα ως JSON). */
export function rroute(fn) {
  return async (req, ctx) => {
    try {
      if (req.method !== 'GET') {
        const o = req.headers.get('origin'); let ok = false;
        try { ok = !!o && new URL(o).host === req.headers.get('host'); } catch {}
        if (!ok) return json({ error: 'Μη έγκυρο αίτημα (origin).' }, 403);
      }
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof Response) return e;
      console.error('rooms', e);
      return json({ error: 'Κάτι πήγε στραβά. Δοκίμασε ξανά.' }, 500);
    }
  };
}

/** Γεγονός προς όλη την αίθουσα. store=false για εφήμερα (π.χ. θέση κέρσορα). */
export async function emit(roomId, name, data, { store = true } = {}) {
  let id = null;
  if (store) { const r = await q('insert into room_events(room_id,name,data) values($1,$2,$3) returning id', [roomId, name, JSON.stringify(data)]); id = Number(r[0].id); }
  await ablyPublish(roomCh(roomId), name, { ...data, _e: id });
  return id;
}
/** Μήνυμα σε έναν συμμετέχοντα (σήματα WebRTC, εντολές οικοδεσπότη). */
export async function sendTo(roomId, toPid, fromPid, kind, data) {
  const r = await q('insert into room_signals(room_id,to_pid,from_pid,kind,data) values($1,$2,$3,$4,$5) returning id', [roomId, toPid, fromPid, kind, JSON.stringify(data || {})]);
  await ablyPublish(personCh(toPid), 'sig', { id: Number(r[0].id), from: fromPid, kind, data });
}

export const PERSON_SQL = `select id, name, color, role, status, mic, cam, sharing, hand_at, joined_at, (last_seen > now() - interval '45 seconds') as online from room_people`;
export const pub = (p) => ({ id: p.id, name: p.name, color: p.color, role: p.role, status: p.status, mic: p.mic, cam: p.cam, sharing: p.sharing, hand: p.hand_at, online: p.online !== false });
export async function people(roomId) {
  return (await q(`${PERSON_SQL} where room_id=$1 and status in ('in','waiting') order by (role='host') desc, joined_at`, [roomId])).map(pub);
}
export async function touch(roomId, pid) {
  await q('update room_people set last_seen=now() where id=$1', [pid]);
  await q("update rooms set last_active=now() where id=$1 and last_active < now() - interval '1 minute'", [roomId]);
}

/* ---------- Co-Work: έγγραφα με OT ---------- */
export async function docOf(roomId, docId) {
  const r = await q('select * from room_docs where id=$1 and room_id=$2', [docId, roomId]);
  if (!r[0]) throw json({ error: 'Το έγγραφο δεν βρέθηκε.' }, 404);
  return r[0];
}
/** Υποβολή πράξης βασισμένης στην έκδοση rev. Επιστρέφει { v, op } (την πράξη όπως εφαρμόστηκε τελικά). */
export async function submitOp(roomId, docId, rev, op, pid) {
  if (!valid(op)) throw json({ error: 'Μη έγκυρη αλλαγή.' }, 400);
  for (let attempt = 0; attempt < 6; attempt++) {
    const d = await docOf(roomId, docId);
    if (rev > d.version || rev < 0) throw json({ error: 'resync', resync: true }, 409);
    let o = op;
    if (rev < d.version) {
      const later = await q('select v, op from room_ops where doc_id=$1 and v>$2 order by v', [docId, rev]);
      if (later.length !== d.version - rev) throw json({ error: 'resync', resync: true }, 409); // λείπει ιστορικό (πολύ παλιά έκδοση)
      try { for (const l of later) o = transform(o, l.op)[0]; } catch { throw json({ error: 'resync', resync: true }, 409); } // η αλλαγή δεν ταιριάζει με το ιστορικό
    }
    if (baseLen(o) !== d.body.length) throw json({ error: 'resync', resync: true }, 409);
    let body; try { body = apply(d.body, o); } catch { throw json({ error: 'resync', resync: true }, 409); }
    if (body.length > 200000) throw json({ error: 'Το έγγραφο έφτασε το μέγιστο μέγεθος.' }, 413);
    if (isNoop(o)) return { v: d.version, op: o, noop: true };
    // ατομικά σε ΜΙΑ εντολή: καταγραφή της πράξης ως έκδοση N+1 ΚΑΙ ενημέρωση του κειμένου μόνο αν κανείς δεν πρόλαβε
    let r;
    try { r = await q(`with ins as (insert into room_ops(doc_id,v,op,pid) select id, version+1, $2::jsonb, $3 from room_docs where id=$1 and version=$4 returning v)
      update room_docs set body=$5, version=ins.v, updated_at=now() from ins where room_docs.id=$1 returning room_docs.version`, [docId, JSON.stringify(o), pid, d.version, body]); }
    catch (e) { if (String(e?.code) === '23505' || /duplicate key/.test(e?.message || '')) continue; throw e; } // κάποιος πρόλαβε την ίδια έκδοση → ξανά
    if (r[0]) return { v: r[0].version, op: o };
  }
  throw json({ error: 'Πολλές ταυτόχρονες αλλαγές· ξαναδοκίμασε.', resync: true }, 409);
}

/* ---------- ρυθμίσεις (από τον πίνακα σύνταξης) ---------- */
export const ROOM_DEFAULTS = { enabled: true, studentsCreate: true, maxPeople: 12, codeHours: 24, keepDays: 60 };
export const cleanRoomSettings = (v = {}) => ({
  enabled: v.enabled !== false, studentsCreate: v.studentsCreate !== false,
  maxPeople: Math.min(16, Math.max(2, +v.maxPeople || 12)), codeHours: Math.min(168, Math.max(1, +v.codeHours || 24)), keepDays: Math.min(365, Math.max(1, +v.keepDays || 60)),
});
export async function roomSettings() {
  try { const r = await q("select value from settings where key='rooms'"); return cleanRoomSettings(r[0]?.value || {}); } catch { return cleanRoomSettings({}); }
}
export const REACTIONS = ['👍', '👏', '❤️', '😂', '😮', '🎉', '🤔', '✅'];
export const linkOk = (s) => /^[A-Za-z0-9_-]{16}$/.test(String(s || ''));
export const DOC_TEMPLATE = (title) => `## ${title}\n\nΘέματα:\n1. \n2. \n3. \n\nΑποφάσεις:\n- \n\nΕπόμενα βήματα:\n- \n`;
export const DOC_COLS = 'id, title, body, version, kind, subtitle, category_id, article_id, sent_at';
