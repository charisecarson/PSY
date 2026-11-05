const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const text = h => body(h).textContent.replace(/\s+/g, ' ');
const next = h => h.click('#sheetBody [data-next]');
const opt = (h, n) => { h.click(`#sheetBody [data-o="${n}"]`); h.timed(); };
const pick = (h, t) => { const b = [...body(h).querySelectorAll('[data-o]')].find(x => x.textContent.includes(t)); h.click(`#sheetBody [data-o="${b.dataset.o}"]`); };
const toggle = (h, n) => h.click(`#sheetBody [data-o="${n}"]`);
const fill = (h, v) => h.input('#sheetBody .field', v);
const chip = (h, n) => h.click(`#sheetBody [data-c="${n}"]`);
const raw = (h, key) => JSON.parse(h.store.get(key) || 'null');
const PLAN = { t: 1, signs: ['Жар в лице'], main: 'Жар в лице', phrase: 'Мне нужна пауза. Вернусь позже.', mins: 30, after: '30 минут', cool: ['Прогулка', 'Стакан воды'], signal: 'пауза', ya: 'Когда меня перебивают, я чувствую обиду. Прошу дать мне закончить мысль.' };

function constructor(h) {
  next(h);
  fill(h, 'меня перебивают'); next(h);
  fill(h, 'обиду'); next(h);
  h.click('#sheetBody [data-skip]');
  fill(h, 'дать мне закончить мысль'); next(h);
}

test('the practice opens with the choice between a conflict right now and preparation', () => {
  const h = harness();
  h.startPractice('timeout');
  assert.match(text(h), /Что сейчас происходит\?/);
  assert.deepEqual([...body(h).querySelectorAll('[data-o]')].map(b => b.textContent.trim()), ['Я ещё в разговоре', 'Я уже отдельно, мне надо остыть', 'Хочу подготовиться']);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('right now, still in the conversation: phrase with the default time and no clock time, cooling, return time and extension', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 0);
  assert.doesNotMatch(text(h), /Где ты сейчас\?|Сколько времени тебе нужно/);
  assert.match(text(h), /Спокойно скажи только эту фразу и уходи/);
  assert.match(text(h), /Мне нужно время, чтобы успокоиться\. Вернусь к разговору через 20 минут\./);
  assert.doesNotMatch(text(h), /конструктивно/);
  assert.doesNotMatch(text(h), /\d\d:\d\d/);
  assert.match(text(h), /Если рядом ребёнок/);
  next(h);
  assert.match(text(h), /Что выбираешь, чтобы успокоиться\?/);
  assert.match(text(h), /Не годится: переписка о споре, руль, алкоголь\./);
  assert.doesNotMatch(text(h), /из твоего плана/);
  assert.deepEqual([...body(h).querySelectorAll('[data-o]')].map(b => b.querySelector('span').firstChild.textContent.trim()), ['Холодная вода на лицо и запястья', 'Потрясти руками', 'Длинные выдохи', 'Стакан воды', 'Лестница или приседания', 'Прогулка']);
  assert.equal(body(h).querySelectorAll('.opt-d')[0].textContent, 'около 30 секунд · не подходит при проблемах с сердцем');
  opt(h, 5);
  assert.match(text(h), /Выйди пройтись/); assert.match(text(h), /Телефон в карман/);
  assert.doesNotMatch(text(h), /Остываю|Выдох длиннее вдоха|\d:\d\d/);
  assert(!body(h).querySelector('[data-pause]'));
  next(h);
  assert.match(text(h), /Как ты сейчас\?/);
  assert.doesNotMatch(text(h), /\d\d:\d\d|таймер/);
  opt(h, 1);
  assert.match(text(h), /Попробуй другой способ/);
  assert.equal(body(h).querySelectorAll('[data-o]').length, 7);
  opt(h, 6);
  assert.match(text(h), /Мне нужно ещё 10 минут\. Давай вернёмся к разговору через 10 минут\./);
  next(h);
  assert.match(text(h), /Попробуй другой способ/);
  opt(h, 0);
  assert.match(text(h), /Умойся холодной водой/); assert.match(text(h), /Не подходит при проблемах с сердцем/);
  next(h);
  assert.match(text(h), /Как ты сейчас\?/);
  opt(h, 0);
  assert.match(text(h), /Возвращайся/);
  assert.match(text(h), /Вернись, когда пройдёт обещанное время\. Начни с того, что важно тебе/);
  assert.doesNotMatch(text(h), /из твоего плана/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('every way to cool down has its own screen; breathing is the only one with a timer', () => {
  const titles = ['Умойся холодной водой', 'Стряхни напряжение', 'Подыши медленно', 'Выпей воды', 'Подвигайся', 'Выйди пройтись'];
  titles.forEach((title, n) => {
    const h = harness();
    h.startPractice('timeout');
    opt(h, 1); opt(h, n);
    assert.match(text(h), new RegExp(title));
    assert.equal(!!body(h).querySelector('[data-pause]'), n === 2);
    next(h);
    assert.match(text(h), /Как ты сейчас\?/);
    assert.equal(h.errors.length, 0, String(h.errors));
  });
});

test('right now, already apart: the phrase screen is skipped', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 1);
  assert.match(text(h), /Что выбираешь, чтобы успокоиться\?/);
  assert.doesNotMatch(text(h), /Спокойно скажи только эту фразу/);
});

test('the I-message constructor after returning builds the sentence, skips the optional reason and does not save anything', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 1); opt(h, 5);
  next(h); opt(h, 0);
  assert.match(text(h), /Возвращайся/);
  assert.doesNotMatch(text(h), /обещанное время/);
  assert.match(text(h), /^ВозвращайсяНачни с того/);
  assert(body(h).querySelector('[data-b2]'));
  next(h);
  assert.match(text(h), /Я-сообщение/); assert.match(text(h), /Вместо/); assert.match(text(h), /Лучше/);
  assert(!body(h).querySelector('[data-say]'));
  next(h);
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  fill(h, 'меня перебивают'); next(h);
  fill(h, 'обиду'); next(h);
  assert.match(text(h), /Почему это для тебя важно\?/);
  h.click('#sheetBody [data-skip]');
  assert.match(text(h), /О чём ты просишь\?/);
  fill(h, 'дать мне закончить мысль'); next(h);
  assert.match(text(h), /Когда меня перебивают, я чувствую обиду\. Прошу дать мне закончить мысль\./);
  assert(body(h).querySelector('[data-say]'));
  next(h);
  assert.equal(h.store.has('vdoh-timeout'), false);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the reason is added to the sentence when filled and the first letter is lowered', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 1); opt(h, 5);
  next(h); opt(h, 0);
  next(h); next(h);
  fill(h, 'Меня перебивают'); next(h);
  fill(h, 'Обиду'); next(h);
  fill(h, 'Договорить до конца'); next(h);
  fill(h, 'Дать мне закончить мысль'); next(h);
  assert.match(text(h), /Когда меня перебивают, я чувствую обиду, потому что мне важно договорить до конца\. Прошу дать мне закончить мысль\./);
});

