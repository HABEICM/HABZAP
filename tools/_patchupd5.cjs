'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/updateManager.js', 'utf8');
const re = /(  async checkSource\(key\) \{[\s\S]*?\r?\n  \}\r?\n\r?\n  async _toInfo)/;
const m = t.match(re);
if (!m) { console.log('checkSource block not found'); process.exit(1); }
if (m[0].includes('checkViaBackend')) { console.log('already patched'); process.exit(0); }

const NL = '\r\n';
let s = '';
s += '  async checkSource(key) {' + NL;
s += "    if (key === 'habzap' && this.isAdminAssembly()) return { source: key, label: SOURCES[key].label, current: paths.version(), latest: paths.version(), hasUpdate: false, url: '', notes: 'ADMIN-сборка: обновления приложения публикуются владельцем отдельно.', assets: [], checkedAt: new Date().toISOString() };" + NL;
s += '    const src = SOURCES[key];' + NL;
s += "    if (!src) throw new Error('Unknown source ' + key);" + NL;
s += '    try {' + NL;
s += '      const via = await this.checkViaBackend();' + NL;
s += "      if (via && via[key]) { const info = via[key]; if (!info.error) this._writeCache(key, info); return info; }" + NL;
s += '    } catch { /* fall through */ }' + NL;
s += '    let rel;' + NL;
s += '    try { rel = await net.fetchJson(this._releaseApi(src.repo)); }' + NL;
s += '    catch (e) {' + NL;
s += "      const mm = String(e.message || e);" + NL;
s += '      const cached = this._readCache()[key];' + NL;
s += "      if (cached) return { ...cached.info, checkedAt: cached.at, note: 'Показаны последние известные данные (' + this._friendly(mm) + ')' };" + NL;
s += "      throw new Error(this._friendly(mm));" + NL;
s += '    }' + NL;
s += '    const info = await this._toInfo(key, rel);' + NL;
s += '    this._writeCache(key, info);' + NL;
s += '    return info;' + NL;
s += '  }' + NL;
s += NL;
s += '  async _toInfo';
t = t.replace(re, s);
fs.writeFileSync('src/main/managers/updateManager.js', t, 'utf8');
console.log('checkSource rewritten');
const checks = { via: t.includes('checkViaBackend'), cache: t.includes('_readCache'), admin: t.includes('isAdminAssembly') };
console.log(JSON.stringify(checks));