/* =====================================================================================
   Μετατροπή του (ήδη καθαρισμένου) HTML των άρθρων σε «μπλοκ» για τις εφαρμογές κινητού.
   Η εφαρμογή δεν έχει browser: σχεδιάζει μόνη της παραγράφους, τίτλους, εικόνες κ.λπ.
   Είσοδος: HTML που έχει περάσει από cleanHtml (lib/sanitize.js), άρα μόνο γνωστές ετικέτες
   με ιδιότητες σε διπλά εισαγωγικά. Κάθε άγνωστη ετικέτα αγνοείται (κρατιέται μόνο το κείμενό της).

   Μορφή εξόδου (σταθερή, v1):
     { t:'p',      spans:[Span] }
     { t:'h',      level:2|3|4, spans:[Span] }
     { t:'quote',  spans:[Span] }                      // παράγραφοι χωρισμένες με "\n\n"
     { t:'callout',kind:'info'|'tip'|'warn'|'note', spans:[Span] }
     { t:'list',   ordered:bool, items:[{ depth:0.., spans:[Span] }] }
     { t:'image',  src, alt, caption, align:'center'|'left'|'right'|'wide' }
     { t:'code',   text }
     { t:'hr' }
   Span = { text, b?, i?, u?, s?, code?, sup?, sub?, href? }   (το "\n" μέσα στο text = αλλαγή γραμμής)
   ===================================================================================== */

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', laquo: '«', raquo: '»', hellip: '…', mdash: '—', ndash: '–', middot: '·', euro: '€', copy: '©', shy: '' };
export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}
function attrsOf(s) {
  const o = {}; const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g; let m;
  while ((m = re.exec(s || ''))) o[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  return o;
}
/** Μόνο https://, http://, mailto:, tel: ή σχετική διεύθυνση του site (/…). Οι σχετικές γίνονται απόλυτες. */
export function safeHref(u, base) {
  const x = String(u || '').trim();
  if (/^(https?:\/\/|mailto:|tel:)/i.test(x)) return x;
  if (/^\/(?!\/)/.test(x)) return base ? base.replace(/\/$/, '') + x : x;
  return null;
}
export function absUrl(u, base) {
  const x = String(u || '').trim();
  if (!x) return null;
  if (/^https?:\/\//i.test(x)) return x;
  if (/^\/(?!\/)/.test(x)) return (base || '').replace(/\/$/, '') + x;
  return null;
}

const BLOCK_TAGS = new Set(['p', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'figure', 'figcaption', 'hr', 'pre', 'aside', 'img']);
const MARKS = { strong: 'b', b: 'b', em: 'i', i: 'i', u: 'u', s: 's', code: 'code', sup: 'sup', sub: 'sub' };

/** Συγχωνεύει διαδοχικά spans με ίδια μορφοποίηση και καθαρίζει τα κενά στις άκρες. */
function tidy(spans) {
  const out = [];
  for (const sp of spans) {
    if (!sp.text) continue;
    const prev = out[out.length - 1];
    const same = prev && ['b', 'i', 'u', 's', 'code', 'sup', 'sub', 'href'].every((k) => (prev[k] || null) === (sp[k] || null));
    if (same) prev.text += sp.text; else out.push({ ...sp });
  }
  // κενά: πολλαπλά → ένα (εκτός από \n), όχι κενά στην αρχή/τέλος
  for (const sp of out) sp.text = sp.text.replace(/[ \t\r\f\v]+/g, ' ').replace(/ ?\n ?/g, '\n');
  if (out.length) { out[0].text = out[0].text.replace(/^[\s]+/, ''); const l = out[out.length - 1]; l.text = l.text.replace(/[\s]+$/, ''); }
  return out.filter((s) => s.text);
}
const plainText = (spans) => spans.map((s) => s.text).join('');

export function htmlToBlocks(html, { base = '' } = {}) {
  const src = String(html || '');
  const tokens = []; const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*?)(\/?)>|([^<]+)|</g; let m;
  while ((m = re.exec(src))) {
    if (m[0].startsWith('<!--')) continue;
    if (m[5] !== undefined) tokens.push({ k: 'text', v: decodeEntities(m[5]) });
    else if (m[2]) tokens.push({ k: m[1] ? 'close' : 'open', tag: m[2].toLowerCase(), attrs: m[1] ? {} : attrsOf(m[3]), self: !!m[4] });
    else tokens.push({ k: 'text', v: '<' });
  }

  const blocks = [];
  let cur = null;                  // τρέχον μπλοκ κειμένου {t, ..., spans}
  const marks = [];                // στοίβα μορφοποίησης
  let href = null;
  const lists = [];                // στοίβα λιστών {block, ordered}
  let item = null;                 // τρέχον στοιχείο λίστας
  let quote = null, callout = null, figure = null, inCaption = false, pre = null;

  const style = () => { const o = {}; for (const k of marks) o[k] = true; if (href) o.href = href; return o; };
  const target = () => (inCaption ? null : item ? item : cur);
  const flush = () => {
    if (!cur) return;
    const spans = tidy(cur.spans);
    if (spans.length) {
      if (quote && cur.t === 'p') { quote.parts.push(spans); }
      else if (callout && cur.t === 'p') { callout.parts.push(spans); }
      else blocks.push({ ...cur, spans });
    }
    cur = null;
  };
  const ensure = () => { if (!cur && !item && !inCaption && !pre) cur = { t: 'p', spans: [] }; };
  const joinParts = (parts) => { const out = []; parts.forEach((p, i) => { if (i) out.push({ text: '\n\n' }); out.push(...p); }); return tidy(out); };

  for (const tk of tokens) {
    if (tk.k === 'text') {
      if (pre) { pre.text += tk.v; continue; }
      if (inCaption && figure) { figure.caption += tk.v; continue; }
      if (!tk.v.trim() && !cur && !item) continue;           // κενά ανάμεσα σε μπλοκ
      ensure();
      const t = target(); if (t) t.spans.push({ text: tk.v, ...style() });
      continue;
    }
    const { tag } = tk;
    if (tk.k === 'open') {
      if (MARKS[tag]) { if (tag === 'code' && pre) continue; marks.push(MARKS[tag]); continue; }
      if (tag === 'a') { href = safeHref(tk.attrs.href, base); continue; }
      if (tag === 'br') { if (pre) pre.text += '\n'; else { ensure(); const t = target(); if (t) t.spans.push({ text: '\n', ...style() }); } continue; }
      if (tag === 'span') continue;
      if (!BLOCK_TAGS.has(tag)) continue;
      if (tag === 'p') { flush(); cur = { t: 'p', spans: [] }; continue; }
      if (tag === 'h2' || tag === 'h3' || tag === 'h4') { flush(); cur = { t: 'h', level: +tag[1], spans: [] }; continue; }
      if (tag === 'blockquote') { flush(); quote = { parts: [] }; continue; }
      if (tag === 'aside') {
        flush(); const cls = String(tk.attrs.class || '');
        callout = { kind: /callout-tip/.test(cls) ? 'tip' : /callout-warn/.test(cls) ? 'warn' : /callout-info/.test(cls) ? 'info' : 'note', parts: [] }; continue;
      }
      if (tag === 'ul' || tag === 'ol') {
        flush();
        if (item) { lists[lists.length - 1].block.items.push({ depth: lists.length - 1, spans: tidy(item.spans) }); item = null; }
        if (!lists.length) { const block = { t: 'list', ordered: tag === 'ol', items: [] }; lists.push({ block }); }
        else lists.push({ block: lists[0].block });
        continue;
      }
      if (tag === 'li') { flush(); if (item && lists.length) lists[lists.length - 1].block.items.push({ depth: lists.length - 1, spans: tidy(item.spans) }); item = { spans: [] }; continue; }
      if (tag === 'figure') {
        flush(); const cls = String(tk.attrs.class || '');
        figure = { align: /img-left/.test(cls) ? 'left' : /img-right/.test(cls) ? 'right' : /img-wide/.test(cls) ? 'wide' : 'center', img: null, caption: '' }; continue;
      }
      if (tag === 'figcaption') { inCaption = true; continue; }
      if (tag === 'img') {
        const srcu = absUrl(tk.attrs.src, base);
        if (!srcu) continue;
        if (figure) { figure.img = { src: srcu, alt: tk.attrs.alt || '' }; continue; }
        flush(); blocks.push({ t: 'image', src: srcu, alt: tk.attrs.alt || '', caption: '', align: 'center' }); continue;
      }
      if (tag === 'hr') { flush(); blocks.push({ t: 'hr' }); continue; }
      if (tag === 'pre') { flush(); pre = { text: '' }; continue; }
      continue;
    }
    // κλείσιμο
    if (MARKS[tag]) { if (tag === 'code' && pre) continue; const i = marks.lastIndexOf(MARKS[tag]); if (i >= 0) marks.splice(i, 1); continue; }
    if (tag === 'a') { href = null; continue; }
    if (['p', 'h2', 'h3', 'h4'].includes(tag)) { flush(); continue; }
    if (tag === 'li') { if (item && lists.length) { lists[lists.length - 1].block.items.push({ depth: lists.length - 1, spans: tidy(item.spans) }); } item = null; continue; }
    if (tag === 'ul' || tag === 'ol') {
      if (item && lists.length) { lists[lists.length - 1].block.items.push({ depth: lists.length - 1, spans: tidy(item.spans) }); item = null; }
      const l = lists.pop();
      if (l && !lists.length) { l.block.items = l.block.items.filter((x) => x.spans.length); if (l.block.items.length) blocks.push(l.block); }
      continue;
    }
    if (tag === 'blockquote') { flush(); if (quote) { const q = quote; quote = null; if (q.parts.length) blocks.push({ t: 'quote', spans: joinParts(q.parts) }); } continue; }
    if (tag === 'aside') { flush(); if (callout) { const c = callout; callout = null; if (c.parts.length) blocks.push({ t: 'callout', kind: c.kind, spans: joinParts(c.parts) }); } continue; }
    if (tag === 'figcaption') { inCaption = false; continue; }
    if (tag === 'figure') {
      if (figure?.img) blocks.push({ t: 'image', src: figure.img.src, alt: figure.img.alt, caption: figure.caption.replace(/\s+/g, ' ').trim(), align: figure.align });
      figure = null; inCaption = false; continue;
    }
    if (tag === 'pre') { if (pre) { const t = pre.text.replace(/^\n+|\s+$/g, ''); if (t) blocks.push({ t: 'code', text: t }); } pre = null; continue; }
  }
  flush();
  if (item && lists.length) lists[lists.length - 1].block.items.push({ depth: lists.length - 1, spans: tidy(item.spans) });
  if (lists.length) { const b = lists[0].block; b.items = b.items.filter((x) => x.spans.length); if (b.items.length) blocks.push(b); }
  if (quote?.parts.length) blocks.push({ t: 'quote', spans: joinParts(quote.parts) });
  if (callout?.parts.length) blocks.push({ t: 'callout', kind: callout.kind, spans: joinParts(callout.parts) });
  return blocks;
}

/** Λεπτά ανάγνωσης (≈200 λέξεις/λεπτό, τουλάχιστον 1). */
export function readingMinutes(blocks) {
  let words = 0;
  for (const b of blocks) {
    const t = b.spans ? plainText(b.spans) : b.items ? b.items.map((i) => plainText(i.spans)).join(' ') : b.text || b.caption || '';
    words += (t.match(/\S+/g) || []).length;
  }
  return Math.max(1, Math.round(words / 200));
}
/** Απλό κείμενο από μπλοκ (για αναζήτηση/κοινοποίηση/ανάγνωση φωναχτά). */
export function blocksToText(blocks) {
  return blocks.map((b) => (b.spans ? plainText(b.spans) : b.items ? b.items.map((i) => '• ' + plainText(i.spans)).join('\n') : b.t === 'code' ? b.text : b.t === 'image' ? b.caption : '')).filter(Boolean).join('\n\n');
}
