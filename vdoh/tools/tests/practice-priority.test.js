const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const counts = require('./helpers/counts.cjs');
const {parseHTML} = require('linkedom');

test('approved priorities put the same practices first in static and interactive catalogs', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  const {document} = parseHTML(html);
  const initial = [...document.querySelectorAll('#shelves [data-open]')].map(x => x.dataset.open);
  const h = harness({ drafts: false });
  const live = [...h.document.querySelectorAll('#shelves [data-open]')].map(x => x.dataset.open);
  assert.deepEqual(initial, live);
  const expected = Array.from(h.context.appTest.practices).sort((a, b) => a.priority - b.priority).slice(0, live.length).map(p => p.id);
  assert.deepEqual(live, expected);
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  const priorities = [...h.document.querySelectorAll('#shelves [data-open]')].map(x => h.context.appTest.practices.find(p => p.id === x.dataset.open).priority);
  assert.equal(priorities.length, counts.published);
  assert.ok(priorities.every((p, i) => !i || p >= priorities[i - 1]));
});

test('priority accepts zero, falls back to four and preserves ties without mutating the list', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/data.js'), 'utf8') + ';this.data={PRACTICES,sortPractices};', ctx);
  assert.equal(ctx.data.PRACTICES.length, counts.published);
  assert.ok(!ctx.data.PRACTICES.some(p => p.id === 'move10'));
  assert.ok(ctx.data.PRACTICES.every(p => Number.isInteger(p.priority) && p.priority >= 0 && p.priority <= 4));
  const list = [{ id: 'missing' }, { id: 'zero', priority: 0 }, { id: 'two', priority: 2 }, { id: 'four', priority: 4 }, { id: 'invalid', priority: -1 }, { id: 'string', priority: '0' }, { id: 'fraction', priority: 1.5 }, { id: 'large', priority: 5 }];
  const before = JSON.stringify(list);
  assert.deepEqual(Array.from(ctx.data.sortPractices(list), p => p.id), ['zero', 'two', 'missing', 'four', 'invalid', 'string', 'fraction', 'large']);
  assert.equal(JSON.stringify(list), before);
});

test('catalog sorts before truncation and keeps the original order at equal priority', () => {
  const h = harness();
  const practices = h.context.appTest.practices;
  const original = Array.from(practices, p => p.id);
  practices.forEach(p => { p.priority = 4; });
  practices.find(p => p.id === 'future').priority = 0;
  h.click('[data-shelf="body"]');
  h.click('[data-shelf="all"]');
  assert.equal(h.document.querySelector('#shelves [data-open]').dataset.open, 'future');
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  assert.deepEqual([...h.document.querySelectorAll('#shelves [data-open]')].map(x => x.dataset.open), ['future', ...original.filter(id => id !== 'future')]);
  assert.deepEqual(Array.from(practices, p => p.id), original);
});

test('picker priority overrides old popularity and match weights while keeping eligibility', () => {
  const h = harness({ storage: { 'vdoh-hidden': '["sigh"]' } });
  h.context.appTest.practices.find(p => p.id === 'box').priority = 0;
  h.context.appTest.practices.find(p => p.id === 'future').priority = 0;
  h.context.appTest.applyPick({ feel: ['anxiety'], kinds: ['breath'], time: 5, quiet: true });
  const ids = [...h.document.querySelectorAll('#pickResult [data-open]')].map(x => x.dataset.open);
  assert.equal(ids[0], 'box');
  assert.ok(ids.includes('exhale'));
  assert.ok(!ids.includes('sigh'));
  assert.ok(!ids.includes('future'));
  assert.equal(h.errors.length, 0);
});

test('sleep and favourites use priority while tests keep their previous order', () => {
  const h = harness({ storage: { 'vdoh-fav': '["exhale","box"]' } });
  h.click('[data-shelf="tests"]');
  const testsBefore = [...h.document.querySelectorAll('#testList [data-test]')].map(x => x.dataset.test);
  h.context.appTest.practices.find(p => p.id === 'box').priority = 0;
  h.context.appTest.practices.find(p => p.id === 'evening').priority = 0;
  h.click('[data-shelf="fav"]');
  assert.equal(h.document.querySelector('#shelves [data-open]').dataset.open, 'box');
  h.click('[data-shelf="sleep"]');
  assert.equal(h.document.querySelector('#shelves [data-open]').dataset.open, 'evening');
  h.click('[data-shelf="tests"]');
  assert.deepEqual([...h.document.querySelectorAll('#testList [data-test]')].map(x => x.dataset.test), testsBefore);
  assert.equal(h.errors.length, 0);
});
