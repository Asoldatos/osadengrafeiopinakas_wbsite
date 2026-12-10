import { SITE_URL } from '@/lib/util';
export default function robots() {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/editor-panel', '/api/', '/account', '/game/xmas/voice/', '/messages', '/contact/ticket/', '/giveaway/'] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
