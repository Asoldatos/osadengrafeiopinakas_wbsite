import { q } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { tooMany, recordFail, clientIp } from '@/lib/auth';
import { sourceOf } from '@/lib/landing.mjs';

/**
 * Μετρητής της σελίδας διαφημίσεων: επισκέψεις / κλικ σε κουμπιά / εγγραφές newsletter, ανά ημέρα και πηγή.
 * Δεν αποθηκεύεται τίποτα προσωπικό (ούτε IP, ούτε cookies): μόνο αθροίσματα.
 */
const KINDS = { visit: 'visits', click: 'clicks', signup: 'signups' };
export const POST = route(async (req) => {
  const b = await body(req), col = KINDS[b.kind];
  if (!col) return json({ error: 'kind' }, 400);
  const k = `lp:${clientIp(req)}`;
  if (await tooMany(k, 40, 60)) return json({ ok: true });       // σιωπηλά: απλώς δεν μετράμε
  await recordFail(k);
  const src = sourceOf({ utm_source: b.src });
  await q(`insert into landing_daily(day, src, ${col}) values(current_date, $1, 1) on conflict (day, src) do update set ${col}=landing_daily.${col}+1`, [src]);
  return json({ ok: true });
}, { open: true });
