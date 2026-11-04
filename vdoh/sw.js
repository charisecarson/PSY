
const VERSION = 'vdoh-v160';
const V = VERSION.replace('vdoh-v', '');
const AUDIO_CACHE = 'vdoh-audio';
const MOVEMENT_ASSETS = ["/img/movement-charge/cat-10-0.png?v=90","/img/movement-charge/cat-10-1.png?v=90","/img/movement-charge/cat-11-0.png?v=90","/img/movement-charge/cat-11-1.png?v=90","/img/movement-charge/cat-12-0.png?v=90","/img/movement-charge/cat-12-1.png?v=90","/img/movement-charge/cat-13-0.png?v=90","/img/movement-charge/cat-14-0.png?v=90","/img/movement-charge/cat-14-1.png?v=90","/img/movement-charge/cat-15-0.png?v=90","/img/movement-charge/cat-15-1.png?v=90","/img/movement-charge/cat-16-0.png?v=90","/img/movement-charge/cat-16-1.png?v=90","/img/movement-charge/cat-17-0.png?v=90","/img/movement-charge/cat-18-0.png?v=90","/img/movement-charge/cat-18-1.png?v=90","/img/movement-charge/cat-1a-0.png?v=90","/img/movement-charge/cat-1a-1.png?v=90","/img/movement-charge/cat-1b-0.png?v=90","/img/movement-charge/cat-1b-1.png?v=90","/img/movement-charge/cat-2-0.png?v=90","/img/movement-charge/cat-2-1.png?v=90","/img/movement-charge/cat-3-0.png?v=90","/img/movement-charge/cat-3-1.png?v=90","/img/movement-charge/cat-4a-0.png?v=90","/img/movement-charge/cat-4a-1.png?v=90","/img/movement-charge/cat-4b-0.png?v=90","/img/movement-charge/cat-4b-1.png?v=90","/img/movement-charge/cat-4c-0.png?v=90","/img/movement-charge/cat-4c-1.png?v=90","/img/movement-charge/cat-5-0.png?v=90","/img/movement-charge/cat-5-1.png?v=90","/img/movement-charge/cat-6-0.png?v=90","/img/movement-charge/cat-6-1.png?v=90","/img/movement-charge/cat-7-0.png?v=90","/img/movement-charge/cat-7-1.png?v=90","/img/movement-charge/cat-8-0.png?v=90","/img/movement-charge/cat-8-1.png?v=90","/img/movement-charge/cat-9-0.png?v=90","/img/movement-charge/cat-9-1.png?v=90","/img/movement-charge/cat-arm-circle.webp?v=90","/img/movement-charge/cat-base-0.png?v=90","/img/movement-charge/cat-finish-0.png?v=90","/img/movement-charge/cat-shoulder-circle.webp?v=90","/img/movement-charge/girl-10-0.png?v=90","/img/movement-charge/girl-10-1.png?v=90","/img/movement-charge/girl-11-0.png?v=90","/img/movement-charge/girl-11-1.png?v=90","/img/movement-charge/girl-12-0.png?v=90","/img/movement-charge/girl-12-1.png?v=90","/img/movement-charge/girl-13-0.png?v=90","/img/movement-charge/girl-13-1.png?v=90","/img/movement-charge/girl-14-0.png?v=90","/img/movement-charge/girl-14-1.png?v=90","/img/movement-charge/girl-15-0.png?v=90","/img/movement-charge/girl-15-1.png?v=90","/img/movement-charge/girl-16-0.png?v=90","/img/movement-charge/girl-16-1.png?v=90","/img/movement-charge/girl-17-0.png?v=90","/img/movement-charge/girl-18-0.png?v=90","/img/movement-charge/girl-18-1.png?v=90","/img/movement-charge/girl-1a-0.png?v=90","/img/movement-charge/girl-1a-1.png?v=90","/img/movement-charge/girl-1b-0.png?v=90","/img/movement-charge/girl-1b-1.png?v=90","/img/movement-charge/girl-2-0.png?v=90","/img/movement-charge/girl-2-1.png?v=90","/img/movement-charge/girl-3-0.png?v=90","/img/movement-charge/girl-3-1.png?v=90","/img/movement-charge/girl-4a-0.png?v=90","/img/movement-charge/girl-4a-1.png?v=90","/img/movement-charge/girl-4b-0.png?v=90","/img/movement-charge/girl-4b-1.png?v=90","/img/movement-charge/girl-4c-0.png?v=90","/img/movement-charge/girl-4c-1.png?v=90","/img/movement-charge/girl-5-0.png?v=90","/img/movement-charge/girl-5-1.png?v=90","/img/movement-charge/girl-6-0.png?v=90","/img/movement-charge/girl-6-1.png?v=90","/img/movement-charge/girl-7-0.png?v=90","/img/movement-charge/girl-7-1.png?v=90","/img/movement-charge/girl-8-0.png?v=90","/img/movement-charge/girl-8-1.png?v=90","/img/movement-charge/girl-9-0.png?v=90","/img/movement-charge/girl-9-1.png?v=90","/img/movement-charge/girl-arm-circle.webp?v=90","/img/movement-charge/girl-shoulder-circle.webp?v=90"];
const ROUTES = ["/moe/","/moe/diary/","/moe/history/","/moe/saved/","/moe/notes/","/moe/data/","/moe/diary/new/","/moe/diary/history/","/moe/notes/new/","/moe/saved/future_/","/moe/saved/plan_/","/moe/saved/dump_/","/moe/saved/order_/","/moe/saved/pleasant_/","/moe/saved/draw_/","/moe/saved/good3_/","/moe/saved/thoughts/","/moe/saved/support_/","/moe/saved/ifthen_/","/moe/saved/voice/","/moe/saved/letter/","/moe/saved/bodymap/","/moe/saved/values/","/moe/saved/wave/","/moe/saved/focus_/","/moe/saved/contact/","/moe/saved/evening_/","/moe/saved/tasks/","/moe/saved/plan_/edit/","/moe/saved/pleasant_/edit/","/moe/saved/support_/edit/","/p/dlinnyj-vydoh/","/p/kvadratnoe-dyhanie/","/p/dvojnoj-vdoh/","/p/dyhanie-4-7-8/","/p/5-4-3-2-1/","/p/napryach-i-otpustit/","/p/karta-tela/","/p/vygruzit-mysli/","/p/obyatie-babochki/","/p/odno-malenkoe-delo/","/p/vstryahnutsya/","/p/golos-podderzhki/","/p/kompas-viny/","/p/neotpravlennoe-pismo/","/p/malenkij-kontakt/","/p/perezhdat-volnu/","/p/zazemlenie/","/p/koleso-emocij/","/p/kompas-cennostej/","/p/chekap-potrebnostej/","/p/tyazhest-i-teplo/","/p/myagkaya-rastyazhka/","/p/akvarium/","/p/tihij-kokon/","/p/listya-na-reke/","/p/stop-kadr/","/p/razbor-mysli/","/p/tri-scenariya/","/p/krug-vliyaniya/","/p/peretasovka/","/p/reshenie-problemy/","/p/temperaturnaya-perezagruzka/","/p/tajm-aut/","/p/protivopolozhnoe-dejstvie/","/p/poprosit-ili-otkazat/","/p/mesto-dlya-gorya/","/p/bezopasnoe-mesto/","/p/tri-horoshih-momenta/","/p/karta-opory/","/p/sdvinutsya-s-mesta/","/p/fokus-sessiya/","/p/plan-priyatnyh-del/","/p/narisovat-sostoyanie/","/p/plan-na-trudnye-dni/","/p/ritual-zaversheniya-dnya/","/p/pismo-sebe-v-budushchee/","/p/stimul-reakciya/","/p/razobrat-dela/","/p/vnutrennij-gps/","/t/blagopoluchie/","/t/depressiya/","/t/trevoga/","/t/stress/","/t/vygoranie/","/a/psiholog-psihoterapevt-psihiatr/","/a/kogda-pora-obratitsya/","/a/perepady-nastroeniya/","/a/kak-vybrat-specialista/","/a/pervaya-vstrecha/","/p/skanirovanie-tela/"];
const PRECACHE_MOVEMENT = false;
const CORE = ['/', '/index.html', `/css/style.css?v=${V}`, `/js/audio.js?v=${V}`, `/js/data.js?v=${V}`, `/js/app.js?v=${V}`, `/js/entry.js?v=${V}`, `/js/header.js?v=${V}`, `/js/practice-page.js?v=${V}`, '/manifest.json'];
const OPTIONAL = ['/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
  '/fonts/caveat-cyrillic-500-normal.woff2', '/fonts/caveat-latin-500-normal.woff2', '/fonts/lora-cyrillic-400-italic.woff2', '/fonts/lora-cyrillic-500-normal.woff2', '/fonts/lora-latin-400-italic.woff2', '/fonts/lora-latin-500-normal.woff2', '/fonts/onest-cyrillic-400-normal.woff2', '/fonts/onest-cyrillic-500-normal.woff2', '/fonts/onest-latin-400-normal.woff2', '/fonts/onest-latin-500-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll([...CORE, ...(PRECACHE_MOVEMENT ? MOVEMENT_ASSETS : [])]);
    await Promise.all([...OPTIONAL, ...ROUTES].map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => {
    const old = keys.filter(k => /^vdoh-v\d+$/.test(k) && k !== VERSION).sort((a, b) => Number(b.slice(6)) - Number(a.slice(6)));
    return Promise.all(old.slice(1).map(k => caches.delete(k)));
  }).then(() => self.clients.claim()));
});
const remember = async (req, res) => {
  if (res.ok) { try { await (await caches.open(VERSION)).put(req, res.clone()); } catch (err) {} }
  return res;
};
const match = async req => {
  const current = await caches.open(VERSION);
  const hit = await current.match(req);
  if (hit) return hit;
  const url = new URL(typeof req === 'string' ? req : req.url, location.origin);
  const requested = url.searchParams.get('v');
  if (/^\d+$/.test(requested || '') && requested !== V) {
    const name = `vdoh-v${requested}`;
    if ((await caches.keys()).includes(name)) return (await caches.open(name)).match(req);
  }
};
const offline = async req => {
  const hit = await match(req);
  if (hit) return hit;
  const path = new URL(req.url).pathname.replace(/index\.html$/, '');
  if (req.mode === 'navigate' && (path === '/' || /^\/moe\/(?:[a-zA-Z0-9_-]+\/)*$/.test(path) || ROUTES.includes(path))) {
    return (await match('/index.html')) || Response.error();
  }
  return Response.error();
};
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/audio/')) {
    e.respondWith(caches.open(AUDIO_CACHE).then(async c => (await c.match(req)) || fetch(req).then(res => { if (res.ok && res.status === 200) c.put(req, res.clone()).catch(() => {}); return res; })));
    return;
  }
  const versioned = /\.(js|css)$/.test(url.pathname) && url.searchParams.has('v');
  if (versioned) {
    e.respondWith(match(req).then(hit => hit || fetch(req).then(res => remember(req, res))));
    return;
  }
  const fresh = req.mode === 'navigate' || /\.(html|json)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) {
    e.respondWith(
      fetch(req).then(res => remember(req, res)).catch(() => offline(req))
    );
    return;
  }
  e.respondWith(match(req).then(hit => hit || fetch(req).then(res => remember(req, res))));
});

