test('preparation: several signs, own sign, main sign, phrase, time, cooling, signal, agreement, constructor, experiments and saved plan', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 2);
  assert.match(text(h), /Как ты понимаешь, что начинаешь закипать\?/);
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  toggle(h, 0); toggle(h, 4);
  h.click('#sheetBody [data-own]');
  h.input('#sheetBody [data-own-row] input', 'Ком в горле');
  h.click('#sheetBody [data-own-ok]');
  assert.match(text(h), /Какой знак самый главный\?/);
  assert.deepEqual([...body(h).querySelectorAll('[data-o]')].map(b => b.textContent.trim()), ['Жар в лице', 'Колотится сердце', 'Ком в горле']);
  opt(h, 1);
  assert.match(text(h), /Какая фраза кажется тебе комфортней\?/);
  assert.equal(body(h).querySelector('[data-next]').disabled, true);
  chip(h, 1); next(h);
  assert.match(text(h), /Скажи вслух/); assert.match(text(h), /Я сейчас слишком злюсь, чтобы говорить\./);
  next(h);
  assert.match(text(h), /Сколько времени тебе нужно, чтобы остыть\?/);
  opt(h, 1);
  assert.match(text(h), /Что выбираешь, чтобы успокоиться\?/); assert.match(text(h), /Можно выбрать несколько/); assert.match(text(h), /Лестница или приседания/);
  toggle(h, 5); toggle(h, 3); next(h);
  assert.match(text(h), /Слово-сигнал/);
  opt(h, 2);
  assert.match(text(h), /Договорись заранее/); assert.match(text(h), /если один из нас говорит «стоп»/);
  next(h);
  assert.match(text(h), /Заготовь слова на момент/);
  constructor(h);
  assert.match(text(h), /Фраза попадёт в твой план/); assert.match(text(h), /Когда меня перебивают, я чувствую обиду\. Прошу дать мне закончить мысль\./);
  next(h);
  assert.match(text(h), /Эксперимент 1 из 3/); assert.match(text(h), /Ты замечаешь: колотится сердце\./);
  assert.deepEqual([...body(h).querySelectorAll('[data-o]')].map(b => b.textContent.trim()).sort(), ['Взять тайм-аут', 'Молча хлопнуть дверью', 'Ответить резко в ответ'].sort());
  assert.equal(body(h).querySelector('[data-next]').disabled, true); assert(body(h).querySelector('[data-fb]').hidden);
  assert(body(h).querySelector('.exp-scene')); assert.match(body(h).querySelector('.exp-h').textContent, /Эксперимент 1 из 3/);
  pick(h, 'Молча хлопнуть'); assert.match(text(h), /Что получилось/); assert.match(text(h), /Выход без слов похож на бегство/); assert.equal(body(h).querySelector('[data-next]').disabled, false);
  pick(h, 'Взять тайм-аут'); assert.doesNotMatch(text(h), /Выход без слов/); assert.match(text(h), /Верно: коротко скажи свою фразу/);
  assert.equal(body(h).querySelectorAll('[data-o].sel').length, 1); next(h);
  assert.match(text(h), /Эксперимент 2 из 3/); pick(h, 'Начать оправдываться'); assert.match(text(h), /Разговор возвращается в спор/); next(h);
  assert.match(text(h), /Эксперимент 3 из 3/); pick(h, 'Написать ответ'); assert.match(text(h), /Тоже годится/); next(h);
  assert.match(text(h), /Твой план тайм-аута/);
  assert.match(text(h), /Четыре шага: заметить, сказать, остыть, вернуться\./);
  assert.deepEqual([...body(h).querySelectorAll('.pt-lab')].map(e => e.textContent.replace(/^\d/, '')), ['Замечаю', 'Говорю и ухожу', 'Остываю', 'Возвращаюсь']);
  assert.equal(body(h).querySelector('.pt-main').textContent, 'Колотится сердце');
  assert.match(text(h), /Ком в горле/); assert.match(text(h), /30 минут/); assert.match(text(h), /Слово-сигнал/); assert.match(text(h), /стоп/);
  assert.doesNotMatch(text(h), /скриншот/);
  assert.equal(h.store.has('vdoh-timeout'), false);
  h.click('#sheetBody [data-save]');
  assert.equal(body(h).querySelector('[data-save]').disabled, true); assert.match(text(h), /Сохранено в «Моё»/);
  const rec = raw(h, 'vdoh-timeout');
  assert(Number.isFinite(rec.t));
  assert.deepEqual({ ...rec, t: 0 }, { t: 0, signs: ['Жар в лице', 'Колотится сердце', 'Ком в горле'], main: 'Колотится сердце', phrase: 'Я сейчас слишком злюсь, чтобы говорить. Давай продолжим позже.', mins: 30, after: '30 минут', cool: ['Прогулка', 'Стакан воды'], signal: 'стоп', ya: 'Когда меня перебивают, я чувствую обиду. Прошу дать мне закончить мысль.' });
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('one sign skips the question about the main sign and the experiments use it', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 2); toggle(h, 3); next(h);
  assert.match(text(h), /Какая фраза кажется тебе комфортней\?/);
  chip(h, 0); next(h); next(h); opt(h, 0); toggle(h, 0); next(h); opt(h, 0); next(h);
  constructor(h); next(h);
  assert.match(text(h), /Ты замечаешь: хочется перебить\./);
});

