'use strict';
// HABZAP main process. Created by HABEICM.
const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const nodeCrypto = require('crypto');
const nodeOs = require('os');

app.setName('HABZAP');

const paths = require('./core/paths');
const logger = require('./core/logger');
const settings = require('./core/settings');

// single instance
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
}


let mainWindow = null;
let tray = null;
let isQuitting = false;
let adManager = null;
let statusTimer = null;
let updateTimer = null;

const zapret = require('./managers/zapretManager');
const tgws = require('./managers/tgwsManager');
const strategyTester = require('./managers/strategyTester');
const gameProfiles = require('./managers/gameProfiles');
const updateManager = require('./managers/updateManager');

// ---------- helpers ----------
function broadcast(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function iconPath() {
  for (const p of [paths.iconFile(), path.join(paths.resourcesDir(), 'icon.ico')]) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function trayImage() {
  // PNG for crisp tray rendering; fall back to ico
  for (const p of [paths.trayPng(32), paths.iconFile()]) {
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}

// ---------- window ----------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 1000,
    minHeight: 660,
    frame: false,
    backgroundColor: '#101820',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
    icon: iconPath(),
  });

  // hardening: no navigation, no new windows, external links only https via shell
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//i.test(url)) shell.openExternal(url); }
  });
  mainWindow.webContents.on('render-process-unresponsive', () => logger.error('Renderer unresponsive'));
  mainWindow.webContents.on('render-process-gone', (e, d) => logger.error(`Renderer gone: ${d.reason}`));

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => {
    const hidden = process.argv.includes('--hidden') || settings.get('startMinimized');
    if (!hidden) mainWindow.show();
  });

  // close-to-tray behaviour (never terminates managed processes)
  mainWindow.on('close', (e) => {
    if (!isQuitting && settings.get('closeToTray')) {
      e.preventDefault();
      mainWindow.hide();
      return;
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

function showWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) { createWindow(); return; }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

// ---------- tray ----------
function trayStatusLine() {
  const last = zapret.snapshot();
  const z = last.running ? 'Zapret: работает' : (last.external ? 'Zapret: вне HABZAP' : 'Zapret: остановлен');
  const t = tgws.listening ? 'TG Proxy: работает' : 'TG Proxy: остановлен';
  return `${z} · ${t}`;
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Открыть HABZAP', click: showWindow },
    { label: trayStatusLine(), enabled: false },
    { type: 'separator' },
    { label: 'Запустить всё', click: () => startAll() },
    { label: 'Остановить всё', click: () => stopAll({ force: false }) },
    { type: 'separator' },
    { label: 'Запустить Zapret', click: () => zapret.start(settings.get('lastStrategy')) },
    { label: 'Остановить Zapret', click: () => zapret.stop() },
    { label: 'Открыть Telegram Proxy', click: () => { showWindow(); broadcast('nav', 'tgproxy'); } },
    { label: 'Запустить Telegram Proxy', click: () => tgws.start() },
    { label: 'Остановить Telegram Proxy', click: () => tgws.stop() },
    { type: 'separator' },
    { label: 'Проверить обновления', click: () => updateManager.checkAll().then((res) => { broadcast('updates:available', res); notifyUpdates(res); }) },
    { type: 'separator' },
    { label: 'Выход', click: () => quitApp() },
  ]);
}

function createTray() {
  tray = new Tray(trayImage());
  tray.setToolTip('HABZAP — Created by HABEICM');
  tray.setContextMenu(buildTrayMenu());
  tray.on('double-click', showWindow);
  tray.on('click', showWindow);
}

async function refreshTray() {
  if (!tray) return;
  try { tray.setContextMenu(buildTrayMenu()); } catch { /* ignore */ }
}

function notifyUpdates(res) {
  const upd = Object.values(res || {}).filter((r) => r && r.hasUpdate);
  if (!upd.length || !settings.get('notifications') || !Notification.isSupported()) return;
  // one notification per version — no repeats until something new appears
  const sig = upd.map((u) => `${u.source}:${u.latest}`).sort().join('|');
  if (settings.get('lastNotifiedVersion') === sig) return;
  settings.set({ lastNotifiedVersion: sig });
  new Notification({
    title: 'HABZAP: доступны обновления',
    body: upd.map((u) => `${u.label}: ${u.current} → ${u.latest}`).join('\n'),
    icon: iconPath(),
  }).show();
}

