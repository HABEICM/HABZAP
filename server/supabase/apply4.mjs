import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const src = fs.readFileSync('06_fix.sql', 'utf8');
const stmts = src.split(/(?<=\$\$;)/).filter((s) => s.trim().length > 5);
console.log('statements:', stmts.length);
for (const s of stmts) {
  const name = (s.match(/function public\.(\w+)/) || [])[1] || 'block';
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
  try {
    await c.connect();
    await c.query(s);
    console.log('OK', name);
  } catch (e) { console.log('FAIL', name, '—', e.message.slice(0, 160)); }
  await c.end().catch(() => {});
}
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' order by 1");
console.log('ALL FUNCTIONS:', f.rows.map(r => r.routine_name).join(', '));
const g = await c.query("select has_function_privilege('anon', 'public.ads_decision(text)', 'execute') can_dec, has_function_privilege('anon','public.client_hello(text,text,text,text,text,boolean)','execute') can_hello");
console.log('anon grants:', g.rows[0]);
await c.end();