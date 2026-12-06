'use strict';
const { execSync } = require('child_process');
const t = require('fs').readFileSync('src/main/managers/adManager.js', 'utf8');
// find the hourly timer: search "3600" or "60 * 60" or "refreshAds"
for (const key of ['3600', "60 * 60", 'refresh', 'schedule', 'hourly', 'setInterval', 'setTimeout']) {
  const i = t.indexOf(key);
  if (i >= 0) console.log('--- ' + key + ' @' + i + ' ---\n' + t.slice(Math.max(0, i - 250), i + 400));
}
// main.js side interval (who calls ads refresh hourly?) — log line "Ads: manifest" happens at xx:10:21 — hourly timer in main.js
const m = require('fs').readFileSync('src/main/main.js', 'utf8');
const mi = m.indexOf('3600');
console.log('--- main.js 3600 ---\n' + m.slice(Math.max(0, mi - 300), mi + 300));