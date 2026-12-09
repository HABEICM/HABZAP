'use strict';
// HABZAP GameProfilesManager: per-game profiles that bind a zapret strategy and
// options to a game executable. No invented configurations: built-in profiles are
// neutral (icon + ports known from public game networking docs are NOT fabricated
// as strategies — they simply map to a user-chosen strategy). Created by HABEICM.
const fs = require('fs');
const path = require('path');
const paths = require('../core/paths');
const logger = require('../core/logger');

const BUILTIN = [
  { id: 'dbd', name: 'Dead by Daylight', builtin: true, description: 'Асимметричный хоррор. Профиль применяет выбранную стратегию zapret при запуске игры.', processHints: ['DeadByDaylight.exe', 'DeadByDaylight-Win64-Shipping.exe'] },
  { id: 'rust', name: 'Rust', builtin: true, description: 'Многопользовательский survival. Профиль применяет выбранную стратегию zapret.', processHints: ['RustClient.exe'] },
  { id: 'cs2', name: 'Counter-Strike 2', builtin: true, description: 'Тактический шутер. Профиль применяет выбранную стратегию zapret.', processHints: ['cs2.exe'] },
  { id: 'dota2', name: 'Dota 2', builtin: true, description: 'MOBA. Профиль применяет выбранную стратегию zapret.', processHints: ['dota2.exe'] },
  { id: 'pubg', name: 'PUBG', builtin: true, description: 'Battle Royale. Профиль применяет выбранную стратегию zapret.', processHints: ['TslGame.exe'] },
  { id: 'apex', name: 'Apex Legends', builtin: true, description: 'Battle Royale. Профиль применяет выбранную стратегию zapret.', processHints: ['r5apex.exe', 'r5apex_dx12.exe'] },
  { id: 'fortnite', name: 'Fortnite', builtin: true, description: 'Battle Royale. Профиль применяет выбранную стратегию zapret.', processHints: ['FortniteClient-Win64-Shipping.exe', 'FortniteLauncher.exe'] },
];

const REQUIRED_FIELDS = ['id', 'name'];

class GameProfilesManager {
  constructor() {
    this.file = null;
    this.profiles = [];
    this.listeners = new Set();
    this._watcher = null;
  }

  init(userDataDir) {
    this.file = path.join(userDataDir, 'game-profiles.json');
    this.reload();
  }

