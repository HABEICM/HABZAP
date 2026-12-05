-- Problem users: installs with recent error events (7d), grouped counts, plus per-install error totals.
create or replace function public.problem_users(token text)
returns json language sql volatile security definer set search_path = private, public as $$
  select (public.admin_verify(token))::jsonb || jsonb_build_object('rows', coalesce((
    select jsonb_agg(to_jsonb(x) order by x.errors desc)
    from (
      select i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen,
             count(e.id) filter (where e.level = 'error') as errors,
             count(e.id) filter (where e.type like 'update%') as updates,
             max(e.ts) filter (where e.level = 'error') as last_error_at,
             (array_agg(e.message order by e.ts desc) filter (where e.level = 'error'))[1] as last_error
      from public.installs i
      left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen
      having count(e.id) filter (where e.level = 'error') > 0
    ) x
  ), '[]'::jsonb))::text::json
$$;

grant execute on function public.problem_users(text) to anon, authenticated;