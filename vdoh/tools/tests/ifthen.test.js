const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const chip = (h, text) => [...body(h).querySelectorAll('[data-c]')].find(b => b.textContent.trim() === text).click();
const chipTexts = h => [...body(h).querySelectorAll('[data-c]')].map(b => b.textContent.trim());
const card = (h, n) => { h.click(`#sheetBody [data-o="${n}"]`); h.timed(); h.flush(); };
function run(h, situation = 'Сел за сложный абзац, стало скучно', replacement = 'Сделаю три медленных вдоха') {
  h.startPractice('ifthen');
  card(h, 0);
  h.input('#ff1', situation); next(h);
  h.input('#ff2', replacement); next(h);
}

test('the flow starts with the choice of a reaction and has no reaction or self-harm step', () => {
  const h = harness();
  h.startPractice('ifthen');
  assert.match(body(h).textContent, /Какую автоматическую реакцию хочешь изменить\?/);
  assert.equal(body(h).querySelectorAll('[data-o]').length, 4);
  assert(body(h).querySelector('[data-own]'));
  card(h, 0);
  assert.match(body(h).textContent, /Что обычно происходит перед этим\?/);
  assert.equal(body(h).querySelector('#ff1').value, '');
  h.input('#ff1', 'Скучно'); next(h);
  assert.match(body(h).textContent, /Выбери альтернативное действие, которое попробуешь выполнить/);
  assert.doesNotMatch(body(h).textContent, /причинить себе вред/);
  assert(!body(h).querySelector('[data-help]'));
});

