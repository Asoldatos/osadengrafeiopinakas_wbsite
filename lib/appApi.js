/* =====================================================================================
   API για τις εφαρμογές κινητού (Android/iOS) — μόνο ΑΝΑΓΝΩΣΗ δημόσιου περιεχομένου.
   Διαδρομές: /api/app/v1/...   (σταθερή μορφή· αλλαγές που σπάνε → /v2)

   - Κάθε απάντηση είναι JSON. Σφάλμα: { error: "<μήνυμα στα ελληνικά>", code: "<κωδικός>" }.
   - Όλες οι διευθύνσεις εικόνων/αρχείων είναι ΑΠΟΛΥΤΕΣ (https://…).
   - Λειτουργία συντήρησης: οι διαδρομές περιεχομένου απαντούν 503 { code:"maintenance", maintenance:{…} }
     σε όλους εκτός από συνδεδεμένους διαχειριστές (ίδιος κανόνας με τον ιστότοπο).
   - Ενέργειες (σύνδεση, likes, σχόλια, newsletter, διαγωνισμός, πίνακας σύνταξης) ΔΕΝ είναι εδώ:
     η εφαρμογή καλεί τα ίδια API με τον ιστότοπο, με cookies όπως ένας browser, ώστε να ισχύουν
     ακριβώς οι ίδιοι έλεγχοι ασφαλείας (κωδικοί, 2FA, δικαιώματα, όρια προσπαθειών).
   ===================================================================================== */
import { NextResponse } from 'next/server';
import { q } from './db';
import { getSite, getArticles, getArticle, getRelated, getAdjacent, getEditions, getEdition, getHotspots, getWriters, getCategories, getPage, getVideos, getVideo } from './data';
import { getAdmin } from './auth';
import { siteUrl } from './siteurl.mjs';
import { htmlToBlocks, readingMinutes, absUrl } from './appBlocks.mjs';
import { cleanStory } from './wrapped.mjs';
import { getPromo } from './giveawayPromo';
import { getAds } from './adsServer';
import { privacySections } from './privacyAds.mjs';
import { getStudent } from './student';
import { GAMES, BADGES, AVATARS, levelFor } from './progress.mjs';
import { publishedTutorials, getTutorial } from './tutorialsData';
import { blockHtml, tutorialVars, safeHref as tutHref } from './tutorials.mjs';
import { getAvailableTheme } from './themeServer';

export const API_VERSION = 1;
const BASE = () => siteUrl();
const abs = (u) => absUrl(u, BASE());
const iso = (d) => { if (!d) return null; const x = new Date(d); return isNaN(x) ? null : x.toISOString(); };
const arr = (v) => (Array.isArray(v) ? v : []);
const ytId = (v) => { const s = String(v || ''); const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : /^[A-Za-z0-9_-]{11}$/.test(s) ? s : null; };

