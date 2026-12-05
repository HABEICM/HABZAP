'use strict';
// Add diagnose() to zapretManager + friendly start errors.
const fs = require('fs');
let t = fs.readFileSync('src/main/managers/zapretManager.js', 'utf8');
let n = 0;

// 1) diagnose() before module.exports
const anchor = 'module.exports = new ZapretManager();';
const diagnose = `  /** Полная диагностика Zapret: файлы, версия, стратегии, права, процессы. */
  async diagnose() {
    const out = { ok: true, checks: [], version: null, strategy: null };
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
        try { out.exeBytes = fs.statSync(exe).size; add('Размер исполняемого файла', out.exeBytes > 100000, out.exeBytes + ' байт'); } catch { /* ignore */ }
      }
      // strategies
      const bats = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^general.*\\.bat$/i.test(f)) : [];
      add('Стратегии (general*.bat)', bats.length > 0, bats.length ? bats.join(', ') : 'не найдены');
      out.strategy = settings.get ? null : null;
      const marker = path.join(paths.componentsDir(), 'zapret', '.habzap-version');
      if (fs.existsSync(marker)) { out.version = fs.readFileSync(marker, 'utf8').trim(); add('Версия', true, out.version); }
      else add('Версия', true, 'встроенная (маркер обновления отсутствует)');
      // processes
      try {
        const run = await this.isRunning();
        add('Процесс winws', true, run.running ? 'запущен (PID ' + (run.own || []).map((p) => p.pid).join(', ') + ')' : 'не запущен');
        out.running = run.running;
      } catch (e) { add('Процесс winws', false, e.message); }
      // admin rights (can we write near bin?)
      try {
        const probe = path.join(dir, '.diag-write-test');
        fs.writeFileSync(probe, 'x');
        fs.unlinkSync(probe);
        add('Права записи в каталог', true, 'доступны');
      } catch { add('Права записи в каталог', false, 'нет прав (ожидаемо для Program Files — запуск идёт через UAC)'); }
      out.ok = out.checks.every((c) => c.ok);
    } catch (e) { out.ok = false; out.checks.push({ name: 'Диагностика', ok: false, detail: e.message }); }
    return out;
  }

` + anchor;
if (!t.includes('async diagnose()')) { t = t.replace(anchor, diagnose); n++; console.log('OK   diagnose() added'); } else console.log('SKIP diagnose exists');

// 2) export diagnose
t = t.replace('module.exports.WINWS_NAMES = WINWS_NAMES;', 'module.exports.WINWS_NAMES = WINWS_NAMES;\nmodule.exports.diagnose = ZapretManager.prototype.diagnose;');

fs.writeFileSync('src/main/managers/zapretManager.js', t, 'utf8');
console.log('done:', n);