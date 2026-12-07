(function () {
  'use strict';
  const box = document.querySelector('[data-slider]');
  const view = box?.querySelector('[data-slider-view]');
  const controls = box?.querySelector('[data-slider-controls]');
  if (!box || !view || !controls) return;
  const slides = Array.from(view.children);
  const previous = controls.querySelector('[data-slider-prev]');
  const next = controls.querySelector('[data-slider-next]');
  const current = controls.querySelector('[data-slider-current]');
  const status = controls.querySelector('[data-slider-status]');
  let frame = 0;
  let last = -1;
  const index = () => Math.min(slides.length - 1, Math.max(0, Math.round(view.scrollLeft / view.clientWidth)));
  function go(target) {
    const value = Math.min(slides.length - 1, Math.max(0, target));
    view.scrollTo({ left: value * view.clientWidth, behavior: 'smooth' });
  }
  function update() {
    frame = 0;
    const value = index();
    previous.disabled = value === 0;
    next.disabled = value === slides.length - 1;
    box.style.setProperty('--gz-slide', String(value));
    current.textContent = String(value + 1);
    if (value !== last) {
      if (last !== -1) status.textContent = `Кадр ${value + 1} из ${slides.length}`;
      last = value;
    }
  }
  controls.hidden = false;
  previous.addEventListener('click', () => go(index() - 1));
  next.addEventListener('click', () => go(index() + 1));
  view.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(update); }, { passive: true });
  view.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(index() + (event.key === 'ArrowRight' ? 1 : -1));
  });
  let drag = null;
  view.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || slides.length < 2) return;
    drag = { id: event.pointerId, x: event.clientX, left: view.scrollLeft, slide: index() };
    view.classList.add('is-dragging');
    view.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  view.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    view.scrollLeft = drag.left - (event.clientX - drag.x);
  });
  const endDrag = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const from = drag.slide;
    drag = null;
    view.classList.remove('is-dragging');
    if (view.hasPointerCapture(event.pointerId)) view.releasePointerCapture(event.pointerId);
    go(Math.abs(dx) > 40 ? from + (dx < 0 ? 1 : -1) : index());
  };
  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => view.scrollTo({ left: index() * view.clientWidth, behavior: 'instant' }));
  update();
})();

(function () {
  'use strict';
  const box = document.querySelector('[data-tabs]');
  if (!box) return;
  const title = box.querySelector('.gz-screen-title');
  const sections = Array.from(box.querySelectorAll('.gz-quiet-details'));
  if (!title || !sections.length) return;
  const wide = window.matchMedia('(min-width: 761px)');
  let list = null;
  let tabs = [];
  function select(position, focus) {
    tabs.forEach((tab, i) => {
      const on = i === position;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      sections[i].hidden = !on;
    });
    if (focus) tabs[position].focus();
  }
  function build() {
    if (list) return;
    list = document.createElement('div');
    list.className = 'gz-interactive-tablist';
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-orientation', 'vertical');
    list.setAttribute('aria-label', box.dataset.label || '');
    tabs = sections.map((details, i) => {
      const key = details.dataset.key;
      const content = details.querySelector('.gz-quiet-details-content');
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.id = `gz-interactive-tab-${key}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', content.id);
      tab.textContent = details.querySelector('summary').firstChild.textContent.trim();
      content.setAttribute('role', 'tabpanel');
      content.setAttribute('aria-labelledby', tab.id);
      content.tabIndex = 0;
      details.dispatchEvent(new Event('gz-details-reset'));
      details.open = true;
      tab.addEventListener('click', () => select(i, false));
      return tab;
    });
    list.append(...tabs);
    list.addEventListener('keydown', event => {
      const at = tabs.indexOf(document.activeElement);
      const target = { ArrowDown: (at + 1) % tabs.length, ArrowRight: (at + 1) % tabs.length, ArrowUp: (at - 1 + tabs.length) % tabs.length, ArrowLeft: (at - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (at === -1 || target === undefined) return;
      event.preventDefault();
      select(target, true);
    });
    title.after(list);
    box.classList.add('is-tabs');
    select(0, false);
  }
  function teardown() {
    if (!list) return;
    list.remove();
    list = null;
    tabs = [];
    box.classList.remove('is-tabs');
    sections.forEach((details, i) => {
      const content = details.querySelector('.gz-quiet-details-content');
      content.removeAttribute('role');
      content.removeAttribute('aria-labelledby');
      content.removeAttribute('tabindex');
      details.hidden = false;
      details.dispatchEvent(new Event('gz-details-reset'));
      details.open = i === 0;
    });
  }
  const sync = () => (wide.matches ? build() : teardown());
  wide.addEventListener('change', sync);
  sync();
})();

(function () {
  'use strict';
  const viewer = document.getElementById('gz-interactive-viewer');
  if (!viewer) return;
  const frame = viewer.querySelector('iframe');
  const views = viewer.querySelectorAll('[data-view]');
  const wide = window.matchMedia('(min-width: 761px)');
  const HASH = '#demo';
  const SNAPSHOT = /^#[a-z0-9]+-v\d+=[A-Za-z0-9_-]+$/;
  const demoHash = () => location.hash === HASH || SNAPSHOT.test(location.hash);
  let phone = false;
  let closing = false;
  const frameDoc = () => { try { return frame.contentDocument; } catch { return null; } };
  function frameScrollbar() {
    const doc = frameDoc();
    if (!doc?.head) return;
    let style = doc.getElementById('gdd-scrollbar');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'gdd-scrollbar';
      doc.head.append(style);
    }
    style.textContent = phone ? 'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}' : '';
  }
  function setView(on) {
    phone = on && wide.matches;
    viewer.classList.toggle('is-phone', phone);
    views.forEach(item => item.setAttribute('aria-pressed', String((item.dataset.view === 'mobile') === phone)));
    frameScrollbar();
  }
  function show(push) {
    if (viewer.open) return;
    if (!frame.getAttribute('src')) frame.src = frame.dataset.src + (SNAPSHOT.test(location.hash) ? location.hash : '');
    viewer.showModal();
    if (push) {
      try { history.pushState({ gdd: 1 }, '', HASH); } catch { /* the viewer works without history */ }
    }
  }
  function close() {
    if (!viewer.open) return;
    closing = true;
    viewer.close();
  }
  frame.addEventListener('load', () => {
    frameScrollbar();
    frameDoc()?.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  });
  viewer.addEventListener('cancel', () => { closing = true; });
  viewer.addEventListener('close', () => {
    const own = closing;
    closing = false;
    if (!own) return;
    if (history.state?.gdd) history.back();
    else if (demoHash()) history.replaceState(null, '', location.pathname + location.search);
  });
  window.addEventListener('popstate', () => {
    if (demoHash()) show(false);
    else if (viewer.open) viewer.close();
  });
  wide.addEventListener('change', () => setView(phone));
  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-viewer-open]')) show(true);
    else if (target.closest('[data-viewer-close]')) close();
    const item = target.closest('#gz-interactive-viewer [data-view]');
    if (item) setView(item.dataset.view === 'mobile');
  });
  setView(false);
  if (demoHash()) show(false);
})();
