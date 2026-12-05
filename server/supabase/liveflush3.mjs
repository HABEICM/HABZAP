// Live flush v2: find settings by substring properly.
const ws = new WebSocket('ws://127.0.0.1:9231/3105b6cc-cca1-49f4-9fe5-e7bec1c05141');
let id = 0;
const pending = new Map();
const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r?.result?.value !== undefined ? r.result.value : (r?.exceptionDetails ? JSON.stringify(r.exceptionDetails).slice(0, 500) : null);
};

const res = await ev(`(async () => {
  try {
    const rq = process.mainModule.require;
    const Module = rq('module');
    const find = (needle) => Object.keys(Module._cache).find(k => k.includes(needle));
    const tm = Module._cache[find('core/telemetry')].exports;
    const net = Module._cache[find('core/net')].exports;
    const backend = Module._cache[find('core/backend')].exports;
    const settingsPath = find('core/settings');
    const settings = Module._cache[settingsPath].exports;
    const installId = settings.get('installId');
    const r = await net.postJson(backend.rpc('client_event'), { p_install_id: installId, p_type: 'diag.flush', p_component: 'diag', p_level: 'info', p_message: 'flush probe', p_app_version: 'probe' }, 10000, backend.headers());
    const fr = await tm.flush(installId, '2.0.0-beta.4');
    return { eventPost: r.status, installId: installId.slice(0, 10), flush: fr };
  } catch (e) { return { threw: String(e).slice(0, 300) }; }
})()`);
console.log(JSON.stringify(res, null, 1));
ws.close();
process.exit(0);