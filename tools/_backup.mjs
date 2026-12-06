'use strict';
// DB backup (locally only — user data must not be committed) + SQL/schema reconciliation.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
await c.connect();
const tables = ['installs', 'events', 'campaigns', 'impressions', 'banner_files', 'releases_cache', 'app_settings', 'support_tickets', 'support_messages', 'support_attachments', 'support_notes', 'support_templates'];
const backup = { createdAt: new Date().toISOString(), note: 'Pre-audit reconciliation backup (local only)' };
for (const t of tables) {
  try { const r = await c.query(`select * from public.${t} limit 5000`); backup[t] = { rows: r.rows.length, data: r.rows }; }
  catch (e) { backup[t] = { error: e.message.slice(0, 80) }; }
}
const dir = 'C:/Users/habeicm/Desktop/HABZAPRETOW-backups';
fs.mkdirSync(dir, { recursive: true });
const f = dir + '/supabase-backup-' + Date.now() + '.json';
fs.writeFileSync(f, JSON.stringify(backup), 'utf8');
console.log('backup saved (LOCAL ONLY, not in git):', f, Math.round(fs.statSync(f).size / 1024) + ' KB');
// schema reconciliation: live functions vs repo expectations
const fns = (await c.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1")).rows.map((r) => r.proname);
const tabs = (await c.query("select table_name from information_schema.tables where table_schema='public' order by 1")).rows.map((r) => r.table_name);
console.log('LIVE tables (' + tabs.length + '):', tabs.join(', '));
console.log('LIVE functions (' + fns.length + '):', fns.join(', '));
// duplicates check
const dups = fns.filter((x, i) => fns.indexOf(x) !== i);
console.log('duplicate function names:', dups.length ? dups.join(',') : 'none');
// expected from repo: count create function in 01-20
let repoFns = 0;
for (let i = 1; i <= 20; i++) {
  const n = String(i).padStart(2, '0');
  const p = 'C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase/' + n + '_*.sql';
  try {
    const glob = fs.readdirSync('C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase').filter((x) => x.startsWith(n));
    for (const g of glob) repoFns += (fs.readFileSync('C:/Users/habeicm/Desktop/HABZAPRETOW/server/supabase/' + g, 'utf8').match(/create (or replace )?function/gi) || []).length;
  } catch { /* none */ }
}
console.log('repo create-function statements:', repoFns, '| live public functions:', fns.length);
// RLS on user-data tables
const rls = (await c.query("select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in ('installs','events','support_tickets','support_messages')")).rows;
rls.forEach((r0) => console.log('RLS', r0.tablename, '=', r0.rowsecurity));
await c.end();