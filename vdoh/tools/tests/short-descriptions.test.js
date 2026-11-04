const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');
const counts = require('./helpers/counts.cjs');

const root = __dirname + '/../..';
const html = fs.readFileSync(root + '/index.html', 'utf8');

test('every practice card except the exercise has a short description of at most 40 characters', () => {
  const h = harness();
  const cards = [...h.document.querySelectorAll('.pcard')];
  assert(cards.length >= 8);
  for (const c of cards) {
    const title = c.querySelector('.pcard-title').textContent, text = c.querySelector('.pcard-desc').textContent;
    assert(text.length <= 40 || title === 'Зарядка' || /размять/i.test(text), `${title}: ${text.length}`);
  }
});

test('static home cards and app cards show the same descriptions', () => {
  const h = harness({ drafts: false });
  const staticText = [...html.matchAll(/<span class="pcard-title">([^<]*)<\/span><span class="pcard-desc">([^<]*)<\/span>/g)].map(m => m[1] + '|' + m[2]);
  const appText = [...h.document.querySelectorAll('.pcard')].map(c => c.querySelector('.pcard-title').textContent + '|' + c.querySelector('.pcard-desc').textContent);
  assert(appText.length > 0);
  for (const row of appText) assert(staticText.includes(row.replace(/&/g, '&amp;')) || staticText.includes(row), row);
});

test('the full description stays on the practice cover and the pleasant plan no longer promises a mood comparison', () => {
  const h = harness();
  h.context.appTest.openPractice('pleasant'); h.flush();
  const lead = h.document.querySelector('#sheetBody .sh-lead').textContent;
  assert.match(lead, /Запланировать три приятных или важных дела на неделю/);
  assert.doesNotMatch(lead, /до и после/);
  h.context.appTest.openPractice('voice'); h.flush();
  assert.match(h.document.querySelector('#sheetBody .sh-lead').textContent, /Ответить внутреннему критику так, как ответили бы близкому другу/);
});

test('all 48 short descriptions are within the limit and refer to existing practices', () => {
  const data = fs.readFileSync(root + '/js/data.js', 'utf8');
  const block = data.match(/const SHORT = \{([\s\S]*?)\n\};/)[1];
  const rows = [...block.matchAll(/^\s+(\w+): '([^']*)'/gm)];
  assert.equal(rows.length, counts.short);
  for (const [, id, text] of rows) {
    assert(text.length <= 40, id + ': ' + text.length);
    assert(new RegExp(`id: '${id}'`).test(data), id);
    assert(!/[.!?]$/.test(text), id);
  }
});

test('practice card titles use 16px with hyphenation', () => {
  const css = fs.readFileSync(root + '/css/style.css', 'utf8');
  const rule = css.match(/#practices \.pcard-title\s*\{([^}]*)\}/)[1];
  assert.match(rule, /font-size:\s*16px/);
  assert.match(rule, /hyphens:\s*auto/);
});

test('a withheld exercise saved in favourites does not appear on any shelf and does not break loading', () => {
  const h = harness({ drafts: false, storage: { 'vdoh-fav': '["move10","exhale"]' } });
  for (const tab of [...h.document.querySelectorAll('#shelves [data-shelf]')]) { tab.click(); h.flush(); assert.equal(h.document.querySelector('[data-open="move10"]'), null, tab.dataset.shelf); }
  assert.equal(h.errors.length, 0, String(h.errors));
});
