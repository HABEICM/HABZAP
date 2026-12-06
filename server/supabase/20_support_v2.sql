-- Support system v2: functions renamed to sp_* (fresh PostgREST cache keys).
-- Tables stay as-is (support_tickets/messages/attachments/notes/templates).

-- ============ USER SIDE ============
create or replace function public.sp_ticket_create(p_install_id text, p_subject text, p_category text, p_priority text, p_body text, p_app_version text default '')
returns json language plpgsql volatile security definer set search_path = private, public, extensions as $$
declare inst record; tid bigint; num text;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  select * into inst from public.installs where install_id = p_install_id;
  if inst is null then raise exception 'INSTALL_NOT_REGISTERED'; end if;
  if length(trim(p_subject)) < 4 then raise exception 'SUBJECT_TOO_SHORT'; end if;
  if length(coalesce(p_body, '')) < 4 then raise exception 'BODY_TOO_SHORT'; end if;
  if p_category not in ('zapret','tgproxy','update','app_error','profiles','suggestion','other') then raise exception 'BAD_CATEGORY'; end if;
  if p_priority not in ('low','normal','high') then raise exception 'BAD_PRIORITY'; end if;
  num := 'TKT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into public.support_tickets (number, install_id, hab_id, subject, category, priority, status, app_version)
    values (num, p_install_id, coalesce(inst.hab_id, 'HAB-????'), left(trim(p_subject), 150), p_category, p_priority, 'new', left(p_app_version, 32))
    returning id into tid;
  insert into public.support_messages (ticket_id, sender, body) values (tid, 'user', left(p_body, 8000));
  return json_build_object('ok', true, 'id', tid, 'number', num, 'hab_id', coalesce(inst.hab_id, 'HAB-????'));
end $$;

create or replace function public.sp_ticket_list_user(p_install_id text)
returns json language sql volatile security definer set search_path = private, public as $$
  select json_build_object('rows', coalesce(jsonb_agg(to_jsonb(x) order by x.updated_at desc), '[]'::jsonb))::text::json
  from (select id, number, subject, category, priority, status, created_at, updated_at, last_message_at, last_sender, unread_user, reject_reason
    from public.support_tickets where install_id = sp_ticket_list_user.p_install_id) x
$$;

create or replace function public.sp_ticket_thread_user(p_install_id text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record; msgs json; atts json;
begin
  select * into t from public.support_tickets where id = p_ticket_id and install_id = p_install_id;
  if t is null then raise exception 'NOT_FOUND_OR_NOT_YOURS'; end if;
  update public.support_tickets set unread_user = 0 where id = p_ticket_id;
  select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at), '[]'::jsonb) into msgs from public.support_messages m where m.ticket_id = p_ticket_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'mime', a.mime, 'bytes', a.bytes, 'created_at', a.created_at) order by a.created_at), '[]'::jsonb) into atts from public.support_attachments a where a.ticket_id = p_ticket_id;
  return jsonb_build_object('ticket', to_jsonb(t), 'messages', msgs, 'attachments', atts)::text::json;
end $$;

