import { appRoute, appEditions } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Τεύχη: ?q=<αναζήτηση>&year=<σχολικό έτος> */
export const GET = appRoute((_req, _ctx, sp) => appEditions(sp), { cache: 300 });
