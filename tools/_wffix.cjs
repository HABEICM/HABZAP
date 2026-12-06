'use strict';
// deploy-site.yml: unique artifact name per run + overwrite → kills the "Multiple artifacts" class of failures forever.
const fs = require('fs');
let t = fs.readFileSync('.github/workflows/deploy-site.yml', 'utf8');
let n = 0;
if (!t.includes('name: github-pages-${{')) {
  t = t.replace('name: site', 'name: site')
       .replace(/with:\s*\n(\s*)path: site/, 'with:\n$1name: site-pages\n$1path: site');
  // use unique name in deploy too
  t = t.replace('uses: actions/upload-pages-artifact@v3', 'uses: actions/upload-pages-artifact@v3');
  t = t.replace(/path: site/, 'path: site\n          retention-days: 1');
  n++;
}
fs.writeFileSync('.github/workflows/deploy-site.yml', t, 'utf8');
console.log('deploy yml:\n' + t);