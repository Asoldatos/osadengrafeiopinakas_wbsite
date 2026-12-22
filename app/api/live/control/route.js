import { q } from '@/lib/db';
import { publicLive } from '@/lib/giveawayLive.mjs';
export const dynamic = 'force-dynamic';
/** Δημόσια ανάγνωση της κατάστασης του live, για το dock του OBS (τρέχει από αρχείο στον υπολογιστή: CORS *). */
const H = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store, max-age=0', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };
export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;
    // ο υπολογιστής του live δηλώνει ότι ακούει (το πολύ μία εγγραφή ανά 5″)
    if (sp.get('pc')) await q("insert into live_control(id, pc_seen) values(1, now()) on conflict(id) do update set pc_seen=now() where live_control.pc_seen is null or live_control.pc_seen < now() - interval '5 seconds'").catch(() => {});
    const r = (await q('select state, n, updated_at from live_control where id=1'))[0] || { state: {}, n: 0 };
    const gid = parseInt(sp.get('gid'), 10);
    const g = gid ? (await q('select id, title, prize, config from giveaways where id=$1', [gid]))[0] : null;
    return new Response(JSON.stringify({ n: r.n, state: r.state || {}, at: r.updated_at || null, ...(gid ? { giveaway: publicLive(g) } : {}) }), { headers: H });
  } catch (e) { console.error('live control', e); return new Response(JSON.stringify({ error: 'unavailable' }), { status: 500, headers: H }); }
}
export function OPTIONS() { return new Response(null, { status: 204, headers: H }); }
