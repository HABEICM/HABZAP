'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/renderer/js/pages/home.js', 'utf8');
let n = 0;
// remove the broken addHabBadge approach
t = t.replace(/\r?\n\s*\/\/ HAB-id badge \(inserted into hero-status group at runtime\)\r?\n/, '\r\n');
t = t.replace(/\r?\n\s*addHabBadge\(app\);(?=[\s\S]*?addHabBadge\(app\) \{)/, '\r\n');
// remove the addHabBadge method entirely
const mStart = t.indexOf('  addHabBadge(app) {');
if (mStart !== -1) {
  // find the matching close: the method ends with '  },' at the same nesting — find '\n  },' after mStart
  const mEnd = t.indexOf('\n  },', mStart);
  if (mEnd !== -1) { t = t.slice(0, mStart) + t.slice(mEnd + 4); console.log('removed addHabBadge method'); }
}
// add HAB chip inside update() after the badge append
const anchor = "hs.appendChild(b); hs.appendChild(el('span', { class: 'txt', text: txt }));";
if (t.includes(anchor)) {
  t = t.replace(anchor, anchor + `\r\n      if ((window.app?.settings?.habId) && !hs.querySelector('.hab-chip')) {\r\n        hs.appendChild(el('span', { class: 'hab-chip', style: 'display:inline-flex;align-items:center;gap:6px;margin-left:10px;padding:4px 12px;border-radius:999px;background:var(--ink3);border:1px solid var(--line2);font-size:11.5px' },\r\n          el('span', { style: 'color:var(--txt3)', text: 'ID:' }),\r\n          el('span', { style: 'font-weight:700;color:var(--lime)', text: window.app.settings.habId }))); \r\n      }`);
  n++;
  console.log('OK   hab-chip in update()');
}
fs.writeFileSync('src/renderer/js/pages/home.js', t, 'utf8');
console.log('done:', n);