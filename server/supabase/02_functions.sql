-- HABZAP functions (SECURITY DEFINER) + admin auth. Order-corrected.
create extension if not exists pgcrypto;

-- contacts storage used by the manifest
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb
);

-- ---------- internal helpers ----------
create or replace function private.hmac_hex(data text, key text)
returns text language plpgsql immutable as $$
begin
  return encode(hmac(convert_to(data, 'UTF8'), decode(key, 'hex'), 'sha256'), 'hex');
end $$;

create or replace function private.get_secret(key text)
returns text language sql stable security definer set search_path = private, public, extensions as $$
  select value from private.app_secrets where key = get_secret.key
$$;

-- ---------- bootstrap: called once with the OWNER password ----------
create or replace function public.admin_bootstrap(password text)
returns text language plpgsql security definer set search_path = private, public, extensions as $$
declare u text := 'HABEICM'; salt text; secret text;
begin
  if length(coalesce(password, '')) < 32 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  if exists (select 1 from private.admin_creds) then raise exception 'ALREADY_BOOTSTRAPPED'; end if;
  salt := encode(gen_random_bytes(16), 'hex');
  insert into private.admin_creds (username, pass_hash, pass_salt)
    values (u, encode(digest(u || ':' || password || ':' || salt, 'sha256'), 'hex'), salt);
  secret := encode(gen_random_bytes(48), 'hex');
  insert into private.app_secrets (key, value) values ('session_secret', secret)
    on conflict (key) do update set value = excluded.value;
  insert into public.app_settings (key, value) values ('contacts', '{"telegram":"@hasimzq","email":""}'::jsonb)
    on conflict (key) do nothing;
  return 'bootstrapped';
end $$;

-- ---------- auth ----------
create or replace function public.admin_login(username text, password text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare r record; h text; sid text; exp timestamptz; secret text; payload text;
begin
  select * into r from private.admin_creds where username = admin_login.username limit 1;
  if r is null then perform pg_sleep(0.4); raise exception 'BAD_CREDENTIALS'; end if;
  h := encode(digest(r.username || ':' || coalesce(password, '') || ':' || r.pass_salt, 'sha256'), 'hex');
  if h <> r.pass_hash then perform pg_sleep(0.4); raise exception 'BAD_CREDENTIALS'; end if;
  sid := encode(gen_random_bytes(32), 'hex');
  exp := now() + interval '7 days';
  insert into private.sessions (id, admin_id, expires_at) values (sid, r.id, exp);
  secret := private.get_secret('session_secret');
  payload := sid || '.' || floor(extract(epoch from exp))::bigint::text;
  return json_build_object('token', payload || '.' || private.hmac_hex(payload, secret), 'expires_at', exp);
end $$;

create or replace function public.admin_verify(token text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare parts text[]; secret text; sid text; exps bigint; payload text; sig text;
begin
  if token is null or array_length(string_to_array(token, '.'), 1) <> 3 then raise exception 'BAD_TOKEN'; end if;
  parts := string_to_array(token, '.');
  secret := private.get_secret('session_secret');
  payload := parts[1] || '.' || parts[2];
  sig := parts[3];
  if private.hmac_hex(payload, secret) <> sig then raise exception 'BAD_TOKEN'; end if;
  sid := parts[1]; exps := parts[2]::bigint;
  if to_timestamp(exps) < now() then raise exception 'SESSION_EXPIRED'; end if;
  if not exists (select 1 from private.sessions where id = sid and expires_at > now()) then raise exception 'SESSION_EXPIRED'; end if;
  update private.sessions set expires_at = now() + interval '7 days' where id = sid;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_logout(token text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare parts text[]; secret text;
begin
  parts := string_to_array(coalesce(token, ''), '.');
  if array_length(parts, 1) = 3 then
    secret := private.get_secret('session_secret');
    if private.hmac_hex(parts[1] || '.' || parts[2], secret) = parts[3] then
      delete from private.sessions where id = parts[1];
    end if;
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_change_password(token text, current_pw text, next_pw text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare r record; salt text; h text;
begin
  perform public.admin_verify(token);
  select * into r from private.admin_creds limit 1;
  h := encode(digest(r.username || ':' || coalesce(current_pw, '') || ':' || r.pass_salt, 'sha256'), 'hex');
  if h <> r.pass_hash then raise exception 'BAD_CREDENTIALS'; end if;
  if length(coalesce(next_pw, '')) < 12 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  salt := encode(gen_random_bytes(16), 'hex');
  update private.admin_creds set pass_hash = encode(digest(r.username || ':' || next_pw || ':' || salt, 'sha256'), 'hex'),
    pass_salt = salt, updated_at = now();
  delete from private.sessions;
  return json_build_object('ok', true);
end $$;

-- ---------- admin data (token-guarded) ----------
create or replace function public.stats_overview(token text)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object(
    'installs', (select count(*) from public.installs),
    'active24h', (select count(*) from public.installs where last_seen > now() - interval '1 day'),
    'active7d', (select count(*) from public.installs where last_seen > now() - interval '7 days'),
    'active30d', (select count(*) from public.installs where last_seen > now() - interval '30 days'),
    'launches', (select coalesce(sum(launches),0) from public.installs),
    'errors24h', (select count(*) from public.events where level='error' and ts > now() - interval '1 day'),
    'campaignsActive', (select count(*) from public.campaigns where active),
    'campaignsTotal', (select count(*) from public.campaigns),
    'impressions', (select coalesce(sum(impressions),0) from public.campaigns),
    'clicks', (select coalesce(sum(clicks),0) from public.campaigns),
    'latestAppVersion', (select app_version from public.installs order by first_seen desc limit 1)
  )::json
$$;

create or replace function public.stats_activity(token text, days int default 14)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object(
    'activity', (select coalesce(json_agg(x), '[]') from (
      select date(ts) d, count(distinct install_id) users, count(*) events
      from public.events where ts > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x),
    'installs', (select coalesce(json_agg(x), '[]') from (
      select date(first_seen) d, count(*) c from public.installs
      where first_seen > now() - make_interval(days => least(greatest(stats_activity.days,1),90))
      group by 1 order by 1) x)
  )::json
$$;

create or replace function public.stats_versions(token text)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('versions',
    (select coalesce(json_agg(x), '[]') from (select app_version v, count(*) c from public.installs group by 1 order by 2 desc) x)
  )::json
$$;

create or replace function public.installs_list(token text, q text default '')
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(i)), '[]') from (
      select * from public.installs
      where q = '' or install_id ilike '%' || installs_list.q || '%' or app_version ilike '%' || installs_list.q || '%'
      order by last_seen desc limit 500) x)
  )::json
$$;

create or replace function public.events_list(token text, q text default '', type text default '', level text default '', max_rows int default 300)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(e)), '[]') from (
      select * from public.events
      where (events_list.q = '' or message ilike '%' || events_list.q || '%' or install_id ilike '%' || events_list.q || '%')
        and (events_list.type = '' or type = events_list.type)
        and (events_list.level = '' or level = events_list.level)
      order by id desc limit least(greatest(events_list.max_rows,10),1000)) x)
  )::json
