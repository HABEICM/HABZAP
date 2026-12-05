'use strict';
// Wire zapret diagnostics: preload + IPC + page button (file-based, no shell quoting).
const fs = require('fs');
let log = [];

// 1) preload
let p = fs.readFileSync('src/preload/preload.js', 'utf8');
if (!p.includes('zapretDiagnose')) {
  p = p.replace('  zapretStop:', "  zapretDiagnose: () => invoke('zapret:diagnose'),\n  zapretStop:");
  fs.writeFileSync('src/preload/preload.js', p, 'utf8');
  log.push('preload: added');
} else log.push('preload: exists');

// 2) main handler
let m = fs.readFileSync('src/main/main.js', 'utf8');
if (!m.includes("'zapret:diagnose'")) {
  m = m.replace("  ipcMain.handle('settings:get'", "  ipcMain.handle('zapret:diagnose', () => zapret.diagnose());\n  ipcMain.handle('settings:get'");
  fs.writeFileSync('src/main/main.js', m, 'utf8');
  log.push('main handler: added');
} else log.push('main handler: exists');

// 3) Zapret page: diagnostics button after the header
let z = fs.readFileSync('src/renderer/js/pages/zapret.js', 'utf8');
if (!z.includes('Диагностика Zapret')) {
  // find the head appendChild and its closing — append a diagnostics button block right after
  const marker = "page.appendChild(el('div', { class: 'head' },";
  const start = z.indexOf(marker);
  if (start === -1) {
    log.push('zapret page: head marker NOT found — inserting at render start instead');
    const rstart = z.indexOf('render(page, app) {');
    const insertAt = z.indexOf('\n', z.indexOf('page.innerHTML', rstart));
    // safer: append a diagnostics card at the end of render: find 'this.refresh(app);' first occurrence
    const rf = z.indexOf('this.refresh(app);');
    if (rf !== -1) {
      const diag = `
    const diagBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const d = await habzap.zapretDiagnose();
      const rows = d.checks.map((c) => el('div', { class: 'row', style: 'gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)' },
        el('span', { style: 'color:' + (c.ok ? 'var(--lime)' : 'var(--err)') + ';font-weight:800;flex:none', text: c.ok ? '●' : '●' }),
        el('div', { style: 'min-width:0' },
          el('div', { style: 'font-weight:600', text: c.name }),
          el('div', { class: 't-xs muted', text: c.detail }))));
      app.modal('Диагностика Zapret' + (d.version ? ' — v' + d.version : ''), el('div', { class: 'col', style: 'gap:4px' }, rows), { width: 620 });
    }) }, icon('flask'), 'Диагностика Zapret');
`;
      z = z.slice(0, rf) + diag + z.slice(rf);
      fs.writeFileSync('src/renderer/js/pages/zapret.js', z, 'utf8');
      log.push('zapret page: diagnostics button inserted at refresh');
    } else log.push('zapret page: refresh marker not found');
  } else {
    // find the end of the head appendChild statement: the next ");" after start on the closing line
    const end = z.indexOf('));', start);
    const insertAfter = end + 3;
    const diag = `
    const diagBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const d = await habzap.zapretDiagnose();
      const rows = d.checks.map((c) => el('div', { class: 'row', style: 'gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)' },
        el('span', { style: 'color:' + (c.ok ? 'var(--lime)' : 'var(--err)') + ';font-weight:800;flex:none', text: '●' }),
        el('div', { style: 'min-width:0' },
          el('div', { style: 'font-weight:600', text: c.name }),
          el('div', { class: 't-xs muted', text: c.detail }))));
      app.modal('Диагностика Zapret' + (d.version ? ' — v' + d.version : ''), el('div', { class: 'col', style: 'gap:4px' }, rows), { width: 620 });
    }) }, icon('flask'), 'Диагностика Zapret');
`;
    z = z.slice(0, insertAfter) + diag + z.slice(insertAfter);
    fs.writeFileSync('src/renderer/js/pages/zapret.js', z, 'utf8');
    log.push('zapret page: diagnostics button after head');
  }
} else log.push('zapret page: exists');

console.log(log.join('\n'));