// Τεστ του API των εφαρμογών (/api/app/v1). BASE=http://localhost:3000 ADMIN_COOKIE="sid=…" PGLOCAL=… node tests/app/api.mjs
const B = process.env.BASE || 'http://localhost:3000';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const get = async (p, h = {}) => { const r = await fetch(B + p, { headers: h }); let j = null; try { j = await r.json(); } catch {} return { r, j }; };
const V = '/api/app/v1';

console.log('Ρυθμίσεις & αρχική');
let { r, j } = await get(V + '/config');
ok(r.status === 200 && j.api === 1 && j.name && j.colors?.paper && /^https?:\/\//.test(j.logo) && j.app.min_version.reader >= 1, 'config: όνομα, χρώματα, απόλυτο λογότυπο, ελάχιστη έκδοση', j);
ok(!/ENCRYPTION|password|secret|token|DATABASE/i.test(JSON.stringify(j)), 'config: κανένα μυστικό');
ok(/s-maxage=\d+/.test(r.headers.get('cache-control') || '') && r.headers.get('x-robots-tag') === 'noindex', 'cache + noindex', r.headers.get('cache-control'));
({ r, j } = await get(V + '/home'));
ok(r.status === 200 && Array.isArray(j.latest) && j.latest.length > 0 && Array.isArray(j.featured) && Array.isArray(j.categories) && Array.isArray(j.editions) && Array.isArray(j.videos), 'home: όλες οι ενότητες', Object.keys(j || {}));
ok(j.latest.every((a) => a.slug && a.title && a.url.startsWith('http') && (a.cover === null || a.cover.startsWith('http'))), 'home: κάρτες άρθρων με απόλυτες διευθύνσεις');
ok(!j.latest.some((a) => a.slug === 'proxeiro'), 'home: όχι πρόχειρα');

console.log('Άρθρα');
({ r, j } = await get(V + '/articles?limit=2&page=1'));
ok(r.status === 200 && j.items.length === 2 && j.total >= 4 && j.has_more === true && j.page === 1, 'λίστα με σελίδες', j);
({ j } = await get(V + '/articles?limit=999'));
ok(j.limit === 30, 'όριο 30 ανά σελίδα');
({ j } = await get(V + '/articles?category=sxoleio'));
ok(j.items.length >= 1 && j.items.every((a) => a.category?.slug === 'sxoleio'), 'φίλτρο κατηγορίας', j);
({ j } = await get(V + '/articles?q=' + encodeURIComponent('Πλούσιο')));
ok(j.items.some((a) => a.slug === 'plouisio-arthro'), 'αναζήτηση');
({ j } = await get(V + '/articles?q=' + encodeURIComponent("%' or 1=1 --")));
ok(Array.isArray(j.items), 'αναζήτηση με περίεργους χαρακτήρες δεν σπάει');
({ r, j } = await get(V + '/articles/plouisio-arthro'));
ok(r.status === 200 && j.blocks.length >= 5 && j.blocks[0].t === 'h' && j.blocks.some((b) => b.t === 'image' && b.src.startsWith('http') && b.caption === 'Λεζάντα'), 'άρθρο: μπλοκ', j?.blocks);
ok(j.blocks.some((b) => b.spans?.some((s) => s.href === B.replace('localhost', 'localhost') + '/articles/allo-arthro' || /\/articles\/allo-arthro$/.test(s.href || ''))), 'άρθρο: εσωτερικοί σύνδεσμοι απόλυτοι');
ok(j.author?.name === 'Μαρία Τεστ' && j.author.photo?.startsWith('http') && j.category?.name === 'Σχολείο' && j.reading_minutes >= 1, 'άρθρο: συντάκτης/κατηγορία/λεπτά');
ok(j.videos[0]?.youtube === 'dQw4w9WgXcQ' && j.gallery[0]?.startsWith('http') && j.links[0]?.url === 'https://example.com', 'άρθρο: βίντεο, γκαλερί, σύνδεσμοι');
ok(j.theme === 'classic' && j.story === null && Array.isArray(j.related), 'άρθρο: θέμα + σχετικά');
({ r, j } = await get(V + '/articles/osaden-wrapped-2026'));
ok(r.status === 200 && j.theme === 'wrapped' && Array.isArray(j.story?.scenes) && j.story.scenes.length > 0, 'άρθρο Wrapped: η ιστορία έρχεται', j?.story && Object.keys(j.story));
({ r } = await get(V + '/articles/proxeiro'));
ok(r.status === 404, 'πρόχειρο άρθρο → 404');
({ r, j } = await get(V + '/articles/' + encodeURIComponent("x' or '1'='1")));
ok(r.status === 404 && j.code === 'not_found', 'κακό slug → 404 (όχι 500)');

console.log('Τεύχη, βίντεο, ομάδα, σελίδες');
({ r, j } = await get(V + '/editions'));
ok(r.status === 200 && j.items.some((e) => e.slug === 'teuxos-1') && !('pdf' in j.items[0]), 'τεύχη: λίστα χωρίς PDF');
({ r, j } = await get(V + '/editions/teuxos-1'));
ok(r.status === 200 && j.pdf.digital.url.endsWith('/api/pdf/digital/teuxos-1') && j.pdf.print.url.includes('/api/pdf/print/teuxos-1') && typeof j.pdf.print.requires_account === 'boolean', 'τεύχος: PDF μόνο μέσω /api/pdf', j?.pdf);
ok(!JSON.stringify(j).includes('secret.blob'), 'τεύχος: ΠΟΤΕ η κρυφή διεύθυνση του αρχείου');
ok(j.hotspots[0]?.config?.blocks?.[0]?.t === 'p' && j.hotspots[0].config.url.startsWith('http'), 'τεύχος: διαδραστικά σημεία', j?.hotspots);
({ j } = await get(V + '/videos'));
ok(j.items[0]?.youtube === 'dQw4w9WgXcQ' && j.items[0].thumb.startsWith('https://'), 'βίντεο');
({ r } = await get(V + '/videos/vid-1'));
ok(r.status === 200, 'ένα βίντεο');
({ j } = await get(V + '/writers'));
ok(j.items.some((w) => w.name === 'Μαρία Τεστ'), 'ομάδα');
({ j } = await get(V + '/categories'));
ok(j.items.some((c) => c.slug === 'sxoleio' && c.count >= 1), 'κατηγορίες');
({ r, j } = await get(V + '/pages/privacy'));
ok(r.status === 200 && j.blocks.length > 3 && j.title, 'σελίδα «Απόρρητο» σε μπλοκ');
({ r, j } = await get(V + '/pages/home'));
ok(r.status === 200 && Array.isArray(j.sections) && j.sections.length > 0 && j.sections.every((x) => x.type && x.props && x.style), 'αρχική του Σχεδιαστή σε ενότητες', j?.sections?.map((x) => x.type));
ok(!JSON.stringify(j.sections).match(/"(image|bgImage|bg_image)":"\/(?!\/)/), 'ενότητες: καμία σχετική διεύθυνση εικόνας');
({ r } = await get(V + '/pages/..%2Fetc'));
ok(r.status === 404, 'κακή σελίδα → 404');

if (process.env.PGLOCAL) {
  console.log('Συντήρηση');
  const pg = (await import('pg')).default; const db = new pg.Pool({ connectionString: process.env.PGLOCAL });
  const prev = (await db.query("select value from settings where key='site'")).rows[0]?.value || {};
  await db.query("insert into settings(key,value) values('site',$1::jsonb) on conflict(key) do update set value=excluded.value", [JSON.stringify({ ...prev, maintenance: { ...(prev.maintenance || {}), enabled: true, title: 'Συντήρηση τεστ', message: 'Πίσω σύντομα' } })]);
  try {
    ({ r, j } = await get(V + '/home'));
    ok(r.status === 503 && j.code === 'maintenance' && j.maintenance.title === 'Συντήρηση τεστ' && r.headers.get('cache-control') === 'no-store', 'συντήρηση: περιεχόμενο → 503, χωρίς cache', j);
    ({ r } = await get(V + '/articles/plouisio-arthro'));
    ok(r.status === 503, 'συντήρηση: και τα άρθρα');
    ({ r, j } = await get(V + '/config'));
    ok(r.status === 200 && j.maintenance.enabled === true, 'συντήρηση: config απαντά');
    ({ r } = await get(V + '/pages/privacy'));
    ok(r.status === 200, 'συντήρηση: το «Απόρρητο» διαβάζεται');
    if (process.env.ADMIN_COOKIE) { ({ r } = await get(V + '/home', { cookie: process.env.ADMIN_COOKIE })); ok(r.status === 200 && r.headers.get('cache-control') === 'no-store', 'συντήρηση: διαχειριστής βλέπει, χωρίς cache'); }
  } finally {
    await db.query("update settings set value=$1::jsonb where key='site'", [JSON.stringify(prev)]); await db.end();
  }
}
if (process.env.ADMIN_COOKIE) {
  console.log('Σύνδεση «όπως browser» από εφαρμογή (cookies + Origin)');
  ({ r } = await get('/api/auth/me', { cookie: process.env.ADMIN_COOKIE }));
  ok(r.status === 200, 'εφαρμογή με cookie: /api/auth/me');
  r = await fetch(B + '/api/admin/ads', { method: 'PUT', headers: { cookie: process.env.ADMIN_COOKIE, 'content-type': 'application/json' }, body: '{}' });
  ok(r.status === 403, 'αλλαγή ΧΩΡΙΣ Origin → 403 (η εφαρμογή πρέπει να στέλνει Origin)');
  const cur = (await (await fetch(B + '/api/admin/ads', { headers: { cookie: process.env.ADMIN_COOKIE } })).json()).settings;
  r = await fetch(B + '/api/admin/ads', { method: 'PUT', headers: { cookie: process.env.ADMIN_COOKIE, origin: B, 'content-type': 'application/json' }, body: JSON.stringify(cur) });
  ok(r.status === 200, 'αλλαγή ΜΕ Origin → 200');
  r = await fetch(B + '/api/admin/articles', { headers: { cookie: 'sid=wrongtoken' } });
  ok(r.status === 401, 'λάθος cookie → 401');
}

console.log('Νέα: παιχνίδια, περιπέτειες, βοήθεια, ενημερώσεις, θέμα, App Links');
({ r, j } = await get(V + '/play'));
ok(r.status === 200 && j.games.some((g) => g.key === 'quiz' && g.needs_account) && j.games.some((g) => g.key === 'memory' && !g.needs_account) && j.me === null && r.headers.get('cache-control') === 'no-store', 'play: παιχνίδια ανώνυμα, χωρίς cache', j?.games);
const locked = j.adventures.find((a) => a.unlock_level > 0), free = j.adventures.find((a) => a.unlock_level === 0);
ok(locked?.locked === true && free?.locked === false && j.badges.length > 0 && j.avatars.includes('happy'), 'play: κλείδωμα περιπετειών');
({ r, j } = await get(V + '/adventures/' + free.slug));
ok(r.status === 200 && Array.isArray(j.scenes) && j.scenes.length > 0 && j.signed_in === false, 'ξεκλείδωτη περιπέτεια: σκηνές', j && Object.keys(j));
({ r, j } = await get(V + '/adventures/' + locked.slug));
ok(r.status === 401 && j.code === 'login_required' && !('scenes' in j), 'κλειδωμένη, ανώνυμος → 401 χωρίς σκηνές', j);
if (process.env.STUDENT_COOKIE) {
  ({ r, j } = await get(V + '/adventures/' + locked.slug, { cookie: process.env.STUDENT_COOKIE }));
  ok(r.status === 403 && j.code === 'locked' && !('scenes' in j), 'κλειδωμένη, μαθητής χαμηλού επιπέδου → 403', j);
  ({ j } = await get(V + '/play', { cookie: process.env.STUDENT_COOKIE }));
  ok(j.me?.nickname === 'Μαθητής' && typeof j.me.level === 'number', 'play: με cookie μαθητή έρχεται το επίπεδο');
}
({ r, j } = await get(V + '/help'));
ok(r.status === 200 && j.items.length >= 1 && j.items[0].slug, 'βοήθεια: λίστα');
({ r, j } = await get(V + '/help/' + j.items[0].slug));
ok(r.status === 200 && j.blocks.length > 0 && j.blocks.some((b) => b.t === 'step' && b.number === 1 && Array.isArray(b.blocks)), 'βοήθεια: οδηγός με βήματα', j?.blocks?.map((b) => b.t));
({ r } = await get(V + '/help/../../etc'));
ok(r.status === 404, 'βοήθεια: κακό slug → 404');
({ r, j } = await get(V + '/updates?since=2020-01-01T00:00:00Z'));
ok(r.status === 200 && j.now && Array.isArray(j.articles) && new Date(j.since) > new Date('2025-01-01'), 'ενημερώσεις: έως 14 ημέρες πίσω', { since: j?.since });
({ j } = await get(V + '/updates?since=' + encodeURIComponent(new Date(Date.now() + 864e5).toISOString())));
ok(j.articles.length === 0, 'ενημερώσεις: τίποτα από το μέλλον');
({ j } = await get(V + '/updates?since=garbage'));
ok(Array.isArray(j.articles), 'ενημερώσεις: κακή ημερομηνία δεν σπάει');
if (process.env.PGLOCAL) {
  const pg = (await import('pg')).default; const db = new pg.Pool({ connectionString: process.env.PGLOCAL });
  const prevMode = (await db.query("select mode from themes where slug='christmas'")).rows[0]?.mode;
  const prevApp = (await db.query("select value from settings where key='app'")).rows[0]?.value;
  try {
    await db.query("update themes set mode='on' where slug='christmas'");
    ({ j } = await get(V + '/config'));
    ok(j.theme?.slug === 'christmas' && j.theme.colors?.paper && j.theme.mascot.costume === 'santa' && (!j.theme.audio.music || j.theme.audio.music.url.startsWith('http')), 'config: εποχιακό θέμα', j?.theme && Object.keys(j.theme));
    await db.query("update themes set mode='off' where slug='christmas'");
    ({ j } = await get(V + '/config'));
    ok(j.theme === null, 'config: χωρίς θέμα όταν είναι κλειστό');
    await db.query("insert into settings(key,value) values('app',$1::jsonb) on conflict(key) do update set value=excluded.value", [JSON.stringify({ android: [{ package: 'gr.osaden.app', sha256: ['AB:'.repeat(31) + 'CD', 'bad'] }, { package: 'bad pkg', sha256: ['AB:'.repeat(31) + 'CD'] }], min_version: { reader: 3 } })]);
    r = await fetch(B + '/.well-known/assetlinks.json'); j = await r.json();
    ok(r.status === 200 && j.length === 1 && j[0].target.package_name === 'gr.osaden.app' && j[0].target.sha256_cert_fingerprints.length === 1, 'assetlinks: μόνο έγκυρα πακέτα/αποτυπώματα', j);
    ({ j } = await get(V + '/config'));
    ok(j.app.min_version.reader === 3, 'config: ελάχιστη έκδοση από τις ρυθμίσεις');
  } finally {
    await db.query("update themes set mode=$1 where slug='christmas'", [prevMode || 'auto']);
    if (prevApp) await db.query("update settings set value=$1::jsonb where key='app'", [JSON.stringify(prevApp)]); else await db.query("delete from settings where key='app'");
    await db.end();
  }
}
console.log(`\n${pass} πέρασαν, ${fail} απέτυχαν`); process.exit(fail ? 1 : 0);
