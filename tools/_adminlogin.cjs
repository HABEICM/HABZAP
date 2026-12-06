'use strict';
// rpc(): only attach token when we have one (admin_login has no token param).
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
if (!t.includes('const payload = token ?')) {
  t = t.replace('const payload = { token, ...(body || {});', 'const payload = token ? { token, ...(body || {}) } : { ...(body || {}) };');
  // guard the exact string (semicolon placement)
  if (!t.includes('const payload = token ?')) {
    t = t.replace('const payload = { token, ...(body || {}) };', 'const payload = token ? { token, ...(body || {}) } : { ...(body || {}) };');
  }
}
fs.writeFileSync('site/admin.html', t, 'utf8');
const s = t.match(/<script>([\s\S]*?)<\/script>/)[1];
console.log('payload guarded:', s.includes('const payload = token ?'));
require('fs').writeFileSync(process.env.TEMP + '/admin-p.js', s);
const { execSync } = require('child_process');
try { execSync('node --check "' + process.env.TEMP + '/admin-p.js"', { stdio: 'pipe' }); console.log('SYNTAX OK'); } catch (e) { console.log('FAIL', String(e.stderr).split('\n')[1]); }
// commit + push (site change → deploy runs)
execSync('git add site/admin.html', { stdio: 'pipe' });
execSync('git -c user.name=HABEICM -c user.email=147593768+HABEICM@users.noreply.github.com commit -q -m "fix(admin): login RPC without empty token param (PGRST202 root cause of dead login button)"', { stdio: 'pipe' });
execSync('git push origin main', { stdio: 'pipe' });
console.log('PUSHED:', execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim());