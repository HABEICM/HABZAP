'use strict';
// HABZAP 3.0 Telegram Proxy page. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.tgproxy = {
  render(page, app) {
    page.innerHTML = '';
    page.appendChild(el('div', { class: 'head' },
      el('div', {}, el('div', { class: 't-display', text: 'Telegram Proxy' }), el('div', { class: 'sub', text: 'TG WS Proxy — локальный MTProto-прокси для ускорения Telegram Desktop через WebSocket. Официальный компонент Flowseal.' })),
      el('span', { id: 'tg-badge' })));

    const start = el('button', { class: 'btn btn-primary' }, icon('play'), 'Запустить');
    start.addEventListener('click', (e) => busy(e.currentTarget, () => this.handleStart(app)));
    const restart = el('button', { class: 'btn' }, 'Перезапустить');
    restart.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      const r = await habzap.tgwsRestart();
      if (r.ok) { toast('Telegram Proxy перезапущен', 'ok'); this.clearConflict(); this.refresh(app); }
      else this.showResultError(app, r);
    }));
    const stop = el('button', { class: 'btn btn-danger' }, icon('stop'), 'Остановить');
    stop.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      const r = await habzap.tgwsStop();
      toast(r.ok ? 'Остановлено' : r.error, r.ok ? 'ok' : 'err');
      this.refresh(app);
    }));

    const openTg = el('button', { class: 'btn' }, icon('send'), 'Открыть в Telegram');
    openTg.addEventListener('click', async () => {
      const link = await habzap.tgwsLink();
      if (!link) return toast('Ссылка прокси ещё не сформирована', 'warn');
      const r = await habzap.tgwsOpenInTelegram(link);
      if (!r || !r.ok) toast((r && r.error) || 'Не удалось открыть Telegram', 'err');
    });
    const copy = el('button', { class: 'btn' }, icon('copy'), 'Копировать tg://');
    copy.addEventListener('click', async () => { await habzap.tgwsCopyLink(); toast('Ссылка tg:// скопирована', 'ok'); });
    const copyWeb = el('button', { class: 'btn btn-ghost' }, icon('link'), 'Ссылка t.me');
    copyWeb.addEventListener('click', async () => {
      const link = await habzap.tgwsLink();
      if (!link) return toast('Ссылка ещё не готова', 'warn');
      const web = link.replace(/^tg:\/\/proxy\?/i, 'https://t.me/proxy?');
      try { await navigator.clipboard.writeText(web); toast('Веб-ссылка https://t.me/proxy скопирована', 'ok'); } catch { toast('Не удалось скопировать', 'err'); }
    });
    const probe = el('button', { class: 'btn btn-ghost' }, icon('activity'), 'Проверить порт');
    probe.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      const st = await habzap.fullStatus();
      toast(st.tgproxy.listening ? `Порт ${st.tgproxy.port} активен и принимает соединения` : `Порт ${st.tgproxy.port} сейчас не слушает`, st.tgproxy.listening ? 'ok' : 'err');
    }));
    const reload = el('button', { class: 'icon-btn', title: 'Обновить журнал', onclick: () => this.logs() }, icon('refresh'));

    const portInput = el('input', { class: 'input mono', id: 'tg-port-input', type: 'number', min: '1024', max: '65535', style: 'width:110px' });
    const freeBtn = el('button', { class: 'btn btn-sm btn-ghost', onclick: async (e) => busy(e.currentTarget, async () => {
      const cur = Number(portInput.value) || 1443;
      const free = await habzap.tgwsFindFreePort(cur === 1443 ? 1444 : cur + 1);
      if (free) { portInput.value = String(free); toast(`Найден свободный порт: ${free}`, 'ok'); }
      else toast('Не удалось подобрать свободный порт', 'err');
    }) }, 'Подобрать свободный');
    const savePortBtn = el('button', { class: 'btn btn-sm', onclick: async (e) => busy(e.currentTarget, async () => {
      const p = Number(portInput.value);
      const r = await habzap.tgwsSetPort(p);
      if (r.ok) {
        this.clearConflict();
        toast(`Порт ${p} применён`, 'ok');
        this.refresh(app);
      } else {
        this.showResultError(app, r);
      }
    }) }, 'Применить порт');

    page.appendChild(el('div', { id: 'tg-conflict-box', style: 'display:none;margin-bottom:12px' }));

    page.appendChild(el('div', { class: 'grid-2 stretch' },
      el('section', { class: 'panel card' },
        el('div', { class: 'row wrap', style: 'gap:8px' }, start, restart, stop),
        el('div', { class: 'hr' }),
        el('div', { class: 'kv', id: 'tg-info' }),
        el('div', { class: 'hr' }),
        el('div', { class: 'row wrap', style: 'gap:8px' }, openTg, copy, copyWeb, probe),
        el('div', { class: 'hr' }),
        el('div', { class: 't-sm muted', style: 'margin-bottom:8px', text: 'Настройка локального порта (если 1443 или 1080 занят другим ПО)' }),
        el('div', { class: 'row wrap', style: 'gap:8px' }, portInput, savePortBtn, freeBtn),
        el('div', { class: 'hr' }),
        el('div', { class: 't-sm muted-2', html: 'Конфигурация хранится в <code class="k">%APPDATA%\\TgWsProxy\\config.json</code>.' }),
        el('div', { class: 'row wrap', style: 'margin-top:8px;gap:8px' },
          el('span', { class: 'tag lime', id: 'tg-mode', text: 'фоновый режим' }),
          el('span', { class: 't-xs muted-2', text: 'Запускается без лишнего окна и второго значка в трее' }))),
      el('section', { class: 'panel card', style: 'display:flex;flex-direction:column;min-height:0' },
        el('div', { class: 'card-head' }, el('div', {}, el('div', { class: 't-h3', text: 'Журнал прокси' }), el('div', { class: 'sub', text: 'Последние строки proxy.log' })), reload),
        el('div', { class: 'logbox', id: 'tg-log', style: 'max-height:420px;flex:1', text: 'Загрузка…' }))));
    this.refresh(app);
  },

  async handleStart(app) {
    const r = await habzap.tgwsStart();
    if (r.ok) {
      app.lastRunAt = Date.now();
      this.clearConflict();
      toast(r.adopted ? 'Telegram Proxy уже работает (подключён)' : 'Telegram Proxy работает', 'ok');
      this.refresh(app);
    } else {
      this.showResultError(app, r);
    }
  },

  clearConflict() {
    const box = document.getElementById('tg-conflict-box');
    if (box) { box.style.display = 'none'; box.innerHTML = ''; }
  },

  showResultError(app, r) {
    toast(r.error || 'Не удалось запустить Telegram Proxy', 'err', 8000);
    const box = document.getElementById('tg-conflict-box');
    if (!box || r.code !== 'PORT_BUSY') return;
    box.innerHTML = '';
    box.style.display = '';
    const fixBtn = r.suggestedPort ? el('button', { class: 'btn btn-sm btn-primary', onclick: async (e) => busy(e.currentTarget, async () => {
      const res = await habzap.tgwsSetPort(r.suggestedPort);
      if (res.ok) {
        this.clearConflict();
        toast(`Порт переключён на ${r.suggestedPort}, прокси запущен`, 'ok');
        this.refresh(app);
      } else {
        toast(res.error || 'Не удалось переключить порт', 'err');
      }
    }) }, `Переключить на порт ${r.suggestedPort} и запустить`) : null;
    box.appendChild(el('div', { class: 'panel card', style: 'border-color:rgba(242,105,107,.45);background:rgba(242,105,107,.06)' },
      el('div', { class: 'row-between wrap', style: 'gap:12px' },
        el('div', {},
          el('div', { style: 'font-weight:700;color:var(--err)', text: `Конфликт порта ${r.port || ''} (WinError 10048)` }),
          el('div', { class: 't-sm muted', style: 'margin-top:3px', text: r.error })),
        fixBtn)));
  },

  async refresh(app) {
    const [st, cfg, link] = await Promise.all([habzap.fullStatus(), habzap.tgwsConfig(), habzap.tgwsLink()]);
    app.status = st;
    this.badge(st);
    const portInput = document.getElementById('tg-port-input');
    if (portInput && document.activeElement !== portInput) portInput.value = String((cfg && cfg.port) || st.tgproxy.port || 1443);
    const info = document.getElementById('tg-info');
    if (info) {
      info.innerHTML = '';
      for (const [k, v] of [['Хост', st.tgproxy.host], ['Порт', String(st.tgproxy.port)], ['Секрет', cfg && cfg.secret ? String(cfg.secret).slice(0, 4) + '••••••••' : '—']]) {
        info.appendChild(el('span', { class: 'k', text: k })); info.appendChild(el('span', { class: 'mono', text: v }));
      }
      info.appendChild(el('span', { class: 'k', text: 'Ссылка' }));
      const a = el('a', { class: 'mono', href: '#', title: link, style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: link });
      a.addEventListener('click', (e) => { e.preventDefault(); habzap.tgwsCopyLink().then(() => toast('Ссылка скопирована', 'ok')); });
      info.appendChild(a);
    }
    this.logs();
  },

  badge(st) {
    const b = document.getElementById('tg-badge'); if (!b) return;
    b.innerHTML = ''; b.appendChild(st.tgproxy.listening ? badge('Работает', 'ok') : st.tgproxy.running ? badge('Запускается', 'warn') : badge('Остановлен', ''));
  },

  async logs() {
    const box = document.getElementById('tg-log'); if (!box) return;
    const t = await habzap.tgwsLogs();
    box.textContent = t || 'Журнал пуст — появится после первого запуска прокси.';
    box.scrollTop = box.scrollHeight;
  },

  update(app, st) { this.badge(st); },
};
