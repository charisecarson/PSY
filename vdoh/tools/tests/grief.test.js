const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const field = h => body(h).querySelector('textarea');
const chip = (h, text) => [...body(h).querySelectorAll('[data-c]')].find(b => b.textContent.trim() === text);

function toCandle(h, who = 'Папа', mem = 'Запах табака') {
  h.startPractice('grief');
  next(h);
  h.input(field(h), who); next(h);
  h.input(field(h), mem); next(h);
  assert(body(h).querySelector('[data-light]'));
}

test('memory chips add a starter without erasing what was written', () => {
  const h = harness();
  h.startPractice('grief');
  next(h);
  assert.match(body(h).querySelector('.privacy').textContent, /Ничего не сохраняется: записи видны только тебе/);
  h.input(field(h), 'Папа'); next(h);
  chip(h, 'Запах').click(); h.flush();
  assert.equal(field(h).value, 'Запах: ');
  h.input(field(h), 'Запах: табака');
  chip(h, 'Голос').click(); h.flush();
  assert.equal(field(h).value, 'Запах: табака\nГолос: ');
});

test('the candle starts unlit, lights on touch and shows the name and the memory', () => {
  const h = harness();
  toCandle(h, 'Папа', 'Запах табака');
  const screen = body(h).querySelector('.screen');
  assert.equal(screen.classList.contains('is-lit'), false);
  assert.equal(body(h).querySelector('[data-ct]').textContent, 'Зажечь свечу');
  assert.match(body(h).querySelector('[data-cs]').textContent, /Коснись свечи/);
  h.click('#sheetBody [data-light]');
  assert.equal(screen.classList.contains('is-lit'), true);
  assert.equal(body(h).querySelector('[data-ct]').textContent, 'Папа');
  assert.equal(body(h).querySelector('[data-mem]').textContent, 'Запах табака');
});

test('the next button appears only after the pause and stays after going back', () => {
  const h = harness();
  toCandle(h);
  const screen = body(h).querySelector('.screen');
  h.click('#sheetBody [data-light]');
  assert.equal(screen.classList.contains('is-next'), false);
  h.timed();
  assert.equal(screen.classList.contains('is-next'), true);
  next(h);
  h.click('#sheetBody [data-back]');
  assert(body(h).querySelector('[data-light]'));
  assert.equal(body(h).querySelector('.screen').classList.contains('is-next'), true);
  assert.equal(body(h).querySelector('[data-ct]').textContent, 'Папа');
});

test('an empty name keeps a neutral title on the lit candle', () => {
  const h = harness();
  h.startPractice('grief');
  next(h);
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-light]');
  assert.equal(body(h).querySelector('[data-ct]').textContent, 'Свеча горит');
  assert.equal(body(h).querySelector('[data-mem]'), null);
});

test('a name typed by the user is never rendered as markup', () => {
  const h = harness();
  toCandle(h, '<img src=x onerror=alert(1)>', '<b>x</b>');
  h.click('#sheetBody [data-light]');
  assert.equal(body(h).querySelector('img'), null);
  assert.equal(body(h).querySelector('[data-mem] b'), null);
});

test('summary repeats the chosen care steps and keeps help on the same screen', () => {
  const h = harness();
  toCandle(h);
  h.click('#sheetBody [data-light]'); h.timed(); next(h);
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-o="0"]'); h.click('#sheetBody [data-o="3"]');
  next(h);
  const text = body(h).textContent;
  assert.match(text, /Это было важное время/);
  assert.doesNotMatch(text, /побыли/);
  assert.deepEqual([...body(h).querySelectorAll('.gr-care li')].map(li => li.textContent), ['Поесть что-то тёплое', 'Выйти на воздух']);
  assert.match(text, /Когда стоит обратиться за помощью/);
  assert(body(h).querySelector('.gr-help [data-help]'));
  assert.equal(h.store.size, 0);
});

test('without chosen care steps the block is omitted', () => {
  const h = harness();
  toCandle(h);
  h.click('#sheetBody [data-light]'); h.timed(); next(h);
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-o="0"]'); next(h);
  assert.equal(body(h).querySelectorAll('.gr-care li').length, 1);
});

test('the finish screen offers the letter and the long exhale and nothing is stored', () => {
  const h = harness();
  toCandle(h);
  h.click('#sheetBody [data-light]'); h.timed(); next(h);
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-o="1"]'); next(h);
  h.click('#sheetBody [data-done]');
  assert.deepEqual([...body(h).querySelectorAll('[data-rec]')].map(b => b.dataset.rec), ['letter', 'exhale']);
  assert.match(body(h).textContent, /Горю нужно время/);
  assert.deepEqual(h.errors, []);
  assert.equal([...h.store.keys()].filter(k => /grief|vdoh-(letters|good|plan)/.test(k)).length, 0);
});
