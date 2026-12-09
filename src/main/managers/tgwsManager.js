'use strict';
// HABZAP TelegramProxyManager: runs the tg-ws-proxy engine HEADLESS so the only tray
// icon the user sees is HABZAP's own. Preferred binary: TgWsProxy-engine.exe (the
// original Flowseal proxy/ package, MIT, packaged without its tray GUI; same
// %APPDATA%\TgWsProxy\config.json). Fallback: the official TgWsProxy_windows.exe.
// Created by HABEICM.
const fs = require('fs');
const net = require('net');
const path = require('path');
const { spawn, execFile } = require('child_process');
const paths = require('../core/paths');
const logger = require('../core/logger');

const APPDATA = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
const TGWS_CONFIG = path.join(APPDATA, 'TgWsProxy', 'config.json');
const TGWS_LOG = path.join(APPDATA, 'TgWsProxy', 'proxy.log');
const EXE_NAME = 'TgWsProxy_windows.exe';
const ENGINE_NAME = 'TgWsProxy-engine.exe';

class TelegramProxyManager {
  constructor() {
    this.child = null;
    this.listening = false;
    this.mode = null; // 'engine' | 'tray'
    this.listeners = new Set();
    this._startPromise = null;
  }

  enginePath() { return path.join(paths.tgwsDir(), ENGINE_NAME); }
  exePath() { return paths.tgwsExe(); }
  hasEngine() { return fs.existsSync(this.enginePath()); }
  isInstalled() { return this.hasEngine() || fs.existsSync(this.exePath()); }

  configPath() {
    const portable = path.join(path.dirname(this.exePath()), 'TgWsProxy_data', 'config.json');
    if (fs.existsSync(portable)) return portable;
    return TGWS_CONFIG;
  }

  readConfig() {
    try { return JSON.parse(fs.readFileSync(this.configPath(), 'utf8')); } catch { return null; }
  }

