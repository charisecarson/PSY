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

test('summaries do not show empty quotes or dangling labels when optional fields are skipped', () => {
  const evening = harness();
  evening.startPractice('evening'); evening.click('#sheetBody [data-o="0"]'); evening.timed();
  evening.input('[data-l="0"]', 'Walked'); next(evening); next(evening); skip(evening); skip(evening);
  for (let n = 0; n < 700 && body(evening).querySelector('.melt'); n++) evening.frame();
  assert.match(body(evening).textContent, /Walked/);
  assert.doesNotMatch(body(evening).textContent, /Утром/);
  assert.doesNotMatch(body(evening).textContent, /Доброе слово/);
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
  for (const id of ['tiny', 'focus', 'start', 'evening']) {
    const h = harness();
    let requests = 0;
    h.context.navigator.wakeLock = { request: async () => { requests++; return { release: async () => {}, addEventListener() {} }; } };
    h.startPractice(id); await h.settle();
    assert.equal(requests, 1, id);
  }
});

test('drawing: swatches do not depend on the theme, there is no save button on the canvas screen', () => {
  const h = harness();
  h.startPractice('draw');
  const swatches = [...body(h).querySelectorAll('[data-c]')].map(b => b.getAttribute('style'));
  assert(swatches.every(x => !x.includes('var(')), swatches.join('|'));
  assert.match(swatches[0], /#1B1B1B/i);
  assert(!body(h).querySelector('[data-save]') && !body(h).querySelector('[data-n]'));
  assert.equal(body(h).querySelector('[data-done]').tagName, 'BUTTON');
  assert(body(h).querySelector('[data-done]').classList.contains('btn'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

const stroke = (h, x = 40) => { const cv = body(h).querySelector('canvas'); cv.setPointerCapture = () => {}; const down = new h.document.defaultView.Event('pointerdown'); down.clientX = x; down.clientY = x; cv.dispatchEvent(down); cv.dispatchEvent(new h.document.defaultView.Event('pointerup')); h.flush(); };

test('drawing: clear does not ask, undo brings the picture back, empty canvas has nothing to clear or undo', () => {
  const h = harness();
  h.startPractice('draw');
  const undo = () => body(h).querySelector('[data-undo]'), hint = () => body(h).querySelector('[data-hint]');
  assert(undo().disabled);
  h.click('#sheetBody [data-clear]');
  assert(undo().disabled && !h.document.querySelector('.confirm'));
  stroke(h);
  h.click('#sheetBody [data-clear]');
  assert(!h.document.querySelector('.confirm') && !hint().hidden);
  h.click('#sheetBody [data-undo]');
  assert(hint().hidden);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('drawing: undo keeps three steps, fill covers the canvas and is unavailable with the eraser', () => {
  const h = harness();
  h.startPractice('draw');
  for (let i = 0; i < 5; i++) stroke(h, 30 + i);
  h.click('#sheetBody [data-c="#D9534F"]');
  h.click('#sheetBody [data-fill]');
  let n = 0; while (!body(h).querySelector('[data-undo]').disabled) { h.click('#sheetBody [data-undo]'); n++; }
  assert.equal(n, 3);
  h.click('#sheetBody [data-c="erase"]');
  assert(body(h).querySelector('[data-fill]').disabled);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('drawing: own colors are limited to three, validated and remembered', () => {
  const h = harness({ storage: { 'vdoh-draw-colors': JSON.stringify(['#112233', 'red', '#445566']) } });
  h.startPractice('draw');
  const custom = () => [...body(h).querySelectorAll('[data-c]')].map(b => b.dataset.c).filter(c => /^#/.test(c)).slice(7);
  assert.deepEqual(custom(), ['#112233', '#445566']);
  const input = body(h).querySelector('input[type=color]');
  for (const c of ['#aa0000', '#00aa00', '#0000aa']) { input.value = c; input.dispatchEvent(new h.document.defaultView.Event('change', { bubbles: true })); }
  assert.deepEqual(custom(), ['#aa0000', '#00aa00', '#0000aa']);
  assert.deepEqual(JSON.parse(h.store.get('vdoh-draw-colors')), ['#aa0000', '#00aa00', '#0000aa']);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('drawing: unfinished picture is autosaved, dropped after clearing and after saving on the final screen', () => {
  const h = harness();
  h.startPractice('draw');
  stroke(h);
  h.timed();
  const draft = JSON.parse(h.store.get('vdoh-draw-draft'));
  assert.match(draft.img, /^data:image\//);
  h.click('#sheetBody [data-clear]');
  assert.equal(h.store.get('vdoh-draw-draft'), undefined);
  stroke(h, 60);
  h.click('#sheetBody [data-done]');
  assert(h.store.get('vdoh-draw-draft'));
  h.click('#sheetBody [data-save]');
  assert.equal(h.store.get('vdoh-draw-draft'), undefined);
  const again = harness({ storage: { 'vdoh-draw-draft': JSON.stringify(draft) } });
  again.startPractice('draw');
  assert.equal(again.errors.length, 0, String(again.errors));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('drawing: done shows the framed picture and the outro, an empty canvas offers nothing to save', () => {
  const h = harness();
  h.startPractice('draw');
  h.click('#sheetBody [data-done]');
  assert(!body(h).querySelector('.draw-final') && !body(h).querySelector('[data-save]'));
  assert.match(body(h).textContent, /Посмотри на рисунок со стороны/);
  const h2 = harness();
  h2.startPractice('draw');
  stroke(h2);
  h2.click('#sheetBody [data-done]');
  const b = body(h2);
  assert(b.querySelector('.draw-final img'));
  assert.match(b.textContent, /Посмотри на рисунок со стороны/);
  assert.match(b.querySelector('.draw-save .mini-h').textContent, /Как назовёшь это состояние\?/);
  assert.equal(b.querySelectorAll('[data-n]').length, 8);
  assert.equal(b.querySelector('[data-own-name]').textContent, 'Своё название');
  assert(b.querySelector('.draw-own').hidden);
  assert.equal(h2.errors.length, 0, String(h2.errors));
});

test('drawing: preset name, own name and no name are saved from the final screen', () => {
  const save = pick => {
    const h = harness();
    h.startPractice('draw');
    stroke(h);
    h.click('#sheetBody [data-done]');
    pick(h);
    h.click('#sheetBody [data-save]');
    assert(body(h).querySelector('[data-save]').disabled);
    assert.equal(h.errors.length, 0, String(h.errors));
    return JSON.parse(h.store.get('vdoh-drawings'))[0];
  };
  assert.equal(save(h => h.click('#sheetBody [data-n="Усталость"]')).n, 'Усталость');
  assert.equal(save(() => {}).n, undefined);
  const own = save(h => { h.click('#sheetBody [data-own-name]'); assert(!body(h).querySelector('.draw-own').hidden); h.input('#sheetBody .draw-own', '  Тяжесть в груди  '); });
  assert.equal(own.n, 'Тяжесть в груди');
  const switched = save(h => { h.click('#sheetBody [data-own-name]'); h.input('#sheetBody .draw-own', 'что-то'); h.click('#sheetBody [data-n="Злость"]'); });
  assert.equal(switched.n, 'Злость');
});

test('letter: heavy-topic note is on the first screen and in the description', () => {
  const h = harness();
  h.context.appTest.openPractice('letter'); h.flush();
  assert.match(body(h).querySelector('.howto').textContent, /психологом/);
  h.click('#sheetBody [data-go]');
  assert.match(body(h).textContent, /насилие или травма/);
});
