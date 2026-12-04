/* =====================================================================================
   Απλό Markdown → HTML για τα κοινά άρθρα των αιθουσών (ίδιος κώδικας στον browser για την
   προεπισκόπηση και στον διακομιστή για την αποστολή στη σύνταξη). Πρώτα γίνεται escape όλου του
   κειμένου, άρα δεν περνάει ποτέ HTML από τους χρήστες· μετά υπάρχει και ο έλεγχος sanitize της σύνταξης.
   Υποστηρίζει: ## τίτλος, ### υπότιτλος, - λίστα, 1. αριθμημένη, > παράθεμα, --- γραμμή,
   **έντονα**, *πλάγια*, __υπογράμμιση__, [κείμενο](https://…), ![περιγραφή](https://…εικόνα).
   ===================================================================================== */
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeUrl = (u) => (/^(https?:\/\/|\/)[^\s"'<>]+$/i.test(u) ? u : null);
export function inline(s) {
  let t = esc(s);
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, u) => { const v = safeUrl(u.replace(/&amp;/g, '&')); return v ? `<img src="${esc(v)}" alt="${alt}">` : m; });
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, u) => { const v = safeUrl(u.replace(/&amp;/g, '&')); return v ? `<a href="${esc(v)}">${txt}</a>` : m; });
  t = t.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+?)__/g, '<u>$1</u>').replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  return t;
}
export function mdToHtml(src = '') {
  const lines = String(src).replace(/\r/g, '').split('\n'), out = [];
  let para = [], list = null, quote = [];
  const flushP = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
  const flushL = () => { if (list) { out.push(`<${list.t}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.t}>`); list = null; } };
  const flushQ = () => { if (quote.length) { out.push(`<blockquote><p>${quote.map(inline).join('<br>')}</p></blockquote>`); quote = []; } };
  const flush = () => { flushP(); flushL(); flushQ(); };
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    let m;
    if (!l.trim()) { flush(); continue; }
    if ((m = l.match(/^(#{2,4})\s+(.+)$/))) { flush(); const n = Math.min(4, m[1].length); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if (/^#\s+/.test(l)) { flush(); out.push(`<h2>${inline(l.replace(/^#\s+/, ''))}</h2>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(l.trim())) { flush(); out.push('<hr>'); continue; }
    if ((m = l.match(/^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/))) { flush(); const v = safeUrl(m[2]); if (v) { out.push(`<figure><img src="${esc(v)}" alt="${esc(m[1])}">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`); continue; } }
    if ((m = l.match(/^>\s?(.*)$/))) { flushP(); flushL(); quote.push(m[1]); continue; }
    if ((m = l.match(/^\s*[-*•]\s+(.+)$/))) { flushP(); flushQ(); if (!list || list.t !== 'ul') { flushL(); list = { t: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.+)$/))) { flushP(); flushQ(); if (!list || list.t !== 'ol') { flushL(); list = { t: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    flushL(); flushQ(); para.push(l);
  }
  flush();
  return out.join('\n');
}
export const words = (s) => (String(s).match(/[\p{L}\p{N}]+/gu) || []).length;
