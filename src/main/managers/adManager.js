'use strict';
// HABZAP Ads client (v2): remote ad manifest over HTTPS only, campaign model,
// SHA-256 checked assets, durable local cache (works offline), rotation by
// priority / schedule / order, built-in fallback. No telemetry, no code
// execution from ad content (assets are only rendered as <img>/<video>).
// Created by HABEICM.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const paths = require('../core/paths');
const logger = require('../core/logger');
const net = require('../core/net');

const ALLOWED_FORMATS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'mp4', 'webm'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;   // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;  // 25 MB
const MAX_VIDEO_SECONDS = 30;
const DEFAULT_MANIFEST_URL = 'https://raw.githubusercontent.com/HABEICM/HABZAP/main/ads/manifest.json';
const REFRESH_INTERVAL_MS = 60 * 1000; // every 60 seconds
const TRUSTED_HOSTS = ['github.com', 'raw.githubusercontent.com', 'githubusercontent.com', 'github.io', 'pages.dev', 'habzap.app', 'hhqoebmchqmmjkwbvfsb.supabase.co', 'supabase.co'];

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

function formatOf(name) {
  const m = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(name || '');
  return m ? m[1].toLowerCase() : null;
}

function isHttps(u) { try { return new URL(u).protocol === 'https:'; } catch { return false; } }

/** Validate a v2 campaign manifest (also accepts v1 flat `banners[]`). Returns {ok, errors, campaigns}. */
function validateManifest(m) {
  const errors = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { ok: false, errors: ['manifest должен быть объектом'], campaigns: [] };
  if (typeof m.version !== 'number' || !Number.isFinite(m.version) || m.version < 1) errors.push('version: положительное число');
  const raw = Array.isArray(m.campaigns) ? m.campaigns : Array.isArray(m.banners) ? m.banners : null;
  if (!raw) errors.push('campaigns: массив обязателен');
  const campaigns = [];
  for (const [i, c] of (raw || []).entries()) {
    const tag = `campaigns[${i}]`;
    if (!c || typeof c !== 'object') { errors.push(`${tag}: объект`); continue; }
    const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : null;
    if (!id) errors.push(`${tag}.id: строка`);
    const file = c.file || c.url || c.banner;
    if (!file) errors.push(`${tag}.file: обязателен`);
    else if (!isHttps(file)) errors.push(`${tag}.file: только HTTPS`);
    const fmt = String(c.format || formatOf(file) || '').toLowerCase();
    if (!ALLOWED_FORMATS.includes(fmt)) errors.push(`${tag}.format: запрещённый формат «${fmt}»`);
    if (c.checksum && !/^[a-f0-9]{64}$/i.test(c.checksum)) errors.push(`${tag}.checksum: sha256 hex (64 символа)`);
    if (c.clickUrl !== undefined && c.clickUrl !== null && c.clickUrl !== '' && !isHttps(c.clickUrl)) errors.push(`${tag}.clickUrl: только HTTPS`);
    for (const k of ['startsAt', 'endsAt']) {
      if (c[k] !== undefined && c[k] !== null && Number.isNaN(Date.parse(c[k]))) errors.push(`${tag}.${k}: дата ISO 8601`);
    }
    if (c.priority !== undefined && !Number.isFinite(Number(c.priority))) errors.push(`${tag}.priority: число`);
    if (c.active !== undefined && typeof c.active !== 'boolean') errors.push(`${tag}.active: boolean`);
    campaigns.push({
      id,
      advertiser: String(c.advertiser || c.name || 'Рекламодатель').slice(0, 80),
      headline: c.headline ? String(c.headline).slice(0, 140) : '',
      description: c.description ? String(c.description).slice(0, 240) : '',
      file,
      format: fmt || formatOf(file),
      clickUrl: isHttps(c.clickUrl || '') ? c.clickUrl : null,
      active: c.active !== false,
      priority: Number.isFinite(Number(c.priority)) ? Number(c.priority) : 0,
      order: Number.isFinite(Number(c.order)) ? Number(c.order) : 0,
      startsAt: c.startsAt || null,
      endsAt: c.endsAt || null,
      weight: Number.isFinite(Number(c.weight)) ? Math.max(1, Number(c.weight)) : 1,
      intervalMs: Math.max(5000, Number(c.intervalMs) || 15000),
      checksum: c.checksum ? String(c.checksum).toLowerCase() : null,
    });
  }
  return { ok: errors.length === 0, errors, campaigns };
}

