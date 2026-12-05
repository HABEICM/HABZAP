// Live-state probe via process.mainModule.require (ESM eval has no require).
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

const state = await ev(`(() => {
  const rq = process.mainModule.require;
  const settings = rq('./core/settings.js');
  const backend = rq('./core/backend.js');
  const tm = rq('./core/telemetry.js');
  return {
    telemetry: settings.get('telemetry'),
    installId: (settings.get('installId') || 'none').slice(0, 10),
    habId: settings.get('habId') || 'none',
    backendEnabled: backend.enabled,
    tmTypes: typeof tm.send + '/' + typeof tm.start,
    helloFnType: typeof globalThis.telemetryHello,
  };
})()`);
console.log('STATE:', JSON.stringify(state, null, 1));

// direct hello through the LIVE module
const call = await ev(`(async () => {
  const rq = process.mainModule.require;
  const settings = rq('./core/settings.js');
  const net = rq('./core/net.js');
  const backend = rq('./core/backend.js');
  const r = await net.postJson(backend.rpc('client_hello'), { p_install_id: settings.get('installId'), p_app_version: 'live-probe', p_telemetry: true }, 10000, backend.headers());
  return { status: r.status, body: JSON.stringify(r.json || {}).slice(0, 90) };
})()`);
console.log('live-module hello:', JSON.stringify(call));

// if telemetryHello exists as a live closure, call it
const direct = await ev(`(async () => {
  if (typeof telemetryHello !== 'function') return 'telemetryHello not in eval scope (expected)';
  telemetryHello();
  return 'called';
})()`);
console.log(direct);
ws.close();
process.exit(0);