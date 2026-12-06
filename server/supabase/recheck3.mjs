import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const installId = JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8')).installId;
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
await c.connect();
await c.query('drop function if exists public.support_user_thread(text,bigint)');
await c.query(`create or replace function public.support_user_thread(p_install_id text, p_ticket_id bigint)
returns json language plpgsql volatile security definer set search_path = private, public as $$
declare t record; msgs json; atts json;
begin
  select * into t from public.support_tickets where id = p_ticket_id and install_id = p_install_id;
  if t is null then raise exception 'NOT_FOUND_OR_NOT_YOURS'; end if;
  update public.support_tickets set unread_user = 0 where id = p_ticket_id;
  select coalesce(json_agg(to_jsonb(m) order by m.created_at), '[]') into msgs
    from public.support_messages m where m.ticket_id = p_ticket_id;
  select coalesce(json_agg(jsonb_build_object('id', a.id, 'name', a.name, 'mime', a.mime, 'bytes', a.bytes, 'created_at', a.created_at) order by a.created_at), '[]') into atts
    from public.support_attachments a where a.ticket_id = p_ticket_id;
  return json_build_object('ticket', to_jsonb(t), 'messages', msgs, 'attachments', atts);
end $$`);
await c.query('grant execute on function public.support_user_thread(text,bigint) to anon, authenticated');
await c.query("NOTIFY pgrst, 'reload schema'");
const cr = (await c.query('select public.support_create_ticket($1,$2,$3,$4,$5,$6) r', [installId, 'TEST cycle', 'other', 'normal', 'Full cycle recheck.', 'test'])).rows[0].r;
console.log('created:', cr.number, cr.id);
await c.query('select public.support_user_reply($1,$2,$3)', [installId, cr.id, 'user reply v2']);
const ar = (await c.query('select public.support_admin_reply($1,$2,$3,$4) r', [TOKEN(), cr.id, 'admin answer v2', 'waiting_user'])).rows[0].r;
console.log('admin reply:', JSON.stringify(ar));
function TOKEN() { return fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim(); }
const th = (await c.query('select public.support_user_thread($1,$2) r', [installId, cr.id])).rows[0].r;
console.log('THREAD:', (th.messages || []).length, 'messages | senders:', (th.messages || []).map((m) => m.sender).join(','), '| status:', th.ticket.status, '| unread_user:', th.ticket.unread_user);
await c.query('delete from public.support_tickets where id = $1', [cr.id]);
console.log('cleaned');
await c.end();