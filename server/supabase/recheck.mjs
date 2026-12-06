import fs from 'node:fs';
import pg from 'pg';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
// fresh cycle POST-reload
const cr = (await c.query(`select public.support_create_ticket($1, 'TEST recheck', 'other', 'normal', 'Recheck after schema reload.', 'test')`, [JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId])).rows[0];
const tid = cr.ticket_id;
console.log('created:', cr.number, 'id', tid);
const cnt = await c.query('select count(*) n, min(sender) senders from public.support_messages where ticket_id = $1', [tid]);
console.log('messages in DB:', cnt.rows[0]);
const rep = await c.query('select public.support_user_reply($1, $2, $3)', [JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId, tid, 'reply after reload']);
console.log('reply:', rep.rows[0]);
const th = await c.query('select public.support_user_thread($1, $2) t', [JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId, tid]);
const tj = th.rows[0].t;
console.log('thread messages:', (tj.messages || []).length, '| ticket status:', tj.ticket?.status);
// cleanup
await c.query('delete from public.support_tickets where id = $1', [tid]);
console.log('cleaned');
await c.end();