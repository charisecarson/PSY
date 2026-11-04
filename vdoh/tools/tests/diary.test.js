const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./helpers/app-dom.cjs');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const url = k => `https://vdoh.test/moe/diary/${k}/`;
const open = (records = {}, extras = {}) => harness({ url: 'https://vdoh.test/moe/diary/', initial: true, storage: { 'vdoh-diary': JSON.stringify(records), ...extras } });
const edit = h => h.click('[data-diary-edit]');
const read = h => JSON.parse(h.store.get('vdoh-diary'));
const change = (h, selector, value) => { const el = h.document.querySelector(selector); if (value !== undefined) el.value = value; el.dispatchEvent(new h.context.window.Event('change', { bubbles: true })); h.flush(); };
const toggle = (h, key, value) => { const el = h.document.querySelector(`[data-diary-line="${key}"]`); el.checked = value; change(h, `[data-diary-line="${key}"]`); };

test('today card shows every saved field; previous and history rows are compact with a dated edit control', () => {
  const entry = { m: 1, energy: 1, feelings: ['calm', 'joy'], ownFeeling: '<script>word</script>', sleepHours: 7.5, foodAnswer: 2, waterAnswer: 2, n: 'note <&>', untouched: 'keep' };
  const original = { [day()]: entry, [day(-1)]: entry }, h = open(original);
  const label = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  const today = h.document.querySelector('.diary-today');
  assert.deepEqual([...today.querySelectorAll('dt')].map(x => x.textContent.replace(': ', '')), ['Настроение', 'Силы', 'Чувства', 'Сон', 'Еда', 'Вода']);
  assert.match(today.textContent, /7,5 часов/);
  assert.equal(today.querySelector('.diary-entry-link').getAttribute('aria-label'), null);
  assert.equal(today.querySelector('[data-diary-edit]').getAttribute('aria-label'), 'Изменить запись за ' + label(day()));
  const check = card => {
    assert.equal(card.querySelectorAll('dt').length, 0);
    assert.equal(card.querySelector('.diary-line').textContent, 'Хорошо +1 · Силы: достаточно · Сон: 7,5 ч');
    assert.equal(card.querySelector('.diary-words').textContent, 'Спокойствие, Радость, <script>word</script>');
    assert.equal(card.querySelector('.diary-snippet').textContent, 'note <&>');
    assert.match(card.querySelector('h3').textContent, /^\d+ \S+, \S+$/);
    assert.equal(card.querySelector('.diary-entry-link').getAttribute('aria-label'), null);
    const button = card.querySelector('[data-diary-edit]');
    assert.equal(button.getAttribute('aria-label'), 'Изменить запись за ' + label(day(-1)));
    assert.ok(button.querySelector('svg'));
    assert.equal(button.closest('a'), null);
    assert.equal(card.querySelector('script'), null);
  };
  [...h.document.querySelectorAll('.diary-row')].forEach(check);
  assert.equal(h.document.querySelectorAll('.diary-row').length, 1);
  h.click('[data-moe="/moe/diary/history/"]');
  assert.equal(h.document.querySelectorAll('.diary-row').length, 2);
  [...h.document.querySelectorAll('.diary-row')].slice(1).forEach(check);
  h.click(`[data-diary-edit="${day(-1)}"]`);
  assert.equal(h.document.querySelector('[data-focus]').textContent, 'Редактирование записи');
  assert.equal(h.document.querySelector('#diarySleep').value, '7,5');
  assert.deepEqual(read(h), original);
});

test('compact row falls back to food and water answers and month chart labels never crowd', () => {
  const h = open({ [day(-1)]: { foodAnswer: 0 }, [day(-3)]: { m: -2 } });
  assert.equal(h.document.querySelector('.diary-row .diary-line').textContent, 'Еда: больше 8 часов или не помню');
  h.click('[data-moe="/moe/diary/history/"]');
  assert.equal(h.document.querySelectorAll('.diary-row .diary-line')[1].textContent, 'Плохо −2');
  h.history.back(); h.click('[data-diary-tab="stats"]'); h.click('[data-diary-period="30"]');
  const xs = [...h.document.querySelectorAll('.dchart text[y="261"]')].map(t => +t.getAttribute('x'));
  assert.equal(xs.length, 5);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > 40, String(xs));
  h.click('[data-diary-period="7"]');
  assert.match(h.document.querySelector('.diary-day-values').textContent, /Нет записи|Не отмечено|^\S/);
});

