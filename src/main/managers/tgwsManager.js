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

  async start() {
    if (!(await this.isProcessRunning())) {
      const ens = await this.ensureInstalled();
      if (!ens.ok) return { ok: false, error: ens.error || 'TgWsProxy не найден' };
      const useEngine = this.hasEngine();
      const bin = useEngine ? this.enginePath() : this.exePath();
      this.mode = useEngine ? 'engine' : 'tray';
      logger.info(`TG WS Proxy: launching ${useEngine ? 'headless engine' : 'official tray exe'}`);
      try {
        this.child = spawn(bin, [], { detached: true, stdio: 'ignore', windowsHide: true });
        this.child.on('exit', (code) => {
          logger.info(`TG WS Proxy: process exited (code ${code})`);
          this.child = null;
          this.listening = false;
          this._notify();
        });
        this.child.unref();
      } catch (e) {
        return { ok: false, error: `Не удалось запустить: ${e}` };
      }
    }
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (await this.isListening()) {
        this.listening = true;
        this._notify();
        logger.info('TG WS Proxy: listening');
        return { ok: true, mode: this.mode };
      }
    }
    const cfg = this.readConfig() || {};
    const port = cfg.port || 1443;
    const who = await this.diagnosePort(port);
    if (who && !/TgWsProxy/i.test(who.name)) {
      return { ok: false, code: 'PORT_BUSY', error: `Порт ${port} занят процессом «${who.name}» (PID ${who.pid}). Измените порт в настройках TG WS Proxy или закройте это приложение.` };
    }
    const running = await this.isProcessRunning();
    return {
      ok: false,
      code: running ? 'NOT_LISTENING' : 'PROCESS_EXITED',
      error: running ? `Процесс TgWsProxy запущен, но порт ${port} не отвечает. Проверьте журналы.` : `Процесс TgWsProxy завершился, не открыв порт ${port}.`,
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
    return { running: await this.isProcessRunning(), listening: await this.isListening(), mode: this.mode };
  }

  onStatus(fn) { this.listeners.add(fn); }
  _notify() { for (const fn of this.listeners) { try { fn(this.snapshot()); } catch { /* ignore */ } } }
  snapshot() { return { listening: this.listening, hasChild: !!(this.child && this.child.exitCode === null), mode: this.mode }; }
}

module.exports = new TelegramProxyManager();
module.exports.TelegramProxyManager = TelegramProxyManager;
module.exports.EXE_NAME = EXE_NAME;
module.exports.ENGINE_NAME = ENGINE_NAME;
