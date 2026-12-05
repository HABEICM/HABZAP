'use strict';
// Profiles page: search, category chips, duplicate (real actions only).
const fs = require('fs');
const f = 'src/renderer/js/pages/profiles.js';
let t = fs.readFileSync(f, 'utf8');
let n = 0;

// 1) search + category chips in the header
const headAnchor = "el('div', { class: 'row' }, el('span', { class: 't-sm muted', id: 'detect-result', text: 'Автоопределение — по нажатию' }), detect, add)));";
if (t.includes(headAnchor)) {
  t = t.replace(headAnchor, headAnchor + `
    page.appendChild(el('div', { class: 'row', style: 'gap:8px;margin:14px 0' },
      el('input', { class: 'input', id: 'pr-search', placeholder: 'Поиск по названию…', style: 'flex:1;max-width:280px;height:36px', oninput: () => this.refresh(app) }),
      el('button', { class: 'seg-btn btn-sm', 'data-cat': 'all', style: 'height:36px', onclick: (e) => this._cat = 'all' }, 'Все'),
      el('button', { class: 'seg-btn btn-sm', 'data-cat': 'builtin', style: 'height:36px', onclick: (e) => this._cat = 'builtin' }, 'Встроенные'),
      el('button', { class: 'seg-btn btn-sm', 'data-cat': 'user', style: 'height:36px', onclick: (e) => this._cat = 'user' }, 'Мои')));
    this._cat = this._cat || 'all';`);
  n++;
  console.log('OK   search + category chips');
} else console.log('MISS header anchor');

// 2) filtering in refresh
const gridAnchor = "grid.innerHTML = '';\n    const conflictIds";
if (t.includes(gridAnchor)) {
  t = t.replace(gridAnchor, "grid.innerHTML = '';\n    const q = (document.getElementById('pr-search')?.value || '').toLowerCase();\n    const cat = this._cat || 'all';\n    const filtered = profiles.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (cat === 'all' || (cat === 'builtin' ? p.builtin : !p.builtin)));\n    const conflictIds");
  // use filtered instead of profiles in forEach
  t = t.replace('profiles.forEach((p, i) => {', 'filtered.forEach((p, i) => {');
  // empty state
  t = t.replace("grid.innerHTML = '';", "grid.innerHTML = '';", );
  n++;
  console.log('OK   filtering in refresh');
} else console.log('MISS grid anchor');

// 3) duplicate button (non-builtin only)
const delBtn = "el('button', { class: 'icon-btn', title: 'Удалить', onclick:";
if (t.includes(delBtn)) {
  t = t.replace(delBtn, "el('button', { class: 'icon-btn', title: 'Дублировать', onclick: async () => { const c = { ...p, name: p.name + ' (копия)', enabled: false, builtin: false }; delete c.id; await habzap.profileUpsert(c); toast('Создана копия', 'ok'); this.refresh(app); } }, icon('edit')), el('button', { class: 'icon-btn', title: 'Удалить', onclick:");
  n++;
  console.log('OK   duplicate button');
} else console.log('MISS delete button anchor');

fs.writeFileSync(f, t, 'utf8');
console.log('done:', n);