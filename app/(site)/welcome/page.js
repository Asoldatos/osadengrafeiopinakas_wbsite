import { redirect } from 'next/navigation';
import Landing from '@/components/landing/Landing';
import { getLanding, getLandingStats } from '@/lib/landingServer';
import { getArticles, getSite } from '@/lib/data';
import { getPromo } from '@/lib/giveawayPromo';

export const revalidate = 300;

/** Σελίδα υποδοχής για όσους έρχονται από διαφήμιση (π.χ. Google Ads). Δεν μπαίνει στη Google ως ξεχωριστή σελίδα. */
export async function generateMetadata() {
  const [L, s] = await Promise.all([getLanding(), getSite()]);
  return { title: { absolute: `${L.title} – ${s.name}` }, description: L.sub, robots: { index: false, follow: true }, alternates: { canonical: '/' } };
}

export default async function Page() {
  const L = await getLanding();
  if (!L.on) redirect('/');
  const n = L.articlesCount;
  const [recent, featured, stats, promo, site] = await Promise.all([
    getArticles({ limit: 40 }).catch(() => ({ rows: [] })),
    L.articlesMode === 'featured' ? getArticles({ limit: n, featured: true }).catch(() => ({ rows: [] })) : null,
    getLandingStats(), L.sections.giveaway ? getPromo() : null, getSite(),
  ]);
  let list = recent.rows;
  if (L.articlesMode === 'popular') list = [...list].sort((a, b) => (b.view_count || 0) - (a.view_count || 0));
  if (L.articlesMode === 'featured' && featured?.rows?.length) list = [...featured.rows, ...list.filter((a) => !featured.rows.some((f) => f.id === a.id))];
  list = list.slice(0, n);
  return <Landing L={L} articles={list} stats={stats} promo={promo} siteName={site.name} />;
}
