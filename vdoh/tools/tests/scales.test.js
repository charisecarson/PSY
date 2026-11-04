const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const q = (h, sel) => h.document.querySelector('#sheetBody ' + sel);

test('flow scale step: slider needs Next, does not advance by itself, keeps value on Back', () => {
  const h = harness(); h.startPractice('thought');
  h.input('#ff0', 'Situation'); h.click('#sheetBody [data-next]');
  h.input('#ff1', 'Thought'); h.click('#sheetBody [data-next]');
  h.input('#ff2', 'Fear'); h.click('#sheetBody [data-next]');
  assert(q(h, '.sl-in')); assert(q(h, '[data-next]').disabled);
  h.input('#sheetBody .sl-in', '6'); h.timed();
  assert(q(h, '.sl-in')); assert.equal(q(h, '[data-next]').disabled, false);
  assert.equal(q(h, '.sl-num').textContent, '6');
  h.click('#sheetBody [data-next]'); assert.equal(q(h, '.sl-in'), null);
  h.click('#sheetBody [data-back]');
  assert.equal(q(h, '.sl-num').textContent, '6'); assert.equal(q(h, '[data-next]').disabled, false);
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('values compass: each sphere needs Next; value is kept when returning', () => {
  const h = harness(); h.startPractice('values');
  for (let k = 0; k < 8 && !q(h, '[data-prev]') ; k++) { if (!q(h, '.sl-in')) h.click('#sheetBody [data-next]'); }
  assert(q(h, '.sl-in')); assert(q(h, '[data-next]').disabled);
  h.input('#sheetBody .sl-in', '3'); h.timed();
  assert(q(h, '.sl-in'), 'no auto-advance'); assert.match(q(h, '.sl-of').textContent, /\/10/);
  assert.match(q(h, '.q-period').textContent, /Сфера 1 из/);
  h.click('#sheetBody [data-next]');
  assert.match(q(h, '.q-period').textContent, /Сфера 2 из/);
  assert(q(h, '[data-next]').disabled);
  h.click('#sheetBody [data-prev]');
  assert.equal(q(h, '.sl-num').textContent, '3'); assert.equal(q(h, '[data-next]').disabled, false);
});

test('wave: ratings are separate and optional; a mark can be added any time and draws on the graph', () => {
  const h = harness(); h.startPractice('wave');
  h.click('#sheetBody [data-w="4"]');
  assert(q(h, '[data-next]').disabled); assert.equal(q(h, '[data-skip]').disabled, false);
  h.input('#sheetBody .sl-in', '8'); assert.equal(q(h, '[data-next]').disabled, false);
  h.click('#sheetBody [data-next]');
  assert.equal(q(h, '[data-check]').hidden, true);
  for (let i = 0; i < 400; i++) h.frame();
  assert.equal(q(h, '[data-check]').hidden, true, 'no forced check');
  h.click('#sheetBody [data-mark]');
  assert.equal(q(h, '[data-check]').hidden, false); assert.equal(q(h, '[data-log]').disabled, true); assert.equal(q(h, '.sl-num').textContent, '—');
  h.input('#sheetBody [data-check] .sl-in', '5'); h.click('#sheetBody [data-log]');
  assert.equal(q(h, '[data-check]').hidden, true);
  for (let i = 0; i < 40; i++) h.frame();
  assert.equal(h.document.querySelectorAll('#sheetBody .wg-dot').length, 2);
  h.click('#sheetBody [data-end]');
  assert.match(q(h, 'h2').textContent, /Волна спала/);
  h.input('#sheetBody .sl-in', '2'); h.click('#sheetBody [data-log]');
  assert.match(q(h, '.kind-card').textContent, /Было 8, стало 2/);
  assert.equal(h.document.querySelectorAll('#sheetBody .wg-dot').length, 3);
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('wave: skipping the ratings still completes; time runs by the clock and ends with the final rating', () => {
  const h = harness(); h.startPractice('wave');
  h.click('#sheetBody [data-w="4"]'); h.click('#sheetBody [data-skip]');
  assert.equal(q(h, '.wave-time').textContent, '10:00');
  h.frame(); h.jump(11 * 60 * 1000); h.frame();
  assert.match(q(h, 'h2').textContent, /Десять минут прошли/);
  h.click('#sheetBody [data-skip]');
  assert.match(q(h, 'h2').textContent, /Волна позади/); assert.equal(q(h, '[data-defer]'), null);
  h.click('#sheetBody [data-done]');
  assert.equal(h.errors.length, 0, h.errors.join());
});
