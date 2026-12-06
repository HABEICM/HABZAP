// CDP: check renderer state — pages, active page, console errors.
import fs from 'node:fs';
const ws = new WebSocket('ws://127.0.0.1:9241' + '/' + JSON.parse(fs.readFileSync(process.env.TEMP + '/cdp-page.json', 'utf8')).id);
let id = 0;
const pending = new Map();
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const ev = async (expr) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
  return new Promise((res) => { pending.set(i, (r) => res(r?.result?.value !== undefined ? r.result.value : JSON.stringify(r).slice(0, 300))); });
};

const pages = await ev(`document.querySelectorAll('.page').length + ' pages | active=' + (document.querySelector('.page.active')?.id || 'none') + ' | contentChildren=' + document.getElementById('content')?.children.length`);
console.log('PAGES:', pages);

const splash = await ev(`!!document.getElementById('splash')`);
console.log('splash:', splash);

const navItems = await ev(`document.querySelectorAll('.nav-item').length + ' nav items | groups=' + document.querySelectorAll('.nav-group').length`);
console.log('nav:', navItems);

const errors = await ev(`window.__errs ? JSON.stringify(window.__errs) : 'no error capture'`);
console.log('errors:', errors);

ws.close();
process.exit(0);