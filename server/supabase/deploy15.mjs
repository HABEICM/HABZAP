// Apply SQL (15) + deploy updates Edge Function + seed cache with CURRENT known-good data.
import pg from 'pg';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
await c.connect();
try {
  await c.query(fs.readFileSync('15_hab_versions.sql', 'utf8'));
  console.log('15_hab_versions applied');
  // backfill hab_id for existing installs
  await c.query(`update public.installs set hab_id = 'HAB-' || upper(substr(translate(encode(digest(install_id,'sha256'),'base64'), '+/=', 'AB'), 1, 4)) where hab_id is null`);
  const rows = await c.query('select hab_id, app_version from public.installs limit 5');
  console.log('hab_ids:', JSON.stringify(rows.rows));
  await c.query("NOTIFY pgrst, 'reload schema'");
} catch (e) { console.log('SQL FAIL:', e.message.slice(0, 160)); }
await c.end().catch(() => {});

// deploy the updates function
delete process.env.SUPABASE_ACCESS_TOKEN; // never pass via env into child visible? (it's fine locally)
execSync('npx --yes supabase@latest functions deploy updates --project-ref hhqoebmchqmmjkwbvfsb --no-verify-jwt --yes', { cwd: 'C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase-cli', stdio: 'pipe', env: { ...process.env, SUPABASE_ACCESS_TOKEN: process.env.SUPABASE_ACCESS_TOKEN } });
console.log('updates fn deployed');
await new Promise((r) => setTimeout(r, 8000));
// smoke: call it (first run populates cache live from GitHub)
const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/functions/v1/updates');
const j = await r.json();
console.log('updates smoke:', r.status);
for (const [k, v] of Object.entries(j.sources || {})) {
  const s = v;
  console.log(' ', k, '→ latest=' + (s.latest || s.error || '?'), 'fromCache=' + !!s.fromCache, 'cachedAt=' + (s.cachedAt || '').slice(0, 19));
}