import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
// D: full function with the exact isolate2-verified subquery
try {
  await c.query(`create or replace function public.problem_users(token text)
returns json language sql volatile security definer set search_path = private, public as $body$
  select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.errors desc) from (
      select i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen,
             count(e.id) filter (where e.level = 'error') as errors,
             count(e.id) filter (where e.type like 'update%') as updates,
             max(e.ts) filter (where e.level = 'error') as last_error_at,
             (array_agg(e.message order by e.ts desc) filter (where e.level = 'error'))[1] as last_error
      from public.installs i
      left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen
      having count(e.id) filter (where e.level = 'error') > 0
    ) x), '[]'::jsonb)))::text::json
$body$`);
  console.log('D: FULL create OK');
} catch (e) { console.log('D FAIL:', e.message.slice(0, 200)); }
await c.query('grant execute on function public.problem_users(text) to anon, authenticated');
// live call
const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/problem_users', { method: 'POST', headers: { apikey: fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim(), 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
console.log('RPC:', r.status, (await r.text()).slice(0, 160));
await c.end();