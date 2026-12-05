-- Add extensions schema (pgcrypto) to search_path of all functions that use digest/hmac/gen_random_bytes.
alter function public.admin_bootstrap(text) set search_path = private, public, extensions;
alter function public.admin_login(text, text) set search_path = private, public, extensions;
alter function public.admin_verify(text) set search_path = private, public, extensions;
alter function public.admin_logout(text) set search_path = private, public, extensions;
alter function public.admin_change_password(text, text, text) set search_path = private, public, extensions;
alter function private.hmac_hex(text, text) set search_path = private, public, extensions;