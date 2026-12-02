import RoomJoin from '@/components/rooms/RoomJoin';
import { roomsProps } from '@/lib/roomsPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Πρόσκληση σε συνάντηση', robots: { index: false, follow: false } };
/** Προσωρινός σύνδεσμος πρόσκλησης σε αίθουσα: /r/<16 χαρακτήρες>. */
export default async function Page({ params }) {
  const p = await roomsProps();
  if (!p.enabled) return <div className="wrap page-pad"><h1 className="h1">Συναντήσεις</h1><p className="lede">Οι αίθουσες είναι προσωρινά κλειστές.</p></div>;
  return <RoomJoin link={String(params.link || '').slice(0, 32)} logo={p.logo} siteName={p.siteName} defaultName={p.defaultName} />;
}
