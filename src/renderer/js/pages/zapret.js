'use strict';
// HABZAP 3.0 Zapret page. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.zapret = {
  selected: null,
  _q: '',
  _tag: 'all',

  render(page, app) {
    page.innerHTML = '';
    if (!this.selected) this.selected = app.settings.lastStrategy || 'general.bat';
    page.appendChild(this.head('Zapret', 'Обход DPI для Discord, YouTube и других сервисов. Оригинальные стратегии Flowseal — без изменений.'));

    const select = el('select', { class: 'select', id: 'zp-select', style: 'width:240px', onchange: (e) => { this.selected = e.target.value; } });
    const start = el('button', { class: 'btn btn-primary' }, icon('play'), 'Запустить'); start.addEventListener('click', (e) => busy(e.currentTarget, () => this.start(app, this.selected)));
    const restart = el('button', { class: 'btn' }, 'Перезапустить'); restart.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.zapretRestart(this.selected || undefined); toast(r.ok ? 'Перезапущено' : r.error, r.ok ? 'ok' : 'err', 7000); }));
    const stop = el('button', { class: 'btn btn-danger' }, icon('stop'), 'Остановить'); stop.addEventListener('click', (e) => busy(e.currentTarget, () => this.stop(app)));

    const restoreBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const r = await habzap.zapretRestore();
      toast(r.ok ? 'Стандартные настройки восстановлены' : r.error, r.ok ? 'ok' : 'err');
      this.refresh(app);
    }) }, 'Восстановить стандартные настройки');

    const diagBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const d = await habzap.zapretDiagnose();
      const rows = d.checks.map((c) => el('div', { class: 'row', style: 'gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line)' },
        el('span', { style: 'color:' + (c.ok ? 'var(--lime)' : 'var(--err)') + ';font-weight:800;flex:none', text: '●' }),
        el('div', { style: 'min-width:0' },
          el('div', { style: 'font-weight:600', text: c.name }),
          el('div', { class: 't-xs muted', text: c.detail }))));
      app.modal('Диагностика Zapret' + (d.version ? ' — v' + d.version : ''), el('div', { class: 'col', style: 'gap:4px' }, ...rows), { width: 620 });
    }) }, icon('flask'), 'Диагностика Zapret');

    const netBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const res = await habzap.zapretNetworkCheck();
      const box = document.getElementById('zp-net-probes');
      if (!box) return;
      if (Pages.home && Pages.home.renderProbeCards) Pages.home.renderProbeCards(box, res.results || []);
      else {
        box.innerHTML = '';
        for (const p of res.results || []) {
          box.appendChild(el('span', { class: `net-chip ${p.ok ? 'ok' : 'err'}`, title: p.error || `HTTP ${p.status}` },
            el('i'), p.name, el('b', { text: p.ok ? `${p.ms} мс` : (p.error || 'ошибка') })));
        }
      }
      toast(res.ok ? 'Все ключевые сервисы доступны' : 'Часть сервисов недоступна — попробуйте другую стратегию', res.ok ? 'ok' : 'warn', 5000);
    }) }, icon('activity'), 'Проверить сеть');

    const control = el('section', { class: 'panel', style: 'padding:16px 18px' },
      el('div', { class: 'row-between wrap', style: 'gap:10px' },
        el('div', { class: 'row wrap', style: 'gap:8px' }, select, start, restart, stop),
        el('div', { class: 'row' }, el('span', { id: 'zp-badge' }), el('span', { class: 't-sm muted', id: 'zp-detail' }))),
      el('div', { class: 'hr', style: 'margin:14px 0' }),
      el('div', { class: 'grid-2' },
        el('div', {}, el('div', { class: 't-sm muted', style: 'margin-bottom:8px', text: 'Game Filter — порты игр и сервисов > 1023' }), el('div', { class: 'seg', id: 'zp-gf' })),
        el('div', {}, el('div', { class: 't-sm muted', style: 'margin-bottom:8px', text: 'IPSet Filter — проверка IP по списку' }), el('div', { class: 'seg', id: 'zp-ipset' }))),
      el('div', { class: 'hr', style: 'margin:14px 0' }),
      el('div', { class: 'row-between wrap', style: 'gap:10px' },
        el('span', { class: 't-sm muted', text: 'Проверка доступности сервисов и диагностика файлов компонента' }),
        el('div', { class: 'row wrap', style: 'gap:8px' }, netBtn, diagBtn, restoreBtn)),
      el('div', { class: 'net-probes', id: 'zp-net-probes' }));

    page.appendChild(control);
    page.appendChild(el('div', { class: 'gap' }));

    const search = el('input', {
      class: 'input',
      id: 'zp-search',
      placeholder: 'Фильтр стратегий (ALT, FAKE TLS, Discord…)',
      value: this._q,
      style: 'max-width:300px;height:32px',
      oninput: (e) => { this._q = e.target.value; this.renderGrid(); },
    });
    const toTest = el('button', { class: 'btn btn-sm' }, icon('flask'), 'Найти лучшую стратегию');
    toTest.addEventListener('click', () => app.navigate('testing'));

    const chipRow = el('div', { class: 'filter-chips', id: 'zp-chips' });
    for (const [id, lbl] of [['all', 'Все'], ['alt', 'ALT'], ['fake', 'FAKE TLS'], ['simple', 'SIMPLE / МГТС']]) {
      const cb = el('button', { class: 'f-chip' + (this._tag === id ? ' on' : ''), text: lbl });
      cb.addEventListener('click', () => {
        this._tag = id;
        chipRow.querySelectorAll('.f-chip').forEach((x, idx) => x.classList.toggle('on', ['all', 'alt', 'fake', 'simple'][idx] === id));
        this.renderGrid();
      });
      chipRow.appendChild(cb);
    }

    page.appendChild(el('div', { class: 'row-between wrap', style: 'margin-bottom:10px;gap:10px' },
      el('div', { class: 'row wrap', style: 'gap:10px' },
        el('div', { class: 't-title', style: 'font-size:16px', text: 'Стратегии' }),
        el('span', { class: 'tag lime', id: 'zp-count', text: '…' }),
        chipRow),
      el('div', { class: 'row wrap', style: 'gap:8px' }, search, toTest)));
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
    const [list, st] = await Promise.all([habzap.zapretList(), habzap.fullStatus()]);
    app.status = st;
    this._list = list;
    this._app = app;
    const select = document.getElementById('zp-select');
    if (select) {
      select.innerHTML = '';
      for (const s of list) select.appendChild(el('option', { value: s.file, text: s.title }));
      if (this.selected && list.some((s) => s.file === this.selected)) select.value = this.selected;
    }
    this.badge(st);
    this.renderGrid();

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

  renderGrid() {
    const grid = document.getElementById('zp-grid');
    if (!grid || !this._list) return;
    grid.innerHTML = '';
    const st = (this._app && this._app.status) || { zapret: {} };
    const select = document.getElementById('zp-select');
    const q = (this._q || '').trim().toLowerCase();
    let list = q ? this._list.filter((s) => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) : this._list;
    if (this._tag === 'alt') list = list.filter((s) => /\balt\b/i.test(s.title));
    else if (this._tag === 'fake') list = list.filter((s) => /fake\s*tls/i.test(s.title));
    else if (this._tag === 'simple') list = list.filter((s) => /simple|мгтс|mgts/i.test(s.title));
    const cnt = document.getElementById('zp-count');
    if (cnt) cnt.textContent = `${list.length} из ${this._list.length}`;
    if (!list.length) {
      grid.appendChild(el('div', { class: 'panel card muted t-sm', style: 'grid-column:1/-1;text-align:center', text: 'Стратегии по фильтру не найдены' }));
      return;
    }
    const active = st.zapret.running ? String(st.zapret.strategy || '').toLowerCase() : null;
    list.forEach((s, i) => {
      const isActive = active === s.file.toLowerCase();
      const chosen = s.file === this.selected && !isActive;
      const run = el('button', { class: 'btn btn-sm btn-primary', onclick: (e) => busy(e.currentTarget, () => this.start(this._app, s.file)) }, 'Запустить');
      const pick = el('button', { class: 'btn btn-sm btn-ghost', onclick: async () => {
        this.selected = s.file;
        if (select) select.value = s.file;
        await habzap.settingsSet({ lastStrategy: s.file });
        toast(`Выбрана стратегия: ${s.title}`, 'ok');
        this.renderGrid();
      } }, 'Выбрать');
      const tags = s.description.split(', ').filter(Boolean).slice(0, 3).map((t) => el('span', { class: 'tag' + (i === 0 ? ' lime' : ''), text: t }));
      grid.appendChild(el('div', { class: `sc${isActive || chosen ? ' active' : ''}` },
        el('div', { class: 'n' }, el('span', { class: 'ix', text: String(i + 1) }), el('span', { class: 't', text: s.title }), isActive ? badge('активна', 'ok') : null),
        el('div', { class: 'tags' }, ...tags),
        el('div', { class: 'acts' }, run, pick)));
    });
  },

  badge(st) {
    const b = document.getElementById('zp-badge'); const d = document.getElementById('zp-detail');
    if (b) { b.innerHTML = ''; b.appendChild(st.zapret.running ? badge('Работает', 'ok') : st.zapret.external ? badge('Вне HABZAP', 'info') : badge('Остановлен', '')); }
    if (d) d.textContent = st.zapret.running ? `${st.zapret.strategy || ''} · процессов: ${(st.zapret.processes || []).length}` : (st.zapret.external ? 'другой экземпляр zapret' : '');
  },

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
