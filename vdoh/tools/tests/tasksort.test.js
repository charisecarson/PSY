const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const pick = (h, sel) => h.click('#sheetBody ' + sel);
function fillItem(h, { imp, u, hot, tm, steps }) {
  pick(h, `[data-i="${imp}"]`);
  if (imp === 'l') pick(h, `[data-h="${hot}"]`);
  else { pick(h, `[data-u="${u}"]`); pick(h, `[data-t="${tm}"]`); if (steps) h.input('#tsSteps', steps); }
  next(h);
}
function start(h, titles) {
  h.startPractice('order');
  h.input('#tsField', titles.join('\n')); next(h);
}
const cardTitles = h => [...body(h).querySelectorAll('.ts-card')].map(x => x.querySelector('.ts-title').textContent.replace(/^№\d+\. /, ''));
const toMatrix = h => { next(h); };
const mine = (path, storage) => harness({ url: 'https://vdoh.test' + path, storage, initial: true });
const sampleOrder = () => ({ t: Date.now(), items: [
  { t: 'Report', q: 0, imp: 'h', u: 't', tm: '60', s: ['Open file', 'Write draft'] },
  { t: 'Bills', q: 2, imp: 'm', u: 'f', tm: '30', a: [1] },
  { t: 'Mail', q: 3, imp: 'l', hot: false }
] });

