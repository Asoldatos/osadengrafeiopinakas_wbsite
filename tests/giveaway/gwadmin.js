// Οθόνες: η «Δοκιμή» της σύνταξης, όλη η εμπειρία (προεπισκόπηση, δοκιμαστική συμμετοχή, δοκιμαστικός νικητής, καθαρισμός).
const { chromium, devices } = require('playwright');
const B = process.env.BASE || 'http://localhost:3000', ADMIN = process.env.ADMIN_PATH || '/editor-panel/giveaways', O = (process.env.SHOTS || require('path').join(__dirname, 'shots')) + '/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✓' : '  ✗', m); };
const hdr = process.env.ADMIN_COOKIE ? { cookie: process.env.ADMIN_COOKIE } : { 'x-test-admin': '1' };
const api = async (method, path, body) => (await fetch(B + path, { method, headers: { 'content-type': 'application/json', origin: B, ...hdr }, body: body && JSON.stringify(body) })).json();
(async () => {
  const b = await chromium.launch();
  const mk = async (o) => { const c = await b.newContext(o); if (process.env.ADMIN_COOKIE) await c.addCookies(process.env.ADMIN_COOKIE.split(/;\s*/).map((kv) => { const i = kv.indexOf('='); return { name: kv.slice(0, i), value: kv.slice(i + 1), url: B }; }));
    const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon|404|409|400/.test(m.text()) && p.errs.push(m.text())); return p; };
  const D = await mk({ viewport: { width: 1360, height: 900 } }), M = await mk({ ...devices['Pixel 7'] });
  const g = await api('POST', '/api/admin/giveaways', { title: 'Το Μυστικό των Χριστουγέννων', subtitle: 'Βρες τις κρυμμένες λέξεις!', value: '10 €', status: 'draft', style: 'gold',
    ends_at: new Date(Date.now() + 3 * 864e5).toISOString(), config: { visible: false, reveal_at: new Date(Date.now() + 3 * 864e5).toISOString(), words: { count: 3, answers: ['χιόνι', 'κιμωλία', 'δώρο'] } } });

  console.log('Κρυφό: οι μαθητές δεν βλέπουν τίποτα');
  await D.goto(B + '/contact'); await wait(800); ok(!(await D.isVisible('.gw-banner')), 'κρυφός/πρόχειρος διαγωνισμός δεν φαίνεται στη σελίδα');

  console.log('Πίνακας → Δοκιμή');
  await D.goto(`${B}${ADMIN}?id=${g.id}`); await D.waitForSelector('.gwa-tabs'); await D.click('.gwa-tabs button:has-text("Δοκιμή")'); await D.waitForSelector('.gwa-checks');
  const no = await D.locator('.gwa-checks li.no').count(); ok(no >= 3, `έλεγχος ετοιμότητας: ${no} θέματα (κρυφό, πρόχειρο, YouTube…)`);
  await wait(500); await D.screenshot({ path: O + 'a1-test-lab.png', fullPage: true });
  await D.click('.gwa-states button:nth-child(3)'); await wait(600); ok(/αποκάλυψη έγινε/i.test(await D.textContent('.gwa-pv')), 'προεπισκόπηση «μετά το live»');
  await D.click('.gwa-states button:nth-child(2)'); await wait(600); ok(/έκλεισαν/i.test(await D.textContent('.gwa-pv')), 'προεπισκόπηση «έκλεισαν οι συμμετοχές»');
  await D.click('.gwa-states button:nth-child(1)'); await wait(400);
  const W = D.locator('.gwa-test .cf-wgrid input');
  for (const [i, w] of ['ΧΙΟΝΙ', 'Κιμωλια', 'δώρο '].entries()) await W.nth(i).fill(w);
  await D.click('.gwa-test .card:nth-child(3) .btn-primary'); await D.waitForSelector('.gwa-res'); ok(/ΣΩΣΤΕΣ/.test(await D.textContent('.gwa-res')), 'δοκιμαστική συμμετοχή: δέχεται κεφαλαία/χωρίς τόνους');
  await W.nth(1).fill('πίνακας'); await D.click('.gwa-test .card:nth-child(3) .btn-primary'); await wait(500); ok(/ΛΑΘΟΣ/.test(await D.textContent('.gwa-res')), 'δοκιμαστική συμμετοχή με λάθος λέξη: απορρίπτεται');

  console.log('Η πραγματική σελίδα Επικοινωνία σε προεπισκόπηση');
  const href = await D.getAttribute('.gwa-test a.btn-primary', 'href'); ok(/gwpreview=\d+/.test(href), 'σύνδεσμος προεπισκόπησης');
  await M.goto(B + href); await M.waitForSelector('.gw-banner'); ok(await M.isVisible('.gw-testbar'), 'λωρίδα «ΠΡΟΕΠΙΣΚΟΠΗΣΗ ΣΥΝΤΑΞΗΣ»');
  await M.click('.gw-banner .gw-btn'); await M.waitForSelector('.cf-wgrid');
  await M.fill('#cf-n', 'Σύνταξη'); await M.fill('#cf-e', 'admin@test.gr');
  for (const [i, w] of ['χιόνι', 'κιμωλία', 'δώρο'].entries()) await M.fill(`.cf-wgrid input >> nth=${i}`, w);
  for (const c of await M.locator('.cf .chk input').all()) await c.check();
  await M.click('.cf button[type=submit]'); await M.waitForSelector('.gw-testnote'); ok(/ΣΩΣΤΕΣ/.test(await M.textContent('.gw-testnote')), 'στέλνει από τη σελίδα σαν μαθητής → «ΔΟΚΙΜΗ: ΣΩΣΤΕΣ»');
  await M.screenshot({ path: O + 'a2-preview-entry.png', fullPage: true });

  console.log('Δοκιμαστική σελίδα νικητή');
  await D.fill('.gwa-test .card:nth-child(4) input >> nth=0', 'Δοκιμαστής'); await D.click('.gwa-test .card:nth-child(4) .gwa-save .btn-primary'); await D.waitForSelector('.gwa-test .gwa-link code');
  const link = await D.textContent('.gwa-test .gwa-link code'); ok(/\/giveaway\/[a-f0-9]{48}/.test(link), 'σύνδεσμος δοκιμαστικού νικητή');
  await M.goto(B + new URL(link).pathname); await M.waitForSelector('.gw-grid'); ok(await M.isVisible('.gw-testbar'), 'η σελίδα νικητή γράφει «ΔΟΚΙΜΗ»');
  await M.click('[aria-label="Δωροκάρτα Roblox"]'); await M.click('.gw-bar .gw-btn'); await M.waitForSelector('text=Έλεγχος 1 από 2'); await M.click('text=Ναι, αυτή θέλω'); await M.waitForSelector('.gw-form');
  await M.fill('.gw-form input[autocomplete=name]', 'Δοκιμαστής'); await M.fill('.gw-form input[autocomplete=tel]', '6900000000'); await M.fill('.gw-form input[type=email]', 'admin@test.gr');
  await M.click('.gw-check .gw-btn.sm'); await M.waitForSelector('.gw-warn, .gw-ok'); await M.click('.gw-radios label:nth-child(1)'); await M.check('.gw-check .gw-tick input');
  await M.click('.gw-actions .gw-btn:not(.ghost)'); await M.waitForSelector('text=Έλεγχος 2 από 2');
  await M.fill('.gw-confirm input:not([type=checkbox])', 'roblox'); await M.check('.gw-confirm input[type=checkbox]');
  await M.locator('.gw-hold').scrollIntoViewIfNeeded(); const hb = await M.locator('.gw-hold').boundingBox(); await M.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await M.mouse.down(); await wait(1600); await M.mouse.up();
  await M.waitForSelector('.gw-done'); ok(true, 'όλη η διαδρομή του νικητή ολοκληρώθηκε'); await wait(800); await M.screenshot({ path: O + 'a3-test-winner-done.png' });

  console.log('Πίσω στον πίνακα');
  await D.reload(); await D.click('.gwa-tabs button:has-text("Δοκιμή")'); await D.waitForSelector('.gwa-tlist');
  ok(/Ολοκληρώθηκε · Roblox/.test(await D.textContent('.gwa-test .card:nth-child(4)')), 'ο πίνακας δείχνει τη δοκιμή: ολοκληρώθηκε, Roblox');
  ok(!(await D.textContent('.gwa-tabs')).includes('Συμμετοχές (1)') && (await D.textContent('.gwa-tabs')).includes('Συμμετοχές (0)'), 'οι δοκιμές δεν μπαίνουν στις πραγματικές συμμετοχές');
  await D.screenshot({ path: O + 'a4-test-lab-after.png', fullPage: true });
  D.on('dialog', (d) => d.accept());
  await D.evaluate(() => { window.confirm = () => true; });
  await D.click('.gwa-test .btn.danger'); await wait(800); ok(/Δοκιμαστικές συμμετοχές: 0 · δοκιμαστικές σελίδες νικητή: 0/.test(await D.textContent('.gwa-test')), 'καθαρισμός όλων των δοκιμών');
  console.log('errors', D.errs, M.errs); ok(!D.errs.length && !M.errs.length, 'χωρίς σφάλματα JavaScript');
  await api('DELETE', `/api/admin/giveaways/${g.id}`);
  console.log(`\n${pass} πέρασαν, ${fail} απέτυχαν`); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FAILED', e.message.split('\n')[0]); process.exit(1); });