// ---------- combined actions ----------
async function startAll() {
  const tg = await tgws.start();
  const zp = await zapret.start(settings.get('lastStrategy'));
  settings.set({ restoreComponents: { zapret: zp.ok, tgproxy: tg.ok } });
  broadcast('components:status', await fullStatus());
  return { zapret: zp, tgproxy: tg };
}

async function stopAll({ force = false } = {}) {
  const tg = await tgws.stop();
  const zp = await zapret.stop({ force });
  if (tg.ok && zp.ok) settings.set({ restoreComponents: { zapret: false, tgproxy: false } });
  broadcast('components:status', await fullStatus());
  return { zapret: zp, tgproxy: tg };
}

/** Truthful status: "strategy" only if zapret is actually running from HABZAP. */
async function fullStatus() {
  const [zp, tg] = await Promise.all([zapret.isRunning(), tgws.checkAvailability()]);
  const cfg = tgws.readConfig();
  return {
    zapret: {
      running: zp.running,
      processes: zp.processes,
      external: zp.external,
      externalProcesses: zp.externalProcesses || [],
      strategy: zp.running ? zapret.activeStrategy : null,
      startedAt: zapret.startedAt,
      selectedStrategy: settings.get('lastStrategy'),
      gameFilter: zapret.getGameFilter(),
      ipset: zapret.getIpsetStatus(),
    },
    tgproxy: {
      running: tg.running,
      listening: tg.listening,
      port: cfg ? cfg.port : 1443,
      host: cfg ? cfg.host : '127.0.0.1',
      link: tgws.proxyLink(cfg),
      mode: tg.mode,
    },
    allRunning: zp.running && tg.listening,
    activeProfile: gameProfiles.list().find((p) => p.enabled && p.strategy) || null,
    checkedAt: Date.now(),
  };
}

// ---------- autostart (HKCU Run) ----------
const RUN_KEY = 'Software\\Microsoft\\Windows\\CurrentVersion\\Run';
function autostartCommand() {
  const exe = process.execPath;
  return `"${exe}"${settings.get('autostartMinimized') ? ' --hidden' : ''}`;
}
function isAutostartEnabled() {
  try {
    const { execFileSync } = require('child_process');
    const out = execFileSync('reg.exe', ['query', `HKCU\\${RUN_KEY}`, '/v', 'HABZAP'], { encoding: 'utf8', windowsHide: true });
    return /REG_SZ/.test(out);
  } catch { return false; }
}
function setAutostart(enabled) {
  return new Promise((resolve) => {
    const { execFile } = require('child_process');
    if (enabled) {
      execFile('reg.exe', ['add', `HKCU\\${RUN_KEY}`, '/v', 'HABZAP', '/t', 'REG_SZ', '/d', autostartCommand(), '/f'], { windowsHide: true }, (err) => {
        if (err) logger.error(`Autostart enable failed: ${err}`);
        resolve({ ok: !err, error: err ? String(err) : null, enabled: !err });
      });
    } else {
      execFile('reg.exe', ['delete', `HKCU\\${RUN_KEY}`, '/v', 'HABZAP', '/f'], { windowsHide: true }, () => {
        resolve({ ok: true, enabled: false });
      });
    }
  });
}

// ---------- IPC validation ----------
const STRAT_RE = /^general[^\\/]*\.bat$/i;
function validStrategy(s) { return typeof s === 'string' && STRAT_RE.test(s); }
function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function patchOk(patch) {
  if (!isPlainObject(patch)) return false;
  const allowed = ['theme', 'autostart', 'autostartMinimized', 'startMinimized', 'closeToTray', 'checkUpdates', 'updateIntervalHours',
    'autoUpdateConfirm', 'restoreStateOnStart', 'autoGameProfile', 'disableAnimations', 'glassEffect', 'notifications', 'lastStrategy', 'season', 'telemetry',
    'lastGameProfile', 'restoreComponents', 'language', 'adContacts', 'lastNotifiedVersion'];
  for (const k of Object.keys(patch)) if (!allowed.includes(k)) return false;
  if ('theme' in patch && !['light', 'dark', 'system'].includes(patch.theme)) return false;
  if ('updateIntervalHours' in patch && ![1, 3, 6, 12, 24].includes(Number(patch.updateIntervalHours))) return false;
  return true;
}

