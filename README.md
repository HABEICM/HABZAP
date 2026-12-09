<p align="center">
  <img src="site/assets/img/icon-512.png" width="120" alt="Логотип HABZAP">
</p>

<h1 align="center">HABZAP</h1>

<p align="center">
  <b>Управление сетевыми инструментами и подключениями в одном приложении</b><br>
  Бесплатное Windows-приложение: Zapret, Telegram-прокси и игровые профили — под единым управлением.
</p>

<p align="center">
  <img src="https://github.com/HABEICM/HABZAP/actions/workflows/build.yml/badge.svg" alt="CI">
  <img src="https://img.shields.io/github/v/release/HABEICM/HABZAP?include_prereleases&label=%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%8F" alt="Версия">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-blue" alt="Платформа">
  <img src="https://img.shields.io/github/license/HABEICM/HABZAP" alt="Лицензия">
</p>

<p align="center">
  <a href="https://habeicm.github.io/HABZAP/">Сайт</a> ·
  <a href="https://habeicm.github.io/HABZAP/download.html">Скачать</a> ·
  <a href="https://habeicm.github.io/HABZAP/demo.html">Демо</a> ·
  <a href="https://habeicm.github.io/HABZAP/contacts.html">Поддержка</a> ·
  <a href="https://habeicm.github.io/HABZAP/faq.html">FAQ</a>
</p>

---

## Скриншоты

| | |
|---|---|
| ![Главный экран HABZAP — кнопка питания, быстрый статус и проверка сети](docs/screenshots/page-home.png) | ![Раздел Zapret в HABZAP: стратегии, Game Filter и IPSet](docs/screenshots/page-zapret.png) |
| **Главная** — Liquid Glass интерфейс, запуск в 1 клик, радар задержек сети и `Ctrl+K` | **Zapret** — выбор и быстрые фильтры стратегий (`ALT`, `FAKE TLS`), Game Filter и IPSet |
| ![Раздел Telegram Proxy в HABZAP](docs/screenshots/page-tgproxy.png) | ![Поиск лучшей стратегии Zapret в HABZAP](docs/screenshots/page-testing.png) |
| **Telegram Proxy** — статус, смена порта (защита от WinError 10048) и журнал | **Тестирование** — проверка стратегий на реальных целях |
| ![Игровые профили HABZAP](docs/screenshots/page-profiles.png) | ![Раздел обновлений HABZAP](docs/screenshots/page-updates.png) |
| **Игровые профили** — привязка игр, импорт/экспорт, автопереключение | **Обновления** — HABZAP, Zapret и TG WS Proxy отдельно |
| ![Настройки HABZAP: оформление, поведение, приватность](docs/screenshots/page-settings.png) | ![Центр поддержки HABZAP](docs/screenshots/page-support.png) |
| **Настройки** — фирменный лайм и сезонные темы, автозапуск, диагностика | **Поддержка** — быстрые решения, тикеты и чат прямо в приложении |

## Что такое HABZAP

HABZAP — бесплатное Windows-приложение с открытым исходным кодом, которое объединяет под одним интерфейсом несколько сетевых инструментов. Вместо ручного запуска bat-файлов и консолей вы выбираете стратегию и нажимаете одну кнопку «Запустить всё»: приложение управляет компонентами, показывает статусы и следит за обновлениями.

