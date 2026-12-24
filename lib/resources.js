import { slugify } from './util';
import { cleanStory } from './wrapped.mjs';
import { cleanHtml, cleanText } from './sanitize';
import { normalizeGreek } from './games.mjs';
import { AVATARS } from './progress.mjs';
import { youtubeId } from './community.mjs';

const T = (v) => (v == null || v === '' ? '' : cleanText(v, 500));
const TN = (v) => (v == null || v === '' ? null : cleanText(v, 1000));
const L = (v) => cleanText(v, 20000);
const H = (v) => cleanHtml(v);
const I = (v) => (v === '' || v == null || isNaN(+v) ? null : Math.trunc(+v));
const I0 = (v) => (isNaN(+v) ? 0 : Math.trunc(+v));
const B = (v) => v === true || v === 'true' || v === 1;
const F = (v) => Math.min(1, Math.max(0, +v || 0));
const D = (v) => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };
const DD = (v) => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d.toISOString().slice(0, 10); };
const ST = (v) => (['draft', 'published', 'archived'].includes(v) ? v : 'draft');
const arr = (max, f = (x) => cleanText(x, 1000)) => (v) => (Array.isArray(v) ? v.slice(0, max).map(f) : []);
const LINKS = (v) => (Array.isArray(v) ? v.slice(0, 30).map((l) => ({ label: cleanText(l?.label, 200), url: cleanText(l?.url, 1000) })) : []);
const J = (v) => (v && typeof v === 'object' ? v : {});
const CFG = (v) => {
  const o = {}; if (!v || typeof v !== 'object') return o;
  for (const [k, x] of Object.entries(v).slice(0, 12)) {
    if (k === 'html') o[k] = cleanHtml(x);
    else if (k === 'images') o[k] = Array.isArray(x) ? x.slice(0, 40).map((i) => cleanText(i, 1000)) : [];
    else o[cleanText(k, 30)] = cleanText(x, 5000);
  } return o;
};
const HT = ['link', 'article', 'video', 'audio', 'gallery', 'text', 'game', 'custom'];

const MOODS = ['happy', 'wave', 'celebrate', 'reading', 'confused', 'phone', 'work', 'oops'];
const SCENES = (v) => (Array.isArray(v) ? v.slice(0, 60).map((s) => ({
  id: cleanText(s?.id, 30).replace(/[^a-zA-Z0-9_-]/g, ''), title: cleanText(s?.title, 120), text: cleanText(s?.text, 3000), mood: MOODS.includes(s?.mood) ? s.mood : 'happy',
  end: s?.end === true, endingTitle: cleanText(s?.endingTitle, 120),
  choices: Array.isArray(s?.choices) ? s.choices.slice(0, 5).map((c) => ({ label: cleanText(c?.label, 140), to: cleanText(c?.to, 30).replace(/[^a-zA-Z0-9_-]/g, '') })) : [],
})) : []);
// Μπλοκ οδηγού: το html περνάει από τον ίδιο καθαρισμό με τα άρθρα· οι διευθύνσεις εικόνων/κουμπιών μόνο https:// ή /… του site.
const TURL = (u) => { const x = cleanText(u, 1000).trim(); return /^(https:\/\/|\/(?!\/))/.test(x) ? x : ''; };
const BLOCKS = (v) => (Array.isArray(v) ? v.slice(0, 80).map((b) => {
  const kind = ['step', 'info', 'tip', 'warn', 'image', 'button'].includes(b?.kind) ? b.kind : 'step';
  const o = { kind, title: cleanText(b?.title, 200) };
  if (b?.html) o.html = cleanHtml(String(b.html).slice(0, 40000)); else if (b?.text) o.text = cleanText(b.text, 6000);
  if (b?.img) { o.img = TURL(b.img); o.caption = cleanText(b?.caption, 300); }
  if (kind === 'image') o.size = b?.size === 'wide' ? 'wide' : 'normal';
  if (kind === 'button') { o.label = cleanText(b?.label, 80); o.href = TURL(b?.href) || '/'; o.style = b?.style === 'ghost' ? 'ghost' : 'primary'; }
  return o;
}).filter((b) => b.kind !== 'image' || b.img) : []);
const WORD = (v) => normalizeGreek(v).replace(/[^Α-Ω]/g, '').slice(0, 14);
const NUMR = (a, b) => (v) => Math.min(b, Math.max(a, Math.trunc(+v) || 0));
const OPTS = (v) => (Array.isArray(v) ? v.slice(0, 4).map((x) => cleanText(x, 200).trim()) : []);
const jsonb = (c) => ({ c, json: true });
const col = (c) => ({ c });

