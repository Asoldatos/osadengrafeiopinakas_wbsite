import { appRoute, appPage, appError } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Σελίδα του Σχεδιαστή σε μπλοκ (π.χ. /pages/privacy). Το «Απόρρητο» διαβάζεται και σε συντήρηση. */
export const GET = async (req, ctx) => appRoute(async () => (await appPage(ctx.params.slug)) || appError('Δεν βρέθηκε η σελίδα.', 'not_found', 404), { cache: 300, maintenance: ctx.params.slug !== 'privacy' })(req, ctx);
