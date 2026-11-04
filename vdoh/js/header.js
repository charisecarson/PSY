(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('.top');
  const theme = document.getElementById('themeToggle');
  const burger = document.getElementById('burger');
  const menu = document.getElementById('menu');
  const main = document.querySelector('main');
  if (!header || !theme || !burger || !menu) return;
  const active = () => document.contains(header);
  const syncTheme = () => {
    const dark = root.dataset.theme === 'dark';
    theme.setAttribute('aria-pressed', String(dark));
    theme.setAttribute('aria-label', dark ? 'Включить дневной режим' : 'Включить ночной режим');
    document.querySelector('meta[name="theme-color"]').content = dark ? '#161614' : '#F4EFE6';
  };
  syncTheme();
  const sound = document.getElementById('globalSound');
  const syncSound = () => {
    if (!sound) return;
    let on = false;
    try { on = localStorage.getItem('vdoh-psound') === '1'; } catch (err) {}
    sound.setAttribute('aria-pressed', String(on));
    sound.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
  };
  if (sound) sound.addEventListener('click', () => {
    try { localStorage.setItem('vdoh-psound', sound.getAttribute('aria-pressed') === 'true' ? '0' : '1'); } catch (err) {}
    syncSound();
  });
  syncSound();
  theme.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('vdoh-theme', next); } catch (err) {}
    const apply = () => { root.dataset.theme = next; syncTheme(); };
    if (!document.startViewTransition) { apply(); return; }
    const r = theme.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('vt');
    const transition = document.startViewTransition(apply);
    transition.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 900, easing: 'cubic-bezier(.77,0,.18,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    transition.finished.finally(() => root.classList.remove('vt'));
  });
  const setMenu = open => {
    menu.classList.toggle('open', open);
    menu.inert = !open;
    menu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
    root.classList.toggle('lock', open);
    if (main) main.inert = open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (open) menu.querySelector('a').focus({ preventScroll: true });
    else burger.focus({ preventScroll: true });
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  document.addEventListener('keydown', e => {
    if (!active() || !menu.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); setMenu(false); return; }
    if (e.key !== 'Tab') return;
    const items = [...header.querySelectorAll('a, button'), ...menu.querySelectorAll('a, button')];
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  const onScroll = () => { if (active()) header.classList.toggle('scrolled', scrollY > 8); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
