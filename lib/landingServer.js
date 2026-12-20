import { cache } from 'react';
import { q } from './db';
import { cleanLanding } from './landing.mjs';

/** Ρυθμίσεις της σελίδας υποδοχής διαφημίσεων (settings.key='landing'). */
export const getLanding = cache(async () => {
  try { const r = await q("select value from settings where key='landing'"); return cleanLanding(r[0]?.value || {}); } catch { return cleanLanding({}); }
});
/** Μικροί αριθμοί για τη σελίδα: δημοσιευμένα άρθρα, τεύχη, συντάκτες, αναγνώσεις. */
export const getLandingStats = cache(async () => {
  try {
    return (await q(`select (select count(*)::int from articles where status='published' and (publish_at is null or publish_at<=now())) articles,
      (select count(*)::int from editions where status='published') editions, (select count(*)::int from authors) writers,
      (select coalesce(sum(view_count),0)::int from articles where status='published') views`))[0];
  } catch { return { articles: 0, editions: 0, writers: 0, views: 0 }; }
});
