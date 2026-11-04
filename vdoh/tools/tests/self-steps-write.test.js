const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const optByText = (h, text) => [...body(h).querySelectorAll('[data-o]')].find(b => b.textContent.trim().startsWith(text));
const next = h => h.click('#sheetBody [data-next]');
const skip = h => h.click('#sheetBody [data-skip]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const emptyPlan = h => { h.startPractice('plan'); next(h); for (let i = 0; i < 5; i++) next(h); skip(h); };
const filledPlan = h => { h.startPractice('plan'); next(h); h.input('[data-l="0"]', 'Sleep less'); next(h); for (let i = 0; i < 4; i++) next(h); skip(h); };

test('plan: empty run is not saved and does not overwrite the existing plan', () => {
  const plan = { t: 1, signs: ['Old sign'], self: [], people: [], pros: [], safe: [], why: '' };
  const h = harness({ storage: { 'vdoh-plan-hard': JSON.stringify(plan) } });
  emptyPlan(h);
  assert.deepEqual(raw(h, 'vdoh-plan-hard'), plan);
  assert.match(body(h).textContent, /ничего не сохранено/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('plan: replacing an existing plan asks first; cancel keeps it, confirm replaces it', async () => {
  const plan = { t: 1, signs: ['Old sign'], self: [], people: [], pros: [], safe: [], why: '' };
  const h = harness({ storage: { 'vdoh-plan-hard': JSON.stringify(plan) } });
  filledPlan(h);
  await h.answer(false);
  assert.deepEqual(raw(h, 'vdoh-plan-hard'), plan);
  assert.match(body(h).textContent, /Запись не сохранена/);
  h.click('#sheetBody [data-retry]');
  await h.answer(true);
  assert.deepEqual(raw(h, 'vdoh-plan-hard').signs, ['Sleep less', '', '', '', '']);
});

test('plan: first plan is saved without a question', () => {
  const h = harness();
  filledPlan(h);
  assert.equal(raw(h, 'vdoh-plan-hard').signs[0], 'Sleep less');
  assert(!h.document.querySelector('.confirm'));
});

test('plan: opening step offers a direct help button', () => {
  const h = harness();
  h.startPractice('plan');
  assert(body(h).querySelector('[data-help]'));
});

test('support map: empty run keeps the old map, filled run asks before replacing', async () => {
  const map = { t: 1, people: ['Anna'], places: [], acts: [], things: [] };
  const h = harness({ storage: { 'vdoh-support': JSON.stringify(map) } });
  h.startPractice('support'); for (let i = 0; i < 4; i++) next(h);
  assert.deepEqual(raw(h, 'vdoh-support'), map);
  assert.match(body(h).textContent, /ничего не сохранено/);
  const g = harness({ storage: { 'vdoh-support': JSON.stringify(map) } });
  g.startPractice('support'); g.input('[data-l="0"]', 'Boris'); next(g); for (let i = 0; i < 3; i++) next(g);
  await g.answer(false);
  assert.deepEqual(raw(g, 'vdoh-support'), map);
});

test('pleasant plan: replacing a plan with ticks asks first', async () => {
  const old = { t: 1, items: [{ t: 'Walk', done: true }], mood: 5 };
  const h = harness({ storage: { 'vdoh-plan': JSON.stringify(old) } });
  h.startPractice('pleasant');
  optByText(h, 'Прогулка').click(); next(h); skip(h);
  h.scale(6);
  await h.answer(false);
  assert.deepEqual(raw(h, 'vdoh-plan'), old);
});

test('summaries do not show empty quotes or dangling labels when optional fields are skipped', () => {
  const safe = harness();
  safe.startPractice('safe'); for (let i = 0; i < 6; i++) next(safe); skip(safe);
  assert.doesNotMatch(body(safe).textContent, /«»/);
  assert.match(body(safe).textContent, /вспомни это место/);
  const evening = harness();
  evening.startPractice('evening'); evening.input('[data-l="0"]', 'Walked'); next(evening); skip(evening); skip(evening); next(evening);
  assert.match(body(evening).textContent, /Получилось: Walked/);
  assert.doesNotMatch(body(evening).textContent, /Завтра/);
});

test('start practice: countdown path does not print an empty first step', () => {
  const h = harness();
  h.startPractice('start');
  h.input('#ff0', 'Report'); next(h);
  optByText(h, 'Отсчёт').click(); h.timed();
  next(h);
  const text = body(h).textContent;
  assert.match(text, /Report\. Прямо сейчас/);
  assert.doesNotMatch(text, /Report: /);
});

test('contact: postponing does not claim the step is done', () => {
  const h = harness();
  h.startPractice('contact');
  body(h).querySelector('[data-i="0"]').click(); h.timed();
  h.click('#sheetBody [data-later]');
  assert.doesNotMatch(body(h).textContent, /шаг уже сделан/);
  assert.equal(h.store.get('vdoh-contacts'), undefined);
});

test('needs checkup: going back and answering again keeps one result', () => {
  const h = harness();
  h.startPractice('needs');
  for (let g = 0; g < 4; g++) { for (let q = 0; q < 3; q++) h.click(`#sheetBody [data-q="${g * 3 + q}"][data-a="2"]`); h.timed(); }
  assert.equal(raw(h, 'vdoh-results').needs.length, 1);
  h.context.appTest.previousPracticeStep(); h.flush();
  h.click('#sheetBody [data-q="9"][data-a="1"]'); h.timed();
  const list = raw(h, 'vdoh-results').needs;
  assert.equal(list.length, 1);
  assert.equal(list[0].v, 11);
});

test('timer practices keep the screen awake', async () => {
  for (const id of ['tiny', 'focus', 'safe', 'start', 'evening']) {
    const h = harness();
    let requests = 0;
    h.context.navigator.wakeLock = { request: async () => { requests++; return { release: async () => {}, addEventListener() {} }; } };
    h.startPractice(id); await h.settle();
    assert.equal(requests, 1, id);
  }
});

test('drawing: swatches do not depend on the theme and saving works again after more drawing', () => {
  const h = harness();
  h.startPractice('draw');
  const swatches = [...body(h).querySelectorAll('[data-c]')].map(b => b.getAttribute('style'));
  assert(swatches.every(x => !x.includes('var(')), swatches.join('|'));
  assert.match(swatches[0], /#1B1B1B/i);
  h.click('#sheetBody [data-save]');
  const save = body(h).querySelector('[data-save]');
  assert(save.disabled);
  const cv = body(h).querySelector('canvas'); cv.setPointerCapture = () => {};
  const down = new h.document.defaultView.Event('pointerdown'); down.clientX = 40; down.clientY = 40;
  cv.dispatchEvent(down); h.flush();
  assert(!save.disabled);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('drawing: clear asks first, cancel keeps the picture, nothing to ask on an empty canvas', async () => {
  const h = harness();
  h.startPractice('draw');
  h.click('#sheetBody [data-clear]');
  assert(!h.document.querySelector('.confirm'));
  const cv = body(h).querySelector('canvas'); cv.setPointerCapture = () => {};
  const down = new h.document.defaultView.Event('pointerdown'); down.clientX = 40; down.clientY = 40;
  cv.dispatchEvent(down); h.flush();
  h.click('#sheetBody [data-clear]');
  await h.answer(false);
  h.click('#sheetBody [data-clear]');
  await h.answer(true);
  h.click('#sheetBody [data-clear]');
  assert(!h.document.querySelector('.confirm'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('letter: heavy-topic note is on the first screen and in the description', () => {
  const h = harness();
  h.context.appTest.openPractice('letter'); h.flush();
  assert.match(body(h).querySelector('.howto').textContent, /психологом/);
  h.click('#sheetBody [data-go]');
  assert.match(body(h).textContent, /насилие или травма/);
});
