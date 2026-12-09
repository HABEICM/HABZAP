'use strict';
// HABZAP 3.0 Home. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.home = {
  render(page, app) {
    page.innerHTML = '';
    const start = el('button', { class: 'btn btn-primary btn-lg' }, icon('play'), 'Запустить всё');
    start.addEventListener('click', (e) => busy(e.currentTarget, () => this.startAll(app)));
    const stop = el('button', { class: 'btn btn-lg' }, icon('stop'), 'Остановить всё');
    stop.addEventListener('click', (e) => busy(e.currentTarget, () => this.stopAll(app)));

    const hero = el('section', { class: 'hero panel' },
      el('img', { class: 'hero-mark', src: 'assets/brand/icon-512.png', alt: 'HABZAP', draggable: 'false' }),
      el('h1', {}, 'HAB', el('b', { text: 'ZAP' })),
      el('div', { class: 'sig', text: 'BY HABEICM' }),
      el('div', { class: 'hero-status', id: 'hero-status' }),
      el('div', { class: 'hero-actions' }, start, stop),
      el('div', { class: 'stats' },
        this.stat('Стратегия', 'h-strategy'), this.stat('Профиль', 'h-profile'),
        this.stat('Время работы', 'h-uptime'), this.stat('Последний запуск', 'h-last')));

    const netCheck = el('button', { class: 'btn btn-ghost btn-sm', style: 'margin-top:10px' }, icon('activity'), 'Проверить доступность сервисов');
    netCheck.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      const res = await habzap.zapretNetworkCheck();
      const box = document.getElementById('home-net-probes');
      if (!box) return;
      box.innerHTML = '';
      for (const p of res.results || []) {
        box.appendChild(el('span', { class: `net-chip ${p.ok ? 'ok' : 'err'}`, title: p.error || `HTTP ${p.status}` },
          el('i'), p.name, el('b', { text: p.ok ? `${p.ms} мс` : (p.error || 'ошибка') })));
      }
      toast(res.ok ? 'Все сервисы отвечают штатно' : 'Есть недоступные сервисы — попробуйте другую стратегию', res.ok ? 'ok' : 'warn', 5000);
    }));

    const rail = el('div', { class: 'rail' },
      this.comp('zapret', 'Zapret', 'Обход DPI · Discord · YouTube'),
      this.comp('tgproxy', 'Telegram Proxy', 'MTProto → WebSocket · локально'),
      el('section', { class: 'quick panel' },
        el('div', { class: 't-eyebrow', text: 'Быстрый старт' }),
        el('ol', {},
          el('li', { html: 'Выберите <b>стратегию</b> в карточке Zapret и нажмите <b>«Запустить всё»</b>' }),
          el('li', { html: 'Подтвердите права администратора — окно консоли не появится' }),
          el('li', { html: 'В разделе <b>Telegram Proxy</b> нажмите «Открыть в Telegram»' })),
        netCheck,
        el('div', { class: 'net-probes', id: 'home-net-probes' })));

    page.appendChild(el('div', { class: 'home' }, hero, rail));
    if (app.status) this.update(app, app.status);
    this.loadStrategies(app);
  },

  async loadStrategies(app) {
    const sel = document.getElementById('home-strategy');
    if (!sel) return;
    const list = await habzap.zapretList();
    for (const s of list) sel.appendChild(el('option', { value: s.file, text: s.title }));
    const chosen = app.settings.lastStrategy;
    const running = app.status && app.status.zapret && app.status.zapret.strategy;
    sel.value = chosen || running || 'general.bat';
    if (!app.settings.lastStrategy && chosen !== undefined) { /* first run: keep default */ }
    sel.onchange = async () => {
      await habzap.settingsSet({ lastStrategy: sel.value });
      toast('Стратегия сохранена: ' + sel.value.replace(/\.bat$/i, ''), 'ok');
      const st = app.status;
      if (st && st.zapret && st.zapret.running) {
        toast('Применение — перезапуск Zapret…', 'info');
        const r = await habzap.zapretRestart();
        if (r && r.ok) toast('Стратегия применена: ' + sel.value.replace(/\.bat$/i, ''), 'ok');
        else toast('Не удалось перезапустить: ' + ((r && r.error) || 'ошибка'), 'err', 6000);
      }
    };
  },

  stat(k, id) { return el('div', { class: 'stat' }, el('div', { class: 'k', text: k }), el('div', { class: 'v', id, text: '—' })); },

  comp(key, name, meta) {
    const startB = el('button', { class: 'btn btn-sm', onclick: async () => {
      const r = key === 'zapret' ? await habzap.zapretStart() : await habzap.tgwsStart();
      toast(r.ok ? `${name} запущен` : `${name}: ${r.error}`, r.ok ? 'ok' : 'err', 7000);
    } }, 'Запустить');
    const stopB = el('button', { class: 'btn btn-sm btn-ghost', onclick: async () => {
      const r = key === 'zapret' ? await habzap.zapretStop() : await habzap.tgwsStop();
      toast(r.ok ? `${name} остановлен` : `${name}: ${r.error}`, r.ok ? 'ok' : 'err');
    } }, 'Остановить');
    const open = el('button', { class: 'icon-btn', title: 'Открыть раздел', onclick: () => app.navigate(key === 'zapret' ? 'zapret' : 'tgproxy') }, icon('ext'));
    const meter = el('div', { class: 'meter' }, el('i'), el('i'), el('i'), el('i'), el('i'), el('i'));
    const body = [
      el('div', { class: 'comp-top' },
        el('div', { class: 'comp-ico' }, icon(key === 'zapret' ? 'zap' : 'send')),
        el('div', { style: 'min-width:0' }, el('div', { class: 'comp-name', text: name }), el('div', { class: 'comp-meta', id: 'comp-meta-' + key, text: meta })),
        el('span', { id: 'comp-badge-' + key, style: 'margin-left:auto;flex:none' })),
      meter,
    ];
    if (key === 'zapret') {
      // strategy picker right on the home card
      const sel = el('select', { class: 'select', id: 'home-strategy', style: 'height:30px;font-size:12.5px', onchange: async (e) => {
        await habzap.settingsSet({ lastStrategy: e.target.value });
        app.settings = await habzap.settingsGet();
        const running = app.status && app.status.zapret && app.status.zapret.running;
        if (running) {
          toast('Перезапускаю Zapret с выбранной стратегией…');
          const r = await habzap.zapretRestart(e.target.value);
          toast(r.ok ? `Стратегия применена: ${e.target.value.replace(/\.bat$/i, '')}` : r.error, r.ok ? 'ok' : 'err', 7000);
        } else toast(`Выбрана стратегия: ${e.target.value.replace(/\.bat$/i, '')} — нажмите «Запустить всё»`, 'ok', 4000);
      } });
      body.push(el('label', { class: 't-eyebrow', style: 'margin-top:2px', text: 'Стратегия' }), sel);
    }
    body.push(el('div', { class: 'comp-actions' }, startB, stopB, el('span', { style: 'flex:1' }), open));
    return el('section', { class: 'comp panel', id: 'comp-' + key }, ...body);
  },

  async startAll(app) {
    const sel = document.getElementById('home-strategy');
    const strategy = sel ? sel.value : undefined;
    if (strategy) await habzap.settingsSet({ lastStrategy: strategy });
    const tg = await habzap.tgwsStart();
    const zp = await habzap.zapretStart(strategy);
    if (zp.ok && tg.ok) { app.lastRunAt = Date.now(); toast('Всё работает — оба компонента запущены', 'ok'); return; }
    if (!tg.ok) {
      if (tg.code === 'PORT_BUSY' && tg.suggestedPort) {
        const yes = await app.confirm('Конфликт порта Telegram Proxy', tg.error + `\n\nПереключить Telegram Proxy на свободный порт ${tg.suggestedPort} и запустить?`, `Порт ${tg.suggestedPort}`, false);
        if (yes) { const r2 = await habzap.tgwsSetPort(tg.suggestedPort); toast(r2.ok ? `Telegram Proxy запущен на порту ${tg.suggestedPort}` : r2.error, r2.ok ? 'ok' : 'err', 7000); }
      } else toast('Telegram Proxy: ' + tg.error, 'err', 7000);
    }
    if (!zp.ok) {
      if (zp.code === 'EXTERNAL_RUNNING') {
        const yes = await app.confirm('Zapret уже запущен вне HABZAP', zp.error + '\n\nОстановить чужой экземпляр и запустить выбранную стратегию?', 'Остановить и запустить', true);
        if (yes) { await habzap.stopAll({ force: true }); const r = await habzap.zapretStart(strategy); toast(r.ok ? 'Zapret запущен' : r.error, r.ok ? 'ok' : 'err', 7000); app.lastRunAt = Date.now(); }
      } else toast('Zapret: ' + zp.error, 'err', 8000);
    }
  },

  async stopAll(app) {
    let force = false;
    if (app.status && app.status.zapret && app.status.zapret.external) force = await app.confirm('Остановить внешний Zapret?', 'Обнаружен zapret, запущенный вне HABZAP. Остановить и его?', 'Остановить всё', true);
    await habzap.stopAll({ force });
    toast('Компоненты остановлены', 'ok');
  },

  update(app, st) {
    const set = (id, v, on) => { const n = document.getElementById(id); if (n) { n.textContent = v; n.classList.toggle('on', !!on); } };
    const zs = st.zapret, tg = st.tgproxy;
    const hs = document.getElementById('hero-status');
    if (hs) {
      hs.innerHTML = '';
      let b, txt;
      if (zs.running && tg.listening) { b = badge('Всё работает', 'ok'); txt = 'Zapret и Telegram Proxy активны'; }
      else if (zs.running) { b = badge('Частично', 'warn'); txt = 'Zapret работает, Telegram Proxy остановлен'; }
      else if (tg.listening) { b = badge('Частично', 'warn'); txt = 'Telegram Proxy работает, Zapret остановлен'; }
      else if (zs.external) { b = badge('Вне HABZAP', 'info'); txt = 'Обнаружен zapret, запущенный другой программой'; }
      else { b = badge('Остановлено', ''); txt = 'Компоненты не запущены'; }
      hs.appendChild(b); hs.appendChild(el('span', { class: 'txt', text: txt }));
    }
    const running = zs.running;
    set('h-strategy', running ? (zs.strategy || '—') : 'не запущен', running);
    set('h-profile', st.activeProfile ? st.activeProfile.name : 'не выбран', !!st.activeProfile);
    set('h-uptime', running && zs.startedAt ? fmtUptime(Date.now() - zs.startedAt) : '—', running);
    set('h-last', fmtTime(app.lastRunAt), false);
    // keep the home strategy picker in sync with what is actually running
    // the select shows the CHOSEN strategy — the RUNNING one is displayed in the stat above

    const rows = [
      ['zapret', running, running ? (zs.strategy || '') : zs.external ? 'вне HABZAP' : 'остановлен', running ? badge('Работает', 'ok') : zs.external ? badge('Вне HABZAP', 'info') : badge('Остановлен', '')],
      ['tgproxy', tg.listening, tg.listening ? `${tg.host}:${tg.port}` : tg.running ? 'запускается…' : 'остановлен', tg.listening ? badge('Работает', 'ok') : tg.running ? badge('Запуск', 'warn') : badge('Остановлен', '')],
    ];
    for (const [key, on, meta, bd] of rows) {
      const card = document.getElementById('comp-' + key); if (!card) continue;
      card.classList.toggle('on', on);
      const m = document.getElementById('comp-meta-' + key); if (m) m.textContent = meta;
      const b = document.getElementById('comp-badge-' + key); if (b) { b.innerHTML = ''; b.appendChild(bd); }
    }
  },
};
