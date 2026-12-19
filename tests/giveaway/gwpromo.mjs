// Τεστ καμπάνιας διαγωνισμού: έναρξη με επιλογή άρθρου, δικαιώματα, τι βλέπουν οι επισκέπτες σε κάθε σελίδα.
// Χρειάζεται: ιστότοπο που τρέχει με δοκιμαστική βάση, ADMIN_COOKIE, ένα ΔΗΜΟΣΙΕΥΜΕΝΟ άρθρο (ART) κι ένα ΠΡΟΧΕΙΡΟ (DRAFT).
const B = process.env.BASE || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const req = async (method, path, body, { admin = false } = {}) => {
  const r = await fetch(B + path, { method, headers: { 'content-type': 'application/json', origin: B, ...(admin && process.env.ADMIN_COOKIE ? { cookie: process.env.ADMIN_COOKIE } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch {} return { s: r.status, j };
};
const page = async (path) => (await fetch(B + path, { cache: 'no-store' })).text();
const { areaOf, cleanGrid, cleanCampaign } = await import(new URL('../../lib/giveaway.mjs', import.meta.url));

console.log('Περιοχές και πίνακας «τι τρέχει πού» (χωρίς διακομιστή)');
ok(areaOf('/') === 'home' && areaOf('/articles') === 'list' && areaOf('/categories/x') === 'list', 'αρχική, λίστα, κατηγορίες');
ok(areaOf('/articles/xmas', '/articles/xmas') === 'target' && areaOf('/articles/allo', '/articles/xmas') === 'article', 'άρθρο διαγωνισμού ≠ άλλο άρθρο');
ok(areaOf('/editions/1') === 'editions' && areaOf('/play/games/x') === 'play' && areaOf('/videos') === 'videos' && areaOf('/account/friends') === 'community' && areaOf('/contact?kind=giveaway#cf') === 'contact' && areaOf('/help/x') === 'other', 'τεύχη, παιχνίδια, βίντεο, κοινότητα, επικοινωνία, άλλες');
let gr = cleanGrid({});
ok(gr.bar.home && !gr.bar.contact && gr.popup.home && gr.popup.target === undefined && gr.card.home && gr.card.play === undefined && gr.guide.target, 'προεπιλογές: παντού, εκτός από ό,τι δεν επιτρέπεται');
gr = cleanGrid({ grid: { popup: { home: false, target: true }, card: { play: true } } });
ok(gr.popup.home === false && gr.popup.target === undefined && gr.card.play === undefined, 'δεν μπαίνει διαφήμιση σε θέση που δεν επιτρέπεται');
gr = cleanGrid({ place: { popup: false, home: false, bar: true } });
ok(gr.popup.home === false && gr.popup.article === false && gr.card.home === false && gr.card.list === true && gr.bar.videos === true, 'παλιές ρυθμίσεις μετατρέπονται σωστά');
ok(cleanCampaign({ on: true }).on === false, 'χωρίς άρθρο δεν μπορεί να είναι ενεργή');

const CFG = { visible: true, reveal_at: new Date(Date.now() + 2 * 864e5).toISOString(), youtube: 'https://www.youtube.com/@osaden', words: { count: 3, answers: ['Χιόνι', 'Κιμωλία', 'Δώρο'] } };
let r = await req('POST', '/api/admin/giveaways', { title: 'Καμπάνια τεστ', prize: 'ΜΥΣΤΙΚΟ-ΔΩΡΟ-XYZ', value: '10 €', style: 'festive', status: 'open', ends_at: new Date(Date.now() + 864e5).toISOString(), config: CFG }, { admin: true });
const gid = r.j?.id; ok(r.s === 201, 'δημιουργία ανοιχτού διαγωνισμού');

console.log('Μερικές λέξεις + κλήρωση αν κανείς δεν τις βρει όλες');
const { scoreAnswers } = await import(new URL('../../lib/giveaway.mjs', import.meta.url));
ok(scoreAnswers(['ΧΙΟΝΙ', 'λάθος', '', 'Χιόνι'], ['Χιόνι', 'Κιμωλία', 'Δώρο']) === 1 && scoreAnswers(['δωρο', 'κιμωλια', 'χιονι'], ['Χιόνι', 'Κιμωλία', 'Δώρο']) === 3, 'μέτρημα σωστών λέξεων (κάθε σωστή μία φορά)');
const C = (name, email, answers) => req('POST', '/api/contact', { kind: 'giveaway', name, email, consent: true, terms: true, answers });
r = await C('Νίκος', 'nikos@test.gr', ['Χιόνι', '', '']); ok(r.s === 201, 'συμμετοχή με 1 από τις 3 λέξεις: ΔΕΚΤΗ');
r = await C('Νίκος', 'nikos@test.gr', ['Χιόνι', 'Κιμωλία', '']); ok(r.s === 201, 'ο ίδιος ξανά με 2 λέξεις: δεκτή');
r = await C('Άννα', 'anna@test.gr', ['λάθος', '', '']); ok(r.s === 201, 'συμμετοχή με λάθος λέξη: δεκτή (μπαίνει στην κλήρωση)');
await req('POST', `/api/admin/giveaways/${gid}`, { a: 'test_entry', name: 'Δοκιμή', answers: ['x'] }, { admin: true });
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'first' }, { admin: true }); ok(r.s === 400, 'καμία πλήρης σωστή → «πρώτη σωστή» δεν βρίσκει νικητή');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'draw' }); ok(r.s === 401, 'κλήρωση μόνο από τη σύνταξη');
const seen = new Set(); let tot = 0;
for (let i = 0; i < 40; i++) { r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'draw' }, { admin: true }); seen.add(r.j?.entry?.email); tot = r.j?.total; }
ok(tot === 2, 'κλήρωση: ένας λαχνός ανά άτομο (2 άτομα, όχι 3 συμμετοχές), χωρίς τις δοκιμαστικές');
ok(seen.size === 2 && seen.has('nikos@test.gr') && seen.has('anna@test.gr'), 'κλήρωση: τυχαία, βγαίνουν και οι δύο, ποτέ η δοκιμαστική');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true });
const annaE = r.j.entries.find((e) => e.email === 'anna@test.gr');
await req('POST', `/api/admin/giveaways/${gid}`, { a: 'verdict', entry_id: annaE.id, verdict: 'invalid' }, { admin: true });
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'draw' }, { admin: true }); ok(r.j.total === 1 && r.j.entry.email === 'nikos@test.gr', 'κλήρωση: οι άκυρες συμμετοχές εξαιρούνται');
r = await C('Μάρκος', 'markos@test.gr', ['δώρο', 'ΚΙΜΩΛΙΑ', 'χιόνι']); ok(r.s === 201, 'πλήρης σωστή συμμετοχή');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'draw' }, { admin: true }); ok(r.s === 400, 'μόλις υπάρξει πλήρης σωστή: ΟΧΙ κλήρωση');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'first' }, { admin: true }); ok(r.j.entry?.email === 'markos@test.gr', '…κερδίζει ο πρώτος με όλες σωστές');
let tp = await page('/giveaway/terms'); ok(/κλήρωση ανάμεσα σε όλους/.test(tp) && /τουλάχιστον μία λέξη/.test(tp) && !/Δεν γίνεται κλήρωση/.test(tp), 'όροι: κλήρωση αν κανείς δεν τις βρει όλες, αρκεί μία λέξη');
tp = await page('/contact?kind=giveaway'); ok(/όσες βρήκες/.test(tp) && /κλήρωση/.test(tp), 'φόρμα και κάρτα: «στείλε όσες βρήκες… κλήρωση»');

