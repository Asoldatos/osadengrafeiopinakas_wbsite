import { appRoute, appAdventure, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Μια περιπέτεια (σκηνές + πρόοδος). 401 login_required / 403 locked αν δεν είναι ξεκλείδωτη. Χωρίς cache. */
export const GET = appRoute(async (_req, { params }) => (await appAdventure(decodeURIComponent(params.slug))) || appError('Δεν βρέθηκε η περιπέτεια.', 'not_found', 404), { cache: 0 });
