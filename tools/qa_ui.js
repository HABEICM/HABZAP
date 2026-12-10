'use strict';
// HABZAP Electron E2E UI smoke test: launches the real Electron app, visits all pages,
// checks for zero renderer errors, verifies DOM rendering, and exits cleanly.
const { app, BrowserWindow } = require('electron');
const path = require('path');

app.setName('HABZAP-QA');

// Load main IPC/managers by requiring main.js? No — main.js calls requestSingleInstanceLock & whenReady.
// Instead, load index.html with preload and a lightweight IPC mock or run against real main?
// Even better: run a real BrowserWindow with real preload and verify renderer loads cleanly,
// or test all pages via executeJavaScript.
app.whenReady().then(async () => {
  const errors = [];
  const win = new BrowserWindow({
    width: 1240,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'src', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.on('console-message', (e, level, message) => {
    if (level >= 3) { console.error('RENDERER ERR:', message); errors.push(`console.error: ${message}`); }
  });
  win.webContents.on('render-process-gone', (e, d) => {
    errors.push(`render-process-gone: ${d.reason}`);
  });

  // Register minimal safe IPC handlers for QA so renderer init() completes cleanly without side effects
  const { ipcMain } = require('electron');
  const settings = require('../src/main/core/settings');
  const paths = require('../src/main/core/paths');
  const zapret = require('../src/main/managers/zapretManager');
  const tgws = require('../src/main/managers/tgwsManager');
  const gameProfiles = require('../src/main/managers/gameProfiles');
  const os = require('os');
  const fs = require('fs');
  const qaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hz-qa-'));
  paths.setUserDataForTests(qaDir);
  settings.init(path.join(qaDir, 'settings.json'));
  gameProfiles.init(qaDir);

  const ok = () => ({ ok: true });
  ipcMain.handle('app:info', () => ({ version: '2.0.0-qa', packaged: false, electron: process.versions.electron, platform: process.platform, userData: qaDir, resources: paths.resourcesDir() }));
  ipcMain.handle('status:full', () => ({ zapret: { running: false, processes: [], external: false, strategy: null, gameFilter: { mode: 'disabled' }, ipset: 'loaded' }, tgproxy: { running: false, listening: false, port: 1443, host: '127.0.0.1', link: 'tg://proxy?server=127.0.0.1&port=1443&secret=dd00' }, allRunning: false, activeProfile: null }));
  ipcMain.handle('settings:get', () => settings.all());
  ipcMain.handle('settings:set', (e, p) => settings.set(p));
  ipcMain.handle('settings:autostart:get', () => false);
  ipcMain.handle('zapret:list', () => zapret.listStrategies());
  ipcMain.handle('tgws:config', () => ({ host: '127.0.0.1', port: 1443, secret: '00112233' }));
  ipcMain.handle('tgws:link', () => 'tg://proxy?server=127.0.0.1&port=1443&secret=dd00112233');
  ipcMain.handle('tgws:logs', () => 'QA log line');
  ipcMain.handle('profiles:list', () => gameProfiles.list());
  ipcMain.handle('profiles:conflicts', () => gameProfiles.conflicts());
  ipcMain.handle('tester:past', () => []);
  ipcMain.handle('updates:check', () => ({ habzap: { source: 'habzap', current: '2.0.0', latest: '2.0.0', hasUpdate: false, assets: [] }, zapret: { source: 'zapret', current: '1.10.4', latest: '1.10.4', hasUpdate: false, assets: [] }, tgws: { source: 'tgws', current: '1.12.0', latest: '1.12.0', hasUpdate: false, assets: [] } }));
  ipcMain.handle('logs:tail', () => 'QA main log');
  ipcMain.handle('ads:current', () => ({ id: 'fallback', fallback: true, format: 'svg' }));
  ipcMain.handle('ads:status', () => ({ manifestVersion: 1, banners: [], rotation: false, manifestUrl: 'https://example.com', contacts: { telegram: '@hasimzq' } }));
  ipcMain.handle('support:rpc', () => ({ rows: [] }));
  for (const ch of ['startAll', 'stopAll', 'zapret:start', 'zapret:stop', 'zapret:restart', 'zapret:diagnose', 'zapret:networkCheck', 'zapret:gameFilter:get', 'zapret:gameFilter:set', 'zapret:ipset:get', 'zapret:ipset:set', 'zapret:restore', 'tgws:start', 'tgws:stop', 'tgws:restart', 'tgws:setPort', 'tgws:findFreePort', 'tgws:openInTelegram', 'tgws:copyLink', 'profiles:upsert', 'profiles:activate', 'profiles:remove', 'profiles:detect', 'profiles:export', 'profiles:import', 'profiles:pickExe', 'tester:run', 'tester:read', 'updates:apply', 'settings:reset', 'settings:autostart:set', 'settings:clearCache', 'logs:open', 'logs:tgws', 'ads:setEnabled', 'ads:refresh', 'ads:next', 'ad:ping', 'window:minimize', 'window:maximize', 'window:close', 'shell:open', 'app:uninstall']) {
    if (!ipcMain.listenerCount(ch)) ipcMain.handle(ch, ok);
  }

  try {
    await win.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'index.html'));
    await new Promise((r) => setTimeout(r, 800));

    const pages = ['home', 'zapret', 'tgproxy', 'profiles', 'testing', 'support', 'updates', 'settings', 'about'];
    for (const p of pages) {
      const okPage = await win.webContents.executeJavaScript(`
        (function() {
          app.navigate('${p}');
          const el = document.getElementById('page-${p}');
          return !!(el && el.classList.contains('active') && el.children.length > 0);
        })();
      `);
      if (!okPage) errors.push(`Page '${p}' failed to render`);
      await new Promise((r) => setTimeout(r, 150));
    }
    const adsRemoved = await win.webContents.executeJavaScript(`
      !document.querySelector('[data-page="ads"]') &&
      !!document.getElementById('btn-cmdk') &&
      !!document.getElementById('tb-status') &&
      !!document.querySelector('.ad-fallback-card') &&
      !!document.getElementById('hab-id-row')
    `);
    if (!adsRemoved) errors.push('Missing Aurora checks: no ads tab, btn-cmdk, tb-status, ad-fallback-card, or hab-id-row');

    const zapretChecks = await win.webContents.executeJavaScript(`
      (async function() {
        app.navigate('zapret');
        await Pages.zapret.refresh(app);
        const count1 = document.querySelectorAll('#zp-grid .sc').length;
        await Pages.zapret.refresh(app);
        const count2 = document.querySelectorAll('#zp-grid .sc').length;
        const hasDiag = Array.from(document.querySelectorAll('#page-zapret button')).some(b => b.textContent.includes('Диагностика Zapret'));
        return { count1, count2, hasDiag };
      })();
    `);
    if (!zapretChecks.hasDiag) errors.push('zapret page missing Диагностика Zapret button');
    if (zapretChecks.count1 === 0 || zapretChecks.count1 !== zapretChecks.count2) {
      errors.push(`zapret grid duplication/empty: ${zapretChecks.count1} -> ${zapretChecks.count2}`);
    }

    // E2E verification of exact 1:1 proportional ad banner scaling (2048x768 standard & 960x120 ultrawide)
    const svg2048 = path.join(qaDir, 'test-2048x768.svg');
    fs.writeFileSync(svg2048, '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="768" viewBox="0 0 2048 768"><rect width="2048" height="768" fill="#182232"/><text x="1024" y="410" fill="#C6F432" font-size="96" text-anchor="middle">AD 2048x768</text></svg>');
    const svgWide = path.join(qaDir, 'test-960x120.svg');
    fs.writeFileSync(svgWide, '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="120" viewBox="0 0 960 120"><rect width="960" height="120" fill="#182232"/></svg>');

    const adScaleCheck = await win.webContents.executeJavaScript(`
      (async function() {
        const waitMedia = async () => {
          for (let i = 0; i < 30; i++) {
            const el = document.querySelector('.ad-slot .ad-media');
            if (el && el.complete && el.naturalWidth > 0) return el;
            await new Promise((r) => setTimeout(r, 50));
          }
          return document.querySelector('.ad-slot .ad-media');
        };
        app.renderAd({ id: 'qa1', advertiser: 'HABEICM', headline: 'Тест витрины', format: 'png', local: ${JSON.stringify(svg2048)}, clickUrl: 'https://habeicm.github.io/HABZAP/' });
        const im1 = await waitMedia();
        await new Promise((r) => setTimeout(r, 80));
        const r1 = im1 ? im1.getBoundingClientRect() : { width: 0, height: 0 };
        const railVisible1 = !document.querySelector('.ad-showcase.is-ultrawide');

        app.renderAd({ id: 'qa2', advertiser: 'WIDE', format: 'png', local: ${JSON.stringify(svgWide)}, clickUrl: 'https://habeicm.github.io/HABZAP/' });
        const im2 = await waitMedia();
        await new Promise((r) => setTimeout(r, 80));
        const r2 = im2 ? im2.getBoundingClientRect() : { width: 0, height: 0 };
        const isUltra2 = !!document.querySelector('.ad-showcase.is-ultrawide');
        return { w1: r1.width, h1: r1.height, railVisible1, w2: r2.width, h2: r2.height, isUltra2 };
      })();
    `);
    const ratio1 = adScaleCheck.h1 ? adScaleCheck.w1 / adScaleCheck.h1 : 0;
    if (adScaleCheck.h1 < 88 || Math.abs(ratio1 - (2048 / 768)) > 0.08 || !adScaleCheck.railVisible1) {
      errors.push(`2048x768 ad scaling broken: ${adScaleCheck.w1.toFixed(1)}x${adScaleCheck.h1.toFixed(1)} (ratio=${ratio1.toFixed(2)})`);
    }
    const ratio2 = adScaleCheck.h2 ? adScaleCheck.w2 / adScaleCheck.h2 : 0;
    if (!adScaleCheck.isUltra2 || Math.abs(ratio2 - 8.0) > 0.15) {
      errors.push(`960x120 ultrawide ad scaling broken: ${adScaleCheck.w2.toFixed(1)}x${adScaleCheck.h2.toFixed(1)} (ratio=${ratio2.toFixed(2)}, ultra=${adScaleCheck.isUltra2})`);
    }

    fs.rmSync(qaDir, { recursive: true, force: true });
    if (errors.length) {
      console.error('QA UI FAILED:\n' + errors.join('\n'));
      app.exit(1);
    } else {
      console.log(`QA UI PASSED: ${pages.length} pages rendered cleanly, zapret cards=${zapretChecks.count1}, diagBtn=${zapretChecks.hasDiag}`);
      app.exit(0);
    }
  } catch (e) {
    console.error('QA UI EXCEPTION:', e);
    app.exit(1);
  }
});
