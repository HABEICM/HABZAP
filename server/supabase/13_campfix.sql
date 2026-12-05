-- campaign_save: partial updates merge with the existing row.
create or replace function public.campaign_save(token text, data jsonb)
returns json language plpgsql volatile security definer set search_path = private, public, extensions as $$
declare r jsonb; new_id bigint; merged jsonb;
begin
  perform public.admin_verify(token);
  if coalesce(data->>'id', '') <> '' then
    select to_jsonb(c) into r from public.campaigns c where c.id = (data->>'id')::bigint;
    if r is null then raise exception 'NO_CAMPAIGN'; end if;
    merged := r || data;
    update public.campaigns set
      name = left(merged->>'name', 120), advertiser = left(merged->>'advertiser', 120),
      headline = left(coalesce(merged->>'headline',''), 200), description = left(coalesce(merged->>'description',''), 400),
      click_url = left(coalesce(merged->>'click_url',''), 300), banner_path = coalesce(merged->>'banner_path',''),
      format = coalesce(merged->>'format','png'), placement = coalesce(merged->>'placement','home_bottom'),
      priority = coalesce((merged->>'priority')::int, 10),
      starts_at = nullif(merged->>'starts_at','')::timestamptz,
      ends_at = nullif(merged->>'ends_at','')::timestamptz,
      active = coalesce((merged->>'active')::boolean, true)
    where id = (data->>'id')::bigint;
    return json_build_object('ok', true, 'id', (data->>'id')::bigint);
  end if;
  if (data->>'name') is null or (data->>'advertiser') is null then raise exception 'NAME_ADVERTISER_REQUIRED'; end if;
  insert into public.campaigns (name, advertiser, headline, description, click_url, banner_path, format, placement, priority, starts_at, ends_at, active)
    values (left(data->>'name',120), left(data->>'advertiser',120), left(coalesce(data->>'headline',''),200),
            left(coalesce(data->>'description',''),400), left(coalesce(data->>'click_url',''),300), coalesce(data->>'banner_path',''),
            coalesce(data->>'format','png'), coalesce(data->>'placement','home_bottom'), coalesce((data->>'priority')::int,10),
            nullif(data->>'starts_at','')::timestamptz, nullif(data->>'ends_at','')::timestamptz, coalesce((data->>'active')::boolean, true))
    returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
end $$;