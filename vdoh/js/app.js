(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const OBSOLETE_KEYS = ['vdoh-movement-sessions', 'vdoh-movement-debug'];
  const IGNORED_KEYS = ['vdoh-worries', 'vdoh-good', 'vdoh-plan', 'vdoh-contacts', 'vdoh-focus-run', 'vdoh-plants'];
  const RETIRED_IDS = ['contact', 'stopframe', 'temp', 'opposite', 'safe', 'good3', 'pleasant'];
  try { OBSOLETE_KEYS.forEach(k => localStorage.removeItem(k)); } catch (e) {}

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const DRAW_NAMES = ['Тревога', 'Усталость', 'Злость', 'Грусть', 'Пустота', 'Напряжение', 'Спокойствие', 'Радость'];
  const BASIC_NEEDS = [
    { k: 'water', n: 'Вода', q: 'Сколько воды сегодня?', a: ['Пью в течение дня', 'Пара глотков', 'Только кофе или энергетики'] },
    { k: 'food', n: 'Еда', q: 'Когда была нормальная еда, не перекус?', a: ['Меньше 4 часов назад', '4–8 часов назад', 'Больше 8 часов или не помню'] }
  ];
  const arrs = (o, ...ks) => { ks.forEach(k => { o[k] = Array.isArray(o[k]) ? o[k].filter(x => x !== null && x !== undefined) : []; }); return o; };
  const SHAPE = {
    'vdoh-plan-hard': o => arrs(o, 'signs', 'self', 'people', 'pros', 'safe'),
    'vdoh-support': o => arrs(o, 'people', 'places', 'acts', 'things'),
    'vdoh-timeout': o => arrs(o, 'signs', 'cool'),
    'vdoh-values': l => l.filter(isObj).map(x => { ['r', 'vals'].forEach(k => { if (x[k] !== undefined && !Array.isArray(x[k])) delete x[k]; }); return x; }),
    'vdoh-voice': l => l.filter(x => typeof x === 'string'),
    'vdoh-ifthen': l => l.filter(x => typeof x === 'string'),
    'vdoh-fav': l => l.filter(x => typeof x === 'string'),
    'vdoh-hidden': l => l.filter(x => typeof x === 'string')
  };
  const jget = (k, d) => {
    let v;
    try { v = JSON.parse(store.get(k)); } catch (e) { return d; }
    if (v === null || v === undefined) return d;
    if (Array.isArray(d)) v = Array.isArray(v) ? v.filter(x => x !== null && x !== undefined) : null;
    else if (typeof d === 'number') v = Number.isFinite(+v) && typeof v !== 'object' ? +v : null;
    else if (d === null || typeof d === 'object') v = isObj(v) ? v : null;
    else if (typeof v !== typeof d) v = null;
    if (v === null) return d;
    try { return SHAPE[k] ? SHAPE[k](v) : v; } catch (e) { return d; }
  };
  const jraw = (k, d) => { try { const value = JSON.parse(store.get(k)); return value ?? d; } catch (error) { return d; } };
  const rawList = k => { const value = jraw(k, []); return Array.isArray(value) ? value : []; };
  const allowReplace = new Set();
  const SAVE_LIMITS = { 'vdoh-voice': 20, 'vdoh-ifthen': 20, 'vdoh-letters': 30, 'vdoh-bodymaps': 12, 'vdoh-values': 12, 'vdoh-dumps': 20, 'vdoh-orders': 20, 'vdoh-thoughts': 20 };
  const jset = (k, v) => {
    const limit = SAVE_LIMITS[k];
    if (limit && Array.isArray(v)) {
      const old = jget(k, []);
      if (old.length >= limit && v.length > old.length) {
        if (!allowReplace.has(k)) return false;
        const oldest = old.reduce((a, x, i) => isObj(x) && (+x.t || 0) < (+old[a]?.t || 0) ? i : a, isObj(old[0]) ? 0 : old.length - 1);
        const target = JSON.stringify(old[oldest]);
        const index = v.findIndex(x => JSON.stringify(x) === target);
        if (index >= 0) v = v.filter((_, i) => i !== index);
      }
    }
    if (Array.isArray(v) && ['vdoh-future','vdoh-dumps','vdoh-orders','vdoh-thoughts','vdoh-letters','vdoh-bodymaps','vdoh-values','vdoh-deferred'].includes(k)) {
      const old = jget(k, []);
      const identity = x => JSON.stringify(isObj(x) ? Object.fromEntries(Object.entries(x).filter(([k])=>k!=='seen')) : x);
      const identities = new Set(old.map(identity));
      v = v.map(x => isObj(x) && !x.id && !identities.has(identity(x)) ? { ...x, id: `m${Date.now()}-${Math.random().toString(36).slice(2,9)}`, v: 1, source: k, updated: Date.now() } : x);
    }
    return mineSave(k, v);
  };
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };
  const BROKEN = '<p class="sh-note">Эту запись не получилось прочитать — возможно, файл был повреждён. Её можно стереть в «Моём» или загрузить файл заново.</p>';
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, f) => { const a = n % 10, b = n % 100; return f[(b > 10 && b < 20) ? 2 : a === 1 ? 0 : (a >= 2 && a <= 4) ? 1 : 2]; };
  const minutesText = n => `${n} ${plural(n, ['минута', 'минуты', 'минут'])}`;
  const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const practiceDuration = p => p.durationLabel || (p.durationSeconds ? `${fmtTime(p.durationSeconds)} движения` : minutesText(p.min));
  const assetVersion = () => ($('script[src*="js/data.js"]')?.getAttribute('src') || '').match(/[?&]v=(\d+)/)?.[1] || '';
  const fmtDate = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  const ui = { sheetOpen: false };
  const minePage = $('#minePage');
  let mineOpen = false;

  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg, action) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('has-action', !!action);
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-btn'; b.textContent = action.label;
      b.addEventListener('click', () => { clearTimeout(toastTimer); toastEl.classList.remove('show'); action.run(); });
      toastEl.appendChild(b);
    }
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), action ? 6000 : 4200);
  }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const layers = [];
  let skipPops = 0;
  const afterPop = [];
  const baseURL = () => '/' + location.search;
  const sheetViews = new Map();
  let entryId = 0, sheetDepth = 0, restoringSheet = false;
  let practiceNavigation = null, sheetOriginY = 0;
  function restoreOriginScroll(y = sheetOriginY, originMine = mineOpen) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!ui.sheetOpen && mineOpen === originMine && !menu.classList.contains('open')) window.scrollTo({ top: y, behavior: 'instant' });
    }));
  }
  function pushLayer(name, close, url) {
    layers.push({ name, close });
    try { history.pushState({ vdoh: name, vdohEntry: ++entryId, vdohDepth: name === 'sheet' ? 1 : 0 }, '', url || location.href); } catch (e) {}
  }
  function dropLayer(name, then) {
    const i = layers.map(l => l.name).lastIndexOf(name);
    if (i < 0) { if (then) then(); return; }
    layers.splice(i, 1);
    skipPops++;
    if (then) afterPop.push(then);
    if (name === 'sheet') history.go(-(history.state?.vdohDepth || 1));
    else history.back();
  }
  addEventListener('popstate', e => {
    if (diaryGuardPop(e)) return;
    savePracticeDraft();
    if (skipPops) {
      skipPops--;
      if (!skipPops) afterPop.splice(0).forEach(f => f());
      return;
    }
    const overlay = layers[layers.length - 1];
    if (mineOpen && diaryEditor && location.pathname === diaryEditor.path && overlay && overlay.name !== 'sheet' && e.state?.vdoh !== overlay.name) {
      layers.pop().close(); return;
    }
    const route = readRoute();
    if (route?.kind === 'mine' && e.state?.vdoh !== 'sheet') {
      const top = layers[layers.length - 1];
      if (top && top.name !== 'sheet') layers.pop().close();
      openMine(true); return;
    }
    if (e.state?.vdoh === 'sheet' || (location.hash && route && (route.item || route.kind === 'mine'))) {
      const top = layers[layers.length - 1];
      if (top && top.name !== 'sheet') { layers.pop().close(); if (ui.sheetOpen) return; }
      restoreSheet();
      return;
    }
    const top = layers.pop();
    if (top) top.close();
    if (!ui.sheetOpen) { showHome(); syncPageMeta(); restoreOriginScroll(e.state?.vdohScrollY ?? sheetOriginY); }
  });

  const themeBtn = $('#themeToggle');
  const themeMeta = $('meta[name="theme-color"]');
  function applyTheme(t) {
    root.dataset.theme = t;
    const dark = t === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'Включить дневной режим' : 'Включить ночной режим');
    themeMeta.setAttribute('content', dark ? '#161614' : '#F4EFE6');
    moodColors = null;
  }
  let moodColors = null;
  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
  themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set('vdoh-theme', next);
    if (!document.startViewTransition) { applyTheme(next); return; }
    const r = themeBtn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('vt');
    const vt = document.startViewTransition(() => applyTheme(next));
    vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 900, easing: 'cubic-bezier(.77,0,.18,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    vt.finished.finally(() => root.classList.remove('vt'));
  });

  const header = $('.top');
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const menu = $('#menu'), burger = $('#burger');
  menu.inert = true;
  function setMenu(open, fromHistory) {
    if (open === menu.classList.contains('open')) return;
    if (open) pushLayer('menu', () => setMenu(false, true));
    else if (!fromHistory) dropLayer('menu');
    menu.classList.toggle('open', open);
    menu.inert = !open;
    if (ui.sheetOpen) sheet.inert = open;
    menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
    root.classList.toggle('lock', open || ui.sheetOpen);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  function closeMenuThen(fn) {
    if (!menu.classList.contains('open')) { fn(); return; }
    menu.classList.remove('open'); menu.inert = true;
    if (ui.sheetOpen) sheet.inert = false; menu.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('menu-open'); if (!ui.sheetOpen) root.classList.remove('lock');
    burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Открыть меню');
    dropLayer('menu', fn);
  }
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a[href^="#"]', menu).forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const id = a.getAttribute('href').slice(1);
    const go = () => id === 'tests' ? goTests() : scrollToId(id);
    closeMenuThen(() => ui.sheetOpen ? closeSheet(go) : go());
  }));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); });

  function scrollToId(id, focusSel) {
    if (diaryEditor?.dirty) { diaryAskLeave(() => scrollToId(id, focusSel)); return; }
    diaryEditor = null;
    if (mineOpen) {
      showHome();
      history.pushState(null, '', baseURL() + '#' + id);
      syncPageMeta();
    }
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const f = focusSel ? $(focusSel) : null;
    if (f) { if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); setTimeout(() => f.focus({ preventScroll: true }), 600); }
  }
  $$('main a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    if (!document.getElementById(id)) return;
    e.preventDefault(); scrollToId(id);
  }));

  const pop = $('#pop'), popScrim = $('#popScrim');
  let popOnClose = null, popHideTimer = null;
  const CLOSE_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function openPop(title, html, bind, onClose, full = false) {
    clearTimeout(popHideTimer);
    const was = !pop.hidden && pop.classList.contains('open');
    pop.innerHTML = `<div class="pop-grip" aria-hidden="true"></div><div class="pop-head"><h2 id="popTitle">${esc(title)}</h2>
      <button class="icon-btn sm" type="button" data-pop-close aria-label="Закрыть">${CLOSE_ICO}</button></div>${html}`;
    popOnClose = onClose || null;
    pop.classList.toggle('full', !!full);
    pop.classList.remove('picker');
    if (!was) {
      pushLayer('pop', () => closePop(true));
      pop.hidden = false; popScrim.hidden = false;
      root.classList.add('lock');
      requestAnimationFrame(() => requestAnimationFrame(() => { pop.classList.add('open'); popScrim.classList.add('open'); }));
    }
    $('[data-pop-close]', pop).addEventListener('click', () => closePop());
    if (bind) bind(pop);
    setTimeout(() => { const f = $('[data-pop-close]', pop); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closePop(fromHistory, then) {
    if (pop.hidden) { if (then) then(); return; }
    if (fromHistory !== true) dropLayer('pop', then);
    pop.classList.remove('open'); popScrim.classList.remove('open');
    if (!ui.sheetOpen && !menu.classList.contains('open')) root.classList.remove('lock');
    const f = popOnClose; popOnClose = null; if (f) f();
    popHideTimer = setTimeout(() => { pop.hidden = true; popScrim.hidden = true; pop.innerHTML = ''; }, 460);
    if (fromHistory === true && then) then();
  }
  popScrim.addEventListener('click', () => closePop());

  let confirmOpen = null;
  function askConfirm(text, ok, safe = false) {
    if (confirmOpen) return Promise.resolve(false);
    return new Promise(resolve => {
      const focus = document.activeElement, box = document.createElement('div');
      box.className = 'confirm';
      box.innerHTML = `<section role="alertdialog" aria-modal="true" aria-labelledby="confirmText"><p id="confirmText"${text.length > 60 ? ' class="long"' : ''}>${esc(text)}</p><button class="btn ${safe ? 'btn-primary' : 'btn-ink'} btn-wide" type="button" data-confirm-ok>${esc(ok)}</button><button class="btn btn-ghost btn-wide" type="button" data-confirm-no>Отмена</button></section>`;
      const surfaces = [...document.body.children].filter(x => x.tagName !== 'SCRIPT'), before = surfaces.map(x => x.inert);
      document.body.appendChild(box); surfaces.forEach(x => x.inert = true);
      const close = yes => {
        box.remove(); surfaces.forEach((x, i) => x.inert = before[i]); confirmOpen = null;
        document.removeEventListener('keydown', key, true); removeEventListener('popstate', back);
        if (focus && focus.isConnected !== false) focus.focus?.({ preventScroll: true });
        resolve(yes);
      };
      const back = () => close(false);
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(false); }
        else if (e.key === 'Tab') { const b = $$('button', box); e.preventDefault(); (document.activeElement === b[0] ? b[1] : b[0]).focus(); }
      };
      document.addEventListener('keydown', key, true); addEventListener('popstate', back);
      confirmOpen = box;
      $('[data-confirm-ok]', box).addEventListener('click', () => close(true));
      $('[data-confirm-no]', box).addEventListener('click', () => close(false));
      $('[data-confirm-no]', box).focus();
    });
  }
  const LIMIT_TEXT = 'Достигнут лимит записей. Заменить старейшую запись новой? Отмена сохранит прежние записи и текущий ввод.';
  const atLimit = k => !!SAVE_LIMITS[k] && jget(k, []).length >= SAVE_LIMITS[k];
  function withReplace(keys, run) {
    keys.forEach(k => allowReplace.add(k));
    try { return run(); } finally { keys.forEach(k => allowReplace.delete(k)); }
  }
  function withLimit(k, run) {
    if (!atLimit(k)) return run();
    askConfirm(LIMIT_TEXT, 'Заменить старейшую').then(yes => { if (yes) withReplace([k], run); });
    return false;
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden && pop.classList.contains('open')) { e.stopPropagation(); closePop(); } }, true);

  const Settings = {
    viz: BREATH_VIEW_KEYS.includes(store.get('vdoh-viz')) ? store.get('vdoh-viz') : 'circle',
    snd: ['birds', 'relax', 'rain', 'forest', 'breath'].includes(store.get('vdoh-snd')) ? store.get('vdoh-snd') : 'birds',
    char: store.get('vdoh-char') === 'cat' ? 'cat' : 'girl',
    vib: store.get('vdoh-vib') !== '0',
    set(k, v) { this[k] = v; store.set('vdoh-' + k, typeof v === 'boolean' ? (v ? '1' : '0') : v); Players.forEach(p => p.sync()); }
  };
  const canVibrate = 'vibrate' in navigator;
  const vib = ms => { if (Settings.vib && canVibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) {} };
  const Wake = {
    want: false, lock: null, pending: false,
    async on() {
      this.want = true;
      if (this.lock || this.pending || document.hidden || !navigator.wakeLock) return;
      this.pending = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (!this.want) { lock.release().catch(() => {}); return; }
        this.lock = lock;
        lock.addEventListener('release', () => { if (this.lock === lock) this.lock = null; });
      } catch (e) {} finally { this.pending = false; }
    },
    off() {
      this.want = false;
      if (this.lock) { const lock = this.lock; this.lock = null; lock.release().catch(() => {}); }
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Wake.want) Wake.on(); });

  const Snd = {
    on: store.get('vdoh-psound') === '1',
    listener: null,
    set(v) {
      this.on = v;
      if (v && !AudioKit.ensure()) { this.on = false; toast('Звук недоступен в этом браузере.'); }
      store.set('vdoh-psound', this.on ? '1' : '0');
      Players.forEach(p => { if (!ui.sheetOpen || p !== heroPlayer) p.globalSound(this.on); });
      syncGlobalSound();
      if (this.listener) this.listener(this.on);
    }
  };

  const chargeVisual = () => { const v = store.get('vdoh-charge-visual'); return ['girl', 'cat', 'both'].includes(v) ? v : 'both'; };

  const globalSound = $('#globalSound');
  function syncGlobalSound() {
    if (!globalSound) return;
    globalSound.setAttribute('aria-pressed', String(Snd.on));
    globalSound.setAttribute('aria-label', Snd.on ? 'Выключить звук' : 'Включить звук');
  }
  if (globalSound) globalSound.addEventListener('click', () => Snd.set(!Snd.on));
  syncGlobalSound();

  function setLabel(el, txt) {
    if (!el || el.textContent === txt) return;
    el.textContent = txt;
    el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' });
  }

  const DEBUG = /[?&]debug\b/.test(location.search);
  let lastErr = 0;
  function reportError(e) { if (!DEBUG || Date.now() - lastErr < 3000) return; lastErr = Date.now(); toast('Ошибка: ' + (e && e.message ? e.message : e)); }
  addEventListener('error', e => reportError(e.error || e.message));
  addEventListener('unhandledrejection', e => reportError(e.reason));
  function loop(fn) {
    let stopped = false, last = performance.now();
    const f = now => {
      if (stopped) return;
      const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
      last = Math.max(last, now);
      try { fn(dt, now / 1000); } catch (e) { console.error(e); reportError(e); }
      if (!stopped) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    return () => { stopped = true; };
  }

  function phaseAt(seq, total, tau) {
    tau = ((tau % total) + total) % total;
    let acc = 0;
    for (let i = 0; i < seq.length; i++) {
      const [ph, d, target] = seq[i];
      if (tau < acc + d || i === seq.length - 1) {
        const startLevel = seq[(i - 1 + seq.length) % seq.length][2];
        const k = d <= 0 ? 1 : clamp01((tau - acc) / d);
        return { idx: i, ph, level: startLevel + (target - startLevel) * ease(k), remain: Math.max(0, d - (tau - acc)) };
      }
      acc += d;
    }
    return { idx: 0, ph: seq[0][0], level: 0, remain: seq[0][1] };
  }

  const OPT_ICON = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
    rain: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6M8 14v6M12 16v6"/>',
    fog: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 17H7M17 21H9"/>',
    storm: '<path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/>',
    sunset: '<path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
    wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
    hail: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v2"/><path d="M8 14v2"/><path d="M16 20h.01"/><path d="M8 20h.01"/><path d="M12 16v2"/><path d="M12 22h.01"/>',
    anvil: '<path d="M7 10H6a4 4 0 0 1-4-4 1 1 0 0 1 1-1h4"/><path d="M7 5a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1 7 7 0 0 1-7 7H8a1 1 0 0 1-1-1z"/><path d="M9 12v5"/><path d="M15 12v5"/><path d="M5 20a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3 1 1 0 0 1-1 1H6a1 1 0 0 1-1-1"/>',
    heat: '<path d="M12 9a4 4 0 0 0-2 7.5"/><path d="M12 3v2"/><path d="m6.6 18.4-1.4 1.4"/><path d="M20 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/><path d="M4 13H2"/><path d="M6.34 7.34 4.93 5.93"/>',
    tornado: '<path d="M21 4H3"/><path d="M18 8H6"/><path d="M19 12H9"/><path d="M16 16h-6"/><path d="M11 20H9"/>',
    calm: '<path d="M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4Z"/><path d="M21 14 10 2 3 14h18Z"/><path d="M10 2v16"/>'
  };
  const ICON = {
    pause: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.4" height="13" rx="1.2" fill="currentColor"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1.2" fill="currentColor"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.8v12.4l10.2-6.2z" fill="currentColor"/></svg>',
    prev: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    sound: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="ico-mute"><path d="M4.6 10v4h3l4.2 3.6V6.4L7.6 10z"/><path d="M15.6 10l4 4M19.6 10l-4 4"/></g><g class="ico-sound"><path d="M4.6 10v4h3l4.2 3.6V6.4L7.6 10z"/><path d="M15.2 9.8a3.2 3.2 0 0 1 0 4.4M17.8 7.6a6.4 6.4 0 0 1 0 8.8"/></g></svg>',
    sliders: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 8.5h8.6M17.4 8.5H20M4 15.5h2.6M11.4 15.5H20"/><circle cx="15" cy="8.5" r="2.4"/><circle cx="9" cy="15.5" r="2.4"/></svg>',
    share: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    upload: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    edit: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  const HEART = '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.6-7.6-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.6 2.5c0 5.6-7.6 10.2-7.6 10.2z"/></svg>';

  const CHARACTER = `
    <g class="bp-ch" fill="none" stroke="currentColor" stroke-width="2">
      <g transform="translate(-12 -30) scale(1.1)">
        <path class="f" d="M112 132v30h16v-30"/>
        <g class="ch-body">
          <path class="f" d="M34 250c0-44 14-74 44-86 12-5 26-7 42-7s30 2 42 7c30 12 44 42 44 86"/>
          <path d="M100 158c3 9 11 14 20 14s17-5 20-14"/>
          <path d="M58 186c7 3 12 9 14 18M52 202c7 3 12 9 14 18M64 174c6 3 10 8 12 15M182 186c-7 3-12 9-14 18M188 202c-7 3-12 9-14 18M176 174c-6 3-10 8-12 15" stroke-width="1.5"/>
          <path class="f" d="M66 176c-4 20 0 38 14 46 10 6 24 6 36 2"/>
          <path d="M78 228c10 4 24 4 38-2M112 222l4 6M106 224l4 6"/>
        </g>
        <g class="ch-head">
          <path class="k" d="M141 100c11 5 16 17 14 30-1 9-5 17-10 22 2-9 2-17-1-24-2-6-5-10-7-15z"/>
          <ellipse class="tie" cx="142" cy="103" rx="4" ry="5.5" transform="rotate(-25 142 103)"/>
          <path class="f" d="M96 104c0-20 10-33 24-33s24 13 24 33c0 23-11 40-24 40s-24-17-24-40z"/>
          <path class="f" d="M96 110c-6-2-9 3-7 8s6 7 9 5M144 110c6-2 9 3 7 8s-6 7-9 5"/>
          <path class="k" d="M92 118c-9-32 4-56 31-56 27 0 37 24 31 54-1-9-4-15-8-19-3 7-9 10-15 10 3-4 4-8 3-13-7 8-20 12-32 11-3 4-6 8-7 13z"/>
          <path d="M107 112q5 4 10 0M123 112q5 4 10 0" stroke-width="1.8"/>
          <path d="M120 116c-2 6-3 9 0 11" stroke-width="1.6"/>
          <path d="M114 132q6 4 12 0" stroke-width="1.8"/>
          <circle class="b" cx="105" cy="124" r="4.5" stroke="none"/><circle class="b" cx="135" cy="124" r="4.5" stroke="none"/>
        </g>
        <g class="ch-hand">
          <path class="f" d="M114 220c4-8 14-12 26-11 8 1 16 4 20 8 3 3 2 7-2 7l-10-1c4 2 5 5 2 7-10 3-24 2-32-1-4-2-5-6-4-9z"/>
          <path d="M138 212c6 1 12 3 16 6M136 218c6 1 11 2 14 4" stroke-width="1.4"/>
        </g>
      </g>
    </g>`;
  const CHARACTER_CAT = `
<g class="bp-ch bp-cat" fill="none" stroke="currentColor" stroke-width="2">
<g class="ch-body">
<path class="k" stroke="none" d="M22 210L34 182C48 166 68 156 90 150L96 126H144L150 150C172 156 192 166 206 182L218 210V242H22Z"/>
<path class="f" stroke="none" d="M94 126H146C148 150 142 196 137 226L136 242H104L103 226C98 196 92 150 94 126Z"/>
</g>
<g class="ch-head">
<path d="M91 145C98 163 142 163 149 145C142 156 98 156 91 145Z" fill="#E6DECF" stroke="none"/>
<g transform="translate(120 85.5) scale(1.45) translate(-120 -105)">
<g transform="translate(120 108) scale(.97) translate(-120 -105)">
<g transform="translate(120 0) scale(1.28 1) translate(-120 0)">
<path d="M90 100L87 71l24 13z" fill="currentColor"/>
<path d="M150 100l3-29-24 13z" fill="currentColor"/>
<path d="M93.500 90l-1.500-8 7.500 5zM146.500 90l1.500-8-7.500 5z" fill="#E3A9A2" stroke="none" opacity=".55"/>
<path d="M87 112c0-22 14-34 33-34s33 12 33 34c0 19-11.500 34.500-33 34.500S87 131 87 112z" fill="currentColor" stroke="none"/>
<path d="M119 93.500H121C121.500 108 122 116 127 121C132 125 141 125 147 121.500C150 119 152 116 153.200 113C153.400 130 143 148.500 120 148.500C97 148.500 86.600 130 86.800 113C88 116 90 119 93 121.500C99 125 108 125 113 121C118 116 118.500 108 119 93.500z" fill="var(--card)" stroke="none"/>
</g>
        <g class="cat-eyes"><ellipse cx="102" cy="111.300" rx="5.600" ry="5.200" fill="#B79A4C" stroke="none"/>
<ellipse cx="138" cy="111.300" rx="5.600" ry="5.200" fill="#B79A4C" stroke="none"/>
        <ellipse cx="102.500" cy="112" rx="2.500" ry="3.800" fill="currentColor" stroke="none"/>
<ellipse cx="137.500" cy="112" rx="2.500" ry="3.800" fill="currentColor" stroke="none"/>
        <path d="M94.600 108.400C94.600 100 109.400 100 109.400 108.400Q102 106.400 94.600 108.400zM130.600 108.400C130.600 100 145.400 100 145.400 108.400Q138 106.400 130.600 108.400z" fill="currentColor" stroke="none"/>
        <circle cx="100.800" cy="112.500" r="1.100" fill="var(--card)" stroke="none"/>
<circle cx="136.800" cy="112.500" r="1.100" fill="var(--card)" stroke="none"/></g>
        <path class="cat-shut" d="M96 110.500q6 5 12 0M132 110.500q6 5 12 0" stroke="#E6DECF" stroke-width="1.600"/>
        <path d="M115.500 125h9l-4.500 5z" fill="currentColor" stroke-width="1.400"/>
        <path d="M120 130v3M99.500 133.500q10.500 9 20.500-.500 10.500 9.500 20.500 .500" stroke-width="1.600"/>
      </g>
</g>
</g>
<g class="ch-hand">
</g>
</g>`;
  const TOGGLE_RING = `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><path d="M56.74 15.93A29.5 29.5 0 1 1 48.92 7.84" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M40.43 8.28L48.92 7.84L46.44 -0.29" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const HEAD_ICON = {
    girl: `<svg viewBox="66 38 112 112" aria-hidden="true">${CHARACTER}</svg>`,
    cat: `<svg viewBox="53.3 21.9 133.4 133.4" aria-hidden="true">${CHARACTER_CAT.replace(/<g class="ch-body">[\s\S]*?<\/g>/, '').replace('translate(120 85.5) scale(1.45)', 'translate(120 93.2) scale(1.3)')}</svg>`
  };
  const LUNG = 'M108 75 C103 61 96 58 87 65 C64 82 47 109 40 140 C35 160 30 186 34 196 C39 204 55 204 71 198 L94 190 C108 183 114 165 115 146 L115 103 C115 91 111 83 108 75 Z';
  const LUNG_BRANCHES = 'M108 103 C94 115 84 137 74 169 M97 118 C85 114 76 114 64 121 M85 138 C71 136 61 142 52 151 M78 157 C88 162 91 174 90 181 M100 114 C91 103 86 91 76 86 M87 102 C77 100 71 104 66 108 M91 128 C103 136 106 150 106 160 M81 146 C70 153 65 166 63 180 M75 113 L71 119 M62 144 L60 152 M88 169 L84 177';

  const Players = new Set();
  let playerSeq = 0;
  function levelHistory(span) {
    const ts = [], vs = [];
    return {
      push(t, v) {
        ts.push(t); vs.push(v);
        let n = 0;
        while (n < ts.length - 2 && ts[n + 1] < t - span) n++;
        if (n > 8) { ts.splice(0, n); vs.splice(0, n); }
      },
      at(x) {
        const n = ts.length;
        if (!n || x <= ts[0]) return n ? vs[0] : 0;
        for (let i = n - 1; i > 0; i--) {
          if (x >= ts[i - 1]) {
            const a = ts[i - 1], b = ts[i];
            return b === a ? vs[i] : vs[i - 1] + (vs[i] - vs[i - 1]) * (x - a) / (b - a);
          }
        }
        return vs[0];
      }
    };
  }
  function themeRGB(name, fallback) {
    const v = String(getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim();
    const m = /^#([0-9a-f]{6})$/i.exec(v);
    if (!m) return fallback;
    const n = parseInt(m[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  const mixRGB = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const cssRGB = c => 'rgb(' + c.map(Math.round).join(',') + ')';
  const DANDELION_RAYS = [[0.0,7,0.4,2.1,60.9,11.4,142.2,-11.4,203.1,1,179.9,0.63,9.3],[5.7,6,0.42,2.2,58.3,-2.5,136.1,2.5,194.4,0,172.8,0.57,8.6],[9.4,4,0.38,1.6,51.9,2.3,121.1,-2.3,173.1,0,153.5,0.64,7.8],[15.6,10,0.42,2.2,70.6,-6.9,164.8,6.9,235.5,1,208.2,0.56,10.9],[22.1,11,0.35,1.9,75.0,9.7,175.0,-9.7,250.0,0,225.4,0.64,9.8],[27.8,3,0.42,1.5,45.8,-2.8,106.9,2.8,152.7,1,130.8,0.68,8.8],[31.8,7,0.39,1.6,61.1,7.6,142.6,-7.6,203.7,0,183.0,0.56,8.3],[36.9,8,0.38,1.9,64.0,-1.2,149.4,1.2,213.4,1,186.5,0.66,10.7],[42.1,9,0.4,2.4,68.5,-5.6,159.9,5.6,228.5,1,205.7,0.57,9.1],[48.1,8,0.38,2.5,64.4,-4.2,150.4,4.2,214.8,0,194.5,0.64,8.1],[52.6,10,0.38,2.1,73.0,-7.5,170.4,7.5,243.4,1,217.2,0.68,10.5],[57.5,6,0.35,2.1,57.1,7.5,133.3,-7.5,190.5,0,171.9,0.57,7.4],[63.8,8,0.44,2.2,63.7,3.3,148.6,-3.3,212.3,0,186.3,0.62,10.4],[67.3,8,0.44,1.6,64.9,7.3,151.4,-7.3,216.2,1,191.7,0.65,9.8],[75.9,5,0.38,2.2,54.0,7.5,126.1,-7.5,180.1,1,156.0,0.59,9.6],[80.0,6,0.36,1.8,59.6,6.9,139.1,-6.9,198.8,1,175.7,0.63,9.2],[84.3,3,0.43,1.5,47.6,6.4,111.0,-6.4,158.6,0,136.6,0.68,8.8],[90.3,8,0.34,2.0,66.4,-0.1,155.0,0.1,221.4,1,196.7,0.67,9.9],[93.7,2,0.4,2.4,42.8,4.7,99.8,-4.7,142.6,0,120.1,0.7,9.0],[98.9,3,0.38,2.1,47.2,-2.1,110.2,2.1,157.4,1,137.2,0.56,8.1],[105.7,4,0.41,1.9,51.7,-2.4,120.6,2.4,172.3,0,152.6,0.61,7.9],[112.9,4,0.36,1.8,52.7,5.2,122.9,-5.2,175.6,0,155.5,0.65,8.0],[114.6,2,0.42,2.4,45.8,-8.9,107.0,8.9,152.8,1,136.2,0.64,6.7],[123.0,9,0.35,2.3,67.5,-14.8,157.4,14.8,224.8,1,198.4,0.57,10.6],[126.5,2,0.4,2.1,43.5,5.1,101.6,-5.1,145.1,0,123.3,0.66,8.7],[131.9,9,0.36,2.2,68.7,-13.3,160.4,13.3,229.1,1,206.9,0.63,8.9],[139.4,10,0.43,2.1,71.5,-16.9,166.9,16.9,238.5,0,213.2,0.59,10.1],[144.7,3,0.39,2.6,45.6,10.4,106.4,-10.4,152.0,1,129.9,0.62,8.8],[148.0,2,0.35,2.5,44.2,-9.7,103.2,9.7,147.5,0,130.9,0.64,6.6],[152.5,10,0.42,1.6,73.9,-9.0,172.5,9.0,246.5,0,223.9,0.61,9.0],[157.5,5,0.43,2.0,55.8,2.4,130.2,-2.4,186.1,0,167.7,0.6,7.3],[164.4,7,0.39,1.8,61.7,14.7,144.0,-14.7,205.7,0,185.0,0.61,8.3],[168.0,4,0.34,2.3,50.1,-10.9,117.0,10.9,167.1,1,146.0,0.58,8.4],[174.5,9,0.4,1.9,69.0,6.5,161.0,-6.5,230.0,0,204.8,0.69,10.1],[179.4,9,0.35,2.3,67.2,0.8,156.9,-0.8,224.1,1,203.3,0.69,8.3],[186.8,2,0.38,2.1,45.3,5.1,105.8,-5.1,151.1,0,128.9,0.69,8.9],[190.4,4,0.41,1.6,49.9,5.4,116.4,-5.4,166.3,0,147.7,0.57,7.4],[195.6,9,0.43,1.6,68.3,8.8,159.4,-8.8,227.8,1,204.1,0.58,9.5],[199.4,11,0.41,1.9,74.0,-8.2,172.8,8.2,246.8,0,222.9,0.66,9.6],[206.9,11,0.42,1.9,74.7,1.9,174.2,-1.9,248.9,1,222.5,0.68,10.6],[210.3,7,0.41,1.7,61.6,0.9,143.8,-0.9,205.4,0,183.3,0.59,8.8],[216.3,2,0.38,2.1,43.6,-9.3,101.7,9.3,145.3,0,123.5,0.58,8.7],[220.7,1,0.43,2.5,41.9,-1.8,97.8,1.8,139.6,1,121.9,0.6,7.1],[228.1,0,0.4,2.3,38.2,6.0,89.1,-6.0,127.3,0,110.4,0.69,6.8],[233.4,3,0.35,2.4,47.5,-7.2,110.8,7.2,158.2,1,141.9,0.57,6.5],[236.6,10,0.34,1.5,70.5,-4.9,164.4,4.9,234.9,1,208.2,0.67,10.7],[243.4,0,0.34,2.1,38.3,-2.5,89.4,2.5,127.7,1,113.2,0.68,5.8],[250.3,4,0.35,1.5,50.7,-9.3,118.3,9.3,169.0,0,150.0,0.66,7.6],[255.1,5,0.39,2.2,56.0,-5.6,130.7,5.6,186.7,0,162.7,0.65,9.6],[259.0,8,0.38,2.6,66.7,-2.8,155.5,2.8,222.2,1,198.7,0.65,9.4],[263.1,8,0.4,2.4,64.8,-9.6,151.1,9.6,215.9,0,195.4,0.58,8.2],[271.7,6,0.36,2.5,57.1,-14.8,133.2,14.8,190.3,1,169.9,0.63,8.2],[276.6,10,0.43,2.1,72.4,-3.9,168.9,3.9,241.2,1,218.6,0.6,9.1],[279.1,1,0.35,2.2,40.1,-4.3,93.5,4.3,133.5,0,117.1,0.59,6.6],[286.0,8,0.43,2.0,63.9,-10.5,149.1,10.5,213.1,1,188.0,0.65,10.0],[290.5,3,0.37,2.2,46.7,-8.4,108.9,8.4,155.6,1,135.2,0.59,8.2],[295.5,0,0.35,2.1,38.9,-3.7,90.9,3.7,129.8,1,114.9,0.7,6.0],[302.6,9,0.41,2.5,67.2,-2.9,156.7,2.9,223.9,1,201.6,0.66,8.9],[305.8,4,0.37,2.5,50.1,-11.5,116.8,11.5,166.8,0,143.5,0.59,9.3],[310.5,3,0.34,2.3,46.4,4.4,108.3,-4.4,154.7,0,135.4,0.63,7.7],[316.6,10,0.41,1.9,73.1,-14.9,170.5,14.9,243.6,1,214.4,0.63,11.7],[324.1,11,0.37,2.5,74.4,-4.3,173.6,4.3,248.1,0,225.6,0.62,9.0],[326.9,8,0.38,2.0,64.6,13.8,150.7,-13.8,215.3,0,191.5,0.57,9.5],[332.6,8,0.37,1.6,63.2,-7.6,147.4,7.6,210.6,1,185.4,0.68,10.1],[340.3,4,0.38,1.9,52.4,-2.8,122.2,2.8,174.5,0,154.5,0.57,8.0],[343.5,4,0.36,2.1,49.5,-12.9,115.6,12.9,165.1,1,141.7,0.55,9.4],[350.6,8,0.42,1.6,66.6,-17.6,155.4,17.6,222.0,1,200.9,0.56,8.4],[352.9,10,0.42,2.2,73.2,5.7,170.9,-5.7,244.1,0,215.7,0.59,11.4]];
  const SPIRAL = (() => {
    const pts = [], len = [0];
    for (let i = 0; i <= 216; i++) {
      const th = 18.51 * i / 216, r = 2.4 + 6.89 * th, a = th - 1.236;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
      if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    return { pts, len, d: 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') };
  })();
  const WAVE_D = 'M0 15Q70 0 140 15T280 15T420 15T560 15V30H0Z';
  const BREATH_VIEWS = {
    dandelion(host, id) {
      const hist = levelHistory(1.4), lv = new Array(12).fill(0);
      host.innerHTML = `<g transform="translate(120 120) scale(.4)"><defs><path id="bpdl${id}" d="M0 0C1 0 1.4-1 2.5-1A1 1 0 0 1 2.5 1C1.4 1 1 0 0 0Z"/></defs><g class="dn-spin">${DANDELION_RAYS.map(r =>
        `<g transform="rotate(${r[0]})"><path class="dn-stem" d="M0 0C${r[4]} ${r[5]} ${r[6]} ${r[7]} ${r[8]} 0"/><g class="dn-tip${r[9] ? ' b' : ''}"><use href="#bpdl${id}" transform="scale(${r[12]})"/></g></g>`).join('')}</g><circle class="dn-hub" r="15"/></g>`;
      const spin = $('.dn-spin', host), hub = $('.dn-hub', host), stems = $$('.dn-stem', host), tips = $$('.dn-tip', host);
      return {
        fps: 30,
        draw(level, now, elapsed) {
          hist.push(now, level);
          for (let b = 0; b < 12; b++) lv[b] = hist.at(now - b * .1);
          spin.setAttribute('transform', 'rotate(' + (elapsed * 2.4 % 360).toFixed(2) + ')');
          for (let i = 0; i < DANDELION_RAYS.length; i++) {
            const r = DANDELION_RAYS[i], p = lv[r[1]], k = r[2] + (1 - r[2]) * p;
            stems[i].setAttribute('transform', 'scale(' + k.toFixed(3) + ')');
            stems[i].setAttribute('stroke-width', (r[3] / k).toFixed(2));
            tips[i].setAttribute('transform', 'translate(' + (r[10] * k).toFixed(1) + ' 0) scale(' + (r[11] + (1 - r[11]) * p).toFixed(3) + ')');
          }
          hub.setAttribute('r', (15 * (.8 + .45 * level)).toFixed(2));
        }
      };
    },
    spiral(host, id) {
      host.innerHTML = `<g transform="translate(120 120) scale(.8)"><defs><linearGradient id="bpsg${id}" gradientUnits="userSpaceOnUse" x1="-130" y1="0" x2="130" y2="0"><stop class="sp-a" offset="0"/><stop class="sp-b" offset="1"/></linearGradient></defs><g class="sp-rot"><path class="sp-track" d="${SPIRAL.d}"/><path class="sp-draw" pathLength="100" stroke-dasharray="100" stroke="url(#bpsg${id})" d="${SPIRAL.d}"/><circle class="sp-dot" r="8"/></g><circle class="sp-core" r="6"/></g>`;
      const rot = $('.sp-rot', host), draw = $('.sp-draw', host), dot = $('.sp-dot', host), core = $('.sp-core', host);
      const total = SPIRAL.len[SPIRAL.len.length - 1];
      return {
        draw(level) {
          const at = level * total;
          let lo = 0, hi = SPIRAL.len.length - 1;
          while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (SPIRAL.len[mid] <= at) lo = mid; else hi = mid; }
          const seg = SPIRAL.len[hi] - SPIRAL.len[lo] || 1, k = clamp01((at - SPIRAL.len[lo]) / seg);
          const x = SPIRAL.pts[lo][0] + (SPIRAL.pts[hi][0] - SPIRAL.pts[lo][0]) * k, y = SPIRAL.pts[lo][1] + (SPIRAL.pts[hi][1] - SPIRAL.pts[lo][1]) * k;
          rot.setAttribute('transform', 'rotate(' + (-45 * (1 - level)).toFixed(2) + ')');
          draw.setAttribute('stroke-dashoffset', (100 * (1 - level)).toFixed(2));
          dot.setAttribute('cx', x.toFixed(2));
          dot.setAttribute('cy', y.toFixed(2));
          core.setAttribute('r', (6 * (.8 + .7 * level)).toFixed(2));
        }
      };
    },
    bubble(host) {
      host.innerHTML = '<div class="bb-wrap"><div class="bb-main"><div class="bb-body"></div><div class="bb-film"></div></div><div class="bb-h1"></div><div class="bb-h2"></div></div>';
      const wrap = $('.bb-wrap', host);
      return { draw(level) { wrap.style.transform = 'scale(' + (.5 + .5 * level).toFixed(4) + ')'; } };
    },
    rings(host) {
      const R = [144, 116, 88, 60, 32], SO = [.2, .28, .38, .5, .65], FO = [.03, .04, .06, .08, .11];
      const hist = levelHistory(.8);
      host.innerHTML = `<g transform="translate(120 120) scale(.8)">${R.map((r, i) => `<circle class="rg" r="${r}" stroke-opacity="${SO[i]}" fill-opacity="${FO[i]}"/>`).join('')}<circle class="rg-halo" r="16"/><circle class="rg-dot" r="8"/></g>`;
      const rings = $$('.rg', host), halo = $('.rg-halo', host), dot = $('.rg-dot', host);
      return {
        draw(level, now) {
          hist.push(now, level);
          for (let i = 0; i < R.length; i++) {
            const p = hist.at(now - .12 * i), s = .5 + .5 * p;
            rings[i].setAttribute('r', (R[i] * s).toFixed(2));
            rings[i].setAttribute('stroke-width', (2 * s).toFixed(2));
            rings[i].setAttribute('opacity', (.55 + .45 * p).toFixed(3));
          }
          const d = 8 * (.8 + .7 * level);
          dot.setAttribute('r', d.toFixed(2));
          halo.setAttribute('r', (d * 2.3).toFixed(2));
        }
      };
    },
    water(host, id) {
      host.innerHTML = `<g transform="translate(120 120) scale(.8)"><defs><clipPath id="bpwc${id}"><circle r="138.5"/></clipPath></defs><circle class="wt-glass" r="140"/><g clip-path="url(#bpwc${id})"><g class="wt-lay wt-b" opacity=".38"><path class="wt-w" transform="translate(0 -28)" d="${WAVE_D}"/><rect class="wt-r" x="0" y="0" width="560" height="280"/></g><g class="wt-lay wt-f" opacity=".88"><path class="wt-w" transform="translate(0 -28)" d="${WAVE_D}"/><rect class="wt-r" x="0" y="0" width="560" height="280"/></g></g><circle class="wt-rim" r="140"/></g>`;
      const back = $('.wt-b', host), front = $('.wt-f', host);
      return {
        draw(level, now) {
          const yb = -140 + 280 * (.74 - .58 * level), yf = -140 + 280 * (.78 - .56 * level);
          back.setAttribute('transform', 'translate(' + (-140 - 280 + (now / 7 % 1) * 280).toFixed(1) + ' ' + yb.toFixed(1) + ')');
          front.setAttribute('transform', 'translate(' + (-140 - (now / 5 % 1) * 280).toFixed(1) + ' ' + yf.toFixed(1) + ')');
        }
      };
    },
    rosette(host) {
      host.innerHTML = '<g transform="translate(120 120) scale(.8)"><g class="rs-g">' + [0, 1, 2, 3, 4, 5].map(() => '<circle class="rs-c" r="52"/>').join('') + '</g></g>';
      const g = $('.rs-g', host), cs = $$('.rs-c', host);
      return {
        draw(level) {
          g.setAttribute('transform', 'rotate(' + (-15 + 30 * level).toFixed(2) + ')');
          const s = .8 + .2 * level, d = 65 * level;
          for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3;
            cs[i].setAttribute('cx', (d * Math.sin(a)).toFixed(2));
            cs[i].setAttribute('cy', (-d * Math.cos(a)).toFixed(2));
            cs[i].setAttribute('r', (65 * s).toFixed(2));
          }
        }
      };
    },
    particles(cv) {
      const ctx = cv.getContext && cv.getContext('2d');
      if (!ctx) return null;
      const TAU = Math.PI * 2, GOLD = Math.PI * (3 - Math.sqrt(5)), N = 240, R = 142.5, hist = levelHistory(1);
      const groups = Array.from({ length: 8 }, () => []);
      for (let i = 0; i < N; i++) {
        const u = Math.sqrt((i + .5) / N);
        groups[Math.min(7, Math.floor(u * 8))].push({ u, a: i * GOLD, lag: Math.round(u * 15) });
      }
      const lv = new Array(16).fill(0);
      let size = 0, colors = [], frames = 0;
      const paint = () => {
        const ultra = themeRGB('--ultra', [43, 68, 214]), ink = themeRGB('--ink', [27, 27, 27]), paper = themeRGB('--paper', [241, 238, 232]);
        colors = groups.map((_, i) => { const t = i / 7; return cssRGB(t < .55 ? mixRGB(mixRGB(ultra, ink, .4), ultra, t / .55) : mixRGB(ultra, paper, (t - .55) / .45 * .55)); });
      };
      const fit = () => {
        const w = cv.clientWidth || 300, px = Math.round(w * Math.min(window.devicePixelRatio || 1, 2));
        if (px !== size) { size = cv.width = cv.height = px; }
      };
      fit(); paint();
      const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
      if (ro) ro.observe(cv);
      return {
        fps: 30,
        draw(level, now, elapsed) {
          if (!size) return;
          if (++frames % 90 === 0) paint();
          hist.push(now, level);
          for (let b = 0; b < 16; b++) lv[b] = hist.at(now - b / 15 * .8);
          const sc = size / 300;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, size, size);
          ctx.setTransform(sc, 0, 0, sc, size / 2, size / 2);
          const spin = elapsed * .05;
          for (let g = 0; g < groups.length; g++) {
            ctx.beginPath();
            for (const d of groups[g]) {
              const p = lv[d.lag], r = R * d.u * (.46 + .54 * p), a = d.a + .3 * p + spin;
              const rad = R * (.01 + .016 * d.u) * (.85 + .3 * p), x = Math.cos(a) * r, y = Math.sin(a) * r;
              ctx.moveTo(x + rad, y);
              ctx.arc(x, y, rad, 0, TAU);
            }
            ctx.fillStyle = colors[g];
            ctx.fill();
          }
        },
        destroy() { if (ro) ro.disconnect(); }
      };
    }
  };

  function breathCycles(key) {
    const b = BREATH[key], total = b.seq.reduce((sum, x) => sum + x[1], 0);
    return b.cycles || Math.max(1, Math.round(b.min * 60 / total));
  }
  const breathSeconds = key => breathCycles(key) * BREATH[key].seq.reduce((sum, x) => sum + x[1], 0);
  function BreathPlayer(host, { pattern = 'long', hero = false, duration = 0, onDone = null } = {}) {
    const id = ++playerSeq;
    host.innerHTML = `
      <div class="bp">
        <div class="bp-stage">
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <defs><clipPath id="bpc${id}"><circle cx="120" cy="120" r="111"/></clipPath></defs>
            <g data-v="circle">
              <circle class="bp-disc" cx="120" cy="120" r="70"/>
              <circle class="bp-guide" cx="120" cy="120" r="112"/>
              <g clip-path="url(#bpc${id})" data-char-host></g>
            </g>
            <g data-v="wave" hidden>
              <path class="bp-wave-base" d="M14 196H226"/>
              <path class="bp-wave-path" d=""/>
              <circle class="bp-wave-dot" r="9" cx="14" cy="196"/>
            </g>
            <g data-v="dandelion" hidden></g>
            <g data-v="spiral" hidden></g>
            <g data-v="rings" hidden></g>
            <g data-v="water" hidden></g>
            <g data-v="rosette" hidden></g>
            <g data-v="lungs" hidden>
              <g class="bp-lungs">
                ${[0, 1].map(side => `<g${side ? ' transform="translate(240 0) scale(-1 1)"' : ''}>
                  <g class="bp-lung">
                    <defs><clipPath id="bpf${id}-${side}"><rect class="bp-lung-fill-level" x="20" y="58" width="200" height="0"/></clipPath></defs>
                    <path class="bp-lung-bg" d="${LUNG}"/>
                    <path class="bp-lung-branches" d="${LUNG_BRANCHES}"/>
                    <g clip-path="url(#bpf${id}-${side})">
                      <path class="bp-lung-fill" d="${LUNG}"/>
                      <path class="bp-lung-in" d="${LUNG_BRANCHES}"/>
                    </g>
                    <path class="bp-lung-line" d="${LUNG}"/>
                  </g>
                </g>`).join('')}
              </g>
              <path class="bp-airway" d="M115 28 L125 28 L125 82 C125 89 131 94 138 99 L133 109 C126 105 123 102 120 98 C117 102 114 105 107 109 L102 99 C109 94 115 89 115 82 Z"/>
            </g>
          </svg>
          <div class="bp-bubble" data-v="bubble" hidden></div>
          <canvas class="bp-canvas" data-v="particles" hidden></canvas>
          <button class="ch-switch" type="button" data-char aria-label="Показать кота">${TOGGLE_RING}<span class="ch-ico"></span></button>
        </div>
        <div class="bp-text"><span class="bp-phase" aria-live="polite"></span><span class="bp-count" aria-hidden="true"></span><span class="bp-hint"></span></div>
        <div class="bp-controls">
          <span class="bp-cnt" data-cycles aria-hidden="true"></span>
          <button class="icon-btn tog" type="button" data-snd aria-pressed="false" aria-label="Включить звук">${ICON.sound}</button>
          <button class="icon-btn big" type="button" data-play aria-label="Пауза">${ICON.pause}</button>
          <button class="icon-btn" type="button" data-set aria-haspopup="dialog" aria-label="Настройки дыхания">${ICON.sliders}</button>
          <span class="bp-cnt r" data-time aria-hidden="true"></span>
        </div>
        <div class="bp-phases" aria-hidden="true"></div>
        ${onDone ? '<button class="link-btn" type="button" data-finish>Завершить</button>' : ''}
      </div>`;
    const el = $('.bp', host);
    const disc = $('.bp-disc', el), wavePath = $('.bp-wave-path', el), waveDot = $('.bp-wave-dot', el);
    const lungFills = $$('.bp-lung-fill-level', el), lungs = $$('.bp-lung', el);
    let view = null, viewKind = '', lastDraw = -1, idle = false;
    const chHost = $('[data-char-host]', el), chSwitch = $('[data-char]', el), chIco = $('.ch-ico', el);
    let chBody = null, chHand = null, chHead = null, chKind = '', eyeTimer = null;
    function applyChar() {
      const kind = Settings.char;
      if (chKind !== kind) {
        clearTimeout(eyeTimer);
        chKind = kind;
        chHost.innerHTML = kind === 'cat' ? CHARACTER_CAT : CHARACTER;
        chBody = $('.ch-body', chHost); chHand = $('.ch-hand', chHost); chHead = $('.ch-head', chHost);
        if (kind === 'cat') { const cat = $('.bp-cat', chHost); eyeTimer = setTimeout(() => cat.classList.add('sleepy'), 1300); }
        chIco.innerHTML = HEAD_ICON[kind === 'cat' ? 'girl' : 'cat'];
        chIco.dataset.k = kind === 'cat' ? 'girl' : 'cat';
        chSwitch.setAttribute('aria-label', kind === 'cat' ? 'Показать человека' : 'Показать кота');
        render(st.level, 0);
      }
      chSwitch.hidden = Settings.viz !== 'circle';
    }
    chSwitch.addEventListener('click', () => Settings.set('char', Settings.char === 'cat' ? 'girl' : 'cat'));
    const phaseEl = $('.bp-phase', el), countEl = $('.bp-count', el), hintEl = $('.bp-hint', el);
    const playBtn = $('[data-play]', el), sndBtn = $('[data-snd]', el), cyclesEl = $('[data-cycles]', el), timeEl = $('[data-time]', el), phasesEl = $('.bp-phases', el);
    const st = { key: pattern, seq: null, total: 0, t: 0, lead: 2.4, lastIdx: -1, level: 0, running: true, visible: true, elapsed: 0, spin: 0, cycles: 1, limit: 0, done: false, sound: hero ? false : Snd.on, amb: null };
    let shownCycles = '', shownTime = '', shownFill = [];
    const W = { x0: 14, x1: 226, top: 50, bot: 196 };

    function setPattern(key) {
      st.key = key; st.seq = BREATH[key].seq; st.total = st.seq.reduce((s, x) => s + x[1], 0);
      st.t = 0; st.lead = 2.4; st.lastIdx = -1; st.elapsed = 0;
      st.cycles = duration ? Math.max(1, Math.round(duration / st.total)) : breathCycles(key);
      st.limit = st.cycles * st.total;
      phasesEl.innerHTML = st.seq.map(x => `<span style="flex:${x[1]}"><b></b></span>`).join('');
      shownFill = []; shownCycles = ''; shownTime = '';
      let d = '';
      for (let i = 0; i <= 96; i++) {
        const tau = st.total * i / 96, { level } = phaseAt(st.seq, st.total, tau);
        d += (i ? 'L' : 'M') + (W.x0 + (W.x1 - W.x0) * i / 96).toFixed(1) + ' ' + (W.bot - (W.bot - W.top) * level).toFixed(1);
      }
      wavePath.setAttribute('d', d);
      setLabel(phaseEl, BREATH[key].start); setLabel(hintEl, ''); countEl.textContent = '';
      paintMeta();
      render(st.level, 0);
      if (st.done) { st.done = false; if (!st.running) setRunning(true); }
    }
    function paintMeta() {
      const cycles = Math.min(st.cycles, Math.floor(st.elapsed / st.total) + 1) + '/' + st.cycles;
      if (cycles !== shownCycles) { shownCycles = cycles; cyclesEl.textContent = cycles; }
      const time = fmtTime(st.limit - st.elapsed);
      if (time !== shownTime) { shownTime = time; timeEl.textContent = time; }
      const within = st.done ? st.total : st.t % st.total;
      let start = 0;
      phasesEl.childNodes.forEach((seg, i) => {
        const d = st.seq[i][1], fill = clamp01((within - start) / d).toFixed(3);
        start += d;
        if (shownFill[i] !== fill) { shownFill[i] = fill; seg.firstChild.style.transform = `scaleX(${fill})`; }
      });
    }
    function mountView() {
      if (viewKind === Settings.viz) return;
      if (view && view.destroy) view.destroy();
      const old = viewKind && BREATH_VIEWS[viewKind] && $(`[data-v="${viewKind}"]`, el);
      if (old) old.replaceChildren();
      viewKind = Settings.viz; lastDraw = -1;
      const host = $(`[data-v="${viewKind}"]`, el);
      view = BREATH_VIEWS[viewKind] && host ? BREATH_VIEWS[viewKind](host, id) : null;
    }
    function sync() {
      applyChar();
      $$('[data-v]', el).forEach(g => g.toggleAttribute('hidden', g.getAttribute('data-v') !== Settings.viz));
      mountView();
      if (st.amb) { st.amb.stop(); st.amb = null; }
      if (st.sound && st.running) {
        if (AudioKit.ensure()) st.amb = (AudioKit[Settings.snd] || AudioKit.birds)();
      }
      sndBtn.setAttribute('aria-pressed', String(st.sound));
      sndBtn.setAttribute('aria-label', st.sound ? 'Выключить звук' : 'Включить звук');
    }
    function setRunning(run) {
      st.running = run;
      playBtn.innerHTML = run ? ICON.pause : ICON.play;
      playBtn.setAttribute('aria-label', run ? 'Пауза' : 'Продолжить');
      if (run && st.done) { st.done = false; st.t = 0; st.elapsed = 0; st.lead = 2.4; shownFill = []; }
      if (!run) { setLabel(phaseEl, 'Пауза'); setLabel(hintEl, 'нажми, когда захочется продолжить'); countEl.textContent = ''; }
      else { st.lastIdx = -1; }
      sync();
    }
    function setSound(on) {
      st.sound = on;
      Snd.set(on);
      if (on && !AudioKit.ensure()) { st.sound = false; toast('Звук недоступен в этом браузере.'); }
      sync();
    }
    playBtn.addEventListener('click', () => setRunning(!st.running));
    sndBtn.addEventListener('click', () => setSound(!st.sound));
    $('[data-set]', el).addEventListener('click', () => openBreathSettings({ key: st.key, set: hero ? k => { setPattern(k); } : null }));
    const fin = $('[data-finish]', el);
    if (fin) fin.addEventListener('click', () => onDone && onDone());

    function render(level, now) {
      if (view) {
        if (view.fps && lastDraw >= 0 && now - lastDraw < 1 / view.fps - .004) return;
        lastDraw = now;
        view.draw(level, now, st.spin);
        return;
      }
      if (Settings.viz === 'circle') {
        disc.setAttribute('r', (66 + level * 45).toFixed(1));
        if (chBody) {
          if (chKind === 'cat') {
            chBody.setAttribute('transform', `translate(120 242) scale(${(1 + .10 * level).toFixed(4)} ${(1 + .13 * level).toFixed(4)}) translate(-120 -242)`);
            chHead.setAttribute('transform', 'translate(0 2)');
          } else {
            chBody.setAttribute('transform', `translate(0 ${(-4 * level).toFixed(2)})`);
            chHand.setAttribute('transform', `translate(${(1.5 * level).toFixed(2)} ${(-9 * level).toFixed(2)})`);
            chHead.setAttribute('transform', `translate(0 ${(4 - 3 * level).toFixed(2)})`);
          }
        }
      } else if (Settings.viz === 'wave') {
        const cyc = st.total ? ((st.t % st.total) / st.total) : 0;
        waveDot.setAttribute('cx', (W.x0 + (W.x1 - W.x0) * cyc).toFixed(1));
        waveDot.setAttribute('cy', (W.bot - (W.bot - W.top) * level).toFixed(1));
      } else if (Settings.viz === 'lungs') {
        lungFills.forEach(fill => fill.setAttribute('height', (146 * level).toFixed(2)));
        const sx = 1 + level * .22, sy = 1 + level * .10;
        lungs.forEach(lung => lung.setAttribute('transform', `translate(112 105) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(-112 -105)`));
      }
    }

    setPattern(pattern);
    sync();
    render(.3, 0);

    const player = { el, sync, setRunning, setPattern, get running() { return st.running; }, stop: null };
    Players.add(player);
    const stop = loop((dt, now) => {
      const paused = !st.running || !st.visible || (hero && ui.sheetOpen);
      if (!paused) {
        if (st.lead > 0) {
          st.lead -= dt;
          st.level += (0 - st.level) * Math.min(1, dt * 1.6);
          if (st.lead <= 0) st.lastIdx = -1;
        } else {
          st.t += dt; st.elapsed += dt; st.spin += dt;
          const { idx, ph, level, remain } = phaseAt(st.seq, st.total, st.t);
          st.level = level;
          if (idx !== st.lastIdx) {
            st.lastIdx = idx;
            setLabel(phaseEl, PHASE_LABEL[ph]);
            setLabel(hintEl, BREATH[st.key].hint[ph] || '');
            vib(ph === 'out' ? 22 : 38);
            if (st.sound && !hero) AudioKit.tone({ in: 392, in2: 440, hold: 330, out: 293.66, rest: 330 }[ph] || 330);
          }
          const c = String(Math.max(1, Math.ceil(remain)));
          if (countEl.textContent !== c) countEl.textContent = c;
        }
        if (st.elapsed >= st.limit) {
          if (onDone) { onDone(); return; }
          if (!st.done) { st.done = true; setRunning(false); }
        }
      } else if (!st.running) {
        st.level += (.3 - st.level) * Math.min(1, dt * 1.2);
      }
      if (st.amb) st.amb.setBreath(st.level);
      const away = !st.visible || (hero && ui.sheetOpen), still = away || !st.running;
      if (idle !== still) { idle = still; el.classList.toggle('idle', idle); }
      if (!away) { paintMeta(); render(st.level, now); }
    });
    let io = null;
    if (hero && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(es => es.forEach(e => { st.visible = e.isIntersecting; }), { threshold: .15 });
      io.observe(el);
    }
    player.stop = () => { if (view && view.destroy) view.destroy(); clearTimeout(eyeTimer); stop(); if (io) io.disconnect(); if (st.amb) { st.amb.stop(); st.amb = null; } Players.delete(player); };
    player.globalSound = on => { st.sound = on; sync(); };
    player.pauseSound = () => { if (st.sound) { st.sound = false; sync(); } };
    return player;
  }

  const SND_ICON = {
    birds: ['Птицы', '<path d="M2 15c2.8-6 7-6 10-2 3-4 7.2-4 10 2"/>'],
    relax: ['Релакс', '<path d="M2 9c2-3 4-3 6 0s4 3 6 0 4-3 6 0M2 15c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>'],
    rain: ['Дождь', '<path d="M8 4c-2 4-3.4 6-3.4 7.6a3.4 3.4 0 0 0 6.8 0C11.4 10 10 8 8 4zM16.5 10.5c-1.8 3.4-3 5.2-3 6.6a3 3 0 0 0 6 0c0-1.4-1.2-3.2-3-6.6z"/>'],
    forest: ['Лес', '<path d="M8 3l-5 9h3l-3 6h10l-3-6h3zM8 18v3M18 8l-3 6h2l-2 4h6l-2-4h2zM18 18v3"/>'],
    breath: ['Дыхание', '<path d="M3 9h10a3 3 0 1 0-3-3M3 14h14a3 3 0 1 1-3 3M3 19h6"/>']
  };
  function openBreathSettings(rhythm) {
    const VIZ = {
      circle: ['Круг', '<circle cx="12" cy="12" r="9" stroke-dasharray="1.6 2.6"/><circle cx="12" cy="12" r="5" fill="currentColor"/>'],
      dandelion: ['Одуванчик', '<path d="M11.7 9.4Q11.9 7.2 11.3 5.1"/><circle cx="11.1" cy="3.8" r="1.00" fill="currentColor" stroke="none"/><path d="M13.2 9.7Q13.6 8.4 14.4 7.4"/><circle cx="15.0" cy="6.4" r="0.85" fill="currentColor" stroke="none"/><path d="M14.3 10.7Q16.4 10.2 17.9 8.7"/><circle cx="19.1" cy="8.1" r="1.00" fill="currentColor" stroke="none"/><path d="M14.6 12.2Q15.8 11.9 17.0 12.4"/><circle cx="18.1" cy="12.5" r="0.85" fill="currentColor" stroke="none"/><path d="M14.0 13.6Q15.4 15.3 17.4 16.3"/><circle cx="18.4" cy="17.2" r="1.00" fill="currentColor" stroke="none"/><path d="M12.8 14.5Q13.6 15.6 13.7 16.9"/><circle cx="14.1" cy="18.0" r="0.85" fill="currentColor" stroke="none"/><path d="M11.4 14.5Q10.5 16.5 10.5 18.6"/><circle cx="10.2" cy="19.9" r="1.00" fill="currentColor" stroke="none"/><path d="M10.1 13.8Q9.5 14.9 8.3 15.4"/><circle cx="7.5" cy="16.2" r="0.85" fill="currentColor" stroke="none"/><path d="M9.4 12.5Q7.3 12.4 5.2 13.2"/><circle cx="3.9" cy="13.4" r="1.00" fill="currentColor" stroke="none"/><path d="M9.6 11.0Q8.3 10.8 7.2 10.0"/><circle cx="6.2" cy="9.5" r="0.85" fill="currentColor" stroke="none"/><path d="M10.5 9.8Q9.8 7.8 8.2 6.4"/><circle cx="7.5" cy="5.3" r="1.00" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/>'],
      spiral: ['Спираль', '<path d="M12.1 11.8 L12.2 11.7 L12.4 11.7 L12.5 11.7 L12.7 11.8 L12.9 11.9 L13.0 12.1 L13.1 12.4 L13.1 12.7 L13.0 13.0 L12.8 13.3 L12.5 13.6 L12.2 13.8 L11.8 13.9 L11.4 13.9 L10.9 13.9 L10.4 13.7 L10.0 13.4 L9.6 12.9 L9.4 12.4 L9.2 11.8 L9.2 11.2 L9.3 10.5 L9.6 9.9 L10.0 9.3 L10.6 8.9 L11.3 8.5 L12.1 8.3 L12.9 8.3 L13.7 8.5 L14.6 8.8 L15.3 9.4 L15.9 10.1 L16.3 11.0 L16.6 11.9 L16.6 12.9 L16.4 14.0 L16.0 15.0 L15.3 15.9 L14.5 16.6 L13.5 17.2 L12.3 17.5 L11.1 17.5 L9.9 17.3 L8.7 16.9 L7.6 16.1 L6.7 15.1 L6.1 14.0 L5.6 12.6 L5.5 11.2 L5.7 9.8 L6.3 8.4 L7.1 7.2 L8.2 6.1 L9.5 5.3 L11.0 4.8 L12.6 4.6 L14.2 4.8 L15.8 5.3 L17.2 6.2 L18.5 7.4 L19.4 8.9 L20.0 10.5 L20.3 12.3 L20.2 14.2 L19.6 15.9 L18.7 17.6 L17.4 19.0 L15.8 20.1 L14.0 20.9 L12.0 21.2"/>'],
      bubble: ['Пузырь', '<circle cx="12" cy="12" r="9"/><path d="M7.5 11a4.7 4.7 0 0 1 3.3-3.8"/>'],
      rings: ['Кольца', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'],
      water: ['Вода', '<circle cx="12" cy="12" r="9"/><path d="M5 13.2c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 5 0"/>'],
      rosette: ['Розетка', '<circle cx="16.5" cy="12" r="4.5"/><circle cx="14.250" cy="15.9" r="4.5"/><circle cx="9.750" cy="15.9" r="4.5"/><circle cx="7.5" cy="12" r="4.5"/><circle cx="9.750" cy="8.1" r="4.5"/><circle cx="14.250" cy="8.1" r="4.5"/>'],
      particles: ['Частицы', '<circle cx="13.8" cy="12.0" r="0.7" fill="currentColor" stroke="none"/><circle cx="9.8" cy="14.1" r="0.9" fill="currentColor" stroke="none"/><circle cx="12.3" cy="8.1" r="1.0" fill="currentColor" stroke="none"/><circle cx="14.8" cy="15.7" r="1.0" fill="currentColor" stroke="none"/><circle cx="6.8" cy="11.1" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.9" cy="8.9" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.4" cy="18.1" r="1.2" fill="currentColor" stroke="none"/><circle cx="8.9" cy="6.0" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.8" cy="14.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="4.9" cy="14.9" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.4" cy="4.7" r="1.4" fill="currentColor" stroke="none"/><circle cx="14.5" cy="20.0" r="1.4" fill="currentColor" stroke="none"/><circle cx="4.4" cy="7.6" r="1.4" fill="currentColor" stroke="none"/><circle cx="20.9" cy="10.0" r="1.5" fill="currentColor" stroke="none"/>'],
      wave: ['Волна', '<path d="M2 17c3 0 4-10 7-10s4 10 7 10 3-5 6-5"/>'],
      lungs: ['Лёгкие', '<path d="M11 6C8 5 4 9 4 15c0 4 2 5 4 5 2-1 3-2 3-5zM13 6c3-1 7 3 7 9 0 4-2 5-4 5-2-1-3-2-3-5z"/><path d="M12 2v7"/>']
    };
    openPop('Настройки дыхания', `
      ${rhythm.set ? `<div class="pop-block"><span class="pop-label">Что нужно сейчас</span><div class="rhythms">${BREATH_GOALS.map(([k, n]) =>
        `<button class="rhythm" type="button" data-r="${k}" aria-pressed="${k === rhythm.key}"><b>${esc(n)}</b><span>${BREATH[k].count.replaceAll('-', '–')}<em class="rh-time"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${fmtTime(breathSeconds(k))}</em></span></button>`).join('')}</div>
        <p class="pop-note">Дыши мягко, без усилия. От задержек и глубокого вдоха может закружиться голова. При болезнях сердца или лёгких, во время беременности лучше «Успокоиться».</p></div>` : ''}
      <div class="pop-block"><span class="pop-label">Как показывать</span><div class="vizes snds vz">${Object.entries(VIZ).map(([k, [n, ic]]) =>
        `<button class="viz" type="button" data-z="${k}" aria-pressed="${k === Settings.viz}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${n}</button>`).join('')}</div></div>
      <div class="pop-block"><span class="pop-label">Звук</span><div class="vizes snds">${Object.entries(SND_ICON).map(([k, [n, ic]]) =>
        `<button class="viz" type="button" data-s="${k}" aria-pressed="${k === Settings.snd}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${n}</button>`).join('')}</div>
        <p class="pop-note">Звук включается кнопкой с динамиком под визуализацией.</p></div>
      ${canVibrate ? `<div class="pop-block"><label class="switch"><input type="checkbox" data-vib ${Settings.vib ? 'checked' : ''}><span class="track" aria-hidden="true"></span>
        <span>Вибрация при смене фаз<small>Можно закрыть глаза</small></span></label></div>` : ''}`,
      p => {
        $$('[data-r]', p).forEach(b => b.addEventListener('click', () => {
          $$('[data-r]', p).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          rhythm.set(b.dataset.r); rhythm.key = b.dataset.r;
        }));
        $$('[data-z]', p).forEach(b => b.addEventListener('click', () => {
          $$('[data-z]', p).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          Settings.set('viz', b.dataset.z);
        }));
        $$('[data-s]', p).forEach(b => b.addEventListener('click', () => {
          $$('[data-s]', p).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          Settings.set('snd', b.dataset.s);
        }));
        const v = $('[data-vib]', p);
        if (v) v.addEventListener('change', () => { Settings.set('vib', v.checked); if (v.checked) vib(40); });
      }, null, true);
  }

  (() => {
    const a = $('.author'); if (!a || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { a.classList.remove('waving'); void a.offsetWidth; a.classList.add('waving'); }
    }), { threshold: .6 }).observe(a);
  })();

  const heroPlayer = BreathPlayer($('#heroPlayer'), { pattern: 'long', hero: true });

  const sheet = $('#sheet'), sheetBody = $('#sheetBody'), sheetTitle = $('#sheetTitle');
  const sheetSound = $('#sheetSound'), sheetProg = $('#sheetProg'), sheetFav = $('#sheetFav');
  const behind = [$('#main'), minePage, $('.foot')];
  const sheetBack = $('#sheetBack');
  let privacyOwner = null;
  const practiceName = document.createElement('div');
  practiceName.className = 'practice-name'; practiceName.hidden = true; practiceName.innerHTML = '<span></span><b class="practice-time" role="timer" hidden></b>';
  sheetBody.before(practiceName);
  const practiceTime = practiceName.lastChild;
  const setPracticeTime = t => { practiceTime.hidden = t == null; practiceName.classList.toggle('timed', t != null); if (t != null && practiceTime.textContent !== t) practiceTime.textContent = t; };
  function syncPracticeName(p, key) {
    const on = key !== 'intro' && (key !== 'done' || p.id === 'move10');
    practiceName.hidden = !on;
    setPracticeTime(null);
    if (on) practiceName.firstChild.textContent = p.title;
  }
  let practiceBack = null, practiceStepBack = null;
  function previousPracticeStep() {
    const view = sheetViews.get(history.state?.vdohEntry);
    if (practiceNavigation && view?.practice === practiceNavigation && view.previous) { history.back(); return; }
    const previous = $('[data-prev]:not([disabled]), [data-back]', sheetBody);
    if (previous) previous.click();
    else if (practiceStepBack) practiceStepBack();
    else if (practiceBack) practiceBack();
  }
  if (sheetBack) sheetBack.addEventListener('click', previousPracticeStep);
  let sheetCleanup = null, sheetReturn = null, sheetHideTimer = null, sheetKey = null, sheetFavId = null;
  function savePracticeDraft() {
    const view = sheetViews.get(practiceNavigation?.entry);
    if (!view || view.practice !== practiceNavigation) return;
    view.draft = [...sheetBody.querySelectorAll('input:not(.sl-in), textarea, select')].map(el => ({ value: el.value, checked: el.checked }));
  }
  function forgetPracticeDrafts() {
    sheetViews.forEach(v => { if (v.practice === practiceNavigation) v.draft = null; });
  }
  function restorePracticeDraft(view) {
    const fields = [...sheetBody.querySelectorAll('input:not(.sl-in), textarea, select')];
    (view.draft || []).forEach((draft, i) => {
      const el = fields[i]; if (!el) return;
      el.value = draft.value; if (draft.checked !== undefined) el.checked = draft.checked;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  function practiceCheckpoint(key, render) {
    const nav = practiceNavigation;
    if (!nav || restoringSheet) return;
    const current = sheetViews.get(nav.entry);
    if (current?.practice === nav && current.key === key && !nav.starting) return;
    savePracticeDraft();
    const reuse = !current?.practice || nav.starting || current.key === key;
    const previous = reuse ? current?.previous : nav.entry;
    if (!reuse) {
      history.pushState({ vdoh: 'sheet', vdohEntry: ++entryId, vdohDepth: (history.state?.vdohDepth || 1) + 1 }, '', location.href);
    }
    nav.entry = history.state?.vdohEntry;
    sheetDepth = history.state?.vdohDepth || 1;
    const view = { url: location.pathname + location.hash, mine: mineOpen, practice: nav, key, previous, render, depth: sheetDepth, draft: reuse ? current?.draft : null };
    view.restore = () => nav.restore(view);
    sheetViews.set(nav.entry, view);
    queueMicrotask(() => { if (practiceNavigation === nav && sheetViews.get(nav.entry) === view) view.cleanup = nav.cleanup(); });
  }

  function syncSheetSound() {
    sheetSound.setAttribute('aria-pressed', String(Snd.on));
    sheetSound.setAttribute('aria-label', Snd.on ? 'Выключить звук' : 'Включить звук');
  }
  sheetSound.addEventListener('click', () => { Snd.set(!Snd.on); syncSheetSound(); });
  function setProgress(p) { sheetProg.firstElementChild.style.width = (clamp01(p) * 100).toFixed(1) + '%'; }
  function runSheetCleanup() {
    if (sheetCleanup) { const f = sheetCleanup; sheetCleanup = null; try { f(); } catch (e) {} }
    Wake.off(); Snd.listener = null; sheetKey = null; practiceBack = null; practiceStepBack = null; practiceNavigation = null;
    if (sheetBack) sheetBack.hidden = true;
    practiceName.hidden = true;
    privacyOwner = null;
  }
  function openSheet(title, build, { sound = false, progress = false, fav = null, url = null } = {}) {
    clearTimeout(sheetHideTimer);
    if (!ui.sheetOpen) {
      sheetReturn = document.activeElement;
      sheetOriginY = window.scrollY || 0;
      if (!restoringSheet) history.replaceState({ ...(history.state || {}), vdohScrollY: sheetOriginY }, '', location.href);
      ui.sheetOpen = true;
      root.classList.add('practice-open');
      if (restoringSheet) layers.push({ name: 'sheet', close: () => closeSheet(null, true) });
      else pushLayer('sheet', () => closeSheet(null, true), url);
      heroPlayer.pauseSound();
      sheet.hidden = false;
      root.classList.add('lock');
      behind.forEach(el => el && (el.inert = true));
      if (root.dataset.appLaunching === '1') sheet.classList.add('open');
      else requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('open')));
    } else if (url && !restoringSheet && new URL(url, location.href).href !== location.href) {
      try { history.pushState({ vdoh: 'sheet', vdohEntry: ++entryId, vdohDepth: (history.state?.vdohDepth || 1) + 1 }, '', url); } catch (e) {}
    }
    if (history.state?.vdohEntry && (!restoringSheet || !sheetViews.has(history.state.vdohEntry))) sheetViews.set(history.state.vdohEntry, { url: location.pathname + location.hash, mine: mineOpen, depth: history.state.vdohDepth || 1, restore: () => openSheet(title, build, { sound, progress, fav, url }) });
    sheetDepth = history.state?.vdohDepth || 1;
    syncPageMeta();
    runSheetCleanup();
    sheetTitle.textContent = title;
    sheetSound.hidden = !sound;
    syncSheetSound();
    sheetFavId = fav;
    sheetFav.hidden = !fav;
    syncSheetFav();
    sheetProg.hidden = !progress;
    setProgress(0);
    sheetBody.innerHTML = '';
    sheetBody.setAttribute('tabindex', '-1');
    sheet.scrollTop = 0;
    sheet.classList.remove('night');
    const c = build(sheetBody);
    sheetCleanup = typeof c === 'function' ? c : null;
    if (!sheet.contains(document.activeElement)) sheetBody.focus({ preventScroll: true });
  }
  function closeSheet(after, fromHistory) {
    if (!ui.sheetOpen) return;
    savePracticeDraft();
    if (fromHistory !== true) dropLayer('sheet');
    runSheetCleanup();
    ui.sheetOpen = false;
    root.classList.remove('practice-open');
    sheetDepth = 0;
    if (fromHistory !== true) syncPageMeta(mineOpen ? minePath : baseURL());
    sheet.classList.remove('open');
    if (!menu.classList.contains('open')) root.classList.remove('lock');
    behind.forEach(el => el && (el.inert = false));
    if (mineOpen) { $('#main').inert = true; renderMine(minePage); }
    sheetHideTimer = setTimeout(() => { sheet.hidden = true; sheet.classList.remove('night'); sheetBody.innerHTML = ''; }, 480);
    if (typeof after === 'function') after();
    else {
      if (sheetReturn && document.contains(sheetReturn)) sheetReturn.focus({ preventScroll: true });
      restoreOriginScroll();
    }
  }
  function exitPractice() {
    const y = mineOpen ? 0 : sheetOriginY;
    dropLayer('sheet', () => closeSheet(() => {
      showHome();
      history.replaceState(null, '', baseURL());
      syncPageMeta();
      const logo = $('.top .logo');
      if (logo) logo.focus({ preventScroll: true });
      restoreOriginScroll(y, false);
    }, true));
  }
  function arrangePracticeBack(s) {
    if (!practiceBack || !sheetBack) return;
    const first = sheetBack.hidden;
    if (!first) s.querySelectorAll('[data-prev], [data-back]').forEach(b => { b.hidden = true; });
    const row = document.createElement('div');
    row.className = 'practice-back-row' + (first ? ' first' : '');
    s.appendChild(row);
    if (!first) {
      const back = document.createElement('button');
      back.type = 'button'; back.className = 'link-btn'; back.innerHTML = ICON.prev + 'Назад';
      back.setAttribute('data-practice-back', '');
      back.addEventListener('click', previousPracticeStep);
      row.appendChild(back);
    }
    const exit = document.createElement('button');
    exit.type = 'button'; exit.className = 'link-btn'; exit.textContent = 'Выход';
    exit.setAttribute('data-practice-exit', '');
    exit.addEventListener('click', exitPractice);
    row.appendChild(exit);
  }
  function screen(host, html) {
    practiceStepBack = null;
    host.innerHTML = '';
    const s = document.createElement('div');
    s.className = 'screen';
    s.innerHTML = html;
    host.appendChild(s);
    const note = s.querySelector('.privacy');
    if (note) {
      const key = (s.querySelector('[data-focus]') || s.querySelector('h2'))?.textContent || '';
      if (privacyOwner === null) privacyOwner = key;
      if (privacyOwner !== key) note.remove();
    }
    queueMicrotask(() => { if (s.isConnected) arrangePracticeBack(s); });
    sheet.scrollTop = 0;
    const h = s.querySelector('[data-focus]') || s.querySelector('h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    return s;
  }
  $('#sheetClose').addEventListener('click', () => closeSheet());
  $('.top .logo').addEventListener('click', e => {
    if (ui.sheetOpen && useAppLink(e, e.currentTarget)) closeMenuThen(() => closeSheet());
  });
  function syncSheetFav() {
    if (!sheetFavId) return;
    const on = Fav.has(sheetFavId);
    sheetFav.setAttribute('aria-pressed', String(on));
    sheetFav.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное');
    const introFav = $('[data-intro-fav]', sheetBody);
    if (introFav) {
      introFav.setAttribute('aria-pressed', String(on));
      introFav.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное');
    }
  }
  function syncSheetHidden() {
    const button = $('[data-hide]', sheetBody);
    if (!button || !sheetFavId) return;
    const hidden = Hidden.has(sheetFavId);
    button.textContent = hidden ? 'Вернуть в подборки' : 'Не моё — не показывать в подборках';
    button.setAttribute('aria-pressed', String(hidden));
  }
  sheetFav.addEventListener('click', () => { if (sheetFavId) Fav.toggle(sheetFavId); });
  addEventListener('keydown', e => {
    if (!ui.sheetOpen || !pop.hidden) return;
    if (e.key === 'Escape') { closeSheet(); return; }
    if (sheetKey) sheetKey(e);
  });

  const goPractices = () => scrollToId('practices', '#practices-title');
  const goHelp = () => scrollToId('help', '#help-title');
  const tapFocus = f => { if (matchMedia('(pointer: fine)').matches) f.focus(); else f.blur(); };

  function idList(key) {
    let list = jget(key, []);
    if (!Array.isArray(list)) list = [];
    list = list.filter(id => Object.hasOwn(byId, id));
    const subs = [];
    const read = () => {
      const raw = localStorage.getItem(key), values = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(values) || values.some(id => typeof id !== 'string')) throw Error();
      return values.filter(id => Object.hasOwn(byId, id));
    };
    const notify = () => subs.forEach(f => f());
    addEventListener('storage', e => { if (e.key !== null && e.key !== key) return; try { list = read(); notify(); } catch (error) { toast('Не удалось прочитать список. Прежние данные оставлены.'); } });
    const set = (id, add) => {
        if (!Object.hasOwn(byId, id)) return false;
        const commit = () => {
          let current; try { current = read(); } catch (error) { toast('Не удалось прочитать список. Прежние данные оставлены.'); return false; }
          const next = add ? [id, ...current.filter(x => x !== id)] : current.filter(x => x !== id);
          if (!jset(key, next)) return false;
          list = next; notify(); return true;
        };
        if (navigator.locks?.request) return navigator.locks.request(`vdoh-list:${key}`, commit).catch(() => { toast('Не удалось сохранить изменение. Попробуй ещё раз.'); return false; });
        return commit();
    };
    return {
      has: id => list.includes(id) || (key === 'vdoh-hidden' && !!byId[id]?.draft),
      get list() { return list.slice(); },
      set,
      toggle(id) { return set(id, !list.includes(id)); },
      on(f) { subs.push(f); }
    };
  }
  const Fav = idList('vdoh-fav');
  const Hidden = idList('vdoh-hidden');
  Hidden.on(syncSheetHidden);
  function afterListChange(result, done) {
    if (result?.then) result.then(ok => { if (ok) done(); });
    else if (result) done();
  }
  Fav.on(syncSheetFav);
  function pauseToggle(btn, paused) {
    btn.innerHTML = paused ? ICON.play : ICON.pause;
    btn.setAttribute('aria-label', paused ? 'Продолжить' : 'Пауза');
  }

  function forkHTML(on) {
    const all = on === 'all', cls = k => all || on === k ? ' class="on"' : '';
    const branch = (k, d, x, name) => `<path${cls(k)} d="${d}"/><circle${cls(k)} cx="${x}" cy="30" r="${all || on === k ? 7 : 5}"/><text${cls(k)} x="${x}" y="14" text-anchor="middle">${name}</text>`;
    return `<svg class="fork" viewBox="0 0 240 110" aria-hidden="true" focusable="false"><path${on === 'base' ? ' class="on"' : ''} d="M120 104V74"/>${branch('worst', 'M120 74Q120 44 34 30', 34, 'худший')}${branch('real', 'M120 74V30', 120, 'средний')}${branch('best', 'M120 74Q120 44 206 30', 206, 'лучший')}</svg>`;
  }
  function sliderHTML(label, val, lo = 'совсем нет', hi = 'очень сильно') {
    const set = val !== null && val !== undefined;
    return `<div class="sl${set ? '' : ' unset'}" style="--p:${set ? val / 10 : .5}" data-sl>
      <div class="sl-val" aria-hidden="true"><span class="sl-num">${set ? val : '—'}</span><span class="sl-of">/10</span><span class="sl-hint"${set ? ' hidden' : ''}>Выбери от 0 до 10</span></div>
      <div class="sl-box"><div class="sl-rail"></div><div class="sl-fill"></div><div class="sl-ticks" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
        <input class="sl-in" type="range" min="0" max="10" step="1" value="${set ? val : 5}" aria-label="${esc(label)}" aria-valuetext="${set ? `${val} из 10` : 'не выбрано'}"></div>
      <div class="s10-legend" aria-hidden="true"><span>${esc(lo)}</span><span>${esc(hi)}</span></div>
    </div>`;
  }
  function bindSlider(root, cb) {
    const box = $('[data-sl]', root), input = $('.sl-in', box);
    const commit = () => {
      const v = Math.min(10, Math.max(0, Math.round(+input.value) || 0));
      box.classList.remove('unset');
      box.style.setProperty('--p', String(v / 10));
      $('.sl-num', box).textContent = v;
      $('.sl-hint', box).hidden = true;
      input.setAttribute('aria-valuetext', `${v} из 10`);
      cb(v);
    };
    const grab = () => {
      const a = document.activeElement;
      if (a && a !== input && a.matches?.('textarea, input')) a.blur();
      if (document.activeElement !== input) input.focus({ preventScroll: true });
    };
    input.addEventListener('pointerdown', grab);
    input.addEventListener('input', () => { grab(); commit(); });
    input.addEventListener('pointerup', () => { if (box.classList.contains('unset')) commit(); });
  }

  const NO_SOUND = new Set(['breath', 'shuffle', 'focus']);
  let nightOwner = null;
  const nightOn = () => { const t = {}; nightOwner = t; sheet.classList.add('night'); return () => { if (nightOwner === t) { nightOwner = null; sheet.classList.remove('night'); } }; };
  const RATED = new Set(['exhale', 'box', 'sigh', 'relax', 'ground', 'ret', 'butterfly', 'pmr', 'heavy', 'cocoon']);
  const RATE_Q = when => `Насколько сильны ${when} тревога или напряжение?`;
  const RES_X0 = 18, RES_STEP = 30.4;
  const RES_NOTE = {
    up: ['Стало легче', 'Запомни, что именно помогло: к этому можно вернуться в другой раз.'],
    same: ['Без перемен', 'Не каждая практика действует сразу. Можно повторить или выбрать другую — телу иногда нужно больше времени.'],
    down: ['Стало заметнее', 'Это не провал и не «сделано неправильно». Можно выбрать более мягкую практику или просто побыть с этим минуту.']
  };
  function ratingResult(before, after, what = 'Напряжение') {
    if (before === null || after === null) return null;
    const k = after < before ? 'up' : after === before ? 'same' : 'down';
    const text = {
      up: `Было ${before}, стало ${after}. Разница есть, и она получилась благодаря тебе.`,
      same: `Было ${before}, стало ${after}. ${what} не выросло: иногда удержаться на месте — уже достаточно.`,
      down: `Было ${before}, стало ${after}. Так бывает: когда замедляешься, то, что раньше глушилось, становится слышнее.`
    }[k];
    return { k, delta: k === 'same' ? '0' : (k === 'up' ? '−' : '+') + Math.abs(after - before), title: RES_NOTE[k][0], note: RES_NOTE[k][1], text };
  }
  function ratingHTML(lo = 'совсем нет', hi = 'очень сильно') {
    const ticks = Array.from({ length: 11 }, (_, i) => `<circle class="tick" cx="${RES_X0 + i * RES_STEP}" cy="35" r="1.3"/>`).join('');
    return `<div class="rc" data-result aria-live="polite" hidden>
      <div class="rc-top"><span class="rc-title" data-r="title"></span><span class="rc-delta" data-r="delta" aria-hidden="true"></span></div>
      <svg class="rc-sc" viewBox="0 0 340 82" aria-hidden="true" focusable="false">
        <rect class="rail" x="8" y="30" width="324" height="10" rx="5"/>
        <rect class="seg" data-r="seg" x="0" y="30" width="1" height="10"/>
        ${ticks}
        <circle class="ring" data-r="ring" cx="0" cy="35" r="19"/>
        <g class="mv" data-r="b"><circle class="mk-b" cx="0" cy="35" r="10"/></g>
        <g class="mv" data-r="a"><circle class="mk-a" cx="0" cy="35" r="10"/></g>
        <text class="mv" data-r="lb" x="0" y="16"></text>
        <text class="mv lbl-a" data-r="la" x="0" y="16"></text>
        <text x="8" y="76">${esc(lo)}</text><text x="332" y="76" text-anchor="end">${esc(hi)}</text>
      </svg>
      <p class="rc-txt" data-diff data-r="text"></p>
      <p class="rc-note" data-r="note"></p>
    </div>`;
  }
  function ratingView(el, what) {
    const r = k => $(`[data-r="${k}"]`, el);
    const px = v => RES_X0 + v * RES_STEP;
    const move = (node, x) => { node.style.transform = `translateX(${x}px)`; };
    const label = (node, v, y, txt) => {
      const edge = v <= 1 ? -1 : v >= 9 ? 1 : 0;
      node.setAttribute('text-anchor', edge < 0 ? 'start' : edge > 0 ? 'end' : 'middle');
      node.setAttribute('y', y);
      node.textContent = txt;
      move(node, px(v) + edge * 10);
    };
    let last = '';
    return {
      set(before, after, animate) {
        const res = ratingResult(before, after, what);
        if (!res) { el.hidden = true; last = ''; return; }
        const was = el.hidden, same = res.k === 'same', near = Math.abs(after - before) < 2;
        el.hidden = false;
        el.dataset.k = res.k;
        r('delta').textContent = res.delta;
        r('title').textContent = res.title;
        r('note').textContent = res.note;
        if (animate && !was) setLabel(r('text'), res.text); else r('text').textContent = res.text;
        move(r('b'), px(before)); move(r('a'), px(after)); move(r('ring'), px(after));
        r('b').firstChild.setAttribute('r', same ? 11 : 10);
        r('a').firstChild.setAttribute('r', same ? 6 : 10);
        r('seg').style.transform = `translateX(${px(Math.min(before, after))}px) scaleX(${Math.abs(after - before) * RES_STEP})`;
        if (same) { label(r('lb'), after, 12, `до и после · ${after}`); r('la').textContent = ''; }
        else { label(r('lb'), before, 16, `до · ${before}`); label(r('la'), after, near ? 62 : 16, `после · ${after}`); }
        if (animate && (was || res.k !== last)) el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' });
        last = res.k;
      }
    };
  }

  const INTRO_EXTRA = {};

  const SHUF_SEEN_MAX = 300, SHUF_MIN = [5, 10, 20], SHUF_PACE = [[15, 'Спокойный'], [11, 'Обычный'], [8, 'Быстрый']], SHUF_SND = [['off', 'Без звука'], ['rain', 'Дождь'], ['relax', 'Релакс']];
  const shufCfg = () => {
    const o = jget('vdoh-shuf', {});
    return {
      min: SHUF_MIN.includes(o.min) ? o.min : 10,
      pace: SHUF_PACE.some(x => x[0] === o.pace) ? o.pace : 11,
      theme: SHUFFLE_THEMES.some(x => x[0] === o.theme) ? o.theme : 'mix',
      snd: SHUF_SND.some(x => x[0] === o.snd) ? o.snd : 'off',
      vol: Number.isFinite(o.vol) && o.vol >= .05 && o.vol <= 1 ? Math.round(o.vol * 20) / 20 : .5
    };
  };
  const shufSet = patch => store.set('vdoh-shuf', JSON.stringify({ ...shufCfg(), ...patch }));
  const COCOON_NOISES = [['white', 'Белый'], ['pink', 'Розовый'], ['brown', 'Коричневый']];
  const COCOON_SOUNDS = [['rain', 'Дождь'], ['storm', 'Гроза'], ['sea', 'Море'], ['river', 'Река'], ['train', 'Поезд']];
  const COCOON_KINDS = [...COCOON_NOISES, ...COCOON_SOUNDS].map(x => x[0]);
  const COCOON_GAIN = { rain: 2, storm: 1.26, sea: 1.26, river: 1.26, train: 1.26 };
  const COCOON_ICON = {
    white: '<path d="M2 12l1.7-5.5 1.7 11 1.7-11 1.7 11 1.7-11 1.7 11 1.7-11 1.7 11 1.7-5.5"/>',
    pink: '<path d="M2 12c1.6-6 3.2-6 4.8 0s3.2 6 4.8 0 3.2-6 4.8 0 3.2 6 4.8 0"/>',
    brown: '<path d="M2 12c3.3-9 6.7-9 10 0s6.7 9 10 0"/>',
    rain: '<path d="M8 4c-2 4-3.4 6-3.4 7.6a3.4 3.4 0 0 0 6.8 0C11.4 10 10 8 8 4zM16.5 10.5c-1.8 3.4-3 5.2-3 6.6a3 3 0 0 0 6 0c0-1.4-1.2-3.2-3-6.6z"/>',
    storm: '<path d="M7.5 15a4 4 0 0 1 .3-8 5.2 5.2 0 0 1 9.9 1.6 3.4 3.4 0 0 1 .3 6.4"/><path d="M12.6 11.5l-2.6 4.2h3.6l-2.2 4.8"/>',
    sea: '<path d="M7.5 13a4.5 4.5 0 0 1 9 0"/><path d="M12 5v1.5M5.6 7.6l1 1M18.4 7.6l-1 1"/><path d="M2 16.5c2.5-1.8 4.5-1.8 7 0s4.5 1.8 7 0 4.5-1.8 6 0M2 20c2.5-1.8 4.5-1.8 7 0s4.5 1.8 7 0 4.5-1.8 6 0"/>',
    river: '<path d="M9.5 3c-3 4 4 6 1 10s-1.5 6-2.5 8M15.5 3c-3 4 4 6 1 10s-1.5 6-2.5 8"/>',
    train: '<rect x="5.5" y="3.5" width="13" height="14" rx="3"/><path d="M5.5 10.5h13"/><circle cx="9" cy="14" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="14" r=".9" fill="currentColor" stroke="none"/><path d="M9 17.5l-2 3M15 17.5l2 3"/>'
  };
  const COCOON_NOTE = { white: 'Яркий и ровный, хорошо перекрывает резкие звуки.', pink: 'Мягче белого, похож на ровный шелест. Подходит большинству.', brown: 'Низкий и глухой, как далёкий гул. Самый мягкий.', rain: 'Ровный шелест дождя.', storm: 'Дождь и далёкие мягкие раскаты, без резких ударов.', sea: 'Неспешный прибой.', river: 'Ровный шум горной реки.', train: 'Ровный гул и мерный стук поезда.' };
  const cocoonMins = m => m === 60 ? '1 час' : m + ' минут';
  const cocoonCfg = () => {
    const o = jget('vdoh-cocoon', {}), ok = isObj(o), v = ok && Number.isFinite(o.vol) ? Math.round(o.vol * 20) / 20 : .7;
    return { kind: ok && COCOON_KINDS.includes(o.kind) ? o.kind : 'pink', mins: ok && Number.isInteger(o.mins) && o.mins >= 5 && o.mins <= 60 && o.mins % 5 === 0 ? o.mins : 10, vol: v >= .05 && v <= 1 ? v : .7, bell: ok && o.bell === true };
  };
  const cocoonSet = patch => store.set('vdoh-cocoon', JSON.stringify({ ...cocoonCfg(), ...patch }));
  const shufSeen = () => jget('vdoh-shuf-seen', []).filter(w => typeof w === 'string');
  const shufMix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const shufBag = (theme, need) => {
    const rank = new Map(shufSeen().map((w, i) => [w, i]));
    const order = w => rank.has(w) ? rank.get(w) : -1;
    const pass = byRank => {
      const qs = SHUFFLE_THEME_GROUPS[theme].map(g => { const a = shufMix(SHUFFLE_GROUPS[g].split(' ')); return byRank ? a.sort((x, y) => order(x) - order(y)) : a; });
      const out = [];
      let prev = -1;
      for (;;) {
        const live = qs.map((q, i) => i).filter(i => qs[i].length);
        if (!live.length) break;
        const from = live.filter(i => i !== prev), pool = from.length ? from : live;
        let r = Math.random() * pool.reduce((n, i) => n + qs[i].length, 0), pick = pool[pool.length - 1];
        for (const i of pool) { r -= qs[i].length; if (r < 0) { pick = i; break; } }
        out.push(qs[pick].shift());
        prev = pick;
      }
      return out;
    };
    let bag = pass(true);
    while (bag.length < need) { const more = pass(false); if (more[0] === bag[bag.length - 1]) more.push(more.shift()); bag = bag.concat(more); }
    return bag;
  };
  INTRO_EXTRA.shuffle = () => ({
    html: '',
    bind(s) {
      const tag = $('.p-facts .tag', s);
      if (tag) tag.textContent = minutesText(shufCfg().min);
    }
  });

  const FOCUS_LENS = [5, 10, 15, 25, 45], FOCUS_RUN = 'vdoh-focus-run', FOCUS_STALE = 3 * 3600 * 1000;
  const FOCUS_PLANT = { 5: 'cactus', 10: 'cactus', 15: 'flower', 25: 'flower', 45: 'tree' };
  const FOCUS_NOTE = { cactus: 'Кактус: для короткого рывка', flower: 'Цветок: для обычного спринта', tree: 'Деревце: для долгой работы' };
  const FOCUS_BG = [['', 'Без фона'], ['rain', 'Дождь'], ['storm', 'Гроза'], ['sea', 'Море'], ['river', 'Река'], ['train', 'Поезд'], ['white', 'Белый шум'], ['pink', 'Розовый шум'], ['brown', 'Коричневый шум']];
  const FOCUS_REPLY = { done: 'Закрыто. Можно выдохнуть.', moved: 'Сдвинулось — это уже результат. Маленькие шаги считаются.', fail: 'Бывает. Иногда спринт уходит на то, чтобы просто начать. Попробовать 5 минут?' };
  const FOCUS_REST = [
    ['eyes', 'Взгляд вдаль', 'Отведи глаза от экрана', ['Подними глаза от экрана. Найди самую дальнюю точку, которую видно', 'Смотри на неё и мягко моргай. Не вглядывайся', 'Медленно переведи взгляд по горизонту: вправо, потом влево', 'Вернись глазами в комнату']],
    ['breath', '3 длинных выдоха', 'Остудить дыхание', ['Сядь удобно, опусти плечи', 'Вдохни спокойно. Выдохни медленно, дольше, чем вдох. Это первый', 'Ещё один вдох и длинный выдох. Это второй', 'И третий. Плечи ещё ниже']],
    ['water', 'Вода и окно', 'Вода, воздух, вид', ['Налей воды или возьми стакан', 'Подойди к окну или открой его на минуту', 'Пей маленькими глотками и смотри наружу']]
  ];
  const FOCUS_ORD = { 4: 'четвёртый', 8: 'восьмой', 12: 'двенадцатый' };
  const focusCfg = () => {
    const o = jget('vdoh-focus', {}), ok = isObj(o), v = ok && Number.isFinite(o.vol) ? Math.round(o.vol * 20) / 20 : .4;
    return { len: ok && FOCUS_LENS.includes(o.len) ? o.len : 25, kind: ok && COCOON_KINDS.includes(o.kind) ? o.kind : '', vol: v >= .05 && v <= 1 ? v : .4, bell: !ok || o.bell !== false };
  };
  const focusSet = patch => store.set('vdoh-focus', JSON.stringify({ ...focusCfg(), ...patch }));
  const focusLoad = () => {
    const o = jget(FOCUS_RUN, {});
    if (o.v !== 1 || !FOCUS_LENS.includes(o.len) || typeof o.task !== 'string' || !Number.isInteger(o.returns) || o.returns < 0 || !Number.isInteger(o.n) || o.n < 0) return null;
    const full = o.len * 60000, running = Number.isFinite(o.end) && o.rem === null, held = o.end === null && Number.isFinite(o.rem) && o.rem > 0 && o.rem <= full;
    if (!running && !held) return null;
    if (running && Date.now() - o.end > FOCUS_STALE) { store.del(FOCUS_RUN); return null; }
    return { v: 1, len: o.len, task: o.task.slice(0, 80), end: running ? Math.min(o.end, Date.now() + full) : null, rem: running ? null : o.rem, returns: o.returns, n: o.n, kind: COCOON_KINDS.includes(o.kind) ? o.kind : '', vol: Number.isFinite(o.vol) && o.vol >= .05 && o.vol <= 1 ? o.vol : .4, bell: o.bell !== false };
  };
  const PLANT = (() => {
    const r2 = x => +x.toFixed(2);
    const POT = '<path class="pot" d="M34 132h52l-6 32H40z"/><path class="pot" d="M30 126h60v8H30z"/>';
    const bloomAt = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k}) translate(-60 -26)"><circle cx="60" cy="26" r="7"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="60" cy="14" rx="5" ry="9" transform="rotate(${a} 60 26)"/>`).join('')}<circle class="core" cx="60" cy="26" r="5"/></g>`;
    const wrap = inner => `<svg class="plant" viewBox="0 0 120 170" aria-hidden="true">${POT}${inner}</svg>`;
    const flower = (g, fin) => {
      const s = a => clamp01((g - a) * 6);
      return wrap(`${g > .004 ? `<path class="stem" d="M60 126C60 100 56 80 60 30" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:${r2(1 - g)}"/>` : ''}
        <path class="lf" style="transform:scale(${r2(s(.15))})" d="M59 110c-14 0-22-8-24-16 14-2 22 6 24 16z"/>
        <path class="lf" style="transform:scale(${r2(s(.35))})" d="M60 92c12-2 22-10 22-20-12 0-20 8-22 20z"/>
        <path class="lf" style="transform:scale(${r2(s(.55))})" d="M59 70c-12 0-20-8-20-18 12 0 18 8 20 18z"/>
        <path class="lf" style="transform:scale(${r2(s(.75))})" d="M60 54c10-2 16-8 18-16-10 0-16 6-18 16z"/>
        <g class="bloom" style="transform:scale(${fin ? 1 : 0})"><circle cx="60" cy="26" r="7"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="60" cy="14" rx="5" ry="9" transform="rotate(${a} 60 26)"/>`).join('')}<circle class="core" cx="60" cy="26" r="5"/></g>`);
    };
    const cactus = (g, fin) => {
      const h = 80 * clamp01(g / .6), r = Math.min(11, h), top = 126 - h;
      const body = `<path class="gr" d="M49 126V${r2(top + r)}A11 ${r2(r)} 0 0 1 71 ${r2(top + r)}V126z"/>`;
      let ribs = '';
      if (h > 28) {
        ribs += `<path class="rib" d="M55.5 122V${r2(top + r + 3)}M64.5 122V${r2(top + r + 3)}"/>`;
        for (let y = 112, k = 0; y > top + r + 8; y -= 15, k++) ribs += `<path class="spn" d="M${k % 2 ? 51.5 : 69.5} ${y}l${k % 2 ? 2.5 : -2.5} 2.4M${k % 2 ? 58.5 : 61.5} ${y - 7}l${k % 2 ? 2.2 : -2.2} 2.4"/>`;
      }
      const armL = s => s <= 0 ? '' : `<g transform="translate(49 105) scale(${r2(s)}) translate(-49 -105)"><path class="gr0" d="M53 100H38V84A5 5 0 0 0 28 84V105A5 5 0 0 0 33 110H53z"/><path class="ol" d="M49 100H38V84A5 5 0 0 0 28 84V105A5 5 0 0 0 33 110H49"/></g>`;
      const armR = s => s <= 0 ? '' : `<g transform="translate(71 87) scale(${r2(s)}) translate(-71 -87)"><path class="gr0" d="M67 82H82V67A5 5 0 0 1 92 67V87A5 5 0 0 1 87 92H67z"/><path class="ol" d="M71 82H82V67A5 5 0 0 1 92 67V87A5 5 0 0 1 87 92H71"/></g>`;
      const bl = fin ? `<g class="bloom">${bloomAt(60, top - 4, .62)}${bloomAt(33, 78, .34)}${bloomAt(87, 61, .34)}</g>` : '';
      return wrap(`${g > 0 ? body : ''}${armL(g < .52 ? 0 : .3 + .7 * clamp01((g - .52) / .2))}${armR(g < .66 ? 0 : .3 + .7 * clamp01((g - .66) / .2))}${ribs}${bl}`);
    };
    const cloud = (cx, cy, rx, ry, k, off) => {
      const pts = [];
      for (let i = 0; i < k; i++) { const a = off + i / k * Math.PI * 2; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
      let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
      for (let i = 1; i <= k; i++) {
        const q = pts[i % k], o = pts[i - 1], c = Math.hypot(q[0] - o[0], q[1] - o[1]);
        d += `A${r2(c * .62)} ${r2(c * .62)} 0 0 1 ${r2(q[0])} ${r2(q[1])}`;
      }
      return d + 'z';
    };
    const CROWNS = [{ c: [38, 60, 18, 14, 7, .3], a: .42, o: [42, 80] }, { c: [82, 56, 17, 13, 7, .9], a: .58, o: [78, 72] }, { c: [60, 38, 23, 17, 8, .2], a: .72, o: [60, 54] }];
    const TRUNK = 'M60 126C60 112 57 100 58 88C59 78 60 66 60 54', BR_L = 'M58.4 100C52 95 46 90 42 82', BR_R = 'M59.2 90C66 86 72 80 78 72';
    const tree = (g, fin) => {
      const tg = clamp01(g / .5), b1 = clamp01((g - .25) / .2), b2 = clamp01((g - .38) / .2);
      const dash = t => `pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:${r2(1 - t)}"`;
      const cl = CROWNS.map(({ c, a, o }) => { const s = clamp01((g - a) * 5); return s <= 0 ? '' : `<path class="gr" style="transform:translate(${o[0]}px,${o[1]}px) scale(${r2(s)}) translate(${-o[0]}px,${-o[1]}px)" d="${cloud(...c)}"/>`; }).join('');
      const dots = fin ? [[30, 56], [46, 66], [90, 50], [76, 60], [50, 32], [68, 42], [60, 26], [36, 48]].map(([x, y]) => `<circle class="bd" cx="${x}" cy="${y}" r="2.6"/>`).join('') : '';
      if (tg < .004) return wrap('');
      return wrap(`<path class="tk0" d="${TRUNK}" ${dash(tg)}/>${b1 > 0 ? `<path class="br0" d="${BR_L}" ${dash(b1)}/>` : ''}${b2 > 0 ? `<path class="br0" d="${BR_R}" ${dash(b2)}/>` : ''}
        <path class="tk1" d="${TRUNK}" ${dash(tg)}/>${b1 > 0 ? `<path class="br1" d="${BR_L}" ${dash(b1)}/>` : ''}${b2 > 0 ? `<path class="br1" d="${BR_R}" ${dash(b2)}/>` : ''}${cl}${dots}`);
    };
    return { cactus, flower, tree };
  })();

  const RUNNERS = {
    breath(p, host, done) {
      const s = screen(host, '<div data-player></div>');
      const player = BreathPlayer($('[data-player]', s), { pattern: p.pattern, duration: p.seconds || 0, onDone: done });
      return () => player.stop();
    },

    steps(p, host, done, resume) {
      const steps = p.steps, C = 2 * Math.PI * 88;
      const s = screen(host, `
        <div class="stage">
          <div class="stage-bloom"></div>
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle class="stage-guide" cx="100" cy="100" r="88"/>
            <circle class="stage-prog" cx="100" cy="100" r="88" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/>
            <circle class="stage-circle" cx="100" cy="100" r="56"/>
          </svg>
          <div class="stage-center"><span class="stage-count big" aria-hidden="true"></span></div>
        </div>
        <div class="run-text"><h2 class="run-title" data-focus aria-live="polite"></h2><p class="run-sub"></p></div>
        <p class="run-meta" data-n></p>
        <div class="run-controls">
          <button class="icon-btn tog" type="button" data-snd aria-pressed="false" aria-label="Включить звук">${ICON.sound}</button>
          <button class="icon-btn" type="button" data-prev aria-label="Предыдущий шаг">${ICON.prev}</button>
          <button class="icon-btn primary" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
          <button class="icon-btn" type="button" data-next aria-label="Следующий шаг">${ICON.next}</button>
        </div>`);
      const stage = $('.stage', s), circle = $('.stage-circle', s), prog = $('.stage-prog', s), countEl = $('.stage-count', s);
      const titleEl = $('.run-title', s), subEl = $('.run-sub', s), nEl = $('[data-n]', s);
      const prevBtn = $('[data-prev]', s), pauseBtn = $('[data-pause]', s);
      let i = 0, t = 0, paused = false, r = 56, b = .3, finished = false, tapT = 0, tapS = false, wob = 0;
      const sndBtn = $('[data-snd]', s);
      const syncSnd = on => { sndBtn.setAttribute('aria-pressed', String(on)); sndBtn.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук'); };
      sndBtn.addEventListener('click', () => Snd.set(!Snd.on));
      Snd.listener = syncSnd; syncSnd(Snd.on);
      const breathLevel = (br, x) => {
        const cyc = br.i + br.o, n = x / cyc;
        if (n >= br.c) return br.o ? 0 : 1;
        const u = x - Math.floor(n) * cyc;
        return u < br.i ? ease(u / br.i) : 1 - ease((u - br.i) / br.o);
      };
      function go(k) {
        if (k >= steps.length) { finished = true; done(); return; }
        i = Math.max(0, k); t = 0;
        const stepIndex = i;
        practiceCheckpoint('steps:' + i, () => practiceNavigation.run({ index: stepIndex }));
        const st = steps[i];
        stage.dataset.k = st.k || '';
        setLabel(titleEl, st.t);
        setLabel(subEl, st.d);
        nEl.textContent = `Шаг ${i + 1} из ${steps.length}`;
        prevBtn.disabled = i === 0;
        if (Snd.on) AudioKit.chime(st.k === 'release' ? 392 : st.k === 'tense' ? 587.33 : 523.25, { gain: .1 });
        vib(st.k === 'tense' ? 60 : 25);
      }
      prevBtn.addEventListener('click', () => go(i - 1));
      $('[data-next]', s).addEventListener('click', () => go(i + 1));
      pauseBtn.addEventListener('click', () => { paused = !paused; pauseToggle(pauseBtn, paused); });
      go(resume?.index || 0);
      const stop = loop((dt, now) => {
        if (finished) return;
        if (!paused) t += dt;
        if (t >= steps[i].s) { go(i + 1); if (finished) return; }
        const st = steps[i];
        if (!paused) {
          wob += dt * 8;
          const lv = st.br ? breathLevel(st.br, t) : 0;
          const target = st.br ? 44 + 32 * lv : st.k === 'tense' ? 34 : st.k === 'release' ? 74 : st.k === 'move' ? 58 + Math.sin(wob) * 5 : 56;
          const tb = st.br ? .15 + .8 * lv : st.k === 'tense' ? .08 : st.k === 'release' ? .95 : .4;
          const rate = st.br ? 9 : st.k === 'tense' ? 6 : st.k === 'move' ? 12 : 1.3;
          r += (target - r) * Math.min(1, dt * rate);
          b += (tb - b) * Math.min(1, dt * (st.br ? 9 : 1.4));
          circle.setAttribute('r', r.toFixed(1));
          stage.style.setProperty('--b', b.toFixed(3));
        }
        prog.setAttribute('stroke-dashoffset', (C * (1 - clamp01(t / st.s))).toFixed(1));
        if (st.k === 'move' && Snd.on && !paused) { tapT = (tapT || 0) + dt; if (tapT > .5) { tapT = 0; tapS = !tapS; AudioKit.tap(tapS ? .6 : -.6); } }
        const left = String(Math.max(1, Math.ceil(st.s - t)));
        if (countEl.textContent !== left) countEl.textContent = left;
      });
      return () => stop();
    },

    ground(p, host, done, resume) {
      const GROUND_BREATH = [4, 6];
      const SENSES = [
        { n: 5, t: 'Посмотри вокруг', d: 'Найди пять вещей, которые видишь. Назови про себя каждую: цвет, форма, где стоит.' },
        { n: 4, t: 'Прислушайся', d: 'Четыре звука: далёкие и близкие. Гул, шаги, собственное дыхание.' },
        { n: 3, t: 'Потрогай', d: 'Три ощущения: ткань одежды, опора под тобой, температура воздуха на коже.' },
        { n: 2, t: 'Принюхайся', d: 'Два запаха. Если ничего не чувствуется, вспомни два любимых.' },
        { n: 1, t: 'Вкус', d: 'Один вкус во рту. Или сделай глоток воды и заметь его.' }
      ];
      const s = screen(host, `
        <div class="stage">
          <div class="stage-bloom" style="--b:.35"></div>
          <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="stage-guide" cx="100" cy="100" r="92"/><circle class="stage-circle ground-circle" cx="100" cy="100" r="88" vector-effect="non-scaling-stroke"/></svg>
          <div class="stage-center"><span class="ground-num" aria-hidden="true"></span></div>
        </div>
        <div class="dots" aria-hidden="true"></div>
        <div class="run-text"><h2 class="run-title" data-focus aria-live="polite"></h2><p class="run-sub"></p></div>
        <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-mark>Отметить</button><button class="btn btn-ghost btn-wide" type="button" data-skip>Не нахожу — дальше</button><button class="link-btn" type="button" data-prev disabled>Назад</button></div>`);
      const numEl = $('.ground-num', s), dotsEl = $('.dots', s), circle = $('.ground-circle', s), bloom = $('.stage-bloom', s);
      const titleEl = $('.run-title', s), subEl = $('.run-sub', s), mark = $('[data-mark]', s);
      let i = resume?.index || 0, found = 0, timer = null, final = false;
      const previous = $('[data-prev]', s), skip = $('[data-skip]', s);
      previous.addEventListener('click', () => { clearTimeout(timer); i = final ? SENSES.length - 1 : Math.max(0, i - 1); final = false; show(); });
      skip.addEventListener('click', () => { clearTimeout(timer); i++; if (i >= SENSES.length) finale(); else show(); });
      function show() {
        const stepIndex = i;
        practiceCheckpoint('ground:' + i, () => practiceNavigation.run({ index: stepIndex }));
        previous.disabled = i === 0;
        const x = SENSES[i];
        found = 0;
        circle.style.transition = '';
        bloom.style.transition = '';
        bloom.style.setProperty('--b', '.35');
        circle.style.transform = `scale(${(1 - i * .13).toFixed(2)})`;
        numEl.textContent = x.n;
        dotsEl.innerHTML = '<i></i>'.repeat(x.n);
        skip.disabled = false;
        setLabel(titleEl, x.t);
        setLabel(subEl, x.d);
        mark.disabled = false;
        mark.textContent = 'Отметить';
        skip.hidden = false;
      }
      function finale() {
        practiceCheckpoint('ground:final', () => practiceNavigation.run({ final: true }));
        previous.disabled = false;
        final = true;
        clearTimeout(timer);
        circle.style.transform = 'scale(.3)';
        const sweep = (sec, scale, b) => {
          circle.style.transition = `transform ${sec}s var(--ease-breath)`;
          circle.style.transform = `scale(${scale})`;
          bloom.style.transition = `transform ${sec}s var(--ease-breath), opacity ${sec}s var(--ease-breath)`;
          bloom.style.setProperty('--b', b);
        };
        timer = setTimeout(() => {
          sweep(GROUND_BREATH[0], 1, 1);
          timer = setTimeout(() => sweep(GROUND_BREATH[1], .3, 0), GROUND_BREATH[0] * 1000);
        }, 900);
        numEl.textContent = '';
        dotsEl.innerHTML = '';
        setLabel(titleEl, 'Медленный выдох');
        setLabel(subEl, 'Ты здесь, в этом месте и в этой минуте. Сделай ещё один спокойный выдох.');
        mark.disabled = false;
        mark.textContent = 'Завершить';
        skip.hidden = true;
      }
      mark.addEventListener('click', () => {
        if (final) { done(); return; }
        const x = SENSES[i];
        found++;
        const d = dotsEl.children[found - 1];
        if (d) d.classList.add('on');
        numEl.textContent = x.n - found;
        vib(15);
        if (Snd.on) AudioKit.chime(523.25 * Math.pow(2, found / 12 * 2), { gain: .07, dur: 1.4 });
        if (found >= x.n) {
          mark.disabled = true; skip.disabled = true;
          timer = setTimeout(() => { i++; if (i >= SENSES.length) finale(); else show(); }, 700);
        }
      });
      if (resume?.final) finale(); else show();
      return () => clearTimeout(timer);
    },

    voice(p, host, done) {
      const st = { critic: '', before: null, friend: '', after: null };
      let timer = null, diffTimer = null;
      const PHRASES = [
        'Сейчас правда трудно — и это не делает тебя хуже.',
        'Одна ошибка не перечёркивает всё остальное.',
        'Ты стараешься, и это видно.',
        'Устать — не слабость. Можно передохнуть.',
        'Ошибиться — не значит быть плохим человеком.',
        'С этим можно разбираться постепенно, по шагу.'
      ];
      const PALM = [
        { t: 'Сейчас мне трудно.', d: 'Признай: это неприятно, тяжело. Без «надо было» и «сам виноват».' },
        { t: 'Так бывает у всех.', d: 'Трудности есть у каждого человека. С этим ты не в одиночестве.' },
        { t: 'Пусть у меня получится быть к себе добрее.', d: 'Или: «Пусть я дам себе то, что мне нужно». Выбери слова, которые откликаются.' }
      ];
      const critic = () => {
        practiceCheckpoint('voice:critic', () => critic());
        clearTimeout(timer);
        const s = screen(host, `
          <p class="q-period"><span>Шаг 1 из 4</span></p>
          <h2 class="sh-h sh-h-sm" data-focus>Что говорит внутренний критик?</h2>
          <p class="sh-lead">Запиши его словами, как есть. Например: «Ничего у тебя не выходит» или «Все справляются, а ты нет».</p>
          <label class="sr-only" for="criticField">Слова внутреннего критика</label>
          <textarea class="field" id="criticField" rows="4"></textarea>
          <p class="privacy">Текст остаётся только на этом устройстве.</p>
          <h3 class="mini-h">${RATE_Q('сейчас')}</h3>
          ${sliderHTML(RATE_Q('сейчас'), st.before)}
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button>
            <button class="btn btn-ghost btn-wide" type="button" data-skip disabled>Пропустить оценку</button>
            <button class="link-btn" type="button" data-nowrite>Не хочу писать</button>
          </div>`);
        const f = $('#criticField', s), next = $('[data-next]', s), skip = $('[data-skip]', s);
        f.value = st.critic;
        const upd = () => { next.disabled = skip.disabled = !f.value.trim(); };
        f.addEventListener('input', upd);
        bindSlider(s, v => { st.before = v; });
        upd();
        next.addEventListener('click', () => { st.critic = f.value.trim(); palm(0); });
        skip.addEventListener('click', () => { st.critic = f.value.trim(); st.before = null; st.after = null; palm(0); });
        $('[data-nowrite]', s).addEventListener('click', () => { st.critic = ''; palm(0); });
      };
      const palm = i => {
        practiceCheckpoint('voice:palm:' + i, () => palm(i));
        clearTimeout(timer);
        const x = PALM[i], last = i === PALM.length - 1;
        const s = screen(host, `
          <p class="q-period"><span>Шаг 2 из 4 · ${i + 1} из ${PALM.length}</span></p>
          <h2 class="sh-h sh-h-sm" data-focus>Ладонь на сердце</h2>
          <p class="sh-lead">Положи ладонь на сердце или на щёку, как приятнее. Говори про себя, медленно. Слова можно заменить своими.</p>
          <div class="kind-card"><p>${esc(x.t)}</p></div>
          <p class="sh-lead">${esc(x.d)}</p>
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next>${last ? 'К ответу другу' : 'Дальше'}</button>
            <button class="link-btn" type="button" data-prev>Назад</button>
          </div>`);
        $('[data-next]', s).addEventListener('click', () => (last ? friend() : palm(i + 1)));
        $('[data-prev]', s).addEventListener('click', () => (i ? palm(i - 1) : critic()));
      };
      const friend = () => {
        practiceCheckpoint('voice:friend', () => friend());
        clearTimeout(timer);
        const s = screen(host, `
          <p class="q-period"><span>Шаг 3 из 4</span></p>
          ${st.critic ? `<blockquote class="voice-quote" data-label="слова критика:">${esc(st.critic)}</blockquote>` : ''}
          <h2 class="sh-h sh-h-sm" data-focus>${st.critic ? 'Представь, что так о себе говорит близкий человек' : 'Представь, что близкий человек чувствует то же, что и ты сейчас'}</h2>
          <p class="sh-lead">${st.critic ? 'Что ты ему ответишь?' : 'Что ты ему скажешь?'} Можно начать с подсказки — нажми, и она добавится.</p>
          <div class="hint-chips voice-chips">${PHRASES.map((x, i) => `<button class="hint-chip" type="button" data-h="${i}">${esc(x)}</button>`).join('')}</div>
          <label class="sr-only" for="friendField">Ответ другу</label>
          <textarea class="field" id="friendField" rows="5"></textarea>
          <p class="privacy">Текст остаётся только на этом устройстве.</p>
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button>
            <button class="link-btn" type="button" data-prev>Назад</button>
          </div>`);
        const f = $('#friendField', s), next = $('[data-next]', s);
        f.value = st.friend;
        const upd = () => { next.disabled = !f.value.trim(); };
        f.addEventListener('input', upd);
        $$('[data-h]', s).forEach(b => b.addEventListener('click', () => {
          const t = PHRASES[+b.dataset.h];
          f.value = (f.value.trim() ? f.value.trim() + ' ' : '') + t;
          b.classList.add('used');
          upd();
        }));
        upd();
        $('[data-prev]', s).addEventListener('click', () => { st.friend = f.value; palm(PALM.length - 1); });
        next.addEventListener('click', () => { st.friend = f.value.trim(); read(); });
      };
      const read = () => {
        practiceCheckpoint('voice:read', () => read());
        const s = screen(host, `
          <p class="q-period"><span>Шаг 4 из 4</span></p>
          <h2 class="sh-h sh-h-sm" data-focus>Прочитай это медленно. Теперь — себе.</h2>
          <div class="kind-card"><p>${esc(st.friend)}</p></div>
          ${st.before === null ? '' : `<div data-after>
            <h3 class="mini-h">${RATE_Q('теперь')}</h3>
            ${sliderHTML(RATE_Q('теперь'), st.after)}
            ${ratingHTML()}
          </div>`}
          <div class="sh-actions">
            ${st.before === null ? '' : '<button class="btn btn-ghost btn-wide" type="button" data-skip-after>Пропустить оценку</button>'}
            <button class="btn btn-ghost btn-wide" type="button" data-save>Сохранить фразу на устройстве</button>
            <button class="btn btn-primary btn-wide" type="button" data-done>Готово</button>
          </div>`);
        practiceStepBack = friend;
        if (Snd.on) AudioKit.chime(523.25, { gain: .07 });
        const afterBox = $('[data-after]', s);
        if (afterBox) {
          const res = ratingView($('[data-result]', s));
          res.set(st.before, st.after, false);
          bindSlider(afterBox, v => {
            st.after = v;
            clearTimeout(diffTimer);
            diffTimer = setTimeout(() => res.set(st.before, st.after, true), 500);
          });
          $('[data-skip-after]', s).addEventListener('click', () => {
            clearTimeout(diffTimer);
            st.after = null;
            afterBox.remove();
            $('[data-skip-after]', s).remove();
            $('[data-save]', s).focus();
          });
        }
        const save = $('[data-save]', s);
        save.addEventListener('click', () => withLimit('vdoh-voice', () => {
          const list = jget('vdoh-voice', []);
          if (!jset('vdoh-voice', [st.friend, ...list.filter(x => x !== st.friend)])) return;
          save.disabled = true; save.textContent = 'Сохранено';
          toast('Фраза сохранена в «Моём».');
        }));
        $('[data-done]', s).addEventListener('click', done);
      };
      critic();
      return () => { clearTimeout(timer); clearTimeout(diffTimer); };
    },

    compass(p, host, done) {
      let situation = '', timer = null;
      const Q = [
        { q: 'О чём это чувство?', a: [['О конкретном поступке — или о том, что не сделано', 1], ['Скорее о том, какой я вообще', 'shame']] },
        { q: 'Был ли тогда реальный выбор — с теми знаниями и силами, что были?', a: [['Да, выбор был', 2], ['Нет, выбора почти не было', 'other']] },
        { q: 'Чья это в основном ответственность?', a: [['Моя', 3], ['Общая', 3], ['Скорее чужая', 'other']] },
        { q: 'Можно ли сейчас что-то сделать: извиниться, исправить, возместить?', a: [['Да', 'fix'], ['Отчасти', 'fix'], ['Нет, уже нельзя', 'past']] }
      ];
      const T = {
        fix: { a: 0, title: 'Можно исправить', text: 'Похоже, эта вина по делу: она указывает на поступок, за который ты отвечаешь, и что-то ещё можно сделать. Это хорошая новость — значит, есть выход.', task: 'Какой один шаг можно сделать?', opts: ['Извиниться', 'Исправить то, что можно', 'Спросить, чем помочь'], ph: 'Мой шаг…' },
        other: { a: 90, title: 'Чужая ноша', text: 'Похоже, ты несёшь то, что не полностью зависело от тебя. Брать на себя чужую ответственность — частая ловушка у заботливых людей.', task: 'Допиши фразу — так ноша возвращается на своё место:', ph: 'Это не только моя ответственность, потому что…' },
        shame: { a: 180, title: 'Стыд за себя', text: 'Похоже, дело не в конкретном поступке, а в ощущении «со мной что-то не так». Это уже не вина, а стыд. Исправить его поступком нельзя — ему нужна поддержка, а не наказание.' },
        past: { a: 270, title: 'Уже не изменить', text: 'Похоже, ответственность правда была, но исправить уже ничего нельзя. Так бывает. Вина может стать опытом, а не бесконечным наказанием.', task: 'Что ты возьмёшь с собой на будущее?', ph: 'В следующий раз я…' }
      };
      const start = () => {
        practiceCheckpoint('compass:start', () => start());
        clearTimeout(timer);
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Что случилось?</h2>
          <p class="sh-lead">Опиши ситуацию парой слов. Это необязательно — можно просто держать её в голове.</p>
          <label class="sr-only" for="guiltField">Ситуация</label>
          <textarea class="field" id="guiltField" rows="3"></textarea>
          <p class="privacy">Текст остаётся только на этом устройстве.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>К вопросам</button></div>`);
        const f = $('#guiltField', s); f.value = situation;
        $('[data-next]', s).addEventListener('click', () => { situation = f.value.trim(); ask(0, []); });
      };
      const ask = (k, path) => {
        clearTimeout(timer);
        setProgress((k + 1) / (Q.length + 1));
        const it = Q[k];
        practiceCheckpoint('compass:ask' + ':' + k, () => ask(k, path));
        const s = screen(host, `
          <p class="q-period"><span>Вопрос ${k + 1}</span></p>
          <h2 class="q-text" style="min-height:0" data-focus>${esc(it.q)}</h2>
          <div class="opts opts-quiz">${it.a.map((o, j) => `<button class="opt" type="button" data-a="${j}"><span class="opt-key" aria-hidden="true">${j + 1}</span>${esc(o[0])}</button>`).join('')}</div>
          <div class="q-nav"><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        $$('[data-a]', s).forEach(b => b.addEventListener('click', () => {
          b.classList.add('sel');
          const go = it.a[+b.dataset.a][1];
          clearTimeout(timer);
          timer = setTimeout(() => (typeof go === 'number' ? ask(go, [...path, k]) : result(go, k, path)), 260);
        }));
        $('[data-prev]', s).addEventListener('click', () => (path.length ? ask(path[path.length - 1], path.slice(0, -1)) : start()));
      };
      const result = (key, k, path) => {
        practiceCheckpoint('compass:result' + ':' + key, () => result(key, k, path));
        setProgress(1);
        const r = T[key];
        const s = screen(host, `
          <div class="compass" aria-hidden="true">
            <svg viewBox="-30 0 260 200">
              <circle cx="100" cy="100" r="78" class="c-ring"/>
              <circle cx="100" cy="100" r="60" class="c-ring c-ring-in"/>
              ${[0, 90, 180, 270].map(d => `<path class="c-tick${d === r.a ? ' on' : ''}" d="M100 18v10" transform="rotate(${d} 100 100)"/>`).join('')}
              <text x="100" y="12" class="c-lab${r.a === 0 ? ' on' : ''}">исправить</text>
              <text x="188" y="104" class="c-lab start${r.a === 90 ? ' on' : ''}">чужое</text>
              <text x="100" y="198" class="c-lab${r.a === 180 ? ' on' : ''}">стыд</text>
              <text x="12" y="104" class="c-lab end${r.a === 270 ? ' on' : ''}">прошлое</text>
              <g class="c-needle" style="--a:${r.a}deg"><path d="M100 36l9 64-9 64-9-64z"/><path class="c-north" d="M100 36l9 64h-18z"/></g>
              <circle cx="100" cy="100" r="5" class="c-pin"/>
            </svg>
          </div>
          <h2 class="sh-h" data-focus>${esc(r.title)}</h2>
          ${situation ? `<p class="sit-line">${esc(situation)}</p>` : ''}
          <p class="sh-lead">${esc(r.text)}</p>
          ${r.task ? `<h3 class="mini-h">${esc(r.task)}</h3>
            ${r.opts ? `<div class="hint-chips">${r.opts.map((o, i) => `<button class="hint-chip" type="button" data-o="${i}">${esc(o)}</button>`).join('')}</div>` : ''}
            <label class="sr-only" for="stepField">${esc(r.task)}</label>
            <textarea class="field" id="stepField" rows="3" placeholder="${esc(r.ph)}"></textarea>
            <p class="privacy">Текст остаётся только на этом устройстве.</p>` : ''}
          <div class="sh-actions">
            ${key === 'shame' ? '<button class="btn btn-primary btn-wide" type="button" data-voice>Перейти к «Голосу поддержки»</button>' : ''}
            <button class="btn ${key === 'shame' ? 'btn-ghost' : 'btn-primary'} btn-wide" type="button" data-done>Готово</button>
            <button class="link-btn" type="button" data-again>Пройти заново</button>
          </div>`);
        practiceStepBack = () => ask(k, path);
        requestAnimationFrame(() => requestAnimationFrame(() => $('.compass', s).classList.add('set')));
        if (Snd.on) AudioKit.chime(440, { delay: .9, gain: .07 });
        const f = $('#stepField', s);
        if (f && r.ph.endsWith('…') && !r.opts) { f.value = r.ph.slice(0, -1) + ' '; f.placeholder = ''; }
        $$('[data-o]', s).forEach(b => b.addEventListener('click', () => { f.value = r.opts[+b.dataset.o]; tapFocus(f); }));
        const v = $('[data-voice]', s);
        if (v) v.addEventListener('click', () => openPractice('voice'));
        $('[data-done]', s).addEventListener('click', done);
        $('[data-again]', s).addEventListener('click', () => ask(0, []));
      };
      start();
      return () => clearTimeout(timer);
    },

    letter(p, host, done) {
      let to = '', kind = null, text = '', line = '', timer = null, off = 0;
      const KINDS = ['Человеку', 'Себе в прошлом', 'Тому, кого больше нет'];
      const NAMED = [0, 2];
      const STARTS = [
        ['Мне было больно, когда…', 'Мне так и не удалось сказать…', 'Я злюсь, потому что…', 'Мне хотелось, чтобы ты…', 'Сейчас я понимаю, что…', 'Я отпускаю…'],
        ['Тебе тогда было трудно, потому что…', 'Тебе тогда нужно было…', 'Я хочу тебе сказать…', 'Тогда у тебя не было сил на…', 'Сейчас я понимаю, что…', 'Я отпускаю…'],
        ['Мне тебя не хватает, когда…', 'Мне так и не удалось сказать…', 'Мне жаль, что…', 'Спасибо за…', 'Я помню, как…', 'Мне хотелось бы, чтобы…']
      ];
      const LEADS = {
        burn: 'Всё, что хотелось сказать, сказано.',
        erase: 'Письмо стёрто, но слова уже были написаны.',
        save: 'Письмо сохранено на этом устройстве, его можно перечитать в «Моём».'
      };
      const NEXT = [['voice', 'когда нужно мягче к себе'], ['exhale', 'когда внутри неспокойно']];
      const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      const head = () => `<div class="lp-head"><p class="lp-to">Кому: ${esc(to || KINDS[kind].toLowerCase())}</p><p class="lp-date">${esc(date)}</p></div>`;
      const addressee = () => {
        practiceCheckpoint('letter:addressee', () => addressee());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Кому это письмо?</h2>
          <p class="sh-note">Если в письме всплывает что-то очень тяжёлое, например насилие или травма, можно остановиться в любой момент. С такими темами лучше работать вместе с психологом.</p>
          <div class="opts">${KINDS.map((k, i) => `<button class="opt${kind === i ? ' sel' : ''}" type="button" data-k="${i}">${esc(k)}</button>`).join('')}</div>
          <div data-name${NAMED.includes(kind) ? '' : ' hidden'}>
            <label class="mini-h" for="toField">Кому именно будешь писать?</label>
            <input class="field field-line" id="toField" type="text" autocomplete="off" maxlength="60">
          </div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Написать письмо</button></div>`);
        const f = $('#toField', s), next = $('[data-next]', s), name = $('[data-name]', s);
        f.value = to;
        $$('[data-k]', s).forEach(b => b.addEventListener('click', () => {
          if (kind !== +b.dataset.k) off = 0;
          kind = +b.dataset.k;
          $$('[data-k]', s).forEach(x => x.classList.toggle('sel', x === b));
          name.hidden = !NAMED.includes(kind);
          next.disabled = false;
        }));
        next.disabled = kind === null;
        next.addEventListener('click', () => { to = NAMED.includes(kind) ? f.value.trim() : ''; write(); });
      };
      const write = () => {
        practiceCheckpoint('letter:write', () => write());
        clearTimeout(timer);
        const s = screen(host, `
          <div class="lp">
            ${head()}
            <label class="sr-only" for="letterField">Текст письма</label>
            <textarea class="letter-field lp-ruled" id="letterField" rows="9" placeholder="Пиши как пишется…"></textarea>
            <p class="lp-count" data-hint aria-live="polite"></p>
          </div>
          <p class="privacy">Текст остаётся только на этом устройстве. Сохранить его или нет, решишь в конце.</p>
          <p class="mini-h">Если застрянешь — начни с фразы:</p>
          <div class="hint-chips hint-row letter-chips" data-chips></div>
          <button class="link-btn" type="button" data-more-s>Другие фразы</button>
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next disabled>Дописано</button>
            <button class="link-btn" type="button" data-prev>Назад</button>
          </div>`);
        const f = $('#letterField', s), next = $('[data-next]', s), hint = $('[data-hint]', s), chips = $('[data-chips]', s);
        f.value = text;
        const upd = () => {
          const n = f.value.trim() ? f.value.trim().split(/\s+/).length : 0;
          next.disabled = !n;
          hint.textContent = n ? `${n} ${plural(n, ['слово', 'слова', 'слов'])}` : '';
        };
        const list = STARTS[kind];
        const showChips = () => {
          chips.innerHTML = list.map((t, i) => `<button class="hint-chip${(i - off + list.length) % list.length < 3 ? '' : ' chip-off'}" type="button" data-s="${i}">${esc(t)}</button>`).join('');
          $$('[data-s]', chips).forEach(b => b.addEventListener('click', () => {
            const t = list[+b.dataset.s].replace('…', ' ');
            f.value = f.value.trim() ? f.value.replace(/\s*$/, '') + '\n\n' + t : t;
            f.focus(); f.setSelectionRange(f.value.length, f.value.length);
            upd();
          }));
        };
        showChips();
        $('[data-more-s]', s).addEventListener('click', () => { off = (off + 3) % list.length; showChips(); });
        f.addEventListener('input', upd);
        upd();
        $('[data-prev]', s).addEventListener('click', () => { text = f.value; addressee(); });
        next.addEventListener('click', () => { text = f.value.trim(); lineStep(); });
      };
      const lineStep = () => {
        practiceCheckpoint('letter:line', () => lineStep());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>P. S. к письму</h2>
          <p class="sh-lead">Как в конце настоящего письма: одна строка о том, что сейчас важно. Вывод, мысль или состояние. Например: «Всё ещё злюсь, и это нормально». Письмо сохранишь или сожжёшь, и строка пойдёт вместе с ним.</p>
          <label class="mini-h" for="lineField">Твой постскриптум — по желанию</label>
          <input class="field field-line" id="lineField" type="text" autocomplete="off" maxlength="200">
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next>Дальше</button>
            <button class="link-btn" type="button" data-prev>Назад</button>
          </div>`);
        practiceStepBack = write;
        const f = $('#lineField', s);
        f.value = line;
        $('[data-prev]', s).addEventListener('click', () => { line = f.value.trim(); write(); });
        $('[data-next]', s).addEventListener('click', () => { line = f.value.trim(); finish(); });
      };
      const after = how => {
        const recs = NEXT.map(([id, why]) => ({ p: byId[id], why })).filter(r => r.p && !Hidden.has(r.p.id));
        done({
          lead: `${LEADS[how]} Заметь, что изменилось внутри.`,
          html: (how === 'save' ? '<button class="link-btn" type="button" data-mine-letters>Открыть письма в «Моём»</button>' : '')
            + (recs.length ? `<h3 class="rec-h">Что может помочь дальше</h3>${recListHTML(recs)}` : ''),
          bind(s) {
            $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec)));
            const m = $('[data-mine-letters]', s);
            if (m) m.addEventListener('click', () => sheetToMine('/moe/saved/letter/'));
          }
        });
      };
      const finish = () => {
        if (!text) { write(); return; }
        practiceCheckpoint('letter:finish', () => finish());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Что сделать с письмом?</h2>
          <div class="paper lp" data-paper>${head()}<div class="lp-ruled lp-body">${paperHTML(text, line)}</div></div>
          <p class="letter-gone" data-gone aria-live="polite"></p>
          <div data-acts>
            <div class="sh-actions">
              <button class="btn btn-primary btn-wide" type="button" data-burn>Сжечь</button>
              <button class="btn btn-ghost btn-wide" type="button" data-save>Сохранить на устройстве</button>
              <button class="btn btn-ghost btn-wide" type="button" data-erase>Просто стереть</button>
            </div>
          </div>`);
        practiceStepBack = lineStep;
        const paper = $('[data-paper]', s), acts = $('[data-acts]', s), gone = $('[data-gone]', s);
        $('[data-save]', s).addEventListener('click', () => withLimit('vdoh-letters', () => {
          const list = jget('vdoh-letters', []);
          list.unshift({ to: to || KINDS[kind].toLowerCase(), text, ...(line ? { line } : {}), t: Date.now() });
          if (!jset('vdoh-letters', list)) return;
          toast('Письмо сохранено на этом устройстве.');
          after('save');
        }));
        $('[data-erase]', s).addEventListener('click', () => {
          text = ''; line = '';
          forgetPracticeDrafts();
          after('erase');
        });
        $('[data-burn]', s).addEventListener('click', () => {
          acts.hidden = true;
          const ms = burnPaper(paper);
          if (Snd.on) AudioKit.tone(180, { dur: 2.6, gain: .03 });
          text = ''; line = '';
          forgetPracticeDrafts();
          timer = setTimeout(() => {
            gone.textContent = 'Письмо сгорело. Можно выдохнуть.';
            requestAnimationFrame(() => gone.classList.add('show'));
            timer = setTimeout(() => after('burn'), 2600);
          }, ms);
        });
      };
      addressee();
      return () => clearTimeout(timer);
    },

    wave(p, host, done) {
      const WHAT = ['Купить', 'Съесть', 'Закурить или выпить', 'Сорваться на кого-то', 'Другое'];
      const TIPS = [
        'Заметь, где в теле ощущается желание: в руках, в груди, в животе.',
        'Желание — не приказ. Его можно просто наблюдать.',
        'Дыши медленно: выдох чуть длиннее вдоха.',
        'Волна поднимается и спадает сама. Задача — только переждать.',
        'Если мысли уговаривают «ну один раз можно» — просто отметь: вот мысль.',
        'Каждая выдержанная минута уже считается.'
      ];
      const BRANCH = [
        { cta: 'Разобраться в желании', head: 'Пара вопросов о покупке', item: 'Что именно хочется купить?', q: [
          ['q1', 'Через месяц это будет нужно?', ['Да, точно', 'Сложно сказать', 'Скорее нет']],
          ['q2', 'Есть ли дома что-то похожее?', ['Нет', 'Есть, но хочется новое', 'Да']],
          ['q3', 'Хочется купить, чтобы стало легче?', ['Нет, это просто нужно', 'Отчасти', 'Да, похоже на то'], 'Скука, грусть, усталость, тревога — частые причины внезапных покупок.']] },
        { cta: 'Разобраться в желании', head: 'Пара вопросов о еде', item: 'Что хочется съесть?', q: [
          ['q1', 'Когда была последняя еда?', ['Меньше трёх часов назад', 'Три–пять часов назад', 'Больше пяти часов назад']],
          ['q2', 'Что хочется?', ['Обычная еда подойдёт', 'Чего-то определённого: сладкого, жирного, хрустящего', 'Просто что-нибудь жевать']],
          ['q3', 'Что было перед тем, как потянуло?', ['Стресс, тревога или злость', 'Скука или усталость', 'Грусть или одиночество', 'Ничего особенного, просто голодно']]] },
        { cta: 'Разобраться в желании', head: 'Пара вопросов о желании', q: [
          ['q1', 'Что сейчас происходит?', ['Стресс или тревога', 'Усталость или скука', 'Компания или привычная ситуация', 'Ничего особенного, просто привычка']],
          ['q2', 'Чего ожидаешь от курения или алкоголя?', ['Снять напряжение', 'Отвлечься', 'Расслабиться, заслужить отдых', 'Не знаю']],
          ['q3', 'Это совпадает с тем, как хочется вести себя сегодня?', ['Да, это мой осознанный выбор', 'Сомневаюсь', 'Нет, хочу обойтись без этого']]] },
        { cta: 'Разобраться в порыве', head: 'Пара вопросов о порыве', q: [
          ['q1', 'Что хочется сделать?', ['Сказать резкое', 'Написать резкое сообщение', 'Хлопнуть дверью и уйти', 'Другое']],
          ['q2', 'Чего хочется от этого человека или ситуации?', ['Чтобы услышали', 'Чтобы перестали', 'Чтобы стало легче', 'Не знаю']],
          ['q3', 'Что будет, если позволишь себе сорваться?', ['Станет легче', 'Станет хуже: вина или ссора', 'Не знаю']]] }
      ];
      const qs = () => (BRANCH[st.what] || {}).q || [];
      const TOTAL = 600, NUDGE = 120;
      const st = { what: null, item: '', before: null, marks: [], after: null, sum: '', q1: '', q2: '', q3: '' };
      let stop = null;
      const points = () => [...(st.before === null ? [] : [{ t: 0, v: st.before }]), ...st.marks, ...(st.after ? [st.after] : [])];
      const graphHTML = (pts, now) => {
        const X = t => 14 + 298 * Math.min(1, t / TOTAL), Y = v => 160 - v * 14;
        const last = pts[pts.length - 1];
        const line = pts.length > 1 ? `<path class="wg-user" d="${pts.map((m, i) => `${i ? 'L' : 'M'}${X(m.t).toFixed(1)} ${Y(m.v).toFixed(1)}`).join('')}"/>` : '';
        const ext = now !== null && last ? `<path class="wg-ext" d="M${X(last.t).toFixed(1)} ${Y(last.v).toFixed(1)}L${X(now).toFixed(1)} ${Y(last.v).toFixed(1)}"/>` : '';
        const dots = pts.map(m => `<circle class="wg-dot" cx="${X(m.t).toFixed(1)}" cy="${Y(m.v).toFixed(1)}" r="9"/><text class="wg-num" x="${X(m.t).toFixed(1)}" y="${(Y(m.v) + 3.8).toFixed(1)}" text-anchor="middle">${m.v}</text>`).join('');
        const cur = now === null ? '' : `<circle class="wg-now" cx="${X(now).toFixed(1)}" cy="${Y(last ? last.v : 0).toFixed(1)}" r="6"/>`;
        return `<svg viewBox="0 0 320 190" aria-hidden="true">
          <path class="wg-axis" d="M14 20V160H312"/>
          <path class="wg-ideal" d="M14 62C34 42 52 38 76 40C150 46 230 88 310 94"/>
          <text class="wg-small" x="62" y="30" text-anchor="middle">пик</text><text class="wg-small" x="252" y="66" text-anchor="middle">спад</text>
          ${line}${ext}${dots}${cur}
          <text class="wg-small" x="14" y="180">0</text><text class="wg-small" x="163" y="180" text-anchor="middle">5</text><text class="wg-small" x="312" y="180" text-anchor="end">10 мин</text>
        </svg>`;
      };
      const graphLabel = pts => `График силы желания за десять минут. Отметок: ${pts.length}.${pts.length ? ` Последняя: ${pts[pts.length - 1].v} из 10.` : ''}`;
      const start = () => {
        practiceCheckpoint('wave:start', () => start());
        if (stop) { stop(); stop = null; }
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Что тянет сделать?</h2>
          <div class="opts">${WHAT.map((w, i) => `<button class="opt${st.what === i ? ' sel' : ''}" type="button" data-w="${i}">${esc(w)}</button>`).join('')}</div>
          <div data-item hidden>
            <label class="mini-h" for="itemField" data-item-label>Что именно хочется купить?</label>
            <input class="field field-line" id="itemField" type="text" autocomplete="off">
          </div>
          <h3 class="mini-h">Насколько сильно сейчас?</h3>
          ${sliderHTML('Сила желания', st.before)}
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button>
            <button class="btn btn-ghost btn-wide" type="button" data-skip disabled>Пропустить оценку</button>
          </div>`);
        $('#itemField', s).value = st.item;
        const next = $('[data-next]', s), skip = $('[data-skip]', s), itemBox = $('[data-item]', s);
        const upd = () => {
          const br = BRANCH[st.what];
          next.disabled = st.what === null || st.before === null; skip.disabled = st.what === null;
          itemBox.hidden = !(br && br.item);
          if (br && br.item) $('[data-item-label]', s).textContent = br.item;
          next.textContent = st.what === null ? 'Дальше' : br ? br.cta : 'Наблюдать 10 минут';
        };
        $$('[data-w]', s).forEach(b => b.addEventListener('click', () => {
          if (st.what !== +b.dataset.w) { ['q1', 'q2', 'q3'].forEach(id => { st[id] = ''; }); st.sum = ''; }
          st.what = +b.dataset.w;
          $$('[data-w]', s).forEach(x => x.classList.toggle('sel', x === b));
          upd();
        }));
        bindSlider(s, v => { st.before = v; upd(); });
        upd();
        const go = () => { st.item = $('#itemField', s).value.trim(); if (BRANCH[st.what]) questions(); else ride(); };
        next.addEventListener('click', go);
        skip.addEventListener('click', () => { st.before = null; go(); });
      };
      const ride = () => {
        practiceCheckpoint('wave:ride', () => ride());
        st.marks = []; st.after = null;
        const s = screen(host, `
          <p class="wave-time" data-time>10:00</p>
          <p class="wave-tip" data-tip aria-live="polite">${esc(TIPS[0])}</p>
          <div class="wave-graph" data-graph role="img"></div>
          <div class="wave-check" data-check hidden></div>
          <button class="btn btn-ghost btn-wide wave-mark" type="button" data-mark>Отметить, как сейчас</button>
          <div class="run-controls">
            <button class="icon-btn" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
            <button class="btn btn-ghost" type="button" data-end>Волна спала</button>
          </div>`);
        practiceStepBack = start;
        const tEl = $('[data-time]', s), tipEl = $('[data-tip]', s), graph = $('[data-graph]', s), check = $('[data-check]', s), markBtn = $('[data-mark]', s), pauseBtn = $('[data-pause]', s);
        let t = 0, paused = false, lastTs = null, lastMark = 0, tipIdx = 0, drawn = -1;
        const draw = () => { const pts = points(); graph.innerHTML = graphHTML(pts, t); graph.setAttribute('aria-label', graphLabel(pts)); };
        const closeCheck = () => { check.hidden = true; markBtn.hidden = false; markBtn.focus({ preventScroll: true }); };
        markBtn.addEventListener('click', () => {
          check.innerHTML = `<h3 class="mini-h">Как сейчас?</h3>${sliderHTML('Сила желания сейчас', null)}
            <div class="wave-check-acts"><button class="btn btn-primary" type="button" data-log disabled>Записать</button><button class="btn btn-ghost" type="button" data-cancel>Отмена</button></div>`;
          const log = $('[data-log]', check);
          let value = null;
          bindSlider(check, v => { value = v; log.disabled = false; });
          log.addEventListener('click', () => {
            st.marks.push({ t: Math.round(t), v: value }); lastMark = t; drawn = -1;
            vib(12);
            if (value <= 2) setLabel(tipEl, 'Похоже, волна спадает. Можно закончить или побыть ещё немного.');
            closeCheck();
          });
          $('[data-cancel]', check).addEventListener('click', closeCheck);
          markBtn.hidden = true; check.hidden = false; check.classList.remove('rise'); void check.offsetWidth; check.classList.add('rise');
        });
        pauseBtn.addEventListener('click', () => { paused = !paused; pauseToggle(pauseBtn, paused); });
        $('[data-end]', s).addEventListener('click', () => { if (stop) stop(); stop = null; finalRate(t); });
        stop = loop((_, ts) => {
          const dt = lastTs === null ? 0 : Math.max(0, ts - lastTs);
          lastTs = ts;
          if (paused) return;
          t += dt;
          if (t >= TOTAL) { stop(); stop = null; vib([20, 60, 20]); if (Snd.on) AudioKit.chime(523.25, { gain: .07 }); finalRate(TOTAL); return; }
          tEl.textContent = fmtTime(TOTAL - t);
          setProgress(t / TOTAL);
          const idx = Math.floor(t / 40) % TIPS.length;
          if (idx !== tipIdx) { tipIdx = idx; setLabel(tipEl, TIPS[idx]); }
          markBtn.classList.toggle('nudge', t - lastMark >= NUDGE);
          const sec = Math.floor(t);
          if (sec !== drawn) { drawn = sec; draw(); }
        });
      };
      const finalRate = tEnd => {
        practiceCheckpoint('wave:final', () => finalRate(tEnd));
        setProgress(1);
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>${tEnd >= TOTAL ? 'Десять минут прошли' : 'Волна спала'}</h2>
          <p class="sh-lead">Отметь, насколько сильно желание сейчас. Это последняя точка на графике.</p>
          ${sliderHTML('Сила желания сейчас', st.after ? st.after.v : null)}
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-log${st.after ? '' : ' disabled'}>Записать</button>
            <button class="btn btn-ghost btn-wide" type="button" data-skip>Пропустить оценку</button>
          </div>`);
        practiceStepBack = start;
        const log = $('[data-log]', s);
        let value = st.after ? st.after.v : null;
        bindSlider(s, v => { value = v; log.disabled = false; });
        const next = () => summary();
        log.addEventListener('click', () => { st.after = { t: Math.round(tEnd), v: value }; next(); });
        $('[data-skip]', s).addEventListener('click', () => { st.after = null; next(); });
      };
      const questions = () => {
        practiceCheckpoint('wave:questions', () => questions());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>${esc(BRANCH[st.what].head)}</h2>
          <p class="sh-lead">Отвечай честно, без оценки. Ответы вернутся в итоге, рядом с волной.</p>
          ${qs().map(([id, title, opts, note]) => `<h3 class="mini-h">${esc(title)}</h3>${note ? `<p class="sh-note">${esc(note)}</p>` : ''}
            <div class="hint-chips" role="group" aria-label="${esc(title)}">${opts.map((o, i) => `<button class="hint-chip" type="button" data-q="${id}" data-o="${i}" aria-pressed="${st[id] === o}">${esc(o)}</button>`).join('')}</div>`).join('')}
          ${st.what === 0 ? `<label class="mini-h" for="sumField">Сколько стоит? Необязательно</label>
          <input class="field field-line" id="sumField" type="number" inputmode="numeric" min="0" placeholder="0">` : ''}
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Наблюдать 10 минут</button><button class="link-btn" type="button" data-skip>Пропустить вопросы</button></div>`);
        practiceStepBack = start;
        const sum = $('#sumField', s), next = $('[data-next]', s);
        if (sum) sum.value = st.sum;
        const upd = () => { next.disabled = !qs().every(([id]) => st[id]); };
        $$('[data-q]', s).forEach(b => b.addEventListener('click', () => {
          const q = qs().find(x => x[0] === b.dataset.q);
          st[q[0]] = q[2][+b.dataset.o];
          $$(`[data-q="${q[0]}"]`, s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          upd();
        }));
        upd();
        const go = () => { st.sum = sum ? sum.value : ''; ride(); };
        next.addEventListener('click', go);
        $('[data-skip]', s).addEventListener('click', () => { qs().forEach(([id]) => { st[id] = ''; }); go(); });
      };
      const finalRateBack = () => finalRate(st.after ? st.after.t : TOTAL);
      const insight = () => {
        const answered = qs().length && qs().every(([id]) => st[id]);
        if (!answered) return { text: '', recs: [], help: '' };
        const o = i => qs()[i][2];
        if (st.what === 0) {
          const feel = st.q3 !== o(2)[0];
          const notes = [st.q1 === o(0)[2] && 'Через месяц это, похоже, уже не понадобится.', st.q2 === o(1)[2] && 'Похожее дома уже есть.', feel && 'Похоже, покупка должна помочь с настроением. Можно позаботиться о нём иначе.'].filter(Boolean);
          return { text: notes.length ? notes.join(' ') : 'По ответам похоже, что вещь правда нужна. Пауза поможет в этом убедиться.', recs: feel ? [['jar', 'когда нужно, чтобы всё улеглось само'], ['shake', 'когда хочется выплеснуть напряжение движением'], ['wheel', 'когда нужно понять, чего на самом деле хочется']] : [], help: '' };
        }
        if (st.what === 1) {
          const emotion = st.q3 !== o(2)[3], hunger = st.q1 !== o(0)[0] && st.q2 === o(1)[0];
          const text = hunger && !emotion ? 'Похоже на настоящий голод. Спокойно поесть — хорошее решение, без вины.'
            : emotion && !hunger ? 'Похоже, тянет не столько еда, сколько способ справиться с чувством. Можно сначала побыть с ним, а потом решить про еду.'
            : emotion && hunger ? 'Похоже, тут и голод, и чувства. Можно сначала поесть спокойно, а потом заметить, что осталось.'
            : 'Похоже, это скорее привычка или вкус. Можно переждать волну и решить про еду после.';
          return { text, recs: emotion ? [['wheel', 'когда нужно понять, что за чувство'], ['jar', 'когда нужно, чтобы всё улеглось само'], ['voice', 'когда после еды хочется ругать себя']] : [], help: '' };
        }
        if (st.what === 2) {
          const why = st.q1 === o(0)[0] ? 'За желанием, похоже, стоит напряжение: его можно снизить иначе, например дыханием.'
            : st.q1 === o(0)[1] ? 'За желанием, похоже, стоит усталость или скука: помогает смена обстановки или небольшое движение.'
            : 'Это похоже на привычную связку: сигнал и действие. Пауза её размыкает.';
          const text = ['Желание — это волна: она спадает, даже если ничего не делать.', why, st.q3 !== o(2)[0] && 'Ты уже на половине пути: осталось переждать волну.'].filter(Boolean).join(' ');
          return { text, recs: [['sigh', 'когда нужно быстро сбавить обороты'], ['jar', 'когда нужно, чтобы всё улеглось само'], ['ground', 'когда нужно вернуться в «здесь и сейчас»']], help: 'Если желание возвращается очень часто и с ним трудно справляться, расскажи об этом специалисту.' };
        }
        const text = st.q3 === o(2)[1] ? 'Ты уже знаешь, чем это обычно заканчивается. Пока волна спадает, ничего не случится, а сказать можно позже, спокойнее.'
          : st.q2 === o(1)[0] ? 'Хочется, чтобы тебя услышали. Это можно сказать спокойно, когда волна спадёт.'
          : 'Порыв — тоже волна: она спадает, а что и как сказать, можно решить потом.';
        return { text, recs: [['timeout', 'когда нужно остыть до разговора'], ['ask', 'когда нужно сказать о своём спокойно']], help: 'Если волна не спадает или страшно за себя или другого человека, открой «Где получить помощь».' };
      };
      const summary = () => {
        practiceCheckpoint('wave:summary', () => summary());
        const b = st.before, a = st.after ? st.after.v : null, both = b !== null && a !== null, better = both && a < b;
        const buy = st.what === 0, ins = insight(), answered = ins.text !== '';
        const diff = both ? (better ? `Было ${b}, стало ${a}. Желание правда менялось, и это видно.` : `Было ${b}, сейчас ${a}. Иногда волна держится дольше десяти минут. Можно переждать ещё раз или отвлечься на что-то другое.`) : '';
        const text = [diff, ins.text].filter(Boolean).join(' ') || 'Волна прошла, а решение осталось за тобой.';
        const pts = points();
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>${both ? (better ? 'Волна спадает' : 'Волна ещё здесь') : 'Волна позади'}</h2>
          <div class="wave-graph" role="img" aria-label="${esc(graphLabel(pts))}">${graphHTML(pts, null)}</div>
          <div class="kind-card"><p>${esc(text)}</p></div>
          ${answered ? `<h3 class="mini-h">Твои ответы</h3><dl class="wave-answers">${qs().map(([id, title]) => `<div><dt>${esc(title)}</dt><dd>${esc(st[id])}</dd></div>`).join('')}${buy && +st.sum ? `<div><dt>Сколько стоит</dt><dd>${+st.sum} ₽</dd></div>` : ''}</dl>` : ''}
          ${ins.recs.length ? recsHTML(ins.recs) : ''}
          ${ins.help ? `<p class="sh-note">${esc(ins.help)}</p>` : ''}
          <div class="sh-actions">
            ${buy ? '<button class="btn btn-primary btn-wide" type="button" data-defer>Отложить на 48 часов</button>' : ''}
            <button class="btn ${buy ? 'btn-ghost' : 'btn-primary'} btn-wide" type="button" data-done>Завершить</button>
            ${ins.help ? '<button class="btn btn-ghost btn-wide" type="button" data-help>Где получить помощь</button>' : ''}
          </div>`);
        practiceStepBack = finalRateBack;
        const d = $('[data-defer]', s);
        if (d) d.addEventListener('click', () => {
          const list = jget('vdoh-deferred', []);
          list.push({ what: st.item || 'Покупка', sum: Math.max(0, Math.round(+st.sum || 0)), until: Date.now() + 48 * 3600e3 });
          if (!jset('vdoh-deferred', list)) return;
          toast('Отложено. Решение будет в «Моём».');
          done();
        });
        $('[data-done]', s).addEventListener('click', done);
        const hb = $('[data-help]', s); if (hb) hb.addEventListener('click', () => closeSheet(goHelp));
      };
      start();
      return () => { if (stop) stop(); };
    },

    dump(p, host, done) {
      let items = [], timers = [], runT = 0, savedRun = false, first = -1, step = '', when = 'today';
      const feel = { before: null, after: null };
      const lines = v => v.split('\n').map(x => x.trim()).filter(Boolean);
      const later = (f, ms) => timers.push(setTimeout(f, ms));
      const stop = () => { timers.forEach(clearTimeout); timers = []; };
      const doIdx = () => items.map((x, i) => x.k === 'do' ? i : -1).filter(i => i >= 0);
      const back = () => (doIdx().length ? pick() : rate(items.length - 1));
      const write = () => {
        stop();
        practiceCheckpoint('dump:write', () => write());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Что крутится в голове?</h2>
          <p class="sh-lead">Пиши как есть, по одной мысли на строку. Хватит и пяти-шести.</p>
          <label class="sr-only" for="dumpField">Мысли, по одной на строку</label>
          <textarea class="field" id="dumpField" rows="8" placeholder="Не успеваю с отчётом&#10;Неловко вышло вчера на встрече&#10;Записаться к врачу"></textarea>
          <p class="privacy">Текст остаётся только на этом устройстве.</p>
          <p class="field-hint" data-hint aria-live="polite"></p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Разобрать</button></div>`);
        const field = $('#dumpField', s), hint = $('[data-hint]', s), next = $('[data-next]', s);
        if (items.length) field.value = items.map(x => x.t).join('\n');
        const upd = () => {
          const n = lines(field.value).length;
          next.disabled = !n || n > DUMP.max;
          hint.textContent = !n ? '' : n > DUMP.max ? `Многовато: оставь до ${DUMP.max}` : `${n} ${plural(n, ['мысль', 'мысли', 'мыслей'])} из ${DUMP.max}`;
        };
        field.addEventListener('input', upd);
        upd();
        next.addEventListener('click', () => {
          const old = new Map(items.map(x => [x.t, x]));
          items = lines(field.value).map(t => old.get(t) || { t, k: '' });
          rateBefore();
        });
      };
      const rateBefore = () => {
        practiceCheckpoint('dump:feel', () => rateBefore());
        const q = 'Насколько сейчас забита голова?';
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>${q}</h2>
          <p class="sh-lead">Оценка нужна, чтобы сравнить после разбора. Она нигде не сохраняется.</p>
          ${sliderHTML(q, feel.before, 'ясная', 'сплошная каша')}
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-next${feel.before === null ? ' disabled' : ''}>Дальше</button>
            <button class="btn btn-ghost btn-wide" type="button" data-skip>Пропустить оценку</button>
            <button class="link-btn" type="button" data-prev>Изменить список</button>
          </div>`);
        const next = $('[data-next]', s);
        bindSlider(s, v => { feel.before = v; next.disabled = false; });
        next.addEventListener('click', () => rate(0));
        $('[data-skip]', s).addEventListener('click', () => { feel.before = feel.after = null; rate(0); });
        $('[data-prev]', s).addEventListener('click', write);
      };
      const rate = k => {
        stop();
        practiceCheckpoint('dump:rate:' + k, () => rate(k));
        const it = items[k];
        const s = screen(host, `
          <p class="q-period"><span>Мысль ${k + 1} из ${items.length}</span></p>
          <h2 class="q-text" data-focus>${esc(it.t)}</h2>
          <p class="sh-lead">Что с этим можно сделать?</p>
          <div class="opts">${DUMP.k.map(([id, name, sub]) => `<button class="opt dm-opt${it.k === id ? ' sel' : ''}" type="button" data-k="${id}"><span><b>${name}</b><small>${sub}</small></span></button>`).join('')}</div>
          <div class="q-nav"><button class="link-btn" type="button" data-back>${k ? 'Предыдущая мысль' : 'Назад'}</button></div>`);
        $$('[data-k]', s).forEach(b => b.addEventListener('click', () => {
          $$('[data-k]', s).forEach(x => x.classList.toggle('sel', x === b));
          it.k = b.dataset.k; vib(10);
          stop();
          later(() => (k + 1 < items.length ? rate(k + 1) : (doIdx().length ? pick() : summary())), 240);
        }));
        $('[data-back]', s).addEventListener('click', () => (k ? rate(k - 1) : rateBefore()));
      };
      const pick = () => {
        stop();
        const ids = doIdx();
        if (!ids.includes(first)) first = ids.length === 1 ? ids[0] : -1;
        practiceCheckpoint('dump:pick', () => pick());
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>С чего начнёшь?</h2>
          <p class="sh-lead">${ids.length > 1 ? 'Выбери одно дело' : 'Вот твоё дело'} и придумай самый первый шаг — такой, чтобы хватило пяти минут. Остальное подождёт.</p>
          ${ids.length > 1 ? `<div class="opts">${ids.map(i => `<button class="opt${i === first ? ' sel' : ''}" type="button" data-i="${i}"><span>${esc(items[i].t)}</span></button>`).join('')}</div>` : `<div class="voice-quote dm-quote">${esc(items[ids[0]].t)}</div>`}
          <label class="mini-h" for="dumpStep">Первый шаг. Необязательно</label>
          <input class="field field-line" id="dumpStep" type="text" maxlength="120" autocomplete="off" placeholder="Например: открыть файл и написать план" value="${esc(step)}">
          <h3 class="mini-h">Когда?</h3>
          <div class="hint-chips" role="group" aria-label="Когда">${DUMP.w.map(([id, label]) => `<button class="hint-chip" type="button" data-w="${id}" aria-pressed="${id === when}">${label}</button>`).join('')}</div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next${first < 0 ? ' disabled' : ''}>Дальше</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const next = $('[data-next]', s), field = $('#dumpStep', s);
        $$('[data-i]', s).forEach(b => b.addEventListener('click', () => { first = +b.dataset.i; $$('[data-i]', s).forEach(x => x.classList.toggle('sel', x === b)); vib(10); next.disabled = false; }));
        $$('[data-w]', s).forEach(b => b.addEventListener('click', () => { when = b.dataset.w; $$('[data-w]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b))); vib(10); }));
        field.addEventListener('input', () => { step = field.value.trim(); });
        next.addEventListener('click', () => { step = field.value.trim(); summary(); });
        $('[data-prev]', s).addEventListener('click', () => rate(items.length - 1));
      };
      const persist = note => {
        const keep = items.map((x, i) => ({ x, i })).filter(({ x }) => x.k !== 'let');
        if (!keep.length) {
          if (savedRun) { const list = jget(DUMP.key, []).filter(x => x.t !== runT); if (jset(DUMP.key, list)) savedRun = false; }
          note(''); return;
        }
        const record = { t: runT || (runT = Date.now()), o: items.length - keep.length, items: keep.map(({ x, i }) => ({ t: x.t, k: x.k, ...(i === first ? { first: true, w: when, ...(step ? { s: step } : {}) } : {}) })) };
        const commit = () => {
          const list = jget(DUMP.key, []), at = list.findIndex(x => x.t === runT);
          const ok = at >= 0 ? (list[at] = { ...list[at], ...record }, jset(DUMP.key, list)) : jset(DUMP.key, [record, ...list]);
          savedRun = savedRun || ok; note(ok ? 'ok' : 'fail');
        };
        if (savedRun || !atLimit(DUMP.key)) commit();
        else askConfirm(LIMIT_TEXT, 'Заменить старейшую').then(yes => { if (yes) withReplace([DUMP.key], commit); else note('fail'); });
      };
      const summary = () => {
        stop();
        practiceCheckpoint('dump:summary', () => summary());
        const total = items.length, held = first >= 0, fi = held ? items[first] : null;
        const fq = 'Насколько сейчас забита голова?';
        const lead = held ? (total > 1 ? `Разложено ${total} ${plural(total, ['мысль', 'мысли', 'мыслей'])}. Сегодня нужна только одна — с неё и начнёшь. Остальное записано или отпущено.` : 'Сегодня начнёшь с этой мысли.')
          : `Разложено ${total} ${plural(total, ['мысль', 'мысли', 'мыслей'])}. Всё записано или отпущено — голове ничего не нужно держать прямо сейчас.`;
        const plates = DUMP.k.map(([k, name]) => {
          const list = items.map((x, i) => ({ t: x.t, k: x.k, first: i === first })).filter(x => x.k === k);
          if (!list.length) return '';
          return dumpPlate(k, name, list, k === 'let' ? `<p class="sh-lead" data-rest-text>Эти мысли можно отложить. Если они важны, они никуда не денутся — просто не обязательно держать их в голове прямо сейчас.</p><button class="btn btn-ghost" type="button" data-release>Отпустить</button>` : '');
        }).join('');
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Твой план</h2>
          <p class="sh-lead">${esc(lead)}</p>
          ${fi ? `<div class="tr-card tr-now dm-first"><h3>Начни с этого · ${esc(dumpLabel(DUMP.w, when).toLowerCase())}</h3><p>${esc(step || fi.t)}</p><small>${step ? `Из мысли: «${esc(fi.t)}». ` : ''}Хватит пяти минут.</small></div>` : ''}
          ${plates}
          ${feel.before === null ? '' : `<div class="pl pl-rate" data-after>
            <h3 class="mini-h">${fq}</h3>
            ${sliderHTML(fq, feel.after, 'ясная', 'сплошная каша')}
            ${ratingHTML('ясная', 'сплошная каша')}
            <button class="btn btn-ghost btn-wide" type="button" data-skip-after>Пропустить оценку</button>
          </div>`}
          <p class="tr-saved" data-saved hidden><i aria-hidden="true"></i><span></span></p>
          <div class="sh-actions"><button class="btn btn-ghost btn-wide" type="button" data-copy>Скопировать план</button><button class="btn btn-primary btn-wide" type="button" data-done>Завершить</button></div>`);
        practiceStepBack = back;
        const saved = $('[data-saved]', s);
        persist(state => {
          if (!s.isConnected || !saved) return;
          saved.hidden = !state;
          $('span', saved).textContent = state === 'ok' ? 'Сохранено в «Моё → Выгрузки мыслей»' : 'Не сохранено. План можно скопировать.';
          saved.classList.toggle('dm-unsaved', state === 'fail');
        });
        const afterBox = $('[data-after]', s);
        if (afterBox) {
          let diffTimer = null;
          const res = ratingView($('[data-result]', s), 'Путаница');
          res.set(feel.before, feel.after, false);
          bindSlider(afterBox, v => {
            feel.after = v; clearTimeout(diffTimer);
            diffTimer = setTimeout(() => res.set(feel.before, feel.after, true), 500);
          });
          $('[data-skip-after]', s).addEventListener('click', () => { clearTimeout(diffTimer); feel.after = null; afterBox.remove(); });
        }
        $('[data-copy]', s).addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(dumpCopy(items, first, step, when)); toast('План скопирован.'); }
          catch (e) { toast('Не получилось скопировать. Выдели текст и скопируй вручную.'); }
        });
        const rel = $('[data-release]', s);
        if (rel) rel.addEventListener('click', () => {
          rel.disabled = true;
          const rows = $$('.pl-let li', s);
          rows.forEach((li, k) => li.animate(
            [{ opacity: 1, transform: 'none', filter: 'blur(0px)' }, { opacity: 0, transform: 'translateY(-22px)', filter: 'blur(10px)' }],
            { duration: 1100, delay: k * 160, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }
          ));
          if (Snd.on) [659.25, 523.25, 392].forEach((f, k) => AudioKit.chime(f, { delay: k * .3, gain: .08 }));
          later(() => {
            $('.pl-let ul', s).hidden = true;
            setLabel($('[data-rest-text]', s), 'Отпущено. Если снова начнут крутиться, можно вернуться сюда и выписать их ещё раз.');
            rel.hidden = true;
          }, 900 + rows.length * 160);
        });
        $('[data-done]', s).addEventListener('click', done);
      };
      write();
      return stop;
    },

    butterfly(p, host, done) {
      const SETS = 3, WORK = 30, REST = 10, BEAT = .9, CYCLE = WORK + REST, FULL = SETS * WORK + (SETS - 1) * REST;
      const s = screen(host, `
        <div class="stage">
          <div class="stage-bloom" style="--b:.4"></div>
          <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="bf" cx="57" cy="100" r="37"/><circle class="bf" cx="143" cy="100" r="37"/></svg>
        </div>
        <div class="run-text"><h2 class="run-title" data-focus aria-live="polite"></h2><p class="run-sub"></p></div>
        <p class="run-meta" data-left></p>
        <div class="run-controls">
          <button class="icon-btn primary" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
          <button class="btn btn-ghost" type="button" data-finish>Завершить</button>
        </div>`);
      const [L, R] = $$('.bf', s);
      const titleEl = $('.run-title', s), subEl = $('.run-sub', s), leftEl = $('[data-left]', s), pauseBtn = $('[data-pause]', s);
      let t = 0, paused = false, lastBeat = -1, lastMode = '';
      pauseBtn.addEventListener('click', () => { paused = !paused; pauseToggle(pauseBtn, paused); if (paused) { L.classList.remove('on'); R.classList.remove('on'); } lastBeat = -1; });
      $('[data-finish]', s).addEventListener('click', done);
      const stop = loop(dt => {
        if (!paused) t += dt;
        if (t >= FULL) { done(); return; }
        const set = Math.floor(t / CYCLE), inSet = t - set * CYCLE, work = inSet < WORK;
        const mode = (work ? 'w' : 'r') + set;
        if (mode !== lastMode) {
          lastMode = mode;
          if (work) { setLabel(titleEl, `Подход ${set + 1} из ${SETS}`); setLabel(subEl, 'Левая, правая — медленно, в такт кругам.'); }
          else { setLabel(titleEl, 'Пауза'); setLabel(subEl, 'Опусти руки. Вдох — и медленный выдох.'); L.classList.remove('on'); R.classList.remove('on'); }
        }
        if (work && !paused) {
          const beat = Math.floor(inSet / BEAT);
          if (beat !== lastBeat) {
            lastBeat = beat;
            const side = beat % 2;
            L.classList.toggle('on', side === 0);
            R.classList.toggle('on', side === 1);
            if (Snd.on) AudioKit.tap(side ? .75 : -.75);
            vib(18);
          }
        }
        leftEl.textContent = 'Осталось ' + fmtTime(FULL - t);
      });
      return () => stop();
    },

    tiny(p, host, done) {
      const OPTS = ['Выпить стакан воды', 'Открыть окно и подышать у него', 'Умыться', 'Убрать на место пять вещей', 'Выйти на улицу, хотя бы до подъезда', 'Написать кому-нибудь пару слов', 'Съесть что-нибудь простое'];
      let stopRun = null;
      const choose = () => {
        practiceCheckpoint('tiny:choose', () => choose());
        if (stopRun) { stopRun(); stopRun = null; }
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm">Выбери одно дело</h2>
          <p class="sh-lead">Любое, на которое хватит сил прямо сейчас. Две минуты, и можно остановиться.</p>
          <div class="opts">
            ${OPTS.map((o, k) => `<button class="opt" type="button" data-o="${k}">${esc(o)}</button>`).join('')}
            <button class="opt" type="button" data-own>Своё дело</button>
          </div>
          <div class="own" hidden>
            <label class="sr-only" for="ownField">Своё дело</label>
            <input class="field" id="ownField" maxlength="80" placeholder="Например, полить цветок" autocomplete="off">
            <button class="btn btn-primary btn-wide" type="button" data-own-go disabled>Начать</button>
          </div>`);
        $$('[data-o]', s).forEach(b => b.addEventListener('click', () => run(OPTS[+b.dataset.o])));
        const own = $('.own', s), field = $('#ownField', s), go = $('[data-own-go]', s);
        $('[data-own]', s).addEventListener('click', e => { e.currentTarget.classList.add('sel'); own.hidden = false; field.focus(); });
        field.addEventListener('input', () => { go.disabled = !field.value.trim(); });
        field.addEventListener('keydown', e => { if (e.key === 'Enter' && field.value.trim()) run(field.value.trim()); });
        go.addEventListener('click', () => run(field.value.trim()));
      };
      const run = what => {
        practiceCheckpoint('tiny:run', () => run(what));
        const DUR = 120, C = 2 * Math.PI * 88;
        const s = screen(host, `
          <div class="stage">
            <div class="stage-bloom" style="--b:.5"></div>
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <circle class="stage-guide" cx="100" cy="100" r="88"/>
              <circle class="stage-prog" cx="100" cy="100" r="88" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/>
            </svg>
            <div class="stage-center"><span class="stage-count big" data-time>2:00</span></div>
          </div>
          <div class="run-text"><h2 class="run-title" data-focus>${esc(what)}</h2><p class="run-sub">Делай в своём темпе. Закончить можно раньше.</p></div>
          <div class="run-controls">
            <button class="icon-btn primary" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
            <button class="btn btn-ghost" type="button" data-finish>Готово</button>
          </div>`);
        practiceStepBack = choose;
        const prog = $('.stage-prog', s), timeEl = $('[data-time]', s), pauseBtn = $('[data-pause]', s);
        let t = 0, paused = false;
        pauseBtn.addEventListener('click', () => { paused = !paused; pauseToggle(pauseBtn, paused); });
        $('[data-finish]', s).addEventListener('click', done);
        if (Snd.on) AudioKit.chime(523.25, { gain: .08 });
        stopRun = loop(dt => {
          if (!paused) t += dt;
          if (t >= DUR) { vib([20, 60, 20]); done(); return; }
          prog.setAttribute('stroke-dashoffset', (C * (1 - t / DUR)).toFixed(1));
          const txt = fmtTime(DUR - t);
          if (timeEl.textContent !== txt) timeEl.textContent = txt;
        });
      };
      choose();
      return () => { if (stopRun) stopRun(); };
    }
  };

  const ZONES = {
    head: { n: 'Голова', front: '<path d="M70.3 78.6L75.3 81.8L80.7 84.4L86.3 86.4L92.1 87.8L92.3 85.2L92 82.8L92.2 82.5L96.1 83.6L100 84L103.9 83.6L107.4 82.6L107.6 82.9L107.1 86.1L107 87.8L112.5 86.4L118.1 84.3L123.4 81.7L128.1 78.6L129.7 67.7L130.3 59.5L130.4 51.2L130 45.7L129.5 41.9L128.3 36.1L126.3 30.5L124.5 27.1L123.5 25.4L122.2 23.9L119.7 21.4L118.3 20.3L115.3 18.4L110.3 16.4L106.8 15.5L103.3 14.8L99 14.8L92.2 16L89.6 16.8L87 17.8L83.5 20L81.3 21.9L79.3 24L77.6 26.3L76 28.7L73.5 33.9L71.1 41.1L69.6 48.5L68.9 56L68.8 63.6L69.3 71.1z"/>', back: '<path d="M100.86 14.8l-4.33 0c-6.98 1.08-14.21 3.53-18.9 9.1-5.14 6.05-6.93 14.13-7.76 21.84-1.01 10.97-0.14 22.06 1.88 32.87 17.07 12.85 40.7 12.8 57.84-0.02 2.32-14.82 2.5-30.56-3.2-44.68-2.2-5.32-5.35-10.42-10-13.94-4.46-3.39-10.09-4.56-15.53-5.17z"/>' },
    brow: { n: 'Лоб и глаза', front: '<ellipse cx="100" cy="52" rx="25" ry="10"/>' },
    jaw: { n: 'Челюсть и рот', front: '<ellipse cx="100" cy="72" rx="20" ry="10"/>' },
    throat: { n: 'Горло', front: '<path d="M93 82H107V100Q103 105 100 105Q97 105 93 100z"/>' },
    nape: { n: 'Затылок и шея', back: '<rect x="88" y="74" width="24" height="26" rx="10"/>' },
    shoulders: { n: 'Плечи', front: '<ellipse cx="66" cy="111" rx="14" ry="11"/><ellipse cx="134" cy="111" rx="14" ry="11"/>', back: '<ellipse cx="66" cy="111" rx="14" ry="11"/><ellipse cx="134" cy="111" rx="14" ry="11"/>' },
    chest: { n: 'Грудь', front: '<ellipse cx="100" cy="129" rx="30" ry="19"/>' },
    diaphragm: { n: 'Диафрагма', front: '<ellipse cx="100" cy="159" rx="31" ry="11"/>' },
    upperback: { n: 'Лопатки', back: '<ellipse cx="100" cy="133" rx="32" ry="26"/>' },
    belly: { n: 'Живот', front: '<ellipse cx="100" cy="194" rx="30" ry="22"/>' },
    lowerback: { n: 'Поясница', back: '<ellipse cx="100" cy="190" rx="30" ry="24"/>' },
    arms: { n: 'Руки', front: '<path d="M66 104c-13 6-19 22-21 50-2 26 0 50 2 70h13c0-22 2-44 6-64zM134 104c13 6 19 22 21 50 2 26 0 50-2 70h-13c0-22-2-44-6-64z"/>', back: '<path d="M66 104c-13 6-19 22-21 50-2 26 0 50 2 70h13c0-22 2-44 6-64zM134 104c13 6 19 22 21 50 2 26 0 50-2 70h-13c0-22-2-44-6-64z"/>' },
    hands: { n: 'Кисти', front: '<path d="M47 222c-2 8 0 16 6 17 6 0 8-8 7-17zM153 222c2 8 0 16-6 17-6 0-8-8-7-17z"/>', back: '<path d="M47 222c-2 8 0 16 6 17 6 0 8-8 7-17zM153 222c2 8 0 16-6 17-6 0-8-8-7-17z"/>' },
    pelvis: { n: 'Таз и ягодицы', front: '<rect x="72" y="226" width="56" height="34" rx="12"/>', back: '<rect x="72" y="226" width="56" height="34" rx="12"/>' },
    legs: { n: 'Ноги', front: '<path d="M71.5 260H99.6L96 362H72c-1.5-34-1.5-76-.5-102zM128.5 260H100.4L104 362H128c1.5-34 1.5-76 .5-102z"/>', back: '<path d="M71.5 260H99.6L96 362H72c-1.5-34-1.5-76-.5-102zM128.5 260H100.4L104 362H128c1.5-34 1.5-76 .5-102z"/>' },
    feet: { n: 'Стопы', front: '<path d="M72 362c-8 2-14 8-12 13h36v-13zM128 362c8 2 14 8 12 13h-36v-13z"/>', back: '<path d="M72 362c-8 2-14 8-12 13h36v-13zM128 362c8 2 14 8 12 13h-36v-13z"/>' },
    thighs: { n: 'Бёдра', front: '<path d="M71.5 260H99.6L97.8 312H71.6zM128.5 260H100.4L102.2 312H128.4z"/>', back: '<path d="M71.5 260H99.6L97.8 312H71.6zM128.5 260H100.4L102.2 312H128.4z"/>' },
    shins: { n: 'Голени и колени', front: '<path d="M71.6 312H97.8L96 362H72zM128.4 312H102.2L104 362H128z"/>', back: '<path d="M71.6 312H97.8L96 362H72zM128.4 312H102.2L104 362H128z"/>' },
    groin: { n: 'Пах и тазовое дно', front: '<ellipse cx="100" cy="244" rx="14" ry="11"/>' },
    whole: { n: 'Всё тело' },
    face: { n: 'Лицо', front: '<ellipse cx="100" cy="56" rx="26" ry="28"/>' },
    armR: { n: 'Правая рука', front: '<path d="M66 104c-13 6-19 22-21 50-2 26 0 50 2 70h13c0-22 2-44 6-64z"/><path d="M47 222c-2 8 0 16 6 17 6 0 8-8 7-17z"/>' },
    armL: { n: 'Левая рука', front: '<path d="M134 104c13 6 19 22 21 50 2 26 0 50-2 70h-13c0-22-2-44-6-64z"/><path d="M153 222c2 8 0 16-6 17-6 0-8-8-7-17z"/>' },
    handR: { n: 'Правая кисть', front: '<path d="M47 222c-2 8 0 16 6 17 6 0 8-8 7-17z"/>' },
    handL: { n: 'Левая кисть', front: '<path d="M153 222c2 8 0 16-6 17-6 0-8-8-7-17z"/>' }
  };
  const FIG_ART = {
    front: '<path class="t" d="M72 221.98c-2 40-2 86.01 0 140.01l24 0 4-112.01 4 112.01 24 0c2-54 2-100.01 0-140.01l-56 0z"/><path class="w" d="M72 361.99c-8 2-14 8-12 13l36 0 0-13-24 0zm56 0c8 2 14 8 12 13l-36 0 0-13 24 0z"/><path class="w" stroke="none" d="M66 103.97c-13 6-19 22-21 50-2 26 0 50 2 70l13 0c0-22 2-44 6-64l0-56zm68 0c13 6 19 22 21 50 2 26 0 50-2 70l-13 0c0-22-2-44-6-64l0-56zm0 0l0 0 0 0z"/><path d="M66 103.97c-13 6-19 22-21 50-2 26 0 50 2 70l13 0c0-22 2-44 6-64m68-56c13 6 19 22 21 50 2 26 0 50-2 70l-13 0c0-22-2-44-6-64m0-56l0 0 0 0z"/><path stroke-width="1.5" d="M47 195.98l13 0m80.01 0l13 0"/><path class="w" d="M47 221.98c-2 8 0 16 6 17 6 0 8-8 7-17l-13 0zm106.01 0c2 8 0 16-6 17-6 0-8-8-7-17l13 0z"/><path class="w" d="M66 103.97c10-6 22-9 34-9 12 0 24 3 34 9 3 30 3 72 0 122.01l-68 0c-3-50-3-92.01 0-122.01z"/><path stroke-width="1.5" d="M67 213.98H133"/><rect class="w" stroke="none" x="93" y="83.97" width="14" height="14"/><path d="M93 79.97l0 18m14-18l0 18"/><path d="M89 95.97c3 6 7 9 11 9 4 0 8-3 11-9"/><path class="w" d="M75 49.97c0-17 11-28 25-28 14 0 25 11 25 28 6.41 1.03 3.93 16.31-3.11 16.7-4.22 10.7-12.34 17.33-21.89 17.31-9.74 0-18.03-6.78-22.17-17.64-8.59-4.75-9.36-15.49-2.83-16.36z"/><path stroke-width="1.8" d="M88 54.97c2 2 4 2 6 0m12 0c2 2 4 2 6 0"/><circle cx="85" cy="65.97" r="4" fill="#4B5BD6" fill-opacity=".25" stroke="none"/><circle cx="115" cy="65.97" r="4" fill="#4B5BD6" fill-opacity=".25" stroke="none"/><path stroke-width="1.8" d="M94 69.97c4 2.67 8 2.67 12 0"/><path class="k" stroke="none" d="M99.01 14.8l4.33 0c6.97 1.08 14.21 3.53 18.9 9.09 5.14 6.05 6.93 14.13 7.76 21.83 1.01 10.97 0.14 22.06-1.88 32.87-5.88 4.43-13.89 7.77-21.12 9.23-0.12-1.69 0.41-3.67 0.67-5.34 7.24-3.78 11.4-11.83 13.36-19.36 1 1.16 2.76 1.87 4.08 0.76 2.67-2.21 3.33-6.1 2.84-9.37-0.33-1.62-1.08-3.78-2.96-4.04-1.58 0.38-1.67 2.39-1.9 3.71-0.27 1.92-0.23 3.93-1 5.75-0.17 0.2-0.35 0.4-0.53 0.58-1.24-4.19-1.34-8.62-1.64-12.95-0.02-0.27-0.21-0.49-0.34-0.72-3.84-5.18-6.94-11.19-7.5-17.7-1.58 4.26-4.58 7.9-8.33 10.45-6.86 4.73-15.16 6.78-23.32 7.81-0.28 4.39-0.2 9.07-2.24 13.09-0.76-2.07-0.79-4.31-1.18-6.47-0.21-1.25-0.44-2.59-1.23-3.62-1.81-0.06-2.82 1.83-3.23 3.35-0.79 3.35-0.19 7.33 2.31 9.84 1.12 1.2 2.97 1.01 4.1-0.05 1.41 4.96 3.33 9.9 6.58 13.97 1.68 2.2 3.9 3.96 6.42 5.12 0.4 1.67 0.36 3.43 0.17 5.13-7.83-1.37-15.48-4.4-21.86-9.17-2.32-14.82-2.5-30.56 3.2-44.67 2.2-5.32 5.35-10.42 10-13.94 4.46-3.39 10.09-4.56 15.53-5.17z"/><rect class="w" stroke="none" x="93.6" y="84.4" width="12.8" height="13.6"/><path d="M93 84.4v13.6M107 84.4v13.6"/>',
    back: '<path class="t" d="M72 222.01c-2 40.01-2 86.02 0 140.03l24.01 0 4-112.02 4 112.02 24.01 0c2-54.01 2-100.02 0-140.03l-56.01 0z"/><path class="w" d="M72 362.04c-8 2-14 8-12 13l36.01 0 0-13-24.01 0zm56.01 0c8 2 14 8 12 13l-36.01 0 0-13 24.01 0z"/><path class="w" stroke="none" d="M66 103.99c-13 6-19 22-21 50.01-2 26.01 0 50.01 2 70.01l13 0c0-22 2-44.01 6-64.01l0-56.01zm68.01 0c13 6 19 22 21 50.01 2 26.01 0 50.01-2 70.01l-13 0c0-22-2-44.01-6-64.01l0-56.01zm0 0l0 0 0 0z"/><path d="M66 103.99c-13 6-19 22-21 50.01-2 26.01 0 50.01 2 70.01l13 0c0-22 2-44.01 6-64.01m68.01-56.01c13 6 19 22 21 50.01 2 26.01 0 50.01-2 70.01l-13 0c0-22-2-44.01-6-64.01m0-56.01l0 0 0 0z"/><path stroke-width="1.5" d="M47 196.01l13 0m80.02 0l13 0"/><path class="w" d="M47 222.01c-2 8 0 16 6 17 6 0 8-8 7-17l-13 0zm106.02 0c2 8 0 16-6 17-6 0-8-8-7-17l13 0z"/><path class="w" d="M66 103.99c10-6 22-9 34.01-9 12 0 24.01 3 34.01 9 3 30.01 3 72.01 0 122.02l-68.01 0c-3-50.01-3-92.02 0-122.02z"/><path stroke-width="1.5" d="M67 214.01H133.02"/><path stroke-width="1.2" stroke-dasharray="3 4" d="M100.01 107.99V212.01"/><rect class="w" stroke="none" x="93.01" y="83.98" width="14" height="14"/><path d="M93.01 79.98l0 18m14-18l0 18"/><path d="M89.01 95.99c7.34 6.67 14.67 6.67 22 0"/><path class="w" d="M75 49.98c0-17 11-28.01 25.01-28.01 14 0 25.01 11 25.01 28.01 0 20-11 34.01-25.01 34.01-14 0-25.01-14-25.01-34.01z"/><path class="k" stroke="none" d="M100.86 14.8l-4.33 0c-6.98 1.08-14.21 3.53-18.9 9.1-5.14 6.05-6.93 14.13-7.76 21.84-1.01 10.97-0.14 22.06 1.88 32.87 17.07 12.85 40.7 12.8 57.84-0.02 2.32-14.82 2.5-30.56-3.2-44.68-2.2-5.32-5.35-10.42-10-13.94-4.46-3.39-10.09-4.56-15.53-5.17z"/>'
  };
  function figureSVG({ back = false, zones = [], cls = '' } = {}) {
    const zoneMarkup = zones.map(z => ZONES[z] && (back ? ZONES[z].back : ZONES[z].front) ? `<g class="zone" data-z="${z}" role="button" tabindex="0" aria-label="${esc(ZONES[z].n)}">${back ? ZONES[z].back : ZONES[z].front}</g>` : '').join('');
    return `<svg class="fig ${cls}" viewBox="0 0 200 400" aria-hidden="${zones.length ? 'false' : 'true'}">
      <g class="fig-art" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${back ? FIG_ART.back : FIG_ART.front}</g>
      <g class="zones">${zoneMarkup}</g>
    </svg>`;
  }
  const FRONT_ZONES = ['head', 'brow', 'jaw', 'throat', 'shoulders', 'chest', 'diaphragm', 'arms', 'hands', 'belly', 'pelvis', 'groin', 'thighs', 'shins', 'feet'];
  const BACK_ZONES = ['head', 'nape', 'shoulders', 'upperback', 'arms', 'hands', 'lowerback', 'pelvis', 'thighs', 'shins', 'feet'];
  const SENSES = ['сжато', 'тяжело', 'горячо', 'холодно', 'пусто', 'дрожит', 'покалывает', 'ноет', 'болит', 'колотится', 'онемело'];

  const ZONE_HINT = {
    head: ['Бывает при перегрузке мыслями, недосыпе и обезвоживании.', 'Много ли сейчас в голове одновременно?', 'Помассируй кожу головы кончиками пальцев, как будто моешь волосы.'],
    brow: ['Бывает при долгой концентрации, усталости от экрана и тревожном «сканировании» обстановки.', 'Что сейчас приходится держать в поле зрения?', 'Закрой глаза ладонями на 30 секунд и медленно выдохни.'],
    jaw: ['Днём сжимается при стрессе. Иногда за этим сдержанная злость или несказанные слова.', 'Есть что-то, что хочется сказать, но нельзя?', 'Приоткрой рот, подвигай челюстью влево-вправо, помассируй мышцы у ушей.'],
    throat: ['Бывает при сдерживаемых слезах и словах, но также от сухости горла или изжоги.', 'Что хочется сказать или выплакать?', 'Медленно сглотни и сделай длинный выдох со звуком «а-а-а».'],
    nape: ['Бывает при долгом контроле и сидячей работе.', 'Что приходится держать «на себе» постоянно?', 'Медленно наклони голову к одному плечу, потом к другому. По три вдоха в каждую сторону.'],
    shoulders: ['Бывает при тревоге, усталости и ощущении ноши.', 'Что сейчас лежит на плечах?', 'На вдохе подними плечи к ушам, на выдохе резко опусти. Три раза.'],
    chest: ['Сжатие в груди чаще всего связывают с тревогой, страхом, грустью и гневом.', 'Что из этого ближе?', 'Положи ладонь на грудь и дыши так, чтобы ладонь медленно поднималась.'],
    diaphragm: ['Зажим под рёбрами бывает при страхе, волнении, задержке дыхания и ожидании неприятного.', 'Чего ты сейчас ждёшь?', 'Положи ладони на нижние рёбра и дыши так, чтобы они расходились в стороны.'],
    upperback: ['Бывает при долгой защите и напряжённой позе.', 'От чего сейчас приходится защищаться?', 'Обними себя за плечи и потянись лопатками назад, как будто раскрываешь крылья.'],
    belly: ['«Узел» и «бабочки» бывают при волнении, страхе и отвращении. Иногда дело просто в еде.', 'Что вызывает волнение?', 'Подыши животом: вдох на 4 счёта, выдох на 6.'],
    lowerback: ['Бывает при долгом сидении и ощущении, что не хватает опоры.', 'На что сейчас можно опереться?', 'Встань, упрись ладонями в поясницу и мягко прогнись назад.'],
    arms: ['Бывает, когда хочется оттолкнуть, удержать или ударить.', 'Что хочется сделать руками?', 'Встряхни руками, как будто стряхиваешь с них воду.'],
    hands: ['Сжатые кулаки — злость, решимость или желание удержать. Часто это просто привычка мышц.', 'Что ты сейчас держишь?', 'Сожми кулаки на пять секунд — и медленно раскрой ладони.'],
    pelvis: ['Бывает при общем напряжении, постоянной «собранности» и ощущении, что небезопасно.', 'Знакома привычка стискивать, чтобы держаться?', 'Покачай тазом вперёд-назад и расслабь ягодицы на выдохе.'],
    thighs: ['Бывает при долгом сидении, «собранности» и желании сорваться с места.', 'Что тебя сейчас удерживает на месте?', 'Положи ладони на бёдра, подави мягко и на выдохе отпусти.'],
    shins: ['Бывает при усталости, долгом стоянии и неуверенности в опоре.', 'На что сейчас можно встать?', 'Потопай на месте и почувствуй опору под стопами.'],
    groin: ['Тазовое дно часто сжимается при стрессе, тревоге и ощущении небезопасности. Иногда напряжение связано с близостью: волнением, стыдом, желанием или усталостью от неё. Это обычные реакции тела.', 'Чувствуешь ли ты себя сейчас в безопасности?', 'Сделай несколько медленных выдохов и на каждом отпускай мышцы внизу таза, как будто опускаешь их вниз.'],
    feet: ['Холод и пустота в стопах бывают при отстранённости, когда всё будто издалека.', 'Получается почувствовать пол?', 'Прижми стопы к полу и перенеси вес с пятки на носок и обратно.'],
    whole: ['Дрожь, озноб, жар или «вата» бывают при сильном испуге, переутомлении и перенапряжении. Тепло по всему телу — при радости. Иногда это просто температура или голод.', 'Что сейчас происходит с тобой целиком?', 'Обними себя или укутайся в плед и сделай несколько медленных выдохов.']
  };
  const SENSE_HINT = {
    'сжато': 'Чаще про сдерживание или тревогу.',
    'тяжело': 'Чаще про грусть, усталость или перегруз.',
    'горячо': 'Чаще про злость, стыд или сильное возбуждение.',
    'холодно': 'Чаще про отстранённость, грусть или истощение.',
    'пусто': 'Чаще про отстранённость, грусть или истощение.',
    'дрожит': 'Чаще про страх, переизбыток впечатлений или перегрузку.',
    'покалывает': 'Чаще про возбуждение, тревогу или затёкшую позу.',
    'ноет': 'Чаще про накопленную усталость или долгое напряжение.',
    'колотится': 'Чаще про страх, волнение или сильное возбуждение. Если сердцебиение сильное, с болью или одышкой, обратись к врачу.',
    'онемело': 'Чаще про «замирание»: когда слишком много или слишком страшно, тело будто отключается. Если онемение внезапное или только с одной стороны, обратись к врачу.',
    'болит': 'Боль — в первую очередь сигнал тела: перегруз, поза, травма. Если сильная или не проходит, покажись врачу.'
  };
  const SCAN_ORDER = [
    ['head', 'Макушка и голова', 'Заметь, что ощущается в голове: тепло, тяжесть, ничего особенного.'],
    ['brow', 'Лоб и глаза', 'Лоб, брови, глаза. Пусть взгляд станет мягким.'],
    ['jaw', 'Челюсть и рот', 'Зубы, язык, губы. Пусть челюсть чуть приоткроется.'],
    ['nape', 'Затылок и шея', 'Основание черепа и шея сзади. Позволь голове стать тяжелее.', true],
    ['throat', 'Горло', 'Как ощущается горло? Просто отметь.'],
    ['shoulders', 'Плечи', 'Здесь часто прячется напряжение. На выдохе позволь плечам опуститься.'],
    ['chest', 'Грудь', 'Как двигается грудная клетка? Как бьётся сердце?'],
    ['upperback', 'Лопатки', 'Область между лопаток и под ними. Позволь спине опереться.', true],
    ['arms', 'Руки', 'От плеч до локтей. Где-то тяжесть, где-то лёгкость — всё как есть.'],
    ['hands', 'Кисти', 'Пальцы, ладони. Тепло или прохлада?'],
    ['diaphragm', 'Диафрагма', 'Область под рёбрами. Не задерживается ли здесь дыхание?'],
    ['belly', 'Живот', 'Живот поднимается и опускается вместе с дыханием.'],
    ['lowerback', 'Поясница', 'Нижняя часть спины. Чувствуется ли опора?', true],
    ['pelvis', 'Таз и ягодицы', 'Почувствуй, как тело опирается. Пусть опора держит.'],
    ['groin', 'Пах и тазовое дно', 'Область внизу таза, между бёдер. Просто заметь, держишь ли ты там напряжение. Если тема сейчас неприятна, переходи дальше.'],
    ['thighs', 'Бёдра', 'Мышцы бёдер: тепло, тяжесть, напряжение. Если ничего не чувствуется — это нормально.'],
    ['shins', 'Голени и колени', 'Колени и голени. Где-то лёгкость, где-то усталость — всё как есть.'],
    ['feet', 'Стопы', 'Пальцы, пятки, давление на пол или простыню.'],
    ['whole', 'Всё тело', 'Теперь всё тело целиком. Есть ли ощущение, не привязанное к одному месту: дрожь, озноб, тепло, «вата»?']
  ];

  Object.assign(RUNNERS, {

    bodymap(p, host, done) {
      const marks = {};
      let back = false;
      const markList = () => Object.keys(marks);
      const senseBox = (el, z, finish) => {
        const cur = new Set(marks[z] || []);
        el.hidden = false;
        el.innerHTML = `<p class="mini-h">${esc(ZONES[z].n)} — что там?</p><div class="seg">${SENSES.map(x => `<button type="button" data-s="${x}">${x}</button>`).join('')}<button type="button" data-none>ничего</button></div>
          <p class="fig-help">Можно выбрать до трёх</p><button class="btn btn-primary btn-wide" type="button" data-ok>Готово</button>`;
        const btns = $$('[data-s]', el), ok = $('[data-ok]', el);
        const sync = () => {
          btns.forEach(b => { const on = cur.has(b.dataset.s); b.setAttribute('aria-pressed', on); b.disabled = !on && cur.size >= 3; });
          ok.disabled = !cur.size;
        };
        btns.forEach(b => b.addEventListener('click', () => {
          const x = b.dataset.s;
          if (cur.has(x)) cur.delete(x); else if (cur.size < 3) cur.add(x);
          vib(8); sync();
        }));
        $('[data-none]', el).addEventListener('click', () => { delete marks[z]; vib(12); finish(); });
        ok.addEventListener('click', () => { if (cur.size) marks[z] = [...cur]; else delete marks[z]; vib(12); finish(); });
        sync();
      };
      const map = () => {
        practiceCheckpoint('bodymap:map', () => map());
        const s = screen(host, `
          <div class="seg seg-wide seg-touch fig-side" role="group" aria-label="Сторона"><button type="button" data-side="0" aria-pressed="${!back}">Спереди</button><button type="button" data-side="1" aria-pressed="${back}">Сзади</button></div>
          <div class="fig-wrap">${figureSVG({ back, zones: back ? BACK_ZONES : FRONT_ZONES, cls: 'fig-map' })}</div>
          <p class="fig-help" data-help>Коснись места, где сейчас что-то ощущается</p>
          <button class="link-btn fig-whole" type="button" data-whole>Ощущение во всём теле</button>
          <div class="sense" data-sense hidden></div>
          <div class="fig-marks" data-marks></div>
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-result ${markList().length ? '' : 'disabled'}>Что это может значить</button>
            <button class="btn btn-ghost btn-wide" type="button" data-seq>Пройти по порядку, сверху вниз</button>
          </div>`);
        const sense = $('[data-sense]', s), help = $('[data-help]', s);
        const paint = () => {
          $$('.zone', s).forEach(z => z.classList.toggle('on', !!marks[z.dataset.z]));
          $('[data-marks]', s).innerHTML = markList().map(z => `<span class="tag">${esc(ZONES[z].n)}: ${esc(marks[z].join(', '))}</span>`).join('');
          $('[data-result]', s).disabled = !markList().length;
        };
        const pickZone = z => {
          $$('.zone', s).forEach(x => x.classList.toggle('cur', x.dataset.z === z));
          senseBox(sense, z, () => {
            sense.hidden = true; help.textContent = 'Можно отметить ещё — или посмотреть, что это может значить';
            $$('.zone', s).forEach(x => x.classList.remove('cur')); paint();
          });
          sense.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        };
        $$('.zone', s).forEach(z => {
          z.addEventListener('click', () => pickZone(z.dataset.z));
          z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickZone(z.dataset.z); } });
        });
        $('[data-whole]', s).addEventListener('click', () => pickZone('whole'));
        $$('[data-side]', s).forEach(b => b.addEventListener('click', () => { back = b.dataset.side === '1'; map(); }));
        $('[data-result]', s).addEventListener('click', result);
        $('[data-seq]', s).addEventListener('click', () => seq(0));
        paint();
      };
      const finish = () => { back = false; markList().length ? result() : map(); };
      const seq = k => {
        if (k >= SCAN_ORDER.length) { finish(); return; }
        const [z, t, d, side] = SCAN_ORDER[k];
        setProgress(k / SCAN_ORDER.length);
        practiceCheckpoint('bodymap:seq' + ':' + k, () => seq(k));
        const s = screen(host, `
          <div class="fig-wrap fig-seq">${figureSVG({ back: !!side, zones: side ? BACK_ZONES : FRONT_ZONES })}</div>
          <div class="run-text"><h2 class="run-title" data-focus aria-live="polite">${esc(t)}</h2><p class="run-sub">${esc(d)}</p></div>
          <div class="sense" data-sense hidden></div>
          <p class="run-meta">Зона ${k + 1} из ${SCAN_ORDER.length}${side ? ' · вид сзади' : ''}</p>
          <div class="run-controls">
            <button class="btn btn-ghost" type="button" data-here>Здесь что-то есть</button>
            <button class="icon-btn" type="button" data-prev aria-label="Предыдущий шаг">${ICON.prev}</button><button class="icon-btn primary" type="button" data-next aria-label="Дальше">${ICON.next}</button>
          </div>
          <div class="sh-actions"><button class="link-btn" type="button" data-finish>Закончить</button></div>`);
        $$('.zone', s).forEach(x => x.classList.toggle('cur', x.dataset.z === z));
        if (Snd.on) AudioKit.chime(523.25, { gain: .06 });
        vib(20);
        const sense = $('[data-sense]', s);
        $('[data-here]', s).addEventListener('click', () => senseBox(sense, z, () => seq(k + 1)));
        $('[data-prev]', s).addEventListener('click', () => { if (k > 0) seq(k - 1); else map(); });
        $('[data-next]', s).addEventListener('click', () => seq(k + 1));
        $('[data-finish]', s).addEventListener('click', finish);
      };
      const result = () => {
        practiceCheckpoint('bodymap:result', () => result());
        setProgress(1);
        const list = markList(), senses = [...new Set(list.flatMap(z => marks[z]))].filter(x => SENSE_HINT[x]);
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Твоя карта</h2>
          <div class="fig-pair">${figureSVG({ zones: FRONT_ZONES, cls: 'fig-static' })}${figureSVG({ back: true, zones: BACK_ZONES, cls: 'fig-static' })}</div>
          <p class="sh-lead">Это не расшифровка, а вопросы к себе. Зажим часто бывает просто от позы, усталости или холода. Если откликается — хорошо. Если нет — тоже нормально: тело не обязано что-то «значить».</p>
          <ul class="hint-list">${list.map(z => `<li><h3>${esc(ZONES[z].n)} <span>${esc(marks[z].join(', '))}</span></h3>
            <p>${esc(ZONE_HINT[z][0])} ${esc(ZONE_HINT[z][1])}</p><p class="hint-do"><b>Попробуй:</b> ${esc(ZONE_HINT[z][2])}</p></li>`).join('')}</ul>
          ${senses.length ? `<p class="mini-h">Что говорят ощущения</p><ul class="hint-list">${senses.map(x => `<li><h3>${esc(x)}</h3><p>${esc(SENSE_HINT[x])}</p></li>`).join('')}</ul>` : ''}
          <p class="sh-note">Если боль или неприятное ощущение держится долго, это повод показаться врачу, а не только прислушаться к эмоциям. Боль в груди, одышку и внезапную сильную боль не разбирай самостоятельно, а обратись к врачу.${marks.groin ? ' Боль, жжение или неудобство внизу таза, трудности с мочеиспусканием или болезненная близость, которые не проходят, тоже повод обратиться к врачу.' : ''}</p>
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-save>Сохранить карту на устройстве</button>
            <button class="btn btn-ghost btn-wide" type="button" data-done>Готово</button>
            <button class="link-btn" type="button" data-edit>Изменить отметки</button>
          </div>`);
        practiceStepBack = map;
        $$('.fig-static .zone', s).forEach(x => { x.classList.toggle('on', !!marks[x.dataset.z]); x.removeAttribute('tabindex'); x.removeAttribute('role'); });
        $('[data-save]', s).addEventListener('click', e => {
          const button = e.currentTarget;
          withLimit('vdoh-bodymaps', () => {
            if (!jset('vdoh-bodymaps', [{ t: Date.now(), m: Object.fromEntries(Object.entries(marks).map(([z, v]) => [z, [...v]])) }, ...jget('vdoh-bodymaps', [])])) return;
            button.disabled = true; button.textContent = 'Сохранено';
            toast('Карта сохранена. Прошлые карты будут в «Моём».');
          });
        });
        $('[data-done]', s).addEventListener('click', done);
        $('[data-edit]', s).addEventListener('click', map);
      };
      map();
      return () => {};
    },

    pmr(p, host, done, resume) {
      const G = [
        { z: 'hands', t: 'Кисти', d: 'Сожми кулаки' }, { z: 'arms', t: 'Руки', d: 'Согни руки в локтях и напряги их' },
        { z: 'shoulders', t: 'Плечи', d: 'Подними плечи к ушам' }, { z: 'face', t: 'Лицо', d: 'Зажмурься и наморщи нос' },
        { z: 'belly', t: 'Живот', d: 'Втяни и напряги живот' }, { z: 'legs', t: 'Бёдра', d: 'Напряги бёдра, прижми колени друг к другу' },
        { z: 'feet', t: 'Стопы', d: 'Потяни носки на себя' }
      ];
      const PREP = 3, TENSE = 5, REL = 20, BREATH = 5, STEP = PREP + TENSE + REL, FULL = G.length * STEP;
      const s = screen(host, `
        <div class="pmr-top">
          <div class="pmr-breath" aria-hidden="true"><div class="pmr-bc"><i data-bc></i></div><small data-bw>вдох</small></div>
          ${figureSVG({ zones: ['hands', 'arms', 'shoulders', 'face', 'belly', 'legs', 'feet'], cls: 'fig-pmr' })}
          <div class="pmr-count"><span data-n aria-hidden="true"></span><small data-ph></small></div></div>
        <svg class="rope" viewBox="0 0 320 90" aria-hidden="true"><path d="M10 45 Q160 85 310 45"/><circle cx="10" cy="45" r="5"/><circle cx="310" cy="45" r="5"/></svg>
        <div class="run-text"><h2 class="run-title" data-focus aria-live="polite"></h2><p class="run-sub"></p></div>
        <p class="run-meta" data-left></p>
        <div class="run-controls">
          <button class="icon-btn tog" type="button" data-snd aria-pressed="false" aria-label="Включить звук">${ICON.sound}</button>
          <button class="icon-btn" type="button" data-prev aria-label="Предыдущая группа" hidden>${ICON.prev}</button>
          <button class="icon-btn primary" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
          <button class="icon-btn" type="button" data-next aria-label="Следующая группа">${ICON.next}</button>
        </div>`);
      const rope = $('.rope path', s), rope$ = $('.rope', s), nEl = $('[data-n]', s), phEl = $('[data-ph]', s);
      const titleEl = $('.run-title', s), subEl = $('.run-sub', s), leftEl = $('[data-left]', s), pauseBtn = $('[data-pause]', s);
      let t = (resume?.index || 0) * STEP, paused = false, lastKey = '', lastSec = -1, sag = 40, bt = 0, lastWord = '';
      const bcEl = $('[data-bc]', s), bwEl = $('[data-bw]', s), smooth = x => x * x * (3 - 2 * x);
      const initialGroup = resume?.index || 0;
      practiceCheckpoint('pmr:' + initialGroup, () => practiceNavigation.run({ index: initialGroup }));
      const jump = g => { t = Math.max(0, Math.min(G.length - 1, g)) * STEP; lastKey = ''; };
      const previous = $('[data-prev]', s);
      previous.disabled = true;
      previous.addEventListener('click', () => jump(Math.floor(t / STEP) - 1));
      $('[data-next]', s).addEventListener('click', () => { const g = Math.floor(t / STEP); if (g >= G.length - 1) done(); else jump(g + 1); });
      const sndBtn = $('[data-snd]', s);
      const syncSnd = on => { sndBtn.setAttribute('aria-pressed', String(on)); sndBtn.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук'); };
      sndBtn.addEventListener('click', () => Snd.set(!Snd.on));
      Snd.listener = syncSnd; syncSnd(Snd.on);
      pauseBtn.addEventListener('click', () => { paused = !paused; pauseToggle(pauseBtn, paused); });
      const stop = loop((dt, now) => {
        if (!paused) { t += dt; bt += dt; }
        if (t >= FULL) { done(); return; }
        const g = Math.min(G.length - 1, Math.max(0, Math.floor(t / STEP))), inG = Math.max(0, t - g * STEP), cur = G[g];
        practiceCheckpoint('pmr:' + g, () => practiceNavigation.run({ index: g }));
        previous.disabled = g === 0;
        const ph = inG < PREP ? 'prep' : inG < PREP + TENSE ? 'tense' : 'rel';
        const key = g + ph;
        if (key !== lastKey) {
          lastKey = key;
          bt = 0; lastWord = '';
          bwEl.style.visibility = ph === 'rel' ? '' : 'hidden';
          $$('.fig-pmr .zone', s).forEach(z => { z.classList.toggle('cur', z.dataset.z === cur.z && ph !== 'rel'); z.classList.toggle('on', z.dataset.z === cur.z && ph === 'tense'); });
          rope$.dataset.ph = ph;
          if (ph === 'prep') { setLabel(titleEl, cur.d); setLabel(subEl, `${cur.t}. Приготовься — напряжение начнётся после отсчёта.`); phEl.textContent = 'приготовься'; }
          if (ph === 'tense') { setLabel(titleEl, 'Держи'); setLabel(subEl, cur.d + ' — примерно вполсилы, без боли.'); phEl.textContent = 'напряжение'; if (Snd.on) AudioKit.chime(587.33, { gain: .08 }); }
          if (ph === 'rel') { setLabel(titleEl, 'Отпусти'); setLabel(subEl, `Заметь, как уходит напряжение. ${g < G.length - 1 ? 'Дальше: ' + G[g + 1].t.toLowerCase() + '.' : 'Это последняя группа.'}`); phEl.textContent = 'расслабление'; vib(60); if (Snd.on) AudioKit.chime(392, { gain: .08 }); }
        }
        const left = ph === 'prep' ? PREP - inG : ph === 'tense' ? PREP + TENSE - inG : STEP - inG;
        const sec = Math.ceil(left);
        if (sec !== lastSec) { lastSec = sec; nEl.textContent = sec; if (!paused && ph !== 'rel') vib(ph === 'tense' ? 25 : 12); }
        if (ph === 'rel') {
          const bc = bt % (BREATH * 2), inhale = bc < BREATH, bl = inhale ? smooth(bc / BREATH) : 1 - smooth((bc - BREATH) / BREATH);
          bcEl.style.setProperty('--br', (.4 + .6 * bl).toFixed(3));
          const word = inhale ? 'вдох' : 'выдох';
          if (word !== lastWord) { lastWord = word; bwEl.textContent = word; }
        } else bcEl.style.setProperty('--br', '.4');
        const target = ph === 'tense' ? 0 : ph === 'prep' ? 30 : 42;
        sag += (target - sag) * Math.min(1, dt * (ph === 'tense' ? 9 : 1.6));
        const tr = ph === 'tense' && !paused ? Math.sin(now * 55) * 1.6 : 0;
        rope.setAttribute('d', `M10 ${45 + tr} Q160 ${(45 + sag + tr * -1).toFixed(1)} 310 ${45 - tr}`);
        leftEl.textContent = `Группа ${g + 1} из ${G.length}`;
        setProgress(t / FULL);
      });
      return () => stop();
    },

    ret(p, host, done) {
      const ST = [
        { t: 'Почувствуй стопы', d: 'Прижми стопы к полу. Заметь давление и место контакта.', s: 20 },
        { t: 'Согрей ладони', d: 'Потри ладони друг о друга, пока не станет тепло. Если удобно, приложи их к щекам.', s: 20 },
        { t: 'Возьми предмет в руку', d: 'Ключ, кольцо, камешек, ручка — что окажется рядом. Тяжёлый или лёгкий, тёплый или холодный, гладкий или шершавый? Проведи пальцем по краю, сожми и отпусти. Ничего нет — просто сожми и разожми кулак.', s: 30 },
        { t: 'Почувствуй опору', d: 'Заметь, как тело опирается на стул, кровать или пол. Позволь опоре держать тебя.', s: 25 },
        { t: 'Назови, где ты', d: 'Скажи про себя, где ты, какой сегодня день и какое время суток.', s: 20 },
        { t: 'Спокойный выдох', d: 'Сделай два спокойных вдоха и выдоха в своём темпе, без усилия. Круг подскажет ритм.', s: 20, breath: true }
      ];
      const IN = 4, CYCLE = 10;
      const smooth = x => x * x * (3 - 2 * x);
      let k = 0, t = 0, paused = false, lastSec = -1, view = null, stopLoop = null;
      const sync = () => {
        if (!view) return;
        const left = Math.max(1, Math.ceil(ST[k].s - t));
        if (left !== lastSec || view.paused !== paused) {
          lastSec = left; view.paused = paused;
          view.meta.textContent = paused ? 'Пауза' : (k === ST.length - 1 ? 'Практика закончится через ' : 'Следующий шаг через ') + left + ' сек';
        }
        view.bar.style.width = Math.min(100, t / ST[k].s * 100).toFixed(1) + '%';
        view.pause.textContent = paused ? 'Продолжить' : 'Пауза';
        view.stage.classList.toggle('paused', paused);
        if (view.word) {
          const c = t % CYCLE, level = c < IN ? smooth(c / IN) : 1 - smooth((c - IN) / (CYCLE - IN));
          view.stage.style.setProperty('--br', (.62 + .38 * level).toFixed(3));
          const w = c < IN ? 'Вдох' : 'Выдох';
          if (view.word.textContent !== w) view.word.textContent = w;
        }
      };
      const advance = () => { if (Snd.on) AudioKit.chime(440 * Math.pow(2, k / 12 * 2), { gain: .07 }); k++; step(); };
      const onHide = () => { if (document.hidden && view && !paused) { paused = true; sync(); } };
      const start = () => {
        if (stopLoop) return;
        document.addEventListener('visibilitychange', onHide);
        stopLoop = loop(dt => {
          if (!view || paused) return;
          t += dt;
          if (t >= ST[k].s) advance(); else sync();
        });
      };
      const halt = () => {
        if (stopLoop) { stopLoop(); stopLoop = null; }
        document.removeEventListener('visibilitychange', onHide);
      };
      const step = () => {
        const stepIndex = k;
        practiceCheckpoint('ret:' + stepIndex, () => { k = stepIndex; step(); });
        setProgress(k / ST.length);
        t = 0; paused = false; lastSec = -1; view = null;
        start();
        const blobs = '<div class="ret-blobs"><i></i><i></i><i></i></div>';
        if (k >= ST.length) {
          const s = screen(host, `<div class="ret-stage done" aria-hidden="true">${blobs}<b></b></div>
            <h2 class="sh-h" data-focus style="text-align:center">Ты здесь</h2>
            <p class="sh-lead" style="text-align:center">Это твои руки. Это пол под ногами. Это сейчас.</p>
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button></div>`);
          practiceStepBack = () => { k--; step(); };
          $('[data-done]', s).addEventListener('click', done);
          return;
        }
        const x = ST[k];
        const s = screen(host, `
          <div class="ret-stage${x.breath ? ' breathing' : ''}" aria-hidden="true">${blobs}${x.breath ? '<span class="ret-word"></span>' : ''}</div>
          <div class="dots" aria-hidden="true">${ST.map((_, i) => `<i class="${i <= k ? 'on' : ''}"></i>`).join('')}</div>
          <div class="run-text"><h2 class="run-title" data-focus aria-live="polite">${esc(x.t)}</h2><p class="run-sub">${esc(x.d)}</p></div>
          <div class="ret-foot">
            <p class="run-meta" data-meta aria-live="off"></p>
            <div class="ret-bar" aria-hidden="true"><i data-bar></i></div>
            <div class="ret-actions">
              <button class="btn btn-ghost" type="button" data-pause>Пауза</button>
              <button class="btn btn-primary" type="button" data-next>Дальше</button>
            </div>
          </div>`);
        if (k) practiceStepBack = () => { k--; step(); };
        view = { meta: $('[data-meta]', s), bar: $('[data-bar]', s), pause: $('[data-pause]', s), stage: $('.ret-stage', s), word: $('.ret-word', s), paused: null };
        $('[data-pause]', s).addEventListener('click', () => { paused = !paused; sync(); });
        $('[data-next]', s).addEventListener('click', advance);
        sync();
      };
      step();
      return halt;
    },

    wheel(p, host, done) {
      const F = WHEEL_EMOTIONS, H = WHEEL_HINTS, SYN = WHEEL_SYN;
      const R = [[46, 92], [92, 136], [136, 178]], C = 180;
      const pt = (r, a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
      const sector = (r0, r1, a0, a1) => {
        const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
        return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r1} ${r1} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r0} ${r0} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z`;
      };
      const sel = new Set();
      let mode = 'wheel', hint = '', query = '';
      const wrapped = { 'восхищение': ['восхи-', 'щение'], 'бдительность': ['бдитель-', 'ность'], 'задумчивость': ['задумчи-', 'вость'], 'раздражение': ['раздра-', 'жение'] };
      const arc = (i, j) => { const a0 = -Math.PI + i * Math.PI / 4, a1 = a0 + Math.PI / 4; return { a0, a1, am: (a0 + a1) / 2, r: R[j] }; };
      let cells = '';
      F.forEach((f, i) => {
        R.forEach(([r0, r1], j) => {
          const { a0, a1, am } = arc(i, j);
          const [tx, ty] = pt((r0 + r1) / 2, am);
          let deg = am * 180 / Math.PI + 90; if (am > 0) deg -= 180;
          const lines = wrapped[f.w[j]] || [f.w[j]];
          cells += `<g class="wcell${f.good ? ' good' : ''}" data-f="${i}" data-j="${j}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(f.w[j])}">
            <path d="${sector(r0, r1, a0 + .012, a1 - .012)}"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${deg.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${lines.map((line, k) => `<tspan x="${tx.toFixed(1)}" dy="${k ? 12 : lines.length > 1 ? -6 : 0}">${esc(line)}</tspan>`).join('')}</text></g>`;
        });
      });
      const miniSVG = () => `<svg class="wmini" viewBox="0 0 360 360" aria-hidden="true" focusable="false">${F.map((f, i) => R.map(([r0, r1], j) => { const { a0, a1 } = arc(i, j); return `<path data-f="${i}"${sel.has(i + '-' + j) ? ' class="on"' : ''} d="${sector(r0, r1, a0 + .012, a1 - .012)}"/>`; }).join('')).join('')}<circle cx="180" cy="180" r="42" class="wheel-hub"/></svg>`;
      const listHTML = F.map((f, i) => `<div class="wlist-row" data-lrow="${i}"><span class="wlist-n">${esc(f.n)}</span><div class="wlist-b">${f.w.map((w, j) => `<button class="chip" type="button" data-lf="${i}" data-lj="${j}" aria-pressed="false"><span class="wdots" aria-hidden="true">${[0, 1, 2].map(d => `<i${d < 3 - j ? ' class="on"' : ''}></i>`).join('')}</span>${esc(w)}</button>`).join('')}</div></div>`).join('');
      const chips = list => list.map(h => `<button class="chip" type="button" data-hint="${h.id}" aria-pressed="false">${esc(h.t)}</button>`).join('');
      const famIdx = id => F.findIndex(f => f.id === id);
      const LEAD = { wheel: 'Коснись подходящих секторов: ближе к центру — сильнее, к краю — мягче.', list: 'Выбери подходящие слова. Точки показывают силу чувства: три — самое сильное.' };
      const norm = x => String(x).toLowerCase().replace(/ё/g, 'е').trim();
      const index = [];
      F.forEach((f, i) => f.w.forEach((w, j) => index.push({ key: i + '-' + j, label: w, sub: f.n, terms: [w, ...(SYN[i + '-' + j] || [])].map(norm) })));
      [...H.words, ...H.body].forEach(h => index.push({ hint: h.id, label: h.t, sub: 'подсказка', terms: [norm(h.t)] }));
      const search = raw => {
        const q = norm(raw);
        if (q.length < 2) return [];
        const stem = q.length >= 6 ? q.slice(0, q.length - 3) : q;
        return index.filter(e => e.terms.some(t => t.split(/[\s,-]+/).some(w => w.startsWith(q) || w.startsWith(stem)))).slice(0, 6);
      };
      const wheelCard = html => `<div class="wheel-card">${html}</div>`;
      const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
      const keysSorted = () => [...sel].sort((a, b) => { const [fa, ja] = a.split('-').map(Number), [fb, jb] = b.split('-').map(Number); return fa - fb || ja - jb; });
      const wordOf = k => { const [i, j] = k.split('-').map(Number); return F[i].w[j]; };
      const pick = () => {
        practiceCheckpoint('wheel:pick', () => pick());
        const s = screen(host, `
          <p class="sh-lead" style="margin-top:6px" data-lead>${esc(LEAD.wheel)}</p>
          <div class="seg seg-touch wheel-mode" role="group" aria-label="Вид выбора"><button type="button" data-mode="wheel" aria-pressed="true">Колесо</button><button type="button" data-mode="list" aria-pressed="false">Список</button></div>
          <div class="wheel-find">
            <label class="sr-only" for="wheelQ">Найти слово</label>
            <input class="field wheel-q" id="wheelQ" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Найти слово: обида, бесит, пустота" value="${esc(query)}">
            <div class="wheel-results" data-results aria-live="polite"></div>
            <div class="wheel-chips-row" data-suggest role="group" aria-label="Подсказки">${chips(H.words)}<span class="wheel-chips-sep">в теле</span>${chips(H.body)}</div>
            <div class="wheel-hint" data-hint-box aria-live="polite" aria-atomic="true"></div>
          </div>
          <div class="wheel-wrap" data-view="wheel"><svg class="wheel" viewBox="0 0 360 360">${cells}<circle cx="180" cy="180" r="42" class="wheel-hub"/><text x="180" y="176" class="wheel-hub-t" data-hub1>что</text><text x="180" y="192" class="wheel-hub-t" data-hub2>со мной?</text></svg></div>
          <div class="wlist" data-view="list" hidden>${listHTML}</div>
          <div data-explanation aria-live="polite" aria-atomic="true"></div>
          <div class="wheel-bar"><p class="wheel-bar-sum" data-sum aria-live="polite"></p><button class="btn btn-primary" type="button" data-done disabled>Дальше</button></div>`);
        const hub = (t1, y1, size, t2, y2) => {
          const a = $('[data-hub1]', s), b = $('[data-hub2]', s);
          a.textContent = t1; a.setAttribute('y', y1); a.style.fontSize = size ? size + 'px' : '';
          b.textContent = t2; b.setAttribute('y', y2); b.style.fontSize = size && t2 ? '14px' : '';
        };
        const syncHub = () => {
          if (!sel.size) hub('что', 176, 0, 'со мной?', 192);
          else if (sel.size === 1) { const w = wordOf([...sel][0]); hub(w, 187, w.length <= 7 ? 19 : w.length <= 9 ? 15 : 12.5, '', 192); }
          else hub(String(sel.size), 180, 26, 'выбрано', 198);
        };
        const sync = () => {
          $$('.wcell', s).forEach(c => { const on = sel.has(c.dataset.f + '-' + c.dataset.j); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
          $$('[data-lf]', s).forEach(b => b.setAttribute('aria-pressed', String(sel.has(b.dataset.lf + '-' + b.dataset.lj))));
          $$('[data-rkey]', s).forEach(b => b.setAttribute('aria-pressed', String(sel.has(b.dataset.rkey))));
          $('[data-sum]', s).textContent = sel.size ? 'Выбрано: ' + keysSorted().map(wordOf).join(', ') : 'Выбери хотя бы одно чувство';
          syncHub();
        };
        const showHint = () => {
          const h = [...H.words, ...H.body].find(x => x.id === hint);
          const lit = h ? new Set(h.f.map(famIdx)) : new Set();
          $$('.wcell', s).forEach(c => c.classList.toggle('hint', lit.has(+c.dataset.f)));
          $$('[data-lrow]', s).forEach(r => r.classList.toggle('hint', lit.has(+r.dataset.lrow)));
          $$('[data-hint]', s).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hint === hint)));
          $('[data-hint-box]', s).innerHTML = h ? `<p><b>${esc(cap(h.t))}.</b> ${esc(h.d)}</p><p class="wheel-hint-on">${mode === 'list' ? 'В списке выделено' : 'На колесе выделено'}: ${esc(h.f.map(id => F[famIdx(id)].n.toLowerCase()).join(', '))}. ${esc(H.caveat)}</p>` : '';
        };
        const showResults = () => {
          const box = $('[data-results]', s), sug = $('[data-suggest]', s);
          const q = query.trim();
          sug.hidden = q.length > 0;
          if (!q) { box.innerHTML = ''; return; }
          const found = search(q);
          box.innerHTML = found.length
            ? found.map(e => `<button class="chip wfind-r" type="button" ${e.key ? `data-rkey="${e.key}"` : `data-rhint="${e.hint}"`} aria-pressed="false">${esc(e.label)}<small>${esc(e.sub)}</small></button>`).join('')
            : '<p class="wheel-none">Такого слова нет в списке. Попробуй близкое по смыслу или очисти поле и открой подсказки.</p>';
          $$('[data-rkey]', box).forEach(b => b.addEventListener('click', () => toggle(b.dataset.rkey)));
          $$('[data-rhint]', box).forEach(b => b.addEventListener('click', () => { hint = hint === b.dataset.rhint ? '' : b.dataset.rhint; showHint(); }));
          sync();
        };
        const upd = () => {
          const fams = [...new Set([...sel].map(k => +k.split('-')[0]))];
          const strong = [...sel].some(k => k.endsWith('-0') && ['fear', 'sadness', 'disgust', 'anger'].includes(F[+k.split('-')[0]].id));
          const families = new Set(fams.map(i => F[i].id));
          const dyads = WHEEL_DYADS.filter(([a, b]) => families.has(a) && families.has(b));
          const familyName = id => F.find(f => f.id === id).n;
          const seen = new Set(), recs = [];
          fams.forEach(i => (F[i].rec || []).forEach(id => { if (recs.length < 3 && !seen.has(id) && byId[id] && !Hidden.has(id)) { seen.add(id); recs.push({ p: byId[id], why: F[i].why }); } }));
          $('[data-explanation]', s).innerHTML = sel.size ? `
            <div class="chat wheel-notes">${fams.map(i => { const words = [...sel].filter(k => +k.split('-')[0] === i).map(k => F[i].w[+k.split('-')[1]]); return wheelCard(`<b>${esc(words.join(', '))}</b><span class="wheel-family">${esc(F[i].n)}</span>${esc(F[i].note)}<details class="wheel-det"><summary>В теле и что может быть нужно</summary><span class="wheel-more"><b>В теле бывает:</b> ${esc(F[i].body)}.</span><span class="wheel-more"><b>Может быть нужно:</b> ${esc(F[i].need)}.</span></details>`); }).join('')}</div>
            ${strong ? `<div class="chat wheel-notes">${wheelCard('Чувство сильное. Если сейчас трудно думать, начни с дыхания — разбираться можно потом.')}</div>` : ''}
            ${sel.size > 1 ? `<div class="wheel-combinations" data-combinations>${dyads.length ? `<h3>${esc(WHEEL_COPY.combinationTitle)}</h3><ul>${dyads.map(([a, b, name]) => `<li data-dyad="${a}-${b}"><b>${esc(name)}</b> — ${esc(familyName(a))} + ${esc(familyName(b))}</li>`).join('')}</ul><p>${esc(WHEEL_COPY.caveat)}</p>` : `<p>${esc(fams.length === 1 ? WHEEL_COPY.shades : WHEEL_COPY.mixed)}</p>`}</div>` : ''}
            ${fams.every(i => F[i].good) ? `<div class="chat wheel-notes">${wheelCard('Заметь, что именно даёт это чувство, — к этому можно возвращаться.')}</div>` : ''}
            ${recs.length ? `<h3 class="rec-h">Что может помочь</h3>${recListHTML(recs)}` : ''}` : '';
          $('[data-done]', s).disabled = !sel.size;
          $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec)));
        };
        const toggle = key => { const on = !sel.has(key); if (on) sel.add(key); else sel.delete(key); sync(); vib(10); upd(); };
        $$('.wcell', s).forEach(c => {
          const key = c.dataset.f + '-' + c.dataset.j;
          c.addEventListener('click', () => toggle(key));
          c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(key); } });
        });
        $$('[data-lf]', s).forEach(b => b.addEventListener('click', () => toggle(b.dataset.lf + '-' + b.dataset.lj)));
        $$('[data-mode]', s).forEach(b => b.addEventListener('click', () => {
          mode = b.dataset.mode;
          $$('[data-mode]', s).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === mode)));
          $$('[data-view]', s).forEach(v => { v.hidden = v.dataset.view !== mode; });
          $('[data-lead]', s).textContent = LEAD[mode];
          showHint();
        }));
        $$('[data-hint]', s).forEach(b => b.addEventListener('click', () => { hint = hint === b.dataset.hint ? '' : b.dataset.hint; showHint(); }));
        $('#wheelQ', s).addEventListener('input', e => { query = e.target.value; showResults(); });
        sync();
        showHint();
        showResults();
        upd();
        $('[data-done]', s).addEventListener('click', () => finish());
      };
      const finish = () => {
        const keys = keysSorted();
        const fams = [...new Set(keys.map(k => +k.split('-')[0]))];
        const ASK = [
          ['yes', 'Стало яснее', 'Хорошо. Названное чувство проще заметить, когда оно вернётся.'],
          ['same', 'Примерно так же', 'Так бывает: иногда ясность приходит позже. Можно отметить ещё чувства или заглянуть в подсказки к ощущениям в теле.'],
          ['no', 'Пока не ясно', 'Это нормально: не у каждого чувства сразу находится слово. Можно вернуться к колесу, поискать слово в подсказках или начать с дыхания.']
        ];
        done({
          html: `<div class="wheel-result" data-wheel-result>
            ${miniSVG()}
            <h3 class="mini-h">Твои слова</h3>
            <ul class="wres-words">${keys.map(k => { const i = +k.split('-')[0]; return `<li><b>${esc(wordOf(k))}</b><span>${esc(F[i].n)}</span></li>`; }).join('')}</ul>
            <h3 class="mini-h">Что может быть нужно</h3>
            <ul class="wres-needs">${fams.map(i => `<li><b>${esc(F[i].n)}.</b> ${esc(cap(F[i].need))}.</li>`).join('')}</ul>
            <h3 class="mini-h">Стало ли яснее, что ты чувствуешь?</h3>
            <div class="opts" data-clarity role="group" aria-label="Стало ли яснее">${ASK.map(([id, t]) => `<button class="opt" type="button" data-ask="${id}">${esc(t)}</button>`).join('')}</div>
            <p class="wheel-clarity-note" data-clarity-note aria-live="polite"></p>
            <button class="btn btn-ghost btn-wide" type="button" data-wheel-more>Отметить ещё чувство</button>
          </div>`,
          bind(s) {
            $$('[data-ask]', s).forEach(b => b.addEventListener('click', () => {
              $$('[data-ask]', s).forEach(x => x.classList.toggle('sel', x === b));
              $('[data-clarity-note]', s).textContent = ASK.find(a => a[0] === b.dataset.ask)[2];
            }));
            $('[data-wheel-more]', s).addEventListener('click', () => previousPracticeStep());
          }
        });
      };
      pick();
      return () => {};
    },

    values(p, host, done) {
      const SP = [
        { n: 'Отношения и близкие', s: 'Близкие', d: 'Начнём с отношений — с семьёй, друзьями или другими близкими людьми.', v: [
          ['Быть внимательным', ['Выслушать близкого человека 10 минут, отложив телефон.', 'Спросить близкого, как у него дела, и спокойно выслушать ответ.']],
          ['Говорить честно', ['Сказать близкому о небольшой потребности от первого лица: «Мне хотелось бы…».', 'Выбрать спокойное время и поделиться тем, о чём давно хотелось сказать.']],
          ['Поддерживать друг друга', ['Спросить близкого, какая небольшая помощь ему сейчас нужна.', 'Предложить близкому одну конкретную помощь, на которую у тебя есть силы.']],
          ['Уважать границы', ['Спокойно обозначить одну свою границу в ближайшем разговоре.', 'Спросить, удобно ли человеку сейчас разговаривать, и принять его ответ.']],
          ['Быть рядом', ['Предложить близкому время для короткой прогулки или разговора.', 'Написать человеку, с которым хочется сохранять связь.']]
        ] },
        { n: 'Работа или учёба', s: 'Дело', d: 'Теперь о работе или учёбе. Если сейчас это не про тебя, можно пропустить.', v: [
          ['Делать осмысленное', ['Выбрать одну небольшую задачу и записать, зачем она тебе нужна.', 'Выделить 15 минут на часть дела, в которой ты видишь смысл.']],
          ['Развивать мастерство', ['Уделить 15 минут практике одного рабочего или учебного навыка.', 'Попросить конкретную обратную связь по одной своей работе.']],
          ['Сотрудничать', ['Предложить коллеге или тому, с кем учишься, вместе разобрать одну задачу.', 'Поделиться полезной находкой с человеком, которому она пригодится.']],
          ['Проявлять самостоятельность', ['Самостоятельно выбрать способ выполнения одной небольшой задачи.', 'Предложить свой вариант решения в деле, где у тебя есть право выбора.']],
          ['Действовать добросовестно', ['Завершить одну небольшую задачу с тем вниманием, которое ты считаешь достаточным.', 'Проверить одну важную деталь перед передачей своей работы.']]
        ] },
        { n: 'Забота о себе', s: 'Забота о себе', d: 'Перейдём к заботе о себе — телу, самочувствию и тому, как ты обращаешься с собой.', v: [
          ['Замечать свои потребности', ['Остановиться на пару минут и спросить себя: «Что мне сейчас нужно?».', 'Выбрать одну замеченную потребность и сделать для неё что-то небольшое.']],
          ['Относиться к себе бережно', ['Сделать короткую паузу в момент усталости.', 'После небольшой ошибки обратиться к себе так, как к близкому другу.']],
          ['Поддерживать здоровье', ['Выделить время на доступное тебе привычное действие для здоровья.', 'Вернуться к одной полезной привычке в посильном объёме.']],
          ['Уважать свои ограничения', ['Оценить силы перед одним новым обещанием и при необходимости отказаться.', 'Уменьшить объём одной необязательной задачи до посильного.']],
          ['Поддерживать равновесие', ['Оставить в ближайшем дне короткий промежуток без задач.', 'Выбрать время завершения дел на один вечер и попробовать его соблюдать.']]
        ] },
        { n: 'Отдых и увлечения', s: 'Отдых', d: 'А теперь — о времени вне обязательств: что тебе хочется привносить в отдых и увлечения?', v: [
          ['Быть любознательным', ['Уделить 15 минут теме, которая интересна без практической пользы.', 'Попробовать небольшую новую активность, которая тебе любопытна.']],
          ['Творить', ['Уделить 10 минут рисунку, тексту, музыке или другому творческому занятию.', 'Сделать маленькую творческую вещь без оценки результата.']],
          ['Позволять себе играть', ['Выделить 15 минут на игру или занятие ради самого процесса.', 'Вернуться ненадолго к простому развлечению, которое тебе нравится.']],
          ['Замечать красоту', ['Во время прогулки заметить три детали, которые тебе нравятся.', 'Ненадолго включить любимую музыку и послушать её без других дел.']],
          ['Оставлять место для отдыха', ['Выбрать короткое время отдыха и не заполнять его делами.', 'Запланировать 15 минут приятного занятия, от которого ты отдыхаешь.']]
        ] },
        { n: 'Развитие и смыслы', s: 'Смыслы', d: 'Последняя область — развитие и смыслы. Всё, что помогает выбирать свой путь и чувствовать связь с важным.', v: [
          ['Учиться новому', ['Прочитать несколько страниц или посмотреть короткий материал по интересующей теме.', 'Записать один вопрос, в котором хочется разобраться, и найти первый источник.']],
          ['Жить в согласии с собой', ['Перед одним небольшим выбором спросить себя: «Чего хочу именно я?».', 'Записать одно своё убеждение и пример поступка в согласии с ним.']],
          ['Вносить вклад', ['Сделать небольшое полезное дело для человека или сообщества по своему выбору.', 'Поделиться знанием или ресурсом там, где это будет уместно.']],
          ['Быть открытым опыту', ['Попробовать безопасное небольшое действие, новое для тебя.', 'Выслушать непривычную точку зрения с интересом, без обязанности соглашаться.']],
          ['Размышлять о важном', ['Выделить 10 минут и записать, чему хочется дать больше места в жизни.', 'Вернуться к книге, практике или разговору, которые помогают тебе находить смысл.']]
        ] }
      ];
      const fresh = () => SP.map(() => ({ vals: [], rating: null, skipped: false }));
      let st = fresh(), focus = null, step = '';
      const radar = (rs, cur = -1, fcs = -1) => valuesCompass(rs, SP.map(sp => sp.s), fcs, cur);
      const next = k => k >= SP.length ? pickFocus() : ask(k);
      const ask = k => {
        setProgress(k / (SP.length + 1));
        practiceCheckpoint('values:ask:' + k, () => ask(k));
        const a = st[k], sp = SP[k];
        const s = screen(host, `
          ${radar(st.map(x => x.rating), k)}
          <p class="q-period"><span>${k + 1} из ${SP.length}</span></p>
          <h2 class="q-text vc-title" style="min-height:0" data-focus>${esc(sp.n)}</h2>
          <p class="sh-lead">${esc(sp.d)}</p>
          <h3 class="mini-h">Выбери до двух ориентиров или добавь свой.</h3>
          <div class="opts vc-opts" role="group" aria-label="Ориентиры" data-opts></div>
          <p class="sh-note" role="status" data-lim hidden></p>
          <div class="vc-own" data-ownbox hidden>
            <label class="mini-h" for="vcOwn">Свой ориентир</label>
            <div class="vc-own-row"><input class="field field-line" id="vcOwn" type="text" maxlength="90" autocomplete="off" placeholder="Например, быть терпеливее" aria-describedby="vcOwnMsg"><button class="btn btn-ghost" type="button" data-addown>Добавить</button></div>
            <p class="sh-note" id="vcOwnMsg" role="status" data-ownmsg hidden></p>
          </div>
          <div data-rate hidden>
            <h3 class="mini-h">Насколько удавалось жить так за последние 2 недели?</h3>
            ${sliderHTML('Насколько удавалось жить так', a.rating, 'совсем не удавалось', 'полностью удавалось')}
          </div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button>
          <div class="vc-links"><button class="link-btn" type="button" data-skipsp>Пропустить</button><button class="link-btn" type="button" data-unsure hidden>Трудно оценить</button></div>
          ${k ? '<button class="link-btn" type="button" data-prev>Назад</button>' : ''}</div>`);
        const opts = $('[data-opts]', s), lim = $('[data-lim]', s), nx = $('[data-next]', s), rate = $('[data-rate]', s), unsure = $('[data-unsure]', s);
        const ownBox = $('[data-ownbox]', s), inp = $('#vcOwn', s), msg = $('[data-ownmsg]', s);
        let own = a.vals.filter(x => !sp.v.some(y => y[0] === x));
        const all = () => [...sp.v.map(y => y[0]), ...own];
        const sync = () => {
          rate.hidden = unsure.hidden = !a.vals.length;
          nx.disabled = !a.vals.length || a.rating === null;
        };
        const draw = focusAt => {
          const list = all();
          opts.innerHTML = list.map((x, i) => `<button class="opt${a.vals.includes(x) ? ' sel' : ''}" type="button" data-o="${i}" aria-pressed="${a.vals.includes(x)}"><span>${esc(x)}</span></button>`).join('')
            + `<button class="opt opt-own" type="button" data-own aria-expanded="${!ownBox.hidden}" aria-controls="vcOwn"><span>Свой ориентир…</span></button>`;
          $$('[data-o]', opts).forEach(b => b.addEventListener('click', () => {
            const i = +b.dataset.o, x = list[i], on = a.vals.includes(x);
            if (!on && a.vals.length >= 2) { lim.textContent = 'Уже выбраны два ориентира. Сними один, чтобы выбрать этот.'; lim.hidden = false; return; }
            a.vals = on ? a.vals.filter(y => y !== x) : [...a.vals, x];
            a.skipped = false; lim.hidden = true; vib(10);
            draw(i); sync();
          }));
          $('[data-own]', opts).addEventListener('click', () => {
            ownBox.hidden = !ownBox.hidden;
            $('[data-own]', opts).setAttribute('aria-expanded', String(!ownBox.hidden));
            if (!ownBox.hidden) inp.focus({ preventScroll: true });
          });
          if (focusAt !== undefined) $(`[data-o="${focusAt}"]`, opts)?.focus({ preventScroll: true });
        };
        const addOwn = () => {
          const v = inp.value.trim().replace(/\s+/g, ' '), low = v.toLowerCase();
          const err = m => { msg.textContent = m; msg.hidden = false; inp.focus({ preventScroll: true }); };
          if (!v) return err('Напиши свой ориентир.');
          if (a.vals.some(x => x.toLowerCase() === low)) return err('Этот ориентир уже выбран.');
          if (a.vals.length >= 2) return err('Уже выбраны два ориентира. Сними один, чтобы добавить свой.');
          const same = all().find(x => x.toLowerCase() === low), val = same || v;
          if (!same) own.push(val);
          a.vals = [...a.vals, val]; a.skipped = false;
          inp.value = ''; msg.hidden = true; lim.hidden = true; ownBox.hidden = true; vib(10);
          draw(); sync();
        };
        inp.addEventListener('input', () => { msg.hidden = true; });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addOwn(); } });
        $('[data-addown]', s).addEventListener('click', addOwn);
        bindSlider(s, x => { a.rating = x; vib(10); sync(); });
        nx.addEventListener('click', () => { a.skipped = false; next(k + 1); });
        unsure.addEventListener('click', () => { a.rating = null; a.skipped = false; next(k + 1); });
        $('[data-skipsp]', s).addEventListener('click', () => { st[k] = { vals: [], rating: null, skipped: true }; next(k + 1); });
        const pr = $('[data-prev]', s); if (pr) pr.addEventListener('click', () => ask(k - 1));
        draw(); sync();
      };
      const ideas = f => { const def = SP[f.d].v.find(y => y[0] === f.v); return def ? def[1] : ['Выбрать одно маленькое действие в этом направлении и решить, когда ты его сделаешь.', 'Выделить 10 минут и записать, что могло бы дать этому ориентиру чуть больше места в ближайшие дни.']; };
      const pickFocus = () => {
        practiceCheckpoint('values:focus', () => pickFocus());
        setProgress(SP.length / (SP.length + 1));
        if (focus && !st[focus.d].vals.includes(focus.v)) { focus = null; step = ''; }
        const groups = SP.map((sp, i) => ({ i, sp, vals: st[i].vals })).filter(g => g.vals.length);
        if (!groups.length) {
          const s = screen(host, `
            <h2 class="sh-h sh-h-sm" data-focus>Куда направить внимание</h2>
            <p class="sh-lead">Ничего не выбрано. Можно вернуться к любой области.</p>
            <div class="opts">${SP.map((sp, i) => `<button class="opt" type="button" data-go="${i}"><span>${esc(sp.n)}</span></button>`).join('')}</div>
            <div class="sh-actions"><button class="link-btn" type="button" data-finish>Закончить</button></div>`);
          practiceStepBack = () => ask(SP.length - 1);
          $$('[data-go]', s).forEach(b => b.addEventListener('click', () => ask(+b.dataset.go)));
          $('[data-finish]', s).addEventListener('click', () => done());
          return;
        }
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Куда направить внимание</h2>
          <p class="sh-lead">Какому из выбранных ориентиров хочешь уделить больше внимания сейчас?</p>
          <div class="vc-acc" data-acc></div>
          <div data-stepbox></div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next${focus ? '' : ' disabled'}>Дальше</button>
          <button class="link-btn" type="button" data-nofocus>Пока без фокуса</button>
          <button class="link-btn" type="button" data-prev>Назад</button></div>`);
        practiceStepBack = () => ask(SP.length - 1);
        const nx = $('[data-next]', s), box = $('[data-stepbox]', s);
        const drawStep = () => {
          if (!focus) { box.innerHTML = ''; return; }
          const sug = ideas(focus);
          box.innerHTML = `<h3 class="mini-h">Какой небольшой шаг можно сделать в ближайшие дни?</h3>
            <p class="sh-note vc-hint">Выбери готовый или напиши свой.</p>
            <div class="opts vc-opts" role="group" aria-label="Готовые шаги">${sug.map((x, i) => `<button class="opt${step === x ? ' sel' : ''}" type="button" data-s="${i}" aria-pressed="${step === x}"><span>${esc(x)}</span></button>`).join('')}</div>
            <label class="mini-h" for="vcStep">Свой шаг</label>
            <textarea class="field" id="vcStep" rows="3" maxlength="350" placeholder="Что сделаешь? Когда и в каком посильном объёме?"></textarea>`;
          const ta = $('#vcStep', box);
          if (step && !sug.includes(step)) ta.value = step;
          $$('[data-s]', box).forEach(b => b.addEventListener('click', () => { step = sug[+b.dataset.s]; vib(10); drawStep(); }));
          ta.addEventListener('input', () => {
            step = ta.value.trim();
            $$('[data-s]', box).forEach(b => { b.classList.remove('sel'); b.setAttribute('aria-pressed', 'false'); });
          });
        };
        const acc = $('[data-acc]', s);
        let openArea = null;
        const CHEV = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 7l5 5 5-5"/></svg>';
        const choose = (d, v) => {
          if (!focus || focus.d !== d || focus.v !== v) step = '';
          focus = { d, v }; openArea = null;
          nx.disabled = false; vib(10); drawAcc(d); drawStep();
          box.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        };
        const drawAcc = focusArea => {
          acc.innerHTML = groups.map(g => {
            const mine = focus && focus.d === g.i, one = g.vals.length === 1, open = openArea === g.i;
            const sub = mine ? focus.v : one ? g.vals[0] : g.vals.length + ' ' + plural(g.vals.length, ['ориентир', 'ориентира', 'ориентиров']);
            return `<div class="vc-area${mine ? ' sel' : ''}"><button class="vc-area-btn" type="button" data-area="${g.i}"${one ? ` aria-pressed="${!!mine}"` : ` aria-expanded="${open}" aria-controls="vcA${g.i}"`}><span><span class="vc-area-name">${esc(g.sp.n)}</span><span class="vc-area-sub">${esc(sub)}</span></span>${one ? '' : CHEV}</button>
              <div class="opts vc-opts" id="vcA${g.i}" role="group" aria-label="${esc(g.sp.n)}"${open ? '' : ' hidden'}>${g.vals.map((x, j) => { const on = mine && focus.v === x; return `<button class="opt${on ? ' sel' : ''}" type="button" data-f="${g.i}" data-j="${j}" aria-pressed="${!!on}"><span>${esc(x)}</span></button>`; }).join('')}</div></div>`;
          }).join('');
          $$('[data-area]', acc).forEach(b => b.addEventListener('click', () => {
            const d = +b.dataset.area, g = groups.find(x => x.i === d);
            if (g.vals.length === 1) { choose(d, g.vals[0]); return; }
            openArea = openArea === d ? null : d;
            drawAcc(d);
          }));
          $$('[data-f]', acc).forEach(b => b.addEventListener('click', () => choose(+b.dataset.f, st[+b.dataset.f].vals[+b.dataset.j])));
          if (focusArea !== undefined) $(`[data-area="${focusArea}"]`, acc)?.focus({ preventScroll: true });
        };
        nx.addEventListener('click', () => result());
        $('[data-nofocus]', s).addEventListener('click', () => { focus = null; step = ''; result(); });
        $('[data-prev]', s).addEventListener('click', () => ask(SP.length - 1));
        drawAcc(); drawStep();
      };
      const exportText = () => {
        const out = ['КОМПАС ЦЕННОСТЕЙ', 'Мои ориентиры и действия за последние 2 недели:', ''];
        SP.forEach((sp, i) => { const a = st[i]; out.push(sp.n, a.skipped ? 'Пропущено' : a.vals.join('; ') + '\nДействия: ' + (a.rating === null ? 'без оценки' : a.rating + ' из 10'), ''); });
        out.push('Мой фокус: ' + (focus ? SP[focus.d].n + ' — ' + focus.v : 'пока не выбран'), 'Мой ближайший шаг: ' + (step || 'пока не выбран'), '', 'Авторское упражнение для самонаблюдения. Не является психологической диагностикой. Пропуски не равны нулю.');
        return out.join('\n');
      };
      const result = () => {
        practiceCheckpoint('values:result', () => result());
        setProgress(1);
        const rs = st.map(a => a.rating), rated = rs.filter(x => x !== null);
        const hi = Math.max(...rated), lo = Math.min(...rated), spread = rated.length >= 2 && hi > lo;
        const order = SP.map((_, i) => i).sort((x, y) => (rs[x] === null) - (rs[y] === null) || (rs[y] ?? 0) - (rs[x] ?? 0) || x - y);
        const row = i => {
          const a = st[i], r = rs[i], tag = spread && r === hi ? ['hi', 'Ближе всего'] : spread && r === lo ? ['lo', 'Дальше всего'] : null;
          const num = r !== null ? `${r}<small> / 10</small>` : a.skipped ? '' : '<small>Без оценки</small>';
          return `<li class="vc-row${tag ? ' ' + tag[0] : ''}"><div class="vc-head"><span class="vc-name">${esc(SP[i].n)}${tag ? `<span class="vc-tag">${tag[1]}</span>` : ''}</span><span class="vc-num">${num}</span></div>
            <p class="vc-vals">${a.skipped ? 'Пропущено' : esc(a.vals.join(' · '))}</p>${r !== null ? `<div class="vc-bar" aria-hidden="true"><i style="width:${r * 10}%"></i></div>` : ''}</li>`;
        };
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Что для тебя важно и с чего начать</h2>
          <p class="sh-lead">Это снимок ответов сейчас. Низкая отметка не значит, что с тобой что-то не так: на действия влияют силы, время и обстоятельства.</p>
          ${radar(rs, -1, focus ? focus.d : -1)}
          ${focus ? `<div class="ci-card ci-in"><div class="ci-head"><h3>Твой фокус</h3><b>${esc(SP[focus.d].s)}</b></div><p class="vc-big">${esc(focus.v)}</p></div>` : ''}
          ${focus && step ? `<div class="ci-card ci-in"><div class="ci-head"><h3>Твой ближайший шаг</h3></div><p class="vc-big">${esc(step)}</p></div>` : ''}
          <ul class="vc-list">${order.map(row).join('')}</ul>
          <p class="privacy">Результат сохранится только на этом устройстве.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-save>${step ? 'Сохранить' : 'Сохранить без шага'}</button>
          <button class="btn btn-ghost btn-wide" type="button" data-copy>Скопировать результат</button>
          <div class="vc-links"><button class="link-btn" type="button" data-edit>${focus ? 'Изменить фокус и шаг' : 'Выбрать фокус'}</button><button class="link-btn" type="button" data-again>Пройти заново</button></div></div>`);
        practiceStepBack = pickFocus;
        $('[data-save]', s).addEventListener('click', () => withLimit('vdoh-values', () => {
          const rec = { t: Date.now(), r: rs.slice(), vals: st.map(a => a.vals.slice()), sphere: focus ? SP[focus.d].n : '', focus: focus ? focus.v : '', step };
          if (!jset('vdoh-values', [rec, ...jget('vdoh-values', [])])) return;
          toast('Сохранено в «Моём».');
          done();
        }));
        $('[data-copy]', s).addEventListener('click', () => (navigator.clipboard ? navigator.clipboard.writeText(exportText()) : Promise.reject()).then(() => toast('Результат скопирован.'), () => toast('Не получилось скопировать.')));
        $('[data-edit]', s).addEventListener('click', pickFocus);
        $('[data-again]', s).addEventListener('click', () => { st = fresh(); focus = null; step = ''; ask(0); });
      };
      ask(0);
      return () => {};
    },

    needs(p, host, done) {
      const Q = [
        ...BASIC_NEEDS.map(x => ({ ...x, tip: NEEDS[x.k] })),
        { k: 'sleep', n: 'Сон', q: 'Как спалось последней ночью?', a: ['Хорошо спалось', 'Так себе', 'Почти не спалось'], tip: NEEDS.sleep },
        { k: 'move', n: 'Движение', q: 'Сегодня удалось подвигаться?', a: ['Да', 'Немного', 'Почти весь день сижу или лежу'], tip: NEEDS.walk },
        { k: 'air', n: 'Свет и воздух', q: 'Был ли сегодня дневной свет и свежий воздух?', a: ['Да, на улице', 'Только у окна', 'Нет'], tip: NEEDS.window },
        { k: 'body', n: 'Тело', q: 'Что-то болит или мешает телу?', a: ['Нет', 'Немного', 'Да, сильно'], tip: 'Если что-то болит, позаботься об этом: удобная поза, лекарство, врач. Боль отнимает очень много сил.' },
        { k: 'comfort', n: 'Уют', q: 'Телу сейчас удобно: тепло, одежда не жмёт?', a: ['Да', 'Не очень', 'Нет'], tip: 'Сделай телу удобно: переоденься, укутайся или, наоборот, проветри.' },
        { k: 'quiet', n: 'Тишина', q: 'Было сегодня время побыть в тишине, без экрана?', a: ['Да', 'Чуть-чуть', 'Нет'], tip: 'Выключи звук на телефоне и побудь пять минут в тишине.' },
        { k: 'talk', n: 'Общение', q: 'Был разговор, после которого стало теплее?', a: ['Сегодня', 'На этой неделе', 'Давно'], tip: NEEDS.talk },
        { k: 'rest', n: 'Отдых', q: 'Была пауза, когда можно было ничего не делать?', a: ['Да', 'Совсем короткая', 'Нет'], tip: 'Устрой короткую паузу: десять минут ничего не делать — это тоже дело.' },
        { k: 'joy', n: 'Приятное', q: 'Было что-то приятное просто так?', a: ['Да', 'Мелочь', 'Нет'], tip: 'Сделай одну приятную мелочь: чай, любимая песня, тёплый душ.' },
        { k: 'order', n: 'Порядок', q: 'Вокруг сейчас скорее порядок или хаос?', a: ['Порядок', 'Так себе', 'Хаос'], tip: 'Убери на место пять вещей вокруг — хаос снаружи добавляет хаоса внутри.' }
      ];
      const ans = [];
      let timer = null, recorded = 0;
      const page = g => {
        clearTimeout(timer);
        if (g * 3 >= Q.length) { result(); return; }
        setProgress(g * 3 / Q.length);
        const part = Q.slice(g * 3, g * 3 + 3);
        practiceCheckpoint('needs:page' + ':' + g, () => page(g));
        const s = screen(host, `
          <p class="q-period"><span>${g * 3 + 1}–${g * 3 + part.length} из ${Q.length}</span><span>${esc(part.map(x => x.n).join(' · '))}</span></p>
          <div class="nq-list">${part.map((x, i) => `<div class="nq"><h3 class="nq-q">${esc(x.q)}</h3><div class="seg" role="group" aria-label="${esc(x.q)}">
            ${x.a.map((a, j) => `<button type="button" data-q="${g * 3 + i}" data-a="${2 - j}" aria-pressed="${ans[g * 3 + i] === 2 - j}">${esc(a)}</button>`).join('')}</div></div>`).join('')}</div>
          <div class="q-nav">${g ? '<button class="link-btn" type="button" data-prev>Назад</button>' : ''}</div>`);
        s.querySelector('.nq-q').setAttribute('data-focus', '');
        $$('[data-q]', s).forEach(b => b.addEventListener('click', () => {
          const qi = +b.dataset.q;
          ans[qi] = +b.dataset.a;
          $$(`[data-q="${qi}"]`, s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          vib(8);
          clearTimeout(timer);
          if (part.every((_, i) => ans[g * 3 + i] !== undefined)) timer = setTimeout(() => page(g + 1), 450);
        }));
        const pr = $('[data-prev]', s); if (pr) pr.addEventListener('click', () => page(g - 1));
      };
      const result = () => {
        practiceCheckpoint('needs:result', () => result());
        setProgress(1);
        const ok = ans.filter(x => x === 2).length;
        const prev = Results.last('needs');
        if (!restoringSheet) {
          if (recorded) { Results.remove('needs', recorded); recorded = 0; }
          if ((Results.all().needs || []).length >= 12) askConfirm(RESULT_LIMIT_TEXT, 'Заменить старейший').then(yes => { if (yes) { recorded = Results.add('needs', ok, true); if (recorded) renderTests(); } });
          else recorded = Results.add('needs', ok);
        }
        renderTests();
        practiceStepBack = () => page(Math.ceil(Q.length / 3) - 1);
        const N = Q.length, seg = 2 * Math.PI / N;
        const wedge = (i, r1) => {
          const a0 = -Math.PI / 2 + i * seg + .03, a1 = a0 + seg - .06, r0 = 44;
          const p = (r, a) => `${(120 + r * Math.cos(a)).toFixed(1)} ${(120 + r * Math.sin(a)).toFixed(1)}`;
          return `M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
        };
        const lack = Q.map((x, i) => ({ ...x, v: ans[i] })).filter(x => x.v < 2).sort((a, b) => a.v - b.v);
        const s = screen(host, `
          <div class="needs-map" role="img" aria-label="В порядке ${ok} из ${N}">
            <svg viewBox="-16 -8 272 256">${Q.map((x, i) => {
              const v = ans[i], r1 = v === 2 ? 94 : v === 1 ? 74 : 56;
              const am = -Math.PI / 2 + (i + .5) * seg;
              return `<path class="nw v${v}" d="${wedge(i, r1)}" style="--k:${i}"/><text class="nw-t" x="${(120 + 116 * Math.cos(am)).toFixed(1)}" y="${(123 + 112 * Math.sin(am)).toFixed(1)}">${esc(x.n)}</text>`;
            }).join('')}</svg>
            <div class="needs-c"><b>${ok}</b><span>из ${N} в порядке</span></div>
          </div>
          ${prev ? (() => {
            const d = ok - prev.v, seg = (n, c) => Array.from({ length: N }, (_, i) => `<i${i < n ? ' class="on"' : ''} style="--k:${i}"></i>`).join('');
            const txt = d > 0 ? `↑ На ${d} больше в порядке, чем в прошлый раз` : d < 0 ? `↓ На ${-d} меньше — такое бывает, день на день не приходится` : 'Столько же, сколько в прошлый раз';
            const row = (cls, label, n) => `<div class="np-row ${cls}"><span class="np-l">${label}</span><span class="np-bar">${seg(n)}</span><b class="np-n">${n}<small> из ${N}</small></b></div>`;
            return `<div class="needs-prev" role="img" aria-label="Сейчас ${ok} из ${N}. ${fmtDate(prev.t)}: ${prev.v} из ${N}. ${txt.slice(2)}">${row('cur', 'Сейчас', ok)}${row('old', fmtDate(prev.t), prev.v)}<p class="np-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}" aria-hidden="true">${esc(txt)}</p></div>`;
          })() : ''}
          ${lack.length ? `<div class="needs"><h3>Сначала о простом</h3><ul>${lack.map(x => `<li><button class="need" type="button" aria-pressed="false"><span class="need-box" aria-hidden="true"></span><span><b>${esc(x.n)}.</b> ${esc(x.tip)}</span></button></li>`).join('')}</ul></div>`
            : '<p class="sh-lead">Похоже, с базовым всё в порядке. Значит, дело в чём-то другом — можно отметить состояние на поле «Как ты сейчас?» или назвать чувство в «Колесе эмоций».</p>'}
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button>
          <button class="link-btn" type="button" data-again>Пройти заново</button></div>`);
        $$('.need', s).forEach(b => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (on) vib(12); }));
        $('[data-done]', s).addEventListener('click', done);
        $('[data-again]', s).addEventListener('click', () => { ans.length = 0; recorded = 0; page(0); });
      };
      page(0);
      return () => clearTimeout(timer);
    }
  });

  

  const TS = {
    max: 15, key: 'vdoh-orders',
    imp: [['h', 'Очень важное', 4], ['m', 'Важное', 2], ['l', 'Не важное', 0]],
    hot: [['y', 'Срочно'], ['n', 'Не срочно']],
    urgency: [['t', 'Сегодня', 0], ['s', '1–2 дня', 2], ['w', '3–5 дней', 5], ['f', '2 недели', 14], ['n', 'Без срока', 9999]],
    time: [['30', '30 мин', 30], ['60', '1 ч', 60], ['120', '2 ч', 120], ['240', 'полдня', 240], ['480', 'день', 480], ['1440', 'несколько дней', 1440], ['?', 'не знаю', null]],
    quad: [
      ['Сделать сейчас', 'важно и срочно'],
      ['Быстро закрыть', 'срочно, но не важно'],
      ['Запланировать', 'важно, но не горит'],
      ['Можно не делать', 'не важно и не срочно']
    ]
  };
  const DUMP = {
    max: 10, key: 'vdoh-dumps',
    k: [['do', 'Сделать', 'есть действие, которое в моих силах'], ['find', 'Выяснить', 'не хватает информации'], ['wait', 'Подождать', 'решится со временем'], ['let', 'Отпустить', 'повлиять не могу, просто кручу в голове']],
    w: [['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['week', 'На этой неделе']],
    a: [['none', 'Нет'], ['unknown', 'Не знаю'], ['ways', 'Есть варианты']],
    u: [['today', 'Сегодня'], ['soon', 'В ближайшие дни'], ['later', 'Может подождать']],
    i: [['high', 'Сильно'], ['mid', 'Ощутимо'], ['low', 'Почти нет']],
    q: [['do', 'Делать сейчас', 'важно и срочно'], ['plan', 'Запланировать', 'важно, но не горит'], ['quick', 'Быстро закрыть', 'срочно, но не так важно'], ['drop', 'Не тратить силы', 'не срочно и не так важно']]
  };
  const dumpHas = (list, v) => list.some(([id]) => id === v);
  const dumpLabel = (list, v) => (list.find(([id]) => id === v) || [])[1] || '';
  const dumpMeta = x => [dumpLabel(DUMP.u, x.u), `важность: ${dumpLabel(DUMP.i, x.i).toLowerCase()}`, x.a === 'unknown' ? 'нужно выяснить' : ''].filter(Boolean).join(' · ');
  const dumpItem = (x, extra = '') => `<li class="ts-item"><span class="ts-num" aria-hidden="true">${x.n + 1}</span><div><p class="ts-title"><span class="sr-only">№${x.n + 1}. </span>${esc(x.t)}</p>${x.q !== 'out' ? `<p class="saved-date">${esc(dumpMeta(x))}</p>` : ''}${x.s ? `<p class="dm-step"><b>${x.a === 'unknown' ? 'Выяснить' : 'Первый шаг'}:</b> ${esc(x.s)}</p>` : ''}${extra}</div></li>`;
  const dumpPlate = (k, name, list, extra = '') => `<div class="pl pl-${k}"><div class="pl-h"><h3>${name}</h3><span class="pl-n">${list.length}</span></div><ul>${list.map(x => `<li${x.first ? ' class="is-first"' : ''}><i aria-hidden="true"></i><span>${esc(x.t)}${x.first ? '<span class="sr-only"> — начать с этого</span>' : ''}</span></li>`).join('')}</ul>${extra}</div>`;
  const dumpCopy = (items, first, step, when) => {
    const fi = first >= 0 ? items[first] : null;
    const part = (title, list) => list.length ? `${title}:\n${list.map(x => `— ${x.t}`).join('\n')}` : '';
    return [fi ? `Начни с этого (${dumpLabel(DUMP.w, when).toLowerCase()}): ${step || fi.t}${step ? `\nИз мысли: ${fi.t}` : ''}` : '',
      part(fi ? 'Сделать позже' : 'Сделать', items.filter((x, i) => x.k === 'do' && i !== first)), part('Выяснить', items.filter(x => x.k === 'find')), part('Подождать', items.filter(x => x.k === 'wait'))].filter(Boolean).join('\n\n');
  };
  const tsFind = (list, k) => list.find(x => x[0] === k);
  const tsMinutes = m => m < 60 ? `${m} мин` : m < 1440 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}` : `${Math.round(m / 1440)} дн.`;
  const tsImportant = it => it.imp === 'h' || it.imp === 'm';
  const tsMigrate = v => {
    if (isObj(v) && Array.isArray(v.items)) v.items.forEach(x => {
      if (isObj(x) && x.imp === undefined && Array.isArray(x.im)) {
        x.imp = !x.im.length ? null : x.im.includes('c') ? 'h' : x.im.some(k => ['t', 'b', 'x'].includes(k)) ? 'm' : 'l';
        x.hot = x.imp === 'l' && x.u ? (tsFind(TS.urgency, x.u) || [0, 0, 9999])[2] <= 5 : null;
        delete x.im; delete x.imo;
      }
    });
    return v;
  };
  const tsDraftValid = v => isObj(v) && Array.isArray(v.items) && v.items.length >= 1 && v.items.length <= TS.max && ['list', 'item', 'deps', 'result', 'matrix'].includes(v.stage) && Number.isInteger(v.k) && v.k >= 0 && v.k < TS.max
    && v.items.every(x => isObj(x) && typeof x.t === 'string' && x.t.length <= 300 && (x.imp === null || (typeof x.imp === 'string' && !!tsFind(TS.imp, x.imp))) && (x.u === null || (typeof x.u === 'string' && !!tsFind(TS.urgency, x.u))) && (x.hot === null || typeof x.hot === 'boolean') && (x.tm === null || (typeof x.tm === 'string' && !!tsFind(TS.time, x.tm))) && typeof x.st === 'string' && x.st.length <= 2000 && Array.isArray(x.dep) && x.dep.every(n => Number.isInteger(n) && n >= 0 && n < v.items.length));
  function tsAnalyse(items) {
    const list = items.map((it, n) => {
      const imp = tsImportant(it), days = imp ? tsFind(TS.urgency, it.u)[2] : it.hot ? 2 : 9999, w = tsFind(TS.imp, it.imp)[2], urg = days <= 5, q = imp ? (urg ? 0 : 2) : (urg ? 1 : 3);
      return { n, it, q, timed: imp, tmin: imp ? tsFind(TS.time, it.tm)[2] : null, deps: it.dep.filter(d => d !== n), key: q * 1e6 + Math.min(days, 999) * 1e3 + (4 - w) * 100 + n };
    });
    list.forEach(x => { x.eff = x.key; });
    for (let guard = 0, changed = true; changed && guard < 50; guard++) {
      changed = false;
      list.forEach(x => x.deps.forEach(d => { if (x.eff < list[d].eff) { list[d].eff = x.eff; changed = true; } }));
    }
    const placed = new Set(), order = [];
    while (order.length < list.length) {
      let free = list.filter(x => !placed.has(x.n) && x.deps.every(d => placed.has(d)));
      if (!free.length) free = list.filter(x => !placed.has(x.n));
      free.sort((a, b) => a.eff - b.eff || a.n - b.n);
      placed.add(free[0].n); order.push(free[0]);
    }
    order.forEach((x, i) => { x.pos = i + 1; x.later = Math.floor(x.eff / 1e6) === 3; });
    order.forEach(x => { x.after = x.deps.map(d => list[d]); });
    return order;
  }
  function tsMeta(x) {
    const it = x.it;
    return (tsImportant(it) ? [tsFind(TS.imp, it.imp)[1], tsFind(TS.urgency, it.u)[1], tsFind(TS.time, it.tm)[1]] : ['Не важное', it.hot ? 'срочно' : 'не срочно']).join(' · ');
  }
  const tsSteps = it => tsImportant(it) ? it.st.split('\n').map(s => s.trim()).filter(Boolean) : [];
  const tsCopy = order => order.map(x => `${x.pos}. ${x.it.t} — ${tsMeta(x)}${tsSteps(x.it).map(s => `\n   • ${s}`).join('')}`).join('\n');
  const tsRecord = order => ({ t: Date.now(), items: order.map(x => ({ t: x.it.t, q: x.q, imp: x.it.imp, ...(tsImportant(x.it) ? { u: x.it.u, tm: x.it.tm } : { hot: !!x.it.hot }), ...(tsSteps(x.it).length ? { s: tsSteps(x.it) } : {}) })) });
  const tsFromRecord = (r, i) => ({ pos: i + 1, q: r.q, later: r.q === 3, it: { t: r.t, imp: r.imp, u: r.u ?? null, hot: r.hot ?? null, tm: r.tm ?? null, st: (r.s || []).join('\n') } });
  const tsCard = x => {
    const steps = tsSteps(x.it);
    return `<li class="ts-card"><div class="ts-head"><span class="ts-num" aria-hidden="true">${x.pos}</span><div><p class="ts-title"><span class="sr-only">№${x.pos}. </span>${esc(x.it.t)}</p><p class="saved-date">${esc(tsMeta(x))}</p></div></div>${steps.length ? `<div class="ts-steps"><p class="sr-only">Шаги</p><ol>${steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>` : ''}</li>`;
  };
  const tsCards = list => `<ol class="ts-list ts-cards">${list.map(tsCard).join('')}</ol>`;
  const tsMatrix = order => `<div class="mx" role="group" aria-label="Матрица важности и срочности">
    <span class="mx-ax mx-c1" aria-hidden="true">Срочно</span><span class="mx-ax mx-c2" aria-hidden="true">Не срочно</span>
    <span class="mx-ay mx-r1" aria-hidden="true">Важно</span><span class="mx-ay mx-r2" aria-hidden="true">Не важно</span>
    ${[0, 2, 1, 3].map(q => { const rows = order.filter(x => x.q === q); return `<section class="mx-q mx-q${q}"><h3>${TS.quad[q][0]}</h3><p class="mx-sub">${TS.quad[q][1]}</p>${rows.length ? `<ul>${rows.map(x => `<li><b aria-hidden="true">${x.pos}</b><span><span class="sr-only">№${x.pos}. </span>${esc(x.it.t)}</span></li>`).join('')}</ul>` : '<p class="mx-empty">Нет задач</p>'}</section>`; }).join('')}
  </div>`;

  const GPS = {
    priorities: [['health', 'Здоровье и самочувствие', 'сон, силы, телесное и душевное самочувствие'], ['close', 'Близкие и отношения', 'семья, друзья, партнёр, общение'], ['work', 'Работа и учёба', 'задачи, карьера, учёба, результат'], ['money', 'Финансы и устойчивость', 'доход, накопления, долги, спокойствие за завтра'], ['rest', 'Отдых и удовольствие', 'отдых, радость, время для себя'], ['growth', 'Развитие и творчество', 'учиться, пробовать новое, творить'], ['autonomy', 'Самостоятельность и границы', 'решать за себя, говорить «нет», беречь свои границы'], ['contribution', 'Вклад и помощь другим', 'помогать, поддерживать, участвовать в общем деле']],
    ratings: [['toward', 'Приближает', '↗'], ['neutral', 'Не меняет', '→'], ['away', 'Отдаляет', '↘'], ['unknown', 'Пока не понимаю', '?']],
    decisions: [['act', 'Выбираю это действие'], ['change', 'Поищу другой вариант'], ['pause', 'Возьму паузу']],
    starts: ['Согласиться на ', 'Написать ', 'Отказаться от ', 'Купить '],
    drivers: [['tired', 'Усталость', 'усталость'], ['anger', 'Злость или обида', 'злость или обида'], ['fear', 'Страх или тревога', 'страх или тревога'], ['rush', 'Хочется поскорее закончить с этим', 'желание поскорее закончить'], ['duty', '«Надо» или чувство долга', '«надо»'], ['calm', 'Спокойно этого хочу'], ['unsure', 'Не знаю'], ['own', 'Свой вариант']],
    heated: ['tired', 'anger', 'fear', 'rush'],
    max: 3
  };
  const gpsPriorities = () => jget('vdoh-gps', []).filter((id, i, a) => typeof id === 'string' && GPS.priorities.some(([k]) => k === id) && a.indexOf(id) === i).slice(0, GPS.max);

  const gpsDone = decision => {
    const lead = { act: 'Выбор сверен с тем, что для тебя важно. Дальше — первый шаг.', change: 'Другой вариант можно проверить так же: «Повторить» начнёт сверку заново.', pause: 'Пауза — тоже выбор. Вернуться к решению можно, когда станет тише.' }[decision];
    const list = { act: [['tiny', 'чтобы сделать первый шаг']], change: [['problem', 'чтобы придумать другой вариант']], pause: [['wave', 'когда тянет решить прямо сейчас'], ['scen', 'чтобы взглянуть на возможные исходы']] }[decision] || [];
    const recs = list.map(([id, why]) => ({ p: byId[id], why })).filter(r => r.p && !Hidden.has(r.p.id));
    return {
      lead,
      html: recs.length ? `<h3 class="rec-h">Что может помочь дальше</h3>${recListHTML(recs)}` : '',
      bind(s) { $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec))); }
    };
  };

  const FUTURE_DAYS = { 'Через 3 дня': 3, 'Через неделю': 7, 'Через 2 недели': 14, 'Через месяц': 30, 'Через полгода': 182, 'Через год': 365 };
  const futureAt = when => Date.now() + (FUTURE_DAYS[when] || 30) * 864e5;
  const futureDate = when => { const d = new Date(futureAt(when)); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }).replace(/ г\.$/, ''); };
  function tpl(str, st) {
    return String(str || '').replace(/\{\{(\w+)(?:\|(\w+))?\}\}/g, (_, k, mod) => {
      let v = st[k];
      if (mod === 'time') { const n = Number(v); return n ? new Date(n).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''; }
      if (Array.isArray(v)) v = v.filter(Boolean).join(', ');
      if (mod === 'raw') return v === undefined || v === null ? '' : String(v).trim();
      v = v === undefined || v === null ? '' : String(v).trim().replace(/[.!…]+$/, '');
      if (mod === 'lc' && v) v = v[0].toLowerCase() + v.slice(1);
      if (mod === 'uc' && v) v = v[0].toUpperCase() + v.slice(1);
      if (mod === 'plus') v = v ? ', ' + v : '';
      if (mod === 'because') v = v ? ', потому что мне важно ' + v[0].toLowerCase() + v.slice(1) : '';
      if (mod === 'sent') v = v ? v + '.' : '';
      if (mod === 'until') v = futureDate(st[k]);
      return v;
    }).replace(/(\. ){2,}/g, '. ').replace(/\s+\./g, '.').replace(/:\s*\./g, ':').replace(/\?\./g, '?').trim();
  }
  const POSE = {
    cat: `<path class="limb" d="M56 66L52 103M64 66l-2 37M140 66v38h38"/>
      <g class="pose-a"><path class="spine" d="M58 64C84 36 118 36 140 64"/></g><g class="pose-b"><path class="spine" d="M58 64C84 84 118 84 140 64"/></g>
      <g transform="rotate(55 42 70)"><circle class="w" cx="42" cy="70" r="10"/><path class="k" d="M32 70a10 10 0 0 1 20 0c-4-3-8-4-10-4s-6 1-10 4z"/></g>`,
    child: `<path class="limb" d="M120 103h40M146 90l-24 13"/><path class="spine" d="M148 88C134 66 100 70 76 94"/><path class="limb" d="M78 94L22 102"/>
      <g transform="rotate(80 64 94)"><circle class="w" cx="64" cy="94" r="10"/><path class="k" d="M54 94a10 10 0 0 1 20 0c-4-3-8-4-10-4s-6 1-10 4z"/></g>`,
    lie: `<path class="spine" d="M42 94h70"/><path class="limb" d="M112 94h64M176 94v-12M48 101h56"/>
      <g transform="rotate(-90 28 92)"><circle class="w" cx="28" cy="92" r="10"/><path class="k" d="M18 92a10 10 0 0 1 20 0c-4-3-8-4-10-4s-6 1-10 4z"/></g>`
  };
  const HOOK_KEY = { ifthen: 'vdoh-ifthen' };
  const filledList = l => Array.isArray(l) && l.some(x => String(x || '').trim());
  const FLOW_EMPTY = {
    plan: st => !['signs', 'self', 'people', 'pros', 'safe'].some(k => filledList(st[k])) && !String(st.why || '').trim(),
    support: st => !['people', 'places', 'acts', 'things'].some(k => filledList(st[k])),
    timeout: st => !String(st.phrase || '').trim()
  };
  const hasContent = v => !!v && typeof v === 'object' && Object.values(v).some(x => Array.isArray(x) ? x.some(y => y && (typeof y !== 'string' || y.trim())) : typeof x === 'string' && x.trim());
  const SINGLE_RECORD = {
    plan: { key: 'vdoh-plan-hard', ask: 'Прежний план на трудные дни будет заменён новым. Продолжить?' },
    support: { key: 'vdoh-support', ask: 'Прежняя карта опоры будет заменена новой. Продолжить?' },
    timeout: { key: 'vdoh-timeout', ask: 'Прежний план тайм-аута будет заменён новым. Продолжить?' }
  };
  const NOT_SAVED_NOTE = '<p class="sh-lead">Пока ничего не записано, поэтому ничего не сохранено. Можно вернуться назад и заполнить хотя бы один пункт.</p>';
  const cleanLines = l => (Array.isArray(l) ? l : []).map(v => String(v || '').trim()).filter(Boolean);
  const FLOW_HOOK = {
    evening(st) {
      const rec = { t: Date.now(), done: cleanLines(st.done) };
      for (const k of ['day', 'morning', 'kind']) { const v = String(st[k] || '').trim(); if (v) rec[k] = v; }
      return jset('vdoh-evenings', [rec, ...jget('vdoh-evenings', [])]);
    },
    ifthen(st) { const t = String(st.phrase || '').trim(); if (!t) return true; return jset('vdoh-ifthen', [t, ...jget('vdoh-ifthen', []).filter(x => x !== t)]); },
    support(st) { if (FLOW_EMPTY.support(st)) return true; return jset('vdoh-support', { t: Date.now(), people: st.people || [], places: st.places || [], acts: st.acts || [], things: st.things || [] }); },
    timeout(st) { if (FLOW_EMPTY.timeout(st)) return true; return jset('vdoh-timeout', { t: Date.now(), ...timeoutRecord(st) }); }
  };
  const TIMEOUT_YA = 'Когда {{fact|lc}}, я чувствую {{feel|lc}}{{why|because}}. Прошу {{ask|lc}}.';
  function timeoutRecord(st) {
    const rec = { signs: cleanLines(st.signs), main: String(st.main || '').trim(), phrase: String(st.phrase || '').trim(), mins: Number(st.mins) || 20, after: String(st.after || '20 минут'), cool: cleanLines(st.cool), signal: String(st.signal || '').trim() };
    if (['fact', 'feel', 'ask'].every(k => String(st[k] || '').trim())) rec.ya = tpl(TIMEOUT_YA, st);
    return rec;
  }
  function timeoutPlanHTML(m) {
    const signs = (m.signs || []).filter(Boolean), cool = (m.cool || []).filter(Boolean);
    const main = m.main || signs[0] || '', others = signs.filter(v => v !== main);
    const tags = l => l.length ? `<ul class="pt-tags">${l.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : '';
    const quote = t => `<div class="kind-card say-card"><p>${esc(t)}</p></div>`;
    const after = m.after === 'час' ? '1 час' : m.after;
    const parts = [
      ['Замечаю', main ? `<p class="pt-main">${esc(main)}</p>${tags(others)}` : ''],
      ['Говорю и ухожу', m.phrase ? quote(m.phrase) + (m.signal ? `<p class="pt-small">Слово-сигнал</p>${tags([m.signal])}` : '') : ''],
      ['Остываю', after || cool.length ? (after ? `<p class="pt-main">${esc(after)}</p>` : '') + tags(cool) : ''],
      ['Возвращаюсь', m.ya ? quote(m.ya) : '']
    ].filter(x => x[1]);
    return `<div class="plan-t">${parts.map(([t, body], n) => `<section class="pt-sec"><h3 class="pt-lab"><span class="pt-n" aria-hidden="true">${n + 1}</span>${t}</h3>${body}</section>`).join('')}</div>`;
  }
  let flowStart = null;
  const FLOW_DONE = {
    grief() {
      const recs = [['letter', 'когда хочется сказать больше, чем уместилось в строке'], ['exhale', 'когда внутри тяжело и нужно выдохнуть']].map(([id, why]) => ({ p: byId[id], why })).filter(r => r.p && !Hidden.has(r.p.id));
      return {
        html: recs.length ? `<h3 class="rec-h">Что может помочь дальше</h3>${recListHTML(recs)}` : '',
        bind(s) { $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec))); }
      };
    },
    timeout(st, kind, saved) {
      const recs = list => list.map(([id, why]) => ({ p: byId[id], why })).filter(r => r.p && !Hidden.has(r.p.id));
      const recHTML = list => list.length ? `<h3 class="rec-h">Что может помочь дальше</h3>${recListHTML(list)}` : '';
      const bindRecs = s => $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec)));
      if (kind === 'plan') {
        const main = String(st.main || '').trim();
        const steps = [main ? `Замечаешь знак: ${esc(main.toLowerCase())}.` : 'Замечаешь, что начинаешь закипать.', saved ? 'Открываешь «Тайм-аут» → «Я ещё в разговоре»: твоя фраза уже подставлена.' : 'Открываешь «Тайм-аут» → «Я ещё в разговоре».', 'Говоришь её и уходишь.'];
        return {
          lead: saved ? 'План сохранён в «Моё».' : 'План не сохранён. Его можно составить заново.',
          html: (saved ? '<button class="btn btn-primary btn-wide done-plan" type="button" data-mine-plan>Открыть план в «Моё»</button>' : '')
            + `<h3 class="rec-h">Как им пользоваться</h3><ol class="done-steps">${steps.map(t => `<li>${t}</li>`).join('')}</ol>`
            + recHTML(recs([['ifthen', 'когда нужно отработать фразу заранее'], ['ask', 'когда нужно сказать о своём спокойно']])),
          bind(s) {
            bindRecs(s);
            const m = $('[data-mine-plan]', s);
            if (m) m.addEventListener('click', () => sheetToMine('/moe/saved/timeout_/'));
          }
        };
      }
      const hasPlan = validRecord('vdoh-timeout', jget('vdoh-timeout', null));
      return {
        lead: 'Пауза сделана. Разговор можно продолжить спокойнее.',
        html: (hasPlan ? '' : '<h3 class="rec-h">Подготовь план на следующий раз</h3><p class="sh-lead">Тогда в ссоре фраза и способы остыть уже будут под рукой.</p><button class="btn btn-primary btn-wide done-plan" type="button" data-plan-bridge>Составить план</button>')
          + recHTML(recs([['letter', 'когда хочется высказать то, что не вышло сказать'], ['exhale', 'когда внутри ещё неспокойно']])),
        bind(s) {
          bindRecs(s);
          const b = $('[data-plan-bridge]', s);
          if (b) b.addEventListener('click', () => { flowStart = 'sign'; $('[data-again]', s).click(); });
        }
      };
    }
  };
  const FLOW_PRELOAD = {
    timeout(st) {
      const r = jget('vdoh-timeout', null);
      if (!r || !validRecord('vdoh-timeout', r) || !String(r.phrase || '').trim()) { Object.assign(st, { noPlan: '1', mins: 20, after: '20 минут' }); return; }
      Object.assign(st, { planPhrase: r.phrase, mins: r.mins || 20, after: r.after || '20 минут', planYa: r.ya || '', planCool: cleanLines(r.cool) });
    }
  };

  function supportMapHTML(m) {
    const groups = [['people', 'Люди'], ['places', 'Места'], ['acts', 'Занятия'], ['things', 'Вещи']];
    const all = groups.flatMap(([k, n]) => (m[k] || []).filter(Boolean).map(t => ({ t, g: n })));
    const R = [70, 118];
    const nodes = all.map((x, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / Math.max(1, all.length), r = R[i % 2];
      return { ...x, x: 150 + r * Math.cos(a), y: 150 + r * Math.sin(a) };
    });
    return `<div class="smap"><svg viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r="70" class="sm-ring"/><circle cx="150" cy="150" r="118" class="sm-ring"/>
      ${nodes.map(n => `<line x1="150" y1="150" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}" class="sm-line"/>`).join('')}
      <circle cx="150" cy="150" r="24" class="sm-me"/><text x="150" y="156" class="sm-me-t">я</text>
      ${nodes.map(n => `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="6" class="sm-dot"/>`).join('')}
    </svg></div>
    <div class="sm-groups">${groups.map(([k, n]) => (m[k] || []).filter(Boolean).length ? `<div><h3 class="mini-h">${n}</h3><div class="fig-marks">${m[k].filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>` : '').join('')}</div>`;
  }

  Object.assign(RUNNERS, {

    gps(p, host, done) {
      let chosen = gpsPriorities(), action = '', rate = {}, decision = null, drive = [], driveText = '';
      const label = id => GPS.priorities.find(([k]) => k === id)[1];
      const pin = () => `<blockquote class="voice-quote thought-quote" data-label="твоё действие:">${esc(action)}</blockquote>`;
      const quoted = ids => ids.map(id => `«${label(id)}»`).join(', ');
      function pickPriorities() {
        practiceCheckpoint('gps:priorities', pickPriorities);
        setProgress(0);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Что сейчас для тебя главное?</h2>
          <p class="sh-lead">Выбери от одного до трёх текущих приоритетов.</p>
          <div class="hint-chips" role="group" aria-label="Текущие приоритеты, от одного до трёх">${GPS.priorities.map(([id, l]) => `<button class="hint-chip" type="button" data-p="${id}" aria-pressed="${chosen.includes(id)}">${esc(l)}</button>`).join('')}</div>
          <p class="gps-count" data-count aria-live="polite"></p>
          <p class="sh-note gps-hint" data-hint aria-live="polite"></p>
          <p class="privacy">Выбор запоминается на этом устройстве, его можно изменить.</p>
          <p class="gps-values"><button class="link-btn" type="button" data-values>Не знаю, что для меня главное</button></p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button></div>`);
        const nx = $('[data-next]', s), count = $('[data-count]', s), hint = $('[data-hint]', s);
        const upd = (full = false) => {
          nx.disabled = !chosen.length;
          count.textContent = full ? `Уже выбрано ${GPS.max}. Сними один, чтобы выбрать другой.` : `Выбрано: ${chosen.length} из ${GPS.max}`;
        };
        $$('[data-p]', s).forEach(b => b.addEventListener('click', () => {
          const id = b.dataset.p;
          hint.textContent = '';
          if (chosen.includes(id)) chosen = chosen.filter(x => x !== id);
          else {
            if (chosen.length >= GPS.max) { upd(true); return; }
            chosen = [...chosen, id];
            hint.textContent = `${label(id)}: ${GPS.priorities.find(([k]) => k === id)[2]}.`;
          }
          b.setAttribute('aria-pressed', String(chosen.includes(id))); vib(10); upd();
        }));
        upd();
        $('[data-values]', s).addEventListener('click', () => openPractice('values'));
        nx.addEventListener('click', () => { jset('vdoh-gps', chosen); rate = Object.fromEntries(Object.entries(rate).filter(([k]) => chosen.includes(k))); describe(); });
      }
      function describe() {
        practiceCheckpoint('gps:action', describe);
        setProgress(.2);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Какое действие обдумываешь?</h2>
          <p class="sh-lead">Одно конкретное действие: согласиться, написать, отказаться, купить.</p>
          <label class="sr-only" for="gpsAction">Действие</label>
          <textarea class="field" id="gpsAction" rows="3" maxlength="300" placeholder="Например: согласиться на дополнительный проект"></textarea>
          <div class="hint-chips gps-starts" role="group" aria-label="Начало фразы" data-starts>${GPS.starts.map((t, i) => `<button class="hint-chip" type="button" data-s="${i}">${esc(t.trim())}…</button>`).join('')}</div>
          <p class="privacy">Текст остаётся только на этом устройстве и не сохраняется.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const f = $('#gpsAction', s), nx = $('[data-next]', s), starts = $('[data-starts]', s);
        const bare = v => GPS.starts.some(t => t.trim() === v.trim());
        f.value = action;
        const upd = () => { action = f.value; const v = f.value.trim(); nx.disabled = !v || bare(v); starts.hidden = !!v && !bare(v); };
        f.addEventListener('input', upd); upd();
        $$('[data-s]', s).forEach(b => b.addEventListener('click', () => {
          f.value = GPS.starts[Number(b.dataset.s)]; upd(); f.focus(); f.setSelectionRange?.(f.value.length, f.value.length); vib(10);
        }));
        nx.addEventListener('click', () => { action = f.value.trim(); push(); });
        $('[data-prev]', s).addEventListener('click', () => { action = f.value; pickPriorities(); });
      }
      function push() {
        practiceCheckpoint('gps:push', push);
        setProgress(.4);
        const s = screen(host, `${pin()}<h2 class="sh-h sh-h-sm" data-focus>Что подталкивает прямо сейчас?</h2>
          <p class="sh-lead">Необязательно. Можно выбрать несколько.</p>
          <div class="hint-chips" role="group" aria-label="Что подталкивает к действию">${GPS.drivers.map(([id, l]) => `<button class="hint-chip" type="button" data-w="${id}" aria-pressed="${drive.includes(id)}">${esc(l)}</button>`).join('')}</div>
          <div data-own${drive.includes('own') ? '' : ' hidden'}><label class="sr-only" for="gpsOwn">Свой вариант</label><input class="field" id="gpsOwn" type="text" maxlength="80" autocomplete="off" placeholder="Что ещё подталкивает?"></div>
          <p class="privacy">Ответ нигде не сохраняется.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>Пропустить</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const nx = $('[data-next]', s), own = $('[data-own]', s), field = $('#gpsOwn', s);
        field.value = driveText;
        const upd = () => { nx.textContent = drive.length ? 'Дальше' : 'Пропустить'; own.hidden = !drive.includes('own'); };
        $$('[data-w]', s).forEach(b => b.addEventListener('click', () => {
          const id = b.dataset.w;
          drive = drive.includes(id) ? drive.filter(x => x !== id) : [...drive, id];
          b.setAttribute('aria-pressed', String(drive.includes(id))); vib(10); upd();
          if (id === 'own' && drive.includes('own')) field.focus();
        }));
        field.addEventListener('input', () => { driveText = field.value; });
        upd();
        nx.addEventListener('click', check);
        $('[data-prev]', s).addEventListener('click', describe);
      }
      function check() {
        practiceCheckpoint('gps:check', check);
        setProgress(.6);
        const s = screen(host, `${pin()}<h2 class="sh-h sh-h-sm" data-focus>Куда это ведёт?</h2>
          <p class="sh-lead">Что будет с каждым приоритетом, если поступить так?</p>
          <div class="pc-list gps-cards">${chosen.map(id => `<div class="pc"><h3>${esc(label(id))}</h3><div class="hint-chips" role="group" aria-label="${esc(label(id))}">${GPS.ratings.map(([r, l]) => `<button class="hint-chip" type="button" data-r="${id}:${r}" aria-pressed="${rate[id] === r}">${esc(l)}</button>`).join('')}</div></div>`).join('')}</div>
          <p class="sh-note">Расстояние условное: это твоя оценка направления.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const nx = $('[data-next]', s), upd = () => { nx.disabled = !chosen.every(id => rate[id]); };
        $$('[data-r]', s).forEach(b => b.addEventListener('click', () => {
          const [id, r] = b.dataset.r.split(':'); rate[id] = r;
          $$(`[data-r^="${id}:"]`, s).forEach(x => x.setAttribute('aria-pressed', String(x === b))); vib(10); upd();
        }));
        upd();
        nx.addEventListener('click', result);
        $('[data-prev]', s).addEventListener('click', push);
      }
      const verdict = () => {
        const by = r => chosen.filter(id => rate[id] === r);
        const toward = by('toward'), neutral = by('neutral'), away = by('away'), unknown = by('unknown');
        let text;
        if (toward.length && away.length) text = `Приближает: ${quoted(toward)}. Отдаляет: ${quoted(away)}. Вопрос в том, приемлема ли для тебя такая цена.`;
        else if (away.length) text = `Ни к одному из приоритетов действие не приближает. Отдаляет: ${quoted(away)}. Стоит присмотреться к другому варианту или взять паузу.`;
        else if (toward.length) text = `Действие ведёт вперёд: ${quoted(toward)}${neutral.length || unknown.length ? '; остальное либо не меняется, либо пока неясно' : ''}. Отдаляющего среди выбранного нет.`;
        else if (neutral.length) text = 'Действие почти не влияет на выбранное важное. Возможно, оно не так значимо или пора назвать другой приоритет.';
        else text = 'Пока неясно, куда ведёт действие. Это тоже результат: понять можно, прежде чем решать.';
        const q = unknown.length ? `Что нужно узнать, чтобы понять про ${quoted(unknown)}?` : '';
        const heated = drive.filter(id => GPS.heated.includes(id)), names = drive.map(id => GPS.drivers.find(([k]) => k === id)[2]).filter(Boolean);
        if (drive.includes('own') && driveText.trim()) names.push(`«${driveText.trim()}»`);
        let nudge = '';
        if (heated.length) nudge = `Сейчас подталкивает: ${names.join(', ')}. В таком состоянии оценки легко искажаются, поэтому пауза может быть хорошим вариантом.`;
        else if (drive.includes('duty')) nudge = 'Подталкивает «надо». Стоит спросить себя, чьё это «надо» и совпадает ли оно с твоими приоритетами.';
        return { text, q, nudge, away };
      };
      function result() {
        practiceCheckpoint('gps:result', result);
        setProgress(1);
        const v = verdict();
        const groups = [['toward', 'Приближает'], ['neutral', 'Не меняет'], ['away', 'Отдаляет'], ['unknown', 'Пока неясно']].map(([r, h]) => [r, h, chosen.filter(id => rate[id] === r)]).filter(g => g[2].length);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Что показала сверка</h2>
          <div class="gps-summary"><blockquote class="critic-quote">${esc(action)}</blockquote><p class="gps-verdict">${esc(v.text)}</p></div>
          ${v.q ? `<p class="sh-lead">${esc(v.q)}</p>` : ''}
          <ul class="ts-list gps-list">${groups.map(([r, , ids]) => ids.map(id => { const [, l, mark] = GPS.ratings.find(([k]) => k === r); return `<li class="ts-item gps-${r}"><span class="ts-num" aria-hidden="true">${mark}</span><div><p class="ts-title">${esc(label(id))}</p><p class="saved-date">${esc(l)}</p></div></li>`; }).join('')).join('')}</ul>
          <p class="sh-note">Это твои оценки, а не прогноз. Один выбор может по-разному влиять на важное.</p>
          ${v.nudge ? `<p class="gps-nudge">${esc(v.nudge)}</p>` : ''}
          <h3 class="mini-h">Как хочешь поступить?</h3>
          <div class="opts" role="group" aria-label="Мой выбор">${GPS.decisions.map(([d, l]) => `<button class="opt${decision === d ? ' sel' : ''}" type="button" data-d="${d}" aria-pressed="${decision === d}">${esc(l)}</button>`).join('')}</div>
          <div data-after aria-live="polite"></div>
          <p class="sh-note">Если действие связано с вредом себе или другим, это повод поговорить со специалистом.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button><button class="btn btn-ghost btn-wide" type="button" data-help>Где получить помощь</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const after = $('[data-after]', s);
        const show = () => {
          const text = { act: v.away.length ? `Ты выбираешь действие, зная, что оно отдаляет: ${quoted(v.away)}. Это осознанный выбор.` : 'Выбор сверен с тем, что для тебя важно, — это опора.', change: 'Можно сформулировать другое действие и пройти сверку ещё раз.', pause: 'Пауза — тоже выбор. Решать можно, когда станет тише.' }[decision];
          after.innerHTML = decision ? `<p class="sh-lead">${esc(text)}</p>` : '';
        };
        $$('[data-d]', s).forEach(b => b.addEventListener('click', () => {
          decision = b.dataset.d;
          $$('[data-d]', s).forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', String(x === b)); }); vib(10); show();
        }));
        show();
        $('[data-done]', s).addEventListener('click', () => done(gpsDone(decision)));
        $('[data-help]', s).addEventListener('click', () => closeSheet(goHelp));
        $('[data-prev]', s).addEventListener('click', check);
      }
      pickPriorities();
      return () => {};
    },

    tasksort(p, host, done) {
      let items = [], stage = 'list', k = 0, timer = null;
      const draftKey = 'tasksort';
      const readDraft = () => { const d = jget('vdoh-drafts', {})[draftKey]; return d && tsDraftValid(tsMigrate(d.value)) ? d : null; };
      const saveDraft = () => {
        if (!items.length) return;
        const drafts = jget('vdoh-drafts', {}); drafts[draftKey] = { v: 1, t: Date.now(), value: { items, stage, k } };
        mineSave('vdoh-drafts', drafts);
      };
      const dropDraft = () => { const drafts = jget('vdoh-drafts', {}); if (drafts[draftKey]) { delete drafts[draftKey]; mineSave('vdoh-drafts', drafts); } };
      const blank = t => ({ t, imp: null, u: null, hot: null, tm: null, st: '', dep: [] });
      const chips = (name, attr, list, selected) => `<div class="hint-chips" role="group" aria-label="${esc(name)}">${list.map(([id, label]) => `<button class="hint-chip" type="button" data-${attr}="${id}" aria-pressed="${selected === id}">${esc(label)}</button>`).join('')}</div>`;
      const resumeOrList = () => {
        const d = readDraft();
        if (!d) { list(); return; }
        practiceCheckpoint('tasks:resume', resumeOrList);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Есть незаконченный разбор</h2>
          <p class="sh-lead">Дел: ${d.value.items.length}. Сохранён ${fmtDate(d.t)}.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-go>Продолжить</button><button class="btn btn-ghost btn-wide" type="button" data-fresh>Начать заново</button></div>`);
        $('[data-go]', s).addEventListener('click', () => { items = d.value.items; k = d.value.k; stage = d.value.stage; ({ list, item: () => item(k), deps, result, matrix }[stage])(); });
        $('[data-fresh]', s).addEventListener('click', () => { dropDraft(); items = []; list(); });
      };
      function list() {
        stage = 'list'; clearTimeout(timer);
        practiceCheckpoint('tasks:list', list);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Какие дела висят над тобой?</h2>
          <p class="sh-lead">Выпиши всё по одному в строке. Порядок не важен. До ${TS.max} дел.</p>
          <label class="sr-only" for="tsField">Дела, по одному в строке</label>
          <textarea class="field" id="tsField" rows="8" placeholder="Сдать отчёт&#10;Оплатить счета&#10;Записаться к врачу"></textarea>
          <p class="field-hint" data-hint aria-live="polite"></p>
          <p class="privacy">Текст хранится только на этом устройстве, пока не закончишь разбор.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Разобрать</button></div>`);
        const f = $('#tsField', s), hint = $('[data-hint]', s), nx = $('[data-next]', s);
        f.value = items.map(x => x.t).join('\n');
        const lines = () => f.value.split('\n').map(x => x.trim()).filter(Boolean);
        const upd = () => {
          const n = lines().length;
          nx.disabled = !n || n > TS.max;
          hint.textContent = !n ? '' : n > TS.max ? `Многовато: оставь до ${TS.max} дел` : `${n} ${plural(n, ['дело', 'дела', 'дел'])}`;
        };
        f.addEventListener('input', upd); upd();
        nx.addEventListener('click', () => {
          const titles = lines(), old = new Map(items.map(x => [x.t, x]));
          items = titles.map(t => old.get(t) || blank(t));
          items.forEach(x => { x.dep = x.dep.filter(d => d < items.length); });
          k = 0; saveDraft(); item(0);
        });
      }
      function item(i) {
        stage = 'item'; k = i; clearTimeout(timer);
        practiceCheckpoint('tasks:item:' + i, () => item(i));
        setProgress(i / (items.length + 2));
        const it = items[i];
        const s = screen(host, `<p class="q-period"><span>Дело ${i + 1} из ${items.length}</span></p>
          <h2 class="q-text" style="min-height:0" data-focus>${esc(it.t)}</h2>
          <h3 class="mini-h">Насколько это дело важное?</h3>${chips('Важность', 'i', TS.imp, it.imp)}
          <div data-hot hidden><h3 class="mini-h">Это срочно?</h3>${chips('Срочность', 'h', TS.hot, it.hot === null ? null : it.hot ? 'y' : 'n')}</div>
          <div data-more hidden>
            <h3 class="mini-h">Когда нужно сделать?</h3>${chips('Срок', 'u', TS.urgency, it.u)}
            <h3 class="mini-h">Сколько времени займёт?</h3>${chips('Время', 't', TS.time, it.tm)}
            <label class="mini-h" for="tsSteps">Шаги — необязательно, один на строку</label>
            <textarea class="field" id="tsSteps" rows="3"></textarea>
          </div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const steps = $('#tsSteps', s), nx = $('[data-next]', s), hot = $('[data-hot]', s), more = $('[data-more]', s);
        steps.value = it.st;
        const upd = () => {
          const imp = tsImportant(it);
          hot.hidden = !it.imp || imp; more.hidden = !imp;
          nx.disabled = !it.imp || (imp ? !it.u || !it.tm : it.hot === null);
        };
        const pick = (attr, set) => $$(`[data-${attr}]`, s).forEach(b => b.addEventListener('click', () => {
          set(b.dataset[attr]);
          $$(`[data-${attr}]`, s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          vib(10); upd();
        }));
        pick('i', v => { it.imp = v; });
        pick('h', v => { it.hot = v === 'y'; });
        pick('u', v => { it.u = v; });
        pick('t', v => { it.tm = v; });
        steps.addEventListener('input', () => { it.st = steps.value; });
        upd();
        nx.addEventListener('click', () => {
          it.st = steps.value;
          if (i + 1 < items.length) { stage = 'item'; k = i + 1; } else { stage = items.length > 1 ? 'deps' : 'result'; k = 0; }
          saveDraft();
          if (stage === 'item') item(k); else if (stage === 'deps') deps(); else result();
        });
        $('[data-prev]', s).addEventListener('click', () => { it.st = steps.value; i ? item(i - 1) : list(); });
      }
      function deps() {
        stage = 'deps'; clearTimeout(timer);
        practiceCheckpoint('tasks:deps', deps);
        setProgress((items.length) / (items.length + 2));
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Что от чего зависит</h2>
          <p class="sh-lead">Если дело нельзя начать, пока не сделано другое, отметь это. Если зависимостей нет, просто иди дальше.</p>
          ${items.map((it, n) => `<div class="pc"><h3>${esc(it.t)}</h3><p class="sh-note" style="margin-top:0">Сначала нужно сделать:</p><div class="hint-chips" role="group" aria-label="${esc(it.t)}: сначала нужно сделать">${items.map((o, j) => j === n ? '' : `<button class="hint-chip" type="button" data-d="${n}-${j}" aria-pressed="${it.dep.includes(j)}">${esc(o.t)}</button>`).join('')}</div></div>`).join('')}
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next></button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const nx = $('[data-next]', s);
        const upd = () => { nx.textContent = items.some(x => x.dep.length) ? 'Дальше' : 'Зависимостей нет'; };
        $$('[data-d]', s).forEach(b => b.addEventListener('click', () => {
          const [n, j] = b.dataset.d.split('-').map(Number), it = items[n];
          it.dep = it.dep.includes(j) ? it.dep.filter(x => x !== j) : [...it.dep, j];
          b.setAttribute('aria-pressed', String(it.dep.includes(j))); vib(10); upd();
        }));
        upd();
        nx.addEventListener('click', () => { stage = 'result'; saveDraft(); result(); });
        $('[data-prev]', s).addEventListener('click', () => item(items.length - 1));
      }
      function result() {
        stage = 'result'; clearTimeout(timer);
        practiceCheckpoint('tasks:result', result);
        setProgress(1); saveDraft();
        const order = tsAnalyse(items), main = order.filter(x => !x.later), later = order.filter(x => x.later), first = order.filter(x => x.q === 0).length;
        const known = main.filter(x => x.timed && x.tmin !== null), unknown = main.filter(x => x.timed && x.tmin === null).length, total = known.reduce((a, x) => a + x.tmin, 0);
        const parts = [`Было ${order.length} ${plural(order.length, ['дело', 'дела', 'дел'])}.`, first ? `${first} из них важных и срочных — с них и начнём.` : 'Ничего важного и срочного одновременно — можно выдохнуть.'];
        if (total || unknown) parts.push(`В плане: ${[total ? tsMinutes(total) : '', unknown ? `${total ? 'плюс ' : ''}${unknown} ${plural(unknown, ['дело', 'дела', 'дел'])} без оценки` : ''].filter(Boolean).join(' ')}.`);
        if (later.length) parts.push(`${later.length} ${plural(later.length, ['дело можно', 'дела можно', 'дел можно'])} отложить.`);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Порядок действий</h2>
          <p class="sh-lead">${esc(parts.join(' '))}</p>
          ${tsCards(main)}
          ${later.length ? `<h3 class="mini-h">Можно отложить</h3>${tsCards(later)}` : ''}
          <p class="sh-note">Всё сразу сделать не получится, и это нормально. Для начала хватит первого дела из списка.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>Дальше</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        $('[data-next]', s).addEventListener('click', () => { stage = 'matrix'; saveDraft(); matrix(); });
        $('[data-prev]', s).addEventListener('click', () => (items.length > 1 ? deps() : item(0)));
      }
      function matrix() {
        stage = 'matrix'; clearTimeout(timer);
        practiceCheckpoint('tasks:matrix', matrix);
        setProgress(1); saveDraft();
        const order = tsAnalyse(items); let savedRun = false;
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Матрица дел</h2>
          <p class="sh-lead">Так дела распределились по важности и срочности. Номер в кружке — место дела в порядке действий.</p>
          ${tsMatrix(order)}
          <p class="tr-saved" data-saved hidden><i aria-hidden="true"></i><span></span></p>
          <div class="sh-actions"><button class="btn btn-ghost btn-wide" type="button" data-save>Сохранить в «Моё»</button><button class="btn btn-ghost btn-wide" type="button" data-copy>Скопировать список</button><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button><button class="link-btn" type="button" data-prev>Назад</button></div>`);
        const save = $('[data-save]', s), note = $('[data-saved]', s);
        const mark = ok => {
          note.hidden = false; note.classList.toggle('dm-unsaved', !ok);
          $('span', note).textContent = ok ? 'Сохранено в «Моё → Списки дел»' : 'Не сохранено. Список можно скопировать.';
          if (ok) { savedRun = true; save.disabled = true; save.textContent = 'Сохранено в «Моё»'; }
        };
        save.addEventListener('click', () => {
          if (savedRun) return;
          const commit = () => mark(jset(TS.key, [tsRecord(order), ...jget(TS.key, [])]));
          if (!atLimit(TS.key)) commit();
          else askConfirm(LIMIT_TEXT, 'Заменить старейшую').then(yes => { if (yes) withReplace([TS.key], commit); else mark(false); });
        });
        $('[data-copy]', s).addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(tsCopy(order)); toast('Список скопирован.'); }
          catch (e) { toast('Не получилось скопировать. Выдели текст и скопируй вручную.'); }
        });
        $('[data-done]', s).addEventListener('click', () => { dropDraft(); done(); });
        $('[data-prev]', s).addEventListener('click', result);
      }
      resumeOrList();
      return () => clearTimeout(timer);
    },

    flow(p, host, done) {
      const F = p.flow, st = {}, hist = [], ownDraft = {};
      if (FLOW_PRELOAD[p.id]) FLOW_PRELOAD[p.id](st);
      const visual = p.id === 'move10' ? chargeVisual() : 'both';
      const characters = visual === 'both' ? ['girl', 'cat'] : [visual];
      let stopT = null, timer = null, amb = null;
      const T = s => esc(tpl(s, st));
      const at = key => F.findIndex(x => x.key === key);
      const chipSets = {}, shuffled = {};
      const pickChips = (i, x) => {
        if (chipSets[i]) return chipSets[i];
        const list = [...x.chips];
        if (x.pick && x.pick < list.length) { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } list.length = x.pick; }
        return chipSets[i] = list;
      };
      if (p.dim) sheet.classList.add('night');
      const syncAmb = on => { if (!p.ambient) return; if (on && !amb && AudioKit.ensure()) amb = AudioKit.relax(); else if (!on && amb) { amb.stop(); amb = null; } };
      Snd.listener = syncAmb; syncAmb(Snd.on);
      const clear = () => { if (stopT) { stopT(); stopT = null; } clearTimeout(timer); };
      const finishWith = (kind, saved) => done(FLOW_DONE[p.id] ? FLOW_DONE[p.id](st, kind, saved) : undefined);
      const next = (i, opt) => {
        const x = F[i];
        if (opt && opt.plus) Object.entries(opt.plus).forEach(([k, v]) => { st[k] = (Number(st[k]) || 0) + v; });
        const to = opt && opt.go ? opt.go : x.route ? x.route[1][st[x.route[0]]] || x.next : x.next;
        go(to ? at(to) : i + 1, true);
      };
      const backBtn = () => hist.length > 1 ? '<button class="link-btn" type="button" data-back>Назад</button>' : '';
      const bindBack = s => { const b = $('[data-back]', s); if (b) b.addEventListener('click', () => { hist.pop(); go(hist.pop(), true); }); };
      function go(i, push) {
        clear();
        if (i < 0 || i >= F.length) {
          finishWith('end'); return;
        }
        const x = F[i];
        if (x.skipIf && !st[x.skipIf]) { next(i); return; }
        if (x.skipFew) { const a = [].concat(st[x.skipFew] || []).filter(Boolean); if (a.length < 2) { st[x.id] = a[0] || ''; next(i); return; } }
        if (x.mark && !st[x.mark]) st[x.mark] = Date.now() + (Number(st.mins) || 20) * 60000;
        if (p.nightSteps) sheet.classList.toggle('night', !!x.night);
        if (push) hist.push(i);
        const path = [...hist];
        practiceCheckpoint('flow:' + i, () => { hist.splice(0, hist.length, ...path); go(i, false); });
        if (restoringSheet) { if (p.dim) sheet.classList.add('night'); Snd.listener = syncAmb; syncAmb(Snd.on); }
        setProgress(i / F.length);
        const K = RENDER[x.k] || RENDER.info;
        K(x, i);
        if (p.steps && x.k !== 'summary') {
          const quote = x.quote && st[x.quote] ? `<blockquote class="voice-quote thought-quote"${p.quoteLabel ? ` data-label="${esc(p.quoteLabel)}"` : ''}>${esc(st[x.quote])}</blockquote>` : '';
          host.lastElementChild.insertAdjacentHTML('afterbegin', `<p class="q-period"><span>Шаг ${x.sn || i + 1} из ${x.sn ? p.stepsOf : F.length - 1}</span></p>${quote}`);
        }
        if (x.fork) host.lastElementChild.insertAdjacentHTML('afterbegin', forkHTML(x.fork === 'pick' ? st.pk : x.fork));
      }
      const RENDER = {
        movement(x, i) {
          const s = screen(host, `<p class="movement-step">${i + 1} из ${F.length}</p>
            <h2 class="run-title movement-title" data-focus data-movement-title aria-live="polite"></h2>
            <div class="movement-art" aria-hidden="true"><div class="movement-person" data-person></div><div class="movement-cat" data-cat></div></div>
            <div class="movement-timer" role="timer" aria-label="Осталось в блоке"><b data-movement-left>${fmtTime(x.s)}</b></div>
            <p class="run-sub movement-hint" data-sub aria-live="polite"></p>
            <div class="run-controls"><button class="icon-btn" type="button" data-movement-prev aria-label="Предыдущий шаг">${ICON.prev}</button><button class="icon-btn" type="button" data-pause aria-label="Пауза">${ICON.pause}</button><button class="icon-btn" type="button" data-next aria-label="Дальше">${ICON.next}</button></div>`);
          s.classList.add('movement-screen', 'movement-visual-' + visual);
          if (p.id === 'move10') s.classList.add('movement-layout-preview');
          const title = $('[data-movement-title]', s), sub = $('[data-sub]', s), left = $('[data-movement-left]', s), pb = $('[data-pause]', s);
          const art = $('.movement-art', s);
          let elapsed = 0, paused = false, phaseIndex = -1, lastPose = -1, lastHint = '', lastBreath = -1;
          const before = F.slice(0, i).reduce((n, row) => n + row.s, 0);
          const update = () => {
            let offset = 0, n = 0;
            while (n < x.movement.length - 1 && elapsed + 1e-7 >= offset + x.movement[n].s) offset += x.movement[n++].s;
            const phase = x.movement[n], local = elapsed - offset;
            const animation = phase.animation && MOVEMENT_ANIMATIONS[phase.animation];
            if (phaseIndex !== n) {
              phaseIndex = n; lastPose = -1; lastBreath = -1;
              title.textContent = phase.t;
              art.classList.toggle('movement-frame-art', !!animation);
              if (animation) {
                art.innerHTML = `<svg class="movement-frame-scene" viewBox="120 30 660 600" aria-hidden="true">${characters.map(character => {
                  const sprite = animation.sprites[character];
                  return `<svg data-${character === 'girl' ? 'person' : 'cat'} data-sprite="${character}" overflow="hidden" preserveAspectRatio="none"><image href="/img/movement-charge/${sprite.file}?v=${assetVersion()}" width="${sprite.width}" height="${sprite.height}"></image></svg>`;
                }).join('')}</svg>`;
              } else {
                art.innerHTML = '<div class="movement-person" data-person></div><div class="movement-cat" data-cat></div>';
                for (const [character, target] of [['girl', $('[data-person]', s)], ['cat', $('[data-cat]', s)]]) {
                  if (!characters.includes(character)) { target.remove(); continue; }
                  const count = character === 'cat' && ['13', '17'].includes(phase.asset) || phase.mode === 'steady' ? 1 : 2;
                  target.innerHTML = Array.from({ length: count }, (_, pose) => `<img src="/img/movement-charge/${character}-${phase.asset}-${pose}.png?v=${assetVersion()}" width="720" height="720" alt="" data-pose="${pose}" decoding="async">`).join('');
                }
              }
            }
            const switched = local + 1e-7 >= phase.s / 2;
            const breath = local % 6 < 2 ? 0 : 1;
            const frameTime = animation?.reverseHalfway && switched ? phase.s - local : local;
            const pose = animation ? Math.floor((frameTime + 1e-7) / animation.frameSeconds) % 8 : phase.mode === 'steady' ? 0 : phase.mode === 'side' ? Number(switched) : phase.mode === 'breath' ? breath : Math.floor(local / 3) % 2;
            if (pose !== lastPose) {
              if (animation) {
                for (const character of characters) {
                  const target = $(`[data-sprite="${character}"]`, s), index = animation.order[character][pose];
                  const frame = animation.sprites[character].frames[index], crop = frame.crop, layout = animation.layout?.[character];
                  const scale = frame.scale * (layout ? visual === 'both' ? layout.pairScale : layout.soloScale : character === 'girl' ? 1 : visual === 'cat' ? 1.24 : .48);
                  const axis = visual === 'both' ? layout?.x ?? (character === 'girl' ? 340 : 560) : 450;
                  const ground = layout?.ground ?? (character === 'girl' ? 530 : 610);
                  target.dataset.pose = String(index);
                  target.setAttribute('viewBox', crop.join(' '));
                  for (const [key, value] of Object.entries({ x: axis + (crop[0] - frame.anchor[0]) * scale, y: ground + (crop[1] - frame.anchor[1]) * scale, width: crop[2] * scale, height: crop[3] * scale })) target.setAttribute(key, String(value));
                }
                art.dataset.frame = String(pose);
              } else {
                for (const target of ['[data-person]', '[data-cat]']) {
                  const element = $(target, s); if (!element) continue;
                  const imgs = $$('img', element); imgs.forEach((img, k) => img.classList.toggle('on', k === (imgs.length === 1 ? 0 : pose)));
                }
              }
              lastPose = pose;
            }
            const hint = phase.mode === 'breath' ? `${breath ? 'Плавный выдох · 4 с' : 'Спокойный вдох · 2 с'}. Без задержек и усилия.` : switched && phase.other ? phase.other : phase.d;
            if (hint !== lastHint) { sub.textContent = hint; lastHint = hint; }
            if (phase.mode === 'breath' && breath !== lastBreath) { if (Snd.on && !paused) AudioKit.chime(breath ? 392 : 523.25, { gain: .04 }); lastBreath = breath; }
            const label = fmtTime(x.s - elapsed); if (left.textContent !== label) left.textContent = label;
            setProgress((before + elapsed) / p.durationSeconds);
          };
          pb.addEventListener('click', () => { paused = !paused; pauseToggle(pb, paused); s.classList.toggle('movement-paused', paused); });
          $('[data-movement-prev]', s).addEventListener('click', previousPracticeStep);
          $('[data-next]', s).addEventListener('click', () => next(i));
          update(); vib(25); if (Snd.on && x.movement[0].mode !== 'breath') AudioKit.chime(523.25, { gain: .06 });
          stopT = loop(dt => {
            if (paused || document.hidden) return;
            elapsed = Math.min(x.s, elapsed + dt);
            if (elapsed + 1e-7 >= x.s) { vib([20, 60, 20]); next(i); return; }
            update();
          });
        },
        say(x, i) {
          const quotes = (x.quotes || (x.quote ? [{ t: x.quote, alt: x.quoteAlt, ifKey: x.quoteIf }] : [])).map(q => ({ src: q.src, t: tpl(q.ifKey && !st[q.ifKey] ? q.alt : q.t, st) })).filter(q => q.t);
          const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            ${quotes.map((q, n) => `<div class="kind-card say-card">${q.src ? `<small class="say-src">${esc(q.src)}</small>` : ''}<p>${esc(q.t)}</p>${x.copy === false ? '' : `<button class="link-btn" type="button" data-say="${n}">Скопировать</button>`}</div>`).join('')}
            ${x.note ? `<p class="sh-note">${T(x.note)}</p>` : ''}
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>${esc(x.b || 'Дальше')}</button>${x.b2 ? `<button class="btn btn-ghost btn-wide" type="button" data-b2>${esc(x.b2.t)}</button>` : ''}${backBtn()}</div>`);
          $$('[data-say]', s).forEach(b => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(quotes[+b.dataset.say].t); toast('Скопировано.'); } catch (e) { toast('Выдели текст и скопируй вручную.'); } }));
          $('[data-next]', s).addEventListener('click', () => next(i, x.plus ? { plus: x.plus } : undefined));
          const b2 = $('[data-b2]', s); if (b2) b2.addEventListener('click', () => next(i, { go: x.b2.go }));
          bindBack(s);
        },
        info(x, i) {
          const s = screen(host, `<h2 class="${x.big ? 'q-text flow-big' : 'sh-h sh-h-sm'}" data-focus>${T(x.t)}</h2>
            ${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            ${x.card ? `<div class="kind-card"><p>${T(x.card)}</p></div>` : ''}
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>${esc(x.b || 'Дальше')}</button>${x.help ? '<button class="btn btn-ghost btn-wide" type="button" data-help>Где получить помощь</button>' : ''}${backBtn()}</div>`);
          $('[data-next]', s).addEventListener('click', () => next(i)); bindBack(s);
          const hb = $('[data-help]', s); if (hb) hb.addEventListener('click', () => closeSheet(goHelp));
        },
        field(x, i) {
          const multi = (x.rows || 3) > 1;
          const chipList = x.chipsBy ? (x.chipsMap[st[x.chipsBy]] || x.chips) : x.chips;
          const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            ${chipList ? `<div class="hint-chips" style="margin-top:14px">${chipList.map((c, n) => `<button class="hint-chip" type="button" data-c="${n}"${x.chipsMulti ? ' aria-pressed="false"' : ''}>${esc(c)}</button>`).join('')}</div>` : ''}
            <label class="sr-only" for="ff${i}">${T(x.t)}</label>
            ${multi ? `<textarea class="field" id="ff${i}" rows="${x.rows || 3}" placeholder="${T(x.ph || '')}"></textarea>`
              : `<input class="field field-line" id="ff${i}" ${x.num ? 'type="number" inputmode="numeric" min="0"' : 'type="text"'} autocomplete="off" placeholder="${T(x.ph || '')}">`}
            ${p.steps && F.findIndex(y => y.k === 'field') !== i ? '' : `<p class="privacy">${esc(x.privacy || 'Текст остаётся только на этом устройстве.')}</p>`}
            ${x.copyable ? '<button class="link-btn" type="button" data-copy>Скопировать</button>' : ''}
            ${x.warn ? `<p class="sh-note" data-warn hidden>${T(x.warn.t)}</p>` : ''}
            ${x.note ? `<p class="sh-note">${T(x.note)}</p>` : ''}
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>${esc(x.b || 'Дальше')}</button>
              ${x.help ? '<button class="btn btn-ghost btn-wide" type="button" data-help>Где получить помощь</button>' : ''}${x.optional ? `<button class="btn btn-ghost btn-wide" type="button" data-skip>${esc(x.optional)}</button>` : ''}${backBtn()}</div>`);
          const f = $(`#ff${i}`, s), nx = $('[data-next]', s);
          if (x.prefill) { const auto = tpl(x.prefill, st); f.value = st[x.id] === undefined || st[x.id] === st[x.id + '_auto'] ? auto : st[x.id]; st[x.id + '_auto'] = auto; }
          else f.value = st[x.id] || '';
          const parts = () => f.value.split(',').map(v => v.trim()).filter(Boolean);
          const mark = () => { if (!x.chipsMulti) return; const cur = parts().map(v => v.toLowerCase()); $$('[data-c]', s).forEach(b => b.setAttribute('aria-pressed', String(cur.includes(chipList[+b.dataset.c].toLowerCase())))); };
          const wn = $('[data-warn]', s), wre = x.warn ? new RegExp(x.warn.re, 'i') : null;
          const upd = () => { st[x.id] = f.value; nx.disabled = !f.value.trim(); mark(); if (wn) wn.hidden = !wre.test(f.value); };
          f.addEventListener('input', upd); upd();
          if (!multi) f.addEventListener('keydown', e => { if (e.key === 'Enter' && f.value.trim()) nx.click(); });
          $$('[data-c]', s).forEach(b => b.addEventListener('click', () => {
            const chip = chipList[+b.dataset.c];
            if (x.chipsMulti) { const list = parts(), at = list.findIndex(v => v.toLowerCase() === chip.toLowerCase()); if (at >= 0) list.splice(at, 1); else list.push(chip); f.value = list.join(', '); }
            else if (x.chipsAdd) f.value = (f.value.trim() ? f.value.replace(/\s+$/, '') + '\n' : '') + chip + x.chipsAdd;
            else f.value = chip;
            upd(); tapFocus(f);
          }));
          const cp = $('[data-copy]', s);
          if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(f.value); toast('Скопировано.'); } catch (e) { toast('Выдели текст и скопируй вручную.'); } });
          nx.addEventListener('click', () => { st[x.id] = f.value.trim(); next(i); });
          const sk = $('[data-skip]', s); if (sk) sk.addEventListener('click', () => { st[x.id] = ''; next(i); });
          const hb = $('[data-help]', s); if (hb) hb.addEventListener('click', () => closeSheet(goHelp));
          bindBack(s);
        },
        choice(x, i) {
          let opts = (x.from ? (st[x.from] || []).filter(Boolean) : x.opts).map(o => typeof o === 'string' ? { t: o } : o);
          if (x.plan && Array.isArray(st[x.plan]) && st[x.plan].length) {
            const mine = o => st[x.plan].includes(o.t);
            opts = [...opts.filter(mine).map(o => ({ ...o, d: [o.d, 'из твоего плана'].filter(Boolean).join(' · ') })), ...opts.filter(o => !mine(o))];
          }
          if (x.shuffle) {
            if (!shuffled[i]) { const l = [...opts]; for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } shuffled[i] = l; }
            opts = shuffled[i];
          }
          const sel = new Set([].concat(st[x.id] || []));
          const s = screen(host, `${x.feedback ? `<h2 class="exp-h" data-focus>${T(x.t)}</h2><div class="kind-card say-card exp-scene"><p>${T(x.d)}</p></div>` : `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}`}
            <div class="opts${x.grid ? ' opts-grid' : ''}${x.iconTop ? ' opts-icons' : ''}">${opts.map((o, n) => `<button class="opt opt-in${sel.has(o.t) ? ' sel' : ''}" type="button" data-o="${n}" style="--k:${n}" ${x.multi || x.feedback ? `aria-pressed="${sel.has(o.t)}"` : ''}>
              ${o.icon && OPT_ICON[o.icon] ? `<svg class="opt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${OPT_ICON[o.icon]}</svg>` : ''}<span>${esc(o.t)}${o.d ? `<small class="opt-d">${esc(o.d)}</small>` : ''}</span></button>`).join('')}
              ${x.own ? `<button class="opt opt-in opt-own" type="button" data-own style="--k:${opts.length}"><span>${esc(x.own)}…</span></button>` : ''}</div>
            ${x.own ? `<div class="own-row" data-own-row ${ownDraft[i] !== undefined ? '' : 'hidden'} style="margin-top:10px"><label class="sr-only" for="own${i}">${esc(x.own)}</label><input class="field field-line" id="own${i}" type="text" autocomplete="off" placeholder="Своими словами"><button class="btn btn-primary" type="button" data-own-ok disabled>Готово</button></div>` : ''}
            ${x.feedback ? '<div class="exp-fb" data-fb hidden aria-live="polite"><h3 class="mini-h">Что получилось</h3><p class="sh-lead" data-fb-text></p></div>' : ''}
            ${x.note ? `<p class="sh-note">${T(x.note)}</p>` : ''}
            <div class="sh-actions">${x.multi ? '<button class="btn btn-primary btn-wide" type="button" data-next>Дальше</button>' : x.feedback ? '<button class="btn btn-primary btn-wide" type="button" data-next disabled>Дальше</button>' : ''}${x.optional ? `<button class="btn btn-ghost btn-wide" type="button" data-skip>${esc(x.optional)}</button>` : ''}${backBtn()}</div>`);
          const nx = x.feedback ? null : $('[data-next]', s);
          const upd = () => { if (nx) nx.disabled = !sel.size; };
          const fbBox = x.feedback ? $('[data-fb]', s) : null, fbNext = x.feedback ? $('[data-next]', s) : null;
          const fbShow = o => {
            $$('[data-o]', s).forEach(y => { const on = opts[+y.dataset.o] === o; y.classList.toggle('sel', on); y.setAttribute('aria-pressed', String(on)); });
            $('[data-fb-text]', s).textContent = o.set.fb;
            fbBox.hidden = false; fbNext.disabled = false;
          };
          const fbChosen = () => opts.find(o => o.t === st[x.id]);
          if (x.feedback) {
            if (fbChosen()) fbShow(fbChosen());
            fbNext.addEventListener('click', () => { const o = fbChosen(); if (o) next(i, o); });
          }
          const sk = $('[data-skip]', s); if (sk) sk.addEventListener('click', () => { st[x.id] = x.multi ? [] : ''; st[x.id + 'Q'] = ''; next(i, x.skipTo ? { go: x.skipTo } : undefined); });
          $$('[data-o]', s).forEach(b => b.addEventListener('click', () => {
            const o = opts[+b.dataset.o];
            if (x.multi) {
              if (sel.has(o.t)) sel.delete(o.t); else { if (x.max && sel.size >= x.max) { toast(`Можно выбрать до ${x.max}.`); return; } sel.add(o.t); }
              b.classList.toggle('sel', sel.has(o.t)); b.setAttribute('aria-pressed', String(sel.has(o.t))); st[x.id] = [...sel];
              if (opts.some(o => o.q)) st[x.id + 'Q'] = opts.filter(o => o.q && sel.has(o.t)).map(o => o.q).join(' ');
              upd(); return;
            }
            if (x.feedback) { vib(10); st[x.id] = o.t; fbShow(o); fbBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
            b.classList.add('sel'); vib(10);
            st[x.id] = o.t; if (o.set) Object.assign(st, o.set);
            clearTimeout(timer); timer = setTimeout(() => next(i, o), 240);
          }));
          if (nx) nx.addEventListener('click', () => { st[x.id] = [...sel]; next(i); });
          const ob = $('[data-own]', s);
          if (ob) {
            const row = $('[data-own-row]', s), inp = $('input', row), ok = $('[data-own-ok]', row);
            inp.value = ownDraft[i] || ''; ok.disabled = !inp.value.trim();
            ob.addEventListener('click', () => { ownDraft[i] = inp.value; ob.classList.add('sel'); row.hidden = false; inp.focus(); });
            inp.addEventListener('input', () => { ownDraft[i] = inp.value; ok.disabled = !inp.value.trim(); });
            const go = () => { if (!inp.value.trim()) return; st[x.id] = inp.value.trim(); if (x.multi) st[x.id] = [...sel, inp.value.trim()]; next(i); };
            ok.addEventListener('click', go);
            inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
          }
          upd(); bindBack(s);
        },
        scale(x, i) {
          const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            <div style="margin-top:22px">${sliderHTML(tpl(x.t, st), st[x.id] ?? null, x.lo, x.hi)}</div>
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next${st[x.id] == null ? ' disabled' : ''}>Дальше</button>${backBtn()}</div>`);
          const nx = $('[data-next]', s);
          bindSlider(s, v => { st[x.id] = v; vib(10); nx.disabled = false; });
          nx.addEventListener('click', () => next(i));
          bindBack(s);
        },
        lines(x, i) {
          const v = st[x.id] || [], chips = x.chips ? pickChips(i, x) : null;
          const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            <div class="lines">${Array.from({ length: x.n }, (_, n) => `<label class="line-row"><span>${n + 1}</span><input class="field field-line" type="text" autocomplete="off" data-l="${n}"${x.max ? ` maxlength="${x.max}"` : ''} placeholder="${esc((x.ph || [])[n] || '')}"></label>`).join('')}</div>
            ${chips ? `<div class="hint-chips lines-chips" role="group" aria-label="Подсказки">${chips.map((c, n) => `<button class="hint-chip" type="button" data-c="${n}">${esc(c)}</button>`).join('')}</div>` : ''}
            <p class="privacy">${esc(x.privacy || 'Текст остаётся только на этом устройстве.')}</p>
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>Дальше</button>${backBtn()}</div>`);
          const ins = $$('[data-l]', s), nx = $('[data-next]', s), cb = $$('[data-c]', s);
          ins.forEach((f, n) => { f.value = v[n] || ''; });
          const upd = () => {
            const filled = ins.filter(f => f.value.trim()).length;
            nx.disabled = filled < (x.min ?? 1);
            if (x.empty) nx.textContent = filled ? 'Дальше' : x.empty;
            cb.forEach(b => { b.disabled = filled === ins.length; });
          };
          ins.forEach((f, n) => { f.addEventListener('input', () => { st[x.id] = ins.map(f => f.value); upd(); }); f.addEventListener('keydown', e => { if (e.key === 'Enter') (ins[n + 1] || nx).focus(); }); });
          cb.forEach(b => b.addEventListener('click', () => {
            const f = ins.find(f => !f.value.trim()); if (!f) return;
            f.value = chips[+b.dataset.c];
            st[x.id] = ins.map(f => f.value); upd(); tapFocus(f);
          }));
          upd();
          nx.addEventListener('click', () => { st[x.id] = ins.map(f => f.value.trim()); next(i); });
          bindBack(s);
        },
        melt(x, i) {
          const own = (st[x.from] || []).map(v => String(v || '').trim()).filter(Boolean).slice(0, x.n);
          const texts = [...own, ...x.fill.slice(own.length)].slice(0, x.n);
          const LEAD = 4, IN = 4, OUT = 6, CYC = IN + OUT, total = LEAD + CYC * texts.length;
          const s = screen(host, `<div class="melt" aria-hidden="true"><div class="melt-sky">${texts.map((t, k) => `<span class="melt-pill melt-p${k}">${esc(t)}</span>`).join('')}</div><div class="flow-orb melt-orb"><i></i><b></b></div></div>
            <div class="run-text"><h2 class="run-title" data-focus data-word aria-live="polite">Приготовься</h2><p class="run-sub" data-sub>прочитай мысли, скоро они начнут таять</p></div>
            <div class="melt-count"><span class="melt-dots" aria-hidden="true">${texts.map(() => '<u></u>').join('')}</span><span data-cnt>Выдох 1 из ${texts.length}</span></div>
            <div class="run-controls">
              <button class="icon-btn" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
              <button class="icon-btn" type="button" data-next aria-label="Пропустить">${ICON.next}</button>
            </div>
            <div class="sh-actions" style="padding-top:12px">${backBtn()}</div>`);
          const pills = $$('.melt-pill', s), orb = $('.melt-orb b', s), word = $('[data-word]', s), sub = $('[data-sub]', s), cnt = $('[data-cnt]', s), dots = $$('.melt-dots u', s), pb = $('[data-pause]', s);
          let t = 0, paused = false, phase = '';
          pb.addEventListener('click', () => { paused = !paused; pauseToggle(pb, paused); });
          $('[data-next]', s).addEventListener('click', () => next(i));
          bindBack(s);
          vib(25);
          stopT = loop(dt => {
            if (paused || document.hidden) return;
            t += dt;
            if (t >= total) { vib([20, 60, 20]); next(i); return; }
            const lead = t < LEAD, u = Math.max(0, t - LEAD);
            const c = Math.floor(u / CYC), w = u - c * CYC, inh = w < IN;
            orb.style.transform = `scale(${(.7 + 1.5 * (lead ? 0 : inh ? ease(w / IN) : 1 - ease((w - IN) / OUT))).toFixed(3)})`;
            const key = lead ? 'lead' : c + (inh ? 'i' : 'o');
            if (key !== phase) {
              phase = key;
              if (lead) { word.textContent = 'Приготовься'; sub.textContent = 'прочитай мысли, скоро они начнут таять'; }
              else {
                word.textContent = inh ? 'Вдох' : 'Выдох';
                sub.textContent = inh ? 'через нос, на четыре счёта' : 'медленно ртом, на шесть счётов';
                cnt.textContent = `Выдох ${c + 1} из ${texts.length}`;
                dots.forEach((d, k) => d.classList.toggle('on', k < c || (k === c && !inh)));
                if (!inh) vib(12);
                if (Snd.on) AudioKit.chime(inh ? 523.25 : 392, { gain: .04 });
              }
            }
            const step = lead ? -1 : c * 2 + (inh ? 0 : 1), part = inh ? w / IN : (w - IN) / OUT;
            pills.forEach((el, k) => {
              const q = k < step ? 1 : k > step ? 0 : ease(part);
              if (q >= 1) { el.style.opacity = '0'; return; }
              const bob = Math.sin(t * .9 + k * 2.1) * 4;
              el.style.opacity = (1 - q * 1.05).toFixed(3);
              el.style.filter = q ? `blur(${(q * 14).toFixed(1)}px)` : 'none';
              el.style.transform = `translateY(${(bob - q * 46).toFixed(1)}px) scale(${(1 + q * .2).toFixed(3)})`;
            });
          });
        },
        proscons(x, i) {
          const list = (st[x.from] || []).filter(Boolean), v = st[x.id] || {};
          const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>${x.d ? `<p class="sh-lead">${T(x.d)}</p>` : ''}
            <div class="pc-list">${list.map((o, n) => `<div class="pc"><h3>${esc(o)}</h3>
              <input class="field field-line" data-p="${n}" placeholder="плюсы" aria-label="${esc(o)}: плюсы" autocomplete="off"><input class="field field-line" data-m="${n}" placeholder="минусы" aria-label="${esc(o)}: минусы" autocomplete="off"></div>`).join('')}</div>
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>Дальше</button>${backBtn()}</div>`);
          list.forEach((o, n) => { $(`[data-p="${n}"]`, s).value = (v[o] || {}).p || ''; $(`[data-m="${n}"]`, s).value = (v[o] || {}).m || ''; });
          const save = () => { const r = {}; list.forEach((o, n) => { r[o] = { p: $(`[data-p="${n}"]`, s).value, m: $(`[data-m="${n}"]`, s).value }; }); st[x.id] = r; };
          $$('[data-p], [data-m]', s).forEach(f => f.addEventListener('input', save));
          $('[data-next]', s).addEventListener('click', () => { save(); next(i); });
          bindBack(s);
        },
        timer(x, i) {
          if (x.movement) { RENDER.movement(x, i); return; }
          let art = '';
          if (x.fig) art = `<div class="fig-wrap fig-flow">${figureSVG({ zones: x.fig === 'all' ? FRONT_ZONES : [x.fig] })}</div>`;
          else if (x.pose) art = `<svg class="pose${x.breathe ? ' breathe' : ''}" viewBox="0 0 200 120" aria-hidden="true"><path class="floor" d="M8 104h184"/>${POSE[x.pose]}</svg>`;
          else if (x.countdown) art = '<div class="cd-num" data-cd aria-hidden="true"></div>';
          else if (x.pulse && x.t.includes('{{')) art = `<div class="pulse-word" aria-hidden="true">${T(x.t)}</div>`;
          else art = `<div class="flow-orb${x.breathe ? ' breathe' : ''}${x.glow ? ' glow' : ''}${x.pulse ? ' pulse' : ''}${x.freeze ? ' freeze' : ''}" aria-hidden="true"><i></i><b></b></div>`;
          const C = 2 * Math.PI * 22;
          const s = screen(host, `${art}
            <div class="run-text"><h2 class="run-title" data-focus aria-live="polite">${T(x.t)}</h2><p class="run-sub" data-sub>${T(x.d)}</p></div>
            <div class="run-controls">
              <button class="icon-btn" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
              <span class="mini-ring" aria-hidden="true"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="22" class="bg"/><circle cx="25" cy="25" r="22" class="fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="0"/></svg><b data-left></b></span>
              <button class="icon-btn" type="button" data-next aria-label="Дальше">${ICON.next}</button>
            </div>
            <div class="sh-actions" style="padding-top:12px">${backBtn()}</div>`);
          if (x.fig) $$('.fig-flow .zone', s).forEach(z => { z.removeAttribute('tabindex'); z.removeAttribute('role'); z.removeAttribute('aria-label'); z.classList.toggle('on', x.fig === 'all' || z.dataset.z === x.fig || (x.fig === 'arms' && z.dataset.z === 'hands')); });
          const left = $('[data-left]', s), ring = $('.mini-ring .fg', s), sub = $('[data-sub]', s), cd = $('[data-cd]', s), pb = $('[data-pause]', s);
          let t = 0, paused = false, tipK = -1, beat = 0, side = 0;
          pb.addEventListener('click', () => { paused = !paused; pauseToggle(pb, paused); });
          $('[data-next]', s).addEventListener('click', () => next(i));
          bindBack(s);
          vib(25); if (Snd.on) AudioKit.chime(523.25, { gain: .06 });
          stopT = loop(dt => {
            if (paused) return;
            t += dt;
            const rem = x.s - t;
            if (rem <= 1e-7) { vib([20, 60, 20]); next(i); return; }
            const txt = x.s >= 60 ? fmtTime(rem) : String(Math.ceil(rem));
            if (left.textContent !== txt) left.textContent = txt;
            if (cd && cd.textContent !== String(Math.ceil(rem))) { cd.textContent = Math.ceil(rem); cd.animate([{ transform: 'scale(1.3)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'ease-out' }); vib(30); }
            ring.setAttribute('stroke-dashoffset', (C * t / x.s).toFixed(1));
            if (x.tips) { const k = Math.floor(t / (x.s / x.tips.length)); if (k !== tipK && k < x.tips.length) { tipK = k; if (k) setLabel(sub, x.tips[k]); } }
            if (x.metro && Snd.on) { beat += dt; if (beat >= x.metro) { beat = 0; side ^= 1; AudioKit.tap(side ? .6 : -.6); } }
          });
        },
        candle(x, i) {
          const who = String(st.who || '').trim(), mem = String(st.mem || '').trim();
          const s = screen(host, `<button class="candle" type="button" data-light aria-label="Зажечь свечу"><span class="flame"><i></i></span><span class="wax"></span></button>
            <div class="run-text" aria-live="polite"><h2 class="run-title candle-title" data-focus data-ct></h2><p class="run-sub" data-cs></p></div>
            ${mem ? `<p class="candle-mem" data-mem>${esc(mem)}</p>` : ''}
            <div class="sh-actions"><button class="btn btn-ghost btn-wide candle-next" type="button" data-next>Дальше, когда захочется</button>${backBtn()}</div>`);
          const btn = $('[data-light]', s), title = $('[data-ct]', s), sub = $('[data-cs]', s);
          const show = lit => {
            s.classList.toggle('is-lit', lit);
            btn.classList.toggle('lit', lit);
            btn.setAttribute('aria-label', lit ? 'Свеча горит' : 'Зажечь свечу');
            title.textContent = lit ? who || 'Свеча горит' : x.t;
            sub.textContent = lit ? x.d : 'Коснись свечи.';
          };
          show(!!st.lit);
          if (st.lit) s.classList.add('is-next');
          btn.addEventListener('click', () => {
            if (st.lit) return;
            st.lit = 1; show(true); vib(15);
            if (Snd.on) AudioKit.chime(392, { gain: .05, dur: 3 });
            clearTimeout(timer); timer = setTimeout(() => s.classList.add('is-next'), 15000);
          });
          $('[data-next]', s).addEventListener('click', () => next(i)); bindBack(s);
        },
        summary(x, i, replace) {
          const fingerprint = JSON.stringify(st);
          const unsaved = () => {
            const retry = screen(host, '<h2 class="sh-h" data-focus>Запись не сохранена</h2><p class="sh-lead">Текущий ввод оставлен. Можно вернуться и изменить его или попробовать сохранить ещё раз.</p><div class="sh-actions"><button class="btn btn-primary btn-wide" data-retry>Попробовать снова</button>' + backBtn() + '</div>');
            $('[data-retry]', retry).addEventListener('click', () => RENDER.summary(x, i)); bindBack(retry);
          };
          if (!restoringSheet && ownDraft.savedSummary !== fingerprint && (!x.manual || ownDraft.wantSave)) {
            const single = SINGLE_RECORD[x.hook];
            if (single && !FLOW_EMPTY[x.hook]?.(st) && ownDraft.replaceOk === undefined && hasContent(jget(single.key, null))) {
              askConfirm(single.ask, 'Заменить').then(yes => { if (!ui.sheetOpen) return; if (yes) { ownDraft.replaceOk = true; RENDER.summary(x, i); } else unsaved(); });
              return;
            }
            const keys = [HOOK_KEY[x.hook], x.save].filter(atLimit);
            if (keys.length && replace === undefined) { askConfirm(LIMIT_TEXT, 'Заменить старейшую').then(yes => { if (ui.sheetOpen) RENDER.summary(x, i, yes); }); return; }
            let saved = true;
            withReplace(replace ? keys : [], () => {
              if (x.hook && FLOW_HOOK[x.hook]) saved = FLOW_HOOK[x.hook](st) !== false;
              if (saved && x.save) saved = jset(x.save, [{ t: Date.now(), ...st }, ...jget(x.save, [])]);
            });
            if (!saved) { unsaved(); return; }
            ownDraft.savedSummary = fingerprint;
          }
          setProgress(1);
          const diff = x.diff ? st[x.diff[0]] - st[x.diff[1]] : null;
          const dText = x.dIf && !String([].concat(st[x.dIf] || []).join('')).trim() ? x.dAlt : x.d;
          const manualSaved = !!x.manual && ownDraft.savedSummary === fingerprint;
          const s = screen(host, `${x.bare ? '' : `<h2 class="sh-h sh-h-sm" data-focus>${T(x.t)}</h2>`}
            ${x.quote ? `<div class="kind-card"><p>${T(x.quote)}</p></div>` : ''}
            ${x.render && !x.renderAfter && RENDERERS[x.render] ? RENDERERS[x.render](st, x) : ''}
            ${dText ? `<p class="sh-lead">${T(dText)}</p>` : ''}
            ${x.render && x.renderAfter && RENDERERS[x.render] ? RENDERERS[x.render](st, x) : ''}
            ${diff !== null && !x.bare ? `<p class="res-hist">${diff > 0 ? 'Разница есть — и её сделал твой собственный разбор.' : 'Иногда разница приходит не сразу. Можно вернуться к этому позже.'}</p>` : ''}
            <div class="sh-actions">
              ${x.copy ? '<button class="btn btn-ghost btn-wide" type="button" data-copy>Скопировать текст</button>' : ''}
              ${x.help ? '<button class="btn btn-ghost btn-wide" type="button" data-help>Где получить помощь</button>' : ''}
              ${x.manual ? `<button class="btn btn-primary btn-wide" type="button" data-save${manualSaved ? ' disabled' : ''}>${manualSaved ? 'Сохранено в «Моё»' : 'Сохранить в «Моё»'}</button><button class="btn btn-ghost btn-wide" type="button" data-done>Готово</button>` : '<button class="btn btn-primary btn-wide" type="button" data-done>Готово</button>'}${backBtn()}</div>`);
          const sv = $('[data-save]', s);
          if (sv) sv.addEventListener('click', () => { ownDraft.wantSave = true; RENDER.summary(x, i); });

          const cp = $('[data-copy]', s);
          $$('[data-diary]', s).forEach(a => a.addEventListener('click', e => { e.preventDefault(); sheetToMine('/moe/diary/' + dayKey() + '/edit/'); }));
          if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(tpl(x.copy, st)); toast('Скопировано.'); } catch (e) { toast('Выдели текст и скопируй вручную.'); } });
          const h = $('[data-help]', s); if (h) h.addEventListener('click', () => closeSheet(goHelp));
          $$('[data-rec]', s).forEach(b => b.addEventListener('click', e => { e.preventDefault(); openPractice(b.dataset.rec); }));
          $('[data-done]', s).addEventListener('click', () => {
            if (!x.manual) { if (x.done) finishWith(x.done); else done(); return; }
            if (manualSaved) { finishWith('plan', true); return; }
            askConfirm('План не сохранён. Выйти без сохранения?', 'Выйти').then(yes => { if (yes && ui.sheetOpen) finishWith('plan', false); });
          });
          bindBack(s);
        }
      };
      const startKey = flowStart; flowStart = null;
      go(startKey && at(startKey) >= 0 ? at(startKey) : 0, true);
      return () => { clear(); if (amb) { amb.stop(); amb = null; } sheet.classList.remove('night'); };
    },

    jar(p, host, done) {
      const s = screen(host, `<div class="jar"><canvas></canvas><p class="jar-st" data-st aria-live="polite">Кружатся…</p></div>
        <p class="sh-lead" style="text-align:center">Поводи пальцем по банке, наклони или встряхни телефон.</p>
        <div class="sh-actions">
          <button class="btn btn-ghost btn-wide" type="button" data-stir>Встряхнуть</button>
          <button class="btn btn-primary btn-wide" type="button" data-done>Готово</button></div>`);
      const box = $('.jar', s), cv = $('canvas', s), ctx = cv.getContext('2d'), stEl = $('[data-st]', s);
      let W = 0, H = 0, dpr = 1, calm = 0, state = '', asked = false;
      const B = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, r: 2 + Math.random() * Math.random() * 11, a: Math.random() < .22 }));
      const stir = k => B.forEach(b => { b.vx += (Math.random() - .5) * k; b.vy += (Math.random() - .5) * k - k * .2; });
      const rs = () => { const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; };
      rs(); const ro = new ResizeObserver(rs); ro.observe(box);
      stir(1.4);
      let last = null;
      box.addEventListener('pointermove', e => {
        const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / W, y = (e.clientY - r.top) / H;
        if (last) { const dx = x - last[0], dy = y - last[1]; B.forEach(b => { const d = Math.hypot(b.x - x, b.y - y); if (d < .25) { b.vx += dx * 6; b.vy += dy * 6; } }); }
        last = [x, y];
      });
      box.addEventListener('pointerleave', () => { last = null; });
      const onMotion = e => { const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return; const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); if (m > 17) stir(Math.min(2, (m - 15) / 8)); };
      const g = { x: 0, y: 1 }, gt = { x: 0, y: 1 }, pg = { x: 0, y: 1 };
      const screenAngle = () => { const o = screen.orientation, a = o && typeof o.angle === 'number' ? o.angle : (typeof window.orientation === 'number' ? window.orientation : 0); return (((a % 360) + 360) % 360) * Math.PI / 180; };
      const onTilt = e => {
        if (e.beta == null || e.gamma == null) return;
        const be = e.beta * Math.PI / 180, ga = e.gamma * Math.PI / 180, dx = Math.cos(be) * Math.sin(ga), dy = -Math.sin(be), th = screenAngle(), c = Math.cos(th), sn = Math.sin(th);
        let sx = dx * c - dy * sn, sy = -dy * c - dx * sn;
        const m = Math.hypot(sx, sy);
        if (m < .4) sy += 1 - m / .4;
        gt.x = sx; gt.y = sy;
      };
      addEventListener('devicemotion', onMotion);
      addEventListener('deviceorientation', onTilt);
      const ask = async () => {
        if (asked) return; asked = true;
        try { for (const C of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) if (C && C.requestPermission && await C.requestPermission() !== 'granted') break; } catch (e) { asked = false; }
      };
      $('[data-stir]', s).addEventListener('click', () => { ask(); stir(1.6); vib(20); });
      $('[data-done]', s).addEventListener('click', done);
      let ink = '', ul = '';
      const colors = () => { const cs = getComputedStyle(root); ink = cs.getPropertyValue('--ink').trim(); ul = cs.getPropertyValue('--ultra').trim(); };
      colors();
      let ct = 0;
      const stop = loop(dt => {
        if (!W || !H) return;
        ct += dt; if (ct > .4) { ct = 0; colors(); }
        const k = Math.min(1, dt * 8); g.x += (gt.x - g.x) * k; g.y += (gt.y - g.y) * k;
        const sw = Math.hypot(g.x - pg.x, g.y - pg.y) / Math.max(dt, .001); pg.x = g.x; pg.y = g.y;
        if (sw > 1) stir(Math.min(.6, (sw - 1) * dt * 1.5));
        const asp = H / W, damp = Math.pow(.62, dt), fr = Math.pow(.15, dt);
        let E = 0;
        B.forEach(b => {
          const m = .05 * dt * (b.r / 6);
          b.vx = (b.vx + g.x * asp * m) * damp; b.vy = (b.vy + g.y * m) * damp;
          b.x += b.vx * dt; b.y += b.vy * dt;
          const px = (b.r + 8) / W, py = (b.r + 8) / H;
          if (b.x < px) { b.x = px; b.vx = b.vx < -.05 ? -b.vx * .4 : 0; b.vy *= fr; } else if (b.x > 1 - px) { b.x = 1 - px; b.vx = b.vx > .05 ? -b.vx * .4 : 0; b.vy *= fr; }
          if (b.y < py) { b.y = py; b.vy = b.vy < -.05 ? -b.vy * .4 : 0; b.vx *= fr; } else if (b.y > 1 - py) { b.y = 1 - py; b.vy = b.vy > .05 ? -b.vy * .4 : 0; b.vx *= fr; }
          E += Math.abs(b.vx) + Math.abs(b.vy);
        });
        const nst = E > 3 ? 'Кружатся…' : E > .6 ? 'Оседают…' : 'Улеглось';
        calm = nst === 'Улеглось' ? calm + dt : 0;
        if (nst !== state && (nst !== 'Улеглось' || calm > 1.5)) { state = nst; setLabel(stEl, nst); if (nst === 'Улеглось') vib(20); }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        B.forEach(b => {
          ctx.beginPath(); ctx.arc(b.x * W, b.y * H, b.r, 0, 6.283);
          if (b.a) { ctx.fillStyle = ul; ctx.globalAlpha = .85; ctx.fill(); }
          else { ctx.strokeStyle = ink; ctx.globalAlpha = .7; ctx.lineWidth = 1.3; ctx.stroke(); }
        });
        ctx.globalAlpha = 1;
      });
      return () => { stop(); ro.disconnect(); removeEventListener('devicemotion', onMotion); removeEventListener('deviceorientation', onTilt); };
    },

    cocoon(p, host, done) {
      let src = null, fader = null, actx = null, ringing = false, gain = null, level = null, stop = null, endT = null, gen = 0, t0 = 0, total = 0, loading = false;
      let { kind, mins, vol, bell } = cocoonCfg(), unNight = null;
      const checked = new Set();
      const isSound = k => COCOON_SOUNDS.some(x => x[0] === k);
      const session = on => { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {} };
      const kill = (keepAwake = false) => { gen++; loading = false; clearTimeout(endT); if (stop) { stop(); stop = null; } try { if (src) src.forEach(n => n.stop()); } catch (e) {} src = null; fader = null; gain = null; level = null; session(false); if (keepAwake) { ringing = true; AudioKit.holdLater(6000); } else if (!ringing) AudioKit.hold(false); };
      const dim = on => { if (unNight) { unNight(); unNight = null; } if (on) unNight = nightOn(); };
      const check = () => {
        practiceCheckpoint('cocoon:check', () => check());
        dim(false); setPracticeTime(null);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Сначала убавь лишнее</h2>
          <div class="needs" style="margin-top:18px"><ul>${['Приглуши свет или задёрни шторы', 'Выключи звук уведомлений', 'Укутайся или сделай телу тепло и удобно', 'Надень наушники, если они есть'].map((x, i) => `<li><button class="need" type="button" aria-pressed="${checked.has(i)}"><span class="need-box" aria-hidden="true"></span><span>${x}</span></button></li>`).join('')}</ul></div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>Дальше — к звуку</button></div>`);
        $$('.need', s).forEach((b, i) => b.addEventListener('click', () => { if (checked.has(i)) checked.delete(i); else checked.add(i); b.setAttribute('aria-pressed', String(checked.has(i))); }));
        $('[data-next]', s).addEventListener('click', play);
      };
      const tiles = list => list.map(([k, n]) => `<button class="viz" type="button" data-v="${k}" aria-pressed="${k === kind}"><svg viewBox="0 0 24 24" aria-hidden="true">${COCOON_ICON[k]}</svg>${n}</button>`).join('');
      const play = () => {
        practiceCheckpoint('cocoon:play', () => play());
        dim(true);
        let on = false;
        const s = screen(host, `<button class="flow-orb glow cocoon-orb" type="button" data-play aria-label="Включить"><i></i><b></b><span class="cocoon-ico" data-ico>${ICON.play}</span></button>
          <h2 class="sr-only" data-focus>Звуковой кокон</h2>
          <button class="cocoon-toggle" type="button" data-toggle aria-expanded="true" aria-controls="cocoonOpts">Скрыть настройки</button>
          <div class="cocoon-opts" id="cocoonOpts" data-opts>
          <div class="cocoon-tabs" role="tablist" data-g>${[['noise', 'Шум'], ['sound', 'Звуки']].map(([g, n]) => `<button type="button" role="tab" data-v="${g}" aria-selected="${(g === 'sound') === isSound(kind)}">${n}</button>`).join('')}</div>
          <div class="cocoon-panel" role="tabpanel">
            <div class="vizes snds cocoon-tiles${isSound(kind) ? '' : ' cocoon-3'}" data-k>${tiles(isSound(kind) ? COCOON_SOUNDS : COCOON_NOISES)}</div>
            <p class="privacy cocoon-note" data-note>${COCOON_NOTE[kind]}</p>
          </div>
          <div class="cocoon-set">
            <label class="pop-label cocoon-label" for="cocoonMins"><span>Сколько</span><b data-mins>${cocoonMins(mins)}</b></label>
            <input class="cocoon-vol" id="cocoonMins" type="range" min="5" max="60" step="5" value="${mins}" aria-valuetext="${cocoonMins(mins)}">
            <label class="pop-label cocoon-label" for="cocoonVol"><span>Громкость</span></label>
            <input class="cocoon-vol" id="cocoonVol" type="range" min="5" max="100" step="5" value="${Math.round(vol * 100)}">
            <label class="switch cocoon-bell"><input type="checkbox" data-bell${bell ? ' checked' : ''}><span class="track" aria-hidden="true"></span><span>Звук завершения</span></label>
          </div>
          </div>
          <div class="sh-actions"><button class="btn btn-ghost btn-wide" type="button" data-done>Завершить</button></div>`);
        practiceStepBack = () => { kill(); Snd.listener = null; check(); };
        const ico = $('[data-ico]', s), pb = $('[data-play]', s), volEl = $('#cocoonVol', s), minsEl = $('#cocoonMins', s), minsOut = $('[data-mins]', s), tilesEl = $('[data-k]', s), noteEl = $('[data-note]', s);
        const timeline = (ctx, g0, retime) => {
          const now = ctx.currentTime, fade = Math.min(60, total * .2);
          t0 = now;
          if (retime) gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(g0, now);
          gain.gain.linearRampToValueAtTime(1, now + (1 - g0) * 3);
          gain.gain.setValueAtTime(1, now + total - fade);
          gain.gain.linearRampToValueAtTime(0, now + total);
          clearTimeout(endT);
          endT = setTimeout(finish, total * 1000 + 500);
        };
        const attach = (n, o) => {
          const f = actx.createGain(), now = actx.currentTime;
          f.gain.setValueAtTime(0, now); f.gain.linearRampToValueAtTime(1, now + .6);
          o.connect(f); f.connect(gain); n.start(0); src = [n]; fader = f; loading = false;
        };
        const begin = ctx => {
          const id = gen;
          if (isSound(kind)) {
            loading = true;
            const k = kind;
            AudioKit.sample(k).then(buf => {
              if (id !== gen) return;
              const n = ctx.createBufferSource(), boost = ctx.createGain();
              n.buffer = buf; n.loop = true; boost.gain.value = COCOON_GAIN[k] || 1; n.connect(boost);
              attach(n, boost);
            }, () => { if (id === gen) { off(); toast('Не удалось загрузить звук. Проверь интернет: после первой загрузки он играет и без сети.'); } });
          } else { const r = AudioKit.shaped(kind); attach(r.src, r.out); }
        };
        const swap = () => {
          const ctx = AudioKit.ensure(); if (!ctx || !gain) return;
          const old = src, of = fader, now = ctx.currentTime;
          gen++; src = null; fader = null; loading = false;
          try {
            if (old && of) { of.gain.setValueAtTime(of.gain.value, now); of.gain.linearRampToValueAtTime(0, now + .5); }
            if (old) old.forEach(n => n.stop(now + .6));
          } catch (e) {}
          begin(ctx);
        };
        const ring = () => {
          [392, 523.25, 659.25].forEach((f, k) => AudioKit.chime(f, { delay: k * .22, gain: .03 + .09 * vol }));
        };
        const finish = () => {
          if (!on) return;
          on = false; pb.classList.remove('playing');
          if (bell) { ring(); kill(true); } else kill();
          done();
        };
        const start = () => {
          const ctx = AudioKit.ensure(); if (!ctx) { toast('Звук недоступен в этом браузере.'); return; }
          kill();
          actx = ctx;
          session(true); AudioKit.hold(true);
          total = mins * 60;
          gain = ctx.createGain(); level = ctx.createGain(); level.gain.value = vol;
          gain.connect(level); level.connect(ctx.destination);
          timeline(ctx, 0);
          begin(ctx);
          on = true; pb.classList.add('playing'); ico.innerHTML = ICON.pause; pb.setAttribute('aria-label', 'Выключить');
          Snd.set(true);
          stop = loop(() => {
            if (ctx.state !== 'running') ctx.resume().catch(() => {});
            const rem = total - (ctx.currentTime - t0);
            setPracticeTime(fmtTime(rem));
            const want = loading ? 'Загружаю звук…' : COCOON_NOTE[kind];
            if (noteEl.textContent !== want) noteEl.textContent = want;
            if (rem <= 0) finish();
          });
        };
        const off = () => { kill(); on = false; pb.classList.remove('playing'); ico.innerHTML = ICON.play; pb.setAttribute('aria-label', 'Включить'); noteEl.textContent = COCOON_NOTE[kind]; setPracticeTime(fmtTime(mins * 60)); Snd.set(false); };
        Snd.listener = enabled => { if (enabled && !on) start(); else if (!enabled && on) off(); };
        pb.addEventListener('click', () => (on ? off() : start()));
        volEl.addEventListener('input', () => { vol = +volEl.value / 100; const ctx = AudioKit.ensure(); if (level && ctx) level.gain.setTargetAtTime(vol, ctx.currentTime, .1); });
        volEl.addEventListener('change', () => cocoonSet({ vol: +volEl.value / 100 }));
        $('[data-bell]', s).addEventListener('change', e => { bell = e.target.checked; cocoonSet({ bell }); });
        minsEl.addEventListener('input', () => { mins = +minsEl.value; minsOut.textContent = cocoonMins(mins); minsEl.setAttribute('aria-valuetext', cocoonMins(mins)); if (!on) setPracticeTime(fmtTime(mins * 60)); });
        minsEl.addEventListener('change', () => {
          mins = +minsEl.value; cocoonSet({ mins });
          const ctx = AudioKit.ensure();
          if (on && gain && ctx) { total = mins * 60; timeline(ctx, gain.gain.value, true); }
        });
        const pick = (k, auto) => {
          if (on && k === kind && auto) return;
          kind = k; cocoonSet({ kind });
          noteEl.textContent = COCOON_NOTE[k];
          $$('[data-v]', tilesEl).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === k)));
          if (on) swap(); else if (auto) start();
        };
        const bindTiles = () => $$('[data-v]', tilesEl).forEach(b => b.addEventListener('click', () => pick(b.dataset.v, true)));
        const toggle = $('[data-toggle]', s), opts = $('[data-opts]', s);
        toggle.addEventListener('click', () => {
          const hide = !opts.hidden;
          opts.hidden = hide;
          toggle.setAttribute('aria-expanded', String(!hide));
          toggle.textContent = hide ? 'Показать настройки' : 'Скрыть настройки';
        });
        bindTiles();
        setPracticeTime(fmtTime(mins * 60));
        $$('[data-g] [data-v]', s).forEach(b => b.addEventListener('click', () => {
          const sound = b.dataset.v === 'sound';
          if (sound === isSound(kind)) return;
          $$('[data-g] [data-v]', s).forEach(x => x.setAttribute('aria-selected', String(x === b)));
          if (sound) tilesEl.classList.remove('cocoon-3'); else tilesEl.classList.add('cocoon-3');
          tilesEl.innerHTML = tiles(sound ? COCOON_SOUNDS : COCOON_NOISES);
          bindTiles();
          pick(sound ? 'rain' : 'pink');
        }));
        $('[data-done]', s).addEventListener('click', () => { kill(); done(); });
      };
      check();
      return () => { kill(); dim(false); setPracticeTime(null); };
    },

    leaves(p, host, done) {
      let n = 0;
      const s = screen(host, `<div class="river" aria-hidden="true"><svg viewBox="0 0 400 200" preserveAspectRatio="none">
          ${[40, 80, 120, 160].map((y, k) => `<path class="rw rw${k % 2}" d="M-400 ${y}c50-10 100 10 150 0s100-10 150 0 100 10 150 0 100-10 150 0 100 10 150 0 100-10 150 0"/>`).join('')}</svg><div class="leaves" data-l></div></div>
        <p class="sh-lead" style="text-align:center" data-cnt>Появилась мысль — положи её на лист.</p>
        <label class="sr-only" for="leafTxt">Мысль</label>
        <div class="own-row" style="margin-top:12px"><input class="field field-line" id="leafTxt" type="text" maxlength="120" autocomplete="off" placeholder="Мысль… или просто «ещё мысль»"><button class="btn btn-primary" type="button" data-put>Отпустить</button></div>
        <p class="privacy">Слова не сохраняются — они уплывают вместе с листом.</p>
        <div class="sh-actions"><button class="btn btn-ghost btn-wide" type="button" data-more>Ещё мысль — без слов</button><button class="btn btn-ghost btn-wide" type="button" data-done>Готово</button></div>`);
      const L = $('[data-l]', s), f = $('#leafTxt', s), cnt = $('[data-cnt]', s);
      const put = txt => {
        const el = document.createElement('div');
        el.className = 'leaf';
        el.innerHTML = `<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M6 32C30 4 86 2 114 30 86 58 30 58 6 32z"/><path d="M10 31c34 0 70-1 102-1" class="vein"/></svg>${txt ? `<span>${esc(txt)}</span>` : ''}`;
        const lw = !txt || txt.length <= 14 ? 150 : txt.length <= 34 ? 200 : txt.length <= 70 ? 260 : 320, H = L.clientHeight || 220;
        el.style.setProperty('--lw', lw + 'px'); el.style.setProperty('--lh', Math.round(lw * .47) + 'px');
        if (lw > 150) el.classList.add(lw > 260 ? 'leaf-xl' : lw > 200 ? 'leaf-l' : 'leaf-m');
        el.style.top = (10 + Math.random() * Math.max(0, H - lw * .47 - 30)) + 'px';
        L.appendChild(el);
        const W = L.clientWidth || 400, from = -lw - 20, to = W + 20, amp = 6 + Math.random() * 8;
        const dur = (to - from) / (34 + Math.random() * 8) * 1000;
        el.animate([{ transform: `translateX(${from}px) translateY(0) rotate(-6deg)` }, { transform: `translateX(${from + (to - from) * .45}px) translateY(${amp}px) rotate(4deg)`, offset: .45 }, { transform: `translateX(${to}px) translateY(-${amp}px) rotate(-3deg)` }], { duration: dur, easing: 'linear' }).onfinish = () => el.remove();
        n++; setLabel(cnt, `Отпущено мыслей: ${n}. Можно ещё — или просто смотреть на реку.`);
        vib(12); if (Snd.on) AudioKit.chime(392 + Math.random() * 120, { gain: .04, dur: 2 });
      };
      const release = () => { put(f.value.trim()); f.value = ''; if (matchMedia('(pointer: fine)').matches) f.focus(); else f.blur(); };
      $('[data-put]', s).addEventListener('click', release);
      f.addEventListener('keydown', e => { if (e.key === 'Enter') release(); });
      $('[data-more]', s).addEventListener('click', () => put(''));
      $('[data-done]', s).addEventListener('click', done);
      return () => {};
    },

    shuffle(p, host, done) {
      const cfg = shufCfg(), DUR = p.seconds || cfg.min * 60, EACH = cfg.pace;
      const nightOff = nightOn();
      const s = screen(host, `<div class="shuf"><p class="shuf-w" data-w aria-live="off"></p></div>
        <div class="shuf-foot"><p class="shuf-hint" data-h>Представь предмет — просто картинку, без истории.</p>
          <div class="run-controls"><button class="icon-btn" type="button" data-pause aria-label="Пауза">${ICON.pause}</button><button class="btn btn-ghost" type="button" data-done>Завершить</button></div></div>`);
      const w = $('[data-w]', s), h = $('[data-h]', s), pb = $('[data-pause]', s);
      let t = 0, k = -1, paused = false, amb = null;
      const bag = shufBag(cfg.theme, Math.ceil(DUR / EACH) + 1);
      const seen = shufSeen();
      if (cfg.snd !== 'off' && AudioKit.ensure()) amb = AudioKit[cfg.snd](cfg.vol);
      pb.addEventListener('click', () => { paused = !paused; pauseToggle(pb, paused); });
      $('[data-done]', s).addEventListener('click', () => done());
      const stop = loop(dt => {
        if (paused) return;
        t += dt;
        if (t >= DUR) { done(); return; }
        const nk = Math.floor(t / EACH);
        if (nk !== k) {
          k = nk; w.textContent = bag[k % bag.length];
          const at = seen.indexOf(w.textContent);
          if (at >= 0) seen.splice(at, 1);
          seen.push(w.textContent);
          store.set('vdoh-shuf-seen', JSON.stringify(seen.slice(-SHUF_SEEN_MAX)));
          w.animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0)', offset: .25 }, { opacity: 1, offset: .75 }, { opacity: 0, filter: 'blur(6px)' }], { duration: EACH * 1000, easing: 'ease-in-out' });
          if (k === 3) h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 3000, fill: 'forwards' });
        }
        s.style.setProperty('--fade', (1 - .65 * t / DUR).toFixed(3));
      });
      return () => { stop(); if (amb) amb.stop(); nightOff(); };
    },

    circle(p, host, done) {
      let items = [], zone = {}, timer = null;
      const Z = [['in', 'Влияю'], ['part', 'Влияю частично'], ['out', 'Не влияю']];
      const write = () => {
        practiceCheckpoint('circle:write', () => write());
        clearTimeout(timer);
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>О чём беспокоишься?</h2>
          <p class="sh-lead">Всё, что приходит в голову, — по заботе на строку.</p>
          <label class="sr-only" for="cf">Заботы</label><textarea class="field" id="cf" rows="7" placeholder="Здоровье мамы&#10;Дедлайн в пятницу&#10;Цены растут"></textarea>
          <p class="privacy">Текст остаётся только на этом устройстве.</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next disabled>Разложить по кругам</button></div>`);
        const f = $('#cf', s), nx = $('[data-next]', s);
        f.value = items.join('\n');
        const upd = () => { nx.disabled = !f.value.trim(); }; f.addEventListener('input', upd); upd();
        nx.addEventListener('click', () => {
          const old = new Map(items.map((t, k) => [t, zone[k]]));
          items = f.value.split('\n').map(x => x.trim()).filter(Boolean);
          zone = {};
          items.forEach((t, k) => { if (old.get(t)) zone[k] = old.get(t); });
          const first = items.findIndex((_, k) => !zone[k]);
          sort(first < 0 ? items.length - 1 : first);
        });
      };
      const spots = () => {
        const by = { in: [], part: [], out: [] }, at = {};
        items.forEach((_, k) => { if (zone[k]) by[zone[k]].push(k); });
        const put = (k, r, a) => { at[k] = [160 + r * Math.cos(a), 160 + r * Math.sin(a)]; };
        by.in.forEach((k, i, l) => {
          const n = l.length;
          if (n === 1) put(k, 0, 0);
          else put(k, n === 2 ? 15 : n === 3 ? 19 : n <= 5 ? 25 : 29, -Math.PI / 2 + 2 * Math.PI * i / n + (n % 2 ? 0 : Math.PI / n));
          at[k][1] += 12;
        });
        [['part', 76, 36], ['out', 125, 22]].forEach(([z, r, gap]) => {
          const l = by[z], n = l.length, arc = 360 - 2 * gap, tight = n > Math.floor(arc * Math.PI / 180 * r / 25);
          l.forEach((k, i) => put(k, r + (tight ? (i % 2 ? 9 : -9) : 0), (-90 + gap + arc * (i + .5) / n) * Math.PI / 180));
        });
        return at;
      };
      const rings = big => {
        const at = spots();
        return `<svg class="cinf${big ? ' big' : ''}" viewBox="0 0 320 320" aria-hidden="true">
        <circle cx="160" cy="160" r="150" class="ci-out"/><circle cx="160" cy="160" r="100" class="ci-part"/><circle cx="160" cy="160" r="52" class="ci-in"/>
        <text x="160" y="40" class="ci-t">не влияю</text><text x="160" y="90" class="ci-t">частично</text><text x="160" y="127" class="ci-t in">влияю</text>
        ${items.map((_, k) => at[k] ? `<g class="ci-dot ${zone[k]}"><circle cx="${at[k][0].toFixed(1)}" cy="${at[k][1].toFixed(1)}" r="11"/><text x="${at[k][0].toFixed(1)}" y="${(at[k][1] + 4.2).toFixed(1)}">${k + 1}</text></g>` : '').join('')}</svg>`;
      };
      const sort = k => {
        clearTimeout(timer);
        setProgress(k / items.length);
        if (k >= items.length) { result(); return; }
        practiceCheckpoint('circle:sort' + ':' + k, () => sort(k));
        const s = screen(host, `${rings()}<p class="q-period"><span>Забота ${k + 1} из ${items.length}</span></p>
          <h2 class="q-text" style="min-height:0" data-focus>${esc(items[k])}</h2>
          <div class="opts">${Z.map(([z, n]) => `<button class="opt${zone[k] === z ? ' sel' : ''}" type="button" data-z="${z}">${n}</button>`).join('')}</div>
          <div class="q-nav"><button class="link-btn" type="button" data-back>${k ? 'Назад' : 'Изменить список'}</button></div>`);
        $$('[data-z]', s).forEach(b => b.addEventListener('click', () => { $$('[data-z]', s).forEach(x => x.classList.toggle('sel', x === b)); zone[k] = b.dataset.z; vib(10); clearTimeout(timer); timer = setTimeout(() => sort(k + 1), 260); }));
        $('[data-back]', s).addEventListener('click', () => (k ? sort(k - 1) : write()));
      };
      const result = () => {
        practiceCheckpoint('circle:result', () => result());
        const g = z => items.map((t, k) => ({ t, n: k + 1 })).filter((_, k) => zone[k] === z);
        const own = g('in'), part = g('part'), out = g('out');
        const list = a => `<ul class="ci-list">${a.map(x => `<li><i aria-hidden="true">${x.n}</i><span>${esc(x.t)}</span></li>`).join('')}</ul>`;
        const card = (z, name, a, note, extra) => `<div class="ci-card ci-${z}"><div class="ci-head"><h3>${name}</h3><b aria-label="${a.length} из ${items.length}">${a.length}</b></div>${list(a)}<p class="ci-note"${z === 'out' ? ' data-out-t' : ''}>${note}</p>${extra || ''}</div>`;
        const stats = [['in', 'влияю', own], ['part', 'частично', part], ['out', 'не влияю', out]];
        const s = screen(host, `<h2 class="sh-h sh-h-sm" data-focus>Твой круг влияния</h2>
          ${rings(true)}
          <div class="ci-stats">${stats.map(([z, n, a]) => `<div class="ci-stat ci-${z}${a.length ? '' : ' zero'}"><b>${a.length}</b><span>${n}</span></div>`).join('')}</div>
          ${own.length || part.length ? '' : '<div class="ci-card ci-in ci-none"><p class="ci-note">Похоже, почти всё сейчас вне твоих рук. Тогда лучшее, что можно сделать, — позаботиться о себе, пока это так.</p></div>'}
          ${own.length ? card('in', 'Влияю', own, 'Сюда стоит вкладывать силы. Выбери одно и подумай о маленьком шаге.') : ''}
          ${part.length ? card('part', 'Влияю частично', part, 'Здесь стоит найти свою часть: что именно зависит от тебя — слова, подготовка, просьба о помощи.') : ''}
          ${out.length ? card('out', 'Не зависит от меня', out, 'На это уходят силы, но изменить это нельзя. Можно разрешить себе отпустить — хотя бы на сегодня.', '<button class="btn btn-ink" type="button" data-rel>Отпустить</button>') : ''}
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button></div>`);
        practiceStepBack = () => { clearTimeout(timer); sort(items.length - 1); };
        const rel = $('[data-rel]', s);
        if (rel) rel.addEventListener('click', () => {
          rel.disabled = true;
          const rows = $$('.ci-out .ci-list li', s);
          rows.forEach((li, k) => li.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-18px)', filter: 'blur(8px)' }], { duration: 1000, delay: k * 150, fill: 'forwards' }));
          timer = setTimeout(() => { $('.ci-out .ci-list', s).hidden = true; rel.hidden = true; setLabel($('[data-out-t]', s), 'Отпущено. Если снова начнёт тянуть — можно вернуться сюда.'); }, 1000 + rows.length * 150);
        });
        $('[data-done]', s).addEventListener('click', done);
      };
      write();
      return () => clearTimeout(timer);
    },

    focus(p, host, done) {
      let cfg = focusCfg(), len = cfg.len, task = '', n = 0, returns = 0, thoughts = [], rec = null, paused = false, muted = false;
      let tickT = null, subT = null, bgNode = null, bgGen = 0, bgOn = false, bgKind = '', bgLevel = null, ringing = false, plantEl = null, lastQ = -1, onVis = null;
      const plantKind = () => FOCUS_PLANT[len];
      const catsHTML = () => ['sleep', 'stretch', 'sit'].map(k => `<img class="fcat fcat-${k}" src="/img/focus/cat-${k}.svg" alt="" decoding="async">`).join('');
      const sceneHTML = (pose, g, fin) => `<div class="fscene${fin ? ' bloomed' : ''}" data-pose="${pose}"><div class="fplant">${PLANT[plantKind()](g, fin)}</div>${pose ? catsHTML() : ''}</div>`;
      const session = on => { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) {} };
      const bgStop = keep => {
        bgGen++; bgOn = false; bgLevel = null;
        try { if (bgNode) bgNode.stop(); } catch (e) {}
        bgNode = null; session(false);
        if (keep) { ringing = true; AudioKit.holdLater(6000); } else if (!ringing) AudioKit.hold(false);
      };
      const bgStart = () => {
        if (!cfg.kind || muted) return;
        const ctx = AudioKit.ensure();
        if (!ctx) { toast('Звук недоступен в этом браузере.'); return; }
        bgStop(); ringing = false; session(true); AudioKit.hold(true);
        const id = bgGen, level = ctx.createGain(), k = cfg.kind;
        level.gain.value = cfg.vol; level.connect(ctx.destination); bgOn = true; bgKind = k; bgLevel = level;
        const attach = (node, out) => {
          const f = ctx.createGain(), now = ctx.currentTime;
          f.gain.setValueAtTime(0, now); f.gain.linearRampToValueAtTime(1, now + 1.5);
          out.connect(f); f.connect(level); node.start(0); bgNode = node;
        };
        if (COCOON_SOUNDS.some(x => x[0] === k)) {
          AudioKit.sample(k).then(buf => {
            if (id !== bgGen) return;
            const node = ctx.createBufferSource(), boost = ctx.createGain();
            node.buffer = buf; node.loop = true; boost.gain.value = COCOON_GAIN[k] || 1; node.connect(boost);
            attach(node, boost);
          }, () => { if (id === bgGen) toast('Не удалось загрузить звук. Проверь интернет: после первой загрузки он играет и без сети.'); });
        } else { const r = AudioKit.shaped(k); attach(r.src, r.out); }
      };
      const setVol = () => { if (bgLevel) bgLevel.gain.value = cfg.vol; };
      const ring = () => { const g = .03 + .09 * (cfg.kind ? cfg.vol : .7); [392, 523.25, 659.25].forEach((f, i) => AudioKit.chime(f, { delay: i * .22, gain: g })); };
      const saveRun = () => store.set(FOCUS_RUN, JSON.stringify(rec));
      const clearRun = () => { rec = null; store.del(FOCUS_RUN); };
      const left = () => rec.end === null ? rec.rem : Math.max(0, rec.end - Date.now());
      const stopTick = () => {
        clearTimeout(tickT); tickT = null; clearTimeout(subT); subT = null;
        if (onVis) { document.removeEventListener('visibilitychange', onVis); onVis = null; }
      };
      const adopt = r => { rec = r; len = r.len; task = r.task; n = r.n; returns = r.returns; cfg = { ...cfg, kind: r.kind, vol: r.vol, bell: r.bell }; };
      const screenNote = () => cfg.bell ? (cfg.kind ? 'Экран можно выключить: в конце прозвучит сигнал.' : 'Если выключишь экран, сигнала может не быть, но время сохранится.') : 'Время сохранится, даже если выключишь экран.';

      const setup = () => {
        practiceCheckpoint('focus:setup', () => setup());
        stopTick(); bgStop(); paused = false; muted = false;
        cfg = { ...focusCfg(), len };
        const s = screen(host, `${sceneHTML('', 1, true)}
          <h2 class="sh-h sh-h-sm" data-focus style="text-align:center">Одна задача, один отрезок</h2>
          <label class="mini-h" for="fTask">Над чем работаешь? Необязательно</label><input class="field field-line" id="fTask" type="text" maxlength="80" autocomplete="off">
          <p class="pop-label" style="margin-top:16px" id="fLenL">Длина спринта, минут</p>
          <div class="seg seg-len" role="group" aria-labelledby="fLenL">${FOCUS_LENS.map(w => `<button type="button" data-w="${w}" aria-pressed="${w === len}">${w}</button>`).join('')}</div>
          <p class="sh-note focus-note" data-pnote aria-live="polite">${FOCUS_NOTE[plantKind()]}</p>
          <p class="pop-label" style="margin-top:16px" id="fBgL">Фон</p>
          <div class="seg seg-touch" role="group" aria-labelledby="fBgL">${FOCUS_BG.map(([k, name]) => `<button type="button" data-bg="${k}" aria-pressed="${k === cfg.kind}">${name}</button>`).join('')}</div>
          <div data-vol${cfg.kind ? '' : ' hidden'}><label class="pop-label cocoon-label" for="fVol"><span>Громкость</span></label><input class="cocoon-vol" id="fVol" type="range" min="5" max="100" step="5" value="${Math.round(cfg.vol * 100)}"></div>
          <label class="switch cocoon-bell"><input type="checkbox" data-bell${cfg.bell ? ' checked' : ''}><span class="track" aria-hidden="true"></span><span>Звонок в конце</span></label>
          <p class="sh-note focus-note" data-screen>${screenNote()}</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-go>Начать</button></div>`);
        const field = $('#fTask', s), volBox = $('[data-vol]', s), note = $('[data-screen]', s);
        field.value = task;
        field.addEventListener('input', () => { task = field.value; });
        $$('[data-w]', s).forEach(b => b.addEventListener('click', () => {
          len = +b.dataset.w; focusSet({ len });
          $$('[data-w]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          $('.fplant', s).innerHTML = PLANT[plantKind()](1, true);
          $('[data-pnote]', s).textContent = FOCUS_NOTE[plantKind()];
        }));
        $$('[data-bg]', s).forEach(b => b.addEventListener('click', () => {
          cfg.kind = b.dataset.bg; focusSet({ kind: cfg.kind });
          $$('[data-bg]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          volBox.hidden = !cfg.kind; note.textContent = screenNote();
          muted = false;
          if (cfg.kind) bgStart(); else bgStop();
        }));
        const vol = $('#fVol', s);
        vol.addEventListener('input', () => { cfg.vol = +vol.value / 100; setVol(); });
        vol.addEventListener('change', () => { cfg.vol = +vol.value / 100; setVol(); focusSet({ vol: cfg.vol }); });
        $('[data-bell]', s).addEventListener('change', e => { cfg.bell = e.target.checked; focusSet({ bell: cfg.bell }); note.textContent = screenNote(); });
        $('[data-go]', s).addEventListener('click', () => { if (cfg.kind || cfg.bell) AudioKit.ensure(); startSprint(); });
      };

      const startSprint = () => {
        task = task.trim(); returns = 0; paused = false; muted = false;
        rec = { v: 1, len, task, end: Date.now() + len * 60000, rem: null, returns: 0, n, kind: cfg.kind, vol: cfg.vol, bell: cfg.bell };
        saveRun(); runScreen();
      };
      const restoreRun = () => {
        const r = focusLoad();
        if (!r) { setup(); return; }
        adopt(r);
        if (r.end !== null && Date.now() >= r.end) finishSprint(); else runScreen();
      };

      const runScreen = () => {
        practiceCheckpoint('focus:run', () => restoreRun());
        stopTick(); lastQ = -1; paused = rec.end === null;
        const s = screen(host, `${sceneHTML(paused ? 'stretch' : 'sleep', 0, false)}
          <p class="focus-time" data-time role="timer"></p>
          <div class="run-text"><h2 class="run-title" data-focus>${esc(task || 'Работаем')}</h2><p class="run-sub focus-sub" data-sub aria-live="polite"></p></div>
          <div class="focus-slot"><p class="run-meta" data-ret hidden></p></div>
          <div class="focus-acts"><button class="btn btn-ghost" type="button" data-away>Внимание ушло</button><button class="btn btn-ghost" type="button" data-park aria-expanded="false" aria-controls="fParkBox">Мысль мешает</button></div>
          <div class="focus-park" id="fParkBox" data-box hidden>
            <label class="mini-h" for="fPark">Что мешает? Запиши, вернёшься к этому после спринта</label>
            <input class="field field-line" id="fPark" type="text" maxlength="200" autocomplete="off">
            <p class="sh-note focus-note">Мысли хранятся, пока открыта страница.</p>
            <div class="focus-btns"><button class="btn btn-primary" type="button" data-put>Отложить</button><button class="link-btn" type="button" data-cancel>Отмена</button></div>
          </div>
          <div data-controls>
            <div class="run-controls">
              <button class="icon-btn" type="button" data-snd aria-pressed="false" aria-label="Фоновый звук">${ICON.sound}</button>
              <button class="icon-btn primary" type="button" data-pause aria-label="Пауза">${ICON.pause}</button>
              <button class="icon-btn" type="button" data-sndset aria-expanded="false" aria-controls="fSnd" aria-label="Настройки звука">${ICON.sliders}</button>
            </div>
            <div class="focus-snd" id="fSnd" data-sndbox hidden>
              <p class="pop-label" id="fSndL">Фон</p>
              <div class="seg seg-touch" role="group" aria-labelledby="fSndL">${FOCUS_BG.map(([k, name]) => `<button type="button" data-sbg="${k}" aria-pressed="${k === cfg.kind}">${name}</button>`).join('')}</div>
              <label class="pop-label cocoon-label" for="fSndVol"><span>Громкость</span></label><input class="cocoon-vol" id="fSndVol" type="range" min="5" max="100" step="5" value="${Math.round(cfg.vol * 100)}">
            </div>
            <div class="focus-endrow"><button class="btn btn-ghost" type="button" data-end>Закончить</button></div>
          </div>
          <div class="focus-confirm" data-confirm hidden><p>Закончить раньше? Растение не засчитается.</p><div class="focus-btns"><button class="btn btn-ghost" type="button" data-stay>Продолжить</button><button class="btn btn-primary" type="button" data-quit>Закончить</button></div></div>`);
        practiceStepBack = setup;
        plantEl = $('.fplant', s);
        const scene = $('.fscene', s), tm = $('[data-time]', s), sub = $('[data-sub]', s), ret = $('[data-ret]', s);
        const away = $('[data-away]', s), park = $('[data-park]', s), box = $('[data-box]', s), field = $('#fPark', s), pb = $('[data-pause]', s), snd = $('[data-snd]', s);
        const base = () => paused ? 'Пауза. Время остановлено.' : 'Растение растёт, пока идёт спринт.';
        const say = (text, ms) => { setLabel(sub, text); clearTimeout(subT); subT = ms ? setTimeout(() => { subT = null; setLabel(sub, base()); }, ms) : null; };
        const showRet = () => { ret.hidden = !rec.returns; ret.textContent = `Возвращений: ${rec.returns}`; };
        const lock = () => { away.disabled = park.disabled = paused; if (paused) box.hidden = true; };
        sub.textContent = base(); pauseToggle(pb, paused); showRet(); lock();
        const refresh = () => {
          const rem = left(), g = clamp01(1 - rem / (rec.len * 60000)), q = Math.round(g * 300);
          tm.textContent = fmtTime(rem / 1000);
          if (q !== lastQ) { lastQ = q; plantEl.innerHTML = PLANT[plantKind()](g, false); setProgress(g); }
        };
        const tick = () => {
          tickT = null;
          if (rec.end !== null && Date.now() >= rec.end) { finishSprint(); return; }
          refresh();
          if (!paused) tickT = setTimeout(tick, 250);
        };
        onVis = () => { if (!document.hidden) { clearTimeout(tickT); tick(); } };
        document.addEventListener('visibilitychange', onVis);
        tick();
        if (!(bgOn && bgKind === cfg.kind)) bgStart();
        away.addEventListener('click', () => {
          rec.returns++; returns = rec.returns; saveRun(); showRet(); vib(20);
          say(`Бывает. Вернись ${task ? 'к: ' + task : 'к задаче'}\nОдин длинный выдох: выдохни медленно, дольше, чем вдох.`, 9000);
        });
        const openBox = on => {
          box.hidden = !on; park.setAttribute('aria-expanded', String(on));
          if (on) field.focus(); else { field.value = ''; park.focus(); }
        };
        park.addEventListener('click', () => openBox(box.hidden));
        $('[data-cancel]', s).addEventListener('click', () => openBox(false));
        const put = () => {
          const t = field.value.trim();
          if (!t) { field.focus(); return; }
          if (thoughts.length >= 30) { toast('Уже отложено 30 мыслей — на этот спринт хватит.'); return; }
          thoughts.push(t.slice(0, 200)); openBox(false); say('Отложено. Вернись к задаче.', 3000);
        };
        $('[data-put]', s).addEventListener('click', put);
        field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); put(); } });
        pb.addEventListener('click', () => {
          if (!paused) { rec.rem = Math.max(1, rec.end - Date.now()); rec.end = null; paused = true; bgStop(); clearTimeout(tickT); tickT = null; }
          else { rec.end = Date.now() + rec.rem; rec.rem = null; paused = false; bgStart(); }
          saveRun(); pauseToggle(pb, paused); lock(); scene.setAttribute('data-pose', paused ? 'stretch' : 'sleep'); say(base(), 0);
          tick();
        });
        const sbox = $('[data-sndbox]', s), setBtn = $('[data-sndset]', s), svol = $('#fSndVol', s);
        const syncSnd = () => snd.setAttribute('aria-pressed', String(!!cfg.kind && !muted));
        const openSnd = on => { sbox.hidden = !on; setBtn.setAttribute('aria-expanded', String(on)); if (on) sbox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
        syncSnd();
        setBtn.addEventListener('click', () => openSnd(sbox.hidden));
        snd.addEventListener('click', () => {
          if (!cfg.kind) { openSnd(true); return; }
          muted = !muted; syncSnd();
          if (muted) bgStop(); else if (!paused) bgStart();
        });
        $$('[data-sbg]', s).forEach(b => b.addEventListener('click', () => {
          cfg.kind = b.dataset.sbg; muted = false; focusSet({ kind: cfg.kind }); rec.kind = cfg.kind; saveRun();
          $$('[data-sbg]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          syncSnd();
          if (!cfg.kind || paused) bgStop(); else bgStart();
        }));
        svol.addEventListener('input', () => { cfg.vol = +svol.value / 100; setVol(); });
        svol.addEventListener('change', () => { cfg.vol = +svol.value / 100; setVol(); focusSet({ vol: cfg.vol }); rec.vol = cfg.vol; saveRun(); });
        const ctl = $('[data-controls]', s), cf = $('[data-confirm]', s);
        const ask = on => { ctl.hidden = on; cf.hidden = !on; (on ? $('[data-stay]', s) : $('[data-end]', s)).focus(); };
        $('[data-end]', s).addEventListener('click', () => ask(true));
        $('[data-stay]', s).addEventListener('click', () => ask(false));
        $('[data-quit]', s).addEventListener('click', () => { stopTick(); bgStop(); clearRun(); done(); });
      };

      const finishSprint = () => {
        const late = rec.end === null ? 0 : Date.now() - rec.end;
        stopTick();
        if (late < 15000 && cfg.bell) { ring(); vib([30, 80, 30]); bgStop(true); } else bgStop();
        returns = rec.returns;
        clearRun();
        n++;
        resultScreen();
      };

      const resultScreen = () => {
        practiceCheckpoint('focus:result', () => resultScreen());
        stopTick();
        const s = screen(host, `${sceneHTML('sit', 1, true)}
          <h2 class="sh-h sh-h-sm" data-focus style="text-align:center">Спринт позади</h2>
          <p class="focus-sum"><b>${len} минут одной задачи</b>${task ? `<span>${esc(task)}</span>` : ''}</p>
          ${returns ? `<p class="focus-ret">Возвращений к задаче: ${returns}. Возвращаться — это и есть тренировка.</p>` : ''}
          <h3 class="mini-h">Что вышло?</h3>
          <div class="focus-res" role="group" aria-label="Что вышло?">${[['done', 'Сделано'], ['moved', 'Что-то сдвинулось'], ['fail', 'Не вышло, и это нормально']].map(([k, t]) => `<button class="chip" type="button" data-res="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
          <div class="focus-reply" data-reply aria-live="polite" hidden><p data-rt></p><button class="btn btn-ghost" type="button" data-five hidden>Да, 5 минут</button></div>
          <section class="focus-th" data-th></section>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-rest>Передохнуть</button><button class="btn btn-ghost btn-wide" type="button" data-again>Ещё спринт</button><button class="link-btn" type="button" data-end>Закончить</button></div>`);
        const reply = $('[data-reply]', s), rt = $('[data-rt]', s), five = $('[data-five]', s), th = $('[data-th]', s);
        $$('[data-res]', s).forEach(b => b.addEventListener('click', () => {
          const on = b.getAttribute('aria-pressed') !== 'true';
          $$('[data-res]', s).forEach(x => x.setAttribute('aria-pressed', String(on && x === b)));
          reply.hidden = !on;
          if (on) { rt.textContent = FOCUS_REPLY[b.dataset.res]; five.hidden = b.dataset.res !== 'fail'; }
        }));
        five.addEventListener('click', () => { len = 5; if (cfg.kind || cfg.bell) AudioKit.ensure(); startSprint(); });
        const drawThoughts = () => {
          if (!thoughts.length) { th.innerHTML = th.dataset.had ? '<p class="sh-note">Всё отпущено.</p>' : ''; return; }
          th.dataset.had = '1';
          th.innerHTML = `<h3 class="mini-h">Что всплывало во время спринта</h3><ul class="focus-tl">${thoughts.map(t => `<li><span>${esc(t)}</span><button class="link-btn" type="button" data-rel>Отпустить</button></li>`).join('')}</ul>
            <button class="btn btn-ghost btn-wide" type="button" data-copy>Скопировать список</button><p class="sh-note focus-note">Список нигде не сохраняется.</p>`;
          const snap = [...thoughts];
          $$('[data-rel]', th).forEach((b, i) => b.addEventListener('click', () => {
            const li = b.closest('li'), t = snap[i];
            if (li.classList.contains('melt')) return;
            li.classList.add('melt'); b.disabled = true;
            thoughts.splice(thoughts.indexOf(t), 1);
            setTimeout(() => { li.remove(); if (!$('li:not(.melt)', th)) drawThoughts(); }, 900);
          }));
          $('[data-copy]', th).addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(thoughts.map(t => '— ' + t).join('\n')); toast('Список скопирован.'); }
            catch (e) { toast('Не получилось скопировать.'); }
          });
        };
        drawThoughts();
        $('[data-rest]', s).addEventListener('click', restChoice);
        $('[data-again]', s).addEventListener('click', setup);
        $('[data-end]', s).addEventListener('click', () => done());
      };

      const restChoice = () => {
        practiceCheckpoint('focus:rest', () => restChoice());
        const tip = n % 4 === 0 && n ? `<p class="sh-note focus-tip">${FOCUS_ORD[n] ? `Это был ${FOCUS_ORD[n]} спринт.` : `Позади ${n} спринтов.`} Сделай длинный перерыв на 15–30 минут, лучше вдали от экрана.</p>` : '';
        const s = screen(host, `${sceneHTML('stretch', 1, true)}
          <h2 class="sh-h sh-h-sm" data-focus style="text-align:center">Передышка</h2>
          <p class="sh-lead" style="text-align:center">Выбери, что сделать сейчас</p>
          ${tip}
          <div class="focus-opts">${FOCUS_REST.map(([k, t, d]) => `<button class="focus-opt" type="button" data-r="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`);
        practiceStepBack = resultScreen;
        $$('[data-r]', s).forEach(b => b.addEventListener('click', () => restStep(b.dataset.r, 0)));
      };
      const restStep = (key, i) => {
        practiceCheckpoint('focus:step', () => restStep(key, i));
        const item = FOCUS_REST.find(x => x[0] === key), steps = item[3], last = i === steps.length - 1;
        const s = screen(host, `${sceneHTML('stretch', 1, true)}
          <p class="sh-note focus-note" style="text-align:center">${item[1]} · шаг ${i + 1} из ${steps.length}</p>
          <h2 class="focus-step" data-focus aria-live="polite">${esc(steps[i])}</h2>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-next>${last ? 'Готово' : 'Дальше'}</button><button class="link-btn" type="button" data-other>Другая передышка</button></div>`);
        practiceStepBack = i ? () => restStep(key, i - 1) : restChoice;
        $('[data-next]', s).addEventListener('click', () => (last ? restDone() : restStep(key, i + 1)));
        $('[data-other]', s).addEventListener('click', restChoice);
      };
      const restDone = () => {
        practiceCheckpoint('focus:rested', () => restDone());
        const s = screen(host, `${sceneHTML('stretch', 1, true)}
          <h2 class="sh-h sh-h-sm" data-focus style="text-align:center">Передышка позади</h2>
          <p class="sh-lead" style="text-align:center">Ещё один спринт?</p>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-again>Ещё спринт</button><button class="link-btn" type="button" data-end>Закончить</button></div>`);
        practiceStepBack = restChoice;
        $('[data-again]', s).addEventListener('click', setup);
        $('[data-end]', s).addEventListener('click', () => done());
      };

      if (focusLoad()) restoreRun(); else setup();
      return () => { stopTick(); bgStop(); };
    },

    draw(p, host, done) {
      const BASE = [['#1B1B1B', 'Графит'], ['#2B44D6', 'Ультрамарин'], ['#8C9BFF', 'Светло-синий'], ['#B7B0A4', 'Серый'], ['#D9534F', 'Красный'], ['#E8A33D', 'Охра'], ['#4E9A6B', 'Зелёный']];
      const PAPER = '#FFFDF9', DRAFT = 'vdoh-draw-draft', HEX = /^#[0-9a-f]{6}$/i;
      let customs = jget('vdoh-draw-colors', []).filter(c => typeof c === 'string' && HEX.test(c)).map(c => c.toLowerCase()).slice(-3);
      const swatch = ([c, n]) => `<button type="button" class="dc" data-c="${c}" aria-label="${n}" aria-pressed="false" style="--c:${c}"></button>`;
      const s = screen(host, `<div class="draw-box"><canvas role="img" aria-label="Холст для рисунка"></canvas><p class="draw-hint" data-hint>Нарисуй, как ощущается состояние: цветом, линиями, пятнами. Красиво получаться не должно.</p></div>
        <div class="draw-bar">
          <div class="draw-colors" data-colors></div>
          <div class="draw-tools">
            <div class="seg">${[3, 9, 22].map((w, k) => `<button type="button" data-w="${w}" aria-pressed="${k === 1}" aria-label="Толщина ${w}"><i style="width:${Math.min(18, w)}px;height:${Math.min(18, w)}px"></i></button>`).join('')}</div>
            <button type="button" class="dc er" data-c="erase" aria-label="Ластик" aria-pressed="false" style="--c:erase"></button>
            <button type="button" class="chip" data-fill>Залить фон</button>
            <button type="button" class="icon-btn sm" data-undo aria-label="Отменить последнее действие" title="Отменить" disabled><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
          </div>
        </div>
        <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-done>Готово</button>
          <button class="btn btn-ghost btn-wide" type="button" data-clear>Очистить</button></div>`);
      const box = $('.draw-box', s), cv = $('canvas', s), ctx = cv.getContext('2d'), hint = $('[data-hint]', s), undoBtn = $('[data-undo]', s), fillBtn = $('[data-fill]', s), colorsEl = $('[data-colors]', s);
      let color = BASE[0][0], width = 9, drawing = false, inked = false, dirty = false, bg = PAPER, pts = [], dpr = 1, W = 0, timer = 0;
      const snaps = [];
      const col = c => c === 'erase' ? bg : c;
      const paintColors = () => {
        colorsEl.innerHTML = BASE.map(swatch).join('') + customs.map(c => `<button type="button" class="dc" data-c="${c}" aria-label="Свой цвет ${c}" aria-pressed="false" style="--c:${c}"></button>`).join('') +
          `<label class="dc add" title="Добавить свой цвет"><span aria-hidden="true">+</span><input type="color" aria-label="Добавить свой цвет" value="${customs[customs.length - 1] || '#d6609b'}"></label>`;
        $('input[type=color]', colorsEl).addEventListener('change', e => {
          const c = String(e.target.value).toLowerCase(); if (!HEX.test(c)) return;
          if (!BASE.some(x => x[0].toLowerCase() === c) && !customs.includes(c)) { customs = [...customs, c].slice(-3); jset('vdoh-draw-colors', customs); }
          color = c; paintColors();
        });
        bindColors(); markColor();
      };
      const markColor = () => { $$('[data-c]', s).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.c.toLowerCase() === color.toLowerCase()))); fillBtn.disabled = color === 'erase'; };
      const bindColors = () => $$('[data-c]', s).forEach(b => { b.onclick = () => { color = b.dataset.c; markColor(); }; });
      const syncUndo = () => { undoBtn.disabled = !snaps.length; };
      const snap = () => {
        const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0);
        snaps.push({ c, bg, inked }); if (snaps.length > 3) snaps.shift(); syncUndo();
      };
      const outSize = () => Math.max(1, Math.round(Math.min(800, cv.width)));
      const persist = () => {
        clearTimeout(timer); timer = 0;
        try {
          if (!inked || !dirty) { localStorage.removeItem(DRAFT); return; }
          const c = document.createElement('canvas'); c.width = c.height = outSize(); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
          localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), bg, img: c.toDataURL('image/jpeg', .85) }));
        } catch (e) {}
      };
      const later = () => { clearTimeout(timer); timer = setTimeout(persist, 700); };
      const touch = () => {
        inked = true; dirty = true; hint.hidden = true;
      };
      const fit = () => {
        const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
        const old = W ? cv.toDataURL() : null;
        W = r.width; cv.width = W * dpr; cv.height = W * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
        if (old) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, W, W); im.src = old; }
      };
      paintColors();
      const draft = jget(DRAFT, null), draftImg = draft && HEX.test(String(draft.bg)) ? mineImage(draft.img) : '';
      if (draftImg) bg = draft.bg.toLowerCase();
      fit();
      if (draftImg) {
        const im = new Image();
        im.onload = () => { if (inked) return; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W); ctx.drawImage(im, 0, 0, W, W); inked = true; dirty = true; hint.hidden = true; toast('Незаконченный рисунок вернулся на холст.'); };
        im.src = draftImg;
      }
      const resizer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { const w = box.getBoundingClientRect().width; if (w && Math.abs(w - W) > 1) fit(); }) : null;
      if (resizer) resizer.observe(box);
      const pos = e => { const r = cv.getBoundingClientRect(), k = r.width ? W / r.width : 1; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
      cv.addEventListener('pointerdown', e => {
        if (drawing) return;
        snap(); drawing = true; touch(); pts = [pos(e)]; cv.setPointerCapture(e.pointerId);
        ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], width / 2, 0, 6.283); ctx.fillStyle = col(color); ctx.fill();
      });
      cv.addEventListener('pointermove', e => {
        if (!drawing) return;
        pts.push(pos(e));
        if (pts.length < 3) return;
        const [a, b, c] = pts.slice(-3);
        ctx.strokeStyle = col(color); ctx.lineWidth = width * (e.pressure && e.pointerType === 'pen' ? .5 + e.pressure : 1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); ctx.stroke();
      });
      const end = () => { if (!drawing) return; drawing = false; later(); };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      $$('[data-w]', s).forEach(b => b.addEventListener('click', () => { width = +b.dataset.w; $$('[data-w]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
      fillBtn.addEventListener('click', () => {
        if (color === 'erase') return;
        snap(); bg = color; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W); touch(); later();
      });
      undoBtn.addEventListener('click', () => {
        const x = snaps.pop(); if (!x) return;
        bg = x.bg; ctx.drawImage(x.c, 0, 0, W, W); inked = x.inked; hint.hidden = inked; dirty = true; syncUndo(); later();
      });
      $('[data-clear]', s).addEventListener('click', () => {
        if (!inked && bg === PAPER) return;
        snap(); bg = PAPER; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W); inked = false; dirty = false; hint.hidden = false; persist();
      });
      const flush = () => { if (timer) persist(); };
      const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
      document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', flush);
      const finalExtra = () => {
        const c2 = document.createElement('canvas'); c2.width = c2.height = outSize(); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height);
        const img = c2.toDataURL('image/jpeg', .85), st = { name: '', custom: false, text: '', saved: false };
        return {
          get html() {
            return `<figure class="draw-final"><img src="${mineImage(img)}" alt="Твой рисунок"></figure>
              <div class="draw-save"><h3 class="mini-h">Как назовёшь это состояние?</h3>
              <div class="tr-chips" role="group" aria-label="Название рисунка">${DRAW_NAMES.map(n => `<button type="button" class="chip" data-n="${n}" aria-pressed="${!st.custom && st.name === n}">${n}</button>`).join('')}<button type="button" class="chip" data-own-name aria-pressed="${st.custom}">Своё название</button></div>
              <input class="field field-line draw-own" type="text" maxlength="40" autocomplete="off" aria-label="Своё название" placeholder="Своё название" value="${esc(st.text)}"${st.custom ? '' : ' hidden'}>
              <button class="btn btn-primary btn-wide draw-save-btn" type="button" data-save${st.saved ? ' disabled' : ''}>${st.saved ? 'Сохранено' : 'Сохранить в «Моё»'}</button>
              <button class="btn btn-ghost btn-wide" type="button" data-all-drawings>Посмотреть все рисунки</button></div>`;
          },
          bind(f) {
            const own = $('.draw-own', f), save = $('[data-save]', f);
            $('[data-all-drawings]', f).addEventListener('click', () => sheetToMine('/moe/saved/draw_/'));
            const mark = () => { $$('[data-n]', f).forEach(x => x.setAttribute('aria-pressed', String(!st.custom && x.dataset.n === st.name))); $('[data-own-name]', f).setAttribute('aria-pressed', String(st.custom)); own.hidden = !st.custom; };
            $$('[data-n]', f).forEach(b => b.addEventListener('click', () => { st.custom = false; st.name = st.name === b.dataset.n ? '' : b.dataset.n; mark(); }));
            $('[data-own-name]', f).addEventListener('click', () => { st.custom = !st.custom; if (st.custom) st.name = ''; mark(); if (st.custom) own.focus(); });
            own.addEventListener('input', () => { st.text = own.value; });
            save.addEventListener('click', () => {
              const n = (st.custom ? st.text.trim() : st.name).slice(0, 40), record = () => ({ t: Date.now(), img, ...(n ? { n } : {}) });
              const saved = () => { st.saved = true; save.textContent = 'Сохранено'; save.disabled = true; try { localStorage.removeItem(DRAFT); } catch (e) {} toast('Рисунок сохранён.'); };
              const existing = jget('vdoh-drawings', []);
              if (existing.length >= 8) {
                openPop('Выбери рисунок для удаления', '<p class="sh-note">Текущий рисунок не потеряется. Удали один прежний рисунок, чтобы сохранить новый.</p><div class="mine-gallery">' + existing.map((x, i) => '<button type="button" data-drawing-remove="' + i + '">' + mineDrawing(x) + '<small>' + mineDate(x.t) + '</small></button>').join('') + '</div>', box => {
                  $$('[data-drawing-remove]', box).forEach(b => b.addEventListener('click', async () => {
                    if (!await askConfirm('Удалить выбранный рисунок и сохранить текущий?', 'Удалить и сохранить')) return;
                    const current = jget('vdoh-drawings', []); current.splice(+b.dataset.drawingRemove, 1);
                    if (!mineSave('vdoh-drawings', [record(), ...current])) return;
                    closePop(); saved();
                  }));
                }); return;
              }
              if (!mineSave('vdoh-drawings', [record(), ...existing])) return;
              saved();
            });
          }
        };
      };
      $('[data-done]', s).addEventListener('click', () => { persist(); done(inked ? finalExtra() : null); });
      return () => { flush(); clearTimeout(timer); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); if (resizer) resizer.disconnect(); };
    }
  });

  

  const KIND_NAME = Object.fromEntries(DO.map(d => [d[0], d[1]]));
  const glyphSVG = (inner, vb = '0 0 56 56', cls = 'glyph') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  const practiceURL = p => `/p/${p.slug}/`;

  async function shareLink(url, text) {
    const data = { title: 'Вдох', text, url };
    if (navigator.share) { try { await navigator.share(data); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована. Её можно вставить в любой мессенджер.'); }
    catch (e) { toast('Скопируй ссылку из адресной строки: ' + url); }
  }
  const siteBase = () => location.origin + '/';

  function openPractice(id, opts = {}) {
    const p = byId[id];
    if (!p) return;
    const returnEntry = opts.back ? history.state?.vdohEntry : null;
    if (returnEntry && sheetViews.has(returnEntry)) sheetViews.get(returnEntry).restore = opts.back;
    const awake = (['breath', 'body', 'senses'].includes(p.kind) && p.type !== 'cocoon' && p.id !== 'move10') || ['wave', 'timeout', 'shuffle', 'tiny', 'focus', 'start', 'evening', 'leaves'].includes(p.id);
    openSheet(p.title, host => {
      let stopRun = null;
      const setRun = fn => { if (stopRun) { const f = stopRun; stopRun = null; f(); } stopRun = fn || null; };
      const backBtn = opts.back ? `<button class="btn btn-ghost btn-wide" type="button" data-back>${esc(opts.backLabel || 'Вернуться к результату')}</button>` : '';
      const bindBack = s => { const b = $('[data-back]', s); if (b) b.addEventListener('click', () => { setRun(null); if (returnEntry && sheetViews.has(returnEntry)) history.go(-(history.state.vdohDepth - sheetViews.get(returnEntry).depth)); else opts.back(); }); };
      const intro = () => {
        practiceCheckpoint('intro', intro);
        if (sheetBack) sheetBack.hidden = true;
        syncPracticeName(p, 'intro');
        privacyOwner = null;
        setRun(null);
        Wake.off();
        Snd.listener = null;
        sheetSound.hidden = NO_SOUND.has(p.type);
        const ex = INTRO_EXTRA[p.id + '_'] || INTRO_EXTRA[p.type];
        const extra = ex ? safe(() => ex(p), { html: BROKEN, bind() {} }) : null;
        const s = screen(host, `
          <div class="cover" aria-hidden="true"><span class="cover-kind">${esc(KIND_NAME[p.kind] || '')}</span>${glyphSVG(GLYPH[p.id] || GLYPH.exhale)}</div>
          <div class="cover-card">
            <h2 class="sh-h" data-focus>${esc(p.title)}</h2>
            <p class="sh-lead">${esc(p.desc)}</p>
            <div class="p-facts"><span class="tag">${practiceDuration(p)}</span>${p.quiet ? '<span class="tag">можно незаметно</span>' : '<span class="tag">лучше без свидетелей</span>'}</div>
            <h2 class="mini-h how-h">Как делать</h2>
            <ul class="howto">${p.how.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
            ${p.id === 'move10' ? `<div class="charge-settings">
              <fieldset><legend>Визуализация</legend><p class="charge-settings-note">Кто будет показывать движения</p>
                <div class="charge-choices charge-visual-choices">${[['girl', 'Человек'], ['cat', 'Кот'], ['both', 'Человек и кот']].map(([v, label]) => `<button type="button" data-charge-visual="${v}" aria-pressed="${chargeVisual() === v}">${label}</button>`).join('')}</div>
                <p class="charge-settings-note">Кот подойдёт, если движения уже знакомы</p>
              </fieldset>
              <fieldset><legend>Звук</legend><div class="charge-choices">${[['1', 'Со звуком'], ['0', 'Без звука']].map(([v, label]) => `<button type="button" data-charge-sound="${v}" aria-pressed="${Snd.on === (v === '1')}">${label}</button>`).join('')}</div></fieldset>
            </div>` : ''}
            <div class="cover-go practice-start">
              <button class="btn btn-primary btn-wide" type="button" data-go>Начать практику</button>
              <button class="icon-btn" type="button" data-intro-fav aria-pressed="${Fav.has(p.id)}" aria-label="${Fav.has(p.id) ? 'Убрать из избранного' : 'Добавить в избранное'}">${HEART}</button>
              <button class="icon-btn" type="button" data-share aria-label="Поделиться практикой">${ICON.share}</button>
            </div>
            ${p.why ? `<details class="why"><summary>Как и почему это работает</summary><p>${esc(p.why)}</p></details>` : ''}
            ${extra ? extra.html : ''}
            <div class="p-actions">
              <button class="link-btn" type="button" data-hide>${Hidden.has(p.id) ? 'Вернуть в подборки' : 'Не моё — не показывать в подборках'}</button>
            </div>
            ${backBtn ? `<div class="sh-actions">${backBtn}</div>` : ''}
          </div>`);
        if (p.id === 'move10') {
          const syncSound = () => { $$('[data-charge-sound]', s).forEach(b => b.setAttribute('aria-pressed', String(Snd.on === (b.dataset.chargeSound === '1')))); syncSheetSound(); };
          Snd.listener = syncSound;
          $$('[data-charge-visual]', s).forEach(b => b.addEventListener('click', () => {
            store.set('vdoh-charge-visual', b.dataset.chargeVisual);
            $$('[data-charge-visual]', s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          }));
          $$('[data-charge-sound]', s).forEach(b => b.addEventListener('click', () => Snd.set(b.dataset.chargeSound === '1')));
        }
        $('[data-go]', s).addEventListener('click', () => { if (Snd.on) AudioKit.ensure(); run(); });
        $('[data-intro-fav]', s).addEventListener('click', () => Fav.toggle(p.id));
        $('[data-share]', s).addEventListener('click', () => shareLink(`${siteBase()}p/${p.slug}/`, `${p.title} — практика на «Вдохе».`));
        $('[data-hide]', s).addEventListener('click', e => {
          const was = Hidden.has(p.id), button = e.currentTarget;
          afterListChange(Hidden.set(p.id, !was), () => {
            button.textContent = was ? 'Не моё — не показывать в подборках' : 'Вернуть в подборки';
            toast(was ? 'Практика снова в подборках.' : 'Больше не покажем её в подборках. Вернуть можно внизу раздела «Практики».',
              was ? null : { label: 'Отменить', run: () => afterListChange(Hidden.set(p.id, false), intro) });
          });
        });
        syncSheetHidden();
        if (extra) safe(() => extra.bind(s, intro));
        bindBack(s);
      };
      const rating = { before: null, after: null };
      const canExtend = p.type === 'breath' && !p.noMore;
      const shufDone = () => {
        nightOn();
        const s = screen(host, `
          <div class="cover-card shuf-end">
            <div class="shuf-cat" aria-hidden="true">${HEAD_ICON.cat.replace('class="bp-ch bp-cat"', 'class="bp-ch bp-cat sleepy"')}</div>
            <h2 class="sh-h" data-focus>Спокойной ночи</h2>
            <p class="sh-lead">Если ещё не спишь — это нормально. Можно просто полежать с закрытыми глазами.</p>
            <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-extend>Ещё 5 минут</button></div>
            <p class="shuf-tip">Если не спится уже давно, можно ненадолго встать: посидеть при тусклом свете, выпить воды и вернуться, когда придёт сонливость.</p>
            <h3 class="shuf-more-h">Другое перед сном</h3>
            <div class="shuf-more"><button class="btn btn-ghost" type="button" data-other="heavy">Тяжесть и тепло</button><button class="btn btn-ghost" type="button" data-other="cocoon">Звуковой кокон</button></div>
            <div class="shuf-links"><button class="link-btn" type="button" data-fav>${Fav.has(p.id) ? 'Уже в избранном' : 'В избранное'}</button><button class="link-btn" type="button" data-close>Закрыть</button></div>
          </div>`);
        $('[data-extend]', s).addEventListener('click', moreShuf);
        $$('[data-other]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.other)));
        const fb = $('[data-fav]', s);
        fb.addEventListener('click', () => afterListChange(Fav.set(p.id, true), () => { fb.textContent = 'Уже в избранном'; fb.disabled = true; }));
        if (Fav.has(p.id)) fb.disabled = true;
        $('[data-close]', s).addEventListener('click', () => closeSheet());
      };
      let doneExtra = null;
      const done = arg => {
        if (arg && typeof arg.html === 'string' && typeof arg.bind === 'function') doneExtra = arg;
        practiceCheckpoint('done', done);
        syncPracticeName(p, 'done');
        setRun(null);
        Wake.off();
        Snd.listener = null;
        setProgress(1);
        if (p.type === 'shuffle') { shufDone(); return; }
        if (p.type === 'cocoon' || p.nightSteps) nightOn();
        if (Snd.on && p.type !== 'cocoon') [392, 523.25, 659.25].forEach((f, k) => AudioKit.chime(f, { delay: k * .22, gain: .09 }));
        const s = screen(host, `
          ${p.nightSteps ? '' : `<div class="cover${p.id === 'move10' ? ' movement-finish' : ' cover-done'}" aria-hidden="true">${p.id === 'move10' ? `<img src="/img/movement-charge/cat-finish-0.png?v=${assetVersion()}" width="720" height="720" alt="">` : `<span class="cover-name">${esc(p.title)}</span><span class="cover-kind">готово</span>${glyphSVG(GLYPH[p.id] || GLYPH.exhale)}`}</div>`}
          <div class="cover-card${p.nightSteps ? ' shuf-end' : ''}">
            ${p.nightSteps ? `<div class="shuf-cat" aria-hidden="true">${HEAD_ICON.cat.replace('class="bp-ch bp-cat"', 'class="bp-ch bp-cat sleepy"')}</div>` : ''}
            <h2 class="sh-h" data-focus>Готово</h2>
            <p class="sh-lead">${esc(doneExtra?.lead || p.outro || 'Заметь, что изменилось — в теле, в дыхании, в мыслях. Даже небольшая разница считается.')}</p>
            ${doneExtra ? doneExtra.html : ''}
            ${rating.before === null ? '' : `<div class="rate-after" data-after>
              <h3 class="mini-h">${RATE_Q('теперь')}</h3>
              ${sliderHTML(RATE_Q('теперь'), rating.after)}
              ${ratingHTML()}
              <button class="btn btn-ghost btn-wide" type="button" data-skip-after>Пропустить оценку</button>
            </div>`}
            <div class="sh-actions">
              ${backBtn}
              ${canExtend ? '<button class="btn btn-primary btn-wide" type="button" data-extend>Ещё две минуты</button>' : ''}
              <div class="done-pair">
                <button class="btn btn-ghost" type="button" data-again>Повторить</button>
                <button class="btn btn-ghost" type="button" data-fav>${Fav.has(p.id) ? 'Уже в избранном' : 'В избранное'}</button>
              </div>
            </div>
          </div>`);
        const extend = $('[data-extend]', s);
        if (extend) extend.addEventListener('click', more);
        if (doneExtra) safe(() => doneExtra.bind(s));
        $('[data-again]', s).addEventListener('click', () => { rating.before = rating.after = null; privacyOwner = null; run(); });
        const afterBox = $('[data-after]', s);
        if (afterBox) {
          let diffTimer = null;
          const res = ratingView($('[data-result]', s));
          res.set(rating.before, rating.after, false);
          bindSlider(afterBox, v => {
            rating.after = v;
            clearTimeout(diffTimer);
            diffTimer = setTimeout(() => res.set(rating.before, rating.after, true), 500);
          });
          $('[data-skip-after]', s).addEventListener('click', () => {
            clearTimeout(diffTimer);
            rating.after = null;
            afterBox.remove();
            $('[data-again]', s).focus();
          });
        }
        const fb = $('[data-fav]', s);
        fb.addEventListener('click', () => afterListChange(Fav.set(p.id, true), () => { fb.textContent = 'Уже в избранном'; fb.disabled = true; }));
        if (Fav.has(p.id)) fb.disabled = true;
        bindBack(s);
      };
      const run = resume => {
        const setup = p.type === 'shuffle' && !resume;
        practiceCheckpoint(setup ? 'setup' : 'run', setup ? shufSetup : () => run(resume));
        if (sheetBack) sheetBack.hidden = false;
        syncPracticeName(p, 'run');
        if (!RUNNERS[p.type]) { toast('Загрузилась старая версия сайта. Обновляю…'); setTimeout(() => location.reload(), 1200); return; }
        if (setup) shufSetup(); else if (RATED.has(p.id) && !resume) rateBefore(); else launch(resume);
      };
      const more = () => {
        practiceCheckpoint('run', more);
        if (sheetBack) sheetBack.hidden = false;
        syncPracticeName(p, 'run');
        launch(false, 120);
      };
      const moreShuf = () => {
        practiceCheckpoint('run', moreShuf);
        if (sheetBack) sheetBack.hidden = false;
        syncPracticeName(p, 'run');
        launch(false, 300);
      };
      const launch = (resume, seconds) => {
        setProgress(0);
        doneExtra = null;
        nav.starting = true;
        try { setRun(RUNNERS[p.type](seconds ? { ...p, seconds } : p, host, done, resume)); }
        finally { nav.starting = false; }
        if (awake) Wake.on();
      };
      const shufSetup = () => {
        let c = shufCfg(), prev = null;
        const stopPrev = () => { if (prev) { const a = prev; prev = null; a.stop(); } };
        const playPrev = () => { stopPrev(); if (c.snd !== 'off' && AudioKit.ensure()) prev = AudioKit[c.snd](c.vol); };
        const fieldset = (key, legend, list, cols) => `<fieldset><legend>${legend}</legend><div class="charge-choices shuf-cols-${cols}">${list.map(([v, n]) => `<button type="button" data-shuf="${key}" data-v="${v}" aria-pressed="${String(c[key]) === String(v)}">${n}</button>`).join('')}</div></fieldset>`;
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>Настрой практику</h2>
          <p class="sh-lead">Выбор запомнится на этом устройстве.</p>
          <div class="shuf-settings">
            ${fieldset('min', 'Длительность', SHUF_MIN.map(m => [m, `${m} мин`]), 3)}
            ${fieldset('pace', 'Темп', SHUF_PACE, 3)}
            ${fieldset('theme', 'Слова', SHUFFLE_THEMES, 2)}
            ${fieldset('snd', 'Звук', SHUF_SND, 3)}
            <div class="shuf-vol" data-vol-box${c.snd === 'off' ? ' hidden' : ''}>
              <label class="pop-label cocoon-label" for="shufVol"><span>Громкость</span><b data-vol-out>${Math.round(c.vol * 100)}%</b></label>
              <input class="cocoon-vol" id="shufVol" type="range" min="5" max="100" step="5" value="${Math.round(c.vol * 100)}" aria-valuetext="${Math.round(c.vol * 100)}%">
            </div>
          </div>
          <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-begin>Начать</button></div>`);
        const hide = () => { if (document.hidden) stopPrev(); };
        document.addEventListener('visibilitychange', hide);
        setRun(() => { document.removeEventListener('visibilitychange', hide); stopPrev(); });
        const volEl = $('#shufVol', s), volOut = $('[data-vol-out]', s), volBox = $('[data-vol-box]', s);
        $$('[data-shuf]', s).forEach(b => b.addEventListener('click', () => {
          const k = b.dataset.shuf;
          shufSet({ [k]: k === 'min' || k === 'pace' ? +b.dataset.v : b.dataset.v, vol: c.vol });
          c = shufCfg();
          $$(`[data-shuf="${k}"]`, s).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          if (k === 'snd') { volBox.hidden = c.snd === 'off'; playPrev(); }
        }));
        volEl.addEventListener('input', () => {
          const v = Math.round(+volEl.value) / 100;
          c.vol = v;
          volOut.textContent = `${Math.round(v * 100)}%`;
          volEl.setAttribute('aria-valuetext', volOut.textContent);
          if (prev) prev.setVolume(v);
        });
        volEl.addEventListener('change', () => shufSet({ vol: c.vol }));
        $('[data-begin]', s).addEventListener('click', () => { shufSet({ vol: c.vol }); stopPrev(); run(true); });
      };
      const rateBefore = () => {
        const s = screen(host, `
          <h2 class="sh-h sh-h-sm" data-focus>${RATE_Q('сейчас')}</h2>
          <p class="sh-lead">Оценка нужна, чтобы сравнить после практики. Она нигде не сохраняется.</p>
          ${sliderHTML(RATE_Q('сейчас'), rating.before)}
          <div class="sh-actions">
            <button class="btn btn-primary btn-wide" type="button" data-begin${rating.before === null ? ' disabled' : ''}>Начать</button>
            <button class="btn btn-ghost btn-wide" type="button" data-skip>Пропустить оценку</button>
          </div>`);
        const begin = $('[data-begin]', s);
        bindSlider(s, v => { rating.before = v; begin.disabled = false; });
        begin.addEventListener('click', () => { if (Snd.on) AudioKit.ensure(); launch(); });
        $('[data-skip]', s).addEventListener('click', () => { rating.before = rating.after = null; if (Snd.on) AudioKit.ensure(); launch(); });
      };
      const nav = {
        entry: history.state?.vdohEntry, starting: false, originY: sheetOriginY,
        run,
        cleanup: () => stopRun,
        restore(view) {
          openSheet(p.title, () => {
            practiceNavigation = nav; nav.entry = history.state?.vdohEntry;
            sheetOriginY = nav.originY;
            practiceBack = intro;
            if (sheetBack) sheetBack.hidden = view.key === 'intro';
            syncPracticeName(p, view.key);
            sheetSound.hidden = NO_SOUND.has(p.type);
            stopRun = view.cleanup || null;
            view.render();
            restorePracticeDraft(view);
            if (awake && view.key !== 'intro' && view.key !== 'done') Wake.on();
            return () => setRun(null);
          }, { sound: !NO_SOUND.has(p.type), fav: id, url: practiceURL(p) });
        }
      };
      practiceNavigation = nav;
      practiceBack = intro;
      practiceCheckpoint('intro', intro);
      if (opts.start && p.id !== 'move10') run();
      else intro();
      return () => setRun(null);
    }, { sound: !NO_SOUND.has(p.type), fav: id, url: practiceURL(p) });
  }

  const shelvesEl = $('#shelves'), pickResult = $('#pickResult'), hiddenList = $('#hiddenList');
  function cardHTML(p, k = 0) {
    return `<li style="position:relative;--k:${k}">
      <a class="pcard" href="${practiceURL(p)}" data-open="${p.id}">
        ${glyphSVG(GLYPH[p.id] || GLYPH.exhale)}
        <span class="pcard-title">${esc(p.title)}</span>
        <span class="pcard-desc">${esc(p.short || p.desc)}</span>
        <span class="pcard-meta"><span>${p.durationLabel || (p.durationSeconds ? fmtTime(p.durationSeconds) : p.min + ' мин')}</span>${p.quiet ? '<span class="q">незаметно</span>' : ''}</span>
      </a>
      <button class="pcard-fav" type="button" data-fav="${p.id}" aria-pressed="${Fav.has(p.id)}" aria-label="${Fav.has(p.id) ? 'Убрать из избранного' : 'В избранное'}: ${esc(p.title)}">${HEART}</button>
    </li>`;
  }

  let shelfKey = 'all';
  let allVisibleCount = ALL_PREVIEW_COUNT;
  let testTab = 'all';
  function shelfList() {
    const vis = sortPractices(PRACTICES.filter(p => !Hidden.has(p.id)));
    const out = [{ key: 'all', title: 'Все', sub: '', list: vis }];
    const favs = sortPractices(Fav.list.map(id => byId[id]).filter(p => p && !Hidden.has(p.id)));
    if (favs.length) out.push({ key: 'fav', title: 'Избранное', sub: 'Сохранено на этом устройстве', list: favs });
    out.push({ key: 'tests', title: 'Тесты', sub: '', list: [...CHECKUPS, ...TEST_ORDER] });
    out.push({ key: 'sleep', title: 'Перед сном', sub: '', list: sortPractices(BEDTIME.map(id => byId[id]).filter(p => p && !Hidden.has(p.id))) });
    DO.forEach(([k, name]) => {
      const list = vis.filter(p => p.kind === k || (p.shelves || []).includes(k));
      if (list.length) out.push({ key: k, title: name, sub: SHELF_INFO[k] || '', list });
    });
    return out;
  }
  function renderShelves(keepScroll) {
    const shelves = shelfList();
    if (!shelves.some(s => s.key === shelfKey)) shelfKey = 'all';
    const cur = shelves.find(s => s.key === shelfKey);
    const limited = cur?.key === 'all' && cur.list.length > allVisibleCount;
    const visible = limited ? cur.list.slice(0, allVisibleCount) : cur?.list;
        const prevY = window.scrollY;
    shelvesEl.innerHTML = `
      <div class="tabs" role="tablist" aria-label="Полки с практиками">${shelves.map(s => `<button class="tab" type="button" role="tab" id="tab-${s.key}"
        aria-selected="${s.key === shelfKey}" aria-controls="shelfPanel" data-shelf="${s.key}">${glyphSVG(SHELF_GLYPH[s.key] || SHELF_GLYPH.start)}<span>${esc(s.title)}</span><i>${s.list.length}</i></button>`).join('')}</div>
      ${cur ? `<div class="folder" id="shelfPanel" role="tabpanel" aria-labelledby="tab-${cur.key}">
        ${cur.key === 'tests' ? testShelfHTML() : `${cur.sub ? `<p class="folder-sub">${esc(cur.sub)}</p>` : ''}<ul class="grid-res">${visible.map(cardHTML).join('')}</ul>${limited ? '<div class="shelf-more"><button class="btn btn-ghost" type="button" data-all-more>Загрузить ещё</button></div>' : ''}`}
      </div>` : ''}`;

    if (cur?.key === 'tests') renderTests();
    $$('.grid-res .pcard, .grid-res .pcard-fav', shelvesEl).forEach((el, i) => el.closest('li').style.setProperty('--k', i >> 1));
    if (keepScroll) {
      if (window.scrollY !== prevY) window.scrollTo({ top: prevY, behavior: 'instant' });
    }
    const hid = Hidden.list.map(id => byId[id]).filter(Boolean);
    hiddenList.hidden = !hid.length;
    if (hid.length) {
      $('summary', hiddenList).textContent = `Скрытые практики: ${hid.length}`;
      $('ul', hiddenList).innerHTML = hid.map(p => `<li><span>${esc(p.title)}</span><button class="link-btn" type="button" data-unhide="${p.id}">Вернуть</button></li>`).join('');
    }
  }
  shelvesEl.addEventListener('click', e => {
    const more = e.target.closest('[data-all-more]');
    if (more) {
      const list = shelfList().find(s => s.key === 'all').list;
      const grid = $('#shelfPanel .grid-res');
      const count = grid.children.length;
      allVisibleCount = count + ALL_PREVIEW_COUNT;
      grid.insertAdjacentHTML('beforeend', list.slice(count, allVisibleCount).map((p, i) => cardHTML(p, count + i)).join(''));
      const first = grid.children[count]?.querySelector('[data-open]');
      if (first) first.focus({ preventScroll: true });
      if (grid.children.length >= list.length) more.closest('.shelf-more').remove();
      return;
    }
    const filter = e.target.closest('[data-ttab]');
    if (filter) { testTab = filter.dataset.ttab; renderTests(); return; }
    const t = e.target.closest('[data-shelf]'); if (!t) return;
    shelfKey = t.dataset.shelf; renderShelves(false);
    const panel = $('#shelfPanel'); if (panel) panel.animate([{ opacity: .3, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
  });
  shelvesEl.addEventListener('keydown', e => {
    if (!e.target.matches('[role="tab"]') || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const tabs = $$('[role="tab"]', shelvesEl), i = tabs.indexOf(e.target);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    shelfKey = n.dataset.shelf; renderShelves(false); $(`#tab-${shelfKey}`).focus();
  });
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    if (o) { if (!useAppLink(e, o)) return; openPractice(o.dataset.open); return; }
    const f = e.target.closest('[data-fav]');
    if (f && byId[f.dataset.fav]) {
      afterListChange(Fav.toggle(f.dataset.fav), () => { if (Fav.has(f.dataset.fav)) vib(12); });
      return;
    }
    const u = e.target.closest('[data-unhide]');
    if (u) afterListChange(Hidden.set(u.dataset.unhide, false), () => toast('Практика снова в подборках.'));
    const sos = e.target.closest('[data-sos]');
    if (sos && useAppLink(e, sos)) { closeMenuThen(() => openSOS()); }
  });
  Fav.on(() => { renderShelves(true); if (pick.active) renderPick(); });
  Hidden.on(() => { renderShelves(true); if (pick.active) renderPick(); });

  const pick = { feel: [], want: [], kinds: [], time: 99, quiet: false, fav: false, active: false, include: [], text: '' };
  function matchPractices(q = pick) {
    return sortPractices(PRACTICES.filter(p => {
      if (Hidden.has(p.id)) return false;
      if (q.include?.includes(p.id)) return true;
      if (q.text && !matchesSearch(p, q.text)) return false;

      if ((q.feel.length || q.want.length) && !q.feel.some(f => p.feel[f]) && !q.want.some(w => p.want.includes(w))) return false;
      if (q.kinds.length && !q.kinds.includes(p.kind)) return false;
      if (p.min > q.time) return false;
      if (q.quiet && !p.quiet) return false;
      if (q.fav && !Fav.has(p.id)) return false;
      return true;
    }));
  }
  function renderPick() {
    if (!pick.active) { pickResult.innerHTML = ''; shelvesEl.hidden = false; return; }
    const list = matchPractices();
    const n = list.length;
    shelvesEl.hidden = true;
    pickResult.innerHTML = `<div class="res-head"><p>${n ? `Подходит ${n} ${plural(n, ['практика', 'практики', 'практик'])}${pick.text ? ` по запросу «${esc(pick.text)}»` : ''}` : pick.text ? 'Ничего не нашлось' : 'Под такой выбор пока ничего нет'}</p>
      <div style="display:flex;gap:14px"><button class="link-btn" type="button" data-pick-edit>Изменить</button><button class="link-btn" type="button" data-pick-reset>Показать все полки</button></div></div>
      ${n ? `<ul class="grid-res">${list.map(cardHTML).join('')}</ul>` : (pick.text ? '<div class="res-empty">Попробуй другое слово или убери часть условий.</div>' : '<div class="res-empty">Попробуй убрать пару условий — например, время или «незаметно».</div>')}`;
    $('[data-pick-reset]', pickResult).addEventListener('click', () => { Object.assign(pick, { feel: [], want: [], kinds: [], time: 99, quiet: false, fav: false, active: false, include: [], text: '' }); renderPick(); });
    $('[data-pick-edit]', pickResult).addEventListener('click', openPicker);
  }
  function goTests() {
    pick.active = false; renderPick();
    shelfKey = 'tests'; renderShelves();
    scrollToId('practices', '#tab-tests');
  }
  function applyPick(q) { Object.assign(pick, { feel: [], want: [], kinds: [], time: 99, quiet: false, fav: false, include: [], text: '' }, q, { active: true }); renderPick(); scrollToId('practices'); }
  function openPicker() {
    const draft = { feel: pick.feel.slice(), want: pick.want.slice(), kinds: pick.kinds.slice(), time: pick.time, quiet: pick.quiet, fav: pick.fav, text: pick.text || '' };
    const has = (arr, key) => PRACTICES.some(p => arr(p, key));
    const feel = FEEL.filter(([k]) => has((p, x) => p.feel[x], k));
    const want = WANT.filter(([k]) => has((p, x) => p.want.includes(x), k));
    const kinds = DO.filter(([k]) => has((p, x) => p.kind === x, k));
    const chips = (list, grp) => list.map(([k, n]) => `<button class="chip" type="button" data-g="${grp}" data-k="${k}" aria-pressed="${draft[grp].includes(k)}">${esc(n)}</button>`).join('');
    const groups = (list, grp) => PICKER_GROUPS[grp].map(([title, keys]) => {
      const options = keys.map(k => list.find(x => x[0] === k)).filter(Boolean);
      return options.length ? `<div class="picker-group"><h3>${esc(title)}</h3><div class="seg">${chips(options, grp)}</div></div>` : '';
    }).join('');
    const section = (title, list, grp, note = '') => `<section class="picker-section${grp === 'feel' ? ' expanded' : ''}" data-picker-section="${grp}">
      <h3 class="picker-heading"><button class="picker-toggle" type="button" id="picker-${grp}-toggle" aria-expanded="${grp === 'feel'}" aria-controls="picker-${grp}-panel">
        <span>${esc(title)}<span class="picker-selected" data-picker-selected="${grp}" hidden></span></span><span class="picker-chevron" aria-hidden="true">${ICON.next}</span>
      </button></h3>
      <div class="picker-panel" id="picker-${grp}-panel" role="region" aria-labelledby="picker-${grp}-toggle"${grp === 'feel' ? '' : ' inert aria-hidden="true"'}><div class="picker-panel-inner">
        ${note ? `<p class="picker-note">${esc(note)}</p>` : ''}${groups(list, grp)}
      </div></div></section>`;
    let sectionFrame = null;
    let pickerKeydown = null, stopSectionScroll = null;
    const returnFocus = document.activeElement;
    openPop('Подобрать практику', `
      <div class="picker-scroll">
      <div class="pop-block picker-search"><label class="pop-label" for="pickText">Найти практику</label><input class="field field-line" id="pickText" type="search" autocomplete="off" enterkeyhint="search" maxlength="60" placeholder="Например: тревога, сон"></div>
      <p class="picker-hint">Можно выбрать несколько вариантов.</p>
      ${section('Что ты чувствуешь сейчас?', feel, 'feel')}
      ${section('Чего сейчас хочется?', want, 'want')}
      ${section('Чем хочешь заняться?', kinds, 'kinds', 'Если нет предпочтений, можно ничего не выбирать')}
      <div class="pop-block picker-time"><span class="pop-label">Сколько есть времени</span><div class="seg">
        ${[[2, 'Пара минут'], [5, 'Минут пять'], [99, 'Не спешу']].map(([v, n]) => `<button type="button" data-t="${v}" aria-pressed="${draft.time === v}">${n}</button>`).join('')}</div></div>
      <div class="pop-block">
        <label class="switch"><input type="checkbox" data-quiet ${draft.quiet ? 'checked' : ''}><span class="track" aria-hidden="true"></span><span>Я среди людей, нужно незаметно</span></label>
        ${Fav.list.length ? `<label class="switch"><input type="checkbox" data-onlyfav ${draft.fav ? 'checked' : ''}><span class="track" aria-hidden="true"></span><span>Только избранное</span></label>` : ''}
      </div></div>
      <div class="pop-foot"><button class="btn btn-primary btn-wide" type="button" data-show></button></div>`,
      p => {
        p.classList.add('picker');
        const scroller = $('.picker-scroll', p);
        const head = $('.pop-head', p), close = $('[data-pop-close]', head);
        p.prepend(close);
        scroller.prepend(head);
        scroller.scrollTop = 0;
        stopSectionScroll = () => { cancelAnimationFrame(sectionFrame); sectionFrame = null; };
        scroller.addEventListener('wheel', stopSectionScroll, { passive: true });
        scroller.addEventListener('touchstart', stopSectionScroll, { passive: true });
        pickerKeydown = e => {
          if (e.key !== 'Tab') return;
          stopSectionScroll();
          const controls = [close, ...$$('button:not(:disabled), input:not(:disabled)', p).filter(el => el !== close && !el.closest('[inert]'))];
          const first = controls[0], last = controls[controls.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus({ preventScroll: true }); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus({ preventScroll: true }); }
        };
        p.addEventListener('keydown', pickerKeydown);
        const updateSelected = () => {
          for (const [grp, list] of [['feel', feel], ['want', want], ['kinds', kinds]]) {
            const summary = $(`[data-picker-selected="${grp}"]`, p);
            summary.textContent = list.filter(([k]) => draft[grp].includes(k)).map(([, n]) => n).join(' · ');
            summary.hidden = !summary.textContent;
          }
        };
        $$('.picker-toggle', p).forEach(b => b.addEventListener('click', () => {
          cancelAnimationFrame(sectionFrame);
          const opening = b.getAttribute('aria-expanded') !== 'true';
          const anchor = b.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
          $$('.picker-section', p).forEach(s => {
            const toggle = $('.picker-toggle', s), panel = $('.picker-panel', s);
            const expanded = opening && toggle === b;
            toggle.setAttribute('aria-expanded', String(expanded));
            panel.toggleAttribute('inert', !expanded);
            panel.setAttribute('aria-hidden', String(!expanded));
            s.classList.toggle('expanded', expanded);
          });
          const start = performance.now();
          const holdPosition = now => {
            if (!p.classList.contains('picker') || !p.classList.contains('open')) return;
            const delta = b.getBoundingClientRect().top - scroller.getBoundingClientRect().top - anchor;
            if (Math.abs(delta) > .5) scroller.scrollTop += delta;
            if (now - start < 360) sectionFrame = requestAnimationFrame(holdPosition);
            else sectionFrame = null;
          };
          sectionFrame = requestAnimationFrame(holdPosition);
        }));
        const show = $('[data-show]', p);
        const upd = () => { const n = matchPractices(draft).length; show.textContent = n ? `Показать ${n}` : 'Ничего не нашлось'; show.disabled = !n; };
        $$('[data-g]', p).forEach(b => b.addEventListener('click', () => {
          const arr = draft[b.dataset.g], k = b.dataset.k, i = arr.indexOf(k);
          if (i < 0) arr.push(k); else arr.splice(i, 1);
          b.setAttribute('aria-pressed', String(i < 0)); updateSelected(); upd();
        }));
        const textField = $('#pickText', p);
        textField.value = draft.text;
        textField.addEventListener('input', () => { draft.text = textField.value.trim(); upd(); });
        textField.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!show.disabled) show.click(); } });
        $$('[data-t]', p).forEach(b => b.addEventListener('click', () => { draft.time = +b.dataset.t; $$('[data-t]', p).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); }));
        $('[data-quiet]', p).addEventListener('change', e => { draft.quiet = e.target.checked; upd(); });
        const of = $('[data-onlyfav]', p); if (of) of.addEventListener('change', e => { draft.fav = e.target.checked; upd(); });
        show.addEventListener('click', () => closePop(false, () => applyPick(draft)));
        updateSelected(); upd();
      }, () => {
        cancelAnimationFrame(sectionFrame);
        if (pickerKeydown) pop.removeEventListener('keydown', pickerKeydown);
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      }, true);
  }
  $('#pickerBtn').addEventListener('click', openPicker);
  renderShelves();

  if (matchMedia('(pointer: fine)').matches) {
    let drag = null;
    document.addEventListener('pointerdown', e => {
      const el = e.target.closest('.tabs, .row');
      if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
      drag = { el, x: e.clientX, left: el.scrollLeft, moved: false };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5 && !drag.moved) { drag.moved = true; drag.el.classList.add('dragging'); }
      if (drag.moved) drag.el.scrollLeft = drag.left - dx;
    });
    addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null; d.el.classList.remove('dragging');
      if (d.moved) { const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 50); }
    });
    document.addEventListener('wheel', e => {
      const el = e.target.closest('.tabs, .row');
      if (!el || Math.abs(e.deltaX) > Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth) return;
      const max = el.scrollWidth - el.clientWidth;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault(); el.scrollLeft += e.deltaY;
    }, { passive: false });
  }

  const moodEl = $('#mood'), moodCanvas = $('#moodCanvas'), moodPt = $('#moodPt'), moodWords = $('#moodWords'), moodOut = $('#moodOut');
  const M = { pt: null, committed: false, words: new Set(), long: false, shown: false, dragging: false };
  const quadOf = (x, y) => (y < .5 ? 't' : 'b') + (x < .5 ? 'l' : 'r');

  (function particles() {
    const ctx = moodCanvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, visible = true;
    const N = 110;
    const P = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 6.28, s: Math.random() }));
    const resize = () => {
      const r = moodEl.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height;
      moodCanvas.width = Math.round(W * dpr); moodCanvas.height = Math.round(H * dpr);
    };
    new ResizeObserver(resize).observe(moodEl);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; }), { threshold: 0 }).observe(moodEl);
    const colors = () => {
      if (!moodColors) { const cs = getComputedStyle(root); moodColors = { ink: cs.getPropertyValue('--ink').trim(), ultra: cs.getPropertyValue('--ultra').trim() }; }
      return moodColors;
    };
    loop((dt, now) => {
      if (!visible || !W) return;
      const c = colors();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        const e = 1 - p.y, pl = p.x;
        const speed = .012 + .11 * e * e;
        const jitter = .6 + (1 - pl) * e * 16;
        p.a += (Math.random() - .5) * jitter * dt + (pl > .5 ? Math.sin(now * .4 + p.s * 9) * .6 * dt : 0);
        let vx = Math.cos(p.a) * speed, vy = Math.sin(p.a) * speed;
        vy += (1 - pl) * (1 - e) * .018;
        if (M.pt && M.committed) {
          const dx = M.pt.x - p.x, dy = M.pt.y - p.y, d = Math.hypot(dx, dy);
          if (d < .22 && d > .02) { vx += dx / d * .012; vy += dy / d * .012; }
        }
        p.x += vx * dt; p.y += vy * dt;
        if (p.x < 0) p.x += 1; if (p.x > 1) p.x -= 1; if (p.y < 0) p.y += 1; if (p.y > 1) p.y -= 1;
        const near = M.pt && Math.hypot(M.pt.x - p.x, M.pt.y - p.y) < .2;
        const tw = pl > .5 && e > .5 ? .6 + .6 * Math.abs(Math.sin(now * 3 + p.s * 20)) : 1;
        ctx.globalAlpha = near ? .9 : .32 + .2 * p.s;
        ctx.fillStyle = near ? c.ultra : c.ink;
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, (1.3 + p.s * 1.6 + pl * .6) * tw, 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  })();

  function placePoint(x, y) {
    M.pt = { x: clamp01(x), y: clamp01(y) };
    moodEl.classList.add('picked');
    moodPt.style.transform = '';
    moodPt.style.left = (M.pt.x * 100) + '%';
    moodPt.style.top = (M.pt.y * 100) + '%';
    const q = quadOf(M.pt.x, M.pt.y);
    $$('.mood-q', moodEl).forEach(el => el.classList.toggle('on', el.classList.contains(q)));
  }
  function spawnWords() {
    const q = quadOf(M.pt.x, M.pt.y);
    M.words = new Set([...M.words].filter(w => MOOD[q].words.some(x => x[0] === w)));
    const list = MOOD[q].words;
    moodWords.innerHTML = list.map((w, k) => `<button class="word" type="button" data-w="${esc(w[0])}" aria-pressed="${M.words.has(w[0])}" style="--r:${(Math.random() * 14 - 7).toFixed(1)}deg;--k:${k}">${esc(w[0])}</button>`).join('');

    const W = moodEl.clientWidth, H = moodEl.clientHeight, px = M.pt.x * W, py = M.pt.y * H;
    const taken = [{ x: px - 22, y: py - 22, w: 44, h: 44 }];
    $$('.mood-q', moodEl).forEach(l => taken.push({ x: l.offsetLeft - 4, y: l.offsetTop - 4, w: l.offsetWidth + 8, h: l.offsetHeight + 8 }));
    const hit = r => taken.some(t => r.x < t.x + t.w + 6 && r.x + r.w + 6 > t.x && r.y < t.y + t.h + 5 && r.y + r.h + 5 > t.y);
    $$('.word', moodWords).forEach(b => {
      const w = b.offsetWidth + 4, h = b.offsetHeight + 4;
      let spot = null;
      const a0 = Math.random() * 6.283;
      for (let r = 34; r < Math.max(W, H) && !spot; r += 10) {
        for (let i = 0; i < 28; i++) {
          const a = a0 + i / 28 * 6.283;
          const cx = px + Math.cos(a) * r * 1.25, cy = py + Math.sin(a) * r * .8;
          const rect = { x: cx - w / 2, y: cy - h / 2, w, h };
          if (rect.x < 8 || rect.y < 8 || rect.x + w > W - 8 || rect.y + h > H - 8) continue;
          if (!hit(rect)) { spot = rect; break; }
        }
      }
      if (!spot) { b.remove(); return; }
      taken.push(spot);
      b.style.left = (spot.x + spot.w / 2) + 'px';
      b.style.top = (spot.y + spot.h / 2) + 'px';
    });
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.word', moodWords).forEach(b => b.classList.add('in'))));
  }
  moodWords.addEventListener('pointerdown', e => { if (e.target.closest('.word')) e.stopPropagation(); });
  moodWords.addEventListener('click', e => {
    const b = e.target.closest('.word'); if (!b) return;
    const w = b.dataset.w, on = !M.words.has(w);
    if (on) M.words.add(w); else M.words.delete(w);
    b.setAttribute('aria-pressed', String(on));
    if (on) vib(10);
    hideWordTip(true);
    renderMoodOut();
  });

  const posFromEvent = e => { const r = moodEl.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  moodEl.addEventListener('pointerdown', e => {
    if (e.target.closest('.word')) return;
    M.dragging = true;
    try { moodEl.setPointerCapture(e.pointerId); } catch (x) {}
    moodWords.innerHTML = '';
    placePoint(...posFromEvent(e));
  });
  moodEl.addEventListener('pointermove', e => { if (M.dragging) placePoint(...posFromEvent(e)); });
  const commit = () => {
    if (!M.pt) return;
    M.committed = true;
    vib(18);
    spawnWords();
    renderMoodOut();
    setTimeout(showWordTip, 700);
  };
  moodEl.addEventListener('pointerup', () => { if (!M.dragging) return; M.dragging = false; commit(); });

  const wordTip = $('#wordTip');
  const showWordTip = () => {
    if (store.get('vdoh-tip-words') === '1' || !wordTip) return;
    wordTip.hidden = false; wordTip.classList.remove('in'); void wordTip.offsetWidth; wordTip.classList.add('in');
  };
  const hideWordTip = remember => { if (!wordTip || wordTip.hidden) return; wordTip.hidden = true; if (remember) store.set('vdoh-tip-words', '1'); };
  if (wordTip) $('[data-tip-ok]', wordTip).addEventListener('click', () => hideWordTip(true));
  moodEl.addEventListener('pointercancel', () => { M.dragging = false; });
  moodEl.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-.06, 0], ArrowRight: [.06, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06] }[e.key];
    if (d) { e.preventDefault(); const p = M.pt || { x: .5, y: .5 }; moodWords.innerHTML = ''; placePoint(p.x + d[0], p.y + d[1]); }
    if ((e.key === 'Enter' || e.key === ' ') && M.pt) { e.preventDefault(); commit(); }
  });

  function moodWeights() {
    const { x, y } = M.pt;
    const w = { tl: (1 - x) * (1 - y), tr: x * (1 - y), bl: (1 - x) * y, br: x * y };
    const k = Math.min(1, Math.hypot(x - .5, y - .5) * 2.4);
    const feel = {};
    Object.entries(w).forEach(([q, a]) => Object.entries(MOOD[q].feel).forEach(([f, v]) => { feel[f] = (feel[f] || 0) + a * v * (.4 + k); }));
    const q = quadOf(x, y);
    const picked = [];
    M.words.forEach(word => { const hit = MOOD[q].words.find(z => z[0] === word); if (hit && hit[1]) { feel[hit[1]] = (feel[hit[1]] || 0) + 2; picked.push(hit[1]); } });
    return { feel, q, k, picked };
  }
  function moodSay({ q, k, picked }) {
    if (picked.includes('lonely')) return MOOD_SAY.lonely;
    if (picked.includes('fog')) return MOOD_SAY.fog;
    if (picked.some(f => f === 'thoughts' || f === 'overload')) return MOOD_SAY.head;
    if (k < .3) return MOOD_SAY.mid;
    return MOOD_SAY[{ tl: 'tense', bl: 'low', tr: 'up', br: 'calm' }[q]];
  }
  function recommend(feel, wants, n = 3) {
    return PRACTICES.filter(p => !Hidden.has(p.id)).map(p => {
      let s = 0, top = null, topV = 0;
      Object.entries(feel).forEach(([f, v]) => { const c = v * (p.feel[f] || 0); s += c; if (c > topV) { topV = c; top = f; } });
      const wm = wants.filter(w => p.want.includes(w));
      s += wm.length * .5 + (p.popular ? .2 : 0);
      return { p, s, why: top ? FEEL_WHY[top] : (wm[0] ? WANT_WHY[wm[0]] : 'чтобы попробовать') };
    }).sort((a, b) => b.s - a.s).slice(0, n);
  }
  const AVA = '<span class="msg-ava" aria-hidden="true"><svg><use href="#ava"/></svg></span>';
  const botMsg = (html, cont, cls = '') => `<div class="msg${cont ? ' cont' : ''}">${AVA}<div class="bubble ${cls}">${html}</div></div>`;
  function recListHTML(recs, back) {
    return `<ul class="rec-list">${recs.map(({ p, why }) => `<li><button class="rec" type="button" data-rec="${p.id}">
      <svg class="rec-glyph glyph" viewBox="0 0 56 56" aria-hidden="true">${GLYPH[p.id]}</svg>
      <span><span class="rec-name">${esc(p.title)}</span><span class="rec-why">Помогает, ${esc(why)}</span></span>
      <span class="rec-time">${p.durationLabel || (p.durationSeconds ? fmtTime(p.durationSeconds) : p.min + ' мин')}</span></button></li>`).join('')}</ul>`;
  }
  function renderMoodOut() {
    if (!M.pt) return;
    const W = moodWeights();
    const say = moodSay(W);
    const sos = M.pt.x < .2 && M.pt.y < .2;
    const longTest = W.q === 'tl' ? 'anxiety' : W.q === 'bl' ? 'depression' : 'stress';
    const topFeel = Object.entries(W.feel).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
    moodOut.hidden = false;
    moodOut.classList.toggle('still', M.shown);
    moodOut.innerHTML = `<div class="chat">
      ${botMsg(esc(say.title), false, 'big')}
      ${botMsg(esc(say.phrase), true)}
      ${sos ? botMsg('Если сейчас накрывает очень сильно — начни с этого: <button class="link-btn" type="button" data-sos>Если накрыло</button>', true) : ''}
    </div>
    <div class="mood-more">
      <button class="btn btn-ghost" type="button" data-all>Показать подходящие практики</button>
      <button class="chip" type="button" data-long aria-pressed="${M.long}">Так уже больше двух недель</button>
      <button class="chip" type="button" data-to-diary>Записать в дневник</button>
    </div>
    ${M.long ? `<div class="chat" style="margin-top:12px">${botMsg(`Когда состояние держится неделями, полезно посмотреть на него внимательнее. Можно пройти тест «${esc(TESTS[longTest].title)}» — он займёт пару минут. И стоит рассказать об этом психологу или психотерапевту: с этим не нужно оставаться один на один.`)}
      <div style="margin-left:42px"><button class="btn btn-ink" type="button" data-test="${longTest}">Пройти тест</button></div></div>` : ''}`;
    M.shown = true;
    $('[data-all]', moodOut).addEventListener('click', () => applyPick({ feel: topFeel }));
    $('[data-long]', moodOut).addEventListener('click', () => { M.long = !M.long; renderMoodOut(); });
    $('[data-to-diary]', moodOut).addEventListener('click', () => { diarySeed = { m: Math.max(-3, Math.min(3, Math.round((M.pt.x - .5) * 7))), ownFeeling: [...M.words].join(', ') }; mineGo(diaryURL(dayKey()) + 'edit/'); });
  }

  const Results = {
    all() {
      const r = jget('vdoh-results', {}), out = {};
      for (const k in r) if (Array.isArray(r[k])) out[k] = r[k].filter(isObj).map(x => ({ t: +x.t || 0, v: +x.v })).filter(x => Number.isFinite(x.v));
      return out;
    },
    last(key) { const l = this.all()[key]; return Array.isArray(l) && l.length ? l[l.length - 1] : null; },
    list(key) { return (this.all()[key] || []).sort((a, b) => a.t - b.t); },
    add(key, v, replace = false) {
      const a = this.all(), list = Array.isArray(a[key]) ? a[key].slice() : [];
      if (list.length >= 12) {
        if (!replace) return 0;
        const oldest = list.reduce((a,x,i)=>x.t<list[a].t?i:a,0); list.splice(oldest,1);
      }
      const t = Math.max(Date.now(), ...list.map(x => x.t + 1));
      list.push({t,v});a[key]=list;return jset('vdoh-results',a) ? t : 0;
    },
    remove(key, t) {
      const a = this.all(), list = a[key] || [], i = list.findIndex(x => x.t === t);
      if (i < 0) return null;
      const [item] = list.splice(i, 1);
      if (list.length) a[key] = list; else delete a[key];
      return jset('vdoh-results', a) ? item : null;
    },
    restore(key, item) {
      const a = this.all(), list = a[key] || [];
      if (list.length >= 12 || list.some(x => x.t === item.t)) return false;
      a[key] = [...list, item].sort((x, y) => x.t - y.t);
      return jset('vdoh-results', a);
    }
  };
  const RESULT_LIMIT_TEXT = 'Достигнут лимит результатов этого теста. Заменить старейший результат новым?';
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function resultChartHTML(key, nowT, width) {
    const T = TESTS[key], list = Results.list(key).slice(-12);
    if (list.length < 2) return '';
    const W = Math.max(260, Math.round(width || 350)), top = 24, bot = 150, slot = (W - 8) / list.length, bw = Math.min(18, slot * .6);
    const bars = list.map((x, i) => {
      const cx = 4 + slot * (i + .5), h = Math.max(2, (bot - top) * clamp01(x.v / T.max)), d = new Date(x.t), now = x.t === nowT ? ' now' : '';
      return `<rect class="thist-bar${now}" x="${(cx - bw / 2).toFixed(1)}" y="${(bot - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4"/><text class="thist-val${now}" x="${cx.toFixed(1)}" y="${(bot - h - 6).toFixed(1)}" text-anchor="middle">${x.v}</text><text x="${cx.toFixed(1)}" y="${bot + 18}" text-anchor="middle">${d.getDate()}</text><text x="${cx.toFixed(1)}" y="${bot + 33}" text-anchor="middle">${MONTHS_SHORT[d.getMonth()]}</text>`;
    }).join('');
    return `<h3 class="rec-h">Прошлые результаты</h3><p class="thist-note">${T.good ? 'Чем выше столбец, тем лучше самочувствие.' : 'Чем выше столбец, тем тяжелее.'}</p><svg class="thist-chart" viewBox="0 0 ${W} 190" aria-hidden="true"><line class="thist-grid" x1="4" x2="${W - 4}" y1="${bot}" y2="${bot}"/>${bars}</svg><ul class="sr-only">${list.map(x => `<li>${esc(fmtDate(x.t))}: ${x.v} из ${T.max}</li>`).join('')}</ul>`;
  }
  function bindResultHistory(s, key, saved) {
    const box = $('[data-thist]', s), del = $('[data-res-del]', s);
    const sync = () => {
      const on = !!saved.t && Results.list(key).some(x => x.t === saved.t);
      box.innerHTML = resultChartHTML(key, on ? saved.t : 0, box.getBoundingClientRect().width);
      del.hidden = !on;
      $$('[data-res-unsaved]', s).forEach(x => x.hidden = on);
      $$('[data-res-kept]', s).forEach(x => x.hidden = !on);
    };
    sync();
    del.addEventListener('click', async () => {
      if (!await askConfirm('Удалить этот результат?', 'Удалить')) return;
      const item = Results.remove(key, saved.t); if (!item) return;
      sync(); renderTests();
      $('[data-again]', s)?.focus({ preventScroll: true });
      toast('Результат удалён.', { label: 'Отменить', run: () => {
        if (!Results.restore(key, item)) { toast('Не удалось вернуть результат.'); return; }
        if (s.isConnected) sync();
        renderTests();
      } });
    });
  }
  function testShelfHTML() {
    return `<div class="seg ttabs" role="group" aria-label="Что проверить">
      <button type="button" data-ttab="all" aria-pressed="${testTab === 'all'}">Все тесты</button>
      <button type="button" data-ttab="now" aria-pressed="${testTab === 'now'}">Прямо сейчас</button>
      <button type="button" data-ttab="weeks" aria-pressed="${testTab === 'weeks'}">Последние дни</button>
    </div><p class="sec-lead" id="testsLead"></p><ul class="tests" id="testList"></ul>
    <p class="tests-note">Тесты не ставят диагноз и не заменяют специалиста. Ответы считаются прямо в браузере и никуда не отправляются.</p>`;
  }
  function renderTests() {
    const testList = $('#testList');
    if (!testList) return;
    $$('[data-ttab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ttab === testTab)));
    const lead = $('#testsLead');
    const nowLead = 'Быстрые чекапы о том, что происходит сейчас: без баллов и оценок, только чтобы разобраться.';
    const weeksLead = 'Короткие тесты о последних неделях — в формате переписки. В конце результат и практики под твои ответы.';
    lead.textContent = testTab === 'now' ? nowLead : testTab === 'weeks' ? weeksLead : nowLead + ' ' + weeksLead;
    const checkups = testTab === 'weeks' ? '' : CHECKUPS.map(id => {
      const p = byId[id], last = id === 'needs' ? Results.last('needs') : null;
      return `<li><a class="tcard" href="${practiceURL(p)}" data-open="${id}">
        <svg class="glyph" viewBox="0 0 56 56" aria-hidden="true">${GLYPH[id]}</svg>
        <h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>
        <span class="tcard-meta">${minutesText(p.min)}</span>
        ${last ? `<span class="tag last">было ${last.v} из 12, ${fmtDate(last.t)}</span>` : ''}</a></li>`;
    }).join('');
    const tests = testTab === 'now' ? '' : TEST_ORDER.map(k => {
      const T = TESTS[k], last = Results.last(k);
      return `<li><a class="tcard" href="/t/${T.slug}/" data-test="${k}">
        <svg class="glyph" viewBox="0 0 76 76" aria-hidden="true">${TEST_GLYPH[k]}</svg>
        <h3>${esc(T.title)}</h3><p>${esc(T.blurb)}</p>
        <span class="tcard-meta">${esc(T.meta)}</span>
        ${last ? `<span class="tag last">было ${last.v}, ${fmtDate(last.t)}</span>` : ''}</a></li>`;
    }).join('');
    testList.innerHTML = checkups + tests;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-test]'); if (b && TESTS[b.dataset.test] && useAppLink(e, b)) openTest(b.dataset.test); });

  function openTest(key) {
    const T = TESTS[key];
    openSheet(T.title, host => runTest(host, key), { progress: true, url: `/t/${T.slug}/` });
  }
  function runTest(host, key) {
    const T = TESTS[key];
    const ctx = {};
    let answers = [], timer = null, items = T.items || T.personal;
    const steps = () => (T.pre ? 1 : 0) + (T.itemsFor ? T.itemsFor(ctx) : T.items).length;
    const s = screen(host, `<div class="chat-screen"><h2 class="sr-only" data-focus>${esc(T.title)}</h2><div class="chat" data-log></div><p class="sr-only" data-say aria-live="polite" aria-atomic="true"></p>
      <div class="chat-dock"><div class="answers" data-ans role="group" tabindex="-1"></div><p class="chat-tip">Передумалось? Нажми на свой ответ, чтобы вернуться к вопросу.</p></div></div>`);
    const log = $('[data-log]', s), ans = $('[data-ans]', s), say = $('[data-say]', s);
    const keepFocus = () => { if (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected || s.contains(document.activeElement)) ans.focus({ preventScroll: true }); };
    const showOptions = k => {
      const { q, opts } = question(k);
      bot(esc(q));
      ans.setAttribute('aria-label', q);
      ans.innerHTML = opts.map(([label], i) => `<button class="pill" type="button" data-v="${i}" style="--k:${i}">${esc(label)}</button>`).join('');
      $$('[data-v]', ans).forEach(b => b.addEventListener('click', () => answer(k, +b.dataset.v)));
      say.textContent = `Вопрос ${k + 1} из ${steps()}. ${q}`;
    };
    const scrollEnd = () => requestAnimationFrame(() => sheet.scrollTo({ top: sheet.scrollHeight, behavior: 'smooth' }));
    const bot = (html, cls = '') => {
      const cont = log.lastElementChild && log.lastElementChild.classList.contains('msg') && !log.lastElementChild.classList.contains('me');
      log.insertAdjacentHTML('beforeend', botMsg(html, cont, cls));
    };
    const question = k => {
      if (T.pre && k === 0) return { q: T.pre.q, opts: T.pre.a };
      const list = T.itemsFor ? T.itemsFor(ctx) : T.items;
      const it = list[k - (T.pre ? 1 : 0)];
      return { q: it.q, opts: T.scale };
    };
    function ask(k) {
      clearTimeout(timer);
      ans.innerHTML = '';
      if (k >= steps()) { finish(); return; }
      setProgress(k / steps());
      log.insertAdjacentHTML('beforeend', `<div class="msg cont" data-typing aria-hidden="true">${AVA}<div class="bubble typing"><i></i><i></i><i></i></div></div>`);
      const prev = log.querySelector('[data-typing]').previousElementSibling;
      if (!prev || prev.classList.contains('me')) log.querySelector('[data-typing]').classList.remove('cont');
      scrollEnd();
      timer = setTimeout(() => {
        const t = log.querySelector('[data-typing]'); if (t) t.remove();
        showOptions(k);
        scrollEnd();
      }, 480);
    }
    function answer(k, i) {
      const { opts } = question(k);
      const [label, v] = opts[i];
      if (T.pre && k === 0) ctx.pre = v; else answers[k - (T.pre ? 1 : 0)] = v;
      ans.focus({ preventScroll: true });
      ans.innerHTML = ''; ans.removeAttribute('aria-label');
      log.insertAdjacentHTML('beforeend', `<div class="msg me" data-k="${k}"><button class="bubble" type="button" aria-label="Изменить ответ: ${esc(label)}">${esc(label)}</button></div>`);
      vib(10);
      ask(k + 1);
    }
    log.addEventListener('click', e => {
      const m = e.target.closest('.msg.me'); if (!m) return;
      const k = +m.dataset.k;
      clearTimeout(timer);

      const nodes = [...log.children];
      const idx = nodes.indexOf(m);
      nodes.slice(idx - 1).forEach(n => n.remove());
      if (T.pre && k === 0) { answers = []; delete ctx.pre; } else answers = answers.slice(0, k - (T.pre ? 1 : 0));
      showOptions(k);
      keepFocus();
      setProgress(k / steps());
      scrollEnd();
    });
    function finish() {
      setProgress(1);
      bot('Спасибо. Смотрим, что получилось.');
      scrollEnd();
      timer = setTimeout(() => testResult(host, key, answers.slice(), { ...ctx }), 900);
    }
    bot(esc(T.hello));
    ask(0);
    return () => clearTimeout(timer);
  }

  function testResult(host, key, vals, ctx, replace) {
    const T = TESTS[key];
    const R = T.result(vals, ctx);
    if (replace === undefined && (Results.all()[key] || []).length >= 12) {
      askConfirm(RESULT_LIMIT_TEXT, 'Заменить старейший').then(yes => { if (ui.sheetOpen) testResult(host, key, vals, ctx, yes); });
      return;
    }
    const prev = Results.last(key);
    const saved = { t: Results.add(key, R.value, replace) };
    renderTests();
    const items = T.itemsFor ? T.itemsFor(ctx) : T.items;
    const maxV = Math.max(...T.scale.map(x => x[1]));
    const bad = vals.map((v, k) => {
      const it = items[k];
      let b = v / maxV;
      if (T.good) b = 1 - b;
      if (it.rev) b = 1 - b;
      return { k, b, it };
    }).filter(x => x.b >= .5).sort((a, b) => b.b - a.b);
    const seen = new Set(), recs = [];
    bad.forEach(({ it }) => it.rec.forEach(id => { if (recs.length < 3 && !seen.has(id) && byId[id] && !Hidden.has(id)) { seen.add(id); recs.push({ p: byId[id], why: it.why }); } }));
    if (!recs.length) ['exhale', 'ground', 'dump'].forEach(id => { if (!Hidden.has(id)) recs.push({ p: byId[id], why: 'чтобы навык был под рукой' }); });
    const C = 2 * Math.PI * 80;
    const lvl = R.level;
    const delta = prev ? R.value - prev.v : null;
    const histTxt = prev ? `В прошлый раз, ${fmtDate(prev.t)}: <b>${prev.v}</b>, сейчас <b>${R.value}</b>. ${delta === 0 ? 'Без изменений.' : (T.good ? delta > 0 : delta < 0) ? 'Стало легче.' : 'Стало тяжелее — это важно заметить.'}` : '';
    const s = screen(host, `
      <p class="q-period"><span>Результат</span><span>${esc({ 'две недели': 'за последние две недели', 'месяц': 'за последний месяц', 'в целом': 'в целом' }[T.horizon] || '')}</span></p>
      <div class="res-ring" role="img" aria-label="${R.big} ${esc(R.unit)}">
        <svg viewBox="0 0 200 200"><circle class="bg" cx="100" cy="100" r="80"/><circle class="fg" cx="100" cy="100" r="80" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/></svg>
        <div class="res-num"><b>${R.big}</b><span>${esc(R.unit)}</span></div>
      </div>
      <h2 class="sh-h res-title" data-focus>${esc(lvl.title)}</h2>
      <p class="sh-lead">${esc(lvl.text)}</p>
      ${R.parts && R.parts.length > 1 ? `<div class="res-parts">${R.parts.map(p => `<div class="res-part" style="--v:${p.value}"><span>${esc(p.label)}</span><b>${p.value}</b><i></i></div>`).join('')}</div>` : ''}
      ${histTxt ? `<p class="res-hist">${histTxt}</p>` : ''}
      ${lvl.care ? `<div class="care"><h3>Что стоит сделать</h3><p>${esc(lvl.care)}</p><button class="btn btn-primary btn-wide" type="button" data-help>Где получить помощь</button></div>` : ''}
      <section class="thist" data-thist></section>
      <h3 class="rec-h">${bad.length ? 'Что может помочь в моменте' : 'Пригодятся про запас'}</h3>
      ${recListHTML(recs)}
      <p class="sh-note" data-res-unsaved hidden>Этот результат не сохранён в историю.</p><p class="res-source">${esc(T.source)} Это не диагноз, а срез того, как проходят дни.<span data-res-kept hidden> Результат сохранён только на этом устройстве.</span></p>
      <div class="sh-actions">
        <button class="btn btn-ghost btn-wide" type="button" data-again>Пройти заново</button>
        <button class="link-btn" type="button" data-tests>Другие тесты</button>
        <button class="link-btn res-del" type="button" data-res-del hidden>Удалить этот результат</button>
      </div>`);
    bindResultHistory(s, key, saved);
    requestAnimationFrame(() => requestAnimationFrame(() => $('.fg', s).setAttribute('stroke-dashoffset', (C * (1 - clamp01(R.ring))).toFixed(1))));
    if (Snd.on) AudioKit.chime(523.25, { gain: .07 });
    const back = () => openSheet(T.title, h => testResultStatic(h, key, vals, ctx, R, prev, recs, bad.length, saved), { progress: true, url: `/t/${T.slug}/` });
    rememberSheet(back);
    $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec, { back, backLabel: 'Вернуться к результату' })));
    const h = $('[data-help]', s); if (h) h.addEventListener('click', () => closeSheet(goHelp));
    $('[data-again]', s).addEventListener('click', () => openTest(key));
    $('[data-tests]', s).addEventListener('click', () => closeSheet(goTests));
  }

  function testResultStatic(host, key, vals, ctx, R, prev, recs, hasBad, saved) {
    const T = TESTS[key], lvl = R.level, C = 2 * Math.PI * 80;
    const s = screen(host, `
      <div class="res-ring" role="img" aria-label="${R.big} ${esc(R.unit)}">
        <svg viewBox="0 0 200 200"><circle class="bg" cx="100" cy="100" r="80"/><circle class="fg" cx="100" cy="100" r="80" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - clamp01(R.ring))).toFixed(1)}"/></svg>
        <div class="res-num"><b>${R.big}</b><span>${esc(R.unit)}</span></div>
      </div>
      <h2 class="sh-h res-title" data-focus>${esc(lvl.title)}</h2>
      <p class="sh-lead">${esc(lvl.text)}</p>
      ${lvl.care ? `<div class="care"><h3>Что стоит сделать</h3><p>${esc(lvl.care)}</p><button class="btn btn-primary btn-wide" type="button" data-help>Где получить помощь</button></div>` : ''}
      <section class="thist" data-thist></section>
      <h3 class="rec-h">${hasBad ? 'Что может помочь в моменте' : 'Пригодятся про запас'}</h3>
      ${recListHTML(recs)}
      <div class="sh-actions"><button class="btn btn-ghost btn-wide" type="button" data-again>Пройти заново</button><button class="link-btn res-del" type="button" data-res-del hidden>Удалить этот результат</button></div>`);
    bindResultHistory(s, key, saved);
    const back = () => openSheet(T.title, h => testResultStatic(h, key, vals, ctx, R, prev, recs, hasBad, saved), { progress: true, url: `/t/${T.slug}/` });
    rememberSheet(back);
    $$('[data-rec]', s).forEach(b => b.addEventListener('click', () => openPractice(b.dataset.rec, { back, backLabel: 'Вернуться к результату' })));
    const h = $('[data-help]', s); if (h) h.addEventListener('click', () => closeSheet(goHelp));
    $('[data-again]', s).addEventListener('click', () => openTest(key));
  }

  function openSOS() { openSheet(SOS.title, host => renderSOS(host), {}); }
  function renderSOS(host) {
    const s = screen(host, `
      <h2 class="sh-h" data-focus>${esc(SOS.title)}</h2>
      <p class="sh-lead">${esc(SOS.lead)}</p>
      <ol class="sos-steps">
        ${SOS.steps.map((st, i) => `<li style="--k:${i}">
          <span class="sos-n" aria-hidden="true">${i + 1}</span>
          <div><h3>${esc(st.t)}</h3><p>${esc(st.d)}</p>
          <button class="btn ${i ? 'btn-ghost' : 'btn-primary'}" type="button" data-step="${i}">${esc(st.b)}</button></div>
        </li>`).join('')}
      </ol>
      ${jget('vdoh-plan-hard', null) ? '<button class="btn btn-ink btn-wide" type="button" data-myplan style="margin-top:14px">Открыть мой план на трудные дни</button>' : ''}
      <p class="sos-note">${esc(SOS.note)}</p>
      <p class="quiz-phrase">${esc(SOS.outro)}</p>`);
    const mp = $('[data-myplan]', s); if (mp) mp.addEventListener('click', () => openPractice('plan', { back: openSOS, backLabel: 'Вернуться к «Если накрыло»' }));
    $$('[data-step]', s).forEach(b => b.addEventListener('click', () => {
      const st = SOS.steps[+b.dataset.step];
      if (st.help) closeSheet(goHelp);
      else openPractice(st.p, { back: openSOS, backLabel: 'Вернуться к «Если накрыло»' });
    }));
  }

  $('#shareBtn').addEventListener('click', () => shareLink(siteBase(), 'Здесь можно остановиться и подышать. Подумалось о тебе.'));
  let deferredPrompt = null;
  let installPending = false;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });
  addEventListener('appinstalled', () => { deferredPrompt = null; toast('«Вдох» установлен. Его можно открыть с главного экрана.'); });
  async function installApp() {
    if (installPending) return;
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { toast('«Вдох» уже открыт как приложение.'); return; }
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      installPending = true;
      try { await prompt.prompt(); await prompt.userChoice; return; }
      catch (e) {}
      finally { installPending = false; }
    }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    toast(ios ? 'В Safari нажми «Поделиться», затем «На экран „Домой“».' : 'Открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран».');
  }
  $$('.js-install').forEach(b => b.addEventListener('click', installApp));
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    if (document.readyState === 'complete') register();
    else addEventListener('load', register, { once: true });
  }

  const MINE_BLOCKS = [
    { key: 'voice', pid: 'voice', t: 'Фразы поддержки', n: () => jget('vdoh-voice', []).length },
    { key: 'ifthen_', pid: 'ifthen', t: 'Планы «если — то»', n: () => jget('vdoh-ifthen', []).length },
    { key: 'letter', pid: 'letter', t: 'Письма', n: () => jget('vdoh-letters', []).length },
    { key: 'bodymap', pid: 'scan', t: 'Карты тела', n: () => jget('vdoh-bodymaps', []).length },
    { key: 'values', pid: 'values', t: 'Компас ценностей', n: () => jget('vdoh-values', []).filter(x => x.step).length },
    { key: 'dump_', pid: 'dump', t: 'Выгрузки мыслей', n: () => jget('vdoh-dumps', []).length },
    { key: 'order_', pid: 'order', t: 'Списки дел', n: () => jget('vdoh-orders', []).length },
    { key: 'thoughts', pid: 'thought', t: 'Разборы мыслей', n: () => jget('vdoh-thoughts', []).length },
    { key: 'support_', pid: 'support', t: 'Карта опоры', n: () => (jget('vdoh-support', null) ? 1 : 0) },
    { key: 'timeout_', pid: 'timeout', t: 'План тайм-аута', n: () => (jget('vdoh-timeout', null) ? 1 : 0) },
    { key: 'draw_', pid: 'draw', t: 'Рисунки', n: () => jget('vdoh-drawings', []).length },
    { key: 'wave', pid: 'wave', t: 'Отложенные покупки и фонд', n: () => jget('vdoh-deferred', []).length + (jget('vdoh-fund', 0) ? 1 : 0) }
  ];
  
  const vdohKeys = () => { const k = []; try { for (let i = 0; i < localStorage.length; i++) { const x = localStorage.key(i); if (x && x.startsWith('vdoh-')) k.push(x); } } catch (e) {} return k; };

  function sparkHTML(list, good) {
    const W = 260, H = 64, pad = 8;
    const vs = list.map(x => x.v), max = Math.max(...vs), min = Math.min(...vs);
    const span = max - min || 1;
    const pts = list.map((x, i) => [pad + (list.length === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (list.length - 1)), H - pad - (x.v - min) / span * (H - 2 * pad)]);
    return `<svg class="spark${good ? ' good' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <path class="sp-line" d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}"/>
      ${pts.map((p, i) => `<circle class="sp-dot${i === pts.length - 1 ? ' last' : ''}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.2}"/>`).join('')}</svg>`;
  }

  function showHome() {
    mineOpen = false;
    root.classList.remove('mine-open');
    minePage.hidden = true;
    $('#main').hidden = false;
    $('#main').inert = false;
    $$('[data-mine]').forEach(b => b.removeAttribute('aria-current'));
    const skip = $('.skip'); if (skip) skip.setAttribute('href', '#main');
  }
  function openMine(fromHistory = false) {
    if (!fromHistory && diaryEditor?.dirty) { diaryAskLeave(() => openMine()); return; }
    if (!fromHistory) diaryEditor = null;
    const was = mineOpen;
    if (ui.sheetOpen) {
      closeSheet(null, true);
      const i = layers.findIndex(l => l.name === 'sheet');
      if (i >= 0) layers.splice(i, 1);
    }
    if (!fromHistory) { mineSnapshot(); minePath = '/moe/'; if (location.pathname !== minePath) history.pushState({ vdoh: 'mine', moeId: ++mineSequence }, '', minePath); }
    else minePath = readRoute()?.url || '/moe/';
    if (!history.state?.moeId) history.replaceState({ ...(history.state || {}), vdoh: 'mine', moeId: ++mineSequence }, '', minePath);
    showMine();
    syncPageMeta();
    if (!was && !fromHistory) window.scrollTo({ top: 0, behavior: 'instant' });
    const h = $('[data-focus]', minePage);
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
  function stripEveningLet() {
    try {
      const list = jraw('vdoh-evenings', null);
      if (!Array.isArray(list) || !list.some(x => isObj(x) && 'let' in x)) return;
      const raw = JSON.stringify(list.map(x => { if (!isObj(x) || !('let' in x)) return x; const { let: _, ...rest } = x; return rest; }));
      localStorage.setItem('vdoh-evenings', raw);
    } catch (e) {}
  }
  function showMine() {
    stripEveningLet();
    mineOpen = true;
    root.classList.add('mine-open');
    $('#main').hidden = true;
    $('#main').inert = true;
    minePage.hidden = false;
    minePage.inert = false;
    heroPlayer.pauseSound();
    $$('[data-mine]').forEach(b => b.setAttribute('aria-current', 'page'));
    const skip = $('.skip'); if (skip) skip.setAttribute('href', '#minePage');
    renderMine(minePage);
  }
  let minePath = '/moe/';
  const mineViews = new Map();
  let mineSequence = +history.state?.moeId || 0;
  function paperHTML(text, ps) {
    const lines = t => String(t || '').split('\n').map(x => `<p>${x.split(/\s+/).filter(Boolean).map(w => `<span>${esc(w)}</span>`).join(' ') || '&nbsp;'}</p>`).join('');
    return lines(text) + (ps ? `<div class="lp-ps">${lines('P. S. ' + ps)}</div>` : '');
  }
  function burnPaper(paper) {
    const words = $$('span', paper);
    paper.classList.add('burning');
    words.forEach((w, i) => {
      const dx = (Math.random() - .5) * 60, dy = -40 - Math.random() * 90, r = (Math.random() - .5) * 50;
      w.animate([
        { opacity: 1, transform: 'none', filter: 'blur(0)', color: 'inherit' },
        { opacity: .9, color: '#E08A3C', offset: .25 },
        { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${r}deg) scale(.6)`, filter: 'blur(6px)' }
      ], { duration: 1400 + Math.random() * 700, delay: Math.min(2200, i * 28) + Math.random() * 200, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'forwards' });
    });
    vib(30);
    return Math.min(2200, words.length * 28) + 2300;
  }
  const mineDate = t => Number.isFinite(+t) && +t > 0 ? new Date(+t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Дата не сохранена';
  const mineText = t => `<p class="mine-text">${esc(t || '')}</p>`;
  const mineButton = (attr, text, primary = false) => `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'} btn-wide" ${attr}>${text}</button>`;
  const MINE_GLYPH = {
    diary: '<path d="M12 9h15v38H12a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5zM27 9h17a5 5 0 0 1 5 5v28a5 5 0 0 1-5 5H27M34 19h8M34 27h8M34 35h5"/><circle class="dot" cx="16" cy="20" r="2.6"/>',
    favorites: '<path d="M4.667 22.167a12.833 12.833 0 0 1 22.379-8.577 1.307 1.307 0 0 0 1.908 0A12.81 12.81 0 0 1 51.333 22.167c0 5.343-3.5 9.333-7 12.833L31.52 47.397a4.667 4.667 0 0 1-7 .044L11.667 35c-3.5-3.5-7-7.467-7-12.833"/><circle class="dot" cx="28" cy="21" r="2.6"/>',
    history: '<path d="M10 19a20 20 0 1 1-1 17M6 9v13h13M28 15v13l9 6"/><circle class="dot" cx="28" cy="28" r="2.6"/>',
    saved: '<path d="M8 18h40v29H8zM5 9h46v9H5zM22 29h12"/><circle class="dot" cx="28" cy="13.5" r="2.6"/>',
    notes: '<path d="M31 9H12v38h32V28M21 34l2-9L41 7l8 8-18 18zM37 11l8 8"/><circle class="dot" cx="21" cy="41" r="2.6"/>',
    data: '<path d="M8 14h40M8 28h40M8 42h40"/><circle cx="18" cy="14" r="4" class="mine-knob"/><circle cx="38" cy="28" r="4" class="mine-knob"/><circle cx="24" cy="42" r="4" class="mine-knob"/><circle class="dot" cx="38" cy="28" r="2.6"/>'
  };
  const mineLink = (url, title, sub = '', pid = 'support', count = '') => `<a class="mine-nav" href="${url}" data-focus-key="${url}" data-moe="${url}"><span class="mine-icon" aria-hidden="true">${glyphSVG(MINE_GLYPH[pid] || GLYPH[pid] || GLYPH.support)}</span><span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${count !== '' ? `<i>${esc(count)}</i>` : ''}${ICON.next}</a>`;
  const mineKey = { future_: 'vdoh-future', plan_: 'vdoh-plan-hard', dump_: 'vdoh-dumps', order_: 'vdoh-orders', draw_: 'vdoh-drawings', thoughts: 'vdoh-thoughts', support_: 'vdoh-support', timeout_: 'vdoh-timeout', voice: 'vdoh-voice', ifthen_: 'vdoh-ifthen', letter: 'vdoh-letters', bodymap: 'vdoh-bodymaps', values: 'vdoh-values', wave: 'vdoh-deferred', evening_: 'vdoh-evenings' };
  const mineGroups = { signs: 'Мои ранние сигналы', self: 'Что помогает самостоятельно', people: 'Кому позвонить или написать', pros: 'Специалисты и службы', safe: 'Как сделать обстановку безопаснее', why: 'Ради чего держаться' };
  const supportGroups = { people: 'Люди', places: 'Места', acts: 'Занятия', things: 'Вещи' };
  const mineCount = b => {
    const key = mineKey[b.key];
    if (['vdoh-plan-hard','vdoh-support','vdoh-timeout'].includes(key)) return +(jraw(key, null) !== null);
    if (key) return rawList(key).filter(x => b.key !== 'wave' || !validRecord(key,x) || +x.sum > 0).length;
    return safe(b.n, 0);
  };
  function mineSave(k, v) {
    const raw = JSON.stringify(v);
    try { localStorage.setItem(k, raw); if (localStorage.getItem(k) !== raw) throw Error(); return true; }
    catch (e) { toast('Не удалось сохранить. Текущий ввод оставлен — освободи место на устройстве и попробуй ещё раз.'); return false; }
  }
  function mineTransaction(items) {
    const before = Object.fromEntries(Object.keys(items).map(k => [k, store.get(k)]));
    try {
      for (const [k, v] of Object.entries(items)) { localStorage.setItem(k, v); if (localStorage.getItem(k) !== v) throw Error(); }
      return true;
    } catch (e) {
      for (const [k, v] of Object.entries(before)) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (ignore) {} }
      toast('Не удалось записать данные. Прежние данные оставлены.'); return false;
    }
  }
  function mineSnapshot() {
    if (!mineOpen) return;
    const id = history.state?.moeId;
    if (id) mineViews.set(id, { y: window.scrollY || 0, focus: document.activeElement?.getAttribute('data-focus-key'), open: $$('details[open]', minePage).map(x => x.dataset.history), diaryLimit: $('[data-diary-history]', minePage)?.dataset.limit || 10 });
  }
  function mineGo(path, replace = false) {
    if (diaryEditor?.dirty) { diaryAskLeave(() => mineGo(path, replace)); return; }
    diaryEditor = null;
    mineSnapshot();
    const state = { vdoh: 'mine', moeId: ++mineSequence, moeParent: minePath, moePosition: (+history.state?.moePosition || 0) + (replace ? 0 : 1) };
    history[replace ? 'replaceState' : 'pushState'](state, '', path);
    minePath = path; showMine(); syncPageMeta();
    window.scrollTo({ top: 0, behavior: 'instant' });
    const h = $('[data-focus]', minePage); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function sheetToMine(path) {
    const i = layers.map(l => l.name).lastIndexOf('sheet');
    if (i >= 0) layers.splice(i, 1);
    closeSheet(() => mineGo(path), true);
  }
  function mineBack(path) {
    if (diaryEditor?.dirty) { diaryAskLeave(() => mineBack(path)); return; }
    diaryEditor = null;
    if (history.state?.moeParent === path) history.back();
    else mineGo(path);
  }
  function mineLaunch(pid) {
    mineSnapshot();
    const path = minePath;
    openPractice(pid, { back: () => { closeSheet(); minePath = path; renderMine(minePage); }, backLabel: 'Вернуться в «Моё»' });
  }
  async function mineDelete(k, index, confirmDelete = false, after) {
    if (confirmDelete && !await askConfirm('Удалить эту запись?', 'Удалить')) return;
    const list = rawList(k), item = list[index]; if (item === undefined) return;
    let restored = false; list.splice(index, 1);
    if (!mineSave(k, list)) return;
    if (after) after(); else renderMine(minePage);
    toast('Запись удалена.', { label: 'Отменить', run: () => { if (restored) return; const current = rawList(k); current.splice(Math.min(index, current.length), 0, item); if (mineSave(k, current)) { restored = true; renderMine(minePage); } } });
  }
  async function mineDeleteMaterial(key, ask = 'Удалить этот повреждённый материал?') {
    if (!await askConfirm(ask, 'Удалить')) return;
    try {
      const raw = localStorage.getItem(key); if (raw === null) return;
      localStorage.removeItem(key); if (localStorage.getItem(key) !== null) throw Error();
      renderMine(minePage);
      let restored = false;
      toast('Материал удалён.', {label:'Отменить',run:()=>{
        if (restored) return;
        try { if (localStorage.getItem(key) !== null) { toast('Новый материал уже сохранён. Отмена не заменит его.'); return; } }
        catch (error) { toast('Не удалось прочитать данные. Попробуй ещё раз.'); return; }
        if (mineTransaction({[key]:raw})) { restored = true; renderMine(minePage); }
      }});
    } catch (error) { toast('Не удалось удалить материал. Попробуй ещё раз.'); }
  }
  function renderMine(host) {
    const parts = minePath.replace(/^\/moe\//, '').split('/').filter(Boolean);
    const page = parts[0] || '', group = parts[1], ref = parts[2], mode = parts[3];
    const view = mineViews.get(history.state?.moeId) || {};
    let title = 'Моё', lead = '', html = '', back = page ? '/moe/' : '';
    const actions = [];
    const bind = (selector, fn) => actions.push([selector, fn]);
    const empty = (t, d, attr, action) => `<div class="mine-empty"><h2>${t}</h2><p class="sh-lead">${d}</p>${mineButton(attr, action, true)}</div>`;
    const dated = x => `<p class="saved-date">${mineDate(x?.t)}</p>`;
    const add = (pid, text) => mineButton(`data-launch="${pid}"`, text, true);
    if (!page) {
      html = `<p class="mine-private"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></svg>Хранится только на этом устройстве</p><nav aria-label="Личные разделы">` +
        mineLink('/moe/diary/', 'Дневник настроения', 'Записи о твоём состоянии', 'diary') +
        mineLink('/moe/history/', 'История', 'Результаты тестов', 'history') +
        mineLink('/moe/saved/', 'Сохранённое', 'Письма, планы и находки из практик', 'saved') +
        mineLink('/moe/notes/', 'Заметки', 'Твои личные записи', 'notes') +
        mineLink('/#practices', 'Избранное', 'Перейти к практикам на главной', 'favorites') +
        mineLink('/moe/data/', 'Управление данными', 'Перенос и удаление данных', 'data') + '</nav>';
    } else if (page === 'diary') {
      title = group === 'history' ? 'Все записи' : group === 'new' ? 'Новая запись' : ref === 'edit' ? (Diary.all()[group] ? 'Редактирование записи' : 'Новая запись') : diaryValidDate(group) ? `${diaryLabel(group)}, ${diaryWeekday(group)}` : group ? 'Запись' : 'Дневник';
      back = group ? '/moe/diary/' : '/moe/';
      html = `<div data-diary${!group ? ' class="diary-home"' : ''}>${safe(() => diaryHTML(group, ref, view), BROKEN)}</div>`;
    } else if (page === 'history') {
      title = 'История';
      const all = Results.all(), keys = Object.keys(all).filter(k => all[k].length && (Object.hasOwn(TESTS, k) || k === 'needs')).sort((a, b) => Math.max(...all[b].map(x => x.t)) - Math.max(...all[a].map(x => x.t)));
      const testTitle = k => TESTS[k]?.title || 'Чекап потребностей';
      const interpretation = (k, x) => TESTS[k] ? levelBy(TESTS[k].levels, x.v) : { title: `${x.v} из 12 в порядке`, text: 'Сохранён итоговый балл чекапа потребностей.' };
      const result = (k, x) => { const level = interpretation(k, x); return `<p class="sh-note">${esc(TESTS[k]?.horizon || 'На момент прохождения')}</p>${dated(x)}<p class="mine-score">${esc(x.v)} <span>балл</span></p><h2>${esc(level.title)}</h2>${mineText(level.text)}${level.care ? mineText(level.care) : ''}`; };
      if (group && Object.hasOwn(all, group) && (Object.hasOwn(TESTS, group) || group === 'needs') && all[group]?.length) {
        title = testTitle(group); back = '/moe/history/';
        const list = all[group];
        if (ref === 'compare' && list.length > 1) {
          title = 'Сравнение'; lead = testTitle(group);
          html = `<p class="sh-note">Сравниваются результаты одного теста. Дата и балл сохранены; расшифровка восстановлена по текущему тексту теста.</p><div class="mine-compare">${[0, 1].map((n) => `<label>${n ? 'Позже' : 'Раньше'}<select class="field" data-compare="${n}">${list.map((x, i) => `<option value="${i}" ${i === list.length - 2 + n ? 'selected' : ''}>${mineDate(x.t)} · ${x.v}</option>`).join('')}</select></label>`).join('')}</div><div data-comparison></div>`;
          bind('[data-compare]', () => {
            const selects = $$('[data-compare]', host), a = +selects[0].value, b = +selects[1].value;
            selects.forEach((s, i) => $$('option', s).forEach(o => { o.disabled = +o.value === +(selects[1 - i].value); }));
            if (a === b) { $('[data-comparison]', host).textContent = 'Выбери разные результаты.'; return; }
            const [early, late] = [list[a], list[b]].sort((x, y) => x.t - y.t), diff = late.v - early.v;
            $('[data-comparison]', host).innerHTML = `<div class="mine-compare"><section>${result(group, early)}</section><section>${result(group, late)}</section></div><p class="mine-delta">${diff ? `Балл ${diff > 0 ? 'вырос' : 'снизился'} на ${Math.abs(diff)}` : 'Балл не изменился'}</p><p class="sh-note">Это изменение результатов теста. Оно само по себе не говорит об улучшении или ухудшении здоровья.</p>`;
          });
        } else {
          const x = list.find((x, i) => mineRecordRef(x, i) === ref);
          html = x ? result(group, x) + '<p class="sh-note">Расшифровка восстановлена по текущему тексту теста. Ответы на вопросы не сохранены.</p>' + (TESTS[group] ? mineButton(`data-retest="${group}"`, 'Пройти ещё раз', true) : add('needs', 'Пройти ещё раз')) : empty('Результат не найден', 'Возможно, он был удалён.', 'data-history-home', 'В историю');
          bind('[data-retest]', b => { mineSnapshot(); openTest(b.dataset.retest); });
        }
      } else if (keys.length) {
        html = keys.map(k => { const list = all[k].map((x, i) => ({ x, i })).sort((a, b) => b.x.t - a.x.t); return `<section class="mine-history-group"><h2>${esc(testTitle(k))}</h2>${list.slice(0, 3).map(({x, i}) => mineLink(`/moe/history/${k}/${mineRecordRef(x, i)}/`, interpretation(k, x).title, `${mineDate(x.t)} · ${x.v} балл`, 'needs')).join('')}${list.length > 3 ? `<details data-history="${k}" ${view.open?.includes(k) ? 'open' : ''}><summary>Все результаты (${list.length})</summary>${list.slice(3).map(({x, i}) => mineLink(`/moe/history/${k}/${mineRecordRef(x, i)}/`, interpretation(k, x).title, `${mineDate(x.t)} · ${x.v} балл`, 'needs')).join('')}</details>` : ''}${list.length > 1 ? mineLink(`/moe/history/${k}/compare/`, 'Сравнить результаты', '', 'needs') : ''}</section>`; }).join('');
      } else html = empty('Пока нет результатов', 'Здесь появятся результаты пройденных тестов.', 'data-tests-home', 'Перейти к тестам');
    } else if (page === 'saved') {
      title = 'Сохранённое';
      const block = MINE_BLOCKS.find(b => b.key === group);
      if (!group) {
        const blocks = MINE_BLOCKS.filter(b => mineCount(b) > 0 || (b.key === 'wave' && jget('vdoh-fund', 0)));
        html = blocks.map(b => mineLink(`/moe/saved/${b.key}/`, b.key === 'letter' ? 'Сохранённые письма' : b.key === 'plan_' ? 'План на трудные дни' : b.t, '', b.pid, mineCount(b))).join('');
        if (jget('vdoh-deferred', []).some(x => !+x.sum)) html += mineLink('/moe/saved/tasks/', 'Отложенные дела', '', 'one', jget('vdoh-deferred', []).filter(x => !+x.sum).length);
        if (!html) html = empty('Пока нет сохранённого', 'Материалы из практик будут ждать тебя здесь.', 'data-go-practices', 'К практикам');
      } else if (block || group === 'tasks') {
        const b = block ? { ...block, pid: block.pid } : { key: 'tasks', pid: 'wave', t: 'Отложенные дела' }, key = mineKey[group] || 'vdoh-deferred';
        title = group === 'letter' ? 'Сохранённые письма' : group === 'plan_' ? 'План на трудные дни' : b.t;
        back = '/moe/saved/';
        if (group === 'timeout_') {
          const material = jraw(key, null);
          if (material !== null && !validRecord(key, material)) {
            html = BROKEN + mineButton('data-delete-material', 'Удалить повреждённый материал');
            bind('[data-delete-material]', () => mineDeleteMaterial(key));
          } else if (material) {
            lead = `Сохранено ${mineDate(material.t)}`;
            html = timeoutPlanHTML(material) + add(b.pid, 'Составить заново') + mineButton('data-delete-plan', 'Удалить план');
            bind('[data-delete-plan]', () => mineDeleteMaterial(key, 'Удалить этот план?'));
          } else html = empty('Пока нет плана', 'Составь его в практике «Тайм-аут».', `data-launch="${b.pid}"`, 'Открыть практику');
        } else if (['plan_', 'support_'].includes(group)) {
          const material = jraw(key, null), draft = jget('vdoh-drafts', {})[group];
          if (material !== null && !validRecord(key, material)) {
            html = BROKEN + mineButton('data-delete-material', 'Удалить повреждённый материал');
            bind('[data-delete-material]', () => mineDeleteMaterial(key));
          } else if (ref === 'edit') {
            title = group === 'support_' ? 'Изменить карту' : 'Изменить план'; back = `/moe/saved/${group}/`;
            html = draft && !validDraft(group, draft) ? BROKEN + mineButton(`data-discard-draft="${group}"`, 'Удалить повреждённый черновик') : mineEditor(group, key, material || {}, draft, actions);
          } else if (material) {
            lead = `Сохранено ${mineDate(material.t)}`;
            if (group === 'plan_') html = planHTML(material).replace(/<div class="plan-part"><h3>Если совсем тяжело[\s\S]*?<\/div>/, '') + mineButton('data-share-plan', 'Поделиться планом');
            else html = Object.entries(supportGroups).map(([k, t]) => material[k]?.filter(Boolean).length ? `<section class="mine-part"><h2>${t}</h2><ul>${material[k].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : '').join('');
            html += mineLink(`/moe/saved/${group}/edit/`, group === 'support_' ? 'Изменить карту' : 'Изменить план', '', b.pid);
            if (draft) html += mineDraftBanner(group, `/moe/saved/${group}/edit/`);
            bind('[data-share-plan]', () => sharePlan(material));
          } else html = empty('Пока нет записи', 'Создай материал в практике.', `data-launch="${b.pid}"`, 'Открыть практику');
        } else {
          const list = rawList(key), entries = list.map((x, i) => ({x, i})).filter(({x}) => !validRecord(key,x) || (group === 'wave' ? +x.sum > 0 : group === 'tasks' ? !+x.sum : true));
          entries.sort((a, c) => ['future_', 'wave', 'tasks'].includes(group) ? ((+(a.x?.at || a.x?.until) > Date.now()) - (+(c.x?.at || c.x?.until) > Date.now()) || +(a.x?.at || a.x?.until) - +(c.x?.at || c.x?.until)) : +(c.x?.t || 0) - +(a.x?.t || 0));
          const selected = entries.find(({x, i}) => mineRecordRef(x, i) === ref);
          if (ref) {
            back = `/moe/saved/${group}/`;
            if (!selected) html = '<p class="sh-lead">Запись не найдена.</p>';
            else {
              const {x, i} = selected; lead = isObj(x) ? mineDate(x.t) : '';
              if (!validRecord(key, x)) html = BROKEN + mineButton(`data-delete="${i}"`, 'Удалить повреждённую запись');
              else if (group === 'future_') {
                title = x.at <= Date.now() ? 'Письмо себе' : 'Запечатанное письмо';
                html = `<p class="sh-lead">Открытие ${mineDate(x.at)}</p>${x.at <= Date.now() ? mineText(x.text) + mineButton(`data-delete="${i}"`, 'Удалить письмо') : '<p class="sh-note">До даты открытия текст письма скрыт.</p>'}`;
              } else if (group === 'dump_') {
                title = 'Выгрузка мыслей';
                const rows = x.items || [], legacy = rows.some(v => v.q), fi = rows.find(v => v.first);
                if (legacy) html = DUMP.q.map(([q, name, sub]) => rows.some(v => v.q === q) ? `<section class="mine-part"><h2>${name} <small>${sub}</small></h2><ol class="ts-list">${rows.filter(v => v.q === q).map(v => dumpItem(v)).join('')}</ol></section>` : '').join('');
                else html = (fi ? `<div class="tr-card tr-now dm-first"><h3>Начни с этого · ${esc(dumpLabel(DUMP.w, fi.w).toLowerCase())}</h3><p>${esc(fi.s || fi.t)}</p>${fi.s ? `<small>Из мысли: «${esc(fi.t)}»</small>` : ''}</div>` : '') + DUMP.k.map(([k, name]) => { const list = rows.filter(v => v.k === k); return list.length ? dumpPlate(k, name, list) : ''; }).join('');
                html += (+x.o ? `<p class="sh-note">Отпущено (не сохранено): ${+x.o}.</p>` : '') + mineButton(`data-delete="${i}"`, 'Удалить');
              } else if (group === 'order_') {
                title = 'Список дел';
                const rows = x.items.map(tsFromRecord);
                html = `<h2 class="mini-h">Порядок действий</h2>${tsCards(rows.filter(r => !r.later))}${rows.some(r => r.later) ? `<h2 class="mini-h">Можно отложить</h2>${tsCards(rows.filter(r => r.later))}` : ''}<h2 class="mini-h">Матрица дел</h2>${tsMatrix(rows)}` + mineButton(`data-delete="${i}"`, 'Удалить');
              } else if (group === 'draw_') html = (typeof x.n === 'string' && x.n ? `<h2>${esc(x.n)}</h2>` : '') + mineDrawing(x) + `<a class="btn btn-primary btn-wide" href="${mineImage(x.img)}" download="vdoh-drawing-${+x.t || 0}.jpg">Сохранить на устройство</a>` + mineButton(`data-delete="${i}"`, 'Удалить рисунок');
              else if (group === 'letter') {
                title = x.to || 'Письмо';
                html = `<div class="paper lp paper-mine" data-paper><div class="lp-ruled lp-body">${paperHTML(x.text, x.line)}</div></div>` + mineButton(`data-burn="${i}"`, 'Сжечь', true) + mineButton(`data-delete="${i}"`, 'Удалить письмо');
              }
              else if (group === 'thoughts') html = [['sit','Ситуация'],['th','Мысль'],['feel','Чувство'],['before','Сила чувства до'],['after','Сила чувства после'],['belief','Вера в мысль до'],['dist','Шаблоны мышления'],['pro','Факты за'],['con','Факты против'],['bal','Взвешенный взгляд'],['belief2','Вера в мысль после']].map(([k,t]) => x[k] !== undefined && x[k] !== '' && !(Array.isArray(x[k]) && !x[k].length) ? `<section class="mine-part"><h2>${t}</h2>${mineText(Array.isArray(x[k]) ? x[k].join('\n') : x[k])}</section>` : '').join('') + mineButton(`data-delete="${i}"`, 'Удалить');
              else if (group === 'bodymap') html = `<div class="mine-bodymaps">${[false,true].map(back => figureSVG({back,zones:Object.keys(x.m || {})}).replace(/class="zone"/g, 'class="zone marked"').replace(/ role="button" tabindex="0" aria-label="[^"]*"/g,'')).join('')}</div>` + Object.entries(x.m || {}).map(([z,t]) => mineText(`${ZONES[z]?.n || z} — ${[].concat(t).join(', ')}`)).join('') + mineButton(`data-delete="${i}"`, 'Удалить');
              else if (group === 'values') html = `<h2>${esc(x.focus || x.sphere || 'Без фокуса')}</h2>${x.focus && x.sphere ? `<p class="saved-date">${esc(x.sphere)}</p>` : ''}${mineText(x.step || 'Шаг не указан')}${mineRadar(x)}` + mineButton(`data-delete="${i}"`, 'Удалить');
              else html = mineText(JSON.stringify(x));
              bind('[data-delete]', () => mineDelete(key, i, true, () => mineBack(back)));
              bind('[data-burn]', () => {
                const paper = $('[data-paper]', host); if (!paper) return;
                $$('[data-burn], [data-delete]', host).forEach(b => { b.hidden = true; });
                setTimeout(() => {
                  const list = rawList(key); if (!isObj(list[i]) || list[i].t !== x.t) return;
                  mineDelete(key, i, false, () => mineBack(back));
                }, burnPaper(paper));
              });
            }
          } else {
            if (group === 'future_') lead = 'Твои письма себе. До даты открытия текст письма скрыт.';
            if (group === 'wave') html += `<p class="mine-score">${jget('vdoh-fund', 0).toLocaleString('ru-RU')} ₽</p><p class="sh-note">Сумма покупок, от которых ты отказалась</p>`;
            if (group === 'draw_') html += `<div class="mine-gallery">${entries.map(({x,i}) => `<a href="/moe/saved/${group}/${mineRecordRef(x,i)}/" data-moe="/moe/saved/${group}/${mineRecordRef(x,i)}/">${validRecord(key,x) ? mineDrawing(x) : BROKEN}<small>${validRecord(key,x) && x.n ? esc(x.n) + ' · ' : ''}${mineDate(x?.t)}</small></a>`).join('')}</div>`;
            else if (['voice','ifthen_','wave','tasks','evening_'].includes(group)) {
              html += `<div data-good-list>${entries.map(({x,i}) => {
                if (['vdoh-voice','vdoh-ifthen'].includes(key) ? typeof x !== 'string' : !validRecord(key,x)) return `<section class="mine-part">${BROKEN}${mineButton(`data-remove="${i}"`, 'Удалить повреждённую запись')}</section>`;
                if (group === 'voice' || group === 'ifthen_') return `<section class="mine-part">${mineText(x)}<button class="link-btn" data-copy-phrase="${i}">Скопировать</button> <button class="link-btn" data-remove="${i}">Удалить</button></section>`;
                if (group === 'evening_') return `<section class="mine-part"><p class="saved-date">${mineDate(x?.t)}${x.day ? ' · ' + esc(x.day) : ''}</p>${(x.done || []).map(mineText).join('')}${x.tomorrow ? `<h2>Завтра</h2>${mineText(x.tomorrow)}` : ''}${x.morning ? `<h2>Утром</h2>${mineText(x.morning)}` : ''}${x.kind ? `<h2>Доброе слово себе</h2>${mineText(x.kind)}` : ''}<button class="link-btn" data-remove="${i}">Удалить запись</button></section>`;
                return `<section class="mine-part"><h2>${esc(x.what || 'Отложенное дело')}</h2>${group === 'wave' ? `<p>${+x.sum} ₽</p>` : ''}<p class="saved-date">Окончание паузы ${mineDate(x.until)}</p>${x.until <= Date.now() ? `<div class="mine-equal">${mineButton(`data-purchase="${i}" data-skip="0"`, 'Всё ещё нужно')}${mineButton(`data-purchase="${i}" data-skip="1"`, 'Уже не нужно')}</div>` : ''}</section>`;
              }).join('')}</div>`;
              bind('[data-copy-phrase]', el => { navigator.clipboard?.writeText(list[+el.dataset.copyPhrase]).then(() => toast('Скопировано.'), () => toast('Не получилось скопировать.')); });
              bind('[data-remove]', el => mineDelete(key, +el.dataset.remove));
              bind('[data-purchase]', el => {
                const current = jget(key, []), index = +el.dataset.purchase, item = current[index], fund = jget('vdoh-fund',0); if (!item) return;
                current.splice(index,1); const change = el.dataset.skip === '1' ? (+item.sum || 0) : 0;
                if (!mineTransaction({[key]:JSON.stringify(current),'vdoh-fund':JSON.stringify(fund+change)})) return;
                renderMine(host); toast('Отмечено.', {label:'Отменить',run:()=>{ const now=jget(key,[]); now.splice(Math.min(index,now.length),0,item); if(mineTransaction({[key]:JSON.stringify(now),'vdoh-fund':JSON.stringify(jget('vdoh-fund',0)-change)})) renderMine(host); }});
              });
            } else html += entries.map(({x,i}) => validRecord(key,x) ? mineLink(`/moe/saved/${group}/${mineRecordRef(x,i)}/`, group === 'future_' ? `Написано ${mineDate(x.t)}` : group === 'letter' ? x.to || 'Письмо' : group === 'dump_' ? `Выгрузка · ${x.items.length} ${plural(x.items.length, ['мысль', 'мысли', 'мыслей'])}` : group === 'order_' ? `Список · ${x.items.length} ${plural(x.items.length, ['дело', 'дела', 'дел'])}` : group === 'thoughts' ? x.th : group === 'values' ? `${x.focus || x.sphere || 'Без фокуса'} · ${x.step || 'Шаг не указан'}` : group === 'bodymap' ? Object.entries(x.m || {}).map(([z,t]) => `${ZONES[z]?.n || z} — ${[].concat(t).join(', ')}`).join(', ') : 'Запись', group === 'future_' ? `${x.at <= Date.now() ? 'Можно вернуться' : 'Открытие'} · ${mineDate(x.at)}` : mineDate(x.t), b.pid) : mineLink(`/moe/saved/${group}/${mineRecordRef(x,i)}/`, 'Повреждённая запись', 'Открыть для удаления', b.pid)).join('');
            if (!entries.length && group !== 'wave') html += '<p class="sh-lead">Пока нет записей. Новая запись появится после сохранения в практике.</p>';
            html += add(b.pid, ({future_:'Написать ещё письмо',dump_:'Выгрузить ещё мысли',order_:'Разобрать новые дела',draw_:'Нарисовать ещё',thoughts:'Разобрать новую мысль',voice:'Добавить фразу',ifthen_:'Составить ещё план',letter:'Написать ещё письмо',bodymap:'Создать новую карту',values:'Пройти ещё раз',wave:'Отложить ещё покупку'})[group] || 'Открыть практику');
          }
        }
      } else html = '<p>Такого раздела нет.</p>';
    } else if (page === 'notes') {
      title = 'Заметки'; const list = rawList('vdoh-notes'), note = list.find(x => validRecord('vdoh-notes',x) && x.id === group), draftId = `note-${group || 'new'}`;
      if (group === 'new' || ref === 'edit') {
        title = group === 'new' ? 'Новая заметка' : 'Изменить заметку'; back = note ? `/moe/notes/${note.id}/` : '/moe/notes/';
        const draft = jget('vdoh-drafts',{})[draftId];
        html = draft && !validDraft(draftId, draft) ? BROKEN + mineButton(`data-discard-draft="${draftId}"`, 'Удалить повреждённый черновик') : mineEditor(draftId, 'vdoh-notes', note || {}, draft, actions);
      } else if (note) {
        title = 'Заметка'; lead = `Изменено ${mineDate(note.updated || note.t)}`; back='/moe/notes/';
        html = mineText(note.text) + `<div class="mine-note-actions">${mineButton(`data-moe="/moe/notes/${note.id}/edit/" data-focus-key="/moe/notes/${note.id}/edit/"`, ICON.edit + 'Изменить')}${mineButton('data-delete-note', CLOSE_ICO + 'Удалить')}</div>`;
        const draft=jget('vdoh-drafts',{})[draftId]; if(draft) html+=mineDraftBanner(draftId,`/moe/notes/${note.id}/edit/`);
        bind('[data-delete-note]',()=>mineDelete('vdoh-notes',list.indexOf(note),true,()=>mineBack('/moe/notes/')));
      } else {
        html = list.length ? '<div class="mine-notes-list">' + list.slice().sort((a,b)=>(b?.updated || b?.t)-(a?.updated || a?.t)).map(x=>validRecord('vdoh-notes',x) ? mineLink(`/moe/notes/${x.id}/`,x.text,mineDate(x.updated || x.t),'notes') : BROKEN + mineButton(`data-remove-note="${list.indexOf(x)}"`, 'Удалить повреждённую заметку')).join('') + '</div>' : empty('Пока нет заметок','Здесь можно записать то, что хочется сохранить.','data-new-note','Новая заметка');
        bind('[data-remove-note]', el => mineDelete('vdoh-notes', +el.dataset.removeNote, true));
        if(list.length) html+=mineButton('data-new-note','Новая заметка',true);
        if(jget('vdoh-drafts',{})['note-new']) html+=mineDraftBanner('note-new','/moe/notes/new/');
        bind('[data-new-note]',()=>mineGo('/moe/notes/new/'));
      }
    } else if (page === 'data') {
      title='Управление данными';
      html=`<p class="sh-lead">Данные хранятся в этом браузере на этом устройстве. Для переноса сохрани копию в файл. Другой человек с доступом к устройству может увидеть записи. Локальные данные не зашифрованы.</p>${mineButton('data-export','Сохранить в файл')}${mineButton('data-import','Загрузить из файла')}<input type="file" accept="application/json,.json" data-file hidden><section class="mine-part"><h2>Скрытые практики</h2>${Hidden.list.map(id=>byId[id] ? `<p>${esc(byId[id].title)} <button class="link-btn" data-unhide="${id}">Вернуть</button></p>` : '').join('') || '<p>Скрытых практик нет.</p>'}</section><section class="mine-part"><h2>Удалить все данные</h2><p class="sh-note">Удалятся записи, черновики, избранное и настройки «Вдоха». Можно сначала сохранить копию. История браузера останется.</p>${mineButton('data-wipe','Стереть все данные «Вдоха»')}</section>`;
      bind('[data-export]',mineExport); bind('[data-import]',()=>$('[data-file]',host).click());
      bind('[data-wipe]',async()=>{if(!await askConfirm('Стереть все данные «Вдоха» навсегда? Если нужна копия, нажми «Отмена» и сохрани в файл.','Стереть всё'))return;
        try {for(const k of vdohKeys()) {localStorage.removeItem(k);if(localStorage.getItem(k)!==null)throw Error();} if(typeof sessionStorage!=='undefined')for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith('vdoh-'))sessionStorage.removeItem(k);} if(window.caches) for(const k of await caches.keys())if(/^vdoh-/.test(k))await caches.delete(k); if(navigator.serviceWorker)for(const r of await navigator.serviceWorker.getRegistrations())if(new URL(r.active?.scriptURL || r.waiting?.scriptURL || r.installing?.scriptURL || location.origin).pathname==='/sw.js')await r.unregister(); toast('Данные «Вдоха» удалены.'); location.replace('/moe/');}catch(e){toast('Не удалось полностью удалить данные. Попробуй ещё раз.');}});
    } else html='<p class="sh-lead">Такого раздела нет.</p>';
    const diarySurface = page === 'diary' && group && group !== 'history';
    host.innerHTML=`<div class="screen mine-screen">${back ? `<button type="button" class="mine-back" data-mine-back="${back}">${ICON.prev}Назад</button>` : ''}${diarySurface ? '<section class="diary-entry-screen">' : ''}<h1 class="sh-h" data-focus>${esc(title)}</h1>${lead ? `<p class="${page === 'notes' ? 'saved-date' : 'sh-lead'}">${esc(lead)}</p>` : ''}${html}${diarySurface ? '</section>' : ''}</div>`;
    $$('[data-moe]',host).forEach(el=>el.addEventListener('click',e=>{if(!useAppLink(e,el))return; if(el.dataset.moe==='/#practices'){mineSnapshot();pick.active=false;renderPick();shelfKey='fav';renderShelves();scrollToId('practices');}else mineGo(el.dataset.moe);}));
    $$('[data-launch]',host).forEach(el=>el.addEventListener('click',()=>mineLaunch(el.dataset.launch)));
    $$('[data-mine-back]',host).forEach(el=>el.addEventListener('click',()=>mineBack(el.dataset.mineBack)));
    $$('[data-discard-draft]',host).forEach(el=>el.addEventListener('click',()=>{const drafts=jget('vdoh-drafts',{});delete drafts[el.dataset.discardDraft];if(mineSave('vdoh-drafts',drafts))renderMine(host);}));
    $$('[data-tests-home]',host).forEach(el=>el.addEventListener('click',()=>{mineSnapshot();goTests();}));
    $$('[data-history-home]',host).forEach(el=>el.addEventListener('click',()=>mineGo('/moe/history/')));
    $$('[data-go-practices]',host).forEach(el=>el.addEventListener('click',()=>{mineSnapshot();goPractices();}));
    for(const [selector,fn] of actions) $$(selector,host).forEach(el=>el.addEventListener(selector==='[data-compare]'?'change':'click',()=>fn(el)));
    const diary=$('[data-diary]',host);if(diary)bindDiary(diary,group,ref,view);
    if(page==='data') $('[data-file]',host).addEventListener('change',mineImport);
    if($('[data-compare]',host)) actions.find(([s])=>s==='[data-compare]')[1]();
    if($('[data-editor]',host)) mineBindEditor(host);
    if(view.y!==undefined) requestAnimationFrame(()=>{window.scrollTo({top:view.y,behavior:'instant'});if(view.focus)$$('[data-focus-key]',host).find(x=>x.dataset.focusKey===view.focus)?.focus({preventScroll:true});});
  }
  const mineRecordRef = (x,i) => {
    if (isObj(x) && typeof x.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(x.id)) return x.id;
    let hash = 2166136261;
    for (const c of JSON.stringify(isObj(x) ? Object.fromEntries(Object.entries(x).filter(([k])=>k!=='seen')) : x)) { hash ^= c.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    return `r${isObj(x) ? +x.t || +x.at || +x.until || 0 : 0}-${(hash >>> 0).toString(36)}`;
  };
  const mineImage = src => typeof src==='string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src) ? src : '';
  const mineDrawing = x => mineImage(x.img) ? `<img class="mine-drawing" src="${mineImage(x.img)}" alt="Сохранённый рисунок">` : '<p>Не удалось прочитать рисунок.</p>';
  const VALUE_SPHERES = [['Отношения и близкие','Близкие'],['Работа или учёба','Дело'],['Забота о себе','Забота о себе'],['Отдых и увлечения','Отдых'],['Развитие и смыслы','Смыслы']];
  const VALUE_SPHERES_OLD = ['Близкие','Работа и учёба','Здоровье','Отдых и радость','Рост и смыслы'];
  function mineRadar(x) {
    const v = Array.isArray(x.r) ? x.r : Array.isArray(x.v) ? x.v : [], vals = Array.isArray(x.vals) ? x.vals : null, names = vals ? VALUE_SPHERES.map(a => a[0]) : VALUE_SPHERES_OLD, short = vals ? VALUE_SPHERES.map(a => a[1]) : VALUE_SPHERES_OLD;
    if (!v.length && !vals) return '';
    const rs = names.map((_, i) => v[i] === null || v[i] === undefined ? null : Math.max(0, Math.min(10, +v[i] || 0)));
    const rows = names.map((n, i) => `<li>${esc(n)}: ${rs[i] === null ? (vals && !(vals[i] || []).length ? 'Пропущено' : 'Без оценки') : rs[i] + ' из 10'}${vals && (vals[i] || []).length ? `<br><small>${esc(vals[i].join(' · '))}</small>` : ''}</li>`).join('');
    return valuesCompass(rs, short, vals ? names.indexOf(x.sphere) : -1, -1, true) + `<ul>${rows}</ul>`;
  }
  function valuesCompass(rs, names, focus = -1, cur = -1, labelled = false) {
    const ang = i => (-90 + i * 72) * Math.PI / 180, pt = (i, r, d = 0) => { const a = ang(i) + d * Math.PI / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; }, f = q => q.map(n => n.toFixed(1)).join(',');
    const ticks = Array.from({ length: 72 }, (_, t) => { const a = t * 5 * Math.PI / 180; return `M${f([100 + 81 * Math.cos(a), 100 + 81 * Math.sin(a)])}L${f([100 + 77 * Math.cos(a), 100 + 77 * Math.sin(a)])}`; }).join('');
    const rays = rs.map((x, i) => {
      if (x === null) return `<line class="vc-miss" x1="100" y1="100" x2="${pt(i, 72)[0].toFixed(1)}" y2="${pt(i, 72)[1].toFixed(1)}"/>`;
      const L = 10 + x * 6.2, tip = pt(i, L), on = focus === i;
      return `<polygon class="vc-ray${on ? ' f' : ''}" points="${f(tip)} ${f(pt(i, L * .34, 13))} ${f(pt(i, -7))} ${f(pt(i, L * .34, -13))}"/>${on ? `<circle class="vc-tip" cx="${tip[0].toFixed(1)}" cy="${tip[1].toFixed(1)}" r="3.2"/>` : ''}`;
    }).join('');
    const labs = names.map((n, i) => {
      const [x, y] = pt(i, 99), c = Math.cos(ang(i)), sn = Math.sin(ang(i));
      return `<text class="vc-lab${cur === i || focus === i ? ' cur' : ''}" x="${x.toFixed(1)}" y="${(y + (sn < -.5 ? -2 : sn > .5 ? 11 : 4)).toFixed(1)}" text-anchor="${Math.abs(c) < .3 ? 'middle' : c > 0 ? 'start' : 'end'}">${esc(n)}</text>`;
    }).join('');
    const spokes = names.map((_, i) => `<line class="vc-axis" x1="100" y1="100" x2="${pt(i, 72)[0].toFixed(1)}" y2="${pt(i, 72)[1].toFixed(1)}"/>`).join('');
    const marks = names.map((_, i) => `<line class="vc-north" x1="${pt(i, 81)[0].toFixed(1)}" y1="${pt(i, 81)[1].toFixed(1)}" x2="${pt(i, 72)[0].toFixed(1)}" y2="${pt(i, 72)[1].toFixed(1)}"/>`).join('');
    return `<svg class="vcomp" viewBox="-50 -22 300 236"${labelled ? ' role="img" aria-label="Компас: оценки по пяти областям"' : ' aria-hidden="true"'}><circle class="vc-bezel" cx="100" cy="100" r="86"/><circle class="vc-bezel2" cx="100" cy="100" r="81"/><path class="vc-tick" d="${ticks}"/>${marks}<circle class="vc-ring" cx="100" cy="100" r="26"/><circle class="vc-ring" cx="100" cy="100" r="52"/>${spokes}${rays}<circle class="vc-hub" cx="100" cy="100" r="4.5"/>${labs}</svg>`;
  }

  const mineDraftBanner=(id,path)=>`<aside class="mine-draft"><p>Есть незавершённое редактирование.</p>${mineLink(path,'Продолжить редактирование','','letter')}<button class="link-btn" data-discard-draft="${id}">Удалить черновик</button></aside>`;
  function mineEditor(id,key,material,draft,actions) {
    const value=draft?.value || JSON.parse(JSON.stringify(material));
    let fields='';
    if(key==='vdoh-notes')fields=`<textarea id="mineNote" class="field" aria-label="Текст заметки" data-note-text rows="10">${esc(value.text || '')}</textarea>`;
    else {
      const groups=id==='plan_' ? mineGroups : supportGroups;
      fields=Object.entries(groups).map(([k,t])=>`<section class="mine-part"><h2>${t}</h2>${k==='why' ? `<textarea class="field" data-editor-why rows="4">${esc(value.why || '')}</textarea>` : `<div data-editor-list="${k}">${(value[k] || []).map((x,i)=>mineEditorRow(k,x,i)).join('')}</div><button class="link-btn" data-editor-add="${k}">Добавить ${k==='items'?'дело':'пункт'}</button>`}</section>`).join('');
    }
    return `<div data-editor data-draft-id="${id}" data-save-key="${key}" data-material-id="${esc(material.id || '')}">${fields}<p class="sh-note" data-draft-status>Материал обновится только после сохранения.</p>${mineButton('data-editor-save',key==='vdoh-notes'?'Сохранить':'Сохранить изменения',true)}</div>`;
  }
  const mineEditorRow=(k,x,i)=>`<div class="mine-edit-row" data-editor-row data-done="${!!x?.done}" data-original="${i}"><input class="field" aria-label="${esc(k==='items'?'Дело':mineGroups[k] || supportGroups[k])}" value="${esc(isObj(x)?x.t:x)}"><button type="button" class="icon-btn" data-editor-remove aria-label="Удалить пункт">${CLOSE_ICO}</button></div>`;
  function mineBindEditor(host) {
    const editor=$('[data-editor]',host),id=editor.dataset.draftId,key=editor.dataset.saveKey;
    const initial = jget('vdoh-drafts',{})[id]?.value || (key==='vdoh-notes' ? jget(key,[]).find(x=>x.id===editor.dataset.materialId) || {} : jget(key,{}));
    const noteField=$('[data-note-text]',editor), whyField=$('[data-editor-why]',editor);
    if(noteField)noteField.value=initial.text || '';if(whyField)whyField.value=initial.why || '';
    const read=()=>{if(key==='vdoh-notes')return {id:editor.dataset.materialId || '',text:$('[data-note-text]',editor).value};const material=jget(key,{}),v={...material};$$('[data-editor-list]',editor).forEach(box=>{v[box.dataset.editorList]=$$('[data-editor-row]',box).map(row=>box.dataset.editorList==='items'?{t:$('input',row).value,done:row.dataset.done==='true'}:$('input',row).value);});if($('[data-editor-why]',editor))v.why=$('[data-editor-why]',editor).value;return v;};
    const session = { kind: 'material', path: location.pathname, state: history.state, dirty: false };
    diaryEditor = session;
    let persisted = JSON.stringify(read());
    const saveDraft=()=>{const value=read(),drafts=jget('vdoh-drafts',{});drafts[id]={v:1,t:Date.now(),value};const ok=mineSave('vdoh-drafts',drafts);if(ok)persisted=JSON.stringify(value);session.dirty=JSON.stringify(value)!==persisted;$('[data-draft-status]',editor).textContent=ok?'Черновик сохранён на этом устройстве. Материал ещё не изменён.':'Черновик не сохранён. Оставь этот экран открытым и попробуй ещё раз.';return ok;};
    editor.addEventListener('input',saveDraft);
    editor.addEventListener('click',e=>{const add=e.target.closest('[data-editor-add]'),remove=e.target.closest('[data-editor-remove]');if(add){const box=$$('[data-editor-list]',editor).find(x=>x.dataset.editorList===add.dataset.editorAdd);box.insertAdjacentHTML('beforeend',mineEditorRow(add.dataset.editorAdd,'',-1));$('input',box.lastElementChild).focus();saveDraft();}else if(remove){remove.closest('[data-editor-row]').remove();saveDraft();}});
    $('[data-editor-save]',editor).addEventListener('click',()=>{let v=read();if(key==='vdoh-notes'){if(!v.text.trim()){toast('Добавь текст. Пустая заметка не сохранена.');return;}const notes=jget(key,[]),i=notes.findIndex(x=>x.id===v.id),now=Date.now();v={...(i>=0?notes[i]:{}),...v,id:v.id || `n${now}-${Math.random().toString(36).slice(2,9)}`,v:1,source:'note',t:i>=0?notes[i].t:now,updated:now};if(i>=0)notes[i]=v;else notes.unshift(v);const drafts=jget('vdoh-drafts',{});delete drafts[id];if(!mineTransaction({[key]:JSON.stringify(notes),'vdoh-drafts':JSON.stringify(drafts)}))return;diaryEditor=null;mineGo(`/moe/notes/${v.id}/`);}
      else {Object.keys(v).forEach(k=>{if(Array.isArray(v[k]))v[k]=v[k].filter(x=>isObj(x)?String(x.t).trim():String(x).trim());});v.t=Date.now();v.v=1;v.source=id;const drafts=jget('vdoh-drafts',{});delete drafts[id];if(!mineTransaction({[key]:JSON.stringify(v),'vdoh-drafts':JSON.stringify(drafts)}))return;diaryEditor=null;mineBack(`/moe/saved/${id}/`);}toast('Сохранено.');});
  }
  async function mineExport() {
    const data={app:'vdoh',v:1,t:Date.now(),items:{}};vdohKeys().filter(k=>k!=='vdoh-focus-run').forEach(k=>data.items[k]=store.get(k));
    const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),name=`vdoh-moe-${new Date().toISOString().slice(0,10)}.json`;
    try {if(window.showSaveFilePicker){const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'JSON',accept:{'application/json':['.json']}}]});const writable=await handle.createWritable();await writable.write(blob);await writable.close();toast('Файл сохранён.');return;}
      const file=typeof File==='function'?new File([blob],name,{type:'application/json'}):null;
      if(file && navigator.canShare?.({files:[file]}) && /android|iphone|ipad/i.test(navigator.userAgent)){await navigator.share({files:[file],title:'Вдох — мои данные'});return;}
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);toast('Запрошено скачивание. Проверь файл в загрузках браузера.');
    }catch(e){if(e.name!=='AbortError')toast('Не получилось сохранить файл. Попробуй ещё раз.');}
  }
  const storedNumber = x => (typeof x === 'number' || typeof x === 'string' && x.trim() !== '') && Number.isFinite(+x);
  const storedStrings = x => Array.isArray(x) && x.every(v => typeof v === 'string');
  const optionalField = (x, k, valid) => x[k] === undefined || valid(x[k]);
  const validScores = a => Array.isArray(a) && a.length <= 5 && a.every(v => v === null || storedNumber(v) && +v >= 0 && +v <= 10);
  function validDiaryValue(x) {
    return isObj(x) && ['n','ownFeeling','foodWater','sleepInput'].every(k => optionalField(x, k, v => typeof v === 'string')) &&
      optionalField(x, 'm', v => v === null || diaryNumber(v, -3, 3) && Number.isInteger(+v)) &&
      ['energy','waterAnswer','foodAnswer'].every(k => optionalField(x, k, v => v === null || diaryNumber(v, 0, 2) && Number.isInteger(+v))) &&
      optionalField(x, 's', v => v === null || diaryNumber(v, 0, 3) && Number.isInteger(+v)) &&
      optionalField(x, 'sleepHours', v => v === null || diaryNumber(v, 0, 24)) && optionalField(x, 'feelings', storedStrings);
  }
  function validRecord(key, x) {
    if (!isObj(x)) return false;
    const time = optionalField(x, 't', storedNumber);
    if (key === 'vdoh-plan-hard' || key === 'vdoh-support') {
      const groups = key === 'vdoh-plan-hard' ? ['signs','self','people','pros','safe'] : ['people','places','acts','things'];
      return time && groups.every(k => optionalField(x, k, storedStrings)) && optionalField(x, 'why', v => typeof v === 'string');
    }
    if (key === 'vdoh-timeout') return time && ['signs', 'cool'].every(k => optionalField(x, k, storedStrings)) && ['main', 'phrase', 'after', 'signal', 'ya'].every(k => optionalField(x, k, v => typeof v === 'string')) && optionalField(x, 'mins', v => storedNumber(v) && +v >= 0);
    if (key === 'vdoh-evenings') return time && optionalField(x, 'done', storedStrings) && ['tomorrow', 'morning', 'day', 'kind'].every(k => optionalField(x, k, v => typeof v === 'string'));
    if (key === 'vdoh-notes') return typeof x.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(x.id) && typeof x.text === 'string';
    if (key === 'vdoh-future') return typeof x.text === 'string' && storedNumber(x.at) && storedNumber(x.t);
    if (key === 'vdoh-drawings') return storedNumber(x.t) && !!mineImage(x.img) && optionalField(x, 'n', v => typeof v === 'string' && v.length <= 40);
    if (key === 'vdoh-deferred') return typeof x.what === 'string' && storedNumber(x.until) && optionalField(x, 'sum', v => storedNumber(v) && +v >= 0);
    if (key === 'vdoh-letters') return typeof x.text === 'string' && typeof x.to === 'string' && storedNumber(x.t) && (x.line === undefined || typeof x.line === 'string');
    if (key === 'vdoh-bodymaps') return storedNumber(x.t) && isObj(x.m) && Object.entries(x.m).every(([z,v]) => Object.hasOwn(ZONES, z) && (typeof v === 'string' || (Array.isArray(v) && v.length > 0 && v.every(t => typeof t === 'string'))));
    if (key === 'vdoh-values') return storedNumber(x.t) && (x.v === undefined || x.v === 1 || validScores(x.v)) && optionalField(x,'r',validScores) && ['sphere','step','focus'].every(k => optionalField(x,k,v=>typeof v === 'string')) && optionalField(x,'vals',v=>Array.isArray(v) && v.length <= 5 && v.every(a => storedStrings(a) && a.length <= 2));
    if (key === 'vdoh-dumps') return storedNumber(x.t) && optionalField(x, 'o', v => storedNumber(v) && +v >= 0) && Array.isArray(x.items) && x.items.length <= DUMP.max && x.items.every(v => isObj(v) && typeof v.t === 'string' && optionalField(v, 's', e => typeof e === 'string') && (v.k !== undefined ? ['do', 'find', 'wait'].includes(v.k) && optionalField(v, 'first', e => e === true) && optionalField(v, 'w', e => dumpHas(DUMP.w, e)) : Number.isInteger(v.n) && v.n >= 0 && v.n < DUMP.max && DUMP.q.some(([id]) => id === v.q) && dumpHas(DUMP.u, v.u) && dumpHas(DUMP.i, v.i) && ['unknown', 'ways'].includes(v.a)));
    if (key === 'vdoh-orders') return storedNumber(x.t) && Array.isArray(x.items) && x.items.length >= 1 && x.items.length <= TS.max && x.items.every(v => isObj(v) && typeof v.t === 'string' && v.t.length <= 300 && [0, 1, 2, 3].includes(v.q) && !!tsFind(TS.imp, v.imp) && optionalField(v, 'u', e => !!tsFind(TS.urgency, e)) && optionalField(v, 'tm', e => !!tsFind(TS.time, e)) && optionalField(v, 'hot', e => typeof e === 'boolean') && optionalField(v, 's', e => storedStrings(e) && e.length <= 40) && optionalField(v, 'a', e => Array.isArray(e) && e.every(n => Number.isInteger(n) && n >= 1 && n <= TS.max)));
    if (key === 'vdoh-thoughts') return storedNumber(x.t) && ['sit','th','feel','bal'].every(k => optionalField(x,k,v=>typeof v === 'string')) && ['pro','con'].every(k=>optionalField(x,k,v=>typeof v==='string'||storedStrings(v))) && ['before','after','belief','belief2'].every(k=>optionalField(x,k,storedNumber)) && optionalField(x,'dist',storedStrings);
    return false;
  }
  function validDraft(id, x) {
    if (!isObj(x) || !isObj(x.value)) return false;
    if (/^note-(?:new|[a-zA-Z0-9_-]+)$/.test(id)) return optionalField(x.value, 'text', v => typeof v === 'string') && optionalField(x.value, 'id', v => typeof v === 'string' && (!v || /^[a-zA-Z0-9_-]+$/.test(v)));
    if (id.startsWith('diary-')) return diaryValidDate(id.slice(6)) && validDiaryValue(x.value);
    if (id === 'tasksort') return tsDraftValid(tsMigrate(JSON.parse(JSON.stringify(x.value))));
    const keys = {plan_:'vdoh-plan-hard',support_:'vdoh-support'};
    return Object.hasOwn(keys, id) && validRecord(keys[id], x.value);
  }
  function validStoredValue(key, value) {
    if (key === 'vdoh-drafts') return isObj(value) && Object.entries(value).every(([id,x]) => validDraft(id,x));
    if (key === 'vdoh-diary') return isObj(value) && Object.entries(value).every(([day,x]) => diaryValidDate(day) && validDiaryValue(x));
    if (key === 'vdoh-results') return isObj(value) && Object.entries(value).every(([id,a]) => (Object.hasOwn(TESTS,id) || id === 'needs') && Array.isArray(a) && a.every(x => isObj(x) && storedNumber(x.t) && storedNumber(x.v)));
    if (['vdoh-plan-hard','vdoh-support','vdoh-timeout'].includes(key)) return validRecord(key,value);
    if (['vdoh-fav','vdoh-hidden'].includes(key)) return storedStrings(value) && value.every(id => Object.hasOwn(byId,id) || RETIRED_IDS.includes(id));
    if (['vdoh-voice','vdoh-ifthen'].includes(key)) return storedStrings(value);
    if (key === 'vdoh-gps') return storedStrings(value) && value.length <= GPS.max && new Set(value).size === value.length && value.every(id => GPS.priorities.some(([k]) => k === id));
    if (key === 'vdoh-fund') return storedNumber(value) && +value >= 0;
    if (key === 'vdoh-shuf') return isObj(value);
    if (key === 'vdoh-draw-colors') return Array.isArray(value) && value.length <= 3 && value.every(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
    if (key === 'vdoh-draw-draft') return isObj(value) && storedNumber(value.t) && /^#[0-9a-f]{6}$/i.test(String(value.bg)) && !!mineImage(value.img);
    if (key === 'vdoh-cocoon') return isObj(value);
    if (key === 'vdoh-focus') return isObj(value);
    if (key === 'vdoh-shuf-seen') return storedStrings(value) && value.length <= 400;
    const arrays = ['vdoh-notes','vdoh-future','vdoh-dumps','vdoh-orders','vdoh-drawings','vdoh-deferred','vdoh-letters','vdoh-bodymaps','vdoh-values','vdoh-thoughts','vdoh-evenings'];
    return arrays.includes(key) && Array.isArray(value) && value.every(x => validRecord(key,x)) && (key !== 'vdoh-notes' || new Set(value.map(x => x.id)).size === value.length);
  }
  const importProblem = key => key === 'vdoh-drafts' ? 'Повреждён черновик в файле «Вдоха».' : key === 'vdoh-evenings' ? 'Повреждены вечерние записи в файле «Вдоха».' : key === 'vdoh-results' ? 'Повреждены результаты тестов в файле «Вдоха».' : 'Повреждены данные в файле «Вдоха».';
  async function mineImport(e) {
    const input=e.currentTarget,file=input.files[0];input.value='';if(!file)return;
    try {if(file.size>32*1024*1024)throw Error();const data=JSON.parse(await file.text());if(!isObj(data)||data.app!=='vdoh'||![1].includes(data.v)||!isObj(data.items))throw Error();const entries=Object.entries(data.items).filter(([k])=>!OBSOLETE_KEYS.includes(k)&&!IGNORED_KEYS.includes(k));if(!entries.length || entries.some(([k,v])=>!/^vdoh-[a-z0-9-]+$/.test(k)||typeof v!=='string'))throw Error();
      for (const [k, raw] of entries) {
        if (['vdoh-theme','vdoh-psound','vdoh-snd','vdoh-vib','vdoh-viz','vdoh-char','vdoh-tip-words','vdoh-charge-visual'].includes(k)) { if (raw.length > 100) throw Error(); continue; }
        let value; try { value = JSON.parse(raw); } catch (error) { throw Error(importProblem(k)); }
        if (!validStoredValue(k, value)) throw Error(importProblem(k));
      }
      if(!await askConfirm(`Будут заменены данные следующих ключей:\n${entries.map(([k])=>k).join('\n')}\n\nЗаписи не объединяются. Ключи, которых нет в файле, останутся. Продолжить?`,'Заменить данные'))return;
      if(!mineTransaction(Object.fromEntries(entries)))return;toast('Данные загружены. Обновляю страницу…');setTimeout(()=>location.replace('/moe/'),1200);
    }catch(error){toast(/^Поврежд/.test(error.message) ? error.message + ' Данные не изменены.' : 'Не удалось прочитать файл «Вдоха». Данные не изменены.');}
  }

  $$('[data-mine]').forEach(b => b.addEventListener('click', e => { if (useAppLink(e, b)) closeMenuThen(openMine); }));
  const mineRefresh = () => { if (mineOpen && !ui.sheetOpen && !diaryEditor?.dirty) renderMine(minePage); };
  Fav.on(mineRefresh); Hidden.on(mineRefresh);

  const telify = s => esc(s).replace(/(\+?\d[\d\s()-]{5,}\d)/g, m => `<a href="tel:${m.replace(/[^\d+]/g, '')}">${m}</a>`);
  function planHTML(m) {
    const part = (t, l) => (l && l.filter(Boolean).length) ? `<div class="plan-part"><h3>${t}</h3><ul>${l.filter(Boolean).map(x => `<li>${telify(x)}</li>`).join('')}</ul></div>` : '';
    return `<div class="plan">${part('Мои ранние сигналы', m.signs)}${part('Что помогает самостоятельно', m.self)}${part('Кому позвонить или написать', m.people)}${part('Специалисты и службы', m.pros)}${part('Как сделать обстановку безопаснее', m.safe)}
      ${m.why ? `<div class="plan-part plan-why"><h3>Ради чего держаться</h3><p>${esc(m.why)}</p></div>` : ''}
      <div class="plan-part"><h3>Если совсем тяжело</h3><ul><li>Позвони: <a href="tel:112">112</a>, если есть угроза жизни.</li><li>Телефоны, где выслушают прямо сейчас, — внизу страницы «Вдоха».</li></ul></div></div>`;
  }
  Object.assign(FLOW_HOOK, {
    plan(st) { if (FLOW_EMPTY.plan(st)) return true; if (!jset('vdoh-plan-hard', { t: Date.now(), signs: st.signs || [], self: st.self || [], people: st.people || [], pros: st.pros || [], safe: st.safe || [], why: st.why || '' })) return false; toast('План сохранён. Он в «Моём» и на экране «Если накрыло».'); return true; },
    future(st) {
      return jset('vdoh-future', [...jget('vdoh-future', []), { t: Date.now(), at: futureAt(st.when), text: st.text }]);
    }
  });
  const recsHTML = list => {
    const recs = list.filter(([id]) => byId[id] && !Hidden.has(id)).map(([id, why]) => ({ p: byId[id], why }));
    return recs.length ? `<h3 class="rec-h">Что может помочь</h3>${recListHTML(recs)}` : '';
  };
  const RENDERERS = {
    support: st => FLOW_EMPTY.support(st) ? NOT_SAVED_NOTE : supportMapHTML(st), plan: st => FLOW_EMPTY.plan(st) ? NOT_SAVED_NOTE : planHTML(st),
    timeout: st => FLOW_EMPTY.timeout(st) ? NOT_SAVED_NOTE : timeoutPlanHTML(timeoutRecord(st)),
    recs: (st, x) => recsHTML(x.recs || []),
    grief: st => {
      const care = [].concat(st.care || []).filter(Boolean);
      const tel = [...document.querySelectorAll('#help .contacts a')].slice(0, 2).filter(a => /^tel:[+\d]+$/.test(a.getAttribute('href') || ''));
      return `${care.length ? `<h3 class="rec-h">На сегодня</h3><ul class="gr-care">${care.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
        <section class="gr-help" aria-labelledby="grHelpH"><h3 id="grHelpH">Когда стоит обратиться за помощью</h3>
          <ul class="gr-signs"><li>Горе не отпускает месяцами.</li><li>Трудно спать, есть, работать, заботиться о себе.</li><li><b>Появляются мысли о том, чтобы не жить. Позвони прямо сейчас.</b></li></ul>
          ${tel.length ? `<ul class="gr-tel">${tel.map(a => `<li><a href="${esc(a.getAttribute('href'))}"><span class="num">${esc($('.num', a)?.textContent || '')}</span><span class="what">${esc($('.what', a)?.textContent || '')}</span></a></li>`).join('')}</ul>` : ''}
          <p class="gr-note">С горем умеют работать бережно: помогут психолог или психотерапевт.</p>
          <button class="btn btn-ghost btn-wide" type="button" data-help>Все телефоны помощи</button>
        </section>`;
    },
    evening: st => {
      const done = cleanLines(st.done), letN = cleanLines(st.let).length, morning = String(st.morning || '').trim(), kind = String(st.kind || '').trim();
      const card =(h, body) => `<section class="ev-card"><h3>${h}</h3>${body}</section>`;
      const WHY = { relax: 'Минута дыхания, чтобы замедлиться', pmr: 'Напрячь и отпустить мышцы по очереди', cocoon: 'Тихий звук, пока засыпаешь', heavy: 'Тепло и тяжесть, тело расслабляется', shuffle: 'Спокойные слова вместо тревожных мыслей', wheel: 'Назвать чувства, чтобы стало яснее', dump: 'Выписать мысли, чтобы они не крутились' };
      const base = Array.isArray(st.recs) ? st.recs : ['relax', 'pmr', 'cocoon'];
      const first = letN > 1 ? [base[0], 'shuffle', base[1]] : base;
      const ids = [...first, 'relax', 'cocoon', 'pmr'].filter((id, k, a) => a.indexOf(id) === k && byId[id] && !Hidden.has(id)).slice(0, 3);
      const link = id => { const p = byId[id]; return `<li><a class="rec" href="${practiceURL(p)}" data-rec="${id}"><svg class="rec-glyph glyph" viewBox="0 0 56 56" aria-hidden="true">${GLYPH[id]}</svg><span><span class="rec-name">${esc(p.title)}</span><span class="rec-why">${WHY[id]}</span></span><span class="rec-time">${p.durationLabel || (p.durationSeconds ? fmtTime(p.durationSeconds) : p.min + ' мин')}</span></a></li>`; };
      const entry = jget('vdoh-diary', {})[dayKey()];
      const diary = `<li><a class="rec" href="/moe/diary/" data-diary><svg class="rec-glyph glyph" viewBox="0 0 56 56" aria-hidden="true">${MINE_GLYPH.diary}</svg><span><span class="rec-name">${entry ? 'Дополнить запись в Дневнике настроения' : 'Сделать запись в Дневнике настроения'}</span><span class="rec-why">Отметь, как ты сейчас. Это займёт минуту.</span></span><span class="rec-time">1 мин</span></a></li>`;
      return `<div class="ev-sum">${done.length ? card('Получилось', `<ul class="ev-done">${done.map(v => `<li>${esc(v)}</li>`).join('')}</ul>`) : `<p class="sh-lead">${st.calm ? 'Тихие дни тоже бывают. Сегодня можно просто закончить день.' : 'Бывают дни, когда главное — дожить до вечера. Это тоже результат.'}</p>`}
        ${morning ? card('Утром', `<p>${esc(morning)}</p>`) : ''}${kind ? card('Доброе слово себе', `<p>${esc(kind)}</p>`) : ''}
        ${letN ? `<p class="sh-note">Отпущено мыслей: ${letN}. Они нигде не сохранены.</p>` : ''}
        <h3 class="rec-h">Что дальше</h3><ul class="rec-list">${diary}${ids.map(link).join('')}</ul></div>`;
    },
    scenSum: (st, x) => {
      const txt = v => String(v || '').trim(), num = v => typeof v === 'number' ? v : null;
      const NAME = { worst: 'Худший исход', real: 'Средний исход', best: 'Лучший исход' };
      const P = { worst: num(st.pWorst), real: num(st.pReal), best: num(st.pBest) };
      const WHY = { worst: [st.worstWhy, 'Что может к этому привести'], best: [st.bestWhy, 'Что может этому поспособствовать'] };
      const TEXT = { worst: st.worst, real: st.real, best: st.best };
      const BR = [['worst', 'M30 24Q30 14 6 8', 6], ['real', 'M30 24V8', 30], ['best', 'M30 24Q30 14 54 8', 54]];
      const mini = k => `<svg class="sc-mini" viewBox="0 0 60 36" aria-hidden="true" focusable="false"><path d="M30 34V24"/>${BR.map(([b, d, cx]) => `<path${b === k ? ' class="on"' : ''} d="${d}"/><circle${b === k ? ' class="on"' : ''} cx="${cx}" cy="8" r="4"/>`).join('')}</svg>`;
      const meter = v => v === null ? '' : `<div class="sc-meter" role="img" aria-label="Вероятность ${v} из 10"><span class="sc-seg" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < v ? ' class="f"' : ''}></i>`).join('')}</span><b aria-hidden="true">${v} из 10</b></div>`;
      const card = (k, hero) => {
        const [why, whyH] = WHY[k] || [];
        return `<div class="sc-card${hero ? ' sc-hero' : ''}"><div class="sc-head"><h3 class="sc-name">${NAME[k]}</h3>${mini(k)}</div><p class="sc-txt">${esc(txt(TEXT[k]))}</p>${meter(P[k])}${txt(why) ? `<div class="sc-why"><small>${whyH}</small><p>${esc(txt(why))}</p></div>` : ''}</div>`;
      };
      const top = NAME[st.pk] ? st.pk : '', others = ['worst', 'best'].filter(k => k !== top);
      return `<h2 class="sh-h sh-h-sm" tabindex="-1" data-focus>Три сценария</h2>
        <blockquote class="voice-quote"${x.label ? ` data-label="${esc(x.label)}"` : ''}>${esc(txt(st.about))}</blockquote>
        ${top ? `<h3 class="sc-sec">Кажется наиболее вероятным</h3>${card(top, true)}` : ''}
        ${txt(st.now) ? `<h3 class="sc-sec">Что я могу сделать сейчас</h3><div class="sc-card sc-act"><p class="sc-txt">${esc(txt(st.now))}</p></div>` : ''}
        <h3 class="sc-sec">${top ? 'Другие сценарии' : 'Сценарии'}</h3><div class="sc-list">${others.map(k => card(k, false)).join('')}</div>
        ${txt(st.support) ? `<h3 class="sc-sec">Опоры, если будет всё плохо</h3><div class="sc-card sc-sup"><p class="sc-txt">${esc(txt(st.support))}</p></div>` : ''}`;
    },
    thoughtSum: (st, x) => {
      const a = +st.belief, b = +st.belief2, d = a - b;
      const verdict = d >= 3 ? 'Вера в мысль заметно ослабла. Это сделал твой разбор.' : d > 0 ? 'Вера в мысль немного ослабла. Это уже сдвиг.' : d === 0 ? 'Пока без изменений — так бывает. К мысли можно вернуться позже.' : 'Вера в мысль выросла. Иногда разбор задевает — можно сделать паузу.';
      const list = v => String(v || '').split(',').map(t => t.trim()).filter(Boolean);
      const chips = (h, items) => items.length ? `<h3 class="tr-h">${h}</h3><div class="tr-chips">${items.map(t => `<span class="tr-chip">${esc(t)}</span>`).join('')}</div>` : '';
      const fact = (h, v) => v && String(v).trim() ? `<div class="tr-fact"><b>${h}</b>${esc(String(v).trim())}</div>` : '';
      const facts = fact('Ситуация', st.sit) + fact('Факты «за»', st.pro) + fact('Факты «против»', st.con);
      return `<div class="tr-hero" role="group" aria-label="Вера в мысль: было ${a}, стало ${b} из 10">
          <h2 class="tr-kicker" tabindex="-1" data-focus>Вера в мысль</h2>
          <div class="tr-nums" aria-hidden="true"><span>${a}<small>/10</small></span><span class="tr-arrow">→</span><span class="tr-to">${b}<small>/10</small></span></div>
          <div class="tr-track" aria-hidden="true"><i class="tr-seg${d < 0 ? ' up' : ''}" style="left:${Math.min(a, b) * 10}%;width:${Math.abs(d) * 10}%"></i><i class="tr-dot a" style="left:${a * 10}%"></i><i class="tr-dot b" style="left:${b * 10}%"></i></div>
          <div class="tr-scale" aria-hidden="true"><span>совсем не верю</span><span>верю полностью</span></div>
          <p class="tr-verdict">${verdict}</p>
        </div>
        <div class="tr-pair"><div class="tr-card tr-was"><h3>Было</h3><p>${esc(st.th)}</p></div>
          ${String(st.bal || '').trim() ? `<div class="tr-link" aria-hidden="true">↓</div><div class="tr-card tr-now"><h3>Стало</h3><p>${esc(String(st.bal).trim())}</p></div>` : ''}</div>
        ${chips('Чувства', list(st.feel))}${chips('Шаблоны мышления', [].concat(st.dist || []))}
        ${facts ? `<h3 class="tr-h">Что показали факты</h3><div class="tr-facts">${facts}</div>` : ''}
        <p class="tr-saved"><i aria-hidden="true"></i>Сохранено в «Моё → Разборы мыслей»</p>
        ${d <= 0 ? `<p class="sh-note">Если стало тревожнее, остановись и вернись к дыханию или «5-4-3-2-1».</p>${recsHTML(x.recs || [])}` : ''}`;
    },
  };
  
  function sharePlan(m) {
    const t = (h, l) => l && l.filter(Boolean).length ? `${h}:\n${l.filter(Boolean).map(x => '— ' + x).join('\n')}\n\n` : '';
    const text = `Мой план на трудные дни\n\n${t('Мои ранние сигналы', m.signs)}${t('Что помогает', m.self)}${t('Кому позвонить', m.people)}${t('Специалисты', m.pros)}${t('Безопасность', m.safe)}${m.why ? 'Ради чего держаться:\n' + m.why : ''}`;
    if (navigator.share) navigator.share({ title: 'Мой план на трудные дни', text }).catch(() => {});
    else navigator.clipboard.writeText(text).then(() => toast('План скопирован — его можно отправить близкому или врачу.'), () => toast('Не получилось скопировать.'));
  }
  MINE_BLOCKS.unshift(
    { key: 'plan_', pid: 'plan', t: 'Мой план на трудные дни', n: () => (jget('vdoh-plan-hard', null) ? 1 : 0) },
    { key: 'future_', pid: 'future', t: 'Письма в будущее', n: () => jget('vdoh-future', []).length }
  );
  MINE_BLOCKS.push({ key: 'evening_', pid: 'evening', t: 'Закрытые дни', n: () => jget('vdoh-evenings', []).length });
  setTimeout(() => {
    const due = jget('vdoh-future', []).filter(x => x.at <= Date.now() && !x.seen);
    if (due.length && !ui.sheetOpen) {
      jset('vdoh-future', jget('vdoh-future', []).map(x => x.at <= Date.now() ? { ...x, seen: true } : x));
      toast('Пришло письмо из прошлого — от тебя же.', { label: 'Прочитать', run: () => openPractice('future') });
    }
  }, 4200);

  for (const b of MINE_BLOCKS) {
    INTRO_EXTRA[b.key] = () => {
      if (!mineCount(b) && !(b.key === 'wave' && (jget('vdoh-fund',0) || jget('vdoh-deferred',[]).length))) return null;
      return { html: '<div class="saved"><h3 class="mini-h">' + esc(b.key === 'letter' ? 'Сохранённые письма' : b.t) + '</h3><button class="link-btn" type="button" data-view-saved>Открыть в «Моём»</button></div>', bind(s) { $('[data-view-saved]',s).addEventListener('click',()=>sheetToMine('/moe/saved/' + b.key + '/')); } };
    };
  }
  INTRO_EXTRA.thought_ = INTRO_EXTRA.thoughts;
  const focusIntroBase = INTRO_EXTRA.focus_;
  INTRO_EXTRA.focus_ = p => {
    const base = focusIntroBase ? focusIntroBase(p) : null, run = focusLoad();
    if (!run) return base;
    const rem = run.end === null ? run.rem : run.end - Date.now();
    const text = run.end === null ? `Спринт на паузе: осталось ${fmtTime(rem / 1000)}.` : rem > 0 ? `Спринт идёт: осталось ${fmtTime(rem / 1000)}.` : 'Спринт закончился, пока тебя не было.';
    return {
      html: `<div class="saved focus-live"><p class="sh-note">${text}</p><button class="link-btn" type="button" data-focus-drop>Не продолжать</button></div>${base ? base.html : ''}`,
      bind(s, intro) {
        $('[data-go]', s).textContent = rem > 0 ? 'Вернуться к спринту' : 'Посмотреть итог';
        $('[data-focus-drop]', s).addEventListener('click', () => { store.del(FOCUS_RUN); intro(); });
        if (base) base.bind(s, intro);
      }
    };
  };

  const MOOD7 = [[-3, 'тяжело'], [-2, 'плохо'], [-1, 'так себе'], [0, 'нормально'], [1, 'хорошо'], [2, 'очень хорошо'], [3, 'через край']];
  const SLEEP = ['меньше 5 ч', '5–6 ч', '7–8 ч', '9 ч и больше'];
  const ENERGY = ['Мало', 'Достаточно', 'Много'];
  const DIARY_FEEL = [['calm', 'Спокойствие'], ['joy', 'Радость'], ['anxious', 'Тревога'], ['sad', 'Грусть'], ['angry', 'Раздражение'], ['tired', 'Усталость'], ['unclear', 'Не понимаю, что чувствую'], ['overload', 'Перегрузка']];
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const diaryDate = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12);
  const diaryValidDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k || '') && dayKey(diaryDate(k)) === k;
  const diaryLabel = (k, full = false) => diaryDate(k).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(full ? { year: 'numeric', weekday: 'long' } : {}) });
  const diaryNumber = (v, min, max) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(+v) && +v >= min && +v <= max;
  const diaryMood = e => diaryNumber(e?.m, -3, 3) && Number.isInteger(+e.m) ? +e.m : null;
  const diaryEnergy = e => diaryNumber(e?.energy, 0, 2) && Number.isInteger(+e.energy) ? +e.energy : null;
  const diaryHours = e => diaryNumber(e?.sleepHours, 0, 24) ? +e.sleepHours : null;
  const diaryAnswer = (e, k) => diaryNumber(e?.[k], 0, 2) && Number.isInteger(+e[k]) ? +e[k] : null;
  const diaryAnswerText = (e, question) => diaryAnswer(e, question.k + 'Answer') !== null ? question.a[2 - diaryAnswer(e, question.k + 'Answer')] : '';
  const diaryLegacySleep = e => diaryNumber(e?.s, 0, 3) && Number.isInteger(+e.s) ? SLEEP[+e.s] : '';
  const diarySleepText = e => diaryHours(e) !== null ? `${diaryHours(e).toLocaleString('ru-RU')} ч` : diaryLegacySleep(e);
  const diaryFeelings = e => Array.isArray(e?.feelings) ? e.feelings.filter(k => DIARY_FEEL.some(([id]) => id === k)) : [];
  const diaryString = (e, k) => typeof e?.[k] === 'string' ? e[k] : '';
  const diaryDraftId = k => 'diary-' + k;
  const diaryURL = k => '/moe/diary/' + k + '/';
  const Diary = {
    all() { return Object.fromEntries(Object.entries(this.raw()).filter(([k, v]) => diaryValidDate(k) && isObj(v))); },
    raw() { return jget('vdoh-diary', {}); }
  };
  const diaryStats = { tab: 'records', days: 7, visible: { mood: true, energy: true, sleep: true }, date: dayKey() };
  let diaryEditor = null, diarySeed = null, diaryExit = null, diaryRestoringPop = false;
  function diaryAskLeave(run) {
    if (!diaryEditor?.dirty) { diaryEditor = null; run(); return; }
    if (diaryExit) return;
    const focus = document.activeElement, box = document.createElement('div');
    box.className = 'diary-exit'; box.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="diaryExitTitle"><h2 id="diaryExitTitle">Запись ещё не сохранена</h2><p>Можно продолжить редактирование или выйти без сохранения.</p><button class="btn btn-primary btn-wide" type="button" data-diary-stay>Продолжить редактирование</button><button class="btn btn-ghost btn-wide" type="button" data-diary-leave>Выйти без сохранения</button></section>';
    document.body.appendChild(box);
    const surfaces = [$('.top'), $('#menu'), minePage, $('#main')].filter(Boolean), before = surfaces.map(x => x.inert);
    surfaces.forEach(x => x.inert = true);
    const close = () => { box.remove(); surfaces.forEach((x, i) => x.inert = before[i]); document.removeEventListener('keydown', key, true); diaryExit = null; focus?.focus({ preventScroll: true }); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
      if (e.key === 'Tab') { const buttons = $$('button', box); e.preventDefault(); (document.activeElement === buttons[0] ? buttons[1] : buttons[0]).focus(); }
    };
    document.addEventListener('keydown', key, true); diaryExit = box;
    $('[data-diary-stay]', box).addEventListener('click', close);
    $('[data-diary-leave]', box).addEventListener('click', () => {
      if (diaryEditor.kind !== 'material') {
        const drafts = jget('vdoh-drafts', {}); delete drafts[diaryDraftId(diaryEditor.date)];
        if (!mineSave('vdoh-drafts', drafts)) return;
      }
      diaryEditor = null; close(); run();
    });
    $('[data-diary-stay]', box).focus();
  }
  function diaryGuardPop(e) {
    if (diaryRestoringPop) { diaryRestoringPop = false; return true; }
    if (!diaryEditor?.dirty || skipPops || layers.length || location.pathname === diaryEditor.path) return false;
    const target = e.state?.moeId, distance = (+diaryEditor.state?.moePosition || 0) - (+e.state?.moePosition || 0);
    const direction = distance || (target && target > diaryEditor.state?.moeId ? -1 : 1);
    diaryRestoringPop = true; history.go(direction);
    diaryAskLeave(() => history.go(-direction));
    return true;
  }
  document.addEventListener('click', e => {
    if (!diaryEditor?.dirty || diaryExit || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const el = e.target.closest('a[href], [data-mine], [data-sos], [data-article]');
    if (!el || $('[data-diary-form]', minePage)?.contains(el)) return;
    e.preventDefault(); e.stopImmediatePropagation(); diaryAskLeave(() => el.click());
  }, true);
  addEventListener('beforeunload', e => { if (diaryEditor?.dirty) { e.preventDefault(); e.returnValue = ''; } });
  function diarySummary(e, brief = false) {
    const mood = diaryMood(e), energy = diaryEnergy(e), words = diaryFeelings(e).map(k => DIARY_FEEL.find(([id]) => id === k)[1]);
    if (diaryString(e, 'ownFeeling').trim()) words.push(diaryString(e, 'ownFeeling'));
    const rows = [
      ['Настроение', mood !== null ? `${MOOD7.find(([v]) => v === mood)[1]} · ${mood > 0 ? '+' : ''}${mood}` : ''],
      ['Силы', energy !== null ? ENERGY[energy] : ''],
      ['Чувства', words.join(', ')],
      ['Сон', diaryHours(e) !== null ? `${diaryHours(e).toLocaleString('ru-RU')} часов` : diaryLegacySleep(e)],
      ...BASIC_NEEDS.slice().reverse().map(q => [q.n, diaryAnswerText(e, q)])
    ];
    const legacy = diaryString(e, 'foodWater').trim() ? `<section class="diary-entry-note"><h2>Еда и вода</h2>${mineText(diaryString(e, 'foodWater'))}</section>` : '';
    const note = diaryString(e, 'n').trim() ? `<section class="diary-entry-note"><h2>Заметка</h2><p class="mine-text${brief ? ' diary-preview' : ''}">${esc(diaryString(e, 'n'))}</p></section>` : '';
    return `<dl class="diary-summary">${rows.filter(([, value]) => value).map(([label, value]) => `<div><dt>${label}<span class="sr-only">: </span></dt><dd${label === 'Настроение' ? ' class="diary-mood-value"' : ''}>${esc(value)}</dd></div>`).join('')}</dl>${legacy}${note}`;
  }
  const diaryEditButton = (date, label = 'Изменить запись') => `<button type="button" class="diary-edit" data-diary-edit="${date}" aria-label="${label} за ${esc(diaryLabel(date))}" title="${label}">${ICON.edit}</button>`;
  const diaryWeekday = k => diaryDate(k).toLocaleDateString('ru-RU', { weekday: 'long' });
  const capFirst = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  function diaryLine(e) {
    const mood = diaryMood(e), energy = diaryEnergy(e), words = diaryFeelings(e).map(k => DIARY_FEEL.find(([id]) => id === k)[1]);
    if (diaryString(e, 'ownFeeling').trim()) words.push(diaryString(e, 'ownFeeling'));
    const sleep = diaryHours(e) !== null ? `${diaryHours(e).toLocaleString('ru-RU')} ч` : diaryLegacySleep(e);
    const parts = [mood !== null ? `${capFirst(MOOD7.find(([v]) => v === mood)[1])} ${mood > 0 ? '+' : mood < 0 ? '−' : ''}${Math.abs(mood)}` : '', energy !== null ? `Силы: ${ENERGY[energy].toLowerCase()}` : '', sleep ? `Сон: ${sleep}` : ''].filter(Boolean);
    if (!parts.length) parts.push(...BASIC_NEEDS.slice().reverse().map(q => diaryAnswerText(e, q) ? `${q.n}: ${diaryAnswerText(e, q).toLowerCase()}` : '').filter(Boolean));
    const note = diaryString(e, 'n').trim() || diaryString(e, 'foodWater').trim();
    return `${parts.length ? `<p class="diary-line">${esc(parts.join(' · '))}</p>` : ''}${words.length ? `<p class="diary-words">${esc(words.join(', '))}</p>` : ''}${note ? `<p class="diary-snippet">${esc(note)}</p>` : ''}`;
  }
  function diaryRow(k, e) {
    return `<article class="diary-entry-card diary-row"><a class="diary-entry-link" href="${diaryURL(k)}" data-moe="${diaryURL(k)}" data-focus-key="${diaryURL(k)}"><h3>${esc(diaryLabel(k))}, ${esc(diaryWeekday(k))}</h3>${diaryLine(e)}</a>${diaryEditButton(k)}</article>`;
  }
  function diaryHTML(group, ref, view) {
    const all = Diary.all(), today = dayKey(), entry = all[group], draft = jget('vdoh-drafts', {})[diaryDraftId(group)];
    if (group === 'history') {
      const keys = Object.keys(all).sort().reverse(), limit = +(view.diaryLimit || 10);
      let month = '';
      return `<section data-diary-history data-limit="${limit}">${keys.length ? keys.slice(0, limit).map(k => { const m = k.slice(0, 7), heading = m !== month ? `<h2 class="diary-month">${diaryDate(k).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</h2>` : ''; month = m; return heading + diaryRow(k, all[k]); }).join('') : '<p>Здесь будут твои записи. Можно писать время от времени.</p>'}${keys.length > limit ? mineButton('data-diary-more', 'Показать ещё') : ''}</section>`;
    }
    if (group === 'new') return `<div data-diary-date-picker><label for="diaryPickDate">Дата записи</label><input class="field" id="diaryPickDate" type="date" value="${today}" max="${today}"><p class="sh-note">Можно выбрать сегодняшнюю или прошедшую дату. Если запись уже есть, откроется её редактирование.</p>${mineButton('data-diary-open-date', 'Продолжить', true)}</div>`;
    if (diaryValidDate(group) && group <= today && ref === 'edit') {
      const date = group === 'new' ? today : group, saved = all[date], pending = jget('vdoh-drafts', {})[diaryDraftId(date)];
      const value = pending?.value && isObj(pending.value) ? pending.value : saved || diarySeed || {};
      diarySeed = null;
      if (!diaryEditor || diaryEditor.date !== date) diaryEditor = { date, path: minePath, state: history.state, value: { ...value }, sleepInput: pending?.sleepInput, clearSleep: pending?.clearSleep, dirty: !!pending, saved: !!saved };
      return diaryFormHTML(date, diaryEditor.value, !!saved);
    }
    if (diaryValidDate(group)) {
      if (!entry) return `<p>Записи за эту дату нет.</p>${group <= today ? mineButton(`data-diary-edit="${group}"`, 'Добавить запись', true) : ''}`;
      return `<article class="diary-entry-view">${diaryEditButton(group)}<p class="saved-date">${diaryDate(group).getFullYear()} г.</p>${diarySummary(entry)}${draft ? mineDraftBanner(diaryDraftId(group), diaryURL(group) + 'edit/') : ''}<div class="diary-view-actions">${group === today ? '<button type="button" class="link-btn" data-diary-recommend>Подходящие практики</button>' : ''}<button type="button" class="link-btn" data-diary-delete="${group}">Удалить запись</button></div></article>`;
    }
    if (group) return '<p>Такой страницы дневника нет.</p>';
    const previous = Object.keys(all).filter(k => k < today).sort().reverse();
    const drafts = Object.entries(jget('vdoh-drafts', {})).filter(([id, v]) => id.startsWith('diary-') && diaryValidDate(id.slice(6)) && id.slice(6) <= today && isObj(v?.value));
    return `<p class="mine-private">Хранится только на этом устройстве</p><div class="seg diary-tabs" role="group" aria-label="Раздел дневника"><button type="button" data-diary-tab="records" aria-pressed="${diaryStats.tab === 'records'}">Записи</button><button type="button" data-diary-tab="stats" aria-pressed="${diaryStats.tab === 'stats'}">Статистика</button></div><div data-diary-panel="records"${diaryStats.tab !== 'records' ? ' hidden' : ''}><section class="diary-today diary-entry-card"><h2>Сегодня, ${esc(diaryLabel(today))}</h2>${all[today] ? `${diaryEditButton(today, jget('vdoh-drafts', {})[diaryDraftId(today)] ? 'Продолжить запись' : 'Изменить запись')}<a class="diary-entry-link" href="${diaryURL(today)}" data-moe="${diaryURL(today)}">${diarySummary(all[today], true)}</a><button type="button" class="link-btn diary-recommend" data-diary-recommend>Подходящие практики</button>` : `<p class="sh-lead">Можно отметить состояние или просто написать пару строк.</p>${mineButton(`data-diary-edit="${today}"`, jget('vdoh-drafts', {})[diaryDraftId(today)] ? 'Продолжить запись' : 'Добавить запись', true)}`}</section>${drafts.filter(([id]) => id !== diaryDraftId(today)).map(([id]) => mineDraftBanner(id, diaryURL(id.slice(6)) + 'edit/')).join('')}<section class="diary-previous"><h2>Предыдущие записи</h2>${previous.length ? previous.slice(0, 3).map(k => diaryRow(k, all[k])).join('') : '<p class="sh-note">Здесь будут твои записи. Можно писать время от времени.</p>'}${Object.keys(all).length ? mineLink('/moe/diary/history/', 'Все записи', '', 'history') : ''}${mineButton('data-diary-new', 'Записать за другую дату')}</section></div><section data-diary-panel="stats"${diaryStats.tab !== 'stats' ? ' hidden' : ''} class="diary-statistics" aria-labelledby="diaryStatistics"><h2 id="diaryStatistics">Статистика</h2><div data-diary-stats></div></section>`;
  }
  function diaryFormHTML(date, e, saved) {
    const mood = diaryMood(e), energy = diaryEnergy(e), feelings = diaryFeelings(e);
    const feelingsOpen = feelings.length || diaryString(e, 'ownFeeling').trim(), sleepOpen = diaryHours(e) !== null || diaryLegacySleep(e), basicOpen = BASIC_NEEDS.some(q => diaryAnswerText(e, q)) || diaryString(e, 'foodWater').trim();
    return `<form data-diary-form novalidate>
      <div class="diary-date-field"><label for="diaryDate">Дата записи</label><input class="field" id="diaryDate" type="date" value="${date}" max="${dayKey()}"${saved ? ' disabled' : ''}>${saved ? '<p class="sh-note">Изменения относятся к этой дате.</p>' : ''}</div>
      <section class="diary-form-state" aria-labelledby="diaryStateTitle"><h2 id="diaryStateTitle">Состояние</h2>
        <fieldset><legend>Как ты сейчас?</legend><div class="diary-mood">${MOOD7.map(([v, l]) => `<button type="button" data-dm="${v}" aria-pressed="${mood === v}" aria-label="${v}: ${esc(l)}"><b>${v > 0 ? '+' + v : v < 0 ? '−' + Math.abs(v) : '0'}</b></button>`).join('')}</div><p class="diary-lab" data-dl aria-live="polite">${mood !== null ? esc(MOOD7.find(([v]) => v === mood)[1]) : 'От «тяжело» до «через край»'}</p></fieldset>
        <fieldset><legend>Сколько сил?</legend><div class="seg">${ENERGY.map((label, i) => `<button type="button" data-de="${i}" aria-pressed="${energy === i}">${label}</button>`).join('')}</div></fieldset>
      </section>
      <details class="diary-extra"${feelingsOpen ? ' open' : ''}><summary>Чувства${ICON.next}<span>Необязательно</span></summary><fieldset><legend>Что ты чувствуешь?</legend><div class="seg">${DIARY_FEEL.map(([k, l]) => `<button type="button" class="chip" data-df="${k}" aria-pressed="${feelings.includes(k)}">${l}</button>`).join('')}</div></fieldset><label for="diaryOwn">Своё слово</label><input class="field" id="diaryOwn" value="${esc(diaryString(e, 'ownFeeling'))}"></details>
      <details class="diary-extra"${sleepOpen ? ' open' : ''}><summary>Сон${ICON.next}<span>Необязательно</span></summary><label for="diarySleep">Сон прошлой ночью</label><div class="diary-hours"><input class="field" id="diarySleep" type="text" inputmode="decimal" value="${diaryHours(e) !== null ? String(diaryHours(e)).replace('.', ',') : ''}" aria-describedby="diarySleepHelp"><span>часов</span></div><p id="diarySleepHelp" class="sh-note">От 0 до 24 часов, шаг 0,5. Можно использовать запятую или точку.</p>${diaryLegacySleep(e) && diaryHours(e) === null ? `<p data-diary-old-sleep class="sh-note">Раньше отмечено: ${esc(diaryLegacySleep(e))}. Диапазон останется, пока ты не заменишь его точным числом. <button type="button" class="link-btn" data-diary-clear-sleep>Убрать отметку</button></p>` : ''}</details>
      <details class="diary-extra"${basicOpen ? ' open' : ''}><summary>Еда и вода${ICON.next}<span>Необязательно</span></summary>${BASIC_NEEDS.slice().reverse().map(q => `<fieldset><legend>${esc(q.q)}</legend><div class="seg" role="group" aria-label="${esc(q.q)}">${q.a.map((label, i) => `<button type="button" data-db="${q.k}Answer" data-da="${2 - i}" aria-pressed="${diaryAnswer(e, q.k + 'Answer') === 2 - i}">${esc(label)}</button>`).join('')}</div></fieldset>`).join('')}${diaryString(e, 'foodWater').trim() ? `<div class="diary-legacy"><p class="sh-note">Прежняя заметка</p>${mineText(diaryString(e, 'foodWater'))}</div>` : ''}<p class="sh-note">Эти ответы не учитываются в статистике.</p></details>
      <label class="diary-note-title" for="diaryNote">Заметка</label><textarea class="field" id="diaryNote" rows="5" placeholder="Что происходит? Что помогает или мешает?">${esc(diaryString(e, 'n'))}</textarea>
      <p class="sh-note" data-diary-draft role="status">${diaryEditor?.dirty ? 'Черновик сохранён на этом устройстве. Запись ещё не изменена.' : 'Запись сохранится после нажатия кнопки.'}</p><p class="diary-error" data-diary-error role="alert"></p><div class="diary-actions">${mineButton('data-diary-save', saved ? 'Сохранить изменения' : 'Сохранить запись', true)}<button type="button" class="link-btn" data-diary-cancel>Отмена</button></div>
    </form>`;
  }
  function bindDiary(host, group, ref, view) {
    $('[data-diary-open-date]', host)?.addEventListener('click', () => {
      const date = $('#diaryPickDate', host).value;
      if (!diaryValidDate(date) || date > dayKey()) { toast('Выбери сегодняшнюю или прошедшую дату.'); return; }
      mineGo(diaryURL(date) + 'edit/');
    });
    $$('[data-diary-tab]', host).forEach(b => b.addEventListener('click', () => {
      diaryStats.tab = b.dataset.diaryTab;
      $$('[data-diary-tab]', host).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $$('[data-diary-panel]', host).forEach(x => x.hidden = x.dataset.diaryPanel !== diaryStats.tab);
      if (diaryStats.tab === 'stats' && $('[data-diary-stats]', host)) diaryRenderStats(host);
    }));
    $$('[data-diary-edit]', host).forEach(b => b.addEventListener('click', () => mineGo(diaryURL(b.dataset.diaryEdit) + 'edit/')));
    $('[data-diary-new]', host)?.addEventListener('click', () => mineGo('/moe/diary/new/'));
    $('[data-diary-more]', host)?.addEventListener('click', () => {
      const list = $('[data-diary-history]', host), limit = +list.dataset.limit + 10, y = window.scrollY || 0;
      mineViews.set(history.state?.moeId, { ...view, y, diaryLimit: limit }); renderMine(minePage);
    });
    $('[data-diary-recommend]', host)?.addEventListener('click', diaryRecommend);
    $('[data-diary-delete]', host)?.addEventListener('click', async e => {
      const date = e.currentTarget.dataset.diaryDelete;
      if (!await askConfirm('Удалить эту запись?', 'Удалить')) return;
      const all = Diary.raw(), entry = all[date], drafts = jget('vdoh-drafts', {}), draft = drafts[diaryDraftId(date)];
      delete all[date]; delete drafts[diaryDraftId(date)];
      if (!mineTransaction({ 'vdoh-diary': JSON.stringify(all), 'vdoh-drafts': JSON.stringify(drafts) })) return;
      mineBack('/moe/diary/history/');
      let restored = false;
      toast('Запись удалена.', { label: 'Отменить', run: () => {
        if (restored) return;
        const current = Diary.raw(), pending = jget('vdoh-drafts', {});
        if (current[date] || pending[diaryDraftId(date)]) { toast('За эту дату уже есть новая запись или черновик. Отмена не заменит их.'); return; }
        current[date] = entry; if (draft) pending[diaryDraftId(date)] = draft;
        if (mineTransaction({ 'vdoh-diary': JSON.stringify(current), 'vdoh-drafts': JSON.stringify(pending) })) { restored = true; if (mineOpen) renderMine(minePage); }
      } });
    });
    const form = $('[data-diary-form]', host);
    if (form) {
      const session = diaryEditor;
      $('#diaryNote', form).value = diaryString(session.value, 'n');
      $('#diaryOwn', form).value = diaryString(session.value, 'ownFeeling');
      const saveDraft = () => {
        session.value.n = $('#diaryNote', form).value; session.value.ownFeeling = $('#diaryOwn', form).value;
        session.sleepInput = $('#diarySleep', form).value; session.dirty = true;
        const drafts = jget('vdoh-drafts', {}); drafts[diaryDraftId(session.date)] = { v: 1, t: Date.now(), value: session.value, sleepInput: session.sleepInput, clearSleep: session.clearSleep };
        const ok = mineSave('vdoh-drafts', drafts);
        $('[data-diary-draft]', form).textContent = ok ? 'Черновик сохранён на этом устройстве. Запись ещё не изменена.' : 'Черновик не сохранён. Оставь этот экран открытым и попробуй ещё раз.';
        return ok;
      };
      if (typeof session.sleepInput === 'string') $('#diarySleep', form).value = session.sleepInput;
      form.addEventListener('submit', e => { e.preventDefault(); $('[data-diary-save]', form).click(); });
      form.addEventListener('input', e => { if (e.target.id !== 'diaryDate') saveDraft(); });
      const select = (attr, field, numeric = false) => $$(attr, form).forEach(b => b.addEventListener('click', () => {
        const value = numeric ? +b.dataset[field === 'm' ? 'dm' : 'de'] : b.dataset.df;
        if (field === 'feelings') {
          const list = diaryFeelings(session.value); session.value.feelings = list.includes(value) ? list.filter(x => x !== value) : [...list, value];
          b.setAttribute('aria-pressed', String(session.value.feelings.includes(value)));
        } else {
          session.value[field] = session.value[field] === value ? null : value;
          $$(attr, form).forEach(x => x.setAttribute('aria-pressed', String(+x.dataset[field === 'm' ? 'dm' : 'de'] === session.value[field])));
          if (field === 'm') $('[data-dl]', form).textContent = diaryMood(session.value) !== null ? MOOD7.find(([v]) => v === session.value.m)[1] : 'От «тяжело» до «через край»';
        }
        saveDraft();
      }));
      select('[data-dm]', 'm', true); select('[data-de]', 'energy', true); select('[data-df]', 'feelings');
      $$('[data-db]', form).forEach(b => b.addEventListener('click', () => {
        const field = b.dataset.db, value = +b.dataset.da;
        session.value[field] = diaryAnswer(session.value, field) === value ? null : value;
        $$('[data-db]', form).filter(x => x.dataset.db === field).forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.da === session.value[field])));
        saveDraft();
      }));
      $('[data-diary-clear-sleep]', form)?.addEventListener('click', () => { delete session.value.s; session.clearSleep = true; $('[data-diary-old-sleep]', form).remove(); saveDraft(); });
      $('#diaryDate', form).addEventListener('change', async () => {
        const date = $('#diaryDate', form).value;
        if (!diaryValidDate(date) || date > dayKey()) { $('#diaryDate', form).value = session.date; toast('Выбери сегодняшнюю или прошедшую дату.'); return; }
        if (date === session.date) return;
        if (session.dirty && !saveDraft()) { $('#diaryDate', form).value = session.date; return; }
        if (jget('vdoh-drafts', {})[diaryDraftId(date)] && !await askConfirm('За эту дату есть черновик. Продолжить его редактирование?', 'Продолжить черновик', true)) { $('#diaryDate', form).value = session.date; return; }
        if (diaryEditor !== session) return;
        diaryEditor = null; mineGo(diaryURL(date) + 'edit/');
      });
      $('[data-diary-cancel]', form).addEventListener('click', () => mineBack(session.saved ? diaryURL(session.date) : '/moe/diary/'));
      $('[data-diary-save]', form).addEventListener('click', () => {
        const input = $('#diarySleep', form).value.trim().replace(',', '.'), error = $('[data-diary-error]', form);
        if (input && (!/^\d{1,2}(?:\.\d+)?$/.test(input) || !diaryNumber(input, 0, 24) || (+input * 2) % 1 !== 0)) { error.textContent = 'Укажи сон от 0 до 24 часов с шагом 0,5.'; $('#diarySleep', form).focus(); return; }
        const v = { ...session.value, n: $('#diaryNote', form).value, ownFeeling: $('#diaryOwn', form).value };
        if (input) { v.sleepHours = +input; delete v.s; }
        else { delete v.sleepHours; if (session.clearSleep) delete v.s; }
        if (diaryMood(v) === null && diaryEnergy(v) === null && !diaryFeelings(v).length && !v.n.trim() && !v.ownFeeling.trim() && diaryHours(v) === null && !diaryLegacySleep(v) && !diaryString(v, 'foodWater').trim() && diaryAnswer(v, 'foodAnswer') === null && diaryAnswer(v, 'waterAnswer') === null) { error.textContent = 'Отметь состояние или добавь пару слов.'; return; }
        const all = Diary.raw(), drafts = jget('vdoh-drafts', {}); all[session.date] = { ...(all[session.date] || {}), ...v, t: Date.now(), v: 2 };
        if (!input) delete all[session.date].sleepHours;
        if (input || session.clearSleep) delete all[session.date].s;
        delete drafts[diaryDraftId(session.date)];
        if (!mineTransaction({ 'vdoh-diary': JSON.stringify(all), 'vdoh-drafts': JSON.stringify(drafts) })) { error.textContent = 'Не удалось сохранить. Ввод и прежняя запись оставлены.'; return; }
        diaryEditor = null; mineGo(diaryURL(session.date), true); toast('Запись сохранена.');
      });
    }
    if ($('[data-diary-stats]', host)) diaryRenderStats(host);
  }
  function diaryChartData() {
    const all = Diary.all(), now = new Date(), days = [];
    for (let i = diaryStats.days - 1; i >= 0; i--) { const d = new Date(now); d.setDate(now.getDate() - i); const key = dayKey(d); days.push({ key, e: all[key] }); }
    const max = Object.values(all).reduce((v, e) => Math.max(v, diaryHours(e) || 0), 12);
    return { days, max: Math.ceil(max / 2) * 2 };
  }
  function diaryChartHTML(days, max, width) {
    const W = Math.max(280, Math.round(width || 400)), left = diaryStats.visible.mood ? 36 : diaryStats.visible.energy ? 88 : 12, right = W - (diaryStats.visible.sleep ? 36 : 12), top = 30, bottom = 232, x = i => left + i * (right - left) / (days.length - 1), y = (v, lo, hi) => bottom - (v - lo) / (hi - lo) * (bottom - top);
    const axes = [3, 0, -3].map(v => `<line x1="${left}" x2="${right}" y1="${y(v, -3, 3)}" y2="${y(v, -3, 3)}" class="dchart-grid"/>${diaryStats.visible.mood ? `<text x="${left - 10}" y="${y(v, -3, 3) + 4}" text-anchor="end">${v > 0 ? '+' + v : v < 0 ? '−' + -v : 0}</text>` : diaryStats.visible.energy ? `<text x="${left - 6}" y="${y(v, -3, 3) + 4}" text-anchor="end">${ENERGY[(v + 3) / 3].toLowerCase()}</text>` : ''}${diaryStats.visible.sleep ? `<text x="${right + 10}" y="${y(v, -3, 3) + 4}">${(v + 3) / 6 * max}</text>` : ''}`).join('');
    const series = [['mood', e => diaryMood(e), v => y(v, -3, 3)], ['energy', e => diaryEnergy(e), v => y(v, 0, 2)], ['sleep', e => diaryHours(e), v => y(v, 0, max)]].filter(([key]) => diaryStats.visible[key]).map(([key, read, yy]) => {
      let connected = false, path = '', marks = '';
      days.forEach((d, i) => {
        const value = read(d.e);
        if (value === null) { connected = false; return; }
        const px = x(i).toFixed(2), py = yy(value).toFixed(2);
        path += (connected ? 'L' : 'M') + px + ' ' + py; connected = true;
        marks += key === 'mood' ? `<circle cx="${px}" cy="${py}" r="4"/>` : key === 'energy' ? `<rect x="${x(i) - 3.5}" y="${yy(value) - 3.5}" width="7" height="7"/>` : `<path d="M${px} ${yy(value) - 5}l5 5-5 5-5-5Z"/>`;
      });
      return `<g class="dchart-series dchart-${key}" data-chart-series="${key}"><path class="dchart-line" d="${path}"/>${marks}</g>`;
    }).join('');
    const selected = Math.max(0, days.findIndex(d => d.key === diaryStats.date));
    return `<svg class="dchart" viewBox="0 0 ${W} 280" role="img" aria-label="Настроение, силы и сон по датам. Подробности выбранного дня под графиком." data-chart-sleep-max="${max}" data-chart-width="${W}">${axes}${diaryStats.visible.mood ? `<text x="${left}" y="15">Настроение</text>` : diaryStats.visible.energy ? `<text x="${left}" y="15">Силы</text>` : ''}${diaryStats.visible.sleep ? `<text x="${right}" y="15" text-anchor="end">Сон, ч</text>` : ''}${series}<line class="dchart-guide" x1="${x(selected)}" x2="${x(selected)}" y1="${top}" y2="${bottom}"/>${days.map((d, i) => i === 0 || i === days.length - 1 || (days.length === 7 ? i % 2 === 0 : (days.length - 1 - i) % 7 === 0 && i > 2) ? `<text x="${x(i)}" y="261" text-anchor="${i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}">${d.key.slice(8)}.${d.key.slice(5, 7)}</text>` : '').join('')}<rect data-chart-hit x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" fill="transparent"/></svg>`;
  }
  window.addEventListener('resize', () => {
    const host = $('[data-diary]', minePage);
    if (mineOpen && host && $('[data-diary-panel="stats"]', host)?.hidden === false && $('[data-diary-stats]', host)) diaryRenderStats(host);
  });
  function diaryDayHTML(e, active) {
    return `<h3>${esc(diaryLabel(diaryStats.date, true))}</h3>${!e ? '<p>Нет записи</p>' : active ? `<dl>${diaryStats.visible.mood ? `<div><dt>Настроение</dt><dd>${diaryMood(e) !== null ? esc(capFirst(MOOD7.find(([v]) => v === diaryMood(e))[1])) : 'Не отмечено'}</dd></div>` : ''}${diaryStats.visible.energy ? `<div><dt>Силы</dt><dd>${diaryEnergy(e) !== null ? ENERGY[diaryEnergy(e)] : 'Не отмечено'}</dd></div>` : ''}${diaryStats.visible.sleep ? `<div><dt>Сон</dt><dd>${esc(diarySleepText(e) || 'Не отмечено')}${diaryLegacySleep(e) && diaryHours(e) === null ? ' (ранняя отметка диапазоном)' : ''}</dd></div>` : ''}</dl>` : ''}`;
  }
  function diaryRenderStats(host) {
    const target = $('[data-diary-stats]', host), { days, max } = diaryChartData();
    if (!days.some(d => d.key === diaryStats.date)) diaryStats.date = days[days.length - 1].key;
    const active = Object.values(diaryStats.visible).some(Boolean), e = days.find(d => d.key === diaryStats.date)?.e;
    const legends = [['mood', 'Настроение', 'От −3 до +3; 0 — нормально'], ['energy', 'Силы', 'Мало — низ, достаточно — середина, много — верх'], ['sleep', 'Сон', 'Продолжительность в часах; шкала справа']];
    target.innerHTML = `<div class="seg diary-period" role="group" aria-label="Период статистики">${[[7, '7 дней'], [30, 'Месяц']].map(([n, label]) => `<button type="button" data-diary-period="${n}" aria-pressed="${diaryStats.days === n}">${label}</button>`).join('')}</div><p class="sh-note">${esc(diaryLabel(days[0].key))} — ${esc(diaryLabel(days[days.length - 1].key))}</p>${active && days.some(d => d.e) ? diaryChartHTML(days, max, target.getBoundingClientRect().width) : active ? '<p class="sh-note">График появится после записей.</p>' : '<p class="diary-chart-empty">Включи линии в легенде</p>'}<div class="diary-legend">${legends.map(([k, title, note]) => `<label class="switch"><span class="diary-legend-copy"><b><svg class="dchart-${k}" viewBox="0 0 46 14" aria-hidden="true"><path class="dchart-line" d="M2 7H44"/>${k === 'mood' ? '<circle cx="23" cy="7" r="4"/>' : k === 'energy' ? '<rect x="19.5" y="3.5" width="7" height="7"/>' : '<path d="M23 2l5 5-5 5-5-5Z"/>'}</svg>${title}</b><small>${note}</small></span><input type="checkbox" data-diary-line="${k}"${diaryStats.visible[k] ? ' checked' : ''}><span class="track" aria-hidden="true"></span></label>`).join('')}</div><p class="sh-note">У линий разные шкалы. Совпадение по высоте не означает одинаковые значения.</p><label for="diaryDay">Выбрать день</label><input id="diaryDay" class="diary-day-slider" type="range" min="0" max="${days.length - 1}" value="${days.findIndex(d => d.key === diaryStats.date)}" step="1" aria-valuetext="${esc(diaryLabel(diaryStats.date, true))}"><section class="diary-day-values" aria-live="polite">${diaryDayHTML(e, active)}</section>${!days.some(d => d.e) ? '<p class="sh-note">За этот период записей нет.</p>' : ''}`;
    const focusRender = (selector, update) => { update(); diaryRenderStats(host); $(selector, host)?.focus({ preventScroll: true }); };
    $$('[data-diary-period]', target).forEach(b => b.addEventListener('click', () => focusRender(`[data-diary-period="${b.dataset.diaryPeriod}"]`, () => diaryStats.days = +b.dataset.diaryPeriod)));
    $$('[data-diary-line]', target).forEach(b => { b.checked = diaryStats.visible[b.dataset.diaryLine]; b.addEventListener('change', () => focusRender(`[data-diary-line="${b.dataset.diaryLine}"]`, () => diaryStats.visible[b.dataset.diaryLine] = b.checked)); });
    const choose = index => {
      const day = days[Math.max(0, Math.min(days.length - 1, index))]; diaryStats.date = day.key;
      const slider = $('#diaryDay', target); slider.value = String(days.indexOf(day)); slider.setAttribute('aria-valuetext', diaryLabel(day.key, true));
      $('.diary-day-values', target).innerHTML = diaryDayHTML(day.e, active);
      const svg = $('.dchart', target);
      if (svg) {
        const guide = $('.dchart-guide', svg), hit = $('[data-chart-hit]', svg), x = +hit.getAttribute('x') + days.indexOf(day) * +hit.getAttribute('width') / (days.length - 1);
        guide.setAttribute('x1', x); guide.setAttribute('x2', x);
      }
    };
    $('#diaryDay', target).addEventListener('input', e => choose(+e.target.value));
    $('[data-chart-hit]', target)?.addEventListener('click', e => { const svg = $('.dchart', target), rect = svg.getBoundingClientRect(), hit = $('[data-chart-hit]', svg), px = (e.clientX - rect.left) / rect.width * +svg.dataset.chartWidth; choose(Math.round((px - +hit.getAttribute('x')) / +hit.getAttribute('width') * (days.length - 1))); });
  }
  function diaryRecommendationFilter(e, extra = []) {
    const mapping = { anxious: 'anxiety', angry: 'anger' };
    const feel = [...new Set([...diaryFeelings(e).map(k => mapping[k] || k), ...extra].filter(k => FEEL.some(([id]) => id === k)))];
    if (diaryEnergy(e) === 0 && !feel.includes('tired')) feel.push('tired');
    const needs = diaryHours(e) === null && !diaryLegacySleep(e) || diaryAnswer(e, 'foodAnswer') === null || diaryAnswer(e, 'waterAnswer') === null;
    return { feel, want: diaryFeelings(e).includes('calm') ? ['calm'] : [], include: needs ? ['needs'] : [] };
  }
  function diaryRecommend() {
    const e = Diary.all()[dayKey()]; if (!e) return;
    const filter = diaryRecommendationFilter(e), go = q => { mineSnapshot(); applyPick(q); };
    if (filter.feel.length || filter.want.length) { go(filter); return; }
    openPop('Что сейчас ближе?', `<p class="sh-note">Выбери состояние для подбора практик. Запись дневника не изменится.</p><div class="seg">${FEEL.map(([k, label]) => `<button type="button" class="chip" data-diary-rec="${k}" aria-pressed="false">${esc(label)}</button>`).join('')}</div><div class="pop-foot">${mineButton('data-diary-rec-show', 'Показать подходящие практики', true)}</div>`, host => {
      const chosen = new Set();
      $$('[data-diary-rec]', host).forEach(b => b.addEventListener('click', () => { const k = b.dataset.diaryRec; if (chosen.has(k)) chosen.delete(k); else chosen.add(k); b.setAttribute('aria-pressed', chosen.has(k)); }));
      $('[data-diary-rec-show]', host).addEventListener('click', () => closePop(false, () => go(diaryRecommendationFilter(e, [...chosen]))));
    });
  }

  const articlesEl = $('#articleList');
  if (articlesEl) articlesEl.innerHTML = ARTICLES.map(a => `<li><a class="acard" href="/a/${a.slug}/" data-article="${a.slug}">
      ${glyphSVG(a.glyph)}<span class="acard-t">${esc(a.title)}</span><span class="acard-l">${esc(a.lead)}</span><span class="pcard-meta"><span>${a.min} мин чтения</span></span></a></li>`).join('');
  document.addEventListener('click', e => { const b = e.target.closest('[data-article]'); if (b && useAppLink(e, b)) openArticle(b.dataset.article); });
  function articleBody(a) {
    return a.body.map(([k, v]) => k === 'h' ? `<h3 class="art-h">${esc(v)}</h3>` : k === 'ul' ? `<ul class="art-ul">${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : k === 'note' ? `<p class="art-note">${esc(v)}</p>` : `<p>${esc(v)}</p>`).join('');
  }
  function openArticle(slug) {
    const a = articleBySlug[slug]; if (!a) return;
    openSheet('Почитать', host => {
      const others = ARTICLES.filter(x => x !== a);
      const s = screen(host, `<article class="art">
        <div class="cover" aria-hidden="true"><span class="cover-kind">${a.min} мин чтения</span>${glyphSVG(a.glyph)}</div>
        <div class="cover-card"><h2 class="sh-h" data-focus>${esc(a.title)}</h2><p class="sh-lead">${esc(a.lead)}</p>
        <div class="art-body">${articleBody(a)}</div>
        <div class="sh-actions"><button class="btn btn-primary btn-wide" type="button" data-to-tests>Проверить себя</button>
          <button class="btn btn-ghost btn-wide" type="button" data-to-help>Телефоны помощи</button>
          <button class="link-btn" type="button" data-art-share>Поделиться статьёй</button></div>
        <h3 class="mini-h">Ещё почитать</h3><ul class="rec-list">${others.map(o => `<li><button class="rec" type="button" data-article="${o.slug}">${glyphSVG(o.glyph, '0 0 56 56', 'rec-glyph glyph')}<span><span class="rec-name">${esc(o.title)}</span></span><span class="rec-time">${o.min} мин</span></button></li>`).join('')}</ul>
        </div></article>`);
      $('[data-to-tests]', s).addEventListener('click', () => closeSheet(goTests));
      $('[data-to-help]', s).addEventListener('click', () => closeSheet(goHelp));
      $('[data-art-share]', s).addEventListener('click', () => shareLink(`${siteBase()}a/${a.slug}/`, a.title));
    }, { url: `/a/${a.slug}/` });
  }

  function useAppLink(e, el) {
    if (el.tagName !== 'A') return true;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || el.target === '_blank' || el.hasAttribute('download')) return false;
    e.preventDefault();
    return true;
  }
  function readRoute(url = location.href) {
    const u = new URL(url, location.origin);
    if (u.hash === '#moe') return { kind: 'mine', url: '/moe/' };
    if (!u.hash && /^\/moe\/(?:[a-zA-Z0-9_-]+\/)*(?:index\.html)?$/.test(u.pathname)) return { kind: 'mine', url: u.pathname.replace(/index\.html$/, '') };
    const m = u.hash.match(/^#(p|t|a)\/([\w-]+)\/?$/) || (!u.hash && u.pathname.match(/^\/(p|t|a)\/([\w-]+)\/(?:index\.html)?$/));
    if (!m) return null;
    const item = m[1] === 'p' ? bySlug[m[2]] : m[1] === 't' ? TESTS[testBySlug[m[2]]] : articleBySlug[m[2]];
    return { kind: m[1], item, slug: item?.slug || m[2], url: `/${m[1]}/${item?.slug || m[2]}/` };
  }
  function syncPageMeta(url = location.href) {
    const route = readRoute(url);
    const item = route?.item;
    const mine = route?.kind === 'mine';
    const title = mine ? 'Моё — Вдох' : item ? `${item.title} — Вдох` : 'Вдох — практики саморегуляции и тесты состояния';
    const desc = mine ? 'Сохранено на этом устройстве' : item ? item.desc || item.blurb || item.lead : 'Бесплатная подборка практик саморегуляции и коротких тестов состояния: дыхание, телесные техники, КПТ, поддержка себя. Без регистрации, ответы остаются на твоём устройстве.';
    const canonical = location.origin + (mine || item ? route.url : '/');
    let robots = $('meta[name="robots"]');
    if (mine && !robots) { robots = document.createElement('meta'); robots.setAttribute('name', 'robots'); document.head.appendChild(robots); }
    if (mine) robots.setAttribute('content', 'noindex,follow');
    else if (robots) robots.remove();
    const link = $('link[rel="canonical"]');
    if (link?.href === canonical) return;
    document.title = title;
    if (link) link.href = canonical;
    const metadata = { 'description': desc, 'og:title': title, 'og:description': desc, 'og:url': canonical, 'og:image': location.origin + (item ? `/img/og/${route.slug}.png` : '/img/og.png') };
    Object.entries(metadata).forEach(([key, value]) => { const el = $(`meta[name="${key}"], meta[property="${key}"]`); if (el) el.content = value; });
    $$('script[type="application/ld+json"]').forEach(el => el.remove());
  }
  function rememberSheet(restore) {
    const view = sheetViews.get(history.state?.vdohEntry);
    if (view) view.restore = restore;
  }
  function restoreSheet() {
    savePracticeDraft();
    const view = sheetViews.get(history.state?.vdohEntry);
    if (!view || view.url !== location.pathname + location.hash) { openFromURL(); return; }
    if (view.mine && !mineOpen) showMine();
    else if (!view.mine && mineOpen) showHome();
    restoringSheet = true;
    try { view.restore(); } finally { restoringSheet = false; }
  }
  function openFromURL(initial = false) {
    if (location.hash === '#tests') {
      if (ui.sheetOpen) closeSheet(goTests, true);
      else goTests();
      return;
    }
    if (location.hash === '#sos') {
      if (initial) history.replaceState(null, '', baseURL());
      openSOS();
      return;
    }
    const route = readRoute();
    if (!route) return;
    if (route.kind === 'mine') { openMine(initial || restoringSheet); return; }
    if (route.kind !== 'mine' && !route.item) { toast('Такой страницы нет'); return; }
    const current = sheetViews.get(history.state?.vdohEntry);
    if (!initial && ui.sheetOpen && current?.url === location.pathname + location.hash) return;
    if (initial) history.replaceState(null, '', baseURL());
    else {
      const depth = ui.sheetOpen ? sheetDepth + 1 : 1;
      history.replaceState({ vdoh: 'sheet', vdohEntry: ++entryId, vdohDepth: depth }, '', route.url);
      restoringSheet = true;
    }
    const start = initial && root.dataset.launchPractice === '1';
    delete root.dataset.launchPractice;
    try {
      if (route.kind === 'p') openPractice(route.item.id, { start });
      if (route.kind === 't') openTest(testBySlug[route.slug]);
      if (route.kind === 'a') openArticle(route.slug);
    } finally { restoringSheet = false; }
  }
  openFromURL(true);
  addEventListener('hashchange', () => openFromURL());
})();


