const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const root = path.resolve(__dirname, '../..');
const study = path.join(root, 'tools/design/movement-charge/shoulders-study');
const pair = require('../design/movement-charge/shoulders-study/both-v2/composition.json');
const version = fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/vdoh-v(\d+)/)[1];
const seconds = (h, n) => { for (let i = 0; i < Math.round(n * 20); i++) h.frame(); };
const start = visual => { const h = harness({ storage: { 'vdoh-charge-visual': visual } }); h.context.appTest.openPractice('move10'); h.click('[data-go]'); return h; };

for (const visual of ['girl', 'cat', 'both']) test(`shoulder ${visual} matches accepted geometry through all eight phases`, () => {
  const h = start(visual), seen = new Set();
  assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Круги плечами');
  assert.equal(h.document.querySelector('.movement-step').textContent, '1 из 2');
  const characters = visual === 'both' ? ['girl', 'cat'] : [visual];
  assert.equal(h.document.querySelectorAll('[data-sprite]').length, characters.length);
  for (let tick = 0; tick < 40; tick++) {
    const phase = Number(h.document.querySelector('.movement-art').dataset.frame); seen.add(phase);
    for (const who of characters) {
      const folder = who === 'girl' ? 'v4' : 'cat-front-v1';
      const accepted = JSON.parse(fs.readFileSync(path.join(study, folder, 'registration.json')))[who];
      const frame = accepted.frames[phase], target = h.document.querySelector(`[data-sprite="${who}"]`);
      assert.equal(Number(target.dataset.pose), phase);
      const scale = Number(target.getAttribute('height')) / 512;
      const x = Number(target.getAttribute('x')), y = Number(target.getAttribute('y'));
      const axis = visual === 'both' ? pair.frames[phase][who].x : 450;
      assert.ok(Math.abs(x + frame.anchor[0] * scale - axis) < 1e-6);
      assert.ok(Math.abs(y + frame.anchor[1] * scale - 610) < 1e-6);
      const [a, b, c, d] = frame.bounds;
      assert.ok(x + a * scale >= 120 && x + c * scale <= 780);
      assert.ok(y + b * scale >= 30 && y + d * scale <= 630);
      const expectedHeight = visual === 'both' && who === 'cat' ? 190 : accepted.height;
      assert.ok(Math.abs(scale - frame.scale * expectedHeight / accepted.height) < 1e-6);
      assert.ok(target.querySelector('image').getAttribute('href').endsWith(`shoulder-circle.webp?v=${version}`));
    }
    h.frame();
  }
  assert.equal(seen.size, 8);
  assert.deepEqual(h.errors, []);
});

test('shoulders reverse halfway without resetting the pose, pause both figures and advance at 15 seconds', () => {
  const h = start('both');
  seconds(h, 7.45);
  const art = h.document.querySelector('.movement-art');
  assert.equal(art.dataset.frame, '7');
  assert.match(h.document.querySelector('[data-sub]').textContent, /вперёд/);
  h.click('[data-pause]'); const snapshot = art.innerHTML;
  seconds(h, 20); assert.equal(art.innerHTML, snapshot);
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:08');
  h.click('[data-pause]'); seconds(h, .05);
  assert.match(h.document.querySelector('[data-sub]').textContent, /назад/);
  assert.equal(art.dataset.frame, '7');
  seconds(h, .2); assert.equal(art.dataset.frame, '6');
  h.context.document.hidden = true; const hidden = art.innerHTML;
  seconds(h, 20); assert.equal(art.innerHTML, hidden);
  h.context.document.hidden = false;
  seconds(h, 7.25); assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Круги плечами');
  seconds(h, .05); assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Вращение руками');
  assert.equal(h.document.querySelector('.movement-step').textContent, '2 из 2');
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  assert.equal(h.store.has('vdoh-movement-sessions'), false);
  h.click('[data-movement-prev]');
  assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Круги плечами');
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  assert.match(h.document.querySelector('[data-sub]').textContent, /вперёд/);
  assert.deepEqual(h.errors, []);
});
