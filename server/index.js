// HABZAP Backend Server. Created by HABEICM.
// Node.js + Express + SQLite. Admin auth (scrypt), ads, telemetry, logs, stats.
'use strict';

const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');

const PORT = process.env.PORT || 8788;
const DATA_DIR = process.env.HABZAP_DATA || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(path.join(DATA_DIR, 'banners'), { recursive: true });

const db = new Database(path.join(DATA_DIR, 'habzap.db'));
db.pragma('journal_mode = WAL');

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  pass_salt TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  admin_id INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  last_seen TEXT DEFAULT (datetime('now')),
  expires_at TEXT
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  advertiser TEXT NOT NULL,
  headline TEXT DEFAULT '',
  description TEXT DEFAULT '',
  click_url TEXT DEFAULT '',
  banner_path TEXT DEFAULT '',
  format TEXT DEFAULT 'png',
  placement TEXT DEFAULT 'home_bottom',
  priority INTEGER DEFAULT 10,
  starts_at TEXT,
  ends_at TEXT,
  active INTEGER DEFAULT 1,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS installs (
  install_id TEXT PRIMARY KEY,
  app_version TEXT,
  zapret_version TEXT,
  tgws_version TEXT,
  os_version TEXT,
  first_seen TEXT DEFAULT (datetime('now')),
  last_seen TEXT DEFAULT (datetime('now')),
  launches INTEGER DEFAULT 0,
  telemetry_enabled INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  install_id TEXT,
  ts TEXT DEFAULT (datetime('now')),
  type TEXT NOT NULL,
  component TEXT DEFAULT '',
  level TEXT DEFAULT 'info',
  message TEXT DEFAULT '',
  app_version TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS impressions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER,
  install_id TEXT,
  ts TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
CREATE INDEX IF NOT EXISTS idx_events_install ON events(install_id);
CREATE INDEX IF NOT EXISTS idx_installs_last ON installs(last_seen);
CREATE INDEX IF NOT EXISTS idx_imp_camp ON impressions(campaign_id);
`);

// ---------- Admin bootstrap ----------
const ADMIN_USER = 'HABEICM';
function ensureAdmin() {
  const row = db.prepare('SELECT id FROM admins WHERE username=?').get(ADMIN_USER);
  if (row) return;
  // password: from env HABZAP_ADMIN_PASSWORD, else generated and written once to a file
  let pass = process.env.HABZAP_ADMIN_PASSWORD;
  let generated = false;
  if (!pass) {
    pass = crypto.randomBytes(24).toString('base64url'); // 32 chars
    generated = true;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pass, salt, 64).toString('hex');
  db.prepare('INSERT INTO admins (username, pass_hash, pass_salt) VALUES (?,?,?)').run(ADMIN_USER, hash, salt);
  if (generated) {
    const credFile = path.join(DATA_DIR, 'ADMIN_CREDENTIALS.txt');
    fs.writeFileSync(credFile,
      `HABZAP Admin — первоначальный пароль (покажите один раз, затем удалите файл)\r\n` +
      `Логин: ${ADMIN_USER}\r\nПароль: ${pass}\r\nСоздано: ${new Date().toISOString()}\r\n`);
    console.log(`[admin] Пароль сохранён в ${credFile} — покажите владельцу ОДИН раз`);
  }
}
ensureAdmin();

function verifyPassword(pass, row) {
  const hash = crypto.scryptSync(pass, row.pass_salt, 64);
  const stored = Buffer.from(row.pass_hash, 'hex');
  return hash.length === stored.length && crypto.timingSafeEqual(hash, stored);
}

// ---------- App ----------
const app = express();
app.use(express.json({ limit: '2mb' }));
app.set('trust proxy', 1);

// security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.path.startsWith('/api/admin')) res.setHeader('Cache-Control', 'no-store');
  next();
});

// rate limits
const apiLimiter = rateLimit({ windowMs: 60_000, max: 120, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, standardHeaders: true, legacyHeaders: false });
app.use('/api/', apiLimiter);

// ---------- admin panel ----------
app.get('/admin.html', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// ---------- public site (static) ----------
const PUBLIC_DIR = path.join(__dirname, 'public');
app.use(express.static(PUBLIC_DIR, { maxAge: '1h', extensions: ['html'] }));

// ---------- auth helpers ----------
const SESSION_TTL_MS = 12 * 3600 * 1000; // 12h idle expiry

function createSession(adminId) {
  const id = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('INSERT INTO sessions (id, admin_id, expires_at) VALUES (?,?,?)').run(id, adminId, expires);
  return id;
}

function sessionMiddleware(req, res, next) {
  const sid = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith('habzap_sess='));
  if (!sid) return next();
  const id = sid.split('=')[1];
  const row = db.prepare('SELECT * FROM sessions WHERE id=?').get(id);
  if (!row) return next();
  if (new Date(row.expires_at) < new Date()) {
    db.prepare('DELETE FROM sessions WHERE id=?').run(id);
    return next();
  }
  db.prepare("UPDATE sessions SET last_seen=datetime('now'), expires_at=? WHERE id=?")
    .run(new Date(Date.now() + SESSION_TTL_MS).toISOString(), id);
  req.adminId = row.admin_id;
  req.sessionId = id;
  next();
}
app.use(sessionMiddleware);

function requireAdmin(req, res, next) {
  if (!req.adminId) return res.status(401).json({ error: 'Требуется авторизация' });
  next();
}

function setSessionCookie(res, sid) {
  res.setHeader('Set-Cookie',
    `habzap_sess=${sid}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; SameSite=Lax${process.env.HABZAP_HTTPS ? '; Secure' : ''}`);
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'habzap_sess=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax');
}

// ---------- AUTH API ----------
app.post('/api/admin/login', authLimiter, (req, res) => {
  const { username, password } = req.body || {};
  if (username !== ADMIN_USER) return res.status(401).json({ error: 'Неверный логин или пароль' });
  const row = db.prepare('SELECT * FROM admins WHERE username=?').get(ADMIN_USER);
  if (!row || !verifyPassword(String(password || ''), row)) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }
  const sid = createSession(row.id);
  setSessionCookie(res, sid);
  res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  if (req.sessionId) db.prepare('DELETE FROM sessions WHERE id=?').run(req.sessionId);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ ok: true, username: ADMIN_USER });
});

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const { current, next } = req.body || {};
  const row = db.prepare('SELECT * FROM admins WHERE username=?').get(ADMIN_USER);
  if (!verifyPassword(String(current || ''), row)) return res.status(401).json({ error: 'Текущий пароль неверен' });
  if (typeof next !== 'string' || next.length < 12) return res.status(400).json({ error: 'Новый пароль: минимум 12 символов' });
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(next, salt, 64).toString('hex');
  db.prepare('UPDATE admins SET pass_hash=?, pass_salt=? WHERE username=?').run(hash, salt, ADMIN_USER);
  // invalidate all sessions
  db.prepare('DELETE FROM sessions').run();
  clearSessionCookie(res);
  res.json({ ok: true });
});

// ---------- PUBLIC API (desktop app) ----------
function isValidInstallId(id) {
  return typeof id === 'string' && /^[a-f0-9-]{8,64}$/i.test(id);
}

app.post('/api/client/hello', (req, res) => {
  const { installId, appVersion, zapretVersion, tgwsVersion, osVersion, telemetryEnabled } = req.body || {};
  if (!isValidInstallId(installId)) return res.status(400).json({ error: 'installId' });
  db.prepare(`
    INSERT INTO installs (install_id, app_version, zapret_version, tgws_version, os_version, launches, telemetry_enabled)
    VALUES (?,?,?,?,?,1,?)
    ON CONFLICT(install_id) DO UPDATE SET
      app_version=excluded.app_version, zapret_version=excluded.zapret_version,
      tgws_version=excluded.tgws_version, os_version=excluded.os_version,
      last_seen=datetime('now'), launches=launches+1, telemetry_enabled=excluded.telemetry_enabled
  `).run(String(installId), String(appVersion || ''), String(zapretVersion || ''), String(tgwsVersion || ''), String(osVersion || ''), telemetryEnabled === false ? 0 : 1);
  res.json({ ok: true });
});

app.post('/api/client/event', (req, res) => {
  const { installId, type, component, level, message, appVersion } = req.body || {};
  if (!isValidInstallId(installId)) return res.status(400).json({ error: 'installId' });
  if (typeof type !== 'string' || !/^[a-z_.]{2,48}$/i.test(type)) return res.status(400).json({ error: 'type' });
  const inst = db.prepare('SELECT telemetry_enabled FROM installs WHERE install_id=?').get(String(installId));
  if (!inst || !inst.telemetry_enabled) return res.json({ ok: true, skipped: true });
  db.prepare('INSERT INTO events (install_id, type, component, level, message, app_version) VALUES (?,?,?,?,?,?)')
    .run(String(installId), String(type).slice(0, 48), String(component || '').slice(0, 32),
      ['info', 'warn', 'error'].includes(level) ? level : 'info',
      String(message || '').slice(0, 400), String(appVersion || '').slice(0, 24));
  res.json({ ok: true });
});

app.post('/api/client/impression', (req, res) => {
  const { campaignId, installId } = req.body || {};
  const camp = db.prepare('SELECT id FROM campaigns WHERE id=?').get(Number(campaignId));
  if (!camp || !isValidInstallId(installId)) return res.status(400).json({ error: 'bad request' });
  // dedupe: 1 impression per install per campaign per hour
  const recent = db.prepare("SELECT id FROM impressions WHERE campaign_id=? AND install_id=? AND ts > datetime('now','-1 hour')").get(camp.id, String(installId));
  if (recent) return res.json({ ok: true, dedup: true });
  db.prepare('INSERT INTO impressions (campaign_id, install_id) VALUES (?,?)').run(camp.id, String(installId));
  db.prepare('UPDATE campaigns SET impressions = impressions + 1 WHERE id=?').run(camp.id);
  res.json({ ok: true });
});

app.post('/api/client/click/:id', (req, res) => {
  const camp = db.prepare('SELECT id, click_url FROM campaigns WHERE id=?').get(Number(req.params.id));
  if (!camp) return res.status(404).json({ error: 'campaign' });
  db.prepare('UPDATE campaigns SET clicks = clicks + 1 WHERE id=?').run(camp.id);
  res.json({ ok: true, url: camp.click_url || null });
});

// ad decision: active campaign for placement by priority
app.get('/api/ads/decision', (req, res) => {
  const placement = String(req.query.placement || 'home_bottom');
  const now = new Date().toISOString();
  const row = db.prepare(`
    SELECT id, name, advertiser, headline, description, click_url, banner_path, format
    FROM campaigns
    WHERE active=1 AND placement=? AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>=?)
    ORDER BY priority DESC, RANDOM()
    LIMIT 1
  `).get(placement, now, now);
  if (!row) return res.json({ decision: null });
  res.json({ decision: { ...row, impressionUrl: `/api/client/impression`, clickUrl: `/api/client/click/${row.id}` } });
});

// ---------- ADMIN API ----------
app.get('/api/admin/stats/overview', requireAdmin, (req, res) => {
  const now = new Date();
  const days = (n) => new Date(now - n * 86400_000).toISOString();
  const get = (sql, ...args) => db.prepare(sql).get(...args);
  res.json({
    installs: get('SELECT COUNT(*) c FROM installs').c,
    active24h: get("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-1 day')").c,
    active7d: get("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-7 day')").c,
    active30d: get("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-30 day')").c,
    launches: get('SELECT COALESCE(SUM(launches),0) c FROM installs').c,
    errors24h: get("SELECT COUNT(*) c FROM events WHERE level='error' AND ts > datetime('now','-1 day')").c,
    campaignsActive: get('SELECT COUNT(*) c FROM campaigns WHERE active=1').c,
    campaignsTotal: get('SELECT COUNT(*) c FROM campaigns').c,
    impressions: get('SELECT COALESCE(SUM(impressions),0) c FROM campaigns').c,
    clicks: get('SELECT COALESCE(SUM(clicks),0) c FROM campaigns').c,
    latestAppVersion: get("SELECT app_version v FROM installs ORDER BY first_seen DESC LIMIT 1")?.v || '',
  });
});

app.get('/api/admin/stats/activity', requireAdmin, (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 14));
  const rows = db.prepare(`
    SELECT date(ts) d, COUNT(DISTINCT install_id) users, COUNT(*) events
    FROM events WHERE ts > datetime('now', '-${days} day')
    GROUP BY date(ts) ORDER BY d
  `).all();
  const installs = db.prepare(`
    SELECT date(first_seen) d, COUNT(*) c FROM installs
    WHERE first_seen > datetime('now', '-${days} day') GROUP BY date(first_seen) ORDER BY d
  `).all();
  res.json({ activity: rows, installs });
});

app.get('/api/admin/stats/versions', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT app_version v, COUNT(*) c FROM installs GROUP BY app_version ORDER BY c DESC').all());
});

app.get('/api/admin/installs', requireAdmin, (req, res) => {
  const q = String(req.query.q || '').slice(0, 64);
  const rows = db.prepare(`
    SELECT * FROM installs
    WHERE (? = '' OR install_id LIKE ? OR app_version LIKE ?)
    ORDER BY last_seen DESC LIMIT 500
  `).all(q, `%${q}%`, `%${q}%`);
  res.json(rows);
});

app.get('/api/admin/events', requireAdmin, (req, res) => {
  const q = String(req.query.q || '').slice(0, 64);
  const type = String(req.query.type || '');
  const level = String(req.query.level || '');
  const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 300));
  const rows = db.prepare(`
    SELECT * FROM events
    WHERE (?='' OR message LIKE ? OR install_id LIKE ?)
      AND (?='' OR type=?)
      AND (?='' OR level=?)
    ORDER BY id DESC LIMIT ?
  `).all(q, `%${q}%`, `%${q}%`, type, type, level, level, limit);
  res.json(rows);
});

app.get('/api/admin/events.csv', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 5000').all();
  const head = 'id,ts,install_id,type,component,level,message,app_version';
  const lines = rows.map(r => [r.id, r.ts, r.install_id, r.type, r.component, r.level, `"${(r.message || '').replace(/"/g, '""')}"`, r.app_version].join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="habzap-events.csv"');
  res.send('\uFEFF' + head + '\n' + lines.join('\n'));
});

