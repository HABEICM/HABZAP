'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
const repRe = (re, to, label) => {
  if (!re.test(t)) { console.log('MISS', label); return; }
  t = t.replace(re, to);
  n++;
  console.log('OK  ', label);
};
repRe(/(const res = await zapret\.start\(strategy\);\r?\n)(    if \(res\.ok\))/,
  "$1    telemetryEvent(res && res.ok ? 'zapret.start' : 'zapret.error', 'zapret', res && res.ok ? 'info' : 'error', res && res.ok ? ('Стратегия: ' + strategy) : ((res && res.error) || 'неизвестная ошибка'));\r\n$2", 'zapret start event');
repRe(/(const res = await zapret\.stop\(\{ force \}\);\r?\n)(    if \(res\.ok\))/,
  "$1    telemetryEvent('zapret.stop', 'zapret', 'info', 'Остановка zapret');\r\n$2", 'zapret stop event');
// tgws:start — inspect actual body first
const m = t.match(/ipcMain\.handle\('tgws:start'[\s\S]{0,260}/);
if (m) console.log('TGWS context:\n' + m[0].split('\n').slice(0, 6).join('\n'));
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done:', n);