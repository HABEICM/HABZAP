import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
(async () => {
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await c.connect();
    const t = await c.query("select table_name from information_schema.tables where table_schema='public' order by 1");
    console.log('tables:', t.rows.map(r => r.table_name).join(', ') || 'NONE');
    const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' order by 1");
    console.log('functions:', f.rows.map(r => r.routine_name).join(', ') || 'NONE');
    await c.end();
  } catch (e) {
    console.log('probe FAIL:', e.message);
    try { await c.end(); } catch {}
  }
})();