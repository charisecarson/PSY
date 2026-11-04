const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const until = (h, sel, max = 4000) => { for (let i = 0; i < max && !h.document.querySelector(sel); i++) h.frame(); return h.document.querySelector(sel); };

test('breath finale offers two more minutes, repeatedly, without duplicating the favourite', () => {
  const h = harness(); h.context.appTest.openPractice('sigh', { start: true }); h.flush();
  assert(until(h, '[data-extend]'), 'finale');
  assert.equal(h.document.querySelector('[data-extend]').textContent, 'Ещё две минуты');
  h.click('#sheetBody [data-fav]');
  h.click('[data-extend]');
  assert(h.document.querySelector('#sheetBody .bp'));
  assert.equal(h.document.querySelector('[data-extend]'), null);
  let frames = 0;
  while (!h.document.querySelector('[data-extend]') && frames < 4000) { h.frame(); frames++; }
  assert(frames > 2200 && frames < 2600, 'about 120 s, got ' + frames * 0.05);
  h.click('[data-extend]');
  assert(until(h, '[data-extend]'), 'second extension finale');
  assert.equal(h.document.querySelector('#sheetBody [data-fav]').disabled, true);
  assert.deepEqual(JSON.parse(h.store.get('vdoh-fav')), ['sigh']);
  assert.equal(h.errors.length, 0, h.errors);
});

test('Back from an extended run returns to the finale', () => {
  const h = harness(); h.context.appTest.openPractice('exhale', { start: true }); h.flush();
  assert(until(h, '[data-extend]'));
  h.click('[data-extend]'); h.frame();
  h.click('[data-practice-back]');
  assert(h.document.querySelector('[data-extend]'));
});

test('4-7-8 gives no extension and stays at four cycles', () => {
  const h = harness(); h.context.appTest.openPractice('relax', { start: true }); h.flush();
  assert(until(h, '[data-again]'), 'finale');
  assert.equal(h.document.querySelector('[data-extend]'), null);
});

test('non-breath practices have no extension button', () => {
  const h = harness(); h.context.appTest.openPractice('ground', { start: true }); h.flush();
  assert.equal(h.document.querySelector('[data-extend]'), null);
});

test('breath settings show the safety note only with the rhythm picker', () => {
  const h = harness();
  h.click('.bp [data-set]');
  const note = [...h.document.querySelectorAll('.pop-note')].find(n => /Дыши мягко/.test(n.textContent));
  assert(note);
  assert.match(note.textContent, /во время беременности лучше «Успокоиться»\./);
  assert(note.previousElementSibling.classList.contains('rhythms'));
  const p = harness(); p.context.appTest.openPractice('exhale', { start: true }); p.flush();
  p.click('#sheetBody [data-set]');
  assert(![...p.document.querySelectorAll('.pop-note')].some(n => /Дыши мягко/.test(n.textContent)));
});
