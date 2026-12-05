import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
// run bootstrap DIRECTLY via pg (bypass REST cache entirely): replicate the function logic
const pw = fs.readFileSync(process.env.TEMP + '/sb-admin-pw.txt', 'utf8').trim();
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const exists = await c.query('select 1 from private.admin_creds limit 1');
if (!exists.rows.length) {
  const salt = (await c.query("select encode(gen_random_bytes(16),'hex') s")).rows[0].s;
  const hash = (await c.query("select encode(digest($1, 'sha256'),'hex') h", ['HABEICM:' + pw + ':' + salt])).rows[0].h;
  await c.query("insert into private.admin_creds (username, pass_hash, pass_salt) values ('HABEICM',$1,$2)", [hash, salt]);
  const secret = (await c.query("select encode(gen_random_bytes(48),'hex') s")).rows[0].s;
  await c.query("insert into private.app_secrets (key,value) values ('session_secret',$1) on conflict (key) do update set value=excluded.value", [secret]);
  await c.query("insert into public.app_settings (key,value) values ('contacts','{\"telegram\":\"@hasimzq\",\"email\":\"\"}') on conflict (key) do nothing");
  console.log('bootstrap DONE via direct pg');
} else console.log('already bootstrapped');
await c.query("NOTIFY pgrst, 'reload schema'");
const creds = await c.query('select username, pass_salt from private.admin_creds limit 1');
console.log('creds row:', JSON.stringify(creds.rows[0]));
await c.end();
// login via REST
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
for (let i = 0; i < 4; i++) {
  await new Promise((r) => setTimeout(r, 4000));
  const r2 = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/admin_login', { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: 'HABEICM', p_password: pw }) });
  const t = await r2.text();
  if (r2.status === 200) { console.log('LOGIN OK'); fs.writeFileSync(process.env.TEMP + '/sb-tok.txt', JSON.parse(t).token); process.exit(0); }
  console.log(`try ${i}: ${r2.status} ${t.slice(0, 80)}`);
}
process.exit(1);