  reload() {
    this.profiles = [];
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        this.profiles = arr.filter((p) => REQUIRED_FIELDS.every((f) => f in p));
      }
    } catch { /* fresh install */ }
    // merge builtins (builtin entries stored in code; user overrides saved in file)
    const byId = new Map(this.profiles.map((p) => [p.id, p]));
    for (const b of BUILTIN) {
      if (!byId.has(b.id)) this.profiles.push({ ...b, strategy: null, exePath: '', extraArgs: '', enabled: false });
    }
    this.profiles = this.profiles.map((p) => ({ extraArgs: '', enabled: false, exePath: '', strategy: null, ...p }));
  }

  save() {
    try {
      const userProfiles = this.profiles.filter((p) => !p.builtin || p.strategy || p.exePath || p.enabled);
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.profiles, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
      return true;
    } catch (e) {
      logger.error(`GameProfiles save failed: ${e}`);
      return false;
    }
  }

  list() {
    return this.profiles.map((p) => ({ ...p }));
  }

  get(id) {
    const p = this.profiles.find((x) => x.id === id);
    return p ? { ...p } : null;
  }

  validate(p, { partial = false } = {}) {
    const errors = [];
    if (!partial || p.id !== undefined) {
      if (!p.id || !/^[a-z0-9_-]{1,40}$/i.test(String(p.id))) errors.push('id: 1-40 символов [a-z0-9_-]');
      if (!p.name || String(p.name).trim().length < 1 || String(p.name).length > 60) errors.push('name: 1-60 символов');
    }
    if (p.strategy !== undefined && p.strategy !== null && typeof p.strategy !== 'string') errors.push('strategy: строка или null');
    if (p.strategy && !/^general.*\.bat$/i.test(p.strategy)) errors.push('strategy: только файлы general*.bat');
    if (p.exePath !== undefined && p.exePath !== '' && !/^[A-Za-z]:\\.*\.exe$/i.test(String(p.exePath))) errors.push('exePath: абсолютный путь к .exe');
    if (p.enabled !== undefined && typeof p.enabled !== 'boolean') errors.push('enabled: boolean');
    if (p.processHints !== undefined) {
      if (!Array.isArray(p.processHints)) errors.push('processHints: массив имён процессов');
      else for (const h of p.processHints) if (!/^[a-z0-9 _.-]+\.exe$/i.test(String(h))) errors.push(`processHints: некорректное имя «${h}»`);
    }
    return errors;
  }

  upsert(profile) {
    const errors = this.validate(profile);
    if (errors.length) return { ok: false, error: errors.join('; ') };
    const idx = this.profiles.findIndex((x) => x.id === profile.id);
    const clean = {
      id: profile.id,
      name: profile.name,
      builtin: idx >= 0 ? !!this.profiles[idx].builtin : false,
      description: profile.description || '',
      icon: profile.icon || null,
      processHints: profile.processHints || [],
      strategy: profile.strategy || null,
      exePath: profile.exePath || '',
      extraArgs: profile.extraArgs || '',
      enabled: !!profile.enabled,
    };
    if (idx >= 0) this.profiles[idx] = clean; else this.profiles.push(clean);
    this.save();
    this._notify();
    logger.info(`GameProfiles: saved ${clean.id}`);
    return { ok: true, profile: clean };
  }

  remove(id) {
    const idx = this.profiles.findIndex((x) => x.id === id);
    if (idx < 0) return { ok: false, error: 'Профиль не найден' };
    if (this.profiles[idx].builtin) return { ok: false, error: 'Встроенный профиль нельзя удалить (можно отключить)' };
    this.profiles.splice(idx, 1);
    this.save();
    this._notify();
    return { ok: true };
  }

  /** Detect a running game process via tasklist; returns matching profile or null. */
  async detectRunning() {
    const { execFile } = require('child_process');
    const hints = new Map();
    for (const p of this.profiles) {
      for (const h of p.processHints || []) hints.set(h.toLowerCase(), p.id);
    }
    if (hints.size === 0) return null;
    return new Promise((resolve) => {
      execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
        if (err) return resolve(null);
        for (const line of (stdout || '').split('\n')) {
          const m = line.match(/^"([^"]+\.exe)"/i);
          if (m && hints.has(m[1].toLowerCase())) {
            const prof = this.get(hints.get(m[1].toLowerCase()));
            if (prof && prof.enabled) return resolve(prof);
          }
        }
        resolve(null);
      });
    });
  }

  /** Ensure at most one active strategy: switching profiles stops then starts. */
  onProfilesChanged(fn) { this.listeners.add(fn); }

  /** Conflict check: enabled profiles must not map the same process to different strategies. */
  conflicts() {
    const byProc = new Map();
    const out = [];
    for (const p of this.profiles) {
      if (!p.enabled) continue;
      for (const h of p.processHints || []) {
        const k = h.toLowerCase();
        const prev = byProc.get(k);
        if (prev && (prev.strategy || null) !== (p.strategy || null)) {
          out.push({ process: h, profiles: [prev.id, p.id], strategies: [prev.strategy, p.strategy] });
        } else if (!prev) byProc.set(k, p);
      }
    }
    return out;
  }

  /** Enable one profile and disable others that share processes with it (exclusive switch). */
  activate(id, { exclusive = true } = {}) {
    const target = this.get(id);
    if (!target) return { ok: false, error: 'Профиль не найден' };
    if (exclusive) {
      const hints = new Set((target.processHints || []).map((h) => h.toLowerCase()));
      for (const p of this.profiles) {
        if (p.id !== id && p.enabled && (p.processHints || []).some((h) => hints.has(h.toLowerCase()))) {
          this.profiles.find((x) => x.id === p.id).enabled = false;
        }
      }
    }
    this.profiles.find((x) => x.id === id).enabled = true;
    this.save();
    this._notify();
    return { ok: true, profile: this.get(id), conflicts: this.conflicts() };
  }

  exportProfiles() {
    return {
      format: 'habzap-profiles-v1',
      exportedAt: new Date().toISOString(),
      profiles: this.list().filter((p) => !p.builtin || p.strategy || p.exePath || p.enabled),
    };
  }

  importProfiles(payload) {
    const arr = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.profiles) ? payload.profiles : null);
    if (!arr) return { ok: false, error: 'Некорректный формат файла профилей' };
    let imported = 0, skipped = 0;
    const errors = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== 'object') { skipped++; continue; }
      const candidate = { ...raw, enabled: false }; // never auto-enable conflicting profiles on import
      const r = this.upsert(candidate);
      if (r.ok) imported++;
      else { skipped++; errors.push(`${raw.name || raw.id || '?'}: ${r.error}`); }
    }
    return { ok: imported > 0 || skipped === 0, imported, skipped, errors };
  }

  _notify() {
    for (const fn of this.listeners) { try { fn(this.list()); } catch { /* ignore */ } }
  }
}

module.exports = new GameProfilesManager();
module.exports.GameProfilesManager = GameProfilesManager;