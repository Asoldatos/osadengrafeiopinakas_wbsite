import { cache } from 'react';
import { q } from './db';
import { cleanAds } from './ads.mjs';
/** Ρυθμίσεις AdSense (μία φορά ανά αίτημα). */
export const getAds = cache(async () => {
  try { const r = await q("select value from settings where key='ads'"); return cleanAds(r[0]?.value || {}); } catch { return cleanAds({}); }
});
