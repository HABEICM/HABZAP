// Apply 17, then update the panel: HAB-id column in Users + problem users into Logs view.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 30000 });
await c.connect();
try { await c.query(fs.readFileSync('17_problem_users.sql', 'utf8')); console.log('17 applied'); } catch (e) { console.log('17 FAIL:', e.message.slice(0, 140)); }
await c.query("NOTIFY pgrst, 'reload schema'");
await c.end().catch(() => {});

// panel patch
const p = 'C:/Users/habeicm/Desktop/HABZAPRETOW/site/admin.html';
let t = fs.readFileSync(p, 'utf8');
// 1) Users table: hab_id column
if (!t.includes('HAB-логин')) {
  t = t.replace(
    "t.innerHTML = '<tr><th>Install ID</th><th>Версия</th><th>Zapret</th><th>Запусков</th><th>Первый запуск</th><th>Активность</th></tr>';",
    "t.innerHTML = '<tr><th>Логин</th><th>Install ID</th><th>Версия</th><th>Zapret</th><th>Запусков</th><th>Первый запуск</th><th>Активность</th></tr>';",
  );
  t = t.replace(
    "tr.innerHTML = `<td class=\"mono\" style=\"color:var(--txt2)\">${u.install_id.slice(0, 12)}…</td>",
    "tr.innerHTML = `<td><b style=\"color:var(--lime)\">${u.hab_id || '—'}</b></td><td class=\"mono\" style=\"color:var(--txt2)\">${u.install_id.slice(0, 12)}…</td>",
  );
  t = t.replace('<tr><td colspan="6" class="empty">Пользователи не найдены</td></tr>', '<tr><td colspan="7" class="empty">Пользователи не найдены</td></tr>');
  console.log('panel: hab_id column added');
}
// 2) problem users section in users page
if (!t.includes('Проблемные')) {
  t = t.replace('<div id="pg-users" style="display:none"><div class="card">',
    `<div id="pg-users" style="display:none">
      <div class="card" style="border-color:rgba(242,105,107,.35)"><h3 style="color:var(--err)">Проблемные пользователи (ошибки за 7 дней)</h3>
      <div style="overflow-x:auto"><table class="tbl" id="tbl-problems"></table></div></div>
      <div class="card">`);
  // loader
  t = t.replace("async function loadUsers() {", "async function loadProblems() {\n    try {\n      const rows = (await rpc('problem_users')).rows;\n      const t = $('tbl-problems');\n      if (!rows.length) { t.innerHTML = '<tr><td colspan=\"6\" class=\"empty\">Проблем нет — все пользователи работают штатно</td></tr>'; return; }\n      t.innerHTML = '<tr><th>Логин</th><th>Версия</th><th>Ошибок (7д)</th><th>Последняя ошибка</th><th>Текст</th></tr>';\n      rows.forEach((u) => { const tr = document.createElement('tr'); tr.innerHTML = `<td><b style=\"color:var(--lime)\">${u.hab_id || '—'}</b></td><td><span class=\"pill gray\">${u.app_version || '?'}</span></td><td><span class=\"pill err\">${u.errors}</span></td><td>${(u.last_error_at || '').slice(0, 16)}</td><td style=\"max-width:380px;overflow:hidden;text-overflow:ellipsis\">${u.last_error || ''}</td>`; t.appendChild(tr); });\n    } catch (e) { toast(e.message, 'err'); }\n  }\n  async function loadUsers() {");
  t = t.replace("({ dashboard: loadDashboard, users: loadUsers, logs: loadLogs, campaigns: loadCampaigns, settings: () => loadContacts() });", "({ dashboard: loadDashboard, users: () => { loadUsers(); loadProblems(); }, logs: loadLogs, campaigns: loadCampaigns, settings: () => loadContacts() });");
  console.log('panel: problem users added');
}
fs.writeFileSync(p, t, 'utf8');
console.log('panel updated');
// mirror to worker/public (kept in sync)
fs.writeFileSync('C:/Users/habeicm/Desktop/HABZAPRETOW/server/worker/public/admin.html', t, 'utf8');
console.log('worker copy synced');