const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const kind = (h, text) => { [...body(h).querySelectorAll('[data-k]')].find(b => b.querySelector('b').textContent === text).click(); h.timed(); };
const chip = (h, text) => [...body(h).querySelectorAll('.hint-chip')].find(b => b.textContent.trim() === text);
const saved = h => JSON.parse(h.store.get('vdoh-dumps') || '[]');
const skipFeel = h => { h.click('#sheetBody [data-skip]'); h.flush(); };
const start = (h, text) => { h.startPractice('dump'); h.input('#dumpField', text); h.click('#sheetBody [data-next]'); h.flush(); };
const toRate = (h, text) => { start(h, text); skipFeel(h); };
const plateOf = (h, k) => body(h).querySelector('.pl-' + k);

test('the list accepts up to ten thoughts and asks how full the head is', () => {
  const h = harness(); h.startPractice('dump');
  h.input('#dumpField', Array.from({ length: 11 }, (_, i) => 'm' + i).join('\n'));
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  assert.match(body(h).querySelector('[data-hint]').textContent, /оставь до 10/);
  h.input('#dumpField', 'A\nB'); h.click('#sheetBody [data-next]'); h.flush();
  assert.match(body(h).querySelector('h2').textContent, /забита голова/);
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  skipFeel(h);
  assert.match(body(h).textContent, /Мысль 1 из 2/);
  assert.equal(body(h).querySelectorAll('[data-k]').length, 4);
  assert.equal(body(h).querySelectorAll('.opts .opt').length, 4);
});

test('one tap per thought moves on; with no “do” thoughts it goes straight to the plan', () => {
  const h = harness(); toRate(h, 'A\nB');
  kind(h, 'Подождать'); assert.match(body(h).textContent, /Мысль 2 из 2/);
  kind(h, 'Отпустить');
  assert.match(body(h).querySelector('h2').textContent, /Твой план/);
  assert.equal(body(h).querySelector('.dm-first'), null);
  assert.match(body(h).textContent, /голове ничего не нужно держать/);
});

test('a single “do” thought is preselected and the first step needs a “when”', () => {
  const h = harness(); toRate(h, 'Report\nWeather');
  kind(h, 'Сделать'); kind(h, 'Отпустить');
  assert.match(body(h).querySelector('h2').textContent, /С чего начнёшь/);
  assert.equal(body(h).querySelector('[data-next]').disabled, false);
  assert.equal(chip(h, 'Сегодня').getAttribute('aria-pressed'), 'true');
  h.input('#dumpStep', 'Open the file'); chip(h, 'Завтра').click();
  h.click('#sheetBody [data-next]'); h.flush();
  assert.match(body(h).querySelector('h2').textContent, /Твой план/);
  assert.match(body(h).querySelector('.dm-first').textContent, /Начни с этого · завтра/);
  assert.equal(body(h).querySelector('.dm-first p').textContent, 'Open the file');
});

test('with several “do” thoughts one must be chosen', () => {
  const h = harness(); toRate(h, 'A\nB');
  kind(h, 'Сделать'); kind(h, 'Сделать');
  assert.equal(body(h).querySelectorAll('[data-i]').length, 2);
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  body(h).querySelector('[data-i="1"]').click();
  assert.equal(body(h).querySelector('[data-next]').disabled, false);
});

test('the plan puts every thought on its own plate, marks the first one and saves all but the released', () => {
  const h = harness(); toRate(h, 'Report\nPhone call\nAsk boss\nWait for mail\nWeather');
  kind(h, 'Сделать'); kind(h, 'Сделать'); kind(h, 'Выяснить'); kind(h, 'Подождать'); kind(h, 'Отпустить');
  body(h).querySelector('[data-i="0"]').click(); h.input('#dumpStep', 'Open the file'); chip(h, 'На этой неделе').click();
  h.click('#sheetBody [data-next]'); h.flush();
  const text = body(h).textContent;
  assert.match(text, /Разложено 5 мыслей/); assert.match(text, /Начни с этого · на этой неделе/); assert.match(text, /Open the file/);
  assert.equal(body(h).querySelectorAll('.pl:not(.pl-rate)').length, 4);
  assert.equal(plateOf(h, 'do').querySelectorAll('li').length, 2);
  assert.equal(plateOf(h, 'do').querySelectorAll('li.is-first').length, 1);
  assert.equal(body(h).querySelectorAll('.pl:not(.pl-rate) li').length, body(h).querySelectorAll('.pl:not(.pl-rate) li > i').length);
  assert.match(plateOf(h, 'do').querySelector('li.is-first').textContent, /Report/);
  assert.match(plateOf(h, 'let').textContent, /Weather/);
  assert.match(body(h).querySelector('[data-saved]').textContent, /Сохранено в «Моё → Выгрузки мыслей»/);
  const list = saved(h); assert.equal(list.length, 1);
  assert.equal(list[0].o, 1); assert.equal(list[0].items.length, 4);
  assert.deepEqual(list[0].items.find(x => x.first), { t: 'Report', k: 'do', first: true, w: 'week', s: 'Open the file' });
  assert.equal(JSON.stringify(list).includes('Weather'), false);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the release button clears the released plate', () => {
  const h = harness(); toRate(h, 'A\nB'); kind(h, 'Подождать'); kind(h, 'Отпустить');
  h.click('#sheetBody [data-release]'); h.timed();
  assert.equal(plateOf(h, 'let').querySelector('ul').hidden, true);
  assert.match(plateOf(h, 'let').textContent, /Отпущено/);
});

