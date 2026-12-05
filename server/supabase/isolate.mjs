import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const tests = [
  ["A: plain jsonb ||", "select ('{\"ok\":true}'::jsonb) || jsonb_build_object('rows', '[]'::jsonb)"],
  ["B: json cast lhs", "select (('{\"ok\":true}'::json))::jsonb || jsonb_build_object('rows', '[]'::jsonb)"],
  ["C: inner subquery", `select jsonb_agg(to_jsonb(x) order by x.errors desc) from (
      select i.install_id, count(e.id) filter (where e.level = 'error') as errors
      from public.installs i left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id) x`],
  ["D: full inner", `select jsonb_build_object('rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.errors desc) from (
      select i.install_id, i.hab_id, count(e.id) filter (where e.level = 'error') as errors
      from public.installs i left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id, i.hab_id) x), '[]'::jsonb))`],
];
for (const [name, sql] of tests) {
  try { await c.query(sql); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, '—', e.message.slice(0, 120)); }
}
await c.end();