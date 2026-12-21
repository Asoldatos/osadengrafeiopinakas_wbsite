import { appRoute, appHelp, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
export const GET = appRoute(async (_req, { params }) => (await appHelp(decodeURIComponent(params.slug))) || appError('Δεν βρέθηκε ο οδηγός.', 'not_found', 404), { cache: 300, maintenance: false });
