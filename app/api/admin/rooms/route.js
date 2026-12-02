import { route, json, body } from '@/lib/guard';
import { q, logActivity } from '@/lib/db';
import { roomSettings, cleanRoomSettings, emit } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Πίνακας σύνταξης: λίστα αιθουσών, αρχείο (έγγραφα, εργασίες, συνομιλία), τερματισμός/διαγραφή, ρυθμίσεις. */
export const GET = route(async (req) => {
  const id = +new URL(req.url).searchParams.get('id') || 0;
  if (id) {
    const [room] = await q('select * from rooms where id=$1', [id]); if (!room) return json({ error: 'Δεν βρέθηκε.' }, 404);
    const [ppl, docs, tasks, msgs] = await Promise.all([
      q('select id, name, role, status, joined_at, last_seen from room_people where room_id=$1 order by joined_at', [id]),
      q('select id, title, body, version, updated_at from room_docs where room_id=$1 order by sort, id', [id]),
      q('select id, text, done, assignee, by_name from room_tasks where room_id=$1 order by done, sort', [id]),
      q('select id, name, body, created_at from room_msgs where room_id=$1 order by id', [id]),
    ]);
    return json({ room, people: ppl, docs, tasks, msgs });
  }
  const rows = await q(`select r.id, r.title, r.code, r.status, r.host_name, r.host_kind, r.created_at, r.ended_at, r.last_active, r.locked,
    (select count(*)::int from room_people p where p.room_id=r.id and p.status in ('in','left')) as people,
    (select count(*)::int from room_people p where p.room_id=r.id and p.status='in' and p.last_seen > now() - interval '45 seconds') as online
    from rooms r order by (r.status='open') desc, r.created_at desc limit 200`);
  return json({ rows, settings: await roomSettings() });
}, { perm: 'community' });
export const POST = route(async (req, _c, user) => {
  const b = await body(req);
  if (b.action === 'settings') {
    const v = cleanRoomSettings(b.settings || {});
    await q("insert into settings(key,value) values('rooms',$1) on conflict(key) do update set value=excluded.value", [JSON.stringify(v)]);
    await logActivity(user, 'Ρυθμίσεις αιθουσών'); return json({ settings: v });
  }
  const id = +b.id; if (!id) return json({ error: 'id' }, 400);
  if (b.action === 'end') { await q("update rooms set status='ended', ended_at=now(), code=null where id=$1 and status='open'", [id]); await emit(id, 'ended', { by: 'η σύνταξη' }); await logActivity(user, 'Τερματισμός αίθουσας', id); return json({ ok: true }); }
  if (b.action === 'delete') { await q('delete from rooms where id=$1', [id]); await logActivity(user, 'Διαγραφή αίθουσας', id); return json({ ok: true }); }
  return json({ error: 'Άγνωστη ενέργεια.' }, 400);
}, { perm: 'community' });
