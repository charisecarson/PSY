const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const AT = Date.UTC(2026, 10, 4, 12);
const body = h => h.document.querySelector('#sheetBody');
const seal = (h, label) => {
  h.startPractice('future');
  const opts = [...body(h).querySelectorAll('.opt')];
  assert.deepEqual(opts.map(b => b.textContent.trim()), ['Через 3 дня', 'Через неделю', 'Через 2 недели', 'Через месяц', 'Через полгода', 'Через год']);
  opts.find(b => b.textContent.trim() === label).click(); h.timed(); h.flush();
  h.input('#ff1', 'Привет'); h.click('#sheetBody [data-next]');
};

for (const [label, days, text] of [['Через 3 дня', 3, '7 ноября'], ['Через неделю', 7, '11 ноября'], ['Через 2 недели', 14, '18 ноября'], ['Через год', 365, '4 ноября 2027']]) {
  test(`${label}: letter opens ${days} days later and the date is shown`, () => {
    const h = harness({ at: AT });
    seal(h, label);
    assert.match(body(h).textContent, new RegExp(`Откроется не раньше ${text}\\.`));
    const [letter] = JSON.parse(h.store.get('vdoh-future'));
    assert.equal(letter.at - letter.t, days * 864e5);
    assert.equal(h.errors.length, 0, h.errors.join());
  });
}

test('the text step is titled as a letter from the past', () => {
  const h = harness({ at: AT });
  h.startPractice('future');
  body(h).querySelector('.opt').click(); h.timed(); h.flush();
  assert.match(body(h).querySelector('h2').textContent, /Привет, это я из прошлого/);
});
