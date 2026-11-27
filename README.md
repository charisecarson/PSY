# psy

Инструкции для ИИ: [AGENTS.md](AGENTS.md) и [interactive-src/AGENTS.md](interactive-src/AGENTS.md).

## Настройка окружения Codex (один раз)

1. Репозиторий `charisecarson/PSY`, ветка `main`.
2. Команда установки: `bash interactive-src/scripts/setup.sh`.
3. Доступ в интернет: пресет менеджеров пакетов и домены `cdn.playwright.dev`, `playwright.download.prss.microsoft.com`.
4. Проверочная задача, без изменения файлов: «Прочитай AGENTS.md и interactive-src/AGENTS.md. Запусти `node interactive-src/scripts/dyhatelnaya-pauza-dom.test.mjs`, выполни `git remote -v` и `git push --dry-run origin HEAD:main`. Сообщи результат».

Если проверка пуша не проходит, изменения попадают в `main` через PR из интерфейса Codex и слияние на GitHub.
