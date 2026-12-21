import { appRoute, appVideo, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
export const GET = appRoute(async (_req, { params }) => (await appVideo(decodeURIComponent(params.slug))) || appError('Δεν βρέθηκε το βίντεο.', 'not_found', 404), { cache: 300 });
