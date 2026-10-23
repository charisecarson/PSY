const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
  constructor(dataset = {}) {
    this.dataset = dataset;
    this.checked = false;
    this.children = [];
    this.events = {};
    this.style = { setProperty() {} };
    this.classList = { toggle() {}, contains() { return false; }, add() {} };
  }
  addEventListener(name, handler) { (this.events[name] ||= []).push(handler); }
  dispatchEvent(event) { (this.events[event.type] || []).forEach(handler => handler(event)); }
  setAttribute() {}
  querySelector(selector) { return this.querySelectorAll(selector)[0] || new Element(); }
  querySelectorAll(selector) {
    const all = this.children.flatMap(child => child instanceof Element ? [child, ...child.querySelectorAll('*')] : []);
    return selector === '*' ? all : all.filter(child => selector.startsWith('.') ? child.className === selector.slice(1) : child.tagName === selector);
  }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.append(item); }
  replaceChildren(...items) { this.children = items; }
  scrollIntoView() {}
  focus() { this.focused = true; }
  getBoundingClientRect() { return { top: 0, bottom: 500, height: 500 }; }
  closest() { return { open: true, close() {} }; }
}

function setup() {
  const markup = fs.readFileSync(path.join(__dirname, '../template-parts/home/cost.php'), 'utf8').replace(/<\?php[\s\S]*?\?>/g, '');
  const prices = { blog: 20000, autopost: 5000, mail: 4000, pages: 9000, toolkit: 12345 };
  const modules = [...markup.matchAll(/<input[^>]+data-gz-module="[^"]+"[^>]*>/g)].map(([tag]) => {
    const dataset = Object.fromEntries([...tag.matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), value]));
    dataset.cost = String(prices[dataset.gzModule]);
    return Object.assign(new Element(dataset), { type: tag.match(/type="([^"]+)"/)[1], value: '0', max: '99' });
  });
  const bases = ['scratch', 'concept'].map(value => Object.assign(new Element(), { value }));
  const elements = new Map();
  const get = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  get('#gz-plan').dataset = { base: '100000', concept: '60000', annual: '5000' };
  get('#gz-contact').querySelector = () => ({ defaultValue: 'default' });
  const dialogs = fs.readFileSync(path.join(__dirname, '../template-parts/cost-dialogs.php'), 'utf8');
  const buttons = [...dialogs.matchAll(/data-add-modules="(toolkit)"/g)].map(([, id]) => new Element({ addModules: id }));
  assert.equal(buttons.length, 1);
  const steppers = [...markup.matchAll(/<button[^>]+data-quantity-step="([^"]+)"[^>]+data-quantity-target="([^"]+)"[^>]*>/g)].map(([, step, target]) => new Element({ quantityStep: step, quantityTarget: target }));
  const root = new Element();
  root.querySelector = selector => selector === 'dialog[open]' ? null : get(selector);
  root.querySelectorAll = selector => {
    if (selector === 'input[name="gz-base"]') return bases;
    if (selector === '[data-gz-module]') return modules;
    if (selector === '[data-add-modules]') return buttons;
    if (selector === '[data-quantity-step]') return steppers;
    return [];
  };
  const window = new Element();
  window.requestAnimationFrame = () => 1;
  const document = new Element();
  document.body = new Element();
  document.getElementById = id => id === 'greendiz-design-study' ? root : null;
  document.createElement = tag => Object.assign(new Element(), { tagName: tag });
  document.createTextNode = text => ({ textContent: text });
  const context = { window, document, Intl, Set, CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } } };
  const filename = process.env.HOME_JS_SOURCE || path.join(__dirname, '../js/cost.js');
  const source = fs.readFileSync(filename, 'utf8').split('\n(function () {')[0];
  vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, 'window.api = { addModules, renderPlan, recommendations, quizAnswers, planMessage, completeQuiz(answers) { quizAnswers.splice(0, quizAnswers.length, ...answers); quizStep = 4; quizPicked = null; renderQuiz(); } }; })();'), context);
  const input = id => modules.find(item => item.dataset.gzModule === id);
  const change = (id, value) => { if (input(id).type === 'number') input(id).value = String(Number(value)); else input(id).checked = value; input(id).dispatchEvent({ type: 'change' }); };
  const selected = () => modules.filter(item => item.type === 'number' ? Number(item.value) > 0 : item.checked).map(item => item.dataset.gzModule);
  return { input, change, selected, buttons, steppers, bases, get, window, api: window.api };
}

