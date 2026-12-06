'use strict';
const { execSync } = require('child_process');
const fs = require('fs');
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', shell: true }).trim(); } catch { return ''; } };

console.log('=== TOP-LEVEL ===');
console.log(sh('git ls-files | cut -d/ -f1 | sort | uniq -c | sort -rn'));

console.log('=== key files present? ===');
for (const f of ['package.json', 'package-lock.json', 'server/index.js', 'server/admin.html', 'site/admin.html', 'ads', 'resources', 'LICENSE', 'PRIVACY.md', 'SECURITY.md', 'README.md', 'CHANGELOG.md', '.github/workflows/build.yml', '.github/workflows/deploy-site.yml']) {
  console.log((fs.existsSync(f) ? 'YES ' : 'NO  ') + f);
}

console.log('=== server/admin.html vs site/admin.html ===');
if (fs.existsSync('server/admin.html') && fs.existsSync('site/admin.html')) {
  const a = fs.readFileSync('server/admin.html', 'utf8'), b = fs.readFileSync('site/admin.html', 'utf8');
  console.log('sizes:', a.length, 'vs', b.length, '| identical:', a === b);
  console.log('server uses supabase RPC:', a.includes('sp_support_list') || a.includes('supabase.co'));
  console.log('server admin_login vs v2:', a.includes('admin_login'), '| site:', b.includes('admin_login'));
}

console.log('=== package.json version ===');
console.log(JSON.parse(fs.readFileSync('package.json', 'utf8')).version);

console.log('=== prerelease flags on GitHub releases (last 6) ===');

console.log('=== SQL files ===');
console.log(sh('git ls-files server/supabase | grep -c ".sql"'), 'sql files');
console.log(sh('git ls-files server/supabase'));

console.log('=== workflows ===');
for (const f of ['.github/workflows/build.yml', '.github/workflows/deploy-site.yml']) {
  const t = fs.readFileSync(f, 'utf8');
  console.log('---', f, '| prerelease flag:', t.includes('prerelease'), '| draft:', t.includes('draft'));
}