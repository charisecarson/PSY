const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../js/app.js'), 'utf8');
const data = fs.readFileSync(path.join(__dirname, '../../js/data.js'), 'utf8');

function harness(url = 'https://vdoh.test/') {
  const events = {}, stack = [{ url, state: null }], messages = [];
  let index = 0;
  const location = { origin: 'https://vdoh.test' };
  const move = () => { const u = new URL(stack[index].url); Object.assign(location, { href: u.href, pathname: u.pathname, search: u.search, hash: u.hash }); };
  move();
  const history = {
    get state() { return stack[index].state; },
    pushState(state, _, url) { stack.splice(++index); stack.push({ state, url: new URL(url, location.href).href }); move(); },
    replaceState(state, _, url) { stack[index] = { state, url: new URL(url, location.href).href }; move(); },
    go(n) { const next = index + n; if (next < 0 || next >= stack.length) return; index = next; move(); events.popstate?.({ state: history.state }); },
    back() { this.go(-1); },
    forward() { this.go(1); }
  };
  const node = () => ({ hidden: false, firstElementChild: { style: {} }, style: {}, classList: { add() {}, remove() {}, contains() { return false; } }, setAttribute() {}, focus() {}, contains() { return false; } });
  const sheetTitle = node(), sheet = node(), sheetBody = node();
  const meta = { href: new URL('/', location.origin).href };
  const context = {
    window: { scrollY: 0, scrollTo() {} }, savePracticeDraft() {}, diaryGuardPop() { return false; },
    URL, Map, Object, history, location, ui: { sheetOpen: false }, mineOpen: false, showHome() {}, showMine() {}, renderMine() {}, minePage: node(), root: { ...node(), dataset: {} },
    document: { activeElement: null, title: '', contains() { return false; } },
    $: selector => selector === 'link[rel="canonical"]' ? meta : selector === 'meta[name="robots"]' ? null : node(), $$: () => [],
    sheet, sheetBody, sheetTitle, sheetSound: node(), sheetFav: node(), sheetProg: node(),
    sheetReturn: null, sheetHideTimer: null, sheetCleanup: null, sheetFavId: null,
    behind: [], heroPlayer: { pauseSound() {} }, Snd: {}, menu: node(),
    clearTimeout() {}, setTimeout() {}, requestAnimationFrame(fn) { fn(); },
    syncSheetSound() {}, syncSheetFav() {}, setProgress() {}, runSheetCleanup() {},
    toast(msg) { messages.push(msg); },
    addEventListener(name, fn) { events[name] = fn; }
  };
  vm.createContext(context);
  vm.runInContext(data, context);
  vm.runInContext(source.slice(source.indexOf("  if ('scrollRestoration'"), source.indexOf('  const themeBtn')), context);
  vm.runInContext(source.slice(source.indexOf('  function openSheet('), source.indexOf('  function screen(')), context);
  vm.runInContext(source.slice(source.indexOf('  function useAppLink('), source.indexOf('  openFromURL(true);')), context);
  vm.runInContext(`
    function openPractice(id, opts = {}) { openSheet(byId[id].title, () => { document.title = opts.start ? 'running' : 'intro'; }, { url: '/p/' + byId[id].slug + '/' }); }
    function openTest(key) { openSheet(TESTS[key].title, () => {}, { url: '/t/' + TESTS[key].slug + '/' }); }
    function openArticle(slug) { openSheet(articleBySlug[slug].title, () => {}, { url: '/a/' + slug + '/' }); }
    function openMine() { openSheet('Моё', () => {}, { url: '/#moe' }); }
  `, context);
  return { context, history, location, sheetTitle, messages, events, run: code => vm.runInContext(code, context), stack };
}

