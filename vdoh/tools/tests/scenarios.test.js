const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const q = (h, sel) => h.document.querySelector('#sheetBody ' + sel);
const open = h => { h.context.appTest.openPractice('scen', { start: true }); h.flush(); };
const heading = h => q(h, '.sh-h')?.textContent;
const on = h => [...h.document.querySelectorAll('#sheetBody .fork path.on, #sheetBody .fork circle.on')].length;
const lit = h => [...h.document.querySelectorAll('#sheetBody .fork text.on')].map(t => t.textContent);
const label = h => q(h, '.q-period')?.textContent;
const write = (h, text) => { h.input('#sheetBody textarea.field', text); h.click('#sheetBody [data-next]'); };
const rate = (h, v) => { h.input('#sheetBody .sl-in', String(v)); h.click('#sheetBody [data-next]'); };
const pick = (h, n) => { h.click(`#sheetBody [data-o="${n}"]`); h.timed(); h.flush(); };

function toPick(h) {
  open(h);
  write(h, 'Разговор с начальником');
  write(h, 'Я растеряюсь'); write(h, 'Не подготовлюсь'); rate(h, 6);
  write(h, 'Подруга');
  write(h, 'Всё пройдёт хорошо'); h.click('#sheetBody [data-skip]'); rate(h, 3);
}

test('the first question asks what is worrying and shows the whole fork', () => {
  const h = harness(); open(h);
  assert.equal(heading(h), 'Что тебя тревожит?');
  assert.equal(label(h), 'Шаг 1 из 5');
  assert.deepEqual(lit(h), ['худший', 'средний', 'лучший']);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the header lights the branch of the current step and no branch on the choice step', () => {
  const h = harness(); open(h);
  write(h, 'Разговор с начальником');
  assert.equal(heading(h), 'Что будет в худшем случае?');
  assert.equal(label(h), 'Шаг 2 из 5');
  assert.deepEqual(lit(h), ['худший']);
  assert.match(q(h, '.thought-quote').textContent, /Разговор с начальником/);
  assert.equal(q(h, '.thought-quote').dataset.label, 'твоя тревога:');
  assert.equal(q(h, 'textarea').placeholder, '');
  write(h, 'Я растеряюсь');
  assert.equal(heading(h), 'Что может привести к худшему результату?');
  write(h, 'Не подготовлюсь');
  assert.equal(heading(h), 'Насколько вероятным тебе кажется худший результат?');
  assert.equal(q(h, '[data-next]').disabled, true);
  rate(h, 6);
  assert.equal(heading(h), 'Кто или что мне поможет, если будет всё плохо?');
  assert.equal(label(h), 'Шаг 3 из 5');
  assert.deepEqual(lit(h), []);
  assert.equal(on(h), 1);
  write(h, 'Подруга');
  assert.equal(heading(h), 'Что будет в лучшем случае?');
  assert.equal(label(h), 'Шаг 4 из 5');
  assert.deepEqual(lit(h), ['лучший']);
  write(h, 'Всё пройдёт хорошо'); h.click('#sheetBody [data-skip]'); rate(h, 3);
  assert.equal(heading(h), 'Какой сценарий кажется наиболее вероятным?');
  assert.equal(label(h), 'Шаг 5 из 5');
  assert.equal(on(h), 0);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('choosing the middle scenario asks for its description and probability', () => {
  const h = harness(); toPick(h);
  pick(h, 1);
  assert.equal(heading(h), 'Опиши средний вариант');
  assert.deepEqual(lit(h), ['средний']);
  write(h, 'Будет неловко, но терпимо');
  assert.equal(heading(h), 'Насколько вероятным тебе кажется средний результат?');
  rate(h, 7);
  assert.equal(heading(h), 'Что я могу сделать сейчас?');
  assert.deepEqual(lit(h), ['средний']);
  write(h, 'Подготовлю три фразы');
  assert.equal(heading(h), 'Три сценария');
  assert.deepEqual(lit(h), ['средний']);
  assert.equal(q(h, '.voice-quote').dataset.label, 'твоя тревога:');
  assert.equal(h.document.querySelectorAll('#sheetBody .sc-card').length, 5);
  assert.equal(q(h, '.sc-hero .sc-name').textContent, 'Средний исход');
  assert.match(q(h, '.sc-hero').textContent, /Будет неловко, но терпимо/);
  assert.equal(q(h, '.sc-hero .sc-meter').getAttribute('aria-label'), 'Вероятность 7 из 10');
  assert.equal(q(h, '.sc-hero .sc-seg i.f') && q(h, '.sc-hero').querySelectorAll('.sc-seg i.f').length, 7);
  const order = [...h.document.querySelectorAll('#sheetBody .sc-sec')].map(n => n.textContent);
  assert.deepEqual(order, ['Кажется наиболее вероятным', 'Что я могу сделать сейчас', 'Другие сценарии', 'Опоры, если будет всё плохо']);
  assert.deepEqual([...h.document.querySelectorAll('#sheetBody .sc-list .sc-name')].map(n => n.textContent), ['Худший исход', 'Лучший исход']);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('choosing the worst or best scenario skips the middle questions and lights that branch in the result', () => {
  for (const [n, name, text] of [[0, 'худший', 'Я растеряюсь'], [2, 'лучший', 'Всё пройдёт хорошо']]) {
    const h = harness(); toPick(h);
    pick(h, n);
    assert.equal(heading(h), 'Что я могу сделать сейчас?');
    h.click('#sheetBody [data-skip]');
    assert.equal(heading(h), 'Три сценария');
    assert.deepEqual(lit(h), [name]);
    assert.match(q(h, '.sc-hero').textContent, new RegExp(text));
    assert.equal(h.document.querySelectorAll('#sheetBody .sc-list .sc-card').length, 1);
    assert.equal(q(h, '.sc-hero .sc-name').textContent.toLowerCase(), name + ' исход');
    assert.equal(h.errors.length, 0, String(h.errors));
  }
});

test('the result escapes user text and omits skipped blocks', () => {
  const h = harness(); open(h);
  write(h, '<img src=x onerror=alert(1)>');
  write(h, 'худшее'); h.click('#sheetBody [data-skip]'); rate(h, 5);
  h.click('#sheetBody [data-skip]');
  write(h, 'лучшее'); h.click('#sheetBody [data-skip]'); rate(h, 5);
  pick(h, 0); h.click('#sheetBody [data-skip]');
  assert.equal(q(h, 'img'), null);
  assert.match(q(h, '.voice-quote').textContent, /<img src=x/);
  assert.equal(q(h, '.sc-sup'), null);
  assert.equal(q(h, '.sc-act'), null);
  assert.equal(h.errors.length, 0, String(h.errors));
});