console.log('Δικαιώματα και κανόνες έναρξης');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: 1 } });
ok(r.s === 401, 'χωρίς σύνδεση διαχειριστή → 401');
r = await req('GET', `/api/admin/giveaways/${gid}?articles=1`);
ok(r.s === 401, 'η λίστα άρθρων δεν είναι δημόσια');
r = await req('GET', `/api/admin/giveaways/${gid}?articles=1`, null, { admin: true });
const arts = r.j?.articles || [], ART = arts.find((a) => a.live), DRAFT = arts.find((a) => !a.live), OTHER = arts.find((a) => a.live && a.id !== ART?.id);
ok(r.s === 200 && ART && DRAFT, `λίστα άρθρων για επιλογή (${arts.length})`);
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true } }, { admin: true });
ok(r.s === 400, 'έναρξη χωρίς άρθρο → 400');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: DRAFT.id } }, { admin: true });
ok(r.s === 400 && /δημοσιευμένο/.test(r.j.error), 'έναρξη με ΠΡΟΧΕΙΡΟ άρθρο → 400 με εξήγηση');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: 999999 } }, { admin: true });
ok(r.s === 400, 'έναρξη με άρθρο που δεν υπάρχει → 400');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id, started_at: '2000-01-01T00:00:00Z', grid: { popup: { home: false } } } }, { admin: true });
const camp = r.j?.giveaway?.config?.campaign;
ok(r.s === 200 && camp?.on && camp.article_id === ART.id, 'πρώτη έναρξη με το άρθρο του διαγωνισμού');
ok(camp && camp.started_at && !camp.started_at.startsWith('2000'), 'η ώρα έναρξης ορίζεται από τον διακομιστή (όχι από τον πελάτη)');
ok(camp?.grid.popup.home === false && camp.grid.popup.list === true && camp.grid.bar.home === true, 'πίνακας: ό,τι δεν κλείστηκε μένει ανοιχτό');
const started = camp.started_at;

