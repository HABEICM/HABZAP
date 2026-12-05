'use strict';
// tick: pass real component versions.
const fs = require('fs');
// telemetry.js: accept versions
let t = fs.readFileSync('src/main/core/telemetry.js', 'utf8');
t = t.replace('async function tick(settings, appVersion) {', 'async function tick(settings, appVersion, zapretVersion, tgwsVersion) {');
t = t.replace("p_zapret_version: '', p_tgws_version: '', p_os_version: '', p_telemetry: true,", "p_zapret_version: zapretVersion || '', p_tgws_version: tgwsVersion || '', p_os_version: '', p_telemetry: true,");
fs.writeFileSync('src/main/core/telemetry.js', t, 'utf8');
console.log('telemetry tick versions: done');

// main.js: pass versions at both call sites
let m = fs.readFileSync('src/main/main.js', 'utf8');
m = m.replace("telemetry.tick(settings, paths.version()); } }, 30000);", "telemetry.tick(settings, paths.version(), updateManager.currentVersion('zapret'), updateManager.currentVersion('tgws')); } }, 30000);");
m = m.replace("telemetry.tick(settings, paths.version());\n", "telemetry.tick(settings, paths.version(), updateManager.currentVersion('zapret'), updateManager.currentVersion('tgws'));\n");
fs.writeFileSync('src/main/main.js', m, 'utf8');
console.log('main tick call sites: done');