const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Window } = require('happy-dom');

const code = fs.readFileSync(path.join(__dirname, '../js/cookie.js'), 'utf8');
const revision = 'a'.repeat(64);
const browserId = 'b'.repeat(32);
const now = Date.now();
const accepted = { version: 2, revision, choice: 'accepted', at: now, expires: now + 86400000, sequence: now, eventId: 'c'.repeat(32), receipt: 'd'.repeat(64) };
const tick = () => new Promise(resolve => setImmediate(resolve));
const windows = [];
afterEach(async () => { for (const window of windows.splice(0)) { await window.happyDOM.abort(); window.close(); } });

function page({ stored, pending, allowed = true, fetcher, storageUnavailable = false } = {}) {
  const window = new Window({ url: 'https://example.test/', settings: { disableJavaScriptFileLoading: true, handleDisabledFileLoadingAsSuccess: true, navigation: { disableMainFrameNavigation: true } } });
  windows.push(window);
  window.document.body.innerHTML = `<script id="gdpsy-analytics-config" type="application/json">${JSON.stringify({ id: 123, allowed, revision, logUrl: 'https://example.test/wp-admin/admin-ajax.php', nonce: 'test-nonce' })}</script><div id="cookie" hidden><button data-cookie="accepted">Принять</button><button data-cookie="rejected">Отказаться</button><p data-cookie-status role="status"></p></div><a href="#cookie-settings">Настройки cookie</a>`;
  if (stored) window.localStorage.setItem('gd_cookie', JSON.stringify(stored));
  window.localStorage.setItem('gd_cookie_id', browserId);
  if (pending) window.localStorage.setItem('gd_cookie_pending', JSON.stringify(pending));
  if (storageUnavailable) Object.defineProperty(window, 'localStorage', { value: { getItem() { throw new Error('Storage blocked'); }, setItem() { throw new Error('Storage blocked'); }, removeItem() { throw new Error('Storage blocked'); } } });
  const requests = [];
  window.fetch = async (url, options) => {
    const payload = Object.fromEntries(options.body);
    requests.push({ url, options, payload });
    return fetcher ? fetcher(payload) : { ok: true, json: async () => ({ success: true, data: { ...accepted, choice: payload.choice || 'accepted', sequence: Number(payload.sequence || accepted.sequence), eventId: payload.event_id || accepted.eventId } }) };
  };
  window.eval(code);
  return { window, requests, click: choice => window.document.querySelector(`[data-cookie="${choice}"]`).click(), metrika: () => window.document.querySelectorAll('script[src*="mc.yandex.ru"]').length, close: () => window.happyDOM.abort() };
}

test('acceptance waits for a successful journal response before loading analytics', async () => {
  let release;
  const p = page({ fetcher: payload => new Promise(resolve => { release = () => resolve({ ok: true, json: async () => ({ success: true, data: { ...accepted, sequence: Number(payload.sequence), eventId: payload.event_id } }) }); }) });
  p.click('accepted');
  assert.equal(p.metrika(), 0);
  assert.equal(p.requests.length, 1);
  assert.equal(p.requests[0].payload.action, 'gdpsy_analytics_consent');
  release(); await tick();
  assert.equal(p.metrika(), 1);
  assert.equal(JSON.parse(p.window.localStorage.getItem('gd_cookie')).receipt, accepted.receipt);
  await p.close();
});

test('a failed journal write leaves analytics off and allows another attempt', async () => {
  const p = page({ fetcher: async () => ({ ok: false, json: async () => ({ success: false }) }) });
  p.click('accepted'); await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(p.window.document.getElementById('cookie').hidden, false);
  assert.match(p.window.document.querySelector('[data-cookie-status]').textContent, /сохранить|сохранено/i);
  assert.equal(p.window.document.querySelector('[data-cookie="accepted"]').disabled, false);
  await p.close();
});

test('stored permission is verified on the server before analytics loads', async () => {
  const p = page({ stored: accepted, fetcher: async () => ({ ok: false, json: async () => ({ success: false }) }) });
  await tick();
  assert.equal(p.requests[0]?.payload.mode, 'verify');
  assert.equal(p.metrika(), 0);
  await p.close();
});

test('legacy browser-only permission requests a fresh choice', async () => {
  const p = page({ stored: { ...accepted, version: 1 } });
  await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(p.window.document.getElementById('cookie').hidden, false);
  await p.close();
});

test('a legacy refusal remains effective without asking for permission again', async () => {
  const p = page({ stored: { ...accepted, version: 1, choice: 'rejected' } });
  await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(p.window.document.getElementById('cookie').hidden, true);
  await p.close();
});

