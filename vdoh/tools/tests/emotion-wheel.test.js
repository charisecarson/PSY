const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

function start() {
  const h = harness();
  h.context.appTest.openPractice('wheel', { start: true });
  h.flush();
  h.select = selector => { h.document.querySelector(selector).dispatchEvent(new h.context.Event('click')); h.flush(); };
  return h;
}

test('wheel explains each selection immediately and clears deselected emotions', () => {
  const h = start();
  const wheel = h.document.querySelector('.wheel');
  const explanation = () => h.document.querySelector('[data-explanation]');
  assert.equal(h.document.querySelector('[data-done]').disabled, true);
  assert.equal(explanation().textContent, '');
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.match(explanation().textContent, /страх.*Страх предупреждает/s);
  assert.equal(h.document.querySelector('[data-done]').disabled, false);
  assert.equal(h.document.querySelector('.wheel'), wheel);
  h.select('.wcell[data-f="5"][data-j="0"]');
  assert.match(explanation().textContent, /горе/);
  assert.match(explanation().textContent, /Чувство сильное/);
  h.select('.wcell[data-f="5"][data-j="0"]');
  assert.doesNotMatch(explanation().textContent, /горе|Чувство сильное/);
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.equal(explanation().textContent, '');
  assert.equal(h.document.querySelector('[data-done]').disabled, true);
  assert.deepEqual(h.errors, []);
});

test('wheel keyboard selection persists when returning from completion', () => {
  const h = start();
  const c = h.document.querySelector('.wcell[data-f="1"][data-j="1"]');
  const e = new h.context.Event('keydown');
  e.key = 'Enter';
  c.dispatchEvent(e);
  h.flush();
  assert.equal(c.getAttribute('aria-pressed'), 'true');
  h.click('[data-done]');
  h.history.back();
  h.flush();
  assert.equal(h.document.querySelector('.wcell[data-f="1"][data-j="1"]').getAttribute('aria-pressed'), 'true');
  assert.match(h.document.querySelector('[data-explanation]').textContent, /радость/);
  h.click('[data-practice-back]');
  assert.ok(h.document.querySelector('[data-go]'));
  assert.deepEqual(h.errors, []);
});

test('wheel is available in both shelves and respects hidden practices', () => {
  const h = harness();
  for (const shelf of ['observe', 'dbt']) {
    h.click(`[data-shelf="${shelf}"]`);
    assert.ok(h.document.querySelector('#shelfPanel [data-open="wheel"]'));
  }
  const hidden = harness({ storage: { 'vdoh-hidden': '["wheel"]' } });
  hidden.click('[data-shelf="dbt"]');
  assert.equal(hidden.document.querySelector('#shelfPanel [data-open="wheel"]'), null);
  assert.deepEqual(h.errors, []);
});

test('all 24 model dyads match their families in either selection order', () => {
  const names = ['Ожидание', 'Радость', 'Доверие', 'Страх', 'Удивление', 'Грусть', 'Отвращение', 'Злость'];
  const expected = [
    [1,2,'Любовь'], [2,3,'Покорность'], [3,4,'Трепет'], [4,5,'Разочарование, неодобрение'],
    [5,6,'Раскаяние'], [6,7,'Презрение'], [7,0,'Агрессивный настрой'], [0,1,'Оптимизм'],
    [1,3,'Вина'], [2,4,'Любопытство'], [3,5,'Отчаяние'], [4,6,'Неверие'],
    [5,7,'Зависть'], [6,0,'Цинизм'], [7,1,'Гордость'], [0,2,'Надежда'],
    [1,4,'Восхищение'], [2,5,'Сентиментальность'], [3,6,'Стыд'], [4,7,'Возмущение'],
    [5,0,'Пессимизм'], [6,1,'Притяжение и отторжение'], [7,2,'Желание взять верх'], [0,3,'Тревога']
  ];
  for (const [a,b,name] of expected) {
    for (const order of [[a,b],[b,a]]) {
      const h = start();
      for (const i of order) h.select(`.wcell[data-f="${i}"][data-j="1"]`);
      const rows = h.document.querySelectorAll('[data-dyad]');
      assert.equal(rows.length, 1, `${a}+${b}`);
      assert.equal(rows[0].querySelector('b').textContent, name);
      assert.match(rows[0].textContent, new RegExp(names[a]));
      assert.match(rows[0].textContent, new RegExp(names[b]));
      assert.match(h.document.querySelector('[data-combinations]').textContent, /Это возможное название/);
      h.select(`.wcell[data-f="${order[0]}"][data-j="1"]`);
      assert.equal(h.document.querySelector('[data-combinations]'), null);
      assert.deepEqual(h.errors, []);
    }
  }
});

