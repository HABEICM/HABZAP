'use strict';
// Fix bindChrome (link-community removed) + scan all page scripts for syntax errors.
const { execSync } = require('child_process');
const fs = require('fs');
let t = fs.readFileSync('src/renderer/js/app.js', 'utf8');
t = t.replace("document.getElementById('link-community').addEventListener('click', (e) => { e.preventDefault(); habzap.shellOpen('https://github.com/HABEICM/HABZAP'); });",
  "const ls2 = document.getElementById('link-support'); if (ls2) ls2.addEventListener('click', (e) => e.preventDefault());\n    const lg = document.getElementById('link-github'); if (lg) lg.addEventListener('click', (e) => { e.preventDefault(); habzap.shellOpen('https://github.com/HABEICM/HABZAP'); });");
fs.writeFileSync('src/renderer/js/app.js', t, 'utf8');
console.log('bindChrome fixed:', !t.includes('link-community'));

// syntax scan all pages
for (const f of fs.readdirSync('src/renderer/js/pages').filter((x) => x.endsWith('.js'))) {
  try { execSync('node --check "src/renderer/js/pages/' + f + '"', { stdio: 'pipe' }); console.log('OK  ', f); }
  catch (e) {
    const err = String(e.stderr);
    const ln = parseInt((err.match(/:(\d+)/) || [])[1] || '0');
    console.log('FAIL', f, 'line', ln, '—', err.slice(err.indexOf('\n'), err.indexOf('\n') + 120).trim());
    if (ln) {
      const src = fs.readFileSync('src/renderer/js/pages/' + f, 'utf8').split('\n');
      for (let i = Math.max(0, ln - 2); i <= Math.min(src.length - 1, ln); i++) console.log('   ' + (i + 1) + ': ' + src[i].slice(0, 130));
    }
  }
}