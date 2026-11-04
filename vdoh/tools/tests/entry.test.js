const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const source = fs.readFileSync(path.join(__dirname, '../../js/entry.js'), 'utf8');
function entry({ fail = false, open = true } = {}) {
  const { window } = parseHTML('<html><body><header class="top"><button id="globalSound">Sound</button></header><main class="static-page"><h1>Practice description</h1><a href="https://vdoh.test/#p/dlinnyj-vydoh" data-launch>Start</a></main><template id="app-template" data-scripts="/js/audio.js?v=48 /js/data.js?v=48 /js/app.js?v=48"><header class="top"><button id="globalSound">Sound</button></header><main><h1>Home page</h1></main><section id="sheet" hidden><h2 data-focus>First step</h2></section></template></body></html>');
  const document = window.document, body = document.body, root = document.documentElement;
  const scripts = [], events = {}, assigned = [], loadingViews = [];
  const originalNode = document.querySelector('main.static-page'), link = document.querySelector('[data-launch]');
  window.Element.prototype.getBoundingClientRect = function () { return { top: this.classList.contains('top') ? 0 : -120, left: 0, width: 390 }; };
  window.Element.prototype.focus = function () { document.activeElement = this; };
  document.addEventListener = (type, fn) => { events[type] = fn; };
  const append = body.appendChild.bind(body);
  body.appendChild = node => {
    const result = append(node);
    if (node.tagName === 'SCRIPT') {
      scripts.push(node.src);
      loadingViews.push({ description: document.querySelector('.launch-cover h1')?.textContent, ids: document.querySelectorAll('#globalSound').length, inert: body.inert });
      queueMicrotask(() => {
        if (fail && scripts.length === 2) { node.onerror(new Error('offline')); return; }
        if (scripts.length === 3 && open) { const sheet = document.getElementById('sheet'); sheet.hidden = false; sheet.classList.add('open'); }
        node.onload();
      });
    }
    return result;
  };
  const context = { document, requestAnimationFrame: fn => queueMicrotask(fn), location: { assign(url) { assigned.push(url); } } };
  vm.createContext(context); vm.runInContext(source, context);
  const click = options => events.click({ button: 0, target: link, preventDefault() {}, ...options });
  return { click, scripts, assigned, root, body, originalNode, document, loadingViews };
}
test('static page remains visible until scripts finish and practice opens', async () => {
  const e = entry(); await e.click();
  assert.deepEqual(e.scripts, ['/js/audio.js?v=48', '/js/data.js?v=48', '/js/app.js?v=48']);
  assert.equal(e.root.dataset.launchPractice, '1');
  assert.equal(e.root.dataset.appLaunching, undefined);
  assert.equal(e.assigned.length, 0);
  assert.equal(e.document.querySelector('.launch-cover'), null);
  assert.equal(e.body.inert, false);
  assert.equal(e.document.activeElement.textContent, 'First step');
  for (const view of e.loadingViews) assert.deepEqual(view, { description: 'Practice description', ids: 1, inert: true });
});
test('a double click does not load classic scripts twice', async () => {
  const e = entry(); await Promise.all([e.click(), e.click()]);
  assert.equal(e.scripts.length, 3);
});
test('failed script loading restores the readable page before following the fallback', async () => {
  const e = entry({ fail: true }); await e.click();
  assert.equal(e.document.querySelector('main.static-page'), e.originalNode);
  assert.deepEqual(e.assigned, ['https://vdoh.test/#p/dlinnyj-vydoh']);
  assert.equal(e.root.dataset.appLaunching, undefined);
  assert.equal(e.root.dataset.launchPractice, undefined);
  assert.equal(e.body.inert, false);
});
test('a script runtime failure restores the page instead of exposing the home screen', async () => {
  const e = entry({ open: false }); await e.click();
  assert.equal(e.document.querySelector('main.static-page'), e.originalNode);
  assert.equal(e.document.querySelector('.launch-cover'), null);
  assert.equal(e.assigned.length, 1);
});
test('modifier and middle clicks use the normal hyperlink', async () => {
  const e = entry(); await e.click({ ctrlKey: true }); await e.click({ button: 1 });
  assert.equal(e.scripts.length, 0);
  assert.equal(e.document.querySelector('main.static-page'), e.originalNode);
});
