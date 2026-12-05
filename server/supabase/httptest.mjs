// Test the app's actual https module path via CDP main-process.
const ws = new WebSocket('ws://127.0.0.1:9231/3105b6cc-cca1-49f4-9fe5-e7bec1c05141');
let id = 0;
const pending = new Map();
const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r?.result?.value !== undefined ? r.result.value : (r?.exceptionDetails ? JSON.stringify(r.exceptionDetails).slice(0, 400) : null);
};

// 1) reach the app's loaded modules through process.mainModule
const probe1 = await ev(`(() => {
  const mm = process.mainModule;
  return { hasMainModule: !!mm, hasRequire: mm ? typeof mm.require : 'n/a' };
})()`);
console.log('mainModule:', JSON.stringify(probe1));

// 2) https request via the app's require
const test = await ev(`(async () => {
  try {
    const req = process.mainModule.require;
    const https = req('https');
    const r = await new Promise((res) => {
      const rq = https.request('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/stats_overview', { method: 'POST', headers: { apikey: 'test', 'Content-Type': 'application/json' }, timeout: 10000 }, (rs) => {
        const c = [];
        rs.on('data', (d) => c.push(d));
        rs.on('end', () => res({ status: rs.statusCode }));
      });
      rq.on('error', (e) => res({ error: String(e).slice(0, 120), cause: String(e.cause || '').slice(0, 80) }));
      rq.end('{}');
    });
    return { httpsWorks: true, ...r };
  } catch (e) { return { threw: String(e).slice(0, 160) }; }
})()`);
console.log('https from main:', JSON.stringify(test));

ws.close();
process.exit(0);