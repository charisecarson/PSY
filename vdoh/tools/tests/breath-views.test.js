const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const root = path.resolve(__dirname, '../..');
const context = {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + ';this.breath = BREATH; this.keys = BREATH_VIEW_KEYS; this.goals = BREATH_GOALS;', context);
const KEYS = ['circle', 'dandelion', 'spiral', 'bubble', 'rings', 'water', 'rosette', 'particles', 'wave', 'lungs'];
const NEW = KEYS.filter(k => !['circle', 'wave', 'lungs'].includes(k));
const host = (h, key, root = '#heroPlayer') => h.document.querySelector(`${root} [data-v="${key}"]`);

test('ten views in the agreed order; unknown or removed saved values fall back to the circle', () => {
  assert.deepEqual([...context.keys], KEYS);
  for (const saved of ['shape', 'nonsense', '']) {
    const h = harness({ storage: { 'vdoh-viz': saved } });
    h.frame();
    assert.equal(host(h, 'circle').hasAttribute('hidden'), false);
    assert.equal(h.errors.length, 0);
  }
});

test('every view draws, changes with the breath, shows alone and builds only itself', () => {
  for (const key of KEYS) {
    const h = harness({ storage: { 'vdoh-viz': key } });
    for (let i = 0; i < 30; i++) h.frame();
    const a = host(h, key).innerHTML + host(h, key).getAttribute('style');
    for (let i = 0; i < 70; i++) h.frame();
    const b = host(h, key).innerHTML + host(h, key).getAttribute('style');
    if (key !== 'particles') assert.notEqual(a, b, key);
    for (const other of KEYS) assert.equal(host(h, other).hasAttribute('hidden'), other !== key, `${key}/${other}`);
    for (const other of NEW.filter(k => k !== key && k !== 'particles')) assert.equal(host(h, other).children.length, 0, `${key}/${other}`);
    assert.equal(h.errors.length, 0, key + h.errors.join());
  }
});

test('settings show ten tiles in two rows of five and switching views rebuilds only the chosen one', () => {
  const h = harness();
  for (let i = 0; i < 5; i++) h.frame();
  h.click('#heroPlayer [data-set]');
  const tiles = [...h.document.querySelectorAll('.vizes.vz [data-z]')];
  assert.deepEqual(tiles.map(t => t.dataset.z), KEYS);
  assert.equal(tiles.filter(t => t.getAttribute('aria-pressed') === 'true').length, 1);
  assert(tiles.every(t => t.querySelector('svg') && t.textContent.trim()));
  assert.deepEqual(tiles.map(t => t.textContent.trim()), ['Круг', 'Одуванчик', 'Спираль', 'Пузырь', 'Кольца', 'Вода', 'Розетка', 'Частицы', 'Волна', 'Лёгкие']);
  for (const key of KEYS) {
    h.click(`[data-z="${key}"]`);
    assert.equal(h.store.get('vdoh-viz'), key);
    h.frame();
    assert.equal(host(h, key).hasAttribute('hidden'), false);
    if (NEW.includes(key) && key !== 'particles') assert(host(h, key).children.length > 0, key);
  }
  h.click('[data-z="circle"]');
  for (const key of NEW.filter(k => k !== 'particles')) assert.equal(host(h, key).children.length, 0, key);
  assert.equal(h.errors.length, 0);
});

test('views follow rhythm changes and pause does not break them', () => {
  const h = harness({ storage: { 'vdoh-viz': 'dandelion' } });
  for (let i = 0; i < 40; i++) h.frame();
  h.click('#heroPlayer [data-set]');
  for (const [key] of context.goals) { h.click(`[data-r="${key}"]`); for (let i = 0; i < 10; i++) h.frame(); }
  h.click('#heroPlayer [data-play]');
  for (let i = 0; i < 40; i++) h.frame();
  h.click('#heroPlayer [data-play]');
  for (let i = 0; i < 10; i++) h.frame();
  assert.equal(h.errors.length, 0);
});

