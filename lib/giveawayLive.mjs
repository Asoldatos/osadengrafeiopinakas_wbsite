/**
 * Ζωντανή ανακοίνωση νικητή (live στο YouTube).
 * Η σύνταξη πατά στο /editor-panel/giveaways/live: «Ντραμς» → «Αποκάλυψη».
 * Το overlay του OBS διαβάζει το δημόσιο /api/giveaway/live και παίζει το animation,
 * οπότε το όνομα που βλέπουν οι θεατές έρχεται πραγματικά από την ιστοσελίδα.
 */
export const LIVE_STATES = ['waiting', 'drumroll', 'revealed'];

/** «Μαρία Κωνσταντίνου» → «Μαρία Κ.» (μόνο μικρό όνομα + αρχικό: τίποτα άλλο δημόσια). */
export function shortName(full = '') {
  const w = String(full).normalize('NFC').replace(/[<>"'`]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  const first = w[0].slice(0, 24);
  return w[1] ? `${first} ${w[1][0].toLocaleUpperCase('el')}.` : first;
}

/** Ό,τι επιτρέπεται να δει ο κόσμος: όνομα και δώρο ΜΟΝΟ μετά την αποκάλυψη. */
export function publicLive(g) {
  if (!g) return { state: 'none' };
  const l = g.config?.live || {};
  const state = LIVE_STATES.includes(l.state) ? l.state : 'waiting';
  return {
    id: g.id, title: g.title, state, n: l.n || 0, at: l.at || null, test: !!l.test,
    ...(state === 'revealed' ? { name: l.name || '', prize: g.prize || '', revealed_at: l.revealed_at || l.at || null } : {}),
  };
}
