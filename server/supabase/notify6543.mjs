import pg from 'pg';
import fs from 'node:fs';
const pw = encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim());
const ref = 'hhqoebmchqmmjkwbvfsb';
// NOTIFY via transaction pooler (6543)
const c = new pg.Client({ connectionString: `postgresql://postgres.${ref}:${pw}@aws-1-eu-west-1.pooler.supabase.com:6543/postgres`, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
await c.connect();
await c.query("NOTIFY pgrst, 'reload schema'");
console.log('NOTIFY sent via 6543');
await c.end();
// wait + retry RPC up to ~2 min
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, b) => { const r = await fetch(`https://${ref}.supabase.co/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(b) }); return { status: r.status, j: await r.json().catch(() => null) }; };
for (let i = 0; i < 8; i++) {
  await new Promise((r) => setTimeout(r, 15000));
  const ar = await rpc('support_admin_reply', { p_ticket_id: 4, p_body: 'admin answer v2', p_new_status: 'waiting_user' });
  console.log(`try ${i}: ${ar.status}`);
  if (ar.status === 200) {
    const installId = JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId;
    const th = await rpc('support_user_thread', { p_install_id: installId, p_ticket_id: 4 });
    console.log('FINAL thread:', (th.j?.messages || []).length, 'msgs | senders:', (th.j?.messages || []).map((m) => m.sender).join(','), '| status:', th.j?.ticket?.status, '| unread_user:', th.j?.ticket?.unread_user);
    const del = await rpc('support_admin_delete', { p_ticket_id: 4 });
    console.log('cleanup:', del.status);
    process.exit(0);
  }
}
process.exit(1);