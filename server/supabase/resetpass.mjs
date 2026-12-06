// Reset admin password directly via Postgres: h = sha256(username:password:salt) hex.
import pg from 'pg';
import fs from 'node:fs';
import crypto from 'node:crypto';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
const NEW_PASS = 'HAB-admin-' + crypto.randomBytes(9).toString('base64url');
const row = (await c.query("select username, pass_salt from private.admin_creds limit 1")).rows[0];
const h = crypto.createHash('sha256').update(row.username + ':' + NEW_PASS + ':' + row.pass_salt, 'utf8').digest('hex');
await c.query('update private.admin_creds set pass_hash = $1 where username = $2', [h, row.username]);
// revoke all existing sessions (password rotation)
await c.query('delete from private.sessions');
console.log('NEW_PASS=' + NEW_PASS);
await c.end();