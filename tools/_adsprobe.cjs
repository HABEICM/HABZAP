'use strict';
const fs = require('fs');
const t = fs.readFileSync('src/main/managers/adsManager.js', 'utf8');
// refresh logic + version comparison + banner fetch
const i = t.indexOf('refresh');
console.log(t.slice(Math.max(0, i - 100), i + 1800));
console.log('=== size/validations ===');
const v = t.match(/maxBytes|bytes|length > \d+/g);
console.log(v ? v.join(', ') : 'none');