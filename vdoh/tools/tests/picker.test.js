const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const counts = require('./helpers/counts.cjs');

test('picker groups keep every original option once, with optional labels and button selection', () => {
  const h = harness();
  h.click('#pickerBtn');
  const pop = h.document.querySelector('#pop');
  assert.ok(pop.classList.contains('picker'));
  assert.equal(pop.querySelector('[data-pop-close]').parentElement, pop);
  assert.equal(pop.querySelector('.pop-head').parentElement, pop.querySelector('.picker-scroll'));
  assert.equal(pop.querySelector('.picker-time .pop-label').textContent, 'Сколько есть времени');
  assert.equal(pop.querySelectorAll('[data-g="feel"]').length, 17);
  assert.equal(pop.querySelectorAll('[data-g="want"]').length, 9);
  assert.equal(pop.querySelectorAll('[data-g="kinds"]').length, 9);
  for (const grp of ['feel', 'want', 'kinds']) {
    const options = [...pop.querySelectorAll(`[data-g="${grp}"]`)];
    assert.equal(new Set(options.map(x => x.dataset.k)).size, options.length);
    assert.ok(options.every(x => x.tagName === 'BUTTON'));
    assert.equal(pop.querySelector(`[data-picker-selected="${grp}"]`).hidden, true);
  }
  assert.equal(pop.querySelector('.picker-hint').textContent, 'Можно выбрать несколько вариантов.');
  assert.equal(pop.querySelector('#picker-kinds-panel .picker-note').textContent, 'Если нет предпочтений, можно ничего не выбирать');
  assert.equal(pop.querySelectorAll('.picker-group').length, 9);
  assert.equal(pop.querySelector('[data-show]').textContent, `Показать ${counts.withDrafts}`);
  assert.doesNotMatch(pop.textContent, /Не выбрано|Все вопросы необязательные|undefined/);
});

