import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const r = await c.query("select install_id, app_version, zapret_version, launches from public.installs where install_id='0f9915b3abb37a875d56c23b33391456'");
console.log('REAL install row:', JSON.stringify(r.rows));
// purge ALL test data (marked: cafe/test ids, -TEST versions)
await c.query("delete from public.events where install_id like 'cafe%' or install_id like 'test%' or app_version like '%-TEST'");
await c.query("delete from public.impressions where install_id like 'cafe%' or install_id like 'test%'");
await c.query("delete from public.installs where install_id like 'cafe%' or install_id like 'test%'");
const s = await c.query("select (select count(*) from installs) installs, (select count(*) from events) events, (select count(*) from campaigns) campaigns, (select coalesce(sum(impressions),0) from campaigns) impressions");
console.log('after purge:', JSON.stringify(s.rows[0]));
await c.end();