import { appRoute, appEdition, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Ένα τεύχος: περιγραφή, PDF (μέσω /api/pdf, με έλεγχο λογαριασμού) και διαδραστικά σημεία. */
export const GET = appRoute(async (_req, { params }) => (await appEdition(decodeURIComponent(params.slug))) || appError('Δεν βρέθηκε το τεύχος.', 'not_found', 404), { cache: 300 });