test('only one section opens, closing panels are inert and rapid switching preserves answers', () => {
  const h = harness();
  h.click('#pickerBtn');
  const expanded = () => [...h.document.querySelectorAll('.picker-toggle[aria-expanded="true"]')].map(x => x.id);
  assert.deepEqual(expanded(), ['picker-feel-toggle']);
  h.click('[data-g="feel"][data-k="anxiety"]');
  h.click('[data-g="feel"][data-k="thoughts"]');
  h.click('#picker-want-toggle');
  assert.deepEqual(expanded(), ['picker-want-toggle']);
  assert.ok(h.document.querySelector('#picker-feel-panel').hasAttribute('inert'));
  assert.equal(h.document.querySelector('#picker-feel-panel').getAttribute('aria-hidden'), 'true');
  const summary = h.document.querySelector('[data-picker-selected="feel"]');
  assert.equal(summary.hidden, false);
  assert.match(summary.textContent, /Тревога.*Мысли по кругу/);
  h.click('[data-g="want"][data-k="relax"]');
  h.click('#picker-kinds-toggle');
  h.click('#picker-feel-toggle');
  assert.deepEqual(expanded(), ['picker-feel-toggle']);
  assert.equal(h.document.querySelector('[data-k="anxiety"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('[data-k="relax"]').getAttribute('aria-pressed'), 'true');
  h.click('[data-k="anxiety"]');
  h.click('[data-k="thoughts"]');
  assert.equal(summary.hidden, true);
  assert.equal(summary.textContent, '');
  h.click('#picker-feel-toggle');
  assert.deepEqual(expanded(), []);
  assert.equal(h.errors.length, 0);
});

test('picker preserves filtering, applied selections, hidden practices, time and quiet choices', () => {
  const h = harness({ realHistory: true, storage: { 'vdoh-hidden': JSON.stringify(['exhale']) } });
  h.click('#pickerBtn');
  h.click('[data-g="feel"][data-k="anxiety"]');
  h.click('#picker-kinds-toggle');
  h.click('[data-g="kinds"][data-k="breath"]');
  h.click('[data-t="5"]');
  const quiet = h.document.querySelector('[data-quiet]');
  quiet.checked = true;
  quiet.dispatchEvent(new h.context.window.Event('change'));
  h.click('[data-show]');
  const cards = [...h.document.querySelectorAll('#pickResult [data-open]')].map(x => x.dataset.open);
  assert.ok(cards.length);
  assert.ok(!cards.includes('exhale'));
  for (const id of cards) {
    const p = h.context.appTest.practices.find(x => x.id === id);
    assert.ok(p.feel.anxiety && p.kind === 'breath' && p.min <= 5 && p.quiet);
  }
  h.click('[data-pick-edit]');
  assert.equal(h.document.querySelector('[data-k="anxiety"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('[data-k="breath"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('[data-t="5"]').getAttribute('aria-pressed'), 'true');
  assert.ok(h.document.querySelector('[data-quiet]').hasAttribute('checked'));
});

test('picker tab cycle skips closed sections and closing returns focus without scrolling', () => {
  const h = harness();
  h.document.querySelector('#pickerBtn').focus();
  h.click('#pickerBtn');
  const first = h.document.querySelector('[data-pop-close]');
  const last = h.document.querySelector('[data-show]');
  const tab = shift => { const e = new h.context.window.Event('keydown', { bubbles: true, cancelable: true }); e.key = 'Tab'; e.shiftKey = shift; h.document.activeElement.dispatchEvent(e); return e; };
  last.focus();
  assert.ok(tab(false).defaultPrevented);
  assert.equal(h.document.activeElement, first);
  assert.ok(tab(true).defaultPrevented);
  assert.equal(h.document.activeElement, last);
  h.click('[data-pop-close]');
  assert.equal(h.document.activeElement.id, 'pickerBtn');
});

test('all shelf appends eight cards per click, preserving existing cards, progress and hidden rules', () => {
  const h = harness({ storage: { 'vdoh-hidden': JSON.stringify(['exhale']), 'vdoh-fav': JSON.stringify(['box']) } });
  const cards = () => [...h.document.querySelectorAll('#shelfPanel [data-open]')];
  assert.equal(cards().length, 8);
  const first = cards()[0];
  const expectedFirst = h.context.appTest.practices.filter(p => p.id !== 'exhale').sort((a, b) => a.priority - b.priority)[0].id;
  assert.equal(first.dataset.open, expectedFirst);
  assert.equal(h.document.querySelector('#tab-all i').textContent, String(counts.withDrafts - 1));
  const more = h.document.querySelector('[data-all-more]');
  h.click('[data-all-more]');
  assert.equal(cards().length, 16);
  assert.equal(cards()[0], first);
  assert.equal(h.document.querySelector('[data-all-more]'), more);
  assert.equal(h.document.activeElement, cards()[8]);
  assert.ok(cards().every(x => x.dataset.open !== 'exhale'));
  h.click('[data-shelf="sleep"]');
  h.click('[data-shelf="all"]');
  assert.equal(cards().length, 16);
  assert.ok(h.document.querySelector('[data-all-more]'));
  for (const count of [24, 32, 40, 48, counts.withDrafts - 1]) {
    const before = cards();
    h.click('[data-all-more]');
    assert.equal(cards().length, count);
    before.forEach((card, i) => assert.equal(cards()[i], card));
    assert.equal(!!h.document.querySelector('[data-all-more]'), count < counts.withDrafts - 1);
  }
  assert.equal(cards().length, counts.withDrafts - 1);
  assert.equal(new Set(cards().map(x => x.dataset.open)).size, counts.withDrafts - 1);
  h.click('#shelfPanel [data-fav="box"]');
  assert.equal(cards().length, counts.withDrafts - 1);
});

test('partial expansion survives favourite, hide and restore changes without revealing all cards', () => {
  const h = harness();
  const cards = () => [...h.document.querySelectorAll('#shelfPanel [data-open]')].map(x => x.dataset.open);
  h.click('[data-all-more]');
  const id = cards()[0];
  h.click(`#shelfPanel [data-fav="${id}"]`);
  assert.equal(cards().length, 16);
  h.context.appTest.openPractice(id);
  h.click('[data-hide]');
  assert.equal(cards().length, 16);
  assert.ok(!cards().includes(id));
  h.click(`#hiddenList [data-unhide="${id}"]`);
  assert.equal(cards().length, 16);
  assert.equal(cards()[0], id);
  assert.ok(h.document.querySelector('[data-all-more]'));
});

test('short or empty all shelf has no load-more button and reload starts with eight', () => {
  const initial = harness();
  const ids = initial.context.appTest.practices.map(x => x.id);
  for (const remaining of [0, 5, 8]) {
    const h = harness({ storage: { 'vdoh-hidden': JSON.stringify(ids.slice(remaining)) } });
    assert.equal(h.document.querySelectorAll('#shelfPanel [data-open]').length, remaining);
    assert.equal(h.document.querySelector('[data-all-more]'), null);
  }
  const h = harness();
  h.click('[data-all-more]');
  assert.equal(harness().document.querySelectorAll('#shelfPanel [data-open]').length, 8);
});

test('initial generated home shows eight cards with the full no-JavaScript catalog', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
  const panel = html.match(/id="shelfPanel"[\s\S]*?(?=<details class="hidden-list")/)[0];
  assert.equal((panel.match(/data-open=/g) || []).length, 8);
  assert.match(panel, /data-all-more>Загрузить ещё/);
  const catalog = html.match(/<noscript id="practice-catalog">[\s\S]*?<\/noscript>/)[0];
  assert.equal((catalog.match(/href="\/p\//g) || []).length, counts.published);
});

