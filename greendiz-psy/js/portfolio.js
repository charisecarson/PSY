(function () {
  'use strict';
  const archive = document.querySelector('.gz-archive');
  if (!archive) return;
  const offers = JSON.parse(archive.dataset.offers);
  const cards = Array.from(archive.querySelectorAll('[data-case-type]'));
  const links = Array.from(archive.querySelectorAll('[data-case-filter]'));
  const picker = archive.querySelector('#gz-archive-picker');
  const custom = archive.querySelector('#gz-archive-custom');
  const grid = archive.querySelector('#gz-archive-grid');
  const empty = archive.querySelector('#gz-archive-empty');
  const status = archive.querySelector('#gz-archive-status');
  const discuss = archive.querySelector('#gz-archive-discuss');
  const compact = window.matchMedia('(max-width: 1100px)');
  const valid = (value) => Object.hasOwn(offers, value) ? value : 'all';
  let type = valid(new URL(window.location.href).searchParams.get('case-type'));
  function syncDisclosure() {
    [picker, custom].forEach((details) => {
      details.open = !compact.matches;
      details.querySelector('summary').tabIndex = compact.matches ? 0 : -1;
      details.dispatchEvent(new Event('gz-details-reset'));
    });
  }
  function render(animate = true) {
    let count = 0;
    cards.forEach((card) => {
      card.hidden = type !== 'all' && card.dataset.caseType !== type;
      if (!card.hidden) count++;
    });
    links.forEach((link) => {
      if (link.dataset.caseFilter === type) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    grid.hidden = count === 0;
    empty.hidden = count > 0;
    picker.hidden = type === 'project';
    custom.hidden = type !== 'project';
    status.textContent = 'Показано ' + (type === 'project' ? 'проектов' : type === 'consept' ? 'концептов' : 'работ') + ': ' + count;
    const offer = offers[type];
    archive.querySelector('#gz-archive-offer-title').textContent = offer[0];
    archive.querySelector('#gz-archive-offer-copy').textContent = offer[1];
    discuss.textContent = offer[2] + ' ↗';
    discuss.dataset.contactPreset = offer[3];
    if (animate) {
      [archive.querySelector('.gz-archive-results'), archive.querySelector('.gz-archive-offer'), type === 'project' ? custom : picker].forEach((element) => {
        if (typeof element.animate !== 'function') return;
        element.getAnimations().forEach((animation) => animation.cancel());
        element.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 360, easing: 'cubic-bezier(.22,.61,.36,1)' });
      });
    }
  }
  function change(next) {
    type = valid(next);
    render();
    const url = new URL(window.location.href);
    url.searchParams.delete('case-type');
    if (type !== 'all') url.searchParams.set('case-type', type);
    if (url.href !== window.location.href) window.history.pushState(null, '', url);
  }
  links.forEach((link) => link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    change(link.dataset.caseFilter);
  }));
  archive.querySelector('[data-filter-reset]').addEventListener('click', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    change('all');
    links[0].focus({ preventScroll: true });
  });
  [picker, custom].forEach((details) => details.querySelector('summary').addEventListener('click', (event) => {
    if (!compact.matches) event.preventDefault();
  }));
  compact.addEventListener('change', syncDisclosure);
  window.addEventListener('popstate', () => {
    type = valid(new URL(window.location.href).searchParams.get('case-type'));
    render();
  });
  syncDisclosure();
  render(false);
})();
