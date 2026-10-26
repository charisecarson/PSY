# Greendiz Psy

WordPress-тема в папке `greendiz-psy`. PHP 8+, WP 6.4+, без сборки: CSS и JS лежат как есть в `css/` и `js/`.

## Git

- Коммитить и пушить сразу в `main`: без feature-веток и PR (решение владелицы, 2026-10-26).
- Перед пушем `git fetch origin main`; при расхождении сделать rebase.
- Сообщения коммитов короткие, на английском.

## Устройство

- Модули лежат в `inc/` и подключаются списком в `functions.php`.
- Версия ассета считается по `filemtime` (`gdpsy_asset_version`).
- Концепты (`inc/concepts.php`) и интерактивы (`inc/interactive.php`) рендерятся с оболочкой темы в shadow DOM.
- CSS для shadow DOM собирает `gdpsy_shadow_css` (`inc/enqueue.php`) из `styles`, `theme`, `concept`: заменяет `html` на `:host` и переименовывает шрифты. Новые селекторы вида `html[...]` в этих файлах проверять именно в этом контексте.

## Концепты и интерактивы

- Концепт лежит папкой `wp-content/concepts/<slug>/index.html`, интерактив: `wp-content/interactives/<slug>/index.html`. Старые одиночные `<slug>.html` не читаются.
- Остальные файлы (css, js, img, video) лежат рядом в любых подпапках и подключаются из `index.html` относительными путями.
- Тема переписывает относительные пути в `src`, `href`, `srcset`, `poster`, `data`, `url()` на адрес папки (`gdpsy_demo_html` в `inc/helpers.php`). Ссылки `<a>` и пути в `@import` не трогаются.
- Пути, которые JS собирает сам (`fetch`, `new Audio`, `img.src =`), считаются от адреса страницы. В таком коде брать адрес от скрипта: `new URL('x.json', import.meta.url)` в модулях, `document.currentScript.src` в обычных скриптах.