  writeConfig(patch) {
    const file = this.configPath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const cur = this.readConfig() || { host: '127.0.0.1', port: 1443 };
    const next = { ...cur, ...patch };
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmp, file);
    return next;
  }

  async findFreePort(startPort = 1443) {
    const base = Math.max(1025, Math.min(65000, Number(startPort) || 1443));
    for (let p = base; p < base + 40; p++) {
      const free = await new Promise((resolve) => {
        const srv = net.createServer();
        srv.once('error', () => resolve(false));
        srv.once('listening', () => srv.close(() => resolve(true)));
        srv.listen(p, '127.0.0.1');
      });
      if (free) return p;
    }
    return null;
  }

  async setPort(port) {
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1024 || p > 65535) {
      return { ok: false, error: 'Порт должен быть числом от 1024 до 65535' };
    }
    const wasRunning = await this.isListening() || await this.isProcessRunning();
    if (wasRunning) await this.stop();
    const cfg = this.writeConfig({ port: p });
    logger.info(`TG WS Proxy: port changed to ${p}`);
    if (wasRunning) {
      const r = await this.start();
      return { ...r, config: cfg };
    }
    this._notify();
    return { ok: true, config: cfg };
  }

  /** tg://proxy link built exactly like the original (secret prefixed with "dd"). */
  proxyLink(cfg) {
    const c = cfg || this.readConfig() || {};
    return `tg://proxy?server=${c.host || '127.0.0.1'}&port=${c.port || 1443}&secret=dd${c.secret || ''}`;
  }

  async isProcessRunning() {
    if (this.child && this.child.exitCode === null) return true;
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `Get-Process -Name TgWsProxy-engine,TgWsProxy_windows -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }`],
        { windowsHide: true, timeout: 15000 }, (err, stdout) => resolve((stdout || '').trim().length > 0));
    });
  }

  probePort(host, port, timeoutMs = 2500) {
    return new Promise((resolve) => {
      const s = net.connect({ host, port });
      const done = (ok) => { try { s.destroy(); } catch { /* ignore */ } resolve(ok); };
      s.setTimeout(timeoutMs, () => done(false));
      s.once('connect', () => done(true));
      s.once('error', () => done(false));
    });
  }

  async isListening() {
    const cfg = this.readConfig() || {};
    return this.probePort(cfg.host || '127.0.0.1', cfg.port || 1443);
  }

  async diagnosePort(port) {
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `Get-NetTCPConnection -LocalPort ${Number(port)} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess`],
        { windowsHide: true, timeout: 15000 }, (err, out) => {
        const pid = Number((out || '').trim());
        if (!pid) return resolve(null);
        execFile('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { windowsHide: true }, (e2, o2) => {
          const m = (o2 || '').match(/^"([^"]+)"/);
          resolve({ pid, name: m ? m[1] : 'неизвестный процесс' });
        });
      });
    });
  }

  async ensureInstalled() {
    if (this.isInstalled()) return { ok: true };
    const updater = require('./updateManager');
    try {
      const info = await updater.checkSource('tgws');
      if (!info || info.error) return { ok: false, error: info ? info.error : 'GitHub недоступен' };
      const res = await updater.updateTgws({ ...info, latest: info.latest }, () => {});
      return res.ok ? { ok: true } : { ok: false, error: res.error };
    } catch (e) {
      return { ok: false, error: `Не удалось скачать TgWsProxy: ${e.message}` };
    }
  }

  _parseLogError() {
    const tail = this.logTail(40);
    if (!tail) return null;
    if (/10048|address already in use/i.test(tail)) return { code: 'PORT_BUSY', text: 'WinError 10048: порт уже занят другим приложением' };
    if (/10013|permission denied/i.test(tail)) return { code: 'PORT_FORBIDDEN', text: 'WinError 10013: порт заблокирован системой или брандмауэром' };
    const lines = tail.split(/\r?\n/).filter((l) => /error|exception|traceback|winerror/i.test(l));
    return lines.length ? { code: 'LOG_ERROR', text: lines[lines.length - 1].slice(0, 180) } : null;
  }

  async start() {
    if (this._startPromise) return this._startPromise;
    this._startPromise = this._doStart().finally(() => { this._startPromise = null; });
    return this._startPromise;
  }

  async _doStart() {
    const cfg = this.readConfig() || {};
    const host = cfg.host || '127.0.0.1';
    const port = Number(cfg.port) || 1443;

    // 1) Already listening? Adopt cleanly if it's TgWsProxy or report port conflict if foreign.
    if (await this.isListening()) {
      const who = await this.diagnosePort(port);
      if (!who || /TgWsProxy/i.test(who.name) || (await this.isProcessRunning())) {
        this.listening = true;
        this.mode = this.mode || (this.hasEngine() ? 'engine' : 'tray');
        this._notify();
        logger.info(`TG WS Proxy: already listening on ${host}:${port} (adopted)`);
        return { ok: true, mode: this.mode, adopted: true };
      }
      const suggestedPort = await this.findFreePort(port + 1);
      return {
        ok: false,
        code: 'PORT_BUSY',
        port,
        conflict: who,
        suggestedPort,
        error: `Порт ${host}:${port} занят процессом «${who.name}» (PID ${who.pid}).${suggestedPort ? ` Можно переключить прокси на свободный порт ${suggestedPort}.` : ''}`,
      };
    }

    // 2) Pre-check configured port AND 1080 (common SOCKS5 conflict) before spawning.
    for (const checkPort of [...new Set([port, 1080])]) {
      const busy = await this.diagnosePort(checkPort);
      if (busy && !/TgWsProxy/i.test(busy.name) && checkPort === port) {
        const suggestedPort = await this.findFreePort(port + 1);
        return {
          ok: false,
          code: 'PORT_BUSY',
          port,
          conflict: busy,
          suggestedPort,
          error: `Порт ${host}:${port} занят процессом «${busy.name}» (PID ${busy.pid}).${suggestedPort ? ` Свободный порт: ${suggestedPort}.` : ''}`,
        };
      }
    }

    // 3) If a stale TgWsProxy process is hanging without listening, clean it up first.
    if (await this.isProcessRunning()) {
      logger.warn('TG WS Proxy: found stale non-listening process, restarting cleanly');
      await this.stop();
    }

    const ens = await this.ensureInstalled();
    if (!ens.ok) return { ok: false, error: ens.error || 'TgWsProxy не найден' };
    const useEngine = this.hasEngine();
    const bin = useEngine ? this.enginePath() : this.exePath();
    this.mode = useEngine ? 'engine' : 'tray';
    logger.info(`TG WS Proxy: launching ${useEngine ? 'headless engine' : 'official tray exe'} on ${host}:${port}`);

    let exitedEarly = false;
    let spawnErr = null;
    try {
      this.child = spawn(bin, [], { detached: true, stdio: 'ignore', windowsHide: true });
      this.child.on('error', (e) => {
        spawnErr = e;
        exitedEarly = true;
        logger.error(`TG WS Proxy: spawn error: ${e.message}`);
      });
      this.child.on('exit', (code) => {
        logger.info(`TG WS Proxy: process exited (code ${code})`);
        exitedEarly = true;
        this.child = null;
        this.listening = false;
        this._notify();
      });
      this.child.unref();
    } catch (e) {
      return { ok: false, error: `Не удалось запустить: ${e.message || e}` };
    }

    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 400));
      if (await this.isListening()) {
        this.listening = true;
        this._notify();
        logger.info('TG WS Proxy: listening');
        return { ok: true, mode: this.mode };
      }
      if (exitedEarly) break;
    }

    if (spawnErr) {
      return { ok: false, code: 'SPAWN_ERROR', error: `Ошибка запуска TgWsProxy: ${spawnErr.message}` };
    }

    const who = await this.diagnosePort(port);
    if (who && !/TgWsProxy/i.test(who.name)) {
      const suggestedPort = await this.findFreePort(port + 1);
      return {
        ok: false,
        code: 'PORT_BUSY',
        port,
        conflict: who,
        suggestedPort,
        error: `Порт ${host}:${port} занят процессом «${who.name}» (PID ${who.pid}).${suggestedPort ? ` Свободный порт: ${suggestedPort}.` : ''}`,
      };
    }

    const logErr = this._parseLogError();
    if (logErr && logErr.code === 'PORT_BUSY') {
      const suggestedPort = await this.findFreePort(port + 1);
      return {
        ok: false,
        code: 'PORT_BUSY',
        port,
        suggestedPort,
        error: `${logErr.text}.${suggestedPort ? ` Переключите прокси на свободный порт ${suggestedPort}.` : ''}`,
      };
    }

    const running = await this.isProcessRunning();
    return {
      ok: false,
      code: running ? 'NOT_LISTENING' : 'PROCESS_EXITED',
      error: logErr ? logErr.text : (running ? `Процесс TgWsProxy запущен, но порт ${port} не отвечает. Проверьте журналы.` : `Процесс TgWsProxy завершился, не открыв порт ${port}.`),
    };
  }

  async stop() {
    logger.info('TG WS Proxy: stopping');
    if (this.child && this.child.exitCode === null) { try { this.child.kill(); } catch { /* ignore */ } }
    await new Promise((r) => setTimeout(r, 600));
    await new Promise((resolve) => execFile('taskkill', ['/IM', ENGINE_NAME], { windowsHide: true }, () => resolve()));
    await new Promise((resolve) => execFile('taskkill', ['/IM', EXE_NAME], { windowsHide: true }, () => resolve()));
    await new Promise((r) => setTimeout(r, 600));
    if (await this.isProcessRunning()) {
      await new Promise((resolve) => execFile('taskkill', ['/F', '/IM', ENGINE_NAME], { windowsHide: true }, () => resolve()));
      await new Promise((resolve) => execFile('taskkill', ['/F', '/IM', EXE_NAME], { windowsHide: true }, () => resolve()));
      await new Promise((r) => setTimeout(r, 500));
    }
    this.child = null;
    this.listening = false;
    this._notify();
    return (await this.isProcessRunning()) ? { ok: false, error: 'Процесс TgWsProxy не завершился' } : { ok: true };
  }

  async restart() { await this.stop(); return this.start(); }

  logTail(n = 120) {
    try { return fs.readFileSync(TGWS_LOG, 'utf8').split(/\r?\n/).slice(-n).join('\n'); } catch { return ''; }
  }

  async checkAvailability() {
    const [running, listening] = await Promise.all([this.isProcessRunning(), this.isListening()]);
    this.listening = listening;
    if (listening && !this.mode) this.mode = this.hasEngine() ? 'engine' : 'tray';
    return { running, listening, mode: this.mode };
  }

  onStatus(fn) { this.listeners.add(fn); }
  _notify() { for (const fn of this.listeners) { try { fn(this.snapshot()); } catch { /* ignore */ } } }
  snapshot() { return { listening: this.listening, hasChild: !!(this.child && this.child.exitCode === null), mode: this.mode }; }
}

module.exports = new TelegramProxyManager();
module.exports.TelegramProxyManager = TelegramProxyManager;
module.exports.EXE_NAME = EXE_NAME;
module.exports.ENGINE_NAME = ENGINE_NAME;
