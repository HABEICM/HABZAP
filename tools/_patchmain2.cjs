'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to);
  n++;
  console.log('OK  ', label);
};

rep("ipcMain.handle('updates:apply', (e, key, info) => {", "ipcMain.handle('updates:apply', async (e, key, info) => {", 'updates:apply async');

// zapret:start uses alias `zapret` and var `res`
rep("    const res = await zapret.start(strategy);\n    if (res.ok) settings.set({ lastStrategy: res.strategy,",
    "    const res = await zapret.start(strategy);\n    telemetryEvent(res && res.ok ? 'zapret.start' : 'zapret.error', 'zapret', res && res.ok ? 'info' : 'error', res && res.ok ? ('Стратегия: ' + strategy) : ((res && res.error) || 'неизвестная ошибка'));\n    if (res.ok) settings.set({ lastStrategy: res.strategy,", 'zapret start event');

// zapret:stop
rep("    const res = await zapret.stop({ force });\n    if (res.ok) settings.set({ restoreComponents:",
    "    const res = await zapret.stop({ force });\n    telemetryEvent('zapret.stop', 'zapret', 'info', 'Остановка zapret');\n    if (res.ok) settings.set({ restoreComponents:", 'zapret stop event');

// tgws:start — find its shape
const m = t.match(/ipcMain\.handle\('tgws:start'[^{]*\{[\s\S]{0,200}?(await tgwsManager\.start\(\)|const r = await tgws\.start\(\))/);
if (m) console.log('tgws:start uses:', m[1]);
else console.log('tgws:start pattern unknown — inspect separately');

fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done, patches:', n);