'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
const repRe = (re, to, label) => {
  if (!re.test(t)) { console.log('MISS', label); return; }
  t = t.replace(re, to); n++;
  console.log('OK  ', label);
};
repRe(/(const res = await tgws\.start\(\);\r?\n)(    if \(res\.ok\))/,
  "$1    telemetryEvent(res && res.ok ? 'tgws.start' : 'tgws.error', 'tgws', res && res.ok ? 'info' : 'error', res && res.ok ? 'Proxy запущен' : ((res && res.error) || 'неизвестная ошибка'));\r\n$2", 'tgws start event');
repRe(/(const res = await tgws\.stop\(([^)]*)\);\r?\n)(    if \(res\.ok\))/,
  "$1    telemetryEvent('tgws.stop', 'tgws', 'info', 'Остановка Telegram Proxy');\r\n$2", 'tgws stop event');
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done:', n);