test('a saved plan is replaced only after confirmation', async () => {
  const h = harness({ storage: { 'vdoh-timeout': JSON.stringify(PLAN) } });
  h.startPractice('timeout');
  opt(h, 2); toggle(h, 0); next(h);
  chip(h, 0); next(h); next(h); opt(h, 2); toggle(h, 0); next(h); opt(h, 0); next(h);
  constructor(h); next(h);
  opt(h, 1); next(h); opt(h, 1); next(h); opt(h, 1); next(h);
  assert.equal(raw(h, 'vdoh-timeout').phrase, PLAN.phrase);
  h.click('#sheetBody [data-save]');
  await h.answer(false);
  assert.match(text(h), /Запись не сохранена/);
  assert.equal(raw(h, 'vdoh-timeout').phrase, PLAN.phrase);
});

test('with a saved plan the time question is skipped and the plan text is used', () => {
  const h = harness({ storage: { 'vdoh-timeout': JSON.stringify(PLAN) } });
  h.startPractice('timeout');
  opt(h, 0);
  assert.match(text(h), /Спокойно скажи только эту фразу и уходи/);
  assert.match(text(h), /Мне нужна пауза\. Вернусь позже\./);
  assert.doesNotMatch(text(h), /Сколько времени тебе нужно/);
  next(h);
  assert.deepEqual([...body(h).querySelectorAll('[data-o]')].map(b => b.querySelector('span').firstChild.textContent.trim()).slice(0, 3), ['Стакан воды', 'Прогулка', 'Холодная вода на лицо и запястья']);
  assert.equal(body(h).querySelectorAll('.opt-d')[0].textContent, 'пара минут · из твоего плана');
  assert.equal((text(h).match(/из твоего плана/g) || []).length, 2);
  opt(h, 0);
  assert.match(text(h), /Выпей воды/);
  next(h); opt(h, 0);
  assert.match(text(h), /из твоего плана/);
  assert.match(text(h), /Когда меня перебивают, я чувствую обиду\. Прошу дать мне закончить мысль\./);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('with a saved plan, already apart goes straight to cooling', () => {
  const h = harness({ storage: { 'vdoh-timeout': JSON.stringify(PLAN) } });
  h.startPractice('timeout');
  opt(h, 1);
  assert.match(text(h), /Что выбираешь, чтобы успокоиться\?/);
});

test('the plan is shown in the saved section, can be deleted after confirmation and is exported as a valid record', async () => {
  const h = harness({ url: 'https://vdoh.test/moe/saved/timeout_/', storage: { 'vdoh-timeout': JSON.stringify(PLAN) }, initial: true });
  const page = h.document.querySelector('#minePage');
  assert.match(page.textContent, /План тайм-аута/); assert.match(page.textContent, /Мне нужна пауза\. Вернусь позже\./); assert.match(page.textContent, /Составить заново/);
  h.click('[data-delete-plan]');
  await h.answer(true);
  assert.equal(h.store.has('vdoh-timeout'), false);
  const index = harness({ url: 'https://vdoh.test/moe/saved/', storage: { 'vdoh-timeout': JSON.stringify(PLAN) }, initial: true });
  assert.match(index.document.querySelector('#minePage').textContent, /План тайм-аута/);
  const broken = harness({ url: 'https://vdoh.test/moe/saved/timeout_/', storage: { 'vdoh-timeout': '{"phrase":5}' }, initial: true });
  assert(broken.document.querySelector('[data-delete-material]'));
});

test('the signal word can be skipped: the agreement step is skipped too and the plan has no signal', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 2); toggle(h, 3); next(h);
  chip(h, 0); next(h); next(h); opt(h, 0); toggle(h, 0); next(h);
  assert.match(text(h), /Слово-сигнал/);
  h.click('#sheetBody [data-skip]');
  assert.doesNotMatch(text(h), /Договорись заранее/);
  assert.match(text(h), /Заготовь слова на момент/);
  constructor(h); next(h);
  for (let n = 0; n < 3; n++) { h.click('#sheetBody [data-o="0"]'); next(h); }
  assert.match(text(h), /Твой план тайм-аута/);
  assert.doesNotMatch(text(h), /Слово-сигнал/);
  h.click('#sheetBody [data-save]');
  assert.equal(raw(h, 'vdoh-timeout').signal, '');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('experiment options are shuffled and feedback appears on the same screen', () => {
  const orders = new Set();
  for (let n = 0; n < 12; n++) {
    const h = harness();
    h.startPractice('timeout');
    opt(h, 2); toggle(h, 3); next(h);
    chip(h, 0); next(h); next(h); opt(h, 0); toggle(h, 0); next(h); opt(h, 0); next(h);
    constructor(h); next(h);
    orders.add([...body(h).querySelectorAll('[data-o]')].map(b => b.textContent.trim()).join('|'));
  }
  assert(orders.size > 1);
});

test('the I-message constructor offers extra chips in both fields of the sentence', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 0); next(h); opt(h, 5); next(h); opt(h, 0);
  next(h); next(h);
  const chips = () => [...body(h).querySelectorAll('[data-c]')].map(b => b.textContent.trim());
  assert.deepEqual(chips().slice(3), ['меня критикуют при других людях', 'решения, которые меня касаются, принимают без меня']);
  chip(h, 4); next(h);
  assert.deepEqual(chips().slice(5), ['раздражение', 'беспомощность']);
  chip(h, 6); next(h);
  assert.deepEqual(chips().slice(3), ['чувствовать, что меня слышат', 'понимать, что будет дальше']);
  chip(h, 3); next(h);
  assert.deepEqual(chips().slice(3), ['заранее предупреждать меня об изменениях планов', 'обсуждать со мной решения, которые меня касаются']);
  chip(h, 4); next(h);
  assert.match(text(h), /Когда решения, которые меня касаются, принимают без меня, я чувствую беспомощность, потому что мне важно чувствовать, что меня слышат\. Прошу обсуждать со мной решения, которые меня касаются\./);
});

