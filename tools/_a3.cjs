'use strict';
const fs = require('fs');
let t = fs.readFileSync('.github/workflows/build.yml', 'utf8');
// find the release-publish step (gh release or softprops)
const r = t.match(/(gh release create[\s\S]{0,400}|softprops\/action-gh-release[\s\S]{0,300})/i);
console.log('release step found:', !!r);
if (r) console.log(r[0]);
else {
  // find any "release" job
  const j = t.match(/release:[\s\S]{0,600}/);
  console.log(j ? j[0] : 'no release job text');
}