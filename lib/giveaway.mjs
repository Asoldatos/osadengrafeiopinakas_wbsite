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
    rules: 'Βρες όλες τις λέξεις που έχουν κρυφτεί στην ανακοίνωση και στείλ’ τες από τη φόρμα. Κερδίζει η πρώτη πλήρης και σωστή συμμετοχή. Ο νικητής και το δώρο αποκαλύπτονται ζωντανά στο YouTube.', cards: {} },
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
/** Πριν την αποκάλυψη, το δώρο μένει μυστικό. */
export const revealed = (cfg = {}, now = Date.now()) => new Date(cfg.reveal_at || REVEAL_DEFAULT).getTime() <= now;
export const fmtWhen = (iso) => { try { return new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)); } catch { return ''; } };
export const money0 = '0,00 €';
