/* =====================================================================================
   «Osaden Wrapped 2026»: θέμα άρθρου σαν διαδραστική ιστορία (σκηνές, εφέ, μουσική).
   Κοινό για διακομιστή, πίνακα σύνταξης και επισκέπτες: σκηνές, χρώματα, εφέ, καθαρισμός δεδομένων.
   ===================================================================================== */

/** Χρωματικές παλέτες (φόντο, κείμενο, τόνος Α, τόνος Β). Έντονοι, «σαν Wrapped» συνδυασμοί. */
/**
 * Παλέτες: ΟΛΕΣ είναι «υγρά ολογράμματα». ramp = 7 χρώματα από το πιο σκούρο στο πιο φωτεινό,
 * bias = πόσο φωτεινό είναι συνολικά, fg = χρώμα κειμένου, a/b/c = χρώματα λάμψης γύρω από τα γράμματα.
 */
export const PALETTES = {
  holo: { label: 'Ολόγραμμα', fg: '#0B0B0B', a: '#2FE07A', b: '#E5483A', c: '#2E6BFF', bias: 0.07, ramp: ['#0B0A08', '#5A1A12', '#E5483A', '#2FE07A', '#2E6BFF', '#B9A8FF', '#EEF6FF'] },
  coral: { label: 'Κοραλί', fg: '#0B0B0B', a: '#4CC9C6', b: '#FF6A5C', c: '#8E86FF', bias: 0.04, ramp: ['#1B1E07', '#5F6A1B', '#FF6A5C', '#8E86FF', '#4CC9C6', '#9DF0F0', '#EEFBFF'] },
  party: { label: 'Party (λωρίδες)', fg: '#0B0B0B', a: '#4CC9C6', b: '#FF6A5C', c: '#6B78FF', streak: true, bias: 0, ramp: ['#101206', '#4E5A17', '#FF6A5C', '#8E86FF', '#4CC9C6', '#A8F2EE', '#F0FCFF'] },
  acid: { label: 'Λάιμ', fg: '#0B0B0B', a: '#C8F560', b: '#1ED760', c: '#2E6BFF', bias: 0.06, ramp: ['#071108', '#0E4D2A', '#1ED760', '#C8F560', '#F6FF9E', '#BFF7FF', '#FFFFFF'] },
  mint: { label: 'Μέντα + λιλά', fg: '#0B0B0B', a: '#4CC9C6', b: '#B49CFF', c: '#2E6BFF', bias: 0.08, ramp: ['#041312', '#0B4A4A', '#4CC9C6', '#9DF0F0', '#B49CFF', '#E9E2FF', '#FFFFFF'] },
  sunset: { label: 'Ηλιοβασίλεμα', fg: '#0B0B0B', a: '#FFD84D', b: '#FF3D7F', c: '#FF8A3D', bias: 0.05, ramp: ['#140608', '#5A1220', '#FF3D7F', '#FF8A3D', '#FFD84D', '#FFF1B8', '#FFFFFF'] },
  bubble: { label: 'Τσιχλόφουσκα', fg: '#0B0B0B', a: '#FF6FB5', b: '#8E86FF', c: '#FFD84D', bias: 0.08, ramp: ['#1A0612', '#6B1A4A', '#FF6FB5', '#FFB3DA', '#8E86FF', '#DCD6FF', '#FFFFFF'] },
  ultra: { label: 'Υπεριώδες (σκούρο)', fg: '#FFFFFF', a: '#FF6FB5', b: '#6B4BFF', c: '#4CE0F5', bias: -0.16, ramp: ['#05030F', '#0D0830', '#22145E', '#3B1F8C', '#6B4BFF', '#C13DFF', '#FF6FB5'] },
  noir: { label: 'Νύχτα + νέον (σκούρο)', fg: '#FFFFFF', a: '#1ED760', b: '#2E6BFF', c: '#FF6FB5', bias: -0.24, ramp: ['#000000', '#07070A', '#121218', '#1ED760', '#C8F560', '#2E6BFF', '#FF6FB5'] },
  chalk: { label: 'Πίνακας (σκούρο)', fg: '#FFFFFF', a: '#FFC21F', b: '#2FE07A', c: '#9BF0C8', bias: -0.12, ramp: ['#04100A', '#0A2418', '#123A2A', '#1E5A40', '#2F7D5E', '#3FA37A', '#FFC21F'] },
};
for (const p of Object.values(PALETTES)) p.bg = p.ramp[Math.max(0, Math.min(6, Math.round(3 + p.bias * 10)))];
/** Παλιά ονόματα παλετών → νέα (για ιστορίες που φτιάχτηκαν πριν). */
const PAL_ALIAS = { violet: 'ultra', midnight: 'noir', ink: 'noir', lime: 'acid', pink: 'bubble', blue: 'mint', orange: 'sunset', lilac: 'mint', cream: 'holo', forest: 'chalk', night: 'ultra', red: 'sunset' };
export const palKey = (k) => (PALETTES[k] ? k : PAL_ALIAS[k] || null);