$$;

create or replace function public.campaigns_list(token text)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(c)), '[]') from (
      select id, name, advertiser, headline, description, click_url, banner_path, format, placement,
             priority, starts_at, ends_at, active, impressions, clicks, created_at
      from public.campaigns order by priority desc, id desc) x)
  )::json
$$;

create or replace function public.campaign_save(token text, data jsonb)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare r record; new_id bigint;
begin
  perform public.admin_verify(token);
  if (data->>'name') is null or (data->>'advertiser') is null then raise exception 'NAME_ADVERTISER_REQUIRED'; end if;
  if coalesce(data->>'id', '') <> '' then
    update public.campaigns set
      name = left(data->>'name', 120), advertiser = left(data->>'advertiser', 120),
      headline = left(coalesce(data->>'headline',''), 200), description = left(coalesce(data->>'description',''), 400),
      click_url = left(coalesce(data->>'click_url',''), 300), banner_path = coalesce(data->>'banner_path',''),
      format = coalesce(data->>'format','png'), placement = coalesce(data->>'placement','home_bottom'),
      priority = coalesce((data->>'priority')::int, 10),
      starts_at = nullif(data->>'starts_at','')::timestamptz,
      ends_at = nullif(data->>'ends_at','')::timestamptz,
      active = coalesce((data->>'active')::boolean, true)
    where id = (data->>'id')::bigint;
    return json_build_object('ok', true, 'id', (data->>'id')::bigint);
  end if;
  insert into public.campaigns (name, advertiser, headline, description, click_url, banner_path, format, placement, priority, starts_at, ends_at, active)
    values (left(data->>'name',120), left(data->>'advertiser',120), left(coalesce(data->>'headline',''),200),
            left(coalesce(data->>'description',''),400), left(coalesce(data->>'click_url',''),300), coalesce(data->>'banner_path',''),
            coalesce(data->>'format','png'), coalesce(data->>'placement','home_bottom'), coalesce((data->>'priority')::int,10),
            nullif(data->>'starts_at','')::timestamptz, nullif(data->>'ends_at','')::timestamptz, coalesce((data->>'active')::boolean, true))
    returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
end $$;

