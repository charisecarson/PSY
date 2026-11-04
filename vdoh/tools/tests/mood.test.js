const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

test('mood recommendations wait for the button and retain the previous all-matching action', () => {
  const h = harness();
  h.context.appTest.openPractice('exhale');
  h.click('[data-hide]');
  h.context.appTest.closeSheet(null, true);
  h.context.appTest.setMood({ x: .1, y: .15 }, ['тревожно']);
  h.context.appTest.renderMoodOut();
  assert.equal(h.document.querySelectorAll('#moodOut [data-rec]').length, 0);
  assert.equal(h.document.querySelector('#pickResult').innerHTML, '');
  assert.equal(h.document.querySelector('#moodOut [data-all]').textContent, 'Показать подходящие практики');
  h.click('#moodOut [data-long]');
  assert.equal(h.document.querySelectorAll('#moodOut [data-rec]').length, 0);
  h.click('#moodOut [data-all]');
  assert.ok(h.document.querySelector('#pickResult [data-open]'));
  assert.equal(h.document.querySelector('#shelves').hidden, true);
  assert.equal(h.document.querySelector('#pickResult [data-open="exhale"]'), null);
  h.context.appTest.goTests();
  assert.equal(h.document.querySelector('#shelves').hidden, false);
  assert.equal(h.document.querySelector('#testList [data-test="anxiety"]').getAttribute('href'), '/t/trevoga/');
});
