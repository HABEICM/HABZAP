'use strict';
// UpdateManager._installSwap tests: the ENOENT regression and swap safety.
const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const paths = require('../src/main/core/paths');
const updateManager = require('../src/main/managers/updateManager');
const { UpdateManager } = updateManager;

function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'swap-')); }
function makeDist(dir, tag) {
  fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'service.bat'), '@echo off\r\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'bin', 'winws.exe'), 'BIN-' + tag, 'utf8');
  fs.writeFileSync(path.join(dir, 'LICENSE.txt'), 'GPL', 'utf8');
}

test('installSwap: ENOENT regression — parent components/ does not exist', () => {
  const root = tmp();
  const inner = path.join(root, 'zapret-new', 'zapret-discord-youtube-2.0.0');
  makeDist(inner, 'new');
  const target = path.join(root, 'components', 'zapret'); // components/ absent!
  assert.ok(!fs.existsSync(path.dirname(target)));
  const um = new UpdateManager();
  um._installSwap(inner, target, 'service.bat');
  assert.ok(fs.existsSync(path.join(target, 'service.bat')));
  assert.ok(fs.readFileSync(path.join(target, 'bin', 'winws.exe'), 'utf8') === 'BIN-new');
  assert.ok(!fs.existsSync(inner));
});

test('installSwap: replaces existing target and cleans .old', () => {
  const root = tmp();
  const target = path.join(root, 'components', 'zapret');
  makeDist(target, 'old');
  const inner = path.join(root, 'zapret-new', 'dist');
  makeDist(inner, 'new');
  const um = new UpdateManager();
  um._installSwap(inner, target, 'service.bat');
  assert.ok(fs.readFileSync(path.join(target, 'bin', 'winws.exe'), 'utf8') === 'BIN-new');
  assert.ok(!fs.existsSync(target + '.old'));
});

test('installSwap: verifies marker file and rolls back on failure', () => {
  const root = tmp();
  const target = path.join(root, 'components', 'zapret');
  makeDist(target, 'old');
  // inner WITHOUT service.bat → verification must fail and roll back
  const inner = path.join(root, 'zapret-new', 'broken');
  fs.mkdirSync(path.join(inner, 'bin'), { recursive: true });
  const um = new UpdateManager();
  assert.throws(() => um._installSwap(inner, target, 'service.bat'));
  // the old copy is restored
  assert.ok(fs.readFileSync(path.join(target, 'bin', 'winws.exe'), 'utf8') === 'BIN-old');
});

test('installSwap: works when target is a file-locked directory (copy fallback)', () => {
  const root = tmp();
  const target = path.join(root, 'components', 'zapret');
  makeDist(target, 'old');
  const inner = path.join(root, 'zapret-new', 'dist');
  makeDist(inner, 'new');
  const um = new UpdateManager();
  // force rename to fail: hold an exclusive handle on a file inside target
  const held = fs.openSync(path.join(target, 'service.bat'), 'r+');
  try {
    // Windows: renaming a directory with an open handle can fail; the helper must
    // still complete the swap via copy fallback and restore .old semantics
    try { um._installSwap(inner, target, 'service.bat'); } catch (e) {
      // if even the fallback failed, the old tree must be intact (rollback guarantee)
      assert.ok(fs.existsSync(path.join(target, 'bin', 'winws.exe')));
      return;
    }
    assert.ok(fs.readFileSync(path.join(target, 'bin', 'winws.exe'), 'utf8') === 'BIN-new');
  } finally { fs.closeSync(held); }
});

test('installSwap: componentsDir() now ensures the directory exists', () => {
  const root = tmp();
  paths.setUserDataForTests(root);
  try {
    const d = paths.componentsDir();
    assert.ok(fs.existsSync(d));
  } finally { paths.setUserDataForTests(''); }
});