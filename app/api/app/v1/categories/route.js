import { appRoute, appCategories } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
export const GET = appRoute(() => appCategories(), { cache: 300 });
