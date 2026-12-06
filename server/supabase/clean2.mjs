import fs from 'node:fs';
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const token = fs.readFileSync(process.env.TEMP + '/sb-tok.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, b) => { const r = await fetch('https://hhqoebmchqmmjkwbvfsb.supabase.co/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(b || {}) }); return { status: r.status, j: await r.json().catch(() => null) }; };
const ls = await rpc('sp_support_list', { token, p_status: '', p_category: '', q: '' });
const rows = (ls.j?.rows || []).filter((x) => /beta\.9|Проверка формы/i.test(x.subject));
if (rows.length) { const d = await rpc('sp_support_bulk_delete', { token, p_ids: rows.map((x) => x.id) }); console.log('deleted:', JSON.stringify(d.j || {})); }
else console.log('no test tickets');
const st = await rpc('sp_support_stats', { token });
console.log('total tickets now:', st.j?.total);
// also verify the app's live install row
const il = await rpc('installs_list', { token, q: '' });
(il.j?.rows || []).forEach((x) => console.log('install:', x.hab_id, '| v' + x.app_version, '| launches', x.launches));