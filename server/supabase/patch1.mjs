import pg from 'pg';
import fs from 'node:fs';
const ref = 'hhqoebmchqmmjkwbvfsb';
const cs = 'postgresql://postgres.' + ref + ':' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const patch = fs.readFileSync('04_patch.sql', 'utf8');
// statements that create functions end with $$;
const stmts = patch.split(/(?<=\$\$;)/).filter((s) => s.trim().length > 5);
console.log('patch statements:', stmts.length);
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
for (let i = 0; i < stmts.length; i++) {
  const s = stmts[i];
  const fname = (s.match(/function public\.(\w+)/) || [])[1] || ('block' + i);
  try {
    await c.query(s);
    console.log('OK  ', fname);
  } catch (e) { console.log('FAIL', fname, '—', e.message.slice(0, 150)); }
}
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' order by 1");
console.log('functions now:', f.rows.map(r => r.routine_name).join(', '));
await c.end();