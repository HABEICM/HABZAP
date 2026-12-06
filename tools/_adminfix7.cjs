'use strict';
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
const broken = "token = JSON.parse(t).token; sessionStorage.setItem('habzap_admin_token', token); showApp();";
if (t.includes(broken)) {
  t = t.replace(broken, "token = JSON.parse(t).token; persistSession(token); showApp();");
  console.log('login persist wired');
}
// also confirm logout + password change use clearSession now
console.log('logout clearSession:', t.includes("clearSession();"));
fs.writeFileSync('site/admin.html', t, 'utf8');
const s = t.match(/<script>([\s\S]*?)<\/script>/)[1];
require('fs').writeFileSync(process.env.TEMP + '/admin-z.js', s);
const { execSync } = require('child_process');
try { execSync('node --check "' + process.env.TEMP + '/admin-z.js"', { stdio: 'pipe' }); console.log('script OK'); } catch (e) { console.log('FAIL', String(e.stderr).split('\n')[1]); }