test('opposite families and multiple shades have explanations without invented dyads', () => {
  for (const [a,b] of [[0,4],[1,5],[2,6],[3,7]]) {
    const h = start();
    h.select(`.wcell[data-f="${a}"][data-j="1"]`);
    h.select(`.wcell[data-f="${b}"][data-j="1"]`);
    assert.equal(h.document.querySelectorAll('[data-dyad]').length, 0);
    assert.match(h.document.querySelector('[data-combinations]').textContent, /Они не отменяют друг друга/);
  }
  const h = start();
  h.select('.wcell[data-f="3"][data-j="0"]');
  h.select('.wcell[data-f="3"][data-j="2"]');
  assert.equal(h.document.querySelectorAll('[data-dyad]').length, 0);
  assert.match(h.document.querySelector('[data-combinations]').textContent, /Сила чувства может меняться/);
  assert.match(h.document.querySelector('.wheel-notes').textContent, /ужас, опасение/);
  assert.equal(h.document.querySelectorAll('.wheel-family').length, 1);
});

test('three or more families display every matching pair once regardless of intensity', () => {
  const h = start();
  for (const i of [1,2,3]) h.select(`.wcell[data-f="${i}"][data-j="1"]`);
  assert.equal(h.document.querySelectorAll('[data-dyad]').length, 3);
  h.select('.wcell[data-f="1"][data-j="0"]');
  assert.equal(h.document.querySelectorAll('[data-dyad]').length, 3);
  for (const i of [0,4,5,6,7]) h.select(`.wcell[data-f="${i}"][data-j="1"]`);
  assert.equal(h.document.querySelectorAll('[data-dyad]').length, 24);
  const keys = [...h.document.querySelectorAll('[data-dyad]')].map(e => e.dataset.dyad);
  assert.equal(new Set(keys).size, 24);
  assert.equal(h.document.querySelectorAll('.wcell').length, 24);
  assert.equal(h.document.querySelectorAll('[data-rec]').length <= 3, true);
  assert.deepEqual(h.errors, []);
});

test('wheel opens without a rating screen', () => {
  const h = harness();
  h.context.appTest.openPractice('wheel', { start: true, rating: true });
  h.flush();
  assert.ok(h.document.querySelector('.wheel'));
  assert.equal(h.document.querySelector('[data-begin]'), null);
  assert.deepEqual(h.errors, []);
});

test('hint chips highlight the matching families without selecting them', () => {
  const h = start();
  h.select('[data-hint="obida"]');
  const lit = [...h.document.querySelectorAll('.wcell.hint')].map(c => c.dataset.f);
  assert.deepEqual([...new Set(lit)].sort(), ['5', '7']);
  assert.equal(lit.length, 6);
  assert.equal(h.document.querySelectorAll('.wcell.on').length, 0);
  assert.equal(h.document.querySelector('[data-done]').disabled, true);
  assert.match(h.document.querySelector('[data-hint-box]').textContent, /Обида\..*грусть, злость/s);
  h.select('[data-hint="grud"]');
  assert.match(h.document.querySelector('[data-hint-box]').textContent, /медицинская помощь/);
  h.select('[data-hint="grud"]');
  assert.equal(h.document.querySelectorAll('.wcell.hint').length, 0);
  assert.equal(h.document.querySelector('[data-hint-box]').textContent, '');
  assert.deepEqual(h.errors, []);
});

test('list mode shares the selection with the wheel', () => {
  const h = start();
  h.select('[data-mode="list"]');
  assert.equal(h.document.querySelector('[data-view="list"]').hidden, false);
  assert.equal(h.document.querySelector('[data-view="wheel"]').hidden, true);
  h.select('[data-lf="3"][data-lj="1"]');
  assert.equal(h.document.querySelector('.wcell[data-f="3"][data-j="1"]').getAttribute('aria-pressed'), 'true');
  assert.match(h.document.querySelector('[data-explanation]').textContent, /страх.*Страх предупреждает/s);
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.equal(h.document.querySelector('[data-lf="3"][data-lj="1"]').getAttribute('aria-pressed'), 'false');
  assert.equal(h.document.querySelector('[data-done]').disabled, true);
  assert.deepEqual(h.errors, []);
});

test('family notes mention body signs and possible needs', () => {
  const h = start();
  h.select('.wcell[data-f="7"][data-j="1"]');
  const t = h.document.querySelector('[data-explanation]').textContent;
  assert.match(t, /В теле бывает:.*жар/);
  assert.match(t, /Может быть нужно:.*граница/);
  assert.deepEqual(h.errors, []);
});

test('list mode has its own lead and highlights hinted rows', () => {
  const h = start();
  const lead = () => h.document.querySelector('[data-lead]').textContent;
  assert.match(lead(), /Коснись подходящих секторов/);
  h.select('[data-mode="list"]');
  assert.doesNotMatch(lead(), /Коснись|сектор|центру/);
  h.select('[data-hint="obida"]');
  const rows = [...h.document.querySelectorAll('[data-lrow].hint')].map(r => r.dataset.lrow);
  assert.deepEqual(rows.sort(), ['5', '7']);
  assert.match(h.document.querySelector('[data-hint-box]').textContent, /В списке выделено: грусть, злость/);
  h.select('[data-mode="wheel"]');
  assert.match(lead(), /Коснись подходящих секторов/);
  assert.match(h.document.querySelector('[data-hint-box]').textContent, /На колесе выделено/);
  assert.deepEqual(h.errors, []);
});

