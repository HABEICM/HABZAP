'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/zapretManager.js', 'utf8');
// remove the broken floating block (from '  /** Полная диагностика' to just before module.exports)
const start = t.indexOf('  /** Полная диагностика Zapret');
const end = t.indexOf('module.exports = new ZapretManager();');
if (start !== -1 && end !== -1 && start < end) {
  t = t.slice(0, start) + t.slice(end);
  console.log('broken block removed');
}
// now add prototype method right before module.exports
const anchor = 'module.exports = new ZapretManager();';
const proto = `ZapretManager.prototype.diagnose = async function () {
  const out = { ok: true, checks: [], version: null };
  const add = (name, ok, detail) => out.checks.push({ name, ok, detail: detail || '' });
  try {
    const dir = this.dir();
    add('Каталог компонента', fs.existsSync(dir), dir);
    if (!fs.existsSync(dir)) { out.ok = false; return out; }
    const svc = fs.existsSync(path.join(dir, 'service.bat'));
    add('service.bat', svc, svc ? 'ок' : 'файл отсутствует — компонент повреждён');
    const binDir = path.join(dir, 'bin');
    add('Каталог bin', fs.existsSync(binDir), binDir);
    let exe = null;
    for (const nm of WINWS_NAMES) { const p = path.join(binDir, nm); if (fs.existsSync(p)) { exe = p; break; } }
    add('Исполняемый файл (winws/winws2)', !!exe, exe || 'не найден в bin/');
    if (exe) {
      try { const st = fs.statSync(exe); add('Размер исполняемого файла', st.size > 100000, st.size + ' байт'); } catch { /* ignore */ }
    }
    const bats = fs.readdirSync(dir).filter((f) => /^general.*\\.bat$/i.test(f));
    add('Стратегии (general*.bat)', bats.length > 0, bats.length ? bats.join(', ') : 'не найдены');
    const marker = path.join(paths.componentsDir(), 'zapret', '.habzap-version');
    if (fs.existsSync(marker)) { out.version = fs.readFileSync(marker, 'utf8').trim(); add('Версия', true, out.version); }
    else add('Версия', true, 'встроенная (без обновлений)');
    try {
      const run = await this.isRunning();
      add('Процесс winws', true, run.running ? 'запущен' : 'не запущен');
      out.running = run.running;
    } catch (e) { add('Процесс winws', false, e.message); }
    try {
      const probe = path.join(dir, '.diag-write-test');
      fs.writeFileSync(probe, 'x');
      fs.unlinkSync(probe);
      add('Права записи в каталог', true, 'доступны');
    } catch { add('Права записи в каталог', false, 'нет прав (нормально для Program Files)'); }
    out.ok = out.checks.every((x) => x.ok);
  } catch (e) { out.ok = false; out.checks.push({ name: 'Диагностика', ok: false, detail: e.message }); }
  return out;
};

` + anchor;
if (!t.includes('ZapretManager.prototype.diagnose')) { t = t.replace(anchor, proto); console.log('prototype diagnose added'); }
fs.writeFileSync('src/main/managers/zapretManager.js', t, 'utf8');