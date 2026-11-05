const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const next = h => h.click('#sheetBody [data-next]');
const pick = (h, sel) => h.click('#sheetBody ' + sel);
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');

function toCheck(h, priorities = ['work', 'health'], action = 'Согласиться на проект') {
  h.startPractice('gps');
  for (const id of priorities) pick(h, `[data-p="${id}"]`);
  next(h);
  h.input('#gpsAction', action); next(h);
  next(h);
}

test('priorities are limited to three, remembered and preselected next time', () => {
  const h = harness();
  h.startPractice('gps');
  assert(body(h).querySelector('[data-next]').disabled);
  for (const id of ['work', 'health', 'close']) pick(h, `[data-p="${id}"]`);
  assert.match(body(h).querySelector('[data-count]').textContent, /3 из 3/);
  pick(h, '[data-p="money"]');
  assert.equal(body(h).querySelector('[data-p="money"]').getAttribute('aria-pressed'), 'false');
  assert.match(body(h).querySelector('[data-count]').textContent, /Сними один/);
  assert.equal(h.document.querySelector('#toast').classList.contains('show'), false);
  next(h);
  assert.deepEqual(raw(h, 'vdoh-gps'), ['work', 'health', 'close']);
  const again = harness({ storage: { 'vdoh-gps': JSON.stringify(['rest']) } });
  again.startPractice('gps');
  assert.equal(body(again).querySelector('[data-p="rest"]').getAttribute('aria-pressed'), 'true');
  assert(!body(again).querySelector('[data-next]').disabled);
});

test('a broken stored selection is ignored', () => {
  const h = harness({ storage: { 'vdoh-gps': JSON.stringify(['bad', 'work', 'work', 7]) } });
  h.startPractice('gps');
  assert.deepEqual([...body(h).querySelectorAll('[data-p][aria-pressed="true"]')].map(b => b.dataset.p), ['work']);
});

test('the next step waits for an action and for a rating of every priority', () => {
  const h = harness();
  h.startPractice('gps');
  pick(h, '[data-p="work"]'); pick(h, '[data-p="health"]'); next(h);
  assert(body(h).querySelector('[data-next]').disabled);
  h.input('#gpsAction', 'Согласиться'); next(h);
  next(h);
  assert(body(h).querySelector('[data-next]').disabled);
  pick(h, '[data-r="work:toward"]');
  assert(body(h).querySelector('[data-next]').disabled);
  pick(h, '[data-r="health:away"]');
  assert(!body(h).querySelector('[data-next]').disabled);
});

test('the result shows each priority with its rating in words and a mark', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:toward"]'); pick(h, '[data-r="health:away"]'); next(h);
  const rows = [...body(h).querySelectorAll('.ts-item')].map(x => [x.querySelector('.ts-num').textContent, x.querySelector('.ts-title').textContent, x.querySelector('.saved-date').textContent]);
  assert.deepEqual(rows, [['↗', 'Работа и учёба', 'Приближает'], ['↘', 'Здоровье и самочувствие', 'Отдаляет']]);
  assert.match(body(h).textContent, /Согласиться на проект/);
  assert.match(body(h).textContent, /твои оценки, а не прогноз/);
  assert(body(h).querySelector('[data-help]'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the decision gives a short note on the result and the follow-up cards on the finish', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:neutral"]'); pick(h, '[data-r="health:unknown"]'); next(h);
  pick(h, '[data-d="pause"]');
  assert.match(body(h).querySelector('[data-after]').textContent, /Пауза/);
  assert.equal(body(h).querySelector('[data-rec]'), null);
  pick(h, '[data-d="act"]');
  assert.match(body(h).querySelector('[data-after]').textContent, /это опора/);
  pick(h, '[data-done]');
  assert.equal(body(h).querySelector('[data-rec]').dataset.rec, 'tiny');
  assert.match(body(h).textContent, /Дальше — первый шаг/);
});

