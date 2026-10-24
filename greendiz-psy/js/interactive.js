'use strict';
(() => {
  const scope = window.GdpsyThemeScope || document;
  const key = 'gdpsy-interactive-selection';
  const buttons = [...scope.querySelectorAll('[data-interactive-save]')];
  const form = scope.querySelector('.gz-interactive-filter');
  const filter = scope.querySelector('[data-interactive-selection]');
  const status = document.createElement('p');
  status.className = 'gz-interactive-selection-status';
  status.setAttribute('role', 'status');
  (form || scope.querySelector('.gz-interactive-hero') || buttons[0]?.parentElement)?.append(status);
  const normalize = ids => [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))].slice(0, 1000);
  const order = scope.querySelector('[data-interactive-order]');
  let titles = {};
  try { titles = JSON.parse(order?.dataset.interactiveTitles || '{}'); } catch { titles = {}; }
  let ids = [];
  function syncOrder() {
    if (!order) return;
    const names = ids.map(id => titles[id]).filter(name => typeof name === 'string' && name !== '');
    order.hidden = names.length === 0;
    order.dataset.contactPreset = names.length
      ? `Здравствуйте, Анастасия! Хочу заказать интерактивы: ${names.map(name => `«${name}»`).join(', ')}.`.slice(0, 4900)
      : '';
  }
  function read() {
    let value;
    try { value = JSON.parse(localStorage.getItem(key) || '[]'); }
    catch (error) { if (error instanceof SyntaxError) return []; throw error; }
    return Array.isArray(value) ? normalize(value) : [];
  }
  function sync() {
    buttons.forEach(button => {
      const saved = ids.includes(Number(button.dataset.interactiveSave));
      button.hidden = false;
      button.setAttribute('aria-pressed', String(saved));
      const label = saved ? 'Убрать из подборки' : 'В подборку';
      if (button.hasAttribute('data-save-icon')) {
        button.setAttribute('aria-label', label);
        button.title = label;
      } else button.textContent = label;
    });
    if (filter) filter.hidden = false;
    syncOrder();
    const input = form?.querySelector('[name="selection_ids"]');
    if (input) {
      input.value = ids.join(',');
      input.disabled = !filter?.querySelector('input').checked;
    }
  }
  function submitSelection() {
    sync();
    if (form && filter?.querySelector('input').checked) form.requestSubmit();
  }
  try { ids = read(); sync(); }
  catch { status.textContent = 'Подборка недоступна: браузер ограничил локальное хранилище.'; }
  buttons.forEach(button => button.addEventListener('click', () => {
    try {
      ids = read();
      const id = Number(button.dataset.interactiveSave);
      if (!ids.includes(id) && ids.length >= 1000) {
        status.textContent = 'В подборке уже 1000 интерактивов. Сначала уберите ненужные.';
        return;
      }
      const next = ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];
      localStorage.setItem(key, JSON.stringify(next));
      ids = next;
      sync();
      status.textContent = ids.includes(id) ? 'Добавлено в подборку этого браузера.' : 'Удалено из подборки.';
      submitSelection();
    } catch { status.textContent = 'Не удалось изменить подборку. Проверьте доступ к локальному хранилищу.'; }
  }));
  filter?.querySelector('input').addEventListener('change', () => {
    sync();
    form.requestSubmit();
  });
  form?.addEventListener('submit', sync);
  let applyTimer = 0;
  form?.querySelectorAll('.gz-interactive-options input').forEach(input => input.addEventListener('change', () => {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(() => form.requestSubmit(), 400);
  }));
  const panel = scope.querySelector('.gz-interactive-panel');
  if (panel) {
    const desktop = window.matchMedia('(min-width: 1101px)');
    const summary = panel.querySelector('summary');
    summary.addEventListener('click', event => { if (desktop.matches) event.preventDefault(); });
    const syncPanel = () => {
      if (!desktop.matches && panel.querySelector('.gz-quiet-details-content').contains(document.activeElement)) summary.focus({ preventScroll: true });
      panel.dispatchEvent(new Event('gz-details-reset'));
      panel.open = desktop.matches;
    };
    const fitPanel = () => {
      panel.style.top = desktop.matches ? `${Math.min(24, window.innerHeight - panel.offsetHeight - 24)}px` : '';
    };
    desktop.addEventListener('change', () => { syncPanel(); fitPanel(); });
    panel.addEventListener('toggle', fitPanel, true);
    window.addEventListener('resize', fitPanel);
    syncPanel();
    fitPanel();
  }
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    try { ids = read(); sync(); submitSelection(); } catch { /* Keep the current page usable. */ }
  });
  if (filter?.querySelector('input').checked) {
    const submitted = new URL(location.href).searchParams.get('selection_ids') || '';
    if (submitted !== ids.join(',')) submitSelection();
  }
})();
