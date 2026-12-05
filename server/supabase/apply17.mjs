import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
try {
  await c.query(fs.readFileSync('17_problem_users.sql', 'utf8'));
  console.log('17 OK');
} catch (e) {
  console.log('17 ERROR:', e.message.slice(0, 300));
  console.log('POSITION:', e.where || 'n/a');
}
// test the call
try {
  const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
  const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/problem_users', { method: 'POST', headers: { apikey: fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim(), 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
  console.log('RPC problem_users:', r.status, (await r.text()).slice(0, 200));
} catch (e) { console.log('RPC FAIL:', e.message.slice(0, 100)); }
await c.end().catch(() => {});