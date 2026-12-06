'use strict';
const fs = require('fs');
// README: current, honest, structured.
const readme = `# HABZAP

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

1. Скачайте \`HABZAP-Setup-x64.exe\` со страницы [Скачать](https://habeicm.github.io/HABZAP/download.html).
2. Запустите — HABZAP установит себя и компоненты, ярлык появится на рабочем столе.
3. Нажмите «Запустить всё». Telegram-клиенту: прокси \`127.0.0.1:1443\`.

Требования: Windows 10/11 x64. Zapret требует прав администратора (приложение запросит при необходимости).

## Обновление и удаление

- Обновления приходят автоматически; старые версии остаются для отката в релизах GitHub.
- Удаление — через «Приложения Windows». Полное удаление стирает и профиль пользователя.

## Приватность

Анонимная телеметрия (HAB-логин, версии, события запуска) — отключается в настройках. Никаких паролей, содержимого файлов и истории сайтов. Подробнее: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

## Разработка

\`\`\`
npm install && npm test   # 35 unit-тестов
npm run dist:user         # сборка установщика
\`\`\`

Backend — Supabase (миграции в \`server/supabase\`), Edge Functions для баннеров и версий. Админ-панель: [/admin.html](https://habeicm.github.io/HABZAP/admin.html) (доступ только у владельца).

## Лицензия

Свои компоненты HABZAP — лицензия в [LICENSE](LICENSE). Zapret © Flowseal, TG WS Proxy — соответственно их лицензии, распространяются как есть.
`;
fs.writeFileSync('README.md', readme, 'utf8');
console.log('README.md written:', readme.length);

// cleanup: remove abandoned Cloudflare worker duplicate + old patch scripts
const remove = [];
if (fs.existsSync('server/worker')) { fs.rmSync('server/worker', { recursive: true, force: true }); remove.push('server/worker (abandoned Cloudflare variant)'); }
fs.readdirSync('tools').filter((f) => f.startsWith('_')).forEach((f) => { fs.rmSync('tools/' + f, { force: true }); remove.push('tools/' + f); });
if (fs.existsSync('server/dist-recovery')) fs.rmSync('server/dist-recovery', { recursive: true, force: true });
console.log('removed:', remove.length ? remove.join(', ') : 'nothing');

// SECURITY.md + PRIVACY.md quick check/create
if (!fs.existsSync('SECURITY.md')) { fs.writeFileSync('SECURITY.md', '# Безопасность\n\nСообщения об уязвимостях — через [Support](https://habeicm.github.io/HABZAP/support.html) или GitHub Issues с меткой security. Публичное раскрытие — после исправления.\n'); console.log('SECURITY.md created'); }
if (!fs.existsSync('PRIVACY.md')) { fs.writeFileSync('PRIVACY.md', '# Приватность\n\nHABZAP собирает ТОЛЬКО: анонимный HAB-логин (производный от случайного ID установки), версии компонентов, обезличенные события запуска/ошибок. Это можно отключить в настройках (Анонимная статистика). Мы НЕ собираем: пароли, содержимое файлов, историю сайтов, личные данные Windows.\n'); console.log('PRIVACY.md created'); }