import { q, logActivity } from '@/lib/db';
import { route, json, body, need } from '@/lib/guard';
import { can, uid } from '@/lib/perms.mjs';
import { getSite } from '@/lib/data';
import { sendMail, baseUrl, mailConfigured } from '@/lib/mail.mjs';
import { directEmail } from '@/lib/emails.mjs';
import { validEmail } from '@/lib/students.mjs';
import { getTheme } from '@/lib/themeServer';

export const maxDuration = 30;
async function load(id) {
  const m = (await q('select * from direct_emails where id=$1', [+id || 0]))[0];
  if (!m) throw json({ error: 'Δεν βρέθηκε το μήνυμα.' }, 404);
  return m;
}
async function render(m, over = {}) {
  const site = await getSite(), theme = m.theme_slug ? await getTheme(m.theme_slug) : null;
  return { site, mail: directEmail({ msg: { ...m, ...over }, siteName: site.name, base: baseUrl(), theme }) };
}
const like = (s) => '%' + String(s).replace(/[\\%_]/g, (x) => '\\' + x) + '%';

/** Αναζήτηση παραλήπτη: μόνο στις πηγές που επιτρέπουν τα δικαιώματα του διαχειριστή (έλεγχος στον διακομιστή). */
export const GET = route(async (req, { params }, user) => {
  const url = new URL(req.url);
  if (params.action === 'history') {
    const e = String(url.searchParams.get('email') || '').trim().toLowerCase();
    return json(await q("select id, subject, status, sent_at, sent_by_name, created_at from direct_emails where lower(to_email)=$1 order by id desc limit 50", [e]));
  }
  if (params.action !== 'search') return json({ error: 'Άγνωστη ενέργεια.' }, 404);
  const s = String(url.searchParams.get('q') || '').trim();
  if (s.length < 2) return json([]);
  const p = [like(s)], out = [];
  out.push(...(await q("select name, email, 'Συνδρομητής' as source from subscribers where (email ilike $1 or name ilike $1) and status<>'unsubscribed' order by id desc limit 8", p)));
  if (can(user, 'community')) {
    out.push(...(await q("select winner_name as name, winner_email as email, 'Νικητής: ' || g.title as source from giveaway_claims c join giveaways g on g.id=c.giveaway_id where not c.test and (winner_email ilike $1 or winner_name ilike $1) order by c.id desc limit 8", p)));
    out.push(...(await q("select e.name, e.email, 'Συμμετοχή: ' || g.title as source from giveaway_entries e join giveaways g on g.id=e.giveaway_id where not e.test and (e.email ilike $1 or e.name ilike $1) order by e.id desc limit 8", p)));
  }
  if (can(user, 'students')) out.push(...(await q("select nickname as name, email, 'Λογαριασμός μαθητή' as source from students where not disabled and (email ilike $1 or nickname ilike $1) order by id desc limit 8", p)));
  const seen = new Set();
  return json(out.filter((r) => { const k = `${String(r.email).toLowerCase()}|${r.source}`; if (!r.email || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 20));
}, { perm: 'newsletter' });

export const POST = route(async (req, { params }, user) => {
  need(user, 'newsletter');
  const b = await body(req), a = params.action;
  if (a === 'preview') { const m = await load(b.id); return json({ html: (await render(m)).mail.html }); }
  if (a === 'duplicate') {
    const m = await load(b.id);
    const r = await q(`insert into direct_emails(to_email, to_name, subject, preheader, body_html, theme_slug, header_image, mascot_mood, mascot_text, cta_label, cta_url, buttons, decor_snow, decor_candy, decor_garland, note)
      select '', '', subject, preheader, body_html, theme_slug, header_image, mascot_mood, mascot_text, cta_label, cta_url, buttons, decor_snow, decor_candy, decor_garland, note from direct_emails where id=$1 returning id`, [m.id]);
    await logActivity(user, 'Αντιγραφή προσωπικού email', m.subject);
    return json({ id: r[0].id });
  }
  if (a === 'test') {
    const to = String(b.to || '').trim().toLowerCase();
    if (!validEmail(to)) return json({ error: 'Συμπλήρωσε ένα έγκυρο email για τη δοκιμή.' }, 400);
    const { site, mail } = await render(await load(b.id));
    await sendMail({ to, ...mail, subject: `[ΔΟΚΙΜΗ] ${mail.subject}`, fromName: site.name });
    await logActivity(user, 'Δοκιμή προσωπικού email', `${mail.subject} → ${to}`);
    return json({ ok: true });
  }
  if (a !== 'send') return json({ error: 'Άγνωστη ενέργεια.' }, 404);
  need(user, 'newsletter_send');                                   // η πραγματική αποστολή: ξεχωριστό δικαίωμα
  if (!mailConfigured()) return json({ error: 'Δεν έχει ρυθμιστεί η αποστολή email.' }, 500);
  const m0 = await load(b.id);
  if (!validEmail(String(m0.to_email || ''))) return json({ error: 'Συμπλήρωσε έγκυρο email παραλήπτη και αποθήκευσε.' }, 400);
  if (!String(m0.subject || '').trim()) return json({ error: 'Λείπει το θέμα.' }, 400);
  // «κλείδωμα»: μόνο ένα αίτημα μπορεί να περάσει από πρόχειρο/αποτυχημένο σε αποστολή → ποτέ διπλή αποστολή
  const m = (await q("update direct_emails set status='sending', updated_at=now() where id=$1 and status in ('draft','failed') returning *", [m0.id]))[0];
  if (!m) return json({ error: m0.status === 'sent' ? 'Αυτό το μήνυμα έχει ήδη σταλεί.' : 'Το μήνυμα αποστέλλεται ήδη.' }, 409);
  try {
    const { site, mail } = await render(m);
    await sendMail({ to: m.to_email, ...mail, fromName: site.name });
  } catch (e) {
    await q("update direct_emails set status='failed', error=$2, updated_at=now() where id=$1", [m.id, String(e.message).slice(0, 300)]);
    return json({ error: 'Η αποστολή απέτυχε: ' + String(e.message).slice(0, 200) }, 502);
  }
  // Το email ΕΧΕΙ φύγει: από εδώ και πέρα ένα σφάλμα καταγραφής δεν πρέπει ποτέ να το δείξει ως «απέτυχε» (κίνδυνος διπλής αποστολής).
  const by = Number.isInteger(+uid(user)) ? +uid(user) : null;
  await q("update direct_emails set status='sent', sent_at=now(), sent_by=$2, sent_by_name=$3, error='', updated_at=now() where id=$1", [m.id, by, user.name || user.email || ''])
    .catch(() => q("update direct_emails set status='sent', sent_at=now(), error='', updated_at=now() where id=$1", [m.id]));
  if (m.track_code && m.track_advance) await q('update gift_tracks set step=greatest(step, 4), updated_at=now() where code=$1', [m.track_code]).catch(() => {});
  await logActivity(user, 'Αποστολή προσωπικού email', `${m.subject} → ${m.to_email}`).catch(() => {});
  return json({ ok: true });
});
