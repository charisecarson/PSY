const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const signal = (h, prompt, userChoice = Promise.resolve({ outcome: 'dismissed' })) => {
  const event = new h.context.window.Event('beforeinstallprompt', { cancelable: true });
  event.prompt = prompt;
  event.userChoice = userChoice;
  h.context.window.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
};
const toast = h => h.document.querySelector('#toast').textContent;

test('install buttons invoke the native prompt immediately and only once while a choice is pending', async () => {
  const h = harness();
  let calls = 0, choose;
  const choice = new Promise(resolve => { choose = resolve; });
  signal(h, () => { calls++; return Promise.resolve(); }, choice);
  h.click('.js-install');
  assert.equal(calls, 1);
  assert.equal(toast(h), '');
  h.document.querySelectorAll('.js-install')[1].click();
  assert.equal(calls, 1);
  assert.equal(toast(h), '');
  choose({ outcome: 'dismissed' });
  await settle();
  assert.equal(toast(h), '');
  h.click('.js-install');
  assert.equal(calls, 1);
  assert.match(toast(h), /Открой меню браузера/);
});

test('a new native prompt is retained if it arrives while the previous choice is pending', async () => {
  const h = harness();
  let choose, second = 0;
  signal(h, () => Promise.resolve(), new Promise(resolve => { choose = resolve; }));
  h.click('.js-install');
  signal(h, () => { second++; return Promise.resolve(); });
  choose({ outcome: 'dismissed' });
  await settle();
  h.click('.js-install');
  assert.equal(second, 1);
  await settle();
  assert.equal(toast(h), '');
});

test('native prompt failures show the existing manual instructions without an unhandled rejection', async () => {
  for (const prompt of [() => { throw Error('blocked'); }, () => Promise.reject(Error('blocked'))]) {
    const h = harness();
    signal(h, prompt);
    h.click('.js-install');
    await settle();
    assert.match(toast(h), /Открой меню браузера/);
    assert.equal(h.errors.length, 0);
  }
});

test('without a native prompt the button keeps the platform-specific instructions', () => {
  const h = harness();
  h.context.navigator.userAgent = 'iPhone';
  h.click('.js-install');
  assert.match(toast(h), /В Safari нажми/);
  h.context.navigator.userAgent = 'Android';
  h.click('.js-install');
  assert.match(toast(h), /Открой меню браузера/);
});

test('already running as an app does not open a native prompt or installation instructions', () => {
  for (const ios of [false, true]) {
    const h = harness();
    let calls = 0;
    signal(h, () => { calls++; return Promise.resolve(); });
    if (ios) h.context.navigator.standalone = true;
    else h.context.matchMedia = q => ({ matches: q === '(display-mode: standalone)' });
    h.click('.js-install');
    assert.equal(calls, 0);
    assert.equal(toast(h), '«Вдох» уже открыт как приложение.');
  }
});

test('appinstalled clears the deferred event and reports successful installation', () => {
  const h = harness();
  let calls = 0;
  signal(h, () => { calls++; return Promise.resolve(); });
  h.context.window.dispatchEvent(new h.context.window.Event('appinstalled'));
  assert.equal(toast(h), '«Вдох» установлен. Его можно открыть с главного экрана.');
  h.click('.js-install');
  assert.equal(calls, 0);
});
