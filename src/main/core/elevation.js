'use strict';
// HABZAP elevation helper. Uses the standard Windows UAC flow (ShellExecute "runas").
// Never bypasses security mechanisms. Created by HABEICM.
//
// Why this shape: PowerShell's -ArgumentList takes a STRING ARRAY of arguments; an
// array literal like ['/c','C:\x.bat'] is correct, but quoting each element with
// extra quotes breaks cmd.exe's own parsing. cmd.exe /c needs the batch path as ONE
// token, so we quote the path ourselves and pass a single argument string.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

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
function runHiddenElevated(program, args, { cwd, after } = {}) {
  return new Promise((resolve) => {
    const arr = (args || []).map((a) => psQuote(String(a)));
    const argList = arr.length ? '@(' + arr.join(',') + ')' : '@()';
    const prelude = after ? after + '; ' : '';
    const startPart = (cwd ? 'Start-Process -FilePath ' + psQuote(program) + ' -ArgumentList ' + argList + ' -WorkingDirectory ' + psQuote(cwd) : 'Start-Process -FilePath ' + psQuote(program) + ' -ArgumentList ' + argList) + ' -WindowStyle Hidden -Verb RunAs';
    const inner = after ? '& { ' + prelude + startPart + ' }' : startPart;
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
      if (/canceled by the user|отменено пользователем|canceled|отказано/i.test(text)) return resolve({ ok: false, code: 'cancelled', error: 'Запрос прав отклонён' });
      resolve({ ok: false, code, error: text.slice(0, 200) || ('код ' + code) });
    });
  });
}

// ---- Scheduled-task launch: create the task inside the FIRST elevated launch,
// then every later start runs via "schtasks /run" with no UAC prompt at all. ----
const TASK_NAME = 'HABZAP Zapret';
const TASK_STOP = 'HABZAP Zapret Stop';

function taskInstalled() {
  try {
    const r = require('child_process').spawnSync('schtasks.exe', ['/Query', '/TN', TASK_NAME], { windowsHide: true });
    return r.status === 0;
  } catch { return false; }
}

function taskNeedsRepair() {
  try {
    const r = require('child_process').spawnSync('schtasks.exe', ['/Query', '/TN', TASK_NAME, '/XML'], { windowsHide: true, encoding: 'utf8' });
    const xml = String(r.stdout || '');
    return r.status === 0 && /<Command>[^<]*(?:launch-task\.cmd|run-once\.cmd)[^<]*<\/Command>/i.test(xml);
  } catch { return false; }
}

function runTask() {
  try {
    const r = require('child_process').spawnSync('schtasks.exe', ['/Run', '/TN', TASK_NAME], { windowsHide: true });
    return { ok: r.status === 0, error: r.status === 0 ? null : 'Не удалось запустить задачу планировщика' };
  } catch (e) { return { ok: false, error: e.message }; }
}

function stopTaskInstalled() {
  try { return require('child_process').spawnSync('schtasks.exe', ['/Query', '/TN', TASK_STOP], { windowsHide: true }).status === 0; } catch { return false; }
}

function runStopTask() {
  try {
    const r = require('child_process').spawnSync('schtasks.exe', ['/Run', '/TN', TASK_STOP], { windowsHide: true });
    return { ok: r.status === 0, error: r.status === 0 ? null : 'Не удалось запустить задачу остановки' };
  } catch (e) { return { ok: false, error: e.message }; }
}

function removeTask() {
  for (const name of [TASK_NAME, TASK_STOP]) {
    try { require('child_process').spawnSync('schtasks.exe', ['/Delete', '/TN', name, '/F'], { windowsHide: true }); } catch { /* ignore */ }
  }
}
/** PS code executed inside the ELEVATED session: registers the task silently (same UAC as the launch itself). */
function taskRegisterSnippet(taskScriptPath, { run = true } = {}) {
  const stopScript = String(taskScriptPath).replace(/launch-task\.ps1$/i, 'stop-task.ps1');
  const arg = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + taskScriptPath + '"';
  const stopArg = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + stopScript + '"';
  return '$ErrorActionPreference = "Stop"; $a = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ' + psQuote(arg) +
    "; Register-ScheduledTask -TaskName '" + TASK_NAME + "' -Action $a -RunLevel Highest -Force | Out-Null" +
    '; $s = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ' + psQuote(stopArg) +
    "; Register-ScheduledTask -TaskName '" + TASK_STOP + "' -Action $s -RunLevel Highest -Force | Out-Null" +
    (run ? "; Start-ScheduledTask -TaskName '" + TASK_NAME + "'" : '') + ';';
}
/** Write the task payload scripts next to the zapret directory. */
function writeTaskScripts(zapretDir, userDataDir) {
  try {
    const logDir = (userDataDir && path.join(userDataDir, 'logs')) || path.join(process.env.APPDATA || '', 'HABZAP', 'logs');
    const esc = (x) => String(x).replace(/\\/g, '\\');
    const ps1 = [
      '$ErrorActionPreference = "SilentlyContinue"',
      'New-Item -ItemType Directory -Force -Path "' + esc(logDir) + '" | Out-Null',
      '$j = Get-Content -Raw (Join-Path $env:APPDATA "HABZAP/zapret-task.json") | ConvertFrom-Json',
      '$arg = ($j.args | ForEach-Object { if ($_ -match " ") { \'"\' + $_ + \'"\' } else { $_ } }) -join " "',
      'Start-Process -FilePath $j.exe -ArgumentList $arg -WorkingDirectory $j.cwd -WindowStyle Hidden -RedirectStandardError (Join-Path "' + esc(logDir) + '" "winws-run.log") -RedirectStandardOutput (Join-Path "' + esc(logDir) + '" "winws-run-out.log")',
    ].join('\r\n');
    const stopPs = [
      '$ErrorActionPreference = "SilentlyContinue"',
      '$bin = (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "bin").ToLower()',
      'Get-CimInstance Win32_Process -Filter "Name=\'winws2.exe\' OR Name=\'winws.exe\'" | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLower().StartsWith($bin) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }',
      '$own = Join-Path $env:APPDATA "HABZAP/zapret-owned.json"',
      "if (Test-Path $own) { try { (Get-Content -Raw $own | ConvertFrom-Json).pids | ForEach-Object { $p = Get-Process -Id $_ -ErrorAction SilentlyContinue; if ($p -and $p.Name -like 'winws*') { Stop-Process -Id $p.Id -Force } } } catch { } }",
    ].join('\r\n');
    fs.writeFileSync(path.join(zapretDir, 'stop-task.ps1'), stopPs, 'utf8');
    fs.writeFileSync(path.join(zapretDir, 'launch-task.ps1'), ps1, 'utf8');
    for (const legacy of ['launch-task.cmd', 'run-once.cmd']) { try { fs.unlinkSync(path.join(zapretDir, legacy)); } catch { /* absent */ } }
    return true;
  } catch { return false; }
}

module.exports = { runElevated, runBatchElevated, runHiddenElevated, argString, psQuote, taskInstalled, taskNeedsRepair, stopTaskInstalled, runTask, runStopTask, removeTask, taskRegisterSnippet, writeTaskScripts, TASK_NAME, TASK_STOP };
