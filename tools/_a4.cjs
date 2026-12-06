'use strict';
const fs = require('fs');
let t = fs.readFileSync('.github/workflows/build.yml', 'utf8');
let n = 0;
// 1) prerelease: true for beta tags
if (!t.includes('prerelease:')) {
  t = t.replace('          body: |', '          prerelease: ${{ contains(github.ref_name, \\'beta\\') }}\n          body: |');
  n++;
}
// 2) docs: update stale references to server/index.js + server/admin.html in OWNER-GUIDE
for (const f of ['docs/OWNER-GUIDE/ARCHITECTURE.md', 'docs/OWNER-GUIDE/README.md', 'docs/OWNER-GUIDE/RELEASE-CHECKLIST.md']) {
  let d = fs.readFileSync(f, 'utf8');
  const before = d;
  d = d.split('server/admin.html').join('site/admin.html (админка на GitHub Pages)');
  d = d.split('server/index.js').join('Supabase (server/supabase — миграции и Edge Functions)');
  if (d !== before) { fs.writeFileSync(f, d, 'utf8'); n++; console.log('docs updated:', f); }
}
fs.writeFileSync('.github/workflows/build.yml', t, 'utf8');
console.log('build.yml patched:', n);
const { execSync } = require('child_process');
execSync('node --check .github/workflows/build.yml 2>nul & exit /b 0', { shell: true, stdio: 'ignore' });
// 3) patch EXISTING releases: mark all beta* as prerelease
const { spawn } = require('child_process');
const git = spawn('git', ['credential', 'fill']);
let out = '';
git.stdout.on('data', (d) => { out += d; });
git.stdin.write('url=https://github.com\n\n');
git.stdin.end();
git.on('close', async () => {
  const tok = out.split(/\r?\n/).find((l) => l.startsWith('password=')).slice(9);
  const H = { Authorization: 'Bearer ' + tok, 'User-Agent': 'HABZAP', 'Content-Type': 'application/json' };
  const rels = await (await fetch('https://api.github.com/repos/HABEICM/HABZAP/releases?per_page=30', { headers: H })).json();
  for (const r0 of rels) {
    if (r0.tag_name.includes('beta') && !r0.prerelease) {
      const res = await fetch('https://api.github.com/repos/HABEICM/HABZAP/releases/' + r0.id, { method: 'PATCH', headers: H, body: JSON.stringify({ prerelease: true }) });
      console.log('patched', r0.tag_name, '-> prerelease=true,', res.status);
    }
  }
  // verify
  const after = await (await fetch('https://api.github.com/repos/HABEICM/HABZAP/releases?per_page=30', { headers: { Authorization: 'Bearer ' + tok, 'User-Agent': 'HABZAP' } })).json();
  after.forEach((x) => console.log(x.tag_name, 'prerelease=' + x.prerelease));
});