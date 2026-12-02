import { getStudent } from './student';
import { getAdmin } from './auth';
import { roomSettings } from './rooms';
import { getSite } from './data';

/** Τι βλέπει ο επισκέπτης στη σελίδα αιθουσών (μπορεί να δημιουργήσει; είναι συνδεδεμένος;). */
export async function roomsProps() {
  const [cfg, st, staff, site] = await Promise.all([roomSettings(), getStudent().catch(() => null), getAdmin().catch(() => null), getSite().catch(() => ({}))]);
  return { enabled: cfg.enabled, canCreate: cfg.enabled && (!!staff || (!!st && cfg.studentsCreate)), signedIn: !!(st || staff), defaultName: st?.nickname || staff?.name || '', logo: site?.logoUrl || '/brand/logo_text.png', siteName: site?.name || '' };
}
