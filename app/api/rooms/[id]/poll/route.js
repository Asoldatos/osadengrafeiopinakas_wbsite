import { json } from '@/lib/guard';
import { q } from '@/lib/db';
import { rroute, roomAuth, touch } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Εφεδρικός συγχρονισμός (και «παλμός» παρουσίας): γεγονότα μετά το e και σήματα μετά το s. */
export const GET = rroute(async (req, { params }) => {
  const id = +params.id, me = await roomAuth(req, id, { allowWaiting: true }), u = new URL(req.url).searchParams;
  await touch(id, me.id);
  if (me.status === 'waiting') return json({ status: 'waiting', events: [], signals: [] });
  const e = +u.get('e') || 0, s = +u.get('s') || 0;
  const [events, signals] = await Promise.all([
    q('select id, name, data from room_events where room_id=$1 and id>$2 order by id limit 300', [id, e]),
    q('select id, from_pid as "from", kind, data from room_signals where to_pid=$1 and id>$2 order by id limit 200', [me.id, s]),
  ]);
  return json({ status: me.status, events: events.map((x) => ({ ...x, id: Number(x.id) })), signals: signals.map((x) => ({ ...x, id: Number(x.id) })) });
});
