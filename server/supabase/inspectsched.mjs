import fs from 'node:fs';
const out = process.env.TEMP + '/installed-main/src/main/main.js';
const t = fs.readFileSync(out, 'utf8');
const i = t.indexOf('setTimeout(telemetryHello');
console.log('setTimeout found at:', i);
if (i >= 0) console.log(t.slice(Math.max(0, i - 380), i + 200));
else {
  const j = t.indexOf('checkUpdates');
  console.log('checkUpdates at:', j);
  console.log(t.slice(Math.max(0, j - 200), j + 400));
}