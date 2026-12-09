'use strict';
// Captures real screenshots of the HABZAP Aurora UI into site/assets/img/ and docs/screenshots/.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

app.setName('HABZAP-Shots');

app.whenReady().then(async () => {
  const ROOT = path.join(__dirname, '..');
  const siteImg = path.join(ROOT, 'site', 'assets', 'img');
  const docsImg = path.join(ROOT, 'docs', 'screenshots');
  fs.mkdirSync(siteImg, { recursive: true });
  fs.mkdirSync(docsImg, { recursive: true });

  const win = new BrowserWindow({
    width: 1200,
    height: 774,
    show: true,
    frame: false,
    backgroundColor: '#0B0F14',
    webPreferences: {
      preload: path.join(ROOT, 'src', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const qaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-shot-'));
  const settings = require('../src/main/core/settings');
  const paths = require('../src/main/core/paths');
  const zapret = require('../src/main/managers/zapretManager');
  const gameProfiles = require('../src/main/managers/gameProfiles');
  paths.setUserDataForTests(qaDir);
  settings.init(path.join(qaDir, 'settings.json'));
  settings.set({ theme: 'dark', season: 'default', glassEffect: true, disableAnimations: true, habId: 'HAB-7F2A', installId: 'demo-install-id' });
  gameProfiles.init(qaDir);

  const mockStatus = {
    zapret: { running: true, processes: [{ pid: 4120 }], external: false, strategy: 'general (ALT11).bat', startedAt: Date.now() - 754000, gameFilter: { mode: 'all' }, ipset: 'loaded' },
    tgproxy: { running: true, listening: true, port: 1443, host: '127.0.0.1', link: 'tg://proxy?server=127.0.0.1&port=1443&secret=dd00112233445566778899aabbccddeeff', mode: 'engine' },
    allRunning: true,
    activeProfile: { id: 'cs2', name: 'Counter-Strike 2', strategy: 'general (ALT7).bat' },
  };

  ipcMain.handle('app:info', () => ({ version: '2.0.0-beta.37', packaged: true, electron: process.versions.electron, platform: 'win32', userData: qaDir, resources: paths.resourcesDir() }));
  ipcMain.handle('status:full', () => mockStatus);
  ipcMain.handle('settings:get', () => settings.all());
  ipcMain.handle('settings:set', (e, p) => settings.set(p));
  ipcMain.handle('settings:autostart:get', () => true);
  ipcMain.handle('zapret:list', () => zapret.listStrategies());
  ipcMain.handle('zapret:networkCheck', () => ({
    ok: true,
    results: [
      { name: 'Discord', ok: true, ms: 42, status: 200 },
      { name: 'YouTube', ok: true, ms: 56, status: 200 },
      { name: 'Telegram Web', ok: true, ms: 34, status: 200 },
      { name: 'Cloudflare', ok: true, ms: 18, status: 200 },
    ],
  }));
  ipcMain.handle('tgws:config', () => ({ host: '127.0.0.1', port: 1443, secret: '00112233445566778899aabbccddeeff' }));
  ipcMain.handle('tgws:link', () => mockStatus.tgproxy.link);
  ipcMain.handle('tgws:logs', () => '[20:42:10] INFO: TgWsProxy-engine v1.12.0 started\n[20:42:10] INFO: Listening on 127.0.0.1:1443\n[20:42:14] INFO: Telegram Desktop connected via WebSocket');
  ipcMain.handle('profiles:list', () => gameProfiles.list());
  ipcMain.handle('profiles:conflicts', () => []);
  ipcMain.handle('tester:past', () => [{
    file: 'test_results_2026-12-09.txt',
    path: 'test_results_2026-12-09.txt',
    mtime: Date.now(),
    summary: {
      best: 'general (ALT11).bat',
      strategies: [
        { name: 'general (ALT11).bat', ok: 16, fail: 0, total: 16 },
        { name: 'general (ALT6).bat', ok: 15, fail: 1, total: 16 },
        { name: 'general (FAKE TLS AUTO).bat', ok: 14, fail: 2, total: 16 },
        { name: 'general.bat', ok: 12, fail: 4, total: 16 },
      ],
    },
  }]);
  ipcMain.handle('updates:check', () => ({
    habzap: { source: 'habzap', current: '2.0.0-beta.37', latest: '2.0.0-beta.37', hasUpdate: false, publishedAt: '2026-12-09T21:00:00Z', assets: [{ size: 119969636 }] },
    zapret: { source: 'zapret', current: '1.10.4', latest: '1.10.4', hasUpdate: false, publishedAt: '2026-12-01T12:00:00Z', assets: [{ size: 15200000 }] },
    tgws: { source: 'tgws', current: '1.12.0', latest: '1.12.0', hasUpdate: false, publishedAt: '2026-11-28T12:00:00Z', assets: [{ size: 8400000 }] },
  }));
  ipcMain.handle('logs:tail', () => '[2026-12-09 22:15:08] [INFO] HABZAP 2.0.0-beta.37 Liquid Glass started\n[2026-12-09 22:15:10] [INFO] TG WS Proxy: listening on 127.0.0.1:1443\n[2026-12-09 22:15:12] [INFO] Zapret: running (general (ALT11).bat)');
  ipcMain.handle('ads:current', () => ({ id: 'fallback', fallback: true, format: 'svg', advertiser: 'HABZAP', clickUrl: 'https://habeicm.github.io/HABZAP/advertisers.html' }));
  ipcMain.handle('ads:status', () => ({ manifestVersion: 1, banners: [], rotation: false }));
  ipcMain.handle('support:rpc', () => ({ rows: [{ id: 1, number: '#HZ-104', subject: 'Вопрос по выбору стратегии для Discord', status: 'waiting_user', last_sender: 'admin', unread_user: 1, created_at: '2026-12-09T17:15:00Z', last_message_at: '2026-12-09T18:05:00Z' }] }));

  await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
  await new Promise((r) => setTimeout(r, 900));

  const targets = [
    ['home', 'page-home'],
    ['zapret', 'page-zapret'],
    ['tgproxy', 'page-tgproxy'],
    ['profiles', 'page-profiles'],
    ['testing', 'page-testing'],
    ['updates', 'page-updates'],
    ['settings', 'page-settings'],
    ['support', 'page-support'],
  ];

  for (const [pageId, fileBase] of targets) {
    await win.webContents.executeJavaScript(`app.navigate('${pageId}')`);
    if (pageId === 'home') {
      await win.webContents.executeJavaScript(`Pages.home.runNetCheck(true)`);
    }
    await new Promise((r) => setTimeout(r, 700));
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(siteImg, `${fileBase}.jpg`), img.toJPEG(90));
    fs.writeFileSync(path.join(docsImg, `${fileBase}.png`), img.toPNG());
  }

  fs.rmSync(qaDir, { recursive: true, force: true });
  console.log('Captured', targets.length, 'screenshots');
  app.exit(0);
});
