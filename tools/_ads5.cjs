'use strict';
const { execSync } = require('child_process');
const f = execSync('git grep -l "manifest v" -- src/main', { encoding: 'utf8', shell: true }).trim().split('\n')[0];
console.log('file:', f);
const t = require('fs').readFileSync(f, 'utf8');
// intervals
const ints = [...t.matchAll(/setInterval\([^;]*?,\s*([\d_ *+\-]+)\)/g)];
console.log('intervals:', ints.map((m) => m[1]).join(' | '));
// version check logic
const vi = t.indexOf('version');
console.log('--- version handling ---');
console.log(t.slice(Math.max(0, vi - 200), vi + 900));