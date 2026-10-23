// Isolated DOM contract for the shared concept/interactive preview controller.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const script = fs.readFileSync(require('node:path').join(__dirname, '../js/concept-shell.js'), 'utf8');
class Node {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.children = []; this.events = {}; this.hidden = false;
    this.rect = {top: 0, bottom: 500, width: 390, height: 500};
    this.style = {setProperty: (key, value) => { this.style[key] = value; }};
    this.classList = {add: name => this.toggle(name, true), toggle: (name, force) => this.toggle(name, force)};
  }
  get id() { return this.attrs.id; } set id(value) { this.attrs.id = value; }
  toggle(name, force) {
    const names = new Set((this.attrs.class || '').split(' ').filter(Boolean));
    const on = force === undefined ? !names.has(name) : force;
    if (on) names.add(name); else names.delete(name);
    this.attrs.class = [...names].join(' '); return on;
  }
  get parentNode() { return this.parentElement; }
  appendChild(node) { node.parentElement = this; node.ownerDocument = this.ownerDocument; this.children.push(node); return node; }
  insertBefore(node, next) { node.parentElement = this; this.children.splice(this.children.indexOf(next), 0, node); }
  matches(selector) {
    if (selector === 'dialog[open]') return this.tagName === 'DIALOG' && this.open;
    if (selector[0] === '#') return this.id === selector.slice(1);
    if (selector[0] === '.') return (this.attrs.class || '').split(' ').includes(selector.slice(1));
    if (selector[0] === '[') return selector.slice(1, -1) in this.attrs;
    return this.tagName.toLowerCase() === selector;
  }
  querySelectorAll(selector) { return this.children.flatMap(node => [...(node.matches(selector) ? [node] : []), ...node.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getElementById(id) { return this.querySelector('#' + id); }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) || null; }
  addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
  dispatch(name, event) { (this.events[name] || []).forEach(fn => fn(event)); }
  setAttribute(key, value) { this.attrs[key] = value; }
  getBoundingClientRect() { return this.rect; }
  focus() { this.focused = true; }
}
function fixture(interactive, hasDemo = true, withoutFab = false) {
  const document = new Node('document');
  document.defaultView = {getComputedStyle: () => ({position: 'static'})};
  document.ownerDocument = document;
  document.documentElement = document.appendChild(new Node('html'));
  document.body = document.documentElement.appendChild(new Node('body'));
  const head = document.body.appendChild(new Node('div', {id: 'gdd-host'}));
  const scope = new Node('root'); head.shadowRoot = scope;
  const page = scope.appendChild(new Node('div', {class: interactive ? 'gz-interactive-preview-shell' : 'gz-concept-page'}));
  const upper = page.appendChild(new Node('div', {id: 'gz-concept-head'}));
  const lower = page.appendChild(new Node('div', {id: 'gz-concept-end'}));
  const section = page.appendChild(new Node('section', {'data-interactive-preview': ''}));
  const fab = page.appendChild(new Node('div', {id: 'fab'}));
  const plate = fab.appendChild(new Node('button', {id: 'plate'}));
  const pop = fab.appendChild(new Node('div', {id: 'pop'})); pop.hidden = true;
  const cookie = page.appendChild(new Node('div', {id: 'cookie'})); cookie.hidden = true;
  const dialog = page.appendChild(new Node('dialog'));
  const views = [upper, fab].map(parent => {
    const view = parent.appendChild(new Node('button', {'data-view': ''}));
    view.appendChild(new Node('span', {'data-view-text': ''})); return view;
  });
  if (withoutFab) page.children = page.children.filter(node => node !== fab);
  let preview;
  if (interactive) preview = head.appendChild(new Node('div', {'data-gdpsy-interactive-demo': ''}));
  else {
    preview = document.body;
    document.body.appendChild(new Node('div', {id: 'gdd-foot-host'}));
  }
  const original = preview.appendChild(new Node('div', {id: 'exercise'})); original.value = 'Desktop answer';
  const wide = {matches: true}; const observers = [];
  const window = new Node('window');
  Object.assign(window, {GdpsyThemeScope: scope, location: {href: 'https://example.test/item/?kept=1#part'}, innerHeight: 1000, pageYOffset: 0,
    matchMedia: query => { assert.equal(query, '(min-width: 960px)'); return wide; }, scrollTo: options => { window.lastScroll = options; }});
  window[interactive ? 'GdpsyInteractivePreviewConfig' : 'GdpsyConceptConfig'] = {hasDemo};
  document.createElement = tag => {
    const node = new Node(tag); node.ownerDocument = document;
    if (tag === 'iframe') {
      const raw = new Node('document'); raw.ownerDocument = raw; raw.defaultView = document.defaultView;
      raw.body = raw.appendChild(new Node('body')); raw.body.appendChild(new Node('div', {id: 'exercise'}));
      node.contentDocument = raw;
      node.contentWindow = {pageYOffset: 0, scrollTo: options => { node.lastScroll = options; }};
    }
    return node;
  };
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target) { this.target = target; }
  }
  window.IntersectionObserver = IntersectionObserver;
  vm.runInNewContext(script, {window, document, URL, getComputedStyle: () => ({position: 'static'}), requestAnimationFrame: fn => fn(),
    IntersectionObserver, MutationObserver: class {observe() {}}, localStorage: {getItem: () => null}});
  const click = target => scope.dispatch('click', {target});
  const zones = (headVisible, footVisible) => observers.forEach(observer => observer.callback([{isIntersecting: observer.target === upper ? headVisible : footVisible}]));
  return {document, window, scope, section, preview, original, views, plate, pop, fab, cookie, dialog, click, zones, wide};
}
for (const interactive of [false, true]) {
  const f = fixture(interactive);
  f.zones(true, false); assert.equal(f.fab.inert, true);
  f.zones(false, false); assert.equal(f.fab.inert, false);
  f.click(f.plate); assert.equal(f.pop.hidden, false);
  f.document.dispatch('keydown', {key: 'Escape'}); assert.equal(f.pop.hidden, true); assert.equal(f.plate.focused, true);
  f.cookie.hidden = false; f.cookie.rect.top = 900; f.zones(false, false);
  assert.equal(f.fab.style['--gz-concept-cookie-offset'], '100px');
  f.click(f.views[0]);
  const frame = f.document.querySelector('iframe'); assert.ok(frame, 'Preview creates an iframe element');
  const url = new URL(frame.src);
  assert.equal(url.searchParams.get(interactive ? 'gdpsy-interactive-demo' : 'gdd-raw'), '1');
  assert.equal(url.searchParams.get('kept'), '1'); assert.equal(url.hash, '');
  assert.equal(f.views[0].attrs['aria-pressed'], 'true'); assert.equal(f.views[1].attrs['aria-pressed'], 'true');
  assert.equal(f.views[0].querySelector('span').textContent, 'Посмотреть десктопную версию');
  const stage = f.document.getElementById('gdd-stage'); assert.equal(stage.style.height, '1000px');
  if (interactive) assert.equal(stage.parentNode, f.preview);
  frame.dispatch('load', {}); assert.ok(frame.lastScroll, 'Pending desktop anchor is applied on load');
  frame.contentDocument.getElementById('exercise').value = 'Mobile answer';
  f.click(f.views[1]); assert.equal(f.views[0].attrs['aria-pressed'], 'false');
  assert.equal(f.original.value, 'Desktop answer');
  f.click(f.views[1]); assert.equal(f.document.querySelectorAll('iframe').length, 1);
  assert.equal(f.document.querySelector('iframe'), frame);
  assert.equal(frame.contentDocument.getElementById('exercise').value, 'Mobile answer');
  f.dialog.open = true; f.zones(false, false); assert.equal(f.fab.inert, true);
  f.dialog.open = false;
  f.wide.matches = false; f.window.dispatch('resize', {});
  assert.equal(f.views[0].attrs['aria-pressed'], 'false');
  f.click(f.views[0]); assert.equal(f.views[0].attrs['aria-pressed'], 'false');
  const empty = fixture(interactive, false); assert.equal(empty.views[0].hidden, true);
  empty.click(empty.views[0]); assert.equal(empty.document.querySelector('iframe'), null);
}
console.log('PASS: shared concept/interactive phone preview, URL, anchors, two controls, frame reuse, separate answers, 960px boundary, floating panel, dialog/cookie overlap, empty demo');


const noFab = fixture(true, true, true);
noFab.click(noFab.views[0]);
assert.equal(noFab.views[0].attrs['aria-pressed'], 'true');
assert.ok(noFab.document.querySelector('iframe'));
noFab.document.dispatch('keydown', {key: 'Escape'});
noFab.document.dispatch('click', {composedPath: () => []});
noFab.zones(false, false);
noFab.click(noFab.views[0]);
assert.equal(noFab.views[0].attrs['aria-pressed'], 'false');
console.log('PASS: interactive preview without floating controls, Escape and outside click');
