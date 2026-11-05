const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const sheet = h => h.document.querySelector('#sheet');
const next = h => h.click('#sheetBody [data-next]');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const rows = h => [...body(h).querySelectorAll('[data-l]')];
const chips = h => [...body(h).querySelectorAll('[data-c]')];
const choose = (h, n) => { h.click(`#sheetBody [data-o="${n}"]`); h.timed(); h.flush(); };
function breathe(h) {
  assert(body(h).querySelector('.melt'));
  assert.equal(body(h).querySelectorAll('.melt-pill').length, 3);
  for (let n = 0; n < 800 && body(h).querySelector('.melt'); n++) h.frame();
  assert.equal(body(h).querySelector('.melt'), null);
}

test('chips fill the first empty row, never overwrite and switch off when all rows are full', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0);
  assert.equal(chips(h).length, 8);
  h.input(rows(h)[0], 'своё');
  chips(h)[0].click(); h.flush();
  assert.equal(rows(h)[0].value, 'своё');
  assert.notEqual(rows(h)[1].value, '');
  chips(h)[1].click(); h.flush();
  assert(rows(h).every(f => f.value.trim()));
  assert(chips(h).every(b => b.disabled));
  assert.equal(rows(h)[0].value, 'своё');
});

test('an empty list can be skipped and the button label says so', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 1);
  assert.equal(body(h).querySelector('[data-next]').textContent.trim(), 'Пропустить');
  h.input(rows(h)[0], 'душ');
  assert.equal(body(h).querySelector('[data-next]').textContent.trim(), 'Дальше');
});

test('normal day: released thoughts melt, are never stored and the record is saved', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 6);
  h.input(rows(h)[0], 'Душ'); next(h);
  assert.match(body(h).textContent, /Что хочешь оставить в сегодняшнем дне/);
  assert.equal(sheet(h).classList.contains('night'), false);
  h.input(rows(h)[0], 'Не успелось ответить Ане'); next(h);
  h.input('#ff3', 'Зарядка'); next(h);
  h.input('#ff4', 'Сегодня сделано достаточно'); next(h);
  assert.equal(sheet(h).classList.contains('night'), true);
  assert.match(body(h).querySelector('.melt-sky').textContent, /Не успелось ответить Ане/);
  breathe(h);
  const rec = raw(h, 'vdoh-evenings')[0];
  assert.deepEqual(rec.done, ['Душ']);
  assert.equal(rec.day, 'Дождливый');
  assert.equal(rec.morning, 'Зарядка');
  assert.equal(rec.kind, 'Сегодня сделано достаточно');
  assert.equal('let' in rec, false);
  assert.equal(h.store.get('vdoh-evenings').includes('Ане'), false);
  assert.match(body(h).textContent, /Отпущено мыслей: 1/);
  assert.equal(body(h).querySelectorAll('a.rec[href^="/p/"]').length, 3);
  assert.equal(body(h).querySelector('.rec-list .rec').hasAttribute('data-diary'), true);
  assert.match(body(h).querySelector('[data-diary]').textContent, /Сделать запись в Дневнике настроения/);
  assert.equal(body(h).querySelector('.ev-kind'), null);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('two or more released thoughts add the shuffle practice second', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0);
  next(h);
  h.input(rows(h)[0], 'а'); h.input(rows(h)[1], 'б'); next(h);
  h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  breathe(h);
  assert.deepEqual([...body(h).querySelectorAll('a.rec[data-rec]')].map(a => a.dataset.rec), ['relax', 'shuffle', 'pmr']);
});

test('Back from the breathing step returns to a light screen', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  assert.equal(sheet(h).classList.contains('night'), true);
  h.click('#sheetBody [data-back]');
  assert.equal(sheet(h).classList.contains('night'), false);
  assert(body(h).querySelector('#ff4'));
});

test('the summary button opens today diary entry', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  breathe(h);
  h.click('#sheetBody a[data-diary]');
  assert.match(h.context.location.pathname, /^\/moe\/diary\/\d{4}-\d{2}-\d{2}\/edit\/$/);
});

test('a saved day can be deleted and restored from the toast', () => {
  const records = [{ t: 2, done: ['второй'], day: 'Ясный', kind: 'Хватит' }, { t: 1, done: ['первый'] }];
  const h = harness({ url: 'https://vdoh.test/moe/saved/evening_/', storage: { 'vdoh-evenings': JSON.stringify(records) }, initial: true });
  const page = h.document.querySelector('#minePage');
  assert.match(page.textContent, /Ясный/);
  assert.match(page.textContent, /Доброе слово себе/);
  h.click('[data-remove="0"]');
  assert.deepEqual(raw(h, 'vdoh-evenings'), [records[1]]);
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent, /второй/);
});

