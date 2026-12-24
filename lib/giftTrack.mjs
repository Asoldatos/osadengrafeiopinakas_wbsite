export const TRACK_STEPS = [
  { n: 1, t: 'Ο νικητής ανακοινώθηκε', d: 'Συγχαρητήρια! Κέρδισες το δώρο.' },
  { n: 2, t: 'Το δώρο αγοράστηκε', d: 'Η σύνταξη αγόρασε τη δωροκάρτα σου.' },
  { n: 3, t: 'Ετοιμάζεται το email', d: 'Ετοιμάζουμε το email με τον κωδικό και τις οδηγίες.' },
  { n: 4, t: 'Το email στάλθηκε', d: 'Έλεγξε τα εισερχόμενα (και τα ανεπιθύμητα) για τον κωδικό σου.' },
  { n: 5, t: 'Παραδόθηκε', d: 'Όλα έτοιμα. Καλή διασκέδαση!' },
];
/** Μόνο ό,τι επιτρέπεται να φανεί δημόσια: μικρό όνομα, δώρο, βήματα. Ποτέ email ή κωδικοί. */
export function publicTrack(r) {
  if (!r) return null;
  return { code: r.code, recipient: String(r.recipient || '').split(/\s+/)[0] || '', prize: r.prize, step: r.step, times: r.times || {}, eta: r.eta, note: r.public_note || '', updated_at: r.updated_at };
}
