'use strict';
const fs = require('fs');

// --- support.js: add the missing comma between the two IIFEs in head ---
let sup = fs.readFileSync('src/renderer/js/pages/support.js', 'utf8');
const badSup = "))),(?:\\s*)\\(\\(\\) => \\{ const gh";
if (/(\)\)\),\s*\(\(\) => \{ const gh)/.test(sup)) { console.log('support: comma already ok?'); }
// find the exact broken junction: '...})())),\n      (() => { const gh' — need a comma; check what's there
const j = sup.indexOf('(() => { const gh');
if (j > 0) {
  const before = sup.slice(Math.max(0, j - 40), j);
  console.log('support junction before:', JSON.stringify(before));
  if (!before.trimEnd().endsWith(',')) {
    // insert comma after the preceding ')' run
    sup = sup.slice(0, j) + ',\n        ' + sup.slice(j);
    console.log('support: comma inserted');
  }
}
fs.writeFileSync('src/renderer/js/pages/support.js', sup, 'utf8');

// --- settings.js: rebuild the theme section properly ---
let st = fs.readFileSync('src/renderer/js/pages/settings.js', 'utf8');
// the broken construction: el('section', {...}, el('div', {... hab-id-row ...}),  <- unclosed, then line 15 continues args
// find and fix: locate "id: 'hab-id-row'" block and rebuild
const anchorStart = st.indexOf("const secTheme = el('section'");
const anchorEnd = st.indexOf('const secBehavior', anchorStart);
if (anchorStart >= 0 && anchorEnd > anchorStart) {
  const broken = st.slice(anchorStart, anchorEnd);
  console.log('settings broken block:\n' + broken.split('\n').map((l) => '  | ' + l.slice(0, 110)).join('\n'));
}