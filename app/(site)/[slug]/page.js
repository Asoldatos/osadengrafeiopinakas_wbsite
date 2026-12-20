import { notFound } from 'next/navigation';
import Sections from '@/components/Sections';
import { getPage, getSiteData, getSite } from '@/lib/data';
import { getAds } from '@/lib/adsServer';
import { privacySections } from '@/lib/privacyAds.mjs';

export async function generateMetadata({ params }) {
  const sections = await getPage(params.slug).catch(() => null);
  const h = sections?.find((s) => s.type === 'pageHeader');
  return { title: h?.props?.title || undefined, description: h?.props?.subtitle || undefined, alternates: { canonical: `/${params.slug}` } };
}
export default async function CustomPage({ params }) {
  const sections = await getPage(params.slug);
  if (!sections) notFound();
  const [data, site, ads] = await Promise.all([getSiteData(), getSite(), getAds()]);
  // «Απόρρητο»: όσο φορτώνεται ο κώδικας AdSense, η σελίδα λέει ότι υπάρχουν διαφημίσεις Google
  const secs = params.slug === 'privacy' && ads.client && (ads.on || ads.verify) ? privacySections(sections) : sections;
  return <Sections sections={secs} data={data} site={site} />;
}
