const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const harness = require('./helpers/app-dom.cjs');

const root = path.resolve(__dirname, '../..');
const MIN = 60000;
const body = h => h.document.querySelector('#sheetBody');
const q = (h, sel) => body(h).querySelector(sel);
const qa = (h, sel) => [...body(h).querySelectorAll(sel)];
const text = h => body(h).textContent.replace(/\s+/g, ' ');
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const pose = h => q(h, '.fscene').getAttribute('data-pose');
function open(h) { h.startPractice('focus'); }
function start(h, { task = '', len } = {}) {
  open(h);
  if (task) h.input('#fTask', task);
  if (len) h.click(`#sheetBody [data-w="${len}"]`);
  h.click('#sheetBody [data-go]'); h.timed();
}
function toggle(h, sel) { const e = q(h, sel); e.checked = !(e.checked ?? e.hasAttribute('checked')); e.dispatchEvent(new h.context.Event('change', { bubbles: true })); h.flush(); }
function finish(h) { h.jump(60 * 60 * 1000); h.timed(); }

test('setup: five lengths, 25 by default, no rest minutes, no plant counter', () => {
  const h = harness({ clock: true, storage: { 'vdoh-plants': '3' } });
  open(h);
  assert.deepEqual(qa(h, '[data-w]').map(b => b.dataset.w), ['5', '10', '15', '25', '45']);
  assert.equal(q(h, '[data-w="25"]').getAttribute('aria-pressed'), 'true');
  assert.doesNotMatch(text(h), /\+ ?\d+ мин|отдых/);
  assert.doesNotMatch(text(h), /Выращено/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('setup: the plant preview follows the length', () => {
  const h = harness({ clock: true });
  open(h);
  const kind = () => { const m = q(h, '.fplant').innerHTML; return m.includes('class="tk0"') ? 'tree' : m.includes('class="stem"') ? 'flower' : m.includes('class="gr"') ? 'cactus' : '?'; };
  const exp = { 5: 'cactus', 10: 'cactus', 15: 'flower', 25: 'flower', 45: 'tree' };
  for (const [len, k] of Object.entries(exp)) {
    h.click(`#sheetBody [data-w="${len}"]`);
    assert.equal(kind(), k, len);
    assert.equal(q(h, '[data-w="' + len + '"]').getAttribute('aria-pressed'), 'true');
  }
  assert.match(text(h), /Деревце: для долгой работы/);
  assert.equal(raw(h, 'vdoh-focus').len, 45);
});

test('setup: no cat before the sprint', () => {
  const h = harness({ clock: true });
  open(h);
  assert.equal(q(h, '.fcat'), null);
});

test('setup: background choices, volume and the three screen hints', () => {
  const h = harness({ clock: true });
  open(h);
  const names = qa(h, '[data-bg]').map(b => b.textContent);
  assert.deepEqual(names, ['Без фона', 'Дождь', 'Гроза', 'Море', 'Река', 'Поезд', 'Белый шум', 'Розовый шум', 'Коричневый шум']);
  assert.equal(q(h, '[data-vol]').hidden, true);
  assert.match(text(h), /Если выключишь экран, сигнала может не быть, но время сохранится\./);
  h.click('#sheetBody [data-bg="sea"]');
  assert.equal(q(h, '[data-vol]').hidden, false);
  assert.match(text(h), /Экран можно выключить: в конце прозвучит сигнал\./);
  toggle(h, '[data-bell]');
  assert.match(text(h), /Время сохранится, даже если выключишь экран\./);
  assert.deepEqual(raw(h, 'vdoh-focus'), { len: 25, kind: 'sea', vol: .4, bell: false });
});

test('setup: saved settings come back and invalid ones are ignored', () => {
  let h = harness({ clock: true, storage: { 'vdoh-focus': JSON.stringify({ len: 15, kind: 'rain', vol: .6, bell: false }) } });
  open(h);
  assert.equal(q(h, '[data-w="15"]').getAttribute('aria-pressed'), 'true');
  assert.equal(q(h, '[data-bg="rain"]').getAttribute('aria-pressed'), 'true');
  assert.equal(q(h, '[data-bell]').hasAttribute('checked'), false);
  h = harness({ clock: true, storage: { 'vdoh-focus': JSON.stringify({ len: 7, kind: 'x', vol: 9, bell: 'no' }) } });
  open(h);
  assert.equal(q(h, '[data-w="25"]').getAttribute('aria-pressed'), 'true');
  assert.equal(q(h, '[data-bg=""]').getAttribute('aria-pressed'), 'true');
  assert.equal(q(h, '[data-bell]').hasAttribute('checked'), true);
});

test('sprint screen: sleeping cat, task, no thoughts counter, no rest time', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report' });
  assert.equal(pose(h), 'sleep');
  assert.equal(q(h, '.run-title').textContent, 'Report');
  assert.equal(q(h, '[data-ret]').hidden, true);
  assert.deepEqual(qa(h, '.focus-acts button').map(b => b.textContent), ['Внимание ушло', 'Мысль мешает']);
  assert.match(text(h), /Растение растёт, пока идёт спринт/);
  assert.doesNotMatch(text(h), /отдых/i);
});

test('sprint screen: empty task is titled "Работаем"', () => {
  const h = harness({ clock: true });
  start(h);
  assert.equal(q(h, '.run-title').textContent, 'Работаем');
});

test('pause: the cat stretches, the buttons lock, resume brings the sleeping cat back', () => {
  const h = harness({ clock: true });
  start(h);
  h.click('#sheetBody [data-pause]');
  assert.equal(pose(h), 'stretch');
  assert.match(text(h), /Пауза\. Время остановлено\./);
  assert.equal(q(h, '[data-away]').disabled, true);
  assert.equal(q(h, '[data-park]').disabled, true);
  h.click('#sheetBody [data-pause]');
  assert.equal(pose(h), 'sleep');
  assert.equal(q(h, '[data-away]').disabled, false);
});

test('"Внимание ушло": reply with the task, the timer is not reset, the counter appears', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report' });
  h.jump(3 * MIN); h.timed();
  h.click('#sheetBody [data-away]');
  assert.match(q(h, '[data-sub]').textContent, /^Бывает\. Вернись к: Report\nОдин длинный выдох/);
  assert.equal(q(h, '[data-ret]').hidden, false);
  assert.equal(q(h, '[data-ret]').textContent, 'Возвращений: 1');
  assert.match(q(h, '[data-time]').textContent, /^2[12]:/);
  h.click('#sheetBody [data-away]');
  assert.equal(q(h, '[data-ret]').textContent, 'Возвращений: 2');
  assert.equal(raw(h, 'vdoh-focus-run').returns, 2);
  h.timed();
  assert.match(q(h, '[data-sub]').textContent, /Растение растёт/);
});

test('"Внимание ушло" without a task asks to return to the task', () => {
  const h = harness({ clock: true });
  start(h);
  h.click('#sheetBody [data-away]');
  assert.match(q(h, '[data-sub]').textContent, /^Бывает\. Вернись к задаче\n/);
});

test('parking: the thought is hidden, the box closes, nothing is saved to storage', () => {
  const h = harness({ clock: true });
  start(h);
  assert.equal(q(h, '[data-box]').hidden, true);
  h.click('#sheetBody [data-park]');
  assert.equal(q(h, '[data-box]').hidden, false);
  assert.match(text(h), /Мысли хранятся, пока открыта страница\./);
  h.input('#fPark', 'Call the bank');
  h.click('#sheetBody [data-put]');
  assert.equal(q(h, '[data-box]').hidden, true);
  assert.match(q(h, '[data-sub]').textContent, /Отложено\. Вернись к задаче\./);
  for (const [k, v] of h.store) assert.ok(!String(v).includes('Call the bank'), k);
  h.click('#sheetBody [data-park]');
  h.click('#sheetBody [data-put]');
  assert.equal(q(h, '[data-box]').hidden, false);
  h.click('#sheetBody [data-cancel]');
  assert.equal(q(h, '[data-box]').hidden, true);
});

test('result: plant, sitting cat, summary, returns and parked thoughts on one screen', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report', len: 10 });
  h.click('#sheetBody [data-away]');
  h.click('#sheetBody [data-park]'); h.input('#fPark', 'Call the bank'); h.click('#sheetBody [data-put]');
  finish(h);
  assert.equal(pose(h), 'sit');
  assert.match(text(h), /Спринт позади/);
  assert.match(text(h), /10 минут одной задачи/);
  assert.match(text(h), /Report/);
  assert.match(text(h), /Возвращений к задаче: 1/);
  assert.match(text(h), /Что вышло\?/);
  assert.match(text(h), /Call the bank/);
  assert.deepEqual(qa(h, '[data-res]').map(b => b.textContent), ['Сделано', 'Что-то сдвинулось', 'Не вышло, и это нормально']);
  assert.deepEqual(qa(h, '.sh-actions button').map(b => b.textContent), ['Передохнуть', 'Ещё спринт', 'Закончить']);
  assert.doesNotMatch(text(h), /Выращено|до и после/);
  assert.match(q(h, '.fplant').innerHTML, /class="bloom"|class="bd"/);
});

