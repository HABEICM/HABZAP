'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const check = (p) => { try { execSync('node --check "' + p + '"', { stdio: 'pipe' }); return true; } catch { return false; } };
for (const p of ['src/renderer/js/util.js', 'src/renderer/js/icons.js', 'src/preload/preload.js', 'src/main/main.js']) {
  console.log((check(p) ? 'OK   ' : 'FAIL ') + p);
  if (!check(p)) {
    try { execSync('node --check "' + p + '"', { stdio: 'pipe' }); } catch (e) { console.log('   ', String(e.stderr).split('\n').slice(0, 3).join(' | ')); }
  }
}
// missing resources
const t = fs.readFileSync('src/renderer/index.html', 'utf8');
const refs = [...t.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((r) => !r.startsWith('http') && !r.startsWith('#'));
let missing = 0;
for (const r of refs) {
  const p = path.join('src/renderer', r.split('?')[0]);
  if (!fs.existsSync(p)) { console.log('MISSING:', r); missing++; }
}
console.log('refs:', refs.length, '| missing:', missing);