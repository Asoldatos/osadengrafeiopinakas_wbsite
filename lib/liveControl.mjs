/**
 * Χειριστήριο live από το κινητό.
 * Το κινητό (συνδεδεμένος διαχειριστής) γράφει την κατάσταση· το dock του OBS στον υπολογιστή τη διαβάζει
 * κάθε ~0,7″ από το δημόσιο /api/live/control και την εκτελεί (αλλαγή σκηνής, άρθρα, λέξεις, Κιμωλάκης).
 * Η κατάσταση είναι μόνο ό,τι φαίνεται ήδη στο live: τίποτα προσωπικό.
 */
export const LIVE_SCENES = ['1 · Ξεκινάμε σύντομα', '2 · Στούντιο', '3 · Η έκδοση (άρθρα)', '4 · Ξενάγηση στο site', '5 · Βρες τις λέξεις', '6 · Ο νικητής', '7 · Ευχαριστούμε', 'Διάλειμμα'];
export const LIVE_MOODS = ['happy', 'excited', 'think', 'nervous', 'oops'];
export const LIVE_ARTICLES = 8;
/** Το live στο YouTube (για το κουμπί «Chat» του χειριστηρίου). */
export const LIVE_YOUTUBE_ID = 'LqwOl862TZs';
const ONE_SHOT = ['wave', 'jump', 'replay'];
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const int = (v, lo, hi) => { const x = parseInt(v, 10); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null; };

/** Εφαρμόζει μια αλλαγή από το κινητό πάνω στην τωρινή κατάσταση (μόνο γνωστά πεδία, με όρια). */
export function applyLivePatch(prev = {}, b = {}) {
  const s = { ...prev };
  if (b.scene != null) { if (!LIVE_SCENES.includes(b.scene)) throw new Error('Άγνωστη σκηνή.'); s.scene = b.scene; s.sceneN = (s.sceneN || 0) + 1; }
  if (b.article != null) { const x = int(b.article, 0, 99); if (x != null) { s.article = ((x % LIVE_ARTICLES) + LIVE_ARTICLES) % LIVE_ARTICLES; s.articleN = (s.articleN || 0) + 1; } }
  if (b.auto != null) s.auto = !!b.auto;
  if (b.chat != null) s.chat = !!b.chat;   // live chat στην οθόνη: ναι/όχι
  if (b.words != null) { const x = int(b.words, 0, 30); if (x != null) s.words = x; }
  if (b.mood != null) { if (!LIVE_MOODS.includes(b.mood)) throw new Error('Άγνωστη διάθεση.'); s.mood = b.mood; }
  if (b.topic != null) { const t = txt(b.topic, 80); if (t) { s.topic = t; s.topicN = (s.topicN || 0) + 1; } }
  if (b.say != null) { const t = txt(b.say, 140); s.say = { id: (s.say?.id || 0) + 1, text: t }; }
  for (const k of ONE_SHOT) if (b[k]) s[k] = (s[k] || 0) + 1;
  return s;
}
