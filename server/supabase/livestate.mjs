// Live-state probe: settings values + direct telemetryHello call + flush result.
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
  const settings = require('./core/settings.js');
  const backend = require('./core/backend.js');
  return {
    telemetry: settings.get('telemetry'),
    installId: (settings.get('installId') || 'none').slice(0, 10),
    habId: settings.get('habId') || 'none',
    notifications: settings.get('notifications'),
    backendEnabled: backend.enabled,
    backendRpc: backend.rpc('client_hello').slice(0, 60),
    hasTelemetryModule: (() => { try { const tm = require('./core/telemetry.js'); return typeof tm.send + '/' + typeof tm.start; } catch (e) { return 'ERR: ' + e.message.slice(0, 60); } })(),
  };
})()`);
console.log('STATE:', JSON.stringify(state, null, 1));

// call telemetryHello directly and wait
const call = await ev(`(async () => {
  try {
    const settings = require('./core/settings.js');
    const telemetryHello = undefined; // not reachable via eval scope; do the steps manually
    const net = require('./core/net.js');
    const backend = require('./core/backend.js');
    const r = await net.postJson(backend.rpc('client_hello'), { p_install_id: settings.get('installId'), p_app_version: 'test', p_telemetry: true }, 10000, backend.headers());
    return { status: r.status, body: JSON.stringify(r.json || {}).slice(0, 80) };
  } catch (e) { return { threw: String(e).slice(0, 160) }; }
})()`);
console.log('manual hello:', JSON.stringify(call));

ws.close();
process.exit(0);