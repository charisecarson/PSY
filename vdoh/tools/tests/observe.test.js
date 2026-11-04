const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const answerAll = (h, values) => { for (const v of values) { h.scale(v); } };

test('values compass: a single weakest sphere has no picker and saves the step', () => {
  const h = harness();
  h.startPractice('values');
  answerAll(h, [8, 2, 7, 6, 9]);
  assert.match(body(h).querySelector('h2').textContent, /Работа и учёба/);
  assert(!body(h).querySelector('[data-sp]'));
  assert.equal(body(h).querySelector('[data-save]').textContent.trim(), 'Сохранить без шага');
  h.input('#valStep', 'Walk');
  assert.equal(body(h).querySelector('[data-save]').textContent.trim(), 'Сделаю сегодня');
  h.click('#sheetBody [data-save]');
  assert.equal(raw(h, 'vdoh-values')[0].sphere, 'Работа и учёба');
});

test('values compass: tied spheres let the user choose where to start', () => {
  const h = harness();
  h.startPractice('values');
  answerAll(h, [5, 5, 5, 5, 5]);
  const chips = [...body(h).querySelectorAll('[data-sp]')];
  assert.equal(chips.length, 5);
  assert.match(body(h).querySelector('h2').textContent, /Близкие/);
  h.click('#sheetBody [data-sp="2"]');
  assert.match(body(h).querySelector('h2').textContent, /Здоровье/);
  assert.equal(body(h).querySelector('[data-sp="2"]').getAttribute('aria-pressed'), 'true');
  h.input('#valStep', 'Sleep');
  h.click('#sheetBody [data-save]');
  const saved = raw(h, 'vdoh-values')[0];
  assert.equal(saved.sphere, 'Здоровье');
  assert.equal(saved.step, 'Sleep');
});

test('stop-frame: the unclear-feeling option reads as a phrase in the summary', () => {
  const h = harness();
  h.startPractice('stopframe');
  next(h);
  const opt = t => [...body(h).querySelectorAll('[data-o]')].find(b => b.textContent.trim() === t);
  opt('не понимаю, что именно').click(); h.timed();
  opt('в груди').click(); h.timed();
  opt('промолчать').click(); h.timed();
  assert.match(body(h).textContent, /Сейчас: не понимаю, что именно — в груди, и тянет промолчать/);
});

test('leaves on the river: thoughts are released without being stored; screen stays awake', async () => {
  const h = harness();
  let requests = 0;
  h.context.navigator.wakeLock = { request: async () => { requests++; return { release: async () => {}, addEventListener() {} }; } };
  h.startPractice('leaves'); await h.settle();
  assert.equal(requests, 1);
  h.input('#leafTxt', 'Worry'); h.click('#sheetBody [data-put]');
  h.click('#sheetBody [data-more]');
  assert.match(body(h).querySelector('[data-cnt]').textContent, /Отпущено мыслей: 2/);
  assert.equal(h.store.size, 0);
});

test('drawing hint shows while the canvas is empty and returns after clearing', async () => {
  const h = harness();
  h.startPractice('draw');
  const hint = () => body(h).querySelector('[data-hint]');
  assert.match(hint().textContent, /Красиво получаться не должно/);
  assert(!hint().hidden);
  const cv = body(h).querySelector('canvas'); cv.setPointerCapture = () => {};
  const down = new h.document.defaultView.Event('pointerdown'); down.clientX = 40; down.clientY = 40;
  cv.dispatchEvent(down); h.flush();
  assert(hint().hidden);
  h.click('#sheetBody [data-clear]');
  await h.answer(true);
  assert(!hint().hidden);
});

test('saved material is described as living in “Моё”, not at the start of the practice', () => {
  for (const f of ['js/data.js', 'js/app.js']) assert.doesNotMatch(fs.readFileSync(__dirname + '/../../' + f, 'utf8'), /в начале (этой )?практики/, f);
});
