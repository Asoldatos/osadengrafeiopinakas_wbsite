// Τεστ σελίδας διαφημίσεων (/welcome): καθαρισμός ρυθμίσεων, μετρητής, δικαιώματα, εμφάνιση.
// BASE=http://localhost:3000 ADMIN_COOKIE="sid=…" node tests/landing/lptest.mjs
const B = process.env.BASE || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const { cleanLanding, sourceOf, LANDING_DEFAULTS } = await import(new URL('../../lib/landing.mjs', import.meta.url));

console.log('Καθαρισμός ρυθμίσεων');
let c = cleanLanding({ ctaHref: 'javascript:alert(1)', cta2Href: '//evil.com', title: '' });
ok(c.ctaHref === LANDING_DEFAULTS.ctaHref && c.cta2Href === LANDING_DEFAULTS.cta2Href, 'σύνδεσμοι javascript: και //evil.com απορρίπτονται');
ok(cleanLanding({ ctaHref: '/giveaway' }).ctaHref === '/giveaway' && cleanLanding({ ctaHref: '#newsletter' }).ctaHref === '#newsletter' && cleanLanding({ ctaHref: 'https://osaden.gr/x' }).ctaHref === 'https://osaden.gr/x', 'επιτρέπονται /…, #ενότητα, https://');
ok(c.title === LANDING_DEFAULTS.title, 'κενός τίτλος → προεπιλογή');
c = cleanLanding({ faq: Array.from({ length: 20 }, () => ({ q: 'x', a: 'y', evil: 1 })), articlesCount: 999, articlesMode: 'drop', sections: { faq: false, hack: true } });
ok(c.faq.length === 8 && !('evil' in c.faq[0]) && c.articlesCount === 12 && c.articlesMode === 'popular', 'όρια: 8 ερωτήσεις, 12 άρθρα, γνωστές τιμές');
ok(c.sections.faq === false && !('hack' in c.sections) && c.sections.articles === true, 'ενότητες: μόνο γνωστές');
ok(sourceOf({ gclid: 'abc' }) === 'google' && sourceOf({ utm_source: 'Insta<script>' }) === 'instascript' && sourceOf({}) === 'direct', 'πηγή: gclid → google, καθαρισμός utm_source');

c = cleanLanding({ music: { on: true, url: 'javascript:alert(1)' } });
ok(c.music.url === '' && c.music.on === false, 'μουσική: javascript: απορρίπτεται, χωρίς αρχείο δεν ενεργοποιείται');
c = cleanLanding({ music: { on: true, url: '/audio/x.mp3', volume: 9, fadeInMs: -5, title: 'x'.repeat(200) } });
ok(c.music.on && c.music.volume === 1 && c.music.fadeInMs === 0 && c.music.title.length === 80, 'μουσική: όρια έντασης, fade, τίτλου');
console.log('Δικαιώματα');
const H = { 'content-type': 'application/json', origin: B };
let r = await fetch(B + '/api/admin/landing');
ok(r.status === 401, 'ρυθμίσεις χωρίς σύνδεση → 401');
r = await fetch(B + '/api/admin/landing', { method: 'PUT', headers: H, body: '{"on":false}' });
ok(r.status === 401, 'αλλαγή χωρίς σύνδεση → 401');
r = await fetch(B + '/api/landing/hit', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.com' }, body: '{"kind":"visit"}' });
ok(r.status === 403, 'μετρητής από ξένο origin → 403');
r = await fetch(B + '/api/landing/hit', { method: 'POST', headers: H, body: '{"kind":"drop table"}' });
ok(r.status === 400, 'άγνωστο είδος → 400');

if (process.env.ADMIN_COOKIE) {
  const A = { ...H, cookie: process.env.ADMIN_COOKIE };
  console.log('Μετρητής + πίνακας');
  const before = await (await fetch(B + '/api/admin/landing', { headers: A })).json();
  const sum = (d, k) => d.days.reduce((a, x) => a + x[k], 0);
  for (const kind of ['visit', 'visit', 'click', 'signup']) await fetch(B + '/api/landing/hit', { method: 'POST', headers: H, body: JSON.stringify({ kind, src: 'lptest' }) });
  const after = await (await fetch(B + '/api/admin/landing', { headers: A })).json();
  ok(sum(after, 'visits') - sum(before, 'visits') === 2 && sum(after, 'clicks') - sum(before, 'clicks') === 1 && sum(after, 'signups') - sum(before, 'signups') === 1, 'μετράει επισκέψεις/κλικ/εγγραφές');
  ok(after.days.length === 30 && after.bySrc.some((x) => x.src === 'lptest'), '30 ημέρες + ανά πηγή');
  r = await fetch(B + '/api/admin/landing', { method: 'PUT', headers: A, body: JSON.stringify({ ...after.settings, title: 'Τίτλος τεστ <b>', sections: { ...after.settings.sections, faq: false }, music: { on: true, url: '/audio/christmas-music.mp3', title: 'Μουσική τεστ', volume: 0.5 } }) });
  ok(r.ok, 'αποθήκευση ρυθμίσεων');
  let html = await (await fetch(B + '/welcome')).text();
  ok(html.includes('/audio/christmas-music.mp3') && html.includes('Μουσική τεστ'), 'η μουσική φτάνει στη σελίδα');
  html = await (await fetch(B + '/welcome?utm_source=google')).text();
  ok(html.includes('Τίτλος τεστ &lt;b&gt;') && !html.includes('Τίτλος τεστ <b>'), 'ο τίτλος εμφανίζεται, χωρίς HTML');
  ok(html.includes('noindex') && !html.includes('Συχνές ερωτήσεις'), 'noindex + κρυμμένη ενότητα δεν εμφανίζεται');
  await fetch(B + '/api/admin/landing', { method: 'PUT', headers: A, body: JSON.stringify({ ...after.settings, on: false }) });
  r = await fetch(B + '/welcome', { redirect: 'manual' });
  ok([307, 308].includes(r.status) || (r.status === 200 && !(await r.text()).includes('lp-hero')), 'κλειστή σελίδα → αρχική');
  await fetch(B + '/api/admin/landing', { method: 'PUT', headers: A, body: JSON.stringify(after.settings) });
}
console.log(`\n${pass} επιτυχίες, ${fail} αποτυχίες`); process.exit(fail ? 1 : 0);
