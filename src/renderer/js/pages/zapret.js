'use strict';
// HABZAP 3.0 Zapret page. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.zapret = {
  selected: null,

  render(page, app) {
    page.innerHTML = '';
    if (!this.selected) this.selected = app.settings.lastStrategy || 'general.bat';
    page.appendChild(this.head('Zapret', 'Обход DPI для Discord, YouTube и других сервисов. Оригинальные стратегии Flowseal — без изменений.'));

    const select = el('select', { class: 'select', id: 'zp-select', style: 'width:240px', onchange: (e) => { this.selected = e.target.value; } });
    const start = el('button', { class: 'btn btn-primary' }, icon('play'), 'Запустить'); start.addEventListener('click', (e) => busy(e.currentTarget, () => this.start(app, this.selected)));
    const restart = el('button', { class: 'btn' }, 'Перезапустить'); restart.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.zapretRestart(this.selected || undefined); toast(r.ok ? 'Перезапущено' : r.error, r.ok ? 'ok' : 'err', 7000); }));
    const stop = el('button', { class: 'btn btn-danger' }, icon('stop'), 'Остановить'); stop.addEventListener('click', (e) => busy(e.currentTarget, () => this.stop(app)));

    const control = el('section', { class: 'panel', style: 'padding:16px 18px' },
      el('div', { class: 'row-between wrap', style: 'gap:10px' },
        el('div', { class: 'row' }, select, start, restart, stop),
        el('div', { class: 'row' }, el('span', { id: 'zp-badge' }), el('span', { class: 't-sm muted', id: 'zp-detail' }))),
      el('div', { class: 'hr', style: 'margin:14px 0' }),
      el('div', { class: 'grid-2' },
        el('div', {}, el('div', { class: 't-sm muted', style: 'margin-bottom:8px', text: 'Game Filter — порты игр и сервисов > 1023' }), el('div', { class: 'seg', id: 'zp-gf' })),
        el('div', {}, el('div', { class: 't-sm muted', style: 'margin-bottom:8px', text: 'IPSet Filter — проверка IP по списку' }), el('div', { class: 'seg', id: 'zp-ipset' }))),
      el('div', { class: 'hr', style: 'margin:14px 0' }),
      el('div', { class: 'row-between' },
        el('span', { class: 't-sm muted', text: 'Вернуть Game Filter и IPSet к состоянию дистрибутива' }),
        el('button', { class: 'btn btn-sm', onclick: async () => { const r = await habzap.zapretRestore(); toast(r.ok ? 'Стандартные настройки восстановлены' : r.error, r.ok ? 'ok' : 'err'); 
    const diagBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const d = await habzap.zapretDiagnose();
      const rows = d.checks.map((c) => el('div', { class: 'row', style: 'gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)' },
        el('span', { style: 'color:' + (c.ok ? 'var(--lime)' : 'var(--err)') + ';font-weight:800;flex:none', text: c.ok ? '●' : '●' }),
        el('div', { style: 'min-width:0' },
          el('div', { style: 'font-weight:600', text: c.name }),
          el('div', { class: 't-xs muted', text: c.detail }))));
      app.modal('Диагностика Zapret' + (d.version ? ' — v' + d.version : ''), el('div', { class: 'col', style: 'gap:4px' }, rows), { width: 620 });
    }) }, icon('flask'), 'Диагностика Zapret');
this.refresh(app); } }, 'Восстановить стандартные настройки')));

    page.appendChild(control);
    page.appendChild(el('div', { class: 'gap' }));
    const toTest = el('button', { class: 'btn btn-sm' }, icon('flask'), 'Найти лучшую стратегию'); toTest.addEventListener('click', () => app.navigate('testing'));
    page.appendChild(el('div', { class: 'row-between', style: 'margin-bottom:10px' }, el('div', { class: 't-title', style: 'font-size:16px', text: 'Стратегии' }), toTest));
    page.appendChild(el('div', { class: 'grid-auto', id: 'zp-grid' }));
    this.refresh(app);
  },

  head(title, sub) {
    return el('div', { class: 'head' }, el('div', {}, el('div', { class: 't-display', text: title }), el('div', { class: 'sub', text: sub })));
  },

  async start(app, s) {
    const r = await habzap.zapretStart(s);
    if (r.ok) { app.lastRunAt = Date.now(); toast(`Zapret запущен: ${s}`, 'ok'); return; }
    if (r.code === 'EXTERNAL_RUNNING') {
      const yes = await app.confirm('Zapret уже запущен вне HABZAP', r.error + '\n\nОстановить его и запустить стратегию HABZAP?', 'Остановить и запустить', true);
      if (yes) { await habzap.zapretStop({ force: true }); const r2 = await habzap.zapretStart(s); toast(r2.ok ? `Запущено: ${s}` : r2.error, r2.ok ? 'ok' : 'err', 7000); app.lastRunAt = Date.now(); }
      return;
    }
    toast(r.error, 'err', 8000);
  },

  async stop(app) {
    let force = false;
    if (app.status && app.status.zapret && app.status.zapret.external) force = await app.confirm('Остановить внешний Zapret?', 'Обнаружен zapret вне HABZAP. Остановить и его?', 'Остановить всё', true);
    const r = await habzap.zapretStop({ force });
    toast(r.ok ? 'Zapret остановлен' : r.error, r.ok ? 'ok' : 'err');
  },

  async refresh(app) {
    const list = await habzap.zapretList();
    const st = await habzap.fullStatus();
    app.status = st;
    const select = document.getElementById('zp-select');
    if (select) { for (const s of list) select.appendChild(el('option', { value: s.file, text: s.title })); select.value = this.selected; }
    this.badge(st);
    const grid = document.getElementById('zp-grid');
    if (grid) {
      const active = st.zapret.running ? String(st.zapret.strategy || '').toLowerCase() : null;
      list.forEach((s, i) => {
        const isActive = active === s.file.toLowerCase();
        const chosen = s.file === this.selected && !isActive;
        const run = el('button', { class: 'btn btn-sm', onclick: () => habzap.zapretStart(s.file).then((r) => toast(r.ok ? `Запущено: ${s.title}` : r.error, r.ok ? 'ok' : 'err', 7000)) }, 'Запустить');
        const pick = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this.selected = s.file; if (select) select.value = s.file; toast(`Выбрана стратегия: ${s.title}`, 'ok'); this.refresh(app); } }, 'Выбрать');
        const tags = s.description.split(', ').filter(Boolean).slice(0, 3).map((t) => el('span', { class: 'tag' + (i === 0 ? ' lime' : ''), text: t }));
        grid.appendChild(el('div', { class: `sc${isActive || chosen ? ' active' : ''}` },
          el('div', { class: 'n' }, el('span', { class: 'ix', text: String(i + 1) }), el('span', { class: 't', text: s.title }), isActive ? badge('активна', 'ok') : null),
          el('div', { class: 'tags' }, ...tags),
          el('div', { class: 'acts' }, run, pick)));
      });
    }
    this.segApply('zp-gf', ['disabled', 'tcp', 'udp', 'all'], { disabled: 'Выкл', tcp: 'TCP', udp: 'UDP', all: 'TCP + UDP' }, st.zapret.gameFilter.mode, async (m, done) => {
      const wasRunning = st.zapret.running;
      const r = await habzap.gameFilterSet(m);
      if (!r || !r.ok) { toast(r && r.error || 'Не удалось применить', 'err'); done(false); return; }
      if (wasRunning) {
        toast('Применение — перезапуск Zapret…', 'info');
        const rs = await habzap.zapretRestart();
        if (!rs || !rs.ok) { toast('Не удалось перезапустить: ' + ((rs && rs.error) || 'ошибка'), 'err', 6000); done(false, st.zapret.gameFilter.mode); return; }
        toast('Game Filter применён: ' + m, 'ok');
      } else toast('Game Filter сохранён: ' + m, 'ok');
      const fresh = await habzap.fullStatus(); app.status = fresh;
      done(true, fresh.zapret.gameFilter.mode);
    });
    this.segApply('zp-ipset', ['none', 'loaded', 'any'], { none: 'none', loaded: 'loaded', any: 'any' }, st.zapret.ipset, async (m, done) => {
      const wasRunning = st.zapret.running;
      const r = await habzap.ipsetSet(m);
      if (!r || !r.ok) { toast(r && r.error || 'Не удалось применить', 'err'); done(false); return; }
      if (wasRunning) {
        toast('Применение — перезапуск Zapret…', 'info');
        const rs = await habzap.zapretRestart();
        if (!rs || !rs.ok) { toast('Не удалось перезапустить: ' + ((rs && rs.error) || 'ошибка'), 'err', 6000); done(false, st.zapret.ipset); return; }
        toast('IPSet применён: ' + m, 'ok');
      } else toast('IPSet сохранён: ' + m, 'ok');
      const fresh = await habzap.fullStatus(); app.status = fresh;
      done(true, fresh.zapret.ipset);
    });
  },

  badge(st) {
    const b = document.getElementById('zp-badge'); const d = document.getElementById('zp-detail');
    if (b) { b.innerHTML = ''; b.appendChild(st.zapret.running ? badge('Работает', 'ok') : st.zapret.external ? badge('Вне HABZAP', 'info') : badge('Остановлен', '')); }
    if (d) d.textContent = st.zapret.running ? `${st.zapret.strategy || ''} · процессов: ${(st.zapret.processes || []).length}` : (st.zapret.external ? 'другой экземпляр zapret' : '');
  },

  seg(id, modes, labels, current, onPick) {
    const box = document.getElementById(id); if (!box) return;
    box.innerHTML = '';
    for (const m of modes) box.appendChild(el('button', { class: m === current ? 'active' : '', onclick: () => onPick(m), text: labels[m] || m }));
  },

  /** Segmented control with instant optimistic highlight + applying state + server confirmation. */
  segApply(id, modes, labels, current, onPick) {
    const box = document.getElementById(id); if (!box) return;
    box.innerHTML = '';
    let busyMode = null;
    const paint = (activeMode, state) => {
      box.innerHTML = '';
      for (const m of modes) {
        const b = el('button', { text: labels[m] || m });
        if (state === 'applying' && m === activeMode) { b.className = 'applying'; b.disabled = true; b.title = 'Применение…'; }
        else if (state === 'error' && m === activeMode) { b.className = 'failed'; b.title = 'Ошибка — попробуйте ещё раз'; }
        else b.className = m === activeMode ? 'active' : '';
        b.addEventListener('click', () => { if (busyMode) return; busyMode = m; paint(m, 'applying'); try { onPick(m, (ok, finalMode) => { busyMode = null; paint(ok ? (finalMode || m) : current, ok ? 'done' : 'error'); }); } catch (e) { busyMode = null; paint(current, 'error'); toast('Ошибка: ' + (e.message || e), 'err'); } });
        box.appendChild(b);
      }
    };
    paint(current, 'idle');
  },

  update(app, st) { this.badge(st); },
};
