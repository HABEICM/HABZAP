'use strict';
const { execSync } = require('child_process');
execSync('git show 04d1b30:src/renderer/js/pages/profiles.js > src/renderer/js/pages/profiles.js', { cwd: process.cwd(), shell: true });
const t = require('fs').readFileSync('src/renderer/js/pages/profiles.js', 'utf8');
console.log('restored:', t.length, 'chars | render:', t.includes('render(page, app)'), '| refresh:', t.includes('refresh(app)'));
try { require('child_process').execSync('node --check src/renderer/js/pages/profiles.js', { stdio: 'pipe' }); console.log('SYNTAX OK'); } catch (e) { console.log('SYNTAX FAIL:', String(e.stderr).slice(0, 200)); }