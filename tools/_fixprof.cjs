'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/renderer/js/pages/profiles.js', 'utf8');
const lines = t.split('\r\n');
// find the broken line (contains 'Дублировать')
const idx = lines.findIndex((l) => l.includes('Дублировать'));
if (idx === -1) { console.log('broken line not found'); process.exit(1); }
lines[idx] = "        el('div', { class: 'actions' }, el('button', { class: 'btn btn-sm', onclick: () => this.edit(app, p) }, icon('edit'), 'Настроить'), el('button', { class: 'icon-btn', title: 'Дублировать', onclick: async () => { const cp = { ...p, name: p.name + ' (копия)', enabled: false }; await habzap.profileUpsert(cp); toast('Создана копия', 'ok'); this.refresh(app); } }, icon('edit')), p.builtin ? el('span', { class: 'tag', text: 'встроенный' }) : el('button', { class: 'icon-btn', title: 'Удалить', onclick: async () => { await habzap.profileRemove(p.id); toast('Профиль удалён', 'ok'); this.refresh(app); } }, icon('trash'))));";
fs.writeFileSync('src/renderer/js/pages/profiles.js', lines.join('\r\n'), 'utf8');
console.log('row fixed at line', idx + 1);