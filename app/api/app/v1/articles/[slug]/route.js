import { appRoute, appArticle, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Ένα άρθρο: πλήρες περιεχόμενο σε μπλοκ, σχετικά, προηγούμενο/επόμενο, ιστορία Wrapped. */
export const GET = appRoute(async (_req, { params }) => (await appArticle(decodeURIComponent(params.slug))) || appError('Δεν βρέθηκε το άρθρο.', 'not_found', 404), { cache: 60 });