test('entry view and forms have explicit titles, line chevrons and safe partial records', () => {
  const original = { [day()]: { n: 'only <&>' } }, h = open(original);
  assert.equal(h.document.querySelectorAll('.diary-today dt').length, 0);
  h.click('.diary-today .diary-entry-link');
  const d = new Date(), title = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ' + d.toLocaleDateString('ru-RU', { weekday: 'long' });
  assert.equal(h.document.querySelector('[data-focus]').textContent, title);
  assert.equal(h.document.querySelector('.diary-entry-view .saved-date').textContent, d.getFullYear() + ' г.');
  assert.ok(h.document.querySelector('.diary-entry-screen'));
  assert.equal(h.document.querySelectorAll('.diary-summary dt').length, 0);
  assert.match(h.document.querySelector('.diary-entry-note').textContent, /only <&>/);
  edit(h);
  assert.equal(h.document.querySelector('[data-focus]').textContent, 'Редактирование записи');
  for (const summary of h.document.querySelectorAll('.diary-extra summary')) {
    const arrow = summary.querySelector('svg');
    assert.equal(arrow.getAttribute('fill'), 'none');
    assert.equal(arrow.getAttribute('stroke-width'), '1.6');
  }
  assert.equal(h.document.querySelector('label[for="diaryNote"]').textContent, 'Заметка');
  assert.deepEqual(read(h), original);
  const blank = open(); edit(blank);
  assert.equal(blank.document.querySelector('[data-focus]').textContent, 'Новая запись');
});

test('statistics resize keeps the full plot and day selection aligned with the current axes', () => {
  const original = { [day()]: { m: 0, energy: 1, sleepHours: 8 } }, h = open(original);
  for (const width of [320, 390, 1280]) {
    h.context.window.Element.prototype.getBoundingClientRect = () => ({ width, height: 280, left: 0, top: 0, bottom: 280 });
    h.click('[data-diary-tab="records"]');
    h.click('[data-diary-tab="stats"]');
    assert.equal(+h.document.querySelector('.dchart').dataset.chartWidth, width);
    for (const mood of [true, false]) {
      toggle(h, 'mood', mood);
      const hit = h.document.querySelector('[data-chart-hit]'), left = +hit.getAttribute('x'), span = +hit.getAttribute('width');
      assert.equal(left, mood ? 36 : 88);
      assert.equal(left + span, width - 36);
      const e = new h.context.window.Event('click'); e.clientX = left + span / 2; hit.dispatchEvent(e);
      assert.equal(h.document.querySelector('#diaryDay').value, '3');
      assert.equal(+h.document.querySelector('.dchart-guide').getAttribute('x1'), left + span / 2);
    }
    h.context.window.dispatchEvent(new h.context.window.Event('resize'));
    assert.equal(+h.document.querySelector('.dchart').dataset.chartWidth, width);
  }
  assert.deepEqual(read(h), original);
});

test('food and water selections remain independent through draft restart, explicit save, and clearing', () => {
  const old = { n: 'keep', foodWater: 'старый текст\n<&>', imported: 'keep' }, h = open({ [day()]: old }); edit(h);
  h.click('[data-db="foodAnswer"][data-da="2"]'); h.click('[data-db="waterAnswer"][data-da="0"]');
  assert.deepEqual(read(h)[day()], old);
  const restored = open(read(h), { 'vdoh-drafts': h.store.get('vdoh-drafts') }); edit(restored);
  assert.equal(restored.document.querySelector('[data-db="foodAnswer"][data-da="2"]').getAttribute('aria-pressed'), 'true');
  assert.equal(restored.document.querySelector('[data-db="waterAnswer"][data-da="0"]').getAttribute('aria-pressed'), 'true');
  assert.match(restored.document.querySelector('.diary-legacy').textContent, /старый текст\n<&>/);
  assert.equal(restored.document.querySelector('#minePage script'), null);
  restored.click('[data-diary-save]');
  assert.equal(read(restored)[day()].foodAnswer, 2); assert.equal(read(restored)[day()].waterAnswer, 0);
  assert.equal(read(restored)[day()].foodWater, old.foodWater);
  assert.equal(read(restored)[day()].imported, 'keep');
  assert.match(restored.document.querySelector('#minePage').textContent, /Еда: Меньше 4 часов назад/);
  assert.match(restored.document.querySelector('#minePage').textContent, /Вода: Только кофе или энергетики/);
  edit(restored); restored.click('[data-db="foodAnswer"][data-da="2"]'); restored.click('[data-diary-save]');
  assert.equal(read(restored)[day()].foodAnswer, null);
  assert.equal(read(restored)[day()].waterAnswer, 0);
  assert.equal(read(restored)[day()].foodWater, old.foodWater);
});

