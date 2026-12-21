import { appRoute, appHelpList } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Οδηγοί βοήθειας. Διαβάζονται και σε συντήρηση (π.χ. «Δεν βλέπεις τα email μας;»). */
export const GET = appRoute(() => appHelpList(), { cache: 300, maintenance: false });