create or replace function public.sp_ticket_reply_user(p_install_id text, p_ticket_id bigint, p_body text)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record;
begin
  if length(coalesce(p_body, '')) < 2 then raise exception 'BODY_TOO_SHORT'; end if;
  select * into t from public.support_tickets where id = p_ticket_id and install_id = p_install_id;
  if t is null then raise exception 'NOT_FOUND_OR_NOT_YOURS'; end if;
  if t.status = 'archived' then raise exception 'TICKET_ARCHIVED'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (p_ticket_id, 'user', left(p_body, 8000));
  update public.support_tickets set last_message_at = now(), last_sender = 'user', unread_admin = unread_admin + 1,
    status = case when status = 'resolved' then 'in_progress' else status end where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_ticket_confirm(p_install_id text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record;
begin
  select * into t from public.support_tickets where id = p_ticket_id and install_id = p_install_id;
  if t is null then raise exception 'NOT_FOUND_OR_NOT_YOURS'; end if;
  if t.status <> 'resolved' then raise exception 'NOT_RESOLVED'; end if;
  update public.support_tickets set status = 'archived', updated_at = now() where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_ticket_reopen(p_install_id text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record;
begin
  select * into t from public.support_tickets where id = p_ticket_id and install_id = p_install_id;
  if t is null then raise exception 'NOT_FOUND_OR_NOT_YOURS'; end if;
  if t.status not in ('resolved', 'rejected', 'archived') then raise exception 'NOT_CLOSED'; end if;
  update public.support_tickets set status = 'in_progress', updated_at = now() where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

-- ============ ADMIN SIDE ============
create or replace function public.sp_support_stats(token text)
returns json language sql volatile security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object(
    'total', (select count(*) from public.support_tickets),
    'new', (select count(*) from public.support_tickets where status = 'new'),
    'in_progress', (select count(*) from public.support_tickets where status = 'in_progress'),
    'waiting_user', (select count(*) from public.support_tickets where status = 'waiting_user'),
    'resolved', (select count(*) from public.support_tickets where status = 'resolved'),
    'rejected', (select count(*) from public.support_tickets where status = 'rejected'),
    'archived', (select count(*) from public.support_tickets where status = 'archived'),
    'unread', (select count(*) from public.support_tickets where unread_admin > 0)
  ))::text::json
$$;

create or replace function public.sp_support_list(token text, p_status text default '', p_category text default '', q text default '')
returns json language sql volatile security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(x) order by x.last_message_at desc), '[]'::jsonb)))::text::json
  from (
    select t.id, t.number, t.hab_id, t.subject, t.category, t.priority, t.status, t.created_at, t.last_message_at, t.last_sender, t.unread_admin, t.app_version
    from public.support_tickets t
    where (sp_support_list.p_status = '' or t.status = sp_support_list.p_status)
      and (sp_support_list.p_category = '' or t.category = sp_support_list.p_category)
      and (sp_support_list.q = '' or t.hab_id ilike '%' || sp_support_list.q || '%' or t.number ilike '%' || sp_support_list.q || '%' or t.subject ilike '%' || sp_support_list.q || '%')
  ) x
$$;

create or replace function public.sp_support_thread(token text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare tk jsonb; msgs jsonb; atts jsonb; notes jsonb; inst jsonb; evs jsonb;
begin
  perform public.admin_verify(token);
  select to_jsonb(x) into tk from public.support_tickets x where x.id = p_ticket_id;
  if tk is null then raise exception 'NOT_FOUND'; end if;
  update public.support_tickets set unread_admin = 0 where id = p_ticket_id;
  select coalesce(jsonb_agg(to_jsonb(mm) order by mm.created_at), '[]'::jsonb) into msgs from public.support_messages mm where mm.ticket_id = p_ticket_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'mime', a.mime, 'bytes', a.bytes, 'created_at', a.created_at)), '[]'::jsonb) into atts from public.support_attachments a where a.ticket_id = p_ticket_id;
  select coalesce(jsonb_agg(to_jsonb(nn) order by nn.created_at), '[]'::jsonb) into notes from public.support_notes nn where nn.ticket_id = p_ticket_id;
  select to_jsonb(i) into inst from public.installs i where i.install_id = (tk->>'install_id');
  select coalesce(jsonb_agg(jsonb_build_object('ts', e.ts, 'type', e.type, 'level', e.level, 'message', e.message) order by e.ts desc), '[]'::jsonb) into evs
    from (select ts, type, level, message from public.events where install_id = (tk->>'install_id') order by ts desc limit 15) e;
  return jsonb_build_object('ticket', tk, 'messages', msgs, 'attachments', atts, 'notes', notes, 'install', inst, 'recent_events', evs)::text::json;
end $$;;

