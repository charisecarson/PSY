const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const q = (h, s) => body(h).querySelector(s);
const qa = (h, s) => [...body(h).querySelectorAll(s)];
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const sphere = (h, picks, rating) => {
  picks.forEach(i => h.click(`#sheetBody [data-o="${i}"]`));
  if (rating !== undefined) h.input('#sheetBody .sl-in', String(rating));
  h.click('#sheetBody [data-next]');
};

test('values compass: pick up to two guidelines, then a rating is required before Next', () => {
  const h = harness(); h.startPractice('values');
  assert.match(q(h, '.q-period').textContent, /^1 из 5$/);
  assert.match(q(h, 'h2').textContent, /Отношения и близкие/);
  assert.equal(q(h, '[data-rate]').hidden, true);
  assert.equal(q(h, '[data-next]').disabled, true);
  h.click('#sheetBody [data-o="0"]'); h.click('#sheetBody [data-o="1"]');
  assert.equal(q(h, '[data-rate]').hidden, false);
  assert.equal(q(h, '[data-next]').disabled, true);
  h.click('#sheetBody [data-o="2"]');
  assert.equal(q(h, '[data-lim]').hidden, false);
  assert.match(q(h, '[data-lim]').textContent, /Уже выбраны два ориентира/);
  assert.equal(qa(h, '.opt.sel').length, 2);
  h.input('#sheetBody .sl-in', '4');
  assert.equal(q(h, '[data-next]').disabled, false);
  h.click('#sheetBody [data-next]');
  assert.match(q(h, '.q-period').textContent, /^2 из 5$/);
  h.click('#sheetBody [data-prev]');
  assert.equal(qa(h, '.opt.sel').length, 2);
  assert.equal(q(h, '.sl-num').textContent, '4');
  assert.equal(q(h, '[data-next]').disabled, false);
});

test('values compass: own guideline, duplicates and empty input are handled', () => {
  const h = harness(); h.startPractice('values');
  h.click('#sheetBody [data-own]');
  assert.equal(q(h, '[data-ownbox]').hidden, false);
  h.click('#sheetBody [data-addown]');
  assert.match(q(h, '[data-ownmsg]').textContent, /Напиши свой ориентир/);
  h.input('#vcOwn', 'Быть терпеливее'); h.click('#sheetBody [data-addown]');
  assert.equal(q(h, '[data-ownbox]').hidden, true);
  assert.equal(qa(h, '.opt.sel').length, 1);
  assert.match(q(h, '.opt.sel').textContent, /Быть терпеливее/);
  h.click('#sheetBody [data-own]');
  h.input('#vcOwn', 'быть терпеливее'); h.click('#sheetBody [data-addown]');
  assert.match(q(h, '[data-ownmsg]').textContent, /уже выбран/);
  h.click('#sheetBody [data-o="5"]');
  assert.equal(qa(h, '.opt.sel').length, 0);
  assert.match(body(h).textContent, /Быть терпеливее/);
});

