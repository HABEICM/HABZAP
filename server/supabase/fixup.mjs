// Apply missing functions + patch (04).
import pg from 'pg';
import fs from 'node:fs';
const ref = 'hhqoebmchqmmjkwbvfsb';
const cs = 'postgresql://postgres.' + ref + ':' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
const need = ['ads_decision', 'ads_manifest', 'stats_overview', 'stats_activity', 'stats_versions', 'installs_list', 'events_list', 'campaigns_list', 'banner_list', 'settings_get'];
for (const fn of need) {
  const q = await c.query("select 1 from information_schema.routines where routine_schema='public' and routine_name=$1", [fn]);
  if (!q.rows.length) {
    const chunkFile = fs.readdirSync('chunks').find((f) => fs.readFileSync('chunks/' + f, 'utf8').includes('function public.' + fn + '('));
    if (chunkFile) {
      console.log('applying missing:', fn, 'from', chunkFile);
      try {
        await c.query(fs.readFileSync('chunks/' + chunkFile, 'utf8'));
        console.log('  OK', fn);
      } catch (e) { console.log('  FAIL', fn, ':', e.message.slice(0, 140)); }
    } else console.log('no chunk for', fn);
  } else console.log('exists:', fn);
}
try { await c.query(fs.readFileSync('04_patch.sql', 'utf8')); console.log('PATCH APPLIED'); } catch (e) { console.log('PATCH FAIL:', e.message.slice(0, 200)); }
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' order by 1");
console.log('functions now:', f.rows.map(r => r.routine_name).join(', '));
await c.end();