export function appJson(data, { status = 200, cache = 60 } = {}) {
  const res = NextResponse.json(data, { status });
  res.headers.set('Cache-Control', cache > 0 && status === 200 ? `public, s-maxage=${cache}, stale-while-revalidate=${cache * 5}` : 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex');
  res.headers.set('X-Osaden-Api', String(API_VERSION));
  return res;
}
export const appError = (message, code, status) => appJson({ error: message, code }, { status, cache: 0 });

/** Η συντήρηση ισχύει όπως στον ιστότοπο: μόνο οι συνδεδεμένοι διαχειριστές βλέπουν περιεχόμενο. */
async function maintenanceGate() {
  const m = (await getSite()).maintenance || {};
  if (!m.enabled) return null;
  if (await getAdmin()) return null;
  return appJson({ error: m.title || 'Επιστρέφουμε σύντομα', code: 'maintenance', maintenance: { title: m.title || '', message: m.message || '', eta: m.eta || '', image: abs(m.imageUrl) } }, { status: 503, cache: 0 });
}
/** Περιτύλιγμα για τις διαδρομές του API: συντήρηση, σφάλματα, cache (όχι cache όσο ισχύει συντήρηση). */
export function appRoute(fn, { maintenance = true, cache = 60 } = {}) {
  return async (req, ctx) => {
    try {
      const site = await getSite();
      if (maintenance) { const gate = await maintenanceGate(); if (gate) return gate; }
      const out = await fn(req, ctx, new URL(req.url).searchParams);
      if (out instanceof Response) return out;
      return appJson(out, { cache: site.maintenance?.enabled ? 0 : cache });
    } catch (e) {
      if (e instanceof Response) return e;
      console.error('app api', e);
      return appError('Κάτι πήγε στραβά. Δοκίμασε ξανά.', 'server_error', 500);
    }
  };
}
export const intParam = (sp, k, d, min, max) => { const n = Math.trunc(Number(sp.get(k))); return Number.isFinite(n) && sp.get(k) !== null ? Math.min(max, Math.max(min, n)) : d; };
export const strParam = (sp, k, max = 80) => (sp.get(k) || '').trim().slice(0, max);

/* ---------------- μορφές δεδομένων ---------------- */
export const category = (c) => (c ? { id: c.id ?? null, slug: c.slug ?? c.category_slug ?? null, name: c.name ?? c.category_name ?? '', color: c.color ?? c.category_color ?? null } : null);
export function articleCard(a) {
  return {
    id: a.id, slug: a.slug, title: a.title, subtitle: a.subtitle || '', cover: abs(a.cover_url), date: iso(a.date),
    featured: !!a.featured, tags: arr(a.tags), author: a.author_name ? { name: a.author_name } : null,
    category: a.category_name ? { slug: a.category_slug, name: a.category_name, color: a.category_color || null } : null,
    stats: { views: a.view_count || 0, likes: a.like_count || 0, comments: a.comment_count || 0 },
    url: `${BASE()}/articles/${a.slug}`,
  };
}
function storyOut(story) {
  const s = cleanStory(story || {});
  // διευθύνσεις μουσικής/εικόνων → απόλυτες
  const fix = (o) => { if (!o || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(fix); const r = {}; for (const [k, v] of Object.entries(o)) r[k] = typeof v === 'string' && /^(url|src|image|img|music|audio|photo|cover)$/i.test(k) ? abs(v) || v : fix(v); return r; };
  return fix(s);
}
export function articleFull(a, { related = [], adjacent = {} } = {}) {
  const blocks = htmlToBlocks(a.content || '', { base: BASE() });
  return {
    ...articleCard(a),
    author: a.author_name ? { name: a.author_name, role: a.author_role || '', photo: abs(a.author_photo), bio: a.author_bio || '' } : null,
    updated: iso(a.updated_at), reading_minutes: readingMinutes(blocks),
    blocks, html: a.content || '',
    gallery: arr(a.gallery).map(abs).filter(Boolean),
    videos: arr(a.videos).map(ytId).filter(Boolean).map((id) => ({ youtube: id, url: `https://www.youtube.com/watch?v=${id}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` })),
    links: arr(a.links).filter((l) => l && l.url).map((l) => ({ label: l.label || l.url, url: absUrl(l.url, BASE()) || null })).filter((l) => l.url),
    theme: a.theme === 'wrapped' ? 'wrapped' : 'classic',
    story: a.theme === 'wrapped' ? storyOut(a.story) : null,
    related: related.map(articleCard),
    prev: adjacent.prev ? { slug: adjacent.prev.slug, title: adjacent.prev.title } : null,
    next: adjacent.next ? { slug: adjacent.next.slug, title: adjacent.next.title } : null,
  };
}
/** full: false, ή { accounts } (ρυθμίσεις λογαριασμών του site) για την πλήρη μορφή. */
export function edition(e, full = false) {
  const o = {
    id: e.id, slug: e.slug, title: e.title, cover: abs(e.cover_url), date: e.pub_date ? String(e.pub_date).slice(0, 10) : null,
    school_year: e.school_year || '', archived: e.status === 'archived', featured: !!e.featured,
    url: `${BASE()}/editions/${e.slug}`,
  };
  if (full) {
    o.description = e.description || '';
    // ΠΟΤΕ η απευθείας διεύθυνση του αρχείου: μόνο μέσω /api/pdf/…, που ελέγχει λογαριασμό/δικαιώματα όπως στον ιστότοπο
    const acc = full.accounts || {};
    o.pdf = {
      digital: e.digital_public && e.digital_pdf_url ? { url: `${BASE()}/api/pdf/digital/${e.slug}`, requires_account: acc.requireForReading === true } : null,
      print: e.print_public && e.print_pdf_url ? { url: `${BASE()}/api/pdf/print/${e.slug}?download=1`, requires_account: acc.printRequiresAccount !== false, requires_email_code: acc.printRequiresAccount !== false } : null,
    };
  }
  return o;
}
const video = (v) => ({ id: v.id, slug: v.slug, title: v.title, description: v.description || '', youtube: v.youtube_id, thumb: v.youtube_id ? `https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg` : null, date: iso(v.date), article: v.article_slug ? { slug: v.article_slug, title: v.article_title } : null, url: `${BASE()}/videos/${v.slug}` });
const writer = (w) => ({ id: w.id, name: w.name, role: w.role || '', bio: w.bio || '', photo: abs(w.photo_url) });

/* ---------------- δεδομένα ---------------- */
export async function appConfig() {
  const site = await getSite();
  let app = {};
  try { app = (await q("select value from settings where key='app'"))[0]?.value || {}; } catch {}
  const n = (x, d) => (Number.isFinite(+x) && +x > 0 ? Math.trunc(+x) : d);
  const m = site.maintenance || {};
  return {
    api: API_VERSION, site_url: BASE(),
    name: site.name, tagline: site.tagline || '', description: site.description || '',
    logo: abs(site.logoUrl), logo_bg: abs(site.logoBgUrl), icon: abs(site.faviconUrl), og_image: abs(site.ogImage),
    colors: site.colors || {},
    announcement: site.announcement && site.announcement.enabled !== false && site.announcement.text ? { text: site.announcement.text, link: absUrl(site.announcement.link || site.announcement.href, BASE()) || null } : null,
    mascot: { enabled: site.mascot?.enabled !== false, messages: site.mascot?.messages || {} },
    newsletter: { enabled: site.newsletter?.enabled !== false, title: site.newsletter?.title || '', text: site.newsletter?.text || '', button: site.newsletter?.button || '' },
    accounts: { enabled: site.accounts?.enabled !== false },
    footer: {
      about: site.footer?.about || '', copyright: site.footer?.copyright || '',
      contact: site.footer?.contact || {}, social: arr(site.footer?.social).map((s) => ({ ...s, url: absUrl(s.url || s.href, BASE()) || null })).filter((s) => s.url),
    },
    links: { privacy: `${BASE()}/privacy`, contact: `${BASE()}/contact`, register: `${BASE()}/account/register`, forgot: `${BASE()}/account/forgot`, panel: `${BASE()}/editor-panel` },
    maintenance: { enabled: !!m.enabled, title: m.title || '', message: m.message || '', eta: m.eta || '', image: abs(m.imageUrl) },
    app: {
      // το «ΟΔΓΠ Chat» έχει δικά του στοιχεία έκδοσης· αν δεν έχουν οριστεί, ακολουθεί το reader
      min_version: { reader: n(app.min_version?.reader, 1), panel: n(app.min_version?.panel, 1), chat: n(app.min_version?.chat, n(app.min_version?.reader, 1)) },
      latest_version: { reader: n(app.latest_version?.reader, 1), panel: n(app.latest_version?.panel, 1), chat: n(app.latest_version?.chat, n(app.latest_version?.reader, 1)) },
      message: typeof app.message === 'string' ? app.message.slice(0, 500) : '',
      store: { android_reader: httpsOrNull(app.store?.android_reader), android_panel: httpsOrNull(app.store?.android_panel), android_chat: httpsOrNull(app.store?.android_chat) },
    },
    theme: await appTheme(),
    // Οι διαφημίσεις Google ΔΕΝ εμφανίζονται στις εφαρμογές (το AdSense είναι μόνο για ιστοσελίδες).
    ads: { in_app: false, web_ads_on: !!(await getAds()).on },
  };
}
export async function appHome() {
  const [recent, featured, cats, eds, vids, promo] = await Promise.all([
    getArticles({ limit: 12 }), getArticles({ limit: 5, featured: true }), getCategories(),
    getEditions({ limit: 6 }), getVideos(), getPromo(),
  ]);
  return {
    featured: featured.rows.map(articleCard),
    latest: recent.rows.map(articleCard),
    categories: cats.filter((c) => c.count > 0).map((c) => ({ ...category(c), description: c.description || '', count: c.count })),
    editions: eds.filter((e) => e.status === 'published').slice(0, 6).map((e) => edition(e)),
    videos: vids.slice(0, 8).map(video),
    promo: promo ? { kind: 'giveaway', id: promo.id, phase: promo.phase, title: promo.title, words: promo.words, ends_at: iso(promo.ends_at), reveal_at: iso(promo.reveal_at), text: promo.text, article: promo.article ? { slug: promo.article.slug, title: promo.article.title, cover: abs(promo.article.cover) } : null, accent: promo.accent || null,
      // ίδιοι κανόνες εμφάνισης με το components/giveaway/Promo.js του site
      key: promo.key || null, style: promo.style || null, youtube: promo.youtube || '', grid: promo.grid || {}, every: promo.every ?? null, delay: promo.delay ?? null } : null,
  };
}
export async function appArticles(sp) {
  const page = intParam(sp, 'page', 1, 1, 500), limit = intParam(sp, 'limit', 20, 1, 30);
  const r = await getArticles({ limit, offset: (page - 1) * limit, category: strParam(sp, 'category', 80) || undefined, search: strParam(sp, 'q', 80) || undefined, tag: strParam(sp, 'tag', 40) || undefined, featured: sp.get('featured') === '1' });
  return { items: r.rows.map(articleCard), page, limit, total: r.total, has_more: page * limit < r.total };
}
export async function appArticle(slug) {
  if (!/^[a-z0-9\u0370-\u03ff\u1f00-\u1fff-]{1,200}$/i.test(slug)) return null;
  const a = await getArticle(slug);
  if (!a) return null;
  const [related, adjacent] = await Promise.all([getRelated(a, 4), getAdjacent(a)]);
  return articleFull(a, { related, adjacent });
}
export async function appCategories() { return { items: (await getCategories()).map((c) => ({ ...category(c), description: c.description || '', count: c.count })) }; }
export async function appEditions(sp) {
  const rows = await getEditions({ search: strParam(sp, 'q', 80) || undefined, year: strParam(sp, 'year', 20) || undefined, limit: 200 });
  return { items: rows.map((e) => edition(e)) };
}
export async function appEdition(slug) {
  if (!/^[a-z0-9\u0370-\u03ff\u1f00-\u1fff-]{1,200}$/i.test(slug)) return null;
  const e = await getEdition(slug);
  if (!e) return null;
  const [hs, site] = await Promise.all([getHotspots(e.id), getSite()]);
  const cfg = (c) => { const o = {}; for (const [k, v] of Object.entries(c || {})) if (k === 'html') { o.blocks = htmlToBlocks(v, { base: BASE() }); } else o[k] = k === 'images' && Array.isArray(v) ? v.map(abs).filter(Boolean) : /^(url|href|src|image|img|audio|video)$/i.test(k) && typeof v === 'string' ? absUrl(v, BASE()) || null : v; return o; };
  return { ...edition(e, { accounts: site.accounts || {} }), hotspots: hs.map((h) => ({ page: h.page_no, x: +h.x, y: +h.y, w: +h.w, h: +h.h, type: h.type, icon: h.icon || '', label: h.label || '', config: cfg(h.config) })) };
}
export async function appVideos() { return { items: (await getVideos()).map(video) }; }
export async function appVideo(slug) { if (!/^[a-z0-9\u0370-\u03ff-]{1,200}$/i.test(slug)) return null; const v = await getVideo(slug); return v ? video(v) : null; }
export async function appWriters() { return { items: (await getWriters()).map(writer) }; }
/**
 * Μια ενότητα του Σχεδιαστή για εγγενή σχεδίαση στην εφαρμογή: { id, type, props, style }.
 * Τύποι: hero, pageHeader, latestEdition, featured, recent, categories, team, about, textImage, banner, video, gallery,
 * announcement, newsletter, contact, custom. Τα δεδομένα (άρθρα, τεύχη, ομάδα…) τα φέρνει η εφαρμογή από τα αντίστοιχα endpoints.
 * Διευθύνσεις → απόλυτες, html → blocks, άγνωστα πεδία μένουν ως έχουν (κείμενα/αριθμοί).
 */
export function sectionOut(sec) {
  const base = BASE(), URLK = /^(image|bgImage|img|src|url|logo|photo|cover)$/i, HREFK = /href$/i;
  const conv = (o) => {
    if (Array.isArray(o)) return o.map((v) => (typeof v === 'string' ? absUrl(v, base) || v : conv(v)));
    if (!o || typeof o !== 'object') return o;
    const r = {};
    for (const [k, v] of Object.entries(o)) {
      if (k === 'html' && typeof v === 'string') { r.blocks = htmlToBlocks(v, { base }); continue; }
      if (k === 'images' && Array.isArray(v)) { r.images = v.map((x) => (typeof x === 'string' ? absUrl(x, base) : x && typeof x === 'object' ? conv(x) : null)).filter(Boolean); continue; }
      if (typeof v === 'string' && URLK.test(k)) { r[k] = absUrl(v, base) || (k === 'url' && /^https:\/\//.test(v) ? v : v ? null : ''); continue; }
      if (typeof v === 'string' && HREFK.test(k)) { r[k] = absUrl(v, base) || (/^(mailto:|tel:)/.test(v) ? v : null); continue; }
      r[k] = typeof v === 'object' ? conv(v) : v;
    }
    return r;
  };
  const st = sec.style || {};
  return { id: sec.id || null, type: sec.type, props: conv(sec.props || {}), style: { bg: st.bg || '', bg_image: absUrl(st.bgImage, base), pad_top: st.padTop ?? 64, pad_bottom: st.padBottom ?? 64 } };
}
/** Σελίδα του Σχεδιαστή (π.χ. privacy): τίτλος + τα μπλοκ των ενοτήτων «ελεύθερο κείμενο». */
export async function appPage(slug) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  let secs = await getPage(slug);
  if (!secs) return null;
  if (slug === 'privacy') { const A = await getAds(); if (A.client && (A.on || A.verify)) secs = privacySections(secs); }
  const head = secs.find((s) => s.type === 'pageHeader' && !s.hidden)?.props || {};
  const html = secs.filter((s) => s.type === 'custom' && !s.hidden).map((s) => s.props?.html || '').join('');
  return { slug, title: head.title || '', subtitle: head.subtitle || '', blocks: htmlToBlocks(html, { base: BASE() }), sections: secs.filter((x) => !x.hidden).map(sectionOut), url: `${BASE()}/${slug}` };
}

/* ---------------- εποχιακό θέμα (π.χ. Χριστούγεννα) ---------------- */
/** Το διαθέσιμο εποχιακό θέμα (ή null). ΔΕΝ ενεργοποιείται μόνο του: η εφαρμογή το προτείνει (popup/διακόπτης),
 *  όπως ο ιστότοπος· η «μεγάλη μεταμόρφωση» μόνο από το κουμπί ενεργοποίησης του newsletter. */
/** Αντίγραφο αντικειμένου όπου κάθε σχετική διεύθυνση (/...) γίνεται απόλυτη. */
function absDeep(v) {
  if (typeof v === 'string') return v.startsWith('/') && !v.startsWith('//') ? abs(v) : v;
  if (Array.isArray(v)) return v.map(absDeep);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, absDeep(x)]));
  return v;
}
const httpsOrNull = (u) => (typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim()) ? u.trim().slice(0, 500) : null);
export async function appTheme() {
  let t = null; try { t = await getAvailableTheme(); } catch { return null; }
  if (!t) return null;
  const c = t.config || {}, A = (o) => { const r = {}; for (const [k, v] of Object.entries(o || {})) r[k] = typeof v === 'string' ? abs(v) : v; return r; };
  const audio = c.audio || {}, snd = (x) => (x?.url ? { ...x, url: abs(x.url) } : null);
  return {
    slug: t.slug, name: t.name, colors: c.colors || {}, fx: c.fx || {}, texts: c.texts || {}, assets: A(c.assets), mascot: { costume: c.mascot?.costume || 'none' },
    particles: c.transition?.particleSet || null,
    transition: absDeep(c.transition || null),   // διάρκειες, χρώματα, κούνημα της μεταμόρφωσης, όπως τα ορίζει το Panel
    audio: { master_volume: audio.masterVolume ?? 0.8, music: snd(audio.music), sfx: Object.fromEntries(Object.entries(audio.sfx || {}).map(([k, v]) => [k, snd(v)])) },
    schedule: { from: iso(c.schedule?.activateFrom), until: iso(c.schedule?.activateUntil), popup: c.schedule?.popupEnabled !== false, popup_delay_ms: c.schedule?.popupDelayMs ?? 2500 },
  };
}

