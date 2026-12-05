// THE decisive probe: settings.get('telemetry') in the LIVE process via absolute asar require.
const ws = new WebSocket('ws://127.0.0.1:9231/3105b6cc-cca1-49f4-9fe5-e7bec1c05141');
let id = 0;
const pending = new Map();
const send = (method, params) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });

const res = await ev(`(() => {
  const rq = process.mainModule.require;
  const base = process.resourcesPath + '/app.asar/src/main/core/';
  const settings = rq(base + 'settings.js');
  return {
    telemetry: settings.get('telemetry'),
    telemetryType: typeof settings.get('telemetry'),
    rawHasKey: Object.prototype.hasOwnProperty.call(settings.all(), 'telemetry'),
    allKeys: Object.keys(settings.all()).slice(0, 30),
  };
})()`);
console.log(JSON.stringify(res, null, 1));
ws.close();
process.exit(0);