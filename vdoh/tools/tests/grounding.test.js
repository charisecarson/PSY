const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const title = h => h.document.querySelector('.run-title')?.textContent;
const open = (h, id = 'ret') => { h.context.appTest.openPractice(id, { start: true }); h.flush(); skip(h); };
const skip = h => { if (h.document.querySelector('#sheetBody [data-skip]')) { h.click('#sheetBody [data-skip]'); h.flush(); } };
const frames = (h, n) => { for (let i = 0; i < n; i++) h.frame(); };

test('grounding steps change by timer and show the countdown', () => {
  const h = harness(); open(h);
  assert.equal(title(h), 'Почувствуй стопы');
  assert.match(h.document.querySelector('[data-meta]').textContent, /Следующий шаг через 20 сек/);
  frames(h, 200);
  assert.equal(title(h), 'Почувствуй стопы');
  assert.match(h.document.querySelector('[data-meta]').textContent, /через 1[0-1] сек/);
  frames(h, 210);
  assert.equal(title(h), 'Согрей ладони');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('grounding pause stops the timer, Next skips, Back restarts the previous step', () => {
  const h = harness(); open(h);
  h.click('#sheetBody [data-pause]');
  frames(h, 600);
  assert.equal(title(h), 'Почувствуй стопы');
  assert.equal(h.document.querySelector('[data-meta]').textContent, 'Пауза');
  assert.equal(h.document.querySelector('[data-pause]').textContent, 'Продолжить');
  h.click('#sheetBody [data-next]');
  assert.equal(title(h), 'Согрей ладони');
  assert.equal(h.document.querySelector('[data-pause]').textContent, 'Пауза');
  h.click('[data-practice-back]');
  assert.equal(title(h), 'Почувствуй стопы');
  assert.match(h.document.querySelector('[data-meta]').textContent, /через 20 сек/);
  frames(h, 100);
  assert.match(h.document.querySelector('[data-meta]').textContent, /через 1[4-6] сек/);
  frames(h, 320);
  assert.equal(title(h), 'Согрей ладони');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the first dot is filled on the first step and the breath step shows the inhale and exhale word', () => {
  const h = harness(); open(h);
  assert.equal(h.document.querySelectorAll('.dots i.on').length, 1);
  for (let i = 0; i < 5; i++) h.click('#sheetBody [data-next]');
  assert.equal(h.document.querySelectorAll('.dots i.on').length, 6);
  assert.equal(h.document.querySelector('.ret-word').textContent, 'Вдох');
  frames(h, 100);
  assert.equal(h.document.querySelector('.ret-word').textContent, 'Выдох');
  h.click('#sheetBody [data-next]');
  assert.equal(h.document.querySelectorAll('.dots').length, 0);
  assert.equal(h.document.querySelectorAll('.ret-stage.done').length, 1);
});

test('grounding pauses when the page goes to the background', () => {
  const h = harness(); open(h);
  frames(h, 40);
  Object.defineProperty(h.document, 'hidden', { value: true, configurable: true });
  h.document.dispatchEvent(new h.context.window.Event('visibilitychange'));
  assert.equal(h.document.querySelector('[data-meta]').textContent, 'Пауза');
  Object.defineProperty(h.document, 'hidden', { value: false, configurable: true });
  h.click('#sheetBody [data-pause]');
  assert.match(h.document.querySelector('[data-meta]').textContent, /Следующий шаг через/);
});

test('grounding has six steps with an object in hand and ends with the final screen', () => {
  const h = harness(); open(h);
  const seen = [title(h)];
  for (let i = 0; i < 5; i++) { h.click('#sheetBody [data-next]'); seen.push(title(h)); }
  assert.equal(seen.length, 6);
  assert.equal(seen[5], 'Спокойный выдох');
  assert.equal(seen[2], 'Возьми предмет в руку');
  assert.match(h.document.querySelector('[data-meta]').textContent, /Практика закончится через/);
  h.click('#sheetBody [data-next]');
  assert.match(h.document.querySelector('#sheetBody').textContent, /Ты здесь/);
  h.click('#sheetBody [data-done]');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the practice name line shows on steps of every practice, not on the first screen; the final cover carries the name', () => {
  const h = harness();
  h.context.appTest.openPractice('ground'); h.flush();
  const bar = () => h.document.querySelector('.practice-name');
  assert.equal(bar().hidden, true);
  h.click('#sheetBody [data-go]'); h.flush();
  assert.equal(bar().hidden, false);
  assert.equal(bar().textContent, '5-4-3-2-1');
  const g = harness(); open(g);
  assert.equal(g.document.querySelector('.practice-name').textContent, 'Заземление');
  for (let i = 0; i < 6; i++) g.click('#sheetBody [data-next]');
  g.click('#sheetBody [data-done]'); g.flush();
  const cover = g.document.querySelector('#sheetBody .cover-done');
  assert.ok(cover);
  assert.equal(g.document.querySelector('.practice-name').hidden, true);
  assert.equal(cover.querySelector('.cover-name').textContent, 'Заземление');
  assert.equal(cover.querySelector('.cover-kind').textContent, 'готово');
  assert.equal(g.errors.length, 0, String(g.errors));
});

test('the privacy note is shown once, on the first text field of a practice', () => {
  const h = harness();
  h.context.appTest.openPractice('voice', { start: true }); h.flush();
  const notes = () => h.document.querySelectorAll('#sheetBody .privacy').length;
  assert.equal(notes(), 1);
  h.input('#criticField', 'Ничего не выходит'); h.click('#sheetBody [data-next]'); h.flush();
  let guard = 0;
  while (!h.document.querySelector('#friendField') && guard++ < 6) { const b = h.document.querySelector('#sheetBody [data-next]'); if (!b) break; h.click('#sheetBody [data-next]'); h.flush(); }
  assert.ok(h.document.querySelector('#friendField'));
  assert.equal(notes(), 0);
});

test('the first screen of a practice has an Exit row without Back', () => {
  const h = harness();
  h.context.appTest.openPractice('ground'); h.flush();
  const row = h.document.querySelector('#sheetBody .practice-back-row.first');
  assert.ok(row);
  assert.equal(row.querySelectorAll('[data-practice-back]').length, 0);
  assert.equal(row.querySelectorAll('[data-practice-exit]').length, 1);
  h.click('#sheetBody [data-go]'); h.flush();
  assert.equal(h.document.querySelectorAll('#sheetBody .practice-back-row.first').length, 0);
  assert.equal(h.document.querySelectorAll('#sheetBody [data-practice-back]').length, 1);
});

test('5-4-3-2-1 final: the circle shrinks, then makes one deep breath in and out and stays small', () => {
  const h = harness(); h.startPractice('ground');
  const sheet = () => h.document.querySelector('#sheetBody');
  const circle = () => sheet().querySelector('.ground-circle');
  for (let s = 0; s < 5; s++) {
    for (let k = 0; k < [5, 4, 3, 2, 1][s]; k++) h.click('#sheetBody [data-mark]');
    h.timed();
  }
  assert.equal(sheet().querySelector('.run-title').textContent, 'Медленный выдох');
  const bloom = () => String(sheet().querySelector('.stage-bloom').style.getPropertyValue('--b'));
  assert.match(circle().style.transform, /^scale\(0?\.3\)$/);
  h.timed();
  assert.equal(circle().style.transform, 'scale(1)');
  assert.match(circle().style.transition, /4s/);
  assert.equal(bloom(), '1');
  h.timed();
  assert.match(circle().style.transform, /^scale\(0?\.3\)$/);
  assert.match(circle().style.transition, /6s/);
  assert.equal(bloom(), '0');
  assert.equal(h.timers.size, 0);
  h.click('#sheetBody [data-prev]');
  assert.equal(circle().style.transition, '');
  assert.equal(bloom(), '.35');
  assert.equal(h.errors.length, 0, String(h.errors));
});
