# Промпты для новых чатов

## Чат «Артборд»

```text
Проект: тема WordPress greendiz-psy, репозиторий charisecarson/PSY. Сначала прочитай CLAUDE.md в корне и interactive-src/design/README.md. Git: коммит и пуш сразу в main, перед пушем git fetch origin main.

Задача: развивать артборд эскизов интерактивов. Артефакт: https://claude.ai/artifact/319tMoDDdVKrK3TbC62sYd (версия 6). Исходники: interactive-src/design/board/ (сборка build_board.py, проверка check.js). Ты единственный, кто публикует этот артефакт (publish с url). Для проверки раскладки разрешено использовать Chromium и Playwright (require('playwright')), браузеры не устанавливать.

Решения лежат в CLAUDE.md и interactive-src/design/decisions.md. Я буду приносить замечания по дизайну и отклонения из чата, где переношу стили в CSS. Ты обновляешь артборд, публикуешь, записываешь решение в decisions.md и CLAUDE.md, коммитишь.

Открытые вопросы перечислены в decisions.md. Сейчас приоритет: варианты стартовых экранов (2–3, для выбора на каждый интерактив) и отдельный этап по колесу баланса.

Пиши кратко, на «ты», я — женщина. Если я задаю вопрос, сначала отвечай, а не действуй.
```

## Чат «CSS и интерактивы»

```text
Проект: тема WordPress greendiz-psy, репозиторий charisecarson/PSY. Сначала прочитай CLAUDE.md, interactive-src/README.md, interactive-src/docs/interaction-contract.md и interactive-src/design/README.md. Git: коммит и пуш сразу в main, перед пушем git fetch origin main.

Задача: перенести решения артборда (раздел про дизайн в CLAUDE.md, журнал interactive-src/design/decisions.md, артборд https://claude.ai/artifact/319tMoDDdVKrK3TbC62sYd, исходники interactive-src/design/board/) в interactive-src/ui/interactive.css и собрать первые интерактивы. Я пересоберу и перезалью все интерактивы, поэтому версий CSS не заводи: правь ui/interactive.css, и все пять существующих (kompas-cennostej, my-vdvoem, na-odnoy-storone, needs-checkup, personality-profile) нужно перевести на новый стиль в одном проходе. Артборд не публикуй и не правь: им владеет другой чат. Если в коде вышло иначе, чем в артборде, записывай в decisions.md раздел «Отклонения», я перенесу их в чат артборда.

Порядок: 1) токены и общие компоненты (один слой, без переопределений, правила CLAUDE.md); 2) пилоты: перевод одного существующего опросника или теста, новая практика «Дыхание 4–7–8», новый холст «Колесо баланса»; 3) остальные существующие интерактивы; 4) сборка build.py и проверки из CLAUDE.md. Файлы на сервер загружаю я, готовность файла и публикацию фиксируй раздельно. Визуальную приёмку делаю я. Chromium и Playwright без моего прямого поручения не запускай.

Пиши кратко, на «ты», я — женщина. Если я задаю вопрос, сначала отвечай, а не действуй.
```
