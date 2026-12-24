'use client';
import Crud from './Crud';
import DirectEmailActions from './DirectEmailActions';
import RecipientPicker from './RecipientPicker';

const MOODS = { wave: 'Χαιρετά', happy: 'Χαρούμενος', celebrate: 'Πανηγυρίζει', reading: 'Διαβάζει', confused: 'Μπερδεμένος', phone: 'Με κινητό', work: 'Δουλεύει (με κράνος)', oops: 'Ωχ!' };
const fields = [
  { k: 'to_email', label: 'Παραλήπτης', t: 'custom', render: (p) => <RecipientPicker {...p} /> },
  { k: 'to_name', label: 'Όνομα', t: 'static' },
  { k: 'subject', label: 'Θέμα του email', t: 'text' }, { k: 'preheader', label: 'Σύντομη περίληψη (φαίνεται δίπλα στο θέμα στα εισερχόμενα)', t: 'text' },
  { k: 'theme_slug', label: 'Θέμα εμφάνισης του email', t: 'select', opts: [{ v: '', l: 'Κανονικό' }, { v: 'christmas', l: 'Χριστουγεννιάτικο' }] },
  { k: 'header_image', label: 'Εικόνα κεφαλίδας (προαιρετική)', t: 'image', noVideo: true },
  { k: 'body_html', label: 'Κείμενο (τίτλοι, περιγραφές, εικόνες)', t: 'html' },
  { k: 'mascot_mood', label: 'Διάθεση του Κιμωλάκη', t: 'select', opts: Object.entries(MOODS).map(([v, l]) => ({ v, l })) },
  { k: 'mascot_text', label: 'Τι λέει ο Κιμωλάκης;', t: 'area', rows: 2, hint: 'Φυσαλίδα δίπλα στον Κιμωλάκη. Κενό = χωρίς φυσαλίδα.' },
  { k: 'cta_label', label: 'Κύριο κουμπί: κείμενο (προαιρετικό)', t: 'text' }, { k: 'cta_url', label: 'Κύριο κουμπί: σύνδεσμος (https://…)', t: 'url' },
  { k: 'buttons', label: 'Επιπλέον κουμπιά (ένα ανά γραμμή: Ετικέτα | https://…)', t: 'linkLines' },
  { k: 'decor_snow', label: 'Χιονονιφάδες στην κεφαλίδα (χριστουγεννιάτικο θέμα)', t: 'bool' }, { k: 'decor_garland', label: 'Γιρλάντα στην κορυφή', t: 'bool' }, { k: 'decor_candy', label: 'Ριγέ διαχωριστικά', t: 'bool' },
  { k: 'track_code', label: 'Αριθμός παρακολούθησης δώρου (προαιρετικό)', t: 'text', hint: 'Αν τον βάλεις, το email δείχνει τον αριθμό και κουμπί για τη σελίδα παρακολούθησης. Οι αριθμοί φτιάχνονται στο «Παρακολούθηση δώρων».' },
  { k: 'track_advance', label: 'Αυτό είναι το email με τον κωδικό: με την αποστολή, η παρακολούθηση γίνεται «Το email στάλθηκε»', t: 'bool', when: (f) => !!String(f.track_code || '').trim() },
  { k: 'note', label: 'Σημείωση για τη σύνταξη (δεν στέλνεται)', t: 'area', rows: 2 },
];
const SL = { draft: ['Πρόχειρο', 'draft'], sending: ['Αποστέλλεται', 'draft'], sent: ['Εστάλη', 'published'], failed: ['Απέτυχε', 'failed'] };
const columns = [
  { k: 'to', label: 'Προς', render: (r) => r.to_email ? <><b>{r.to_name || r.to_email}</b>{r.to_name && <><br /><small>{r.to_email}</small></>}</> : <span className="muted">— χωρίς παραλήπτη —</span> },
  { k: 'subject', label: 'Θέμα', render: (r) => <>{r.subject || <span className="muted">(χωρίς θέμα)</span>}{r.note && <><br /><small className="muted">{r.note}</small></>}</> },
  { k: 'st', label: 'Κατάσταση', render: (r) => <><span className={`pill ${SL[r.status]?.[1]}`}>{SL[r.status]?.[0] || r.status}</span>{r.status === 'failed' && r.error && <><br /><small className="bad">{r.error}</small></>}</> },
  { k: 'sent_at', label: 'Εστάλη', render: (r) => r.sent_at ? <>{new Date(r.sent_at).toLocaleString('el-GR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Athens' })}{r.sent_by_name && <><br /><small>από {r.sent_by_name}</small></>}</> : '—' },
];

export default function DirectEmailAdmin({ canSend, myEmail, initialNew }) {
  return (
    <Crud noToggle resource="direct_emails" noun="προσωπικό email" fields={fields} columns={columns} initialNew={initialNew}
      defaults={{ to_email: '', to_name: '', subject: '', preheader: '', theme_slug: '', header_image: '', body_html: '<p></p>', mascot_mood: 'wave', mascot_text: '', cta_label: '', cta_url: '', buttons: [], decor_snow: false, decor_garland: false, decor_candy: false, note: '', track_code: '', track_advance: false }}
      extraActions={(r, reload) => <DirectEmailActions row={r} reload={reload} canSend={canSend} myEmail={myEmail} />} />
  );
}
