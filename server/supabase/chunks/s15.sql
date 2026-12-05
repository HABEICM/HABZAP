

create or replace function public.banner_upload(token text, name text, fmt text, b64 text)
returns json language plpgsql security definer set search_path = private, public as $$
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