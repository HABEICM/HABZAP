// v3: banner_files real columns + settings + manifest + banner fetch.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000, statement_timeout: 20000 });
await c.connect();
const bcols = (await c.query("select column_name from information_schema.columns where table_name='banner_files' and table_schema='public' order by ordinal_position")).rows.map((x) => x.column_name);
console.log('banner_files columns:', bcols.join(', '));
const banners = (await c.query('select * from public.banner_files limit 5')).rows;
banners.forEach((x) => console.log('banner:', JSON.stringify({ ...x, data: (x.data ? String(x.data).length + ' chars' : undefined) }).slice(0, 200)));
const settings = (await c.query('select * from public.app_settings')).rows;
console.log('=== app_settings ===');
settings.forEach((x) => console.log(JSON.stringify(x).slice(0, 240)));
await c.end();
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const mf = await (await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/ads_manifest', { method: 'POST', headers: H, body: '{}' })).text();
console.log('=== ads_manifest ===');
console.log(mf.slice(0, 900));
// banner endpoint for the campaign's banner_path
const path1 = JSON.parse(mf)?.campaigns?.[0]?.banner || JSON.parse(mf)?.banners?.[0]?.url || '';
console.log('manifest banner url:', path1);
if (path1) {
  const b = await fetch(path1.startsWith('http') ? path1 : 'https://hhqoebmchqmmjkwbvfsb.supabase.co/functions/v1/banner?path=' + encodeURIComponent(path1), { headers: { apikey: anon } });
  console.log('banner fetch:', b.status, '| bytes:', (await b.arrayBuffer()).byteLength);
}