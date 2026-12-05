'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/updateManager.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to); n++;
  console.log('OK  ', label);
};

// checkAll: backend-first
rep(`  async checkAll() {
    const out = {};
    await Promise.all(Object.keys(SOURCES).map(async (key) => {
      try { out[key] = await this.checkSource(key); }
      catch (e) { out[key] = { source: key, label: SOURCES[key].label, error: String(e.message || e) }; }
    }));
    return out;
  }`,
`  async checkAll() {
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
  }`, 'checkAll backend-first');

// checkSource: backend-first single
rep(`  async checkSource(key) {
    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };
    const src = SOURCES[key];
    if (!src) throw new Error(\`Unknown source \${key}\`);
    const rel = await net.fetchJson(this._releaseApi(src.repo));
    return await this._toInfo(key, rel);
  }`,
`  async checkSource(key) {
    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };
    const src = SOURCES[key];
    if (!src) throw new Error(\`Unknown source \${key}\`);
    // centralized first: one Edge Function call serves every source
    try {
      const via = await this.checkViaBackend();
      if (via && via[key]) { const info = via[key]; if (!info.error) this._writeCache(key, info); return info; }
    } catch { /* fall through */ }
    const rel = await net.fetchJson(this._releaseApi(src.repo));
    const info = await this._toInfo(key, rel);
    this._writeCache(key, info);
    return info;
  }`, 'checkSource backend-first');

// _toInfo: keep, but add friendly error on fetch failure happens in checkSource catch — add try/catch there
rep(`    const rel = await net.fetchJson(this._releaseApi(src.repo));
    const info = await this._toInfo(key, rel);
    this._writeCache(key, info);
    return info;
  }`,
`    let rel;
    try { rel = await net.fetchJson(this._releaseApi(src.repo)); }
    catch (e) {
      const m = String(e.message || e);
      const cached = this._readCache()[key];
      if (cached) return { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(m) + ')' };
      throw new Error(this._friendly(m));
    }
    const info = await this._toInfo(key, rel);
    this._writeCache(key, info);
    return info;
  }`, 'direct path cache+friendly');

// cleanup: drop accidental static F
rep('  static F = {};\n\n', '', 'remove static F');
// also remove the doubled class-opening if my helper block accidentally created one (verify below)

fs.writeFileSync('src/main/managers/updateManager.js', t, 'utf8');
console.log('done:', n);