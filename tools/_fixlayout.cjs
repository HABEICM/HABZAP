'use strict';
// Move side-user INSIDE the sidebar (it was inserted between sidebar and content, creating a 3rd flex column).
const fs = require('fs');
let h = fs.readFileSync('src/renderer/index.html', 'utf8');
// extract the side-user block
const suStart = h.indexOf('<div class="side-user"');
if (suStart === -1) { console.log('side-user not found'); process.exit(0); }
const suEnd = h.indexOf('</div>', h.indexOf('id="side-hab"')) + 6; // end of the inner wrapper div
// find the closing of side-user: it's a div with 2 children — find the matching </div> after the last inner element
let depth = 0, end = suStart;
for (let i = suStart; i < h.length; i++) {
  if (h[i] === '<' && h[i + 1] === 'd' && h.slice(i, i + 4) === '<div') depth++;
  if (h[i] === '<' && h[i + 1] === '/' && h.slice(i, i + 6) === '</div>') { depth--; if (depth === 0) { end = i + 6; break; } }
}
const suBlock = h.slice(suStart, end);
// remove from current position
h = h.slice(0, suStart) + h.slice(end);
// insert INSIDE the sidebar, before its closing </nav>
const navEnd = h.indexOf('</nav>');
h = h.slice(0, navEnd) + suBlock + '\n  ' + h.slice(navEnd);
// compact inline style (remove the bulky inline style, use CSS class instead)
h = h.replace(/style="margin:14px 14px 0;padding:10px 12px;border-radius:12px[^"]*"/, '');
fs.writeFileSync('src/renderer/index.html', h, 'utf8');
// verify structure: side-user should be INSIDE nav
const navOpen = h.indexOf('<nav');
const navClose = h.indexOf('</nav>');
const suPos = h.indexOf('side-user');
console.log('side-user inside nav:', suPos > navOpen && suPos < navClose);
// clean the app-shell close — check structure
const shellClose = h.indexOf('</div><main');
console.log('shell close direct to main:', h.slice(shellClose - 30, shellClose + 30));