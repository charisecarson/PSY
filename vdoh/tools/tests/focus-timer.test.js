const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const MIN = 60000;
const body = h => h.document.querySelector('#sheetBody');
const q = (h, sel) => body(h).querySelector(sel);
const qa = (h, sel) => [...body(h).querySelectorAll(sel)];
const time = h => q(h, '[data-time]').textContent;
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
function start(h, { task = '', len } = {}) {
  h.startPractice('focus');
  if (task) h.input('#fTask', task);
  if (len) h.click(`#sheetBody [data-w="${len}"]`);
  h.click('#sheetBody [data-go]');
  h.timed();
}
function audio() {
  const calls = [];
  const gain = () => ({ gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} });
  const ctx = { currentTime: 0, destination: {}, createGain: gain, createBufferSource: () => ({ start() {}, stop() {}, connect() {} }) };
  return {
    calls,
    ensure: () => ctx,
    hold: on => calls.push(['hold', on]),
    holdLater: ms => calls.push(['holdLater', ms]),
    sample: k => { calls.push(['sample', k]); return Promise.resolve({}); },
    shaped: k => { calls.push(['shaped', k]); return { src: { start() {}, stop() {}, connect() {} }, out: { connect() {} } }; },
    chime: f => calls.push(['chime', f]), tap() {}, tone() {}
  };
}

test('the timer follows the wall clock: time away from the screen still counts', () => {
  const h = harness({ clock: true });
  start(h);
  assert.equal(time(h), '25:00');
  h.jump(10 * MIN); h.timed();
  assert.match(time(h), /^1[45]:/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the end time is saved and the record holds no thoughts', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Report', len: 15 });
  const rec = raw(h, 'vdoh-focus-run');
  assert.equal(rec.len, 15);
  assert.equal(rec.task, 'Report');
  assert.equal(rec.rem, null);
  assert.ok(Math.abs(rec.end - h.context.Date.now() - 15 * MIN) < 1000);
});

test('pause stops the countdown and does not count the paused time', () => {
  const h = harness({ clock: true });
  start(h);
  h.jump(5 * MIN); h.timed();
  h.click('#sheetBody [data-pause]');
  const rec = raw(h, 'vdoh-focus-run');
  assert.equal(rec.end, null);
  assert.ok(rec.rem > 19 * MIN && rec.rem <= 20 * MIN);
  h.jump(30 * MIN); h.timed();
  assert.match(time(h), /^20:/);
  h.click('#sheetBody [data-pause]'); h.timed();
  assert.match(time(h), /^(19:5|20:0)/);
  assert.notEqual(raw(h, 'vdoh-focus-run').end, null);
});

test('after a reload the session is restored with the right remaining time', () => {
  const h = harness({ clock: true });
  start(h, { task: 'Essay', len: 45 });
  h.jump(10 * MIN);
  const h2 = harness({ clock: true, storage: { 'vdoh-focus-run': h.store.get('vdoh-focus-run') } });
  h2.startPractice('focus');
  assert.match(time(h2), /^(44|45):/);
  assert.match(q(h2, '.run-title').textContent, /Essay/);
  assert.equal(h2.errors.length, 0, String(h2.errors));
});

test('a paused session is restored paused', () => {
  const h = harness({ clock: true });
  start(h);
  h.click('#sheetBody [data-pause]');
  const h2 = harness({ clock: true, storage: { 'vdoh-focus-run': h.store.get('vdoh-focus-run') } });
  h2.startPractice('focus');
  assert.match(time(h2), /^(24|25):/);
  assert.equal(q(h2, '.fscene').getAttribute('data-pose'), 'stretch');
  assert.match(body(h2).textContent, /Пауза/);
});

test('a sprint that ended while the page was closed shows the result once', () => {
  const h = harness({ clock: true });
  start(h, { len: 10 });
  const saved = h.store.get('vdoh-focus-run');
  const rec = JSON.parse(saved); rec.end = h.context.Date.now() - 20 * 60000;
  const h2 = harness({ clock: true, storage: { 'vdoh-focus-run': JSON.stringify(rec) } });
  h2.startPractice('focus');
  assert.match(body(h2).textContent, /Спринт позади/);
  assert.match(body(h2).textContent, /10 минут одной задачи/);
  assert.equal(h2.store.get('vdoh-focus-run'), undefined);
});

