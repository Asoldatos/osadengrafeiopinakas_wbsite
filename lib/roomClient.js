'use client';
import { fromDiff, transform, compose, apply, transformIndex } from './ot.mjs';

/* =====================================================================================
   Πελάτης αίθουσας: αιτήματα με το token του συμμετέχοντα, ζωντανή σύνδεση (Ably/SSE + εφεδρικό polling),
   και συγχρονισμός κοινών εγγράφων με Operational Transformation.
   ===================================================================================== */
export const CID = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
const KEY = (id) => `osaden-room:${id}`;
export const saveSession = (s) => { try { localStorage.setItem(KEY(s.roomId), JSON.stringify({ ...s, at: Date.now() })); } catch {} };
export const loadSession = (id) => { try { return JSON.parse(localStorage.getItem(KEY(id)) || 'null'); } catch { return null; } };
export const dropSession = (id) => { try { localStorage.removeItem(KEY(id)); } catch {} };
export const allSessions = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('osaden-room:')) { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && Date.now() - v.at < 2 * 86400000) out.push(v); } } } catch {} return out.sort((a, b) => b.at - a.at); };

export function roomApi(roomId, token) {
  return async (path, { method = 'GET', body, keepalive, timeout = 15000 } = {}) => {
    // κάθε αίτημα έχει όριο χρόνου: αν το δίκτυο «κολλήσει», δεν μένει η οθόνη να περιμένει για πάντα
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    let res;
    try { res = await fetch(`/api/rooms/${roomId}${path}`, { signal: ctl.signal, method, keepalive, headers: { 'x-room-token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch (e) { const er = new Error(e.name === 'AbortError' ? 'Η σύνδεση αργεί πολύ. Έλεγξε το internet σου.' : 'Δεν υπάρχει σύνδεση με τον διακομιστή.'); er.status = 0; er.data = { network: true }; throw er; }
    finally { clearTimeout(t); }
    let j = null; try { j = await res.json(); } catch {}
    if (!res.ok) { const e = new Error(j?.error || 'Κάτι πήγε στραβά.'); e.status = res.status; e.data = j || {}; throw e; }
    return j;
  };
}

/** Ζωντανή σύνδεση με Ably (EventSource). Αν δεν υπάρχει Ably, onState(false) και μένει το polling. */
export function connectRoom({ api, onEvent, onState }) {
  let es = null, closed = false, timer = null, fails = 0, lastEvent = '';
  const retry = (ms) => { clearTimeout(timer); timer = setTimeout(open, ms); };
  const open = async () => {
    if (closed) return;
    let t; try { t = await api('/token'); } catch { t = null; }
    if (closed) return;
    if (!t?.realtime) { onState(false); retry(60000); return; }
    const qs = `v=1.2&channels=${t.channels.map(encodeURIComponent).join(',')}&accessToken=${encodeURIComponent(t.token)}${lastEvent ? `&lastEvent=${encodeURIComponent(lastEvent)}` : ''}`;
    try { es?.close(); } catch {}
    es = new EventSource(`https://main.realtime.ably.net/event-stream?${qs}`);
    es.onopen = () => { fails = 0; onState(true); };
    es.onmessage = (ev) => {
      if (ev.lastEventId) lastEvent = ev.lastEventId;
      try { const env = JSON.parse(ev.data); let d = env.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch {} } onEvent(env.channel, env.name, d); } catch {}
    };
    es.onerror = () => { try { es.close(); } catch {} es = null; onState(false); fails++; retry(Math.min(30000, 1000 * 2 ** Math.min(fails, 5))); };
    retry(Math.max(60000, (t.expires || Date.now() + 3600000) - Date.now() - 120000));
  };
  open();
  return () => { closed = true; clearTimeout(timer); try { es?.close(); } catch {} };
}

/** Ένα κοινό έγγραφο από την πλευρά του browser (μοντέλο «μία αλλαγή σε πτήση + buffer»). */
export class DocSync {
  constructor({ api, doc, me, onText, onResync }) {
    this.api = api; this.id = doc.id; this.v = doc.version; this.text = doc.body; this.me = me;
    this.pending = null; this.buffer = null; this.ackV = null; this.q = new Map(); this.onText = onText; this.onResync = onResync; this.gapT = null; this.dead = false; this.subs = new Set();
  }
  /** Ο χρήστης άλλαξε το κείμενο (από newText). sel = [αρχή, τέλος] για τον κέρσορα. */
  local(newText, sel) {
    if (newText === this.text) return;
    const op = fromDiff(this.text, newText); this.text = newText;
    if (this.pending) this.buffer = this.buffer ? compose(this.buffer, op) : op;
    else this.send(op, sel);
  }
  send(op, sel) {
    this.pending = op; this.ackV = null; this.sel = sel; const req = {}; this.req = req;
    // φύλακας: αν η αλλαγή δεν επιβεβαιωθεί σε 12″ (χαμένο αίτημα), συγχρονισμός από την αρχή
    clearTimeout(this.ackT); this.ackT = setTimeout(() => { if (this.req === req && this.pending) { this.req = null; this.resync(); } }, 12000);
    this.api('/doc', { method: 'POST', body: { doc: this.id, rev: this.v, op, cid: CID, sel } })
      .then((r) => { if (this.req !== req || r.v <= this.v) return; this.ackV = r.v; this.q.set(r.v, { mine: true }); this.drain(); }) // (αν η επιβεβαίωση ήρθε ήδη ζωντανά, αγνοείται)
      .catch(() => { if (this.req === req) this.resync(); });
  }
  /** Πράξη που ήρθε από τον διακομιστή (ζωντανά ή από polling). */
  server(v, op, pid, cid) {
    if (v <= this.v || this.q.has(v)) return;
    this.q.set(v, { op, pid, cid }); this.drain();
  }
  drain() {
    if (this.dead) return;
    while (this.q.has(this.v + 1)) {
      const v = this.v + 1, e = this.q.get(v);
      const mine = e.mine || (e.cid === CID && e.pid === this.me);
      if (!e.mine && e.pid === this.me && this.pending && this.ackV == null && e.cid == null) return; // περιμένουμε την απάντηση για να ξέρουμε αν είναι δικό μας
      if (mine || (this.ackV === v && this.pending)) {
        this.q.delete(v); this.v = v; this.pending = null; this.ackV = null; this.req = null;
        if (this.buffer) { const b = this.buffer; this.buffer = null; this.send(b, this.sel); }
        continue;
      }
      this.q.delete(v);
      let op = e.op;
      if (this.pending) { const [p2, o2] = transform(this.pending, op); this.pending = p2; op = o2; }
      if (this.buffer) { const [b2, o3] = transform(this.buffer, op); this.buffer = b2; op = o3; }
      try { this.text = apply(this.text, op); } catch { this.resync(); return; }
      this.v = v; this.onText(this.text, op, e.pid); this.subs.forEach((f) => f(this.text, op, e.pid));
    }
    clearTimeout(this.gapT);
    if ([...this.q.keys()].some((k) => k > this.v + 1)) this.gapT = setTimeout(() => this.fill(), 900);
  }
  async fill() {
    try {
      const r = await this.api(`/doc?doc=${this.id}&since=${this.v}`);
      if (r.ops) { for (const o of r.ops) if (!this.q.has(o.v) && o.v > this.v) this.q.set(o.v, { op: o.op, pid: o.pid, cid: null }); this.drain(); }
      else this.reset(r.body, r.version);
    } catch {}
  }
  /** Πλήρης επανασυγχρονισμός με τον διακομιστή. Ξαναδοκιμάζει μέχρι να πετύχει (ποτέ «κολλημένο» έγγραφο). */
  async resync() {
    if (this.syncing || this.dead) return; this.syncing = true;
    for (let i = 0; !this.dead; i++) {
      try { const r = await this.api(`/doc?doc=${this.id}`); this.reset(r.body, r.version); this.onResync?.(); break; }
      catch (e) { if (e?.data?.gone || e?.data?.ended || e?.data?.kicked || e?.status === 404) { this.dead = true; break; } await new Promise((ok) => setTimeout(ok, Math.min(8000, 1200 * (i + 1)))); }
    }
    this.syncing = false;
  }
  reset(body, v) { this.text = body; this.v = v; this.pending = null; this.buffer = null; this.ackV = null; this.q.clear(); this.onText(body, null, null); this.subs.forEach((f) => f(body, null, null)); }
  subscribe(f) { this.subs.add(f); return () => this.subs.delete(f); }
}
export { transformIndex };
