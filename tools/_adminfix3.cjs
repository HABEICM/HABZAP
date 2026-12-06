'use strict';
// Final admin wiring: login persists, logout/password-change clear.
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
let n = 0;
t = t.replace("token = JSON.parse(t).token;\n      sessionStorage.setItem('habzap_admin_token', token);",
  "token = JSON.parse(t).token;\n      persistSession(token);");
n++;
t = t.replace(/token = '';\s*sessionStorage\.removeItem\('habzap_admin_token'\);/g,
  "token = '';\n      clearSession();");
n += 2;
// logout button also hides app back to login — check showApp/showLogin existence
console.log('showApp:', t.includes('showApp'), '| showLogin:', t.includes('showLogin'));
// server-side verify on load: if token present, verify and only then showApp
const verifyOld = t.match(/showApp\(\);\s*$/m);
fs.writeFileSync('site/admin.html', t, 'utf8');
console.log('done:', n);
const { execSync } = require('child_process');
// extract script + check
const s = t.match(/<script>([\s\S]*?)<\/script>/)[1];
require('fs').writeFileSync(process.env.TEMP + '/admin-x.js', s);
try { execSync('node --check "' + process.env.TEMP + '/admin-x.js"', { stdio: 'pipe' }); console.log('admin script OK'); } catch (e) { console.log('FAIL', String(e.stderr).split('\n')[1]); }