function registerIpc() {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    packaged: app.isPackaged,
    electron: process.versions.electron,
    platform: process.platform,
    userData: paths.userDataDir(),
    resources: paths.resourcesDir(),
  }));

  // Full uninstall (Settings → «Удалить HABZAP полностью»).
  // The app cannot delete its own running exe, so we quit and let a detached
  // helper run the official NSIS uninstaller; full mode also removes user data.
  ipcMain.handle('app:uninstall', (e, opts) => {
    const full = !!(opts && opts.full);
    const dir = app.isPackaged ? path.dirname(process.execPath) : null;
    if (!dir) return { ok: false, error: 'Доступно только в установленной версии' };
    const un = path.join(dir, 'Uninstall HABZAP.exe');
    if (!fs.existsSync(un)) return { ok: false, error: 'Деинсталлятор не найден' };
    const helper = path.join(paths.cacheDir(), 'uninstall.cmd');
    const ud = paths.userDataDir();
    const script = [
      '@echo off',
      // stop HABZAP components so files are not locked
      'taskkill /f /im winws.exe > nul 2>&1',
      'taskkill /f /im winws2.exe > nul 2>&1',
      'taskkill /f /im TgWsProxy-engine.exe > nul 2>&1',
      'taskkill /f /im TgWsProxy_windows.exe > nul 2>&1',
      'timeout /t 2 /nobreak > nul',
      `reg delete "HKCU\\${RUN_KEY}" /v HABZAP /f > nul 2>&1`,
      `start "" "${un}" /S`,
      // NSIS uninstaller re-execs itself; wait until the install dir is gone (max 60s)
      ':wait',
      `if not exist "${dir}\\HABZAP.exe" goto done`,
      'timeout /t 1 /nobreak > nul',
      'set /a n+=1',
      'if %n% GEQ 60 goto done',
      'goto wait',
      ':done',
      // shortcuts
      `del /q "%USERPROFILE%\\Desktop\\HABZAP.lnk" > nul 2>&1`,
      `del /q "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\HABZAP.lnk" > nul 2>&1`,
      `rd /s /q "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\HABZAP" > nul 2>&1`,
      full ? `rd /s /q "${ud}"` : '',
      `del /q "${helper}" > nul 2>&1`,
      'exit 0',
    ].join('\r\n');
    fs.writeFileSync(helper, script, 'utf8');
    logger.info(`Uninstall requested (full=${full})`);
    spawn('cmd.exe', ['/c', helper], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    setTimeout(() => app.quit(), 300);
    return { ok: true };
  });

  ipcMain.handle('status:full', () => fullStatus());

  const pushStatus = async () => { try { broadcast('components:status', await fullStatus()); } catch { /* ignore */ } };
  // Support center RPCs — executed in MAIN (renderer network is disabled by CSP).
  const SUPPORT_FNS = new Set([
    'sp_ticket_create', 'sp_ticket_list_user', 'sp_ticket_thread_user', 'sp_ticket_reply_user',
    'sp_ticket_confirm', 'sp_ticket_reopen', 'sp_upload',
  ]);
  ipcMain.handle('support:rpc', async (e, fn, body) => {
    try {
      if (typeof fn !== 'string' || !SUPPORT_FNS.has(fn)) return { error: 'RPC запрещён: ' + String(fn).slice(0, 40) };
      const r = await net.postJson(backend.rpc(fn), body || {}, 15000, backend.headers());
      if (r.ok) return r.json;
      const msg = (r.json && (r.json.message || r.json.error || r.json.hint)) || ('HTTP ' + r.status);
      return { error: msg, status: r.status };
    } catch (err) {
      return { error: 'Нет соединения с сервером поддержки — проверьте интернет', detail: String(err && err.message || err).slice(0, 120) };
    }
  });

  ipcMain.handle('zapret:list', () => zapret.listStrategies());
  ipcMain.handle('zapret:start', async (e, strategy) => {
    if (strategy !== undefined && strategy !== null && !validStrategy(strategy)) return { ok: false, error: 'Некорректное имя стратегии' };
    // explicit strategy switch while running: restart so the choice takes effect
    if (strategy && zapret.running && zapret.activeStrategy && zapret.activeStrategy !== strategy) {
      await zapret.stop();
    }
    const res = await zapret.start(strategy);
    telemetryEvent(res && res.ok ? 'zapret.start' : 'zapret.error', 'zapret', res && res.ok ? 'info' : 'error', res && res.ok ? ('Стратегия: ' + strategy) : ((res && res.error) || 'неизвестная ошибка'));
    if (res.ok) settings.set({ lastStrategy: res.strategy, restoreComponents: { ...settings.get('restoreComponents'), zapret: true } });
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('zapret:stop', async (e, opts) => {
    const force = isPlainObject(opts) && opts.force === true;
    const res = await zapret.stop({ force });
    telemetryEvent('zapret.stop', 'zapret', 'info', 'Остановка zapret');
    if (res.ok) settings.set({ restoreComponents: { ...settings.get('restoreComponents'), zapret: false } });
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('zapret:restart', async (e, strategy) => {
    if (strategy && !validStrategy(strategy)) return { ok: false, error: 'Некорректное имя стратегии' };
    const res = await zapret.restart(strategy);
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('zapret:gameFilter:get', () => zapret.getGameFilter());
  ipcMain.handle('zapret:gameFilter:set', async (e, mode) => { const r = zapret.setGameFilter(String(mode)); if (r && r.ok) pushStatus(); return r; });
  ipcMain.handle('zapret:ipset:get', () => zapret.getIpsetStatus());
  ipcMain.handle('zapret:ipset:set', async (e, mode) => { const r = zapret.setIpsetStatus(String(mode)); if (r && r.ok) pushStatus(); return r; });
  ipcMain.handle('zapret:restore', () => zapret.restoreDefaults());

  ipcMain.handle('tester:past', () => strategyTester.listPastResults());
  ipcMain.handle('tester:run', async () => strategyTester.runAllStrategies((p) => broadcast('tester:progress', p)));
  ipcMain.handle('tester:read', (e, file) => {
    if (!strategyTester.isAllowedReport(file)) return { ok: false, error: 'Доступ разрешён только к отчётам zapret' };
    try { return { ok: true, text: fs.readFileSync(file, 'utf8') }; } catch (err) { return { ok: false, error: String(err) }; }
  });

  ipcMain.handle('tgws:start', async () => {
    const res = await tgws.start();
    telemetryEvent(res && res.ok ? 'tgws.start' : 'tgws.error', 'tgws', res && res.ok ? 'info' : 'error', res && res.ok ? 'Proxy запущен' : ((res && res.error) || 'неизвестная ошибка'));
    if (res.ok) settings.set({ restoreComponents: { ...settings.get('restoreComponents'), tgproxy: true } });
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('tgws:stop', async () => {
    const res = await tgws.stop();
    telemetryEvent('tgws.stop', 'tgws', 'info', 'Остановка Telegram Proxy');
    if (res.ok) settings.set({ restoreComponents: { ...settings.get('restoreComponents'), tgproxy: false } });
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('tgws:restart', async () => {
    const res = await tgws.restart();
    broadcast('components:status', await fullStatus());
    return res;
  });
  ipcMain.handle('tgws:config', () => tgws.readConfig());
  ipcMain.handle('tgws:setPort', async (e, port) => {
    const res = await tgws.setPort(port);
    broadcast('components:status', await fullStatus());
    refreshTray();
    return res;
  });
  ipcMain.handle('tgws:findFreePort', (e, start) => tgws.findFreePort(start));
  ipcMain.handle('tgws:link', () => tgws.proxyLink());
  ipcMain.handle('tgws:logs', () => tgws.logTail(200));
  ipcMain.handle('tgws:openInTelegram', async (e, url) => {
    // only our own link may be opened
    const link = tgws.proxyLink();
    if (typeof url !== 'string' || url !== link) return { ok: false, error: 'Ссылка не совпадает' };
    await shell.openExternal(link);
    return { ok: true };
  });
  ipcMain.handle('tgws:copyLink', () => { require('electron').clipboard.writeText(tgws.proxyLink()); return { ok: true }; });

  ipcMain.handle('startAll', () => startAll());
  ipcMain.handle('stopAll', (e, opts) => stopAll({ force: isPlainObject(opts) && opts.force === true }));

  ipcMain.handle('profiles:list', () => gameProfiles.list());
  ipcMain.handle('profiles:conflicts', () => gameProfiles.conflicts());
  ipcMain.handle('profiles:upsert', (e, p) => gameProfiles.upsert(p));
  ipcMain.handle('profiles:activate', (e, id) => gameProfiles.activate(String(id)));
  ipcMain.handle('profiles:remove', (e, id) => gameProfiles.remove(String(id)));
  ipcMain.handle('profiles:detect', () => gameProfiles.detectRunning());
  ipcMain.handle('profiles:export', async () => {
    const data = gameProfiles.exportProfiles();
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Экспорт игровых профилей HABZAP',
      defaultPath: 'habzap-profiles.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, path: r.filePath, count: data.profiles.length };
  });
  ipcMain.handle('profiles:import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: 'Импорт игровых профилей HABZAP',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    try {
      const parsed = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
      return gameProfiles.importProfiles(parsed);
    } catch (err) {
      return { ok: false, error: 'Не удалось прочитать файл: ' + err.message };
    }
  });
  ipcMain.handle('profiles:pickExe', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: 'Выберите исполняемый файл игры',
      filters: [{ name: 'Исполняемые файлы', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    return r.canceled ? { ok: false } : { ok: true, path: r.filePaths[0] };
  });

  ipcMain.handle('updates:check', () => updateManager.checkAll());
  ipcMain.handle('updates:apply', async (e, key, info) => {
    if (!['habzap', 'zapret', 'tgws'].includes(key)) return Promise.resolve({ ok: false, error: 'Неизвестный источник' });
    const res = await updateManager.update(key, info, (p) => broadcast('updates:progress', { key, ...p }));
    telemetryEvent(res && res.ok ? 'update.success' : 'update.fail', key, res && res.ok ? 'info' : 'error', res && res.ok ? ('Обновлено до ' + res.version) : ((res && res.error) || 'ошибка'));
    return res;
  });

  ipcMain.handle('zapret:diagnose', () => zapret.diagnose());
  ipcMain.handle('zapret:networkCheck', () => zapret.networkCheck());
  ipcMain.handle('settings:get', () => settings.all());
  // telemetry: anonymous install registration + central event queue (offline-safe).
  // The dedicated "Анонимная статистика" setting (telemetry) gates everything; default ON.
  const backend = require('./core/backend');
  const net = require('./core/net');
  const telemetry = require('./core/telemetry');

  function telemetryEvent(type, component, level, message) {
    try {
      if (!backend.enabled) return;
      if (!settings.get('telemetry')) return;
      telemetry.send(type, component, level, message, paths.version());
    } catch { /* never break the app */ }
  }

  // ad metrics: impression/click pings from the renderer
  ipcMain.handle('ad:ping', (e, srvId, kind) => {
    try {
      if (!backend.enabled) return { ok: false };
      const id = parseInt(String(srvId).replace(/^srv/, ''), 10);
      if (!id || !['impression', 'click'].includes(kind)) return { ok: false };
      const installId = settings.get('installId') || 'anon-' + nodeCrypto.randomBytes(8).toString('hex');
      const fn = kind === 'impression' ? 'client_impression' : 'client_click';
      const body = kind === 'impression' ? { p_campaign_id: id, p_install_id: installId } : { p_campaign_id: id };
      net.postJson(backend.rpc(fn), body, 8000, backend.headers()).catch(() => { });
      return { ok: true };
    } catch { return { ok: false }; }
  });

  if (settings.get('telemetry') !== false) {
    telemetryEvent('app.start', 'main', 'info', 'Запуск приложения');
    // tick driven by the renderer's reliable interval (proven working timer)
    setInterval(() => { try { telemetry.tick(settings, paths.version()); } catch { /* never break */ } }, 30000);
    telemetry.tick(settings, paths.version(), updateManager.currentVersion('zapret'), updateManager.currentVersion('tgws'));
    logger.info('Telemetry: scheduled (telemetry=' + settings.get('telemetry') + ')');
  }

  ipcMain.handle('settings:set', (e, patch) => {
    if (!patchOk(patch)) throw new Error('Недопустимый набор настроек');
    settings.set(patch);
    if ('updateIntervalHours' in patch) scheduleUpdateChecks();
    return settings.all();
  });
  ipcMain.handle('settings:reset', () => { const d = settings.reset(); scheduleUpdateChecks(); return d; });
  ipcMain.handle('settings:autostart:get', () => isAutostartEnabled());
  ipcMain.handle('settings:autostart:set', (e, enabled) => setAutostart(enabled === true));
  ipcMain.handle('settings:clearCache', () => {
    adManager.clearCache();
    try { fs.rmSync(paths.cacheDir(), { recursive: true, force: true }); } catch { /* ignore */ }
    paths.cacheDir();
    return { ok: true };
  });

  ipcMain.handle('logs:tail', () => logger.tail(300));
  ipcMain.handle('logs:open', () => { if (logger.getLogFile()) shell.openPath(logger.getLogFile()); return { ok: true }; });
  ipcMain.handle('logs:tgws', () => tgws.logTail(200));

  ipcMain.handle('ads:current', () => adManager.getCurrent());
  ipcMain.handle('ads:status', () => adManager.status());
  ipcMain.handle('ads:setEnabled', (e, en) => adManager.setEnabled(en === true));
  ipcMain.handle('ads:refresh', () => adManager.refresh());
  ipcMain.handle('ads:next', () => { const c = adManager.next(); return c; });

  ipcMain.handle('window:minimize', () => { if (mainWindow) mainWindow.minimize(); return true; });
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('window:close', () => { if (mainWindow) mainWindow.close(); return true; });
  ipcMain.handle('shell:open', (e, url) => {
    if (typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url)) shell.openExternal(url);
    return true;
  });
}

// ---------- updates scheduling ----------
function scheduleUpdateChecks() {
  if (updateTimer) clearInterval(updateTimer);
  if (!settings.get('checkUpdates')) return;
  const intervalMs = Math.max(1, Number(settings.get('updateIntervalHours')) || 6) * 3600 * 1000;
  updateTimer = setInterval(async () => {
    const res = await updateManager.checkAll();
    broadcast('updates:available', res);
    notifyUpdates(res);
  }, intervalMs);
}

// ---------- quit ----------
async function quitApp() {
  if (isQuitting) return;
  isQuitting = true;
  if (statusTimer) clearInterval(statusTimer);
  if (updateTimer) clearInterval(updateTimer);
  try { await tgws.stop(); } catch (e) { logger.warn(`tgws stop on quit: ${e.message}`); }
  app.quit();
}

// ---------- startup ----------
app.whenReady().then(async () => {
  logger.init(paths.logsDir());
  settings.init(paths.settingsFile());
  gameProfiles.init(paths.userDataDir());

  const { AdManager } = require('./managers/adManager');
  adManager = new AdManager();
  adManager.init(settings);
  adManager.onCurrent((cur) => broadcast('ads:current', cur));

  registerIpc();
  createWindow();
  createTray();

  // Start components automatically on launch (works together with Windows autostart → after a reboot everything is on).
  // Only what the user had running before is restored (see restoreComponents).
  if (settings.get('restoreStateOnStart')) {
    const rc = settings.get('restoreComponents') || {};
    setTimeout(async () => {
      try {
        if (rc.tgproxy) { const r = await tgws.start(); logger.info('Autostart: Telegram Proxy ' + (r.ok ? 'started' : 'failed — ' + (r.error || ''))); }
        if (rc.zapret) { const r = await zapret.start(settings.get('lastStrategy')); logger.info('Autostart: Zapret ' + (r.ok ? 'started (' + r.strategy + ')' : 'failed — ' + (r.error || ''))); }
        broadcast('components:status', await fullStatus());
      } catch (e) { logger.warn('Autostart failed: ' + (e.message || e)); }
    }, 2500);
  }

  let lastAutoProfileId = null;
  statusTimer = setInterval(async () => {
    const st = await fullStatus();
    if (settings.get('autoGameProfile') && st.zapret && st.zapret.running) {
      try {
        const detected = await gameProfiles.detectRunning();
        if (detected && detected.strategy && detected.id !== lastAutoProfileId && detected.strategy !== st.zapret.strategy) {
          lastAutoProfileId = detected.id;
          logger.info(`GameProfiles: auto-switching to ${detected.strategy} for ${detected.name}`);
          const r = await zapret.restart(detected.strategy);
          if (r && r.ok) {
            settings.set({ lastGameProfile: detected.id });
            if (settings.get('notifications') && Notification.isSupported()) {
              new Notification({ title: `HABZAP · ${detected.name}`, body: `Применена стратегия ${detected.strategy.replace(/\.bat$/i, '')}`, icon: iconPath() }).show();
            }
          }
        } else if (!detected) {
          lastAutoProfileId = null;
        }
      } catch { /* ignore */ }
    }
    broadcast('components:status', st);
    refreshTray();
  }, 5000);

  // updates: initial check shortly after start, then on schedule
  if (settings.get('checkUpdates')) {
    setTimeout(async () => {
      const res = await updateManager.checkAll();
      broadcast('updates:available', res);
      notifyUpdates(res);
    }, 20000);
    scheduleUpdateChecks();
  }

  logger.info(`HABZAP ${app.getVersion()} started`);
});

app.on('before-quit', () => { isQuitting = true; });
app.on('window-all-closed', () => {
  // keep running in tray; exit only via tray "Выход"
});
app.on('activate', showWindow);
