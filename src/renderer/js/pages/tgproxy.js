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
    start.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.tgwsStart(); if (!r.ok) toast(r.error, 'err', 8000); else { app.lastRunAt = Date.now(); toast('Telegram Proxy работает', 'ok'); } }));
    const restart = el('button', { class: 'btn' }, 'Перезапустить');
    restart.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.tgwsRestart(); toast(r.ok ? 'Перезапущено' : r.error, r.ok ? 'ok' : 'err', 7000); }));
    const stop = el('button', { class: 'btn btn-danger' }, icon('stop'), 'Остановить');
    stop.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.tgwsStop(); toast(r.ok ? 'Остановлено' : r.error, r.ok ? 'ok' : 'err'); }));
    const openTg = el('button', { class: 'btn' }, icon('send'), 'Открыть в Telegram');
    openTg.addEventListener('click', () => habzap.tgwsOpenInTelegram(habzap.tgwsLink()));
    const copy = el('button', { class: 'btn' }, icon('copy'), 'Копировать ссылку');
    copy.addEventListener('click', async () => { await habzap.tgwsCopyLink(); toast('Ссылка скопирована', 'ok'); });
    const probe = el('button', { class: 'btn btn-ghost' }, icon('activity'), 'Проверить доступность');
    probe.addEventListener('click', (e) => busy(e.currentTarget, async () => { const st = await habzap.fullStatus(); toast(st.tgproxy.listening ? `Порт ${st.tgproxy.port} доступен` : `Порт ${st.tgproxy.port} недоступен`, st.tgproxy.listening ? 'ok' : 'err'); }));
    const reload = el('button', { class: 'icon-btn', title: 'Обновить журнал', onclick: () => this.logs() }, icon('refresh'));

    page.appendChild(el('div', { class: 'grid-2' },
      el('section', { class: 'panel card' },
        el('div', { class: 'row wrap', style: 'gap:8px' }, start, restart, stop),
        el('div', { class: 'hr' }),
        el('div', { class: 'kv', id: 'tg-info' }),
        el('div', { class: 'hr' }),
        el('div', { class: 'row wrap', style: 'gap:8px' }, openTg, copy, probe),
        el('div', { class: 'hr' }),
        el('div', { class: 't-sm muted-2', html: 'Порт и секрет берутся из конфигурации TG WS Proxy (<code class="k">%APPDATA%\\TgWsProxy\\config.json</code>). Сменить порт можно в настройках трея TgWsProxy.' }),
        el('div', { class: 'row', style: 'margin-top:8px;gap:6px' },
          el('span', { class: 'tag lime', id: 'tg-mode', text: 'фоновый режим — без значка в трее' }),
          el('span', { class: 't-xs muted-2', text: 'HABZAP запускает движок прокси без его собственного окна и трея' }))),
      el('section', { class: 'panel card', style: 'display:flex;flex-direction:column;min-height:0' },
        el('div', { class: 'card-head' }, el('div', {}, el('div', { class: 't-h3', text: 'Журнал прокси' }), el('div', { class: 'sub', text: 'Последние строки proxy.log' })), reload),
        el('div', { class: 'logbox', id: 'tg-log', style: 'max-height:360px;flex:1', text: 'Загрузка…' }))));
    this.refresh(app);
  },

  async refresh(app) {
    const st = app.status || await habzap.fullStatus();
    const cfg = await habzap.tgwsConfig();
    const link = await habzap.tgwsLink();
    this.badge(st);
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
