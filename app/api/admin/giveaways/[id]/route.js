import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { promoStatus } from '@/lib/giveawayPromo';
import { q, logActivity } from '@/lib/db';
import { route, json, body } from '@/lib/guard';
import { cleanText } from '@/lib/sanitize';
import { randomToken, sha256 } from '@/lib/crypto.mjs';
import { getSite } from '@/lib/data';
import { sendMail, mailConfigured, baseUrl } from '@/lib/mail.mjs';
import { giveawayWinnerEmail } from '@/lib/emails.mjs';
import { cleanGiveaway, cleanCampaign, EMAIL_RE, checkAnswers } from '@/lib/giveaway.mjs';
import { publicGiveaway } from '@/lib/giveaways';
import { shortName, publicLive } from '@/lib/giveawayLive.mjs';
export const dynamic = 'force-dynamic';

const one = async (id) => { const r = await q('select * from giveaways where id=$1', [id]); if (!r[0]) throw json({ error: 'Δεν βρέθηκε.' }, 404); return r[0]; };
const CL = 'select id, entry_id, winner_name, winner_email, headline, message, value, step, choice, contact, mail_check, status, confirmed_at, staff_note, created_at, updated_at from giveaway_claims where giveaway_id=$1';
const claims = (id) => q(`${CL} and not test order by id desc`, [id]);
const testClaims = (id) => q(`${CL} and test order by id desc`, [id]);
const EN = 'select id, ticket_id, name, email, answers, correct, verdict, created_at from giveaway_entries where giveaway_id=$1';
/** Πλήρης εικόνα για τον πίνακα. Οι ΔΟΚΙΜΑΣΤΙΚΕΣ συμμετοχές/σελίδες νικητή κρατιούνται χωριστά και δεν μετράνε ποτέ στον διαγωνισμό. */
const detail = async (id) => { const giveaway = await one(id); return { giveaway, now: await promoStatus(giveaway).catch(() => null), entries: await q(`${EN} and not test order by created_at, id`, [id]), claims: await claims(id),
  test: { entries: await q(`${EN} and test order by id desc`, [id]), claims: await testClaims(id) }, mail: mailConfigured() }; };
/** Μετά από αλλαγές που φαίνονται στους επισκέπτες: καμία σελίδα δεν μένει με παλιά έκδοση. */
const fresh = () => { try { revalidatePath('/', 'layout'); } catch {} };

