# interactive-src

Исходники, общий дизайн, сборка и документы интерактивов. Правила работы: `CLAUDE.md` в корне.

| Путь | Назначение |
|---|---|
| `src/<слаг>.html`, `.css` | Редактируемые исходники |
| `ui/` | Общие стили, переменные и шрифты |
| `scripts/` | Сборка, проверка реестра, тесты поведения |
| `catalog/`, `catalog.md` | Каталог и очередь, реестр, карточки выпусков |
| `docs/` | Контракт интерактивов, модель каталога, заметки о выпусках |
| `covers/` | Обложки для записей каталога |
| `dist/client/` | Версия для клиентских сайтов (не коммитится) |

Готовые файлы для сайта: `interactives/<слаг>/index.html`.

```sh
python3 interactive-src/scripts/build.py kompas-cennostej
python3 interactive-src/scripts/build.py --check
python3 interactive-src/scripts/build.py --target client
```
