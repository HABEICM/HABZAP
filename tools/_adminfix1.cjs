'use strict';
// Admin fixes: (1) pg-support container, (2) support loader, (3) persistent auth (localStorage TTL + server re-verify).
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
let n = 0;

// 1) add the pg-support container before pg-settings (only if missing)
if (!t.includes('id="pg-support"')) {
  const supportDiv = `<!-- SUPPORT --><div id="pg-support" style="display:none"><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 style="margin:0">Обращения пользователей</h3><button class="btn sm" id="sup-refresh">Обновить</button></div><div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap"><select id="sup-status" style="height:36px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt);padding:0 8px"><option value="">Все статусы</option><option value="new">Новые</option><option value="in_progress">В работе</option><option value="waiting_user">Ждут ответа</option><option value="resolved">Решённые</option><option value="rejected">Отклонённые</option><option value="archived">Архив</option></select><input id="sup-q" placeholder="HAB-логин / номер / тема…" style="flex:1;min-width:160px;height:36px;padding:0 12px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt)"><button class="btn sm" id="sup-find">Найти</button></div><div style="overflow-x:auto"><table class="tbl" id="tbl-support"></table></div></div></div><!-- /SUPPORT -->\n      `;
  t = t.replace('<!-- SETTINGS -->', supportDiv + '<!-- SETTINGS -->');
  n++;
  console.log('OK pg-support container');
} else console.log('pg-support already present');

// 2) wire support loader into the page map
const oldMap = "({ dashboard: loadDashboard, users: loadUsers, logs: loadLogs, campaigns: loadCampaigns, settings: loadSettings })[a.dataset.page]?.();";
const newMap = "({ dashboard: loadDashboard, users: () => { loadUsers(); loadProblems && loadProblems(); }, logs: loadLogs, campaigns: loadCampaigns, support: loadSupport, settings: loadSettings })[a.dataset.page]?.();";
if (t.includes(oldMap)) { t = t.replace(oldMap, newMap); n++; console.log('OK loaders map + support'); }
else console.log('loaders map pattern differs — check');

// 3) persistent auth: sessionStorage -> localStorage with 12h TTL; re-verify server-side on load
const authOld = "let token = sessionStorage.getItem('habzap_admin_token') || '';";
const authNew = `let token = '';
  try {
    const saved = JSON.parse(localStorage.getItem('habzap_admin_session') || 'null');
    if (saved && saved.token && saved.exp && Date.now() < saved.exp) token = saved.token;
    else localStorage.removeItem('habzap_admin_session');
  } catch { localStorage.removeItem('habzap_admin_session'); }
  function persistSession(tok) { try { localStorage.setItem('habzap_admin_session', JSON.stringify({ token: tok, exp: Date.now() + 12 * 3600 * 1000 })); } catch { /* ignore */ } }
  function clearSession() { try { localStorage.removeItem('habzap_admin_session'); } catch { /* ignore */ } }`;
if (t.includes(authOld)) { t = t.replace(authOld, authNew); n++; console.log('OK persistent auth'); }
else console.log('auth line differs — check');

// 4) use persistSession/clearSession where token is set/cleared
// find where token is assigned after login and on logout
const st = t.match(/token\s*=\s*[^;]+;/g) || [];
st.forEach((s) => console.log('token assign:', s.slice(0, 80)));

fs.writeFileSync('site/admin.html', t, 'utf8');
console.log('done:', n, '| size:', t.length);