test('калькулятор берёт цену инструмента из данных ACF и указывает количество и минимум', () => {
  const s = setup();
  s.change('toolkit', true);
  assert.deepEqual(s.selected(), ['toolkit']);
  assert.equal(s.bases[0].checked, true);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '112345');
  assert.match(s.api.planMessage(), /Дополнительные интерактивы: 1 шт\./);
  assert.match(s.api.planMessage(), /Предварительно: /);
  assert.doesNotMatch(s.api.planMessage(), /5 тестов|Библиотека/);
});

test('страница и интерактив складываются; снятие страницы пересчитывает состав', () => {
  const s = setup();
  s.change('pages', true);
  s.change('toolkit', true);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '121345');
  assert.match(s.api.planMessage(), /Дополнительные страницы: 1 шт\./);
  assert.match(s.api.planMessage(), /Для страниц и интерактивов указана минимальная стоимость/);
  s.change('pages', false);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '112345');
});

test('опции для отдельного обсуждения не добавляют скрытую стоимость', () => {
  const s = setup();
  s.api.addModules(['library', 'booking', 'pay']);
  assert.deepEqual(s.selected(), []);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '100000');
});

test('кнопка подробностей добавляет один интерактив, сохраняя независимую рассылку', () => {
  const s = setup();
  s.change('mail', true);
  s.buttons[0].dispatchEvent({ type: 'click' });
  assert.deepEqual(s.selected(), ['mail', 'toolkit']);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '116345');
});

test('автопубликация включает блог, отключение блога снимает только зависимую опцию', () => {
  const s = setup();
  s.change('autopost', true);
  s.change('mail', true);
  s.change('toolkit', true);
  assert.deepEqual(s.selected(), ['blog', 'autopost', 'mail', 'toolkit']);
  s.change('blog', false);
  assert.deepEqual(s.selected(), ['mail', 'toolkit']);
});

test('смена основы сохраняет дополнения; снятие основы очищает состав', () => {
  const s = setup();
  s.change('toolkit', true);
  s.bases[1].checked = true;
  s.bases[1].dispatchEvent({ type: 'change' });
  assert.deepEqual(s.selected(), ['toolkit']);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '72345');
  s.bases[1].checked = false;
  s.bases[1].dispatchEvent({ type: 'change' });
  assert.deepEqual(s.selected(), []);
});

test('квиз рекомендует актуальные дополнения без библиотеки и платной записи', () => {
  const s = setup();
  s.api.quizAnswers.push(0, 0, 0, 2);
  const recommended = Array.from(s.api.recommendations());
  assert.deepEqual(recommended, ['blog', 'autopost', 'toolkit']);
  s.api.addModules(recommended);
  assert.deepEqual(s.selected(), ['blog', 'autopost', 'toolkit']);
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '137345');
});

test('сброс очищает состав и возвращает фокус; следующий выбор снова считается', () => {
  const s = setup();
  s.change('autopost', true);
  s.change('toolkit', true);
  s.get('#gz-plan-reset').dispatchEvent({ type: 'click' });
  assert.deepEqual(s.selected(), []);
  assert.ok(s.bases.every(input => !input.checked));
  assert.equal(s.get('#gz-plan-summary').hidden, true);
  assert.equal(s.get('#gz-plan-empty').hidden, false);
  assert.equal(s.get('#gz-plan-reset').hidden, true);
  assert.equal(s.bases[0].focused, true);
  assert.doesNotMatch(s.api.planMessage(), /Предварительно:|Автопубликация|Один дополнительный/);
  s.bases[1].checked = true;
  s.bases[1].dispatchEvent({ type: 'change' });
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '60000');
});


test('количество страниц и интерактивов умножается на цену; скидка от пяти не выдумывается', () => {
  const s = setup();
  s.change('pages', 3);
  s.change('toolkit', 5);
  assert.equal(s.get('#gz-plan-sum').textContent, 'от 188\u00a0725 ₽');
  assert.equal(s.get('#gz-mini-sum').textContent, s.get('#gz-plan-sum').textContent);
  assert.match(s.api.planMessage(), /Дополнительные страницы: 3 шт\. — от 27\u00a0000 ₽/);
  assert.match(s.api.planMessage(), /Дополнительные интерактивы: 5 шт\. — от 61\u00a0725 ₽/);
  assert.match(s.api.planMessage(), /Скидка за пять и более дополнительных интерактивов не учтена/);
  s.change('toolkit', 4);
  assert.doesNotMatch(s.api.planMessage(), /Скидка за пять/);
});

