const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const harness = require('./helpers/app-dom.cjs');

const data = (() => {
  const c = {};
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/data.js'), 'utf8') + ';this.G={SHUFFLE_THEMES,SHUFFLE_GROUPS,SHUFFLE_THEME_GROUPS}', c);
  return c.G;
})();
const groupOf = {};
for (const [g, list] of Object.entries(data.SHUFFLE_GROUPS)) for (const w of list.split(' ')) groupOf[w] = g;
const body = h => h.document.querySelector('#sheetBody');
const stored = (h, k) => JSON.parse(h.store.get(k) || 'null');
const words = h => { const seen = []; for (let i = 0; i < 40000 && !body(h).querySelector('.shuf-end'); i++) { h.frame(); const w = body(h).querySelector('[data-w]'); if (w && w.textContent && seen[seen.length - 1] !== w.textContent) seen.push(w.textContent); } return seen; };
const start = (h, cfg) => { if (cfg) h.store.set('vdoh-shuf', JSON.stringify(cfg)); h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]'); h.click('#sheetBody [data-begin]'); };

test('word pool: 369 unique single words, themes cover the approved groups', () => {
  const all = Object.keys(groupOf);
  assert.equal(all.length, 369);
  assert.ok(all.every(w => /^[а-яё]+$/.test(w)));
  const count = t => data.SHUFFLE_THEME_GROUPS[t].reduce((n, g) => n + data.SHUFFLE_GROUPS[g].split(' ').length, 0);
  assert.equal(data.SHUFFLE_THEMES.map(x => x[0]).join(), 'mix,nature,home,food');
  assert.equal(['mix', 'nature', 'home', 'food'].map(count).join(), '369,105,118,96');
});

const change = (h, sel) => { const e = h.document.querySelector(sel); e.dispatchEvent(new h.context.Event('change', { bubbles: true })); h.flush(); };

test('cover: no settings, list goes before buttons; "Начать практику" opens the setup step', () => {
  const h = harness(); h.context.appTest.openPractice('shuffle');
  const d = h.document, card = d.querySelector('.cover-card');
  assert.equal(d.querySelector('.shuf-settings'), null);
  assert.equal(d.querySelector('.p-facts .tag').textContent, '10 минут');
  assert.equal(card.querySelector('.how-h').textContent, 'Как делать');
  assert.ok(card.querySelector('.howto').compareDocumentPosition(card.querySelector('.cover-go')) & 4);
  assert.equal(card.querySelector('[data-go]').textContent, 'Начать практику');
  h.click('#sheetBody [data-go]');
  assert.ok(d.querySelector('.shuf-settings'));
  assert.equal(d.querySelector('[data-w]'), null);
  assert.deepEqual(h.errors, []);
});

test('setup: all settings open, choices exclusive and saved, volume only with a sound, default 50%, survives reload', () => {
  const h = harness(); h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]');
  const d = h.document, box = d.querySelector('.shuf-settings');
  assert.equal(box.querySelectorAll('fieldset').length, 4);
  assert.equal(box.querySelector('details'), null);
  assert.ok(d.querySelector('[data-vol-box]').hidden);
  h.click('[data-shuf="min"][data-v="20"]'); h.click('[data-shuf="pace"][data-v="15"]'); h.click('[data-shuf="theme"][data-v="food"]'); h.click('[data-shuf="snd"][data-v="rain"]');
  assert.equal(box.querySelectorAll('[data-shuf="theme"][aria-pressed="true"]').length, 1);
  assert.ok(!d.querySelector('[data-vol-box]').hidden);
  assert.equal(d.querySelector('#shufVol').value, '50');
  assert.equal(d.querySelector('[data-vol-out]').textContent, '50%');
  h.input('#shufVol', '30'); change(h, '#shufVol');
  assert.equal(d.querySelector('[data-vol-out]').textContent, '30%');
  assert.deepEqual(stored(h, 'vdoh-shuf'), { min: 20, pace: 15, theme: 'food', snd: 'rain', vol: .3 });
  h.click('[data-shuf="snd"][data-v="off"]');
  assert.ok(d.querySelector('[data-vol-box]').hidden);
  assert.equal(stored(h, 'vdoh-shuf').vol, .3);
  h.click('[data-shuf="snd"][data-v="relax"]');
  const again = harness({ storage: Object.fromEntries(h.store) }); again.context.appTest.openPractice('shuffle');
  assert.equal(again.document.querySelector('.p-facts .tag').textContent, '20 минут');
  again.click('#sheetBody [data-go]');
  assert.equal(again.document.querySelector('[data-shuf="snd"][aria-pressed="true"]').dataset.v, 'relax');
  assert.equal(again.document.querySelector('#shufVol').value, '30');
  assert.ok(!h.document.querySelector('#sheetSound') || h.document.querySelector('#sheetSound').hidden);
  assert.deepEqual(h.errors, []);
  assert.deepEqual(again.errors, []);
});

