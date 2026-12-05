'use strict';
// Patch updateManager: centralized version checks via backend Edge Function,
// local cache of last-good results, friendly HTTP 403/429 messaging.
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/updateManager.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to); n++;
  console.log('OK  ', label);
};

// 1) friendly error helper + local cache paths (insert before class UpdateManager)
rep("class UpdateManager {",
`class UpdateManager {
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

  static F = {};`, 'helper block');

fs.writeFileSync('src/main/managers/updateManager.js', t, 'utf8');
console.log('done:', n);