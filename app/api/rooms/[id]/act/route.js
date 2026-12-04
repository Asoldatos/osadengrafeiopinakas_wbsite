import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { moderate } from '@/lib/community.mjs';
import { rroute, roomAuth, emit, sendTo, pub, REACTIONS, cleanName, DOC_COLS } from '@/lib/rooms';
import { mdToHtml } from '@/lib/md.mjs';
import { cleanHtml } from '@/lib/sanitize';
import { slugify } from '@/lib/util';

export const dynamic = 'force-dynamic';
const SIG = new Set(['offer', 'answer', 'ice', 'hello', 'bye']);
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n);
const personOut = async (pid) => pub((await q("select id, name, color, role, status, mic, cam, sharing, hand_at, true as online from room_people where id=$1", [pid]))[0]);

/** Όλες οι ενέργειες ενός συμμετέχοντα: συνομιλία, χέρι, μικρόφωνο/κάμερα, αντιδράσεις, σήματα κλήσης, κέρσορας, εργασίες, έγγραφα. */
export const POST = rroute(async (req, { params }) => {
  const id = +params.id, b = await body(req);
  const me = await roomAuth(req, id, { allowWaiting: b.type === 'leave' });
  switch (b.type) {
    case 'chat': {
      const text = clip(b.body, 1000).trim(); if (!text) return json({ error: 'Κενό μήνυμα.' }, 400);
      const [{ n }] = await q("select count(*)::int n from room_msgs where pid=$1 and created_at > now() - interval '15 seconds'", [me.id]);
      if (n >= 12) return json({ error: 'Πολύ γρήγορα! Περίμενε λίγο.' }, 429);
      const mod = moderate(text, { level: 'aggressive', soft: 'block' }); if (mod.error) return json({ error: mod.error }, 400);
      const [m] = await q('insert into room_msgs(room_id,pid,name,body) values($1,$2,$3,$4) returning id, created_at as at', [id, me.id, me.name, text]);
      const msg = { id: Number(m.id), pid: me.id, name: me.name, color: me.color, body: text, at: m.at };
      await emit(id, 'chat', { m: msg }); return json({ m: msg });
    }
    case 'hand': await q('update room_people set hand_at=$2 where id=$1', [me.id, b.up ? new Date() : null]); break;
    case 'media': await q('update room_people set mic=$2, cam=$3, sharing=$4 where id=$1', [me.id, !!b.mic, !!b.cam, !!b.sharing]); break;
    case 'react': if (!REACTIONS.includes(b.e)) return json({ error: 'Άγνωστη αντίδραση.' }, 400); await emit(id, 'react', { pid: me.id, e: b.e }); return json({ ok: true });
    case 'signal': {
      if (!SIG.has(b.kind)) return json({ error: 'kind' }, 400);
      const to = +b.to, [t] = await q("select id from room_people where id=$1 and room_id=$2 and status='in'", [to, id]);
      if (!t || to === me.id) return json({ ok: false });
      if (JSON.stringify(b.data || {}).length > 60000) return json({ error: 'Πολύ μεγάλο σήμα.' }, 413);
      await sendTo(id, to, me.id, b.kind, b.data || {}); return json({ ok: true });
    }
    case 'cursor': await emit(id, 'cursor', { pid: me.id, doc: +b.doc, a: +b.a || 0, b: +b.b || 0, v: +b.v || 0 }, { store: false }); return json({ ok: true });
    case 'leave': await q("update room_people set status='left', mic=false, cam=false, sharing=false, hand_at=null where id=$1", [me.id]); await emit(id, 'left', { pid: me.id }); return json({ ok: true });
    /* ---------- εργασίες ---------- */
    case 'task_add': {
      const text = clip(b.text, 200).trim(); if (!text) return json({ error: 'Γράψε την εργασία.' }, 400);
      if (moderate(text, { level: 'aggressive', soft: 'block' }).error) return json({ error: 'Μη αποδεκτό κείμενο.' }, 400);
      const [{ c }] = await q('select count(*)::int c from room_tasks where room_id=$1', [id]); if (c >= 200) return json({ error: 'Πολλές εργασίες.' }, 400);
      const [t] = await q('insert into room_tasks(room_id,text,by_name,assignee,sort) values($1,$2,$3,$4,extract(epoch from now())) returning id, text, done, assignee, by_name, sort', [id, text, me.name, cleanName(b.assignee)]);
      await emit(id, 'task', { t, by: me.id }); return json({ t });
    }
    case 'task_update': {
      const [t] = await q(`update room_tasks set text=coalesce($3, text), done=coalesce($4, done), assignee=coalesce($5, assignee), updated_at=now() where id=$1 and room_id=$2 returning id, text, done, assignee, by_name, sort`,
        [+b.id, id, b.text != null ? clip(b.text, 200).trim() || null : null, typeof b.done === 'boolean' ? b.done : null, b.assignee != null ? cleanName(b.assignee) : null]);
      if (t) await emit(id, 'task', { t, by: me.id }); return json({ t });
    }
    case 'task_del': await q('delete from room_tasks where id=$1 and room_id=$2', [+b.id, id]); await emit(id, 'task_del', { id: +b.id, by: me.id }); return json({ ok: true });
    /* ---------- έγγραφα ---------- */
    case 'doc_new': {
      const kind = b.kind === 'notes' ? 'notes' : 'article', title = clip(b.title, 120).trim() || (kind === 'article' ? 'Νέο άρθρο' : 'Σημειώσεις');
      const [{ c }] = await q('select count(*)::int c from room_docs where room_id=$1', [id]); if (c >= 20) return json({ error: 'Έως 20 έγγραφα ανά αίθουσα.' }, 400);
      const [d] = await q(`insert into room_docs(room_id,title,sort,kind) values($1,$2,$3,$4) returning ${DOC_COLS}`, [id, title, c, kind]);
      await emit(id, 'doc', { d, by: me.id }); return json({ d });
    }
    case 'doc_meta': { // υπότιτλος / κατηγορία του κοινού άρθρου (τελευταία αλλαγή κερδίζει)
      const sub = b.subtitle != null ? clip(b.subtitle, 240) : null, cat = b.category !== undefined ? (+b.category || null) : undefined;
      const [d] = await q(`update room_docs set subtitle=coalesce($3, subtitle), category_id=case when $4::boolean then $5::int else category_id end where id=$1 and room_id=$2 returning id, subtitle, category_id`,
        [+b.doc, id, sub, cat !== undefined, cat ?? null]);
      if (d) await emit(id, 'doc_meta', { id: d.id, subtitle: d.subtitle, category_id: d.category_id, by: me.id }); return json({ ok: true });
    }
    case 'doc_submit': { // αποστολή του κοινού άρθρου στη σύνταξη ως ΠΡΟΧΕΙΡΟ (δεν δημοσιεύεται μόνο του)
      if (me.role !== 'host') return json({ error: 'Μόνο ο οικοδεσπότης στέλνει το άρθρο στη σύνταξη.' }, 403);
      const [d] = await q('select * from room_docs where id=$1 and room_id=$2', [+b.doc, id]); if (!d) return json({ error: 'Δεν βρέθηκε.' }, 404);
      if (d.title.trim().length < 3 || d.body.trim().length < 40) return json({ error: 'Γράψτε πρώτα τίτλο και λίγο κείμενο (τουλάχιστον μια παράγραφο).' }, 400);
      if (moderate(`${d.title}\n${d.subtitle}\n${d.body}`, { level: 'aggressive', soft: 'block' }).error) return json({ error: 'Το κείμενο έχει λέξεις που δεν επιτρέπονται.' }, 400);
      const html = cleanHtml(mdToHtml(d.body)), authors = (await q("select name from room_people where room_id=$1 and status in ('in','left') order by joined_at", [id])).map((p) => p.name);
      const note = `<p><em>Γράφτηκε ομαδικά στην αίθουσα «${me.room_title.replace(/[<>&"]/g, '')}» από: ${authors.join(', ').replace(/[<>&"]/g, '')}.</em></p>`;
      let art = null;
      if (d.article_id) [art] = await q("update articles set title=$2, subtitle=$3, content=$4, category_id=coalesce($5, category_id), updated_at=now() where id=$1 and status='draft' returning id", [d.article_id, d.title, d.subtitle, html + note, d.category_id]);
      if (!art) [art] = await q("insert into articles(slug,title,subtitle,content,category_id,status,tags) values($1,$2,$3,$4,$5,'draft',$6) returning id",
        [`${slugify(d.title) || 'arthro'}-${Date.now().toString(36)}`, d.title, d.subtitle, html + note, d.category_id, JSON.stringify(['ομαδικό άρθρο'])]);
      const [u] = await q('update room_docs set article_id=$2, sent_at=now() where id=$1 returning id, article_id, sent_at', [d.id, art.id]);
      await emit(id, 'doc_meta', { id: d.id, article_id: u.article_id, sent_at: u.sent_at, by: me.id }); return json({ ok: true, article: art.id });
    }
    case 'doc_rename': {
      const title = clip(b.title, 120).trim(); if (!title) return json({ error: 'Δώσε τίτλο.' }, 400);
      const [d] = await q('update room_docs set title=$3 where id=$1 and room_id=$2 returning id, title', [+b.doc, id, title]);
      if (d) await emit(id, 'doc_title', { id: d.id, title: d.title }); return json({ ok: true });
    }
    case 'doc_del': {
      if (me.role !== 'host') return json({ error: 'Μόνο ο οικοδεσπότης διαγράφει έγγραφα.' }, 403);
      const [{ c }] = await q('select count(*)::int c from room_docs where room_id=$1', [id]); if (c <= 1) return json({ error: 'Πρέπει να μείνει τουλάχιστον ένα έγγραφο.' }, 400);
      await q('delete from room_docs where id=$1 and room_id=$2', [+b.doc, id]); await emit(id, 'doc_del', { id: +b.doc }); return json({ ok: true });
    }
    default: return json({ error: 'Άγνωστη ενέργεια.' }, 400);
  }
  const p = await personOut(me.id); await emit(id, 'person', { p }); return json({ p });
});