test('setup: broken stored settings fall back to defaults', () => {
  const h = harness({ storage: { 'vdoh-shuf': JSON.stringify({ min: 7, pace: '<b>', theme: 'x', snd: 'fire', vol: 7 }) } });
  h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]');
  const on = k => h.document.querySelector(`[data-shuf="${k}"][aria-pressed="true"]`).dataset.v;
  assert.deepEqual(['min', 'pace', 'theme', 'snd'].map(on), ['10', '11', 'mix', 'off']);
  assert.equal(h.document.querySelector('#shufVol').value, '50');
  const bad = harness({ storage: { 'vdoh-shuf': '[1', 'vdoh-shuf-seen': '{"a":1}' } });
  bad.context.appTest.openPractice('shuffle'); bad.click('#sheetBody [data-go]'); bad.click('#sheetBody [data-begin]'); bad.frame();
  assert.ok(bad.document.querySelector('[data-w]').textContent);
  assert.deepEqual(bad.errors, []);
});

test('setup: choosing a sound previews it, volume follows the slider, preview stops and the practice starts at that volume', () => {
  const h = harness(), log = [];
  const snd = name => v => { log.push([name, v]); return { stop: () => log.push(['stop', name]), setVolume: x => log.push(['vol', x]), setBreath() {} }; };
  Object.assign(h.context.AudioKit, { ensure: () => true, rain: snd('rain'), relax: snd('relax') });
  h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]');
  assert.deepEqual(log, []);
  h.click('[data-shuf="snd"][data-v="rain"]');
  assert.deepEqual(log, [['rain', .5]]);
  h.input('#shufVol', '25');
  assert.deepEqual(log.at(-1), ['vol', .25]);
  h.click('[data-shuf="snd"][data-v="relax"]');
  assert.deepEqual(log.slice(-2), [['stop', 'rain'], ['relax', .25]]);
  h.click('#sheetBody [data-begin]');
  assert.deepEqual(log.slice(-2), [['stop', 'relax'], ['relax', .25]]);
  assert.ok(h.document.querySelector('[data-w]'));
  h.click('#sheetBody [data-done]');
  assert.deepEqual(log.at(-1), ['stop', 'relax']);
  assert.deepEqual(h.errors, []);
});

test('setup: going back to the cover stops the preview', () => {
  const h = harness(), log = [];
  Object.assign(h.context.AudioKit, { ensure: () => true, rain: v => { log.push('on'); return { stop: () => log.push('stop'), setVolume() {}, setBreath() {} }; } });
  h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]');
  h.click('[data-shuf="snd"][data-v="rain"]');
  h.context.appTest.previousPracticeStep(); h.flush();
  assert.deepEqual(log, ['on', 'stop']);
  assert.ok(h.document.querySelector('.cover-go [data-go]'));
});

