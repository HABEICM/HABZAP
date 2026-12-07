# HABZAP

![CI](https://github.com/HABEICM/HABZAP/actions/workflows/build.yml/badge.svg)
![Latest release](https://img.shields.io/github/v/release/HABEICM/HABZAP?include_prereleases&label=%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%8F)
![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-blue)
![License](https://img.shields.io/github/license/HABEICM/HABZAP)

**Один интерфейс для всего обхода**: Zapret (обход DPI для Discord и YouTube), TG WS Proxy (Telegram) и игровые профили — с установкой, автообновлением и центром поддержки.

· [Сайт](https://habeicm.github.io/HABZAP/) · [Скачать](https://habeicm.github.io/HABZAP/download.html) · [Демо в браузере](https://habeicm.github.io/HABZAP/demo.html) · [Поддержка](https://habeicm.github.io/HABZAP/support.html)

## Возможности

- **Zapret** — запуск/остановка, выбор стратегий из дистрибутива Flowseal (general, ALT-варианты, FAKE TLS), Game Filter (TCP/UDP/TCP+UDP), IPSet Filter (none/loaded/any) — с мгновенным применением и подтверждением.
- **Telegram Proxy** — локальный MTProto→WebSocket прокси, автозапуск и статус соединения.
- **Игровые профили** — привязка игр к стратегиям, поиск, дублирование.
- **Поддержка прямо из приложения** — создание обращений со скриншотами, переписка, статусы.
- **Автообновление** — централизованный сервис версий (кэш 15 минут, без упора в лимиты GitHub API), проверка SHA-256.
- **Сезонные и светлая/тёмная темы.**

## Установка

1. Скачайте `HABZAP-Setup-x64.exe` со страницы [Скачать](https://habeicm.github.io/HABZAP/download.html).
2. Запустите — HABZAP установит себя и компоненты, ярлык появится на рабочем столе.
3. Нажмите «Запустить всё». Telegram-клиенту: прокси `127.0.0.1:1443`.

Требования: Windows 10/11 x64. Zapret требует прав администратора (приложение запросит при необходимости).

## Обновление и удаление

- Обновления приходят автоматически; старые версии остаются для отката в релизах GitHub.
- Удаление — через «Приложения Windows». Полное удаление стирает и профиль пользователя.

## Приватность

Анонимная телеметрия (HAB-логин, версии, события запуска) — отключается в настройках. Никаких паролей, содержимого файлов и истории сайтов. Подробнее: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

## Разработка

```
npm install && npm test   # 35 unit-тестов
npm run dist:user         # сборка установщика
```

Backend — Supabase (миграции в `server/supabase`), Edge Functions для баннеров и версий. Админ-панель: [/admin.html](https://habeicm.github.io/HABZAP/admin.html) (доступ только у владельца).

## Лицензия

Свои компоненты HABZAP — лицензия в [LICENSE](LICENSE). Zapret © Flowseal, TG WS Proxy — соответственно их лицензии, распространяются как есть.
