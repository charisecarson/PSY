const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/course-survey.js'), 'utf8');

class Element {
  constructor() {
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.dataset = {};
    this.listeners = {};
    this.attributes = {};
    this.style = { setProperty() {} };
  }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  async emit(type) { for (const callback of this.listeners[type] || []) await callback({ preventDefault() {} }); }
  setAttribute(name, value) { this.attributes[name] = value; }
  checkValidity() { return !this.invalid; }
  reportValidity() { this.reported = true; return this.checkValidity(); }
  focus() { this.focused = true; }
  scrollIntoView() {}
}

function setup({ success = true, deferred = false } = {}) {
  const form = new Element(), dialog = new Element();
  dialog.classList = { add() {} };
  const intro = new Element(), heading = new Element(), panel = new Element(), title = new Element();
  panel.hidden = true;
  panel.querySelector = () => title;
  const controls = new Element(), back = new Element(), next = new Element(), submit = new Element();
  const status = new Element(), progress = new Element(), label = new Element();
  const input = (name, value = '', type = 'text') => Object.assign(new Element(), { name, value, type });
  const interest = ['yes', 'maybe', 'no'].map(value => input('interest', value, 'radio'));
  interest.forEach(item => { item.checkValidity = () => interest.some(option => option.checked); });
  const program = ['Уже продаю', 'Готовлю к запуску', 'Пока только идея'].map(value => input('program', value, 'radio'));
  program[2].checked = true;
  const feature = input('features[]', 'Уроки по расписанию', 'checkbox');
  const email = input('email'), consent = input('consent', '1', 'checkbox');
  email.invalid = true;
  consent.checkValidity = () => consent.checked;
  const steps = [interest, program, [feature], [input('comment'), input('name'), email, consent, input('launch', 'yes', 'checkbox')]].map(inputs => {
    const step = new Element();
    step.inputs = inputs;
    step.querySelectorAll = () => inputs;
    return step;
  });
  const nodes = {
    '[data-course-controls]': controls, '[data-course-back]': back,
    '[data-course-next]': next, '[type="submit"]': submit,
    '#gz-survey-status': status, '[data-course-progress]': progress,
    '[data-course-step-label]': label,
  };
  form.querySelector = selector => nodes[selector];
  form.querySelectorAll = selector => selector === '[data-course-step]' ? steps : [...steps.flatMap(step => step.inputs), back, next, submit];
  form.closest = () => dialog;
  dialog.querySelector = selector => ({ '[data-course-intro]': intro, '.gz-survey-heading': heading, '[data-course-success]': panel })[selector];
  let release;
  const gate = deferred ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  const calls = [];
  vm.runInNewContext(source, {
    document: { getElementById: id => id === 'gz-survey-form' ? form : null },
    window: { GdpsyForms: { async submit(submittedForm, targetStatus) {
      calls.push({ form: submittedForm, status: targetStatus, answers: steps.flatMap(step => step.inputs).filter(item => !['radio', 'checkbox'].includes(item.type) || item.checked).map(item => [item.name, item.value]) });
      await gate;
      return { success };
    } } },
  });
  const choose = (items, value) => items.forEach(item => { item.checked = item.value === value; });
  const toLast = async () => {
    choose(interest, 'yes');
    await next.emit('click');
    await next.emit('click');
    await next.emit('click');
  };
  const validContact = () => { email.value = 'test@example.test'; email.invalid = false; consent.checked = true; };
  return { form, dialog, controls, back, next, submit, status, progress, label, intro, heading, panel, title, steps, interest, program, feature, email, consent, calls, release, choose, toLast, validContact };
}

test('самостоятельный опрос без калькулятора показывает только первый шаг', () => {
  const s = setup();
  assert.equal(s.form.noValidate, true);
  assert.equal(s.controls.hidden, false);
  assert.deepEqual(s.steps.map(step => step.hidden), [false, true, true, true]);
  assert.equal(s.submit.hidden, true);
  assert.equal(s.back.disabled, true);
  assert.equal(s.label.textContent, 'Шаг 1 из 4');
});

