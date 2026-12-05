'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/updateManager.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.split(from).join(to); n++;
  console.log('OK  ', label);
};

// remove junk
t = t.replace(/\r?\n  static F = \{\};/, '');
console.log('removed static F');

// checkAll (CRLF-aware via split/join on exact CRLF strings)
const oldCheckAll = `  async checkAll() {\r\n    const out = {};\r\n    await Promise.all(Object.keys(SOURCES).map(async (key) => {\r\n      try { out[key] = await this.checkSource(key); }\r\n      catch (e) { out[key] = { source: key, label: SOURCES[key].label, error: String(e.message || e) }; }\r\n    }));\r\n    return out;\r\n  }`;
const newCheckAll = `  async checkAll() {\r\n    try {\r\n      const via = await this.checkViaBackend();\r\n      if (via) return via;\r\n    } catch { /* fall through to direct GitHub */ }\r\n    const out = {};\r\n    await Promise.all(Object.keys(SOURCES).map(async (key) => {\r\n      try { out[key] = await this.checkSource(key); }\r\n      catch (e) {\r\n        const cached = this._readCache()[key];\r\n        out[key] = cached\r\n          ? { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(String(e.message || e)) + ')' }\r\n          : { source: key, label: SOURCES[key].label, error: this._friendly(String(e.message || e)) };\r\n      }\r\n    }));\r\n    return out;\r\n  }`;
rep(oldCheckAll, newCheckAll, 'checkAll backend-first');

const oldCS = `  async checkSource(key) {\r\n    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };\r\n    const src = SOURCES[key];\r\n    if (!src) throw new Error(\`Unknown source \${key}\`);\r\n    const rel = await net.fetchJson(this._releaseApi(src.repo));\r\n    return await this._toInfo(key, rel);\r\n  }`;
const newCS = `  async checkSource(key) {\r\n    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };\r\n    const src = SOURCES[key];\r\n    if (!src) throw new Error(\`Unknown source \${key}\`);\r\n    try {\r\n      const via = await this.checkViaBackend();\r\n      if (via && via[key]) { const info = via[key]; if (!info.error) this._writeCache(key, info); return info; }\r\n    } catch { /* fall through */ }\r\n    let rel;\r\n    try { rel = await net.fetchJson(this._releaseApi(src.repo)); }\r\n    catch (e) {\r\n      const m = String(e.message || e);\r\n      const cached = this._readCache()[key];\r\n      if (cached) return { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(m) + ')' };\r\n      throw new Error(this._friendly(m));\r\n    }\r\n    const info = await this._toInfo(key, rel);\r\n    this._writeCache(key, info);\r\n    return info;\r\n  }`;
rep(oldCS, newCS, 'checkSource backend-first');

fs.writeFileSync('src/main/managers/updateManager.js', t, 'utf8');
console.log('done:', n);