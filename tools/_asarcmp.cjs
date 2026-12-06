'use strict';
// Compare source vs asar content of support.js (tail + size).
const { execSync } = require('child_process');
const src = require('fs').readFileSync('src/renderer/js/pages/support.js', 'utf8');
const out = process.env.TEMP + '/asar-support';
execSync('npx --yes @electron/asar extract "' + process.env.LOCALAPPDATA + '/Programs/HABZAP/resources/app.asar" "' + out + '"', { stdio: 'pipe' });
const asarFile = require('fs').readFileSync(out + '/src/renderer/js/pages/support.js', 'utf8');
console.log('source:', src.length, '| asar:', asarFile.length);
console.log('identical:', src === asarFile);
if (src !== asarFile) {
  // find first difference
  let i = 0;
  while (i < Math.min(src.length, asarFile.length) && src[i] === asarFile[i]) i++;
  console.log('first diff at char', i);
  console.log('SOURCE:', JSON.stringify(src.slice(i - 30, i + 60)));
  console.log('ASAR:  ', JSON.stringify(asarFile.slice(i - 30, i + 60)));
}
try { execSync('node --check "' + out + '/src/renderer/js/pages/support.js"', { stdio: 'pipe' }); console.log('asar support.js syntax: OK'); }
catch (e) { console.log('asar support.js syntax: FAIL —', String(e.stderr).split('\n')[1]); }