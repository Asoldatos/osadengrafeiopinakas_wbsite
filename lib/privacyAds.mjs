/* =====================================================================================
   Σελίδα «Απόρρητο»: όταν είναι ρυθμισμένο το Google AdSense, το κείμενο ενημερώνεται
   αυτόματα (χωρίς να χρειάζεται αλλαγή στη βάση): η φράση «δεν χρησιμοποιούμε cookies
   διαφημίσεων» αντικαθίσταται με την ενημέρωση για τις διαφημίσεις, και η Google
   προστίθεται στις «Υπηρεσίες τρίτων». Αν ο διαχειριστής έχει ήδη γράψει κάτι για το
   AdSense στη σελίδα, δεν αλλάζει τίποτα.
   ===================================================================================== */
export const ADS_PRIVACY_HTML = '<p>Για να καλύπτουμε τα έξοδα λειτουργίας, ο ιστότοπος μπορεί να δείχνει διαφημίσεις μέσω του <strong>Google AdSense</strong>. Η Google και οι συνεργάτες της μπορεί να χρησιμοποιούν cookies ή παρόμοιες τεχνολογίες για να προβάλλουν διαφημίσεις και να μετρούν την απόδοσή τους. Επειδή οι αναγνώστες μας είναι κυρίως ανήλικοι, όλες οι διαφημίσεις ζητούνται ως «για παιδιά»: <strong>δεν είναι εξατομικευμένες</strong>, δεν βασίζονται στα ενδιαφέροντά σου και δεν χρησιμοποιούνται για παρακολούθηση.</p><p>Οι επισκέπτες από την Ευρώπη βλέπουν μήνυμα συγκατάθεσης και μπορούν να επιλέξουν ή να αλλάξουν τις προτιμήσεις τους. Περισσότερα για το πώς η Google χρησιμοποιεί δεδομένα: <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">policies.google.com/technologies/partner-sites</a>.</p><p>Οι διαφημίσεις έχουν πάντα την ετικέτα «Διαφήμιση» και δεν εμφανίζονται ποτέ στα παιχνίδια, στη φόρμα επικοινωνίας, στους λογαριασμούς μαθητών ή στο giveaway.</p>';
const NO_ADS_RE = /\s*Δεν χρησιμοποιούμε cookies διαφημίσεων ή παρακολούθησης\.?/;
const THIRD_RE = /(<h2>\s*Υπηρεσίες τρίτων\s*<\/h2>\s*<p>[\s\S]*?)(\.?)(<\/p>)/;

/** html: το κείμενο της σελίδας. Επιστρέφει το ενημερωμένο κείμενο (ή το ίδιο, αν δεν χρειάζεται αλλαγή). */
export function withAdsPrivacy(html = '') {
  if (!html || /adsense/i.test(html)) return html;
  let out = html, done = false;
  if (NO_ADS_RE.test(out)) {
    // κλείνει την παράγραφο του cookie συνεδρίας και βάζει από κάτω την ενημέρωση για τις διαφημίσεις
    out = out.replace(/(<p>[^<]*?)\s*Δεν χρησιμοποιούμε cookies διαφημίσεων ή παρακολούθησης\.?\s*(<\/p>)/, '$1$2' + ADS_PRIVACY_HTML);
    if (out === html) out = html.replace(NO_ADS_RE, '');      // η φράση ήταν σε άλλη μορφή: τουλάχιστον να μη λέει το αντίθετο
    done = out.includes('Google AdSense');
  }
  if (THIRD_RE.test(out)) out = out.replace(THIRD_RE, '$1, ενώ για τις διαφημίσεις χρησιμοποιείται το Google AdSense της Google Ireland Ltd.$3');
  if (!done) out += `<h2>Διαφημίσεις</h2>${ADS_PRIVACY_HTML}`;
  return out;
}
/** Εφαρμόζει την αλλαγή στις ενότητες «custom» της σελίδας (μόνο στην τελευταία προστίθεται νέα ενότητα, αν χρειαστεί). */
export function privacySections(sections = []) {
  const idx = sections.map((s, i) => (s?.type === 'custom' && !s.hidden ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return sections;
  const all = idx.map((i) => sections[i].props?.html || '').join('');
  if (/adsense/i.test(all)) return sections;
  const hit = idx.find((i) => NO_ADS_RE.test(sections[i].props?.html || '')) ?? idx[idx.length - 1];
  return sections.map((s, i) => (i === hit ? { ...s, props: { ...s.props, html: withAdsPrivacy(s.props?.html || '') } } : s));
}
