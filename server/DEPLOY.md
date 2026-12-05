# HABZAP Backend — развертывание

## Локальный запуск (для теста)

```bash
cd server
npm install
npm start
# admin: http://localhost:8787/admin.html
```

При первом запуске создаётся `data/ADMIN_CREDENTIALS.txt` с паролем владельца —
покажите его себе один раз и удалите файл.

Пароль можно задать переменной окружения `HABZAP_ADMIN_PASSWORD` (минимум 32 символа).

## Развертывание на Render.com (бесплатно)

1. Зарегистрируйтесь на render.com
2. New → Web Service → подключите этот репозиторий
3. Root Directory: `server`
4. Build Command: `npm install`
5. Start Command: `npm start`
6. Environment: `HABZAP_ADMIN_PASSWORD` = ваш стойкий пароль
7. Render даёт HTTPS автоматически

## Развертывание на VPS (Ubuntu)

```bash
apt update && apt install -y nodejs npm
git clone https://github.com/HABEICM/HABZAP.git
cd HABZAP/server
npm install --omit=dev
HABZAP_ADMIN_PASSWORD="ваш-пароль" node index.js
# для постоянной работы:
npm i -g pm2
HABZAP_ADMIN_PASSWORD="ваш-пароль" pm2 start index.js --name habzap
# HTTPS: поставьте nginx + certbot, проксируйте на localhost:8788
```

## Структура данных

Все данные в `server/data/habzap.db` (SQLite). Резервная копия — просто скопировать файл.

## API

| Метод | Путь | Описание |
|---|---|---|
| POST | /api/admin/login | Авторизация {username, password} |
| POST | /api/admin/logout | Выход |
| GET  | /api/admin/me | Текущая сессия |
| GET  | /api/admin/stats/overview | Дашборд |
| GET  | /api/admin/stats/activity?days=14 | График активности |
| GET  | /api/admin/stats/versions | Распределение версий |
| GET  | /api/admin/installs?q= | Список установок |
| GET  | /api/admin/events?q=&type=&level= | Логи событий |
| GET  | /api/admin/events.csv | Экспорт CSV |
| GET  | /api/admin/campaigns | Список кампаний |
| POST | /api/admin/campaigns | Создать |
| PUT  | /api/admin/campaigns/:id | Изменить |
| DELETE | /api/admin/campaigns/:id | Удалить |
| POST | /api/admin/banners | Загрузить баннер (multipart/raw) |
| POST | /api/client/hello | Регистрация установки |
| POST | /api/client/event | Событие телеметрии |
| POST | /api/client/impression | Показ рекламы (dedupe 1ч) |
| GET  | /api/ads/decision | Решение: какую рекламу показать |
