const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.listeners = {};
    this.attributes = {};
    this.dataset = {};
    this.style = { setProperty() {} };
    this.classList = { toggle() {} };
    this.checked = false;
  }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.append(item); }
  replaceChildren(...items) { this.children = items; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type) { for (const fn of this.listeners[type] || []) fn({ currentTarget: this }); }
  setAttribute(key, value) { this.attributes[key] = value; }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...((selector.startsWith('.') ? child.className?.split(' ').includes(selector.slice(1)) : child.tagName === selector) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  focus() {}
  scrollIntoView() {}
}

function setup() {
  const source = fs.readFileSync(path.join(__dirname, '../js/cost.js'), 'utf8');
  const quiz = source.slice(source.indexOf('  const questions = ['), source.lastIndexOf("  window.addEventListener('pageshow'"));
  const nodes = Object.fromEntries(['#gz-quiz-content', '#gz-quiz-back', '#gz-quiz-next', '#gz-quiz-controls', '#gz-quiz-status', '.gz-quiz-progress', '#gz-quiz'].map(id => [id, new Element()]));
  nodes['#gz-quiz'].open = true;
  nodes['#gz-quiz .gz-quiz-progress'] = new Element();
  nodes['#gz-quiz-back'].appendChild(new Element('button'));
  const modules = [
    { id: 'blog', label: 'Блог', price: 30000, requires: [] },
    { id: 'autopost', label: 'Автопубликация', price: 5000, requires: ['blog'] },
    { id: 'toolkit', label: 'Интерактив', price: 3000, minimum: true, requires: [] },
  ];
  const context = {
    root: { querySelector: selector => nodes[selector] },
    document: { createElement: tag => new Element(tag), createTextNode: text => Object.assign(new Element('#text'), { textContent: text }) },
    window: { requestAnimationFrame(fn) { fn(); return 1; }, cancelAnimationFrame() {} },
    modules,
    plan: { dataset: {}, scrollIntoView() {} },
    includeParents(selection, id) {
      if (selection.has(id)) return;
      selection.add(id);
      modules.find(module => module.id === id).requires.forEach(parent => context.includeParents(selection, parent));
    },
    dropOrphans() {},
    previewBasePrice: () => 70000,
    conceptSelected: () => false,
    baseLabel: () => 'Лендинг под ключ',
    estimate: value => String(value),
    moduleLabel: module => module.label,
    modulePrice: module => String(module.price),
    addModules(ids) { context.added = ids; },
    closeDialog() {}, openDialog() {}, goToContact() {},
  };
  vm.runInNewContext(quiz + '\nrenderQuiz();', context);
  const content = nodes['#gz-quiz-content'];
  return {
    nodes, context,
    heading: () => content.querySelector('h3').textContent,
    choose(index) {
      const inputs = content.querySelectorAll('input');
      if (inputs.length) {
        inputs.forEach((input, i) => { input.checked = i === index; });
        inputs[index].emit('change');
      } else content.querySelectorAll('button')[index].emit('click');
    },
    next() { nodes['#gz-quiz-next'].emit('click'); },
    back() { nodes['#gz-quiz-back'].emit('click'); },
    button(text) { return content.querySelectorAll('button').find(button => button.textContent === text); },
  };
}

test('answer selection waits for Next and can be changed on the same question', () => {
  const quiz = setup();
  const first = quiz.heading();
  quiz.choose(0);
  assert.equal(quiz.heading(), first);
  quiz.choose(2);
  assert.equal(quiz.heading(), first);
  assert.equal(quiz.nodes['#gz-quiz-next'].disabled, false);
  quiz.next();
  assert.notEqual(quiz.heading(), first);
});

test('Next blocks unanswered questions and Back restores the selected answer', () => {
  const quiz = setup();
  const first = quiz.heading();
  assert.equal(quiz.nodes['#gz-quiz-next'].disabled, true);
  quiz.next();
  assert.equal(quiz.heading(), first);
  quiz.choose(1);
  quiz.next();
  assert.equal(quiz.nodes['#gz-quiz-next'].disabled, true);
  quiz.back();
  assert.equal(quiz.heading(), first);
  assert.equal(quiz.nodes['#gz-quiz-content'].querySelectorAll('input')[1].checked, true);
  assert.equal(quiz.nodes['#gz-quiz-next'].disabled, false);
});

test('four explicit advances show recommendations and add their dependent modules', () => {
  const quiz = setup();
  for (const answer of [0, 0, 0, 2]) { quiz.choose(answer); quiz.next(); }
  assert.equal(quiz.heading(), 'Что я рекомендую');
  assert.equal(quiz.nodes['#gz-quiz-controls'].hidden, true);
  quiz.button('Добавить в состав сайта').emit('click');
  assert.deepEqual(Array.from(quiz.context.added), ['blog', 'autopost', 'toolkit']);
});

test('restart clears answers and reopens question controls', () => {
  const quiz = setup();
  const first = quiz.heading();
  for (const answer of [2, 2, 2, 2]) { quiz.choose(answer); quiz.next(); }
  assert.equal(quiz.heading(), 'Начнём с лендинга');
  quiz.button('Пройти ещё раз').emit('click');
  assert.equal(quiz.heading(), first);
  assert.equal(quiz.nodes['#gz-quiz-controls'].hidden, false);
  assert.equal(quiz.nodes['#gz-quiz-next'].disabled, true);
  assert.ok(quiz.nodes['#gz-quiz-content'].querySelectorAll('input').every(input => !input.checked));
});

test('quiz updates its own progress without changing the cabinet survey', () => {
  const quiz = setup();
  assert.equal(quiz.nodes['#gz-quiz .gz-quiz-progress'].attributes['aria-valuenow'], '12.5');
  quiz.choose(0);
  quiz.next();
  assert.equal(quiz.nodes['#gz-quiz .gz-quiz-progress'].attributes['aria-valuenow'], '37.5');
  assert.equal(quiz.nodes['.gz-quiz-progress'].attributes['aria-valuenow'], undefined);
});
