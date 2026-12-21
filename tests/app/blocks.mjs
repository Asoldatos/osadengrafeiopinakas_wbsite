// Τεστ μετατροπής HTML → μπλοκ για τις εφαρμογές (node tests/app/blocks.mjs)
const { htmlToBlocks, readingMinutes, blocksToText, decodeEntities } = await import(new URL('../../lib/appBlocks.mjs', import.meta.url));
const { cleanHtml } = await import(new URL('../../lib/sanitize.js', import.meta.url)).catch(() => ({}));
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m, extra !== undefined ? JSON.stringify(extra) : ''); } };
const B = 'https://osaden.gr';
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let b = htmlToBlocks('<p>Γεια <strong>σου</strong> <em>κόσμε</em>!</p>', { base: B });
ok(eq(b, [{ t: 'p', spans: [{ text: 'Γεια ' }, { text: 'σου', b: true }, { text: ' ' }, { text: 'κόσμε', i: true }, { text: '!' }] }]), 'παράγραφος με έντονα/πλάγια', b);
b = htmlToBlocks('<h2>Τίτλος &amp; «υπότιτλος»</h2><h3>Δεύτερος</h3>');
ok(b[0].t === 'h' && b[0].level === 2 && b[0].spans[0].text === 'Τίτλος & «υπότιτλος»' && b[1].level === 3, 'τίτλοι + entities', b);
b = htmlToBlocks('<p>Δες <a href="/articles/x" target="_self">εδώ</a> και <a href="javascript:alert(1)">κακό</a> και <a href="https://ex.com">έξω</a></p>', { base: B });
ok(b[0].spans[1].href === 'https://osaden.gr/articles/x' && !b[0].spans.some((s) => s.href && s.href.startsWith('javascript')) && b[0].spans.some((s) => s.href === 'https://ex.com'), 'σύνδεσμοι: σχετικοί → απόλυτοι, javascript: πετιέται', b);
b = htmlToBlocks('<ul><li>Ένα</li><li>Δύο <b>έντονο</b><ul><li>Μέσα</li></ul></li><li>Τρία</li></ul><ol><li>Α</li></ol>');
ok(b.length === 2 && b[0].t === 'list' && !b[0].ordered && b[0].items.map((i) => i.depth + ':' + i.spans.map((s) => s.text).join('')).join('|') === '0:Ένα|0:Δύο έντονο|1:Μέσα|0:Τρία' && b[1].ordered, 'λίστες (και εμφωλευμένες)', b);
b = htmlToBlocks('<figure class="img-wide"><img src="/uploads/a.jpg" alt="Εικόνα"><figcaption>Λεζάντα <b>εδώ</b></figcaption></figure><img src="javascript:x"><img src="https://x.blob.vercel-storage.com/b.png" alt="">', { base: B });
ok(b.length === 2 && b[0].t === 'image' && b[0].src === 'https://osaden.gr/uploads/a.jpg' && b[0].caption === 'Λεζάντα εδώ' && b[0].align === 'wide' && b[1].src.startsWith('https://x.blob'), 'εικόνες με λεζάντα, μη ασφαλείς πετιούνται', b);
b = htmlToBlocks('<blockquote><p>Πρώτη</p><p>Δεύτερη</p></blockquote><aside class="callout callout-warn"><p>Προσοχή!</p></aside>');
ok(b[0].t === 'quote' && blocksToText([b[0]]) === 'Πρώτη\n\nΔεύτερη' && b[1].t === 'callout' && b[1].kind === 'warn', 'παράθεμα + πλαίσιο', b);
b = htmlToBlocks('<p>Γραμμή 1<br>Γραμμή 2</p><hr><pre><code>let x = 1;\nlet y = 2;</code></pre>');
ok(b[0].spans[0].text === 'Γραμμή 1\nΓραμμή 2' && b[1].t === 'hr' && b[2].t === 'code' && b[2].text === 'let x = 1;\nlet y = 2;', 'br, hr, κώδικας', b);
b = htmlToBlocks('Σκέτο κείμενο χωρίς p <i>και</i> τέλος');
ok(b.length === 1 && b[0].t === 'p' && blocksToText(b) === 'Σκέτο κείμενο χωρίς p και τέλος', 'κείμενο χωρίς ετικέτες', b);
b = htmlToBlocks('<p>   </p><p></p><div><p>Μέσα σε div</p></div><script>alert(1)</script>');
ok(b.length === 2 && b[0].spans[0].text === 'Μέσα σε div', 'κενά αγνοούνται, άγνωστες ετικέτες → μόνο κείμενο', b);
ok(decodeEntities('&#x1F600; &#039; &nbsp;&unknown;') === '😀 \' \u00a0&unknown;', 'entities (αριθμητικά/άγνωστα)');
ok(readingMinutes([{ t: 'p', spans: [{ text: 'λέξη '.repeat(450) }] }]) === 2 && readingMinutes([]) === 1, 'λεπτά ανάγνωσης');
b = htmlToBlocks('<p>Χωρίς κλείσιμο<p>Δεύτερη<ul><li>χωρίς κλείσιμο');
ok(b.length === 3 && b[2].t === 'list', 'ανθεκτικό σε χαλασμένο HTML', b);
if (cleanHtml) {
  const dirty = '<p onclick="x()">Α<script>bad()</script><img src=x onerror=alert(1)><a href="javascript:1">κ</a></p><iframe src="https://evil"></iframe>';
  b = htmlToBlocks(cleanHtml(dirty), { base: B });
  ok(!JSON.stringify(b).match(/script|onerror|javascript|iframe|evil/i), 'μαζί με cleanHtml: τίποτα επικίνδυνο', b);
}
console.log(`\n${pass} πέρασαν, ${fail} απέτυχαν`); process.exit(fail ? 1 : 0);
