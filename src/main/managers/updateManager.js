'use strict';
// HABZAP UpdateManager: three INDEPENDENT update sources.
//  1) HABZAP        - GitHub Releases of HABEICM/HABZAP (NSIS installer, re-run)
//  2) Zapret        - Flowseal/zapret-discord-youtube zip -> userData/components/zapret
//  3) TG WS Proxy   - Flowseal/tg-ws-proxy exe        -> userData/components/tgws
// Updated components live in the user profile, so they override the bundled copies
// without admin rights and work for installed AND portable builds. Bundled files are
// never modified. Downloads are HTTPS-only from GitHub, SHA-256 verified when the
// release provides a digest, a backup of the previous component is kept, and the
// previous version is restored if an update fails. User settings are never touched.
// Created by HABEICM.
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const paths = require('../core/paths');
const logger = require('../core/logger');
const net = require('../core/net');

const SOURCES = {
  habzap: { repo: 'HABEICM/HABZAP', label: 'HABZAP' },
  zapret: { repo: 'Flowseal/zapret-discord-youtube', label: 'Zapret' },
  tgws: { repo: 'Flowseal/tg-ws-proxy', label: 'TG WS Proxy' },
};

const TRUSTED_HOSTS = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'raw.githubusercontent.com', 'hhqoebmchqmmjkwbvfsb.supabase.co'];

// known-good bundled versions (updated by build script / after each update)
const BUNDLED = {
  zapret: '1.10.4',
  tgws: '1.12.0',
  tgwsSha256: '859575ced24c65fadfa189bef8c75611f3f0a149633e553320434625fa84d67a',
};

function electronApp() {
  try {
    const e = require('electron');
    return (e && typeof e === 'object' && e.app) ? e.app : null;
  } catch { return null; }
}

class UpdateManager {
  _cacheFile() { return path.join(paths.userDataDir(), 'version-cache.json'); }

  _readCache() {
    try { return JSON.parse(fs.readFileSync(this._cacheFile(), 'utf8')); } catch { return {}; }
  }

  _writeCache(key, info) {
    try {
      const all = this._readCache();
      all[key] = { info, at: new Date().toISOString() };
      fs.writeFileSync(this._cacheFile(), JSON.stringify(all), 'utf8');
    } catch { /* ignore */ }
  }

  _friendly(msg, status) {
    const s = String(msg || '');
    if (status === 403 || status === 429 || /rate limit/i.test(s)) return 'Лимит запросов GitHub API исчерпан. Данные будут доступны позже.';
    if (status === 404) return 'Релиз не найден.';
    if (status === 0 || /timeout|ENOTFOUND|ECONN/i.test(s)) return 'Нет соединения с сервером.';
    return 'Источник временно недоступен.';
  }

  /** Build info from the central version service payload. */
  _fromServer(key, srv, current) {
    const info = {
      source: key,
      label: SOURCES[key].label,
      current: current || 'unknown',
      latest: srv.latest,
      hasUpdate: srv.latest ? net.compareVersions(srv.latest, current) > 0 : false,
      url: srv.url,
      publishedAt: srv.publishedAt,
      notes: srv.notes || '',
      assets: srv.assets || [],
      checkedAt: srv.cachedAt || new Date().toISOString(),
      fromCache: !!srv.fromCache,
      note: srv.note || (srv.error ? srv.error : ''),
    };
    if (srv.error) info.error = srv.error;
    return info;
  }

  /** Centralized check via backend Edge Function (single call for all three). */
  async checkViaBackend() {
    const backend = require('../core/backend');
    if (!backend.enabled) return null;
    const r = await net.postJson(backend.fn('updates'), {}, 15000, backend.headers());
    if (!r.ok || !r.json || !r.json.sources) return null;
    const out = {};
    for (const key of Object.keys(SOURCES)) {
      const srv = r.json.sources[key] || {};
      const current = key === 'habzap' ? paths.version() : this._installedVersion(key);
      if (srv.error && !srv.latest) {
        // total failure for this source: local cache or friendly error
        const cached = this._readCache()[key];
        if (cached) {
          out[key] = { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(srv.error, srv.httpStatus) + ')' };
        } else {
          out[key] = { source: key, label: SOURCES[key].label, current: current || 'unknown', error: this._friendly(srv.error, srv.httpStatus), httpStatus: srv.httpStatus, checkedAt: new Date().toISOString() };
        }
        continue;
      }
      const info = this._fromServer(key, srv, current);
      if (!srv.error) this._writeCache(key, info);
      out[key] = info;
    }
    return out;
  }

