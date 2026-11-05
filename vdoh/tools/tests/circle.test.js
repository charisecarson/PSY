const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const pick = (h, z) => { body(h).querySelector(`[data-z="${z}"]`).click(); h.timed(); };
const sel = h => [...body(h).querySelectorAll('.opt.sel')].map(b => b.dataset.z);
const start = (h, text) => { h.startPractice('circle'); h.input('#cf', text); h.click('#sheetBody [data-next]'); h.flush(); };

test('going back keeps the previous choice and the list edit keeps already sorted items', () => {
  const h = harness(); start(h, 'A\nB\nC');
  pick(h, 'part'); pick(h, 'out');
  assert.match(body(h).textContent, /Забота 3 из 3/);
  body(h).querySelector('[data-back]').click(); h.flush();
  assert.deepEqual(sel(h), ['out']);
  body(h).querySelector('[data-back]').click(); h.flush();
  assert.deepEqual(sel(h), ['part']);
  body(h).querySelector('[data-back]').click(); h.flush();
  assert.equal(h.document.querySelector('#cf').value, 'A\nB\nC');
  h.input('#cf', 'A\nB\nC\nD'); h.click('#sheetBody [data-next]'); h.flush();
  assert.match(body(h).textContent, /Забота 3 из 4/);
  assert.deepEqual(sel(h), []);
});

test('final screen: titled, large numbered diagram, counts and colour-coded cards', () => {
  const h = harness(); start(h, 'A\nB\nC');
  pick(h, 'in'); pick(h, 'part'); pick(h, 'out'); h.flush();
  const b = body(h);
  assert.equal(b.querySelector('h2').textContent, 'Твой круг влияния');
  assert.equal(b.querySelectorAll('.cinf.big .ci-dot').length, 3);
  assert.deepEqual([...b.querySelectorAll('.ci-stat b')].map(x => x.textContent), ['1', '1', '1']);
  assert.equal(b.querySelectorAll('.ci-card').length, 3);
  assert.deepEqual([...b.querySelectorAll('.ci-list i')].map(x => x.textContent), ['1', '2', '3']);
  b.querySelector('[data-rel]').click();
  h.timed();
});

test('everything outside control shows the care note instead of empty cards', () => {
  const h = harness(); start(h, 'A');
  pick(h, 'out'); h.flush();
  assert.match(body(h).textContent, /почти всё сейчас вне твоих рук/);
  assert.equal(body(h).querySelectorAll('.ci-card').length, 2);
  assert.equal(body(h).querySelectorAll('.ci-card .ci-list').length, 1);
});
