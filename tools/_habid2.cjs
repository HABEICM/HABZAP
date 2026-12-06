'use strict';
// Populate sidebar user block + home.js hero-status marker attribute.
const fs = require('fs');
let n = 0;

// 1) app.js: fill sidebar user block when settings load
let a = fs.readFileSync('src/renderer/js/app.js', 'utf8');
if (!a.includes('side-hab')) {
  a = a.replace(/(this\.buildNav\(\);\r?\n)/,
    `$1    // sidebar user block (HAB-id)\n    const hab = this.settings.habId;\n    const su = document.getElementById('side-user');\n    if (su && hab) { document.getElementById('side-hab').textContent = hab; const ix = document.getElementById('side-hab-ix'); if (ix) ix.textContent = hab.slice(-2); }\n`);
  n++;
  console.log('OK   app.js sidebar fill');
}

// 2) home.js: mark the hero-status group with data-hero-status attribute
let hm = fs.readFileSync('src/renderer/js/pages/home.js', 'utf8');
if (!hm.includes('data-hero-status')) {
  // find the hero-status native_id element creation — look for 'hero-status' in the file
  const i = hm.indexOf('hero-status');
  if (i >= 0) {
    // find the el('div', { ..., native_id or id near hero-status — add data attribute to that div's attrs object
    // simplest: the hero-status div likely created as el('div', {...}) with class or id containing hero-status
    // find the pattern: `'hero-status'` usage — it might be inside el('div', { ... , ... }) — patch the surrounding object to add 'data-hero-status': ''
    // do a targeted replace of `native_id: 'hero-status'`? The renderer uses ids via el({id:...}) — search for the actual creation:
    const m = hm.match(/el\('div', \{([^}]*?)\}\)/g);
    console.log('hero-status context:', hm.slice(Math.max(0, i - 120), i + 60).replace(/\r?\n/g, ' | ').slice(0, 250));
  }
}
fs.writeFileSync('src/renderer/js/app.js', a, 'utf8');
console.log('done:', n);