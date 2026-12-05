# HABZAP — Руководство владельца

**HABZAP** — бесплатное Windows-приложение, объединяющее [zapret-discord-youtube](https://github.com/Flowseal/zapret-discord-youtube) (обход замедлений) и [TG WS Proxy](https://github.com/Flowseal/tg-ws-proxy) (Telegram) под единым управлением: скрытый запуск без чёрных окон, живые статусы, игровые профили, тестирование стратегий, обновления в один клик.

Автор: **HABEICM** · Telegram: [@hasimzq](https://t.me/hasimzq)

## Состав экосистемы

| Компонент | Где | Статус |
|---|---|---|
| Desktop-приложение (Electron) | `src/` |production-бета, публикуется через GitHub Releases |
| Публичный сайт | `site/` → GitHub Pages | https://habeicm.github.io/HABZAP/ |
| Backend (админка, аналитика, реклама) | `server/` | код готов, развёртывание — см. DEPLOYMENT.md |
| Веб-админ-панель | `server/admin.html` | обслуживается backend'ом |
| CI | `.github/workflows/` | тесты → изоляция → сборка → релиз |

## Ключевые принципы

1. **Разделение USER/ADMIN**: в публичном дереве нет админ-кода. CI проверяет рекурсивно.
2. **Реклама управляется сервером**: пользователь не может её отключить (настройки удалены в 2.0, старые значения игнорируются).
3. **Обновления безопасны**: SHA-256, бэкапы, откат, никаких браузеров.
4. **Приватность**: анонимный installation ID, без IP/имён/контента; телеметрия отключена, пока backend не развёрнут.

## Документы этой папки

- [ARCHITECTURE.md](ARCHITECTURE.md) — архитектура и связи компонентов
- [DEPLOYMENT.md](DEPLOYMENT.md) — развёртывание сайта и сервера
- [ADMIN-GUIDE.md](ADMIN-GUIDE.md) — работа в админ-панели
- [UPDATE-SYSTEM.md](UPDATE-SYSTEM.md) — система обновлений
- [DATABASE.md](DATABASE.md) — база данных
- [API.md](API.md) — справочник API
- [SECURITY.md](SECURITY.md) — безопасность
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — типовые проблемы
- [RELEASE-CHECKLIST.md](RELEASE-CHECKLIST.md) — чек-лист релиза
- [PROJECT-STATUS.md](PROJECT-STATUS.md) — текущее состояние проекта