test('refusal takes effect locally even when saving it fails', async () => {
  const p = page({ fetcher: async () => { throw new Error('offline'); } });
  p.click('rejected'); await tick();
  assert.equal(JSON.parse(p.window.localStorage.getItem('gd_cookie')).choice, 'rejected');
  assert.equal(p.metrika(), 0);
  assert.ok(p.window.localStorage.getItem('gd_cookie_pending'));
  assert.equal(p.requests[0]?.options.keepalive, true);
  await p.close();
});

test('late successful acceptance cannot override a newer refusal', async () => {
  let release;
  const p = page({ fetcher: payload => payload.choice === 'accepted' ? new Promise(resolve => { release = () => resolve({ ok: true, json: async () => ({ success: true, data: { ...accepted, sequence: Number(payload.sequence), eventId: payload.event_id } }) }); }) : Promise.resolve({ ok: true, json: async () => ({ success: true, data: { ...accepted, choice: 'rejected', sequence: Number(payload.sequence), eventId: payload.event_id } }) }) });
  p.click('accepted'); p.click('rejected');
  release(); await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(JSON.parse(p.window.localStorage.getItem('gd_cookie')).choice, 'rejected');
  await p.close();
});

test('interactive pages do not load analytics even with verified permission', async () => {
  const p = page({ stored: accepted, allowed: false });
  await tick();
  assert.equal(p.metrika(), 0);
  await p.close();
});

test('revocation stops an active counter and clears its storage before a failed server request', async () => {
  const p = page({ stored: accepted, fetcher: async payload => {
    if (payload.mode === 'record') throw new Error('offline');
    return { ok: true, json: async () => ({ success: true, data: accepted }) };
  } });
  await tick();
  assert.equal(p.metrika(), 1);
  p.window.localStorage.setItem('_ym_uid', 'old-tracking-id');
  p.window.document.cookie = '_ym_uid=old-tracking-id; path=/';
  p.click('rejected');
  assert.equal(p.metrika(), 0);
  assert.equal(p.window.localStorage.getItem('_ym_uid'), null);
  assert.doesNotMatch(p.window.document.cookie, /_ym_uid/);
  assert.ok(p.window.ym.a.some(args => args[1] === 'destruct'));
  await tick();
  assert.equal(JSON.parse(p.window.localStorage.getItem('gd_cookie')).choice, 'rejected');
  await p.close();
});

test('a refusal in another tab stops this tab before attempting any verification', async () => {
  const p = page({ stored: accepted });
  await tick();
  assert.equal(p.metrika(), 1);
  p.window.localStorage.setItem('gd_cookie', JSON.stringify({ ...accepted, choice: 'rejected', sequence: accepted.sequence + 1 }));
  p.window.dispatchEvent(new p.window.StorageEvent('storage', { key: 'gd_cookie' }));
  assert.equal(p.metrika(), 0);
  assert.equal(p.requests.length, 1);
  await p.close();
});

test('an unsaved refusal is retried on the next page and removed from the queue on success', async () => {
  const eventId = 'e'.repeat(32);
  const pending = { browser_id: browserId, event_id: eventId, sequence: String(now + 1), choice: 'rejected', revision };
  const p = page({ stored: { ...accepted, choice: 'rejected', eventId, sequence: now + 1 }, pending });
  await tick();
  assert.equal(p.requests[0]?.payload.event_id, eventId);
  assert.equal(p.window.localStorage.getItem('gd_cookie_pending'), null);
  assert.equal(p.metrika(), 0);
  await p.close();
});

test('blocked browser storage cannot enable analytics or prevent refusal', async () => {
  const p = page({ storageUnavailable: true });
  p.click('accepted'); await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(p.requests.length, 0);
  p.click('rejected'); await tick();
  assert.equal(p.metrika(), 0);
  assert.equal(p.window.document.getElementById('cookie').hidden, true);
  await p.close();
});

test('an unexpected server response cannot replace the local refusal with permission', async () => {
  const p = page({ fetcher: async payload => ({ ok: true, json: async () => ({ success: true, data: { ...accepted, sequence: Number(payload.sequence), eventId: payload.event_id } }) }) });
  p.click('rejected'); await tick();
  assert.equal(JSON.parse(p.window.localStorage.getItem('gd_cookie')).choice, 'rejected');
  assert.ok(p.window.localStorage.getItem('gd_cookie_pending'));
  await p.close();
});
