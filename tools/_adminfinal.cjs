'use strict';
// Re-apply ALL admin fixes to the CURRENT file, verify markers, single commit.
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
const scriptOf = (x) => x.match(/<script>([\s\S]*?)<\/script>/)[1];
let n = 0;

// A) pg-support container
if (!t.includes('id="pg-support"')) {
  const supportDiv = `<!-- SUPPORT --><div id="pg-support" style="display:none"><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 style="margin:0">Обращения пользователей</h3><button class="btn sm" id="sup-refresh">Обновить</button></div><div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap"><select id="sup-status" style="height:36px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt);padding:0 8px"><option value="">Все статусы</option><option value="new">Новые</option><option value="in_progress">В работе</option><option value="waiting_user">Ждут ответа</option><option value="resolved">Решённые</option><option value="rejected">Отклонённые</option><option value="archived">Архив</option></select><input id="sup-q" placeholder="HAB-логин / номер / тема…" style="flex:1;min-width:160px;height:36px;padding:0 12px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt)"><button class="btn sm" id="sup-find">Найти</button></div><div style="overflow-x:auto"><table class="tbl" id="tbl-support"></table></div></div></div><!-- /SUPPORT -->\n      `;
  t = t.replace('<!-- SETTINGS -->', supportDiv + '<!-- SETTINGS -->');
  n++;
}
// B) support loader in map
if (!t.includes('support: loadSupport')) {
  t = t.replace("({ dashboard: loadDashboard, users: loadUsers, logs: loadLogs, campaigns: loadCampaigns, settings: loadSettings })[a.dataset.page]?.();",
    "({ dashboard: loadDashboard, users: () => { loadUsers(); loadProblems && loadProblems(); }, logs: loadLogs, campaigns: loadCampaigns, support: loadSupport, settings: loadSettings })[a.dataset.page]?.();");
  n++;
}
// C) persistent session core
if (!scriptOf(t).includes('persistSession')) {
  t = t.replace("let token = sessionStorage.getItem('habzap_admin_token') || '';",
    `let token = '';
  try {
    const saved = JSON.parse(localStorage.getItem('habzap_admin_session') || 'null');
    if (saved && saved.token && saved.exp && Date.now() < saved.exp) token = saved.token;
    else localStorage.removeItem('habzap_admin_session');
  } catch { localStorage.removeItem('habzap_admin_session'); }
  function persistSession(tok) { try { localStorage.setItem('habzap_admin_session', JSON.stringify({ token: tok, exp: Date.now() + 12 * 3600 * 1000 })); } catch { /* ignore */ } }
  function clearSession() { try { localStorage.removeItem('habzap_admin_session'); } catch { /* ignore */ } }`);
  n++;
}
// D) login persists
if (!t.includes('persistSession(token)')) {
  t = t.replace("token = JSON.parse(t).token;", "token = JSON.parse(t).token; persistSession(token);");
  n++;
}
// E) logout / password change clear
if (!t.includes('clearSession();')) {
  t = t.replace(/token = '';\s*sessionStorage\.removeItem\('habzap_admin_token'\);/g, "token = '';\n      clearSession();");
  n++;
}
// F) restoreSession on load
if (!t.includes('restoreSession')) {
  const lineEnd = t.indexOf('\n', t.indexOf('function showApp()'));
  const restore = `
  async function restoreSession() {
    if (!token) { showLogin(); return; }
    try {
      const r = await fetch(SUPA + '/rest/v1/rpc/admin_verify', { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const j = await r.json().catch(() => null);
      if (r.status === 200 && j && !j.message) showApp();
      else { token = ''; clearSession(); showLogin(); }
    } catch { showLogin(); }
  }
  restoreSession();`;
  t = t.slice(0, lineEnd) + restore + t.slice(lineEnd);
  n++;
}
fs.writeFileSync('site/admin.html', t, 'utf8');
// VERIFY ALL
const s = scriptOf(t);
const markers = {
  'pg-support': t.includes('id="pg-support"'),
  'support loader': t.includes('support: loadSupport'),
  'persistSession fn': s.includes('function persistSession'),
  'login persists': t.includes('persistSession(token)'),
  'clearSession': s.includes('function clearSession'),
  'restoreSession': s.includes('restoreSession'),
};
console.log('applied:', n, '| markers:', JSON.stringify(markers));
require('fs').writeFileSync(process.env.TEMP + '/admin-final.js', s);
const { execSync } = require('child_process');
try { execSync('node --check "' + process.env.TEMP + '/admin-final.js"', { stdio: 'pipe' }); console.log('SYNTAX OK'); } catch (e) { console.log('SYNTAX FAIL', String(e.stderr).split('\n')[1]); }
if (Object.values(markers).every(Boolean)) {
  execSync('git add site/admin.html', { stdio: 'pipe' });
  execSync('git -c user.name=HABEICM -c user.email=147593768+HABEICM@users.noreply.github.com commit -q -m "fix(admin): re-apply full admin fixes (sections, persistent session) in one verified commit"', { stdio: 'pipe' });
  execSync('git push origin main', { stdio: 'pipe' });
  console.log('COMMITTED + PUSHED:', execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim());
}