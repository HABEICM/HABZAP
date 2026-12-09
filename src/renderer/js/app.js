'use strict';
// HABZAP 3.0 Aurora app shell: router, command palette, status loop, modal, theme, ad slot.
// Created by HABEICM.
const NAV_GROUPS = [
  { label: 'Управление', items: [
    { id: 'home', label: 'Главная', icon: 'home', kbd: '1' },
    { id: 'zapret', label: 'Zapret', icon: 'zap', kbd: '2' },
    { id: 'tgproxy', label: 'Telegram Proxy', icon: 'send', kbd: '3' },
  ]},
  { label: 'Инструменты', items: [
    { id: 'profiles', label: 'Игровые профили', icon: 'game', kbd: '4' },
    { id: 'testing', label: 'Тестирование', icon: 'flask', kbd: '5' },
  ]},
  { label: 'Система', items: [
    { id: 'support', label: 'Поддержка', icon: 'help', kbd: '6' },
    { id: 'updates', label: 'Обновления', icon: 'refresh', kbd: '7' },
    { id: 'settings', label: 'Настройки', icon: 'settings', kbd: '8' },
    { id: 'about', label: 'О программе', icon: 'info', kbd: '9' },
  ]},
];
const NAV = NAV_GROUPS.flatMap((g) => g.items);

