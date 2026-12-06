// Check ALL page targets — maybe there are multiple renderers.
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
console.log('all targets:');
targets.forEach((t) => console.log(' -', t.type, '|', (t.title || '').slice(0, 30), '|', (t.url || '').slice(0, 70)));

const pages = targets.filter((t) => t.type === 'page');
for (const p of pages) {
  const ws = new WebSocket(p.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
  await new Promise((r) => { ws.addEventListener('open', r); });
  const ev = async (expr) => {
    const i = ++id;
    ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
    return new Promise((res) => { pending.set(i, (r) => res(r?.result?.value !== undefined ? r.result.value : 'ERR')); });
  };
  const info = await ev(`document.querySelectorAll('.page').length + ' pages | active=' + (document.querySelector('.page.active')?.id || 'none') + ' | settings=' + typeof Pages.settings + ' | support=' + typeof Pages.support + ' | homeHtml=' + (document.getElementById('page-home')?.innerHTML.length || 0)`);
  console.log('TARGET', (p.url || '').slice(-20), '→', info);
  ws.close();
}
process.exit(0);