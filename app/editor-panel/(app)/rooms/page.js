'use client';
import RoomsAdmin from '@/components/admin/RoomsAdmin';
export default function Page() {
  return (<><h1>Ψηφιακές αίθουσες</h1><p className="muted">Online συναντήσεις με βίντεο, κοινά έγγραφα και εργασίες. Οι συμμετέχοντες μπαίνουν μόνο με τον προσωρινό σύνδεσμο πρόσκλησης, χωρίς λογαριασμό· αίθουσες δημιουργούν μόνο συνδεδεμένοι χρήστες (εδώ ή από τον λογαριασμό μαθητή, αν το επιτρέπεις).</p><RoomsAdmin /></>);
}
