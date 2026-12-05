'use strict';
// HABZAP strategy launcher: runs the ORIGINAL strategy WITHOUT visible console windows.
//
// How it works: every original strategy is `general*.bat`, which sets a few env vars via
// service.bat and then executes ONE long `start "…" /min winws.exe <args>` line. HABZAP
// parses that exact command line out of the .bat (the strategy stays 100% original),
// resolves the same env vars, and launches winws.exe directly with CREATE_NO_WINDOW.
// Result: no console window, no taskbar entry, no minimized "zapret: …" window.
// If parsing fails for any reason we fall back to the original .bat (visible, but works).
// Created by HABEICM.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

/** Collapse a multi-line cmd command (ends with ^) into one line, strip `start`/`cd`. */
function extractWinwsCommand(batText) {
  // join caret-continued lines
  const joined = batText.replace(/\r?\n\s*\^\s*/g, ' ').replace(/\^\s*\r?\n/g, ' ');
  const m = joined.match(/^start\s+"[^"]*"\s+\/min\s+"?%BIN%winws2?\.exe"?\s+(.*)$/im);
  if (!m) return null;
  return m[1].trim();
}

/** Tokenise a cmd command line respecting double quotes. */
function tokenize(cmdline) {
  const out = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(cmdline))) out.push(m[1] !== undefined ? m[1] : m[2]);
  return out;
}

/** Read `set "NAME=value"` assignments from service.bat output for a given subcommand.
 * We run service.bat with the subcommands the strategy itself calls and capture env. */
function runServiceForEnv(serviceBat, subcommands) {
  return new Promise((resolve) => {
    // Run exactly what the strategy runs, then `set` to print the resulting environment.
    // A .cmd wrapper avoids cmd.exe quoting rules for /c with embedded quotes.
    const tmp = path.join(require('os').tmpdir(), `habzap-env-${process.pid}-${Date.now()}.cmd`);
    const calls = subcommands.map((s) => `call "${serviceBat}" ${s}`).join(' & ');
    fs.writeFileSync(tmp, `@echo off\r\n${calls} & set\r\n`, 'utf8');
    execFile('cmd.exe', ['/c', tmp], { cwd: path.dirname(serviceBat), windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' }, (err, stdout) => {
      try { fs.unlinkSync(tmp); } catch { /* ignore */ }
      const env = {};
      for (const line of (stdout || '').split(/\r?\n/)) {
        const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
        if (m) env[m[1].toUpperCase()] = m[2];
      }
      resolve(env);
    });
  });
}

/** Substitute %VAR% in a string using env (case-insensitive keys). */
function expand(str, env) {
  return str.replace(/%([A-Za-z_][A-Za-z0-9_]*)%/g, (whole, name) => {
    const v = env[name.toUpperCase()];
    return v === undefined ? whole : v;
  });
}

/**
 * Build { exe, args, cwd } for a strategy without running it.
 * Returns null if the .bat cannot be parsed (caller falls back to the .bat itself).
 */
async function buildLaunch(zapretDir, strategyFile) {
  const batPath = path.join(zapretDir, strategyFile);
  if (!fs.existsSync(batPath)) return { error: 'not found' };
  const text = fs.readFileSync(batPath, 'utf8').replace(/^\uFEFF/, '');
  const cmdline = extractWinwsCommand(text);
  if (!cmdline) return { error: 'parse' };

  // which service.bat subcommands does this strategy call before winws?
  // skip check_updates — it may open a browser and slows down startup
  const subs = [];
  for (const m of text.matchAll(/^\s*call\s+service\.bat\s+(\S+)/gim)) {
    if (/check_updates/i.test(m[1])) continue;
    subs.push(m[1]);
  }

  const env = await runServiceForEnv(path.join(zapretDir, 'service.bat'), subs);
  env.BIN = path.join(zapretDir, 'bin') + path.sep;
  env.LISTS = path.join(zapretDir, 'lists') + path.sep;
  env.LUA = path.join(zapretDir, 'lua') + path.sep;

  const expanded = expand(cmdline, env);
  // drop trailing/stray carets
  const args = tokenize(expanded.replace(/\^/g, '').trim());
  const exeName = /winws2\.exe/i.test(text) ? 'winws2.exe' : 'winws.exe';
  const exe = path.join(zapretDir, 'bin', exeName);
  if (!fs.existsSync(exe)) return { error: 'exe missing' };
  return { exe, args, cwd: path.join(zapretDir, 'bin'), strategy: strategyFile };
}

module.exports = { extractWinwsCommand, tokenize, expand, buildLaunch, runServiceForEnv };
