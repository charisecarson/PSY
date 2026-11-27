# interactive-src

Исходники, общий дизайн, сборка и документы интерактивов. Правила работы: `AGENTS.md` здесь и в корне.

| Путь | Назначение |
|---|---|
| `src/<слаг>.html`, `.css` | Редактируемые исходники |
| `ui/` | Общие стили и переменные |
| `scripts/` | Сборка, проверка реестра, тесты поведения |
| `catalog/`, `catalog.md` | Каталог и очередь, реестр, карточки выпусков |
| `docs/` | Контракт интерактивов, модель каталога, заметки о выпусках |
| `covers/` | Обложки для записей каталога |

Готовые файлы для сайта: `interactives/<слаг>/index.html`.

```sh
bash interactive-src/scripts/setup.sh
python3 interactive-src/scripts/build.py kompas-cennostej
python3 interactive-src/scripts/build.py --check kompas-cennostej
```