test('feelings and sleep have independent collapsed panels and the note follows food and water', () => {
  const h = open(); edit(h);
  const form = h.document.querySelector('[data-diary-form]'), panels = [...form.querySelectorAll('details')];
  assert.deepEqual(panels.map(x => x.querySelector('summary').firstChild.textContent.trim()), ['Чувства', 'Сон', 'Еда и вода']);
  assert.ok(panels.every(x => !x.hasAttribute('open')));
  assert.ok(panels[0].querySelector('#diaryOwn')); assert.equal(panels[0].querySelector('#diarySleep'), null);
  assert.ok(panels[1].querySelector('#diarySleep')); assert.equal(panels[1].querySelector('[data-df]'), null);
  assert.equal(panels[2].querySelectorAll('fieldset').length, 2);
  assert.equal(panels[2].querySelector('textarea'), null);
  const children = [...form.children];
  assert.ok(children.indexOf(panels[2]) < children.indexOf(form.querySelector('#diaryNote')));
  assert.equal(form.querySelector('#diaryNote').parentElement, form);
  panels[0].setAttribute('open', ''); h.click('[data-df="sad"]'); h.input('#diaryOwn', 'слово');
  panels[1].setAttribute('open', ''); h.input('#diarySleep', '7,5'); h.input('#diaryNote', 'внизу');
  h.click('[data-diary-save]');
  assert.equal(read(h)[day()].sleepHours, 7.5); assert.equal(read(h)[day()].ownFeeling, 'слово');
  assert.deepEqual(read(h)[day()].feelings, ['sad']); assert.equal(read(h)[day()].n, 'внизу');
});

test('diary reuses exactly the food-water questions and choices of the needs checkup', () => {
  const diary = open(); edit(diary);
  const questions = [...diary.document.querySelectorAll('.diary-extra:last-of-type fieldset')].map(x => ({
    q: x.querySelector('legend').textContent,
    a: [...x.querySelectorAll('[data-db]')].map(b => b.textContent)
  }));
  assert.equal(questions.length, 2);
  const needs = harness(); needs.context.appTest.openPractice('needs'); needs.click('#sheetBody [data-go]');
  const checkup = [...needs.document.querySelectorAll('.nq')].slice(0, 2).map(x => ({
    q: x.querySelector('.nq-q').textContent,
    a: [...x.querySelectorAll('[data-q]')].map(b => b.textContent)
  })).reverse();
  assert.deepEqual(questions, checkup);
});

test('failure saving food-water answers keeps the old record and selected input available', () => {
  const old = { n: 'saved', foodAnswer: 2, waterAnswer: 2 }, h = open({ [day()]: old }); edit(h);
  h.click('[data-db="waterAnswer"][data-da="0"]');
  const setter = h.context.localStorage.setItem;
  h.context.localStorage.setItem = () => { throw Error('quota'); };
  h.click('[data-diary-save]');
  assert.deepEqual(read(h)[day()], old);
  assert.equal(h.document.querySelector('[data-db="waterAnswer"][data-da="0"]').getAttribute('aria-pressed'), 'true');
  h.context.localStorage.setItem = setter; h.click('[data-diary-save]');
  assert.equal(read(h)[day()].waterAnswer, 0); assert.equal(read(h)[day()].foodAnswer, 2);
});

