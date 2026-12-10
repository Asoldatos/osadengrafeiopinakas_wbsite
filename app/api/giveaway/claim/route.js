import { q } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { tooMany, recordFail, clientIp } from '@/lib/auth';
import { sha256 } from '@/lib/crypto.mjs';
import { cleanText } from '@/lib/sanitize';
import { getSite } from '@/lib/data';
import { sendMail, mailConfigured, baseUrl } from '@/lib/mail.mjs';
import { giveawayTestEmail, giveawayConfirmedEmail } from '@/lib/emails.mjs';
import { alertStaff } from '@/lib/tickets';
import { claimByToken, claimView } from '@/lib/giveaways';
import { cardsFor, EMAIL_RE, phoneOk, cleanPhone, fmtPhone } from '@/lib/giveaway.mjs';
export const dynamic = 'force-dynamic';

/** Σελίδα νικητή: η κατάσταση της επιλογής του. */
export const GET = route(async (req) => {
  const ip = sha256(clientIp(req)).slice(0, 24);
  if (await tooMany(`gwclaim:${ip}`, 60, 10)) return json({ error: 'Πολλές προσπάθειες. Δοκίμασε σε λίγο.' }, 429);
  const c = await claimByToken(new URL(req.url).searchParams.get('t'));
  return json(claimView(c));
}, { open: true });

const PREV = { review1: 'choose', contact: 'review1', review2: 'contact' };
/**
 * Βήματα (ελέγχονται ΕΔΩ, όχι στη σελίδα): choose → review1 (1ος έλεγχος) → contact (στοιχεία + δοκιμαστικό email) → review2 (2ος έλεγχος) → done.
 * Μετά την τελική επιβεβαίωση η επιλογή κλειδώνει· αλλαγή μόνο από τη σύνταξη.
 */
export const POST = route(async (req) => {
  const b = await body(req);
  const c = await claimByToken(b.t);
  const ip = sha256(clientIp(req)).slice(0, 24);
  if (await tooMany(`gwact:${c.id}`, 80, 10)) return json({ error: 'Πολλές ενέργειες. Περίμενε λίγο.' }, 429);
  await recordFail(`gwact:${c.id}`);
  if (c.step === 'done') return json({ error: 'Η επιλογή σου έχει ήδη επιβεβαιωθεί. Για αλλαγή, γράψε στη σύνταξη.', ...claimView(c) }, 409);
  const set = async (sql, args = []) => { await q(`update giveaway_claims set ${sql}, updated_at=now() where id=$1`, [c.id, ...args]); return json(claimView(await claimByToken(b.t))); };
  const need = (step) => { if (c.step !== step) throw json({ error: 'Η σελίδα άλλαξε σε άλλη συσκευή. Ανανέωσέ την.', resync: true, ...claimView(c) }, 409); };
  const site = await getSite().catch(() => ({ name: 'Όσα δεν γράφει ο πίνακας' }));
  const cfg = c.config || {};

  switch (b.a) {
    case 'choose': {
      need('choose');
      const card = cardsFor(cfg).find((x) => x.id === b.card && x.on);
      if (!card) return json({ error: 'Διάλεξε μία από τις δωροκάρτες.' }, 400);
      return set("choice=$2, step='review1', status='choosing'", [JSON.stringify({ id: card.id, cat: card.cat, name: card.name })]);
    }
    case 'back': {
      if (!PREV[c.step]) return json(claimView(c));
      return set('step=$2', [PREV[c.step]]);
    }
    case 'review1': { need('review1'); return set("step='contact'"); }
    case 'testmail': {
      need('contact');
      const email = cleanText(b.email, 254).trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return json({ error: 'Γράψε πρώτα ένα σωστό email.' }, 400);
      if (c.test_sent >= 5 || await tooMany(`gwmail:${ip}`, 6, 60)) return json({ error: 'Στείλαμε ήδη αρκετά δοκιμαστικά. Έλεγξε και τα Ανεπιθύμητα (Spam).' }, 429);
      await recordFail(`gwmail:${ip}`);
      let sent = false;
      if (mailConfigured()) { try { const tm = giveawayTestEmail({ name: c.winner_name, from: cfg.email || 'contact@osaden.gr', siteName: site.name, base: baseUrl() }); await sendMail({ to: email, ...tm, subject: c.test ? `[ΔΟΚΙΜΗ] ${tm.subject}` : tm.subject }); sent = true; } catch (e) { console.error('gw test', e.message); } }
      await q('update giveaway_claims set test_sent=test_sent+1, contact=coalesce(contact,$2::jsonb) || $2::jsonb, updated_at=now() where id=$1', [c.id, JSON.stringify({ email })]);
      return json({ sent, configured: mailConfigured(), ...claimView(await claimByToken(b.t)) });
    }
    case 'contact': {
      need('contact');
      const name = cleanText(b.name, 80).trim(), email = cleanText(b.email, 254).trim().toLowerCase(), phone = cleanPhone(b.phone);
      if (name.length < 2) return json({ error: 'Γράψε το ονοματεπώνυμό σου.', field: 'name' }, 400);
      if (!EMAIL_RE.test(email)) return json({ error: 'Γράψε ένα σωστό email.', field: 'email' }, 400);
      if (!phoneOk(phone)) return json({ error: 'Γράψε ένα σωστό τηλέφωνο (π.χ. 69xxxxxxxx).', field: 'phone' }, 400);
      if (!['inbox', 'spam'].includes(b.mailCheck)) return json({ error: 'Στείλε το δοκιμαστικό email και πες μας πού το βρήκες (Εισερχόμενα ή Ανεπιθύμητα).', field: 'mail' }, 400);
      if (b.callOk !== true) return json({ error: 'Επιβεβαίωσε ότι θα σηκώσεις το τηλέφωνο όταν σε καλέσουμε.', field: 'call' }, 400);
      return set("contact=$2, mail_check=$3, step='review2'", [JSON.stringify({ name, email, phone: fmtPhone(phone), guardian: cleanText(b.guardian, 80).trim() }), b.mailCheck]);
    }
    case 'confirm': {
      need('review2');
      const card = c.choice?.name || '';
      if (b.sure !== true || cleanText(b.typed, 60).trim().toLowerCase() !== card.toLowerCase()) return json({ error: `Για τελική επιβεβαίωση, γράψε ακριβώς «${card}».`, field: 'typed' }, 400);
      await q("update giveaway_claims set step='done', status='confirmed', confirmed_at=now(), updated_at=now() where id=$1 and step='review2'", [c.id]);
      const fresh = await claimByToken(b.t);
      if (!fresh.test) await alertStaff('Ο νικητής του giveaway διάλεξε δωροκάρτα', `${fresh.contact?.name} διάλεξε: ${card} (${fresh.value || fresh.prize}). Τηλέφωνο: ${fresh.contact?.phone} · Email: ${fresh.contact?.email}`, `/editor-panel/giveaways?id=${c.giveaway_id}`);
      if (mailConfigured() && fresh.contact?.email) { try { const m = giveawayConfirmedEmail({ name: fresh.contact.name, card, value: fresh.value || fresh.prize, phone: fmtPhone(cfg.phone || '6946335528'), siteName: site.name, base: baseUrl() }); await sendMail({ to: fresh.contact.email, ...m, subject: fresh.test ? `[ΔΟΚΙΜΗ] ${m.subject}` : m.subject }); } catch (e) { console.error('gw confirm', e.message); } }
      return json(claimView(fresh));
    }
    default: return json({ error: 'Άγνωστη ενέργεια.' }, 400);
  }
}, { open: true });
