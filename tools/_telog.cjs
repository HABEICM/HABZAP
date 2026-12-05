'use strict';
// telemetry.flush: log failures to the app log with full detail (temporary diagnostic + permanent observability).
const fs = require('fs');
let t = fs.readFileSync('src/main/core/telemetry.js', 'utf8');
let n = 0;
const rep = (from, to, label) => {
  if (!t.includes(from)) { console.log('MISS', label); return; }
  t = t.replace(from, to); n++;
  console.log('OK  ', label);
};

rep("const backend = require('./backend');\nconst net = require('./net');",
    "const backend = require('./backend');\nconst net = require('./net');\nconst logger = require('./logger');", 'logger import');

rep("      if (r.ok) sentIds.add(ev.uid); else break; // stop batch on first failure (offline)",
    "      if (r.ok) { sentIds.add(ev.uid); logger.info('Telemetry: event sent (' + ev.type + ')'); }\n      else { logger.warn('Telemetry: send failed — status=' + r.status + ' body=' + JSON.stringify(r.json || {}).slice(0, 200)); break; }", 'send failure logging');

rep("  } catch { return { sent: 0, left: 0 }; }",
    "  } catch (e) { logger.warn('Telemetry: flush threw — ' + (e && e.message ? e.message : e)); return { sent: 0, left: 0 }; }", 'flush throw logging');

fs.writeFileSync('src/main/core/telemetry.js', t, 'utf8');
console.log('done:', n);