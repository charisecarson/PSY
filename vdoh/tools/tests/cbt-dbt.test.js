const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const optByText = (h, text) => [...body(h).querySelectorAll('[data-o]')].find(b => b.textContent.trim().startsWith(text));

const thoughtStart = h => {
  h.context.appTest.openPractice('thought', { start: true }); h.flush();
  h.input('#ff0', 'Situation'); h.click('#sheetBody [data-next]');
  h.input('#ff1', 'Thought'); h.click('#sheetBody [data-next]');
  h.input('#ff2', 'Fear'); h.click('#sheetBody [data-next]');
  h.scale(7);
};

test('thought analysis: chosen patterns add their questions to the facts against', () => {
  const h = harness(); thoughtStart(h);
  assert.match(body(h).querySelector('h2').textContent, /шаблон/);
  optByText(h, 'Всегда и никогда').click(); h.flush();
  optByText(h, 'Мысленный фильтр').click(); h.flush();
  h.click('#sheetBody [data-next]');
  h.click('#sheetBody [data-skip]');
  assert.match(body(h).textContent, /Были ли исключения\?/);
  assert.match(body(h).textContent, /Что было хорошего или нейтрального/);
  assert.doesNotMatch(body(h).textContent, /Что между/);
});

test('thought analysis: pattern step is optional, has no limit and the facts hint stays clean without a choice', () => {
  const h = harness(); thoughtStart(h);
  assert(body(h).querySelector('.opts .opt'));
  for (const t of ['Катастрофа', 'Ярлык', 'Должен', 'Предсказание']) { optByText(h, t).click(); h.flush(); }
  assert.equal(body(h).querySelectorAll('[aria-pressed="true"]').length, 4);
  optByText(h, 'Предсказание').click(); h.flush();
  assert.equal(body(h).querySelectorAll('[aria-pressed="true"]').length, 3);
  for (const t of ['Катастрофа', 'Ярлык', 'Должен']) { optByText(h, t).click(); h.flush(); }
  assert(body(h).querySelector('[data-next]').disabled);
  h.click('#sheetBody [data-skip]');
  h.click('#sheetBody [data-skip]');
  assert.match(body(h).querySelector('h2').textContent, /Факты «против»/);
  assert.doesNotMatch(body(h).textContent, /\?\s*\.|Что между|исключения/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('thought analysis: step counter, thought quote, privacy note only on the first field, several feelings', () => {
  const h = harness();
  h.context.appTest.openPractice('thought', { start: true }); h.flush();
  assert.match(body(h).querySelector('.q-period').textContent, /Шаг 1 из 9/);
  assert.equal(body(h).querySelectorAll('.privacy').length, 1);
  h.input('#ff0', 'Situation'); h.click('#sheetBody [data-next]');
  assert.equal(body(h).querySelectorAll('.privacy').length, 0);
  assert.equal(body(h).querySelector('.voice-quote'), null);
  h.input('#ff1', 'Thought'); h.click('#sheetBody [data-next]');
  const chip = t => [...body(h).querySelectorAll('[data-c]')].find(b => b.textContent === t);
  chip('тревога').click(); chip('стыд').click(); chip('вина').click(); chip('стыд').click();
  assert.equal(h.document.querySelector('#ff2').value, 'тревога, вина');
  assert.equal(chip('тревога').getAttribute('aria-pressed'), 'true'); assert.equal(chip('стыд').getAttribute('aria-pressed'), 'false');
  h.click('#sheetBody [data-next]');
  assert.match(body(h).querySelector('.q-period').textContent, /Шаг 4 из 9/);
  assert.equal(body(h).querySelector('.voice-quote').textContent, 'Thought');
  assert.equal(body(h).querySelector('.voice-quote').dataset.label, 'твоя мысль:');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('thought analysis: full path saves belief, patterns and the summary; no drop adds a calm note', () => {
  const h = harness(); thoughtStart(h);
  optByText(h, 'Ярлык').click(); h.flush(); h.click('#sheetBody [data-next]');
  h.input('#ff5', 'Pro'); h.click('#sheetBody [data-next]');
  h.input('#ff6', 'Con'); h.click('#sheetBody [data-next]');
  h.input('#ff7', 'Balanced'); h.click('#sheetBody [data-next]');
  h.scale(7);
  assert.equal(body(h).querySelector('.tr-hero').getAttribute('aria-label'), 'Вера в мысль: было 7, стало 7 из 10');
  assert.match(body(h).querySelector('.tr-verdict').textContent, /Пока без изменений/);
  assert.equal(body(h).querySelector('.tr-was p').textContent, 'Thought');
  assert.equal(body(h).querySelector('.tr-now p').textContent, 'Balanced');
  assert.deepEqual([...body(h).querySelectorAll('.tr-chip')].map(x => x.textContent), ['Fear', 'Ярлык']);
  assert.deepEqual([...body(h).querySelectorAll('.tr-fact')].map(x => x.textContent), ['СитуацияSituation', 'Факты «за»Pro', 'Факты «против»Con']);
  assert(body(h).querySelector('[data-rec="ground"]'));
  const [rec] = JSON.parse(h.store.get('vdoh-thoughts'));
  assert.equal(rec.belief, 7); assert.equal(rec.belief2, 7); assert.deepEqual(rec.dist, ['Ярлык']); assert.equal(rec.th, 'Thought');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('thought analysis: the situation can be skipped and a drop in belief shows no extra note', () => {
  const h = harness();
  h.context.appTest.openPractice('thought', { start: true }); h.flush();
  h.click('#sheetBody [data-skip]');
  h.input('#ff1', 'Thought'); h.click('#sheetBody [data-next]');
  h.input('#ff2', 'Fear'); h.click('#sheetBody [data-next]');
  h.scale(8); h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  h.input('#ff6', 'Con'); h.click('#sheetBody [data-next]');
  h.input('#ff7', 'Balanced'); h.click('#sheetBody [data-next]');
  h.scale(3);
  assert.equal(body(h).querySelector('.tr-hero').getAttribute('aria-label'), 'Вера в мысль: было 8, стало 3 из 10');
  assert.match(body(h).querySelector('.tr-verdict').textContent, /заметно ослабла/);
  assert.doesNotMatch(body(h).textContent, /Ситуация|Шаблоны мышления/);
  assert.match(body(h).textContent, /Сохранено в «Моё/);
  assert.equal(body(h).querySelector('[data-rec]'), null);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('wave: buying branch asks questions before the wave and the summary shows the answers with the change', () => {
  const h = harness();
  h.startPractice('wave');
  h.click('#sheetBody [data-w="0"]'); h.input('#itemField', 'Jacket'); h.input('#sheetBody .sl-in', '8'); h.click('#sheetBody [data-next]');
  assert.match(body(h).querySelector('h2').textContent, /вопросов о покупке/); assert.equal(body(h).querySelector('.wave-time'), null);
  const chip = (q, i) => h.click(`#sheetBody [data-q="${q}"][data-o="${i}"]`);
  assert(body(h).querySelector('[data-next]').disabled);
  chip('q1', 2); chip('q2', 2); chip('q3', 2); h.input('#sumField', '3000'); h.click('#sheetBody [data-next]');
  assert(body(h).querySelector('.wave-time'));
  h.click('#sheetBody [data-end]'); h.input('#sheetBody .sl-in', '3'); h.click('#sheetBody [data-log]');
  const text = body(h).textContent;
  assert.match(text, /Было 8, стало 3/); assert.match(text, /уже не понадобится/); assert.match(text, /Похожее дома уже есть/);
  assert.match(text, /Твои ответы/); assert.match(text, /Скорее нет/); assert.match(text, /3000 ₽/);
  assert(body(h).querySelector('[data-rec="jar"]')); assert(body(h).querySelector('[data-rec="wheel"]'));
  h.click('#sheetBody [data-defer]');
  const saved = JSON.parse(h.store.get('vdoh-deferred'));
  assert.equal(saved.length, 1); assert.equal(saved[0].what, 'Jacket'); assert.equal(saved[0].sum, 3000);
  assert.equal([...h.store.values()].some(v => /"q1"|Скорее нет/.test(String(v))), false);
});

test('wave: questions can be skipped and Back from them returns to the start with the choice kept', () => {
  const h = harness();
  h.startPractice('wave');
  h.click('#sheetBody [data-w="0"]'); h.input('#sheetBody .sl-in', '6'); h.click('#sheetBody [data-next]');
  h.click('[data-practice-back]');
  assert.equal(body(h).querySelector('[data-w="0"]').classList.contains('sel'), true);
  h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-skip]');
  assert(body(h).querySelector('.wave-time'));
  h.click('#sheetBody [data-end]'); h.click('#sheetBody [data-skip]');
  assert.equal(body(h).textContent.includes('Твои ответы'), false); assert(body(h).querySelector('[data-defer]'));
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('assertive phrase does not add a period after a question', () => {
  const h = harness();
  h.context.appTest.openPractice('ask', { start: true }); h.flush();
  optByText(h, 'Попросить').click(); h.flush(); h.timed();
  h.input('#ff1', 'Facts'); h.click('#sheetBody [data-next]');
  h.input('#ff2', 'I worry'); h.click('#sheetBody [data-next]');
  h.input('#ff3', 'Can you help?'); h.click('#sheetBody [data-next]');
  h.click('#sheetBody [data-skip]');
  const quote = body(h).querySelector('.kind-card').textContent;
  assert.match(quote, /Can you help\?$/);
  assert.doesNotMatch(quote, /\?\./);
});

test('assertive phrase: step title and examples follow the chosen mode', () => {
  const h = harness();
  const heads = mode => {
    h.context.appTest.openPractice('ask', { start: true }); h.flush();
    optByText(h, mode).click(); h.flush(); h.timed();
    const out = [];
    for (let i = 1; i <= 4; i++) {
      out.push([body(h).querySelector('h2').textContent, body(h).querySelector(`#ff${i}`).placeholder]);
      if (i < 4) { h.input(`#ff${i}`, 'x'); h.click('#sheetBody [data-next]'); }
    }
    return out;
  };
  const ask = heads('Попросить'), refuse = heads('Отказать');
  assert.equal(ask[2][0], 'О чём ты просишь'); assert.equal(refuse[2][0], 'Что ты не сможешь сделать');
  assert.equal(ask[3][0], 'Чем это хорошо для вас обоих'); assert.equal(refuse[3][0], 'Чем это хорошо для тебя');
  assert.notEqual(ask[0][1], refuse[0][1]); assert.notEqual(ask[1][1], refuse[1][1]); assert.notEqual(ask[3][1], refuse[3][1]);
  [...ask, ...refuse].forEach(([t, ph]) => { assert.doesNotMatch(t, /\{\{/); assert.doesNotMatch(ph, /\{\{/); });
  assert.equal(h.errors.length, 0, h.errors.join());
});

test('thought analysis: result screen verdicts follow the change and a rise offers calming practices', () => {
  const h = harness(); thoughtStart(h);
  h.click('#sheetBody [data-skip]'); h.click('#sheetBody [data-skip]');
  h.input('#ff6', 'Con'); h.click('#sheetBody [data-next]');
  h.input('#ff7', 'Balanced'); h.click('#sheetBody [data-next]');
  h.scale(9);
  assert.match(body(h).querySelector('.tr-verdict').textContent, /выросла/);
  assert(body(h).querySelector('[data-rec="ground"]'));
  assert.equal(body(h).querySelector('.tr-seg').classList.contains('up'), true);
  assert.equal(h.errors.length, 0, String(h.errors));
});