test('empty diary has records and statistics tabs, no demo points, and no automatic selection', () => {

  const h = open();
  assert.equal(h.document.querySelector('.dchart'), null);
  h.click('[data-diary-tab="stats"]');
  assert.equal(h.document.querySelector('[data-diary-panel="stats"]').hidden, false);
  assert.match(h.document.querySelector('[data-diary-panel="stats"]').textContent, /График появится/);
  h.click('[data-diary-tab="records"]'); edit(h);
  assert.equal(h.document.querySelectorAll('[data-diary-form] [aria-pressed="true"]').length, 0);
  h.click('[data-diary-save]');
  assert.match(h.document.querySelector('[data-diary-error]').textContent, /Отметь состояние/);
  assert.deepEqual(read(h), {});
  h.click('[data-dm="0"]'); assert.equal(h.document.querySelector('[data-dl]').textContent, 'нормально');
  h.click('[data-dm="0"]'); assert.equal(h.document.querySelector('[data-dm="0"]').getAttribute('aria-pressed'), 'false');
});

test('editing old text preserves legacy sleep, mood, unknown fields, other dates and foreign drafts', () => {
  const legacy = { m: 0, s: 0, n: 'old', unknown: { keep: [1, 2] } };
  const h = open({ [day()]: legacy, [day(-20)]: { n: 'past' } }, { 'vdoh-drafts': '{"note-new":{"value":{"text":"separate"}}}' });
  edit(h); assert.match(h.document.querySelector('[data-diary-old-sleep]').textContent, /меньше 5 ч/);
  h.input('#diaryNote', 'new\n<&>');
  assert.deepEqual(read(h)[day()], legacy);
  h.click('[data-diary-save]');
  assert.equal(read(h)[day()].s, 0);
  assert.equal(read(h)[day()].m, 0);
  assert.deepEqual(read(h)[day()].unknown, legacy.unknown);
  assert.equal(read(h)[day(-20)].n, 'past');
  assert.equal(JSON.parse(h.store.get('vdoh-drafts'))['note-new'].value.text, 'separate');
  assert.equal(h.document.querySelector('#minePage script'), null);
  assert.match(h.document.querySelector('#minePage').textContent, /new\n<&>/);
});

test('sleep accepts comma, exact zero, half-hours; explicit replacement removes old category', () => {
  for (const value of ['0', '7,5', '24']) {
    const h = open({ [day()]: { s: 0, n: 'x' } }); edit(h); h.input('#diarySleep', value); h.click('[data-diary-save]');
    assert.equal(read(h)[day()].sleepHours, +value.replace(',', '.'));
    assert.equal(Object.hasOwn(read(h)[day()], 's'), false);
  }
  for (const value of ['-1', '25', '1,3', 'NaN', '1e1', 'text']) {
    const h = open({ [day()]: { s: 2, n: 'keep' } }); edit(h); h.input('#diarySleep', value); h.click('[data-diary-save]');
    assert.equal(read(h)[day()].s, 2);
    assert.match(h.document.querySelector('[data-diary-error]').textContent, /От 0|от 0/);
  }
});

test('fields and each optional basic-needs answer can save alone', () => {
  for (const [selector, value] of [['#diaryNote', 'text'], ['#diaryOwn', 'своё чувство'], ['#diarySleep', '0']]) {
    const h = open(); edit(h); h.input(selector, value); h.click('[data-diary-save]');
    assert.ok(read(h)[day()]); assert.equal(h.document.querySelector('[data-diary-form]'), null);
  }
  for (const field of ['foodAnswer', 'waterAnswer']) {
    const h = open(); edit(h); h.click('[data-db="' + field + '"][data-da="0"]'); h.click('[data-diary-save]');
    assert.equal(read(h)[day()][field], 0);
  }
  const h = open(); edit(h); h.click('[data-de="0"]'); h.click('[data-df="anxious"]'); h.click('[data-df="sad"]'); h.click('[data-diary-save]');
  assert.deepEqual(read(h)[day()].feelings, ['anxious', 'sad']);
  assert.equal(read(h)[day()].energy, 0);
});

test('restart resumes an unsaved draft and cancel removes only that draft after explicit exit', () => {
  const old = { m: 2, n: 'saved' }, h = open({ [day()]: old }); edit(h); h.input('#diaryNote', 'draft');
  const reload = open(read(h), { 'vdoh-drafts': h.store.get('vdoh-drafts') }); edit(reload);
  assert.equal(reload.document.querySelector('#diaryNote').value, 'draft');
  reload.click('[data-diary-cancel]'); reload.click('[data-diary-stay]');
  assert.equal(reload.document.querySelector('#diaryNote').value, 'draft');
  assert.deepEqual(read(reload)[day()], old);
  reload.click('[data-diary-cancel]'); reload.click('[data-diary-leave]');
  assert.deepEqual(read(reload)[day()], old);
  assert.equal(JSON.parse(reload.store.get('vdoh-drafts'))['diary-' + day()], undefined);
  assert.equal(reload.document.querySelector('[data-diary-form]'), null);
});

