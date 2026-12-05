

create or replace function public.campaign_save(token text, data jsonb)
returns json language plpgsql security definer set search_path = private, public as $$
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