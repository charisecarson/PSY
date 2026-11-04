const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../js/practice-page.js'), 'utf8');
function setup({ initial = {}, blocked = false, native = false } = {}) {
  const values = { ...initial }, events = {}, copied = [], shared = [];
  const button = () => ({ disabled: true, events: {}, setAttribute(k, v) { this[k] = v; }, addEventListener(k, fn) { this.events[k] = fn; } });
  const fav = button(), hide = button(), share = button(), status = {};
  const page = { dataset: { practice: 'exhale', title: 'Длинный выдох' }, querySelector: s => ({ '[data-static-fav]': fav, '[data-static-hide]': hide, '[data-static-share]': share, '[data-static-status]': status })[s] };
  const context = { document: { querySelector: s => s === '[data-practice]' ? page : { href: 'https://vdoh.test/p/dlinnyj-vydoh/' }, contains: () => true },
    localStorage: { getItem(k) { if (blocked) throw new Error('blocked'); return values[k] || null; }, setItem(k, v) { if (blocked) throw new Error('blocked'); values[k] = v; } },
    navigator: { clipboard: { async writeText(url) { copied.push(url); } } }, addEventListener(k, fn) { events[k] = fn; } };
  if (native) context.navigator.share = async data => { shared.push(data); };
  vm.createContext(context); vm.runInContext(source, context);
  return { values, fav, hide, share, status, events, copied, shared, context };
}
test('practice actions retain other saved entries and reflect external storage changes', () => {
  const h = setup({ initial: { 'vdoh-fav': '["other"]' } });
  h.fav.events.click();
  assert.deepEqual(JSON.parse(h.values['vdoh-fav']), ['other', 'exhale']);
  assert.equal(h.fav['aria-pressed'], 'true');
  h.hide.events.click();
  assert.deepEqual(JSON.parse(h.values['vdoh-hidden']), ['exhale']);
  assert.equal(h.hide.textContent, 'Вернуть в подборки');
  h.hide.events.click();
  assert.deepEqual(JSON.parse(h.values['vdoh-hidden']), []);
  h.values['vdoh-fav'] = '["other"]'; h.events.storage();
  assert.equal(h.fav['aria-pressed'], 'false');
});
test('practice sharing uses canonical URL through native sharing or clipboard', async () => {
  for (const native of [false, true]) {
    const h = setup({ native }); await h.share.events.click();
    assert.equal(native ? h.shared[0].url : h.copied[0], 'https://vdoh.test/p/dlinnyj-vydoh/');
  }
});
test('unavailable storage disables mutation controls without blocking sharing', () => {
  const h = setup({ blocked: true });
  assert.equal(h.fav.disabled, true);
  assert.equal(h.hide.disabled, true);
  assert.equal(h.share.disabled, false);
});

test('static favorite mutation waits for the shared lock and retains intervening additions', async () => {
  const h=setup();let run,name;
  h.context.navigator.locks={request(n,fn){name=n;run=fn;return Promise.resolve();}};
  h.fav.events.click();assert.ok(run);assert.equal(h.values['vdoh-fav'],undefined);
  h.values['vdoh-fav']='["other"]';await run();
  assert.equal(name,'vdoh-list:vdoh-fav');assert.deepEqual(JSON.parse(h.values['vdoh-fav']),['other','exhale']);
});