export const GET = route(async (req, { params }) => {
  const sp = new URL(req.url).searchParams, st = sp.get('preview');
  // άρθρα για την επιλογή «άρθρο του διαγωνισμού» (καμπάνια)
  if (sp.get('articles')) return json({ articles: await q(`select id, slug, title, status, publish_at, (status='published' and (publish_at is null or publish_at<=now())) as live from articles order by (status='published') desc, coalesce(publish_at, created_at) desc limit 300`) });   // προεπισκόπηση της δημόσιας κάρτας σε κάθε κατάσταση
  if (st) return json({ giveaway: publicGiveaway(await one(+params.id), ['before', 'closed', 'after'].includes(st) ? st : 'before') });
  return json(await detail(+params.id));
}, { perm: 'community' });
export const PUT = route(async (req, { params }, user) => {
  const old = await one(+params.id); const g = cleanGiveaway(await body(req));
  // η καμπάνια αλλάζει ΜΟΝΟ από την ενέργεια «campaign»: εδώ κρατιέται όπως είναι αποθηκευμένη
  if (old.config?.campaign) g.config.campaign = old.config.campaign;
  // η ζωντανή ανακοίνωση αλλάζει ΜΟΝΟ από την ενέργεια «live»
  if (old.config?.live) g.config.live = old.config.live;
  await q(`update giveaways set title=$2,subtitle=$3,body=$4,style=$5,accent=$6,cover=$7,prize=$8,value=$9,status=$10,ends_at=$11,config=$12,updated_at=now() where id=$1`,
    [+params.id, g.title, g.subtitle, g.body, g.style, g.accent, g.cover, g.prize, g.value, g.status, g.ends_at, JSON.stringify(g.config)]);
  // οι σωστές λέξεις μπορεί να άλλαξαν: ξαναελέγχονται όλες οι συμμετοχές
  for (const e of await q('select id, answers from giveaway_entries where giveaway_id=$1', [+params.id])) await q('update giveaway_entries set correct=$2 where id=$1', [e.id, checkAnswers(e.answers || [], g.config.words.answers)]);
  await logActivity(user, 'Αλλαγές σε giveaway', g.title); fresh();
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
    case 'draw': {   // κλήρωση ΜΟΝΟ αν δεν υπάρχει πλήρης σωστή: ένας λαχνός ανά άτομο (email), χωρίς δοκιμαστικές/άκυρες, κρυπτογραφικά τυχαία
      const first = await q(`select id from giveaway_entries where giveaway_id=$1 and not test and (verdict='valid' or (verdict='auto' and correct is true)) limit 1`, [g.id]);
      if (first.length) return json({ error: 'Υπάρχει συμμετοχή με όλες τις λέξεις σωστές: κατά τους όρους κερδίζει αυτή, όχι κλήρωση. Πάτα «Βρες την πρώτη σωστή συμμετοχή».' }, 400);
      const es = await q(`select distinct on (lower(email)) id, name, email, answers, created_at from giveaway_entries where giveaway_id=$1 and not test and verdict<>'invalid' order by lower(email), created_at, id`, [g.id]);
      if (!es.length) return json({ error: 'Δεν υπάρχουν έγκυρες συμμετοχές ακόμα.' }, 400);
      const entry = es[crypto.randomInt(es.length)];
      await logActivity(user, `Κλήρωση giveaway (${es.length} λαχνοί)`, g.title);
      return json({ entry, total: es.length, draw: true });
    }
    case 'first': {  // κατά τους όρους: νικητής η ΠΡΩΤΗ πλήρης και σωστή συμμετοχή (όχι κλήρωση)
      const es = await q(`select id, name, email, answers, created_at from giveaway_entries where giveaway_id=$1
        and not test and (verdict='valid' or (verdict='auto' and correct is true)) order by created_at, id limit 1`, [g.id]);
      if (!es.length) return json({ error: 'Δεν υπάρχει ακόμα σωστή συμμετοχή. Έλεγξε ότι έχεις γράψει τις σωστές λέξεις στις ρυθμίσεις ή σημείωσε χειροκίνητα όποια είναι έγκυρη.' }, 400);
      return json({ entry: es[0] });
    }
    case 'campaign': {   // καμπάνια προβολής: έναρξη (με επιλογή άρθρου), παύση, αλλαγές
      const prev = g.config?.campaign || {};
      const c = cleanCampaign(b.campaign || {}, prev);
      if (b.campaign?.on && !c.article_id) return json({ error: 'Διάλεξε πρώτα το άρθρο με τις κρυμμένες λέξεις.' }, 400);
      if (c.on || c.article_id) {
        const art = c.article_id ? (await q("select id, title, status, (status='published' and (publish_at is null or publish_at<=now())) as live from articles where id=$1", [c.article_id]))[0] : null;
        if (!art) return json({ error: 'Διάλεξε το άρθρο με τις κρυμμένες λέξεις.' }, 400);
        if (c.on && !art.live) return json({ error: `Το άρθρο «${art.title}» δεν είναι ακόμα δημοσιευμένο. Δημοσίευσέ το πρώτα, αλλιώς οι μαθητές δεν θα μπορούν να το ανοίξουν.` }, 400);
      }
      if (c.on && !c.started_at) c.started_at = new Date().toISOString();   // πρώτη έναρξη
      await q("update giveaways set config = jsonb_set(coalesce(config,'{}'::jsonb), '{campaign}', $2::jsonb), updated_at=now() where id=$1", [g.id, JSON.stringify(c)]);
      await logActivity(user, c.on ? (prev.on ? 'Αλλαγές στην καμπάνια giveaway' : 'Έναρξη καμπάνιας giveaway') : 'Παύση καμπάνιας giveaway', g.title); fresh();
      return json(await detail(g.id));
    }
    /* ---------- δοκιμές της σύνταξης (δεν επηρεάζουν τον πραγματικό διαγωνισμό) ---------- */
    case 'test_entry': {
      const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 30).map((x) => cleanText(x, 60).trim());
      const need = g.config?.words?.count || 0;
      if (!answers.some(Boolean)) return json({ error: 'Γράψε τουλάχιστον μία λέξη (όπως θα έκανε ένας μαθητής).' }, 400);
      const correct = checkAnswers(need ? answers.slice(0, need) : answers.filter(Boolean), g.config?.words?.answers || []);
      const e = (await q("insert into giveaway_entries(giveaway_id, name, email, answers, correct, test) values($1,$2,$3,$4,$5,true) returning id, created_at",
        [g.id, cleanText(b.name, 80).trim() || 'Δοκιμή', cleanText(b.email, 254).trim().toLowerCase() || 'test@test', JSON.stringify(answers), correct]))[0];
      return json({ correct, entry: e, ...(await detail(g.id)) });
    }
    case 'test_claim': {
      const name = cleanText(b.name, 80).trim() || 'Δοκιμαστικός νικητής', email = cleanText(b.email, 254).trim().toLowerCase();
      if (email && !EMAIL_RE.test(email)) return json({ error: 'Το email δοκιμής δεν είναι σωστό.' }, 400);
      const token = randomToken(24);
      const real = (await claims(g.id))[0];
      const cl = (await q(`insert into giveaway_claims(giveaway_id, token_hash, winner_name, winner_email, headline, message, value, test) values($1,$2,$3,$4,$5,$6,$7,true) returning *`,
        [g.id, sha256(token), name, email, real?.headline || `Συγχαρητήρια, ${name}!`, real?.message || '', real?.value || g.value]))[0];
      const link = `${baseUrl()}/giveaway/${token}`;
      let mailed = false;
      if (b.send && email && mailConfigured()) { const m = giveawayWinnerEmail({ name, headline: cl.headline, link, prize: cl.value || g.prize, siteName: site.name, base: baseUrl() }); try { await sendMail({ to: email, ...m, subject: `[ΔΟΚΙΜΗ] ${m.subject}` }); mailed = true; } catch (e) { console.error('gw test winner', e.message); } }
      await logActivity(user, 'Δοκιμή σελίδας νικητή', g.title);
      return json({ link, mailed, ...(await detail(g.id)) });
    }
    case 'test_clear': {
      await q('delete from giveaway_claims where giveaway_id=$1 and test', [g.id]);
      await q('delete from giveaway_entries where giveaway_id=$1 and test', [g.id]);
      return json(await detail(g.id));
    }
    case 'verdict': {  // χειροκίνητος έλεγχος: έγκυρη / άκυρη / αυτόματα
      if (!['auto', 'valid', 'invalid'].includes(b.verdict)) return json({ error: 'Μη έγκυρη επιλογή.' }, 400);
      await q('update giveaway_entries set verdict=$3 where id=$1 and giveaway_id=$2', [+b.entry_id, g.id, b.verdict]);
      return json(await detail(g.id));
    }
    case 'winner': {  // ένας (1) νικητής: νέα προσωπική σελίδα, οι παλιές ακυρώνονται
      const e = b.entry_id ? (await q('select * from giveaway_entries where id=$1 and giveaway_id=$2 and not test', [+b.entry_id, g.id]))[0] : null;
      const name = cleanText(b.winner_name ?? e?.name, 80).trim(), email = cleanText(b.winner_email ?? e?.email, 254).trim().toLowerCase();
      if (name.length < 2) return json({ error: 'Γράψε το όνομα του νικητή.' }, 400);
      if (email && !EMAIL_RE.test(email)) return json({ error: 'Το email του νικητή δεν είναι σωστό.' }, 400);
      const token = randomToken(24);
      await q('delete from giveaway_claims where giveaway_id=$1 and not test', [g.id]);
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
    case 'live': {   // ζωντανή ανακοίνωση νικητή στο live (overlay OBS): status | drumroll | reveal | reset | test
      const op = String(b.op || 'status');
      const l = g.config?.live || {};
      // ο νικητής βγαίνει ΑΠΟ ΤΗ ΒΑΣΗ, όχι από ό,τι πληκτρολογήσει κανείς: ο ορισμένος νικητής, αλλιώς η πρώτη σωστή συμμετοχή (όπως στους όρους)
      const cl = (await claims(g.id))[0];
      const first = cl ? null : (await q(`select id, name from giveaway_entries where giveaway_id=$1 and not test and (verdict='valid' or (verdict='auto' and correct is true)) order by created_at, id limit 1`, [g.id]))[0];
      const source = cl ? 'claim' : first ? 'first' : null;
      const display = shortName(cl?.winner_name || first?.name || '');
      const reply = async () => { const fresh1 = await one(g.id); return json({ live: publicLive(fresh1), raw: fresh1.config?.live || {}, title: g.title, prize: g.prize, candidate: { display, source } }); };
      if (op === 'status') return reply();
      let next;
      const now = new Date().toISOString();
      if (op === 'reset') next = { state: 'waiting', n: (l.n || 0) + 1, at: now, test: false };
      else if (op === 'drumroll' || op === 'test_drumroll') next = { ...l, state: 'drumroll', n: (l.n || 0) + 1, at: now, test: op === 'test_drumroll', name: '' };
      else if (op === 'reveal') {
        if (!display) return json({ error: 'Δεν υπάρχει ακόμα νικητής: ούτε ορισμένος, ούτε σωστή συμμετοχή.' }, 400);
        next = { state: 'revealed', n: (l.n || 0) + 1, at: now, revealed_at: now, test: false, name: display, entry_id: cl?.entry_id || first?.id || null };
      } else if (op === 'test_reveal') {
        next = { state: 'revealed', n: (l.n || 0) + 1, at: now, revealed_at: now, test: true, name: 'Δοκιμή Δ.' };
      } else return json({ error: 'Άγνωστη ενέργεια.' }, 400);
      await q("update giveaways set config = jsonb_set(coalesce(config,'{}'::jsonb), '{live}', $2::jsonb), updated_at=now() where id=$1", [g.id, JSON.stringify(next)]);
      if (!next.test && op !== 'reset') await logActivity(user, op === 'reveal' ? 'Ανακοίνωση νικητή στο live' : 'Live: ντραμς', `${g.title}${op === 'reveal' ? `: ${display}` : ''}`);
      if (op === 'reveal' || op === 'reset') fresh();
      return reply();
    }
    default: return json({ error: 'Άγνωστη ενέργεια.' }, 400);
  }
}, { perm: 'community' });
