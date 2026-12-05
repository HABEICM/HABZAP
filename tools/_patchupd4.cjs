'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/updateManager.js', 'utf8');
// checkSource exists somewhere after checkAll — regex replace regardless of CRLF
const re = /(  async checkSource\(key\) \{\r?\n)([\s\S]*?)(\r?\n  \}\r?\n\r?\n  async _toInfo)/;
const m = t.match(re);
if (!m) { console.log('checkSource block not found'); process.exit(1); }
const old = m[0];
const hasAdminGate = old.includes('isAdminAssembly');
const head = hasAdminGate
  ? `  async checkSource(key) {\r\n    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };\r\n    const src = SOURCES[key];\r\n    if (!src) throw new Error(\`Unknown source \${key}\`);\r\n    try {\r\n      const via = await this.checkViaBackend();\r\n      if (via && via[key]) { const info = via[key]; if (!info.error) this._writeCache(key, info); return info; }\r\n    } catch { /* fall through */ }\r\n    let rel;\r\n    try { rel = await net.fetchJson(this._releaseApi(src.repo)); }\r\n    catch (e) {\r\n      const mm = String(e.message || e);\r\n      const cached = this._readCache()[key];\r\n      if (cached) return { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(mm) + ')' };\r\n      throw new Error(this._friendly(mm));\r\n    }\r\n    const info = await this._toInfo(key, rel);\r\n    this._writeCache(key, info);\r\n    return info;\r\n  }\r\n\r\n  async _toInfo`;
const fixed = t.replace(old, head);
fs.writeFileSync('src/main/managers/updateManager.js', fixed, 'utf8');
console.log('checkSource rewritten (admin gate preserved:', hasAdminGate + ')');
const checks = ['checkViaBackend', '_readCache', 'fromCache', 'isAdminAssembly'].map((k) => k + '=' + fixed.includes(k));
console.log(checks.join(' '));