'use strict';
// telemetry.js v3: hello + flush driven by an external tick (renderer-proven timer).
const fs = require('fs');
const path = require('path');
const paths = require('./paths');
const backend = require('./backend');
const net = require('./net');
const logger = require('./logger');
const crypto = require('crypto');

const Q_MAX = 500;
const Q_AGE_MS = 7 * 24 * 3600 * 1000;
let flushing = false;
let helloDone = false;

function queueFile() { return path.join(paths.userDataDir(), 'telemetry-queue.jsonl'); }

function readQueue() {
  try {
    return fs.readFileSync(queueFile(), 'utf8').split('\n').filter(Boolean).slice(-Q_MAX)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

function writeQueue(events) {
  try { fs.writeFileSync(queueFile(), events.slice(-Q_MAX).map((e) => JSON.stringify(e)).join('\n'), 'utf8'); } catch { /* ignore */ }
}

function enqueue(event) {
  try {
    const list = readQueue();
    list.push({ ...event, enqueuedAt: new Date().toISOString() });
    const cutoff = Date.now() - Q_AGE_MS;
    writeQueue(list.filter((e) => new Date(e.enqueuedAt).getTime() > cutoff).slice(-Q_MAX));
  } catch { /* ignore */ }
}

function send(type, component, level, message, appVersion) {
  try {
    if (!backend.enabled) return;
    enqueue({
      uid: crypto.randomBytes(8).toString('hex'),
      type: String(type).slice(0, 48), component: String(component || '').slice(0, 32),
      level: ['info', 'warn', 'error'].includes(level) ? level : 'info',
      message: String(message || '').slice(0, 400), appVersion: String(appVersion || '').slice(0, 32),
    });
  } catch { /* never break the app */ }
}

/** Called every ~30s by the renderer tick. Idempotent; sends hello once, flushes queue. */
async function tick(settings, appVersion, zapretVersion, tgwsVersion) {
  try {
    if (!backend.enabled) return;
    if (!settings.get('telemetry')) return;
    if (!flushing) {
      flushing = true;
      try {
        if (!helloDone) {
          let installId = settings.get('installId');
          if (!installId) { installId = crypto.randomBytes(16).toString('hex'); settings.set({ installId }); }
          const r = await net.postJson(backend.rpc('client_hello'), {
            p_install_id: installId, p_app_version: appVersion,
            p_zapret_version: zapretVersion || '', p_tgws_version: tgwsVersion || '', p_os_version: '', p_telemetry: true,
          }, 10000, backend.headers());
          if (r.ok && r.json && r.json.hab_id) { settings.set({ habId: r.json.hab_id }); helloDone = true; logger.info('Telemetry: hello ok (' + r.json.hab_id + ')'); }
          else logger.warn('Telemetry: hello failed — status ' + r.status);
        }
        const list = readQueue();
        if (list.length) {
          const sent = new Set();
          for (const ev of list.slice(0, 40)) {
            const r = await net.postJson(backend.rpc('client_event'), {
              p_install_id: settings.get('installId'), p_type: ev.type, p_component: ev.component || '',
              p_level: ev.level || 'info', p_message: String(ev.message || '').slice(0, 400),
              p_app_version: ev.appVersion || appVersion,
            }, 10000, backend.headers());
            if (r.ok) sent.add(ev.uid); else { logger.warn('Telemetry: event send failed — status ' + r.status); break; }
          }
          writeQueue(readQueue().filter((e) => !sent.has(e.uid)));
          if (sent.size) logger.info('Telemetry: ' + sent.size + ' events delivered');
        }
      } finally { flushing = false; }
    }
  } catch (e) { logger.warn('Telemetry: tick error — ' + (e && e.message ? e.message : e)); }
}

module.exports = { send, tick, readQueue };