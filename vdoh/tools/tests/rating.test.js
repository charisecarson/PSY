const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const IDS = ['exhale', 'box', 'sigh', 'relax', 'ground', 'ret', 'butterfly', 'pmr', 'heavy', 'cocoon'];
const q = (h, sel) => h.document.querySelector('#sheetBody ' + sel);

function open(h, id) { h.context.appTest.openPractice(id, { start: true, rating: true }); h.flush(); }

function finish(h, id) {
  for (let step = 0; step < (id === 'pmr' ? 12 : 120) && !q(h, '[data-again]'); step++) {
    const body = h.document.querySelector('#sheetBody');
    for (const field of body.querySelectorAll('input.field, textarea.field')) if (!field.closest('[hidden]') && !field.value) h.input(field, 'Test');
    const button = [...body.querySelectorAll('[data-finish], [data-next], [data-done], [data-ok], [data-mark], [data-go], .opt, [data-skip-step], [data-s]')].find(b => !b.disabled && !b.closest('[hidden]'));
    assert(button, id + ': no action at step ' + step);
    button.click(); h.flush(); h.timed(); h.frame();
  }
  for (let i = 0; i < 20000 && !q(h, '[data-again]'); i++) h.frame();
  assert(q(h, '[data-again]'), id + ': did not finish');
}

for (const id of IDS) {
  test(`${id}: rating screen first; skip starts the practice, no rating at the end`, () => {
    const h = harness(); open(h, id);
    assert(q(h, '.sl-in')); assert(q(h, '[data-begin]').disabled);
    assert.match(q(h, 'h2').textContent, /Насколько сильны сейчас тревога или напряжение\?/);
    assert.equal(q(h, '[data-skip]').textContent, 'Пропустить оценку');
    h.click('#sheetBody [data-skip]');
    assert.equal(q(h, '.sl-in'), null);
    finish(h, id);
    assert.equal(q(h, '[data-after]'), null);
    assert.equal(h.errors.length, 0, h.errors.join());
  });

  test(`${id}: with a before rating the final screen asks again and shows the difference`, () => {
    const h = harness(); open(h, id);
    h.input('#sheetBody .sl-in', '7'); assert.equal(q(h, '[data-begin]').disabled, false);
    h.click('#sheetBody [data-begin]');
    finish(h, id);
    assert(q(h, '[data-after] .sl-in'));
    assert.match(q(h, '[data-after] h3').textContent, /Насколько сильны теперь тревога или напряжение\?/);
    assert.equal(q(h, '[data-result]').hidden, true);
    h.input('#sheetBody [data-after] .sl-in', '4'); h.timed();
    assert.equal(q(h, '[data-diff]').textContent, 'Было 7, стало 4. Разница есть, и она получилась благодаря тебе.');
    assert.equal(q(h, '.rc-delta').textContent, '−3'); assert.equal(q(h, '.rc-title').textContent, 'Стало легче');
    assert.equal(q(h, '[data-result]').getAttribute('aria-live'), 'polite'); assert.equal(q(h, '.rc-sc').getAttribute('aria-hidden'), 'true');
    h.input('#sheetBody [data-after] .sl-in', '7'); h.timed();
    assert.equal(q(h, '[data-diff]').textContent, 'Было 7, стало 7. Напряжение не выросло: иногда удержаться на месте — уже достаточно.');
    assert.equal(q(h, '[data-result]').hidden, false); assert.equal(q(h, '[data-result]').dataset.k, 'same'); assert.equal(q(h, '.rc-delta').textContent, '0'); assert.equal(q(h, '.rc-title').textContent, 'Без перемен');
    h.input('#sheetBody [data-after] .sl-in', '9'); h.timed();
    assert.equal(q(h, '.rc-delta').textContent, '+2'); assert.equal(q(h, '.rc-title').textContent, 'Стало заметнее');
    assert.match(q(h, '[data-diff]').textContent, /^Было 7, стало 9\. Так бывает/);
    h.click('#sheetBody [data-skip-after]');
    assert.equal(q(h, '[data-after]'), null);
    assert.equal(h.errors.length, 0, h.errors.join());
  });
}

test('Again starts with an empty rating and nothing is stored', () => {
  const h = harness(); open(h, 'ret');
  h.input('#sheetBody .sl-in', '6'); h.click('#sheetBody [data-begin]'); finish(h, 'ret');
  h.input('#sheetBody [data-after] .sl-in', '2'); h.timed();
  h.click('#sheetBody [data-again]');
  assert.equal(q(h, '.sl-num').textContent, '—'); assert(q(h, '[data-begin]').disabled);
  for (const [k, v] of h.store) assert.equal(/Было|"before"|"after"/.test(String(v)), false, k);
});

test('practices outside the list start immediately without a rating screen', () => {
  const h = harness(); h.context.appTest.openPractice('voice', { start: true, rating: true }); h.flush();
  assert.equal(q(h, '[data-begin]'), null); assert(q(h, '#criticField'));
});
