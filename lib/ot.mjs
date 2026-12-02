/* =====================================================================================
   Operational Transformation για απλό κείμενο (ίδιος κώδικας σε browser και διακομιστή).
   Μια «πράξη» είναι πίνακας: θετικός αριθμός = κράτα N χαρακτήρες, string = εισαγωγή, αρνητικός = διαγραφή N.
   Ο διακομιστής δίνει αύξουσα έκδοση σε κάθε πράξη και μετασχηματίζει όσες έρχονται «καθυστερημένες»,
   ώστε όλοι να καταλήγουν στο ίδιο ακριβώς κείμενο, όσοι κι αν γράφουν ταυτόχρονα.
   ===================================================================================== */
const isR = (o) => typeof o === 'number' && o > 0, isI = (o) => typeof o === 'string', isD = (o) => typeof o === 'number' && o < 0;
// Το μήκος μετριέται σε code units (όπως το String.length), ίδιο σε browser και Node.

function push(op, x) {
  if (x === 0 || x === '') return op;
  const l = op[op.length - 1];
  if (isR(x) && isR(l)) op[op.length - 1] = l + x;
  else if (isD(x) && isD(l)) op[op.length - 1] = l + x;
  else if (isI(x)) {
    if (isI(l)) op[op.length - 1] = l + x;
    else if (isD(l)) { const p = op[op.length - 2]; if (isI(p)) op[op.length - 2] = p + x; else { op[op.length - 1] = x; op.push(l); } } // η εισαγωγή μπαίνει πάντα πριν από τη διαγραφή
    else op.push(x);
  } else op.push(x);
  return op;
}
export const normalize = (op) => op.reduce((a, x) => push(a, x), []);
export const baseLen = (op) => op.reduce((n, o) => n + (isR(o) ? o : isD(o) ? -o : 0), 0);
export const targetLen = (op) => op.reduce((n, o) => n + (isR(o) ? o : isI(o) ? o.length : 0), 0);
export const isNoop = (op) => op.length === 0 || (op.length === 1 && isR(op[0]));

/** Έλεγχος ότι κάτι είναι έγκυρη πράξη (για ό,τι έρχεται από το δίκτυο). */
export function valid(op, maxIns = 20000) {
  if (!Array.isArray(op) || op.length > 5000) return false;
  let ins = 0;
  for (const o of op) { if (typeof o === 'string') { ins += o.length; if (!o.length) return false; } else if (!Number.isInteger(o) || o === 0) return false; }
  return ins <= maxIns;
}
export function apply(doc, op) {
  if (baseLen(op) !== doc.length) throw new Error('ot: λάθος μήκος');
  let out = '', i = 0;
  for (const o of op) { if (isR(o)) { out += doc.slice(i, i + o); i += o; } else if (isI(o)) out += o; else i -= o; }
  return out;
}
/** Από δύο εκδοχές κειμένου → πράξη (κοινό πρόθεμα/επίθεμα· αρκεί για πληκτρολόγηση, επικόλληση, διαγραφή). */
export function fromDiff(a, b) {
  if (a === b) return a.length ? [a.length] : [];
  let s = 0; const max = Math.min(a.length, b.length);
  while (s < max && a.charCodeAt(s) === b.charCodeAt(s)) s++;
  let e = 0; while (e < max - s && a.charCodeAt(a.length - 1 - e) === b.charCodeAt(b.length - 1 - e)) e++;
  // να μη «κόψουμε» ζεύγος surrogate (emoji) στη μέση
  if (s > 0 && s < a.length && a.charCodeAt(s - 1) >= 0xd800 && a.charCodeAt(s - 1) <= 0xdbff) s--;
  const op = []; push(op, s); push(op, b.slice(s, b.length - e)); push(op, -(a.length - s - e)); push(op, e);
  return op;
}
/** transform(a, b): a και b έγιναν πάνω στο ίδιο κείμενο → [a', b'] ώστε apply(apply(d,a),b') === apply(apply(d,b),a'). */
export function transform(a, b) {
  const A = [], B = []; let i = 0, j = 0, x = a[i++], y = b[j++];
  for (;;) {
    if (x === undefined && y === undefined) break;
    if (isI(x)) { push(A, x); push(B, x.length); x = a[i++]; continue; }
    if (isI(y)) { push(A, y.length); push(B, y); y = b[j++]; continue; }
    if (x === undefined || y === undefined) throw new Error('ot: ασυμβίβαστες πράξεις');
    if (isR(x) && isR(y)) { const m = Math.min(x, y); push(A, m); push(B, m); x = x > y ? x - y : undefined; y = y > m ? y - m : undefined; if (x === undefined) x = a[i++]; if (y === undefined) y = b[j++]; continue; }
    if (isD(x) && isD(y)) { const m = Math.min(-x, -y); x = -x > m ? x + m : a[i++]; y = -y > m ? y + m : b[j++]; continue; }
    if (isD(x) && isR(y)) { const m = Math.min(-x, y); push(A, -m); x = -x > m ? x + m : a[i++]; y = y > m ? y - m : b[j++]; continue; }
    if (isR(x) && isD(y)) { const m = Math.min(x, -y); push(B, -m); x = x > m ? x - m : a[i++]; y = -y > m ? y + m : b[j++]; continue; }
    throw new Error('ot: άγνωστη περίπτωση');
  }
  return [A, B];
}
/** compose(a, b): μία πράξη που ισοδυναμεί με a και μετά b. */
export function compose(a, b) {
  const R = []; let i = 0, j = 0, x = a[i++], y = b[j++];
  for (;;) {
    if (x === undefined && y === undefined) break;
    if (isD(x)) { push(R, x); x = a[i++]; continue; }
    if (isI(y)) { push(R, y); y = b[j++]; continue; }
    if (x === undefined || y === undefined) throw new Error('ot: ασυμβίβαστες πράξεις (compose)');
    if (isR(x) && isR(y)) { const m = Math.min(x, y); push(R, m); x = x > m ? x - m : a[i++]; y = y > m ? y - m : b[j++]; continue; }
    if (isR(x) && isD(y)) { const m = Math.min(x, -y); push(R, -m); x = x > m ? x - m : a[i++]; y = -y > m ? y + m : b[j++]; continue; }
    if (isI(x) && isR(y)) { const m = Math.min(x.length, y); push(R, x.slice(0, m)); x = x.length > m ? x.slice(m) : a[i++]; y = y > m ? y - m : b[j++]; continue; }
    if (isI(x) && isD(y)) { const m = Math.min(x.length, -y); x = x.length > m ? x.slice(m) : a[i++]; y = -y > m ? y + m : b[j++]; continue; }
    throw new Error('ot: άγνωστη περίπτωση (compose)');
  }
  return R;
}
/** Πού πάει μια θέση (π.χ. ο κέρσορας κάποιου άλλου) μετά από μια πράξη. */
export function transformIndex(op, idx) {
  let pos = 0, out = idx;
  for (const o of op) {
    if (isR(o)) pos += o;
    else if (isI(o)) { if (pos <= idx) out += o.length; }
    else { const n = -o; if (pos < idx) out -= Math.min(n, idx - pos); pos += n; }
    if (pos > idx) break;
  }
  return Math.max(0, out);
}
