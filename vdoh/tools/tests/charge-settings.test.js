const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

test('charge settings appear before start, keep exclusive choices and survive back and reload', () => {
  const h = harness(); h.context.appTest.openPractice('move10');
  const form = h.document.querySelector('.charge-settings'), go = h.document.querySelector('[data-go]');
  assert.equal(form.parentElement, go.parentElement.parentElement);
  assert.equal(form.nextElementSibling, go.parentElement);
  assert.equal(form.querySelector('[data-charge-visual="both"]').textContent, 'Человек и кот');
  assert.equal(form.querySelectorAll('svg').length, 0);
  assert.equal(h.document.querySelector('[data-charge-visual="both"]').getAttribute('aria-pressed'), 'true');
  h.click('[data-charge-visual="cat"]');
  assert.equal(form.querySelectorAll('[data-charge-visual][aria-pressed="true"]').length, 1);
  assert.equal(h.store.get('vdoh-charge-visual'), 'cat');
  h.click('[data-go]'); assert.equal(h.document.querySelector('[data-person]'), null);
  assert.ok(h.document.querySelector('[data-cat]'));
  h.click('[data-movement-prev]');
  assert.equal(h.document.querySelector('[data-charge-visual="cat"]').getAttribute('aria-pressed'), 'true');
  const reloaded = harness({ storage: Object.fromEntries(h.store) });
  reloaded.context.appTest.openPractice('move10');
  assert.equal(reloaded.document.querySelector('[data-charge-visual="cat"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(h.errors, []);
});

for (const visual of ['girl', 'cat']) test(`solo ${visual} stays centered through all raster frames, pause and history`, () => {
  const h = harness({ storage: { 'vdoh-charge-visual': visual } });
  h.context.appTest.openPractice('move10'); h.click('[data-go]'); h.click('[data-next]');
  const art = h.document.querySelector('.movement-art');
  assert.equal(art.querySelectorAll('[data-sprite]').length, 1);
  const target = art.querySelector('[data-sprite]'); assert.equal(target.dataset.sprite, visual);
  const registry = require('../design/movement-charge/frames-study/registration.json');
  for (let i = 0; i < 29; i++) {
    const frame = registry[visual === 'girl' ? 'human' : 'cat'].frames[Number(target.dataset.pose)];
    const factor = visual === 'girl' ? 1 : 1.24;
    assert.ok(Math.abs(Number(target.getAttribute('x')) + (frame.anchor[0] - frame.crop[0]) * frame.scale * factor - 450) < 1e-6);
    if (visual === 'cat') {
      const x = Number(target.getAttribute('x')), y = Number(target.getAttribute('y'));
      const width = Number(target.getAttribute('width'));
      assert.ok(width > frame.crop[2]);
      assert.ok(x >= 132 && x + width <= 768);
      const bounds = [[33,42,374,459],[44,42,369,459],[104,42,347,459],[117,39,352,459],[130,53,374,468],[125,52,369,470],[102,10,348,470],[35,52,352,470]][Number(target.dataset.pose)];
      assert.ok(y + bounds[1] * frame.scale * factor >= 40);
      assert.ok(y + bounds[3] * frame.scale * factor <= 618);
      assert.ok(Math.abs(y + (frame.anchor[1] - frame.crop[1]) * frame.scale * factor - 610) < 1e-6);
      const foot = y + bounds[3] * frame.scale * factor;
      assert.ok(foot >= 607 && foot <= 613);
      assert.ok(Number(art.querySelector('.movement-frame-scene').getAttribute('viewBox').split(' ')[3]) === 600);
    }
    h.frame();
  }
  h.click('[data-pause]'); const snapshot = art.innerHTML;
  for (let i = 0; i < 100; i++) h.frame(); assert.equal(art.innerHTML, snapshot);
  h.click('[data-movement-prev]'); h.click('[data-movement-prev]'); assert.ok(h.document.querySelector('.charge-settings'));
  h.click('[data-go]'); assert.equal(h.document.querySelectorAll('[data-sprite]').length, 1);
  assert.deepEqual(h.errors, []);
});

test('sound choices reflect global mute, availability failure and a successful enable', () => {
  const h = harness(); h.context.appTest.openPractice('move10');
  h.click('[data-charge-sound="1"]');
  assert.equal(h.document.querySelector('[data-charge-sound="0"]').getAttribute('aria-pressed'), 'true');
  h.context.AudioKit.ensure = () => true;
  h.click('[data-charge-sound="1"]');
  assert.equal(h.document.querySelector('[data-charge-sound="1"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('#globalSound').getAttribute('aria-pressed'), 'true');
  h.click('#globalSound');
  assert.equal(h.document.querySelector('[data-charge-sound="0"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.store.get('vdoh-psound'), '0');
  assert.deepEqual(h.errors, []);
});

test('direct charge launch shows settings and invalid imported choice falls back to both', () => {
  const h = harness({ storage: { 'vdoh-charge-visual': '<bad>' } });
  h.context.appTest.openPractice('move10', { start: true });
  assert.ok(h.document.querySelector('.charge-settings')); assert.equal(h.document.querySelector('[data-movement-left]'), null);
  h.click('[data-go]'); assert.ok(h.document.querySelector('[data-person]')); assert.ok(h.document.querySelector('[data-cat]'));
  h.context.appTest.closeSheet(); h.context.appTest.openPractice('stretch');
  assert.equal(h.document.querySelector('.charge-settings'), null);
  assert.deepEqual(h.errors, []);
});
