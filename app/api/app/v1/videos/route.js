import { appRoute, appVideos } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
export const GET = appRoute(() => appVideos(), { cache: 300 });
