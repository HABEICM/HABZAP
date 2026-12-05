import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
const has = await c.query("select 1 from private.app_secrets where key='session_secret'");
if (!has.rows.length) {
  const secret = (await c.query("select encode(gen_random_bytes(48),'hex') s")).rows[0].s;
  await c.query("insert into private.app_secrets (key,value) values ('session_secret',$1) on conflict (key) do update set value=excluded.value", [secret]);
  console.log('session_secret inserted');
} else console.log('session_secret exists');
const hasC = await c.query("select 1 from public.app_settings where key='contacts'");
if (!hasC.rows.length) {
  await c.query("insert into public.app_settings (key,value) values ('contacts','{\"telegram\":\"@hasimzq\",\"email\":\"\"}') on conflict (key) do nothing");
  console.log('contacts inserted');
}
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end().catch(() => {});

// login via REST (fresh connections, retries)
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const pw = fs.readFileSync(process.env.TEMP + '/sb-admin-pw.txt', 'utf8').trim();
for (let i = 0; i < 6; i++) {
  await new Promise((r) => setTimeout(r, 4000));
  try {
    const r2 = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/admin_login', { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: 'HABEICM', p_password: pw }) });
    const t = await r2.text();
    if (r2.status === 200) { console.log('LOGIN OK'); fs.writeFileSync(process.env.TEMP + '/sb-tok.txt', JSON.parse(t).token); process.exit(0); }
    console.log(`try ${i}: ${r2.status} ${t.slice(0, 100)}`);
  } catch (e) { console.log(`try ${i}: net fail`); }
}
process.exit(1);