(() => {
  'use strict';
  const page = document.querySelector('[data-practice]');
  if (!page) return;
  const id = page.dataset.practice;
  const fav = page.querySelector('[data-static-fav]');
  const hide = page.querySelector('[data-static-hide]');
  const share = page.querySelector('[data-static-share]');
  const status = page.querySelector('[data-static-status]');
  const message = text => { status.hidden = false; status.textContent = text; };
  const state = {};
  const read = key => {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(value)) throw new Error('invalid list');
    return value.filter(x => typeof x === 'string');
  };
  const sync = () => {
    try {
      const on = read('vdoh-fav').includes(id), hidden = read('vdoh-hidden').includes(id);
      state['vdoh-fav'] = on; state['vdoh-hidden'] = hidden;
      fav.setAttribute('aria-pressed', String(on));
      fav.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное');
      hide.textContent = hidden ? 'Вернуть в подборки' : 'Не моё — не показывать в подборках';
      fav.disabled = hide.disabled = false;
    } catch (err) { fav.disabled = hide.disabled = true; }
  };
  const toggle = key => {
    const add = !state[key];
    const commit = () => {
      try {
        const values = read(key), raw = JSON.stringify(add ? [...values.filter(x => x !== id), id] : values.filter(x => x !== id));
        localStorage.setItem(key, raw);
        if (localStorage.getItem(key) !== raw) throw Error();
        sync();
        if (key === 'vdoh-hidden') message(add ? 'Больше не покажем её в подборках. Вернуть можно внизу раздела «Практики».' : 'Практика снова в подборках.');
      } catch (err) { sync(); message('Не удалось сохранить изменение. Попробуй ещё раз.'); }
    };
    if (navigator.locks?.request) return navigator.locks.request(`vdoh-list:${key}`, commit).catch(() => message('Не удалось сохранить изменение. Попробуй ещё раз.'));
    commit();
  };
  fav.addEventListener('click', () => toggle('vdoh-fav'));
  hide.addEventListener('click', () => toggle('vdoh-hidden'));
  share.disabled = false;
  share.addEventListener('click', async () => {
    const url = document.querySelector('link[rel="canonical"]').href;
    if (navigator.share) {
      try { await navigator.share({ title: 'Вдох', text: `${page.dataset.title} — практика на «Вдохе».`, url }); } catch (err) {}
      return;
    }
    try { await navigator.clipboard.writeText(url); message('Ссылка скопирована. Её можно вставить в любой мессенджер.'); }
    catch (err) { message('Скопируй ссылку из адресной строки: ' + url); }
  });
  addEventListener('storage', () => { if (document.contains(page)) sync(); });
  sync();
})();
