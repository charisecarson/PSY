const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const hero = h => h.document.querySelector('#heroPlayer');

test('default is the human in the hero circle; switch is a round icon button with a hidden accessible name', () => {
  const h = harness();
  assert(hero(h).querySelector('[data-char-host] .bp-ch:not(.bp-cat)'));
  const b = hero(h).querySelector('[data-char]');
  assert.equal(b.textContent.trim(), ''); assert.equal(b.getAttribute('aria-label'), 'Показать кота');
  assert(b.querySelector('.ring')); assert(b.querySelector('.ch-ico svg'));
  assert.equal(b.hasAttribute('title'), false);
});

test('switching shows the cat, remembers the choice and swaps the icon and name', () => {
  const h = harness();
  h.click('#heroPlayer [data-char]');
  assert(hero(h).querySelector('[data-char-host] .bp-cat'));
  assert.equal(h.store.get('vdoh-char'), 'cat');
  assert.equal(hero(h).querySelector('[data-char]').getAttribute('aria-label'), 'Показать человека');
  h.click('#heroPlayer [data-char]');
  assert(hero(h).querySelector('[data-char-host] .bp-ch:not(.bp-cat)')); assert.equal(h.store.get('vdoh-char'), 'girl');
  const again = harness({ storage: { 'vdoh-char': 'cat' } });
  assert(hero(again).querySelector('[data-char-host] .bp-cat'));
  const bad = harness({ storage: { 'vdoh-char': 'dog' } });
  assert(hero(bad).querySelector('[data-char-host] .bp-ch:not(.bp-cat)'));
});

test('cat starts with open eyes and closes them after a moment; breathing moves body and head like the human', () => {
  const h = harness({ storage: { 'vdoh-char': 'cat' } });
  const cat = hero(h).querySelector('.bp-cat');
  assert.equal(cat.classList.contains('sleepy'), false);
  assert(cat.querySelector('.cat-eyes')); assert(cat.querySelector('.cat-shut'));
  h.timed(); assert.equal(cat.classList.contains('sleepy'), true);
  for (let i = 0; i < 200; i++) h.frame();
  assert(cat.querySelector('.ch-body').getAttribute('transform')); assert(cat.querySelector('.ch-head').getAttribute('transform'));
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('switch is hidden for views other than the circle', () => {
  const h = harness({ storage: { 'vdoh-viz': 'wave' } });
  assert.equal(hero(h).querySelector('[data-char]').hidden, true);
});

test('practice players use the same character and switching in one updates the other', () => {
  const h = harness({ storage: { 'vdoh-char': 'cat' } });
  h.startPractice('exhale');
  const sheet = () => h.document.querySelector('#sheetBody [data-char-host]');
  assert(sheet().querySelector('.bp-cat'));
  h.click('#sheetBody [data-char]');
  assert(sheet().querySelector('.bp-ch:not(.bp-cat)')); assert.equal(h.store.get('vdoh-char'), 'girl');
  assert(hero(h).querySelector('[data-char-host] .bp-ch:not(.bp-cat)'));
});
