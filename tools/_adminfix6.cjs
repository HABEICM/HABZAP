'use strict';
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
const s = t.match(/<script>([\s\S]*?)<\/script>/)[1];
const i = s.indexOf('token = JSON.parse(t).token');
console.log('login site context:', s.slice(i - 10, i + 160).replace(/\r?\n/g, ' | '));