test('all four breathing practices inherit the saved view and show the same tiles without a rhythm choice', () => {
  const h = harness({ storage: { 'vdoh-viz': 'rosette' } });
  for (const id of ['exhale', 'box', 'sigh', 'relax']) {
    h.context.appTest.openPractice(id, { start: true }); h.flush(); h.frame();
    assert.equal(host(h, 'rosette', '#sheetBody').hasAttribute('hidden'), false);
    h.click('#sheetBody [data-set]');
    assert.deepEqual([...h.document.querySelectorAll('.vizes.vz [data-z]')].map(t => t.dataset.z), KEYS);
    assert.equal(h.document.querySelector('[data-r]'), null);
    h.click('[data-z="water"]'); h.frame();
    assert.equal(host(h, 'water', '#sheetBody').hasAttribute('hidden'), false);
    h.click('[data-z="rosette"]');
    h.context.appTest.closeSheet(null, true); h.flush();
  }
  assert.equal(h.errors.length, 0);
});

test('breathing practice cards show the rhythm unless the title already has it', () => {
  const h = harness();
  const practices = h.context.appTest.practices.filter(p => p.type === 'breath');
  assert.equal(practices.length, 4);
  for (const p of practices) {
    const b = context.breath[p.pattern];
    assert.equal(p.desc, p.id === 'relax' ? b.desc : `${b.desc} · ${b.count.replaceAll('-', '–')}`);
    assert(p.desc.length <= 40);
  }
  const p = practices.find(p => p.id === 'relax');
  assert.equal(p.slug, 'dyhanie-4-7-8');
  assert(p.want.includes('sleep'));
  const html = fs.readFileSync(path.join(root, 'p/dyhanie-4-7-8/index.html'), 'utf8');
  assert(html.includes('Дыхание 4–7–8'));
  assert(html.includes('canonical" href="https://vdoh.greendiz.ru/p/dyhanie-4-7-8/'));
  assert(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes('/p/dyhanie-4-7-8/'));
});

test('mood rhythm is called «Поднять настроение»', () => {
  assert.equal(context.goals[0][1], 'Поднять настроение');
  assert.equal(context.breath.mood.name, 'Поднять настроение');
  assert(!fs.readFileSync(path.join(root, 'js/data.js'), 'utf8').includes('Улучшить настроение'));
});

test('vibration label balances its lines and the view grid uses thin icons and small captions', () => {
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /\.switch > span:last-child \{ text-wrap: balance; \}/);
  assert.match(css, /\.snds \.viz svg \{[^}]*stroke-width: 1\.25/);
  assert.match(css, /\.vz \.viz \{ font-size: 11px; \}/);
});

const q = (h, sel, root = '#heroPlayer') => h.document.querySelector(`${root} ${sel}`);
const secs = key => context.breath[key].seq.reduce((s, x) => s + x[1], 0);
const cyclesOf = key => context.breath[key].cycles || Math.max(1, Math.round(context.breath[key].min * 60 / secs(key)));

