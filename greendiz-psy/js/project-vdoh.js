(function () {
  'use strict';
  var root = document.getElementById('vdSlider');
  if (!root) return;
  var video = root.querySelector('.gz-vs-video');
  var phone = root.querySelector('.gz-vs-phone');
  var segs = Array.prototype.slice.call(root.querySelectorAll('.gz-vs-segs button'));
  var title = root.querySelector('.gz-vs-cap strong');
  var text = root.querySelector('.gz-vs-cap span');
  var pp = root.querySelector('.gz-vs-pp');
  var n = segs.length;
  var cur = 0;
  var paused = false;
  var visible = false;
  var preload = document.createElement('video');
  preload.muted = true;
  preload.preload = 'auto';
  if (!video || !n) return;
  root.classList.add('is-enhanced');
  video.controls = false;
  video.loop = false;
  pp.hidden = false;

  function mark() {
    segs.forEach(function (b, k) {
      b.classList.toggle('is-done', k < cur);
      b.classList.toggle('is-on', k === cur);
      b.style.removeProperty('--p');
      if (k === cur) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }

  function play() {
    if (paused || !visible) return;
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  function show(i, autoplay) {
    cur = (i + n) % n;
    var b = segs[cur];
    video.poster = b.dataset.poster;
    video.src = b.dataset.src;
    video.load();
    title.textContent = b.dataset.title;
    text.textContent = b.dataset.text;
    mark();
    if (autoplay) play();
    preload.src = segs[(cur + 1) % n].dataset.src;
  }

  function setPaused(value) {
    paused = value;
    pp.setAttribute('aria-pressed', value ? 'true' : 'false');
    pp.setAttribute('aria-label', value ? 'Продолжить показ' : 'Поставить на паузу');
    if (value) video.pause();
    else play();
  }

  video.addEventListener('timeupdate', function () {
    if (video.duration) segs[cur].style.setProperty('--p', (video.currentTime / video.duration).toFixed(3));
  });
  video.addEventListener('ended', function () {
    show(cur + 1, true);
  });

  segs.forEach(function (b, k) {
    b.addEventListener('click', function () {
      if (paused) setPaused(false);
      show(k, true);
    });
  });
  pp.addEventListener('click', function () {
    setPaused(!paused);
  });

  var sx = 0, sy = 0, down = false;
  phone.addEventListener('pointerdown', function (e) {
    down = true;
    sx = e.clientX;
    sy = e.clientY;
  });
  phone.addEventListener('pointercancel', function () {
    down = false;
  });
  phone.addEventListener('pointerup', function (e) {
    if (!down) return;
    down = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      show(cur + (dx < 0 ? 1 : -1), true);
      return;
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      var r = phone.getBoundingClientRect();
      show(cur + (e.clientX - r.left < r.width / 3 ? -1 : 1), true);
    }
  });

  function sync() {
    if (visible && !document.hidden) play();
    else video.pause();
  }

  show(0, false);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.35 }).observe(root);
  } else {
    visible = true;
    sync();
  }
  document.addEventListener('visibilitychange', sync);
})();

(function () {
  'use strict';
  document.querySelectorAll('[data-vdoh-cabinet]').forEach(cabinet => {
    const buttons = Array.from(cabinet.querySelectorAll('[data-vdoh-tab]'));
    const panels = Array.from(cabinet.querySelectorAll('[data-vdoh-panel]'));
    const tabs = cabinet.querySelector('[data-vdoh-tabs]');
    if (!tabs || !buttons.length || panels.length !== buttons.length) return;
    function select(key) {
      panels.forEach(panel => { panel.hidden = panel.dataset.vdohPanel !== key; });
      buttons.forEach(button => { button.setAttribute('aria-pressed', String(button.dataset.vdohTab === key)); });
    }
    buttons.forEach(button => { button.addEventListener('click', () => select(button.dataset.vdohTab)); });
    select(buttons[0].dataset.vdohTab);
    tabs.hidden = false;
    const legend = cabinet.querySelector('[data-vdoh-legend]');
    const lines = Array.from(cabinet.querySelectorAll('[data-vdoh-line]'));
    const series = Array.from(cabinet.querySelectorAll('[data-vdoh-series]'));
    const chart = cabinet.querySelector('[data-vdoh-chart]');
    const empty = cabinet.querySelector('[data-vdoh-empty]');
    if (!legend || !chart || !empty || !lines.length) return;
    function update() {
      lines.forEach(line => {
        series.filter(group => group.dataset.vdohSeries === line.dataset.vdohLine).forEach(group => {
          if (line.checked) group.removeAttribute('hidden');
          else group.setAttribute('hidden', '');
        });
      });
      const active = lines.some(line => line.checked);
      chart.hidden = !active;
      empty.hidden = active;
    }
    lines.forEach(line => { line.addEventListener('change', update); });
    update();
    legend.hidden = false;
  });
})();


(function () {
  'use strict';
  document.querySelectorAll('[data-vdoh-compare]').forEach(function (box) {
    var range = box.querySelector('.gz-vdoh-compare-range');
    var screen = box.querySelector('.gz-vdoh-compare-screen');
    if (!range || !screen) return;
    function set() {
      screen.style.setProperty('--p', range.value + '%');
    }
    range.addEventListener('input', set);
    range.hidden = false;
    set();
  });
})();

