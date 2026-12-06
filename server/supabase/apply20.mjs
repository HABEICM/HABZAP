// Apply 20 per-function + full-cycle smoke under the NEW names.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
async function q(sql, label, attempt = 1) {
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
  try { await c.connect(); await c.query(sql); await c.end().catch(() => {}); return true; }
  catch (e) {
    await c.end().catch(() => {});
    const m = e.message || '';
    if (/already exists|cannot change name/i.test(m)) { console.log('SKIP/RECREATE needed', label, '—', m.slice(0, 60)); return true; }
    console.log(`retry ${attempt} ${label} — ${m.slice(0, 100)}`);
    if (attempt < 3) { await new Promise((r) => setTimeout(r, 2500 * attempt)); return q(sql, label, attempt + 1); }
    console.log('GIVE UP', label, '—', m.slice(0, 150)); return false;
  }
}
const src = fs.readFileSync('20_support_v2.sql', 'utf8');
// split: functions end with $$; ; drops/grants end with ;
const blocks = [];
for (const chunk of src.split(/(?<=\$\$;)/)) {
  const lines = chunk.split('\n');
  let cur = [];
  for (const line of lines) {
    cur.push(line);
    const tr = line.trim();
    if ((tr.endsWith('$$;') && cur.join(' ').includes('create or replace function')) || (tr.endsWith(';') && !cur.join(' ').includes('create or replace function'))) {
      blocks.push(cur.join('\n')); cur = [];
    }
  }
  if (cur.join('').trim().length > 5) blocks.push(cur.join('\n'));
}
console.log('blocks:', blocks.length);
let fail = 0;
for (let i = 0; i < blocks.length; i++) { if (!(await q(blocks[i], `20#${i}`))) fail = true; }
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' and routine_name like 'sp_%' order by 1");
console.log('sp_ functions:', f.rows.map((r) => r.routine_name).join(', '));
const old = await c.query("select count(*) n from information_schema.routines where routine_schema='public' and routine_name like 'support_%'");
console.log('old support_ functions left:', old.rows[0].n);
await c.end();
if (fail) process.exit(1);