import { json } from '@/lib/guard';
import { q } from '@/lib/db';
import { iceServers } from '@/lib/ably';
import { rroute, roomAuth, people, touch, pub, DOC_COLS } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Πλήρης εικόνα της αίθουσας (κατά την είσοδο ή μετά από επανασύνδεση). */
export const GET = rroute(async (req, { params }) => {
  const id = +params.id, me = await roomAuth(req, id, { allowWaiting: true });
  await touch(id, me.id);
  const meOut = { ...pub(me), online: true };
  if (me.status === 'waiting') return json({ waiting: true, me: meOut, room: { id, title: me.room_title } });
  const [ev] = await q('select coalesce(max(id),0)::bigint e from room_events where room_id=$1', [id]);
  const [sg] = await q('select coalesce(max(id),0)::bigint s from room_signals where to_pid=$1', [me.id]);
  const [ppl, docs, tasks, msgs, ice, cats] = await Promise.all([
    people(id),
    q(`select ${DOC_COLS} from room_docs where room_id=$1 order by sort, id`, [id]),
    q('select id, text, done, assignee, by_name, sort from room_tasks where room_id=$1 order by done, sort, id', [id]),
    q('select m.id, m.pid, m.name, m.body, m.created_at as at, p.color from room_msgs m left join room_people p on p.id=m.pid where m.room_id=$1 order by m.id desc limit 120', [id]),
    iceServers().catch(() => []),
    q('select id, name from categories order by name').catch(() => []),
  ]);
  return json({
    me: meOut,
    room: { id, title: me.room_title, code: me.code, codeExpires: me.code_expires, locked: me.locked, waiting: me.waiting, max: me.max_people },
    people: ppl, docs, tasks, msgs: msgs.reverse().map((m) => ({ ...m, id: Number(m.id) })), lastEvent: Number(ev.e), lastSignal: Number(sg.s), ice, categories: cats,
  });
});
