/* =====================================================================================
   Σελίδα υποδοχής για διαφημίσεις (π.χ. Google Ads): /welcome
   Ρυθμίσεις (settings.key='landing') + καθαρισμός τιμών. Κοινό για διακομιστή και πίνακα.
   ===================================================================================== */
const str = (v, n, d = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : d);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
/** Μόνο εσωτερικοί σύνδεσμοι (/... ή #ενότητα) ή https://, για να μη γίνει ποτέ javascript: κ.λπ. */
export const safeHref = (u, d = '/') => { const s = str(u, 300); return /^\/(?!\/)/.test(s) || /^https:\/\//.test(s) || /^#[a-z0-9-]{1,40}$/i.test(s) ? s : d; };

export const LANDING_SECTIONS = [
  ['giveaway', 'Giveaway (όταν τρέχει καμπάνια)'], ['stats', 'Αριθμοί (άρθρα, τεύχη, συντάκτες)'], ['articles', 'Άρθρα'],
  ['why', 'Τρεις λόγοι να μείνεις'], ['features', 'Παιχνίδια / βίντεο / κοινότητα'], ['newsletter', 'Εγγραφή στο newsletter'], ['faq', 'Συχνές ερωτήσεις'],
];

export const LANDING_DEFAULTS = {
  on: true,
  kicker: 'Η μαθητική εφημερίδα του 7ου Γυμνασίου Ηλιούπολης',
  title: 'Όσα δεν γράφει ο πίνακας',
  sub: 'Άρθρα, συνεντεύξεις, κουίζ και παιχνίδια, γραμμένα από μαθητές για μαθητές. Δωρεάν, χωρίς λογαριασμό.',
  cta: 'Διάβασε τα άρθρα', ctaHref: '#arthra',
  cta2: 'Γράψου στο newsletter', cta2Href: '#newsletter',
  mascot: 'Γεια! Είμαι ο Κιμωλάκης. Πάμε μια βόλτα;',
  articlesTitle: 'Ξεκίνα από εδώ', articlesMode: 'popular', articlesCount: 6,
  why: [
    { t: 'Από μαθητές', d: 'Ό,τι διαβάζεις το έγραψαν παιδιά του σχολείου μας: θέματα που μας αφορούν στ’ αλήθεια.' },
    { t: 'Κάθε εβδομάδα κάτι νέο', d: 'Νέα άρθρα, τεύχη και αφιερώματα όλη τη σχολική χρονιά.' },
    { t: 'Παίζεις και κερδίζεις', d: 'Κουίζ, κρεμάλα, 3D παιχνίδι και giveaways με δώρα για τους αναγνώστες μας.' },
  ],
  nlTitle: 'Μην χάσεις το επόμενο τεύχος',
  nlText: 'Ένα email όταν βγαίνει κάτι καινούργιο. Χωρίς spam, φεύγεις με ένα κλικ.',
  faq: [
    { q: 'Ποιοι είστε;', a: 'Είμαστε η συντακτική ομάδα του 7ου Γυμνασίου Ηλιούπολης. Γράφουμε, φωτογραφίζουμε και φτιάχνουμε την εφημερίδα μας μόνοι μας, με τη βοήθεια των καθηγητών μας.' },
    { q: 'Κοστίζει κάτι;', a: 'Όχι. Ο ιστότοπος είναι εντελώς δωρεάν και διαβάζεται χωρίς λογαριασμό.' },
    { q: 'Μπορώ να γράψω κι εγώ;', a: 'Αν είσαι μαθητής του σχολείου, ναι! Στείλε μας μήνυμα από τη σελίδα επικοινωνίας.' },
  ],
  music: { on: false, url: '', title: '', volume: 0.6, fadeInMs: 2000 },
  sections: { giveaway: true, stats: true, articles: true, why: true, features: true, newsletter: true, faq: true },
};

const list = (v, max, f) => (Array.isArray(v) ? v.slice(0, max).map(f).filter(Boolean) : null);
export function cleanLanding(v = {}) {
  const D = LANDING_DEFAULTS, o = v && typeof v === 'object' ? v : {};
  const sec = {}; for (const [k] of LANDING_SECTIONS) sec[k] = bool(o.sections?.[k], D.sections[k]);
  const why = list(o.why, 3, (x) => { const t = str(x?.t, 60), d = str(x?.d, 220); return t || d ? { t, d } : null; });
  const faq = list(o.faq, 8, (x) => { const q = str(x?.q, 140), a = str(x?.a, 600); return q && a ? { q, a } : null; });
  return {
    on: bool(o.on, D.on),
    kicker: str(o.kicker, 120, D.kicker), title: str(o.title, 90, D.title) || D.title, sub: str(o.sub, 300, D.sub),
    cta: str(o.cta, 40, D.cta) || D.cta, ctaHref: safeHref(o.ctaHref ?? D.ctaHref, D.ctaHref),
    cta2: str(o.cta2, 40, D.cta2), cta2Href: safeHref(o.cta2Href ?? D.cta2Href, D.cta2Href),
    mascot: str(o.mascot, 140, D.mascot),
    articlesTitle: str(o.articlesTitle, 80, D.articlesTitle) || D.articlesTitle,
    articlesMode: ['popular', 'recent', 'featured'].includes(o.articlesMode) ? o.articlesMode : D.articlesMode,
    articlesCount: Math.max(3, Math.min(12, Math.round(+o.articlesCount) || D.articlesCount)),
    why: why ?? D.why, nlTitle: str(o.nlTitle, 90, D.nlTitle), nlText: str(o.nlText, 240, D.nlText),
    faq: faq ?? D.faq, sections: sec,
    music: cleanMusic(o.music),
  };
}
/** Μουσική της σελίδας: μόνο αρχείο από τον ιστότοπο (/…) ή https://. */
function cleanMusic(m = {}) {
  const url = typeof m?.url === 'string' && (/^\/(?!\/)/.test(m.url.trim()) || /^https:\/\//.test(m.url.trim())) ? m.url.trim().slice(0, 500) : '';
  const vol = Number(m?.volume), fade = Number(m?.fadeInMs);
  return { on: !!url && bool(m?.on, false), url, title: str(m?.title, 80),
    volume: Number.isFinite(vol) ? Math.min(1, Math.max(0.05, vol)) : 0.6, fadeInMs: Number.isFinite(fade) ? Math.min(8000, Math.max(0, Math.round(fade))) : 2000 };
}
/** Πηγή επισκέπτη από τη διεύθυνση: utm_source, αλλιώς «google» αν υπάρχει gclid, αλλιώς «direct». */
export function sourceOf(params = {}) {
  const raw = String(params.utm_source || (params.gclid || params.gbraid || params.wbraid ? 'google' : '') || 'direct').toLowerCase();
  return raw.replace(/[^a-z0-9_.-]/g, '').slice(0, 24) || 'direct';
}
