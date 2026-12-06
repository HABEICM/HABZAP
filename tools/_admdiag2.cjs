'use strict';
const t = require('fs').readFileSync('site/admin.html', 'utf8');
// all onclick handlers in nav
const oc = [...t.matchAll(/<a[^>]*data-page="(\w+)"[^>]*>/g)];
oc.forEach((m) => console.log('nav:', m[0].slice(0, 90)));
// how does script switch pages
const script = t.match(/<script>([\s\S]*?)<\/script>/)[1];
for (const k of ['showPage', 'switchPage', 'pg-', "getElementById('pg-", "querySelectorAll('.nav'", "nav a"]) {
  const i = script.indexOf(k);
  if (i >= 0) { console.log('--- ' + k + ' at ' + i + ' ---'); console.log(script.slice(Math.max(0, i - 100), i + 350)); break; }
}
// auth section
const ai = script.indexOf('sessionStorage');
console.log('--- auth ---');
console.log(script.slice(Math.max(0, ai - 150), ai + 400));