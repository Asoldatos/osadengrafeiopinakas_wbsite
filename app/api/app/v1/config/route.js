import { appRoute, appConfig } from '@/lib/appApi';
export const dynamic = 'force-dynamic';
/** Ρυθμίσεις για την εκκίνηση της εφαρμογής (όνομα, χρώματα, λογότυπο, συντήρηση, ελάχιστη έκδοση). Απαντά και σε συντήρηση. */
export const GET = appRoute(() => appConfig(), { maintenance: false, cache: 60 });
