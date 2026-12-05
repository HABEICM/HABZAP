# База данных (SQLite)

Файл: `server/data/habzap.db` (WAL mode). Миграции — идемпотентный `CREATE TABLE IF NOT EXISTS` при старте сервера.

## Таблицы

### admins
| Поле | Тип | Описание |
|---|---|---|
| id | INTEGER PK | |
| username | TEXT UNIQUE | всегда `HABEICM` |
| pass_hash | TEXT | scrypt(64) hex |
| pass_salt | TEXT | 16 байт hex |
| created_at | TEXT | |

### sessions
| Поле | Описание |
|---|---|
| id | 32-байтный hex (cookie) |
| admin_id | FK admins |
| created_at / last_seen / expires_at | TTL 12ч, продлевается при активности |

### campaigns
| Поле | Описание |
|---|---|
| id | PK |
| name / advertiser / headline / description | контент |
| click_url | ссылка перехода (https) |
| banner_path | `/banners/<file>` (локально на сервере) |
| format | png/jpg/gif/webp/svg/mp4/webm |
| placement | `home_bottom` (расширяемо) |
| priority / starts_at / ends_at / active | расписание и ротация |
| impressions / clicks | счётчики (серверные) |
| created_at / updated_at | |

### installs
| Поле | Описание |
|---|---|
| install_id | PK, анонимный hex (генерит приложение) |
| app_version / zapret_version / tgws_version / os_version | версии |
| first_seen / last_seen / launches | активность |
| telemetry_enabled | флаг согласия (0 = события не пишутся) |

### events
| Поле | Описание |
|---|---|
| id, install_id, ts, type, component, level, message, app_version | телеметрия |

### impressions
campaign_id, install_id, ts — сырые показы (dedupe 1/установку/час на уровне API).

## Индексы
`events(ts)`, `events(type)`, `events(install_id)`, `installs(last_seen)`, `impressions(campaign_id)`.

## Миграции
Схема создаётся/дополняется идемпотентно при старте. Для структурных изменений добавляйте новые `CREATE TABLE IF NOT EXISTS`/`ALTER TABLE` в тот же блок — повторный запуск безопасен.

## Бэкап/восстановление
Один файл БД. Бэкап: `sqlite3 habzap.db "VACUUM INTO 'backup.db'"` (или копия файла при остановленном сервере). Восстановление: подменить файл, перезапустить процесс. На VPS — cron-задача ежедневно; на Render — снапшот диска или скачивание файла через SFTP.
