const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');

const root = path.join(__dirname, '../..');
const sheet = h => h.document.querySelector('#sheet');
const stored = (h, k) => JSON.parse(h.store.get(k) || 'null');
const open = h => { h.context.appTest.openPractice('cocoon', { start: true }); h.flush(); };
const next = h => { open(h); h.click('#sheetBody [data-next]'); };
const ev = (h, el, type) => el.dispatchEvent(new h.document.defaultView.Event(type, { bubbles: true }));
const setRange = (h, sel, v, type = 'change') => { const el = h.document.querySelector(sel); el.value = String(v); ev(h, el, 'input'); if (type) ev(h, el, type); };
const tick = () => new Promise(r => setImmediate(r));
const fakeCtx = h => {
  const made = { sources: [], gains: [], shaped: [], now: 0, ramps: [], cancels: 0 };
  const ctx = { sampleRate: 8, get currentTime() { return made.now; }, destination: {}, state: 'running',
    createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => { const n = { connect() {}, started: 0, stopped: 0, start() { this.started++; }, stop() { this.stopped++; } }; made.sources.push(n); return n; },
    createGain: () => { const g = { connect() {}, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime(v, t) { made.ramps.push([v, t]); }, cancelScheduledValues() { made.cancels++; }, setTargetAtTime() {} } }; made.gains.push(g); return g; } };
  h.context.AudioKit.ensure = () => ctx;
  h.context.AudioKit.shaped = kind => { const n = { kind, connect() {}, started: 0, stopped: 0, start() { this.started++; }, stop() { this.stopped++; } }; made.shaped.push(n); return { src: n, out: { connect() {} } }; };
  return made;
};

