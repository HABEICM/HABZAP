'use strict';
// Insert pg-support before the pg-settings container (real anchor).
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
if (!t.includes('id="pg-support"')) {
  const idx = t.indexOf('<div id="pg-settings"');
  if (idx < 0) { console.log('pg-settings anchor missing too!'); process.exit(1); }
  const supportDiv = `<div id="pg-support" style="display:none"><div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h3 style="margin:0">Обращения пользователей</h3><button class="btn sm" id="sup-refresh">Обновить</button></div><div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap"><select id="sup-status" style="height:36px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt);padding:0 8px"><option value="">Все статусы</option><option value="new">Новые</option><option value="in_progress">В работе</option><option value="waiting_user">Ждут ответа</option><option value="resolved">Решённые</option><option value="rejected">Отклонённые</option><option value="archived">Архив</option></select><input id="sup-q" placeholder="HAB-логин / номер / тема…" style="flex:1;min-width:160px;height:36px;padding:0 12px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt)"><button class="btn sm" id="sup-find">Найти</button></div><div style="overflow-x:auto"><table class="tbl" id="tbl-support"></table></div></div></div>\n      `;
  t = t.slice(0, idx) + supportDiv + t.slice(idx);
  fs.writeFileSync('site/admin.html', t, 'utf8');
  console.log('pg-support inserted before pg-settings');
} else console.log('already present');
// verify + commit + push
const markers = { pg: t.includes('id="pg-support"'), loader: t.includes('support: loadSupport'), persist: t.includes('persistSession(token)'), restore: t.includes('restoreSession') };
console.log('markers:', JSON.stringify(markers));
if (Object.values(markers).every(Boolean)) {
  const { execSync } = require('child_process');
  execSync('git add site/admin.html', { stdio: 'pipe' });
  execSync('git -c user.name=HABEICM -c user.email=147593768+HABEICM@users.noreply.github.com commit -q -m "fix(admin): pg-support container before settings (final piece)"', { stdio: 'pipe' });
  execSync('git push origin main', { stdio: 'pipe' });
  console.log('PUSHED:', execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim());
}