test('browser Back guards a dirty form; staying preserves history and exiting supports Forward', () => {
  const h = open({ [day()]: { n: 'saved' } }); edit(h); const editorURL = h.context.location.href;
  h.input('#diaryNote', 'draft'); h.history.back();
  assert.equal(h.context.location.href, editorURL); h.click('[data-diary-stay]');
  assert.equal(h.document.querySelector('#diaryNote').value, 'draft');
  h.history.back(); h.click('[data-diary-leave]');
  assert.equal(h.context.location.pathname, '/moe/diary/');
  h.history.forward(); assert.equal(h.context.location.href, editorURL);
  assert.equal(h.document.querySelector('#diaryNote').value, 'saved');
  assert.equal(h.document.querySelector('.diary-exit'), null);
});

test('failed draft or final write keeps the input, previous saved record, and a retry', () => {
  const old = { n: 'saved', s: 1 }, h = open({ [day()]: old }); edit(h);
  const setter = h.context.localStorage.setItem;
  h.context.localStorage.setItem = () => { throw Error('quota'); };
  h.input('#diaryNote', 'unsaved'); assert.match(h.document.querySelector('[data-diary-draft]').textContent, /не сохранён/);
  h.click('[data-diary-save]'); assert.deepEqual(read(h)[day()], old);
  assert.equal(h.document.querySelector('#diaryNote').value, 'unsaved');
  assert.match(h.document.querySelector('[data-diary-error]').textContent, /Не удалось/);
  h.context.localStorage.setItem = setter; h.click('[data-diary-save]'); assert.equal(read(h)[day()].n, 'unsaved');
});

test('failed clearing draft rolls back the saved record without discarding the draft', () => {
  const h = open({ [day()]: { n: 'old' } }); edit(h); h.input('#diaryNote', 'draft');
  const setter = h.context.localStorage.setItem;
  h.context.localStorage.setItem = (k, v) => { if (k === 'vdoh-drafts') throw Error('quota'); return setter(k, v); };
  h.click('[data-diary-save]'); assert.equal(read(h)[day()].n, 'old');
  assert.equal(JSON.parse(h.store.get('vdoh-drafts'))['diary-' + day()].value.n, 'draft');
});

test('date selection saves a separate draft, opens existing target and forbids future dates', () => {
  const h = open({ [day(-2)]: { n: 'past', s: 3 } }); edit(h);
  h.input('#diaryNote', 'today draft'); change(h, '#diaryDate', day(-2));
  assert.equal(h.document.querySelector('#diaryNote').value, 'past');
  assert.equal(h.document.querySelector('#diaryDate').disabled, true);
  assert.equal(read(h)[day(-2)].n, 'past');
  assert.equal(JSON.parse(h.store.get('vdoh-drafts'))['diary-' + day()].value.n, 'today draft');
  const blank = open(); edit(blank); change(blank, '#diaryDate', day(1));
  assert.equal(blank.document.querySelector('#diaryDate').value, day());
  assert.deepEqual(read(blank), {});
});

test('history groups all entries by month, paginates and restores expanded count and scroll', () => {
  const records = Object.fromEntries(Array.from({ length: 35 }, (_, i) => [day(-i), { n: 'entry ' + i }]));
  const h = open(records); h.click('[data-moe="/moe/diary/history/"]');
  assert.equal(h.document.querySelectorAll('[data-diary-history] [data-moe]').length, 10);
  h.click('[data-diary-more]'); assert.equal(h.document.querySelectorAll('[data-diary-history] [data-moe]').length, 20);
  h.context.window.scrollY = 450;
  const first = h.document.querySelector('[data-diary-history] [data-moe]').dataset.moe;
  h.click(`[data-moe="${first}"]`); h.history.back();
  assert.equal(h.document.querySelectorAll('[data-diary-history] [data-moe]').length, 20);
  let scroll; h.context.window.scrollTo = v => scroll = v.top; h.frame(); assert.equal(scroll, 450);
  h.click('[data-diary-more]'); h.click('[data-diary-more]');
  assert.equal(h.document.querySelectorAll('[data-diary-history] [data-moe]').length, 35);
  assert.equal(h.document.querySelector('[data-diary-more]'), null);
});

