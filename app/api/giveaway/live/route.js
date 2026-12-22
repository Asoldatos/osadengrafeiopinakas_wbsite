import { q } from '@/lib/db';
import { publicLive } from '@/lib/giveawayLive.mjs';
export const dynamic = 'force-dynamic';
/**
 * Δημόσια κατάσταση της ζωντανής ανακοίνωσης, για το overlay του OBS (τρέχει από αρχείο στον υπολογιστή, άρα CORS *).
 * Μόνο δημόσια στοιχεία: όνομα (μικρό + αρχικό) και δώρο ΜΟΝΟ μετά την αποκάλυψη. Ποτέ email/τηλέφωνο.
 */
const H = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store, max-age=0', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };
export async function GET(req) {
  try {
    const id = parseInt(new URL(req.url).searchParams.get('id'), 10);
    const r = id ? await q('select id, title, prize, config from giveaways where id=$1', [id])
      : await q("select id, title, prize, config from giveaways where status<>'draft' order by id desc limit 1");
    return new Response(JSON.stringify(publicLive(r[0])), { headers: H });
  } catch (e) { console.error('gw live', e); return new Response(JSON.stringify({ state: 'error' }), { status: 500, headers: H }); }
}
export function OPTIONS() { return new Response(null, { status: 204, headers: H }); }
