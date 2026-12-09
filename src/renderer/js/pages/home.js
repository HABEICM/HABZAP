'use strict';
// HABZAP 3.0 Aurora Home: central power switch, component tiles, quick actions, network health.
// Created by HABEICM.
window.Pages = window.Pages || {};

Pages.home = {
  _busy: false,

  render(page, app) {
    page.innerHTML = '';

    const powerBtn = el('button', { class: 'power-btn', id: 'home-power', title: 'Включить или остановить всё' },
      el('span', { class: 'ring' }),
      icon('power'));
    powerBtn.addEventListener('click', () => this.toggleAll(app));

    const powerCard = el('section', { class: 'power-card panel', id: 'power-card' },
      el('div', { class: 'power-top' },
        el('div', { class: 'power-greet', text: 'HABZAP · Единое управление' }),
        el('span', { id: 'hero-badge' })),
      el('div', { class: 'power-main' },
        powerBtn,
        el('div', { class: 'power-info' },
          el('div', { class: 'power-state', id: 'power-state', html: 'Готов к <em>запуску</em>' }),
          el('div', { class: 'power-desc', id: 'power-desc', text: 'Нажмите на кнопку питания, чтобы одновременно запустить Zapret и Telegram Proxy.' }),
          el('div', { class: 'power-hint' }, el('span', { text: 'Быстрый поиск и команды:' }), el('kbd', { text: 'Ctrl K' })))),
      el('div', { class: 'power-stats' },
        this.stat('Стратегия', 'h-strategy'),
        this.stat('Профиль', 'h-profile'),
        this.stat('Время работы', 'h-uptime'),
        this.stat('TG Proxy', 'h-tgport')));

    const netBtn = el('button', { class: 'btn btn-sm', id: 'home-net-btn' }, icon('wifi'), 'Проверить сеть');
    netBtn.addEventListener('click', (e) => busy(e.currentTarget, () => this.runNetCheck()));
    const healthCard = el('section', { class: 'health panel' },
      el('div', { class: 'row-between wrap', style: 'gap:10px' },
        el('div', {},
          el('div', { class: 't-h3', text: 'Состояние сети' }),
          el('div', { class: 't-xs muted', text: 'Проверка доступности Discord, YouTube, Telegram Web и Cloudflare' })),
        netBtn),
      el('div', { class: 'net-probes', id: 'home-net-probes' },
        el('span', { class: 't-xs muted-2', text: 'Нажмите «Проверить сеть» для реального замера задержки.' })));

    const leftCol = el('div', { class: 'col', style: 'gap:14px;min-width:0' }, powerCard, healthCard);

    const tileCol = el('div', { class: 'tile-col' },
      this.compTile(app, 'zapret', 'Zapret', 'Обход DPI · Discord · YouTube'),
      this.compTile(app, 'tgproxy', 'Telegram Proxy', 'MTProto → WebSocket · локально'),
      el('div', { class: 'quick-grid' },
        this.qa('flask', 'Найти стратегию', 'Автотест по сайтам', () => app.navigate('testing')),
        this.qa('game', 'Игровые профили', 'Автосмена под игры', () => app.navigate('profiles')),
        this.qa('help', 'Поддержка', 'Тикеты и помощь', () => app.navigate('support')),
        this.qa('refresh', 'Обновления', 'Проверка версий', () => app.navigate('updates'))));

    page.appendChild(el('div', { class: 'home2' }, leftCol, tileCol));

    if (app.status) this.update(app, app.status);
    this.loadStrategies(app);
  },

  stat(k, id) {
    return el('div', { class: 'stat' }, el('div', { class: 'k', text: k }), el('div', { class: 'v', id, text: '—' }));
  },

  qa(ico, title, desc, onClick) {
    return el('button', { class: 'qa', onclick: onClick },
      el('div', { class: 'qi' }, icon(ico)),
      el('div', { style: 'min-width:0' }, el('div', { class: 'qt', text: title }), el('div', { class: 'qd', text: desc })));
  },

  compTile(app, key, name, meta) {
    const swInput = el('input', { type: 'checkbox', id: 'tile-sw-' + key });
    swInput.addEventListener('change', async () => {
      swInput.disabled = true;
      try {
        if (swInput.checked) {
          if (key === 'zapret') {
            const r = await habzap.zapretStart(app.settings.lastStrategy);
            if (r.ok) toast('Zapret запущен', 'ok');
            else if (r.code === 'EXTERNAL_RUNNING') {
              const yes = await app.confirm('Zapret уже запущен вне HABZAP', r.error + '\n\nОстановить внешний экземпляр и запустить стратегию HABZAP?', 'Остановить и запустить', true);
              if (yes) { await habzap.zapretStop({ force: true }); const r2 = await habzap.zapretStart(app.settings.lastStrategy); toast(r2.ok ? 'Zapret запущен' : r2.error, r2.ok ? 'ok' : 'err', 7000); }
            } else toast('Zapret: ' + r.error, 'err', 7000);
          } else {
            const r = await habzap.tgwsStart();
            if (r.ok) toast('Telegram Proxy запущен', 'ok');
            else if (r.code === 'PORT_BUSY' && r.suggestedPort) {
              const yes = await app.confirm('Конфликт порта Telegram Proxy', r.error + `\n\nПереключить прокси на свободный порт ${r.suggestedPort} и запустить?`, `Порт ${r.suggestedPort}`);
              if (yes) { const r2 = await habzap.tgwsSetPort(r.suggestedPort); toast(r2.ok ? `TG Proxy запущен на порту ${r.suggestedPort}` : r2.error, r2.ok ? 'ok' : 'err', 7000); }
            } else toast('Telegram Proxy: ' + r.error, 'err', 7000);
          }
        } else {
          if (key === 'zapret') {
            let force = false;
            if (app.status && app.status.zapret && app.status.zapret.external) {
              force = await app.confirm('Остановить внешний Zapret?', 'Обнаружен zapret вне HABZAP. Остановить и его?', 'Остановить всё', true);
            }
            const r = await habzap.zapretStop({ force });
            toast(r.ok ? 'Zapret остановлен' : r.error, r.ok ? 'ok' : 'err');
          } else {
            const r = await habzap.tgwsStop();
            toast(r.ok ? 'Telegram Proxy остановлен' : r.error, r.ok ? 'ok' : 'err');
          }
        }
      } finally {
        swInput.disabled = false;
      }
    });

    const open = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => app.navigate(key === 'zapret' ? 'zapret' : 'tgproxy') }, 'Подробнее', icon('ext'));
    const body = [
      el('div', { class: 'ctile-top' },
        el('div', { class: 'ctile-ico' }, icon(key === 'zapret' ? 'zap' : 'send')),
        el('div', { style: 'min-width:0;flex:1' },
          el('div', { class: 'ctile-name', text: name }),
          el('div', { class: 'ctile-meta', id: 'comp-meta-' + key, text: meta })),
        el('label', { class: 'switch', title: 'Включить / выключить' }, swInput, el('span', { class: 'track' }))),
    ];

    if (key === 'zapret') {
      const sel = el('select', { class: 'select', id: 'home-strategy' });
      body.push(el('div', { class: 'ctile-row' }, sel, open));
    } else {
      const openTg = el('button', { class: 'btn btn-sm', onclick: async () => {
        const link = await habzap.tgwsLink();
        if (!link) return toast('Ссылка ещё не готова', 'warn');
        const r = await habzap.tgwsOpenInTelegram(link);
        if (!r || !r.ok) toast((r && r.error) || 'Не удалось открыть Telegram', 'err');
      } }, icon('send'), 'Открыть в Telegram');
      body.push(el('div', { class: 'ctile-row' }, openTg, el('span', { style: 'flex:1' }), open));
    }

    return el('section', { class: 'ctile panel', id: 'comp-' + key }, ...body);
  },

  async loadStrategies(app) {
    const sel = document.getElementById('home-strategy');
    if (!sel) return;
    const list = await habzap.zapretList();
    sel.innerHTML = '';
    for (const s of list) sel.appendChild(el('option', { value: s.file, text: s.title }));
    const chosen = app.settings.lastStrategy;
    const running = app.status && app.status.zapret && app.status.zapret.strategy;
    sel.value = chosen || running || 'general.bat';
    sel.onchange = async () => {
      await habzap.settingsSet({ lastStrategy: sel.value });
      app.settings.lastStrategy = sel.value;
      toast('Стратегия сохранена: ' + sel.value.replace(/\.bat$/i, ''), 'ok');
      const st = app.status;
      if (st && st.zapret && st.zapret.running) {
        toast('Применение — перезапуск Zapret…', 'info');
        const r = await habzap.zapretRestart(sel.value);
        if (r && r.ok) toast('Стратегия применена: ' + sel.value.replace(/\.bat$/i, ''), 'ok');
        else toast('Не удалось перезапустить: ' + ((r && r.error) || 'ошибка'), 'err', 6000);
      }
    };
  },

  async runNetCheck() {
    const res = await habzap.zapretNetworkCheck();
    const box = document.getElementById('home-net-probes');
    if (!box) return;
    box.innerHTML = '';
    for (const p of res.results || []) {
      box.appendChild(el('span', { class: `net-chip ${p.ok ? 'ok' : 'err'}`, title: p.error || `HTTP ${p.status}` },
        el('i'), p.name, el('b', { text: p.ok ? `${p.ms} мс` : (p.error || 'ошибка') })));
    }
    toast(res.ok ? 'Все сервисы отвечают штатно' : 'Есть недоступные сервисы — попробуйте другую стратегию', res.ok ? 'ok' : 'warn', 5000);
  },

  async toggleAll(app) {
    if (this._busy) return;
    const btn = document.getElementById('home-power');
    const isOn = !!(app.status && app.status.allRunning);
    this._busy = true;
    if (btn) btn.classList.add('busy');
    try {
      if (isOn) {
        let force = false;
        if (app.status && app.status.zapret && app.status.zapret.external) {
          force = await app.confirm('Остановить внешний Zapret?', 'Обнаружен zapret, запущенный вне HABZAP. Остановить и его?', 'Остановить всё', true);
        }
        await habzap.stopAll({ force });
        toast('Компоненты остановлены', 'ok');
      } else {
        const sel = document.getElementById('home-strategy');
        const strategy = sel ? sel.value : app.settings.lastStrategy;
        if (strategy) await habzap.settingsSet({ lastStrategy: strategy });
        const tg = await habzap.tgwsStart();
        const zp = await habzap.zapretStart(strategy);
        if (zp.ok && tg.ok) {
          app.lastRunAt = Date.now();
          toast('Всё работает — Zapret и Telegram Proxy активны', 'ok');
        } else {
          if (!tg.ok) {
            if (tg.code === 'PORT_BUSY' && tg.suggestedPort) {
              const yes = await app.confirm('Конфликт порта Telegram Proxy', tg.error + `\n\nПереключить Telegram Proxy на свободный порт ${tg.suggestedPort} и запустить?`, `Порт ${tg.suggestedPort}`, false);
              if (yes) { const r2 = await habzap.tgwsSetPort(tg.suggestedPort); toast(r2.ok ? `Telegram Proxy запущен на порту ${r2.suggestedPort}` : r2.error, r2.ok ? 'ok' : 'err', 7000); }
            } else toast('Telegram Proxy: ' + tg.error, 'err', 7000);
          }
          if (!zp.ok) {
            if (zp.code === 'EXTERNAL_RUNNING') {
              const yes = await app.confirm('Zapret уже запущен вне HABZAP', zp.error + '\n\nОстановить чужой экземпляр и запустить выбранную стратегию?', 'Остановить и запустить', true);
              if (yes) { await habzap.stopAll({ force: true }); const r = await habzap.zapretStart(strategy); toast(r.ok ? 'Zapret запущен' : r.error, r.ok ? 'ok' : 'err', 7000); app.lastRunAt = Date.now(); }
            } else toast('Zapret: ' + zp.error, 'err', 8000);
          }
        }
      }
    } finally {
      this._busy = false;
      if (btn) btn.classList.remove('busy');
    }
  },

  update(app, st) {
    const zs = st.zapret || {}, tg = st.tgproxy || {};
    const running = !!zs.running;
    const allOn = !!(running && tg.listening);
    const partOn = !allOn && (running || tg.listening);

    const card = document.getElementById('power-card');
    const pbtn = document.getElementById('home-power');
    if (card) card.classList.toggle('on', allOn || partOn);
    if (pbtn) pbtn.classList.toggle('on', allOn);

    const hb = document.getElementById('hero-badge');
    if (hb) {
      hb.innerHTML = '';
      if (allOn) hb.appendChild(badge('Всё работает', 'ok'));
      else if (partOn) hb.appendChild(badge('Частично', 'warn'));
      else if (zs.external) hb.appendChild(badge('Вне HABZAP', 'info'));
      else hb.appendChild(badge('Остановлено', ''));
    }

    const ps = document.getElementById('power-state');
    const pd = document.getElementById('power-desc');
    if (ps && pd) {
      if (allOn) {
        ps.innerHTML = 'Защита <em>активна</em>';
        pd.textContent = `Zapret (${(zs.strategy || '').replace(/\.bat$/i, '')}) и Telegram Proxy работают штатно.`;
      } else if (running) {
        ps.innerHTML = 'Zapret <em>работает</em>';
        pd.textContent = 'Обход DPI включён. Telegram Proxy сейчас остановлен.';
      } else if (tg.listening) {
        ps.innerHTML = 'Proxy <em>работает</em>';
        pd.textContent = `Telegram Proxy слушает ${tg.host}:${tg.port}. Zapret сейчас остановлен.`;
      } else if (zs.external) {
        ps.innerHTML = 'Внешний <em>Zapret</em>';
        pd.textContent = 'Обнаружен zapret, запущенный другой программой. Вы можете остановить его или перехватить управление.';
      } else {
        ps.innerHTML = 'Готов к <em>запуску</em>';
        pd.textContent = 'Нажмите на кнопку питания, чтобы одновременно запустить Zapret и Telegram Proxy.';
      }
    }

    const set = (id, v, on) => { const n = document.getElementById(id); if (n) { n.textContent = v; n.classList.toggle('on', !!on); } };
    set('h-strategy', running ? (zs.strategy || '—').replace(/\.bat$/i, '') : 'не запущен', running);
    set('h-profile', st.activeProfile ? st.activeProfile.name : 'не выбран', !!st.activeProfile);
    set('h-uptime', running && zs.startedAt ? fmtUptime(Date.now() - zs.startedAt) : '—', running);
    set('h-tgport', tg.listening ? `${tg.host}:${tg.port}` : 'выкл', tg.listening);

    const zTile = document.getElementById('comp-zapret');
    const zSw = document.getElementById('tile-sw-zapret');
    const zMeta = document.getElementById('comp-meta-zapret');
    if (zTile) zTile.classList.toggle('on', running);
    if (zSw && !zSw.disabled) zSw.checked = running;
    if (zMeta) zMeta.textContent = running ? `Активна: ${(zs.strategy || '').replace(/\.bat$/i, '')}` : zs.external ? 'Запущен вне HABZAP' : 'Остановлен';

    const tTile = document.getElementById('comp-tgproxy');
    const tSw = document.getElementById('tile-sw-tgproxy');
    const tMeta = document.getElementById('comp-meta-tgproxy');
    if (tTile) tTile.classList.toggle('on', !!tg.listening);
    if (tSw && !tSw.disabled) tSw.checked = !!tg.listening;
    if (tMeta) tMeta.textContent = tg.listening ? `Слушает ${tg.host}:${tg.port}` : tg.running ? 'Запускается…' : 'Остановлен';
  },
};