test('delete cancellation preserves data, deletion supports one undo without overwriting new data', async () => {
  const h = harness({ url: url(day()), initial: true, storage: { 'vdoh-diary': JSON.stringify({ [day()]: { n: 'old' } }) } });
  h.click('[data-diary-delete]'); assert.equal(h.document.querySelector('.confirm p').textContent, 'Удалить эту запись?'); await h.answer(false); assert.equal(read(h)[day()].n, 'old');
  assert.equal(h.document.querySelector('.confirm'), null);
  h.click('[data-diary-delete]'); await h.answer(true); assert.equal(read(h)[day()], undefined);
  h.click('#toast button'); assert.equal(read(h)[day()].n, 'old');
});

test('main mood widget opens an explicit form and preserves the existing note without autosaving', () => {
  for (const existing of [undefined, { m: -2, n: 'keep this', s: 2 }]) {
    const h = harness({ storage: existing ? { 'vdoh-diary': JSON.stringify({ [day()]: existing }) } : {} });
    h.context.appTest.setMood({ x: .8, y: .2 }, ['радостно']); h.context.appTest.renderMoodOut(); h.click('[data-to-diary]');
    assert.ok(h.document.querySelector('[data-diary-form]'));
    if (existing) { assert.deepEqual(read(h)[day()], existing); assert.equal(h.document.querySelector('#diaryNote').value, existing.n); }
    else { assert.equal(h.store.has('vdoh-diary'), false); assert.equal(h.document.querySelector('#diaryNote').value, ''); assert.equal(h.document.querySelector('#diaryOwn').value, 'радостно'); }
  }
});

test('one chart has three distinguishable series, exact zero and real gaps, never legacy sleep midpoints', () => {
  const h = open({ [day(-6)]: { m: 1, energy: 0, sleepHours: 0 }, [day(-4)]: { m: -1, energy: 2, sleepHours: 8 }, [day(-3)]: { m: 0 }, [day(-2)]: { s: 0, n: 'legacy' } });
  h.click('[data-diary-tab="stats"]');
  assert.equal(h.document.querySelectorAll('svg.dchart').length, 1);
  assert.equal(h.document.querySelectorAll('[data-chart-series]').length, 3);
  assert.equal(h.document.querySelectorAll('[data-chart-series="mood"] circle').length, 3);
  const mood = h.document.querySelector('[data-chart-series="mood"] .dchart-line').getAttribute('d');
  assert.equal((mood.match(/M/g) || []).length, 2); assert.equal((mood.match(/L/g) || []).length, 1);
  assert.equal(h.document.querySelectorAll('[data-chart-series="energy"] rect').length, 2);
  assert.equal(h.document.querySelectorAll('[data-chart-series="sleep"] path:not(.dchart-line)').length, 2);
  h.input('#diaryDay', '4'); assert.match(h.document.querySelector('.diary-day-values').textContent, /меньше 5 ч/);
  assert.match(h.document.querySelector('.diary-day-values').textContent, /Не отмечено/);
  const slider = h.document.querySelector('#diaryDay'); h.input('#diaryDay', '1');
  assert.equal(h.document.querySelector('#diaryDay'), slider);
  assert.match(h.document.querySelector('.diary-day-values').textContent, /Нет записи/);
});

