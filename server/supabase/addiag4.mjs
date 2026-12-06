// Light probe: no base64 in SELECT, only lengths/names + manifest + banner fetch.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 12000, statement_timeout: 12000 });
await c.connect();
const banners = (await c.query('select name, format, bytes, created_at from public.banner_files order by created_at desc limit 5')).rows;
console.log('=== banner_files (names only) ===');
banners.forEach((x) => console.log(JSON.stringify(x)));
const settings = (await c.query('select * from public.app_settings')).rows;
console.log('=== app_settings ===');
settings.forEach((x) => console.log(JSON.stringify(x).slice(0, 240)));
await c.end();
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const mfTxt = await (await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/ads_manifest', { method: 'POST', headers: H, body: '{}' })).text();
console.log('=== ads_manifest ===');
console.log(mfTxt.slice(0, 900));
try {
  const mf = JSON.parse(mfTxt);
  const url = (mf.campaigns && mf.campaigns[0] && (mf.campaigns[0].banner_url || mf.campaigns[0].banner)) || (mf.banner_base || '') || '';
  console.log('banner url from manifest:', url);
  const full = url.startsWith('http') ? url : (mf.banner_base ? mf.banner_base.replace(/\/$/, '') + '/' + url.replace(/^\//, '') : '');
  if (full) { const b = await fetch(full, { headers: { apikey: anon } }); console.log('banner fetch:', b.status, '| bytes:', (await b.arrayBuffer()).byteLength); }
} catch (e) { console.log('parse:', e.message); }