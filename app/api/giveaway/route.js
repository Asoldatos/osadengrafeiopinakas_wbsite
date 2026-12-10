import { route, json } from '@/lib/guard';
import { shownGiveaway, publicGiveaway } from '@/lib/giveaways';
export const dynamic = 'force-dynamic';
/** Το ενεργό giveaway (για τη σελίδα επικοινωνίας). */
export const GET = route(async () => json({ giveaway: publicGiveaway(await shownGiveaway()) }), { open: true });
