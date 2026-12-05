# Развертывание

> **СТАТУС: BACKEND РАЗВЁРНУТ И РАБОТАЕТ (2026-12-06).**
> Провайдер: **Supabase** (бесплатный тариф, постоянный Postgres, HTTPS).
> API: `https://hhqoebmchqmmjkwbvfsb.supabase.co`
> Админ-панель: **https://habeicm.github.io/HABZAP/admin.html**
> Регион: eu-west-1 · Расходы: **0 ₽/мес** (Free tier; при росте >500МБ БД — Pro $25/мес)

Живые компоненты: Postgres (таблицы installs/events/campaigns/impressions), RPC-API
(анонимные: client_hello/event/impression/click, ads_decision, ads_manifest; админские:
login/logout/password/stats/installs/events/campaigns/banners/settings — по HMAC-сессиям),
Edge Function `banner` (отдача баннеров двоично), RLS deny-by-default.
Миграции: SQL-файлы `server/supabase/0*.sql` применены (apply2/apply3/patch/fix);
повторное применение идемпотентно.


## Сайт (уже работает — обновляется автоматически)

- Хостинг: GitHub Pages, репозиторий `HABEICM/HABZAP`.
- Публикация: workflow `.github/workflows/deploy-site.yml` — запускается при пуше в `main` с изменениями в `site/**`. Больше ничего делать не нужно.
- Проверка после деплоя: `https://habeicm.github.io/HABZAP/` → HTTP 200; версия на download-странице подтягивается из Releases API автоматически.

## Backend — ВЫБОР ХОСТИНГА (важно про постоянное хранилище)

База — SQLite-файл `server/data/habzap.db`. Он **должен жить на постоянном диске**.

| Вариант | Постоянство | Цена | Рекомендация |
|---|---|---|---|
| **Render.com (Starter, paid)** | persistent disk | $7/мес | надёжный путь, 1 клик |
| Render.com Free | **ЭФЕМЕРНЫЙ диск — БД стирается при каждом рестарте/редеплое** | 0 | только для демо |
| Railway | volumes | ~$5/мес | хорошо |
| VPS (любой, Ubuntu) | постоянный диск | от $4/мес | максимум контроля |

**Бесплатно и с постоянным диском «из коробки» нет.** Минимально рабочий бесплатный вариант — VPS-промо/студенческие программы либо бесплатный tier Oracle Cloud (постоянный диск).

### Render.com (платный Starter) — 10 минут

1. render.com → New → Web Service → Connect repo `HABEICM/HABZAP`.
2. Root Directory: `server`; Build: `npm install`; Start: `npm start`; Instance: Starter.
3. Environment:
   - `HABZAP_ADMIN_PASSWORD` = пароль админки (см. ADMIN-GUIDE.md)
   - `HABZAP_HTTPS` = `1` (включает Secure cookie)
4. Disks → Add Disk: name `habzap-data`, mount path `/opt/render/project/src/server/data`, size 1 GB.
5. Deploy. URL вида `https://habzap-api.onrender.com`.

### VPS (Ubuntu 22.04) — 20 минут

```bash
apt update && apt install -y nodejs npm nginx certbot python3-certbot-nginx
git clone https://github.com/HABEICM/HABZAP.git /opt/habzap
cd /opt/habzap/server && npm install --omit=dev
HABZAP_ADMIN_PASSWORD="..." HABZAP_HTTPS=1 npm i -g pm2 \
  && HABZAP_ADMIN_PASSWORD="..." HABZAP_HTTPS=1 pm2 start index.js --name habzap && pm2 save && pm2 startup
# nginx: прокси 80/443 → 127.0.0.1:8788, затем certbot --nginx -d ваш-домен
```

### После развертывания — связать с приложением

Переменная окружения `HABZAP_API_URL` (или дефолт в `src/main/main.js` — константа `HABZAP_SERVER`) задаёт адрес API для телеметрии и рекламных решений. Впишите ваш URL и соберите релиз.

## Переменные окружения backend

| Переменная | Обязательна | Назначение |
|---|---|---|
| `PORT` | нет (8788) | порт HTTP |
| `HABZAP_ADMIN_PASSWORD` | да (prod) | пароль `HABEICM`; если не задана — генерируется и пишется в `data/ADMIN_CREDENTIALS.txt` (удалите после чтения) |
| `HABZAP_HTTPS` | да (prod) | `1` → Secure cookie |
| `HABZAP_DATA` | нет | каталог данных (БД + баннеры) |

## Резервное копирование

БД — один файл: `server/data/habzap.db` (+ `-wal`/`-shm`). Бэкап = остановить запись и скопировать файл (или `VACUUM INTO 'backup.db'` из sqlite3). На VPS — cron: `0 3 * * * sqlite3 /opt/habzap/server/data/habzap.db "VACUUM INTO '/backups/habzap-$(date +\%F).db'"`. Восстановление: остановить pm2, подменить файл, стартовать.
