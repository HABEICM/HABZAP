<div align="center">

<img src="docs/assets/banner.png" alt="HABZAP — Created by HABEICM" width="100%"/>

# HABZAP — Public Beta 1.0

**Бесплатное Windows-приложение, объединяющее [Zapret](https://github.com/Flowseal/zapret-discord-youtube) и [TG WS Proxy](https://github.com/Flowseal/tg-ws-proxy) под единым управлением.**

[Скачать установщик](https://github.com/HABEICM/HABZAP/releases/latest) · [Сайт](https://habeicm.github.io/HABZAP/) · [Сообщить о проблеме](https://t.me/hasimzq)

`Created by HABEICM`

</div>

---

> ⚠️ **Это открытая бета-версия.** Функции могут работать не во всех сетях и не со всеми играми. Возможны ошибки — сообщайте о них автору в Telegram [@hasimzq](https://t.me/hasimzq).

## Возможности

- **Одна кнопка** «Запустить всё» / «Остановить всё», выбор стратегии прямо на главной
- **Zapret**: оригинальные стратегии Flowseal, Game Filter, IPSet; работает в фоне — без окон консоли
- **Telegram Proxy**: официальный движок TgWsProxy, «Открыть в Telegram», работает без значка в трее — виден только HABZAP
- **Найти лучшую стратегию**: оригинальная тестовая утилита zapret, разбор реального отчёта
- **Игровые профили**: Dead by Daylight, Rust, CS2, Dota 2, PUBG, Apex Legends, Fortnite + свои игры
- **Системный трей**, сворачивание вместо закрытия, автозапуск Windows
- **Автообновления** приложения и компонентов (Zapret, TG WS Proxy) — независимо друг от друга
- **Реклама**: компактная полоса внизу, обновляется удалённо, без телеметрии
- Тёмная / светлая / системная тема, отключение анимаций

## Системные требования

- Windows 10/11 x64
- Права администратора для запуска Zapret (стандартный запрос UAC)
- ~350 МБ на диске после установки

## Установка

1. Скачайте `HABZAP-Setup-x64.exe` со страницы [Releases](https://github.com/HABEICM/HABZAP/releases/latest)
2. Запустите и нажмите **«Установить»** — ярлыки создадутся автоматически
3. Откройте HABZAP и нажмите **«Запустить всё»**

Portable-версия: `HABZAP-Portable-x64.exe` — без установки.

Удаление: **Настройки → Удалить HABZAP полностью** (с сохранением или полным удалением данных) либо «Программы и компоненты» Windows.

> Антивирусы могут помечать WinDivert как RiskTool — это известная реакция на zapret, средство не является вирусом. Добавьте папку HABZAP в исключения; отключать антивирус полностью не нужно.

## Скриншоты

| | |
|---|---|
| ![Главная](docs/screenshots/home.png) | ![Zapret](docs/screenshots/zapret.png) |

## Как это устроено

```
HABZAP (Electron)
├─ ZapretManager        — скрытый запуск оригинальных general*.bat, статус winws
├─ TelegramProxyManager — headless-движок tg-ws-proxy (без своего трея)
├─ StrategyTester       — utils/test zapret.ps1 из оригинального дистрибутива
├─ GameProfilesManager  — профили игр → стратегии
├─ UpdateManager        — GitHub Releases: HABZAP / Flowseal zapret / tg-ws-proxy
├─ Ads                 — удалённый манифест, SHA-256, offline-кэш
└─ Tray / Settings / Logging
```

Оригинальные файлы zapret не изменяются. Лицензии: zapret — MIT (© bol-van, © Flowseal), WinDivert — LGPL-3.0/GPL-2.0 (© basil00), TG WS Proxy — MIT (© Flowseal). HABZAP — MIT (© HABEICM): [LICENSE](LICENSE), [PRIVACY](PRIVACY.md), [SECURITY](SECURITY.md).

## Сборка из исходников

```bash
npm install
npm test             # unit-тесты
npm run qa:ui        # UI-аудит: скриншоты + проверка наложений
npm run dist:user    # публичная сборка → dist/
npm run dist:admin   # административная сборка (только для владельца)
```

## Реклама

Рекламное место — одна компактная полоса в главном окне. Форматы: PNG, JPG, JPEG, GIF, WebP, SVG, MP4, WebM (видео без звука, по кругу). Материалы загружаются с проверкой SHA-256 по HTTPS-манифесту; исполнение кода из рекламы невозможно; телеметрии нет.

**Размещение рекламы:** Telegram [@hasimzq](https://t.me/hasimzq).

---

<div align="center"><i>Created by HABEICM</i></div>