const app = {
  page: 'home',
  status: null,
  settings: null,
  pages: {},
  info: null,
  adStatus: null,
  ad: null,
  lastRunAt: null,

  failSplash(message) {
    const sp = document.getElementById('splash');
    if (sp) {
      sp.querySelectorAll('.w, .s, .bar').forEach((n) => { n.style.display = 'none'; });
      const msg = el('div', { class: 'splash-err', text: message || 'Не удалось завершить запуск' });
      msg.style.cssText = 'position:relative;max-width:440px;text-align:center;color:#F2696B;font-size:13px;line-height:1.6';
      sp.appendChild(msg);
      setTimeout(() => { sp.classList.add('hide'); setTimeout(() => sp.remove(), 500); }, 6000);
    } else toast(message || 'Ошибка запуска', 'err', 8000);
  },

  async init() {
    const hide = () => {
      const sp = document.getElementById('splash');
      if (sp) { sp.classList.add('hide'); setTimeout(() => sp.remove(), 500); }
    };
    try {
      this.settings = await habzap.settingsGet();
      this.info = await habzap.appInfo();
      this.applyTheme();
      this.buildNav();

      const hab = this.settings.habId;
      const su = document.getElementById('side-user');
      if (su && hab) {
        document.getElementById('side-hab').textContent = hab;
        const ix = document.getElementById('side-hab-ix');
        if (ix) ix.textContent = hab.slice(-2);
      }
      if (su) {
        su.addEventListener('click', async () => {
          if (!this.settings || !this.settings.habId) return;
          try { await navigator.clipboard.writeText(this.settings.habId); toast('Скопировано: ' + this.settings.habId, 'ok'); }
          catch { toast('Не удалось скопировать ID', 'err'); }
        });
      }
      this.bindChrome();

      const content = document.getElementById('content');
      const pages = el('div', { class: 'pages' });
      content.appendChild(pages);
      for (const n of NAV) {
        const pg = el('div', { class: 'page', id: 'page-' + n.id });
        pages.appendChild(pg);
        this.pages[n.id] = pg;
      }
      content.appendChild(el('div', { class: 'ad-slot', id: 'ad-slot', hidden: '' },
        el('div', { class: 'canvas empty', id: 'ad-canvas' })));

      habzap.on('components:status', (st) => this.applyStatus(st));
      habzap.on('ads:current', (ad) => this.renderAd(ad));
      habzap.on('nav', (id) => this.navigate(id));
      habzap.on('updates:available', (res) => this.updateBadge(res));

      const withTimeout = (p, ms, fallback) => Promise.race([
        p.catch(() => fallback),
        new Promise((res) => setTimeout(() => res(fallback), ms)),
      ]);
      withTimeout(habzap.fullStatus(), 12000, null).then((st) => {
        if (st) this.applyStatus(st);
        else this.applyStatus({ zapret: { running: false, external: false, processes: [], strategy: null, startedAt: null, gameFilter: { mode: 'disabled' }, ipset: 'loaded' }, tgproxy: { running: false, listening: false, port: 1443, host: '127.0.0.1', link: '' }, allRunning: false, activeProfile: null });
      });
      withTimeout(habzap.adsCurrent(), 8000, null).then((ad) => { this.ad = ad; this.renderAd(ad); });

      this.navigate('home');
      hide();

      setInterval(async () => {
        const st = await withTimeout(habzap.adsStatus(), 8000, null);
        if (st && st.rotation && (st.banners || []).filter((b) => b.active).length > 1) this.renderAd(await habzap.adsNext());
      }, 60000);
      setInterval(() => { if (this.page === 'home' && this.status) Pages.home.update(this, this.status); }, 1000);
      setTimeout(() => this.checkSupportUnread(), 4000);
      setInterval(() => this.checkSupportUnread(), 90000);
    } catch (e) {
      console.error('init failed:', e);
      try { this.navigate('home'); } catch { /* keep splash message */ }
      this.failSplash('Не удалось завершить запуск: ' + (e && e.message ? e.message : e));
    }
  },

  async checkSupportUnread() {
    try {
      const id = this.settings && this.settings.installId;
      if (!id) return;
      const r = await habzap.supportRpc('sp_ticket_list_user', { p_install_id: id });
      const rows = (r && r.rows) || [];
      const unread = rows.filter((t) => t.unread_user > 0 && t.last_sender === 'admin').length;
      const pill = document.getElementById('sup-pill');
      if (pill) { pill.hidden = unread === 0; pill.textContent = unread ? String(unread) : ''; }
    } catch { /* offline-safe */ }
  },

  buildNav() {
    const list = document.getElementById('nav-list');
    list.innerHTML = '';
    for (const g of NAV_GROUPS) {
      list.appendChild(el('div', { class: 'nav-group', text: g.label }));
      for (const n of g.items) {
        const b = el('button', { class: 'nav-item', 'data-page': n.id, title: `${n.label} (Ctrl+${n.kbd})` }, icon(n.icon), el('span', { text: n.label }));
        if (n.id === 'updates') b.appendChild(el('span', { class: 'pill', id: 'upd-pill', hidden: '' }));
        if (n.id === 'support') b.appendChild(el('span', { class: 'pill', id: 'sup-pill', hidden: '' }));
        b.appendChild(el('span', { class: 'kbd', text: '⌃' + n.kbd }));
        b.addEventListener('click', () => this.navigate(n.id));
        list.appendChild(b);
      }
    }
  },

  bindChrome() {
    document.getElementById('btn-min').addEventListener('click', () => habzap.winMinimize());
    document.getElementById('btn-max').addEventListener('click', () => habzap.winMaximize());
    document.getElementById('btn-close').addEventListener('click', () => habzap.winClose());
    const cmdBtn = document.getElementById('btn-cmdk');
    if (cmdBtn) cmdBtn.addEventListener('click', () => this.openCmdK());
    const tbs = document.getElementById('tb-status');
    if (tbs) tbs.addEventListener('click', () => this.navigate('home'));
    const lg = document.getElementById('link-github');
    if (lg) lg.addEventListener('click', (e) => { e.preventDefault(); habzap.shellOpen('https://github.com/HABEICM/HABZAP'); });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.openCmdK();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && /^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (NAV[idx]) { e.preventDefault(); this.navigate(NAV[idx].id); }
      }
    });
  },

  openCmdK() {
    const prev = document.getElementById('cmdk-back');
    if (prev) { prev.remove(); return; }
    const baseCmds = [
      { sec: 'Действия', label: 'Запустить всё (Zapret + TG Proxy)', icon: 'play', hint: 'Старт', run: () => habzap.startAll().then(() => toast('Запуск выполнен', 'ok')) },
      { sec: 'Действия', label: 'Остановить всё', icon: 'stop', hint: 'Стоп', run: () => habzap.stopAll({ force: false }).then(() => toast('Компоненты остановлены', 'ok')) },
      { sec: 'Действия', label: 'Быстрая проверка сети (радар задержек)', icon: 'wifi', hint: 'Discord · YouTube · TG', run: () => { this.navigate('home'); setTimeout(() => { const b = document.getElementById('home-net-btn'); if (b) b.click(); }, 120); } },
      { sec: 'Действия', label: 'Полная диагностика системы', icon: 'shield', hint: 'Отчёт', run: () => { this.navigate('home'); setTimeout(() => { if (Pages.home && Pages.home.openFullDiagnostics) Pages.home.openFullDiagnostics(this); }, 80); } },
      { sec: 'Действия', label: 'Скопировать мой HAB-ID', icon: 'copy', hint: (this.settings && this.settings.habId) || 'ID', run: async () => {
        if (!this.settings || !this.settings.habId) return;
        try { await navigator.clipboard.writeText(this.settings.habId); toast('Скопировано: ' + this.settings.habId, 'ok'); } catch { toast('Ошибка буфера', 'err'); }
      } },
      { sec: 'Оформление', label: 'Переключить светлую / тёмную тему', icon: 'sun', hint: 'Тема', run: async () => {
        const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        await habzap.settingsSet({ theme: cur });
        await this.refreshSettings();
        toast(cur === 'dark' ? 'Включена тёмная тема' : 'Включена светлая тема', 'ok');
      } },
      { sec: 'Оформление', label: 'Переключить эффект «Жидкое стекло»', icon: 'zap', hint: 'Стекло', run: async () => {
        const next = this.settings && this.settings.glassEffect === false;
        await habzap.settingsSet({ glassEffect: next });
        await this.refreshSettings();
        toast(next ? 'Жидкое стекло включено' : 'Жидкое стекло отключено', 'ok');
      } },
      ...[['default', 'Фирменный лайм'], ['winter', 'Зима (морозное стекло)'], ['spring', 'Весна'], ['summer', 'Лето'], ['autumn', 'Осень']].map(([sid, sname]) => ({
        sec: 'Палитры', label: `Палитра: ${sname}`, icon: 'sun', hint: sid, run: async () => {
          await habzap.settingsSet({ season: sid });
          await this.refreshSettings();
          toast('Палитра: ' + sname, 'ok');
        },
      })),
      ...NAV.map((n) => ({ sec: 'Разделы', label: `Перейти: ${n.label}`, icon: n.icon, hint: `Ctrl+${n.kbd}`, run: () => this.navigate(n.id) })),
    ];
    let cmds = [...baseCmds];

    let selIdx = 0;
    const input = el('input', { placeholder: 'Введите команду или название раздела…' });
    const list = el('div', { class: 'cmdk-list' });
    const box = el('div', { class: 'cmdk' }, input, list);
    const back = el('div', { class: 'cmdk-back', id: 'cmdk-back' }, box);
    const close = () => back.remove();
    back.addEventListener('click', (e) => { if (e.target === back) close(); });

    const renderList = () => {
      const q = input.value.trim().toLowerCase();
      const filtered = q ? cmds.filter((c) => c.label.toLowerCase().includes(q) || c.sec.toLowerCase().includes(q)) : cmds;
      list.innerHTML = '';
      if (!filtered.length) { list.appendChild(el('div', { class: 'cmdk-empty', text: 'Ничего не найдено' })); return []; }
      selIdx = Math.max(0, Math.min(selIdx, filtered.length - 1));
      let lastSec = null;
      filtered.forEach((c, i) => {
        if (c.sec !== lastSec) { list.appendChild(el('div', { class: 'cmdk-sec', text: c.sec })); lastSec = c.sec; }
        const row = el('div', { class: 'cmdk-item' + (i === selIdx ? ' sel' : '') }, icon(c.icon), el('span', { text: c.label }), el('span', { class: 'hint', text: c.hint }));
        row.addEventListener('mouseenter', () => { selIdx = i; list.querySelectorAll('.cmdk-item').forEach((n, j) => n.classList.toggle('sel', j === selIdx)); });
        row.addEventListener('click', () => { close(); c.run(); });
        list.appendChild(row);
      });
      return filtered;
    };

    let current = renderList();
    input.addEventListener('input', () => { selIdx = 0; current = renderList(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); selIdx = (selIdx + 1) % Math.max(1, current.length); current = renderList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); selIdx = (selIdx - 1 + current.length) % Math.max(1, current.length); current = renderList(); }
      else if (e.key === 'Enter' && current[selIdx]) { e.preventDefault(); close(); current[selIdx].run(); }
    });

    document.body.appendChild(back);
    setTimeout(() => input.focus(), 20);
    habzap.zapretList().then((list) => {
      if (!back.isConnected || !Array.isArray(list)) return;
      const stratCmds = list.map((s) => ({
        sec: 'Стратегии Zapret',
        label: `Стратегия: ${s.title}`,
        icon: 'zap',
        hint: 'Применить',
        run: async () => {
          await habzap.settingsSet({ lastStrategy: s.file });
          this.settings.lastStrategy = s.file;
          const r = await habzap.zapretStart(s.file);
          toast(r && r.ok ? `Запущена стратегия: ${s.title}` : ((r && r.error) || 'Стратегия сохранена'), r && r.ok ? 'ok' : 'warn');
        },
      }));
      cmds = [...baseCmds, ...stratCmds];
      current = renderList();
    }).catch(() => {});
  },

  navigate(id) {
    if (!this.pages[id]) id = 'home';
    this.page = id;
    for (const [k, pg] of Object.entries(this.pages)) pg.classList.toggle('active', k === id);
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.page === id));
    const mod = window.Pages[id];
    const pg = this.pages[id];
    if (mod) { const top = pg.scrollTop; mod.render(pg, this); pg.scrollTop = top; }
  },

  rerender() { if (this.pages[this.page]) window.Pages[this.page].render(this.pages[this.page], this); },

  applyStatus(st) {
    this.status = st;
    const line = document.getElementById('sidebar-status');
    if (line) {
      const dot = line.querySelector('.dot-live'); const txt = line.querySelector('.txt');
      dot.className = 'dot-live';
      if (st.allRunning) { dot.classList.add('on'); txt.innerHTML = '<b>Всё работает</b>'; }
      else if (st.zapret.running || st.tgproxy.listening) { dot.classList.add('part'); txt.innerHTML = '<b>Частично</b> — работает не всё'; }
      else if (st.zapret.external) txt.innerHTML = 'Zapret запущен <b>вне HABZAP</b>';
      else txt.textContent = 'Компоненты остановлены';
    }
    const tbs = document.getElementById('tb-status');
    if (tbs) {
      const dot = tbs.querySelector('.dot-live'); const txt = tbs.querySelector('.txt');
      dot.className = 'dot-live';
      if (st.allRunning) { dot.classList.add('on'); txt.textContent = 'Защита активна'; }
      else if (st.zapret.running || st.tgproxy.listening) { dot.classList.add('part'); txt.textContent = 'Частично'; }
      else if (st.zapret.external) { dot.classList.add('part'); txt.textContent = 'Внешний Zapret'; }
      else txt.textContent = 'Остановлено';
    }
    const cur = window.Pages[this.page];
    if (cur && cur.update) cur.update(this, st);
  },

  updateBadge(res) {
    const p = document.getElementById('upd-pill');
    if (!p) return;
    const n = Object.values(res || {}).filter((r) => r && r.hasUpdate).length;
    p.hidden = n === 0; p.textContent = n ? String(n) : '';
  },

  applyTheme() {
    let theme = this.settings.theme;
    if (theme === 'system') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.body.classList.toggle('no-anim', !!this.settings.disableAnimations);
    document.body.classList.toggle('no-glass', this.settings.glassEffect === false);
    const season = this.seasonFor(this.settings.season);
    if (season) {
      document.documentElement.setAttribute('data-season', season);
      if (season === 'winter' && !this.settings.disableAnimations && !document.querySelector('.snow-layer')) {
        document.body.insertBefore(el('div', { class: 'snow-layer' }), document.body.firstChild);
      } else if (season !== 'winter') {
        const sl = document.querySelector('.snow-layer');
        if (sl) sl.remove();
      }
    } else {
      document.documentElement.removeAttribute('data-season');
      const sl = document.querySelector('.snow-layer');
      if (sl) sl.remove();
    }
  },

  seasonFor(setting) {
    if (setting === 'default') return null;
    if (setting === 'auto' || !setting) {
      const m = new Date().getMonth() + 1;
      if (m === 12 || m <= 2) return 'winter';
      if (m <= 5) return 'spring';
      if (m <= 8) return 'summer';
      return 'autumn';
    }
    if (['winter', 'spring', 'summer', 'autumn'].includes(setting)) return setting;
    return null;
  },

  renderAd(ad) {
    const slot = document.getElementById('ad-slot');
    if (!slot) return;
    if (ad) this.ad = ad;
    const cur = ad || this.ad;
    const empty = !cur || (!cur.local && !cur.fallback);
    slot.hidden = empty;
    const canvas = document.getElementById('ad-canvas');
    if (slot.hidden) { if (canvas) { canvas.innerHTML = ''; canvas.classList.add('empty'); } return; }
    if (canvas) renderAdInto(canvas, cur);
  },

  modal(title, body, { width } = {}) {
    this.closeModal();
    const m = el('div', { class: 'modal' }, el('h3', { text: title }), body);
    if (width) m.style.width = `min(${width}px, 94vw)`;
    const backdrop = el('div', { class: 'modal-backdrop', id: 'modal-backdrop' }, m);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) this.closeModal(); });
    document.addEventListener('keydown', this._esc = (e) => { if (e.key === 'Escape') this.closeModal(); }, { once: true });
    document.body.appendChild(backdrop);
    const f = m.querySelector('input, select, textarea, button.btn-primary'); if (f) setTimeout(() => f.focus(), 60);
  },

  closeModal() {
    const b = document.getElementById('modal-backdrop'); if (b) b.remove();
    if (this._esc) { document.removeEventListener('keydown', this._esc); this._esc = null; }
  },

  confirm(title, text, okLabel = 'Подтвердить', danger = false) {
    return new Promise((resolve) => {
      const done = (v) => { this.closeModal(); resolve(v); };
      const ok = el('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onclick: () => done(true), text: okLabel });
      const cancel = el('button', { class: 'btn btn-ghost', onclick: () => done(false), text: 'Отмена' });
      this.modal(title, el('div', { class: 'col' }, el('div', { class: 'muted', style: 'white-space:pre-line', text }), el('div', { class: 'actions' }, cancel, ok)));
    });
  },

  async refreshSettings() {
    this.settings = await habzap.settingsGet();
    this.applyTheme();
    this.renderAd(this.ad);
    return this.settings;
  },
};

window.Pages = window.Pages || {};
document.addEventListener('DOMContentLoaded', () => app.init().catch((e) => toast('Ошибка интерфейса: ' + e.message, 'err')));
