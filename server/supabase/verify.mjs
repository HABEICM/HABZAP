import fs from 'node:fs';
const base = 'https://hhqoebmchqmmjkwbvfsb.supabase.co';
const anon = fs.readFileSync(process.env.TEMP + '/sb-anon.txt', 'utf8').trim();
const H = { apikey: anon, 'Content-Type': 'application/json' };
const rpc = async (fn, body) => {
  const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body || {}) });
  const txt = await r.text();
  return { status: r.status, body: txt.slice(0, 300) };
};
let pass = 0, fail = 0;
const check = (n, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? ' — ' + extra : ''}`); ok ? pass++ : fail++; };

// 1 bootstrap state probe
const bs = await rpc('admin_bootstrap', { password: 'x'.repeat(40) });
check('bootstrap idempotent-guard', bs.body.includes('ALREADY_BOOTSTRAPPED'), bs.body.slice(0, 60));

// 2 login
const pw = fs.readFileSync(process.env.TEMP + '/sb-admin-pw.txt', 'utf8').trim();
const lg = await rpc('admin_login', { p_username: 'HABEICM', p_password: pw });
let token = null;
try { token = JSON.parse(lg.body).token; } catch {}
check('admin_login', !!token, lg.status === 200 ? 'token ok' : lg.body.slice(0, 120));
if (!token) { console.log('login failed — abort diagnostics'); process.exit(1); }

// 3 stats with token
const st = await rpc('stats_overview', { token });
const stj = JSON.parse(st.body);
check('stats_overview', stj.installs !== undefined, `installs=${stj.installs}`);

// 4 bad token
const bt = await rpc('stats_overview', { token: 'aaaa.bbbb.cccc' });
check('bad token rejected', bt.body.includes('BAD_TOKEN') || bt.body.includes('SESSION'), bt.body.slice(0, 60));

// 5 client hello (valid hex id)
const ch = await rpc('client_hello', { p_install_id: 'cafe00000000000001', p_app_version: '2.0.0-beta.3-TEST', p_telemetry: true });
check('client_hello', ch.body.includes('"ok"'), ch.body.slice(0, 60));

// 6 event
const ev = await rpc('client_event', { p_install_id: 'cafe00000000000001', p_type: 'app.start', p_component: 'main', p_level: 'info', p_message: 'TEST event from verify', p_app_version: '2.0.0-beta.3-TEST' });
check('client_event', ev.body.includes('"ok"'), ev.body.slice(0, 60));

// 7 banner upload (admin)
const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const bu = await rpc('banner_upload', { token, name: 'test.png', fmt: 'png', b64: pngB64 });
const buj = JSON.parse(bu.body);
check('banner_upload', !!buj.path, buj.path || bu.body.slice(0, 80));

// 8 campaign create
const cs = await rpc('campaign_save', { token, data: { name: 'Launch', advertiser: 'HABEICM', headline: 'HABZAP 2.0', click_url: 'https://habeicm.github.io/HABZAP/', banner_path: buj.path, format: 'png', priority: 100 } });
const csj = JSON.parse(cs.body);
check('campaign_save', !!csj.id, 'id=' + csj.id);

// 9 manifest now contains it
const man = await rpc('ads_manifest', {});
const mj = JSON.parse(man.body);
check('ads_manifest has campaign', mj.campaigns.length > 0, JSON.stringify(mj.campaigns[0] || {}).slice(0, 80));

// 10 decision
const dec = await rpc('ads_decision', { placement: 'home_bottom' });
check('ads_decision', dec.body.includes('Launch'), dec.body.slice(0, 100));

// 11 impression + dedupe
const i1 = await rpc('client_impression', { p_campaign_id: csj.id, p_install_id: 'cafe00000000000001' });
const i2 = await rpc('client_impression', { p_campaign_id: csj.id, p_install_id: 'cafe00000000000001' });
check('impression + dedupe', i1.body.includes('"ok"') && i2.body.includes('dedup'), i1.body.slice(0, 40) + ' / ' + i2.body.slice(0, 40));

// 12 click
const cl = await rpc('client_click', { p_campaign_id: csj.id });
check('client_click', cl.body.includes('habeicm.github.io'), cl.body.slice(0, 80));

// 13 stats reflect
const st2 = JSON.parse((await rpc('stats_overview', { token })).body);
check('analytics live', st2.installs >= 1 && st2.impressions >= 1 && st2.clicks >= 1, `installs=${st2.installs} imp=${st2.impressions} clicks=${st2.clicks}`);

// 14 events listed
const evl = JSON.parse((await rpc('events_list', { token, q: 'TEST event' })).body);
check('events visible', evl.rows.length >= 1, `${evl.rows.length} rows`);

// 15 installs listed
const il = JSON.parse((await rpc('installs_list', { token, q: 'cafe00000000000001' })).body);
check('install listed', il.rows.length === 1 && il.rows[0].app_version.includes('TEST'));

// 16 logout invalidates
const lo = await rpc('admin_logout', { token });
const ag = await rpc('stats_overview', { token });
check('logout invalidates session', ag.body.includes('SESSION_EXPIRED') || ag.body.includes('BAD_TOKEN'));

console.log(`\n=== ${pass} PASS, ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);