test('opening Mine strips the old released text from existing records', () => {
  const records = [{ t: 2, done: ['a'], let: 'старая тревога', tomorrow: 'b' }, { t: 1, done: ['c'] }];
  const h = harness({ url: 'https://vdoh.test/moe/', storage: { 'vdoh-evenings': JSON.stringify(records) }, initial: true });
  assert.deepEqual(raw(h, 'vdoh-evenings'), [{ t: 2, done: ['a'], tomorrow: 'b' }, { t: 1, done: ['c'] }]);
  assert.equal(h.store.get('vdoh-evenings').includes('тревога'), false);
});

test('day options carry icons', () => {
  const h = harness();
  h.startPractice('evening');
  assert.equal(body(h).querySelectorAll(".opt .opt-ico").length, 12);
});

test('calm day takes the full path and comforts when nothing is entered', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 5);
  assert.equal(rows(h).length, 3);
  next(h); next(h);
  assert.match(body(h).textContent, /Что запланируешь на утро, чтобы день начался приятно\?/);
  h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  breathe(h);
  assert.match(body(h).textContent, /Тихие дни тоже бывают/);
  const rec = raw(h, 'vdoh-evenings')[0];
  assert.equal(rec.day, 'Штиль');
  assert.equal('hard' in rec, false);
});

test('pills stay readable for the lead-in, then vanish one per phase and the rest is cloudless', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  const pills = () => [...body(h).querySelectorAll('.melt-pill')].map(p => +p.style.opacity);
  for (let n = 0; n < 164; n++) h.frame();
  assert.deepEqual(pills().map(v => v === 0), [true, false, false]);
  for (let n = 0; n < 122; n++) h.frame();
  assert.deepEqual(pills().map(v => v === 0), [true, true, false]);
  for (let n = 0; n < 82; n++) h.frame();
  assert.deepEqual(pills().map(v => v === 0), [true, true, true]);
  assert(body(h).querySelector('.melt'));
});

test('every day option has its own set of practices for the evening', () => {
  const expected = { 1: ['relax', 'heavy', 'cocoon'], 7: ['dump', 'relax', 'cocoon'], 8: ['dump', 'relax', 'pmr'], 9: ['relax', 'heavy', 'cocoon'], 10: ['relax', 'pmr', 'heavy'], 11: ['wheel', 'relax', 'pmr'] };
  for (const [n, ids] of Object.entries(expected)) {
    const h = harness();
    h.startPractice('evening');
    choose(h, +n);
    next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
    breathe(h);
    assert.deepEqual([...body(h).querySelectorAll('a.rec[data-rec]')].map(a => a.dataset.rec), ids, 'option ' + n);
  }
});

test('Heavy day is a regular option on the full path', () => {
  const h = harness();
  h.startPractice('evening');
  const all = [...body(h).querySelectorAll('.opt')];
  assert.match(all[9].textContent, /Тяжёлый/);
  assert.match(all[9].textContent, /Было трудно/);
  choose(h, 9);
  assert.equal(rows(h).length, 3);
  next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  breathe(h);
  assert.equal(raw(h, 'vdoh-evenings')[0].day, 'Тяжёлый');
});

test('first pill stays visible during the four second lead-in', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  for (let n = 0; n < 70; n++) h.frame();
  assert.equal(+body(h).querySelector('.melt-pill').style.opacity, 1);
  assert.match(body(h).textContent, /Приготовься/);
});

test('tapping a ready answer does not focus the field and raise the keyboard', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0);
  let focused = 0;
  rows(h).forEach(f => { f.focus = () => { focused++; }; });
  chips(h)[0].click(); h.flush();
  assert.equal(focused, 0);
  assert.notEqual(rows(h)[0].value, '');
});

test('released-thought chips are complete phrases', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h);
  assert.equal(chips(h).length, 6);
  chips(h)[2].click(); h.flush();
  assert.equal(rows(h)[0].value, 'Тревожусь о завтрашнем дне');
  assert.equal(rows(h)[0].value, rows(h)[0].value.trim());
});

test('the last screen is dark with the sleepy cat and the practice cover is gone', () => {
  const h = harness();
  h.startPractice('evening');
  choose(h, 0); next(h); next(h); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  breathe(h);
  h.click('#sheetBody [data-done]');
  assert.equal(sheet(h).classList.contains('night'), true);
  assert(body(h).querySelector('.shuf-cat .bp-cat.sleepy'));
  assert.equal(body(h).querySelector('.cover-done'), null);
  assert.match(body(h).textContent, /Готово/);
  assert.match(body(h).textContent, /День закрыт/);
});

test('there is no short path: every day option leads to the full set of questions', () => {
  const ctx = { window: {} };
  require('node:vm').createContext(ctx);
  require('node:vm').runInContext(require('node:fs').readFileSync(__dirname + '/../../js/data.js', 'utf8') + '\n;this.P = PRACTICES;', ctx);
  const p = ctx.P.find(x => x.id === 'evening');
  assert.equal(JSON.stringify(p).includes('hard'), false);
  assert.equal(p.flow[0].opts.length, 12);
  assert.equal(p.flow.some(x => x.skipIf), false);
});
