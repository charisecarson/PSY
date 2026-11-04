const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const harness = require('./helpers/app-dom.cjs');
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('Mine is a normal page entered from the header, with header and menu links and without an open sheet', () => {
  const h = harness();
  assert.equal(h.document.querySelectorAll('#menu [data-mine]').length, 1);
  assert.equal(h.document.querySelector('.top [data-mine]').getAttribute('href'), '/moe/');
  h.context.appTest.openMine();
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(h.document.querySelector('#minePage').hidden, false);
  assert.equal(h.document.querySelector('#main').hidden, true);
  assert.equal(h.document.querySelector('#sheet').hidden, true);
  assert.equal(h.document.querySelector('#minePage h1').textContent, 'Моё');
  assert.equal(h.document.querySelectorAll('#minePage nav .mine-nav').length, 6);
  assert.equal(h.document.querySelector('#diaryNote'), null);
  h.click('[data-moe="/moe/diary/"]');
  h.click('[data-diary-edit]');
  assert.equal(h.document.querySelector('#minePage #diaryNote').tagName, 'TEXTAREA');
});

test('Direct entry, old hash and refresh restore local records without rewriting their keys', () => {
  const note = 'Первая строка\nВторая <строка> & детали';
  const storage = { 'vdoh-diary': JSON.stringify({ [day()]: { m: 1, s: 2, n: note } }), 'vdoh-fav': '["exhale"]', 'vdoh-hidden': '["box"]', 'vdoh-results': '{"anxiety":[{"t":1,"v":3}]}' };
  for (const url of ['https://vdoh.test/moe/', 'https://vdoh.test/moe/index.html', 'https://vdoh.test/#moe']) {
    const h = harness({ url, storage, initial: true });
    assert.equal(h.context.location.pathname, '/moe/');
    assert.equal(h.context.location.hash, '');
    h.click('[data-moe="/moe/diary/"]');
    h.click('[data-diary-edit]');
    assert.equal(h.document.querySelector('#diaryNote').value, note);
    h.click('[data-diary-cancel]');
    h.click('[data-mine-back]');
    h.click('[data-mine-back]');
    assert.ok(h.document.querySelector('[data-moe="/#practices"]'));
    h.click('[data-moe="/moe/data/"]');
    assert.ok(h.document.querySelector('[data-unhide="box"]'));
    h.click('[data-mine-back]');
    h.click('[data-moe="/moe/history/"]');
    assert.ok(h.document.querySelector('[data-moe^="/moe/history/anxiety/"]'));
    for (const [key, value] of Object.entries(storage)) assert.equal(h.store.get(key), value);
    assert.equal(h.document.querySelector('meta[name="robots"]').getAttribute('content'), 'noindex,follow');
  }
});

test('Typing persists a separate multiline diary draft and explicit save commits it', () => {
  const h = harness(); h.context.appTest.openMine(); h.click('[data-moe="/moe/diary/"]');
  h.click('[data-diary-edit]');
  const text = '  первая\nвторая\n</textarea><script>alert(1)</script>\n';
  h.input('#diaryNote', text);
  assert.equal(JSON.parse(h.store.get('vdoh-drafts'))['diary-' + day()].value.n, text);
  assert.equal(h.store.has('vdoh-diary'), false);
  h.click('[data-dm="1"]');
  assert.equal(h.document.querySelector('#diaryNote').value, text);
  h.input('#diarySleep', '7,5');
  const reload = harness({ url: 'https://vdoh.test/moe/', storage: Object.fromEntries(h.store), initial: true });
  reload.click('[data-moe="/moe/diary/"]');
  reload.click('[data-diary-edit]');
  assert.equal(reload.document.querySelector('#diaryNote').value, text);
  assert.equal(reload.document.querySelector('#minePage script'), null);
  reload.click('[data-diary-save]');
  assert.equal(JSON.parse(reload.store.get('vdoh-diary'))[day()].sleepHours, 7.5);
  assert.equal(JSON.parse(reload.store.get('vdoh-diary'))[day()].n, text);
  assert.equal(JSON.parse(reload.store.get('vdoh-drafts'))['diary-' + day()], undefined);
});

test('Browser history restores Mine and practice without duplicating or losing the home page', () => {
  const h = harness({ realHistory: true });
  h.context.appTest.openMine();
  h.context.appTest.openPractice('exhale');
  h.history.back();
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(h.document.querySelector('#minePage').hidden, false);
  assert.equal(h.document.documentElement.classList.contains('lock'), false);
  h.history.forward();
  assert.equal(h.context.location.pathname, '/p/dlinnyj-vydoh/');
  assert.equal(h.document.querySelector('#sheet').hidden, false);
  h.context.appTest.closeSheet();
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(h.document.querySelector('link[rel="canonical"]').href, 'https://vdoh.test/moe/');
  h.history.back();
  assert.equal(h.context.location.pathname, '/');
  assert.equal(h.document.querySelector('#main').hidden, false);
  assert.equal(h.document.querySelector('#minePage').hidden, true);
  assert.equal(h.document.querySelector('meta[name="robots"]'), null);
});

