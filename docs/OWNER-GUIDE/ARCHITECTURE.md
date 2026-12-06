# Архитектура HABZAP

```
┌─────────────────────────────┐        ┌──────────────────────────────┐
│  Desktop (Electron, Win)    │ HTTPS  │  Backend (Node/Express)      │
│  ┌───────────────────────┐  │──────▶│  ├ /api/client/*  (public)   │
│  │ Main process          │  │       │  ├ /api/admin/*   (session)  │
│  │ ├ zapretManager       │  │       │  ├ /api/ads/decision         │
│  │ │  └ winws/winws2.exe │  │       │  ├ SQLite (data/habzap.db)   │
│  │ ├ tgwsManager         │  │       │  │   installs, events,       │
│  │ │  └ TgWsProxy-engine │  │       │  │   campaigns, impressions  │
│  │ ├ updateManager       │  │       │  ├ banners/ (uploads)        │
│  │ ├ adManager           │──┘       │  └ admin.html (SPA)          │
│  │ ├ settings/logger     │          └──────────────────────────────┘
│  │ └ preload (IPC bridge)│
│  └─ Renderer (vanilla JS)│          ┌──────────────────────────────┐
│     pages/*.js           │  HTTPS   │  GitHub                      │
│     themes + seasons.css │──────▶   │  ├ Releases (HABZAP сборки)  │
└─────────────────────────────┘          │  ├ Releases (zapret, tgws)   │
                                         │  ├ repo ads/manifest.json    │
┌─────────────────────────────┐          │  └ Pages (статический сайт)  │
│  Сайт (GitHub Pages)        │          └──────────────────────────────┘
│  index/download/zapret/…    │
│  version auto-fill from API │
└─────────────────────────────┘
```

## Desktop

- **Main** (`src/main/`): окна/трей, IPC, менеджеры. Каждый менеджер автономен:
  - `zapretManager` — парсит `general*.bat`, запускает `winws.exe`/`winws2.exe` скрыто (runHiddenElevated), владеет своими PID, останавливает только свои процессы.
  - `tgwsManager` — запускает headless `TgWsProxy-engine.exe` (fallback: официальный GUI exe), конфиг в `%APPDATA%\TgWsProxy\config.json`.
  - `updateManager` — три независимых источника (HABZAP/Zapret/TGWS): проверка semver с prerelease, загрузка, SHA-256, распаковка, `installSwap` (rename + copy-fallback, верификация, откат), бэкапы в `backups/`.
  - `adManager` — манифест `ads/manifest.json` (GitHub, HTTPS-only), кэш с индексом (`ad-cache.json`), SHA-256 баннеров, fallback-баннер, ротация по приоритету. Сервер-контролируемая: без пользовательского тумблера.
  - `settings` — whitelist ключей (unknown игнорируются → миграция старых значений бесплатна).
- **Preload** (`src/preload/`): contextBridge + whitelist каналов/событий; никаких node-глобалов.
- **Renderer** (`src/renderer/`): vanilla JS, страницы `pages/*.js`, дизайн-система `theme.css` (Signal: ink #0B0F14 / lime #C6F432) + `seasons.css` (4 сезона; акценты для обеих тем, поверхности — только тёмная).

## Backend

`Supabase (server/supabase)` — единственный процесс: API + SQLite + статика админки. Схема и миграции — при старте (`CREATE TABLE IF NOT EXISTS`). См. DATABASE.md / API.md.

## Сайт

`site/` — статические HTML из `tools/build_site.mjs` (общий layout, SEO, JSON-LD). Версия на сайте подтягивается из GitHub Releases API в рантайме браузера. Деплой — workflow `deploy-site.yml`.

## Обновления

Desktop проверяет Releases (интервал + при старте) → карточки на странице «Обновления» → подтверждение → installSwap. HABZAP: NSIS `/S` + quit. Zapret: стоп → zip → SHA-256 → swap → рестарт той же стратегии. Детали: UPDATE-SYSTEM.md.

## Реклама

Источник истины — backend (`/api/ads/decision`) либо (до развёртывания backend) `ads/manifest.json` в репо. Показ/клики считаются на сервере (dedupe 1ч/установка). Материалы — статические файлы, код не исполняется, ссылки — только https.
