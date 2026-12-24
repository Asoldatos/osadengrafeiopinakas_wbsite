import { requireAdminPage } from '@/lib/auth';
import { can } from '@/lib/perms.mjs';
import DirectEmailAdmin from '@/components/admin/DirectEmailAdmin';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Προσωπικά email' };
export default async function Page({ searchParams }) {
  const u = await requireAdminPage('newsletter');
  const to = String(searchParams?.to || '').slice(0, 200), name = String(searchParams?.name || '').slice(0, 120), subject = String(searchParams?.subject || '').slice(0, 200);
  const initialNew = to ? { to_email: to, to_name: name, subject } : null;
  return (<><h1>Προσωπικά email</h1>
    <p className="muted">Ένα μήνυμα σε <b>έναν</b> άνθρωπο (π.χ. στον νικητή ενός giveaway), με τον ίδιο επεξεργαστή και την ίδια εμφάνιση με το ενημερωτικό δελτίο. Γράψ' το, δες προεπισκόπηση, στείλε δοκιμή στον εαυτό σου και μετά «Αποστολή». Με την «Αντιγραφή» το ξαναχρησιμοποιείς για άλλον παραλήπτη. Οι απαντήσεις των ανθρώπων έρχονται στα «Αιτήματα επικοινωνίας».</p>
    <DirectEmailAdmin canSend={can(u, 'newsletter_send')} myEmail={u.email} initialNew={initialNew} /></>);
}
