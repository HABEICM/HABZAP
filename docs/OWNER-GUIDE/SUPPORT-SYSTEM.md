# Система поддержки HABZAP

## Как это работает
Пользователь создаёт обращение в приложении (раздел «Поддержка»). Обращение привязывается
к его установке (HAB-логин + анонимный ID) на сервере. Владелец отвечает в веб-админке —
ответ появляется у пользователя в том же обращении.

## Статусы
Новое → В очереди → В работе → Ждёт ответа → Решено → Архив. Также: Отклонено (с причиной).

## Безопасность
- Обращение жёстко привязано к install_id — пользователь видит ТОЛЬКО свои обращения
- Все проверки на сервере (RPC с security definer)
- Вложения: только изображения ≤4 МБ, безопасные имена, XSS-защита
- Спам-ограничение: лимит длины, минимальная длина темы/текста
- Токены и пароли не хранятся в обращениях

## Таблицы
support_tickets (number TKT-XXXXXX, hab_id, subject, category, priority, status, unread counters)
support_messages (ticket_id, sender user|admin, body)
support_attachments (ticket_id, name, mime, bytes, base64)
support_notes (ticket_id, body) — только для админа
support_templates (title, body) — шаблоны ответов

## RPC
Пользовательские: sp_ticket_create, sp_ticket_list_user, sp_ticket_thread_user,
sp_ticket_reply_user, sp_ticket_confirm, sp_ticket_reopen, sp_upload
Админские: sp_support_stats, sp_support_list, sp_support_thread, sp_support_reply,
sp_support_status, sp_support_note, sp_support_delete, sp_support_bulk_delete,
sp_support_cleanup, sp_support_attachment, sp_templates_list/save/delete