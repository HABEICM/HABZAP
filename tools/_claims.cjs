'use strict';
const fs = require('fs');
let t = fs.readFileSync('tools/build_site.mjs', 'utf8');
t = t.split('нулевая телеметрия').join('опциональная анонимная статистика');
t = t.split('Никакой телеметрии и аналитики. Что хранится').join('Анонимная статистика опциональна (отключается в настройках). Что хранится');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
t = t.split('"softwareVersion":"1.0.0-beta.1"').join('"softwareVersion":"' + pkg.version + '"');
fs.writeFileSync('tools/build_site.mjs', t, 'utf8');
console.log('fixed:', t.includes('опциональная анонимная статистика'), '| version in schema:', pkg.version);