import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const pw = fs.readFileSync(process.env.TEMP + '/sb-admin-pw.txt', 'utf8').trim();
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
try {
  const r = await c.query("select public.admin_login($1, $2) t", ['HABEICM', pw]);
  const tok = r.rows[0].t.token;
  console.log('direct-pg LOGIN OK — token len', tok.length);
  fs.writeFileSync(process.env.TEMP + '/sb-tok.txt', tok);
  // multiple NOTIFies across time to refresh all REST instances
  for (let i = 0; i < 3; i++) { await c.query("NOTIFY pgrst, 'reload schema'"); await new Promise((r2) => setTimeout(r2, 1000)); }
  await c.end();
  // now REST attempts over 60s
  const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
  for (let i = 0; i < 6; i++) {
    await new Promise((r2) => setTimeout(r2, 10000));
    const r3 = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/admin_login', { method: 'POST', headers: { apikey: anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_username: 'HABEICM', p_password: pw }) });
    const t = await r3.text();
    console.log(`REST try ${i}: ${r3.status}`);
    if (r3.status === 200) { console.log('REST LOGIN OK — server fully live'); process.exit(0); }
  }
  console.log('direct pg works; REST cache still stale — will retry in next step');
  process.exit(2);
} catch (e) {
  console.log('direct-pg call FAIL:', e.message.slice(0, 200));
  process.exit(1);
}