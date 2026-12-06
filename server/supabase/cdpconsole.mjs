// Capture console messages + exceptions from the renderer (last 50).
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
const logs = [];
let mid = 0;
ws.addEventListener('message', (d) => {
  const m = JSON.parse(d.data);
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = (m.params.args || []).map((a) => a.value || a.description || '').join(' ');
    logs.push('[' + m.params.type + '] ' + text.slice(0, 200));
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const e = m.params.exceptionDetails;
    logs.push('[EXCEPTION] ' + (e.exception?.description || e.text || '').slice(0, 300));
  }
  if (m.method === 'Log.entryAdded') {
    logs.push('[' + m.params.entry.level + '] ' + (m.params.entry.text || '').slice(0, 200));
  }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
});
const pending = new Map();
ws.addEventListener('open', async () => {
  ws.send(JSON.stringify({ id: ++mid, method: 'Runtime.enable', params: {} }));
  ws.send(JSON.stringify({ id: ++mid, method: 'Log.enable', params: {} }));
  // reload the page to capture ALL console output from the start
  ws.send(JSON.stringify({ id: ++mid, method: 'Page.enable', params: {} }));
  await new Promise((r) => setTimeout(r, 300));
  ws.send(JSON.stringify({ id: ++mid, method: 'Page.reload', params: {} }));
  await new Promise((r) => setTimeout(r, 6000));
  console.log('=== CAPTURED ' + logs.length + ' messages ===');
  logs.slice(0, 40).forEach((l) => console.log(l));
  ws.close();
  process.exit(0);
});