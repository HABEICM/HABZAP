'use strict';
const fs = require('fs');
const a = fs.readFileSync('src/renderer/js/app.js', 'utf8');
// the actual renderAd METHOD definition
const m = a.match(/  renderAd\(ad\) \{[\s\S]*?\n  \},/);
console.log(m ? m[0] : 'not found');
// ad-slot css across files
for (const f of fs.readdirSync('src/renderer/styles')) {
  const c = fs.readFileSync('src/renderer/styles/' + f, 'utf8');
  const i = c.indexOf('.ad-slot');
  if (i >= 0) console.log('=== ' + f + ' ===\n' + c.slice(i, i + 800));
}