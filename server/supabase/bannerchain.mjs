// Upload REAL banner + attach to campaign + verify full manifest chain.
import fs from 'node:fs';
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
const base = 'https://hhqoebmchqmmjkwbvfsb.supabase.co';
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, body) => { const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body || {}) }); return { status: r.status, json: await r.json().catch(() => null), text: (await r.text().catch(() => '')) }; };

const png = fs.readFileSync('C:/Users/habeicm/Desktop/HABZAPRETOW/src/renderer/assets/brand/icon-512.png');
console.log('icon bytes:', png.length);
const up = await rpc('banner_upload', { token, p_name: 'habzap.png', p_fmt: 'png', p_b64: png.toString('base64') });
console.log('upload:', up.status, JSON.stringify(up.json || up.text).slice(0, 120));
if (!up.json?.path) process.exit(1);
const path = up.json.path;

const upd = await rpc('campaign_save', { token, data: { id: 1, banner_path: path } });
console.log('campaign attach:', upd.status, JSON.stringify(upd.json));

const man = await rpc('ads_manifest', {});
console.log('manifest file:', man.json.campaigns[0]?.file);
const r4 = await fetch(man.json.campaigns[0].file);
console.log('banner fetch via edge fn:', r4.status, r4.headers.get('content-type'), (await r4.arrayBuffer()).byteLength, 'bytes');
const dec = await rpc('ads_decision', { placement: 'home_bottom' });
console.log('decision:', JSON.stringify(dec.json).slice(0, 140));