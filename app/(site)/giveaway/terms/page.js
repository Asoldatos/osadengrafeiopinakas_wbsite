import Link from 'next/link';
import { q } from '@/lib/db';
import { getSite } from '@/lib/data';
import { termsFor } from '@/lib/giveawayTerms.mjs';
import { fmtWhen } from '@/lib/giveaway.mjs';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Όροι Διαγωνισμού', description: 'Όροι και Προϋποθέσεις συμμετοχής στον εορταστικό διαγωνισμό.', alternates: { canonical: '/giveaway/terms' } };

/** Όροι και Προϋποθέσεις του διαγωνισμού (του ορατού, αλλιώς του πιο πρόσφατου). */
export default async function Terms() {
  const site = await getSite().catch(() => ({ name: 'Όσα δεν γράφει ο πίνακας' }));
  let g = null;
  try { g = (await q("select * from giveaways where status<>'draft' order by coalesce((config->>'visible')::boolean, true) desc, id desc limit 1"))[0] || null; } catch {}
  const text = termsFor(g, site.name);
  const blocks = []; let list = null;
  for (const line of text.split('\n')) {
    const l = line.trim(); if (!l) { list = null; continue; }
    if (/^[Α-ΩΆ-Ώ]{1,3}\.\s/.test(l)) { list = null; blocks.push(<h2 key={blocks.length} className="h3">{l}</h2>); }
    else if (l.startsWith('- ')) { if (!list) { list = []; blocks.push(<ul key={blocks.length}>{list}</ul>); } list.push(<li key={list.length}>{l.slice(2)}</li>); }
    else { list = null; blocks.push(<p key={blocks.length}>{l}</p>); }
  }
  return (
    <div className="wrap narrow page-pad gw-terms">
      <p className="kicker">Διαγωνισμός{g ? ` · ${g.title}` : ''}</p>
      <h1 className="h1">Όροι και Προϋποθέσεις Συμμετοχής</h1>
      {g?.updated_at && <p className="muted">Τελευταία ενημέρωση: {fmtWhen(g.updated_at)}</p>}
      <div className="prose">{blocks}</div>
      <p><Link className="btn btn-primary" href="/contact?kind=giveaway#cf">Πήγαινε στη συμμετοχή</Link></p>
    </div>
  );
}
