const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const now = Date.now();
const storage = {
  'vdoh-voice': JSON.stringify(['Phrase']), 'vdoh-ifthen': JSON.stringify(['If-then']), 'vdoh-letters': JSON.stringify([{ to: 'Mom', text: 'Text', t: now }]),
  'vdoh-bodymaps': JSON.stringify([{ t: now, m: { head: 'heavy' } }]), 'vdoh-values': JSON.stringify([{ t: now, v: [1, 2, 3, 4, 5], sphere: 'Health', step: 'Walk' }]),
  'vdoh-dumps': JSON.stringify([{ t: now, o: 0, items: [{ n: 0, t: 'Task', q: 'do', u: 'today', i: 'high', a: 'ways' }] }]), 'vdoh-good': JSON.stringify([{ t: now, items: ['Coffee'] }]),
  'vdoh-thoughts': JSON.stringify([{ t: now, th: 'Thought' }]), 'vdoh-support': JSON.stringify({ t: now, people: ['Anna'], places: [], acts: [], things: [] }),
  'vdoh-plan': JSON.stringify({ t: now, items: [{ t: 'Walk', done: false }], mood: 4 }), 'vdoh-plan-hard': JSON.stringify({ t: now, signs: ['Sign'], self: [], people: [], pros: [], safe: [], why: '' }),
  'vdoh-future': JSON.stringify([{ t: now, at: now + 864e5, text: 'Sealed' }]), 'vdoh-evenings': JSON.stringify([{ t: now, done: ['Done'] }]),
  'vdoh-deferred': JSON.stringify([{ what: 'Jacket', sum: 3000, until: now + 3600e3 }]), 'vdoh-fund': '1500', 'vdoh-plants': '3', 'vdoh-contacts': '2',
  'vdoh-drawings': JSON.stringify([{ t: now, img: 'data:image/png;base64,AA==' }])
};

test('every practice with saved material shows a single link to “Моё” on its cover', () => {
  for (const id of ['voice', 'ifthen', 'letter', 'scan', 'values', 'dump', 'good3', 'thought', 'support', 'pleasant', 'plan', 'future', 'evening', 'wave', 'focus', 'contact', 'draw']) {
    const h = harness({ storage });
    h.context.appTest.openPractice(id); h.flush();
    const cover = h.document.querySelector('#sheetBody .cover-card');
    assert.equal(cover.querySelectorAll('[data-view-saved]').length, 1, id);
    assert.equal(cover.querySelectorAll('.saved').length, 1, id);
  }
});

test('practices without saved material show no saved block, and empty storage hides it everywhere', () => {
  const h = harness({ storage });
  h.context.appTest.openPractice('exhale'); h.flush();
  assert.equal(h.document.querySelector('#sheetBody .cover-card .saved'), null);
  const empty = harness();
  for (const id of ['voice', 'letter', 'good3', 'plan', 'future', 'evening', 'wave']) {
    empty.context.appTest.openPractice(id); empty.flush();
    assert.equal(empty.document.querySelector('#sheetBody .cover-card .saved'), null, id);
  }
});
