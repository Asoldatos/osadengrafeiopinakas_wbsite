import { json } from '@/lib/guard';
import { ablyToken, ablyOn } from '@/lib/ably';
import { rroute, roomAuth, roomCh, personCh } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Token Ably μόνο για «subscribe»: το κανάλι της αίθουσας + το προσωπικό κανάλι του συμμετέχοντα. */
export const GET = rroute(async (req, { params }) => {
  const id = +params.id, me = await roomAuth(req, id);
  if (!ablyOn()) return json({ realtime: false });
  const channels = [roomCh(id), personCh(me.id)];
  const t = await ablyToken(`rp${me.id}`, channels);
  return t ? json({ realtime: true, ...t, channels }) : json({ realtime: false });
});
