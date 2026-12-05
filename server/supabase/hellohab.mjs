import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
await c.connect();
await c.query(fs.readFileSync('16_hello_hab.sql', 'utf8'));
console.log('16 applied');
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end().catch(() => {});
await new Promise((r) => setTimeout(r, 4000));
// re-hello both users via the production RPC (real installId from settings + simulated test)
import('node:https');
const net = (await import('../../src/main/core/net.js').catch(() => null)) || null;
const backend = (await import('../../src/main/core/backend.js').catch(() => null)) || null;
if (net && backend) {
  const s = JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8'));
  const r1 = await net.postJson(backend.rpc('client_hello'), { p_install_id: s.installId, p_app_version: '2.0.0-beta.4', p_zapret_version: '2.0.0', p_tgws_version: '1.12.0', p_os_version: require('os').release(), p_telemetry: true }, 10000, backend.headers());
  console.log('real re-hello:', r1.status, JSON.stringify(r1.json));
  const r2 = await net.postJson(backend.rpc('client_hello'), { p_install_id: 'b7e2c9a41d83f605', p_app_version: '2.0.0-beta.4-TEST', p_zapret_version: '2.0.0', p_tgws_version: '1.12.0', p_os_version: require('os').release(), p_telemetry: true }, 10000, backend.headers());
  console.log('test re-hello:', r2.status, JSON.stringify(r2.json));
}
const c2 = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c2.connect();
const r = await c2.query('select hab_id, app_version from public.installs order by last_seen desc');
r.rows.forEach((x) => console.log('user:', x.hab_id, '|', x.app_version));
// purge the simulated test user (marked -TEST)
await c2.query("delete from public.events where install_id = 'b7e2c9a41d83f605'");
await c2.query("delete from public.installs where install_id = 'b7e2c9a41d83f605'");
console.log('test user purged');
await c2.end();