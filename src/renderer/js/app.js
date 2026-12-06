'use strict';
// HABZAP 3.0 app shell: router, status loop, modal, theme, ad slot, splash.
// Created by HABEICM.
const NAV_GROUPS = [
  { label: 'Управление', items: [
    { id: 'home', label: 'Главная', icon: 'home' },
    { id: 'zapret', label: 'Zapret', icon: 'zap' },
    { id: 'tgproxy', label: 'Telegram Proxy', icon: 'send' },
  ]},
  { label: 'Инструменты', items: [
    { id: 'profiles', label: 'Игровые профили', icon: 'game' },
    { id: 'testing', label: 'Тестирование', icon: 'flask' },
  ]},
  { label: 'Система', items: [
    { id: 'ads', label: 'Реклама', icon: 'megaphone' },
    { id: 'support', label: 'Поддержка', icon: 'send' },
    { id: 'updates', label: 'Обновления', icon: 'refresh' },
    { id: 'settings', label: 'Настройки', icon: 'settings' },
    { id: 'about', label: 'О программе', icon: 'info' },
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

  /** Show an error ON TOP of the splash instead of an eternal loader, then reveal the app. */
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
    // sidebar user block (HAB-id)
    const hab = this.settings.habId;
    const su = document.getElementById('side-user');
    if (su && hab) { document.getElementById('side-hab').textContent = hab; const ix = document.getElementById('side-hab-ix'); if (ix) ix.textContent = hab.slice(-2); }
      this.bindChrome();

    const content = document.getElementById('content');
    const pages = el('div', { class: 'pages' });
    content.appendChild(pages);
    for (const n of NAV) {
      const pg = el('div', { class: 'page', id: 'page-' + n.id });
      pages.appendChild(pg);
      this.pages[n.id] = pg;
    }
    // ad slot is the last row of the content column (never overlaps page content)
    content.appendChild(el('div', { class: 'ad-slot', id: 'ad-slot', hidden: '' },
      el('div', { class: 'canvas empty', id: 'ad-canvas' })));

    habzap.on('components:status', (st) => this.applyStatus(st));
    habzap.on('ads:current', (ad) => this.renderAd(ad));
    habzap.on('nav', (id) => this.navigate(id));
    const ls = document.getElementById('link-support');
    if (ls) ls.addEventListener('click', (e) => { e.preventDefault(); this.navigate('support'); });
    habzap.on('updates:available', (res) => this.updateBadge(res));

    // optional, non-blocking: a slow/failing status or ads must NOT hold the splash
    const withTimeout = (p, ms, fallback) => Promise.race([
      p.catch(() => fallback),
      new Promise((res) => setTimeout(() => res(fallback), ms)),
    ]);
    withTimeout(habzap.fullStatus(), 12000, null).then((st) => { if (st) this.applyStatus(st); else this.applyStatus({ zapret: { running: false, external: false, processes: [], strategy: null, startedAt: null, gameFilter: { mode: 'disabled' }, ipset: 'loaded' }, tgproxy: { running: false, listening: false, port: 1443, host: '127.0.0.1', link: '' }, allRunning: false, activeProfile: null }); });
    withTimeout(habzap.adsCurrent(), 8000, null).then((ad) => { this.ad = ad; this.renderAd(ad); });

    this.navigate('home');
    hide(); // guaranteed: the app is usable from here on

    // background activity
    // banner rotation is server-controlled: only when the owner enabled it in the admin panel and ≥2 campaigns are active
    setInterval(async () => {
      const st = await withTimeout(habzap.adsStatus(), 8000, null);
      if (st && st.rotation && (st.banners || []).filter((b) => b.active).length > 1) this.renderAd(await habzap.adsNext());
    }, 60000);
    setInterval(() => { if (this.page === 'home' && this.status) Pages.home.update(this, this.status); }, 1000);
    } catch (e) {
      // visible failure instead of an eternal loader
      console.error('init failed:', e);
      try { this.navigate('home'); } catch { /* keep splash message */ }
      this.failSplash('Не удалось завершить запуск: ' + (e && e.message ? e.message : e));
    }
  },

  buildNav() {
    const list = document.getElementById('nav-list');
    list.innerHTML = '';
    for (const g of NAV_GROUPS) {
      list.appendChild(el('div', { class: 'nav-group', text: g.label }));
      for (const n of g.items) {
        const b = el('button', { class: 'nav-item', 'data-page': n.id, title: n.label }, icon(n.icon), el('span', { text: n.label }));
        if (n.id === 'updates') b.appendChild(el('span', { class: 'pill', id: 'upd-pill', hidden: '' }));
        b.addEventListener('click', () => this.navigate(n.id));
        list.appendChild(b);
      }
    }
  },

  bindChrome() {
    document.getElementById('btn-min').addEventListener('click', () => habzap.winMinimize());
    document.getElementById('btn-max').addEventListener('click', () => habzap.winMaximize());
    document.getElementById('btn-close').addEventListener('click', () => habzap.winClose());
    const ls2 = document.getElementById('link-support'); if (ls2) ls2.addEventListener('click', (e) => e.preventDefault());
    const lg = document.getElementById('link-github'); if (lg) lg.addEventListener('click', (e) => { e.preventDefault(); habzap.shellOpen('https://github.com/HABEICM/HABZAP'); });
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
    // seasonal theme
    const season = this.seasonFor(this.settings.season);
    if (season) {
      document.documentElement.setAttribute('data-season', season);
      if (season === 'winter' && !this.settings.disableAnimations && !document.querySelector('.snow-layer')) {
        document.body.insertBefore(el('div', { class: 'snow-layer' }), document.body.firstChild);
      } else if (season !== 'winter') {
        const sl = document.querySelector('.snow-layer');
        if (sl) sl.remove();
      }
    }
  },

  seasonFor(setting) {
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
    // ads are server-controlled since 2.0: always shown, no user toggle
    const empty = !cur || !cur.local;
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
