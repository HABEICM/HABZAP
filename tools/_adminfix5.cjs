'use strict';
// Insert the session-restore block right after showApp/showLogin definitions.
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
if (t.includes('restoreSession')) { console.log('already wired'); process.exit(0); }
const anchor = "function showApp() { $('scr-login').style.display = 'none'; $('scr-app').style.display = 'flex'; loadDashboar";
if (!anchor) { console.log('showApp anchor not found'); process.exit(1); }
// find full showApp line end
const lineEnd = t.indexOf('\n', t.indexOf('function showApp()'));
const restore = `
  // session restore: verify the saved token against the server before showing the app
  async function restoreSession() {
    if (!token) { showLogin(); return; }
    try {
      const r = await fetch(SUPA + '/rest/v1/rpc/admin_verify', { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const j = await r.json().catch(() => null);
      if (r.status === 200 && j && j.ok !== false && !j.message) showApp();
      else { token = ''; clearSession(); showLogin(); }
    } catch { showLogin(); }
  }
  restoreSession();`;
t = t.slice(0, lineEnd) + restore + t.slice(lineEnd);
fs.writeFileSync('site/admin.html', t, 'utf8');
console.log('restoreSession added');
const s = t.match(/<script>([\s\S]*?)<\/script>/)[1];
require('fs').writeFileSync(process.env.TEMP + '/admin-y.js', s);
const { execSync } = require('child_process');
try { execSync('node --check "' + process.env.TEMP + '/admin-y.js"', { stdio: 'pipe' }); console.log('script OK'); } catch (e) { console.log('FAIL', String(e.stderr).split('\n')[1]); }