test('the head rating before and after is shown only when given and is not saved', () => {
  const h = harness(); start(h, 'A');
  h.input('#sheetBody .sl-in', '8'); h.click('#sheetBody [data-next]'); h.flush();
  kind(h, 'Подождать');
  assert(body(h).querySelector('[data-after]'));
  assert.equal(body(h).querySelector('.pl-rate').previousElementSibling.classList.contains('pl'), true);
  h.input('#sheetBody .sl-in', '3'); h.timed();
  assert.match(body(h).querySelector('[data-diff]').textContent, /Было 8, стало 3/);
  assert.equal(saved(h).length, 1); assert.equal(JSON.stringify(Object.keys(saved(h)[0])).match(/feel|before|after|rate/), null);
  const g = harness(); toRate(g, 'A'); kind(g, 'Подождать');
  assert.equal(body(g).querySelector('[data-after]'), null);
});

test('when every thought is released nothing is saved and no step card is shown', () => {
  const h = harness(); toRate(h, 'A'); kind(h, 'Отпустить');
  assert.equal(h.store.get('vdoh-dumps'), undefined);
  assert.equal(body(h).querySelector('.dm-first'), null);
  assert.match(body(h).textContent, /голове ничего не нужно держать/);
});

test('the limit asks before replacing the oldest plan and cancel keeps the old ones', async () => {
  const old = Array.from({ length: 20 }, (_, i) => ({ t: i + 1, items: [{ t: 'old' + i, k: 'wait' }] }));
  const h = harness({ storage: { 'vdoh-dumps': JSON.stringify(old) } }); toRate(h, 'New'); kind(h, 'Подождать');
  await h.answer(false);
  assert.equal(saved(h).length, 20); assert.equal(saved(h).some(x => x.items[0].t === 'New'), false);
  assert.match(body(h).querySelector('[data-saved]').textContent, /Не сохранено/);
  const g = harness({ storage: { 'vdoh-dumps': JSON.stringify(old) } }); toRate(g, 'New'); kind(g, 'Подождать');
  await g.answer(true);
  const list = saved(g);
  assert.equal(list.length, 20); assert.equal(list.some(x => x.items[0].t === 'New'), true); assert.equal(list.some(x => x.t === 1), false);
});

const mine = (path, storage) => harness({ url: 'https://vdoh.test' + path, storage, initial: true });

test('Моё lists and opens the saved plan on plates and can delete it', async () => {
  const rec = { t: Date.now(), o: 1, items: [{ t: 'Report', k: 'do', first: true, w: 'today', s: 'Open the file' }, { t: 'Call', k: 'do' }, { t: 'Ask boss', k: 'find' }] };
  const h = mine('/moe/saved/dump_/', { 'vdoh-dumps': JSON.stringify([rec]) });
  assert.equal(h.document.querySelector('#minePage h1').textContent, 'Выгрузки мыслей');
  assert.match(h.document.querySelector('#minePage').textContent, /Выгрузка · 3 мысли/);
  h.document.querySelector('[data-moe]').click(); h.flush();
  const page = h.document.querySelector('#minePage').textContent;
  assert.match(page, /Начни с этого · сегодня/); assert.match(page, /Open the file/); assert.match(page, /Отпущено \(не сохранено\): 1/);
  assert.equal(h.document.querySelectorAll('#minePage .pl').length, 2);
  assert.equal(h.document.querySelectorAll('#minePage .pl li.is-first').length, 1);
  h.click('[data-delete]'); await h.answer(true);
  assert.deepEqual(JSON.parse(h.store.get('vdoh-dumps')), []);
});

test('plans saved by release 128 still open', () => {
  const rec = { t: Date.now(), o: 0, items: [{ n: 0, t: 'Old', q: 'do', u: 'today', i: 'high', a: 'ways', s: 'Step' }] };
  const h = mine('/moe/saved/dump_/', { 'vdoh-dumps': JSON.stringify([rec]) });
  h.document.querySelector('[data-moe]').click(); h.flush();
  assert.match(h.document.querySelector('#minePage').textContent, /Делать сейчас/);
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent, /Повреждённая/);
});

test('a backup with the removed worry box still imports and the practice is gone', async () => {
  const h = mine('/moe/data/', {});
  assert.equal(h.context.appTest.practices.some(p => p.id === 'worry'), false);
  const input = h.document.querySelector('[data-file]');
  input.files = [new Blob([JSON.stringify({ app: 'vdoh', v: 1, t: 1, items: { 'vdoh-worries': '[{"t":1,"at":1,"text":"x"}]', 'vdoh-voice': '["hi"]' } })])];
  input.dispatchEvent(new h.context.window.Event('change')); await new Promise(r => setImmediate(r));
  await h.answer(true);
  assert.equal(h.store.get('vdoh-voice'), '["hi"]');
  assert.equal(h.store.get('vdoh-worries'), undefined);
});
