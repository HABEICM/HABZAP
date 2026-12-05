'use strict';
// HABZAP core paths. Electron-independent so unit tests can require it.
// Component resolution: an updated component in userData/components overrides the
// bundled copy in resources (so updates work for installed AND portable builds
// without admin rights). Created by HABEICM.
const path = require('path');
const fs = require('fs');

const isPackaged = !/electron\.exe$/i.test(process.execPath) && !!process.resourcesPath;

const PROJECT_ROOT = path.join(__dirname, '..', '..', '..');

function appRoot() {
  return isPackaged ? (process.resourcesPath || PROJECT_ROOT) : PROJECT_ROOT;
}

/** Real filesystem directory holding bundled resources (zapret/, tgws/). */
function resourcesDir() {
  return isPackaged ? (process.resourcesPath || path.join(path.dirname(process.execPath), 'resources')) : path.join(PROJECT_ROOT, 'resources');
}

let _userData = null;
function userDataDir() {
  if (_userData) return _userData;
  try {
    const electron = require('electron');
    if (electron && typeof electron === 'object' && electron.app) {
      _userData = electron.app.getPath('userData');
      return _userData;
    }
  } catch { /* not in electron runtime */ }
  _userData = path.join(process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming'), 'HABZAP');
  return _userData;
}

function setUserDataForTests(dir) { _userData = dir; }

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

/** First existing dir among candidates, else the first (bundled) one. */
function prefer(...candidates) {
  for (const c of candidates) {
    try { if (c && fs.existsSync(c) && fs.statSync(c).isDirectory()) return c; } catch { /* ignore */ }
  }
  return candidates[0];
}

function componentsDir() { return ensureDir(path.join(userDataDir(), 'components')); }

const HABZAP = {
  isPackaged: () => isPackaged,
  appRoot,
  resourcesDir,
  userDataDir,
  setUserDataForTests,
  ensureDir,
  componentsDir,
  /** updated zapret (userData) overrides the bundled distribution */
  zapretDir: () => prefer(path.join(componentsDir(), 'zapret'), path.join(resourcesDir(), 'zapret')),
  zapretBundledDir: () => path.join(resourcesDir(), 'zapret'),
  /** updated tgws exe overrides the bundled one */
  tgwsDir: () => prefer(path.join(componentsDir(), 'tgws'), path.join(resourcesDir(), 'tgws')),
  tgwsBundledDir: () => path.join(resourcesDir(), 'tgws'),
  tgwsExe: () => path.join(HABZAP.tgwsDir(), 'TgWsProxy_windows.exe'),
  logsDir: () => ensureDir(path.join(userDataDir(), 'logs')),
  cacheDir: () => ensureDir(path.join(userDataDir(), 'cache')),
  adsDir: () => ensureDir(path.join(userDataDir(), 'cache', 'ads')),
  backupsDir: () => ensureDir(path.join(userDataDir(), 'backups')),
  settingsFile: () => path.join(userDataDir(), 'settings.json'),
  adStateFile: () => path.join(userDataDir(), 'ad-state.json'),
  iconFile: () => (isPackaged ? path.join(process.resourcesPath, 'icon.ico') : path.join(resourcesDir(), 'icon.ico')),
  trayPng: (size) => path.join(PROJECT_ROOT, 'src', 'renderer', 'assets', 'brand', `icon-${size}.png`),
  version: () => {
    try {
      const electron = require('electron');
      if (electron && typeof electron === 'object' && electron.app) return electron.app.getVersion();
    } catch { /* ignore */ }
    try { return require(path.join(PROJECT_ROOT, 'package.json')).version; } catch { return '0.0.0'; }
  },
};

module.exports = HABZAP;
