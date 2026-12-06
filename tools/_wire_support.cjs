'use strict';
// Wire the Support page into the app: script tag, nav item (replacing Telegram-community bottom link), preload passthrough.
const fs = require('fs');
let n = 0;

// 1) index.html: script tag
let h = fs.readFileSync('src/renderer/index.html', 'utf8');
if (!h.includes('pages/support.js')) {
  h = h.replace('<script src="js/pages/updates.js"></script>', '<script src="js/pages/updates.js"></script>\n  <script src="js/pages/support.js"></script>');
  fs.writeFileSync('src/renderer/index.html', h, 'utf8');
  n++;
  console.log('OK   index.html script tag');
}

// 2) app.js: NAV item + Pages.support
let a = fs.readFileSync('src/renderer/js/app.js', 'utf8');
if (!a.includes("id: 'support'")) {
  a = a.replace("{ id: 'updates', label: 'Обновления', icon: 'refresh' },", "{ id: 'support', label: 'Поддержка', icon: 'send' },\n    { id: 'updates', label: 'Обновления', icon: 'refresh' },");
  fs.writeFileSync('src/renderer/js/app.js', a, 'utf8');
  n++;
  console.log('OK   nav item support');
}

// 3) index.html sidebar: bottom links — replace Telegram-сообщество with Поддержка + GitHub
if (!h.includes('link-support')) {
  h = h.replace(
    /<a[^>]*id="link-community"[^>]*>[\s\S]*?<\/a>/,
    `<a class="side-link" id="link-support" href="#" title="Центр поддержки"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-8.4 8.4c-1.2 0-2.4-.25-3.5-.7L3 21l1.8-6.1A8.38 8.38 0 1 1 21 11.5z"/></svg> Поддержка HABZAP</a>
    <a class="side-link" id="link-github" href="https://github.com/HABEICM/HABZAP" title="GitHub HABZAP" style="margin-top:2px"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.2.8-.5v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.4-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.5 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z"/></svg> GitHub HABZAP</a>`);
  fs.writeFileSync('src/renderer/index.html', h, 'utf8');
  n++;
  console.log('OK   sidebar links');
}

// 4) app.js: navigate('support') via the sidebar link — wire click
let aj = fs.readFileSync('src/renderer/js/app.js', 'utf8');
if (!aj.includes('link-support')) {
  aj = aj.replace("habzap.on('nav', (id) => this.navigate(id));",
    "habzap.on('nav', (id) => this.navigate(id));\n    const ls = document.getElementById('link-support');\n    if (ls) ls.addEventListener('click', (e) => { e.preventDefault(); this.navigate('support'); });");
  fs.writeFileSync('src/renderer/js/app.js', aj, 'utf8');
  n++;
  console.log('OK   app.js link wiring');
}
console.log('done:', n);