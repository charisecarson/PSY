const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const chip = (h, text) => [...body(h).querySelectorAll('[data-c]')].find(b => b.textContent.trim() === text).click();
function run(h, situation = 'Застреваю на абзаце и открываю ленту', replacement = 'Делаю три медленных вдоха') {
  h.startPractice('ifthen');
  h.input('#ff0', situation); next(h);
  h.click('#sheetBody [data-skip]');
  h.input('#ff2', replacement); next(h);
}

test('the phrase is prefilled from the situation and the replacement and can be edited', () => {
  const h = harness();
  run(h);
  assert.equal(body(h).querySelector('#ff3').value, 'Когда застреваю на абзаце и открываю ленту, я делаю три медленных вдоха');
  h.input('#ff3', 'Когда открываю ленту, я встаю'); next(h);
  assert.match(body(h).textContent, /Когда открываю ленту, я встаю/);
  assert.deepEqual(raw(h, 'vdoh-ifthen'), ['Когда открываю ленту, я встаю']);
  assert(body(h).querySelector('[data-copy]'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('going back refreshes an untouched phrase but keeps an edited one', () => {
  const h = harness();
  run(h);
  h.click('#sheetBody [data-back]');
  chip(h, 'Встаю и наливаю воды'); next(h);
  assert.match(body(h).querySelector('#ff3').value, /я встаю и наливаю воды$/);
  h.input('#ff3', 'Своя фраза');
  h.click('#sheetBody [data-back]');
  chip(h, 'Считаю до десяти'); next(h);
  assert.equal(body(h).querySelector('#ff3').value, 'Своя фраза');
});

test('the reaction step can be skipped and offers help for self-harm', () => {
  const h = harness();
  h.startPractice('ifthen');
  h.input('#ff0', 'Situation'); next(h);
  assert.match(body(h).textContent, /причинить себе вред/);
  assert(body(h).querySelector('[data-help]'));
  assert(body(h).querySelector('[data-skip]'));
});

test('saving keeps the newest phrase first without duplicates', () => {
  const h = harness({ storage: { 'vdoh-ifthen': JSON.stringify(['Old phrase', 'Когда A, я B']) } });
  h.startPractice('ifthen');
  h.input('#ff0', 'A'); next(h); h.click('#sheetBody [data-skip]'); h.input('#ff2', 'B'); next(h);
  h.input('#ff3', 'Когда A, я B'); next(h);
  assert.deepEqual(raw(h, 'vdoh-ifthen'), ['Когда A, я B', 'Old phrase']);
});

test('at twenty phrases the oldest is replaced only after confirmation', async () => {
  const list = Array.from({ length: 20 }, (_, i) => 'Phrase ' + i);
  const h = harness({ storage: { 'vdoh-ifthen': JSON.stringify(list) } });
  run(h);
  next(h);
  await h.answer(false);
  assert.deepEqual(raw(h, 'vdoh-ifthen'), list);
  h.click('#sheetBody [data-retry]');
  await h.answer(true);
  const saved = raw(h, 'vdoh-ifthen');
  assert.equal(saved.length, 20);
  assert.match(saved[0], /^Когда /);
  assert(!saved.includes('Phrase 19'));
});

test('saved phrases are listed in “Моё”, can be copied and deleted, and a broken entry is isolated', () => {
  const h = harness({ url: 'https://vdoh.test/moe/saved/ifthen_/', initial: true, storage: { 'vdoh-ifthen': JSON.stringify(['Когда A, я B', 5, 'Когда C, я D']) } });
  const page = h.document.querySelector('#minePage');
  assert.match(page.textContent, /Когда A, я B/);
  assert(page.querySelector('[data-copy-phrase]'));
  h.click('[data-remove="2"]');
  assert.deepEqual(raw(h, 'vdoh-ifthen'), ['Когда A, я B', 5]);
  const saved = harness({ url: 'https://vdoh.test/moe/saved/', initial: true, storage: { 'vdoh-ifthen': JSON.stringify(['Когда A, я B']) } });
  assert.match(saved.document.querySelector('#minePage').textContent, /Планы «если — то»/);
});

test('the practice cover points to “Моё”, the card sits on the small steps shelf, share image exists', () => {
  const h = harness({ storage: { 'vdoh-ifthen': JSON.stringify(['Когда A, я B']) } });
  h.context.appTest.openPractice('ifthen'); h.flush();
  assert(body(h).querySelector('[data-view-saved]'));
  assert.equal(fs.existsSync(__dirname + '/../../img/og/stimul-reakciya.png'), true);
  assert.equal(fs.existsSync(__dirname + '/../../p/stimul-reakciya/index.html'), true);
});
