'use strict';
// HABZAP settings manager. JSON file in userData, atomic writes, deep-merged defaults.
// Created by HABEICM.
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  theme: 'system',            // 'light' | 'dark' | 'system'
  autostart: false,
  autostartMinimized: true,
  startMinimized: false,
  closeToTray: true,
  checkUpdates: true,
  updateIntervalHours: 6,
  autoUpdateConfirm: true,    // ask before applying
  restoreStateOnStart: false,
  autoGameProfile: false,
  disableAnimations: false,
  glassEffect: true,
  notifications: true,
  telemetry: true,            // anonymous install stats (HAB-XXXX id, versions, errors) — no personal data
  adsEnabled: true,
  adManifestUrl: '',          // remote manifest (HTTPS only), empty = built-in fallback banner
  lastStrategy: 'general.bat',
  lastGameProfile: null,
  restoreComponents: { zapret: false, tgproxy: false },
  language: 'ru',
};

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function deepMerge(target, patch) {
  const out = { ...target };
  for (const k of Object.keys(patch || {})) {
    if (isPlainObject(patch[k]) && isPlainObject(out[k])) out[k] = deepMerge(out[k], patch[k]);
    else out[k] = patch[k];
  }
  return out;
}

class SettingsManager {
  constructor() {
    this.file = null;
    this.data = { ...DEFAULTS };
  }

  init(file) {
    this.file = file;
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = deepMerge(DEFAULTS, parsed);
    } catch {
      this.data = { ...DEFAULTS };
    }
    return this.data;
  }

  get(key, fallback) {
    if (key in this.data) return this.data[key];
    return fallback;
  }

  set(patch) {
    this.data = deepMerge(this.data, patch);
    this.save();
    return this.data;
  }

  save() {
    if (!this.file) return;
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  reset() {
    this.data = { ...DEFAULTS };
    this.save();
    return this.data;
  }

  all() {
    return { ...this.data };
  }
}

module.exports = new SettingsManager();
module.exports.SettingsManager = SettingsManager;
module.exports.deepMerge = deepMerge;