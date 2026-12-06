// Find the exact SyntaxError locations: check every page script with node --check and locate '(' issues.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const files = fs.readdirSync('src/renderer/js/pages').filter((f) => f.endsWith('.js'));
for (const f of files) {
  const p = 'src/renderer/js/pages/' + f;
  try { execSync('node --check "' + p + '"', { stdio: 'pipe' }); console.log('OK  ', f); }
  catch (e) {
    const err = String(e.stderr);
    const line = (err.match(/:(\d+)/) || [])[1];
    console.log('FAIL', f, 'line', line);
    if (line) {
      const src = fs.readFileSync(p, 'utf8').split('\n');
      const ln = parseInt(line) - 1;
      for (let i = Math.max(0, ln - 2); i <= Math.min(src.length - 1, ln + 1); i++) console.log('   ' + (i + 1) + ': ' + src[i].slice(0, 120));
    }
  }
}
// app.js too
try { execSync('node --check src/renderer/js/app.js', { stdio: 'pipe' }); console.log('OK   app.js'); } catch (e) { console.log('FAIL app.js', String(e.stderr).slice(0, 200)); }