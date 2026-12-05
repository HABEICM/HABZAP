// Relaunch app with --inspect + decisive probe in one flow.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
try { execSync('taskkill /F /IM HABZAP.exe', { stdio: 'ignore' }); } catch {}
await new Promise((r) => setTimeout(r, 2000));
const proc = spawn(process.env.LOCALAPPDATA + '/Programs/HABZAP/HABZAP.exe', ['--inspect=9232'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 20000));
const list = await (await fetch('http://127.0.0.1:9232/json/list')).json();
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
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
    hasOwnTelemetry: Object.keys(settings.all()).includes('telemetry'),
    allValues: JSON.stringify(settings.all()).slice(0, 200),
  };
})()`);
console.log('DECISIVE:', JSON.stringify(res, null, 1));
ws.close(); proc.kill();
process.exit(0);