create or replace function public.sp_support_reply(token text, p_ticket_id bigint, p_body text, p_new_status text default '')
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record;
begin
  perform public.admin_verify(token);
  if length(coalesce(p_body, '')) < 2 then raise exception 'BODY_TOO_SHORT'; end if;
  select * into t from public.support_tickets where id = p_ticket_id;
  if t is null then raise exception 'NOT_FOUND'; end if;
  insert into public.support_messages (ticket_id, sender, body) values (p_ticket_id, 'admin', left(p_body, 8000));
  update public.support_tickets set last_message_at = now(), last_sender = 'admin', unread_user = unread_user + 1, unread_admin = 0,
    status = case when p_new_status in ('new','queued','in_progress','waiting_user','resolved','rejected','archived') then p_new_status else status end,
    updated_at = now() where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_support_status(token text, p_ticket_id bigint, p_status text, p_reason text default '')
returns json language plpgsql volatile security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  if p_status not in ('new','queued','in_progress','waiting_user','resolved','rejected','archived') then raise exception 'BAD_STATUS'; end if;
  update public.support_tickets set status = p_status, updated_at = now(),
    reject_reason = case when p_status = 'rejected' then left(coalesce(p_reason, ''), 500) else reject_reason end
    where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_support_note(token text, p_ticket_id bigint, p_body text)
returns json language plpgsql volatile security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  if length(coalesce(p_body, '')) < 2 then raise exception 'BODY_TOO_SHORT'; end if;
  insert into public.support_notes (ticket_id, body) values (p_ticket_id, left(p_body, 2000));
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_support_delete(token text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  delete from public.support_tickets where id = p_ticket_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.sp_support_bulk_delete(token text, p_ids bigint[])
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare n bigint;
begin
  perform public.admin_verify(token);
  delete from public.support_tickets where id = any(p_ids);
  get diagnostics n = row_count;
  return json_build_object('ok', true, 'deleted', n);
end $$;

create or replace function public.sp_support_cleanup(token text, p_scope text)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare n bigint;
begin
  perform public.admin_verify(token);
  if p_scope = 'archive' then delete from public.support_tickets where status = 'archived';
  elsif p_scope = 'rejected' then delete from public.support_tickets where status = 'rejected';
  elsif p_scope = 'resolved' then update public.support_tickets set status = 'archived' where status = 'resolved';
  else raise exception 'BAD_SCOPE'; end if;
  get diagnostics n = row_count;
  return json_build_object('ok', true, 'affected', n);
end $$;

create or replace function public.sp_support_attachment(token text, p_attachment_id bigint)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || to_jsonb(a))::text::json
  from public.support_attachments a where a.id = sp_support_attachment.p_attachment_id
$$;

-- templates
create or replace function public.sp_templates_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)))::text::json
  from (select id, title, body from public.support_templates order by id) x
$$;

create or replace function public.sp_template_save(token text, p_id bigint, p_title text, p_body text)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare new_id bigint;
begin
  perform public.admin_verify(token);
  if p_id is null then
    insert into public.support_templates (title, body) values (left(p_title, 80), left(p_body, 2000)) returning id into new_id;
  else
    update public.support_templates set title = left(p_title, 80), body = left(p_body, 2000) where id = p_id;
    new_id := p_id;
  end if;
  return json_build_object('ok', true, 'id', new_id);
end $$;

