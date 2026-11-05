const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const q = (h, sel) => h.document.querySelector('#sheetBody ' + sel);
const set = (h, sel, v) => h.input('#sheetBody ' + sel, String(v));

const palms = h => { for (let i = 0; i < 3; i++) h.click('#sheetBody [data-next]'); };

function toReading(h, before, text = 'Critic') {
  h.startPractice('voice');
  h.input('#criticField', text);
  if (before === null) h.click('#sheetBody [data-skip]');
  else { set(h, '.sl-in', before); h.click('#sheetBody [data-next]'); }
  palms(h);
  h.input('#friendField', 'Support'); h.click('#sheetBody [data-next]');
  h.timed();
}

test('slider is a native range 0-10 with name, empty state and hint only before the first choice', () => {
  const h = harness(); h.startPractice('voice');
  const input = q(h, '.sl-in');
  assert.equal(input.getAttribute('type'), 'range'); assert.equal(input.getAttribute('min'), '0'); assert.equal(input.getAttribute('max'), '10'); assert.equal(input.getAttribute('step'), '1');
  assert.match(input.getAttribute('aria-label'), /Насколько сильны сейчас тревога или напряжение/);
  assert.equal(input.getAttribute('aria-valuetext'), 'не выбрано');
  assert.equal(q(h, '.sl-num').textContent, '—');
  assert.equal(q(h, '.sl-hint').hidden, false);
  assert.equal(q(h, '.s10'), null);
  set(h, '.sl-in', 7);
  assert.equal(q(h, '.sl-num').textContent, '7'); assert.equal(q(h, '.sl-of').textContent, '/10');
  assert.equal(q(h, '.sl-hint').hidden, true);
  assert.equal(input.getAttribute('aria-valuetext'), '7 из 10');
});

test('Next needs only the text; skip button is on the same screen and clears the rating', () => {
  const h = harness(); h.startPractice('voice');
  assert(q(h, '[data-next]').disabled); assert(q(h, '[data-skip]').disabled);
  h.input('#criticField', 'Critic');
  assert.equal(q(h, '[data-next]').disabled, false); assert.equal(q(h, '[data-skip]').textContent, 'Пропустить оценку');
  set(h, '.sl-in', 8); h.click('#sheetBody [data-skip]');
  palms(h);
  h.input('#friendField', 'Support'); h.click('#sheetBody [data-next]'); h.timed();
  assert.equal(q(h, '[data-after]'), null);
  assert.equal(q(h, '[data-diff]'), null);
});

test('without a before rating there is no after rating; save and done stay available', () => {
  const h = harness(); toReading(h, null);
  assert.equal(q(h, '.sl-in'), null);
  assert(q(h, '[data-save]')); assert(q(h, '[data-done]'));
});

test('result says the difference when it got better', () => {
  const h = harness(); toReading(h, 7);
  set(h, '[data-after] .sl-in', 4); h.timed();
  assert.equal(q(h, '[data-diff]').textContent, 'Было 7, стало 4. Разница есть, и она получилась благодаря тебе.');
});

test('result for the same or higher value', () => {
  const h = harness(); toReading(h, 5);
  set(h, '[data-after] .sl-in', 5); h.timed();
  assert.equal(q(h, '[data-diff]').textContent, 'Было 5, стало 5. Напряжение не выросло: иногда удержаться на месте — уже достаточно.');
  assert.match(q(h, '.rc-note').textContent, /Можно повторить или выбрать другую/);
  set(h, '[data-after] .sl-in', 8); h.timed();
  assert.match(q(h, '[data-diff]').textContent, /^Было 5, стало 8\. Так бывает/); assert.equal(q(h, '.rc-delta').textContent, '+3');
});

test('after rating can be skipped; the result is not shown', () => {
  const h = harness(); toReading(h, 6);
  h.click('#sheetBody [data-skip-after]');
  assert.equal(q(h, '[data-after]'), null);
  assert.equal(q(h, '[data-diff]'), null);
  assert(q(h, '[data-done]'));
});

test('returning to step 1 restores the rating and hides the hint', () => {
  const h = harness(); h.startPractice('voice');
  h.input('#criticField', 'Critic'); set(h, '.sl-in', 3); h.click('#sheetBody [data-next]');
  h.click('[data-practice-back]');
  assert.equal(q(h, '.sl-in').value, '3'); assert.equal(q(h, '.sl-num').textContent, '3');
  assert.equal(q(h, '.sl-hint').hidden, true);
});

test('ratings are not stored', () => {
  const h = harness(); toReading(h, 7);
  set(h, '[data-after] .sl-in', 3); h.timed(); h.click('#sheetBody [data-done]');
  for (const [k, v] of h.store) assert.equal(/Было|"before"|"after"/.test(String(v)), false, k);
});

test('touching the slider takes focus from the text field and does not return it', () => {
  const h = harness(); h.startPractice('voice');
  const field = h.document.querySelector('#criticField'), input = q(h, '.sl-in');
  h.input('#criticField', 'Critic'); field.focus();
  assert.equal(h.document.activeElement, field);
  input.dispatchEvent(new h.context.window.Event('pointerdown', { bubbles: true })); h.flush();
  assert.notEqual(h.document.activeElement, field);
  set(h, '.sl-in', 6);
  assert.notEqual(h.document.activeElement, field);
  assert.equal(h.document.activeElement, input);
});

test('hand-on-heart step: three phrases, back works, step 3 quotes the critic', () => {
  const h = harness(); h.startPractice('voice');
  h.input('#criticField', 'Critic'); h.click('#sheetBody [data-next]');
  assert.equal(q(h, '.kind-card p').textContent, 'Сейчас мне трудно.');
  h.click('#sheetBody [data-next]');
  assert.equal(q(h, '.kind-card p').textContent, 'Так бывает у всех.');
  h.click('#sheetBody [data-prev]');
  assert.equal(q(h, '.kind-card p').textContent, 'Сейчас мне трудно.');
  h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-next]');
  assert.equal(q(h, '[data-next]').textContent, 'К ответу другу');
  h.click('#sheetBody [data-next]');
  assert.equal(q(h, '.voice-quote').textContent, 'Critic');
});

test('"Не хочу писать" goes on without text, keeps the rating, no empty quote', () => {
  const h = harness(); h.startPractice('voice');
  set(h, '.sl-in', 6); h.click('#sheetBody [data-nowrite]');
  palms(h);
  assert.equal(q(h, '.voice-quote'), null);
  assert.match(q(h, '.sh-h').textContent, /чувствует то же/);
  h.input('#friendField', 'Support'); h.click('#sheetBody [data-next]'); h.timed();
  assert(q(h, '[data-after]'));
});

test('skipping the after rating removes its button; remaining actions share one group', () => {
  const h = harness(); toReading(h, 6);
  const actions = h.document.querySelectorAll('#sheetBody .sh-actions').length;
  assert.equal(actions, 1);
  h.click('#sheetBody [data-skip-after]');
  assert.equal(q(h, '[data-skip-after]'), null);
  assert(q(h, '[data-save]')); assert(q(h, '[data-done]'));
  const h2 = harness(); toReading(h2, null);
  assert.equal(q(h2, '[data-skip-after]'), null);
});
