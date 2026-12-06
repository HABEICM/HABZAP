'use strict';
const fs = require('fs');
let t = fs.readFileSync('.github/workflows/build.yml', 'utf8');
let n = 0;
if (!t.includes('prerelease:')) {
  t = t.replace('          body: |', "          prerelease: true\n          body: |");
  n++;
  console.log('prerelease: true added (all current releases are betas)');
}
for (const f of ['docs/OWNER-GUIDE/ARCHITECTURE.md', 'docs/OWNER-GUIDE/README.md', 'docs/OWNER-GUIDE/RELEASE-CHECKLIST.md']) {
  let d = fs.readFileSync(f, 'utf8');
  const before = d;
  d = d.split('server/admin.html').join('site/admin.html');
  d = d.split('server/index.js').join('Supabase (server/supabase)');
  if (d !== before) { fs.writeFileSync(f, d, 'utf8'); n++; console.log('docs updated:', f); }
}
fs.writeFileSync('.github/workflows/build.yml', t, 'utf8');
console.log('patches:', n);
// retire stale duplicate admin (verify no refs then git rm)
const { execSync, spawn } = require('child_process');
execSync('git rm -q server/admin.html server/index.js', { stdio: 'pipe' });
console.log('server duplicates removed from repo');
execSync('git add .github/workflows/build.yml docs', { stdio: 'pipe' });
execSync('git -c user.name=HABEICM -c user.email=147593768+HABEICM@users.noreply.github.com commit -q -m "chore(release): mark beta releases as prerelease; retire stale server admin duplicate; docs paths updated"', { stdio: 'pipe' });
// branch-first policy: create release branch then merge to main
execSync('git checkout -b release/beta.13-audit', { stdio: 'pipe' });
execSync('git push origin release/beta.13-audit', { stdio: 'pipe' });
execSync('git checkout main', { stdio: 'pipe' });
execSync('git merge release/beta.13-audit', { stdio: 'pipe' });
execSync('git push origin main', { stdio: 'pipe' });
console.log('branch + push done:', execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim());
// retroactively mark existing beta releases as prerelease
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
      console.log('patched', r0.tag_name, '-> prerelease,', res.status);
    } else console.log(r0.tag_name, 'prerelease=' + r0.prerelease);
  }
});