import { redirect } from 'next/navigation';
import { getAdmin, requireAdminPage } from '@/lib/auth';
import { MascotProvider } from '@/components/Mascot';
import './obs.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'ΟΔΓΠ Live', robots: { index: false, follow: false } };

/** osaden.gr/obs: χειριστήριο live + σενάριο, μόνο για διαχειριστές με δικαίωμα «community». */
export default async function ObsLayout({ children }) {
  if (!(await getAdmin())) redirect('/editor-panel/login?next=/obs');
  await requireAdminPage('community');
  return (
    <MascotProvider enabled={false} messages={{}}>
      <div className="obs-wrap">
        {children}
      </div>
    </MascotProvider>
  );
}