test('legend independently hides lines and selected values, keeps scale and state across periods, supports all off', () => {
  const h = open({ [day()]: { m: 0, energy: 0, sleepHours: 0 }, [day(-100)]: { sleepHours: 23 } });
  assert.equal(h.document.querySelector('.dchart').dataset.chartSleepMax, '24');
  toggle(h, 'mood', false);
  assert.equal(h.document.querySelector('[data-chart-series="mood"]'), null);
  assert.doesNotMatch(h.document.querySelector('.diary-day-values').textContent, /Настроение/);
  h.click('[data-diary-period="30"]');
  assert.equal(h.document.querySelector('[data-diary-line="mood"]').checked, false);
  assert.equal(h.document.querySelector('.dchart').dataset.chartSleepMax, '24');
  toggle(h, 'sleep', false); toggle(h, 'energy', false);
  assert.equal(h.document.querySelector('.dchart'), null);
  assert.match(h.document.querySelector('.diary-chart-empty').textContent, /Включи линии/);
  h.click('[data-diary-period="7"]'); toggle(h, 'mood', true);
  assert.equal(h.document.querySelectorAll('[data-chart-series]').length, 1);
  assert.match(h.document.querySelector('.diary-day-values').textContent, /Нормально/);
});

test('needs is included once if sleep, food or water is missing; zero answers count as filled and hidden wins', () => {
  const cases = [
    [{ feelings: ['anxious'] }, true],
    [{ feelings: ['anxious'], sleepHours: 8 }, true],
    [{ feelings: ['anxious'], foodAnswer: 2, waterAnswer: 2 }, true],
    [{ feelings: ['anxious'], foodWater: ' \n ', sleepHours: 8 }, true],
    [{ feelings: ['anxious'], foodAnswer: 0, waterAnswer: 0, sleepHours: 0 }, false],
    [{ feelings: ['anxious'], foodAnswer: 2, waterAnswer: 1, s: 0 }, false],
    [{ feelings: ['anxious'], foodAnswer: 2, sleepHours: 8 }, true],
    [{ feelings: ['anxious'], waterAnswer: 2, sleepHours: 8 }, true],
    [{ feelings: ['anxious'], foodWater: 'заметка', sleepHours: 8 }, true],
    [{ feelings: ['tired'] }, true]
  ];
  for (const [e, needs] of cases) {
    const h = open({ [day()]: e }); h.click('[data-diary-recommend]');
    assert.equal(h.document.querySelectorAll('#pickResult [data-open="needs"]').length, needs ? 1 : 0);
    assert.equal(h.context.location.hash, '#practices');
    assert.deepEqual(read(h)[day()], e);
    h.history.back(); assert.equal(h.context.location.pathname, '/moe/diary/');
  }
  const hidden = open({ [day()]: { feelings: ['anxious'] } }, { 'vdoh-hidden': '["needs"]' });
  hidden.click('[data-diary-recommend]');
  assert.equal(hidden.document.querySelector('#pickResult [data-open="needs"]'), null);
});

test('text-only recommendations ask a short state question and do not infer from note, mood or food', () => {
  const e = { m: -3, n: 'тревога, злость', ownFeeling: 'depression', foodWater: 'не ел', foodAnswer: 0, waterAnswer: 0, sleepHours: 0 };
  const h = open({ [day()]: e }); h.click('[data-diary-recommend]');
  assert.ok(h.document.querySelector('[data-diary-rec-show]'));
  h.click('[data-diary-rec="anger"]'); h.click('[data-diary-rec-show]');
  assert.deepEqual(read(h)[day()], e);
  assert.ok(h.document.querySelector('#pickResult [data-open="needs"]') === null);
  assert.ok(h.document.querySelector('#pickResult [data-open]'));
  h.history.back(); assert.equal(h.context.location.pathname, '/moe/diary/');
  const past = harness({ url: url(day(-2)), initial: true, storage: { 'vdoh-diary': JSON.stringify({ [day(-2)]: e }) } });
  assert.equal(past.document.querySelector('[data-diary-recommend]'), null);
});

test('new static diary routes are noindex, absent from sitemap, and Apache/offline support dated routes', () => {
  const root = path.resolve(__dirname, '../..');
  for (const route of ['moe/diary/new', 'moe/diary/history']) {
    const html = fs.readFileSync(path.join(root, route, 'index.html'), 'utf8');
    assert.match(html, /noindex,follow/);
    assert.ok(html.includes('https://vdoh.greendiz.ru/' + route + '/'));
  }
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), /\/moe\//);
  assert.match(fs.readFileSync(path.join(root, '.htaccess'), 'utf8'), /diary\|history\|saved\|notes/);
  const h = harness({ url: url(day(-2)) + 'edit/', initial: true, storage: { 'vdoh-diary': JSON.stringify({ [day(-2)]: { n: 'old' } }) } });
  assert.equal(h.document.querySelector('#diaryNote').value, 'old');
  assert.equal(h.document.querySelector('meta[name="robots"]').content, 'noindex,follow');
});

