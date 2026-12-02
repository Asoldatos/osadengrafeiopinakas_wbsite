import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { rroute, roomAuth, emit, sendTo, pub, freshCode, roomSettings } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
const P = "select id, name, color, role, status, mic, cam, sharing, hand_at, true as online from room_people";
/** Έλεγχοι οικοδεσπότη. Όλα ελέγχονται εδώ, στον διακομιστή (όχι απλώς κρύβοντας κουμπιά). */
export const POST = rroute(async (req, { params }) => {
  const id = +params.id, me = await roomAuth(req, id, { hostOnly: true }), b = await body(req);
  const target = async () => { const [t] = await q(`${P} where id=$1 and room_id=$2`, [+b.pid, id]); if (!t) throw json({ error: 'Ο συμμετέχων δεν βρέθηκε.' }, 404); if (t.id === me.id) throw json({ error: 'Δεν γίνεται στον εαυτό σου.' }, 400); return t; };
  const roomOut = async () => { const [r] = await q('select id, title, code, code_expires as "codeExpires", locked, waiting, max_people as max from rooms where id=$1', [id]); await emit(id, 'room', { r }); return r; };
  switch (b.type) {
    case 'admit': case 'deny': {
      const t = await target(); const st = b.type === 'admit' ? 'in' : 'denied';
      const [p] = await q(`update room_people set status=$2 where id=$1 and status='waiting' returning id, name, color, role, status, mic, cam, sharing, hand_at, true as online`, [t.id, st]);
      if (p) { await emit(id, 'person', { p: pub(p) }); await sendTo(id, t.id, me.id, 'status', { status: st }); }
      return json({ ok: true });
    }
    case 'admit_all': {
      const ps = await q(`update room_people set status='in' where room_id=$1 and status='waiting' returning id, name, color, role, status, mic, cam, sharing, hand_at, true as online`, [id]);
      for (const p of ps) { await emit(id, 'person', { p: pub(p) }); await sendTo(id, p.id, me.id, 'status', { status: 'in' }); }
      return json({ ok: true, n: ps.length });
    }
    case 'kick': { const t = await target(); await q("update room_people set status='kicked', mic=false, cam=false, sharing=false, hand_at=null where id=$1", [t.id]); await sendTo(id, t.id, me.id, 'status', { status: 'kicked' }); await emit(id, 'left', { pid: t.id, kicked: true }); return json({ ok: true }); }
    case 'mute': case 'cam_off': case 'stop_share': { const t = await target(); await sendTo(id, t.id, me.id, 'cmd', { do: b.type }); return json({ ok: true }); }
    case 'mute_all': { const ps = await q("select id from room_people where room_id=$1 and status='in' and mic and id<>$2", [id, me.id]); for (const p of ps) await sendTo(id, p.id, me.id, 'cmd', { do: 'mute' }); return json({ ok: true, n: ps.length }); }
    case 'lower_hand': { const t = await target(); const [p] = await q(`update room_people set hand_at=null where id=$1 returning id, name, color, role, status, mic, cam, sharing, hand_at, true as online`, [t.id]); await emit(id, 'person', { p: pub(p) }); return json({ ok: true }); }
    case 'lower_all': { const ps = await q(`update room_people set hand_at=null where room_id=$1 and hand_at is not null returning id, name, color, role, status, mic, cam, sharing, hand_at, true as online`, [id]); for (const p of ps) await emit(id, 'person', { p: pub(p) }); return json({ ok: true }); }
    case 'make_host': { const t = await target(); if (t.status !== 'in') return json({ error: 'Πρέπει να είναι μέσα στην αίθουσα.' }, 400);
      const [p] = await q(`update room_people set role='host' where id=$1 returning id, name, color, role, status, mic, cam, sharing, hand_at, true as online`, [t.id]); await emit(id, 'person', { p: pub(p) }); return json({ ok: true }); }
    case 'lock': await q('update rooms set locked=$2 where id=$1', [id, !!b.on]); return json({ r: await roomOut() });
    case 'waiting': await q('update rooms set waiting=$2 where id=$1', [id, !!b.on]); return json({ r: await roomOut() });
    case 'title': { const t = String(b.title || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (t.length < 2) return json({ error: 'Δώσε τίτλο.' }, 400); await q('update rooms set title=$2 where id=$1', [id, t]); return json({ r: await roomOut() }); }
    case 'new_code': { const cfg = await roomSettings(); const code = await freshCode(); await q("update rooms set code=$2, code_expires=now() + ($3 || ' hours')::interval where id=$1", [id, code, String(cfg.codeHours)]); return json({ r: await roomOut() }); }
    case 'end': {
      await q("update rooms set status='ended', ended_at=now(), code=null where id=$1", [id]);
      await q("update room_people set mic=false, cam=false, sharing=false, hand_at=null where room_id=$1", [id]);
      await emit(id, 'ended', { by: me.name }); return json({ ok: true });
    }
    default: return json({ error: 'Άγνωστη ενέργεια.' }, 400);
  }
});