/* ---------------- «τι νέο υπάρχει;» (ειδοποιήσεις χωρίς Firebase) ---------------- */
/** ?since=<ISO>: νέα άρθρα/τεύχη/βίντεο από τότε. Η εφαρμογή ρωτά περιοδικά (π.χ. κάθε 30 λεπτά) και δείχνει τοπική ειδοποίηση. */
export async function appUpdates(sp) {
  const now = new Date();
  let since = new Date(sp.get('since') || ''); if (isNaN(since)) since = new Date(now - 24 * 36e5);
  since = new Date(Math.max(since.getTime(), now - 14 * 864e5));            // το πολύ 14 ημέρες πίσω
  const P = "t.status='published' and (t.publish_at is null or t.publish_at <= now())";
  const [arts, eds, vids, promo] = await Promise.all([
    q(`select t.id,t.slug,t.title,t.subtitle,t.cover_url,t.tags,t.featured,coalesce(t.publish_at,t.created_at) as date,t.view_count,t.like_count,t.comment_count,
        w.name as author_name, c.name as category_name, c.slug as category_slug, c.color as category_color
        from articles t left join authors w on w.id=t.author_id left join categories c on c.id=t.category_id
        where ${P} and coalesce(t.publish_at,t.created_at) > $1 order by date desc limit 20`, [since.toISOString()]),
    q(`select * from editions where status='published' and coalesce(pub_date::timestamptz, created_at) > $1 order by created_at desc limit 10`, [since.toISOString()]).catch(() => []),
    q(`select t.id, t.slug, t.title, t.description, t.youtube_id, coalesce(t.publish_at, t.created_at) date, null as article_slug from videos t where ${P} and coalesce(t.publish_at,t.created_at) > $1 order by date desc limit 10`, [since.toISOString()]).catch(() => []),
    getPromo(),
  ]);
  return { now: now.toISOString(), since: since.toISOString(), articles: arts.map(articleCard), editions: eds.map((e) => edition(e)), videos: vids.map(video), promo: promo ? { id: promo.id, phase: promo.phase, title: promo.title } : null };
}

