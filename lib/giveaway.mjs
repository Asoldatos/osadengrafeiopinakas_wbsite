/* =====================================================================================
   Giveaway: κοινά δεδομένα για διακομιστή ΚΑΙ σελίδες (κατάλογος δωροκαρτών, έτοιμα στυλ, έλεγχοι).
   Τα σήματα των εταιρειών ΔΕΝ ζωγραφίζονται: κάθε κάρτα έχει χρώματα + όνομα και η σύνταξη μπορεί να ανεβάσει δική της εικόνα.
   ===================================================================================== */
export const GW_CATEGORIES = {
  games: { label: 'Δωροκάρτες παιχνιδιών', short: 'Παιχνίδια', blurb: 'Για κονσόλα, υπολογιστή ή κινητό.' },
  stores: { label: 'Δωροκάρτες καταστημάτων', short: 'Καταστήματα', blurb: 'Για αγορές σε φυσικό κατάστημα ή online.' },
};
export const GW_CARDS = [
  { id: 'roblox', cat: 'games', name: 'Roblox', note: 'Robux και Premium στο Roblox', c1: '#E2231A', c2: '#3A0B0A' },
  { id: 'steam', cat: 'games', name: 'Steam', note: 'Παιχνίδια για υπολογιστή στο Steam', c1: '#1B2838', c2: '#2A75A8' },
  { id: 'nintendo', cat: 'games', name: 'Nintendo eShop', note: 'Παιχνίδια για Nintendo Switch', c1: '#E60012', c2: '#8C000B' },
  { id: 'xbox', cat: 'games', name: 'Xbox', note: 'Παιχνίδια, Game Pass και περιεχόμενο Xbox', c1: '#107C10', c2: '#0B3D0B' },
  { id: 'epic', cat: 'games', name: 'Epic Games', note: 'Παιχνίδια και V-Bucks στο Epic Games Store', c1: '#2F2F2F', c2: '#0A0A0A' },
  { id: 'playstation', cat: 'games', name: 'PlayStation Store', note: 'Παιχνίδια και περιεχόμενο PlayStation', c1: '#0070D1', c2: '#00246B' },
  { id: 'public', cat: 'stores', name: 'Public', note: 'Βιβλία, τεχνολογία, παιχνίδια και άλλα στα Public', c1: '#E4002B', c2: '#6E0016' },
  { id: 'plaisio', cat: 'stores', name: 'Πλαίσιο', note: 'Τεχνολογία, υπολογιστές και είδη γραφείου', c1: '#0A57B5', c2: '#062B5C' },
];
export const GW_STYLES = {
  festive: { label: 'Γιορτινό', desc: 'Κόκκινο, πράσινο, χιόνι και χρυσό' },
  neon: { label: 'Νέον', desc: 'Σκούρο φόντο, λάμψεις μωβ και γαλάζιου' },
  gold: { label: 'Χρυσό', desc: 'Μαύρο και χρυσό, σαν πολυτελές δώρο' },
  chalk: { label: 'Πίνακας', desc: 'Το πράσινο του πίνακα με κιμωλίες' },
  candy: { label: 'Καραμέλα', desc: 'Ροζ, γαλάζιο και κίτρινο, χαρούμενο' },
};
export const REVEAL_DEFAULT = '2026-12-23T16:00:00.000Z';   // 23 Δεκεμβρίου 2026, 18:00 ώρα Ελλάδας
export const GW_DEFAULTS = {
  title: 'Το Μυστικό των Χριστουγέννων', subtitle: 'Βρες τις κρυμμένες λέξεις και κέρδισε ένα μυστήριο δώρο!', body: '', style: 'festive', accent: '', cover: '',
  prize: 'Δωροκάρτα 10 €', value: '10 €', ends_at: REVEAL_DEFAULT, status: 'draft',
  config: { visible: true, reveal_at: REVEAL_DEFAULT, youtube: '', email: 'contact@osaden.gr', phone: '6946335528', words: { count: 0, answers: [] }, terms: '',
    rules: 'Βρες τις λέξεις που έχουν κρυφτεί στην ανακοίνωση και στείλ’ όσες βρήκες από τη φόρμα. Κερδίζει η πρώτη συμμετοχή με όλες σωστές. Αν δεν τις βρει κανείς όλες, γίνεται κλήρωση ζωντανά ανάμεσα σε όλες τις συμμετοχές. Ο νικητής και το δώρο αποκαλύπτονται ζωντανά στο YouTube.', cards: {} },
};
export const GW_STEPS = ['choose', 'review1', 'contact', 'review2', 'done'];
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
export const cleanPhone = (p) => String(p || '').replace(/[^\d+]/g, '').slice(0, 16);
export const phoneOk = (p) => /^(\+?30)?(69\d{8}|2\d{9})$/.test(cleanPhone(p)) || /^\+\d{9,15}$/.test(cleanPhone(p));
export const fmtPhone = (p) => { const d = cleanPhone(p); return /^69\d{8}$/.test(d) ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d; };
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const urlOk = (u) => !u || /^(\/|https:\/\/)[^\s"'<>]*$/.test(u);
const colorOk = (c) => /^#[0-9a-fA-F]{6}$/.test(c || '');

/** Οι κάρτες όπως τις όρισε η σύνταξη (ενεργές, εικόνα, σημείωση, χρώματα). */
export function cardsFor(config = {}) {
  const o = config.cards || {};
  return GW_CARDS.map((c) => { const x = o[c.id] || {}; return { ...c, on: x.on !== false, img: urlOk(x.img) ? x.img || '' : '', note: x.note ? str(x.note, 120) : c.note, c1: colorOk(x.c1) ? x.c1 : c.c1, c2: colorOk(x.c2) ? x.c2 : c.c2 }; });
}
/** Καθαρισμός ρυθμίσεων giveaway από τον πίνακα. */
export function cleanGiveaway(b = {}) {
  const cfg = b.config || {}, cards = {};
  for (const c of GW_CARDS) { const x = (cfg.cards || {})[c.id] || {}; cards[c.id] = { on: x.on !== false, img: urlOk(x.img) ? str(x.img, 500) : '', note: str(x.note, 120), c1: colorOk(x.c1) ? x.c1 : '', c2: colorOk(x.c2) ? x.c2 : '' }; }
  const ends = b.ends_at ? new Date(b.ends_at) : null, rev = cfg.reveal_at ? new Date(cfg.reveal_at) : null;
  const count = Math.max(0, Math.min(30, parseInt(cfg.words?.count, 10) || 0));
  const answers = (Array.isArray(cfg.words?.answers) ? cfg.words.answers : String(cfg.words?.answers || '').split('\n')).map((x) => str(x, 60)).filter(Boolean).slice(0, 30);
  return {
    title: str(b.title, 120) || GW_DEFAULTS.title, subtitle: str(b.subtitle, 200), body: str(b.body, 3000),
    style: GW_STYLES[b.style] ? b.style : 'festive', accent: colorOk(b.accent) ? b.accent : '', cover: urlOk(b.cover) ? str(b.cover, 500) : '',
    prize: str(b.prize, 120) || GW_DEFAULTS.prize, value: str(b.value, 40) || GW_DEFAULTS.value,
    ends_at: ends && !isNaN(ends) ? ends.toISOString() : null,
    status: ['draft', 'open', 'closed', 'drawn'].includes(b.status) ? b.status : 'draft',
    config: { visible: cfg.visible !== false, reveal_at: rev && !isNaN(rev) ? rev.toISOString() : REVEAL_DEFAULT,
      youtube: /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/[^\s"'<>]*$/.test(cfg.youtube || '') ? cfg.youtube : '',
      words: { count: Math.max(count, answers.length), answers }, terms: str(cfg.terms, 20000),
      email: EMAIL_RE.test(cfg.email || '') ? cfg.email : GW_DEFAULTS.config.email, phone: cleanPhone(cfg.phone) || GW_DEFAULTS.config.phone, rules: str(cfg.rules, 1500) || GW_DEFAULTS.config.rules, cards },
  };
}
/** Σύγκριση λέξεων χωρίς τόνους, κεφαλαία, κενά και τελικό σίγμα. */
export const normWord = (w) => String(w || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}]+/gu, '');
/** Αν όλες οι λέξεις είναι σωστές (με οποιαδήποτε σειρά). null αν η σύνταξη δεν έχει δώσει τις σωστές απαντήσεις. */
export function checkAnswers(given = [], correct = []) {
  if (!correct.length) return null;
  const want = correct.map(normWord).sort(), got = given.map(normWord).filter(Boolean).sort();
  return want.length === got.length && want.every((w, i) => w === got[i]);
}
/** Πόσες από τις λέξεις είναι σωστές (κάθε σωστή μετράει μία φορά). null αν δεν υπάρχουν σωστές απαντήσεις. */
export function scoreAnswers(given = [], correct = []) {
  if (!correct.length) return null;
  const left = correct.map(normWord); let n = 0;
  for (const g of given.map(normWord).filter(Boolean)) { const i = left.indexOf(g); if (i >= 0) { left.splice(i, 1); n++; } }
  return n;
}
/** Πριν την αποκάλυψη, το δώρο μένει μυστικό. */
export const revealed = (cfg = {}, now = Date.now()) => new Date(cfg.reveal_at || REVEAL_DEFAULT).getTime() <= now;
export const fmtWhen = (iso) => { try { return new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)); } catch { return ''; } };
export const money0 = '0,00 €';

