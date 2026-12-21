import { appRoute, appHome } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Αρχική: προβεβλημένα, πρόσφατα, κατηγορίες, τεύχη, βίντεο, ενεργή καμπάνια διαγωνισμού. */
export const GET = appRoute(() => appHome(), { cache: 60 });
