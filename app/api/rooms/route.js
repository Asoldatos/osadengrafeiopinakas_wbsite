import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { getStudent } from '@/lib/student';
import { getAdmin, tooMany, recordFail, clientIp } from '@/lib/auth';
import { rroute, freshCode, newToken, sha, cleanName, checkName, roomSettings, COLORS, DOC_TEMPLATE } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Δημιουργία αίθουσας: μόνο συνδεδεμένοι (μέλη της σύνταξης, ή μαθητές αν το επιτρέπουν οι ρυθμίσεις).
 *  Οι υπόλοιποι μπαίνουν ΜΟΝΟ με τον προσωρινό σύνδεσμο πρόσκλησης, χωρίς λογαριασμό. */
export const POST = rroute(async (req) => {
  const cfg = await roomSettings();
  if (!cfg.enabled) return json({ error: 'Οι αίθουσες είναι προσωρινά απενεργοποιημένες.' }, 403);
  const [staff, st] = await Promise.all([getAdmin().catch(() => null), getStudent().catch(() => null)]);
  if (!staff && !(st && cfg.studentsCreate)) return json({ error: st ? 'Μόνο η σύνταξη μπορεί να δημιουργεί αίθουσες.' : 'Συνδέσου για να δημιουργήσεις αίθουσα.', login: !st }, 401);
  const key = `roommk:${staff ? 'a' + (staff.user_id || staff.id) : 's' + st.id}`;
  if (await tooMany(key, 6, 60)) return json({ error: 'Δημιούργησες πολλές αίθουσες πρόσφατα. Δοκίμασε σε λίγο.' }, 429);
  const b = await body(req);
  const title = cleanName(b.title).slice(0, 60) || 'Συνάντηση';
  checkName(title.length >= 2 ? title : 'ok');
  const hostName = cleanName(b.name) || cleanName(staff ? (staff.name || staff.username) : st.nickname) || 'Οικοδεσπότης';
  checkName(hostName);
  const code = await freshCode(), token = newToken();
  const [room] = await q(`insert into rooms(code,title,host_kind,host_ref,host_name,waiting,max_people,code_expires) values($1,$2,$3,$4,$5,$6,$7, now() + ($8 || ' hours')::interval) returning id, code, title`,
    [code, title, staff ? 'staff' : 'student', staff ? (staff.user_id || staff.id) : st.id, hostName, b.waiting !== false, cfg.maxPeople, String(cfg.codeHours)]);
  const [me] = await q("insert into room_people(room_id,name,color,role,status,token_hash) values($1,$2,$3,'host','in',$4) returning id", [room.id, hostName, COLORS[0], sha(token)]);
  // ένα κοινό άρθρο (για την εφημερίδα) + σημειώσεις της συνάντησης
  await q("insert into room_docs(room_id,title,body,sort,kind) values($1,$2,'',0,'article'),($1,'Σημειώσεις',$3,1,'notes')", [room.id, title, DOC_TEMPLATE(title)]);
  await recordFail(key); // μετράει για το όριο δημιουργίας
  void clientIp;
  return json({ room, token, pid: me.id });
});