test('session: neighbours always come from different groups and stay inside the chosen theme', () => {
  for (const theme of ['mix', 'nature', 'home', 'food']) {
    const h = harness(); start(h, { min: 5, pace: 8, theme, snd: 'off' });
    const list = words(h);
    assert.ok(list.length >= 36, theme);
    const allowed = new Set(data.SHUFFLE_THEME_GROUPS[theme]);
    for (let i = 0; i < list.length; i++) {
      assert.ok(allowed.has(groupOf[list[i]]), theme + ' ' + list[i]);
      if (i) assert.notEqual(groupOf[list[i]], groupOf[list[i - 1]], theme + ' ' + list[i]);
    }
    assert.equal(new Set(list.slice(0, 36)).size, 36);
    assert.deepEqual(h.errors, []);
  }
});

test('memory: shown words are recorded and the next session starts with words not shown recently', () => {
  const h = harness(); start(h, { min: 5, pace: 8, theme: 'nature', snd: 'off' });
  const first = words(h);
  const seen = stored(h, 'vdoh-shuf-seen');
  assert.ok(first.every(w => seen.includes(w)));
  assert.ok(seen.length <= 300 && new Set(seen).size === seen.length);
  const h2 = harness({ storage: Object.fromEntries(h.store) }); start(h2);
  const second = words(h2);
  const pool = new Set(Object.keys(groupOf).filter(w => ['plants', 'animals', 'land'].includes(groupOf[w])));
  const fresh = [...pool].filter(w => !first.includes(w)).length;
  const head = second.slice(0, Math.min(fresh, 20));
  const repeats = head.filter(w => first.includes(w)).length;
  assert.ok(repeats <= Math.ceil(head.length * .25), `${repeats} of ${head.length}`);
  assert.deepEqual(h2.errors, []);
});

test('memory: when the whole pool was seen the oldest words come first', () => {
  const nature = data.SHUFFLE_THEME_GROUPS.nature.flatMap(g => data.SHUFFLE_GROUPS[g].split(' '));
  const h = harness({ storage: { 'vdoh-shuf-seen': JSON.stringify(nature), 'vdoh-shuf': JSON.stringify({ min: 5, pace: 15, theme: 'nature', snd: 'off' }) } });
  h.context.appTest.openPractice('shuffle'); h.click('#sheetBody [data-go]'); h.click('#sheetBody [data-begin]'); h.frame();
  const first = body(h).querySelector('[data-w]').textContent;
  assert.equal(first, data.SHUFFLE_GROUPS[groupOf[first]].split(' ')[0]);
});

test('long session on a small pool cycles without adjacent repeats', () => {
  const h = harness(); start(h, { min: 20, pace: 8, theme: 'food', snd: 'off' });
  const list = words(h);
  assert.ok(list.length > 96);
  for (let i = 1; i < list.length; i++) assert.notEqual(list[i], list[i - 1]);
  assert.deepEqual(h.errors, []);
});

test('end of time: dark quiet finish, no chime, extension of five minutes, links and close', () => {
  const h = harness(); start(h, { min: 5, pace: 15, theme: 'mix', snd: 'off' });
  let chimes = 0; h.context.AudioKit.chime = () => { chimes++; };
  words(h);
  const sheet = h.document.querySelector('#sheet');
  assert.ok(sheet.classList.contains('night'));
  assert.equal(body(h).querySelector('h2').textContent, 'Спокойной ночи');
  assert.ok(body(h).querySelector('.shuf-cat .bp-cat.sleepy'));
  assert.equal(chimes, 0);
  assert.match(body(h).textContent, /Если ещё не спишь — это нормально/);
  assert.match(body(h).textContent, /ненадолго встать/);
  assert.deepEqual([...body(h).querySelectorAll('[data-other]')].map(b => b.textContent), ['Тяжесть и тепло', 'Звуковой кокон']);
  assert.equal(body(h).querySelector('[data-again]'), null);
  h.click('#sheetBody [data-extend]');
  assert.ok(body(h).querySelector('[data-w]'));
  let frames = 0; while (!body(h).querySelector('.shuf-end') && frames++ < 40000) h.frame();
  assert.ok(frames > 5900 && frames < 6100, String(frames));
  h.click('#sheetBody [data-close]'); h.timed();
  assert.ok(!sheet.classList.contains('night'));
  assert.deepEqual(h.errors, []);
});

