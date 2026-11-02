(function () {
  'use strict';
  var scope = window.GdpsyThemeScope;
  var config = window.GdpsyInteractivePreviewConfig;
  var preview = document.querySelector('[data-gdpsy-interactive-demo]');
  var head = document.getElementById('gdd-host');
  if (!scope || !head || !config || !preview) return;
  function find(selector) { return scope.querySelector(selector); }
  var html = document.documentElement;
  var views = scope.querySelectorAll('[data-view]');
  views.forEach(function (view) {
    view.hidden = !config.hasDemo;
    view.setAttribute('aria-pressed', 'false');
  });
  head.shadowRoot.querySelector('.gz-interactive-preview-shell').classList.add('is-ready');
  var stage = null;
  var mobile = false;
  var wide = window.matchMedia('(min-width: 1001px)');

  function barHeight() {
    var bar = document.getElementById('wpadminbar');
    return bar && getComputedStyle(bar).position === 'fixed' ? bar.offsetHeight : 0;
  }

  function sizeStage() {
    if (stage) stage.style.height = Math.max(320, window.innerHeight - barHeight()) + 'px';
  }

  function rawUrl() {
    var u = new URL(window.location.href);
    u.searchParams.set('gdpsy-interactive-demo', '1');
    u.hash = '';
    return u.toString();
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, LINK: 1, TEMPLATE: 1, NOSCRIPT: 1, META: 1 };
  var frame = null;
  var frameLoaded = false;
  var pending = null;

  function pageRoots() {
    return Array.prototype.filter.call(preview.children, function (n) {
      if (SKIP[n.tagName]) return false;
      var id = n.id || '';
      return id !== 'gdd-host' && id !== 'gdd-stage' &&
        id !== 'wpadminbar' && id.indexOf('query-monitor') !== 0 && id.indexOf('qm') !== 0;
    });
  }

  function frameRoots(doc) {
    return Array.prototype.filter.call(doc.body.children, function (n) {
      return !SKIP[n.tagName];
    });
  }

  function flatten(roots) {
    var out = [];
    roots.forEach(function (r) {
      out.push(r);
      Array.prototype.forEach.call(r.querySelectorAll('*'), function (n) {
        if (!SKIP[n.tagName]) out.push(n);
      });
    });
    return out;
  }

  function measurable(el) {
    if (SKIP[el.tagName]) return false;
    var r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) return false;
    var pos = el.ownerDocument.defaultView.getComputedStyle(el).position;
    return pos !== 'fixed' && pos !== 'sticky' && pos !== 'absolute';
  }

  function anchorIn(roots, line) {
    var list = roots;
    var node = null;
    var frac = 0;
    while (list.length) {
      var pick = null;
      var last = null;
      for (var i = 0; i < list.length; i++) {
        if (!measurable(list[i])) continue;
        last = list[i];
        if (list[i].getBoundingClientRect().bottom > line) {
          pick = list[i];
          break;
        }
      }
      var el = pick || last;
      if (!el) break;
      var r = el.getBoundingClientRect();
      if (pick && r.top > line && node) break;
      node = el;
      frac = pick ? Math.max(0, Math.min(1, (line - r.top) / r.height)) : 1;
      if (pick && r.top > line) break;
      list = Array.prototype.slice.call(el.children);
    }
    if (!node) return null;
    return { id: node.id || '', index: flatten(roots).indexOf(node), tag: node.tagName, frac: frac };
  }

  function resolveAnchor(a, doc, roots) {
    if (a.id) {
      var byId = doc.getElementById(a.id);
      if (byId) return byId;
    }
    var n = flatten(roots)[a.index];
    return n && n.tagName === a.tag ? n : null;
  }

  function jump(win, top) {
    try {
      win.scrollTo({ top: top, behavior: 'instant' });
    } catch (_) {
      win.scrollTo(0, top);
    }
  }

  function desktopAnchor() {
    return anchorIn(pageRoots(), barHeight());
  }

  function frameAnchor() {
    try {
      var doc = frame && frameLoaded ? frame.contentDocument : null;
      return doc && doc.body ? anchorIn(frameRoots(doc), 0) : null;
    } catch (_) {
      return null;
    }
  }

  function applyToFrame(a) {
    if (!a || !frame) return;
    if (!frameLoaded) {
      pending = a;
      return;
    }
    try {
      var doc = frame.contentDocument;
      var win = frame.contentWindow;
      var el = doc && doc.body ? resolveAnchor(a, doc, frameRoots(doc)) : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      jump(win, Math.max(0, win.pageYOffset + r.top + a.frac * r.height));
    } catch (_) { }
  }

  function applyToDesktop(a) {
    if (!a) return false;
    var el = resolveAnchor(a, document, pageRoots());
    if (!el) return false;
    var r = el.getBoundingClientRect();
    jump(window, Math.max(0, window.pageYOffset + r.top + a.frac * r.height - barHeight()));
    return true;
  }

  function ensureStage() {
    if (stage) return;
    stage = document.createElement('div');
    stage.id = 'gdd-stage';
    var phone = document.createElement('div');
    phone.className = 'gz-concept-phone';
    frame = document.createElement('iframe');
    frame.title = 'Интерактив в мобильном виде';
    frame.addEventListener('load', function () {
      frameLoaded = true;
      if (pending) {
        var a = pending;
        pending = null;
        requestAnimationFrame(function () {
          applyToFrame(a);
        });
      }
    });
    frame.src = rawUrl();
    phone.appendChild(frame);
    stage.appendChild(phone);
    preview.appendChild(stage);
  }

  function setView(on, quiet) {
    if (on && (!wide.matches || !config.hasDemo)) on = false;
    if (on === mobile) return;
    var anchor = null;
    if (!quiet) anchor = on ? desktopAnchor() : frameAnchor();
    mobile = on;
    if (on) ensureStage();
    html.classList.toggle('gdd-mobile', on);
    find('[data-interactive-preview]').classList.toggle('is-mobile-preview', on);
    views.forEach(function (v) {
      v.setAttribute('aria-pressed', String(on));
      var txt = v.querySelector('[data-view-text]');
      if (txt) {
        txt.textContent = on ? 'Посмотреть десктопную версию' : 'Посмотреть мобильную версию';
      } else {
        var label = on ? 'Показать десктопную версию' : 'Показать мобильную версию';
        v.setAttribute('aria-label', label);
        v.title = label;
      }
    });
    if (on) sizeStage();
    if (quiet) return;
    if (on) {
      applyToFrame(anchor);
      var s = stage.getBoundingClientRect();
      window.scrollTo({ top: Math.max(0, s.top + window.pageYOffset - barHeight()), behavior: 'smooth' });
      return;
    }
    if (applyToDesktop(anchor)) return;
    var top = find('#gz-concept-head');
    if (!top) return;
    var h = top.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, h.bottom + window.pageYOffset - barHeight()), behavior: 'smooth' });
  }

  window.addEventListener('resize', function () {
    if (mobile && !wide.matches) setView(false, true);
    else sizeStage();
  });

  scope.addEventListener('click', function (event) {
    if (event.target.closest('[data-view]')) setView(!mobile);
  });
})();
