'use strict';
// HABZAP telemetry: central event queue with offline retry + dedupe-safe sending.
// Queue file: telemetry-queue.jsonl (cap 500 events / 7 days). Flush every 2 min + on start.
const fs = require('fs');
const path = require('path');
const paths = require('./paths');
const backend = require('./backend');
const net = require('./net');

const Q_MAX = 500;
const Q_AGE_MS = 7 * 24 * 3600 * 1000;
let flushing = false;
let timer = null;

function queueFile() { return path.join(paths.userDataDir(), 'telemetry-queue.jsonl'); }

function readQueue() {
  try {
    const t = fs.readFileSync(queueFile(), 'utf8');
    return t.split('\n').filter(Boolean).slice(-Q_MAX).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

function writeQueue(events) {
  try {
    fs.writeFileSync(queueFile(), events.slice(-Q_MAX).map((e) => JSON.stringify(e)).join('\n'), 'utf8');
  } catch { /* disk issues must not crash the app */ }
}

function enqueue(event) {
  try {
    const list = readQueue();
    list.push({ ...event, enqueuedAt: new Date().toISOString() });
    // cap + age filter
    const cutoff = Date.now() - Q_AGE_MS;
    const kept = list
      .filter((e) => new Date(e.enqueuedAt).getTime() > cutoff)
      .slice(-Q_MAX);
    writeQueue(kept);
  } catch { /* ignore */ }
}

async function flush(installId, appVersion) {
  if (flushing || !backend.enabled) return { sent: 0, left: 0 };
  flushing = true;
  try {
    const list = readQueue();
    if (!list.length) return { sent: 0, left: 0 };
    // batch up to 40 events per flush via one POST per event batch endpoint? Server has single-event RPC;
    // send sequentially but bounded (max 40 per flush to stay polite)
    const batch = list.slice(0, 40);
    const sentIds = new Set();
    for (const ev of batch) {
      const r = await net.postJson(backend.rpc('client_event'), {
        p_install_id: installId, p_type: ev.type, p_component: ev.component || '',
        p_level: ev.level || 'info', p_message: String(ev.message || '').slice(0, 400),
        p_app_version: ev.appVersion || appVersion,
      }, 8000, backend.headers());
      if (r.ok) sentIds.add(ev.uid); else break; // stop batch on first failure (offline)
    }
    const rest = readQueue().filter((e) => !sentIds.has(e.uid));
    writeQueue(rest);
    return { sent: sentIds.size, left: rest.length };
  } catch { return { sent: 0, left: 0 }; }
  finally { flushing = false; }
}

/** Public API: queue an event (never blocks, never throws). */
function send(type, component, level, message, appVersion) {
  try {
    if (!backend.enabled) return;
    enqueue({
      uid: require('crypto').randomBytes(8).toString('hex'),
      type: String(type).slice(0, 48), component: String(component || '').slice(0, 32),
      level: ['info', 'warn', 'error'].includes(level) ? level : 'info',
      message: String(message || '').slice(0, 400), appVersion: String(appVersion || '').slice(0, 32),
    });
  } catch { /* never break the app */ }
}

function start(installId, appVersion) {
  if (timer) return;
  flush(installId, appVersion).catch(() => {});
  timer = setInterval(() => flush(installId, appVersion).catch(() => {}), 2 * 60 * 1000);
  if (timer.unref) timer.unref();
}

module.exports = { send, start, flush, readQueue };