test('settings are saved and restored on the next launch', () => {
  const h = harness(); next(h);
  h.click('#sheetBody [data-g] [data-v="sound"]'); h.click('#sheetBody [data-k] [data-v="sea"]');
  setRange(h, '#cocoonMins', 45); setRange(h, '#cocoonVol', 25);
  assert.deepEqual(stored(h, 'vdoh-cocoon'), { kind: 'sea', mins: 45, vol: .25, bell: false });
  const h2 = harness({ storage: { 'vdoh-cocoon': h.store.get('vdoh-cocoon') } }); next(h2);
  assert.equal(h2.document.querySelector('[data-g] [data-v="sound"]').getAttribute('aria-selected'), 'true');
  assert.equal(h2.document.querySelector('[data-k] [data-v="sea"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h2.document.querySelector('#cocoonMins').value, '45');
  assert.equal(h2.document.querySelector('[data-mins]').textContent, '45 минут');
  assert.equal(h2.document.querySelector('#cocoonVol').value, '25');
});

test('broken saved settings fall back to defaults', () => {
  for (const raw of ['[1', 'null', '[]', JSON.stringify({ kind: 'fire', mins: 7, vol: 9 }), JSON.stringify({ kind: '<b>', mins: '10', vol: 'x' }), JSON.stringify({ kind: 'pink', mins: 65, vol: 0 }), JSON.stringify({ mins: 12.5 })]) {
    const h = harness({ storage: { 'vdoh-cocoon': raw } }); next(h);
    assert.equal(h.document.querySelector('[data-g] [data-v="noise"]').getAttribute('aria-selected'), 'true', raw);
    assert.equal(h.document.querySelector('[data-k] [data-v="pink"]').getAttribute('aria-pressed'), 'true', raw);
    assert.equal(h.document.querySelector('#cocoonMins').value, '10', raw);
    assert.equal(h.document.querySelector('#cocoonVol').value, '70', raw);
    assert.deepEqual(h.errors, [], raw);
  }
});

test('old saved durations stay valid', () => {
  for (const m of [10, 20, 30]) {
    const h = harness({ storage: { 'vdoh-cocoon': JSON.stringify({ kind: 'rain', mins: m, vol: .5 }) } }); next(h);
    assert.equal(h.document.querySelector('#cocoonMins').value, String(m));
    assert.equal(h.document.querySelector('[data-g] [data-v="sound"]').getAttribute('aria-selected'), 'true');
  }
});

test('noises and sounds are separate groups with their own tiles and icons', () => {
  const h = harness(); next(h);
  const tiles = () => [...h.document.querySelectorAll('[data-k] [data-v]')].map(b => b.dataset.v);
  assert.deepEqual(tiles(), ['white', 'pink', 'brown']);
  assert.ok([...h.document.querySelectorAll('[data-k] .viz')].every(b => b.querySelector('svg path')));
  assert.ok(h.document.querySelector('#sheetBody [data-k]').classList.contains('cocoon-3'));
  h.click('#sheetBody [data-g] [data-v="sound"]');
  assert.deepEqual(tiles(), ['rain', 'storm', 'sea', 'river', 'train']);
  assert.ok(!h.document.querySelector('#sheetBody [data-k]').classList.contains('cocoon-3'));
  assert.ok([...h.document.querySelectorAll('[data-k] .viz')].every(b => b.querySelector('svg path')));
  assert.equal(h.document.querySelector('[data-k] [data-v="rain"]').getAttribute('aria-pressed'), 'true');
  h.click('#sheetBody [data-g] [data-v="noise"]');
  assert.deepEqual(tiles(), ['white', 'pink', 'brown']);
  assert.equal(h.document.querySelector('[data-k] [data-v="pink"]').getAttribute('aria-pressed'), 'true');
});

test('every kind has a note that follows the choice', () => {
  const h = harness(); next(h);
  const note = () => h.document.querySelector('[data-note]').textContent;
  assert.equal(note(), 'Мягче белого, похож на ровный шелест. Подходит большинству.');
  h.click('[data-k] [data-v="white"]'); assert.equal(note(), 'Яркий и ровный, хорошо перекрывает резкие звуки.');
  h.click('[data-k] [data-v="brown"]'); assert.equal(note(), 'Низкий и глухой, как далёкий гул. Самый мягкий.');
  h.click('[data-g] [data-v="sound"]'); assert.equal(note(), 'Ровный шелест дождя.');
  for (const k of ['storm', 'sea', 'river', 'train']) { h.click(`[data-k] [data-v="${k}"]`); assert.ok(note().length > 10, k); }
});

test('duration slider: 5 to 60 minutes in steps of five, 60 is an hour', () => {
  const h = harness(); next(h);
  const r = h.document.querySelector('#cocoonMins');
  assert.deepEqual(['min', 'max', 'step'].map(a => r.getAttribute(a)), ['5', '60', '5']);
  setRange(h, '#cocoonMins', 5, null); assert.equal(h.document.querySelector('[data-mins]').textContent, '5 минут');
  setRange(h, '#cocoonMins', 60, null); assert.equal(h.document.querySelector('[data-mins]').textContent, '1 час');
  assert.equal(r.getAttribute('aria-valuetext'), '1 час');
});

test('the noise screen and the finish are dark, the checklist is light', () => {
  const h = harness(); open(h);
  assert.ok(!sheet(h).classList.contains('night'));
  h.click('#sheetBody [data-next]'); assert.ok(sheet(h).classList.contains('night'));
  h.click('[data-practice-back]'); assert.ok(!sheet(h).classList.contains('night'));
  h.click('#sheetBody [data-next]'); assert.ok(sheet(h).classList.contains('night'));
  h.click('#sheetBody [data-done]'); assert.ok(sheet(h).classList.contains('night'));
  assert.deepEqual(h.errors, []);
});

test('the audio context is held while sound plays and released on stop and on leaving', () => {
  const h = harness(), calls = []; fakeCtx(h); h.context.AudioKit.hold = on => calls.push(on);
  next(h);
  h.click('#sheetBody [data-play]'); assert.equal(calls[calls.length - 1], true);
  h.click('#sheetBody [data-play]'); assert.equal(calls[calls.length - 1], false);
  h.click('#sheetBody [data-play]'); assert.equal(calls[calls.length - 1], true);
  h.click('[data-practice-back]'); assert.equal(calls[calls.length - 1], false);
});

test('noise plays from the generated stereo loop, each kind in its own shape', () => {
  const h = harness(), made = fakeCtx(h); next(h);
  for (const k of ['white', 'pink', 'brown']) { h.click(`[data-k] [data-v="${k}"]`); h.click('#sheetBody [data-play]'); }
  assert.deepEqual(made.shaped.map(n => n.kind), ['white', 'pink', 'brown']);
  assert.ok(made.shaped.every(n => n.started === 1 && n.stopped === 1));
});

test('a recorded sound plays as a loop with its gain and a loading note', async () => {
  const h = harness(), made = fakeCtx(h), buf = { decoded: true }, asked = []; let ok;
  h.context.AudioKit.sample = k => { asked.push(k); return new Promise(r => { ok = r; }); };
  next(h); h.click('[data-g] [data-v="sound"]'); h.click('[data-k] [data-v="storm"]');
  h.frame(); assert.equal(h.document.querySelector('#sheetBody [data-note]').textContent, 'Загружаю звук…');
  ok(buf); await tick(); await tick();
  const n = made.sources[made.sources.length - 1];
  assert.deepEqual(asked, ['storm']); assert.equal(n.buffer, buf); assert.equal(n.loop, true); assert.equal(n.started, 1);
  assert.ok(made.gains.some(g => g.gain.value === 1.26));
  h.frame(); assert.equal(h.document.querySelector('#sheetBody [data-note]').textContent, 'Дождь и далёкие мягкие раскаты, без резких ударов.');
  assert.deepEqual(h.errors, []);
});

test('rain is boosted to the common level', async () => {
  const h = harness(), made = fakeCtx(h);
  h.context.AudioKit.sample = () => Promise.resolve({});
  next(h); h.click('[data-g] [data-v="sound"]'); h.click('#sheetBody [data-play]'); await tick(); await tick();
  assert.ok(made.gains.some(g => g.gain.value === 2));
});

test('a failed download stops the sound with a message and does not play anything', async () => {
  const h = harness(), made = fakeCtx(h);
  h.context.AudioKit.sample = () => Promise.reject(new Error('offline'));
  next(h); h.click('[data-g] [data-v="sound"]'); h.click('#sheetBody [data-play]'); await tick(); await tick();
  assert.equal(made.sources.filter(s => s.started).length, 0);
  assert.equal(h.document.querySelector('#sheetBody [data-play]').getAttribute('aria-label'), 'Включить');
  assert.match(h.document.body.textContent, /Не удалось загрузить звук/);
  assert.deepEqual(h.errors, []);
});

test('a late file does not start after the sound was stopped or changed', async () => {
  const h = harness(), made = fakeCtx(h); let ok;
  h.context.AudioKit.sample = () => new Promise(r => { ok = r; });
  next(h); h.click('[data-g] [data-v="sound"]'); h.click('[data-k] [data-v="sea"]');
  h.click('#sheetBody [data-play]');
  ok({ decoded: true }); await tick(); await tick();
  assert.equal(made.sources.filter(s => s.started).length, 0);
  assert.deepEqual(h.errors, []);
});

test('changing the duration while playing restarts only the countdown, not the sound', () => {
  const h = harness(), made = fakeCtx(h); next(h);
  h.click('#sheetBody [data-play]'); assert.equal(made.shaped.length, 1);
  made.now = 100; made.ramps.length = 0;
  setRange(h, '#cocoonMins', 30);
  assert.equal(made.shaped.length, 1); assert.equal(made.shaped[0].stopped, 0); assert.equal(made.cancels, 1);
  assert.ok(made.ramps.some(([v, t]) => v === 0 && t === 100 + 1800));
  h.frame(); assert.equal(h.document.querySelector('.practice-time').textContent, '30:00');
});

test('the fade-out is at most a fifth of a short session', () => {
  const h = harness(), made = fakeCtx(h); next(h);
  setRange(h, '#cocoonMins', 5); h.click('#sheetBody [data-play]');
  assert.ok(made.ramps.some(([v, t]) => v === 0 && t === 300));
});

test('the sound files exist, are small and every one is requested by audio.js', () => {
  const src = fs.readFileSync(path.join(root, 'js/audio.js'), 'utf8');
  for (const name of ['storm-2', 'sea-2', 'river-2', 'train-2']) {
    assert(src.includes(`/audio/${name}.mp3`), name);
    const size = fs.statSync(path.join(root, `audio/${name}.mp3`)).size;
    assert(size > 500e3 && size < 2e6, name + ' ' + size);
  }
});

test('import accepts the cocoon settings key', () => {
  const src = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert.match(src, /key === 'vdoh-cocoon'\) return isObj\(value\)/);
});

test('the old address redirects to the new one and the practice is renamed', () => {
  assert.ok(fs.readFileSync(path.join(root, 'p/tihij-kokon/index.html'), 'utf8').includes('/p/zvukovoj-kokon/'));
  assert.ok(fs.readFileSync(path.join(root, 'p/zvukovoj-kokon/index.html'), 'utf8').includes('Звуковой кокон'));
  assert.ok(fs.existsSync(path.join(root, 'img/og/zvukovoj-kokon.png')));
});

test('the timer shows only digits in the top bar, the start button sits in the orb', () => {
  const h = harness(), made = fakeCtx(h); open(h);
  assert.ok(h.document.querySelector('.practice-time').hidden);
  h.click('#sheetBody [data-next]');
  const t = h.document.querySelector('.practice-time');
  assert.ok(!t.hidden); assert.equal(t.textContent, '10:00');
  assert.ok(h.document.querySelector('.practice-name').classList.contains('timed'));
  assert.ok(h.document.querySelector('#sheetBody .cocoon-orb[data-play]'));
  setRange(h, '#cocoonMins', 25); assert.equal(t.textContent, '25:00');
  h.click('#sheetBody [data-play]'); made.now = 7; h.frame();
  assert.match(t.textContent, /^24:5\d$/);
  h.click('#sheetBody [data-done]');
  assert.ok(t.hidden);
});

test('the finish screen stays dark', () => {
  const h = harness(); fakeCtx(h); next(h);
  h.click('#sheetBody [data-done]');
  assert.ok(sheet(h).classList.contains('night'));
  assert.ok(h.document.querySelector('#sheetBody .cover-done'));
});

test('switching the sound while playing keeps the countdown and swaps only the source', () => {
  const h = harness(), made = fakeCtx(h); next(h);
  setRange(h, '#cocoonMins', 10);
  h.click('#sheetBody [data-play]'); made.now = 120; h.frame();
  const t = h.document.querySelector('.practice-time'); assert.equal(t.textContent, '8:00');
  made.ramps.length = 0;
  h.click('[data-k] [data-v="brown"]'); made.now = 125; h.frame();
  assert.equal(made.shaped.length, 2); assert.equal(made.shaped[0].stopped, 1); assert.equal(made.shaped[1].started, 1);
  assert.equal(t.textContent, '7:55');
  assert.ok(!made.ramps.some(([v, tm]) => v === 0 && tm === 125 + 600));
  assert.deepEqual(h.errors, []);
});

test('the orb animates only while the sound plays', () => {
  const h = harness(); fakeCtx(h); next(h);
  const orb = () => h.document.querySelector('#sheetBody .cocoon-orb');
  assert.ok(!orb().classList.contains('playing'));
  h.click('#sheetBody [data-play]'); assert.ok(orb().classList.contains('playing'));
  h.click('#sheetBody [data-play]'); assert.ok(!orb().classList.contains('playing'));
});

test('the completion sound is saved, off by default and rings only when switched on', () => {
  const run = pre => {
    const h = harness({ storage: pre }), made = fakeCtx(h), rings = [], holds = [];
    h.context.AudioKit.chime = f => rings.push(f); h.context.AudioKit.hold = on => holds.push(on);
    next(h); setRange(h, '#cocoonMins', 5);
    return { h, made, rings, holds };
  };
  let r = run({}); assert.equal(r.h.document.querySelector('[data-bell]').hasAttribute('checked'), false);
  r.h.click('#sheetBody [data-play]'); r.made.now = 301; r.h.frame();
  assert.equal(r.rings.length, 0); assert.ok(r.h.document.querySelector('#sheetBody .cover-done'));
  r = run({}); const b = r.h.document.querySelector('[data-bell]'); b.checked = true; ev(r.h, b, 'change');
  assert.equal(stored(r.h, 'vdoh-cocoon').bell, true);
  r.h.click('#sheetBody [data-play]'); r.made.now = 301; r.h.frame();
  assert.equal(r.rings.length, 3); assert.ok(r.h.document.querySelector('#sheetBody .cover-done'));
  assert.notEqual(r.holds[r.holds.length - 1], false);
  r = run({ 'vdoh-cocoon': JSON.stringify({ kind: 'pink', mins: 5, vol: .7, bell: true }) });
  assert.equal(r.h.document.querySelector('[data-bell]').hasAttribute('checked'), true);
  r.h.click('#sheetBody [data-play]'); r.h.click('#sheetBody [data-done]');
  assert.equal(r.rings.length, 0);
});

test('a broken bell value falls back to off', () => {
  const h = harness({ storage: { 'vdoh-cocoon': JSON.stringify({ kind: 'pink', bell: 'yes' }) } }); next(h);
  assert.equal(h.document.querySelector('[data-bell]').hasAttribute('checked'), false);
});

test('choosing a sound starts it, while the tabs only switch the list', () => {
  const h = harness(), made = fakeCtx(h); next(h);
  const orb = () => h.document.querySelector('#sheetBody .cocoon-orb');
  h.click('#sheetBody [data-g] [data-v="sound"]'); assert.ok(!orb().classList.contains('playing'));
  h.click('#sheetBody [data-g] [data-v="noise"]'); assert.ok(!orb().classList.contains('playing'));
  h.click('[data-k] [data-v="brown"]');
  assert.ok(orb().classList.contains('playing')); assert.deepEqual(made.shaped.map(n => n.kind), ['brown']);
  h.click('[data-k] [data-v="brown"]'); assert.equal(made.shaped.length, 1);
  h.click('#sheetBody [data-play]'); assert.ok(!orb().classList.contains('playing'));
  h.click('[data-k] [data-v="white"]'); assert.ok(orb().classList.contains('playing'));
  assert.deepEqual(made.shaped.map(n => n.kind), ['brown', 'white']);
});

test('the settings can be hidden and shown with a pill button, the finish button stays', () => {
  const h = harness(); fakeCtx(h); next(h);
  const q = s => h.document.querySelector('#sheetBody ' + s), t = q('[data-toggle]');
  assert.equal(t.textContent, 'Скрыть настройки'); assert.equal(t.getAttribute('aria-expanded'), 'true');
  assert.ok(!q('[data-opts]').hidden);
  h.click('#sheetBody [data-toggle]');
  assert.ok(q('[data-opts]').hidden); assert.equal(t.textContent, 'Показать настройки'); assert.equal(t.getAttribute('aria-expanded'), 'false');
  assert.ok(q('[data-done]') && !q('[data-opts]').contains(q('[data-done]')));
  assert.ok(q('[data-opts]').contains(q('#cocoonMins')) && q('[data-opts]').contains(q('[data-bell]')));
  h.click('#sheetBody [data-toggle]'); assert.ok(!q('[data-opts]').hidden); assert.equal(t.textContent, 'Скрыть настройки');
});

test('the orb stylesheet rule that stops the animation beats the generic glow rule', () => {
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /\.flow-orb\.glow\.cocoon-orb:not\(\.playing\) b \{ animation: none; \}/);
  assert.match(css, /\.flow-orb\.cocoon-orb \{ width: min\(70vw, 280px\)/);
});
