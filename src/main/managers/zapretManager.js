'use strict';
// HABZAP ZapretManager: manages the ORIGINAL Flowseal zapret distribution without
// modifying its files. Strategies = general*.bat, launched elevated via UAC (the
// same way the original project intends). Status is detected from winws*.exe
// processes. HABZAP only ever stops processes it launched itself, or processes
// whose executable lives inside HABZAP's own zapret folder. It never kills a
// zapret instance the user started elsewhere. Created by HABEICM.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const paths = require('../core/paths');
const logger = require('../core/logger');
const { runElevated, runBatchElevated, runHiddenElevated, taskInstalled, taskNeedsRepair, stopTaskInstalled, runTask, runStopTask, taskRegisterSnippet, writeTaskScripts } = require('../core/elevation');
const { buildLaunch } = require('./strategyLauncher');

const WINWS_NAMES = ['winws2.exe', 'winws.exe'];

function exec_(cmd, args, timeoutMs = 10000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ err, stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

/** List winws processes (pid | ExecutablePath | CommandLine).
 * NOTE: for ELEVATED processes Windows returns EMPTY ExecutablePath and CommandLine
 * to a non-elevated caller; callers must therefore not rely on path matching alone. */
async function listWinws() {
  const ps = "Get-CimInstance Win32_Process -Filter \"Name='winws2.exe' OR Name='winws.exe'\" | ForEach-Object { '{0}|{1}|{2}' -f $_.ProcessId, $_.ExecutablePath, $_.CommandLine }";
  const { stdout } = await exec_('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], 15000);
  return stdout.split(/\r?\n/).map((l) => {
    const m = l.trim().match(/^(\d+)\|([^|]*)\|(.*)$/);
    return m ? { pid: Number(m[1]), exe: m[2] || '', cmd: (m[3] || '').toLowerCase(), name: 'winws' } : null;
  }).filter(Boolean);
}

function sameDir(a, b) {
  try { return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase(); } catch { return false; }
}

class ZapretManager {
  constructor() {
    this.activeStrategy = null;   // file name of strategy HABZAP launched
    this.startedAt = null;        // timestamp when HABZAP observed it running
    this.ownedPids = new Set();   // pids HABZAP launched (best effort)
    this._adoptedPids = new Set(); // pids identified as ours while a launch was pending
    this._launchPending = false;
    this._preLaunchPids = new Set();
    this._startPromise = null;
    this.listeners = new Set();
    this._dirOverride = null;     // for unit tests
    this._lastSeen = { running: false, processes: [], external: false };
    // restore ownership recorded by a previous session (elevated processes hide paths)
    try {
      const rec = JSON.parse(fs.readFileSync(path.join(paths.userDataDir(), 'zapret-owned.json'), 'utf8'));
      for (const pid of rec.pids || []) this.ownedPids.add(pid);
      this.activeStrategy = rec.strategy || null;
    } catch { /* fresh */ }
  }

  dir() { return this._dirOverride || paths.zapretDir(); }
  setDirForTests(dir) { this._dirOverride = dir; }

  isInstalled() {
    return fs.existsSync(path.join(this.dir(), 'service.bat'));
  }

  /** List all strategy bat files (original files, unmodified). */
  listStrategies() {
    const dir = this.dir();
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((f) => /^general.*\.bat$/i.test(f) && !/^service/i.test(f))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .map((f) => {
        const full = path.join(dir, f);
        let stat = null;
        try { stat = fs.statSync(full); } catch { /* ignore */ }
        return {
          file: f,
          title: f.replace(/\.bat$/i, ''),
          description: this.describeStrategy(full),
          size: stat ? stat.size : 0,
        };
      });
  }

  /** Human description derived from actual bat content (techniques only, honest). */
  describeStrategy(batPath) {
    let text = '';
    try {
      text = fs.readFileSync(batPath, 'utf8').replace(/^\uFEFF/, '');
    } catch {
      return 'Описание недоступно';
    }
    const techniques = [];
    if (/--lua-desync=fake/.test(text)) techniques.push('fake-пакеты');
    if (/multisplit/.test(text)) techniques.push('multisplit');
    if (/multidisorder/.test(text)) techniques.push('multidisorder');
    if (/quic_initial/.test(text)) techniques.push('QUIC fake');
    if (/discord/i.test(text)) techniques.push('Discord voice');
    if (/FAKE TLS AUTO/i.test(batPath)) techniques.push('авто fake TLS');
    if (/GameFilter/.test(text)) techniques.push('game filter');
    if (/YouTube WS/i.test(batPath)) techniques.push('YouTube WS');
    if (techniques.length === 0) techniques.push('базовая стратегия');
    return techniques.join(', ');
  }

  /**
   * Running state. Processes whose exe is inside HABZAP's zapret folder (or that
   * HABZAP launched) are "ours"; anything else is reported as `external` and is
   * never touched by stop().
   *
   * Windows hides ExecutablePath/CommandLine of an ELEVATED process from a
   * non-elevated caller, so path checks alone cannot identify our own winws.
   * Therefore: while a launch we initiated is pending (`_launchPending`), any
   * winws process that was NOT present before the launch is treated as ours.
   */
  async isRunning() {
    const all = (await listWinws()) || [];
    const binDir = path.join(this.dir(), 'bin');
    const binKey = path.resolve(binDir).toLowerCase();
    const own = [], external = [];
    for (const p of all) {
      const inBin = p.exe ? sameDir(path.dirname(p.exe), binDir) : false;
      const cmdOurs = p.cmd && p.cmd.includes(binKey);
      const adopted = this._adoptedPids.has(p.pid) || (this._launchPending && !this._preLaunchPids.has(p.pid));
      if (this.ownedPids.has(p.pid) || adopted || inBin || cmdOurs) {
        if (adopted) this._adoptedPids.add(p.pid);
        own.push(p);
      } else external.push(p);
    }
    if (own.length && this._launchPending) { this._launchPending = false; this._preLaunchPids.clear(); }
    this._lastSeen = { running: own.length > 0, processes: own, external: external.length > 0, externalProcesses: external };
    if (own.length) {
      this.startedAt = this.startedAt || Date.now();
      // persist ownership across HABZAP restarts (elevated winws hides its path)
      try { fs.writeFileSync(path.join(paths.userDataDir(), 'zapret-owned.json'), JSON.stringify({ pids: own.map((p) => p.pid), strategy: this.activeStrategy, at: Date.now() }), 'utf8'); } catch { /* ignore */ }
    } else {
      this.startedAt = null;
      try { fs.unlinkSync(path.join(paths.userDataDir(), 'zapret-owned.json')); } catch { /* none */ }
    }
    return this._lastSeen;
  }

  /** Start a strategy by bat file name. Triggers standard UAC elevation. */
  async start(strategyFile) {
    if (this._startPromise) return this._startPromise;
    this._startPromise = this._doStart(strategyFile).finally(() => { this._startPromise = null; });
    return this._startPromise;
  }

  async _doStart(strategyFile) {
    const file = strategyFile || 'general.bat';
    const bat = path.join(this.dir(), file);
    if (!fs.existsSync(bat)) return { ok: false, error: `Стратегия не найдена: ${file}` };
    if (!this.isInstalled()) return { ok: false, error: 'Zapret не установлен в resources/zapret' };
    let before = await this.isRunning();
    if (before.running) {
      // already ours and running: switch strategy = restart with the new one
      const stopRes = await this.stop();
      if (!stopRes.ok) return stopRes;
    } else if (before.external) {
      // an elevated winws whose ownership record was lost (crash/upgrade) looks "external";
      // if OUR scheduled task exists, ask it to stop only processes inside OUR zapret\bin —
      // a genuinely foreign zapret lives elsewhere and is never touched.
      if (taskInstalled()) {
        if (!stopTaskInstalled()) {
          writeTaskScripts(this.dir());
          logger.info('Zapret: регистрирую задачу остановки (однократное подтверждение Windows)');
          await runElevated('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', taskRegisterSnippet(path.join(this.dir(), 'launch-task.ps1'), { run: false })]).catch(() => null);
        }
        const r = runStopTask();
        if (r.ok) {
          for (let i = 0; i < 10; i++) { await new Promise((rr) => setTimeout(rr, 600)); before = await this.isRunning(); if (!before.running && !before.external) break; }
        }
      }
      if (before.external) {
        return {
          ok: false,
          code: 'EXTERNAL_RUNNING',
          error: 'Zapret уже запущен вне HABZAP (другая копия). Остановите его вручную или нажмите «Остановить всё» с подтверждением, чтобы HABZAP мог запустить свою стратегию.',
        };
      }
    }
    logger.info(`Zapret: starting strategy ${file}`);
    // remember which winws processes exist BEFORE our launch; everything new is ours
    this._preLaunchPids = new Set((await listWinws() || []).map((p) => p.pid));

    // Preferred: run the ORIGINAL command line hidden (no console, no taskbar window).
    let res = null;
    let hidden = false;
    try {
      const launch = await buildLaunch(this.dir(), file);
      const existingTask = taskInstalled();
      const repairTask = existingTask && taskNeedsRepair();
      if (repairTask) logger.warn('Zapret: старый способ запуска обнаружен — задача будет обновлена без CMD');
      if (launch.exe && existingTask && !repairTask) {
        try {
          writeTaskScripts(this.dir());
          fs.writeFileSync(path.join(paths.userDataDir(), 'zapret-task.json'),
            JSON.stringify({ exe: launch.exe, args: launch.args, cwd: launch.cwd }), 'utf8');
          logger.info('Zapret: launching via scheduled task (no UAC)');
          const tr = runTask();
          if (tr.ok) {
            res = { ok: true };
            hidden = true;
          } else {
            logger.warn('Zapret: task run failed — falling back to UAC: ' + (tr.error || ''));
          }
        } catch (e) {
          logger.warn('Zapret: task path error — falling back to UAC: ' + (e.message || e));
        }
      }
      if (launch.exe && (!existingTask || repairTask || !stopTaskInstalled())) {
        logger.info(`Zapret: registering or repairing hidden scheduled task for ${path.basename(launch.exe)}`);
        writeTaskScripts(this.dir());
        fs.writeFileSync(path.join(paths.userDataDir(), 'zapret-task.json'), JSON.stringify({ exe: launch.exe, args: launch.args, cwd: launch.cwd }), 'utf8');
        // One-time UAC approval. The task starts winws directly through PowerShell, without a CMD window.
        const taskScript = path.join(this.dir(), 'launch-task.ps1');
        res = await runElevated('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', taskRegisterSnippet(taskScript, { run: true })], { wait: false });
        hidden = res.ok;
      } else if (!launch.exe) {
        logger.warn(`Zapret: cannot parse ${file} (${launch.error}); falling back to .bat`);
      }
    } catch (e) {
      logger.warn(`Zapret: hidden launch failed: ${e.message}; falling back to .bat`);
    }
    if (!res || !res.ok) {
      // Fallback: run a modified .bat without check_updates (prevents browser popups)
      const batDir = path.dirname(bat);
      const batName = path.basename(bat);
      const safeBat = path.join(batDir, '_habzap_' + batName);
      try {
        const batText = fs.readFileSync(bat, 'utf8');
        const cleaned = batText.split(/\r?\n/).filter(l => !/check_updates/i.test(l)).join('\r\n');
        fs.writeFileSync(safeBat, cleaned, 'utf8');
        res = await runBatchElevated(safeBat, { wait: false });
        try { fs.unlinkSync(safeBat); } catch { /* ignore */ }
      } catch (e2) {
        logger.warn(`Zapret: safe-bat creation failed: ${e2.message}`);
        res = await runBatchElevated(bat, { wait: false });
      }
    }
    if (!res.ok) {
      logger.error(`Zapret: launch failed (${res.code}): ${res.error}`);
      if (res.code === 'cancelled') return { ok: false, code: 'UAC_CANCELLED', error: 'Запуск отменён: требуются права администратора (UAC отклонён)' };
      return { ok: false, code: res.code, error: `Не удалось запустить: ${res.error}` };
    }
    this._launchPending = true;
    this._hiddenLaunch = hidden;
    // Hidden direct launch is fast (~3 s); .bat fallback may take longer (update check)
    const attempts = hidden ? 120 : 80;
    for (let i = 0; i < attempts; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const st = await this.isRunning();
      if (st.running) {
        for (const p of st.processes) this.ownedPids.add(p.pid);
        this.activeStrategy = file;
        this.startedAt = Date.now();
        this._notify();
        logger.info(`Zapret: running (strategy ${file})`);
        return { ok: true, strategy: file };
      }
    }
    const tail = this._lastWinwsError();
    logger.error(`Zapret: winws did not appear within 40 s${tail ? ' — ' + tail : ''}`);
    this._launchPending = false;
    this._preLaunchPids.clear();
    return {
      ok: false,
      code: 'PROCESS_NOT_STARTED',
      error: 'Zapret не запустился за 40 секунд. ' + (tail ? `Последняя строка журнала: ${tail}` : 'Возможные причины: антивирус удалил WinDivert или конфликт служб. Проверьте исключения антивируса для папки HABZAP.'),
    };
  }

  /**
   * Stop zapret. By default only processes HABZAP owns (launched itself or living in
   * its zapret folder) are stopped. `force` also stops external zapret instances —
   * the UI must ask for confirmation before using it.
   */
  async stop({ force = false } = {}) {
    logger.info(`Zapret: stopping (force=${force})`);
    const st = await this.isRunning();
    if (!st.running && !(force && st.external)) {
      this.activeStrategy = null;
      this.ownedPids.clear(); this._adoptedPids.clear();
      this._notify();
      return { ok: true, alreadyStopped: true };
    }
    const targets = [...st.processes];
    if (force) targets.push(...st.externalProcesses);
    // Try non-elevated first (works for processes we spawned); fall back to UAC.
    for (const p of targets) {
      await exec_('taskkill.exe', ['/PID', String(p.pid), '/T']);
    }
    await new Promise((r) => setTimeout(r, 700));
    let after = await this.isRunning();
    let stillOwn = after.running;
    const stillExt = force && after.external;
    if (stillOwn && !stillExt && taskInstalled()) {
      // our own elevated processes: the registered stop task kills them without UAC
      const r = runStopTask();
      if (r.ok) {
        for (let i = 0; i < 10; i++) { await new Promise((rr) => setTimeout(rr, 600)); after = await this.isRunning(); stillOwn = after.running; if (!stillOwn) break; }
        logger.info(stillOwn ? 'Zapret: stop task did not finish in time' : 'Zapret: stopped via scheduled stop task');
      } else logger.warn('Zapret: stop task failed — falling back to UAC: ' + (r.error || ''));
    }
    if (stillOwn || stillExt) {
      // elevated attempt: kill by PID only (never by image name)
      const res = await runElevated('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        `Get-Process -Name winws2,winws -ErrorAction SilentlyContinue | Where-Object { @(${targets.map((t) => t.pid).join(',')}) -contains $_.Id } | Stop-Process -Force`,
      ]);
      if (res.code === 'cancelled') {
        return { ok: false, code: 'UAC_CANCELLED', error: 'Остановка отменена: требуются права администратора (UAC отклонён)' };
      }
      await new Promise((r) => setTimeout(r, 700));
      after = await this.isRunning();
      if ((force ? after.running || after.external : after.running)) {
        return { ok: false, error: 'Не удалось остановить процессы zapret' };
      }
    }
    this.activeStrategy = null;
    this.startedAt = null;
    this.ownedPids.clear(); this._adoptedPids.clear();
    this._notify();
    logger.info('Zapret: stopped');
    return { ok: true };
  }

  async restart(strategyFile) {
    const stopRes = await this.stop();
    if (!stopRes.ok && !stopRes.alreadyStopped) return stopRes;
    return this.start(strategyFile || this.activeStrategy || 'general.bat');
  }

  /** Game filter state, read from the original state file utils/game_filter.enabled */
  getGameFilter() {
    const file = path.join(this.dir(), 'utils', 'game_filter.enabled');
    if (!fs.existsSync(file)) return { mode: 'disabled', tcp: null, udp: null };
    const text = fs.readFileSync(file, 'utf8');
    const map = {};
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^([^=]+)=(.*)$/);
      if (m) map[m[1].trim().toLowerCase()] = m[2].trim();
    }
    let mode = 'disabled';
    if ('all' in map) mode = 'all';
    else if ('mode' in map && map['mode']) mode = String(map['mode']).toLowerCase();
    else if ('udp' in map) mode = 'udp';
    else if ('tcp' in map) mode = 'tcp';
    return { mode, tcp: map['tcp'] || null, udp: map['udp'] || null };
  }

  /** Toggle game filter by writing the original state file (service.bat format). */
  setGameFilter(mode) {
    if (!['disabled', 'tcp', 'udp', 'all'].includes(mode)) return { ok: false, error: 'Некорректный режим' };
    const utilsDir = path.join(this.dir(), 'utils');
    const file = path.join(utilsDir, 'game_filter.enabled');
    try {
      if (mode === 'disabled') {
        if (fs.existsSync(file)) fs.unlinkSync(file);
      } else {
        fs.mkdirSync(utilsDir, { recursive: true });
        const content = mode === 'all' ? 'mode=all\r\n' : `${mode}=\r\n`;
        fs.writeFileSync(file, content, 'utf8');
      }
      this._notify();
      logger.info(`Zapret: game filter -> ${mode}`);
      return { ok: true, gameFilter: this.getGameFilter() };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  /** IPSet filter status from ipset-all.txt semantics of the original project. */
    /** Official ipset-service list (the same URL service.bat uses). */
  async _fetchIpsetList() {
    const res = await new Promise((resolve, reject) => {
      const req = require('https').get('https://raw.githubusercontent.com/Flowseal/zapret-discord-youtube/refs/heads/main/.service/ipset-service.txt', { headers: { 'User-Agent': 'HABZAP' }, timeout: 30000 }, (r) => {
        if (r.statusCode !== 200) { r.resume(); reject(new Error('HTTP ' + r.statusCode)); return; }
        const chunks = [];
        r.on('data', (d) => chunks.push(d));
        r.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      });
      req.on('timeout', () => { req.destroy(); reject(new Error('таймаут')); });
      req.on('error', reject);
    });
    if (!res || res.trim().length < 50) throw new Error('пустой ответ');
    return res;
  }

  getIpsetStatus() {
    const file = path.join(this.dir(), 'lists', 'ipset-all.txt');
    if (!fs.existsSync(file)) return 'none';
    const raw = fs.readFileSync(file, 'utf8');
    if (!raw.trim()) return 'any';
    if (raw.includes('203.0.113.113/32')) return 'none';
    return 'loaded';
  }

  /** Swap the ipset list keeping a backup (mirrors service.bat IPSet Filter semantics). */
  async setIpsetStatus(mode) {
    const dir = path.join(this.dir(), 'lists');
    const file = path.join(dir, 'ipset-all.txt');
    const backup = path.join(dir, 'ipset-all.txt.habzap-backup');
    try {
      fs.mkdirSync(dir, { recursive: true });
      // distribution backup is created exactly once and never overwritten by runtime states
      if (!fs.existsSync(backup) && fs.existsSync(file)) {
        const cur = fs.readFileSync(file, 'utf8');
        if (!cur.includes('203.0.113.113/32') && cur.trim().length > 0) fs.copyFileSync(file, backup);
      }
      if (mode === 'any') {
        fs.writeFileSync(file, '', 'utf8');
      } else if (mode === 'none') {
        fs.writeFileSync(file, '203.0.113.113/32\r\n', 'utf8');
      } else if (mode === 'loaded') {
        const hasRealBackup = fs.existsSync(backup) && !fs.readFileSync(backup, 'utf8').includes('203.0.113.113/32') && fs.readFileSync(backup, 'utf8').trim().length > 0;
        if (hasRealBackup) {
          fs.copyFileSync(backup, file);
        } else {
          // fetch the official list (the same source service.bat uses for "Update IPSet List")
          try {
            const list = await this._fetchIpsetList();
            fs.writeFileSync(file, list, 'utf8');
            logger.info('Zapret: ipset list downloaded (' + Math.round(list.length / 1024) + ' KB)');
          } catch (err) {
            return { ok: false, error: 'Не удалось скачать IPSet-список: ' + (err.message || err) + '. Проверьте интернет или выберите none/any.' };
          }
        }
      } else {
        return { ok: false, error: 'Некорректный режим' };
      }
      this._notify();
      logger.info('Zapret: ipset filter -> ' + mode);
      return { ok: true, ipset: this.getIpsetStatus() };
    } catch (e) {
      logger.error('Zapret: ipset set failed — ' + (e.message || e));
      return { ok: false, error: 'Ошибка записи списка: ' + (e.message || e) };
    }
  }
  /** Restore the distribution's original ipset list from the pristine copy kept in
   * resources/zapret-pristine (created at build time). User settings are untouched. */
  restoreDefaults() {
    const backup = path.join(this.dir(), 'lists', 'ipset-all.txt.habzap-backup');
    const gf = path.join(this.dir(), 'utils', 'game_filter.enabled');
    try {
      if (fs.existsSync(gf)) fs.unlinkSync(gf);
      const orig = path.join(paths.resourcesDir(), 'zapret-pristine', 'lists', 'ipset-all.txt');
      const fallbackOrig = path.join(paths.resourcesDir(), 'zapret-original', 'lists', 'ipset-all.txt');
      const src = fs.existsSync(orig) ? orig : fallbackOrig;
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(this.dir(), 'lists', 'ipset-all.txt'));
      if (fs.existsSync(backup)) fs.unlinkSync(backup);
      this._notify();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  /** Last meaningful line from the distribution's own log, if it writes one. */
  _lastWinwsError() {
    try {
      const logsDir = path.join(paths.userDataDir(), '..', 'HABZAP', 'logs');
      const errLog = path.join(logsDir, 'winws-launch-err.log');
      const lines = [];
      for (const f of [errLog, path.join(this.dir(), 'bin', 'winws2.log'), path.join(this.dir(), 'bin', 'winws.log')]) {
        try { if (fs.existsSync(f)) lines.push(...fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).slice(-3)); } catch { /* ignore */ }
      }
      return lines.filter(Boolean).pop() || '';
    } catch { return ''; }
  }

  onStatus(fn) { this.listeners.add(fn); }
  _notify() {
    for (const fn of this.listeners) { try { fn(this.snapshot()); } catch { /* ignore */ } }
  }

  snapshot() {
    return { activeStrategy: this.activeStrategy, startedAt: this.startedAt, ...this._lastSeen };
  }
}

ZapretManager.prototype.diagnose = async function () {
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
    const bats = fs.readdirSync(dir).filter((f) => /^general.*\.bat$/i.test(f));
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

ZapretManager.prototype.networkCheck = async function () {
  const https = require('https');
  const targets = [
    { name: 'Discord', url: 'https://discord.com/api/v10/gateway' },
    { name: 'YouTube', url: 'https://www.youtube.com/generate_204' },
    { name: 'Telegram Web', url: 'https://web.telegram.org/' },
    { name: 'Cloudflare', url: 'https://1.1.1.1/cdn-cgi/trace' },
    { name: 'GitHub API', url: 'https://api.github.com/' },
  ];
  const probe = (t) => new Promise((resolve) => {
    const started = Date.now();
    const req = https.get(t.url, { headers: { 'User-Agent': 'HABZAP-Diag/2.0' }, timeout: 5000 }, (res) => {
      res.resume();
      const ms = Date.now() - started;
      resolve({ name: t.name, url: t.url, ok: res.statusCode >= 200 && res.statusCode < 500, status: res.statusCode, ms });
    });
    req.on('timeout', () => { req.destroy(); resolve({ name: t.name, url: t.url, ok: false, status: 0, ms: Date.now() - started, error: 'Таймаут' }); });
    req.on('error', (err) => { resolve({ name: t.name, url: t.url, ok: false, status: 0, ms: Date.now() - started, error: err.code || err.message }); });
  });
  const results = await Promise.all(targets.map(probe));
  return { ok: results.every((r) => r.ok), checkedAt: Date.now(), results };
};

module.exports = new ZapretManager();
module.exports.ZapretManager = ZapretManager;
module.exports.listWinws = listWinws;
module.exports.WINWS_NAMES = WINWS_NAMES;
module.exports.diagnose = ZapretManager.prototype.diagnose;