create or replace function public.sp_template_delete(token text, p_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
begin
  perform public.admin_verify(token);
  delete from public.support_templates where id = p_id;
  return json_build_object('ok', true);
end $$;

-- user upload
create or replace function public.sp_upload(p_install_id text, p_ticket_id bigint, p_name text, p_fmt text, p_b64 text)
returns json language plpgsql volatile security definer set search_path = private, public, extensions as $$
declare allowed text[] := array['png','jpg','jpeg','gif','webp']; sz int; aid bigint;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  if not exists (select 1 from public.support_tickets where id = p_ticket_id and install_id = p_install_id) then raise exception 'NOT_YOURS'; end if;
  if p_fmt not in ('png','jpg','jpeg','gif','webp') then raise exception 'BAD_FORMAT'; end if;
  sz := length(decode(p_b64, 'base64'));
  if sz > 4000000 then raise exception 'TOO_LARGE'; end if;
  if p_name !~ '^[a-zA-Z0-9._ -]{1,64}$' then raise exception 'BAD_NAME'; end if;
  insert into public.support_attachments (ticket_id, name, mime, bytes, data)
    values (p_ticket_id, 'screenshots/' || p_name, case p_fmt when 'png' then 'image/png' when 'jpg' then 'image/jpeg' when 'jpeg' then 'image/jpeg' when 'gif' then 'image/gif' when 'webp' then 'image/webp' end, sz, p_b64)
    returning id into aid;
  return json_build_object('ok', true, 'id', aid, 'name', p_name);
end $$;

-- grants (all sp_ functions)
grant execute on function public.sp_ticket_create(text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.sp_ticket_list_user(text) to anon, authenticated;
grant execute on function public.sp_ticket_thread_user(text,bigint) to anon, authenticated;
grant execute on function public.sp_ticket_reply_user(text,bigint,text) to anon, authenticated;
grant execute on function public.sp_ticket_confirm(text,bigint) to anon, authenticated;
grant execute on function public.sp_ticket_reopen(text,bigint) to anon, authenticated;
grant execute on function public.sp_upload(text,bigint,text,text,text) to anon, authenticated;
grant execute on function public.sp_support_stats(text) to anon, authenticated;
grant execute on function public.sp_support_list(text,text,text,text) to anon, authenticated;
grant execute on function public.sp_support_thread(text,bigint) to anon, authenticated;
grant execute on function public.sp_support_reply(text,bigint,text,text) to anon, authenticated;
grant execute on function public.sp_support_status(text,bigint,text,text) to anon, authenticated;
grant execute on function public.sp_support_note(text,bigint,text) to anon, authenticated;
grant execute on function public.sp_support_delete(text,bigint) to anon, authenticated;
grant execute on function public.sp_support_bulk_delete(text,bigint[]) to anon, authenticated;
grant execute on function public.sp_support_cleanup(text,text) to anon, authenticated;
grant execute on function public.sp_support_attachment(text,bigint) to anon, authenticated;
grant execute on function public.sp_templates_list(text) to anon, authenticated;
grant execute on function public.sp_template_save(text,bigint,text,text) to anon, authenticated;
grant execute on function public.sp_template_delete(text,bigint) to anon, authenticated;

-- drop the old (cache-stuck) support_* functions
drop function if exists public.support_create_ticket(text,text,text,text,text,text);
drop function if exists public.support_user_list(text);
drop function if exists public.support_user_thread(text,bigint);
drop function if exists public.support_user_reply(text,bigint,text);
drop function if exists public.support_user_confirm_resolve(text,bigint);
drop function if exists public.support_user_reopen(text,bigint);
drop function if exists public.support_admin_stats(text);
drop function if exists public.support_admin_list(text,text,text,text);
drop function if exists public.support_admin_thread(text,bigint);
drop function if exists public.support_admin_reply(text,bigint,text,text);
drop function if exists public.support_admin_set_status(text,bigint,text,text);
drop function if exists public.support_admin_note(text,bigint,text);
drop function if exists public.support_admin_delete(text,bigint);
drop function if exists public.support_admin_bulk_delete(text,bigint[]);
drop function if exists public.support_admin_cleanup(text,text);
drop function if exists public.support_admin_attachment(text,bigint);
drop function if exists public.support_templates_list(text);
drop function if exists public.support_template_save(text,bigint,text,text);
drop function if exists public.support_template_delete(text,bigint);
drop function if exists public.support_upload(text,text,bigint,text,text,text);