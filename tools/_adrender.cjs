'use strict';
const fs = require('fs');
// renderAd in app.js + .ad-slot CSS + fallbackBanner in adManager
const a = fs.readFileSync('src/renderer/js/app.js', 'utf8');
const ri = a.indexOf('renderAd(');
console.log('=== renderAd ===');
console.log(a.slice(ri, ri + 1200));
const css = fs.readFileSync('src/renderer/styles/theme.css', 'utf8');
const si = css.indexOf('.ad-slot');
console.log('=== .ad-slot css ===');
console.log(css.slice(si, si + 700));
const m = fs.readFileSync('src/main/managers/adManager.js', 'utf8');
const fb = m.indexOf('fallbackBanner');
console.log('=== fallbackBanner ===');
console.log(m.slice(fb, fb + 700));