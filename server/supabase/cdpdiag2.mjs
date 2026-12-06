// Self-contained CDP diagnosis: fetch targets, connect, inspect.
const ref = 'hhqoebmchqmmjkwbvfsb';
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
if (!page) { console.log('no page target; targets:', targets.map((t) => t.type + ':' + (t.url || '').slice(0, 40)).join(', ')); process.exit(1); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const ev = async (expr) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
  return new Promise((res) => { pending.set(i, (r) => res(r?.result?.value !== undefined ? r.result.value : JSON.stringify(r).slice(0, 400))); });
};

const keys = await ev(`Object.keys(window.Pages || {}).join(', ') || 'EMPTY'`);
console.log('Pages keys:', keys);
const pages = await ev(`document.querySelectorAll('.page').length + ' | active=' + (document.querySelector('.page.active')?.id || 'none') + ' | contentChildren=' + document.getElementById('content')?.children.length`);
console.log('pages:', pages);
const home = await ev(`(document.getElementById('page-home')?.innerHTML || 'NO ELEMENT').slice(0, 120)`);
console.log('page-home html:', home);
const errs = await ev(`window.__errs ? window.__errs.length + ' errors: ' + window.__errs.slice(0, 3).join(' || ') : 'no capture'`);
console.log('errors:', errs);
const splash = await ev(`const s = document.getElementById('splash'); s ? (s.style.display + ' | ' + s.className) : 'REMOVED'`);
console.log('splash:', splash);

ws.close();
process.exit(0);