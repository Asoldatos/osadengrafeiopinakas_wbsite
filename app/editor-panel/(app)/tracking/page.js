import { requireAdminPage } from '@/lib/auth';
import GiftTracksAdmin from '@/components/admin/GiftTracksAdmin';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Παρακολούθηση δώρων' };
export default async function Page() {
  await requireAdminPage('community');
  return (<><h1>Παρακολούθηση δώρων</h1>
    <p className="muted">Κάθε δώρο έχει μια δημόσια σελίδα <b>osaden.gr/track/αριθμός</b> που ενημερώνεται ζωντανά. Άλλαξε το «Βήμα» και ο νικητής το βλέπει σε λίγα δευτερόλεπτα. Αν στο προσωπικό email με τον κωδικό βάλεις τον ίδιο αριθμό παρακολούθησης, με την αποστολή γίνεται αυτόματα «Το email στάλθηκε».</p>
    <GiftTracksAdmin /></>);
}