class AdManager {
  constructor() {
    this.state = { manifestVersion: 0, lastFetch: null, lastGoodFetch: null, rotationIndex: 0 };
    this.banners = [];      // active, downloaded campaigns: {…campaign, local, bytes}
    this.current = null;
    this.listeners = new Set();
    this.timer = null;
    this.contacts = { telegram: '@hasimzq', email: '' };
    this.refreshing = null;
    this.rotation = false; // server-controlled (admin panel); default = static banner
    this.lastError = null;
  }

  init(settings) {
    this.settings = settings;
    try { this.state = { ...this.state, ...JSON.parse(fs.readFileSync(paths.adStateFile(), 'utf8')) }; } catch { /* fresh */ }
    this.contacts = { ...this.contacts, ...(settings.get('adContacts') || {}) };
    this._loadCacheIndex();
    // restore the last shown banner from cache so offline start shows real ads, not the fallback
    if (this.banners.length) this.current = this.pickBanner(undefined, { advance: false });
    // ads are server-controlled: always on for users (adsEnabled was removed in 2.0)
    this.startBackground();
  }

  manifestUrl() {
    if (this._manifestOverride) return this._manifestOverride; // test hook only, never set by user settings
    // since 2.0: the manifest comes from the production backend (see core/backend.js)
    return require('../core/backend').rpc('ads_manifest');
  }

  adsDir() { return paths.adsDir(); }
  _indexFile() { return path.join(paths.userDataDir(), 'ad-cache.json'); }

  fallbackBanner() {
    // Keep the built-in SVG in a real user-data path; file:/// cannot reliably read app.asar assets.
    const local = path.join(this.adsDir(), 'habzap-fallback.svg');
    try {
      if (!fs.existsSync(local)) fs.writeFileSync(local, fs.readFileSync(path.join(__dirname, '..', '..', 'renderer', 'assets', 'ads', 'fallback.svg')));
    } catch (e) { logger.warn('Ads fallback copy failed: ' + (e.message || e)); }
    return {
      id: 'fallback', format: 'svg', local,
      clickUrl: null, label: 'Реклама', priority: -1, advertiser: 'HABZAP', intervalMs: 15000, fallback: true,
    };
  }

  /** Restore banners from the previous session's cache index (offline support). */
  _loadCacheIndex() {
    try {
      const idx = JSON.parse(fs.readFileSync(this._indexFile(), 'utf8'));
      const list = (idx.banners || []).filter((b) => b.local && fs.existsSync(b.local));
      if (list.length) {
        this.banners = list;
        this.state.manifestVersion = Math.max(this.state.manifestVersion || 0, idx.manifestVersion || 0);
        logger.info(`Ads: restored ${list.length} cached banners (manifest v${idx.manifestVersion})`);
      }
    } catch { /* no cache */ }
  }

  _saveCacheIndex() {
    try {
      fs.writeFileSync(this._indexFile(), JSON.stringify({ manifestVersion: this.state.manifestVersion, savedAt: new Date().toISOString(), banners: this.banners }), 'utf8');
    } catch (e) { logger.warn(`Ads cache index save failed: ${e.message}`); }
  }