/* ---------------- παιχνίδια & περιπέτειες ---------------- */
/** Λίστα παιχνιδιών/περιπετειών. Αν η εφαρμογή στέλνει cookie μαθητή, έρχονται και επίπεδο/πρόοδος (γι' αυτό χωρίς cache). */
export async function appPlay() {
  const st = await getStudent();
  const level = st ? levelFor(st.xp) : 0;
  const advs = await q("select id, slug, title, description, cover_url, unlock_level, xp_reward from adventures where status='published' order by sort, id").catch(() => []);
  const done = new Set(st ? (await q('select adventure_id from adventure_progress where student_id=$1 and finished', [st.id])).map((x) => x.adventure_id) : []);
  return {
    me: st ? { nickname: st.nickname, avatar: st.avatar, xp: st.xp, level } : null,
    games: Object.entries(GAMES).map(([key, g]) => ({ key, label: g.label, icon: g.icon, description: g.desc, needs_account: !g.public, url: `${BASE()}/play/games/${key}` })),
    adventures: advs.map((a) => ({ id: a.id, slug: a.slug, title: a.title, description: a.description || '', cover: abs(a.cover_url), unlock_level: a.unlock_level || 0, xp_reward: a.xp_reward || 0, locked: (a.unlock_level || 0) > level, finished: done.has(a.id), url: `${BASE()}/play/adventures/${a.slug}` })),
    badges: Object.entries(BADGES).map(([key, b]) => ({ key, ...b })), avatars: AVATARS,
  };
}
/** Μια περιπέτεια με τις σκηνές της, μόνο αν είναι ξεκλείδωτη για αυτόν που ρωτά (ίδιος κανόνας με τον ιστότοπο). */
export async function appAdventure(slug) {
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const a = (await q("select id, slug, title, description, cover_url, unlock_level, xp_reward, scenes from adventures where slug=$1 and status='published'", [slug]))[0];
  if (!a) return null;
  const st = await getStudent(), level = st ? levelFor(st.xp) : 0;
  if ((a.unlock_level || 0) > 0 && level < a.unlock_level) return appError(st ? `Αυτή η περιπέτεια ξεκλειδώνει στο επίπεδο ${a.unlock_level}. Τώρα είσαι στο ${level}.` : 'Για αυτή την περιπέτεια χρειάζεται λογαριασμός μαθητή.', st ? 'locked' : 'login_required', st ? 403 : 401);
  const prog = st ? (await q('select scene_id, finished from adventure_progress where student_id=$1 and adventure_id=$2', [st.id, a.id]))[0] : null;
  return { id: a.id, slug: a.slug, title: a.title, description: a.description || '', cover: abs(a.cover_url), xp_reward: a.xp_reward || 0, scenes: arr(a.scenes), progress: prog ? { scene: prog.scene_id, finished: !!prog.finished } : null, signed_in: !!st };
}

