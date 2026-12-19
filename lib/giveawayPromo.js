import { cache } from 'react';
import { q } from './db';
import { cleanCampaign, fillPromo, REVEAL_DEFAULT } from './giveaway.mjs';

const LIVE_AFTER = 3 * 36e5;   // μετά την αποκάλυψη, η καμπάνια δείχνει «ζωντανά τώρα» για 3 ώρες και μετά σβήνει μόνη της

/**
 * Η καμπάνια του διαγωνισμού όπως τη βλέπουν οι επισκέπτες (μία φορά ανά αίτημα).
 * null αν δεν τρέχει καμπάνια, αν ο διαγωνισμός είναι κρυφός/πρόχειρος ή αν πέρασε το live.
 * Ποτέ σωστές απαντήσεις, ποτέ το δώρο, ποτέ τηλέφωνο.
 */
export const getPromo = cache(async () => {
  try {
    // αν υπάρχουν πολλές καμπάνιες, μετράει η πρώτη που τρέχει ακόμα (μια παλιά που τελείωσε δεν κρύβει τη νέα)
    const list = await q(`select * from giveaways where status<>'draft' and coalesce((config->>'visible')::boolean, true)
      and coalesce((config->'campaign'->>'on')::boolean, false) order by (status='open') desc, id desc limit 5`);
    for (const g of list) { const p = await build(g); if (p) return p; }
    return null;
  } catch (e) { console.error('promo', e.message); return null; }
});

async function build(g) {
  const cfg = g.config || {}, c = cleanCampaign(cfg.campaign, cfg.campaign);
    if (!c.on) return null;
    const now = Date.now(), reveal = cfg.reveal_at || REVEAL_DEFAULT, rev = new Date(reveal).getTime();
    const open = g.status === 'open' && (!g.ends_at || new Date(g.ends_at).getTime() > now);
    if (!open && now > rev + LIVE_AFTER) return null;
    const phase = open ? 'open' : now < rev ? 'soon' : 'live';
    const a = c.article_id ? (await q(`select id, slug, title, cover_url from articles where id=$1 and status='published' and (publish_at is null or publish_at<=now())`, [c.article_id]))[0] : null;
    const n = cfg.words?.count || 0, T = {};
    for (const [k, v] of Object.entries(c.text)) T[k] = fillPromo(v, n);
    return {
      id: g.id, key: `${g.id}-${(c.started_at || '').replace(/\D/g, '').slice(0, 14)}`, phase, style: g.style, accent: g.accent || '',
      title: g.title, words: n, ends_at: open ? g.ends_at || reveal : null, reveal_at: reveal, youtube: cfg.youtube || '',
      article: a ? { id: a.id, slug: a.slug, title: a.title, cover: a.cover_url || '' } : null,
      grid: c.grid, every: c.every, delay: c.delay, text: T,
    };
}
