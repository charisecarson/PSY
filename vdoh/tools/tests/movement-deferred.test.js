const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const root = path.resolve(__dirname, '../..');
const deferred = require('../design/movement-charge/DEFERRED-FLOW.json');
const start = (id = 'move10', options = {}) => { const h = harness(options); if (options.deferred) h.context.appTest.practices.find(p => p.id === 'move10').flow = structuredClone(deferred.flow); h.context.appTest.openPractice(id); h.click('[data-go]'); return h; };
const seconds = (h, n) => { for (let i = 0; i < Math.round(n * 20); i++) h.frame(); };
const pose = h => h.document.querySelector('[data-person] .on')?.dataset.pose;

test('neck turns and tilts run as separate 15 second steps with shared pause', () => {
  const h = start('move10', { deferred: true }); assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  seconds(h, 14.95); assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Повороты головы');
  h.click('[data-pause]'); const time = h.document.querySelector('[data-movement-left]').textContent, figure = pose(h);
  seconds(h, 30); assert.equal(h.document.querySelector('[data-movement-left]').textContent, time); assert.equal(pose(h), figure);
  assert.equal(h.document.querySelector('[data-pause]').getAttribute('aria-label'), 'Продолжить');
  h.click('[data-pause]'); seconds(h, .05);
  assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Наклоны головы');
  seconds(h, 15); assert.match(h.document.querySelector('.movement-step').textContent, /3 из 19/);
  assert.deepEqual(h.errors, []);
});

test('wrist stretching changes both pose and hint exactly once at second 15, including pause', () => {
  const h = start('move10', { deferred: true }); for (let i = 0; i < 5; i++) h.click('[data-next]');
  assert.equal(pose(h), '0'); seconds(h, 14.95); assert.equal(pose(h), '0');
  h.click('[data-pause]'); seconds(h, 20); assert.equal(pose(h), '0'); h.click('[data-pause]'); seconds(h, .05);
  assert.equal(pose(h), '1'); assert.match(h.document.querySelector('[data-sub]').textContent, /Смени руку/);
  const hint = h.document.querySelector('[data-sub]').textContent;
  seconds(h, 14.9); assert.equal(pose(h), '1'); assert.equal(h.document.querySelector('[data-sub]').textContent, hint);
  seconds(h, .1); assert.match(h.document.querySelector('.movement-step').textContent, /7 из 19/);
});

test('shoulder, side bend, ankle and feet cues switch once halfway; shake stays still', () => {
  for (const [block, first, half, second] of [[6, 'Растяжка плеч', 15, /Смени руку/], [9, 'Боковые наклоны', 20, /Смени сторону/], [15, 'Голеностоп', 20, /Смени ногу/], [16, 'Разминка стоп', 15, /Теперь поднимай и опускай носки/]]) {
    const h = start('move10', { deferred: true }); for (let i = 0; i < block; i++) h.click('[data-next]');
    assert.equal(h.document.querySelector('[data-movement-title]').textContent, first); seconds(h, half);
    assert.equal(pose(h), '1'); assert.match(h.document.querySelector('[data-sub]').textContent, second);
  }
  const h = start('move10', { deferred: true }); for (let i = 0; i < 17; i++) h.click('[data-next]');
  assert.equal(h.document.querySelectorAll('[data-person] img').length, 1); assert.equal(h.document.querySelectorAll('[data-cat] img').length, 1);
  seconds(h, 29); assert.equal(pose(h), '0');
});

test('sound toggles use the existing control; breathing is 2/4 and silent when paused or muted', () => {
  const h = start('move10', { deferred: true }), sounds = []; h.context.AudioKit.ensure = () => true; h.context.AudioKit.chime = (...args) => sounds.push(args);
  h.click('#globalSound'); assert.equal(h.store.get('vdoh-psound'), '1');
  for (let i = 0; i < 18; i++) h.click('[data-next]');
  assert.match(h.document.querySelector('[data-sub]').textContent, /вдох · 2 с/);
  seconds(h, 2); assert.match(h.document.querySelector('[data-sub]').textContent, /выдох · 4 с/);
  const count = sounds.length; h.click('[data-pause]'); seconds(h, 8); assert.equal(sounds.length, count);
  h.click('#globalSound'); h.click('[data-pause]'); seconds(h, 6); assert.equal(sounds.length, count);
  assert.deepEqual(h.errors, []);
});

test('archived movement sequence and its raster sources remain available for later restoration', () => {
  assert.equal(deferred.flow.length, 19);
  assert.equal(deferred.flow.reduce((n, x) => n + x.s, 0), deferred.durationSeconds);
  for (const x of deferred.flow) {
    assert.equal(x.k, 'timer'); assert.equal(x.movement.reduce((n, phase) => n + phase.s, 0), x.s);
    for (const phase of x.movement) for (const character of ['girl', 'cat']) {
      const count = phase.mode === 'steady' || character === 'cat' && phase.asset === '13' ? 1 : 2;
      for (let k = 0; k < count; k++) assert.ok(fs.existsSync(path.join(root, `img/movement-charge/${character}-${phase.asset}-${k}.png`)));
    }
  }
  const crops = JSON.parse(fs.readFileSync(path.join(root, 'tools/design/movement-charge/CROPPED.json')));
  assert.deepEqual(crops.filter(x => x.asset.startsWith('girl-5-')).map(x => x.source), ['girl-wrist-stretch-selected.png', 'girl-wrist-stretch-selected.png']);
});