test('the order follows importance and urgency, and the summary counts time and postponed items', () => {
  const h = harness();
  start(h, ['Report', 'Bills', 'Dentist']);
  fillItem(h, { imp: 'h', u: 't', tm: '60', steps: 'Open file\nWrite draft' });
  fillItem(h, { imp: 'm', u: 'w', tm: '30' });
  fillItem(h, { imp: 'l', hot: 'n' });
  next(h);
  const text = body(h).textContent;
  assert.match(text, /Было 3 дела\. 2 из них важных и срочных — с них и начнём\. В плане: 1 ч 30 мин\. 1 дело можно отложить\./);
  assert.deepEqual(cardTitles(h), ['Report', 'Bills', 'Dentist']);
  assert.equal(body(h).querySelectorAll('.ts-list')[1].children.length, 1);
  assert.match(text, /Очень важное · Сегодня · 1 ч/);
  assert.match(text, /Не важное · не срочно/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('steps sit inside the card of their task under a “Шаги” label', () => {
  const h = harness();
  start(h, ['Report', 'Bills']);
  fillItem(h, { imp: 'h', u: 't', tm: '60', steps: 'Open file\n\nWrite draft' });
  fillItem(h, { imp: 'l', hot: 'n' });
  next(h);
  const cards = [...body(h).querySelectorAll('.ts-card')];
  assert.equal(body(h).querySelectorAll('.ts-steps').length, 1);
  const own = cards[0].querySelector('.ts-steps');
  assert(own);
  assert.match(cards[0].querySelector('.ts-title').textContent, /Report/);
  assert.equal(own.querySelector('.ts-steps-h'), null);
  assert.equal(own.querySelector('.sr-only').textContent, 'Шаги');
  assert.deepEqual([...own.querySelectorAll('li')].map(x => x.textContent), ['Open file', 'Write draft']);
  assert.match(cards[0].querySelector('.ts-steps').previousElementSibling.className, /ts-head/);
  assert.equal(cards[1].querySelector('.ts-steps'), null);
});

test('dependencies pull a postponed item before the item that needs it', () => {
  const h = harness();
  start(h, ['Report', 'Bills', 'Dentist']);
  fillItem(h, { imp: 'h', u: 't', tm: '60' });
  fillItem(h, { imp: 'm', u: 'w', tm: '30' });
  fillItem(h, { imp: 'l', hot: 'n' });
  assert.equal(body(h).querySelector('[data-next]').textContent.trim(), 'Зависимостей нет');
  pick(h, '[data-d="1-2"]');
  assert.equal(body(h).querySelector('[data-next]').textContent.trim(), 'Дальше');
  next(h);
  assert.deepEqual(cardTitles(h), ['Report', 'Dentist', 'Bills']);
  assert.doesNotMatch(body(h).textContent, /после №/);
});

test('only the importance question is shown first; the other fields depend on the answer', () => {
  const h = harness();
  start(h, ['Report']);
  const nx = () => body(h).querySelector('[data-next]'), more = () => body(h).querySelector('[data-more]'), hot = () => body(h).querySelector('[data-hot]');
  assert.match(body(h).textContent, /Насколько это дело важное\?/);
  assert.equal(body(h).querySelectorAll('[data-i]').length, 3);
  assert(more().hidden); assert(hot().hidden); assert(nx().disabled);
  pick(h, '[data-i="l"]');
  assert(more().hidden); assert(!hot().hidden); assert(nx().disabled);
  pick(h, '[data-h="y"]'); assert(!nx().disabled);
  pick(h, '[data-i="m"]');
  assert(!more().hidden); assert(hot().hidden); assert(nx().disabled);
  pick(h, '[data-u="w"]'); assert(nx().disabled);
  pick(h, '[data-t="30"]'); assert(!nx().disabled);
  assert.equal(body(h).querySelector('[data-i="m"]').getAttribute('aria-pressed'), 'true');
  assert.equal(body(h).querySelector('[data-i="h"]').getAttribute('aria-pressed'), 'false');
});

test('an unimportant task ignores time and steps entered before the answer was changed', () => {
  const h = harness();
  start(h, ['Report']);
  pick(h, '[data-i="h"]'); pick(h, '[data-u="t"]'); pick(h, '[data-t="60"]'); h.input('#tsSteps', 'Open file');
  pick(h, '[data-i="l"]'); pick(h, '[data-h="y"]');
  next(h);
  assert.equal(body(h).querySelector('.ts-steps'), null);
  assert.match(body(h).textContent, /Не важное · срочно/);
  assert.doesNotMatch(body(h).textContent, /В плане/);
});

test('more than fifteen items are not accepted', () => {
  const h = harness();
  h.startPractice('order');
  h.input('#tsField', Array.from({ length: 16 }, (_, i) => 'Task ' + i).join('\n'));
  assert(body(h).querySelector('[data-next]').disabled);
  assert.match(body(h).textContent, /Многовато/);
  h.input('#tsField', Array.from({ length: 15 }, (_, i) => 'Task ' + i).join('\n'));
  assert(!body(h).querySelector('[data-next]').disabled);
});

test('a draft survives closing the practice, resumes at the next item and is removed when finished', () => {
  const h = harness();
  start(h, ['Report', 'Bills']);
  fillItem(h, { imp: 'h', u: 't', tm: '60' });
  assert.equal(raw(h, 'vdoh-drafts').tasksort.value.items.length, 2);
  h.context.appTest.closeSheet(); h.flush();
  h.context.appTest.openPractice('order', { start: true }); h.flush();
  assert.match(body(h).textContent, /Есть незаконченный разбор/);
  h.click('#sheetBody [data-go]');
  assert.match(body(h).textContent, /Дело 2 из 2/);
  assert.match(body(h).textContent, /Bills/);
  fillItem(h, { imp: 'l', hot: 'n' });
  next(h); next(h);
  assert.match(body(h).textContent, /Матрица дел/);
  assert.equal(raw(h, 'vdoh-drafts').tasksort.value.stage, 'matrix');
  pick(h, '[data-done]');
  assert.equal(raw(h, 'vdoh-drafts')?.tasksort, undefined);
});

test('starting over discards the draft; a broken draft is ignored; a draft from the old form is converted', () => {
  const draft = { v: 1, t: Date.now(), value: { items: [{ t: 'Report', imp: null, u: null, hot: null, tm: null, st: '', dep: [] }], stage: 'item', k: 0 } };
  const h = harness({ storage: { 'vdoh-drafts': JSON.stringify({ tasksort: draft }) } });
  h.startPractice('order');
  pick(h, '[data-fresh]');
  assert.equal(raw(h, 'vdoh-drafts')?.tasksort, undefined);
  assert(body(h).querySelector('#tsField'));
  const broken = harness({ storage: { 'vdoh-drafts': JSON.stringify({ tasksort: { v: 1, t: 1, value: { items: 'bad', stage: 'item', k: 0 } } }) } });
  assert.doesNotThrow(() => broken.startPractice('order'));
  assert(body(broken).querySelector('#tsField'));
  const old = { v: 1, t: Date.now(), value: { items: [{ t: 'Report', u: 's', im: ['c'], imo: '', tm: '60', st: 'Step', dep: [] }, { t: 'Mail', u: 'n', im: ['0'], imo: '', tm: '30', st: '', dep: [] }], stage: 'item', k: 0 } };
  const o = harness({ storage: { 'vdoh-drafts': JSON.stringify({ tasksort: old }) } });
  o.startPractice('order');
  assert.match(body(o).textContent, /Есть незаконченный разбор/);
  o.click('#sheetBody [data-go]');
  assert.equal(body(o).querySelector('[data-i="h"]').getAttribute('aria-pressed'), 'true');
  assert.equal(body(o).querySelector('[data-u="s"]').getAttribute('aria-pressed'), 'true');
  assert(!body(o).querySelector('[data-next]').disabled);
});

test('the copied list has numbers, importance, meta and steps', async () => {
  const h = harness();
  let copied = '';
  h.context.navigator.clipboard = { writeText: async t => { copied = t; } };
  start(h, ['Report']);
  fillItem(h, { imp: 'h', u: 't', tm: '60', steps: 'Open file\n\nWrite draft' });
  toMatrix(h);
  pick(h, '[data-copy]'); await h.settle();
  assert.equal(copied, '1. Report — Очень важное · Сегодня · 1 ч\n   • Open file\n   • Write draft');
});

test('the final screen shows a 2×2 matrix with every task in its quadrant', () => {
  const h = harness();
  start(h, ['Report', 'Call', 'Plan', 'Mail', 'Scroll']);
  fillItem(h, { imp: 'h', u: 't', tm: '60' });
  fillItem(h, { imp: 'l', hot: 'y' });
  fillItem(h, { imp: 'm', u: 'f', tm: '240' });
  fillItem(h, { imp: 'l', hot: 'n' });
  fillItem(h, { imp: 'l', hot: 'n' });
  next(h); next(h);
  assert.match(body(h).textContent, /Матрица дел/);
  const q = n => [...body(h).querySelectorAll(`.mx-q${n} li`)].map(x => x.textContent.replace(/^\d+№\d+\. /, '').replace(/^\d+/, '').replace(/^№\d+\. /, ''));
  assert.equal(body(h).querySelectorAll('.mx-q').length, 4);
  assert.deepEqual(q(0), ['Report']); assert.deepEqual(q(1), ['Call']); assert.deepEqual(q(2), ['Plan']); assert.deepEqual(q(3), ['Mail', 'Scroll']);
  assert.match(body(h).querySelector('.mx-q0').textContent, /Сделать сейчас/);
  assert.match(body(h).querySelector('.mx-q1').textContent, /Быстро закрыть/);
  assert.match(body(h).querySelector('.mx-q2').textContent, /Запланировать/);
  assert.match(body(h).querySelector('.mx-q3').textContent, /Можно не делать/);
  assert.equal(body(h).querySelectorAll('.mx-ax, .mx-ay').length, 4);
});

test('an empty quadrant says there are no tasks', () => {
  const h = harness();
  start(h, ['Report']);
  fillItem(h, { imp: 'h', u: 't', tm: '60' });
  next(h);
  assert.match(body(h).querySelector('.mx-q3').textContent, /Нет задач/);
  assert.equal(body(h).querySelector('.mx-q0 .mx-empty'), null);
});

test('the list is saved to Моё only by the button, once, with its order', () => {
  const h = harness();
  start(h, ['Report', 'Bills', 'Dentist']);
  fillItem(h, { imp: 'h', u: 't', tm: '60', steps: 'Open file' });
  fillItem(h, { imp: 'm', u: 'f', tm: '30' });
  fillItem(h, { imp: 'l', hot: 'n' });
  pick(h, '[data-d="1-2"]'); next(h); next(h);
  assert.equal(h.store.get('vdoh-orders'), undefined);
  pick(h, '[data-save]');
  const list = raw(h, 'vdoh-orders');
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].items.map(x => x.t), ['Report', 'Dentist', 'Bills']);
  assert.deepEqual(list[0].items[0], { t: 'Report', q: 0, imp: 'h', u: 't', tm: '60', s: ['Open file'] });
  assert.deepEqual(list[0].items[1], { t: 'Dentist', q: 3, imp: 'l', hot: false });
  assert.equal(list[0].items[2].a, undefined);
  assert(body(h).querySelector('[data-save]').disabled);
  assert.match(body(h).querySelector('[data-saved]').textContent, /Сохранено в «Моё → Списки дел»/);
  assert.equal(raw(h, 'vdoh-orders').length, 1);
});

test('the limit asks before replacing the oldest saved list and cancel keeps the old ones', async () => {
  const old = Array.from({ length: 20 }, (_, i) => ({ t: i + 1, items: [{ t: 'old' + i, q: 3, imp: 'l', hot: false }] }));
  const h = harness({ storage: { 'vdoh-orders': JSON.stringify(old) } });
  start(h, ['New']);
  fillItem(h, { imp: 'l', hot: 'n' });
  next(h);
  pick(h, '[data-save]'); await h.answer(false);
  assert.equal(raw(h, 'vdoh-orders').length, 20);
  assert.equal(raw(h, 'vdoh-orders').some(x => x.items[0].t === 'New'), false);
  assert.match(body(h).querySelector('[data-saved]').textContent, /Не сохранено/);
  assert(!body(h).querySelector('[data-save]').disabled);
  pick(h, '[data-save]'); await h.answer(true);
  const list = raw(h, 'vdoh-orders');
  assert.equal(list.length, 20);
  assert.equal(list.some(x => x.items[0].t === 'New'), true);
  assert.equal(list.some(x => x.t === 1), false);
});

test('Моё lists the saved lists, opens one with cards and matrix and deletes it', async () => {
  const h = mine('/moe/saved/order_/', { 'vdoh-orders': JSON.stringify([sampleOrder()]) });
  assert.equal(h.document.querySelector('#minePage h1').textContent, 'Списки дел');
  assert.match(h.document.querySelector('#minePage').textContent, /Список · 3 дела/);
  h.document.querySelector('[data-moe]').click(); h.flush();
  const page = h.document.querySelector('#minePage');
  assert.equal(page.querySelectorAll('.ts-card').length, 3);
  assert.equal(page.querySelectorAll('.ts-card .ts-steps').length, 1);
  assert.doesNotMatch(page.textContent, /после №/);
  assert.equal(page.querySelectorAll('.mx-q').length, 4);
  assert.match(page.querySelector('.mx-q3').textContent, /Mail/);
  h.click('[data-delete]'); await h.answer(true);
  assert.deepEqual(JSON.parse(h.store.get('vdoh-orders')), []);
});

test('a broken saved list is flagged and the section appears on the Моё index', () => {
  const idx = mine('/moe/saved/', { 'vdoh-orders': JSON.stringify([sampleOrder()]) });
  assert.match(idx.document.querySelector('#minePage').textContent, /Списки дел/);
  const h = mine('/moe/saved/order_/', { 'vdoh-orders': JSON.stringify([{ t: 1, items: [{ t: 'x', q: 9, imp: 'zz' }] }]) });
  assert.match(h.document.querySelector('#minePage').textContent, /Повреждённая запись/);
  assert.equal(fs.existsSync(__dirname + '/../../moe/saved/order_/index.html'), true);
});

test('the practice has a page, a share image and the shelf card', () => {
  assert.equal(fs.existsSync(__dirname + '/../../p/razobrat-dela/index.html'), true);
  assert.equal(fs.existsSync(__dirname + '/../../img/og/razobrat-dela.png'), true);
  const h = harness({ drafts: false });
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  assert.match(h.document.querySelector('[data-open="order"] .pcard-desc').textContent, /Расставляет дела по важности и срочности/);
  assert.ok(fs.readFileSync(__dirname + '/../../sitemap.xml', 'utf8').includes('/p/razobrat-dela/'));
});
