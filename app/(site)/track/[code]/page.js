import { notFound } from 'next/navigation';
import { q } from '@/lib/db';
import { publicTrack } from '@/lib/giftTrack.mjs';
import GiftTracker from '@/components/GiftTracker';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Παρακολούθηση δώρου', robots: { index: false, follow: false } };
export default async function Page({ params }) {
  const code = String(params.code || '').replace(/\D/g, '').slice(0, 16);
  const r = code.length >= 8 ? (await q('select * from gift_tracks where code=$1', [code]))[0] : null;
  if (!r) notFound();
  return <div className="wrap narrow page-pad"><GiftTracker initial={JSON.parse(JSON.stringify(publicTrack(r)))} /></div>;
}
