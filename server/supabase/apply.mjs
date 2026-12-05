// Apply HABZAP schema to Supabase Postgres. Resilient: fresh connection per file, retries.
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ref = 'hhqoebmchqmmjkwbvfsb';
const pw = fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim();
const cs = `postgresql://postgres.${ref}:${encodeURIComponent(pw)}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres`;

async function runFile(file, attempt = 1) {
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const client = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
  try {
    await client.connect();
    await client.query(sql);
    console.log('APPLIED', file);
    await client.end().catch(() => {});
    return true;
  } catch (e) {
    await client.end().catch(() => {});
    console.error(`attempt ${attempt} FAILED ${file} — ${e.message}`);
    if (attempt < 4) {
      await new Promise((r) => setTimeout(r, 3000 * attempt));
      return runFile(file, attempt + 1);
    }
    return false;
  }
}

for (const f of ['01_schema.sql', '02_functions.sql', '03_policies.sql']) {
  const ok = await runFile(f);
  if (!ok) { console.error('GIVING UP at', f); process.exit(1); }
}
console.log('ALL APPLIED');