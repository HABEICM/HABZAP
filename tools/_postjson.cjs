'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/main/core/net.js', 'utf8');
// find the existing postJson function block (from its JSDoc comment to module.exports) and replace wholesale
const start = t.indexOf('/** POST JSON with a short timeout');
const end = t.indexOf('module.exports =');
if (start === -1 || end === -1) { console.log('postJson block not found'); process.exit(1); }
const NL = '\r\n';
const body = [
  '/** POST JSON via fetch() with an abort timeout; resolves {ok, status, json}. Never throws.',
  ' * fetch() (unlike the https module in Electron main) reliably resolves even when the',
  ' * underlying socket hangs — proven against Supabase from the packaged app. */',
  'function postJson(url, data, timeoutMs = 8000, extraHeaders = {}) {',
  '  return new Promise((resolve) => {',
  '    try {',
  '      fetch(url, {',
  "        method: 'POST',",
  "        headers: { 'Content-Type': 'application/json', 'User-Agent': UA, ...extraHeaders },",
  '        body: JSON.stringify(data),',
  '        signal: AbortSignal.timeout(timeoutMs),',
  '      }).then(async (res) => {',
  '        let json = null;',
  "        try { json = await res.json(); } catch { /* non-json body */ }",
  '        resolve({ ok: res.status >= 200 && res.status < 300, status: res.status, json });',
  '      }).catch((e) => resolve({ ok: false, status: 0, json: null }));',
  '    } catch { resolve({ ok: false, status: 0, json: null }); }',
  '  });',
  '}',
  '',
  '',
].join(NL);
t = t.slice(0, start) + body + t.slice(end);
fs.writeFileSync('src/main/core/net.js', t, 'utf8');
console.log('postJson rewritten on fetch(); file:', t.length, 'chars');