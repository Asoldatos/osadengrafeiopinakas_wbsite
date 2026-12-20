/* =====================================================================================
   Διαφημίσεις Google AdSense: ρυθμίσεις (settings.key='ads') και κανόνες.
   Οι αναγνώστες μας είναι παιδιά 12–15 ετών, οπότε ΚΑΘΕ αίτημα διαφήμισης στέλνεται με
   «tag for age treatment» (παιδί ή έφηβος): η Google τότε δεν δείχνει διαφημίσεις με βάση
   ενδιαφέροντα/παρακολούθηση και φιλτράρει το περιεχόμενο. Δεν υπάρχει επιλογή να κλείσει.
   ===================================================================================== */
export const AD_PLACES = [
  ['article_top', 'Άρθρο: κάτω από το εξώφυλλο'],
  ['article_mid', 'Άρθρο: μέσα στο κείμενο'],
  ['article_end', 'Άρθρο: στο τέλος του κειμένου'],
  ['list', 'Λίστα άρθρων: ανάμεσα στις κάρτες'],
  ['home', 'Αρχική: ανάμεσα στις ενότητες'],
  ['footer', 'Όλες οι σελίδες: πάνω από το υποσέλιδο'],
];
/** Σελίδες όπου ΠΟΤΕ δεν μπαίνουν διαφημίσεις (πίνακας, λογαριασμοί, φόρμες, παιχνίδια παιδιών, giveaway). */
export const NO_AD_PATHS = [/^\/editor-panel/, /^\/account/, /^\/login/, /^\/play/, /^\/contact/, /^\/giveaway/, /^\/messages/, /^\/rooms/, /^\/newsletter/, /^\/unsubscribe/];
export const adsAllowedOn = (path = '/', landing = false) => !NO_AD_PATHS.some((r) => r.test(path)) && (landing || !/^\/welcome/.test(path));

export const ADS_DEFAULTS = {
  on: false, client: 'ca-pub-7899194454877427', verify: true, test: true, age: 1, label: 'Διαφήμιση', every: 6, midAfter: 4, landing: false,
  slots: Object.fromEntries(AD_PLACES.map(([k]) => [k, ''])),
  places: { article_top: false, article_mid: true, article_end: true, list: true, home: true, footer: false },
};
export const CLIENT_RE = /^ca-pub-\d{16}$/;
const SLOT_RE = /^\d{6,12}$/;
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>"]/g, '').trim().slice(0, n) : '');

export function cleanAds(v = {}) {
  const D = ADS_DEFAULTS, o = v && typeof v === 'object' ? v : {};
  // χωρίς αποθηκευμένη τιμή → ο κωδικός του osaden· κενό που έσβησε ο Superadmin → κανένας
  const raw = (o.client === undefined ? D.client : str(o.client, 40)).replace(/^pub-/, 'ca-pub-'), client = CLIENT_RE.test(raw) ? raw : '';
  const slots = {}, places = {};
  for (const [k] of AD_PLACES) { const s = str(o.slots?.[k], 14); slots[k] = SLOT_RE.test(s) ? s : ''; places[k] = typeof o.places?.[k] === 'boolean' ? o.places[k] : D.places[k]; }
  const n = (x, a, b, d) => { const y = Math.round(Number(x)); return Number.isFinite(y) ? Math.min(b, Math.max(a, y)) : d; };
  return {
    on: !!client && o.on === true, client, verify: !!client && (typeof o.verify === 'boolean' ? o.verify : D.verify), test: typeof o.test === 'boolean' ? o.test : D.test,
    age: o.age === 2 ? 2 : 1,                        // 1 = παιδί, 2 = έφηβος· ποτέ «χωρίς ηλικία»
    label: str(o.label, 30) || D.label, every: n(o.every, 3, 24, D.every), midAfter: n(o.midAfter, 2, 20, D.midAfter),
    landing: o.landing === true, slots, places,
  };
}
/** Ποια θέση δείχνεται: ενεργή καμπάνια + θέση ανοιχτή + έχει κωδικό μονάδας. */
export const adSlot = (A, place) => (A?.on && A.places[place] && A.slots[place] ? { client: A.client, slot: A.slots[place], age: A.age, test: A.test, label: A.label, landing: A.landing, place } : null);
/** Γραμμή του ads.txt για τη Google (f08c47fec0942fa0 = το επίσημο αναγνωριστικό της Google). */
export const adsTxt = (client) => (CLIENT_RE.test(client || '') ? `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n` : '');
/** Χωρίζει το HTML του άρθρου μετά την παράγραφο n, για διαφήμιση «μέσα στο κείμενο». Αν είναι μικρό, δεν χωρίζει. */
export function splitHtml(html = '', n = 4) {
  const re = /<\/(p|ul|ol|blockquote|figure|h2|h3)>/gi; let m, i = 0, cut = -1;
  while ((m = re.exec(html))) { if (++i === n) { cut = m.index + m[0].length; break; } }
  if (cut < 0) return [html, ''];
  let rest = html.slice(cut); const total = (rest.match(re) || []).length;
  if (total < 2) return [html, ''];                  // λίγο κείμενο μετά: όχι διαφήμιση στο τέλος-σχεδόν
  return [html.slice(0, cut), rest];
}
