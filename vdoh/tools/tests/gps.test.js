const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const pick = (h, sel) => h.click('#sheetBody ' + sel);
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');

function toCheck(h, priorities = ['work', 'health'], action = 'Согласиться на проект') {
  h.startPractice('gps');
  for (const id of priorities) pick(h, `[data-p="${id}"]`);
  next(h);
  h.input('#gpsAction', action); next(h);
}

test('priorities are limited to three, remembered and preselected next time', () => {
  const h = harness();
  h.startPractice('gps');
  assert(body(h).querySelector('[data-next]').disabled);
  for (const id of ['work', 'health', 'close']) pick(h, `[data-p="${id}"]`);
  pick(h, '[data-p="money"]');
  assert.equal(body(h).querySelector('[data-p="money"]').getAttribute('aria-pressed'), 'false');
  assert.match(h.document.querySelector('#toast').textContent, /до 3/);
  next(h);
  assert.deepEqual(raw(h, 'vdoh-gps'), ['work', 'health', 'close']);
  const again = harness({ storage: { 'vdoh-gps': JSON.stringify(['rest']) } });
  again.startPractice('gps');
  assert.equal(body(again).querySelector('[data-p="rest"]').getAttribute('aria-pressed'), 'true');
  assert(!body(again).querySelector('[data-next]').disabled);
});

test('a broken stored selection is ignored', () => {
  const h = harness({ storage: { 'vdoh-gps': JSON.stringify(['bad', 'work', 'work', 7]) } });
  h.startPractice('gps');
  assert.deepEqual([...body(h).querySelectorAll('[data-p][aria-pressed="true"]')].map(b => b.dataset.p), ['work']);
});

test('the next step waits for an action and for a rating of every priority', () => {
  const h = harness();
  h.startPractice('gps');
  pick(h, '[data-p="work"]'); pick(h, '[data-p="health"]'); next(h);
  assert(body(h).querySelector('[data-next]').disabled);
  h.input('#gpsAction', 'Согласиться'); next(h);
  assert(body(h).querySelector('[data-next]').disabled);
  pick(h, '[data-r="work:toward"]');
  assert(body(h).querySelector('[data-next]').disabled);
  pick(h, '[data-r="health:away"]');
  assert(!body(h).querySelector('[data-next]').disabled);
});

test('the result shows each priority with its rating in words and a mark', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:toward"]'); pick(h, '[data-r="health:away"]'); next(h);
  const rows = [...body(h).querySelectorAll('.ts-item')].map(x => [x.querySelector('.ts-num').textContent, x.querySelector('.ts-title').textContent, x.querySelector('.saved-date').textContent]);
  assert.deepEqual(rows, [['↗', 'Работа и учёба', 'Приближает'], ['↘', 'Здоровье и самочувствие', 'Отдаляет']]);
  assert.match(body(h).textContent, /Согласиться на проект/);
  assert.match(body(h).textContent, /твои оценки, а не прогноз/);
  assert(body(h).querySelector('[data-help]'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the decision leads to a fitting follow-up', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:neutral"]'); pick(h, '[data-r="health:unknown"]'); next(h);
  pick(h, '[data-d="pause"]');
  assert(body(h).querySelector('[data-after] [data-rec="wave"]'));
  assert(body(h).querySelector('[data-after] [data-rec="scen"]'));
  pick(h, '[data-d="change"]');
  assert(body(h).querySelector('[data-after] [data-rec="problem"]'));
  pick(h, '[data-d="act"]');
  assert.match(body(h).querySelector('[data-after]').textContent, /это опора/);
  assert.equal(body(h).querySelector('[data-after] [data-rec]'), null);
});

test('the typed action is never stored; only the priorities are', () => {
  const h = harness();
  toCheck(h, ['work'], 'Секретное действие');
  pick(h, '[data-r="work:toward"]'); next(h); pick(h, '[data-d="act"]'); pick(h, '[data-done]');
  assert.deepEqual([...h.store.keys()].filter(k => k.startsWith('vdoh-') && h.store.get(k).includes('Секретное')), []);
  assert.deepEqual(raw(h, 'vdoh-gps'), ['work']);
});

test('the practice has a page, a share image, a short card text and sits on the observe shelf', () => {
  assert.equal(fs.existsSync(__dirname + '/../../p/vnutrennij-gps/index.html'), true);
  assert.equal(fs.existsSync(__dirname + '/../../img/og/vnutrennij-gps.png'), true);
  assert.ok(fs.readFileSync(__dirname + '/../../sitemap.xml', 'utf8').includes('/p/vnutrennij-gps/'));
  const h = harness({ drafts: false });
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  assert.match(h.document.querySelector('[data-open="gps"] .pcard-desc').textContent, /Сверяет выбор с твоими приоритетами/);
});