test('Navigation from Mine returns to the right home section and history can return', () => {
  const h = harness({ realHistory: true });
  h.context.appTest.openMine();
  h.click('[data-moe="/moe/saved/"]');
  h.click('[data-go-practices]');
  assert.equal(h.context.location.pathname, '/');
  assert.equal(h.context.location.hash, '#practices');
  assert.equal(h.document.querySelector('#main').hidden, false);
  h.history.back();
  assert.equal(h.document.querySelector('#minePage').hidden, false);
  h.context.appTest.goTests();
  assert.equal(h.context.location.hash, '#practices');
  assert.equal(h.document.querySelector('[data-shelf="tests"]').getAttribute('aria-selected'), 'true');
});

test('Export and import retain original keys and multiline values', async () => {
  const h = harness(); h.context.appTest.openMine(); h.click('[data-moe="/moe/diary/"]'); h.click('[data-diary-edit]'); h.input('#diaryNote', 'a\nb\n'); h.click('[data-diary-save]'); h.click('[data-mine-back]'); h.click('[data-mine-back]'); h.click('[data-moe="/moe/data/"]');
  let blob;
  h.context.URL = class extends URL { static createObjectURL(value) { blob = value; return 'blob:vdoh-test'; } static revokeObjectURL() {} };
  h.click('[data-export]');
  const data = JSON.parse(await blob.text());
  assert.equal(data.app, 'vdoh');
  assert.equal(JSON.parse(data.items['vdoh-diary'])[day()].n, 'a\nb\n');
  const fresh = harness(); fresh.context.appTest.openMine(); fresh.click('[data-moe="/moe/data/"]');
  const file = fresh.document.querySelector('[data-file]');
  file.files = [new Blob([JSON.stringify(data)])];
  file.dispatchEvent(new fresh.context.window.Event('change'));
  await fresh.answer(true);
  assert.equal(fresh.store.get('vdoh-diary'), data.items['vdoh-diary']);
});

test('Generated Mine has its own canonical, noindex, valid CSP and no sitemap entry', () => {
  const root = path.resolve(__dirname, '../..');
  const html = fs.readFileSync(path.join(root, 'moe/index.html'), 'utf8');
  assert.match(html, /<title>Моё — Вдох<\/title>/);
  assert.match(html, /<main id="main" hidden inert>/);
  assert.match(html, /name="robots" content="noindex,follow"/);
  assert.match(html, /rel="canonical" href="https:\/\/vdoh.greendiz.ru\/moe\/"/);
  assert.match(html, /class="menu-mine" href="\/moe\/"/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /\/moe\//);
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /"\/moe\/"/);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(html.includes('sha256-' + crypto.createHash('sha256').update(script).digest('base64')));
});

test('Header Mine from a practice preserves browser Back to that practice and its home origin', () => {
  const h = harness({ realHistory: true });
  h.context.appTest.openPractice('exhale');
  h.context.appTest.openMine();
  assert.equal(h.context.location.pathname, '/moe/');
  h.history.back();
  assert.equal(h.context.location.pathname, '/p/dlinnyj-vydoh/');
  assert.equal(h.document.querySelector('#sheet').hidden, false);
  assert.equal(h.document.querySelector('#minePage').hidden, true);
  h.context.appTest.closeSheet();
  assert.equal(h.context.location.pathname, '/');
  assert.equal(h.document.querySelector('#main').hidden, false);
});

test('The actual Mine HTML boots directly and its old data is available offline', () => {
  const h = harness({ page: 'moe/index.html', url: 'https://vdoh.test/moe/', initial: true, storage: { 'vdoh-fav': '["exhale"]' } });
  assert.equal(h.document.querySelector('#minePage').hidden, false);
  assert.equal(h.document.querySelector('#main').hidden, true);
  assert.ok(h.document.querySelector('[data-moe="/#practices"]'));
  assert.equal(h.document.querySelectorAll('#menu [data-mine]').length, 1);
});

test('Browser Back closes the menu over Mine and restores its usable page', () => {
  const h = harness({ realHistory: true }); h.context.appTest.openMine();
  h.click('#burger');
  assert.equal(h.document.querySelector('#menu').classList.contains('open'), true);
  h.history.back();
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(h.document.querySelector('#menu').classList.contains('open'), false);
  assert.equal(h.document.documentElement.classList.contains('lock'), false);
  assert.equal(h.document.querySelector('#minePage').inert, false);
});

test('Menu Mine opens its own page, closes the menu and preserves browser return', () => {
  const h = harness({ realHistory: true });
  h.click('#burger');
  const link = h.document.querySelector('#menu [data-mine]');
  assert.equal(link.getAttribute('href'), '/moe/');
  const event = new h.context.window.Event('click', { bubbles: true, cancelable: true });
  event.button = 0;
  link.dispatchEvent(event); h.flush();
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(h.document.querySelector('#menu').classList.contains('open'), false);
  assert.equal(h.document.querySelector('#minePage').hidden, false);
  assert.equal(h.document.querySelector('#sheet').hidden, true);
  h.history.back();
  assert.equal(h.context.location.pathname, '/');
  assert.equal(h.document.querySelector('#main').hidden, false);
});


