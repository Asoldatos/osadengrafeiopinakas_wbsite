import { q, logActivity } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { isSuper } from '@/lib/perms.mjs';
import { cleanAds } from '@/lib/ads.mjs';
import { getAds } from '@/lib/adsServer';
import { revalidatePath } from 'next/cache';

/**
 * Ρυθμίσεις AdSense: ΜΟΝΟ ο Superadmin. Ο κωδικός εκδότη (ca-pub-…) ορίζει σε ποιον πάνε τα χρήματα,
 * οπότε κανένας άλλος διαχειριστής δεν μπορεί να τον δει να αλλάζει ή να τον αλλάξει, ούτε καλώντας το API απευθείας.
 */
const onlySuper = (u) => { if (!isSuper(u)) throw json({ error: 'Μόνο ο Superadmin διαχειρίζεται τις διαφημίσεις.' }, 403); };
export const GET = route(async (_req, _c, user) => { onlySuper(user); return json({ settings: await getAds() }); }, { perm: 'settings' });
export const PUT = route(async (req, _c, user) => {
  onlySuper(user);
  const before = await getAds(), v = cleanAds(await body(req));
  await q("insert into settings(key, value) values('ads', $1::jsonb) on conflict (key) do update set value=excluded.value", [JSON.stringify(v)]);
  await logActivity(user, 'Διαφημίσεις AdSense', `${v.on ? 'ενεργές' : 'κλειστές'}${before.client !== v.client ? ` · κωδικός εκδότη: ${v.client || '—'}` : ''}`);
  try { revalidatePath('/', 'layout'); } catch {}
  return json({ settings: v });
}, { perm: 'settings' });