test('leaving the plan without saving asks for confirmation; after saving the exit is free', async () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 2); toggle(h, 3); next(h);
  chip(h, 0); next(h); next(h); opt(h, 0); toggle(h, 0); next(h); opt(h, 0); next(h);
  constructor(h); next(h);
  for (let n = 0; n < 3; n++) { h.click('#sheetBody [data-o="0"]'); next(h); }
  h.click('#sheetBody [data-done]');
  await h.answer(false);
  assert.match(text(h), /Твой план тайм-аута/);
  assert.equal(h.store.has('vdoh-timeout'), false);
  h.click('#sheetBody [data-save]');
  assert(raw(h, 'vdoh-timeout'));
  h.click('#sheetBody [data-done]');
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the final screen after the "right now" branch offers a bridge to the plan and related practices', () => {
  const h = harness();
  h.startPractice('timeout');
  opt(h, 1); opt(h, 5); next(h); opt(h, 0);
  h.click('#sheetBody [data-b2]');
  assert.match(text(h), /Пауза сделана\. Разговор можно продолжить спокойнее\./);
  assert.doesNotMatch(text(h), /Теперь можно вернуться/);
  assert(body(h).querySelector('[data-plan-bridge]'));
  assert.deepEqual([...body(h).querySelectorAll('[data-rec]')].map(b => b.dataset.rec), ['letter', 'exhale']);
  h.click('#sheetBody [data-plan-bridge]');
  assert.match(text(h), /Как ты понимаешь, что начинаешь закипать\?/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('with a saved plan the final screen after the "right now" branch has no bridge', () => {
  const h = harness({ storage: { 'vdoh-timeout': JSON.stringify(PLAN) } });
  h.startPractice('timeout');
  opt(h, 1); opt(h, 5); next(h); opt(h, 0);
  h.click('#sheetBody [data-b2]');
  assert.match(text(h), /Пауза сделана/);
  assert(!body(h).querySelector('[data-plan-bridge]'));
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('the final screen after preparation shows how to use the plan, depends on saving and links to related practices', async () => {
  const make = () => {
    const h = harness();
    h.startPractice('timeout');
    opt(h, 2); toggle(h, 3); next(h);
    chip(h, 0); next(h); next(h); opt(h, 0); toggle(h, 0); next(h); opt(h, 0); next(h);
    constructor(h); next(h);
    for (let n = 0; n < 3; n++) { h.click('#sheetBody [data-o="0"]'); next(h); }
    return h;
  };
  const saved = make();
  saved.click('#sheetBody [data-save]');
  saved.click('#sheetBody [data-done]');
  assert.match(text(saved), /План сохранён в «Моё»\./);
  assert(body(saved).querySelector('[data-mine-plan]'));
  assert.match(text(saved), /Замечаешь знак: хочется перебить\./);
  assert.match(text(saved), /твоя фраза уже подставлена/);
  assert.deepEqual([...body(saved).querySelectorAll('[data-rec]')].map(b => b.dataset.rec), ['ifthen', 'ask']);
  assert.match(text(saved), /В избранное/);
  const skipped = make();
  skipped.click('#sheetBody [data-done]');
  await skipped.answer(true);
  assert.match(text(skipped), /План не сохранён\./);
  assert(!body(skipped).querySelector('[data-mine-plan]'));
  assert.doesNotMatch(text(skipped), /уже подставлена/);
  assert.equal(skipped.store.has('vdoh-timeout'), false);
  assert.equal(saved.errors.length + skipped.errors.length, 0);
});
