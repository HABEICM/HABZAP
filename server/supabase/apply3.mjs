// Apply 05_final.sql statement-by-statement with fresh connections + retries, then 04_patch.
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ref = 'hhqoebmchqmmjkwbvfsb';
const cs = 'postgresql://postgres.' + ref + ':' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';

async function run(sql, label, attempt = 1) {
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
  try {
    await c.connect(); await c.query(sql); await c.end().catch(() => {});
    console.log('OK  ', label); return 'ok';
  } catch (e) {
    await c.end().catch(() => {});
    const m = e.message || '';
    if (/already exists/i.test(m)) { console.log('SKIP', label); return 'ok'; }
    if (attempt < 5) { console.log('retry', attempt, label, '-', m.slice(0, 90)); await new Promise(r => setTimeout(r, 2500 * attempt)); return run(sql, label, attempt + 1); }
    console.error('FAIL', label, '-', m.slice(0, 200)); return 'fail';
  }
}

const src = fs.readFileSync(path.join(__dirname, '05_final.sql'), 'utf8');
const stmts = src.split(/(?<=\$\$;)/).filter((s) => s.trim().length > 5);
console.log('statements:', stmts.length);
let fails = 0;
for (let i = 0; i < stmts.length; i++) {
  if ((await run(stmts[i], 'final#' + i)) === 'fail') fails++;
}
if ((await run(fs.readFileSync(path.join(__dirname, '04_patch.sql'), 'utf8'), '04_patch')) === 'fail') fails++;
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' order by 1");
console.log('functions now:', f.rows.map(r => r.routine_name).join(', '));
await c.end();
console.log(fails ? `DONE WITH ${fails} FAILURES` : 'ALL APPLIED');
process.exit(fails ? 1 : 0);