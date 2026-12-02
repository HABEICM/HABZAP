'use strict';
// HABZAP logging manager. Never logs secrets. Created by HABEICM.
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

const SECRET_PATTERNS = [
  /secret[=: ]+[A-Za-z0-9+/=_-]{6,}/gi,
  /(tg:\/\/proxy\?[^"'\s]+)/gi,
];

function redact(line) {
  let out = line;
  for (const re of SECRET_PATTERNS) out = out.replace(re, '[redacted]');
  return out;
}

class Logger extends EventEmitter {
  constructor() {
    super();
    this.stream = null;
    this.file = null;
    this.ring = [];
    this.maxRing = 1000;
  }

  init(logsDir) {
    fs.mkdirSync(logsDir, { recursive: true });
    this.file = path.join(logsDir, 'habzap.log');
    try {
      // rotate: keep one previous
      const prev = path.join(logsDir, 'habzap.1.log');
      if (fs.existsSync(this.file)) {
        fs.renameSync(this.file, prev);
      }
      this.stream = fs.createWriteStream(this.file, { flags: 'a' });
      this.stream.write(`--- HABZAP session ${new Date().toISOString()} ---\n`);
    } catch (e) {
      this.stream = null;
    }
  }

  _emit(level, msg) {
    const line = `${new Date().toISOString()} [${level}] ${redact(String(msg))}`;
    this.ring.push(line);
    if (this.ring.length > this.maxRing) this.ring.shift();
    try { if (this.stream) this.stream.write(line + '\n'); } catch { /* ignore */ }
    if (level === 'ERROR') console.error(line); else console.log(line);
    this.emit('log', line);
  }

  info(m) { this._emit('INFO', m); }
  warn(m) { this._emit('WARN', m); }
  error(m) { this._emit('ERROR', m); }
  debug(m) { this._emit('DEBUG', m); }

  tail(n = 200) {
    return this.ring.slice(-n).join('\n');
  }

  getLogFile() { return this.file; }
}

module.exports = new Logger();