/* ---------------- οδηγοί βοήθειας (/help) ---------------- */
export async function appHelpList() {
  return { items: (await publishedTutorials()).map((t) => ({ slug: t.slug, title: t.title, subtitle: t.subtitle || '', icon: t.icon || '', url: `${BASE()}/help/${t.slug}` })) };
}
/** Ένας οδηγός σε δομημένα μπλοκ: step (αριθμημένο βήμα με δικά του μπλοκ), callout, image, button + τα συνηθισμένα. */
export async function appHelp(slug) {
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const t = await getTutorial(slug);
  if (!t) return null;
  const vars = tutorialVars(), base = BASE(), H = (b) => htmlToBlocks(blockHtml(b, vars), { base });
  const img = (b) => { const s = absUrl(b.img, base); return s ? [{ t: 'image', src: s, alt: b.caption || '', caption: b.caption || '', align: b.size === 'wide' ? 'wide' : 'center' }] : []; };
  let n = 0; const out = [];
  if (t.intro) out.push(...H({ text: t.intro }));
  for (const b of arr(t.blocks)) {
    if (b.kind === 'step') { n++; out.push({ t: 'step', number: n, title: b.title || '', blocks: [...H(b), ...img(b)] }); }
    else if (b.kind === 'tip' || b.kind === 'warn' || b.kind === 'info') out.push({ t: 'callout', kind: b.kind, title: b.title || '', spans: [], blocks: [...H(b), ...img(b)] });
    else if (b.kind === 'image') out.push(...img(b));
    else if (b.kind === 'button') { const h = tutHref(b.href || ''); const u = h ? absUrl(h, base) || h : null; if (u && b.label) out.push({ t: 'button', label: b.label, href: u, style: b.style === 'ghost' ? 'ghost' : 'primary' }); }
    else { if (b.title) out.push({ t: 'h', level: 2, spans: [{ text: b.title }] }); out.push(...H(b), ...img(b)); }
  }
  if (t.outro) out.push(...H({ text: t.outro }));
  return { slug: t.slug, title: t.title, subtitle: t.subtitle || '', icon: t.icon || '', blocks: out, url: `${base}/help/${t.slug}` };
}

/* ---------------- Android App Links (/.well-known/assetlinks.json) ---------------- */
/** Ρυθμίσεις settings.app.android = [{ package, sha256: ["AA:BB:…"] }]. Κενό μέχρι να υπογραφούν οι εφαρμογές. */
export async function assetLinks() {
  let app = {}; try { app = (await q("select value from settings where key='app'"))[0]?.value || {}; } catch {}
  const FP = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
  return arr(app.android).filter((x) => /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(x?.package || '')).map((x) => ({
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: x.package, sha256_cert_fingerprints: arr(x.sha256).map((f) => String(f).toUpperCase()).filter((f) => FP.test(f)) },
  })).filter((x) => x.target.sha256_cert_fingerprints.length);
}
