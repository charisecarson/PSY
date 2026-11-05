const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const counts = h => Object.fromEntries([...h.document.querySelectorAll('#shelves .tab')].map(t => [t.dataset.shelf, +t.querySelector('i').textContent]));

test('shelf sizes after the shelf reassessment', () => {
  const h = harness(), c = counts(h), drafts = h.context.appTest.practices.filter(p => p.id === 'move10' && p.kind === 'body').length;
  for (const [k, n] of Object.entries({ sleep: 8, breath: 4, senses: 4, body: 7 + drafts, write: 5, steps: 8, self: 7, cbt: 10, dbt: 8, observe: 8 })) assert.equal(c[k], n, k);
});

test('a practice stands on its home shelf and on the added one, only once per shelf', () => {
  const h = harness(), shelf = key => { h.click(`#tab-${key}`); return [...h.document.querySelectorAll('#shelfPanel .pcard')].map(a => a.dataset.open); };
  for (const [id, keys] of Object.entries({ order: ['steps', 'cbt'], voice: ['self', 'cbt'], relax: ['breath', 'sleep'], wheel: ['observe', 'dbt'], ground: ['senses', 'dbt'] })) {
    for (const k of keys) { const ids = shelf(k); assert.equal(ids.filter(x => x === id).length, 1, `${id} on ${k}`); }
  }
  assert.equal(shelf('breath').includes('sigh'), true);
});

test('added shelves are real shelves and every practice keeps its home shelf', () => {
  const h = harness(), P = h.context.appTest.practices, keys = [...h.document.querySelectorAll('#shelves .tab')].map(x => x.dataset.shelf);
  for (const p of P) for (const k of p.shelves || []) { assert(keys.includes(k), `${p.id}: ${k}`); assert.notEqual(k, p.kind, p.id); }
});
