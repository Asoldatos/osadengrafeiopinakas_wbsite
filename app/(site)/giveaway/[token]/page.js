import GiveawayClaim from '@/components/giveaway/GiveawayClaim';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Το δώρο σου', robots: { index: false, follow: false }, referrer: 'no-referrer' };
/** Προσωπική σελίδα του νικητή (ο σύνδεσμος είναι μυστικός). */
export default function Page({ params }) { return <GiveawayClaim token={params.token} />; }
