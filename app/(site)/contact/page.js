import Mascot from '@/components/Mascot';
import ContactForm from '@/components/community/ContactForm';
import { getStudent } from '@/lib/student';
import { getSite } from '@/lib/data';
import Icon from '@/components/Icons';
import GiveawayCard from '@/components/giveaway/GiveawayCard';
import { shownGiveaway, publicGiveaway } from '@/lib/giveaways';
import { getSession } from '@/lib/auth';
import { can } from '@/lib/perms.mjs';
import { q } from '@/lib/db';
import { PromoHint } from '@/components/giveaway/Promo';
import { getPromo } from '@/lib/giveawayPromo';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Επικοινωνία', description: 'Στείλε μας ιδέα για άρθρο, γράψε κι εσύ στην εφημερίδα ή ρώτησέ μας ό,τι θέλεις.', alternates: { canonical: '/contact' } };

export default async function Contact({ searchParams }) {
  const [st, site, promo] = await Promise.all([getStudent(), getSite(), getPromo()]);
  let gw = null;
  // ?gwpreview=<id>&gwstate=before|closed|after: η σύνταξη βλέπει ΟΛΗ την εμπειρία (ακόμη και κρυφό/πρόχειρο), με δοκιμαστικές συμμετοχές
  let preview = 0;
  try {
    const pid = parseInt(searchParams?.gwpreview, 10);
    if (pid) { const u = await getSession().catch(() => null); if (u && !u.pending && can(u, 'community')) { const g = (await q('select * from giveaways where id=$1', [pid]))[0]; if (g) { gw = publicGiveaway(g, ['before', 'closed', 'after'].includes(searchParams?.gwstate) ? searchParams.gwstate : 'before'); preview = g.id; } } }
    if (!preview) gw = publicGiveaway(await shownGiveaway());
  } catch {}
  const c = site.footer?.contact || {};
  return (
    <div className="wrap narrow page-pad contact">
      <header className="contact-head"><Mascot mood="phone" size={120} /><div><h1 className="h1">Επικοινωνία</h1>
        <p className="lede">Έχεις ιδέα για άρθρο; Θέλεις να γράψεις κι εσύ στην εφημερίδα; Κάτι δεν δουλεύει; Γράψε μας! Κάθε μήνυμα παίρνει αριθμό και σου απαντάμε στο email σου.</p></div></header>
      {preview > 0 && <div className="gw-testbar static" role="status"><b>ΠΡΟΕΠΙΣΚΟΠΗΣΗ ΣΥΝΤΑΞΗΣ</b> Έτσι βλέπουν οι μαθητές τον διαγωνισμό. Οι συμμετοχές εδώ είναι δοκιμαστικές και δεν μετράνε. <a href={`/editor-panel/giveaways?id=${preview}`}>Πίσω στον πίνακα</a></div>}
      {gw && <GiveawayCard g={gw} />}
      {gw?.open && promo && promo.id === gw.id && <PromoHint p={promo} />}
      <div id="cf"><ContactForm student={st ? { nickname: st.nickname } : null} initialKind={searchParams?.kind} giveaway={gw?.open ? gw : null} testGiveawayId={preview} /></div>
      {(c.email || c.phone || c.address) && <aside className="contact-alt card"><h2 className="h3">Άλλοι τρόποι</h2><ul className="plain">
        {c.email && <li className="ic-li"><Icon name="mail" size={18} /><a href={`mailto:${c.email}`}>{c.email}</a></li>}{c.phone && <li className="ic-li"><Icon name="phone" size={18} />{c.phone}</li>}{c.address && <li className="ic-li"><Icon name="pin" size={18} />{c.address}</li>}</ul></aside>}
    </div>
  );
}
