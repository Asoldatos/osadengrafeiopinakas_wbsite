import { appRoute, appWriters } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Η συντακτική ομάδα. */
export const GET = appRoute(() => appWriters(), { cache: 300 });
