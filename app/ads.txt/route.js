import { getAds } from '@/lib/adsServer';
import { adsTxt } from '@/lib/ads.mjs';
export const dynamic = 'force-dynamic';
/** /ads.txt: λέει στη Google ποιος λογαριασμός AdSense επιτρέπεται να πουλάει διαφημίσεις σε αυτόν τον ιστότοπο. */
export async function GET() {
  const A = await getAds(), t = adsTxt(A.client);
  return new Response(t || '# Δεν έχουν ρυθμιστεί διαφημίσεις.\n', { status: t ? 200 : 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
