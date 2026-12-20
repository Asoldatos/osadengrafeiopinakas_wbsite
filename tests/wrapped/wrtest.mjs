// Τεστ για το θέμα «Osaden Wrapped»: καθαρισμός δεδομένων, αποθήκευση από τη σύνταξη, εμφάνιση στο άρθρο.
// BASE=http://localhost:3000 ADMIN_COOKIE="sid=…" node tests/wrapped/wrtest.mjs
const B = process.env.BASE || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const { cleanStory, templateStory, SCENES, PALETTES, FX, MAX_SCENES, rampOf, cleanScene } = await import(new URL('../../lib/wrapped.mjs', import.meta.url));

console.log('Καθαρισμός ιστορίας (χωρίς διακομιστή)');
const t = templateStory();
ok(t.scenes.length === 9 && t.scenes.every((s) => SCENES[s.type] && PALETTES[s.pal] && FX[s.fx]), 'το πρότυπο έχει 9 έγκυρες σκηνές');
ok(t.scenes[0].type === 'intro' && t.scenes.at(-1).type === 'outro', 'ξεκινά με εισαγωγή, τελειώνει με κλείσιμο');
let c = cleanStory({ scenes: [{ type: 'hack', pal: 'nope', fx: 'boom', lines: 'γεια' }] });
ok(c.scenes[0].type === 'statement' && PALETTES[c.scenes[0].pal] && FX[c.scenes[0].fx], 'άγνωστος τύπος/χρώμα/εφέ → ασφαλείς προεπιλογές');
c = cleanStory({ music: { url: 'javascript:alert(1)' }, scenes: [{ type: 'photo', image: 'javascript:alert(1)' }, { type: 'outro', links: [{ label: 'x', url: 'javascript:alert(1)' }, { label: 'ok', url: '/articles' }, { label: 'ext', url: 'https://osaden.gr' }, { label: 'proto', url: '//evil.com' }] }] });
ok(c.music.url === '' && c.scenes[0].image === '', 'σύνδεσμοι javascript: απορρίπτονται (μουσική, εικόνα)');
ok(c.scenes[1].links.length === 2 && c.scenes[1].links.every((l) => l.url === '/articles' || l.url === 'https://osaden.gr'), 'κουμπιά: μόνο /… ή https://, όχι //evil.com');
c = cleanStory({ scenes: Array.from({ length: 50 }, () => ({ type: 'statement', lines: 'x'.repeat(5000), dur: 999 })) });
ok(c.scenes.length === MAX_SCENES && c.scenes[0].lines.length === 600 && c.scenes[0].dur === 30, `όρια: ${MAX_SCENES} σκηνές, 600 χαρακτήρες, έως 30 δευτερόλεπτα`);
c = cleanStory({ scenes: [{ type: 'top', items: Array.from({ length: 20 }, (_, i) => ({ label: `#${i}`, evil: 'x' })) }] });
ok(c.scenes[0].items.length === 8 && !('evil' in c.scenes[0].items[0]), 'λίστες: έως 8 στοιχεία, μόνο γνωστά πεδία');
ok(cleanStory({ mode: 'weird' }).mode === 'stories' && cleanStory({ mode: 'scroll' }).mode === 'scroll', 'τρόπος: ιστορίες ή κύλιση');
ok(Object.values(PALETTES).every((p) => rampOf(p).length === 7 && /^#[0-9A-F]{6}$/i.test(p.bg)), 'κάθε παλέτα είναι «υγρό ολόγραμμα» με 7 χρώματα');
const old = cleanScene({ type: 'intro', pal: 'violet', fx: 'liquid' });
ok(PALETTES[old.pal] && old.fx === 'none', 'παλιές ιστορίες (violet/liquid) μετατρέπονται στις νέες παλέτες');

console.log('Αποθήκευση από τη σύνταξη');
const H = { 'content-type': 'application/json', origin: B, ...(process.env.ADMIN_COOKIE ? { cookie: process.env.ADMIN_COOKIE } : {}) };
const slug = `wr-test-${Date.now()}`;
let r = await fetch(B + '/api/admin/articles', { method: 'POST', headers: { 'content-type': 'application/json', origin: B }, body: JSON.stringify({ title: 'x', theme: 'wrapped' }) });
ok(r.status === 401, 'χωρίς σύνδεση → 401');
const bad = { ...t, music: { url: 'javascript:x' }, scenes: [...t.scenes, { type: 'photo', image: 'javascript:alert(1)', word: '<img src=x onerror=alert(1)>' }] };
r = await fetch(B + '/api/admin/articles', { method: 'POST', headers: H, body: JSON.stringify({ title: 'Wrapped τεστ', slug, content: '<p>Κείμενο για όσους δεν θέλουν κίνηση.</p>', status: 'published', theme: 'wrapped', story: bad, tags: [], gallery: [], videos: [], links: [] }) });
let j = await r.json();
ok(r.status === 201 && j.theme === 'wrapped' && j.story.scenes.length === 10, 'άρθρο Wrapped αποθηκεύτηκε');
ok(j.story.music.url === '' && j.story.scenes.at(-1).image === '', 'ο διακομιστής καθάρισε τους επικίνδυνους συνδέσμους');
const id = j.id;
r = await fetch(B + `/api/admin/articles/${id}`, { method: 'PUT', headers: H, body: JSON.stringify({ theme: 'whatever' }) }); j = await r.json();
ok(j.theme === 'classic', 'άγνωστο θέμα → κανονικό άρθρο');
await fetch(B + `/api/admin/articles/${id}`, { method: 'PUT', headers: H, body: JSON.stringify({ theme: 'wrapped' }) });

console.log('Στο άρθρο');
let h = await (await fetch(B + `/articles/${slug}`)).text();
ok(h.includes('wr-cover') && h.includes('Πάμε'), 'κάρτα «Πάμε» στη θέση του εξωφύλλου');
ok(h.includes('Κείμενο για όσους δεν θέλουν κίνηση'), 'το κείμενο του άρθρου μένει (προσβασιμότητα, μηχανές αναζήτησης)');
ok(!h.includes('<img src=x onerror'), 'το κείμενο των σκηνών δεν γίνεται HTML');
await fetch(B + `/api/admin/articles/${id}`, { method: 'PUT', headers: H, body: JSON.stringify({ theme: 'classic' }) });
h = await (await fetch(B + `/articles/${slug}`)).text();
ok(!h.includes('wr-cover'), 'κανονικό θέμα: κανένα Wrapped');
await fetch(B + `/api/admin/articles/${id}`, { method: 'PUT', headers: H, body: JSON.stringify({ theme: 'wrapped', story: { scenes: [] } }) });
h = await (await fetch(B + `/articles/${slug}`)).text();
ok(!h.includes('wr-cover'), 'Wrapped χωρίς σκηνές: δείχνεται σαν κανονικό άρθρο');
if (!process.env.KEEP) await fetch(B + `/api/admin/articles/${id}`, { method: 'DELETE', headers: H });

console.log(`\n${pass} επιτυχίες, ${fail} αποτυχίες`);
process.exit(fail ? 1 : 0);
