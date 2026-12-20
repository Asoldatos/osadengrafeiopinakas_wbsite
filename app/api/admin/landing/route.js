import { q, logActivity } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { cleanLanding } from '@/lib/landing.mjs';
import { getLanding } from '@/lib/landingServer';
import { revalidatePath } from 'next/cache';

/** Σελίδα υποδοχής διαφημίσεων: ρυθμίσεις + στατιστικά 30 ημερών. */
export const GET = route(async () => {
  let days = [], bySrc = [];
  try {
    days = await q(`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(l.visits),0)::int visits, coalesce(sum(l.clicks),0)::int clicks, coalesce(sum(l.signups),0)::int signups
      from generate_series(current_date - 29, current_date, interval '1 day') d left join landing_daily l on l.day=d::date group by d order by d`);
    bySrc = await q(`select src, sum(visits)::int visits, sum(clicks)::int clicks, sum(signups)::int signups from landing_daily where day > current_date - 30 group by src order by visits desc limit 12`);
  } catch (e) { console.error('landing stats', e.message); }
  return json({ settings: await getLanding(), days, bySrc });
}, { perm: 'settings' });
export const PUT = route(async (req, _c, user) => {
  const v = cleanLanding(await body(req));
  await q("insert into settings(key, value) values('landing', $1::jsonb) on conflict (key) do update set value=excluded.value", [JSON.stringify(v)]);
  await logActivity(user, 'Σελίδα διαφημίσεων', v.on ? 'ενεργή' : 'κλειστή');
  try { revalidatePath('/welcome'); } catch {}
  return json({ settings: v });
}, { perm: 'settings' });
