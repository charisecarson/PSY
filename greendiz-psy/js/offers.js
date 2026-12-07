(function () {
  'use strict';
  function bind(section, selector, handler) {
    section.querySelectorAll(selector).forEach(function (button) {
      button.hidden = false;
      button.addEventListener('click', function () { handler(button); });
    });
  }
  document.querySelectorAll('[data-gz-tariffs]').forEach(function (section) {
    section.classList.add('is-js');
    bind(section, '.gz-tariff-toggle', function (button) {
      const card = button.closest('.gz-tariff');
      const open = card.classList.toggle('is-open');
      button.setAttribute('aria-expanded', String(open));
    });
    bind(section, '.gz-tariff-why', function (button) {
      const open = button.closest('.gz-tariff-item').classList.toggle('is-why');
      button.setAttribute('aria-expanded', String(open));
    });
  });
  document.querySelectorAll('[data-gz-audit]').forEach(function (section) {
    section.classList.add('is-js');
    bind(section, '.gz-audit-toggle', function (button) {
      const open = section.classList.toggle('is-sketch');
      button.setAttribute('aria-expanded', String(open));
    });
  });
})();