/** Εφέ φόντου (καμβάς). Όλα «πάλλονται» με τη μουσική όταν υπάρχει. */
export const FX = {
  none: { label: 'Μόνο υγρό ολόγραμμα', desc: 'Καθαρό, ρέον χρώμα με κόκκο.' },
  contour: { label: '+ Ισοϋψείς (χάρτης)', desc: 'Λεπτές γραμμές σαν τοπογραφικός χάρτης, πάνω από το χρώμα.' },
  rings: { label: '+ Κύματα ήχου', desc: 'Δαχτυλίδια από το κέντρο σε κάθε χτύπο.' },
  globe: { label: '+ Υδρόγειος', desc: 'Κομμάτια που ενώνονται σε κύκλο και πάλλονται.' },
  iris: { label: '+ Κορδέλες φωτός', desc: 'Καμπύλες πάνω και κάτω που ανοίγουν στον ρυθμό.' },
};
const FX_ALIAS = { liquid: 'none', aura: 'none' };

/**
 * Τύποι σκηνών. fields: τι συμπληρώνει η σύνταξη. def: προεπιλεγμένο περιεχόμενο.
 * Τύποι πεδίων: text, area, num, image, list (με sub πεδία), links.
 */
export const SCENES = {
  intro: { label: 'Εισαγωγή', desc: 'Μεγάλος τίτλος που «χτίζεται» γράμμα γράμμα.', dur: 6, pal: 'holo', fx: 'none',
    fields: [['kicker', 'text', 'Μικρό κείμενο πάνω'], ['title', 'text', 'Τίτλος'], ['sub', 'area', 'Υπότιτλος']],
    def: { kicker: 'Όσα δεν γράφει ο πίνακας', title: '2026 Wrapped', sub: 'Η χρονιά της εφημερίδας, όπως δεν την έχεις ξαναδεί.' } },
  statement: { label: 'Φράσεις', desc: 'Λέξεις που μπαίνουν μία μία, με έμφαση σε μία.', dur: 6, pal: 'coral', fx: 'none',
    fields: [['lines', 'area', 'Γραμμές (μία ανά σειρά)'], ['hl', 'text', 'Λέξη με έμφαση']],
    def: { lines: 'Όλα ξεκίνησαν\nμε ένα κενό\nπίνακα.', hl: 'πίνακα' } },
  number: { label: 'Μεγάλος αριθμός', desc: 'Ένας αριθμός που μετράει προς τα πάνω, γιγάντιος.', dur: 7, pal: 'ultra', fx: 'rings',
    fields: [['pre', 'text', 'Πριν τον αριθμό'], ['value', 'num', 'Αριθμός'], ['unit', 'text', 'Μονάδα'], ['post', 'area', 'Μετά']],
    def: { pre: 'Φέτος διαβάσατε', value: 12480, unit: 'λεπτά', post: 'Αυτό είναι πάνω από 8 μέρες χωρίς διάλειμμα.' } },
  top: { label: 'Τοπ 5', desc: 'Λίστα που κατεβαίνει, με το Νο1 μεγάλο.', dur: 8, pal: 'mint', fx: 'none',
    fields: [['title', 'text', 'Τίτλος'], ['items', 'list', 'Στοιχεία', [['label', 'text', 'Όνομα'], ['meta', 'text', 'Λεπτομέρεια'], ['image', 'image', 'Εικόνα']]]],
    def: { title: 'Τα άρθρα που λατρέψατε', items: [{ label: 'Το πρώτο μας τεύχος', meta: '1.204 αναγνώσεις' }, { label: 'Συνέντευξη με τον διευθυντή', meta: '980 αναγνώσεις' }, { label: 'Οι καλύτερες συνταγές', meta: '760 αναγνώσεις' }, { label: 'Ταξίδι στο παρελθόν', meta: '512 αναγνώσεις' }, { label: 'Μυστικά του σχολείου', meta: '488 αναγνώσεις' }] } },
  cards: { label: 'Κάρτες συλλογής', desc: 'Ένα πακέτο ανοίγει και οι κάρτες γυρίζουν μία μία.', dur: 9, pal: 'party', fx: 'none',
    fields: [['title', 'text', 'Τίτλος'], ['items', 'list', 'Κάρτες', [['label', 'text', 'Όνομα'], ['meta', 'text', 'Ρόλος'], ['stat', 'text', 'Στατιστικό'], ['image', 'image', 'Φωτογραφία']]]],
    def: { title: 'Η ομάδα του 2026', items: [{ label: 'Η Σύνταξη', meta: 'Γράφει', stat: '42 άρθρα' }, { label: 'Οι Γραφίστες', meta: 'Σχεδιάζει', stat: '120 εικόνες' }, { label: 'Οι Αναγνώστες', meta: 'Εσύ!', stat: '∞ αγάπη' }] } },
  receipt: { label: 'Απόδειξη', desc: 'Μια απόδειξη που «τυπώνεται» με τα νούμερα της χρονιάς.', dur: 8, pal: 'acid', fx: 'contour',
    fields: [['title', 'text', 'Τίτλος'], ['items', 'list', 'Γραμμές', [['label', 'text', 'Περιγραφή'], ['meta', 'text', 'Τιμή']]], ['total', 'text', 'Σύνολο (περιγραφή)'], ['totalValue', 'text', 'Σύνολο (τιμή)'], ['foot', 'text', 'Υποσημείωση']],
    def: { title: 'ΑΠΟΔΕΙΞΗ 2026', items: [{ label: 'Τεύχη', meta: '4' }, { label: 'Άρθρα', meta: '42' }, { label: 'Συνεντεύξεις', meta: '7' }, { label: 'Ξενύχτια', meta: '∞' }], total: 'ΣΥΝΟΛΟ', totalValue: '1 χρονιά', foot: 'Ευχαριστούμε που διαβάζετε!' } },
  timeline: { label: 'Η ιστορία μας', desc: 'Γραμμή χρόνου που σχεδιάζεται με ημερομηνίες.', dur: 9, pal: 'noir', fx: 'contour',
    fields: [['title', 'text', 'Τίτλος'], ['items', 'list', 'Στιγμές', [['label', 'text', 'Ημερομηνία'], ['meta', 'text', 'Τι έγινε']]]],
    def: { title: 'Πώς ξεκίνησαν όλα', items: [{ label: 'Σεπτέμβριος', meta: 'Η πρώτη συνάντηση της ομάδας' }, { label: 'Οκτώβριος', meta: 'Γράφουμε τα πρώτα άρθρα' }, { label: 'Νοέμβριος', meta: 'Το osaden.gr ανοίγει' }, { label: 'Δεκέμβριος', meta: 'Ο πρώτος μας διαγωνισμός' }] } },
  photo: { label: 'Φωτογραφία', desc: 'Μεγάλη φωτογραφία με χρώματα παλέτας και λεζάντα.', dur: 6, pal: 'sunset', fx: 'none',
    fields: [['image', 'image', 'Φωτογραφία'], ['word', 'text', 'Μεγάλη λέξη'], ['caption', 'area', 'Λεζάντα']],
    def: { word: 'Μαζί', caption: 'Κάθε τεύχος ξεκινάει από μια ιδέα σε ένα θρανίο.' } },
  quote: { label: 'Απόφθεγμα', desc: 'Μια φράση κάποιου από την ομάδα.', dur: 7, pal: 'bubble', fx: 'none',
    fields: [['text', 'area', 'Φράση'], ['who', 'text', 'Ποιος το είπε'], ['image', 'image', 'Φωτογραφία (προαιρετικό)']],
    def: { text: 'Δεν ξέραμε πώς φτιάχνεται εφημερίδα. Το μάθαμε κάνοντάς τη.', who: 'Η συντακτική ομάδα' } },
  outro: { label: 'Τέλος', desc: 'Κλείσιμο με κουμπιά (π.χ. «Διάβασε τα άρθρα»).', dur: 8, pal: 'holo', fx: 'iris',
    fields: [['title', 'text', 'Τίτλος'], ['text', 'area', 'Κείμενο'], ['links', 'links', 'Κουμπιά (Ετικέτα | διεύθυνση)']],
    def: { title: 'Τα λέμε το 2027', text: 'Ευχαριστούμε που ήσουν μαζί μας σε κάθε σελίδα.', links: [{ label: 'Διάβασε τα άρθρα', url: '/articles' }, { label: 'Γίνε συνδρομητής', url: '/newsletter' }] } },
};

