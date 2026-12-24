import { redirect } from 'next/navigation';
import Mascot from '@/components/Mascot';
export const metadata = { title: 'Παρακολούθηση δώρου', robots: { index: false, follow: false } };
export default function Page({ searchParams }) {
  const n = String(searchParams?.n || '').replace(/\D/g, '');
  if (n.length >= 8) redirect(`/track/${n}`);
  return (
    <div className="wrap narrow page-pad gt">
      <header className="gt-head"><Mascot mood="reading" size={100} /><div><p className="gt-kicker">Παρακολούθηση δώρου</p><h1 className="h1">Πού είναι το δώρο μου;</h1>
        <p className="lede">Γράψε τον αριθμό παρακολούθησης από το email σου.</p></div></header>
      <form className="gt-find card" action="/track" method="get"><label htmlFor="n">Αριθμός παρακολούθησης</label>
        <div className="gt-find-row"><input id="n" name="n" inputMode="numeric" pattern="[0-9 ]{8,20}" placeholder="π.χ. 2819281028" required /><button className="btn btn-primary">Αναζήτηση</button></div></form>
    </div>
  );
}
