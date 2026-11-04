const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../js/header.js'), 'utf8');
function setup({ blockedStorage = false } = {}) {
  const events = {}, saved = {};
  const element = () => {
    const classes = new Set();
    return { dataset: {}, events: {},
      classList: { contains: k => classes.has(k), toggle(k, on) { if (on) classes.add(k); else classes.delete(k); } },
      setAttribute(k, v) { this[k] = v; }, addEventListener(k, fn) { this.events[k] = fn; }, focus() { document.activeElement = this; } };
  };
  const root = element(), body = element(), header = element(), theme = element(), burger = element(), menu = element(), main = element(), firstLink = element(), lastLink = element(), meta = {};
  let attached = true;
  header.querySelectorAll = () => [theme, burger];
  menu.querySelectorAll = () => [firstLink, lastLink];
  menu.querySelector = () => firstLink;
  const document = { documentElement: root, body,
    contains: () => attached,
    querySelector: selector => selector === '.top' ? header : selector === 'main' ? main : meta,
    getElementById: id => ({ themeToggle: theme, burger, menu })[id],
    addEventListener(type, fn) { events[type] = fn; } };
  const context = { document, localStorage: { setItem(k, v) { if (blockedStorage) throw new Error('blocked'); saved[k] = v; } },
    scrollY: 20, addEventListener(type, fn) { events[type] = fn; } };
  vm.createContext(context); vm.runInContext(source, context);
  return { root, body, header, theme, burger, menu, main, firstLink, lastLink, meta, saved, document, events, detach() { attached = false; } };
}
test('standalone header changes theme even with unavailable storage', () => {
  for (const blockedStorage of [false, true]) {
    const h = setup({ blockedStorage });
    h.theme.events.click();
    assert.equal(h.root.dataset.theme, 'dark');
    assert.equal(h.theme['aria-pressed'], 'true');
    assert.equal(h.meta.content, '#161614');
    if (!blockedStorage) assert.equal(h.saved['vdoh-theme'], 'dark');
    h.theme.events.click();
    assert.equal(h.root.dataset.theme, 'light');
  }
});
test('standalone menu isolates main content and Escape restores focus', () => {
  const h = setup();
  h.burger.events.click();
  assert.equal(h.menu.inert, false);
  assert.equal(h.main.inert, true);
  assert.equal(h.burger['aria-expanded'], 'true');
  assert.equal(h.document.activeElement, h.firstLink);
  h.lastLink.focus();
  h.events.keydown({ key: 'Tab', preventDefault() {} });
  assert.equal(h.document.activeElement, h.theme);
  h.events.keydown({ key: 'Escape', preventDefault() {} });
  assert.equal(h.main.inert, false);
  assert.equal(h.menu.inert, true);
  assert.equal(h.document.activeElement, h.burger);
  assert.equal(h.header.classList.contains('scrolled'), true);
});
test('detached header does not handle keyboard events after app launch', () => {
  const h = setup();
  h.burger.events.click();
  h.detach();
  h.events.keydown({ key: 'Escape', preventDefault() { throw new Error('stale handler'); } });
  assert.equal(h.menu.inert, false);
});
