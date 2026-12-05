// CDP to the MAIN process: reproduce the hello failure and capture the REAL error.
import WebSocket from 'ws';
const ws = new WebSocket('ws://127.0.0.1:9231/3105b6cc-cca1-49f4-9fe5-e7bec1c05141');
let id = 0;
const pending = new Map();
const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.on('open', r); });

const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r?.result?.value !== undefined ? r.result.value : (r?.exceptionDetails ? JSON.stringify(r.exceptionDetails).slice(0, 300) : null);
};

await new Promise((r) => setTimeout(r, 1500));
// 1) can the main process even resolve/reach supabase?
const test = await ev(`(async () => {
  try {
    const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/stats_overview', { method: 'POST', headers: { apikey: 'test' }, body: '{}' });
    return { fetchWorks: true, status: r.status };
  } catch (e) { return { fetchWorks: false, err: String(e).slice(0, 160), cause: String(e.cause || '').slice(0, 100) }; }
})()`);
console.log('main-process fetch:', JSON.stringify(test));

// 2) call the app's OWN postJson path
const test2 = await ev(`(async () => {
  try {
    const net = require('./core/net.js');
    const backend = require('./core/backend.js');
    const r = await net.postJson(backend.rpc('client_hello'), { p_install_id: '0f9915b3abb37a875d56c23b33391456', p_app_version: '2.0.0-beta.4', p_telemetry: true }, 10000, backend.headers());
    return { status: r.status, body: JSON.stringify(r.json || {}).slice(0, 100) };
  } catch (e) { return { threw: String(e).slice(0, 160) }; }
})()`);
console.log('main postJson:', JSON.stringify(test2));

ws.close();
process.exit(0);