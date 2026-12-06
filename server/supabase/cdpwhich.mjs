// Identify WHICH script has the SyntaxError: enable Debugger + capture scriptParsed/scriptFailedToParse.
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
const failed = [];
const parsed = [];
ws.addEventListener('message', (d) => {
  const m = JSON.parse(d.data);
  if (m.method === 'Debugger.scriptFailedToParse') failed.push(m.params.url + ' @' + m.params.startLine);
  if (m.method === 'Debugger.scriptParsed') parsed.push(m.params.url);
  if (m.id) { /* ignore */ }
});
ws.addEventListener('open', () => {
  ws.send(JSON.stringify({ id: 1, method: 'Debugger.enable', params: {} }));
  ws.send(JSON.stringify({ id: 2, method: 'Page.enable', params: {} }));
  setTimeout(() => { ws.send(JSON.stringify({ id: 3, method: 'Page.reload', params: {} })); }, 400);
  setTimeout(() => {
    console.log('FAILED scripts:', failed.length ? failed : 'none');
    console.log('parsed count:', parsed.length);
    ws.close(); process.exit(0);
  }, 6000);
});