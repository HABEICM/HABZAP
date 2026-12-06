'use strict';
const fs = require('fs');
let st = fs.readFileSync('src/renderer/js/pages/settings.js', 'utf8');

// Rebuild the broken theme section: hab-id-row became its own card BEFORE the theme card.
const broken = st.match(/const secTheme = el\('section', \{ class: 'panel card' \}, el\('div', \{ class: 'panel card', id: 'hab-id-row'[\s\S]*?this\.seasonRow\(app, s\)\);/);
if (!broken) { console.log('broken block not found'); process.exit(1); }
const fixed = [
  "const habCard = el('section', { class: 'panel card', id: 'hab-id-row' },",
  "      el('div', { class: 't-h3', text: 'Профиль' }), el('div', { class: 'hr' }),",
  "      el('div', { class: 'row-between' },",
  "        el('div', {}, el('div', { class: 't', text: 'Мой ID' }), el('div', { class: 'd', text: 'Анонимный логин установки — называйте его при обращении в поддержку' })),",
  "        el('div', { class: 'row' }, el('span', { class: 'ver', text: s.habId || 'HAB-????' }),",
  "          (() => { const b = el('button', { class: 'btn btn-sm', onclick: async () => { try { await navigator.clipboard.writeText(s.habId || ''); toast('ID скопирован', 'ok'); } catch { toast('Не удалось скопировать', 'err'); } } }, 'Копировать'); return b; })())));",
  "    const secTheme = el('section', { class: 'panel card' },",
  "      el('div', { class: 't-h3', text: 'Оформление' }), el('div', { class: 'hr' }), this.themeRow(app, s), this.seasonRow(app, s));",
].join('\n');
st = st.replace(broken[0], fixed);
fs.writeFileSync('src/renderer/js/pages/settings.js', st, 'utf8');
console.log('settings rebuilt');
// append habCard to page (find where secTheme is appended)
if (!st.includes('habCard)')) {
  st = st.replace(/page\.appendChild\(secTheme\);/, "page.appendChild(habCard);\n    page.appendChild(secTheme);");
  fs.writeFileSync('src/renderer/js/pages/settings.js', st, 'utf8');
  console.log('habCard appended before theme');
}