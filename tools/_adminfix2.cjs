'use strict';
// Wire persistSession/clearSession into login/logout/password-change.
const fs = require('fs');
let t = fs.readFileSync('site/admin.html', 'utf8');
const script = t.match(/<script>([\s\S]*?)<\/script>/)[1];
// show the login success assignment
const li = script.indexOf("token = JSON.parse(t).token");
console.log('--- login site ---');
console.log(script.slice(li - 250, li + 150));