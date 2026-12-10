'use client';
import { Suspense } from 'react';
import GiveawaysAdmin from '@/components/admin/GiveawaysAdmin';
export default function Page() {
  return (<><h1>Giveaways</h1><p className="muted">Εμφανίζονται στη σελίδα <a href="/contact" target="_blank" rel="noreferrer">Επικοινωνία</a>. Κάθε συμμετοχή ανοίγει μόνιμη συζήτηση με τη σύνταξη.</p>
    <Suspense fallback={<p className="muted">Φόρτωση…</p>}><GiveawaysAdmin /></Suspense></>);
}