export const RES = {
  articles: {
    table: 'articles', perm: 'content', publish: true, readAny: true, slug: true, titleCol: 'title', order: 't.created_at desc',
    select: `t.*, w.name as author_name, c.name as category_name from articles t
             left join authors w on w.id=t.author_id left join categories c on c.id=t.category_id`,
    cols: { title: col(T), subtitle: col(T), slug: col(T), content: col(H), cover_url: col(TN), author_id: col(I), category_id: col(I), tags: jsonb(arr(20, (x) => cleanText(x, 40))), featured: col(B), status: col(ST), publish_at: col(D), gallery: jsonb(arr(40)), videos: jsonb(arr(10)), links: jsonb(LINKS), seo_title: col(T), seo_desc: col(T), theme: col((v) => (v === 'wrapped' ? 'wrapped' : 'classic')), story: jsonb((v) => cleanStory(v)) },
    touch: true,
  },
  editions: {
    table: 'editions', perm: 'editions', publish: true, readAny: true, slug: true, titleCol: 'title', order: 't.pub_date desc nulls last, t.created_at desc',
    select: 't.* from editions t',
    cols: { title: col(T), slug: col(T), cover_url: col(TN), pub_date: col(DD), school_year: col(T), description: col(L), digital_pdf_url: col(TN), print_pdf_url: col(TN), digital_public: col(B), print_public: col(B), status: col(ST), featured: col(B) },
    touch: true,
  },
  writers: {
    table: 'authors', perm: 'writers', readAny: true, titleCol: 'name', order: 't.sort asc, t.id asc', select: 't.* from authors t',
    cols: { name: col(T), role: col(T), bio: col(L), photo_url: col(TN), sort: col(I0), visible: col(B) },
  },
  categories: {
    table: 'categories', perm: 'content', readAny: true, slug: true, titleCol: 'name', order: 't.sort asc, t.name asc', select: 't.* from categories t',
    cols: { name: col(T), slug: col(T), color: col(T), description: col(T), sort: col(I0) },
  },
  hotspots: {
    table: 'hotspots', perm: 'editions', titleCol: null, order: 't.page_no asc, t.id asc', select: 't.* from hotspots t', filter: ['edition_id'],
    cols: { edition_id: col(I), page_no: col(I0), x: col(F), y: col(F), w: col(F), h: col(F), type: col((v) => (HT.includes(v) ? v : 'link')), icon: col(T), label: col(T), config: jsonb(CFG) },
  },
  students: {
    table: 'students', titleCol: 'nickname', order: 't.created_at desc', noCreate: true, perm: 'students',
    select: 't.id, t.email, t.nickname, t.avatar, t.verified, t.disabled, t.xp, t.created_at, t.last_login from students t',
    cols: { disabled: col(B) },
  },
  subscribers: {
    table: 'subscribers', titleCol: 'email', order: 't.created_at desc', noCreate: true, perm: 'newsletter',
    select: 't.id, t.email, t.name, t.status, t.source, t.created_at, t.confirmed_at, t.unsub_at from subscribers t',
    cols: { name: col(T), status: col((v) => (['pending', 'active', 'unsubscribed'].includes(v) ? v : 'pending')) },
  },
  campaigns: {
    table: 'campaigns', titleCol: 'subject', order: 't.id desc', touch: true, perm: 'newsletter', editable: (r) => ['draft', 'scheduled'].includes(r.status), deletable: (r) => r.status !== 'sending', select: 't.* from campaigns t',
    cols: { subject: col(T), preheader: col(T), body_html: col(H), mascot_mood: col((v) => (MOODS.includes(v) ? v : 'wave')), mascot_text: col(T), cta_label: col(T), cta_url: col(T), include_articles: col(B), article_count: col(NUMR(0, 6)), theme_slug: col((v) => (v === 'christmas' ? 'christmas' : null)), header_image: col(T), activation_enabled: col(B), activation_label: col(T), activation_message: col(L), buttons: jsonb(LINKS), decor_snow: col(B), decor_candy: col(B), decor_garland: col(B) },
    validate: (d) => ('cta_url' in d && d.cta_url && !/^https?:\/\//.test(d.cta_url)) ? 'Ο σύνδεσμος του κουμπιού πρέπει να ξεκινά με https://' : null,
  },
  direct_emails: {
    table: 'direct_emails', titleCol: 'subject', order: 't.id desc', touch: true, perm: 'newsletter', editable: (r) => ['draft', 'failed'].includes(r.status), deletable: () => true,
    select: "t.*, t.subject as title, trim(t.to_name || ' ' || t.to_email) as name from direct_emails t",
    cols: { to_email: col((v) => cleanText(v, 200).trim().toLowerCase()), to_name: col(T), subject: col(T), preheader: col(T), body_html: col(H), mascot_mood: col((v) => (MOODS.includes(v) ? v : 'wave')), mascot_text: col(T), cta_label: col(T), cta_url: col(T), theme_slug: col((v) => (v === 'christmas' ? 'christmas' : null)), header_image: col(T), buttons: jsonb(LINKS), decor_snow: col(B), decor_candy: col(B), decor_garland: col(B), note: col(L), track_code: col((v) => String(v || '').replace(/\D/g, '').slice(0, 16)), track_advance: col(B) },
    validate: (d) => ('to_email' in d && d.to_email && !/^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/.test(d.to_email)) ? 'Το email του παραλήπτη δεν είναι έγκυρο.' : ('cta_url' in d && d.cta_url && !/^https?:\/\//.test(d.cta_url)) ? 'Ο σύνδεσμος του κουμπιού πρέπει να ξεκινά με https://' : null,
  },
  gift_tracks: {
    table: 'gift_tracks', titleCol: 'recipient', order: 't.id desc', touch: true, perm: 'community', select: "t.*, t.recipient || ' · ' || t.prize as title, t.code as name from gift_tracks t",
    cols: { code: col((v) => String(v || '').replace(/\D/g, '').slice(0, 16)), recipient: col((v) => cleanText(v, 60)), prize: col(T), step: col(NUMR(1, 5)), eta: col(D), public_note: col(T), note: col(L) },
    validate: (d) => ('code' in d && d.code.length < 8) ? 'Ο αριθμός παρακολούθησης χρειάζεται 8–16 ψηφία.' : null,
  },
  quiz: {
    table: 'quiz_questions', perm: 'content', titleCol: 'question', order: 't.id desc', select: 't.* from quiz_questions t',
    cols: { question: col(T), options: jsonb(OPTS), correct_no: col(NUMR(1, 4)), explanation: col(T), active: col(B) },
    validate: (d) => ('options' in d && (d.options.length !== 4 || d.options.some((x) => !x))) ? 'Χρειάζονται ακριβώς 4 απαντήσεις (μία ανά γραμμή).' : ('correct_no' in d && !(+d.correct_no >= 1 && +d.correct_no <= 4)) ? 'Η σωστή απάντηση πρέπει να είναι από 1 έως 4.' : null,
  },
  words: {
    table: 'words', perm: 'content', titleCol: 'word', order: 't.id desc', select: 't.* from words t',
    cols: { word: col(WORD), hint: col(T), active: col(B) },
    validate: (d) => ('word' in d && d.word.length < 3) ? 'Η λέξη πρέπει να έχει 3–14 ελληνικά γράμματα.' : null,
  },
  tutorials: {
    table: 'tutorials', perm: 'content', publish: true, slug: true, titleCol: 'title', order: 't.sort asc, t.id asc', touch: true, select: 't.* from tutorials t',
    cols: { title: col(T), slug: col(T), subtitle: col(T), icon: col((v) => cleanText(v, 16) || '📘'), intro: col(L), blocks: jsonb(BLOCKS), outro: col(L), status: col(ST), sort: col(I0) },
    validate: (d) => ('blocks' in d && !d.blocks.length ? 'Ο οδηγός χρειάζεται τουλάχιστον ένα μπλοκ (βήμα, ενότητα, συμβουλή).' : null),
  },
  adventures: {
    table: 'adventures', perm: 'content', publish: true, slug: true, titleCol: 'title', order: 't.sort asc, t.id asc', touch: true, select: 't.* from adventures t',
    cols: { title: col(T), slug: col(T), description: col(L), cover_url: col(TN), unlock_level: col(NUMR(0, 50)), xp_reward: col(NUMR(0, 500)), status: col(ST), sort: col(I0), scenes: jsonb(SCENES) },
    validate: (d) => {
      if (!('scenes' in d)) return null;
      const sc = d.scenes; if (!sc.length) return 'Χρειάζεται τουλάχιστον μία σκηνή.';
      const ids = new Set(sc.map((s) => s.id));
      if (ids.size !== sc.length || ids.has('')) return 'Κάθε σκηνή χρειάζεται μοναδικό κωδικό.';
      for (const s of sc) {
        if (!s.text) return `Η σκηνή «${s.title || s.id}» δεν έχει κείμενο.`;
        if (!s.end && !s.choices.length) return `Η σκηνή «${s.title || s.id}» χρειάζεται επιλογές ή πρέπει να είναι τέλος.`;
        for (const c of s.choices) if (!c.label || !ids.has(c.to)) return `Μια επιλογή της σκηνής «${s.title || s.id}» δεν οδηγεί σε υπαρκτή σκηνή.`;
      }
      return sc.some((s) => s.end) ? null : 'Χρειάζεται τουλάχιστον μία σκηνή-τέλος.';
    },
  },
  chat_servers: {
    table: 'chat_servers', perm: 'community', publish: true, slug: true, titleCol: 'name', order: 't.sort asc, t.id asc', touch: true,
    select: 't.*, (select count(*)::int from chat_members m where m.server_id=t.id) as members, (select count(*)::int from chat_channels c where c.server_id=t.id) as channels from chat_servers t',
    cols: { name: col(T), slug: col(T), description: col(L), icon: col((v) => [...String(v || '')].slice(0, 2).join('')), color: col((v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#2C5E4A')), rules: col(L), status: col(ST), publish_at: col(D), sort: col(I0) },
  },
  chat_channels: {
    table: 'chat_channels', perm: 'community', titleCol: 'name', order: 't.server_id, t.sort asc, t.id asc', touch: true,
    select: 't.*, s.name as server_name from chat_channels t left join chat_servers s on s.id=t.server_id',
    cols: { server_id: col(I), name: col((v) => String(v || '').toLowerCase().trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 40) || 'κανάλι'), topic: col(T), readonly: col((v) => v === true || v === 'true'), slowmode: col((v) => Math.min(600, Math.max(0, Math.trunc(+v) || 0))), sort: col(I0) },
    validate: (d) => ('server_id' in d && !d.server_id ? 'Διάλεξε server.' : null),
  },
  videos: {
    table: 'videos', perm: 'content', publish: true, slug: true, titleCol: 'title', order: 't.sort asc, t.created_at desc', touch: true,
    select: 't.*, a.title as article_title from videos t left join articles a on a.id=t.article_id',
    cols: { title: col(T), slug: col(T), description: col(L), youtube_id: col(youtubeId), article_id: col(I), status: col(ST), publish_at: col(D), sort: col(I0) },
    validate: (d) => ('youtube_id' in d && !d.youtube_id ? 'Βάλε έναν σωστό σύνδεσμο YouTube (π.χ. https://youtu.be/…).' : null),
  },
  media: {
    table: 'media', perm: 'uploads', readAny: true, titleCol: 'name', order: 't.created_at desc', select: 't.* from media t',
    cols: { url: col(T), name: col(T), mime: col(T), size: col(I0), alt: col(T) },
  },
};