export const MAX_SCENES = 30;
const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, n);
const safeUrl = (u) => { const s = clip(u, 600).trim(); return /^(https:\/\/|\/(?!\/))/.test(s) ? s : ''; };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
let seq = 0;
export const newId = () => `s${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Νέα σκηνή από πρότυπο. */
export function makeScene(type) {
  const S = SCENES[type] || SCENES.statement;
  return { id: newId(), type: SCENES[type] ? type : 'statement', dur: S.dur, pal: S.pal, fx: S.fx, ...JSON.parse(JSON.stringify(S.def)) };
}

/** Καθαρισμός μιας σκηνής: μόνο τα πεδία του τύπου της, με όρια. */
export function cleanScene(s = {}) {
  const type = SCENES[s.type] ? s.type : 'statement', S = SCENES[type];
  const out = { id: /^[a-z0-9]{3,40}$/i.test(s.id || '') ? s.id : newId(), type, dur: num(s.dur, 3, 30, S.dur), pal: palKey(s.pal) || S.pal, fx: FX[s.fx] ? s.fx : FX_ALIAS[s.fx] || S.fx };
  for (const [k, t, , sub] of S.fields) {
    const v = s[k];
    if (t === 'text') out[k] = clip(v, 140);
    else if (t === 'area') out[k] = clip(v, 600);
    else if (t === 'num') out[k] = num(v, -1e12, 1e12, 0);
    else if (t === 'image') out[k] = safeUrl(v);
    else if (t === 'links') out[k] = (Array.isArray(v) ? v : []).slice(0, 4).map((l) => ({ label: clip(l?.label, 40), url: safeUrl(l?.url) })).filter((l) => l.label && l.url);
    else if (t === 'list') out[k] = (Array.isArray(v) ? v : []).slice(0, 8).map((it) => { const o = {}; for (const [kk, tt] of sub) o[kk] = tt === 'image' ? safeUrl(it?.[kk]) : clip(it?.[kk], 120); return o; }).filter((o) => Object.values(o).some(Boolean));
  }
  return out;
}

/** Καθαρισμός όλης της ιστορίας (αποθηκεύεται στο άρθρο). */
export function cleanStory(st = {}) {
  if (!st || typeof st !== 'object') st = {};
  return {
    v: 1,
    brand: clip(st.brand, 60) || 'Osaden Wrapped 2026',
    mode: st.mode === 'scroll' ? 'scroll' : 'stories',
    auto: st.auto !== false,
    grain: st.grain !== false,
    music: { url: safeUrl(st.music?.url), title: clip(st.music?.title, 80), volume: num(st.music?.volume, 0, 1, 0.8), start: num(st.music?.start, 0, 3600, 0) },
    scenes: (Array.isArray(st.scenes) ? st.scenes : []).slice(0, MAX_SCENES).map(cleanScene),
  };
}

/** Έτοιμο πρότυπο «Osaden Wrapped 2026»: η σύνταξη αλλάζει τα κείμενα και τους αριθμούς. */
export function templateStory() {
  return cleanStory({
    brand: 'Osaden Wrapped 2026', mode: 'stories', auto: true, grain: true,
    scenes: ['intro', 'statement', 'timeline', 'number', 'top', 'cards', 'quote', 'receipt', 'outro'].map(makeScene),
  });
}

/** Αριθμός με ελληνική μορφή (12.480). */
export const fmtNum = (n) => { try { return new Intl.NumberFormat('el-GR').format(n); } catch { return String(n); } };
export const totalDur = (st) => (st?.scenes || []).reduce((a, s) => a + (s.dur || 6), 0);

/** Χρώματα του «υγρού» εφέ: δικά της παλέτας ή φτιαγμένα από τα χρώματά της. */
export const rampOf = (p) => p.ramp;
