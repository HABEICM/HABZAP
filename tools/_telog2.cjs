'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to); n++;
  console.log('OK  ', label);
};
rep("  function telemetryHello() {\n    try {",
    "  function telemetryHello() {\n    try {\n      logger.info('Telemetry: hello tick (telemetry=' + settings.get('telemetry') + ')');", 'hello tick log');
rep("    telemetryEvent('app.start', 'main', 'info', 'Запуск приложения');",
    "    telemetryEvent('app.start', 'main', 'info', 'Запуск приложения');\n    logger.info('Telemetry: scheduled (checkUpdates=' + settings.get('checkUpdates') + ')');", 'schedule log');
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done:', n);