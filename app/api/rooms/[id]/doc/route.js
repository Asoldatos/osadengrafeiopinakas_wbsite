import { json, body } from '@/lib/guard';
import { q } from '@/lib/db';
import { rroute, roomAuth, emit, submitOp, docOf } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
/** Αλλαγή στο κοινό έγγραφο (Operational Transformation): { doc, rev, op } → { v }. */
export const POST = rroute(async (req, { params }) => {
  const id = +params.id, me = await roomAuth(req, id), b = await body(req);
  const r = await submitOp(id, +b.doc, +b.rev, b.op, me.id);
  if (!r.noop) await emit(id, 'op', { doc: +b.doc, v: r.v, op: r.op, pid: me.id, cid: String(b.cid || '').slice(0, 12), sel: Array.isArray(b.sel) ? b.sel.slice(0, 2).map((x) => +x || 0) : null });
  return json({ v: r.v });
});
/** Επανασυγχρονισμός: είτε οι πράξεις μετά από μια έκδοση, είτε όλο το κείμενο. */
export const GET = rroute(async (req, { params }) => {
  const id = +params.id; await roomAuth(req, id);
  const u = new URL(req.url).searchParams, docId = +u.get('doc'), since = u.get('since');
  const d = await docOf(id, docId);
  if (since != null && +since >= 0 && d.version - +since <= 500) {
    const ops = await q('select v, op, pid from room_ops where doc_id=$1 and v>$2 order by v', [docId, +since]);
    if (ops.length === d.version - +since) return json({ ops });
  }
  return json({ body: d.body, version: d.version, title: d.title });
});