test('legacy hash enters canonical route and supports close/forward', () => {
  const h = harness('https://vdoh.test/#p/dlinnyj-vydoh');
  h.run('openFromURL(true)');
  assert.equal(h.location.pathname, '/p/dlinnyj-vydoh/');
  assert.equal(h.sheetTitle.textContent, 'Длинный выдох');
  h.run('closeSheet()');
  assert.equal(h.location.pathname, '/');
  assert.equal(h.context.ui.sheetOpen, false);
  h.history.forward();
  assert.equal(h.context.ui.sheetOpen, true);
  assert.equal(h.sheetTitle.textContent, 'Длинный выдох');
});
test('hash navigation switches an already open practice without extra history entry', () => {
  const h = harness(); h.run("openPractice('exhale')");
  h.history.pushState(null, '', '#p/dvojnoj-vdoh');
  const length = h.stack.length;
  h.run('openFromURL()');
  assert.equal(h.sheetTitle.textContent, 'Двойной вдох');
  assert.equal(h.location.pathname, '/p/dvojnoj-vdoh/');
  assert.equal(h.stack.length, length);
  h.history.back();
  assert.equal(h.sheetTitle.textContent, 'Длинный выдох');
  h.history.forward();
  assert.equal(h.sheetTitle.textContent, 'Двойной вдох');
});
test('browser popstate followed by hashchange does not close or duplicate the new route', () => {
  const h = harness(); h.run("openPractice('exhale')");
  h.history.pushState(null, '', '#p/dvojnoj-vdoh');
  h.events.popstate({ state: null });
  h.run('openFromURL()');
  assert.equal(h.sheetTitle.textContent, 'Двойной вдох');
  assert.equal(h.stack.length, 3);
  h.run('closeSheet()');
  assert.equal(h.location.pathname, '/');
  assert.equal(h.context.ui.sheetOpen, false);
});
test('Back from a settings popup preserves the active practice instead of rebuilding it', () => {
  const h = harness(); h.run("openPractice('exhale')");
  h.context.document.title = 'running';
  h.run("pushLayer('pop', () => {}, null)");
  h.history.back();
  assert.equal(h.context.document.title, 'running');
  assert.equal(h.context.ui.sheetOpen, true);
});
test('clean nested route starts directly when launched from its HTML page', () => {
  const h = harness('https://vdoh.test/p/dlinnyj-vydoh/');
  h.context.root.dataset.launchPractice = '1'; h.run('openFromURL(true)');
  assert.equal(h.location.pathname, '/p/dlinnyj-vydoh/');
  assert.equal(h.context.document.title, 'running');
  assert.equal(h.context.root.dataset.launchPractice, undefined);
});
test('Back restores a result and close exits all sheet routes', () => {
  const h = harness(); h.run("openTest(testBySlug.trevoga)");
  h.run("rememberSheet(() => openSheet('Saved result', () => {}, { url: '/t/trevoga/' }))");
  h.run("openPractice('exhale')");
  h.history.back();
  assert.equal(h.sheetTitle.textContent, 'Saved result');
  h.history.forward();
  assert.equal(h.sheetTitle.textContent, 'Длинный выдох');
  h.run('closeSheet()');
  assert.equal(h.location.pathname, '/');
  assert.equal(h.context.ui.sheetOpen, false);
});
test('unknown route is reported and preserved; old alias resolves', () => {
  const h = harness('https://vdoh.test/#p/missing'); h.run('openFromURL(true)');
  assert.equal(h.location.hash, '#p/missing');
  assert.deepEqual(h.messages, ['Такой страницы нет']);
  const alias = harness('https://vdoh.test/#p/skanirovanie-tela'); alias.run('openFromURL(true)');
  assert.equal(alias.location.pathname, '/p/karta-tela/');
  const cocoon = harness('https://vdoh.test/#p/tihij-kokon'); cocoon.run('openFromURL(true)');
  assert.equal(cocoon.location.pathname, '/p/zvukovoj-kokon/');
});
test('modified clicks retain the browser native link behavior', () => {
  const h = harness();
  assert.equal(h.run("useAppLink({ button: 0, ctrlKey: true }, { tagName: 'A' })"), false);
  assert.equal(h.run("useAppLink({ button: 1 }, { tagName: 'A' })"), false);
  assert.equal(h.run("useAppLink({ button: 0, preventDefault() { this.defaultPrevented = true; } }, { tagName: 'A', hasAttribute() { return false; } })"), true);
});



