'use strict';
// Wire telemetry events into real handlers (file-based patch, no shell quoting).
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to);
  n++;
  console.log('OK  ', label);
};

rep("'lastStrategy', 'season',", "'lastStrategy', 'season', 'telemetry',", 'whitelist telemetry');
rep("setTimeout(telemetryHello, 15_000);",
  "telemetryEvent('app.start', 'main', 'info', 'Запуск приложения');\n    setTimeout(telemetryHello, 8_000);", 'app.start event');
rep("const r = await zapretManager.start(strategy);",
  "const r = await zapretManager.start(strategy);\n    telemetryEvent(r && r.ok ? 'zapret.start' : 'zapret.error', 'zapret', r && r.ok ? 'info' : 'error', r && r.ok ? ('Стратегия: ' + strategy) : ((r && r.error) || 'неизвестная ошибка'));", 'zapret start event');
rep("const r = await tgwsManager.start();",
  "const r = await tgwsManager.start();\n    telemetryEvent(r && r.ok ? 'tgws.start' : 'tgws.error', 'tgws', r && r.ok ? 'info' : 'error', r && r.ok ? 'Proxy запущен' : ((r && r.error) || 'неизвестная ошибка'));", 'tgws start event');
rep("return updateManager.update(key, info, (p) => broadcast('updates:progress', { key, ...p }));",
  "const res = await updateManager.update(key, info, (p) => broadcast('updates:progress', { key, ...p }));\n    telemetryEvent(res && res.ok ? 'update.success' : 'update.fail', key, res && res.ok ? 'info' : 'error', res && res.ok ? ('Обновлено до ' + res.version) : ((res && res.error) || 'ошибка'));\n    return res;", 'update result event');
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('patches:', n);

// zapret:stop handler — add event after stop resolves (find the handler)
const m = t.match(/ipcMain\.handle\('zapret:stop'[\s\S]{0,600}?zapretManager\.stop\(([^)]*)\)/);
if (m) {
  const after = t.indexOf(m[0]) + m[0].length;
  const insert = `\n    telemetryEvent('zapret.stop', 'zapret', 'info', 'Остановка zapret');`;
  if (!t.slice(after, after + 80).includes('zapret.stop')) {
    t = t.slice(0, after) + insert + t.slice(after);
    fs.writeFileSync('src/main/main.js', t, 'utf8');
    console.log('OK   zapret stop event');
  } else console.log('SKIP zapret stop (already present)');
} else console.log('MISS zapret stop handler');