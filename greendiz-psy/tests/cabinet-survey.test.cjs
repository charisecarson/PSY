const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const script = path.join(__dirname, '../js/cabinet-survey.js');
const source = fs.existsSync(script) ? fs.readFileSync(script, 'utf8') : '';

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
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async emit(type) {
    for (const fn of this.listeners[type] || []) await fn({ preventDefault() {} });
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  setCustomValidity(message) { this.validationMessage = message; }
  reportValidity() { return !this.validationMessage && !this.invalid; }
  focus() { this.focused = true; }
  scrollIntoView() {}
}

function setup(success = true, { draftFailure = false, holdDraft = false } = {}) {
  const form = new Element();
  const dialog = new Element();
  dialog.classList = { add() {} };
  const intro = new Element(), heading = new Element(), successPanel = new Element(), successTitle = new Element();
  successPanel.hidden = true;
  successPanel.querySelector = () => successTitle;
  dialog.querySelector = selector => ({ '[data-cabinet-intro]': intro, '.gz-survey-heading': heading, '[data-cabinet-success]': successPanel })[selector];
  const controls = new Element();
  controls.hidden = true;
  const back = new Element(), next = new Element(), submit = new Element();
  const status = new Element(), progress = new Element(), stepLabel = new Element();
  const login = ['yes', 'maybe', 'no', 'unknown'].map(value => Object.assign(new Element(), { value }));
  const steps = ['tools', 'features', 'client_login', 'client_features', 'goal'].map(name => {
    const step = new Element();
    step.dataset.cabinetStep = name;
    step.inputs = name === 'client_login' ? login : [new Element()];
    if (['tools', 'features'].includes(name)) step.dataset.cabinetMultiple = '';
    step.querySelectorAll = () => step.inputs;
    step.querySelector = () => step.inputs[0];
    return step;
  });
  const nodes = {
    '[data-cabinet-controls]': controls, '[data-cabinet-back]': back,
    '[data-cabinet-next]': next, '[type="submit"]': submit,
    '[data-cabinet-status]': status, '[data-cabinet-progress]': progress,
    '[data-cabinet-step-label]': stepLabel,
    '[name="draft_token"]': Object.assign(new Element(), { value: '' }),
  };
  const draftRequests = [];
  let releaseDraft;
  const gate = holdDraft ? new Promise(resolve => { releaseDraft = resolve; }) : Promise.resolve();
  class TestFormData extends FormData {
    constructor(sourceForm) {
      super();
      if (!sourceForm) return;
      this.set('action', 'gdpsy_submit');
      this.set('gdpsy_nonce', 'test-nonce');
      this.set('website', '');
      this.set('draft_token', nodes['[name="draft_token"]'].value);
      this.set('name', 'Private name');
      this.set('email', 'private@example.test');
      this.set('consent', '1');
      this.set('launch', 'yes');
      if (steps[0].inputs[0].checked) this.append('tools[]', 'Календарь');
      if (steps[1].inputs[0].checked) this.append('cabinet_features[]', 'Расписание');
      const answer = login.find(input => input.checked);
      if (answer) this.set('client_login', answer.value);
      if (!steps[3].disabled && steps[3].inputs[0].checked) this.append('client_features[]', 'Материалы');
      this.set('comment', 'Удобный учёт встреч');
    }
  }
  let calls = 0;
  let submittedLogin = '';
  form.querySelector = selector => selector.includes(':checked') ? login.find(input => input.checked) || null : nodes[selector];
  form.querySelectorAll = selector => selector === '[data-cabinet-step]' ? steps : [...steps.flatMap(step => step.inputs), back, next, submit];
  form.reportValidity = () => true;
  form.closest = () => dialog;
  const context = {
    FormData: TestFormData, AbortController,
    document: { getElementById: id => id === 'gz-cabinet-survey-form' ? form : null },
    window: { addEventListener() {}, crypto: require('node:crypto').webcrypto,
      GdpsyFormConfig: { url: '/test-only' },
      setTimeout: (fn, delay) => setTimeout(fn, delay).unref(), clearTimeout,
      async fetch(url, options) {
        draftRequests.push(Object.fromEntries(options.body.entries()));
        await gate;
        return { ok: !draftFailure, async json() { return { success: !draftFailure }; } };
      }, GdpsyForms: { async submit() {
      calls++;
      submittedLogin = login.find(input => input.checked)?.value;
      status.textContent = success ? 'Ответы сохранены.' : 'Попробуйте позже.';
      return { success };
    } } },
  };
  vm.runInNewContext(source, context);
  const choose = async value => {
    login.forEach(input => { input.checked = input.value === value; });
    await form.emit('change');
  };
  const advanceToLogin = async () => {
    assert.equal(controls.hidden, false, 'wizard must initialize');
    steps[0].inputs[0].checked = true;
    await next.emit('click');
    steps[1].inputs[0].checked = true;
    await next.emit('click');
  };
  return { form, dialog, controls, back, next, submit, status, steps, intro, heading, successPanel, successTitle, draftRequests, releaseDraft, choose, advanceToLogin, calls: () => calls, submittedLogin: () => submittedLogin };
}

