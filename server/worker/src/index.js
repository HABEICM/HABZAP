// HABZAP API Worker — Cloudflare Workers + D1 (persistent SQLite) + KV (banners).
// Created by HABEICM. Production backend for telemetry, ads, admin panel.
'use strict';

const ADMIN_USER = 'HABEICM';
const SESSION_TTL = 12 * 3600; // seconds
const SESSION_COOKIE = 'habzap_sess';
const PBKDF2_ITER = 150000;

// ---------- helpers ----------
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function pbkdf2(password, saltHex, iterations = PBKDF2_ITER) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(saltHex.match(/.{2}/g).map(h => parseInt(h, 16))), iterations },
    key, 256);
  return hex(bits);
}
const sha256 = async (data) => hex(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

async function hmac(keyHex, message) {
  const key = await crypto.subtle.importKey('raw', new Uint8Array(keyHex.match(/.{2}/g).map(h => parseInt(h, 16))), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

function cors(h = {}) {
  return { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', ...h };
}
const preflight = () => new Response(null, { status: 204, headers: cors() });

function getCookie(req, name) {
  const m = (req.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m ? m[1] : null;
}
function sessionCookie(sid, maxAge) {
  return `${SESSION_COOKIE}=${sid}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax; Secure`;
}

// ---------- schema ----------
const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, username TEXT UNIQUE, pass_hash TEXT, pass_salt TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, admin_id INTEGER, expires_at INTEGER);
CREATE TABLE IF NOT EXISTS campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, advertiser TEXT, headline TEXT DEFAULT '', description TEXT DEFAULT '', click_url TEXT DEFAULT '', banner_path TEXT DEFAULT '', format TEXT DEFAULT 'png', placement TEXT DEFAULT 'home_bottom', priority INTEGER DEFAULT 10, starts_at TEXT, ends_at TEXT, active INTEGER DEFAULT 1, impressions INTEGER DEFAULT 0, clicks INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS installs (install_id TEXT PRIMARY KEY, app_version TEXT, zapret_version TEXT, tgws_version TEXT, os_version TEXT, first_seen TEXT DEFAULT (datetime('now')), last_seen TEXT DEFAULT (datetime('now')), launches INTEGER DEFAULT 0, telemetry_enabled INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, install_id TEXT, ts TEXT DEFAULT (datetime('now')), type TEXT, component TEXT DEFAULT '', level TEXT DEFAULT 'info', message TEXT DEFAULT '', app_version TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS impressions (id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER, install_id TEXT, ts TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
CREATE INDEX IF NOT EXISTS idx_events_install ON events(install_id);
CREATE INDEX IF NOT EXISTS idx_installs_last ON installs(last_seen);
`;
async function ensureSchema(env) { await env.DB.exec(SCHEMA, {}); }

// ---------- auth ----------
async function requireAdmin(req, env, url) {
  const sid = getCookie(req, SESSION_COOKIE);
  if (!sid) return null;
  const row = await env.DB.prepare('SELECT * FROM sessions WHERE id=?').bind(sid).first();
  if (!row) return null;
  if (row.expires_at < Date.now()) { await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(sid).run(); return null; }
  await env.DB.prepare('UPDATE sessions SET expires_at=? WHERE id=?').bind(Date.now() + SESSION_TTL * 1000, sid).run();
  return row;
}

async function ensureAdminRow(env, password) {
  // bootstrap: create the single admin from the ADMIN_PASSWORD secret on first login
  const has = await env.DB.prepare('SELECT id FROM admins LIMIT 1').first();
  if (has) return;
  const salt = randomHex(16);
  const hash = await pbkdf2(password, salt);
  await env.DB.prepare('INSERT INTO admins (username, pass_hash, pass_salt) VALUES (?,?,?)').bind(ADMIN_USER, hash, salt).run();
}

// ---------- routing ----------
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    try {
      if (req.method === 'OPTIONS') return preflight();
      if (req.method !== 'GET' || path.startsWith('/api/')) await ensureSchema(env);

      // ---- public client API ----
      if (path === '/api/health') return json({ ok: true, service: 'habzap-api', time: new Date().toISOString() });
      if (path === '/api/client/hello' && req.method === 'POST') return await clientHello(req, env);
      if (path === '/api/client/event' && req.method === 'POST') return await clientEvent(req, env);
      if (path === '/api/client/impression' && req.method === 'POST') return await clientImpression(req, env);
      if (/^\/api\/client\/click\/\d+$/.test(path) && req.method === 'POST') return await clientClick(req, env, path);
      if (path === '/api/ads/decision') return await adsDecision(env, url);
      if (path === '/api/ads/manifest.json') return await adsManifest(env, url);

      // ---- admin auth ----
      if (path === '/api/admin/login' && req.method === 'POST') return await adminLogin(req, env);
      if (path === '/api/admin/logout' && req.method === 'POST') {
        const sid = getCookie(req, SESSION_COOKIE);
        if (sid) await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(sid).run();
        return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
      }

      const sess = await requireAdmin(req, env, url);
      if (path.startsWith('/api/admin/')) {
        if (!sess) return json({ error: 'Требуется авторизация' }, 401, cors());
        if (path === '/api/admin/me') return json({ ok: true, username: ADMIN_USER }, 200, cors());
        if (path === '/api/admin/password' && req.method === 'POST') return await changePassword(req, env);
        if (path === '/api/admin/settings' && req.method === 'GET') {
          const row = await env.DB.prepare("SELECT value FROM settings WHERE key='contacts'").first();
          return json({ contacts: row ? JSON.parse(row.value) : { telegram: '@hasimzq', email: '' } }, 200, cors());
        }
        if (path === '/api/admin/settings' && req.method === 'PUT') {
          const b = await req.json().catch(() => ({}));
          const contacts = { telegram: String(b.contacts?.telegram || '@hasimzq').slice(0, 64), email: String(b.contacts?.email || '').slice(0, 120) };
          await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('contacts', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(contacts)).run();
          return json({ ok: true }, 200, cors());
        }
        if (path === '/api/admin/stats/overview') return await statsOverview(env);
        if (path === '/api/admin/stats/activity') return await statsActivity(env, url);
        if (path === '/api/admin/stats/versions') return json(await env.DB.prepare('SELECT app_version v, COUNT(*) c FROM installs GROUP BY app_version ORDER BY c DESC').all(), 200, cors());
        if (path === '/api/admin/installs') return await listInstalls(env, url);
        if (path === '/api/admin/events') return await listEvents(env, url);
        if (path === '/api/admin/events.csv') return await eventsCsv(env);
        if (path === '/api/admin/campaigns' && req.method === 'GET') return json((await env.DB.prepare('SELECT * FROM campaigns ORDER BY priority DESC, id DESC').all()).results, 200, cors());
        if (path === '/api/admin/campaigns' && req.method === 'POST') return await createCampaign(req, env);
        if (/^\/api\/admin\/campaigns\/\d+$/.test(path) && req.method === 'PUT') return await updateCampaign(req, env, path);
        if (/^\/api\/admin\/campaigns\/\d+$/.test(path) && req.method === 'DELETE') return await deleteCampaign(env, path);
        if (path === '/api/admin/banners' && req.method === 'POST') return await uploadBanner(req, env);
      }

      // ---- banners ----
      if (path.startsWith('/banners/')) return await serveBanner(env, path);

      // ---- admin UI + static assets ----
      if (path === '/admin' || path === '/admin.html') return env.ASSETS.fetch(new URL('/admin.html', url));
      if (req.method === 'GET') {
        const asset = await env.ASSETS.fetch(req);
        if (asset.status !== 404) return asset;
      }
      return json({ error: 'Not found' }, 404, cors());
    } catch (e) {
      console.error('[worker]', e.message);
      return json({ error: 'Внутренняя ошибка сервера' }, 500, cors());
    }
  },
};

// ---------- client handlers ----------
const validInstall = (id) => typeof id === 'string' && /^[a-f0-9-]{8,64}$/i.test(id);
async function clientHello(req, env) {
  const b = await req.json().catch(() => ({}));
  if (!validInstall(b.installId)) return json({ error: 'installId' }, 400, cors());
  await env.DB.prepare(`INSERT INTO installs (install_id, app_version, zapret_version, tgws_version, os_version, launches, telemetry_enabled)
    VALUES (?,?,?,?,?,1,?)
    ON CONFLICT(install_id) DO UPDATE SET app_version=excluded.app_version, zapret_version=excluded.zapret_version,
    tgws_version=excluded.tgws_version, os_version=excluded.os_version, last_seen=datetime('now'), launches=launches+1`)
    .bind(b.installId, String(b.appVersion || ''), String(b.zapretVersion || ''), String(b.tgwsVersion || ''), String(b.osVersion || ''), b.telemetryEnabled === false ? 0 : 1).run();
  return json({ ok: true }, 200, cors());
}
async function clientEvent(req, env) {
  const b = await req.json().catch(() => ({}));
  if (!validInstall(b.installId)) return json({ error: 'installId' }, 400, cors());
  if (typeof b.type !== 'string' || !/^[a-z_.]{2,48}$/i.test(b.type)) return json({ error: 'type' }, 400, cors());
  const inst = await env.DB.prepare('SELECT telemetry_enabled FROM installs WHERE install_id=?').bind(b.installId).first();
  if (!inst || !inst.telemetry_enabled) return json({ ok: true, skipped: true }, 200, cors());
  await env.DB.prepare('INSERT INTO events (install_id, type, component, level, message, app_version) VALUES (?,?,?,?,?,?)')
    .bind(b.installId, b.type.slice(0, 48), String(b.component || '').slice(0, 32),
      ['info', 'warn', 'error'].includes(b.level) ? b.level : 'info', String(b.message || '').slice(0, 400), String(b.appVersion || '').slice(0, 24)).run();
  return json({ ok: true }, 200, cors());
}
async function clientImpression(req, env) {
  const b = await req.json().catch(() => ({}));
  const camp = await env.DB.prepare('SELECT id FROM campaigns WHERE id=?').bind(Number(b.campaignId)).first();
  if (!camp || !validInstall(b.installId)) return json({ error: 'bad request' }, 400, cors());
  const recent = await env.DB.prepare("SELECT id FROM impressions WHERE campaign_id=? AND install_id=? AND ts > datetime('now','-1 hour')").bind(camp.id, b.installId).first();
  if (recent) return json({ ok: true, dedup: true }, 200, cors());
  await env.DB.batch([
    env.DB.prepare('INSERT INTO impressions (campaign_id, install_id) VALUES (?,?)').bind(camp.id, b.installId),
    env.DB.prepare('UPDATE campaigns SET impressions = impressions + 1 WHERE id=?').bind(camp.id),
  ]);
  return json({ ok: true }, 200, cors());
}
async function clientClick(req, env, path) {
  const id = Number(path.split('/').pop());
  const camp = await env.DB.prepare('SELECT id, click_url FROM campaigns WHERE id=?').bind(id).first();
  if (!camp) return json({ error: 'campaign' }, 404, cors());
  await env.DB.prepare('UPDATE campaigns SET clicks = clicks + 1 WHERE id=?').bind(id).run();
  return json({ ok: true, url: camp.click_url || null }, 200, cors());
}
async function adsDecision(env, url) {
  const placement = url.searchParams.get('placement') || 'home_bottom';
  const now = new Date().toISOString();
  const row = await env.DB.prepare(`SELECT id, name, advertiser, headline, description, click_url, banner_path, format
    FROM campaigns WHERE active=1 AND placement=? AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>=?)
    ORDER BY priority DESC LIMIT 1`).bind(placement, now, now).first();
  if (!row) return json({ decision: null }, 200, cors());
  return json({ decision: { ...row, impressionUrl: '/api/client/impression', clickUrl: `/api/client/click/${row.id}` } }, 200, cors());
}
/** GitHub-manifest-compatible feed so the desktop adManager can consume the server directly. */
async function adsManifest(env, url) {
  const now = new Date().toISOString();
  const rows = (await env.DB.prepare(`SELECT * FROM campaigns WHERE active=1 AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>=?) ORDER BY priority DESC`).bind(now, now).all()).results;
  const contactsRow = await env.DB.prepare("SELECT value FROM settings WHERE key='contacts'").first().catch(() => null);
  const contacts = contactsRow ? JSON.parse(contactsRow.value) : { telegram: '@hasimzq', email: '' };
  const manifest = {
    version: Math.floor(Date.now() / 1000),
    contacts,
    campaigns: rows.map((c) => ({
      id: 'srv' + c.id, advertiser: c.advertiser,
      file: c.banner_path ? new URL(c.banner_path, url.origin).toString() : null,
      format: c.format, clickUrl: c.click_url || null, active: !!c.active, priority: c.priority, order: c.id,
      startsAt: c.starts_at, endsAt: c.ends_at,
    })),
  };
  return json(manifest, 200, cors());
}

// ---------- admin handlers ----------
async function adminLogin(req, env) {
  const b = await req.json().catch(() => ({}));
  if (b.username !== ADMIN_USER) return json({ error: 'Неверный логин или пароль' }, 401, cors());
  const secret = env.ADMIN_PASSWORD;
  if (!secret) return json({ error: 'Сервер не сконфигурирован (ADMIN_PASSWORD)' }, 500, cors());
  await ensureAdminRow(env, secret);
  const row = await env.DB.prepare('SELECT * FROM admins WHERE username=?').bind(ADMIN_USER).first();
  const hash = await pbkdf2(String(b.password || ''), row.pass_salt);
  if (hash !== row.pass_hash) return json({ error: 'Неверный логин или пароль' }, 401, cors());
  const sid = randomHex(32);
  await env.DB.prepare('INSERT INTO sessions (id, admin_id, expires_at) VALUES (?,?,?)').bind(sid, row.id, Date.now() + SESSION_TTL * 1000).run();
  return json({ ok: true }, 200, cors({ 'Set-Cookie': sessionCookie(sid, SESSION_TTL) }));
}
async function changePassword(req, env) {
  const b = await req.json().catch(() => ({}));
  const row = await env.DB.prepare('SELECT * FROM admins WHERE username=?').bind(ADMIN_USER).first();
  const secret = env.ADMIN_PASSWORD;
  // current can be either the bootstrap secret or the stored hash's password
  const curOk = (secret && String(b.current) === secret) || (row && (await pbkdf2(String(b.current || ''), row.pass_salt)) === row.pass_hash);
  if (!curOk) return json({ error: 'Текущий пароль неверен' }, 401, cors());
  if (typeof b.next !== 'string' || b.next.length < 12) return json({ error: 'Новый пароль: минимум 12 символов' }, 400, cors());
  const salt = randomHex(16);
  const hash = await pbkdf2(b.next, salt);
  await env.DB.prepare('UPDATE admins SET pass_hash=?, pass_salt=? WHERE username=?').bind(hash, salt, ADMIN_USER).run();
  await env.DB.prepare('DELETE FROM sessions').run();
  return json({ ok: true }, 200, cors({ 'Set-Cookie': sessionCookie('', 0) }));
}
async function statsOverview(env) {
  const one = async (sql) => (await env.DB.prepare(sql).first());
  const [installs, a24, a7, a30, launches, errors, camps] = await Promise.all([
    one('SELECT COUNT(*) c FROM installs'), one("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-1 day')"),
    one("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-7 day')"),
    one("SELECT COUNT(*) c FROM installs WHERE last_seen > datetime('now','-30 day')"),
    one('SELECT COALESCE(SUM(launches),0) c FROM installs'), one("SELECT COUNT(*) c FROM events WHERE level='error' AND ts > datetime('now','-1 day')"),
    one('SELECT COUNT(*) c FROM campaigns WHERE active=1'),
  ]);
  const total = await one('SELECT COUNT(*) c FROM campaigns');
  const imp = await one('SELECT COALESCE(SUM(impressions),0) c FROM campaigns');
  const clk = await one('SELECT COALESCE(SUM(clicks),0) c FROM campaigns');
  return json({ installs: installs.c, active24h: a24.c, active7d: a7.c, active30d: a30.c, launches: launches.c, errors24h: errors.c, campaignsActive: camps.c, campaignsTotal: total.c, impressions: imp.c, clicks: clk.c }, 200, cors());
}
async function statsActivity(env, url) {
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 14));
  const activity = (await env.DB.prepare(`SELECT date(ts) d, COUNT(DISTINCT install_id) users, COUNT(*) events FROM events WHERE ts > datetime('now','-${days} day') GROUP BY date(ts) ORDER BY d`).all()).results;
  const installs = (await env.DB.prepare(`SELECT date(first_seen) d, COUNT(*) c FROM installs WHERE first_seen > datetime('now','-${days} day') GROUP BY date(first_seen) ORDER BY d`).all()).results;
  return json({ activity, installs }, 200, cors());
}
async function listInstalls(env, url) {
  const q = (url.searchParams.get('q') || '').slice(0, 64);
  const rows = (await env.DB.prepare("SELECT * FROM installs WHERE (?='' OR install_id LIKE ? OR app_version LIKE ?) ORDER BY last_seen DESC LIMIT 500").bind(q, `%${q}%`, `%${q}%`).all()).results;
  return json(rows, 200, cors());
}
async function listEvents(env, url) {
  const q = (url.searchParams.get('q') || '').slice(0, 64);
  const type = url.searchParams.get('type') || '';
  const level = url.searchParams.get('level') || '';
  const limit = Math.min(1000, Math.max(10, Number(url.searchParams.get('limit')) || 300));
  const rows = (await env.DB.prepare("SELECT * FROM events WHERE (?='' OR message LIKE ? OR install_id LIKE ?) AND (?='' OR type=?) AND (?='' OR level=?) ORDER BY id DESC LIMIT ?")
    .bind(q, `%${q}%`, `%${q}%`, type, type, level, level, limit).all()).results;
  return json(rows, 200, cors());
}
async function eventsCsv(env) {
  const rows = (await env.DB.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 5000').all()).results;
  const head = 'id,ts,install_id,type,component,level,message,app_version';
  const lines = rows.map(r => [r.id, r.ts, r.install_id, r.type, r.component, r.level, `"${(r.message || '').replace(/"/g, '""')}"`, r.app_version].join(','));
  return new Response('\uFEFF' + head + '\n' + lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="habzap-events.csv"' } });
}
const BANNER_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm' };
async function uploadBanner(req, env) {
  const ct = (req.headers.get('Content-Type') || '').split(';')[0].trim();
  const ext = BANNER_TYPES[ct];
  if (!ext) return json({ error: 'Недопустимый формат: ' + ct }, 400, cors());
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return json({ error: 'Пустой файл' }, 400, cors());
  const isVideo = ext === 'mp4' || ext === 'webm';
  const max = isVideo ? 20 * 1024 * 1024 : 4 * 1024 * 1024; // KV value 25MiB; keep margins
  if (buf.byteLength > max) return json({ error: isVideo ? 'Видео больше 20 МБ' : 'Изображение больше 4 МБ' }, 400, cors());
  const name = `b_${Date.now().toString(36)}_${randomHex(4)}.${ext}`;
  await env.BANNERS.put(name, buf);
  return json({ ok: true, path: `/banners/${name}`, format: ext }, 200, cors());
}
async function serveBanner(env, path) {
  const key = path.slice('/banners/'.length);
  const val = await env.BANNERS.get(key, 'arrayBuffer');
  if (!val) return json({ error: 'not found' }, 404, cors());
  const ext = key.split('.').pop();
  const ct = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm' }[ext] || 'application/octet-stream';
  return new Response(val, { headers: { 'Content-Type': ct, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
}
async function createCampaign(req, env) {
  const b = await req.json().catch(() => ({}));
  if (!b.name || !b.advertiser) return json({ error: 'name, advertiser обязательны' }, 400, cors());
  const r = await env.DB.prepare(`INSERT INTO campaigns (name, advertiser, headline, description, click_url, banner_path, format, placement, priority, starts_at, ends_at, active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(String(b.name).slice(0, 120), String(b.advertiser).slice(0, 120), String(b.headline || '').slice(0, 200),
      String(b.description || '').slice(0, 400), String(b.click_url || '').slice(0, 300), String(b.banner_path || ''),
      String(b.format || 'png'), String(b.placement || 'home_bottom'), Number(b.priority) || 10,
      b.starts_at || null, b.ends_at || null, b.active === false ? 0 : 1).run();
  return json({ ok: true, id: r.meta.last_row_id }, 200, cors());
}
async function updateCampaign(req, env, path) {
  const id = Number(path.split('/').pop());
  const b = await req.json().catch(() => ({}));
  const cur = await env.DB.prepare('SELECT * FROM campaigns WHERE id=?').bind(id).first();
  if (!cur) return json({ error: 'not found' }, 404, cors());
  const n = { ...cur, ...b };
  await env.DB.prepare(`UPDATE campaigns SET name=?, advertiser=?, headline=?, description=?, click_url=?, banner_path=?, format=?, placement=?, priority=?, starts_at=?, ends_at=?, active=? WHERE id=?`)
    .bind(n.name, n.advertiser, n.headline || '', n.description || '', n.click_url || '', n.banner_path || '', n.format || 'png', n.placement || 'home_bottom', n.priority || 10, n.starts_at || null, n.ends_at || null, n.active ? 1 : 0, id).run();
  return json({ ok: true }, 200, cors());
}
async function deleteCampaign(env, path) {
  const id = Number(path.split('/').pop());
  await env.DB.prepare('DELETE FROM campaigns WHERE id=?').bind(id).run();
  return json({ ok: true }, 200, cors());
}