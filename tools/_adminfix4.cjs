'use strict';
// Add server-side session verification on page load (only showApp if admin_verify passes).
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
const script = t.match(/<script>([\s\S]*?)<\/script>/)[1];
// find where showApp is called on startup
const idx = script.indexOf('showApp()');
console.log('--- startup flow around showApp ---');
console.log(script.slice(Math.max(0, idx - 400), idx + 100));