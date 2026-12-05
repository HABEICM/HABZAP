'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/main.js', 'utf8');
let n = 0;
// 1) wrap the timer with a log line (CRLF-aware regex)
const re1 = /(    setTimeout\()telemetryHello(, 8_000\);)/;
if (re1.test(t)) { t = t.replace(re1, "$1() => { logger.info('Telemetry: timer fired'); telemetryHello(); }$2"); n++; console.log('OK   timer wrapped'); }
else console.log('MISS timer wrap');
// 2) first line inside telemetryHello (CRLF)
const re2 = /(  function telemetryHello\(\) \{\r?\n    try \{\r?\n)/;
if (re2.test(t)) { t = t.replace(re2, "$1      logger.info('Telemetry: hello entered');\n"); n++; console.log('OK   hello entry log'); }
else console.log('MISS hello entry');
fs.writeFileSync('src/main/main.js', t, 'utf8');
console.log('done:', n);