test('result: no returns line and no thoughts block when there were none', () => {
  const h = harness({ clock: true });
  start(h);
  finish(h);
  assert.doesNotMatch(text(h), /Возвращений|Что всплывало/);
  assert.equal(q(h, '[data-copy]'), null);
});

test('result: reply chips are optional, single-choice and save nothing', () => {
  const h = harness({ clock: true });
  start(h);
  finish(h);
  const keys = [...h.store.keys()].sort();
  assert.equal(q(h, '[data-reply]').hidden, true);
  h.click('#sheetBody [data-res="done"]');
  assert.match(q(h, '[data-rt]').textContent, /Закрыто\. Можно выдохнуть\./);
  assert.equal(q(h, '[data-five]').hidden, true);
  h.click('#sheetBody [data-res="moved"]');
  assert.equal(q(h, '[data-res="done"]').getAttribute('aria-pressed'), 'false');
  assert.match(q(h, '[data-rt]').textContent, /Сдвинулось/);
  h.click('#sheetBody [data-res="fail"]');
  assert.match(q(h, '[data-rt]').textContent, /Попробовать 5 минут\?/);
  assert.equal(q(h, '[data-five]').hidden, false);
  h.click('#sheetBody [data-res="fail"]');
  assert.equal(q(h, '[data-reply]').hidden, true);
  assert.deepEqual([...h.store.keys()].sort(), keys);
});

