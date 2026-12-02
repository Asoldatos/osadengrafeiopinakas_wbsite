import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { tooMany, recordFail, clientIp } from '@/lib/auth';
import { rroute, newToken, sha, cleanName, checkName, emit, sendTo, COLORS, roomSettings, linkOk } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Είσοδος με τον προσωρινό σύνδεσμο πρόσκλησης + όνομα. Χωρίς λογαριασμό. Όριο λανθασμένων προσπαθειών ανά IP. */
export const POST = rroute(async (req) => {
  const cfg = await roomSettings();
  if (!cfg.enabled) return json({ error: 'Οι αίθουσες είναι προσωρινά απενεργοποιημένες.' }, 403);
  const ip = clientIp(req), key = `roomjoin:${ip}`;
  if (await tooMany(key, 10, 15)) return json({ error: 'Πολλές λάθος προσπάθειες. Περίμενε 15 λεπτά και ξαναδοκίμασε.' }, 429);
  const b = await body(req);
  const code = String(b.link || '');
  const name = cleanName(b.name);
  if (!linkOk(code)) { await recordFail(key); return json({ error: 'Ο σύνδεσμος δεν είναι σωστός.' }, 400); }
  checkName(name);
  const [room] = await q("select * from rooms where code=$1 and status='open'", [code]);
  if (!room || new Date(room.code_expires) < new Date()) { await recordFail(key); return json({ error: room ? 'Ο σύνδεσμος έληξε. Ζήτα νέο από τον οικοδεσπότη.' : 'Ο σύνδεσμος δεν ισχύει πια: η αίθουσα έκλεισε ή ο οικοδεσπότης έφτιαξε νέο.', expired: true }, 404); }
  if (room.locked) return json({ error: 'Ο οικοδεσπότης κλείδωσε την αίθουσα. Δεν μπαίνει κανείς άλλος.' }, 403);
  const [{ n }] = await q("select count(*)::int n from room_people where room_id=$1 and status in ('in','waiting') and last_seen > now() - interval '2 minutes'", [room.id]);
  if (n >= room.max_people) return json({ error: `Η αίθουσα είναι γεμάτη (έως ${room.max_people} άτομα).` }, 403);
  const [{ c }] = await q('select count(*)::int c from room_people where room_id=$1', [room.id]);
  const token = newToken(), status = room.waiting ? 'waiting' : 'in';
  const [me] = await q('insert into room_people(room_id,name,color,role,status,token_hash) values($1,$2,$3,$4,$5,$6) returning id, name, color, role, status', [room.id, name, COLORS[c % COLORS.length], 'guest', status, sha(token)]);
  await emit(room.id, 'person', { p: { ...me, mic: false, cam: false, sharing: false, hand: null, online: true } });
  if (status === 'waiting') { const hosts = await q("select id from room_people where room_id=$1 and role='host' and status='in'", [room.id]); for (const h of hosts) await sendTo(room.id, h.id, me.id, 'knock', { name }); }
  return json({ roomId: room.id, pid: me.id, token, status, title: room.title });
});

/** Τι λέει ο σύνδεσμος (για την οθόνη εισόδου): τίτλος και οικοδεσπότης, τίποτα άλλο. */
export const GET = rroute(async (req) => {
  const ip = clientIp(req), key = `roomjoin:${ip}`;
  if (await tooMany(key, 10, 15)) return json({ error: 'Πολλές λάθος προσπάθειες. Περίμενε 15 λεπτά.' }, 429);
  const code = new URL(req.url).searchParams.get('link') || '';
  if (!linkOk(code)) { await recordFail(key); return json({ error: 'Ο σύνδεσμος δεν είναι σωστός.' }, 400); }
  const [room] = await q("select id, title, host_name, locked, waiting, code_expires from rooms where code=$1 and status='open'", [code]);
  if (!room || new Date(room.code_expires) < new Date()) { await recordFail(key); return json({ error: 'Ο σύνδεσμος δεν ισχύει πια: η αίθουσα έκλεισε ή ο οικοδεσπότης έφτιαξε νέο.', expired: true }, 404); }
  return json({ roomId: room.id, title: room.title, host: room.host_name, locked: room.locked, waiting: room.waiting });
});
