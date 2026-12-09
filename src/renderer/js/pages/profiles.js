'use strict';
// HABZAP Game profiles. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.profiles = {
  _q: '',
  _cat: 'all',

  render(page, app) {
    page.innerHTML = '';
    const detect = el('button', { class: 'btn' }, icon('activity'), 'Определить игру');
    detect.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      const p = await habzap.profilesDetect();
      const out = document.getElementById('detect-result'); if (!out) return;
      out.textContent = p ? `Обнаружена игра: ${p.name}` : 'Запущенных игр из профилей не найдено';
      out.style.color = p ? 'var(--lime)' : '';
    }));
    const exp = el('button', { class: 'btn btn-ghost btn-sm', onclick: async () => {
      const r = await habzap.profilesExport();
      if (r && r.ok) toast(`Экспортировано профилей: ${r.count}`, 'ok');
      else if (r && !r.canceled) toast(r.error || 'Ошибка экспорта', 'err');
    } }, icon('upload'), 'Экспорт');
    const imp = el('button', { class: 'btn btn-ghost btn-sm', onclick: async () => {
      const r = await habzap.profilesImport();
      if (r && r.ok) { toast(`Импортировано: ${r.imported}${r.skipped ? `, пропущено: ${r.skipped}` : ''}`, 'ok'); this.refresh(app); }
      else if (r && !r.canceled) toast(r.error || 'Ошибка импорта', 'err', 6000);
    } }, 'Импорт');
    const add = el('button', { class: 'btn btn-primary' }, icon('plus'), 'Добавить игру'); add.addEventListener('click', () => this.edit(app, null));
    page.appendChild(el('div', { class: 'head' },
      el('div', {}, el('div', { class: 't-display', text: 'Игровые профили' }), el('div', { class: 'sub', text: 'Профиль связывает игру со стратегией zapret. При обнаружении запущенной игры HABZAP может автоматически применить нужную стратегию.' })),
      el('div', { class: 'row wrap', style: 'gap:8px' }, detect, exp, imp, add)));

    // toolbar: search + categories + auto-switch toggle + detect status
    const search = el('input', { class: 'input', id: 'pr-search', placeholder: 'Поиск по названию…', style: 'flex:1;max-width:260px;height:36px', oninput: () => this.refresh(app) });
    const chips = el('div', { class: 'seg' });
    for (const [v, l] of [['all', 'Все'], ['builtin', 'Встроенные'], ['user', 'Мои']]) {
      const b = el('button', { class: this._cat === v ? 'active' : '', text: l });
      b.addEventListener('click', () => { this._cat = v; this.refresh(app); });
      chips.appendChild(b);
    }
    const autoCb = el('input', { type: 'checkbox' });
    autoCb.checked = !!(app.settings && app.settings.autoGameProfile);
    autoCb.addEventListener('change', async () => {
      await habzap.settingsSet({ autoGameProfile: autoCb.checked });
      await app.refreshSettings();
      toast(autoCb.checked ? 'Автопереключение стратегий для игр включено' : 'Автопереключение отключено', 'ok');
    });
    const autoWrap = el('label', { class: 'row', style: 'gap:8px;margin-left:auto;cursor:pointer' },
      el('span', { class: 't-sm muted', text: 'Автопереключение при запуске игры' }),
      el('label', { class: 'switch' }, autoCb, el('span', { class: 'track' })));
    page.appendChild(el('div', { class: 'row', style: 'gap:12px;margin-bottom:10px;flex-wrap:wrap' }, search, chips, autoWrap));
    page.appendChild(el('div', { class: 'detect-pill', style: 'margin-bottom:14px' },
      el('span', { id: 'detect-result', text: 'Автоопределение запущенной игры — по кнопке «Определить игру»' })));

    page.appendChild(el('div', { class: 'grid-auto', id: 'pr-grid' }));
    this.refresh(app);
  },

  async refresh(app) {
    const grid = document.getElementById('pr-grid'); if (!grid) return;
    grid.innerHTML = '';
    let profiles = [], conflicts = [];
    try {
      [profiles, conflicts] = await Promise.all([habzap.profilesList(), habzap.profilesConflicts()]);
    } catch (e) {
      grid.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:34px' },
        el('div', { style: 'color:var(--err);font-weight:700;margin-bottom:8px', text: 'Не удалось загрузить профили' }),
        el('div', { class: 't-sm muted', style: 'margin-bottom:14px', text: String(e.message || e) }),
        (() => { const b = el('button', { class: 'btn btn-sm btn-primary', text: 'Повторить загрузку' }); b.addEventListener('click', () => this.refresh(app)); return b; })()));
      return;
    }
    if (!profiles.length) {
      grid.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:44px 30px' },
        el('div', { class: 't-title', text: 'Профилей пока нет' }),
        el('div', { class: 't-sm muted', style: 'margin:8px 0 18px', text: 'Добавьте игру — HABZAP запомнит стратегию и подскажет её при запуске игры.' }),
        (() => { const b = el('button', { class: 'btn btn-primary' }, icon('plus'), 'Добавить игру'); b.addEventListener('click', () => this.edit(app, null)); return b; })()));
      return;
    }
    const q = (document.getElementById('pr-search')?.value || '').toLowerCase();
    const filtered = profiles.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (this._cat === 'all' || (this._cat === 'builtin' ? p.builtin : !p.builtin)));
    if (!filtered.length) {
      grid.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:30px', text: 'Ничего не найдено по текущему фильтру' }));
      return;
    }
    const conflictIds = new Set(conflicts.flatMap((c) => c.profiles));
    filtered.forEach((p) => {
      const initials = p.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      const cb = el('input', { type: 'checkbox' }); cb.checked = !!p.enabled;
      cb.addEventListener('change', async () => {
        if (cb.checked) { const r = await habzap.profileActivate(p.id); toast(r.ok ? `${p.name}: профиль активен` : r.error, r.ok ? 'ok' : 'err'); }
        else await habzap.profileUpsert({ ...p, enabled: false });
        this.refresh(app);
      });
      const runBtn = el('button', { class: 'btn btn-sm btn-primary', title: 'Запустить Zapret с этой стратегией', onclick: (e) => busy(e.currentTarget, async () => {
        const strat = p.strategy || (app.settings && app.settings.lastStrategy) || 'general.bat';
        const r = await habzap.zapretStart(strat);
        toast(r.ok ? `${p.name}: запущено (${strat.replace(/\.bat$/i, '')})` : r.error, r.ok ? 'ok' : 'err', 7000);
      }) }, icon('play'), 'Запуск');
      const dup = el('button', { class: 'icon-btn', title: 'Дублировать', onclick: async () => { const cp = { ...p, id: p.id + '-copy-' + Date.now().toString(36).slice(-4), name: p.name + ' (копия)', builtin: false, enabled: false }; await habzap.profileUpsert(cp); toast('Создана копия', 'ok'); this.refresh(app); } }, icon('copy'));
      const edit = el('button', { class: 'btn btn-sm', onclick: () => this.edit(app, p) }, icon('edit'), 'Настроить');
      const del = p.builtin ? el('span', { class: 'tag', text: 'встроенный' })
        : el('button', { class: 'icon-btn', title: 'Удалить', onclick: async () => { await habzap.profileRemove(p.id); toast('Профиль удалён', 'ok'); this.refresh(app); } }, icon('trash'));
      grid.appendChild(el('div', { class: `sc${p.enabled ? ' active' : ''}` },
        el('div', { class: 'n' }, el('span', { class: 'ix', text: initials }), el('span', { class: 't', text: p.name }),
          el('label', { class: 'switch', style: 'margin-left:auto', title: 'Включить профиль' }, cb, el('span', { class: 'track' }))),
        el('div', { class: 'd', text: p.description || 'Без описания' }),
        el('div', { class: 'kv', style: 'font-size:12px' },
          el('span', { class: 'k', text: 'Стратегия' }), el('span', { text: p.strategy || 'основная' }),
          el('span', { class: 'k', text: 'EXE' }), el('span', { class: 'mono', style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: p.exePath ? p.exePath.split('\\').pop() : '—' })),
        conflictIds.has(p.id) ? el('span', { class: 'tag', style: 'color:var(--warn);border-color:rgba(245,185,66,.4)', text: 'Конфликт стратегий' }) : null,
        el('div', { class: 'acts' }, runBtn, edit, dup, del)));
    });
  },

  edit(app, profile) {
    const isNew = !profile;
    const p = profile || { id: 'game-' + Date.now().toString(36), name: '', description: '', strategy: null, exePath: '', extraArgs: '', enabled: false, processHints: [] };
    const name = el('input', { class: 'input', value: p.name || '', placeholder: 'Название игры' });
    const desc = el('input', { class: 'input', value: p.description || '', placeholder: 'Описание (необязательно)' });
    const exe = el('input', { class: 'input mono', value: p.exePath || '', placeholder: 'C:\\Games\\...\\game.exe', readonly: '' });
    const hints = el('input', { class: 'input', value: (p.processHints || []).join(', '), placeholder: 'game.exe, launcher.exe' });
    const strategySel = el('select', { class: 'select' }, el('option', { value: '', text: '— основная стратегия HABZAP —' }));
    habzap.zapretList().then((list) => { for (const s of list) { const o = el('option', { value: s.file, text: s.title }); if (p.strategy === s.file) o.selected = true; strategySel.appendChild(o); } });
    const extra = el('input', { class: 'input', value: p.extraArgs || '', placeholder: 'Необязательно' });
    const pick = el('button', { class: 'btn', text: 'Выбрать…' });
    pick.addEventListener('click', async () => { const r = await habzap.pickExe(); if (!r.ok) return; exe.value = r.path; const base = r.path.split('\\').pop(); if (!name.value) name.value = base.replace(/\.exe$/i, ''); if (!hints.value) hints.value = base; });
    const cancel = el('button', { class: 'btn btn-ghost', onclick: () => app.closeModal(), text: 'Отмена' });
    const save = el('button', { class: 'btn btn-primary', text: 'Сохранить' });
    save.addEventListener('click', async () => {
      const upd = { ...p, name: name.value.trim(), description: desc.value.trim(), exePath: exe.value.trim(), processHints: hints.value.split(',').map((s) => s.trim()).filter(Boolean), strategy: strategySel.value || null, extraArgs: extra.value };
      const r = await habzap.profileUpsert(upd);
      if (!r.ok) { toast(r.error, 'err', 6000); return; }
      app.closeModal(); toast('Профиль сохранён', 'ok'); this.refresh(app);
    });
    app.modal(isNew ? 'Новый игровой профиль' : `Профиль: ${p.name}`, el('div', { class: 'form-col' },
      el('div', { class: 'form-grid' },
        el('div', { class: 'field' }, el('label', { text: 'Название' }), name),
        el('div', { class: 'field' }, el('label', { text: 'Описание' }), desc)),
      el('div', { class: 'field' }, el('label', { text: 'Исполняемый файл игры' }), el('div', { class: 'row' }, exe, pick)),
      el('div', { class: 'form-grid' },
        el('div', { class: 'field' }, el('label', { text: 'Процессы для автоопределения' }), hints),
        el('div', { class: 'field' }, el('label', { text: 'Стратегия zapret' }), strategySel)),
      el('div', { class: 'field' }, el('label', { text: 'Дополнительные параметры' }), extra),
      el('div', { class: 'actions' }, cancel, save)), { width: 600 });
  },
};