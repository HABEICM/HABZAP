import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const tries = [
  ['A: verify only', `create or replace function public.problem_users(token text) returns json language sql volatile security definer set search_path = private, public as $body$ select (public.admin_verify(token))::text::json $body$`],
  ['B: +jsonb obj', `create or replace function public.problem_users(token text) returns json language sql volatile security definer set search_path = private, public as $body$ select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows', '[]'::jsonb))::text::json $body$`],
  ['C: +coalesce subquery', `create or replace function public.problem_users(token text) returns json language sql volatile security definer set search_path = private, public as $body$ select ((public.admin_verify(token))::jsonb || jsonb_build_object('rows', coalesce((select jsonb_agg(to_jsonb(x)) from (select i.install_id, count(e.id) filter (where e.level = 'error') as errors from public.installs i left join public.events e on e.install_id = i.install_id group by i.install_id) x), '[]'::jsonb)))::text::json $body$`],
];
for (const [name, sql] of tries) {
  try { await c.query(sql); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, '—', e.message.slice(0, 150)); }
}
await c.end();