test('date picker remains available with an existing today entry and opens the chosen past entry', () => {
  const h = open({ [day()]: { n: 'today' }, [day(-3)]: { n: 'past' } }); h.click('[data-diary-new]');
  assert.equal(h.document.querySelector('#diaryPickDate').disabled, false);
  change(h, '#diaryPickDate', day(-3)); h.click('[data-diary-open-date]');
  assert.equal(h.document.querySelector('#diaryNote').value, 'past');
  assert.equal(h.document.querySelector('#diaryDate').disabled, true);
  assert.equal(read(h)[day()].n, 'today');
});

test('local date and chart sequence follow local midnight across a year boundary', () => {
  const before = process.env.TZ;
  try {
    process.env.TZ = 'America/Los_Angeles';
    const h = harness({ url: 'https://vdoh.test/moe/diary/', initial: true, at: '2026-01-01T00:15:00Z', storage: { 'vdoh-diary': '{"2025-12-31":{"m":0}}' } });
    assert.ok(h.document.querySelector('[data-diary-edit="2025-12-31"]'));
    h.click('[data-diary-tab="stats"]');
    assert.match(h.document.querySelector('.diary-day-values').textContent, /31 декабря 2025/);
    h.click('[data-diary-tab="records"]'); edit(h);
    assert.equal(h.document.querySelector('#diaryDate').value, '2025-12-31');
    h.input('#diaryNote', 'new'); h.click('[data-diary-save]');
    assert.equal(read(h)['2025-12-31'].n, 'new');
    assert.equal(read(h)['2026-01-01'], undefined);
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
});

test('sleep can be cleared explicitly and foreign record fields never become editor metadata', () => {
  const e = { n: 'keep', s: 0, sleepInput: 'foreign', clearSleep: 'foreign' }, h = open({ [day()]: e });
  edit(h); assert.equal(h.document.querySelector('#diarySleep').value, '');
  h.click('[data-diary-clear-sleep]'); h.click('[data-diary-save]');
  assert.equal(read(h)[day()].s, undefined);
  assert.equal(read(h)[day()].sleepInput, 'foreign');
  assert.equal(read(h)[day()].clearSleep, 'foreign');
});

test('food-water-only records create no mood, energy or sleep points and never affect scale', () => {
  const h = open({ [day()]: { foodAnswer: 2, waterAnswer: 0, foodWater: 'вода 24 литра, сон 100 часов' } });
  for (const key of ['mood', 'energy', 'sleep']) {
    const series = h.document.querySelector('[data-chart-series="' + key + '"]');
    assert.equal(series.children.length, 1);
    assert.equal(series.firstElementChild.getAttribute('d'), '');
  }
  assert.equal(h.document.querySelector('.dchart').dataset.chartSleepMax, '12');
});

test('leaving through the header requires explicit discard and cannot overwrite saved data', () => {
  const h = open({ [day()]: { n: 'saved' } }); edit(h); h.input('#diaryNote', 'draft');
  h.click('.top [data-mine]');
  assert.ok(h.document.querySelector('[data-diary-stay]'));
  h.click('[data-diary-stay]'); assert.equal(h.document.querySelector('#diaryNote').value, 'draft');
  h.click('.top [data-mine]'); h.click('[data-diary-leave]');
  assert.equal(h.context.location.pathname, '/moe/');
  assert.equal(read(h)[day()].n, 'saved');
});

test('jumping over two diary pages restores a dirty editor before asking and discards only on exit', () => {
  const h = open({ [day()]: { n: 'saved' } }); h.click('[data-moe="/moe/diary/history/"]');
  h.click('[data-moe="/moe/diary/' + day() + '/"]'); edit(h); const editorURL = h.context.location.href;
  h.input('#diaryNote', 'draft'); h.history.go(-2);
  assert.equal(h.context.location.href, editorURL);
  h.click('[data-diary-stay]'); assert.equal(h.document.querySelector('#diaryNote').value, 'draft');
  h.history.go(-2); h.click('[data-diary-leave]');
  assert.equal(h.context.location.pathname, '/moe/diary/history/');
  assert.equal(read(h)[day()].n, 'saved');
});

