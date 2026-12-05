# Система обновлений

## Три независимых источника (`src/main/managers/updateManager.js`)

| Ключ | Репозиторий | Что ставится | Куда |
|---|---|---|---|
| `habzap` | HABEICM/HABZAP | `HABZAP-Setup-x64.exe` | NSIS `/S` поверх, затем перезапуск |
| `zapret` | Flowseal/zapret-discord-youtube | `*.zip` (не win7/32bit/arm) | `%APPDATA%\HABZAP\components\zapret` |
| `tgws` | Flowseal/tg-ws-proxy | `TgWsProxy*.exe` | `%APPDATA%\HABZAP\components\tgws` |

Обновлённые копии живут в профиле пользователя и перекрывают встроенные (`prefer(components, resources)`), поэтому обновления не требуют прав администратора и не ломают установку.

## Сценарий Zapret (полный, проверен на 1.10.4 → 2.0.0)

1. Остановка zapret (освобождение winws.exe).
2. Загрузка zip (HTTPS, только GitHub) с проверкой SHA-256 (если релиз даёт digest).
3. Распаковка в `cache/zapret-new` (PowerShell Expand-Archive, таймаут 180 c).
4. Валидация структуры: `service.bat` + `bin/` обязательны; LICENSE восстанавливается из встроенной копии.
5. Бэкап текущей активной копии → `backups/zapret-<timestamp>/`.
6. `installSwap`: создание родителя (`components/` — фикс ENOENT), `target→.old`, `inner→target`, при неудаче rename — copy+verify; верификация `service.bat` после установки; откат из `.old` при любом сбое.
7. Маркер версии `.habzap-version`, очистка temp/zip.
8. Рестарт прежней стратегии (если работал).

## Сценарий TGWS

Остановка движка → загрузка exe в `.part` → SHA-256 → атомарный rename → маркер. Движок HABZAP (`TgWsProxy-engine.exe`) обновляется вместе с самим HABZAP (входит в сборку); официальный exe — fallback-двоичный файл.

## Сценарий HABZAP

Скачивание Setup → SHA-256 → запуск `/S` detached → app.quit(). NSIS сам завершает процессы и переносит настройки (userData не трогается).

## Защита

- Источники: только `github.com`/`objects.githubusercontent.com` (assertTrustedHttps).
- Версии: semver с prerelease (`2.0.0-beta.1 > 1.0.0-beta.8`, релиз > беты).
- Инфо из renderer проходит `validateInfo` (host+path+version).
- Одно обновление одновременно на компонент (`_inFlight`).

## Как выпустить обновление (владельцу)

1. Внести изменения → `npm test` (35 тестов) → bump `package.json` → commit.
2. `git tag -a vX.Y.Z -m "..." && git push origin main vX.Y.Z`.
3. CI (`build.yml`): тесты → изоляция ADMIN → сборка NSIS+Portable → SHA256SUMS → Release.
4. Проверить релиз (Setup/Portable/SHA256SUMS) и карточку на сайте.

## Восстановление предыдущей версии

Автоматически при сбое (rollback из `.old`). Вручную: `%APPDATA%\HABZAP\backups\<компонент>-<дата>\` — скопировать содержимое обратно в `components/<компонент>` (при остановленном приложении).

## Проверка контрольных сумм

`SHA256SUMS.txt` в релизе содержит хеши всех файлов. Локально: `Get-FileHash <файл> -Algorithm SHA256` и сравнить со строкой в файле.
