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