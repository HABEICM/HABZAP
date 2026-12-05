// The DEFINITIVE in-app test: postJson from the installed asar, exact app path.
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

const res = await ev(`(async () => {
  try {
    const rq = process.mainModule.require;
    const asar = process.resourcesPath + '/app.asar/src/main/core/';
    const net = rq(asar + 'net.js');
    const backend = rq(asar + 'backend.js');
    const settings = rq(asar + 'settings.js');
    const state = { telemetry: settings.get('telemetry'), installId: (settings.get('installId') || 'MISSING').slice(0, 10) };
    const r = await net.postJson(backend.rpc('client_hello'), { p_install_id: settings.get('installId'), p_app_version: 'in-app-probe', p_telemetry: true }, 10000, backend.headers());
    return { state, status: r.status, body: JSON.stringify(r.json || {}).slice(0, 90) };
  } catch (e) { return { threw: String(e).slice(0, 200) }; }
})()`);
console.log(JSON.stringify(res, null, 1));
ws.close();
process.exit(0);