for (const [decision, recs] of [['pause', ['wave', 'scen']], ['change', ['problem']], ['act', ['tiny']]]) {
  test(`the finish after "${decision}" offers ${recs.join(', ')}`, () => {
    const h = harness();
    toCheck(h);
    pick(h, '[data-r="work:toward"]'); pick(h, '[data-r="health:toward"]'); next(h);
    pick(h, `[data-d="${decision}"]`); pick(h, '[data-done]');
    assert.deepEqual([...body(h).querySelectorAll('[data-rec]')].map(b => b.dataset.rec), recs);
  });
}

test('the finish without a decision has no cards', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:toward"]'); pick(h, '[data-r="health:toward"]'); next(h); pick(h, '[data-done]');
  assert.equal(body(h).querySelector('[data-rec]'), null);
});

test('the verdict names the gain and the price for mixed ratings', () => {
  const h = harness();
  toCheck(h);
  pick(h, '[data-r="work:toward"]'); pick(h, '[data-r="health:away"]'); next(h);
  const t = body(h).querySelector('.gps-verdict').textContent;
  assert.match(t, /Приближает: «Работа и учёба»\. Отдаляет: «Здоровье и самочувствие»/);
  assert.match(t, /цена/);
  assert(body(h).querySelector('.gps-summary .critic-quote'));
  assert(body(h).querySelector('.gps-summary .gps-verdict'));
  pick(h, '[data-d="act"]');
  assert.match(body(h).querySelector('[data-after]').textContent, /зная, что оно отдаляет/);
});

test('the verdict covers all-forward, all-away, neutral and unknown ratings', () => {
  const v = (a, b) => { const h = harness(); toCheck(h); pick(h, `[data-r="work:${a}"]`); pick(h, `[data-r="health:${b}"]`); next(h); return body(h).querySelector('.gps-verdict').textContent + '|' + (body(h).querySelector('.sh-lead')?.textContent || ''); };
  assert.match(v('toward', 'toward'), /ведёт вперёд/);
  assert.match(v('away', 'away'), /Ни к одному из приоритетов действие не приближает/);
  assert.match(v('neutral', 'neutral'), /почти не влияет/);
  assert.match(v('unknown', 'unknown'), /Пока неясно/);
  assert.match(v('toward', 'unknown'), /Что нужно узнать, чтобы понять про «Здоровье и самочувствие»/);
});

test('the rating step shows the chosen action above the heading and plain chips without arrows', () => {
  const h = harness();
  toCheck(h);
  assert.deepEqual([...body(h).querySelectorAll('[data-r^="work:"]')].map(b => b.dataset.r), ['work:toward', 'work:neutral', 'work:away', 'work:unknown']);
  assert.doesNotMatch(body(h).textContent, /регулярно|↗|↘/);
  const pin = body(h).querySelector('.thought-quote');
  assert.equal(pin.getAttribute('data-label'), 'твоё действие:');
  assert.equal(pin.nextElementSibling.tagName, 'H2');
});

test('example starts fill the action field and the "next" button waits for more text', () => {
  const h = harness();
  h.startPractice('gps');
  pick(h, '[data-p="work"]'); next(h);
  pick(h, '[data-s="1"]');
  assert.equal(body(h).querySelector('#gpsAction').value, 'Написать ');
  assert(body(h).querySelector('[data-next]').disabled);
  h.input('#gpsAction', 'Написать начальнику'); 
  assert(!body(h).querySelector('[data-next]').disabled);
  assert.equal(body(h).querySelector('[data-starts]').hidden, true);
});

