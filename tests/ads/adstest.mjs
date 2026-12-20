// Τεστ διαφημίσεων AdSense: καθαρισμός ρυθμίσεων, θέσεις, ads.txt, δικαιώματα (μόνο Superadmin), εμφάνιση.
// BASE=… ADMIN_COOKIE="sid=…(superadmin)" OTHER_COOKIE="sid=…(απλός διαχειριστής με 'settings')" node tests/ads/adstest.mjs
const B = process.env.BASE || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const { cleanAds, adSlot, adsTxt, splitHtml, adsAllowedOn } = await import(new URL('../../lib/ads.mjs', import.meta.url));
const PUB = 'ca-pub-1234567890123456';

console.log('Ρυθμίσεις');
let c = cleanAds({ on: true, client: 'ca-pub-123"><script>', slots: { list: '12<b>3' } });
ok(c.client === '' && c.on === false, 'λάθος κωδικός εκδότη → απορρίπτεται, οι διαφημίσεις μένουν κλειστές');
c = cleanAds({ on: true, client: 'pub-1234567890123456', age: 0, slots: { list: '1234567890', home: 'abc' }, places: { list: true, home: true } });
ok(c.client === PUB && c.on, 'pub-… γίνεται ca-pub-…');
ok(c.age === 1, 'ηλικία: ποτέ «χωρίς ηλικία» (0 → παιδιά)');
ok(c.slots.home === '' && adSlot(c, 'home') === null && adSlot(c, 'list')?.slot === '1234567890', 'θέση χωρίς σωστό κωδικό μονάδας δεν εμφανίζεται');
ok(adsTxt(PUB) === 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n' && adsTxt('x') === '', 'ads.txt σωστό');
ok(!adsAllowedOn('/editor-panel/ads') && !adsAllowedOn('/play/hangman') && !adsAllowedOn('/contact') && !adsAllowedOn('/welcome') && adsAllowedOn('/welcome', true) && adsAllowedOn('/articles/x'), 'σελίδες χωρίς διαφημίσεις');
const html = Array.from({ length: 8 }, (_, i) => `<p>Π${i}</p>`).join('');
const [a1, a2] = splitHtml(html, 4);
ok(a1.endsWith('<p>Π3</p>') && a2.startsWith('<p>Π4</p>') && a1 + a2 === html, 'χωρισμός κειμένου μετά την 4η παράγραφο');
ok(splitHtml('<p>a</p><p>b</p>', 4)[1] === '', 'μικρό άρθρο: όχι διαφήμιση στη μέση');

const d = cleanAds({});
ok(d.client === 'ca-pub-7899194454877427' && d.verify && !d.on, 'προεπιλογή: κωδικός osaden, επαλήθευση ναι, διαφημίσεις κλειστές');
ok(cleanAds({ client: '' }).client === '' && !cleanAds({ client: '' }).verify, 'αν ο Superadmin σβήσει τον κωδικό, δεν φορτώνεται τίποτα');
const { withAdsPrivacy, privacySections } = await import(new URL('../../lib/privacyAds.mjs', import.meta.url));
const ph = '<h2>Cookies</h2><p>Χρησιμοποιούμε μόνο ένα απαραίτητο cookie συνεδρίας, για να παραμένεις συνδεδεμένος. Δεν χρησιμοποιούμε cookies διαφημίσεων ή παρακολούθησης.</p><h2>Υπηρεσίες τρίτων</h2><p>Email και φιλοξενία.</p>';
const pw = withAdsPrivacy(ph);
ok(!pw.includes('Δεν χρησιμοποιούμε cookies διαφημίσεων') && pw.includes('Google AdSense') && pw.includes('δεν είναι εξατομικευμένες'), 'απόρρητο: η λάθος φράση φεύγει, μπαίνει η ενημέρωση για τις διαφημίσεις');
ok(withAdsPrivacy(pw) === pw && privacySections([{ type: 'custom', props: { html: '<p>Έχουμε AdSense.</p>' } }])[0].props.html === '<p>Έχουμε AdSense.</p>', 'απόρρητο: δεν αλλάζει αν ήδη αναφέρει AdSense');
console.log('Δικαιώματα');
const H = { 'content-type': 'application/json', origin: B };
let r = await fetch(B + '/api/admin/ads');
ok(r.status === 401, 'χωρίς σύνδεση → 401');
if (process.env.OTHER_COOKIE) {
  r = await fetch(B + '/api/admin/ads', { headers: { ...H, cookie: process.env.OTHER_COOKIE } });
  ok(r.status === 403, 'απλός διαχειριστής (ακόμα και με «Ρυθμίσεις») δεν βλέπει τις διαφημίσεις → 403');
  r = await fetch(B + '/api/admin/ads', { method: 'PUT', headers: { ...H, cookie: process.env.OTHER_COOKIE }, body: JSON.stringify({ on: true, client: 'ca-pub-9999999999999999' }) });
  ok(r.status === 403, 'απλός διαχειριστής δεν αλλάζει τον κωδικό εκδότη μέσω API → 403');
}
if (process.env.ADMIN_COOKIE) {
  const A = { ...H, cookie: process.env.ADMIN_COOKIE };
  const orig = (await (await fetch(B + '/api/admin/ads', { headers: A })).json()).settings;
  ok(!!orig, 'Superadmin βλέπει τις ρυθμίσεις');
  if (process.env.OTHER_COOKIE) ok(orig.client !== 'ca-pub-9999999999999999', 'η προσπάθεια του απλού διαχειριστή δεν άλλαξε τίποτα');
  r = await fetch(B + '/api/admin/ads', { method: 'PUT', headers: A, body: JSON.stringify({ on: true, client: PUB, test: true, slots: { article_mid: '1111111111', article_end: '2222222222', list: '3333333333', home: '4444444444' }, places: { article_mid: true, article_end: true, list: true, home: true }, every: 3, midAfter: 2 }) });
  ok(r.ok, 'αποθήκευση');
  const txt = await (await fetch(B + '/ads.txt')).text();
  ok(txt.includes('pub-1234567890123456, DIRECT'), '/ads.txt ενημερώθηκε');
  let p = await (await fetch(B + '/')).text();
  ok(p.includes('google-adsense-account') && p.includes('4444444444') && p.includes('data-tag-for-age-treatment="1"') && p.includes('data-adtest="on"'), 'αρχική: meta + μονάδα + ηλικία + δοκιμαστική');
  p = await (await fetch(B + '/articles')).text();
  ok(p.includes('3333333333'), 'λίστα άρθρων: μονάδα ανάμεσα στις κάρτες');
  p = await (await fetch(B + '/articles/ads-test')).text();
  ok(p.includes('1111111111') && p.includes('2222222222') && p.indexOf('1111111111') < p.indexOf('Παράγραφος 5'), 'άρθρο: μέσα στο κείμενο (μετά την 2η παράγραφο) + στο τέλος');
  p = await (await fetch(B + '/contact')).text();
  ok(!p.includes('class="adsbygoogle"'), 'επικοινωνία: καμία διαφήμιση');
  p = await (await fetch(B + '/welcome')).text();
  ok(!p.includes('class="adsbygoogle"'), '/welcome: καμία διαφήμιση (προεπιλογή)');
  await fetch(B + '/api/admin/ads', { method: 'PUT', headers: A, body: JSON.stringify({ ...orig, client: PUB, on: false, verify: true }) });
  p = await (await fetch(B + '/')).text();
  ok(!p.includes('class="adsbygoogle"') && p.includes('adsbygoogle.js?client=' + PUB), 'κλειστές + επαλήθευση: κώδικας στο HTML, καμία διαφήμιση');
  await fetch(B + '/api/admin/ads', { method: 'PUT', headers: A, body: JSON.stringify({ ...orig, client: PUB, on: false, verify: false }) });
  p = await (await fetch(B + '/')).text();
  ok(!p.includes('class="adsbygoogle"') && !p.includes('adsbygoogle.js'), 'όλα κλειστά: καμία διαφήμιση, ούτε script');
  await fetch(B + '/api/admin/ads', { method: 'PUT', headers: A, body: JSON.stringify(orig) });
}
console.log(`\n${pass} επιτυχίες, ${fail} αποτυχίες`); process.exit(fail ? 1 : 0);