test('the phrase is prefilled from the situation and the replacement and can be edited', () => {
  const h = harness();
  run(h);
  assert.equal(body(h).querySelector('#ff3').value, 'Когда сел за сложный абзац, стало скучно, я сделаю три медленных вдоха');
  h.input('#ff3', 'Когда скучно, я встану'); next(h);
  next(h); next(h); next(h);
  assert.match(body(h).textContent, /Когда скучно, я встану/);
  assert.deepEqual(raw(h, 'vdoh-ifthen'), ['Когда скучно, я встану']);
  assert(body(h).querySelector('[data-copy]'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('replacement hints are in the future tense, depend on the chosen reaction and fall back to the default set', () => {
  const h = harness();
  h.startPractice('ifthen');
  card(h, 2);
  h.input('#ff1', 'Тон собеседника'); next(h);
  assert.deepEqual(chipTexts(h), ['Сделаю три медленных выдоха', 'Скажу: «Мне нужна минута»', 'Отойду и налью воды', 'Разожму кулаки и опущу плечи']);
  h.click('#sheetBody [data-back]'); h.click('#sheetBody [data-back]');
  h.click('#sheetBody [data-own]');
  h.input('#own0', 'Что-то своё'); h.click('#sheetBody [data-own-ok]');
  h.input('#ff1', 'Тон собеседника'); next(h);
  assert.deepEqual(chipTexts(h), ['Сделаю три медленных вдоха', 'Встану и налью воды', 'Напишу одно предложение', 'Сосчитаю до десяти']);
});

test('no replacement hint contains a negation and the negation warning shows only for a prohibition', () => {
  const ctx = { window: {} };
  require('node:vm').createContext(ctx);
  require('node:vm').runInContext(fs.readFileSync(__dirname + '/../../js/data.js', 'utf8') + '\n;this.P = PRACTICES;', ctx);
  const flow = ctx.P.find(p => p.id === 'ifthen').flow.find(x => x.id === 'replacement');
  const re = new RegExp(flow.warn.re, 'i');
  [...flow.chips, ...Object.values(flow.chipsMap).flat()].forEach(c => assert(!re.test(c), c));
  ['не открывать ленту', 'Перестану листать', 'хватит скроллить', 'Положу телефон. Не возьму его'].forEach(c => assert(re.test(c), c));
  const h = harness();
  run(h);
  h.click('#sheetBody [data-back]');
  const warn = body(h).querySelector('[data-warn]');
  assert(warn && warn.hidden);
  h.input('#ff2', 'не открывать ленту');
  assert.equal(warn.hidden, false);
  h.input('#ff2', 'положу телефон экраном вниз');
  assert.equal(warn.hidden, true);
});

test('going back refreshes an untouched phrase but keeps an edited one', () => {
  const h = harness();
  run(h);
  h.click('#sheetBody [data-back]');
  chip(h, 'Положу телефон экраном вниз'); next(h);
  assert.match(body(h).querySelector('#ff3').value, /я положу телефон экраном вниз$/);
  h.input('#ff3', 'Своя фраза');
  h.click('#sheetBody [data-back]');
  chip(h, 'Поставлю таймер на 5 минут'); next(h);
  assert.equal(body(h).querySelector('#ff3').value, 'Своя фраза');
});

test('the rehearsal shows the moment, the signal and the action on a card without a timer, buttons are small promises', () => {
  const h = harness();
  run(h);
  const btn = () => body(h).querySelector('[data-next]').textContent.trim();
  const cardText = () => body(h).querySelector('.kind-card').textContent;
  assert.equal(body(h).querySelector('h2').textContent, 'Соберём новый сценарий');
  assert.equal(btn(), 'Новый сценарий готов');
  next(h);
  assert.match(body(h).querySelector('h2').textContent, /Представь момент/);
  assert.equal(cardText(), 'Сел за сложный абзац, стало скучно');
  assert.match(body(h).querySelector('.sh-lead').textContent, /Представь, где ты и что вокруг/);
  assert(!body(h).querySelector('[data-pause]'));
  assert.equal(btn(), 'Представляю');
  next(h);
  assert.match(cardText(), /^Я замечаю этот сигнал\. Когда сел за сложный абзац, стало скучно, я сделаю три медленных вдоха$/);
  assert.doesNotMatch(cardText(), /[«»]|Скажи/);
  assert.match(body(h).querySelector('.sh-lead').textContent, /про себя или вслух/);
  assert.equal(btn(), 'Я замечаю сигнал');
  next(h);
  assert.equal(cardText(), 'Я сделаю три медленных вдоха');
  assert.equal(body(h).querySelector('.sh-lead').textContent, 'Представь, что это происходит прямо сейчас.');
  assert.equal(btn(), 'В следующий раз я сделаю так');
  next(h);
  assert.match(body(h).textContent, /Твой новый сценарий/);
  assert.equal(raw(h, 'vdoh-ifthen').length, 1);
});

test('the replacement step puts the point in the title', () => {
  const h = harness();
  run(h);
  h.click('#sheetBody [data-back]');
  assert.equal(body(h).querySelector('h2').textContent, 'Выбери альтернативное действие, которое попробуешь выполнить');
});

test('saving keeps the newest phrase first without duplicates', () => {
  const h = harness({ storage: { 'vdoh-ifthen': JSON.stringify(['Old phrase', 'Когда A, я B']) } });
  h.startPractice('ifthen');
  card(h, 0);
  h.input('#ff1', 'A'); next(h); h.input('#ff2', 'B'); next(h);
  h.input('#ff3', 'Когда A, я B'); next(h); next(h); next(h); next(h);
  assert.deepEqual(raw(h, 'vdoh-ifthen'), ['Когда A, я B', 'Old phrase']);
});

test('at twenty phrases the oldest is replaced only after confirmation', async () => {
  const list = Array.from({ length: 20 }, (_, i) => 'Phrase ' + i);
  const h = harness({ storage: { 'vdoh-ifthen': JSON.stringify(list) } });
  run(h);
  next(h); next(h); next(h); next(h);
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
  assert.equal(fs.existsSync(__dirname + '/../../img/og/repeticiya-reakcii.png'), true);
  assert.equal(fs.existsSync(__dirname + '/../../p/repeticiya-reakcii/index.html'), true);
});
