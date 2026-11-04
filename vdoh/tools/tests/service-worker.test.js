const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../sw.js'), 'utf8');
const version = Number(source.match(/vdoh-v(\d+)/)[1]);
function worker({ failedCore = false } = {}) {
  const events = {}, stores = new Map(), requested = [];
  let skip = false, online = true;
  const key = req => new URL(typeof req === 'string' ? req : req.url, 'https://vdoh.test').href;
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(urls) { if (failedCore) throw new Error('missing core'); for (const url of urls) store.set(key(url), new Response(url)); },
        async add(url) { store.set(key(url), new Response(url)); },
        async put(req, res) { store.set(key(req), res); },
        async match(req) { return store.get(key(req))?.clone(); }
      };
    },
    async match(req) { for (const store of stores.values()) if (store.has(key(req))) return store.get(key(req)).clone(); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  const context = { URL, Response, Promise, caches, location: { origin: 'https://vdoh.test' },
    self: { addEventListener(type, fn) { events[type] = fn; }, async skipWaiting() { skip = true; }, clients: { async claim() {} } },
    async fetch(req) { requested.push(key(req)); if (!online) throw new Error('offline'); return new Response('network', { status: key(req).endsWith('/missing/') ? 404 : 200 }); }
  };
  vm.createContext(context); vm.runInContext(source, context);
  const event = async type => { let promise; events[type]({ waitUntil(p) { promise = p; } }); return promise; };
  const get = async (pathname, mode = 'navigate') => { let response; events.fetch({ request: { method: 'GET', url: key(pathname), mode }, respondWith(p) { response = p; } }); return response; };
  return { caches, stores, requested, event, get, offline() { online = false; }, get skipped() { return skip; } };
}
test('install precaches the entry script and generated nested pages', async () => {
  const w = worker(); await w.event('install');
  assert.equal(w.skipped, true);
  assert.ok(await w.caches.match(`/js/entry.js?v=${version}`));
  assert.ok(await w.caches.match('/p/dlinnyj-vydoh/'));
  assert.ok(await w.caches.match('/moe/'));
  w.offline();
  assert.equal(await (await w.get('/p/dlinnyj-vydoh/')).text(), '/p/dlinnyj-vydoh/');
});
test('failed required core download does not activate a partial new version', async () => {
  const w = worker({ failedCore: true });
  await assert.rejects(w.event('install'), /missing core/);
  assert.equal(w.skipped, false);
});
test('uncached known nested page falls back to the root shell; unknown URL never does', async () => {
  const w = worker(); await w.event('install');
  w.stores.get(`vdoh-v${version}`).delete('https://vdoh.test/p/dlinnyj-vydoh/');
  w.offline();
  assert.equal(await (await w.get('/p/dlinnyj-vydoh/')).text(), '/index.html');
  assert.equal((await w.get('/missing/')).type, 'error');
});
test('a server 404 stays 404 instead of becoming the home page', async () => {
  const w = worker(); await w.event('install');
  assert.equal((await w.get('/missing/')).status, 404);
});
test('activation keeps the previous app version and unrelated caches', async () => {
  const w = worker();
  for (const cacheName of ['other-app', `vdoh-v${version - 2}`, `vdoh-v${version - 1}`]) await w.caches.open(cacheName);
  await w.event('install'); await w.event('activate');
  assert.deepEqual(await w.caches.keys(), ['other-app', `vdoh-v${version - 1}`, `vdoh-v${version}`]);
});
test('versioned assets are exact cache matches and do not fall back across versions', async () => {
  const w = worker(); await w.event('install'); w.offline();
  assert.equal(await (await w.get(`/js/app.js?v=${version}`, 'cors')).text(), `/js/app.js?v=${version}`);
  await assert.rejects(w.get(`/js/app.js?v=${version + 1}`, 'cors'), /offline/);
  assert.equal(w.requested.length, 1);
});


test('audio files are cached on first use in their own cache and survive version changes', async () => {
  const w = worker(); await w.event('install');
  assert.equal(await w.caches.match('/audio/rain-2.mp3'), undefined);
  assert.equal(await (await w.get('/audio/rain-2.mp3', 'cors')).text(), 'network');
  await new Promise(r => setImmediate(r));
  assert.ok(w.stores.get('vdoh-audio').has('https://vdoh.test/audio/rain-2.mp3'));
  w.offline();
  assert.equal(await (await w.get('/audio/rain-2.mp3', 'cors')).text(), 'network');
  await w.event('activate');
  assert.ok((await w.caches.keys()).includes('vdoh-audio'));
});