test('result: "try 5 minutes" starts a five-minute sprint on the same task', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report', len: 25 });
  finish(h);
  h.click('#sheetBody [data-res="fail"]');
  h.click('#sheetBody [data-five]'); h.timed();
  assert.equal(q(h, '.run-title').textContent, 'Report');
  assert.equal(q(h, '[data-time]').textContent, '5:00');
  assert.equal(raw(h, 'vdoh-focus-run').len, 5);
});

test('parked thoughts melt away on release and the list can be copied', async () => {
  const h = harness({ clock: true });
  let copied = '';
  h.context.navigator.clipboard = { writeText: async t => { copied = t; } };
  start(h);
  for (const t of ['one', 'two']) { h.click('#sheetBody [data-park]'); h.input('#fPark', t); h.click('#sheetBody [data-put]'); }
  finish(h);
  assert.equal(qa(h, '.focus-tl li').length, 2);
  h.click('#sheetBody [data-copy]'); await h.settle();
  assert.equal(copied, '— one\n— two');
  qa(h, '[data-rel]')[0].click(); h.flush();
  assert.ok(qa(h, '.focus-tl li')[0].classList.contains('melt'));
  qa(h, '[data-rel]')[1].click(); h.flush();
  assert.equal(qa(h, '.focus-tl li.melt').length, 2);
  h.timed();
  assert.equal(qa(h, '.focus-tl li').length, 0);
  assert.match(text(h), /Всё отпущено/);
  assert.equal(q(h, '[data-copy]'), null);
});

