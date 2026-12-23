import { q } from '@/lib/db';
import { json } from '@/lib/guard';
import { sroute } from '@/lib/sguard';
export const dynamic = 'force-dynamic';
/**
 * «Τα σχόλιά μου»: ΜΟΝΟ τα σχόλια του συνδεδεμένου μαθητή (όχι τα διαγραμμένα), τα πιο πρόσφατα πρώτα.
 * ?page=1.. (50 ανά σελίδα). Το status λέει αν ένα σχόλιο κρύφτηκε από τον έλεγχο.
 */
export const GET = sroute(async (req, _c, st) => {
  const page = Math.max(1, Math.min(200, parseInt(new URL(req.url).searchParams.get('page'), 10) || 1));
  const rows = await q(`select c.id, c.body, c.created_at, c.status, a.slug, a.title
    from comments c join articles a on a.id=c.article_id
    where c.student_id=$1 and c.status<>'deleted' order by c.created_at desc, c.id desc limit 50 offset $2`, [st.id, (page - 1) * 50]);
  return json(rows.map((r) => ({ id: r.id, body: r.body, created_at: r.created_at, status: r.status, article: { slug: r.slug, title: r.title } })));
});