// campaigns CRUD
app.get('/api/admin/campaigns', requireAdmin, (req, res) => {
  res.json(db.prepare('SELECT * FROM campaigns ORDER BY priority DESC, id DESC').all());
});

app.post('/api/admin/campaigns', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.advertiser) return res.status(400).json({ error: 'name, advertiser обязательны' });
  const r = db.prepare(`INSERT INTO campaigns (name, advertiser, headline, description, click_url, banner_path, format, placement, priority, starts_at, ends_at, active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    String(b.name).slice(0, 120), String(b.advertiser).slice(0, 120), String(b.headline || '').slice(0, 200),
    String(b.description || '').slice(0, 400), String(b.click_url || '').slice(0, 300), String(b.banner_path || ''),
    String(b.format || 'png'), String(b.placement || 'home_bottom'), Number(b.priority) || 10,
    b.starts_at || null, b.ends_at || null, b.active === false ? 0 : 1);
  res.json({ ok: true, id: r.lastInsertRowid });
});

app.put('/api/admin/campaigns/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const cur = db.prepare('SELECT * FROM campaigns WHERE id=?').get(Number(req.params.id));
  if (!cur) return res.status(404).json({ error: 'not found' });
  const next = { ...cur, ...b, id: cur.id, updated_at: new Date().toISOString() };
  db.prepare(`UPDATE campaigns SET name=?, advertiser=?, headline=?, description=?, click_url=?, banner_path=?, format=?, placement=?, priority=?, starts_at=?, ends_at=?, active=?, updated_at=? WHERE id=?`)
    .run(next.name, next.advertiser, next.headline, next.description, next.click_url, next.banner_path, next.format, next.placement, next.priority, next.starts_at, next.ends_at, next.active ? 1 : 0, next.updated_at, cur.id);
  res.json({ ok: true });
});

app.delete('/api/admin/campaigns/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM campaigns WHERE id=?').run(Number(req.params.id));
  res.json({ ok: true });
});

// banner upload
const BANNER_MAX = 25 * 1024 * 1024;
const BANNER_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm' };
app.post('/api/admin/banners', requireAdmin, express.raw({ type: () => true, limit: BANNER_MAX }), (req, res) => {
  const ct = String(req.headers['content-type'] || '').split(';')[0].trim();
  const ext = BANNER_EXT[ct];
  if (!ext) return res.status(400).json({ error: 'Недопустимый формат: ' + ct });
  const buf = req.body;
  if (!buf || !buf.length) return res.status(400).json({ error: 'Пустой файл' });
  if (['mp4', 'webm'].includes(ext) && buf.length > 25 * 1024 * 1024) return res.status(400).json({ error: 'Видео больше 25 МБ' });
  if (!['mp4', 'webm'].includes(ext) && buf.length > 5 * 1024 * 1024) return res.status(400).json({ error: 'Изображение больше 5 МБ' });
  const name = `b_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(DATA_DIR, 'banners', name), buf);
  res.json({ ok: true, path: `/banners/${name}`, format: ext });
});
app.use('/banners', express.static(path.join(DATA_DIR, 'banners'), { maxAge: '1h' }));

// ---------- fallback ----------
app.use((req, res) => res.status(404).send('Not found'));

// error handler
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error('[server]', err.message);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

app.listen(PORT, () => console.log(`[HABZAP server] http://localhost:${PORT} — admin: /admin.html`));