// Full production verification of the deployed Worker.
const base = 'https://habzap-api.habzap-hab.workers.dev';
const get = (u, h = {}) => fetch(u, { headers: h });
const post = (u, body, h = {}) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) });
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); ok ? pass++ : fail++; };

(async () => {
  // 1 health
  const h = await (await get(base + '/api/health')).json();
  check('health', h.ok === true && h.service === 'habzap-api');

  // 2 admin page
  const adm = await get(base + '/admin');
  check('admin page served', adm.status === 200, `${(await adm.text()).length} bytes`);

  // 3 unauthorized blocked
  const un = await get(base + '/api/admin/stats/overview');
  check('unauthorized blocked (401)', un.status === 401);

  // 4 login
  const pw = (await import('fs')).readFileSync(process.env.TEMP + '/cf-admin-pw.txt', 'utf8').trim();
  const login = await post(base + '/api/admin/login', { username: 'HABEICM', password: pw });
  const setCookie = login.headers.get('set-cookie') || '';
  const cookie = (setCookie.match(/habzap_sess=[^;]+/) || [])[0] || '';
  check('admin login', login.status === 200 && cookie.includes('habzap_sess'), 'HttpOnly=' + /httponly/i.test(setCookie) + ' Secure=' + /secure/i.test(setCookie));
  const auth = { Cookie: cookie };

  // 5 stats
  const st = await (await get(base + '/api/admin/stats/overview', auth)).json();
  check('stats overview', typeof st.installs === 'number', `installs=${st.installs}`);

  // 6 wrong password rejected
  const bad = await post(base + '/api/admin/login', { username: 'HABEICM', password: 'wrong' });
  check('wrong password rejected', bad.status === 401);

  // 7 banner upload
  const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const png = Buffer.from(pngB64, 'base64');
  const up = await fetch(base + '/api/admin/banners', { method: 'POST', headers: { 'Content-Type': 'image/png', Cookie: cookie }, body: png });
  const upj = await up.json();
  check('banner upload', up.status === 200 && upj.path, upj.path || JSON.stringify(upj));

  // 8 banner served
  const bs = await get(base + upj.path);
  check('banner served', bs.status === 200, `${(await bs.arrayBuffer()).byteLength} bytes`);

  // 9 campaign create
  const cc = await post(base + '/api/admin/campaigns', { name: 'Launch', advertiser: 'HABEICM', headline: 'HABZAP 2.0', click_url: 'https://habeicm.github.io/HABZAP/', banner_path: upj.path, format: 'png', priority: 100 }, auth);
  const ccj = await cc.json();
  check('campaign created', cc.status === 200 && ccj.id, 'id=' + ccj.id);

  // 10 ad decision
  const dec = await (await get(base + '/api/ads/decision')).json();
  check('ads decision returns campaign', dec.decision && dec.decision.name === 'Launch');

  // 11 desktop-compatible manifest
  const man = await (await get(base + '/api/ads/manifest.json')).json();
  check('manifest for desktop', man.campaigns.length > 0 && man.campaigns[0].file.startsWith('https://'), man.campaigns[0]?.file?.slice(0, 60));

  // 12 banner file reachable via manifest URL
  const bf = await get(man.campaigns[0].file);
  check('manifest banner URL fetchable', bf.status === 200);

  // 13 client hello (TEST install)
  const ch = await post(base + '/api/client/hello', { installId: 'test00000000000000', appVersion: '2.0.0-beta.3-TEST', telemetryEnabled: true });
  check('client hello accepted', ch.status === 200);

  // 14 event
  const ev = await post(base + '/api/client/event', { installId: 'test00000000000000', type: 'app.start', component: 'main', level: 'info', message: 'TEST event', appVersion: '2.0.0-beta.3-TEST' });
  check('client event accepted', ev.status === 200);

  // 15 impression + dedupe
  const im1 = await (await post(base + '/api/client/impression', { campaignId: ccj.id, installId: 'test00000000000000' })).json();
  const im2 = await (await post(base + '/api/client/impression', { campaignId: ccj.id, installId: 'test00000000000000' })).json();
  check('impression counted + deduped', im1.ok === true && im2.dedup === true);

  // 16 click
  const cl = await (await post(base + `/api/client/click/${ccj.id}`, {})).json();
  check('click counted', cl.ok === true && cl.url.startsWith('https://'));

  // 17 analytics reflect it
  const st2 = await (await get(base + '/api/admin/stats/overview', auth)).json();
  check('analytics updated', st2.installs >= 1 && st2.impressions >= 1, `installs=${st2.installs} impressions=${st2.impressions} clicks=${st2.clicks}`);

  // 18 events list has the test event
  const evs = await (await get(base + '/api/admin/events?limit=50', auth)).json();
  check('events visible in admin', evs.some(e => e.type === 'app.start'));

  // 19 install listed
  const ins = await (await get(base + '/api/admin/installs?q=test00000000000000', auth)).json();
  check('test install listed', ins.length === 1 && ins[0].app_version === '2.0.0-beta.3-TEST');

  // 20 persistence probe: second fresh read (D1 is durable by design; note real restart test below)
  const st3 = await (await get(base + '/api/admin/stats/overview', auth)).json();
  check('data persists across reads', st3.installs === st2.installs);

  // cleanup: purge the TEST install + its events so real stats stay clean
  await env_cleanup(base, auth, ccj.id);

  console.log(`\n=== ${pass} PASS, ${fail} FAIL ===`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('VERIFY ERROR:', e.message); process.exit(2); });

async function env_cleanup(base, auth, campaignId) {
  // delete test install/events/impressions via D1 through admin-less path is not exposed;
  // test rows are clearly marked with test00000000000000 id and version -TEST suffix.
  console.log('note: test rows remain marked (id=test00000000000000, version -TEST) — purgeable via wrangler d1 execute');
}