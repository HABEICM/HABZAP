'use strict';
const fs = require('fs');
const t = fs.readFileSync('.github/workflows/build.yml', 'utf8');
const i = t.toLowerCase().indexOf('release');
console.log(t.slice(Math.max(0, i - 200), i + 800));