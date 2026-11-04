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

const MOVEMENT_KEYS = ['vdoh-movement-sessions', 'vdoh-movement-debug'];
const noMovementData = h => MOVEMENT_KEYS.forEach(k => assert.equal(h.store.has(k), false, k));

test('fully timed stretch finishes without counters and stores no completion records', () => {
  const h = start('stretch');
  seconds(h, 330);
  assert.ok(h.document.querySelector('[data-again]'));
  assert.equal(h.document.querySelector('.movement-counts'), null);
  h.history.back(); h.history.forward(); seconds(h, 1);
  h.click('[data-again]'); seconds(h, 330);
  noMovementData(h);
  const diary = harness({ url: 'https://vdoh.test/moe/diary/', initial: true, storage: Object.fromEntries(h.store) });
  diary.click('[data-diary-tab="stats"]');
  assert.equal(diary.document.querySelector('.movement-statistics, .movement-day-counts, [data-movement-count]'), null);
  assert.deepEqual(diary.errors, []);
  assert.deepEqual(h.errors, []);
});

test('charge shows approved copy and the current duration while retaining the actual timer total', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.id === 'move10');
  assert.equal(p.priority, 0);
  assert.equal(p.durationSeconds, 30);
  const card = h.document.querySelector('#shelves [data-open="move10"]');
  assert.equal(card.querySelector('.pcard-desc').textContent, 'Размять тело, взбодриться и зарядиться');
  assert.equal(card.querySelector('.pcard-meta span').textContent, '30 с');
  h.context.appTest.openPractice('move10');
  assert.equal(h.document.querySelector('.cover-card .sh-lead').textContent, p.desc);
  assert.equal(h.document.querySelector('.p-facts .tag').textContent, '30 с');
});

test('the unfinished exercise is withheld from the production catalog, pages, map and offline cache', () => {
  const h = harness({ drafts: false });
  assert.equal(h.document.querySelector('[data-open="move10"]'), null);
  assert.equal(fs.existsSync(path.join(root, 'p/desyat-minut-dvizheniya')), false);
  assert.ok(!fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('desyat-minut-dvizheniya'));
  assert.ok(!fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('desyat-minut-dvizheniya'));
  assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /const PRECACHE_MOVEMENT = false;/);
});

test('previous arrow stops the first timer and returns to settings', () => {
  const h = start();
  assert.ok(h.document.querySelector('.movement-layout-preview'));
  assert.equal(h.document.querySelector('.movement-step').textContent, '1 из 2');
  seconds(h, 8); h.click('[data-movement-prev]'); seconds(h, 30);
  assert.ok(h.document.querySelector('.charge-settings'));
  noMovementData(h);
  h.click('[data-go]');
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  seconds(h, 1); assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:14');
  assert.deepEqual(h.errors, []);
});

test('charge activates only approved shoulders and arm circles for 30 seconds', () => {
  const h = start(), p = h.context.appTest.practices.find(p => p.id === 'move10');
  assert.equal(p.slug, 'desyat-minut-dvizheniya'); assert.equal(p.flow.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(p.flow[1])), deferred.flow[3]);
  assert.deepEqual(Array.from(p.flow, x => x.s), [15, 15]);
  assert.equal(p.flow[0].movement[0].animation, 'shoulder-circle');
  assert.equal(p.flow.reduce((n, x) => n + x.s, 0), 30);
  assert.equal(p.outro, 'Отлично! Твоё тело говорит тебе спасибо');
});



