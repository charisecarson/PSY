const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');
const counts = require('./helpers/counts.cjs');

test('test shelf retains filters, direct links and saved results after switching shelves', () => {
  const h = harness();
  h.store.set('vdoh-results', JSON.stringify({ anxiety: [{ v: 3, t: 1 }], needs: [{ v: 4, t: 1 }] }));
  assert.equal(h.document.querySelector('[data-shelf="start"]'), null);
  assert.equal(h.document.querySelector('section#tests'), null);
  assert.equal(h.document.querySelector('[data-shelf="all"]').getAttribute('aria-selected'), 'true');
  h.click('[data-shelf="tests"]');
  const count = attr => h.document.querySelectorAll('#testList [' + attr + ']').length;
  assert.equal(count('data-open'), 4);
  assert.equal(count('data-test'), 5);
  assert.equal(h.document.querySelectorAll('#testList .last').length, 2);
  assert.ok(h.document.querySelector('#testList a[href="/t/trevoga/"]'));
  h.click('[data-ttab="now"]');
  assert.equal(count('data-open'), 4);
  assert.equal(count('data-test'), 0);
  h.click('[data-ttab="weeks"]');
  assert.equal(count('data-open'), 0);
  assert.equal(count('data-test'), 5);
  h.click('[data-shelf="all"]');
  h.click('[data-shelf="tests"]');
  assert.equal(h.document.querySelector('[data-ttab="weeks"]').getAttribute('aria-pressed'), 'true');
  assert.equal(count('data-test'), 5);
  h.click('[data-ttab="all"]');
  assert.equal(count('data-open') + count('data-test'), 9);
});

test('all shelf has every visible practice once and follows favorite and hidden changes', () => {
  const h = harness();
  const cards = () => [...h.document.querySelectorAll('#shelfPanel [data-open]')].map(e => e.dataset.open);
  assert.equal(cards().length, 8);
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  assert.equal(cards().length, counts.withDrafts);
  assert.equal(new Set(cards()).size, counts.withDrafts);
  h.click('#shelfPanel [data-fav="exhale"]');
  assert.equal(cards().length, counts.withDrafts);
  h.context.appTest.openPractice('exhale');
  h.click('[data-hide]');
  assert.equal(cards().length, counts.withDrafts - 1);
  assert.equal(cards().includes('exhale'), false);
  h.click('#hiddenList [data-unhide="exhale"]');
  assert.equal(cards().length, counts.withDrafts);
});

test('bedtime shelf contains only the eight approved practices in order, with working favorite and hide actions', () => {
  const h = harness();
  const approved = ['exhale', 'dump', 'cocoon', 'shuffle', 'evening', 'relax', 'heavy', 'pmr'].sort((a, b) => h.context.appTest.practices.find(p => p.id === a).priority - h.context.appTest.practices.find(p => p.id === b).priority);
  const cards = () => [...h.document.querySelectorAll('#shelfPanel [data-open]')].map(e => e.dataset.open);
  h.click('[data-shelf="sleep"]');
  assert.deepEqual(cards(), approved);
  assert.equal(h.document.querySelector('#tab-sleep i').textContent, '8');
  for (const id of approved) assert.match(h.document.querySelector(`#shelfPanel [data-open="${id}"]`).getAttribute('href'), /^\/p\/.+\/$/);
  h.click('#shelfPanel [data-fav="dump"]');
  assert.deepEqual(cards(), approved);
  assert.equal(h.document.querySelector('#shelfPanel [data-fav="dump"]').getAttribute('aria-pressed'), 'true');
  h.context.appTest.openPractice('exhale');
  h.click('[data-hide]');
  assert.deepEqual(cards(), approved.filter(id => id !== 'exhale'));
  assert.equal(h.document.querySelector('#tab-sleep i').textContent, '7');
  h.click('#hiddenList [data-unhide="exhale"]');
  assert.deepEqual(cards(), approved);
});

test('bedtime shelf respects saved hidden practices after refresh, including an empty shelf', () => {
  const initial = harness();
  const approved = ['exhale', 'dump', 'cocoon', 'shuffle', 'evening', 'relax', 'heavy', 'pmr'].sort((a, b) => initial.context.appTest.practices.find(p => p.id === a).priority - initial.context.appTest.practices.find(p => p.id === b).priority);
  for (const hidden of [['dump'], approved]) {
    const h = harness({ storage: { 'vdoh-hidden': JSON.stringify(hidden) } });
    h.click('[data-shelf="sleep"]');
    const cards = [...h.document.querySelectorAll('#shelfPanel [data-open]')].map(e => e.dataset.open);
    assert.deepEqual(cards, approved.filter(id => !hidden.includes(id)));
    assert.equal(h.document.querySelector('#tab-sleep').getAttribute('aria-selected'), 'true');
    assert.equal(h.errors.length, 0);
  }
});


