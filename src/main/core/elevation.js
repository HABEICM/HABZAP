'use strict';
// HABZAP elevation helper. Uses the standard Windows UAC flow (ShellExecute "runas").
// Never bypasses security mechanisms. Created by HABEICM.
//
// Why this shape: PowerShell's -ArgumentList takes a STRING ARRAY of arguments; an
// array literal like ['/c','C:\x.bat'] is correct, but quoting each element with
// extra quotes breaks cmd.exe's own parsing. cmd.exe /c needs the batch path as ONE
// token, so we quote the path ourselves and pass a single argument string.
const { spawn } = require('child_process');

function psQuote(s) { return `'${String(s).replace(/'/g, "''")}'`; }

/** Build the argument string cmd/Start-Process receives (space separated, quoted). */
function argString(args) {
  return (args || []).map((a) => {
    const s = String(a);
    return /[\s"^&|<>()]/.test(s) && !/^".*"$/.test(s) ? `"${s}"` : s;
  }).join(' ');
}

/**
 * Launch a process elevated via PowerShell Start-Process -Verb RunAs.
 * Resolves {ok:true} when the UAC dialog was accepted and the process started.
 * User-cancel -> {ok:false, code:'cancelled'}. With wait:true returns exit code.
 */
function runElevated(program, args, { wait = false } = {}) {
  return new Promise((resolve) => {
    const inner = wait
      ? `$p = Start-Process -FilePath ${psQuote(program)} -ArgumentList ${psQuote(argString(args))} -Verb RunAs -Wait -PassThru; exit $p.ExitCode`
      : `Start-Process -FilePath ${psQuote(program)} -ArgumentList ${psQuote(argString(args))} -Verb RunAs`;
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', inner], { windowsHide: true });
    let out = '';
    let err = '';
    ps.stdout.on('data', (d) => { out += d; });
    ps.stderr.on('data', (d) => { err += d; });
    const timer = setTimeout(() => { try { ps.kill(); } catch { /* ignore */ } resolve({ ok: false, code: 'timeout', error: 'UAC-диалог не был подтверждён (таймаут 3 мин)' }); }, 180000);
    ps.on('close', (code) => {
      clearTimeout(timer);
      const text = err + out;
      if (code === 0) return resolve({ ok: true, code: 0, output: out.trim() });
      if (/canceled by the user|отменено пользователем|The operation was canceled|операция отменена/i.test(text)) {
        return resolve({ ok: false, code: 'cancelled', error: 'Запуск отменён: права администратора не предоставлены' });
      }
      resolve({ ok: false, code, error: (err.trim() || out.trim() || `powershell exit ${code}`).slice(0, 500) });
    });
    ps.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, code: -1, error: String(e) }); });
  });
}

/** Run a .bat file elevated (original zapret mechanism). */
function runBatchElevated(batchFile, { wait = false } = {}) {
  return runElevated('cmd.exe', ['/c', batchFile], { wait });
}

/**
 * Launch a program elevated with NO visible window at all (no console, no taskbar
 * entry). Uses PowerShell Start-Process -WindowStyle Hidden + -Verb RunAs.
 * Resolves {ok:true} when UAC was accepted and the process started.
 */
function runHiddenElevated(program, args, { cwd } = {}) {
  return new Promise((resolve) => {
    // Start-Process -ArgumentList joins array elements with spaces and passes them
    // through VERBATIM — so elements must NOT be pre-quoted (quotes would reach the
    // program inside the value). Only elements containing spaces get wrapped, and
    // PowerShell's own parsing of a single-string -ArgumentList is avoided by passing
    // an array literal.
    const arr = (args || []).map((a) => psQuote(String(a)));
    const argList = arr.length ? '@(' + arr.join(',') + ')' : '@()';
    const inner = cwd
      ? `Start-Process -FilePath ${psQuote(program)} -ArgumentList ${argList} -WorkingDirectory ${psQuote(cwd)} -WindowStyle Hidden -Verb RunAs`
      : `Start-Process -FilePath ${psQuote(program)} -ArgumentList ${argList} -WindowStyle Hidden -Verb RunAs`;
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', inner], { windowsHide: true });
    let out = '';
    let err = '';
    ps.stdout.on('data', (d) => { out += d; });
    ps.stderr.on('data', (d) => { err += d; });
    const timer = setTimeout(() => { try { ps.kill(); } catch { /* ignore */ } resolve({ ok: false, code: 'timeout', error: 'UAC-диалог не был подтверждён (таймаут 3 мин)' }); }, 180000);
    ps.on('close', (code) => {
      clearTimeout(timer);
      const text = err + out;
      if (code === 0) return resolve({ ok: true, code: 0 });
      if (/canceled by the user|отменено пользователем|The operation was canceled|операция отменена/i.test(text)) {
        return resolve({ ok: false, code: 'cancelled', error: 'Запуск отменён: права администратора не предоставлены' });
      }
      resolve({ ok: false, code, error: (err.trim() || out.trim() || `powershell exit ${code}`).slice(0, 500) });
    });
    ps.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, code: -1, error: String(e) }); });
  });
}

module.exports = { runElevated, runBatchElevated, runHiddenElevated, argString, psQuote };
