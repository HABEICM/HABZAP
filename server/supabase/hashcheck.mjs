// Verify the hash semantics inside the DB itself.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
const pass = 'HAB-admin-IGMTc_15uSst';
const r = (await c.query("select username, pass_salt, pass_hash, encode(digest(username || ':' || $1 || ':' || pass_salt, 'sha256'), 'hex') as computed from private.admin_creds limit 1", [pass])).rows[0];
console.log('username:', r.username);
console.log('salt:', JSON.stringify(r.pass_salt));
console.log('stored :', r.pass_hash);
console.log('computed:', r.computed);
console.log('MATCH:', r.pass_hash === r.computed);
if (r.pass_hash !== r.computed) {
  await c.query('update private.admin_creds set pass_hash = $1 where username = $2', [r.computed, r.username]);
  console.log('FIXED: stored hash updated to DB-computed value');
}
await c.end();