test('обязательный ответ проверяется до перехода; Enter не отправляет ранние шаги', async () => {
  const s = setup();
  await s.next.emit('click');
  assert.equal(s.steps[0].hidden, false);
  s.choose(s.interest, 'maybe');
  await s.form.emit('submit');
  assert.equal(s.calls.length, 0);
  assert.equal(s.steps[1].hidden, false);
  assert.equal(s.intro.hidden, true);
  assert.equal(s.progress.attributes['aria-valuenow'], '2');
  await s.back.emit('click');
  assert.equal(s.intro.hidden, false);
  assert.equal(s.interest[1].checked, true);
});

test('ответы сохраняются при возврате и повторном открытии; функции можно пропустить', async () => {
  const s = setup();
  await s.toLast();
  assert.equal(s.steps[3].hidden, false);
  assert.equal(s.next.hidden, true);
  assert.equal(s.submit.hidden, false);
  await s.back.emit('click');
  s.feature.checked = true;
  await s.next.emit('click');
  await s.dialog.emit('gz:dialog-open');
  assert.equal(s.steps[3].focused, true);
  assert.equal(s.feature.checked, true);
  assert.equal(s.program[2].checked, true);
});

test('email и согласие проверяются только на финальном шаге', async () => {
  const s = setup();
  await s.toLast();
  await s.form.emit('submit');
  assert.equal(s.calls.length, 0);
  assert.equal(s.email.reported, true);
  s.email.invalid = false;
  await s.form.emit('submit');
  assert.equal(s.calls.length, 0);
  assert.equal(s.consent.reported, true);
  s.consent.checked = true;
  await s.form.emit('submit');
  assert.equal(s.calls.length, 1);
});

test('если ранний ответ стал невалидным, опрос возвращается к видимому вопросу', async () => {
  const s = setup();
  await s.toLast();
  s.validContact();
  s.choose(s.interest, '');
  await s.form.emit('submit');
  assert.equal(s.calls.length, 0);
  assert.equal(s.steps[0].hidden, false);
  assert.equal(s.steps[0].focused, true);
});

test('успех показывает подтверждение, сохраняет прежние имена полей и блокирует повтор', async () => {
  const s = setup();
  await s.toLast();
  s.validContact();
  s.feature.checked = true;
  await s.form.emit('submit');
  assert.equal(s.calls.length, 1);
  assert.deepEqual(s.calls[0].answers.filter(([name]) => ['interest', 'program', 'features[]', 'consent'].includes(name)), [['interest', 'yes'], ['program', 'Пока только идея'], ['features[]', 'Уроки по расписанию'], ['consent', '1']]);
  assert.equal(s.form.hidden, true);
  assert.equal(s.panel.hidden, false);
  assert.equal(s.title.focused, true);
  assert.equal(s.dialog.attributes['aria-labelledby'], 'gz-course-success-title');
  await s.form.emit('submit');
  await s.dialog.emit('gz:dialog-open');
  assert.equal(s.calls.length, 1);
  assert.equal(s.title.focused, true);
});

test('ошибка оставляет ответы для повторной отправки; двойной запрос не уходит', async () => {
  const s = setup({ success: false, deferred: true });
  await s.toLast();
  s.validContact();
  const pending = s.form.emit('submit');
  await s.form.emit('submit');
  await s.back.emit('click');
  assert.equal(s.calls.length, 1);
  assert.equal(s.steps[3].hidden, false);
  s.release();
  await pending;
  assert.equal(s.form.hidden, false);
  assert.equal(s.panel.hidden, true);
  assert.equal(s.back.disabled, false);
  assert.equal(s.email.value, 'test@example.test');
  await s.form.emit('submit');
  assert.equal(s.calls.length, 2);
});

test('страница без опроса безопасна', () => {
  assert.doesNotThrow(() => vm.runInNewContext(source, { document: { getElementById: () => null } }));
});
