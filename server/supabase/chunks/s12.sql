

create or replace function public.campaigns_list(token text)
returns json language sql stable security definer set search_path = private, public as $$
  select public.admin_verify(token) || jsonb_build_object('rows',
    (select coalesce(json_agg(to_jsonb(c)), '[]') from (
      select id, name, advertiser, headline, description, click_url, banner_path, format, placement,
             priority, starts_at, ends_at, active, impressions, clicks, created_at
      from public.campaigns order by priority desc, id desc) x)
  )::json
$$;