test('releasing one thought keeps the others in place', () => {
  const h = harness({ clock: true });
  start(h);
  for (const t of ['one', 'two', 'three']) { h.click('#sheetBody [data-park]'); h.input('#fPark', t); h.click('#sheetBody [data-put]'); }
  finish(h);
  qa(h, '[data-rel]')[1].click(); h.flush(); h.timed();
  assert.deepEqual(qa(h, '.focus-tl li span').map(x => x.textContent), ['one', 'three']);
  qa(h, '[data-rel]')[1].click(); h.flush(); h.timed();
  assert.deepEqual(qa(h, '.focus-tl li span').map(x => x.textContent), ['one']);
});

test('thoughts are escaped', () => {
  const h = harness({ clock: true });
  start(h, { task: '<b>x</b>' });
  h.click('#sheetBody [data-park]'); h.input('#fPark', '<img src=x>'); h.click('#sheetBody [data-put]');
  finish(h);
  assert.equal(q(h, '.focus-tl img'), null);
  assert.equal(q(h, '.focus-sum b + span b'), null);
  assert.match(text(h), /<img src=x>/);
});

test('rest: three options with their own steps, no timer, stretching cat', () => {
  const h = harness({ clock: true });
  start(h);
  finish(h);
  h.click('#sheetBody [data-rest]');
  assert.equal(pose(h), 'stretch');
  assert.deepEqual(qa(h, '.focus-opt b').map(b => b.textContent), ['Взгляд вдаль', '3 длинных выдоха', 'Вода и окно']);
  assert.equal(q(h, '[data-time]'), null);
  const sizes = { eyes: 4, breath: 4, water: 3 };
  for (const [k, count] of Object.entries(sizes)) {
    h.click(`#sheetBody [data-r="${k}"]`);
    for (let i = 1; i <= count; i++) {
      assert.match(text(h), new RegExp(`шаг ${i} из ${count}`));
      assert.equal(q(h, '[data-next]').textContent, i === count ? 'Готово' : 'Дальше');
      h.click('#sheetBody [data-next]');
    }
    assert.match(text(h), /Передышка позади/);
    assert.deepEqual(qa(h, '.sh-actions button').map(b => b.textContent), ['Ещё спринт', 'Закончить']);
    h.click('#sheetBody [data-again]');
    start2(h);
  }
});
function start2(h) { assert(h.document.querySelector('#fTask')); h.click('#sheetBody [data-go]'); h.timed(); finish(h); h.click('#sheetBody [data-rest]'); }

test('rest: "Другая передышка" returns to the choice', () => {
  const h = harness({ clock: true });
  start(h); finish(h);
  h.click('#sheetBody [data-rest]'); h.click('#sheetBody [data-r="eyes"]');
  h.click('#sheetBody [data-other]');
  assert.equal(qa(h, '.focus-opt').length, 3);
});

test('the long break tip appears after the fourth sprint only', () => {
  const h = harness({ clock: true });
  start(h);
  for (let i = 1; i <= 4; i++) {
    finish(h);
    h.click('#sheetBody [data-rest]');
    if (i < 4) assert.doesNotMatch(text(h), /длинный перерыв/, String(i));
    else assert.match(text(h), /Это был четвёртый спринт\. Сделай длинный перерыв на 15–30 минут, лучше вдали от экрана\./);
    if (i < 4) { h.click('#sheetBody [data-r="eyes"]'); for (let k = 0; k < 4; k++) h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-again]'); h.click('#sheetBody [data-go]'); h.timed(); }
  }
});

