import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
const f = await c.query("select routine_name from information_schema.routines where routine_schema='public' and routine_name like 'support_admin%' order by 1");
console.log('admin fns in DB:', f.rows.map((r) => r.routine_name).join(', '));
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end();
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
const installId = JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId;
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, b) => { const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(b) }); return { status: r.status, j: await r.json().catch(() => null) }; };
for (let i = 0; i < 5; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const ar = await rpc('support_admin_reply', { p_ticket_id: 4, p_body: 'admin answer v2', p_new_status: 'waiting_user' });
  console.log(`try ${i}: admin reply ${ar.status}`, ar.j ? JSON.stringify(ar.j).slice(0, 60) : '');
  if (ar.status === 200) {
    const th = await rpc('support_user_thread', { p_install_id: installId, p_ticket_id: 4 });
    console.log('final thread:', (th.j?.messages || []).length, 'msgs | senders:', (th.j?.messages || []).map((m) => m.sender).join(','), '| status:', th.j?.ticket?.status, '| unread_user:', th.j?.ticket?.unread_user);
    const del = await rpc('support_admin_delete', { p_ticket_id: 4 });
    console.log('cleanup:', del.status);
    process.exit(0);
  }
}
process.exit(1);