console.log('Οι υπόλοιπες ρυθμίσεις δεν σβήνουν την καμπάνια');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true });
const G = r.j.giveaway;
r = await req('PUT', `/api/admin/giveaways/${gid}`, { ...G, subtitle: 'νέος υπότιτλος', config: { ...G.config, campaign: { on: false, article_id: 5, started_at: '1999-01-01' } } }, { admin: true });
ok(r.s === 200 && r.j.giveaway.config.campaign?.on === true && r.j.giveaway.config.campaign.article_id === ART.id && r.j.giveaway.config.campaign.started_at === started, 'αποθήκευση ρυθμίσεων: η καμπάνια μένει ίδια (δεν αλλάζει από το PUT)');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id, text: { bar: 'ΜΠΑΡΑ-ΤΕΣΤ {n} λέξεις', title: '<script>alert(1)</script>' } } }, { admin: true });
ok(r.j.giveaway.config.campaign.started_at === started, 'οι αλλαγές δεν «ξαναξεκινούν» την καμπάνια');

console.log('Τι βλέπουν οι επισκέπτες');
let h = await page('/');
ok(h.includes('gwp-bar') && h.includes('ΜΠΑΡΑ-ΤΕΣΤ 3 λέξεις'), 'αρχική: μπάρα με το κείμενο της σύνταξης ({n} → 3)');
ok(h.includes('gwp-ban-home') && h.includes(`/articles/${ART.slug}`), 'αρχική: διαφήμιση που οδηγεί στο άρθρο');
ok(!h.includes('<script>alert(1)</script>'), 'τα κείμενα δεν εκτελούνται ως κώδικας');
ok(!/Χιόνι|Κιμωλία|ΜΥΣΤΙΚΟ-ΔΩΡΟ-XYZ/.test(h), 'ποτέ οι σωστές λέξεις ή το δώρο στη σελίδα');
h = await page('/articles');
ok(h.includes('gwp-ban-list') && h.includes('gwp-flag'), 'λίστα άρθρων: διαφήμιση + σήμα στο άρθρο του διαγωνισμού');
h = await page(`/articles/${ART.slug}`);
ok(h.includes('gwp-note') && h.includes('gwp-end') && h.includes('/contact?kind=giveaway#cf'), 'άρθρο διαγωνισμού: οδηγίες πάνω και «Στείλε τις λέξεις» κάτω');
ok(!h.includes('gwp-ban-article'), 'άρθρο διαγωνισμού: χωρίς διαφήμιση του εαυτού του');
if (OTHER) { h = await page(`/articles/${OTHER.slug}`); ok(h.includes('gwp-ban-article') && !h.includes('gwp-note'), 'άλλο άρθρο: διαφήμιση στο τέλος, χωρίς οδηγίες'); }
h = await page('/contact');
ok(h.includes('gwp-hint') && h.includes(`/articles/${ART.slug}`), 'επικοινωνία: «οι λέξεις κρύβονται στο άρθρο…»');

console.log('Θέσεις, παύση, κλείσιμο, απόκρυψη');
await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id, grid: { bar: { home: false }, card: { home: false, article: false } } } }, { admin: true });
h = await page('/'); ok(!h.includes('gwp-bar') && !h.includes('gwp-ban-home'), 'αρχική: κλειστή μπάρα και κάρτα δεν εμφανίζονται');
h = await page('/articles'); ok(h.includes('gwp-bar') && h.includes('gwp-ban-list'), 'λίστα άρθρων: η μπάρα και η κάρτα τρέχουν (ανά σελίδα)');
if (OTHER) { h = await page(`/articles/${OTHER.slug}`); ok(!h.includes('gwp-ban-article') && h.includes('gwp-bar'), 'άλλο άρθρο: χωρίς κάρτα, με μπάρα'); }
await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id, grid: { guide: { target: false } } } }, { admin: true });
h = await page(`/articles/${ART.slug}`); ok(!h.includes('gwp-note') && h.includes('gwp-bar'), 'κλειστές οδηγίες στο άρθρο του διαγωνισμού');

