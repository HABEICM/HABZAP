'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');

test('tgwsManager: findFreePort skips occupied port and setPort writes config', async () => {
  const { TelegramProxyManager } = require('../src/main/managers/tgwsManager');
  const mgr = new TelegramProxyManager();
  mgr.isProcessRunning = async () => false;
  mgr.isListening = async () => false;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-tgws-'));
  const cfgFile = path.join(tmpDir, 'config.json');
  mgr.configPath = () => cfgFile;

  // Bind a local server to a free port, then ask findFreePort starting at that port
  const srv = net.createServer();
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const occupied = srv.address().port;

  try {
    const free = await mgr.findFreePort(occupied);
    assert.ok(free && free !== occupied, `expected free port != ${occupied}, got ${free}`);

    const bad = await mgr.setPort(80);
    assert.equal(bad.ok, false);

    const good = await mgr.setPort(free);
    assert.equal(good.ok, true);
    const saved = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    assert.equal(saved.port, free);
    assert.ok(mgr.proxyLink(saved).includes(`port=${free}`));
  } finally {
    await new Promise((res) => srv.close(res));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('tgwsManager: start() detects occupied port fast with PORT_BUSY and suggestedPort', async () => {
  const { TelegramProxyManager } = require('../src/main/managers/tgwsManager');
  const mgr = new TelegramProxyManager();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-tgws-busy-'));
  const cfgFile = path.join(tmpDir, 'config.json');
  mgr.configPath = () => cfgFile;
  mgr.isProcessRunning = async () => false;
  mgr.diagnosePort = async (p) => ({ pid: process.pid, name: 'node.exe' });

  // Occupy a port with a raw TCP server that does NOT look like TgWsProxy
  const srv = net.createServer();
  await new Promise((res) => srv.listen(0, '127.0.0.1', res));
  const port = srv.address().port;
  mgr.writeConfig({ host: '127.0.0.1', port });

  try {
    const t0 = Date.now();
    const res = await mgr.start();
    const dt = Date.now() - t0;
    assert.equal(res.ok, false);
    assert.equal(res.code, 'PORT_BUSY');
    assert.equal(res.port, port);
    assert.ok(res.suggestedPort && res.suggestedPort !== port);
    assert.ok(dt < 10000, `expected fast fail (<10s), took ${dt}ms`);
  } finally {
    await new Promise((res) => srv.close(res));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('gameProfiles: exportProfiles and importProfiles roundtrip safely', () => {
  const { GameProfilesManager } = require('../src/main/managers/gameProfiles');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-prof-'));
  const mgr = new GameProfilesManager();
  mgr.init(tmpDir);
  try {
    mgr.upsert({ id: 'custom-1', name: 'Test Game', strategy: 'general.bat', processHints: ['testgame.exe'], enabled: true });
    const exported = mgr.exportProfiles();
    assert.equal(exported.format, 'habzap-profiles-v1');
    assert.ok(exported.profiles.some((p) => p.id === 'custom-1'));

    const mgr2 = new GameProfilesManager();
    const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-prof2-'));
    mgr2.init(tmpDir2);
    const imp = mgr2.importProfiles(exported);
    assert.equal(imp.ok, true);
    assert.ok(imp.imported >= 1);
    const imported = mgr2.get('custom-1');
    assert.ok(imported);
    assert.equal(imported.enabled, false, 'imported profiles must not auto-enable');
    assert.equal(mgr2.importProfiles({ bad: true }).ok, false);
    fs.rmSync(tmpDir2, { recursive: true, force: true });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('main.js & renderer regression checks', () => {
  const mainJs = fs.readFileSync(path.join(ROOT, 'src/main/main.js'), 'utf8');
  assert.match(mainJs, /const\s*\{\s*spawn\s*\}\s*=\s*require\('child_process'\)/, 'main.js must import spawn');
  assert.match(mainJs, /if\s*\(\s*settings\.get\('telemetry'\)\s*!==\s*false\s*\)/, 'telemetry must be gated by telemetry setting');

  const zapretMgr = fs.readFileSync(path.join(ROOT, 'src/main/managers/zapretManager.js'), 'utf8');
  assert.match(zapretMgr, /let before = await this\.isRunning\(\)/, 'before must be let, not const');

  const preloadJs = fs.readFileSync(path.join(ROOT, 'src/preload/preload.js'), 'utf8');
  for (const api of ['zapretNetworkCheck', 'tgwsSetPort', 'tgwsFindFreePort', 'profilesExport', 'profilesImport']) {
    assert.ok(preloadJs.includes(api), `preload.js missing ${api}`);
  }

  const zapretPage = fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages/zapret.js'), 'utf8');
  assert.ok(zapretPage.includes('select.innerHTML = \'\''), 'zapret.js must clear select before populating');
  assert.ok(zapretPage.includes('grid.innerHTML = \'\''), 'zapret.js must clear grid before populating');
  assert.ok(zapretPage.includes('netBtn, diagBtn, restoreBtn'), 'zapret.js must mount diagBtn and restoreBtn');

  const tgPage = fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages/tgproxy.js'), 'utf8');
  assert.ok(tgPage.includes('await habzap.tgwsLink()'), 'tgproxy.js must await tgwsLink()');

  const supportPage = fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages/support.js'), 'utf8');
  assert.ok(!supportPage.includes('--ink3') && !supportPage.includes('--txt3') && !supportPage.includes('--line2'), 'support.js must use valid CSS vars');

  const adminHtml = fs.readFileSync(path.join(ROOT, 'site/admin.html'), 'utf8');
  assert.ok(adminHtml.includes('const esc ='), 'admin.html must define esc() for XSS safety');
  assert.ok(adminHtml.includes('sp_support_attachment'), 'admin.html must support attachment viewer');
  assert.ok(adminHtml.includes('sp_support_bulk_delete'), 'admin.html must support bulk ticket delete');
  assert.ok(adminHtml.includes('banner_list'), 'admin.html must support Supabase media library');

  const utilJs = fs.readFileSync(path.join(ROOT, 'src/renderer/js/util.js'), 'utf8');
  assert.ok(utilJs.includes('ad-fallback-card'), 'util.js must render native fallback ad card');
  assert.ok(utilJs.includes('ad-showcase'), 'util.js must render stylized Liquid Glass ad showcase');
  assert.ok(!utilJs.includes("controls: ''"), 'util.js must not show native video controls on ad strip');

  const auroraCss = fs.readFileSync(path.join(ROOT, 'src/renderer/styles/aurora.css'), 'utf8');
  assert.ok(auroraCss.includes('inline-size: 100%'), 'aurora.css must override legacy inline-size on .ad-slot .canvas');
  assert.ok(auroraCss.includes('--lg-blur'), 'aurora.css must define Liquid Glass blur token');

  // Security isolation: src/ and package.json build.files must never ship admin panel or SQL
  const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(pkgJson.build.files, ['src/**/*', 'package.json'], 'build.files must ship only src/ and package.json');
  assert.ok(!mainJs.includes('admin_login') && !mainJs.includes('admin_verify') && !mainJs.includes('service_role'), 'main.js must not contain admin RPCs or service_role');

  const settingsJs = fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages/settings.js'), 'utf8');
  assert.ok(settingsJs.includes('page.appendChild(habCard)'), 'settings.js must mount habCard');
  assert.ok(settingsJs.includes("id: 'default'"), 'settings.js must include default Signature Lime theme');
  assert.ok(settingsJs.includes("'glassEffect'"), 'settings.js must expose Liquid Glass toggle');

  const sitePages = ['index.html', 'download.html', 'demo.html', 'support.html', 'faq.html', 'versions.html', 'updates.html', 'advertisers.html', 'contacts.html', 'zapret.html', 'telegram-proxy.html', 'game-profiles.html', '404.html'];
  for (const name of sitePages) {
    const html = fs.readFileSync(path.join(ROOT, 'site', name), 'utf8');
    assert.ok(!html.includes('page-ads.jpg'), `${name} must not reference deleted page-ads.jpg`);
    assert.ok(!html.includes('20261208'), `${name} must use updated v=20261209 assets`);
    assert.ok(!/<div class="wrap">\s*<header class="site-head"/i.test(html), `${name} must not wrap site-head inside .wrap`);
  }
});