test('the optional drive step can be skipped and its answer is never stored', () => {
  const h = harness();
  h.startPractice('gps');
  pick(h, '[data-p="work"]'); next(h);
  h.input('#gpsAction', 'Согласиться'); next(h);
  assert.equal(body(h).querySelector('[data-next]').textContent, 'Пропустить');
  pick(h, '[data-w="tired"]'); pick(h, '[data-w="fear"]');
  assert.equal(body(h).querySelector('[data-next]').textContent, 'Дальше');
  pick(h, '[data-w="calm"]'); pick(h, '[data-w="unsure"]');
  assert.deepEqual([...body(h).querySelectorAll('[data-w][aria-pressed="true"]')].map(b => b.dataset.w), ['tired', 'fear', 'calm', 'unsure']);
  pick(h, '[data-w="calm"]'); pick(h, '[data-w="unsure"]'); next(h);
  pick(h, '[data-r="work:toward"]'); next(h);
  assert.match(body(h).querySelector('.gps-nudge').textContent, /усталость, страх или тревога/);
  assert.match(body(h).querySelector('.gps-nudge').textContent, /пауза/);
  assert.deepEqual([...h.store.keys()].filter(k => k.startsWith('vdoh-') && k !== 'vdoh-gps' && /tired|fear/.test(h.store.get(k))), []);
});

test('"own variant" opens a text field, keeps the text on the way back and mentions it in the note', () => {
  const h = harness();
  h.startPractice('gps');
  pick(h, '[data-p="work"]'); next(h);
  h.input('#gpsAction', 'Согласиться'); next(h);
  assert.equal(body(h).querySelector('[data-own]').hidden, true);
  pick(h, '[data-w="own"]');
  assert.equal(body(h).querySelector('[data-own]').hidden, false);
  h.input('#gpsOwn', 'боюсь отказать');
  pick(h, '[data-w="tired"]'); next(h);
  pick(h, '[data-r="work:toward"]'); next(h);
  assert.match(body(h).querySelector('.gps-nudge').textContent, /усталость, «боюсь отказать»/);
  pick(h, '[data-prev]'); pick(h, '[data-prev]');
  assert.equal(body(h).querySelector('#gpsOwn').value, 'боюсь отказать');
  assert.deepEqual([...h.store.keys()].filter(k => k.startsWith('vdoh-') && h.store.get(k).includes('боюсь')), []);
});

test('"duty" gets its own note and calm adds none', () => {
  const run = id => { const h = harness(); h.startPractice('gps'); pick(h, '[data-p="work"]'); next(h); h.input('#gpsAction', 'Согласиться'); next(h); pick(h, `[data-w="${id}"]`); next(h); pick(h, '[data-r="work:toward"]'); next(h); return body(h).querySelector('.gps-nudge'); };
  assert.match(run('duty').textContent, /чьё это «надо»/);
  assert.equal(run('calm'), null);
});

test('the first screen offers the values practice for those who do not know their priorities', () => {
  const h = harness();
  h.startPractice('gps');
  assert(body(h).querySelector('[data-values]'));
  pick(h, '[data-p="work"]');
  assert.match(body(h).querySelector('[data-hint]').textContent, /Работа и учёба: /);
});

test('the typed action is never stored; only the priorities are', () => {
  const h = harness();
  toCheck(h, ['work'], 'Секретное действие');
  pick(h, '[data-r="work:toward"]'); next(h); pick(h, '[data-d="act"]'); pick(h, '[data-done]');
  assert.deepEqual([...h.store.keys()].filter(k => k.startsWith('vdoh-') && h.store.get(k).includes('Секретное')), []);
  assert.deepEqual(raw(h, 'vdoh-gps'), ['work']);
});

test('the practice has a page, a share image, a short card text and sits on the observe shelf', () => {
  assert.equal(fs.existsSync(__dirname + '/../../p/vnutrennij-gps/index.html'), true);
  assert.equal(fs.existsSync(__dirname + '/../../img/og/vnutrennij-gps.png'), true);
  assert.ok(fs.readFileSync(__dirname + '/../../sitemap.xml', 'utf8').includes('/p/vnutrennij-gps/'));
  const h = harness({ drafts: false });
  while (h.document.querySelector('[data-all-more]')) h.click('[data-all-more]');
  assert.match(h.document.querySelector('[data-open="gps"] .pcard-desc').textContent, /Сверяет выбор с твоими приоритетами/);
});
