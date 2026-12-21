import { appRoute, appPlay } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Παιχνίδια, περιπέτειες (με κλείδωμα/πρόοδο αν υπάρχει cookie μαθητή), παράσημα, avatars. Χωρίς cache: εξαρτάται από τον χρήστη. */
export const GET = appRoute(() => appPlay(), { cache: 0 });
