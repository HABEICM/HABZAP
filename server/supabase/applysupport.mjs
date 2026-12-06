// Apply 18+19, then create default reply templates + smoke test support RPCs.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
await c.connect();
for (const f of ['18_support_schema.sql', '19_support_rpcs.sql']) {
  try { await c.query(fs.readFileSync(f, 'utf8')); console.log('APPLIED', f); }
  catch (e) { console.log('FAIL', f, '—', e.message.slice(0, 200)); process.exit(1); }
}
// default templates
await c.query(`insert into public.support_templates (title, body) values
  ('Запрос информации', 'Здравствуйте! Чтобы помочь быстрее, уточните, пожалуйста: как быстро воспроизводится проблема, какая у вас стратегия выбрана, и прикладываете ли скриншот ошибки.'),
  ('Проблема с Zapret', 'Проверьте, пожалуйста, раздел Zapret → «Диагностика Zapret» и пришлите результат — там видно, какого файла или права не хватает. Часто помогает смена стратегии на general (ALT11).'),
  ('Ошибка обновления', 'Попробуйте повторить обновление через 15–20 минут — GitHub может ограничивать частоту запросов. Если не поможет, скачайте установщик вручную со страницы загрузки.'),
  ('Нужен скриншот', 'Пришлите, пожалуйста, скриншот окна с ошибкой — это сильно ускорит разбор.'),
  ('Проблема устранена', 'Рад, что всё заработало! Если проблема вернётся — просто ответьте в это обращение.'),
  ('Обращение отклонено', 'К сожалению, обращение не относится к поддержке HABZAP или нарушает правила. Если считаете это ошибкой — ответьте с уточнением.')`)
  .catch((e) => console.log('templates note:', e.message.slice(0, 80)));
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end().catch(() => {});
await new Promise((r) => setTimeout(r, 4000));

// smoke via REST
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, body) => { const r = await fetch(`https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body || {}) }); return { status: r.status, j: await r.json().catch(() => null), t: await r.text() }; };
// create a TEST ticket from the REAL install (will be deleted right after)
const s = JSON.parse(fs.readFileSync(process.env.APPDATA + '/HABZAP/settings.json', 'utf8'));
const cr = await rpc('support_create_ticket', { p_install_id: s.installId, p_subject: 'TEST ticket (auto-cleanup)', p_category: 'other', p_priority: 'normal', p_body: 'Smoke test of the support system — will be deleted.', p_app_version: '2.0.0-beta.6-test' });
console.log('create:', cr.status, JSON.stringify(cr.j || cr.t).slice(0, 120));
if (cr.j?.id) {
  const th = await rpc('support_user_thread', { p_install_id: s.installId, p_ticket_id: cr.j.id });
  console.log('thread:', th.status, 'messages:', (th.j?.messages || []).length);
  const rep = await rpc('support_user_reply', { p_install_id: s.installId, p_ticket_id: cr.j.id, p_body: 'test reply' });
  console.log('user reply:', rep.status);
  // admin side
  const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
  const lst = await rpc('support_admin_list', { token, p_status: '', p_category: '', q: cr.j.number });
  console.log('admin list found:', (lst.j?.rows || []).length, 'ticket');
  const rep2 = await rpc('support_admin_reply', { token, p_ticket_id: cr.j.id, p_body: 'Admin test answer', p_new_status: 'waiting_user' });
  console.log('admin reply:', rep2.status);
  // user sees admin answer
  const th2 = await rpc('support_user_thread', { p_install_id: s.installId, p_ticket_id: cr.j.id });
  const msgs = th2.j?.messages || [];
  console.log('thread now has', msgs.length, 'messages; last sender:', msgs[msgs.length - 1]?.sender);
  // delete test ticket
  const del = await rpc('support_admin_delete', { token, p_ticket_id: cr.j.id });
  console.log('delete test ticket:', del.status, JSON.stringify(del.j || {}));
}