test('a session older than three hours is dropped', () => {
  const h = harness({ clock: true });
  start(h);
  const rec = JSON.parse(h.store.get('vdoh-focus-run')); rec.end = h.context.Date.now() - 4 * 3600 * 1000;
  const h2 = harness({ clock: true, storage: { 'vdoh-focus-run': JSON.stringify(rec) } });
  h2.startPractice('focus');
  assert(h2.document.querySelector('#fTask'));
});

test('broken session records are ignored', () => {
  for (const bad of ['{', '[]', '{"v":1}', JSON.stringify({ v: 1, len: 7, task: '', end: Date.now() + 1000, rem: null, returns: 0, n: 0 }), JSON.stringify({ v: 1, len: 25, task: 5, end: Date.now() + 1000, rem: null, returns: 0, n: 0 }), JSON.stringify({ v: 1, len: 25, task: '', end: null, rem: 0, returns: 0, n: 0 })]) {
    const h = harness({ clock: true, storage: { 'vdoh-focus-run': bad } });
    h.startPractice('focus');
    assert(h.document.querySelector('#fTask'), bad);
    assert.equal(h.errors.length, 0, String(h.errors));
  }
});

test('the end of the sprint rings the bell and clears the record', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  start(h, { len: 5 });
  h.jump(5 * MIN + 100); h.timed();
  assert.match(body(h).textContent, /Спринт позади/);
  assert.equal(h.store.get('vdoh-plants'), undefined);
  assert.equal(h.store.get('vdoh-focus-run'), undefined);
  assert.equal(a.calls.filter(c => c[0] === 'chime').length, 3);
  h.timed();
});

test('no bell when it is turned off or when the end was missed', () => {
  let h = harness({ clock: true }); let a = audio(); h.context.AudioKit = a;
  h.startPractice('focus'); { const b = q(h, '[data-bell]'); b.checked = false; b.dispatchEvent(new h.context.Event('change', { bubbles: true })); h.flush(); } h.click('#sheetBody [data-go]');
  h.jump(26 * MIN); h.timed();
  assert.equal(a.calls.filter(c => c[0] === 'chime').length, 0);
  h = harness({ clock: true }); a = audio(); h.context.AudioKit = a;
  start(h, { len: 5 });
  h.jump(60 * MIN); h.timed();
  assert.match(body(h).textContent, /Спринт позади/);
  assert.equal(a.calls.filter(c => c[0] === 'chime').length, 0);
});

test('background sound keeps the page alive during the sprint and releases it after', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  h.startPractice('focus');
  h.click('#sheetBody [data-bg="pink"]');
  h.click('#sheetBody [data-go]'); h.timed();
  assert.ok(a.calls.some(c => c[0] === 'hold' && c[1] === true));
  assert.ok(a.calls.some(c => c[0] === 'shaped' && c[1] === 'pink'));
  h.click('#sheetBody [data-pause]');
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', false]);
  h.click('#sheetBody [data-pause]');
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', true]);
  h.jump(25 * MIN + 100); h.timed();
  assert.ok(a.calls.some(c => c[0] === 'holdLater'));
});

test('sound samples are used for rain and the sound button mutes and unmutes', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  h.startPractice('focus'); h.click('#sheetBody [data-bg="rain"]'); h.click('#sheetBody [data-go]'); h.timed();
  assert.ok(a.calls.some(c => c[0] === 'sample' && c[1] === 'rain'));
  const snd = q(h, '[data-snd]');
  assert.equal(snd.getAttribute('aria-pressed'), 'true');
  h.click('#sheetBody [data-snd]');
  assert.equal(q(h, '[data-snd]').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', false]);
});

test('without a background the sound button is off, opens the settings and nothing plays', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  start(h);
  assert.equal(q(h, '[data-snd]').getAttribute('aria-pressed'), 'false');
  assert.ok(!a.calls.some(c => c[0] === 'hold' && c[1] === true));
  assert.equal(q(h, '[data-sndbox]').hidden, true);
  h.click('#sheetBody [data-snd]');
  assert.equal(q(h, '[data-sndbox]').hidden, false);
});

