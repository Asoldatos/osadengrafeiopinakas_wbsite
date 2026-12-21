import { appRoute, appUpdates } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** «Τι νέο;» για τοπικές ειδοποιήσεις: ?since=<ISO> (στρογγύλεψε στο λεπτό για καλύτερο cache). */
export const GET = appRoute((_req, _ctx, sp) => appUpdates(sp), { cache: 60 });