В основе — два компонента. **Zapret** (проект [Flowseal/zapret-discord-youtube](https://github.com/Flowseal/zapret-discord-youtube)) — обход замедления DPI для Discord, YouTube и других сервисов; HABZAP запускает его оригинальные стратегии без изменений и добавляет удобное управление: переключение стратегий, Game Filter, IPSet Filter, диагностику и поиск лучшей стратегии для вашей сети. **Telegram Proxy** (проект [Flowseal/tg-ws-proxy](https://github.com/Flowseal/tg-ws-proxy)) — локальный MTProto→WebSocket-прокси для ускорения Telegram Desktop; HABZAP запускает его на `127.0.0.1:1443` и даёт кнопку «Открыть в Telegram», чтобы подключение добавилось автоматически.

Помимо этого в приложении есть игровые профили (привязка игр к стратегиям), центр поддержки прямо из приложения, автообновления всех трёх компонентов с проверкой SHA-256 и системный трей. HABZAP не связан с Discord, Telegram и авторами указанных компонентов — это независимая оболочка с благодарностью к их авторам.

> **Важно.** HABZAP находится в открытой бете. Обход замедления зависит от вашего провайдера, региона и самих сервисов: ни один инструмент не гарантирует работу во всех сетях и со всеми играми.

## Возможности

- **Главная, Liquid Glass и палитра команд (`Ctrl+K`)** — интерфейс с оптическим эффектом «жидкого стекла», единая кнопка запуска/остановки, быстрые пресеты (игровой фильтр, сводная диагностика системы), радар задержек сервисов (Discord, YouTube, Telegram Web, Cloudflare) с автомониторингом и мгновенное переключение стратегий через `Ctrl+K`.
- **Zapret** — запуск/остановка/перезапуск стратегий из дистрибутива Flowseal (без изменений), быстрые чипсы-фильтры (`ALT`, `FAKE TLS`, `SIMPLE`), «Диагностика Zapret» и «Восстановить стандартные настройки».
- **Game Filter и IPSet Filter** — переключение режимов (выкл / TCP / UDP / TCP+UDP и none / loaded / any) с мгновенным применением и подтверждением статусом.
- **Telegram Proxy** — локальный MTProto→WS-прокси, кнопка «Открыть в Telegram», настройка порта, защита от конфликта портов (`WinError 10048`) с подбором свободного порта в 1 клик, журнал и перезапуск.
- **Игровые профили** — привязка игр к стратегиям zapret, экспорт/импорт в JSON и опциональное автопереключение стратегии при запуске игры.
- **Тестирование стратегий** — «Найти лучшую стратегию» запускает оригинальную утилиту zapret и сохраняет отчёт по фактическим результатам.
- **Автообновления** — три независимых источника (HABZAP, Zapret, TG WS Proxy), проверка по интервалу (1–24 ч), подтверждение перед установкой, резервная копия перед обновлением, проверка SHA-256.
- **Центр поддержки** — быстрые карточки решений (FAQ), создание обращений со скриншотами и вставкой диагностики системы, ответы автора прямо в приложении.
- **Настройки** — светлая/тёмная/системная тема, эффект «Жидкое стекло», фирменная палитра и 4 сезонных оформления, автозапуск с Windows, сворачивание в трей, уведомления, копирование диагностики и журнал с автоматическим скрытием секретов.
- **Системный трей** — запуск/остановка компонентов из меню трея, статус в подсказке.

## Установка и быстрый старт

1. Скачайте **HABZAP-Setup-x64.exe** со страницы [Скачать](https://habeicm.github.io/HABZAP/download.html) или напрямую из [последнего релиза](https://github.com/HABEICM/HABZAP/releases/latest/download/HABZAP-Setup-x64.exe).
   - Вариант без установки: **HABZAP-Portable-x64.exe** из того же релиза — распаковывать ничего не нужно, просто запустите.
   - Контрольную сумму можно сверить с `SHA256SUMS.txt` из релиза: `Get-FileHash .\HABZAP-Setup-x64.exe -Algorithm SHA256`.
2. Запустите установщик — установка идёт в профиль пользователя (`%LOCALAPPDATA%\Programs\HABZAP`), права администратора для установки не нужны.
3. Откройте HABZAP, выберите стратегию в карточке Zapret и нажмите **«Запустить всё»**.
4. Подтвердите запрос прав администратора (UAC) — он нужен драйверу WinDivert. Это нужно **один раз**: HABZAP регистрирует задачу планировщика, и все последующие запуски проходят без запроса прав.
5. Для Telegram: откройте раздел **Telegram Proxy** и нажмите «Открыть в Telegram» — прокси `127.0.0.1:1443` добавится автоматически.

> **Антивирус.** WinDivert (драйвер zapret) иногда помечается как RiskTool — это известная реакция на перехват трафика, не вирус. Если запуск блокируется, добавьте папку HABZAP в исключения антивируса.

## Системные требования

- Windows 10 или 11, x64
- ~350 МБ на диске
- Подключение к интернету — для обновлений и загрузки баннеров (самим zapret не требуется)

## Обновление и удаление

- **Обновления** приходят в приложении (раздел «Обновления»): HABZAP, Zapret и TG WS Proxy обновляются независимо, перед установкой создаётся резервная копия, файлы проверяются по SHA-256. Прошлые версии остаются на странице [Releases](https://github.com/HABEICM/HABZAP/releases).
- **Удаление** — два пути:
  - внутри приложения: **Настройки → «Удалить HABZAP полностью»** — с сохранением настроек или с полным удалением данных;
  - средствами Windows: **Параметры → Приложения → HABZAP → Удалить** (`Uninstall HABZAP.exe`).

## Приватность

HABZAP отправляет только **анонимную телеметрию**: случайный идентификатор установки (HAB-ID), версии компонентов и события запусков/ошибок/обновлений — это помогает автору видеть сбои. В телеметрии нет паролей, личных данных, содержимого файлов и истории посещений. Отключить её можно одним переключателем: **Настройки → «Анонимная статистика»**. Подробности: [PRIVACY.md](PRIVACY.md).

## Безопасность

Рендерер изолирован (`contextIsolation`, `sandbox`), IPC-команды валидируются, загрузки идут только по HTTPS с доверенных хостов с проверкой SHA-256, приложение не отключает антивирус и UAC и не исполняет удалённый код. Полная политика и контакты для ответственного раскрытия уязвимостей — в [SECURITY.md](SECURITY.md): пишите автору в Telegram [@hasimzq](https://t.me/hasimzq) и не публикуйте детали уязвимости до исправления.

## Архитектура и структура репозитория

```
src/
  main/          главный процесс Electron (main.js, core/, managers/)
  preload/       мост IPC между главным процессом и интерфейсом
  renderer/      интерфейс (js/pages/* — 10 разделов, styles/, assets/)
tests/           модульные тесты (node:test)
server/          серверная часть: SQL-миграции и функции Supabase (server/supabase),
                 воркер баннеров (server/worker), инструкции деплоя (server/DEPLOY.md)
site/            публичный сайт на GitHub Pages
docs/            скриншоты и руководство владельца (docs/OWNER-GUIDE/)
tools/           вспомогательные утилиты
.github/         workflows (сборка и деплой сайта), шаблоны issue
```

## Разработка

```bash
npm install          # зависимости (Electron 33)
npm start            # запуск в режиме разработки
npm test             # модульные тесты: 35 тестов, node --test
npm run dist:user    # сборка установщика: HABZAP-Setup-x64.exe + HABZAP-Portable-x64.exe
```

Тесты используют встроенный раннер Node.js (`node --test`); все 35 тестов должны проходить перед Pull Request. Подробнее о вкладе — [CONTRIBUTING.md](CONTRIBUTING.md).

## Поддержка

- [Центр поддержки на сайте](https://habeicm.github.io/HABZAP/contacts.html) и [FAQ](https://habeicm.github.io/HABZAP/faq.html)
- Центр поддержки прямо в приложении (раздел «Поддержка»)
- [GitHub Issues](https://github.com/HABEICM/HABZAP/issues) — ошибки и предложения (есть шаблоны)
- Telegram автора: [@hasimzq](https://t.me/hasimzq)

## История изменений

См. [CHANGELOG.md](CHANGELOG.md).

## Лицензия

Собственный код HABZAP — [MIT License](LICENSE) © HABEICM.

## Благодарности

- [Flowseal/zapret-discord-youtube](https://github.com/Flowseal/zapret-discord-youtube) — Zapret: MIT, © bol-van и © Flowseal. Бинарные файлы zapret и WinDivert (LGPL v3 / GPL v2, © basil00) распространяются без изменений.
- [Flowseal/tg-ws-proxy](https://github.com/Flowseal/tg-ws-proxy) — TG WS Proxy: MIT, © Flowseal.

HABZAP — независимый проект. Не является официальным продуктом Discord, Telegram или Flowseal.
