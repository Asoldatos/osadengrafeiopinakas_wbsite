import crypto from 'node:crypto';
import { q, logActivity } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { cleanText } from '@/lib/sanitize';
import { randomToken, sha256 } from '@/lib/crypto.mjs';
import { getSite } from '@/lib/data';
import { sendMail, mailConfigured, baseUrl } from '@/lib/mail.mjs';
import { giveawayWinnerEmail } from '@/lib/emails.mjs';
import { cleanGiveaway, EMAIL_RE, checkAnswers } from '@/lib/giveaway.mjs';
export const dynamic = 'force-dynamic';

const one = async (id) => { const r = await q('select * from giveaways where id=$1', [id]); if (!r[0]) throw json({ error: 'Δεν βρέθηκε.' }, 404); return r[0]; };
const claims = (id) => q('select id, entry_id, winner_name, winner_email, headline, message, value, step, choice, contact, mail_check, status, confirmed_at, staff_note, created_at, updated_at from giveaway_claims where giveaway_id=$1 order by id desc', [id]);
const detail = async (id) => ({ giveaway: await one(id), entries: await q('select id, ticket_id, name, email, answers, correct, verdict, created_at from giveaway_entries where giveaway_id=$1 order by created_at, id', [id]), claims: await claims(id) });

export const GET = route(async (_r, { params }) => json(await detail(+params.id)), { perm: 'community' });
export const PUT = route(async (req, { params }, user) => {
  await one(+params.id); const g = cleanGiveaway(await body(req));
  await q(`update giveaways set title=$2,subtitle=$3,body=$4,style=$5,accent=$6,cover=$7,prize=$8,value=$9,status=$10,ends_at=$11,config=$12,updated_at=now() where id=$1`,
    [+params.id, g.title, g.subtitle, g.body, g.style, g.accent, g.cover, g.prize, g.value, g.status, g.ends_at, JSON.stringify(g.config)]);
  // οι σωστές λέξεις μπορεί να άλλαξαν: ξαναελέγχονται όλες οι συμμετοχές
  for (const e of await q('select id, answers from giveaway_entries where giveaway_id=$1', [+params.id])) await q('update giveaway_entries set correct=$2 where id=$1', [e.id, checkAnswers(e.answers || [], g.config.words.answers)]);
  await logActivity(user, 'Αλλαγές σε giveaway', g.title);
  return json(await detail(+params.id));
}, { perm: 'community' });
export const DELETE = route(async (_r, { params }, user) => {
  const g = await one(+params.id); await q('delete from giveaways where id=$1', [g.id]);
  await logActivity(user, 'Διαγραφή giveaway', g.title); return json({ ok: true });
}, { perm: 'community' });