test('values compass: skipped and unrated spheres are kept as null; focus and step are saved', () => {
  const h = harness(); h.startPractice('values');
  sphere(h, [0], 8);
  h.click('#sheetBody [data-skipsp]');
  h.click('#sheetBody [data-o="2"]'); h.click('#sheetBody [data-unsure]');
  sphere(h, [0, 1], 3);
  sphere(h, [4], 6);
  assert.match(q(h, 'h2').textContent, /Куда направить внимание/);
  assert.equal(q(h, '[data-next]').disabled, true);
  assert.equal(qa(h, '[data-f]').length, 5);
  h.click('#sheetBody [data-f="3"][data-j="1"]');
  assert.equal(q(h, '[data-next]').disabled, false);
  const ideas = qa(h, '[data-s]');
  assert.equal(ideas.length, 2);
  ideas[0].click();
  h.click('#sheetBody [data-next]');
  assert.match(q(h, 'h2').textContent, /Что для тебя важно и с чего начать/);
  assert.match(body(h).textContent, /Пропущено/);
  assert.match(body(h).textContent, /Без оценки/);
  assert.match(body(h).textContent, /Ближе всего/);
  assert.match(body(h).textContent, /Дальше всего/);
  assert.equal(q(h, '[data-save]').textContent.trim(), 'Сохранить');
  h.click('#sheetBody [data-save]');
  const rec = raw(h, 'vdoh-values')[0];
  assert.deepEqual(rec.r, [8, null, null, 3, 6]);
  assert.equal(rec.vals[1].length, 0);
  assert.deepEqual(rec.vals[3], ['Быть любознательным', 'Творить']);
  assert.equal(rec.focus, 'Творить');
  assert.equal(rec.sphere, 'Отдых и увлечения');
  assert.match(rec.step, /Уделить 10 минут рисунку/);
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('values compass: custom step, no focus and a changed focus clears the previous step', () => {
  const h = harness(); h.startPractice('values');
  for (let i = 0; i < 5; i++) sphere(h, [0], 5);
  h.click('#sheetBody [data-f="0"][data-j="0"]');
  h.input('#vcStep', 'Walk');
  h.click('#sheetBody [data-f="4"][data-j="0"]');
  assert.equal(q(h, '#vcStep').value, '');
  h.click('#sheetBody [data-nofocus]');
  assert.equal(qa(h, '.ci-card').length, 0);
  assert.equal(q(h, '.vc-links [data-edit]').textContent.trim(), 'Выбрать фокус');
  assert.equal(q(h, '.vc-links [data-again]').textContent.trim(), 'Пройти заново');
  assert.equal(q(h, '[data-save]').textContent.trim(), 'Сохранить без шага');
  h.click('#sheetBody [data-save]');
  const rec = raw(h, 'vdoh-values')[0];
  assert.equal(rec.focus, ''); assert.equal(rec.step, '');
  assert.deepEqual(rec.r, [5, 5, 5, 5, 5]);
});

test('values compass: all spheres skipped lead back to the spheres, nothing is saved', () => {
  const h = harness(); h.startPractice('values');
  for (let i = 0; i < 5; i++) h.click('#sheetBody [data-skipsp]');
  assert.match(body(h).textContent, /Ничего не выбрано/);
  h.click('#sheetBody [data-go="2"]');
  assert.match(q(h, 'h2').textContent, /Забота о себе/);
  assert.equal(raw(h, 'vdoh-values'), null);
});

test('values compass: result text can be copied', async () => {
  const h = harness(); h.startPractice('values');
  let copied = '';
  h.context.navigator.clipboard = { writeText: async t => { copied = t; } };
  for (let i = 0; i < 5; i++) sphere(h, [0], 7);
  h.click('#sheetBody [data-nofocus]');
  h.click('#sheetBody [data-copy]'); await h.settle();
  assert.match(copied, /КОМПАС ЦЕННОСТЕЙ/);
  assert.match(copied, /Действия: 7 из 10/);
  assert.match(copied, /Мой фокус: пока не выбран/);
});

const mine = (storage, path = '/moe/saved/values/') => harness({ url: 'https://vdoh.test' + path, storage, initial: true });

test('values compass in Moe: new, legacy and version-marked records are listed and opened', () => {
  const records = [
    { t: 3, r: [8, null, 4, null, 6], vals: [['Быть рядом'], [], ['Творить', 'Своё'], [], ['Учиться новому']], sphere: 'Забота о себе', focus: 'Своё', step: 'Шаг' },
    { t: 2, v: [1, 2, 3, 4, 5], sphere: 'Близкие', step: 'Старый шаг' },
    { t: 1, v: 1, sphere: 'Здоровье', step: 'Потерянные оценки', id: 'm1', source: 'vdoh-values', updated: 1 }
  ];
  const h = mine({ 'vdoh-values': JSON.stringify(records) });
  const links = [...h.document.querySelectorAll('[data-moe^="/moe/saved/values/"]')];
  assert.equal(links.length, 3);
  assert.match(links[0].textContent, /Своё · Шаг/);
  assert.match(links[1].textContent, /Близкие · Старый шаг/);
  assert.match(links[2].textContent, /Здоровье · Потерянные оценки/);
  assert.doesNotMatch(h.document.querySelector('#minePage').textContent, /Повреждённая/);
  links[0].click(); h.flush();
  const text = h.document.querySelector('#minePage').textContent;
  assert.match(text, /Отношения и близкие: 8 из 10/);
  assert.match(text, /Работа или учёба: Пропущено/);
  assert.match(text, /Творить · Своё/);
  assert.equal(h.document.querySelectorAll('#minePage .vcomp').length, 1);
});

test('values compass in Moe: out-of-range scores are still rejected', () => {
  const h = mine({ 'vdoh-values': JSON.stringify([{ t: 1, r: [1, 99] }, { t: 2, v: [1, 2, 99] }]) });
  assert.equal(h.document.querySelector('#minePage').textContent.match(/Повреждённая запись/g)?.length, 2);
});

test('values compass: focus screen lists areas, opens one at a time and picks a single guideline directly', () => {
  const h = harness(); h.startPractice('values');
  sphere(h, [0], 6); sphere(h, [0, 1], 5);
  for (let i = 0; i < 3; i++) h.click('#sheetBody [data-skipsp]');
  const areas = qa(h, '[data-area]');
  assert.equal(areas.length, 2);
  assert.match(areas[1].textContent, /2 ориентира/);
  assert.equal(qa(h, '.vc-opts:not([hidden]) [data-f]').length, 0);
  h.click('#sheetBody [data-area="1"]');
  assert.equal(q(h, '[data-area="1"]').getAttribute('aria-expanded'), 'true');
  assert.equal(qa(h, '.vc-opts:not([hidden]) [data-f]').length, 2);
  assert.equal(q(h, '[data-stepbox]').children.length, 0);
  h.click('#sheetBody [data-area="0"]');
  assert.equal(q(h, '[data-area="0"]').getAttribute('aria-pressed'), 'true');
  assert.equal(qa(h, '[data-s]').length, 2);
  assert.equal(q(h, '[data-next]').disabled, false);
  h.click('#sheetBody [data-area="1"]');
  h.click('#sheetBody [data-f="1"][data-j="1"]');
  assert.match(q(h, '[data-area="1"]').textContent, /Делать осмысленное|Развивать мастерство/);
  assert.equal(qa(h, '.vc-opts:not([hidden]) [data-f]').length, 0);
  assert.equal(qa(h, '[data-s]').length, 2);
});

test('values compass: skip and hard-to-rate sit in one row; hard-to-rate appears only after a guideline is chosen', () => {
  const h = harness(); h.startPractice('values');
  const row = q(h, '.vc-links');
  assert.equal(row.querySelector('[data-skipsp]').textContent.trim(), 'Пропустить');
  assert.equal(row.querySelector('[data-unsure]').hidden, true);
  h.click('#sheetBody [data-o="0"]');
  assert.equal(row.querySelector('[data-unsure]').hidden, false);
});

test('values compass: result shows the focus plate, and the step plate only when a step is chosen', () => {
  const h = harness(); h.startPractice('values');
  for (let i = 0; i < 5; i++) sphere(h, [0], 5);
  h.click('#sheetBody [data-area="0"]');
  h.click('#sheetBody [data-next]');
  assert.equal(qa(h, '.ci-card.ci-in').length, 1);
  assert.match(q(h, '.ci-card').textContent, /Твой фокус/);
  assert.doesNotMatch(body(h).textContent, /Твой ближайший шаг/);
  h.click('#sheetBody [data-edit]');
  h.click('#sheetBody [data-s="0"]');
  h.click('#sheetBody [data-next]');
  assert.equal(qa(h, '.ci-card.ci-in').length, 2);
  assert.match(body(h).textContent, /Твой ближайший шаг/);
});

test('values compass: own guideline gets two universal step ideas without inserting its text', () => {
  const h = harness(); h.startPractice('values');
  h.click('#sheetBody [data-own]'); h.input('#vcOwn', 'Зарабатывать'); h.click('#sheetBody [data-addown]');
  h.input('#sheetBody .sl-in', '5'); h.click('#sheetBody [data-next]');
  for (let i = 0; i < 4; i++) h.click('#sheetBody [data-skipsp]');
  h.click('#sheetBody [data-area="0"]');
  const ideas = qa(h, '[data-s]');
  assert.equal(ideas.length, 2);
  assert.match(ideas[0].textContent, /Выбрать одно маленькое действие в этом направлении/);
  assert.match(ideas[1].textContent, /чуть больше места в ближайшие дни/);
  assert.doesNotMatch(body(h).querySelector('[data-stepbox]').textContent, /Зарабатывать|зарабатывать/);
});
