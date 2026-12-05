-- banner_upload: rename param to avoid column ambiguity; keep server-side limits.
drop function if exists public.banner_upload(text, text, text, text);
create or replace function public.banner_upload(token text, p_name text, p_fmt text, p_b64 text)
returns json language plpgsql volatile security definer set search_path = private, public, extensions as $$
declare allowed text[] := array['png','jpg','jpeg','gif','webp','svg','mp4','webm']; sz int; newname text;
begin
  perform public.admin_verify(token);
  if not (p_fmt = any(allowed)) then raise exception 'BAD_FORMAT'; end if;
  if length(p_b64) > 28000000 then raise exception 'TOO_LARGE'; end if;
  sz := length(decode(p_b64, 'base64'));
  if p_fmt in ('mp4','webm') and sz > 20000000 then raise exception 'VIDEO_TOO_LARGE'; end if;
  if p_fmt not in ('mp4','webm') and sz > 4000000 then raise exception 'IMAGE_TOO_LARGE'; end if;
  newname := 'b_' || floor(extract(epoch from now()))::text || '_' || left(replace(gen_random_uuid()::text, '-', ''), 8) || '.' || p_fmt;
  insert into public.banner_files (name, format, bytes, data) values (newname, p_fmt, sz, p_b64);
  return json_build_object('ok', true, 'path', '/banners/' || newname, 'format', p_fmt, 'bytes', sz);
end $$;
grant execute on function public.banner_upload(text,text,text,text) to anon, authenticated;