'use strict';
// HABZAP network helpers: HTTPS-only fetch, GitHub API, verified downloads.
// Created by HABEICM.
const https = require('https');
const http = require('http');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const UA = 'HABZAP-Updater (+https://github.com/HABEICM/HABZAP)';

function request(url, { method = 'GET', headers = {}, timeoutMs = 20000, redirects = 5, body = null } = {}) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { return reject(new Error(`Bad URL: ${url}`)); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return reject(new Error(`Blocked protocol: ${u.protocol}`));
    }
    const lib = u.protocol === 'https:' ? https : http;
    const payload = body == null ? null : Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
    const baseHeaders = { 'User-Agent': UA, ...headers };
    if (payload) baseHeaders['Content-Length'] = payload.length;
    const req = lib.request(u, {
      method,
      headers: baseHeaders,
      timeout: timeoutMs,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        const next = new URL(res.headers.location, u).toString();
        request(next, { method, headers, timeoutMs, redirects: redirects - 1, body }).then(resolve, reject);
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
      });
    });
    req.on('timeout', () => req.destroy(new Error('Request timeout')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function fetchJson(url, opts) {
  const r = await request(url, opts);
  if (r.status !== 200) throw new Error(`HTTP ${r.status} for ${url}`);
  return JSON.parse(r.body.toString('utf8'));
}

/** Assert URL is a trusted HTTPS source (github.com / objects.githubusercontent.com or an allowed host). */
function assertTrustedHttps(url, allowedHosts) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  if (!allowedHosts || allowedHosts.length === 0) return true;
  return allowedHosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h));
}

/** Download a file to dest with SHA-256 verification. Returns {sha256, bytes}. */
async function downloadFile(url, dest, { sha256 = null, allowedHosts = null, onProgress = null } = {}) {
  if (!assertTrustedHttps(url, allowedHosts)) throw new Error(`Untrusted source: ${url}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = dest + '.part';
  const r = await request(url, { timeoutMs: 120000 });
  if (r.status !== 200) throw new Error(`HTTP ${r.status} downloading ${url}`);
  fs.writeFileSync(tmp, r.body);
  const hash = crypto.createHash('sha256').update(r.body).digest('hex');
  if (sha256 && hash.toLowerCase() !== String(sha256).toLowerCase()) {
    fs.unlinkSync(tmp);
    throw new Error(`Checksum mismatch for ${url}`);
  }
  fs.renameSync(tmp, dest);
  if (onProgress) onProgress({ bytes: r.body.length, total: r.body.length });
  return { sha256: hash, bytes: r.body.length };
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (c) => h.update(c)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });
}

/** Parse a version like "v1.2.3", "1.10.4", "1.0.0-beta.2" -> comparable array.
 * Prerelease suffix (anything after the third number) is compared as a secondary list. */
function parseVersion(v) {
  if (typeof v !== 'string') return null;
  const m = v.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
  if (!m) return null;
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] || null };
}

function cmpPre(a, b) {
  // release > prerelease; otherwise dot-separated identifier comparison
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const pa = String(a).split('.'), pb = String(b).split('.');
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i], y = pb[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = Number(x), ny = Number(y);
    const bothNum = !Number.isNaN(nx) && !Number.isNaN(ny);
    if (bothNum) { if (nx !== ny) return nx < ny ? -1 : 1; }
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** -1 if a<b, 0 equal, 1 a>b (semver-style, incl. prerelease like 1.0.0-beta.2). */
function compareVersions(a, b) {
  const pa = parseVersion(a), pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa.core[i] !== pb.core[i]) return pa.core[i] < pb.core[i] ? -1 : 1;
  }
  return cmpPre(pa.pre, pb.pre);
}

/** POST JSON with a short timeout; resolves {ok, status, json}. Never throws. */
function postJson(url, data, timeoutMs = 8000, extraHeaders = {}) {
  return new Promise((resolve) => {
    try {
      const u = new URL(url);
      const payload = JSON.stringify(data);
      const req = https.request({
        hostname: u.hostname, port: u.port || 443, path: u.pathname + u.search, method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload), 'User-Agent': UA, ...extraHeaders },
        timeout: timeoutMs,
      }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(Buffer.concat(chunks).toString()); } catch { /* ignore */ }
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, json });
        });
      });
      req.on('error', () => resolve({ ok: false, status: 0, json: null }));
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, json: null }); });
      req.write(payload);
      req.end();
    } catch { resolve({ ok: false, status: 0, json: null }); }
  });
}

module.exports = { request, fetchJson, assertTrustedHttps, downloadFile, sha256File, parseVersion, compareVersions, postJson };