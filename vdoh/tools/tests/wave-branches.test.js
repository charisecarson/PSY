const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const q = (h, sel) => h.document.querySelector('#sheetBody ' + sel);

function begin(h, what) {
  h.startPractice('wave');
  h.click(`#sheetBody [data-w="${what}"]`); h.input('#sheetBody .sl-in', '7');
  return q(h, '[data-next]').textContent;
}
function answer(h, picks) { picks.forEach((o, i) => h.click(`#sheetBody [data-q="q${i + 1}"][data-o="${o}"]`)); }
function finish(h) { h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-end]'); h.input('#sheetBody .sl-in', '3'); h.click('#sheetBody [data-log]'); }

test('start button names the next step: analysis for four desires, observation for Other', () => {
  const h = harness();
  assert.equal(begin(h, 0), 'Разобраться в желании');
  h.click('#sheetBody [data-w="1"]'); assert.equal(q(h, '[data-next]').textContent, 'Разобраться в желании');
  h.click('#sheetBody [data-w="2"]'); assert.equal(q(h, '[data-next]').textContent, 'Разобраться в желании');
  h.click('#sheetBody [data-w="3"]'); assert.equal(q(h, '[data-next]').textContent, 'Разобраться в порыве');
  h.click('#sheetBody [data-w="4"]'); assert.equal(q(h, '[data-next]').textContent, 'Наблюдать 10 минут');
  h.click('#sheetBody [data-next]'); assert(q(h, '.wave-time'));
});

test('eating branch: own questions, hunger and emotion verdicts, no deferral, recommendations only for emotion', () => {
  const h = harness();
  begin(h, 1); assert.equal(q(h, '[data-item]').hidden, false); assert.match(q(h, '[data-item-label]').textContent, /съесть/);
  h.click('#sheetBody [data-next]');
  assert.match(q(h, 'h2').textContent, /о еде/); assert.equal(q(h, '#sumField'), null);
  answer(h, [2, 0, 3]); finish(h);
  assert.match(q(h, '.kind-card').textContent, /настоящий голод/); assert.equal(q(h, '[data-defer]'), null); assert.equal(q(h, '[data-rec]'), null);
  assert.match(q(h, '.wave-answers').textContent, /Больше пяти часов назад/);

  const e = harness(); begin(e, 1); e.click('#sheetBody [data-next]'); answer(e, [0, 1, 0]); finish(e);
  assert.match(q(e, '.kind-card').textContent, /способ справиться с чувством/); assert(q(e, '[data-rec="wheel"]')); assert(q(e, '[data-rec="voice"]'));
});

test('smoking or drinking branch: reworded expectation question, wave verdict, help note and button', () => {
  const h = harness(); begin(h, 2); h.click('#sheetBody [data-next]');
  assert.match(h.document.querySelector('#sheetBody').textContent, /Чего ожидаешь от курения или алкоголя\?/);
  answer(h, [0, 0, 1]); finish(h);
  const text = q(h, '.kind-card').textContent;
  assert.match(text, /Желание — это волна/); assert.match(text, /напряжение/); assert.match(text, /на половине пути/);
  assert(q(h, '[data-rec="sigh"]')); assert.match(q(h, '.sh-note').textContent, /специалисту/); assert(q(h, '[data-help]'));
  assert.equal(q(h, '[data-defer]'), null);
});

test('lashing-out branch: reworded consequence question, verdicts and help', () => {
  const h = harness(); begin(h, 3); h.click('#sheetBody [data-next]');
  assert.match(h.document.querySelector('#sheetBody').textContent, /Что будет, если позволишь себе сорваться\?/);
  answer(h, [0, 0, 1]); finish(h);
  assert.match(q(h, '.kind-card').textContent, /чем это обычно заканчивается/); assert(q(h, '[data-rec="timeout"]')); assert(q(h, '[data-help]'));
  assert.match(q(h, '.sh-note').textContent, /страшно за себя или другого человека/);
});

test('changing the choice clears answers from the other branch', () => {
  const h = harness(); begin(h, 0); h.click('#sheetBody [data-next]'); answer(h, [0, 0, 0]);
  h.click('[data-practice-back]'); h.click('#sheetBody [data-w="1"]'); h.click('#sheetBody [data-next]');
  assert.equal(q(h, '[data-next]').disabled, true);
  assert.equal(h.document.querySelectorAll('#sheetBody [aria-pressed="true"]').length, 0);
});

test('graph reference curve starts high and ends near the middle', () => {
  const h = harness(); h.startPractice('wave');
  h.click('#sheetBody [data-w="4"]'); h.click('#sheetBody [data-skip]'); h.frame(); h.frame(); h.jump(2000); h.frame();
  const d = h.document.querySelector('#sheetBody .wg-ideal').getAttribute('d');
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number), y0 = nums[1], yEnd = nums[nums.length - 1];
  assert(y0 < 80, 'starts high'); assert(yEnd > 80 && yEnd < 120, 'ends near the middle');
  assert.equal(h.errors.length, 0, h.errors.join());
});
