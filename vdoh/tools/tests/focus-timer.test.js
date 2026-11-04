const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const time = h => body(h).querySelector('[data-time]').textContent;
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
function run(h) {
  h.startPractice('focus');
  h.click('#sheetBody [data-go]');
  h.frame();
}

test('time spent away from the screen still counts: a long gap moves the timer by the real time', () => {
  const h = harness();
  run(h);
  h.frame();
  h.jump(10 * 60 * 1000); h.frame();
  assert.match(time(h), /^1[45]:/);
  assert.equal(raw(h, 'vdoh-plants'), null);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('a gap longer than the work part grows the plant and continues into the rest', () => {
  const h = harness();
  run(h);
  h.jump(27 * 60 * 1000); h.frame();
  assert.equal(raw(h, 'vdoh-plants'), 1);
  assert.match(body(h).textContent, /Отдых/);
  assert.match(time(h), /^[0-4]:/);
  h.frame();
  assert.equal(raw(h, 'vdoh-plants'), 1);
});

test('a gap covering the work part and the rest finishes the session once', () => {
  const h = harness();
  run(h);
  h.jump(40 * 60 * 1000); h.frame();
  assert.match(body(h).textContent, /Готово/);
  assert.equal(raw(h, 'vdoh-plants'), 1);
});

test('pause does not count the time spent on pause', () => {
  const h = harness();
  run(h);
  h.frame();
  h.click('#sheetBody [data-pause]');
  h.jump(10 * 60 * 1000); h.frame();
  h.click('#sheetBody [data-pause]'); h.frame();
  assert.match(time(h), /^2[45]:/);
});
