// Re-set edge function secrets cleanly via Management API (no shell mangling).
import fs from 'node:fs';
const tok = 'process.env.SUPABASE_ACCESS_TOKEN || ''';
const ref = 'hhqoebmchqmmjkwbvfsb';
const svc = fs.readFileSync(process.env.TEMP + '/sb-service.txt', 'utf8').trim();
const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/secrets`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' },
  body: JSON.stringify([
    { name: 'SB_URL', value: `https://${ref}.supabase.co` },
    { name: 'SB_SERVICE_KEY', value: svc },
  ]),
});
console.log('secrets set:', r.status, await r.text());
// verify edge function secrets visibility is not exposed; just re-test banner2
await new Promise((r2) => setTimeout(r2, 8000));
const r3 = await fetch(`https://${ref}.supabase.co/functions/v1/banner2/b_1796505576_fcd2f1df.png`);
console.log('banner2 retest:', r3.status, r3.headers.get('content-type'), (await r3.arrayBuffer()).byteLength, 'bytes');