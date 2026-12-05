// Apply grants, retest banner2, then promote banner slug + wire everything.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
await c.query(fs.readFileSync('14_grants.sql', 'utf8'));
console.log('grants applied');
await c.end().catch(() => {});
await new Promise((r) => setTimeout(r, 5000));
const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/functions/v1/banner2/b_1796505576_fcd2f1df.png');
const buf = await r.arrayBuffer();
console.log('banner2:', r.status, r.headers.get('content-type'), buf.byteLength, 'bytes');
if (r.status === 200) console.log('BANNER SERVING WORKS');
process.exit(r.status === 200 ? 0 : 1);