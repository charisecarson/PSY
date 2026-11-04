const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const harness = require('./helpers/app-dom.cjs');
const counts = require('./helpers/counts.cjs');

const load = drafts => {
  const ctx = { SHOW_DRAFTS: drafts }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/../../js/data.js', 'utf8') + ';this.f=matchesSearch;this.P=PRACTICES;this.W=SEARCH_WORDS;', ctx);
  return ctx;
};
const ids = (ctx, q) => Array.from(ctx.P.filter(p => ctx.f(p, q)).map(p => p.id));

test('words from titles, descriptions and the synonym list find the right practices', () => {
  const c = load(false);
  for (const id of ['sigh', 'ground']) assert(ids(c, 'тревога').includes(id), id);
  assert(ids(c, 'беспокойство').includes('dump'));
  assert(ids(c, 'не могу уснуть').includes('relax'));
  assert(ids(c, 'злюсь').includes('timeout'));
  assert(ids(c, 'одиноко').includes('contact'));
  assert(ids(c, 'длинный выдох').includes('exhale'));
  assert(ids(c, 'разобрать дела').includes('order'));
});

test('endings, letter case and “ё” do not matter', () => {
  const c = load(false);
  assert(ids(c, 'ТРЕВОГЕ').includes('sigh'));
  assert(ids(c, 'слезы').includes('butterfly'));
  assert(ids(c, 'слёзы').includes('butterfly'));
  assert(ids(c, 'трев').includes('sigh'));
});

test('an empty or one-letter query matches everything and nonsense matches nothing', () => {
  const c = load(false);
  assert.equal(ids(c, '').length, c.P.length);
  assert.equal(ids(c, ' а ').length, c.P.length);
  assert.deepEqual(ids(c, 'фывапролдж'), []);
});

test('all words of the query must be found, in any order', () => {
  const c = load(false);
  assert(ids(c, 'выдох длинный').includes('exhale'));
  assert.deepEqual(ids(c, 'длинный фывапролдж'), []);
});

test('every practice has search words and the exercise is not searchable on the published site', () => {
  const c = load(true);
  for (const p of c.P) assert(c.W[p.id], p.id);
  assert(!ids(load(false), 'зарядка').includes('move10'));
});

test('the picker window has a search field that narrows the count together with other conditions', () => {
  const h = harness({ drafts: false });
  h.click('#pickerBtn');
  const field = h.document.querySelector('#pickText');
  assert(field);
  assert.equal(h.document.querySelector('[data-show]').textContent, `Показать ${counts.published}`);
  h.input('#pickText', 'тревога');
  const withText = +h.document.querySelector('[data-show]').textContent.replace(/\D/g, '');
  assert(withText > 3 && withText < counts.published);
  h.click('[data-t="2"]');
  const narrower = +h.document.querySelector('[data-show]').textContent.replace(/\D/g, '');
  assert(narrower < withText);
  h.input('#pickText', 'фывапролдж');
  assert.equal(h.document.querySelector('[data-show]').textContent, 'Ничего не нашлось');
  assert(h.document.querySelector('[data-show]').disabled);
});

test('Enter shows the result, the heading names the query and “show all” resets the text', () => {
  const h = harness({ drafts: false });
  h.click('#pickerBtn');
  h.input('#pickText', 'сон');
  const field = h.document.querySelector('#pickText');
  const e = new h.document.defaultView.Event('keydown', { bubbles: true }); e.key = 'Enter';
  field.dispatchEvent(e); h.flush(); h.timed();
  const head = h.document.querySelector('#pickResult .res-head').textContent;
  assert.match(head, /по запросу «сон»/);
  h.click('#pickResult [data-pick-reset]');
  h.click('#pickerBtn');
  assert.equal(h.document.querySelector('#pickText').value, '');
});

test('the query is not stored anywhere', () => {
  const h = harness({ drafts: false });
  h.click('#pickerBtn');
  h.input('#pickText', 'секретный запрос');
  assert.deepEqual([...h.store.entries()].filter(([, v]) => v.includes('секретный')), []);
});
