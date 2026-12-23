import { q } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { applyLivePatch, LIVE_SCENES, LIVE_MOODS, LIVE_ARTICLES, LIVE_YOUTUBE_ID } from '@/lib/liveControl.mjs';
export const dynamic = 'force-dynamic';

const read = async () => {
  const r = (await q('select state, n, pc_seen, updated_at from live_control where id=1'))[0] || { state: {}, n: 0, pc_seen: null };
  const g = (await q("select id, title, config from giveaways where status<>'draft' order by id desc limit 1"))[0];
  return { n: r.n, state: r.state || {}, pc_seen: r.pc_seen, scenes: LIVE_SCENES, moods: LIVE_MOODS, articles: LIVE_ARTICLES, youtube: LIVE_YOUTUBE_ID,
    giveaway: g ? { id: g.id, title: g.title, words: g.config?.words?.answers?.length || g.config?.words?.count || 0 } : null, now: new Date().toISOString() };
};
export const GET = route(async () => json(await read()), { perm: 'community' });
/** Εντολή από το κινητό: { scene | article | auto | words | mood | topic | say | wave | jump | replay }. */
export const POST = route(async (req) => {
  const b = await body(req);
  const cur = (await q('select state from live_control where id=1'))[0]?.state || {};
  let next; try { next = applyLivePatch(cur, b); } catch (e) { return json({ error: e.message }, 400); }
  await q(`insert into live_control(id, state, n, updated_at) values(1, $1, 1, now())
    on conflict(id) do update set state=$1, n=live_control.n+1, updated_at=now()`, [JSON.stringify(next)]);
  return json(await read());
}, { perm: 'community' });