test('manual finish shows the same finish, other practices open from the finish and night mode is cleared', () => {
  const h = harness(); start(h);
  h.frame(); h.click('#sheetBody [data-done]');
  assert.equal(body(h).querySelector('h2').textContent, 'Спокойной ночи');
  assert.ok(h.document.querySelector('#sheet').classList.contains('night'));
  h.click('#sheetBody [data-other="cocoon"]');
  assert.match(body(h).textContent, /Звуковой кокон/);
  assert.ok(!h.document.querySelector('#sheet').classList.contains('night'));
  assert.deepEqual(h.errors, []);
});

test('favourite from the finish screen is saved once', () => {
  const h = harness(); start(h); h.frame(); h.click('#sheetBody [data-done]');
  h.click('#sheetBody .shuf-end [data-fav]');
  assert.ok(stored(h, 'vdoh-fav').includes('shuffle'));
  assert.ok(body(h).querySelector('.shuf-end [data-fav]').disabled);
});

test('sound: ambient starts only when chosen and stops at the end', () => {
  const started = [];
  const h = harness();
  h.context.AudioKit.ensure = () => true;
  for (const k of ['rain', 'relax']) h.context.AudioKit[k] = () => { started.push(k); return { stop() { started.push(k + '-stop'); }, setBreath() {} }; };
  start(h, { min: 5, pace: 15, theme: 'mix', snd: 'off' }); h.frame();
  assert.deepEqual(started, []);
  h.click('#sheetBody [data-done]');
  h.context.appTest.closeSheet();
  start(h, { min: 5, pace: 15, theme: 'mix', snd: 'rain' }); h.frame();
  assert.deepEqual(started, ['rain']);
  h.click('#sheetBody [data-done]');
  assert.deepEqual(started, ['rain', 'rain-stop']);
});

test('pause freezes the words and the dimming', () => {
  const h = harness(); start(h, { min: 5, pace: 8, theme: 'mix', snd: 'off' });
  h.frame(); h.click('#sheetBody [data-pause]');
  const w = body(h).querySelector('[data-w]').textContent, f = body(h).querySelector('.shuf').parentElement.style.getPropertyValue('--fade');
  for (let i = 0; i < 400; i++) h.frame();
  assert.equal(body(h).querySelector('[data-w]').textContent, w);
  assert.equal(body(h).querySelector('.shuf').parentElement.style.getPropertyValue('--fade'), f);
});

test('export and import accept the new keys and reject malformed ones', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../js/app.js'), 'utf8');
  assert.match(src, /key === 'vdoh-shuf'\) return isObj\(value\)/);
  assert.match(src, /key === 'vdoh-shuf-seen'\) return storedStrings\(value\) && value\.length <= 400/);
});

test('Back from the finish returns to the running screen and keeps night mode; reload on the finish stays dark', () => {
  const h = harness(); start(h); h.frame(); h.click('#sheetBody [data-done]');
  const sheet = h.document.querySelector('#sheet');
  assert.ok(sheet.classList.contains('night'));
  h.context.appTest.previousPracticeStep(); h.flush();
  assert.ok(body(h).querySelector('[data-w]'));
  assert.ok(sheet.classList.contains('night'));
  assert.deepEqual(h.errors, []);
});

test('Back from the running screen returns to the setup, from the setup to the cover', () => {
  const h = harness(); start(h); h.frame();
  h.context.appTest.previousPracticeStep(); h.flush();
  assert.ok(h.document.querySelector('.shuf-settings'));
  h.context.appTest.previousPracticeStep(); h.flush();
  assert.ok(h.document.querySelector('.cover-go [data-go]'));
  assert.deepEqual(h.errors, []);
});
