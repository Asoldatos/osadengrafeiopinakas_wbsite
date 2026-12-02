import { redirect } from 'next/navigation';
// Οι αίθουσες ανοίγουν μόνο από προσωρινό σύνδεσμο (/r/…)· δεν υπάρχει πια ξεχωριστή σελίδα.
export default function Page() { redirect('/'); }
