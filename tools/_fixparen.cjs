'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/renderer/js/pages/support.js', 'utf8');
const bad = "return gh; })()));";
const good = "return gh; })());";
if (t.includes(bad)) { t = t.replace(bad, good); fs.writeFileSync('src/renderer/js/pages/support.js', t, 'utf8'); console.log('extra paren removed'); }
else console.log('pattern not found — checking variants');
const { execSync } = require('child_process');
try { execSync('node --check src/renderer/js/pages/support.js', { stdio: 'pipe' }); console.log('support.js SYNTAX OK'); }
catch (e) { console.log('STILL FAIL:', String(e.stderr).split('\n').slice(0, 3).join(' | ')); }