test('setup: choosing a background plays it at once, volume is live, "no background" stops it', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  let level = null;
  const ctx = a.ensure(); const make = ctx.createGain; ctx.createGain = () => { const g = make(); level = level || g; return g; };
  h.startPractice('focus');
  assert.ok(!a.calls.some(c => c[0] === 'shaped' || c[0] === 'sample' || (c[0] === 'hold' && c[1])));
  h.click('#sheetBody [data-bg="pink"]');
  assert.deepEqual(a.calls.filter(c => c[0] === 'shaped'), [['shaped', 'pink']]);
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', true]);
  const vol = q(h, '#fVol'); vol.value = '80'; vol.dispatchEvent(new h.context.Event('input', { bubbles: true })); h.flush();
  assert.equal(level.gain.value, .8);
  h.click('#sheetBody [data-bg="rain"]');
  assert.ok(a.calls.some(c => c[0] === 'sample' && c[1] === 'rain'));
  h.click('#sheetBody [data-bg=""]');
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', false]);
});

test('setup: the preview keeps playing into the sprint without a restart', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  h.startPractice('focus');
  h.click('#sheetBody [data-bg="pink"]');
  h.click('#sheetBody [data-go]'); h.timed();
  assert.equal(a.calls.filter(c => c[0] === 'shaped').length, 1);
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', true]);
});

test('sprint: the sound settings change the background and the volume live and are remembered', () => {
  const h = harness({ clock: true });
  const a = audio(); h.context.AudioKit = a;
  start(h);
  assert.equal(q(h, '[data-sndbox]').hidden, true);
  h.click('#sheetBody [data-sndset]');
  assert.equal(q(h, '[data-sndbox]').hidden, false);
  assert.deepEqual(qa(h, '[data-sbg]').map(b => b.textContent), ['Без фона', 'Дождь', 'Гроза', 'Море', 'Река', 'Поезд', 'Белый шум', 'Розовый шум', 'Коричневый шум']);
  h.click('#sheetBody [data-sbg="brown"]');
  assert.deepEqual(a.calls.filter(c => c[0] === 'shaped'), [['shaped', 'brown']]);
  assert.equal(q(h, '[data-snd]').getAttribute('aria-pressed'), 'true');
  assert.equal(raw(h, 'vdoh-focus').kind, 'brown');
  assert.equal(raw(h, 'vdoh-focus-run').kind, 'brown');
  h.click('#sheetBody [data-sbg="rain"]');
  assert.ok(a.calls.some(c => c[0] === 'sample' && c[1] === 'rain'));
  const vol = q(h, '#fSndVol'); vol.value = '65'; vol.dispatchEvent(new h.context.Event('change', { bubbles: true })); h.flush();
  assert.equal(raw(h, 'vdoh-focus').vol, .65);
  h.click('#sheetBody [data-sbg=""]');
  assert.equal(q(h, '[data-snd]').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(a.calls.filter(c => c[0] === 'hold').pop(), ['hold', false]);
});

test('sprint: controls are one row (sound, pause, settings) and "Закончить" is on its own row', () => {
  const h = harness({ clock: true });
  start(h);
  assert.deepEqual(qa(h, '.run-controls button').map(b => b.getAttribute('data-snd') !== null ? 'snd' : b.getAttribute('data-pause') !== null ? 'pause' : 'set'), ['snd', 'pause', 'set']);
  assert.equal(q(h, '.run-controls [data-end]'), null);
  assert.equal(q(h, '.focus-endrow [data-end]').textContent, 'Закончить');
});

test('no plant counter anywhere', () => {
  const h = harness({ clock: true, storage: { 'vdoh-plants': '3' } });
  start(h, { len: 5 });
  h.jump(5 * MIN + 100); h.timed();
  assert.match(body(h).textContent, /Спринт позади/);
  assert.equal(h.store.get('vdoh-plants'), '3');
  assert.doesNotMatch(body(h).textContent, /растени[йяю] выращено|Выращено/);
});