test('"Ещё спринт" returns to setup with the same task and length', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report', len: 15 });
  finish(h);
  h.click('#sheetBody [data-again]');
  assert.equal(q(h, '#fTask').value, 'Report');
  assert.equal(q(h, '[data-w="15"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.store.get('vdoh-focus-run'), undefined);
});

test('early finish asks first, then leaves with no record', () => {
  const h = harness({ clock: true });
  start(h);
  assert.equal(q(h, '[data-confirm]').hidden, true);
  h.click('#sheetBody [data-end]');
  assert.equal(q(h, '[data-confirm]').hidden, false);
  assert.match(text(h), /Закончить раньше\? Растение не засчитается\./);
  h.click('#sheetBody [data-stay]');
  assert.equal(q(h, '[data-confirm]').hidden, true);
  assert.ok(raw(h, 'vdoh-focus-run'));
  h.click('#sheetBody [data-end]'); h.click('#sheetBody [data-quit]');
  assert.match(text(h), /Готово/);
  assert.equal(h.store.get('vdoh-focus-run'), undefined);
});

test('the intro offers to return to a running sprint and can drop it', () => {
  const h = harness({ clock: true });
  start(h);
  const h2 = harness({ clock: true, storage: { 'vdoh-focus-run': h.store.get('vdoh-focus-run') } });
  h2.context.appTest.openPractice('focus'); h2.flush();
  assert.match(text(h2), /Спринт идёт: осталось (24|25):/);
  assert.equal(q(h2, '[data-go]').textContent, 'Вернуться к спринту');
  h2.click('#sheetBody [data-focus-drop]');
  assert.equal(h2.store.get('vdoh-focus-run'), undefined);
  assert.equal(q(h2, '[data-go]').textContent, 'Начать практику');
  assert.equal(q(h2, '[data-focus-drop]'), null);
});

test('system Back does not destroy the sprint: it can be restored', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report' });
  h.history.back(); h.flush();
  assert.equal(q(h, '#fTask').value, 'Report');
  assert.ok(raw(h, 'vdoh-focus-run'));
  h.timed();
  h.history.forward(); h.flush();
  assert.ok(q(h, '[data-time]'));
});

test('the header sound button is hidden: the sprint has its own sound control', () => {
  const h = harness({ clock: true });
  open(h);
  assert.equal(h.document.querySelector('#sheetSound').hidden, true);
});

test('the plant counter is gone from "Моё" and old data is ignored on import', () => {
  const src = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert.doesNotMatch(src, /Выращенные растения|key: 'focus_'/);
  assert.match(src, /IGNORED_KEYS = \[[^\]]*'vdoh-plants'/);
  assert.doesNotMatch(src, /jset\('vdoh-plants'/);
});

test('export skips the running session and import accepts the settings key', () => {
  const src = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert.match(src, /filter\(k=>k!=='vdoh-focus-run'\)/);
  assert.match(src, /key === 'vdoh-focus'\) return isObj\(value\)/);
  assert.match(src, /IGNORED_KEYS = \[[^\]]*'vdoh-focus-run'/);
});

test('cats: three vector files, one body tone, and the dark theme lightens them', () => {
  const tones = [];
  for (const f of ['sit', 'sleep', 'stretch']) {
    const svg = fs.readFileSync(path.join(root, `img/focus/cat-${f}.svg`), 'utf8');
    assert.match(svg, /^<svg [^>]*viewBox="[\d. ]+"/);
    assert.doesNotMatch(svg, /width="|height="|<script|onload/i);
    tones.push(svg.includes('#1b1b1b'));
    assert.doesNotMatch(svg, /#2b2a2b|#1e1e1e/i);
  }
  assert.deepEqual(tones, [true, true, true]);
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /\[data-theme="dark"\] \.fcat \{ filter: brightness\(2\.4\) contrast\(\.9\); \}/);
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const f of ['sit', 'sleep', 'stretch']) assert.ok(sw.includes(`/img/focus/cat-${f}.svg`));
});

test('the card text no longer promises 25 + 5 and mentions the new buttons', () => {
  const h = harness();
  const p = h.context.appTest.practices.find(x => x.id === 'focus');
  assert.doesNotMatch(p.desc + p.how.join(' ') + p.why, /5 минут отдыха|25 минут работы/);
  assert.match(p.how.join(' '), /Внимание ушло/);
  assert.match(p.how.join(' '), /Мысль мешает/);
});