test('hub shows the chosen word or the count', () => {
  const h = start();
  const hub = () => [h.document.querySelector('[data-hub1]').textContent, h.document.querySelector('[data-hub2]').textContent];
  assert.deepEqual(hub(), ['что', 'со мной?']);
  h.select('.wcell[data-f="7"][data-j="2"]');
  assert.deepEqual(hub(), ['раздражение', '']);
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.deepEqual(hub(), ['2', 'выбрано']);
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.deepEqual(hub(), ['раздражение', '']);
  h.select('.wcell[data-f="7"][data-j="2"]');
  assert.deepEqual(hub(), ['что', 'со мной?']);
  assert.deepEqual(h.errors, []);
});

test('bottom bar lists chosen words and enables the next button', () => {
  const h = start();
  assert.match(h.document.querySelector('[data-sum]').textContent, /Выбери хотя бы одно/);
  h.select('.wcell[data-f="7"][data-j="0"]');
  h.select('.wcell[data-f="3"][data-j="1"]');
  assert.equal(h.document.querySelector('[data-sum]').textContent, 'Выбрано: страх, ярость');
  assert.equal(h.document.querySelector('[data-done]').disabled, false);
  assert.equal(h.document.querySelector('[data-done]').textContent, 'Дальше');
});

test('search finds words by synonyms and selects them', () => {
  const h = start();
  const type = text => { const i = h.document.querySelector('#wheelQ'); i.value = text; i.dispatchEvent(new h.context.Event('input', { bubbles: true })); h.flush(); };
  assert.equal(h.document.querySelector('[data-suggest]').hidden, false);
  type('бесит');
  assert.equal(h.document.querySelector('[data-suggest]').hidden, true);
  const r = h.document.querySelector('[data-rkey="7-2"]');
  assert.ok(r);
  assert.match(r.textContent, /раздражение/);
  h.select('[data-rkey="7-2"]');
  assert.equal(h.document.querySelector('.wcell[data-f="7"][data-j="2"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('[data-rkey="7-2"]').getAttribute('aria-pressed'), 'true');
  type('раздражает');
  assert.ok(h.document.querySelector('[data-rkey="7-2"]'));
  type('пустота');
  h.select('[data-rhint="pustota"]');
  assert.ok(h.document.querySelectorAll('.wcell.hint').length > 0);
  type('ыыыы');
  assert.match(h.document.querySelector('[data-results]').textContent, /Такого слова нет/);
  type('');
  assert.equal(h.document.querySelector('[data-suggest]').hidden, false);
  assert.deepEqual(h.errors, []);
});

test('final screen shows chosen words, needs and a clarity question without saving', () => {
  const h = start();
  h.select('.wcell[data-f="3"][data-j="1"]');
  h.select('.wcell[data-f="7"][data-j="0"]');
  h.click('[data-done]');
  const res = h.document.querySelector('[data-wheel-result]');
  assert.ok(res);
  assert.equal(res.querySelectorAll('.wmini path.on').length, 2);
  assert.match(res.querySelector('.wres-words').textContent, /страх.*ярость/s);
  assert.match(res.querySelector('.wres-needs').textContent, /Страх\..*Безопасность.*Злость\..*Граница/s);
  assert.equal(h.document.querySelector('[data-after]'), null);
  h.click('[data-ask="same"]');
  assert.match(h.document.querySelector('[data-clarity-note]').textContent, /Так бывает/);
  assert.equal(h.document.querySelectorAll('[data-ask].sel').length, 1);
  h.click('[data-ask="no"]');
  assert.match(h.document.querySelector('[data-clarity-note]').textContent, /Это нормально/);
  h.click('[data-wheel-more]');
  assert.equal(h.document.querySelector('.wcell[data-f="3"][data-j="1"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('[data-sum]').textContent, 'Выбрано: страх, ярость');
  assert.deepEqual(h.errors, []);
});

test('family notes are collapsed and the strong-feeling note comes before combinations', () => {
  const h = start();
  h.select('.wcell[data-f="7"][data-j="0"]');
  h.select('.wcell[data-f="3"][data-j="1"]');
  const det = h.document.querySelectorAll('.wheel-det');
  assert.equal(det.length, 2);
  assert.ok([...det].every(d => !d.hasAttribute('open')));
  const html = h.document.querySelector('[data-explanation]').innerHTML;
  assert.ok(html.indexOf('Чувство сильное') > 0 && html.indexOf('Чувство сильное') < html.indexOf('data-combinations'));
  h.click('[data-done]');
  assert.ok(h.document.querySelectorAll('.wmini path[data-f]').length === 24);
  assert.deepEqual(h.errors, []);
});
