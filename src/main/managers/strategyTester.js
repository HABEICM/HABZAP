'use strict';
// HABZAP StrategyTester: runs the ORIGINAL utils/test zapret.ps1 from the zapret
// distribution (elevated, real network checks) and parses the REAL result files it
// writes in "utils/test results/". Format (from the original script):
//   general (ALT2).bat : HTTP OK:  12, ERR:   3, UNSUP:   0, Ping OK:   4, Fail:   0
//   general (EXP).bat  : OK:      10, FAIL:   5, UNSUP:   0, BLOCKED:   2
//   Best strategy: general (ALT2).bat
// No results are ever invented. Created by HABEICM.
const fs = require('fs');
const path = require('path');
const paths = require('../core/paths');
const logger = require('../core/logger');
const { runElevated } = require('../core/elevation');

class StrategyTester {
  setDirForTests(dir) { this._dirOverride = dir; }
  dir() { return this._dirOverride || paths.zapretDir(); }

  scriptPath() { return path.join(this.dir(), 'utils', 'test zapret.ps1'); }
  resultsDir() { return path.join(this.dir(), 'utils', 'test results'); }

  isAvailable() { return fs.existsSync(this.scriptPath()); }

  /** Only report files from the zapret results folder may be read by the renderer. */
  isAllowedReport(file) {
    const dir = path.resolve(this.resultsDir()).toLowerCase();
    const f = path.resolve(String(file || '')).toLowerCase();
    return f.startsWith(dir + path.sep) && /^test_results_[^\\/]+\.txt$/i.test(path.basename(f));
  }

  listPastResults() {
    const dir = this.resultsDir();
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((f) => /^test_results_.*\.txt$/i.test(f))
      .map((f) => {
        const full = path.join(dir, f);
        let stat = null;
        try { stat = fs.statSync(full); } catch { /* ignore */ }
        return { file: f, path: full, mtime: stat ? stat.mtimeMs : 0, summary: this.parseResultFile(full) };
      })
      .sort((a, b) => b.mtime - a.mtime);
  }

  /** Parse a test_results_*.txt written by the original script. Honest parsing only. */
  parseResultFile(file) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch { return null; }
    const lines = text.split(/\r?\n/);
    const summary = { file: path.basename(file), best: null, strategies: [] };
    for (const line of lines) {
      const mBest = line.match(/^\s*Best strategy:\s*(.+?)\s*$/i);
      if (mBest) { summary.best = mBest[1]; continue; }
      const m = line.match(/^\s*(.+?\.bat)\s*:\s*(.*)$/i);
      if (!m) continue;
      const rest = m[2];
      const num = (k) => { const r = new RegExp(`\\b${k}\\s*:\\s*(\\d+)`, 'i').exec(rest); return r ? Number(r[1]) : 0; };
      const s = {
        name: m[1].trim(),
        ok: num('OK'),
        fail: num('FAIL') + num('ERR'),
        unsupported: num('UNSUP'),
        blocked: num('BLOCKED'),
        pingOk: num('Ping OK'),
        pingFail: num('Fail') || num('PingFail'),
      };
      if (/\bPing OK\b/i.test(rest) === false) s.pingOk = null, s.pingFail = null;
      s.total = s.ok + s.fail + s.unsupported + s.blocked + (s.pingOk != null ? s.pingOk + (s.pingFail || 0) : 0);
      s.passed = s.total > 0 && s.fail === 0 && s.blocked === 0;
      summary.strategies.push(s);
    }
    summary.passed = summary.strategies.filter((s) => s.passed).length;
    return summary;
  }

  /**
   * Run the original test utility for every strategy (elevated). Long-running:
   * minutes. Emits progress via onProgress; resolves with the parsed latest report.
   */
  async runAllStrategies(onProgress = () => {}) {
    if (!this.isAvailable()) return { ok: false, error: 'Тестовая утилита zapret не найдена' };
    const ps1 = this.scriptPath();
    const cmd = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    logger.info('StrategyTester: launching original test zapret.ps1 (elevated, may take minutes)');
    onProgress({ stage: 'started' });

    const before = new Set(this.listPastResults().map((r) => r.file));
    const res = await runElevated(cmd, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1], { wait: true });
    if (!res.ok) {
      onProgress({ stage: 'error', error: res.error });
      return { ok: false, error: res.error || 'Тест не выполнен', code: res.code };
    }
    onProgress({ stage: 'parsing' });
    await new Promise((r) => setTimeout(r, 2000));
    const results = this.listPastResults().filter((r) => !before.has(r.file));
    const latest = results[0] || this.listPastResults()[0] || null;
    onProgress({ stage: 'done' });
    logger.info(`StrategyTester: done, report: ${latest ? latest.file : 'none'}`);
    return { ok: true, report: latest, best: latest ? this.pickBest(latest.summary) : null };
  }

  /** Pick the best strategy from a real report: the script's own "Best strategy" line
   * if present, otherwise the strategy with most OK and zero FAIL. */
  pickBest(report) {
    if (!report || !report.strategies || !report.strategies.length) return null;
    if (report.best) {
      const s = report.strategies.find((x) => x.name.toLowerCase() === String(report.best).toLowerCase());
      return s ? { name: s.name, ok: s.ok, total: s.total, score: s.ok, source: 'script' } : { name: report.best, source: 'script' };
    }
    let best = null;
    for (const s of report.strategies) {
      const score = s.ok - s.fail * 2 - s.blocked * 2;
      if (!best || score > best.score) best = { name: s.name, ok: s.ok, total: s.total, score, source: 'computed' };
    }
    return best;
  }
}

module.exports = new StrategyTester();
module.exports.StrategyTester = StrategyTester;
