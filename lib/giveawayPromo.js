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

/**
 * Για τον πίνακα σύνταξης: τι βλέπουν ΤΩΡΑ οι επισκέπτες από την καμπάνια αυτού του διαγωνισμού και, αν δεν βλέπουν τίποτα, γιατί.
 * ads: για κάθε είδος διαφήμισης, οι περιοχές όπου τρέχει αυτή τη στιγμή.
 */
export async function promoStatus(g) {
  const cfg = g?.config || {}, c = cfg.campaign;
  const why = [];
  if (!c?.started_at) return { active: false, started: false, why: ['Η καμπάνια δεν έχει ξεκινήσει.'], ads: {} };
  if (!c.on) why.push('Ο διακόπτης «Διαφημίσεις» είναι κλειστός.');
  if (g.status === 'draft') why.push('Ο διαγωνισμός είναι «Πρόχειρο».');
  if (cfg.visible === false) why.push('Ο διαγωνισμός είναι κρυφός (Ρυθμίσεις → «Ορατό στη σελίδα Επικοινωνία»).');
  const p = why.length ? null : await build(g);
  if (!why.length && !p) why.push('Πέρασαν 3 ώρες από την αποκάλυψη: η καμπάνια έληξε.');
  if (p) { const top = await getPromo(); if (top && top.id !== p.id) why.push(`Τρέχει η καμπάνια άλλου διαγωνισμού («${top.title}»). Σταμάτησέ την πρώτα.`); }
  const ads = {};
  if (p && !why.length) for (const [ad, row] of Object.entries(p.grid)) {
    let on = Object.entries(row).filter(([, v]) => v).map(([a]) => a);
    if (p.phase !== 'open') on = ad === 'bar' ? on : [];   // μετά το κλείσιμο μένει μόνο η μπάρα «δες το live»
    if (ad === 'popup' && p.phase === 'soon') on = [];
    if (on.length) ads[ad] = on;
  }
  if (p && !why.length && !Object.keys(ads).length) why.push('Ο διακόπτης είναι ανοιχτός, αλλά στον πίνακα «Ποια διαφήμιση τρέχει πού» δεν είναι επιλεγμένη καμία θέση.');
  if (p && !p.article) why.push('Το άρθρο του διαγωνισμού δεν είναι δημοσιευμένο ή διαγράφηκε: οι διαφημίσεις δείχνουν μόνο τη φόρμα.');
  return { active: !!p && Object.keys(ads).length > 0 && !why.some((w) => /άλλου διαγωνισμού/.test(w)), started: true, phase: p?.phase || null, why, ads };
}