test('кнопки количества работают от нуля и не создают отрицательные позиции', () => {
  const s = setup();
  const click = (id, step) => s.steppers.find(button => button.dataset.quantityTarget === id && button.dataset.quantityStep === String(step)).dispatchEvent({ type: 'click' });
  click('pages', -1);
  assert.equal(s.input('pages').value, '0');
  click('pages', 1);
  click('pages', 1);
  click('toolkit', 1);
  assert.equal(s.input('pages').value, '2');
  assert.equal(s.input('toolkit').value, '1');
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '130345');
  click('pages', -1);
  assert.equal(s.input('pages').value, '1');
});

test('ручной ввод пересчитывает сразу и нормализуется при завершении ввода', () => {
  const s = setup();
  s.input('pages').value = '3';
  s.input('pages').dispatchEvent({ type: 'input' });
  assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), '127000');
  s.input('pages').value = '';
  s.input('pages').dispatchEvent({ type: 'input' });
  assert.deepEqual(s.selected(), []);
  for (const [value, expected] of [['-3', '0'], ['2.7', '2'], ['10000', '99'], ['NaN', '0']]) {
    s.change('pages', value);
    assert.equal(s.input('pages').value, expected);
  }
});

test('смена основы и добавление рекомендаций сохраняют введённые количества', () => {
  const s = setup();
  s.change('pages', 3);
  s.change('toolkit', 6);
  s.change('mail', true);
  s.bases[1].checked = true;
  s.bases[1].dispatchEvent({ type: 'change' });
  assert.equal(s.input('pages').value, '3');
  assert.equal(s.input('toolkit').value, '6');
  s.api.addModules(['blog', 'toolkit']);
  assert.equal(s.input('toolkit').value, '6');
  assert.equal(s.input('pages').value, '3');
  assert.deepEqual(s.selected(), ['blog', 'mail', 'pages', 'toolkit']);
  assert.match(s.get('#gz-base-price').textContent, /^от /);
  s.get('#gz-plan-reset').dispatchEvent({ type: 'click' });
  assert.equal(s.input('pages').value, '0');
  assert.equal(s.input('toolkit').value, '0');
});

test('точная основа остаётся без «от», минимальные позиции меняют тип оценки', () => {
  const s = setup();
  s.change('mail', true);
  assert.doesNotMatch(s.get('#gz-plan-sum').textContent, /^от /);
  s.change('pages', 2);
  assert.match(s.get('#gz-plan-sum').textContent, /^от /);
  s.change('pages', 0);
  assert.doesNotMatch(s.get('#gz-plan-sum').textContent, /^от /);
  s.bases[1].checked = true;
  s.bases[1].dispatchEvent({ type: 'change' });
  assert.match(s.get('#gz-plan-sum').textContent, /^от /);
});

test('все 81 комбинация теста дают корректную рекомендацию и сумму в обращении', () => {
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) {
    const s = setup();
    let message = '';
    s.get('#gz-contact').addEventListener('gz:contact-preset', event => { message = event.detail.message; });
    s.api.completeQuiz([a, b, c, d]);
    const expected = 100000 + (b < 2 ? 20000 : 0) + (b === 0 ? 5000 : 0) + (c < 2 ? 12345 : 0);
    const nodes = s.get('#gz-quiz-content').querySelectorAll('*');
    const total = nodes.find(node => node.className === 'gz-quiz-total');
    assert.equal(total.textContent.replace(/\D/g, ''), String(expected));
    assert.equal(total.textContent.includes('от '), c < 2);
    nodes.find(node => node.textContent === 'Обсудить с Анастасией').dispatchEvent({ type: 'click', currentTarget: new Element() });
    assert.equal(message.match(/Предварительно: (.*)/)[1].replace(/\D/g, ''), String(expected));
    nodes.find(node => node.textContent === 'Добавить в состав сайта').dispatchEvent({ type: 'click' });
    assert.equal(s.get('#gz-plan-sum').textContent.replace(/\D/g, ''), String(expected));
  }
});