/** Ενέργειες: κλήρωση, ορισμός νικητή (προσωπική σελίδα), νέος σύνδεσμος, ξεκλείδωμα, κατάσταση παράδοσης. */
export const POST = route(async (req, { params }, user) => {
  const g = await one(+params.id), b = await body(req);
  const site = await getSite().catch(() => ({ name: 'Όσα δεν γράφει ο πίνακας' }));
  const mailWinner = async (cl, link) => {
    if (!mailConfigured() || !EMAIL_RE.test(cl.winner_email || '')) return false;
    try { await sendMail({ to: cl.winner_email, ...giveawayWinnerEmail({ name: cl.winner_name, headline: cl.headline, link, prize: cl.value || g.prize, siteName: site.name, base: baseUrl() }) }); return true; } catch (e) { console.error('gw winner', e.message); return false; }
  };
  switch (b.a) {
    case 'draw': {   // τυχαία κλήρωση (κρυπτογραφικά τυχαία) ανάμεσα στις συμμετοχές
      const es = await q('select id, name, email from giveaway_entries where giveaway_id=$1 order by id', [g.id]);
      if (!es.length) return json({ error: 'Δεν υπάρχουν συμμετοχές ακόμα.' }, 400);
      return json({ entry: es[crypto.randomInt(es.length)], total: es.length });
    }
    case 'first': {  // κατά τους όρους: νικητής η ΠΡΩΤΗ πλήρης και σωστή συμμετοχή (όχι κλήρωση)
      const es = await q(`select id, name, email, answers, created_at from giveaway_entries where giveaway_id=$1
        and (verdict='valid' or (verdict='auto' and correct is true)) order by created_at, id limit 1`, [g.id]);
      if (!es.length) return json({ error: 'Δεν υπάρχει ακόμα σωστή συμμετοχή. Έλεγξε ότι έχεις γράψει τις σωστές λέξεις στις ρυθμίσεις ή σημείωσε χειροκίνητα όποια είναι έγκυρη.' }, 400);
      return json({ entry: es[0] });
    }
    case 'verdict': {  // χειροκίνητος έλεγχος: έγκυρη / άκυρη / αυτόματα
      if (!['auto', 'valid', 'invalid'].includes(b.verdict)) return json({ error: 'Μη έγκυρη επιλογή.' }, 400);
      await q('update giveaway_entries set verdict=$3 where id=$1 and giveaway_id=$2', [+b.entry_id, g.id, b.verdict]);
      return json(await detail(g.id));
    }
    case 'winner': {  // ένας (1) νικητής: νέα προσωπική σελίδα, οι παλιές ακυρώνονται
      const e = b.entry_id ? (await q('select * from giveaway_entries where id=$1 and giveaway_id=$2', [+b.entry_id, g.id]))[0] : null;
      const name = cleanText(b.winner_name ?? e?.name, 80).trim(), email = cleanText(b.winner_email ?? e?.email, 254).trim().toLowerCase();
      if (name.length < 2) return json({ error: 'Γράψε το όνομα του νικητή.' }, 400);
      if (email && !EMAIL_RE.test(email)) return json({ error: 'Το email του νικητή δεν είναι σωστό.' }, 400);
      const token = randomToken(24);
      await q('delete from giveaway_claims where giveaway_id=$1', [g.id]);
      const cl = (await q(`insert into giveaway_claims(giveaway_id, entry_id, token_hash, winner_name, winner_email, headline, message, value) values($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
        [g.id, e?.id || null, sha256(token), name, email, cleanText(b.headline, 140).trim() || `Συγχαρητήρια, ${name}!`, cleanText(b.message, 1500).trim(), cleanText(b.value, 40).trim() || g.value]))[0];
      await q("update giveaways set status='drawn', updated_at=now() where id=$1", [g.id]);
      const link = `${baseUrl()}/giveaway/${token}`, mailed = b.send ? await mailWinner(cl, link) : false;
      await logActivity(user, 'Νικητής giveaway', `${g.title}: ${name}`);
      return json({ link, mailed, ...(await detail(g.id)) });
    }
    case 'relink': {  // νέος σύνδεσμος (ο παλιός σταματά), π.χ. αν χάθηκε το email
      const cl = (await claims(g.id))[0]; if (!cl) return json({ error: 'Δεν έχει οριστεί νικητής.' }, 400);
      const token = randomToken(24); await q('update giveaway_claims set token_hash=$2, updated_at=now() where id=$1', [cl.id, sha256(token)]);
      const link = `${baseUrl()}/giveaway/${token}`, mailed = b.send ? await mailWinner(cl, link) : false;
      return json({ link, mailed, ...(await detail(g.id)) });
    }
    case 'edit': {   // κείμενα της σελίδας του νικητή
      const cl = (await claims(g.id))[0]; if (!cl) return json({ error: 'Δεν έχει οριστεί νικητής.' }, 400);
      await q('update giveaway_claims set headline=$2, message=$3, value=$4, updated_at=now() where id=$1', [cl.id, cleanText(b.headline, 140).trim() || cl.headline, cleanText(b.message, 1500).trim(), cleanText(b.value, 40).trim() || cl.value]);
      return json(await detail(g.id));
    }
    case 'unlock': { const cl = (await claims(g.id))[0]; if (cl) await q("update giveaway_claims set step='choose', status='pending', confirmed_at=null, updated_at=now() where id=$1", [cl.id]); await logActivity(user, 'Ξεκλείδωμα επιλογής giveaway', g.title); return json(await detail(g.id)); }
    case 'status': {
      if (!['confirmed', 'ordered', 'delivered'].includes(b.status)) return json({ error: 'Μη έγκυρη κατάσταση.' }, 400);
      const cl = (await claims(g.id))[0]; if (!cl) return json({ error: 'Δεν έχει οριστεί νικητής.' }, 400);
      await q('update giveaway_claims set status=$2, staff_note=$3, updated_at=now() where id=$1', [cl.id, b.status, cleanText(b.note ?? cl.staff_note, 500)]);
      await logActivity(user, 'Δώρο giveaway', `${g.title}: ${b.status}`); return json(await detail(g.id));
    }
    default: return json({ error: 'Άγνωστη ενέργεια.' }, 400);
  }
}, { perm: 'community' });