test('arm circle keeps corresponding raster phases, stable centered anchors and a common pause', () => {
  const h = start(); h.click('[data-next]');
  assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Вращение руками');
  const art = h.document.querySelector('.movement-frame-art');
  assert.ok(art); assert.equal(art.querySelectorAll('image').length, 2);
  const registrations = JSON.parse(fs.readFileSync(path.join(root, 'tools/design/movement-charge/frames-study/registration.json')));
  const seen = new Set(), order = [4,3,2,1,0,7,6,5];
  for (let tick = 0; tick < 29; tick++) {
    const phase = Number(art.dataset.frame); seen.add(phase);
    for (const [character, name, anchor, factor] of [['girl', 'human', 340, 1], ['cat', 'cat', 560, .48]]) {
      const target = art.querySelector(`[data-sprite="${character}"]`), pose = Number(target.dataset.pose);
      assert.equal(pose, character === 'girl' ? phase : order[phase]);
      const frame = registrations[name].frames[pose];
      assert.ok(Math.abs(Number(target.getAttribute('x')) + (frame.anchor[0] - frame.crop[0]) * frame.scale * factor - anchor) < 1e-6);
      assert.match(target.querySelector('image').getAttribute('href'), /arm-circle\.webp\?v=\d+/);
    }
    h.frame();
  }
  assert.equal(seen.size, 8); assert.equal(art.dataset.frame, '0');
  h.click('[data-pause]'); const snapshot = art.innerHTML, time = h.document.querySelector('[data-movement-left]').textContent;
  seconds(h, 20); assert.equal(art.innerHTML, snapshot); assert.equal(h.document.querySelector('[data-movement-left]').textContent, time);
  h.click('[data-pause]'); seconds(h, .2); assert.notEqual(art.innerHTML, snapshot);
  h.context.document.hidden = true; const hiddenSnapshot = art.innerHTML; seconds(h, 20); assert.equal(art.innerHTML, hiddenSnapshot);
  h.context.document.hidden = false; h.click('[data-next]'); seconds(h, 1);
  assert.equal(h.document.querySelector('[data-sprite]'), null);
  assert.deepEqual(h.errors, []);
});

test('arm circle lasts 15 seconds of active time and then advances exactly once', () => {
  const h = start(); seconds(h, 15);
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  seconds(h, 14.95);
  assert.equal(h.document.querySelector('[data-movement-title]').textContent, 'Вращение руками');
  h.click('[data-pause]'); seconds(h, 5);
  assert.equal(h.document.querySelector('.movement-step').textContent, '2 из 2');
  h.click('[data-pause]'); seconds(h, .05);
  assert.equal(h.document.querySelector('.movement-step'), null);
  assert.ok(h.document.querySelector('.movement-finish'));
  seconds(h, 30); noMovementData(h);
  assert.equal(h.document.querySelector('[data-sprite]'), null);
  assert.deepEqual(h.errors, []);
});



test('full charge completion through history, reopen and reload keeps other data and stores no completion records', () => {
  const old = { '2026-10-01': { m: 0, n: 'keep', unknown: { v: 3 } } }, h = start('move10', { storage: { 'vdoh-diary': JSON.stringify(old), 'vdoh-fav': '["move10"]' } });
  seconds(h, 30);
  assert.match(h.document.querySelector('.cover-card').textContent, /Отлично! Твоё тело говорит тебе спасибо/);
  assert.equal(h.document.querySelector('.movement-counts'), null);
  h.history.back(); h.history.forward();
  h.context.appTest.closeSheet(); h.context.appTest.openPractice('move10');
  const refreshed = start('move10', { storage: Object.fromEntries(h.store) });
  seconds(refreshed, 30); noMovementData(refreshed);
  assert.deepEqual(JSON.parse(refreshed.store.get('vdoh-diary')), old); assert.equal(refreshed.store.get('vdoh-fav'), '["move10"]');
});

test('Back and Forward stop the old clock, restore the first active step and keep legacy routes', () => {
  const h = start(); seconds(h, 10);
  h.history.back(); assert.ok(h.document.querySelector('[data-go]'));
  seconds(h, 30); noMovementData(h);
  h.history.forward(); assert.equal(h.document.querySelector('.movement-step').textContent, '1 из 2');
  assert.equal(h.document.querySelector('[data-movement-left]').textContent, '0:15');
  h.history.back(); seconds(h, 30); assert.ok(h.document.querySelector('[data-go]'));
  const direct = harness({ url: 'https://vdoh.test/#p/desyat-minut-dvizheniya', initial: true }); direct.click('[data-go]'); assert.ok(direct.document.querySelector('.movement-frame-art'));
  assert.deepEqual(h.errors, []);
});

test('old completion records are removed on start and the diary shows no movement statistics', () => {
  const a = { id: 'a', type: 'charge', date: '2026-10-13', t: 1 };
  const h = harness({ at: '2026-10-13T12:00:00', url: 'https://vdoh.test/moe/diary/', initial: true, storage: { 'vdoh-movement-sessions': JSON.stringify([a]), 'vdoh-movement-debug': '{"v":1}' } });
  noMovementData(h);
  h.click('[data-diary-tab="stats"]');
  assert.equal(h.document.querySelector('.movement-statistics, .movement-day-counts, [data-movement-count]'), null);
  assert.doesNotMatch(h.document.querySelector('[data-diary-stats]').textContent, /Растяжка|Зарядка|Завершённые занятия/);
  assert.equal(h.store.has('vdoh-diary'), false);
});

