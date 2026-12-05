// Apply HABZAP SQL per-statement: fresh connection each, retries, idempotent.
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ref = 'hhqoebmchqmmjkwbvfsb';
const pw = fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim();
const cs = `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`;

async function run(sql, label, attempt = 1) {
  const client = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
  try {
    await client.connect();
    await client.query(sql);
    console.log('OK  ', label);
    await client.end().catch(() => {});
    return 'ok';
  } catch (e) {
    await client.end().catch(() => {});
    const msg = e.message || '';
    if (/already exists/i.test(msg)) { console.log('SKIP', label, '(exists)'); return 'ok'; }
    if (attempt < 5) {
      console.log(`retry ${attempt} ${label} — ${msg.slice(0, 80)}`);
      await new Promise((r) => setTimeout(r, 2500 * attempt));
      return run(sql, label, attempt + 1);
    }
    console.error('FAIL', label, '—', msg);
    return 'fail';
  }
}

const files = [
  ...fs.readdirSync(path.join(__dirname, 'chunks')).filter(f => f.startsWith('s') && f.endsWith('.sql')).sort().map(f => ['chunks/' + f, '02:' + f]),
  ['03_policies.sql', '03_policies'],
];
let fails = 0;
for (const [file, label] of files) {
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  if ((await run(sql, label)) === 'fail') fails++;
}
console.log(fails ? `DONE WITH ${fails} FAILURES` : 'ALL APPLIED');
process.exit(fails ? 1 : 0);