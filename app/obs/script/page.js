import Link from 'next/link';
import { OBS_SCRIPT_HTML } from '@/lib/obsScript';
export const metadata = { title: 'Σενάριο · ΟΔΓΠ Live', robots: { index: false, follow: false } };
export default function Page() {
  return (
    <main className="obs-script">
      <nav className="obs-nav"><Link href="/obs">‹ Χειριστήριο</Link></nav>
      <h1>Σενάριο live</h1>
      <div dangerouslySetInnerHTML={{ __html: OBS_SCRIPT_HTML }} />
    </main>
  );
}
