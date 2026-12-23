import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { rroute, roomAuth } from '@/lib/rooms';
import { cleanText } from '@/lib/sanitize';
export const dynamic = 'force-dynamic';

/**
 * Αναφορά μέσα σε αίθουσα: { pid, msg?, reason }.
 * Αποθηκεύεται μαζί με τις άλλες αναφορές της συνομιλίας (dm_reports), με το σχετικό απόσπασμα,
 * ώστε η σύνταξη να τη δει στο ίδιο σημείο του πίνακα.
 */
export const POST = rroute(async (req, { params }) => {
  const id = +params.id, b = await body(req);
  const me = await roomAuth(req, id);
  const pid = parseInt(b.pid, 10);
  const who = Number.isInteger(pid) ? (await q('select id, name, role from room_people where id=$1 and room_id=$2', [pid, id]))[0] : null;
  if (!who) return json({ error: 'Δεν βρέθηκε το άτομο σε αυτή την αίθουσα.' }, 404);
  if (who.id === me.id) return json({ error: 'Δεν μπορείς να αναφέρεις τον εαυτό σου.' }, 400);
  const [{ n }] = await q("select count(*)::int n from dm_reports where snapshot->0->'meta'->>'room_id'=$1 and snapshot->0->'meta'->>'reporter_pid'=$2 and created_at > now() - interval '10 minutes'", [String(id), String(me.id)]);
  if (n >= 5) return json({ error: 'Έστειλες ήδη αρκετές αναφορές. Η σύνταξη θα τις δει σύντομα.' }, 429);
  const msgId = parseInt(b.msg, 10);
  const ctx = Number.isInteger(msgId)
    ? await q('select id, pid, name, body, created_at from room_msgs where room_id=$1 and id between $2 - 400 and $2 + 50 order by abs(id - $2), id limit 30', [id, msgId])
    : await q('select id, pid, name, body, created_at from room_msgs where room_id=$1 and pid=$2 order by id desc limit 20', [id, who.id]);
  ctx.sort((a, c) => new Date(a.created_at) - new Date(c.created_at));
  const room = (await q('select title from rooms where id=$1', [id]))[0];
  // πρώτη γραμμή: ποιος ανέφερε ποιον (σε μορφή μηνύματος, όπως τα δείχνει η σελίδα αναφορών)
  const head = { nickname: 'Αναφορά', body: `Από «${me.name}» για «${who.name}» στην αίθουσα «${room?.title || id}»`, created_at: new Date().toISOString(),
    meta: { room_id: id, reporter_pid: me.id, reported_pid: who.id, msg: Number.isInteger(msgId) ? msgId : null } };
  await q('insert into dm_reports(reporter, reported, reason, snapshot) values(null, null, $1, $2::jsonb)',
    [`Αίθουσα «${room?.title || id}»: ${who.name}: ${cleanText(b.reason, 300) || 'αναφορά'}`, JSON.stringify([head, ...ctx.map((m) => ({ id: Number(m.id), pid: m.pid, nickname: m.name, body: m.body, created_at: m.created_at }))])]);
  return json({ ok: true });
});
