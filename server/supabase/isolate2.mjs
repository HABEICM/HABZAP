import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
// EXACT subquery from 17
const sql = `select jsonb_agg(to_jsonb(x) order by x.errors desc) from (
      select i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen,
             count(e.id) filter (where e.level = 'error') as errors,
             count(e.id) filter (where e.type like 'update%') as updates,
             max(e.ts) filter (where e.level = 'error') as last_error_at,
             (array_agg(e.message order by e.ts desc) filter (where e.level = 'error'))[1] as last_error
      from public.installs i
      left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen
      having count(e.id) filter (where e.level = 'error') > 0
    ) x`;
try { const r = await c.query(sql); console.log('exact subquery OK, rows:', r.rows.length); } catch (e) { console.log('exact FAIL:', e.message.slice(0, 200)); }
// full function body without function wrapper — simulate: admin_verify inline
try {
  const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
  const r = await c.query(`select ((select public.admin_verify($1))::jsonb || jsonb_build_object('rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.errors desc) from (
      select i.install_id, i.hab_id, i.app_version, i.zapret_version, i.last_seen,
             count(e.id) filter (where e.level = 'error') as errors,
             (array_agg(e.message order by e.ts desc) filter (where e.level = 'error'))[1] as last_error
      from public.installs i
      left join public.events e on e.install_id = i.install_id and e.ts > now() - interval '7 days'
      group by i.install_id, i.hab_id, i.app_version, i.last_seen
      having count(e.id) filter (where e.level = 'error') > 0
    ) x), '[]'::jsonb)))::text::json as result`, [token]);
  console.log('simulated full OK:', JSON.stringify(r.rows[0]).slice(0, 150));
} catch (e) { console.log('simulated FAIL:', e.message.slice(0, 200)); }
await c.end();