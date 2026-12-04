'use client';
/* =====================================================================================
   Άδεια για μικρόφωνο και κάμερα: τη ζητάμε ΑΜΕΣΩΣ (μόλις ανοίξει ο σύνδεσμος πρόσκλησης),
   όχι όταν ο χρήστης πατήσει κάποιο κουμπί. Ο browser δείχνει το δικό του παράθυρο «Να επιτραπεί;».
   Η ροή που παίρνουμε κρατιέται εδώ και την ξαναχρησιμοποιεί η αίθουσα (δεν ζητάμε δεύτερη φορά).
   ===================================================================================== */
const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
const V = { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };
let pending = null, stream = null;

const live = (t) => t && t.readyState === 'live';
export const hasMedia = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Εφαρμογές που ανοίγουν συνδέσμους στο δικό τους «μέσα» browser (Viber, Messenger, Instagram…) συχνά δεν δίνουν κάμερα/μικρόφωνο. */
export function inAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|FB_IAB|Instagram|Messenger|Viber|Line\/|MicroMessenger|TikTok|Snapchat|musical_ly|Twitter|LinkedInApp|GSA\/|; wv\)/i.test(navigator.userAgent || '');
}
export const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
export const isIOS = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/** Κατάσταση άδειας χωρίς να ρωτήσουμε: 'granted' | 'denied' | 'prompt' | 'unknown'. */
export async function permState(name) {
  try { return (await navigator.permissions.query({ name })).state; } catch { return 'unknown'; }
}

/**
 * Ζητά μικρόφωνο + κάμερα. Αν δεν υπάρχει κάμερα (ή δεν επιτραπεί), δοκιμάζει μόνο μικρόφωνο, μετά μόνο κάμερα.
 * Επιστρέφει { stream, audio, video, error } όπου error: null | 'blocked' | 'nodevice' | 'busy' | 'insecure' | 'other'.
 * Πολλές κλήσεις μαζί μοιράζονται το ίδιο αίτημα (ο χρήστης βλέπει ΕΝΑ παράθυρο).
 */
export function askMedia({ force = false } = {}) {
  if (!force && stream && stream.getTracks().some(live)) return Promise.resolve(result(stream));
  if (pending) return pending;
  pending = (async () => {
    if (typeof window === 'undefined' || !window.isSecureContext || !hasMedia()) return { stream: null, audio: false, video: false, error: 'insecure' };
    let last = null;
    for (const c of [{ audio: A, video: V }, { audio: A }, { video: V }]) {
      try { const s = await navigator.mediaDevices.getUserMedia(c); stream = s; return result(s); }
      catch (e) { last = e; if (e?.name === 'NotAllowedError' && c.audio && !c.video) break; } // αρνήθηκε και το μικρόφωνο: σταματάμε (όχι τρίτο παράθυρο)
    }
    const n = last?.name;
    return { stream: null, audio: false, video: false, error: n === 'NotAllowedError' || n === 'SecurityError' ? 'blocked' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nodevice' : n === 'NotReadableError' || n === 'AbortError' ? 'busy' : 'other' };
  })();
  const p = pending; p.finally(() => { if (pending === p) pending = null; });
  return p;
}
function result(s) { return { stream: s, audio: s.getAudioTracks().some(live), video: s.getVideoTracks().some(live), error: null }; }

/** Ζητά ξεχωριστά ένα είδος (π.χ. ο χρήστης άνοιξε την κάμερα αργότερα) και το προσθέτει στη ροή. */
export async function addTrack(kind) {
  const s = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: A } : { video: V });
  const t = kind === 'audio' ? s.getAudioTracks()[0] : s.getVideoTracks()[0];
  if (!stream) stream = new MediaStream();
  stream.getTracks().filter((x) => x.kind === t.kind).forEach((x) => { stream.removeTrack(x); x.stop(); });
  stream.addTrack(t); return t;
}
/** Το ζωντανό κανάλι ενός είδους από την ήδη εγκεκριμένη ροή (ή null). */
export const getTrack = (kind) => (stream ? (kind === 'audio' ? stream.getAudioTracks() : stream.getVideoTracks()).find(live) || null : null);
export const currentStream = () => stream;
/** Τερματισμός όλων (αποχώρηση): σβήνει το φωτάκι της κάμερας. */
export function releaseMedia() { stream?.getTracks().forEach((t) => t.stop()); stream = null; }
/** Αφαιρεί ένα κανάλι από την κοινή ροή (π.χ. έκλεισε η κάμερα). */
export function dropTrack(kind) { if (!stream) return; (kind === 'audio' ? stream.getAudioTracks() : stream.getVideoTracks()).forEach((t) => { stream.removeTrack(t); t.stop(); }); }

/** Οδηγίες για όταν ο browser έχει ΜΠΛΟΚΑΡΕΙ την άδεια (τότε δεν ξαναρωτάει μόνος του). */
export function unblockSteps() {
  if (typeof navigator === 'undefined') return [];
  const ua = navigator.userAgent || '';
  if (inAppBrowser()) return ['Άνοιξε τον σύνδεσμο σε Chrome ή Safari (όχι μέσα από Viber, Messenger ή Instagram).'];
  if (isIOS()) return ['Πάτα «aA» (ή το εικονίδιο αριστερά στη διεύθυνση) → «Ρυθμίσεις ιστότοπου».', 'Κάμερα και Μικρόφωνο: «Επιτρέπεται» ή «Ερώτηση».', 'Πάτα «Ξαναδοκίμασε» εδώ.'];
  if (isAndroid()) return ['Πάτα το εικονίδιο αριστερά στη διεύθυνση (πάνω).', '«Δικαιώματα» → Κάμερα και Μικρόφωνο → «Να επιτρέπεται».', 'Πάτα «Ξαναδοκίμασε» εδώ.'];
  if (/Firefox/i.test(ua)) return ['Πάτα το εικονίδιο κάμερας/μικροφώνου αριστερά στη διεύθυνση.', 'Πάτα το «×» δίπλα στο «Αποκλεισμένο».', 'Πάτα «Ξαναδοκίμασε» εδώ.'];
  if (/Safari/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) return ['Μενού Safari → «Ρυθμίσεις για αυτόν τον ιστότοπο».', 'Κάμερα και Μικρόφωνο: «Να επιτρέπεται».', 'Πάτα «Ξαναδοκίμασε» εδώ.'];
  return ['Πάτα το εικονίδιο αριστερά στη διεύθυνση (πάνω).', 'Κάμερα και Μικρόφωνο → «Να επιτρέπεται».', 'Πάτα «Ξαναδοκίμασε» εδώ.'];
}
/** Σύνδεσμος που ανοίγει την ίδια σελίδα στο Chrome (Android, από εφαρμογές με δικό τους browser). */
export const chromeIntent = (url) => { try { const u = new URL(url); return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;end`; } catch { return url; } };