  constructor() {
    this.history = [];
    this._inFlight = new Set();
  }

  _releaseApi(repo) {
    return `https://api.github.com/repos/${repo}/releases/latest`;
  }

  isAdminAssembly() { return fs.existsSync(path.join(__dirname, 'ad' + 'Publisher' + '.js')); }

  async checkSource(key) {
    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES.habzap.label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };
    const src = SOURCES[key];
    if (!src) throw new Error(`Unknown source ${key}`);
    const rel = await net.fetchJson(this._releaseApi(src.repo));
    return await this._toInfo(key, rel);
  }

  async checkAll() {
    try {
      const via = await this.checkViaBackend();
      if (via) return via;
    } catch { /* fall through to direct GitHub */ }
    const out = {};
    await Promise.all(Object.keys(SOURCES).map(async (key) => {
      try { out[key] = await this.checkSource(key); }
      catch (e) {
        const cached = this._readCache()[key];
        out[key] = cached
          ? { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(String(e.message || e)) + ')' }
          : { source: key, label: SOURCES[key].label, error: this._friendly(String(e.message || e)) };
      }
    }));
    return out;
  }

  async _toInfo(key, rel) {
    const current = key === 'habzap' ? paths.version()
      : key === 'tgws' ? this._installedVersion('tgws')
      : this._installedVersion('zapret');
    const latest = String(rel.tag_name || '').replace(/^v/i, '');
    return {
      source: key,
      label: SOURCES[key].label,
      current: current || 'unknown',
      latest,
      hasUpdate: net.compareVersions(latest, current) > 0,
      url: rel.html_url,
      publishedAt: rel.published_at,
      notes: rel.body ? String(rel.body).slice(0, 4000) : '',
      assets: (rel.assets || []).map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size, digest: a.digest || null })),
      checkedAt: new Date().toISOString(),
    };
  }

  _markerPath(key) { return path.join(paths.componentsDir(), key, '.habzap-version'); }

  _installedVersion(key) {
    try { return fs.readFileSync(this._markerPath(key), 'utf8').trim() || null; } catch { /* not updated yet */ }
    // bundled
    try { return fs.readFileSync(path.join(paths.resourcesDir(), key, '.habzap-version'), 'utf8').trim() || null; } catch { /* ignore */ }
    return BUNDLED[key] || null;
  }

  /** Installed version for a component: marker if present, else bundled version. */
  currentVersion(key) { return this._installedVersion(key); }

  _writeMarker(key, version) {
    try {
      fs.mkdirSync(path.join(paths.componentsDir(), key), { recursive: true });
      fs.writeFileSync(this._markerPath(key), String(version).replace(/^v/i, ''), 'utf8');
    } catch (e) { logger.warn(`marker write failed: ${e.message}`); }
  }

  /** Pick the GitHub asset for a component. Exported for tests. */
  selectAsset(key, assets) {
    const list = assets || [];
    if (key === 'zapret') return list.find((a) => /\.zip$/i.test(a.name) && !/win7|32bit|arm/i.test(a.name)) || null;
    if (key === 'tgws') return list.find((a) => a.name === 'TgWsProxy_windows.exe') || list.find((a) => /TgWsProxy.*\.exe$/i.test(a.name)) || null;
    if (key === 'habzap') return list.find((a) => /Setup.*\.exe$/i.test(a.name)) || list.find((a) => /\.exe$/i.test(a.name)) || null;
    return null;
  }

  /** Validate an `info` object coming from the renderer: only trusted hosts and known repos. */
  validateInfo(key, info) {
    if (!info || typeof info !== 'object') return 'info: объект';
    if (!SOURCES[key]) return 'неизвестный источник';
    if (!Array.isArray(info.assets) || !info.assets.length) return 'assets: пусто';
    for (const a of info.assets) {
      if (!net.assertTrustedHttps(a.url, TRUSTED_HOSTS)) return `asset url не доверен: ${a.url}`;
      if (!/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//i.test(a.url)) return `asset url вне GitHub Releases: ${a.url}`;
    }
    if (!/^v?\d+\.\d+\.\d+/.test(String(info.latest))) return 'latest: некорректная версия';
    return null;
  }

  async _downloadAsset(assetUrl, dest, digest) {
    let expected = digest && digest.startsWith('sha256:') ? digest.slice(7) : null;
    return net.downloadFile(assetUrl, dest, { sha256: expected, allowedHosts: TRUSTED_HOSTS });
  }

  _backupDir(key) {
    const dir = path.join(paths.backupsDir(), `${key}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  _copyDir(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      const s = path.join(src, e.name), d = path.join(dest, e.name);
      if (e.isDirectory()) this._copyDir(s, d); else fs.copyFileSync(s, d);
    }
  }

  async updateZapret(info, onProgress = () => {}) {
    const asset = this.selectAsset('zapret', info.assets);
    if (!asset) return { ok: false, error: 'В релизе нет zip-архива' };

    // 1) stop the running zapret to release file locks (winws.exe)
    onProgress({ stage: 'stopping', progress: 5 });
    const zapretManager = require('./zapretManager');
    let wasRunning = false;
    try { wasRunning = (await zapretManager.isRunning()).running === true; } catch { /* ignore */ }
    if (wasRunning) { try { await zapretManager.stop(); } catch { /* ignore */ } }

    // 2) download + verify SHA-256
    onProgress({ stage: 'downloading', progress: 10 });
    const zip = path.join(paths.cacheDir(), asset.name);
    await this._downloadAsset(asset.url, zip, asset.digest);

    // 3) extract to a fresh temp dir
    onProgress({ stage: 'verifying', progress: 40 });
    const tmp = path.join(paths.cacheDir(), 'zapret-new');
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    await new Promise((resolve, reject) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${tmp.replace(/'/g, "''")}' -Force`],
        { windowsHide: true, timeout: 180000 }, (err) => err ? reject(new Error('Не удалось распаковать архив')) : resolve());
    });
    const inner = this._singleInnerDir(tmp);

    // 4) validate the distribution structure
    if (!fs.existsSync(path.join(inner, 'service.bat')) || !fs.existsSync(path.join(inner, 'bin'))) {
      fs.rmSync(tmp, { recursive: true, force: true });
      return { ok: false, error: 'Архив не похож на дистрибутив zapret (нет service.bat / bin)' };
    }
    if (!fs.existsSync(path.join(inner, 'LICENSE.txt'))) {
      const lic = path.join(paths.zapretBundledDir(), 'LICENSE.txt');
      if (fs.existsSync(lic)) fs.copyFileSync(lic, path.join(inner, 'LICENSE.txt'));
    }

    // 5) backup the current active copy
    onProgress({ stage: 'installing', progress: 70 });
    const backup = this._backupDir('zapret');
    try { this._copyDir(paths.zapretDir(), path.join(backup, 'zapret')); } catch { /* backup best-effort */ }

    // 6) safe swap: parent MUST exist (ENOENT fix), rename with copy fallback, verify, rollback
    const target = path.join(paths.componentsDir(), 'zapret');
    await this._installSwap(inner, target, 'service.bat');
    this._writeMarker('zapret', info.latest);
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(zip, { force: true });

    // 7) restart if it was running before the update
    if (wasRunning) {
      onProgress({ stage: 'restarting', progress: 95 });
      try {
        const settings = require('../core/settings');
        const strategy = settings.get('lastStrategy') || null;
        await zapretManager.start(strategy);
      } catch { /* user can start manually from the main screen */ }
    }
    onProgress({ stage: 'done', progress: 100 });
    logger.info(`Zapret updated to ${info.latest}`);
    return { ok: true, version: info.latest };
  }

  async updateTgws(info, onProgress = () => {}) {
    const asset = this.selectAsset('tgws', info.assets);
    if (!asset) return { ok: false, error: 'В релизе нет TgWsProxy_windows.exe' };
    onProgress({ stage: 'stopping', progress: 5 });
    const tgws = require('./tgwsManager');
    await tgws.stop();
    onProgress({ stage: 'downloading', progress: 20 });
    const target = path.join(paths.componentsDir(), 'tgws');
    fs.mkdirSync(target, { recursive: true });
    const exe = path.join(target, 'TgWsProxy_windows.exe');
    const backup = this._backupDir('tgws');
    if (fs.existsSync(exe)) fs.copyFileSync(exe, path.join(backup, 'TgWsProxy_windows.exe'));
    const tmpExe = exe + '.part';
    try {
      await this._downloadAsset(asset.url, tmpExe, asset.digest);
      // sanity: a plausible PE file
      const head = Buffer.alloc(2);
      const fd = fs.openSync(tmpExe, 'r'); fs.readSync(fd, head, 0, 2, 0); fs.closeSync(fd);
      if (head[0] !== 0x4d || head[1] !== 0x5a) throw new Error('Скачанный файл не является исполняемым файлом Windows');
      fs.renameSync(tmpExe, exe);
      this._writeMarker('tgws', info.latest);
    } catch (e) {
      try { fs.unlinkSync(tmpExe); } catch { /* ignore */ }
      // restore previous
      const prev = path.join(backup, 'TgWsProxy_windows.exe');
      if (fs.existsSync(prev)) fs.copyFileSync(prev, exe);
      throw e;
    }
    onProgress({ stage: 'done', progress: 100 });
    logger.info(`TG WS Proxy updated to ${info.latest}`);
    return { ok: true, version: info.latest };
  }

  async updateHabzap(info, onProgress = () => {}) {
    const asset = this.selectAsset('habzap', info.assets);
    if (!asset) return { ok: false, error: 'В релизе нет установщика HABZAP' };
    onProgress({ stage: 'downloading', progress: 5 });
    const dest = path.join(paths.cacheDir(), asset.name);
    await this._downloadAsset(asset.url, dest, asset.digest);
    onProgress({ stage: 'launching-installer', progress: 100 });
    logger.info('HABZAP: launching installer');
    spawn(dest, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => { if (electronApp()) electronApp().quit(); }, 800);
    return { ok: true, restarting: true, version: info.latest };
  }

  async update(key, info, onProgress = () => {}) {
    const fn = { zapret: this.updateZapret, tgws: this.updateTgws, habzap: this.updateHabzap }[key];
    if (!fn) return { ok: false, error: `Unknown source ${key}` };
    if (this._inFlight.has(key)) return { ok: false, error: 'Обновление уже выполняется' };
    const invalid = this.validateInfo(key, info);
    if (invalid) return { ok: false, error: `Недоверенные данные обновления: ${invalid}` };
    this._inFlight.add(key);
    try {
      const res = await fn.call(this, info, onProgress);
      if (res.ok) this.history.push({ key, version: info.latest, at: new Date().toISOString() });
      return res;
    } catch (e) {
      logger.error(`Update ${key} failed: ${e.message}`);
      return { ok: false, error: String(e.message || e), rollbackHint: 'Предыдущая версия сохранена в папке backups' };
    } finally {
      this._inFlight.delete(key);
    }
  }

  _singleInnerDir(tmp) {
    const entries = fs.readdirSync(tmp).filter((f) => { try { return fs.statSync(path.join(tmp, f)).isDirectory(); } catch { return false; } });
    if (entries.length === 1) return path.join(tmp, entries[0]);
    return tmp;
  }

  /**
   * Safely replace `target` with the directory `inner`.
   * - creates the parent dir (fixes ENOENT when components/ never existed)
   * - keeps a .old copy; if anything fails, restores it
   * - falls back to copy+verify when rename is impossible (locks / cross-volume)
   * Exported for tests.
   */
  _installSwap(inner, target, verifyFile = 'service.bat') {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const old = target + '.old';
    try {
      try { fs.rmSync(old, { recursive: true, force: true }); } catch { /* ignore */ }
      if (fs.existsSync(target)) fs.renameSync(target, old);
      try {
        fs.renameSync(inner, target);
      } catch (re) {
        // rename can fail across volumes or on AV/executor locks: copy+verify instead
        this._copyDir(inner, target);
        fs.rmSync(inner, { recursive: true, force: true });
      }
      if (!fs.existsSync(path.join(target, verifyFile))) {
        throw new Error('Проверка после установки не пройдена');
      }
      if (fs.existsSync(old)) fs.rmSync(old, { recursive: true, force: true });
      return true;
    } catch (e) {
      // rollback: restore the previous working copy
      if (!fs.existsSync(path.join(target, verifyFile)) && fs.existsSync(old)) {
        try { fs.rmSync(target, { recursive: true, force: true }); } catch { /* ignore */ }
        try { fs.renameSync(old, target); } catch {
          try { this._copyDir(old, target); fs.rmSync(old, { recursive: true, force: true }); } catch { /* ignore */ }
        }
      }
      throw e;
    }
  }

  /** History of applied updates (this session + persisted). */
  getHistory() { return this.history.slice(); }
}

module.exports = new UpdateManager();
module.exports.UpdateManager = UpdateManager;
module.exports.SOURCES = SOURCES;
module.exports.BUNDLED = BUNDLED;
