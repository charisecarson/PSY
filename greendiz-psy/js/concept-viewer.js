(function () {
  'use strict';
  var scope = window.GdpsyThemeScope;
  var config = window.GdpsyConceptConfig;
  if (!scope || !config || !config.hasDemo) return;
  var viewer = scope.getElementById('gz-concept-viewer');
  if (!viewer) return;
  var html = document.documentElement;
  var frame = viewer.querySelector('iframe');
  var stage = viewer.querySelector('[data-viewer-stage]');
  var views = viewer.querySelectorAll('[data-view]');
  var wide = window.matchMedia('(min-width: 761px)');
  var HASH = '#demo';
  var phone = false;
  var closing = false;

  function frameDoc() {
    try { return frame.contentDocument; } catch (_) { return null; }
  }

  function frameScrollbar() {
    var doc = frameDoc();
    if (!doc || !doc.head) return;
    var style = doc.getElementById('gdd-scrollbar');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'gdd-scrollbar';
      doc.head.appendChild(style);
    }
    style.textContent = phone ? 'html{scrollbar-width:none}html::-webkit-scrollbar{display:none}' : '';
  }

  function setView(on) {
    phone = on && wide.matches;
    viewer.classList.toggle('is-phone', phone);
    views.forEach(function (view) {
      view.setAttribute('aria-pressed', String((view.dataset.view === 'mobile') === phone));
    });
    frameScrollbar();
  }

  function show(push) {
    if (viewer.open) return;
    if (!frame.getAttribute('src')) frame.src = frame.dataset.src;
    viewer.showModal();
    if (push) {
      try { history.pushState({ gdd: 1 }, '', HASH); } catch (_) {}
    }
  }

  function close() {
    if (!viewer.open) return;
    closing = true;
    viewer.close();
  }

  frame.addEventListener('load', function () {
    frameScrollbar();
    var doc = frameDoc();
    if (doc) doc.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(); });
  });

  viewer.addEventListener('cancel', function () { closing = true; });
  viewer.addEventListener('close', function () {
    var own = closing;
    closing = false;
    if (!own) return;
    if (history.state && history.state.gdd) history.back();
    else if (location.hash === HASH) history.replaceState(null, '', location.pathname + location.search);
  });
  new MutationObserver(function () {
    html.classList.toggle('gdd-viewer-open', viewer.open);
  }).observe(viewer, { attributes: true, attributeFilter: ['open'] });

  window.addEventListener('popstate', function () {
    if (location.hash === HASH) show(false);
    else if (viewer.open) viewer.close();
  });
  wide.addEventListener('change', function () { setView(phone); });

  scope.addEventListener('click', function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-viewer-open]')) show(true);
    else if (target.closest('[data-viewer-close]') || target === stage) close();
    var view = target.closest('[data-view]');
    if (view) setView(view.dataset.view === 'mobile');
  });

  setView(false);
  if (location.hash === HASH) show(false);
})();
