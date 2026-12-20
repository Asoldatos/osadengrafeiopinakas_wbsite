'use client';
import AdsAdmin from '@/components/admin/AdsAdmin';
export default function Page() {
  return (<><h1>Διαφημίσεις Google (AdSense)</h1>
    <p className="muted">Βγάλε έσοδα από τις επισκέψεις: η Google δείχνει διαφημίσεις στις θέσεις που διαλέγεις και σε πληρώνει για τις προβολές και τα κλικ. Μόνο ο Superadmin βλέπει και αλλάζει αυτή τη σελίδα.</p>
    <AdsAdmin /></>);
}
