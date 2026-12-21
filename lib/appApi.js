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
      min_version: { reader: n(app.min_version?.reader, 1), panel: n(app.min_version?.panel, 1) },
      latest_version: { reader: n(app.latest_version?.reader, 1), panel: n(app.latest_version?.panel, 1) },
      message: typeof app.message === 'string' ? app.message.slice(0, 500) : '',
      store: { android_reader: app.store?.android_reader || null, android_panel: app.store?.android_panel || null },
    },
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
    promo: promo ? { kind: 'giveaway', id: promo.id, phase: promo.phase, title: promo.title, words: promo.words, ends_at: iso(promo.ends_at), reveal_at: iso(promo.reveal_at), text: promo.text, article: promo.article ? { slug: promo.article.slug, title: promo.article.title, cover: abs(promo.article.cover) } : null, accent: promo.accent || null } : null,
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
/** Σελίδα του Σχεδιαστή (π.χ. privacy): τίτλος + τα μπλοκ των ενοτήτων «ελεύθερο κείμενο». */
export async function appPage(slug) {
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
  let secs = await getPage(slug);
  if (!secs) return null;
  if (slug === 'privacy') { const A = await getAds(); if (A.client && (A.on || A.verify)) secs = privacySections(secs); }
  const head = secs.find((s) => s.type === 'pageHeader' && !s.hidden)?.props || {};
  const html = secs.filter((s) => s.type === 'custom' && !s.hidden).map((s) => s.props?.html || '').join('');
  return { slug, title: head.title || '', subtitle: head.subtitle || '', blocks: htmlToBlocks(html, { base: BASE() }), url: `${BASE()}/${slug}` };
}
