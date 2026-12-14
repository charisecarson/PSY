(function () {
  'use strict';
  const root = window.GdpsyThemeScope || document;
  const panel = root.getElementById('cookie');
  if (!panel) return;
  let config = {};
  try {
    config = JSON.parse(document.getElementById('gdpsy-analytics-config')?.textContent || '{}');
  } catch (error) {}
  const key = 'gd_cookie';
  const identityKey = 'gd_cookie_id';
  const pendingKey = 'gd_cookie_pending';
  const revision = config.revision || '2026-12-04';
  let nonce = typeof config.nonce === 'string' ? config.nonce : '';
  let noncePromise = null;
  let choice = null;
  let verified = false;
  let generation = 0;
  let sequence = 0;
  let script = null;
  let started = false;
  let loading = false;
  let expiryTimer;
  let opener = null;

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      const now = Date.now();
      if ([1, 2].includes(value?.version) &&
          (value.choice === 'rejected' || (value.version === 2 && value.choice === 'accepted' &&
            value.revision === revision && /^[a-f0-9]{64}$/.test(value.receipt || '') &&
            /^[a-f0-9]{32}$/.test(value.eventId || '') && Number.isSafeInteger(value.sequence))) &&
          Number.isFinite(value.at) && Number.isFinite(value.expires) &&
          value.at <= now + 3600000 && value.expires > now && value.expires > value.at &&
          value.expires - value.at <= 185 * 86400000) return value;
    } catch (error) {}
    return null;
  }

  function layout() {
    document.dispatchEvent(new Event('gd:layout'));
  }

  function show(visible) {
    panel.hidden = !visible;
    layout();
  }

  function status(message = '') {
    const node = panel.querySelector('[data-cookie-status]');
    if (!node) return;
    node.textContent = message;
    node.hidden = !message;
    layout();
  }

  function busy(value) {
    const button = panel.querySelector('[data-cookie="accepted"]');
    if (button) button.disabled = value;
  }

  function randomId() {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function identity() {
    let id = localStorage.getItem(identityKey);
    if (!/^[a-f0-9]{32}$/.test(id || '')) {
      id = randomId();
      localStorage.setItem(identityKey, id);
    }
    return id;
  }

  function write(value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function current(value) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      return saved?.sequence === value.sequence && saved.eventId === value.eventId;
    } catch (error) { return false; }
  }

  function next(value) {
    const at = Date.now();
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (error) {}
    const previous = Number.isSafeInteger(saved?.sequence) ? saved.sequence : 0;
    sequence = Math.max(sequence + 1, previous + 1, at);
    const end = new Date(at);
    end.setMonth(end.getMonth() + 6);
    return { version: 2, revision, choice: value, at, expires: end.getTime(), sequence, eventId: randomId(), receipt: '' };
  }

  async function refreshNonce() {
    if (noncePromise) return noncePromise;
    noncePromise = (async function () {
      const url = new URL(config.logUrl, location.href);
      if (url.origin !== location.origin) throw new Error('Journal unavailable');
      const body = new URLSearchParams({ action: 'gdpsy_analytics_nonce' });
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(url.href, { method: 'POST', body, credentials: 'same-origin', cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json' } });
        const result = await response.json();
        if (!response.ok || result.success !== true || typeof result.data?.nonce !== 'string' || !result.data.nonce) {
          throw new Error('Nonce unavailable');
        }
        nonce = result.data.nonce;
        return nonce;
      } finally {
        window.clearTimeout(timeout);
        noncePromise = null;
      }
    })();
    return noncePromise;
  }

  async function request(data, keepalive = false, retried = false) {
    const url = new URL(config.logUrl, location.href);
    if (url.origin !== location.origin) throw new Error('Journal unavailable');
    if (!nonce) await refreshNonce();
    const body = new URLSearchParams({ action: 'gdpsy_analytics_consent', nonce, ...data });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url.href, { method: 'POST', body, credentials: 'same-origin', cache: 'no-store', keepalive, signal: controller.signal, headers: { Accept: 'application/json' } });
      if (response.status === 403 && !retried) {
        window.clearTimeout(timeout);
        await refreshNonce();
        return request(data, keepalive, true);
      }
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        const error = new Error(result.data?.message || 'Journal unavailable');
        error.status = response.status;
        throw error;
      }
      return result.data;
    } finally { window.clearTimeout(timeout); }
  }

  async function saveRefusal(event) {
    try {
      const saved = await request({ ...event, mode: 'record' }, true);
      if (saved?.choice !== 'rejected' || saved.sequence !== Number(event.sequence) || saved.eventId !== event.event_id || saved.revision !== event.revision) throw new Error('Invalid refusal receipt');
      const pending = JSON.parse(localStorage.getItem(pendingKey) || 'null');
      if (pending?.event_id === event.event_id) localStorage.removeItem(pendingKey);
      if (current({ sequence: Number(event.sequence), eventId: event.event_id })) {
        choice = saved;
        write(saved);
        watchExpiry();
      }
    } catch (error) {
      if (error.status === 400 || error.status === 409) {
        try {
          const pending = JSON.parse(localStorage.getItem(pendingKey) || 'null');
          if (pending?.event_id === event.event_id) localStorage.removeItem(pendingKey);
        } catch (storageError) {}
      }
    }
  }

  function clearAnalyticsStorage() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const name = localStorage.key(i);
        if (name?.startsWith('_ym')) localStorage.removeItem(name);
      }
    } catch (error) {}
    const domains = location.hostname.split('.');
    const paths = location.pathname.split('/');
    const cookiePaths = new Set(['/']);
    for (let i = 1; i < paths.length; i++) cookiePaths.add(paths.slice(0, i).join('/') || '/');
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0].trim();
      if (!/^_ym|^yabs-sid$/.test(name)) continue;
      for (const path of cookiePaths) {
        const value = name + '=; Max-Age=0; path=' + path + '; SameSite=Lax';
        document.cookie = value;
        for (let i = 0; i < domains.length - 1; i++) {
          document.cookie = value + '; domain=' + domains.slice(i).join('.');
        }
      }
    }
  }

  function stop() {
    const active = started || loading;
    try {
      if (started && typeof window.ym === 'function') window.ym(config.id, 'destruct');
    } catch (error) {}
    started = false;
    loading = false;
    verified = false;
    script?.remove();
    script = null;
    clearAnalyticsStorage();
    if (active) location.reload();
  }

  function cleanUrl(value) {
    try {
      const url = new URL(value);
      return /^https?:$/.test(url.protocol) ? url.origin + url.pathname : '';
    } catch (error) {
      return '';
    }
  }

  function start() {
    if (started || loading || !verified || choice?.choice !== 'accepted' || config.allowed !== true ||
        !Number.isSafeInteger(config.id) || config.id <= 0) return;
    loading = true;
    script = document.createElement('script');
    const tag = script;
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + config.id;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    script.onload = function () {
      if (script !== tag || !verified || choice?.choice !== 'accepted' || choice.expires <= Date.now()) return;
      loading = false;
      window.ym(config.id, 'init', {
        webvisor: true,
        clickmap: true,
        trackLinks: true,
        trackHash: false,
        accurateTrackBounce: true,
        url: cleanUrl(location.href),
        referrer: cleanUrl(document.referrer),
      });
      started = true;
    };
    script.onerror = function () { if (script === tag) { loading = false; tag.remove(); script = null; } };
    document.head.appendChild(script);
  }

  function watchExpiry() {
    clearTimeout(expiryTimer);
    if (!choice) return;
    expiryTimer = window.setTimeout(function () {
      if (choice.expires <= Date.now()) {
        generation++;
        choice = null;
        try {
          localStorage.removeItem(key);
          localStorage.removeItem(identityKey);
          localStorage.removeItem(pendingKey);
        } catch (error) {}
        show(true);
        stop();
      } else watchExpiry();
    }, Math.min(choice.expires - Date.now(), 3600000));
  }

  async function choose(value) {
    const turn = ++generation;
    verified = false;
    status();
    if (value === 'rejected') {
      let event;
      try {
        choice = next(value);
        write(choice);
        event = { browser_id: identity(), event_id: choice.eventId, sequence: String(choice.sequence), choice: value, revision };
        localStorage.setItem(pendingKey, JSON.stringify(event));
      } catch (error) {
        const at = Date.now();
        choice = { version: 2, revision, choice: value, at, expires: at + 180 * 86400000 };
        try { write(choice); } catch (storageError) { try { localStorage.removeItem(key); } catch (removeError) {} }
      }
      busy(false);
      show(false);
      watchExpiry();
      if (event) saveRefusal(event);
      stop();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
      return;
    }
    busy(true);
    status('Сохраняю выбор…');
    try {
      const decision = next(value);
      write(decision);
      choice = decision;
      const saved = await request({ mode: 'record', browser_id: identity(), event_id: decision.eventId, sequence: String(decision.sequence), choice: value, revision });
      if (turn !== generation || !current(decision)) return;
      if (saved?.choice !== 'accepted' || saved.revision !== revision || saved.sequence !== decision.sequence || saved.eventId !== decision.eventId || !/^[a-f0-9]{64}$/.test(saved.receipt || '')) throw new Error('Invalid receipt');
      write(saved);
      choice = read();
      if (!choice) throw new Error('Invalid expiry');
      verified = true;
      status();
      show(false);
      watchExpiry();
      start();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    } catch (error) {
      if (turn !== generation) return;
      choice = null;
      show(true);
      status((error.status === 409 || error.status === 429) && error.message
        ? error.message
        : 'Не удалось сохранить согласие. Аналитика выключена. Повторите попытку или обновите страницу.');
      stop();
    } finally { if (turn === generation) busy(false); }
  }

  async function sync() {
    const turn = ++generation;
    choice = read();
    show(!choice);
    watchExpiry();
    if (choice?.choice !== 'accepted') { busy(false); stop(); return; }
    if (config.allowed !== true) return;
    const saved = choice;
    try {
      const confirmed = await request({ mode: 'verify', browser_id: identity(), receipt: saved.receipt, revision });
      if (turn !== generation || !current(saved)) return;
      if (confirmed?.choice !== 'accepted' || confirmed.receipt !== saved.receipt || confirmed.revision !== revision) throw new Error('Invalid receipt');
      verified = true;
      start();
    } catch (error) {
      if (turn !== generation) return;
      show(true);
      status('Не удалось подтвердить согласие. Аналитика выключена. Повторите выбор или обновите страницу.');
      stop();
    }
  }

  function isSettingsLink(target) {
    if (target.hasAttribute('data-cookie-settings')) return true;
    if (target.tagName !== 'A') return false;
    try {
      const url = new URL(target.getAttribute('href'), location.href);
      return url.origin === location.origin && url.hash === '#cookie-settings';
    } catch (error) {
      return false;
    }
  }

  root.addEventListener('click', function (event) {
    const target = event.target.closest('[data-cookie], [data-cookie-settings], a[href]');
    if (!target) return;
    if (isSettingsLink(target)) {
      event.preventDefault();
      opener = target;
      status();
      show(true);
      panel.querySelector('[data-cookie]')?.focus({ preventScroll: true });
    } else if (panel.contains(target) && ['accepted', 'rejected'].includes(target.dataset.cookie)) {
      choose(target.dataset.cookie);
    }
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== key && event.key !== identityKey && event.key !== null) return;
    sync();
  });
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    sync();
  });
  try {
    const previous = JSON.parse(localStorage.getItem(key) || 'null');
    if (!previous || (Number.isFinite(previous.expires) && previous.expires <= Date.now())) {
      localStorage.removeItem(key);
      localStorage.removeItem(identityKey);
      localStorage.removeItem(pendingKey);
    }
    const pending = JSON.parse(localStorage.getItem(pendingKey) || 'null');
    if (pending?.choice === 'rejected' && pending.browser_id === localStorage.getItem(identityKey) && /^[a-f0-9]{32}$/.test(pending.event_id || '') && /^[a-f0-9]{64}$/.test(pending.revision || '')) saveRefusal(pending);
  } catch (error) {}
  sync();
  root.querySelectorAll('[data-cookie-settings]').forEach(button => { button.hidden = false; });
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(panel);
})();
