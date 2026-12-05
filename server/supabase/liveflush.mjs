// Access the LIVE telemetry module through Module._cache and test flush in-place.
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
    const keys = Object.keys(Module._cache).filter(k => k.includes('telemetry') || k.includes('backend') || k.includes('main/main.js'));
    if (!keys.length) return { noCache: true };
    const tmPath = keys.find(k => k.includes('telemetry'));
    const mainPath = keys.find(k => k.includes('main/main.js'));
    const tm = Module._cache[tmPath]?.exports;
    const main = Module._cache[mainPath];
    const settings = Module._cache[Object.keys(Module._cache).find(k => k.includes('core/settings'))]?.exports;
    const result = {
      modules: keys.map(k => k.slice(-40)),
      telemetry: settings ? settings.get('telemetry') : 'settings-not-found',
      tmSend: typeof (tm && tm.send),
      tmStart: typeof (tm && tm.start),
      queueBefore: (tm && tm.readQueue ? tm.readQueue() : []).length,
    };
    if (settings && tm && tm.flush && settings.get('installId')) {
      const fr = await tm.flush(settings.get('installId'), settings.get('appVersion') || 'unknown');
      result.flush = fr;
    }
    result.queueAfter = (tm && tm.readQueue ? tm.readQueue() : []).length;
    return result;
  } catch (e) { return { threw: String(e).slice(0, 200) }; }
})()`);
console.log(JSON.stringify(res, null, 1));
ws.close();
process.exit(0);