import { route, json } from '@/lib/guard';
import { shownGiveaway, publicGiveaway } from '@/lib/giveaways';
import { getSite } from '@/lib/data';
import { termsFor } from '@/lib/giveawayTerms.mjs';
import { htmlToBlocks } from '@/lib/appBlocks.mjs';
export const dynamic = 'force-dynamic';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Οι όροι (ίδιο κείμενο με τη σελίδα /giveaway/terms) ως blocks, όπως οι άλλες σελίδες στις εφαρμογές. */
function termsBlocks(text, base) {
  let html = '', inList = false;
  for (const line of String(text || '').split('\n')) {
    const l = line.trim();
    const close = () => { if (inList) { html += '</ul>'; inList = false; } };
    if (!l) { close(); continue; }
    if (/^[Α-ΩΆ-Ώ]{1,3}\.\s/.test(l)) { close(); html += `<h2>${esc(l)}</h2>`; }
    else if (l.startsWith('- ')) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${esc(l.slice(2))}</li>`; }
    else { close(); html += `<p>${esc(l)}</p>`; }
  }
  if (inList) html += '</ul>';
  return htmlToBlocks(html, { base });
}

/** Το ενεργό giveaway (για τη σελίδα επικοινωνίας και τις εφαρμογές), μαζί με τους όρους του. */
export const GET = route(async (req) => {
  const g = await shownGiveaway();
  const pub = publicGiveaway(g);
  if (pub) {
    const site = await getSite().catch(() => ({ name: 'Όσα δεν γράφει ο πίνακας' }));
    try { pub.terms = termsBlocks(termsFor(g, site.name), new URL(req.url).origin); } catch { pub.terms = []; }
  }
  return json({ giveaway: pub });
}, { open: true });