test('every rhythm has a fixed session length and the practices use the same numbers', () => {
  assert.deepEqual(Object.fromEntries(Object.keys(context.breath).map(k => [k, cyclesOf(k)])), { long: 12, box: 11, relax: 4, mood: 30, even: 30, quick: 20, sigh: 7 });
  const h = harness();
  for (const p of h.context.appTest.practices.filter(p => p.type === 'breath')) {
    h.context.appTest.openPractice(p.id, { start: true }); h.flush(); h.frame();
    const n = cyclesOf(p.pattern), total = Math.round(n * secs(p.pattern));
    assert.equal(q(h, '[data-cycles]', '#sheetBody').textContent, `1/${n}`, p.id);
    assert.equal(q(h, '[data-time]', '#sheetBody').textContent, Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0'), p.id);
    assert.equal(q(h, '.bp-left', '#sheetBody'), null);
    assert(!/Осталось/.test(h.document.querySelector('#sheetBody').textContent), p.id);
    assert(p.id === 'sigh' || p.min * 60 - total < secs(p.pattern) + 1);
    h.context.appTest.closeSheet(null, true); h.flush();
  }
  assert.equal(h.errors.length, 0);
});

test('hero shows cycle counter without the word and total time counting down, then stops by itself', () => {
  const h = harness();
  h.frame();
  assert.equal(q(h, '[data-cycles]').textContent, '1/12');
  assert.equal(q(h, '[data-time]').textContent, '2:00');
  for (let i = 0; i < 300; i++) h.frame();
  const text = q(h, '[data-cycles]').textContent;
  assert.match(text, /^\d+\/12$/);
  assert(Number(text.split('/')[0]) > 1);
  assert.notEqual(q(h, '[data-time]').textContent, '2:00');
  for (let i = 0; i < 2300; i++) h.frame();
  assert.equal(q(h, '[data-cycles]').textContent, '12/12');
  assert.equal(q(h, '[data-time]').textContent, '0:00');
  assert([...h.document.querySelectorAll('#heroPlayer .bp-phases b')].every(b => b.style.transform === 'scaleX(1.000)'));
  assert.equal(q(h, '[data-play]').getAttribute('aria-label'), 'Продолжить');
  const frozen = q(h, '.bp-stage').innerHTML;
  for (let i = 0; i < 100; i++) h.frame();
  assert.equal(q(h, '[data-cycles]').textContent, '12/12');
  assert.equal(q(h, '[data-time]').textContent, '0:00');
  h.click('#heroPlayer [data-play]');
  for (let i = 0; i < 5; i++) h.frame();
  assert.equal(q(h, '[data-cycles]').textContent, '1/12');
  assert.equal(q(h, '[data-play]').getAttribute('aria-label'), 'Пауза');
  assert.equal(h.errors.length, 0);
  assert.notEqual(frozen, '');
});

test('pause freezes cycle and time, a new rhythm restarts the session with its own length', () => {
  const h = harness();
  for (let i = 0; i < 400; i++) h.frame();
  h.click('#heroPlayer [data-play]');
  const a = q(h, '[data-time]').textContent + q(h, '[data-cycles]').textContent;
  for (let i = 0; i < 60; i++) h.frame();
  assert.equal(q(h, '[data-time]').textContent + q(h, '[data-cycles]').textContent, a);
  h.click('#heroPlayer [data-set]');
  for (const [key] of context.goals) {
    h.click(`[data-r="${key}"]`); h.frame();
    assert.equal(q(h, '[data-cycles]').textContent, `1/${cyclesOf(key)}`, key);
    const total = cyclesOf(key) * secs(key);
    assert.equal(q(h, '[data-time]').textContent, Math.floor(total / 60) + ':' + String(Math.round(total % 60)).padStart(2, '0'), key);
  }
  assert.equal(h.errors.length, 0);
});

test('phase strip has one proportional segment per phase and fills along the cycle', () => {
  const h = harness();
  h.click('#heroPlayer [data-set]');
  for (const [key] of context.goals) {
    h.click(`[data-r="${key}"]`); h.frame();
    const segs = [...h.document.querySelectorAll('#heroPlayer .bp-phases span')];
    assert.deepEqual(segs.map(s => Number(s.style.flex.split(' ')[0])), Array.from(context.breath[key].seq, x => x[1]), key);
    assert(segs.every(s => s.textContent === '' && s.querySelector('b')));
  }
  h.click('[data-r="long"]');
  for (let i = 0; i < 80; i++) h.frame();
  const fills = [...h.document.querySelectorAll('#heroPlayer .bp-phases b')].map(b => Number(b.style.transform.match(/[\d.]+/)[0]));
  assert(fills.some(f => f > 0));
  assert(fills.some(f => f === 0) || fills.every(f => f === 1));
  const bar = h.document.querySelector('#heroPlayer .bp-controls').nextElementSibling;
  assert(bar.classList.contains('bp-phases'));
});

test('vibration label is short with a small second line, water draws soft waves with a thin rim', () => {
  const h = harness({ storage: { 'vdoh-viz': 'water' }, vibrate: true });
  for (let i = 0; i < 5; i++) h.frame();
  const waves = [...h.document.querySelectorAll('#heroPlayer .wt-w')];
  assert.equal(waves.length, 2);
  assert(waves.every(w => /Q70 0/.test(w.getAttribute('d')) && w.getAttribute('transform') === 'translate(0 -28)'));
  const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
  assert.match(css, /\.wt-rim \{[^}]*stroke-width: 1\.5/);
  const js = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(js.includes('<span>Вибрация при смене фаз<small>Можно закрыть глаза</small></span>'));
  assert(!js.includes('Вибрация на смене вдоха'));
});
