// Deep CDP: manually reproduce init steps to find the failure point.
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes('index.html'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const ev = async (expr) => {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
  return new Promise((res) => { pending.set(i, (r) => res(r?.result?.value !== undefined ? r.result.value : 'THROW: ' + JSON.stringify(r?.exceptionDetails || r).slice(0, 300))); });
};

console.log('1. content exists:', await ev(`!!document.getElementById('content')`));
console.log('2. el fn:', await ev(`typeof el`));
console.log('3. app obj on window:', await ev(`typeof window.app`));
console.log('4. habzap:', await ev(`typeof habzap`));
console.log('5. NAV_GROUPS on window:', await ev(`typeof window.NAV_GROUPS`));
// try creating pages manually — replicate init
const manual = await ev(`(() => {
  try {
    const content = document.getElementById('content');
    const pages = el('div', { class: 'pages' });
    content.appendChild(pages);
    return 'manual pages created, children now: ' + content.children.length;
  } catch (e) { return 'MANUAL FAILED: ' + e.message; }
})()`);
console.log('6. manual create:', manual);

// check app.js init state — is window.app the same object?
const appState = await ev(`window.app ? JSON.stringify({ page: window.app.page, settingsKeys: window.app.settings ? Object.keys(window.app.settings).length : 'none', pagesObj: Object.keys(window.app.pages || {}).join(',') }) : 'no window.app'`);
console.log('7. app state:', appState);

ws.close();
process.exit(0);