console.log('Πίνακας χωρίς καμία θέση: η σύνταξη βλέπει τον λόγο');
const NONE = { bar: {}, popup: {}, fab: {}, card: {}, guide: {} }; for (const k of Object.keys(NONE)) for (const ar of ['home', 'list', 'target', 'article', 'editions', 'play', 'videos', 'community', 'contact', 'other']) NONE[k][ar] = false;
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id, grid: NONE } }, { admin: true });
ok(r.j.now && r.j.now.active === false && r.j.now.why.some((w) => /καμία θέση/.test(w)), 'ενεργός διακόπτης + άδειος πίνακας → προειδοποίηση «καμία θέση»');
h = await page('/'); ok(!h.includes('gwp-bar') && !h.includes('gwp-ban'), 'και πράγματι οι επισκέπτες δεν βλέπουν τίποτα');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id } }, { admin: true });
ok(r.j.now?.active === true && r.j.now.ads.bar?.includes('home') && r.j.now.ads.card?.includes('home'), '«Παντού» → «οι επισκέπτες βλέπουν τώρα» μπάρα και κάρτα στην αρχική');

console.log('Γενικός διακόπτης: σταματούν οι διαφημίσεις, ΟΧΙ ο διαγωνισμός');
await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: false, article_id: ART.id } }, { admin: true });
h = await page('/'); ok(!h.includes('gwp-'), 'διακόπτης κλειστός: καμία διαφήμιση');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true }); ok(r.j.now?.active === false && r.j.now.why.some((w) => /διακόπτης/.test(w)), 'η σύνταξη βλέπει «ο διακόπτης είναι κλειστός»');
r = await req('GET', '/api/giveaway'); ok(r.j?.giveaway?.open === true, 'ο διαγωνισμός μένει ανοιχτός και δέχεται συμμετοχές');
h = await page('/contact'); ok(h.includes('gw-banner') && !h.includes('gwp-'), 'η κάρτα στην Επικοινωνία φαίνεται κανονικά, χωρίς διαφημίσεις');
h = await page(`/articles/${ART.slug}`); ok(!h.includes('gwp-note'), 'παύση: ούτε οδηγίες στο άρθρο');
r = await req('POST', `/api/admin/giveaways/${gid}`, { a: 'campaign', campaign: { on: true, article_id: ART.id } }, { admin: true });
ok(r.j.giveaway.config.campaign.started_at === started, 'συνέχιση μετά την παύση: ίδια καμπάνια');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true });
await req('PUT', `/api/admin/giveaways/${gid}`, { ...r.j.giveaway, status: 'closed' }, { admin: true });
h = await page('/');
ok(h.includes('gwp-bar') && h.includes('Οι συμμετοχές έκλεισαν') && !h.includes('/contact?kind=giveaway'), 'κλειστός διαγωνισμός: μόνο «έκλεισαν, δες το live», όχι φόρμα');
h = await page(`/articles/${ART.slug}`); ok(!h.includes('gwp-note'), 'κλειστός: χωρίς οδηγίες στο άρθρο');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true });
await req('PUT', `/api/admin/giveaways/${gid}`, { ...r.j.giveaway, status: 'open', config: { ...r.j.giveaway.config, visible: false } }, { admin: true });
h = await page('/'); ok(!h.includes('gwp-'), 'κρυφός διαγωνισμός: η καμπάνια δεν φαίνεται');
r = await req('GET', `/api/admin/giveaways/${gid}`, null, { admin: true });
await req('PUT', `/api/admin/giveaways/${gid}`, { ...r.j.giveaway, config: { ...r.j.giveaway.config, visible: true, reveal_at: new Date(Date.now() - 5 * 36e5).toISOString() }, ends_at: new Date(Date.now() - 6 * 36e5).toISOString() }, { admin: true });
h = await page('/'); ok(!h.includes('gwp-'), 'μετά το live (+3 ώρες): η καμπάνια σβήνει μόνη της');

if (!process.env.KEEP) await req('DELETE', `/api/admin/giveaways/${gid}`, null, { admin: true });
console.log(`\n${pass} επιτυχίες, ${fail} αποτυχίες`);
process.exit(fail ? 1 : 0);
