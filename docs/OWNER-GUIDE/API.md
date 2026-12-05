# API справочник

Base: `https://<ваш-сервер>` · Формат: JSON · Ошибки: `{ "error": "текст" }`

## Публичные (клиент)

### POST /api/client/hello
Регистрация/обновление установки. Тело: `{ installId, appVersion, zapretVersion, tgwsVersion, osVersion, telemetryEnabled }`.
Ответ: `{ ok: true }`. Ошибки: 400 (installId). Ограничение: 120 req/min/IP.

### POST /api/client/event
Событие телеметрии. Тело: `{ installId, type (a-z_. ≤48), component, level: info|warn|error, message ≤400, appVersion }`.
Если `telemetry_enabled=0` у установки — `{ ok, skipped: true }`.

### POST /api/client/impression
Показ рекламы. Тело: `{ campaignId, installId }`. Dedupe: 1/установку/час → `{ ok, dedup: true }`.

### POST /api/client/click/:id
Переход по рекламе → `{ ok, url }` (404 если кампании нет).

### GET /api/ads/decision?placement=home_bottom
Активная кампания по приоритету → `{ decision: { id, name, advertiser, headline, description, click_url, banner_path, format, impressionUrl, clickUrl } }` или `{ decision: null }`.

## Административные (требуют сессию — HttpOnly cookie `habzap_sess`; без неё 401)

### POST /api/admin/login `{username, password}` → `{ok}` (Set-Cookie). Лимит 10/15мин.
### POST /api/admin/logout → `{ok}`
### GET /api/admin/me → `{ok, username}`
### POST /api/admin/password `{current, next≥12}` → `{ok}` — инвалидирует все сессии

### GET /api/admin/stats/overview
`{ installs, active24h, active7d, active30d, launches, errors24h, campaignsActive, campaignsTotal, impressions, clicks, latestAppVersion }`

### GET /api/admin/stats/activity?days=14 → `{ activity: [{d,users,events}], installs: [{d,c}] }`
### GET /api/admin/stats/versions → `[{v, c}]`

### GET /api/admin/installs?q= → массив установок (≤500)
### GET /api/admin/events?q=&type=&level=&limit= → массив событий (≤1000)
### GET /api/admin/events.csv → CSV (≤5000 строк)

### GET /api/admin/campaigns → массив
### POST /api/admin/campaigns `{name*, advertiser*, headline?, description?, click_url?, banner_path?, format?, placement?, priority?, starts_at?, ends_at?, active?}` → `{ok,id}`
### PUT /api/admin/campaigns/:id — частичное обновление → `{ok}`
### DELETE /api/admin/campaigns/:id → `{ok}`

### POST /api/admin/banners — raw body с `Content-Type: image/png|image/jpeg|image/gif|image/webp|image/svg+xml|video/mp4|video/webm`, ≤5 МБ (img) / ≤25 МБ (video) → `{ok, path:'/banners/<file>', format}`

## Статический контент
`GET /admin.html` (или `/admin`) — панель · `GET /banners/*` — загруженные баннеры · `GET /` — сайт из `server/public/` (если есть)
