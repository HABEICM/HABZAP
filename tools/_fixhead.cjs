'use strict';
const fs = require('fs');
let t = fs.readFileSync('src/renderer/js/pages/support.js', 'utf8');
const lines = t.split('\n');
// find the head block: from 'const head = el' to the line before 'page.appendChild(head)'
const hi = lines.findIndex((l) => l.includes('const head = el'));
const ai = lines.findIndex((l) => l.includes('page.appendChild(head)'));
if (hi === -1 || ai === -1 || ai <= hi) { console.log('anchors not found', hi, ai); process.exit(1); }
const copyBtn = "(() => { const b = el('button', { class: 'btn btn-sm btn-ghost' }, icon('edit'), 'Копировать ID'); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(this._habId || ''); toast('ID скопирован', 'ok'); } catch { toast('Не удалось скопировать', 'err'); } }); return b; })()";
const ghLink = "(() => { const gh = el('a', { class: 'btn btn-ghost btn-sm', href: 'https://github.com/HABEICM/HABZAP', target: '_blank' }, icon('github'), 'GitHub HABZAP'); return gh; })()";
const block = [
  "    const head = el('div', { class: 'head' },",
  "      el('div', {},",
  "        el('div', { class: 't-display', text: 'Центр поддержки' }),",
  "        el('div', { class: 'sub', text: 'Опишите проблему — ответ придёт сюда же. Обычно отвечаю в течение суток.' }),",
  "        el('div', { class: 'row', style: 'gap:10px;margin-top:12px' },",
  "          el('span', { class: 'ver' }, 'Мой ID: ' + (this._habId || 'HAB-????')),",
  "          " + copyBtn + ")),",
  "      " + ghLink + ");",
];
lines.splice(hi, ai - hi, ...block);
t = lines.join('\n');
fs.writeFileSync('src/renderer/js/pages/support.js', t, 'utf8');
const { execSync } = require('child_process');
try { execSync('node --check src/renderer/js/pages/support.js', { stdio: 'pipe' }); console.log('support.js SYNTAX OK'); }
catch (e) { console.log('FAIL:', String(e.stderr).split('\n').slice(0, 3).join(' | ')); }