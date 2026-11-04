(() => {
  'use strict';
  let loading = false;
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
  document.addEventListener('click', async e => {
    const link = e.target.closest('[data-launch]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank') return;
    const template = document.getElementById('app-template');
    if (!template || loading) return;
    e.preventDefault();
    loading = true;
    const fallback = link.href;
    const original = document.createDocumentFragment();
    const scripts = template.dataset.scripts.split(' ');
    const content = template.content.cloneNode(true);
    const cover = document.createElement('div');
    cover.className = 'launch-cover'; cover.setAttribute('aria-hidden', 'true'); cover.inert = true;
    document.querySelectorAll('body > .top, body > main.static-page').forEach(el => {
      const rect = el.getBoundingClientRect(), copy = el.cloneNode(true);
      copy.removeAttribute('id'); copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      Object.assign(copy.style, { position: 'absolute', top: rect.top + 'px', left: rect.left + 'px', width: rect.width + 'px', margin: '0' });
      cover.appendChild(copy);
    });
    while (document.body.firstChild) original.appendChild(document.body.firstChild);
    document.body.appendChild(content);
    document.body.appendChild(cover);
    document.body.inert = true;
    document.documentElement.dataset.launchPractice = '1';
    document.documentElement.dataset.appLaunching = '1';
    try {
      for (const src of scripts) await load(src);
      if (!document.getElementById('sheet')?.classList.contains('open')) throw new Error('Practice did not open');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      cover.remove();
      document.body.inert = false;
      delete document.documentElement.dataset.appLaunching;
      const focus = document.querySelector('#sheet [data-focus], #sheet h2');
      if (focus) focus.focus({ preventScroll: true });
    } catch (err) {
      document.body.replaceChildren(original);
      document.body.inert = false;
      delete document.documentElement.dataset.launchPractice;
      delete document.documentElement.dataset.appLaunching;
      document.documentElement.classList.remove('lock', 'practice-open');
      location.assign(fallback);
    }
  });
})();