/* ---------------- Καμπάνια προβολής (μπάρα, αναδυόμενο, κουμπί, διαφημίσεις μέσα στον ιστότοπο) ---------------- */
/** Περιοχές του ιστότοπου όπου μπορεί να τρέξει διαφήμιση. */
export const PROMO_AREAS = {
  home: { label: 'Αρχική', short: 'Αρχική' },
  list: { label: 'Λίστα άρθρων και κατηγορίες', short: 'Λίστα άρθρων' },
  target: { label: 'Το άρθρο του διαγωνισμού', short: 'Άρθρο διαγ.' },
  article: { label: 'Τα υπόλοιπα άρθρα', short: 'Άλλα άρθρα' },
  editions: { label: 'Εφημερίδα (τεύχη)', short: 'Τεύχη' },
  play: { label: 'Παιχνίδια', short: 'Παιχνίδια' },
  videos: { label: 'Βίντεο', short: 'Βίντεο' },
  community: { label: 'Λογαριασμός, μηνύματα, αίθουσες', short: 'Κοινότητα' },
  contact: { label: 'Επικοινωνία (φόρμα συμμετοχής)', short: 'Επικοινωνία' },
  other: { label: 'Όλες οι άλλες σελίδες', short: 'Άλλες' },
};
const ALL = Object.keys(PROMO_AREAS);
/** Είδη διαφήμισης και σε ποιες περιοχές επιτρέπεται το καθένα (allow) / είναι ανοιχτό αρχικά (def). */
export const PROMO_ADS = {
  bar: { label: 'Μπάρα στην κορυφή', desc: 'Λωρίδα με αντίστροφη μέτρηση.', allow: ALL, def: ALL.filter((a) => a !== 'contact') },
  popup: { label: 'Αναδυόμενο παράθυρο', desc: 'Λίγα δευτερόλεπτα μετά το άνοιγμα της σελίδας.', allow: ALL.filter((a) => a !== 'target' && a !== 'contact'), def: ALL.filter((a) => a !== 'target' && a !== 'contact') },
  fab: { label: 'Κουμπί «Διαγωνισμός»', desc: 'Κάτω αριστερά· στο άρθρο του διαγωνισμού γίνεται «Στείλε τις λέξεις».', allow: ALL.filter((a) => a !== 'contact'), def: ALL.filter((a) => a !== 'contact') },
  card: { label: 'Κάρτα-διαφήμιση', desc: 'Μεγάλη κάρτα μέσα στη σελίδα.', allow: ['home', 'list', 'article'], def: ['home', 'list', 'article'] },
  guide: { label: 'Οδηγίες', desc: 'Σημείωση στην αρχή και «Στείλε τις λέξεις» στο τέλος του άρθρου.', allow: ['target'], def: ['target'] },
};
/** Σε ποια περιοχή ανήκει μια διαδρομή (target: η διαδρομή του άρθρου του διαγωνισμού). */
export function areaOf(path = '', target = '') {
  const p = (String(path).split(/[?#]/)[0] || '/').replace(/\/+$/, '') || '/';
  if (p === '/') return 'home';
  if (target && p === target) return 'target';
  if (p === '/articles' || p.startsWith('/categories')) return 'list';
  if (p.startsWith('/articles/')) return 'article';
  if (p.startsWith('/editions')) return 'editions';
  if (p.startsWith('/play')) return 'play';
  if (p.startsWith('/videos')) return 'videos';
  if (/^\/(account|messages|rooms)(\/|$)/.test(p)) return 'community';
  if (p.startsWith('/contact')) return 'contact';
  return 'other';
}
/** Πίνακας «ποια διαφήμιση τρέχει πού». Δέχεται και τις παλιές ρυθμίσεις (place) για συμβατότητα. */
export function cleanGrid(c = {}) {
  const old = c.place || null, grid = {};
  for (const [ad, x] of Object.entries(PROMO_ADS)) {
    grid[ad] = {};
    for (const a of x.allow) {
      const v = c.grid?.[ad]?.[a];
      let on = typeof v === 'boolean' ? v : x.def.includes(a);
      if (typeof v !== 'boolean' && old) {   // παλιά μορφή: ένα ναι/όχι ανά είδος
        if (ad === 'card') on = old[{ home: 'home', list: 'list', article: 'article' }[a]] !== false;
        else if (ad === 'guide') on = old.target !== false;
        else on = old[ad] !== false && x.def.includes(a);
      }
      grid[ad][a] = on;
    }
  }
  return grid;
}
export const adOn = (grid, ad, area) => !!grid?.[ad]?.[area];
export const PROMO_EVERY = { visit: 'Σε κάθε επίσκεψη', day: 'Μία φορά τη μέρα', once: 'Μόνο μία φορά' };
export const PROMO_TEXT = {
  bar: 'Χριστουγεννιάτικος διαγωνισμός: στείλε όσες κρυμμένες λέξεις βρεις και διεκδίκησε ένα δώρο για gamers και shoppers!',
  title: 'Κάτι κρύβεται στην εφημερίδα...',
  text: 'Κρύψαμε {n} λέξεις μέσα σε ένα άρθρο. Στείλε όσες βρεις: ο πρώτος με όλες σωστές κερδίζει, κι αν δεν τις βρει κανείς όλες, γίνεται κλήρωση ανάμεσα σε όλους! Το δώρο μένει μυστικό, αλλά θα ενθουσιάσει gamers και shoppers.',
  ctaArticle: 'Διάβασε το άρθρο',
  ctaSubmit: 'Στείλε τις λέξεις',
  note: 'Αυτό είναι το άρθρο του διαγωνισμού! Οι {n} κρυμμένες λέξεις είναι κάπου εδώ μέσα. Διάβασε προσεκτικά.',
};
/** Καθαρισμός ρυθμίσεων καμπάνιας. Το started_at ορίζεται ΜΟΝΟ από τον διακομιστή (πρώτη έναρξη). */
export function cleanCampaign(c = {}, prev = {}) {
  const text = {}; for (const [k, d] of Object.entries(PROMO_TEXT)) text[k] = str((c.text || {})[k], k === 'text' || k === 'note' ? 400 : 160) || d;
  const aid = parseInt(c.article_id, 10);
  return { on: !!c.on && aid > 0, article_id: aid > 0 ? aid : null, started_at: prev.started_at || null, grid: cleanGrid(c), every: PROMO_EVERY[c.every] ? c.every : 'day', delay: Math.max(1, Math.min(30, parseInt(c.delay, 10) || 4)), text };
}
/** {n} → πλήθος λέξεων. */
export const fillPromo = (t, n) => String(t || '').replace(/\{n\}/g, n ? String(n) : '').replace(/\s{2,}/g, ' ');