  _garbageCollect(keepLocalPaths) {
    // never wipe the cache when nothing was loaded, and never delete the built-in fallback asset
    const keep = new Set((keepLocalPaths || []).map((p) => path.resolve(p).toLowerCase()));
    if (!keep.size) return;
    keep.add(path.resolve(path.join(this.adsDir(), 'habzap-fallback.svg')).toLowerCase());
    try {
      for (const f of fs.readdirSync(this.adsDir())) {
        const full = path.join(this.adsDir(), f);
        if (!keep.has(path.resolve(full).toLowerCase())) fs.unlinkSync(full);
      }
    } catch { /* ignore */ }
  }
  async refresh() {
    if (this.refreshing) return this.refreshing;
    this.refreshing = this._refresh().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  async _refresh() {
    const url = this.manifestUrl();
    try {
      if (!net.assertTrustedHttps(url, TRUSTED_HOSTS)) throw new Error(`Недоверенный источник манифеста: ${url}`);
      const backend = require('../core/backend');
      const raw = await net.request(url, { timeoutMs: 15000, headers: backend.headers() });
      if (raw.status !== 200) throw new Error(`HTTP ${raw.status}`);
      const manifest = JSON.parse(raw.body.toString('utf8').replace(/^\uFEFF/, ''));
      const v = validateManifest(manifest);
      if (!v.ok) throw new Error(`Некорректный манифест: ${v.errors.join('; ')}`);
      this.lastError = null;
      if (manifest.contacts && typeof manifest.contacts === 'object') {
        const clean = {};
        if (typeof manifest.contacts.telegram === 'string') clean.telegram = manifest.contacts.telegram;
        if (typeof manifest.contacts.email === 'string') clean.email = manifest.contacts.email;
        this.contacts = { ...this.contacts, ...clean };
        this.settings.set({ adContacts: this.contacts });
      }
      this.state.lastFetch = new Date().toISOString();
      // static by default: only re-download when the campaign set actually changed
      const sig = JSON.stringify(v.campaigns.map((c) => [c.id, c.file, c.active, c.priority, c.clickUrl]));
      const wantRotation = manifest.rotation === true;
      if (sig === this.state.manifestSig && this.banners.length) {
        // self-heal: a cached asset can vanish (disk cleanup, old buggy GC) — re-download instead of a broken slot
        const missing = this.banners.some((b) => b.active !== false && (!b.local || !fs.existsSync(b.local)));
        if (!missing) {
          this.state.manifestVersion = manifest.version;
          if (this.rotation !== wantRotation) { this.rotation = wantRotation; this._notify(); }
          this._saveState();
          return { ok: true, updated: false, count: this.banners.length };
        }
        logger.warn('Ads: cached banner file missing — re-downloading');
      }
      if (!v.campaigns.length) {
        // no campaigns on the server → built-in HABZAP banner, nothing else
        this.banners = [];
        this.state.manifestVersion = manifest.version; this.state.manifestSig = sig; this.rotation = false;
        this.current = this.fallbackBanner();
        this._saveState(); this._saveCacheIndex(); this._notify();
        logger.info(`Ads: manifest v${manifest.version}, no campaigns (built-in banner)`);
        return { ok: true, updated: true, count: 0 };
      }
      if (manifest.version <= this.state.manifestVersion && this.banners.length) {
        this._saveState();
        return { ok: true, updated: false, count: this.banners.length };
      }
      // download every active campaign asset; keep old cache if a download fails
      const dir = this.adsDir();
      fs.mkdirSync(dir, { recursive: true });
      const loaded = [];
      for (const c of v.campaigns) {
        if (!c.active) continue;
        try {
          if (!net.assertTrustedHttps(c.file, null)) throw new Error('источник не HTTPS');
          const max = ['mp4', 'webm'].includes(c.format) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
          const r = await net.request(c.file, { timeoutMs: 90000 });
          if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
          if (r.body.length > max) throw new Error(`файл больше ${Math.round(max / 1048576)} МБ`);
          const hash = sha256(r.body);
          if (c.checksum && hash !== c.checksum) throw new Error('контрольная сумма не совпала');
          const fname = `ad-${c.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 40)}-${hash.slice(0, 12)}.${c.format}`;
          fs.writeFileSync(path.join(dir, fname), r.body);
          loaded.push({ ...c, local: path.join(dir, fname), bytes: r.body.length, sha256: hash });
        } catch (e) {
          logger.warn(`Ad campaign «${c.id || '?'}» skipped: ${e.message}`);
        }
      }
      if (!loaded.length && v.campaigns.some((c) => c.active)) {
        // nothing downloaded: keep previous good cache, report failure honestly
        throw new Error('не удалось загрузить ни один баннер');
      }
      const activeCount = v.campaigns.filter((c) => c.active).length;
      if (loaded.length && loaded.length >= activeCount) {
        this.banners = loaded;
        this._garbageCollect(loaded.map((b) => b.local));
      } else if (loaded.length) {
        // partial download: keep still-valid previous files
        this.banners = [...loaded, ...this.banners.filter((b) => !loaded.some((l) => l.id === b.id) && b.local && fs.existsSync(b.local))];
      } else {
        this.banners = [];
      };
      this.state.manifestVersion = manifest.version;
      this.state.lastGoodFetch = new Date().toISOString();
      this.state.manifestSig = sig;
      this.rotation = wantRotation;
      // keep the banner the user is already looking at if it is still active (no jump on refresh)
      const active = this._activeBanners();
      const keep = this.current && active.find((b) => b.id === this.current.id);
      this.state.rotationIndex = keep ? Math.max(0, active.indexOf(keep)) : 0;
      this._saveState();
      this._saveCacheIndex();
      this.current = keep || this.pickBanner(undefined, { advance: false });
      this._notify();
      logger.info(`Ads: manifest v${manifest.version}, ${loaded.length} campaigns`);
      return { ok: true, updated: true, count: loaded.length };
    } catch (e) {
      this.lastError = e.message;
      logger.warn(`Ads refresh failed: ${e.message}`);
      // offline / error: keep last good cache; fall back only if nothing cached
      if (!this.current || !this.current.local || !fs.existsSync(this.current.local)) {
        this.current = this.banners.length ? this.pickBanner() : this.fallbackBanner();
        this._notify();
      }
      return { ok: false, error: e.message, cached: this.banners.length };
    }
  }

  _activeBanners(now = Date.now()) {
    return (this.banners || []).filter((b) => {
      if (b.active === false) return false;
      if (b.startsAt && Date.parse(b.startsAt) > now) return false;
      if (b.endsAt && Date.parse(b.endsAt) < now) return false;
      return true;
    }).sort((a, b) => (b.priority - a.priority) || (a.order - b.order) || String(a.id).localeCompare(String(b.id)));
  }

  /** Choose the next banner. Pure w.r.t. persisted state unless `advance` is set. */
  pickBanner(now = Date.now(), { advance = false } = {}) {
    const list = this._activeBanners(now);
    if (!list.length) return this.fallbackBanner();
    const top = list.filter((b) => b.priority === list[0].priority);
    const idx = this.state.rotationIndex % top.length;
    if (advance) {
      this.state.rotationIndex = (idx + 1) % top.length;
      this._saveState();
    }
    return top[idx];
  }

  next() {
    this.current = this.pickBanner(undefined, { advance: true });
    this._notify();
    return this.current;
  }

  startBackground() {
    if (this.timer) clearInterval(this.timer);
    if (this.timer) this.timer.unref?.();
    if (!this.current) this.current = this.banners.length ? this.pickBanner() : this.fallbackBanner();
    this.refresh();
    this.timer = setInterval(() => { this.refresh(); }, REFRESH_INTERVAL_MS);
    this.timer.unref?.();
  }

  stopBackground() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }

  clearCache() {
    const dir = this.adsDir();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    try { fs.unlinkSync(this._indexFile()); } catch { /* ignore */ }
    this.banners = [];
    this.state.manifestVersion = 0;
    this.state.rotationIndex = 0;
    this.current = this.fallbackBanner();
    this._saveState();
    this._notify();
    return { ok: true };
  }

  setEnabled() {
    // no-op since 2.0: ads are server-controlled and cannot be disabled by the user
    return { ok: true, serverControlled: true };
  }

  status() {
    return {
      enabled: true,
      serverControlled: true,
      manifestVersion: this.state.manifestVersion,
      lastFetch: this.state.lastFetch,
      lastGoodFetch: this.state.lastGoodFetch,
      lastError: this.lastError,
      manifestUrl: this.manifestUrl(),
      cachedBanners: this.banners.length,
      banners: this.banners.map((b) => ({ id: b.id, advertiser: b.advertiser, format: b.format, priority: b.priority, bytes: b.bytes, active: b.active !== false })),
      contacts: this.contacts,
      rotation: this.rotation === true,
    };
  }

  _saveState() {
    try { fs.writeFileSync(paths.adStateFile(), JSON.stringify(this.state), 'utf8'); } catch { /* ignore */ }
  }

  onCurrent(fn) { this.listeners.add(fn); }
  _notify() {
    const payload = this.current ? this._public(this.current) : null;
    for (const fn of this.listeners) { try { fn(payload); } catch { /* ignore */ } }
  }

  /** Renderer-safe descriptor: local file only, never a remote URL. */
  _public(b) {
    const { file, url, checksum, ...rest } = b;
    return rest;
  }

  getCurrent() { return this.current ? this._public(this.current) : null; }
}

module.exports = { AdManager, validateManifest, formatOf, sha256, ALLOWED_FORMATS, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, DEFAULT_MANIFEST_URL, REFRESH_INTERVAL_MS };
