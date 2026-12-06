// Ad chain diagnosis: DB campaigns/settings vs the manifest the app receives.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000, statement_timeout: 20000 });
await c.connect();
const camps = (await c.query('select id, name, active, priority, start_at, end_at, banner from public.campaigns order by id')).rows;
console.log('=== campaigns in DB ===');
camps.forEach((x) => console.log(JSON.stringify(x).slice(0, 180)));
const banners = (await c.query('select id, name, length(data) sz, created_at from public.banner_files order by id')).rows;
console.log('=== banner_files ===');
banners.forEach((x) => console.log(JSON.stringify(x).slice(0, 160)));
const settings = (await c.query('select * from public.app_settings')).rows;
console.log('=== app_settings ===');
settings.forEach((x) => console.log(JSON.stringify(x).slice(0, 200)));
await c.end();
// what the app actually receives
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const mf = await (await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/ads_manifest', { method: 'POST', headers: H, body: '{}' })).text();
console.log('=== ads_manifest RPC ===');
console.log(mf.slice(0, 700));