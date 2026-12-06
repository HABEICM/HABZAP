'use strict';
const fs = require('fs');
const u = fs.readFileSync('src/renderer/js/util.js', 'utf8');
const i = u.indexOf('renderAdInto');
console.log(u.slice(i, i + 1500));
// fallback.svg exists?
console.log('fallback.svg exists:', fs.existsSync('src/renderer/assets/ads/fallback.svg'));
if (fs.existsSync('src/renderer/assets/ads/fallback.svg')) console.log('fallback size:', fs.statSync('src/renderer/assets/ads/fallback.svg').size);