create or replace function public.campaign_delete(token text, cid bigint)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
begin
  perform public.admin_verify(token);
  delete from public.campaigns where id = cid;
  return json_build_object('ok', true);
end $$;

create or replace function public.banner_upload(token text, name text, fmt text, b64 text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare allowed text[] := array['png','jpg','jpeg','gif','webp','svg','mp4','webm']; sz int;
begin
  perform public.admin_verify(token);
  if not (fmt = any(allowed)) then raise exception 'BAD_FORMAT'; end if;
  if length(b64) > 28000000 then raise exception 'TOO_LARGE'; end if;
  sz := length(decode(b64, 'base64'));
  if fmt in ('mp4','webm') and sz > 20000000 then raise exception 'VIDEO_TOO_LARGE'; end if;
  if fmt not in ('mp4','webm') and sz > 4000000 then raise exception 'IMAGE_TOO_LARGE'; end if;
  insert into public.banner_files (name, format, bytes, data)
    values ('b_' || floor(extract(epoch from now()))::text || '_' || left(replace(gen_random_uuid()::text,'-',''), 8) || '.' || fmt, fmt, sz, b64)
    returning name into name;
  return json_build_object('ok', true, 'path', '/banners/' || name, 'format', fmt, 'bytes', sz);
end $$;

create or replace function public.banner_list(token text)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(x), '[]') from (select name, format, bytes, created_at from public.banner_files order by created_at desc limit 100) x)
  )::json
$$;

create or replace function public.settings_get(token text)
returns json language sql stable security definer set search_path = private, public, extensions as $$
  select public.admin_verify(token) || jsonb_build_object('contacts',
    coalesce((select value from public.app_settings where key='contacts'), '{"telegram":"@hasimzq","email":""}'::jsonb))::json
$$;

create or replace function public.settings_set(token text, contacts jsonb)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
begin
  perform public.admin_verify(token);
  insert into public.app_settings (key, value) values ('contacts', contacts)
    on conflict (key) do update set value = excluded.value;
  return json_build_object('ok', true);
end $$;

-- ---------- public client functions (anon-callable via RPC) ----------
create or replace function public.client_hello(p_install_id text, p_app_version text default '', p_zapret_version text default '', p_tgws_version text default '', p_os_version text default '', p_telemetry boolean default true)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  insert into public.installs (install_id, app_version, zapret_version, tgws_version, os_version, launches, telemetry_enabled)
    values (p_install_id, left(p_app_version,32), left(p_zapret_version,32), left(p_tgws_version,32), left(p_os_version,64), 1, p_telemetry)
    on conflict (install_id) do update set
      app_version = excluded.app_version, zapret_version = excluded.zapret_version,
      tgws_version = excluded.tgws_version, os_version = excluded.os_version,
      last_seen = now(), launches = installs.launches + 1;
  return json_build_object('ok', true);
end $$;

create or replace function public.client_event(p_install_id text, p_type text, p_component text default '', p_level text default 'info', p_message text default '', p_app_version text default '')
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare t boolean;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  if p_type !~ '^[a-z_.]{2,48}$' then raise exception 'BAD_TYPE'; end if;
  select telemetry_enabled into t from public.installs where install_id = p_install_id;
  if not coalesce(t, false) then return json_build_object('ok', true, 'skipped', true); end if;
  insert into public.events (install_id, type, component, level, message, app_version)
    values (p_install_id, p_type, left(p_component,32),
            case when p_level in ('info','warn','error') then p_level else 'info' end,
            left(p_message,400), left(p_app_version,32));
  return json_build_object('ok', true);
end $$;

create or replace function public.client_impression(p_campaign_id bigint, p_install_id text)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare recent boolean;
begin
  if p_install_id !~ '^[a-f0-9-]{8,64}$' then raise exception 'BAD_INSTALL_ID'; end if;
  if not exists (select 1 from public.campaigns where id = p_campaign_id) then raise exception 'NO_CAMPAIGN'; end if;
  select exists(select 1 from public.impressions where campaign_id = p_campaign_id and install_id = p_install_id and ts > now() - interval '1 hour') into recent;
  if recent then return json_build_object('ok', true, 'dedup', true); end if;
  insert into public.impressions (campaign_id, install_id) values (p_campaign_id, p_install_id);
  update public.campaigns set impressions = impressions + 1 where id = p_campaign_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.client_click(p_campaign_id bigint)
returns json language plpgsql security definer set search_path = private, public, extensions as $$
declare u text;
begin
  select click_url into u from public.campaigns where id = p_campaign_id;
  if not found then raise exception 'NO_CAMPAIGN'; end if;
  update public.campaigns set clicks = clicks + 1 where id = p_campaign_id;
  return json_build_object('ok', true, 'url', u);
end $$;