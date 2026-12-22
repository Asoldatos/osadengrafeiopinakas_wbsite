import { q } from './db';
import { json } from './guard';
import { sha256 } from './crypto.mjs';
import { cardsFor, GW_DEFAULTS, GW_CATEGORIES, revealed, REVEAL_DEFAULT } from './giveaway.mjs';

const VISIBLE = "coalesce((config->>'visible')::boolean, true)";
/** Το giveaway που δέχεται συμμετοχές τώρα (ορατό, ανοιχτό και πριν τη λήξη). */
export async function openGiveaway() {
  const r = await q(`select * from giveaways where status='open' and ${VISIBLE} and (ends_at is null or ends_at > now()) order by id desc limit 1`);
  return r[0] || null;
}
/** Το giveaway που φαίνεται στη σελίδα Επικοινωνία (ορατό και όχι πρόχειρο), ακόμη κι αν έκλεισαν οι συμμετοχές. */
export async function shownGiveaway() {
  const r = await q(`select * from giveaways where status<>'draft' and ${VISIBLE} order by (status='open') desc, id desc limit 1`);
  return r[0] || null;
}
/**
 * Ό,τι βλέπουν όλοι: ΤΙΠΟΤΑ για το δώρο πριν την αποκάλυψη (μυστήριο). Ποτέ τηλέφωνο, ποτέ σωστές απαντήσεις.
 */
export function publicGiveaway(g, state = null) {
  if (!g) return null;
  const cfg = g.config || {};
  // state: προεπισκόπηση της σύνταξης ('before' | 'closed' | 'after'), αλλιώς η πραγματική κατάσταση
  const open = state ? state === 'before' : g.status === 'open' && (!g.ends_at || new Date(g.ends_at) > new Date());
  const liveWon = cfg.live?.state === 'revealed' && !cfg.live?.test && !!cfg.live?.name;   // ανακοινώθηκε στο live
  const shown = state ? state === 'after' : (revealed(cfg) || liveWon);
  return { id: g.id, title: g.title, subtitle: g.subtitle, body: g.body, style: g.style, accent: g.accent, cover: g.cover, ends_at: g.ends_at, open,
    reveal_at: cfg.reveal_at || REVEAL_DEFAULT, revealed: shown, youtube: cfg.youtube || '', words: cfg.words?.count || 0,
    email: cfg.email || GW_DEFAULTS.config.email, rules: cfg.rules || GW_DEFAULTS.config.rules,
    ...(shown ? { prize: g.prize, value: g.value } : {}),
    // ο νικητής φαίνεται ΜΟΝΟ αφού ανακοινωθεί στο live (όχι οι δοκιμές της σύνταξης)
    ...(liveWon && !state ? { winner: cfg.live.name } : {}) };
}
export async function claimByToken(token) {
  if (!/^[a-f0-9]{48}$/.test(token || '')) throw json({ error: 'Ο σύνδεσμος δεν είναι σωστός.' }, 404);
  const r = await q('select c.*, g.title as g_title, g.style, g.accent, g.cover, g.prize, g.config from giveaway_claims c join giveaways g on g.id=c.giveaway_id where c.token_hash=$1', [sha256(token)]);
  if (!r[0]) throw json({ error: 'Ο σύνδεσμος δεν βρέθηκε. Ίσως η σύνταξη έφτιαξε νέο.' }, 404);
  return r[0];
}
/** Ό,τι βλέπει ο νικητής (εδώ ΚΑΙ το τηλέφωνο από το οποίο θα τον καλέσουμε). */
export function claimView(c) {
  const cfg = c.config || {};
  return {
    giveaway: { title: c.g_title, style: c.style, accent: c.accent, cover: c.cover, prize: c.prize },
    winner: c.winner_name, headline: c.headline, message: c.message, value: c.value || c.prize, step: c.step, choice: c.choice, contact: c.contact,
    mailCheck: c.mail_check, testSent: c.test_sent, status: c.status, confirmedAt: c.confirmed_at, test: !!c.test,
    email: cfg.email || GW_DEFAULTS.config.email, phone: cfg.phone || GW_DEFAULTS.config.phone,
    categories: GW_CATEGORIES, cards: cardsFor(cfg).filter((x) => x.on),
  };
}
