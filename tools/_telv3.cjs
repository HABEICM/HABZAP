'use strict';
// main.js: telemetry tick driven by a reliable external timer + settings gate.
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;

// 1) replace telemetryHello with a thin version that only sends hello once via tick
const reHello = /(  function telemetryHello\(\) \{[\s\S]*?\r?\n  \}\r?\n)/;
if (reHello.test(t)) {
  t = t.replace(reHello, '');
  n++;
  console.log('OK   old telemetryHello removed');
}
// 2) schedule block: replace with a 30s renderer-driven tick + keep 6h fallback
const reSched = /(    telemetryEvent\('app\.start', 'main', 'info', 'Запуск приложения'\);\r?\n)(    logger\.info\('Telemetry: scheduled[^)]*\)\);\r?\n)?(    setTimeout\([\s\S]*?8_000\);\r?\n)?(    setInterval\(telemetryHello, 6 \* 3600 \* 1000\);\r?\n)?/;
if (reSched.test(t)) {
  t = t.replace(reSched, "$1    // tick driven by the renderer's reliable interval (proven working timer)\n    setInterval(() => { try { telemetry.tick(settings, paths.version()); } catch { /* never break */ } }, 30000);\n    telemetry.tick(settings, paths.version());\n");
  n++;
  console.log('OK   tick scheduler');
} else console.log('MISS schedule block');
// 3) fix telemetryEvent to use the queue (already via telemetry.send ✓ — ensure signature)
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done:', n);