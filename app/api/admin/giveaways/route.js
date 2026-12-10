import { q, logActivity } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { cleanGiveaway } from '@/lib/giveaway.mjs';
export const dynamic = 'force-dynamic';
export const GET = route(async () => json(await q(`select g.*, (select count(*)::int from giveaway_entries e where e.giveaway_id=g.id and not e.test) as entries,
  (select c.status from giveaway_claims c where c.giveaway_id=g.id and not c.test order by c.id desc limit 1) as claim_status from giveaways g order by g.id desc`)), { perm: 'community' });
export const POST = route(async (req, _c, user) => {
  const g = cleanGiveaway(await body(req));
  const r = await q(`insert into giveaways(title,subtitle,body,style,accent,cover,prize,value,status,ends_at,config) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
    [g.title, g.subtitle, g.body, g.style, g.accent, g.cover, g.prize, g.value, g.status, g.ends_at, JSON.stringify(g.config)]);
  await logActivity(user, 'Νέο giveaway', g.title);
  return json(r[0], 201);
}, { perm: 'community' });