test('draft saves answers after Next without name, email, consent or launch subscription', async () => {
  const ui = setup();
  ui.steps[0].inputs[0].checked = true;
  await ui.next.emit('click');
  await new Promise(setImmediate);
  assert.equal(ui.draftRequests.length, 1);
  const data = ui.draftRequests[0];
  assert.equal(data.kind, 'cabinet_draft');
  assert.equal(data['tools[]'], 'Календарь');
  assert.match(data.draft_token, /^[a-f0-9]{64}$/);
  for (const key of ['name', 'email', 'consent', 'launch']) assert.equal(key in data, false);
});

test('submission waits for pending draft; draft failure does not block completion', async () => {
  const ui = setup(true, { holdDraft: true });
  await ui.advanceToLogin();
  await ui.choose('no');
  await ui.next.emit('click');
  const completion = ui.form.emit('submit');
  await new Promise(setImmediate);
  assert.equal(ui.calls(), 0);
  ui.releaseDraft();
  await completion;
  assert.equal(ui.calls(), 1);
  const failed = setup(true, { draftFailure: true });
  await failed.advanceToLogin();
  await failed.choose('no');
  await failed.next.emit('click');
  await failed.form.emit('submit');
  assert.equal(failed.calls(), 1);
  assert.equal(failed.successPanel.hidden, false);
});

test('drafts reuse a private token and omit skipped client answers', async () => {
  const ui = setup();
  await ui.advanceToLogin();
  await ui.choose('yes');
  await ui.next.emit('click');
  ui.steps[3].inputs[0].checked = true;
  await ui.dialog.emit('close');
  await new Promise(setImmediate);
  assert.equal(ui.draftRequests.at(-1)['client_features[]'], 'Материалы');
  await ui.back.emit('click');
  await ui.choose('no');
  await ui.next.emit('click');
  await new Promise(setImmediate);
  const last = ui.draftRequests.at(-1);
  assert.equal(last.client_login, 'no');
  assert.equal('client_features[]' in last, false);
  assert.equal(new Set(ui.draftRequests.map(data => data.draft_token)).size, 1);
});

test('intro is shown only on the first question', async () => {
  const ui = setup();
  assert.equal(ui.intro.hidden, false);
  ui.steps[0].inputs[0].checked = true;
  await ui.next.emit('click');
  assert.equal(ui.intro.hidden, true);
  await ui.back.emit('click');
  assert.equal(ui.intro.hidden, false);
});

test('empty required choice stays on its step', async () => {
  const ui = setup();
  assert.equal(ui.controls.hidden, false, 'wizard must initialize');
  await ui.next.emit('click');
  assert.equal(ui.steps[0].hidden, false);
  assert.ok(ui.steps[0].inputs[0].validationMessage);
});

for (const answer of ['yes', 'maybe', 'unknown']) {
  test(answer + ' opens the client-functions question', async () => {
    const ui = setup();
    await ui.advanceToLogin();
    await ui.choose(answer);
    await ui.next.emit('click');
    assert.equal(ui.steps[3].hidden, false);
    assert.equal(ui.steps[3].disabled, false);
    assert.equal(ui.submit.hidden, true);
  });
}

test('no skips client functions; back and changing answer restore the branch', async () => {
  const ui = setup();
  await ui.advanceToLogin();
  await ui.choose('yes');
  await ui.next.emit('click');
  ui.steps[3].inputs[0].checked = true;
  await ui.back.emit('click');
  await ui.choose('no');
  await ui.next.emit('click');
  assert.equal(ui.steps[4].hidden, false);
  assert.equal(ui.steps[3].disabled, true);
  assert.equal(ui.submit.hidden, false);
  await ui.back.emit('click');
  assert.equal(ui.steps[2].hidden, false);
  await ui.choose('maybe');
  await ui.next.emit('click');
  assert.equal(ui.steps[3].hidden, false);
  assert.equal(ui.steps[3].inputs[0].checked, true);
});

test('failed submit keeps answers and allows retry; success prevents a second send', async () => {
  for (const success of [false, true]) {
    const ui = setup(success);
    await ui.advanceToLogin();
    await ui.choose('no');
    await ui.next.emit('click');
    await ui.form.emit('submit');
    assert.equal(ui.calls(), 1);
    assert.equal(ui.submittedLogin(), 'no');
    assert.equal(ui.steps[0].inputs[0].checked, true);
    if (success) {
      assert.equal(ui.controls.hidden, true);
      assert.equal(ui.form.hidden, true);
      assert.equal(ui.heading.hidden, true);
      assert.equal(ui.intro.hidden, true);
      assert.equal(ui.successPanel.hidden, false);
      assert.equal(ui.successTitle.focused, true);
      await ui.form.emit('submit');
      assert.equal(ui.calls(), 1);
    } else {
      assert.equal(ui.steps[4].hidden, false);
      assert.equal(ui.form.hidden, false);
      assert.equal(ui.successPanel.hidden, true);
      await ui.form.emit('submit');
      assert.equal(ui.calls(), 2);
    }
  }
});
