import { appRoute, appArticles } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Λίστα άρθρων: ?page=1&limit=20(έως 30)&category=<slug>&q=<αναζήτηση>&tag=<ετικέτα>&featured=1 */
export const GET = appRoute((_req, _ctx, sp) => appArticles(sp), { cache: 60 });
