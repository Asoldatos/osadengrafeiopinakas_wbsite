import { q } from '@/lib/db';
import { publicTrack } from '@/lib/giftTrack.mjs';
export const dynamic = 'force-dynamic';
export async function GET(req, { params }) {
  const code = String(params.code || '').replace(/\D/g, '').slice(0, 16);
  const r = code.length >= 8 ? (await q('select * from gift_tracks where code=$1', [code]))[0] : null;
  if (!r) return Response.json({ error: 'Δεν βρέθηκε αυτός ο αριθμός παρακολούθησης.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return Response.json(publicTrack(r), { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
