import { redirect } from 'next/navigation';
import Login from '@/components/admin/Login';
import { getAdmin } from '@/lib/auth';
import { getSite } from '@/lib/data';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Σύνδεση' };
// επιστροφή μόνο σε δικές μας σελίδες (/obs…), ποτέ σε εξωτερικό σύνδεσμο
const safeNext = (n) => (typeof n === 'string' && /^\/obs(\/[a-z-]*)?$/.test(n) ? n : null);
export default async function Page({ searchParams }) {
  const next = safeNext(searchParams?.next);
  if (await getAdmin()) redirect(next || '/editor-panel');
  const s = await getSite();
  return <Login name={s.name} next={next} />;
}
