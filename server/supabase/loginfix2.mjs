import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
try {
  await c.query(fs.readFileSync('07_loginfix.sql', 'utf8'));
  console.log('loginfix APPLIED');
} catch (e) { console.log('loginfix FAIL:', e.message.slice(0, 160)); }
const sig = await c.query("select pg_get_function_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='admin_login'");
console.log('signature now:', JSON.stringify(sig.rows));
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end();
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const pw = fs.readFileSync(process.env.TEMP + '/sb-admin-pw.txt', 'utf8').trim();
for (let i = 0; i < 5; i++) {
  await new Promise((r) => setTimeout(r, 4000));
  const r2 = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/admin_login', { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: 'HABEICM', p_password: pw }) });
  const t = await r2.text();
  if (r2.status === 200) { console.log('LOGIN OK'); fs.writeFileSync(process.env.TEMP + '/sb-tok.txt', JSON.parse(t).token); process.exit(0); }
  console.log(`try ${i}: ${r2.status}`);
}
process.exit(1);