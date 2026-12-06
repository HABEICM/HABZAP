'use strict';
// HAB-id display: home profile card, settings, about, sidebar user block + copy buttons.
const fs = require('fs');
let n = 0;

// 1) HOME: profile card after the hero status — find home.js render and add a small block
let home = fs.readFileSync('src/renderer/js/pages/home.js', 'utf8');
if (!home.includes('hab-badge')) {
  // insert after the hero-status block appendChild
  const anchor = "el('div', { class: 'row' }, el('span', { class: 'ok', text: '●' }), el('span', { text: 'Всё работает' }))";
  const alt = 'hero-status';
  if (home.includes(alt)) {
    // find the hero-status appendChild and insert the badge right after the element creation is complex;
    // simpler: append the badge into the hero-status group via DOM after render — do it via the page id:
    home = home.replace(
      /(\}\)\);\s*\n)/,
      `$1    // HAB-id badge (inserted into hero-status group at runtime)\n`,
    );
    // append at end of render: a script that adds badge
    home = home.replace(/this\.refresh\(app\);\s*\n  \},/,
      `this.refresh(app);\n    this.addHabBadge(app);\n  },\n\n  addHabBadge(app) {\n    const hab = (app.settings && app.settings.habId) || null;\n    if (!hab) { setTimeout(() => this.addHabBadge(app), 3000); return; }\n    const grp = document.querySelector('[data-hero-status]');\n    if (!grp || grp.querySelector('.hab-badge')) return;\n    grp.appendChild(el('div', { class: 'hab-badge', style: 'display:inline-flex;align-items:center;gap:8px;margin-top:10px;padding:6px 14px;border-radius:999px;background:var(--ink3);border:1px solid var(--line2);font-size:12px' },\n      el('span', { class: 't-xs muted', text: 'Мой ID:' }),\n      el('span', { style: 'font-weight:700;color:var(--lime)', text: hab }),\n      (() => { const b = el('button', { class: 'btn btn-sm btn-ghost', style: 'height:24px;padding:0 8px;font-size:11px', text: 'копировать' }); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(hab); toast('ID скопирован', 'ok'); } catch { toast('Не удалось', 'err'); } }); return b; })()));\n  },`);
    n++;
    console.log('OK   home badge (runtime insert)');
  }
}
fs.writeFileSync('src/renderer/js/pages/home.js', home, 'utf8');

// 2) SETTINGS: HAB-id row in the top
let st = fs.readFileSync('src/renderer/js/pages/settings.js', 'utf8');
if (!st.includes('hab-id-row')) {
  const anchor = "el('div', { class: 't-h3', text: 'Оформление' })";
  if (st.includes(anchor)) {
    const habRow = "el('div', { class: 'panel card', id: 'hab-id-row' }, el('div', { class: 't-h3', text: 'Профиль' }), el('div', { class: 'hr' }), el('div', { class: 'row-between' }, el('div', {}, el('div', { class: 't', text: 'Мой ID' }), el('div', { class: 'd', text: 'Анонимный логин установки — показывайте его при обращении в поддержку' })), el('div', { class: 'row' }, el('span', { class: 'ver', id: 'settings-hab', text: (s.habId || 'HAB-????') }), (() => { const b = el('button', { class: 'btn btn-sm', onclick: async () => { try { await navigator.clipboard.writeText(s.habId || ''); toast('ID скопирован', 'ok'); } catch { toast('Не удалось', 'err'); } } }, 'Копировать'); return b; })())),\n    ";
    st = st.replace(anchor, habRow + anchor);
    fs.writeFileSync('src/renderer/js/pages/settings.js', st, 'utf8');
    n++;
    console.log('OK   settings hab row');
  }
}

// 3) SIDEBAR: user block under the nav
let idx = fs.readFileSync('src/renderer/index.html', 'utf8');
if (!idx.includes('side-user')) {
  idx = idx.replace(/(<\/nav>\s*)/,
    `$1    <div class="side-user" id="side-user" style="margin:14px 14px 0;padding:10px 12px;border-radius:12px;background:var(--ink3);border:1px solid var(--line);display:flex;align-items:center;gap:9px">
      <div style="width:30px;height:30px;border-radius:9px;background:var(--lime-dim);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--lime);font-size:11px;flex:none" id="side-hab-ix">?</div>
      <div style="min-width:0"><div style="font-size:12.5px;font-weight:700;color:var(--txt)" id="side-hab">HAB-…</div><div style="font-size:10.5px;color:var(--txt3)">ваша установка</div></div>
    </div>`);
  fs.writeFileSync('src/renderer/index.html', idx, 'utf8');
  n++;
  console.log('OK   sidebar user block');
}
console.log('done:', n);