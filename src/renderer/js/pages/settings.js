'use strict';
// HABZAP 3.0 Settings. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.settings = {
  render(page, app) {
    page.innerHTML = '';
    const s = app.settings;
    page.appendChild(el('div', { class: 'head' }, el('div', {}, el('div', { class: 't-display', text: 'Настройки' }), el('div', { class: 'sub', text: 'Все настройки сохраняются автоматически в профиле пользователя.' }))));

    const set = async (patch) => { await habzap.settingsSet(patch); await app.refreshSettings(); };
    const sw = (title, desc, key) => this.switchRow(title, desc, !!s[key], async (v) => set({ [key]: v }));

    const habCard = el('section', { class: 'panel card', id: 'hab-id-row' },
      el('div', { class: 't-h3', text: 'Профиль' }), el('div', { class: 'hr' }),
      el('div', { class: 'row-t' },
        el('div', {}, el('div', { class: 't', text: 'Мой ID' }), el('div', { class: 'd', text: 'Анонимный логин установки — называйте его при обращении в поддержку' })),
        el('div', { class: 'row' }, el('span', { class: 'ver', text: s.habId || 'HAB-????' }),
          (() => { const b = el('button', { class: 'btn btn-sm', onclick: async () => { try { await navigator.clipboard.writeText(s.habId || ''); toast('ID скопирован', 'ok'); } catch { toast('Не удалось скопировать', 'err'); } } }, 'Копировать'); return b; })())),
      el('div', { class: 'row-t' },
        el('div', {}, el('div', { class: 't', text: 'ID установки' }), el('div', { class: 'd', text: 'Вставьте его на странице поддержки сайта, чтобы найти ваши обращения' })),
        el('div', { class: 'row' }, el('span', { class: 'ver mono', text: s.installId || '—' }),
          (() => { const b = el('button', { class: 'btn btn-sm', onclick: async () => { try { await navigator.clipboard.writeText(s.installId || ''); toast('ID установки скопирован', 'ok'); } catch { toast('Не удалось скопировать', 'err'); } } }, 'Копировать'); return b; })())));
    const secTheme = el('section', { class: 'panel card' },
      el('div', { class: 't-h3', text: 'Оформление' }), el('div', { class: 'hr' }), this.themeRow(app, s), this.seasonRow(app, s));
    const secBehavior = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Поведение' }), el('div', { class: 'hr' }),
      this.autostartRow(),
      sw('Запускать свёрнутым (в трей)', 'Окно не показывается при старте', 'autostartMinimized'),
      sw('Сворачивать в трей вместо закрытия', 'Крестик скрывает окно, компоненты продолжают работать', 'closeToTray'),
      sw('Включать Zapret и Telegram Proxy автоматически', 'При запуске HABZAP включается то, что работало раньше. Вместе с автозапуском Windows — после перезагрузки компьютера всё включится само', 'restoreStateOnStart'),
      sw('Автопереключение стратегий для игр', 'При запуске игры из активного профиля Zapret переключится на её стратегию автоматически', 'autoGameProfile'));
    const secUpdates = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Обновления и уведомления' }), el('div', { class: 'hr' }),
      sw('Проверять обновления', 'HABZAP, Zapret и TG WS Proxy', 'checkUpdates'),
      sw('Спрашивать перед установкой', 'Подтверждение перед обновлением', 'autoUpdateConfirm'),
      this.intervalRow(s),
      sw('Уведомления Windows', 'Системные уведомления об обновлениях', 'notifications'),
      sw('Анонимная статистика', 'Помогает автору видеть ошибки и сбои. Без личных данных.', 'telemetry'));
    const secFx = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Эффекты и Жидкое стекло' }), el('div', { class: 'hr' }),
      sw('Оптический эффект «Жидкое стекло»', 'Многослойное преломление света, матовое размытие и живые блики под курсором', 'glassEffect'),
      sw('Отключить анимации', 'Для слабых ПК и экономии батареи', 'disableAnimations'));

    page.appendChild(habCard);
    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(secTheme);
    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(el('div', { class: 'grid-2' },
      el('div', { class: 'col', style: 'gap:12px' }, secBehavior, secFx),
      el('div', { class: 'col', style: 'gap:12px' }, secUpdates)));
    page.appendChild(el('div', { class: 'gap' }));

    const reload = el('button', { class: 'icon-btn', title: 'Обновить', onclick: () => this.logs() }, icon('refresh'));
    const open = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => habzap.logsOpen() }, icon('ext'), 'Открыть файл');
    const secLog = el('section', { class: 'panel card' },
      el('div', { class: 'card-head' }, el('div', {}, el('div', { class: 't-h3', text: 'Журнал HABZAP' }), el('div', { class: 'sub', text: 'Секреты автоматически скрываются' })), el('div', { class: 'row' }, reload, open)),
      el('div', { class: 'logbox', id: 'settings-logbox', style: 'max-height:220px' }));
    const copyDiag = el('button', { class: 'btn', onclick: async () => {
      try {
        const [info, st, tail] = await Promise.all([habzap.appInfo(), habzap.fullStatus(), habzap.logsTail()]);
        const lines = (tail || '').split(/\r?\n/).slice(-25).join('\n');
        const txt = `HABZAP ${info.version} (${info.platform}, Electron ${info.electron})\nHAB-ID: ${s.habId || '—'}\nZapret: ${st.zapret.running ? 'running (' + st.zapret.strategy + ')' : (st.zapret.external ? 'external' : 'stopped')}\nGameFilter: ${st.zapret.gameFilter.mode}, IPSet: ${st.zapret.ipset}\nTG Proxy: ${st.tgproxy.listening ? 'listening ' + st.tgproxy.host + ':' + st.tgproxy.port : 'stopped'}\n\n--- Последние строки журнала ---\n${lines}`;
        await navigator.clipboard.writeText(txt);
        toast('Диагностика скопирована в буфер обмена', 'ok');
      } catch { toast('Не удалось скопировать диагностику', 'err'); }
    } }, icon('copy'), 'Скопировать диагностику');
    const clearCache = el('button', { class: 'btn', onclick: async () => { await habzap.clearCache(); toast('Кэш очищен', 'ok'); } }, icon('trash'), 'Очистить кэш');
    const reset = el('button', { class: 'btn btn-danger' }, 'Сбросить все настройки');
    reset.addEventListener('click', async () => {
      if (!(await app.confirm('Сбросить настройки?', 'Все настройки HABZAP вернутся к значениям по умолчанию. Профили игр и настройки zapret сохранятся.', 'Сбросить', true))) return;
      await habzap.settingsReset(); await app.refreshSettings(); this.render(page, app); toast('Настройки сброшены', 'ok');
    });
    const uninstall = el('button', { class: 'btn btn-danger' }, icon('trash'), 'Удалить HABZAP полностью');
    uninstall.addEventListener('click', () => this.uninstall(app));
    const secMaint = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Обслуживание' }), el('div', { class: 'hr' }), el('div', { class: 'col' }, copyDiag, clearCache, reset, uninstall));
    page.appendChild(el('div', { class: 'grid-2' }, secLog, secMaint));
    this.logs();
  },

  themeRow(app, s) {
    const seg = el('div', { class: 'seg' });
    for (const [v, l] of [['light', 'Светлая'], ['dark', 'Тёмная'], ['system', 'Системная']]) {
      const b = el('button', { class: s.theme === v ? 'active' : '', text: l });
      b.addEventListener('click', async () => { await habzap.settingsSet({ theme: v }); await app.refreshSettings(); this.render(document.getElementById('page-settings'), app); });
      seg.appendChild(b);
    }
    return el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Тема' }), el('div', { class: 'd', text: 'Оформление интерфейса' })), seg);
  },

  seasonRow(app, s) {
    const cur = s.season || 'auto';
    const seasons = [
      { id: 'default', name: 'Фирменный', desc: 'Классический лайм', css: 'linear-gradient(160deg,#0B0F14 10%,#192412 50%,#C6F432 135%)', icon: 'zap' },
      { id: 'auto', name: 'Автоматически', desc: 'По календарю', css: 'linear-gradient(135deg,#39485e,#6EC6E8 45%,#4AE88A 70%,#F5C542 100%)', icon: 'refresh' },
      { id: 'winter', name: 'Зима', desc: 'Морозное стекло', css: 'linear-gradient(160deg,#0d1424 10%,#1b2c4d 45%,#6EC6E8 130%)', icon: 'clock' },
      { id: 'spring', name: 'Весна', desc: 'Свежесть и свет', css: 'linear-gradient(160deg,#0a1410 10%,#123528 45%,#4AE88A 130%)', icon: 'check' },
      { id: 'summer', name: 'Лето', desc: 'Тёплые дни', css: 'linear-gradient(160deg,#141006 10%,#3a2c08 45%,#F5C542 130%)', icon: 'zap' },
      { id: 'autumn', name: 'Осень', desc: 'Янтарь и золото', css: 'linear-gradient(160deg,#140e06 10%,#3a2408 45%,#E8964A 130%)', icon: 'activity' },
    ];
    const wrap = el('div', { class: 'season-grid' });
    for (const se of seasons) {
      const active = cur === se.id;
      const card = el('button', { class: 'season-card' + (active ? ' active' : ''), title: se.name },
        el('div', { class: 'season-prev', style: 'background:' + se.css },
          el('div', { class: 'season-window' }),
          el('div', { class: 'season-line' })),
        el('div', { class: 'season-meta' },
          el('div', { class: 'season-name', text: se.name }),
          el('div', { class: 'season-desc', text: se.desc })),
        active ? el('div', { class: 'season-check' }, icon('check')) : null);
      card.addEventListener('click', async () => {
        await habzap.settingsSet({ season: se.id });
        await app.refreshSettings();
        app.applyTheme();
        this.render(document.getElementById('page-settings'), app);
      });
      wrap.appendChild(card);
    }
    return el('div', { style: 'margin-top:14px' },
      el('div', { class: 't-h3', text: 'Сезонное оформление' }),
      el('div', { class: 'd', text: 'Полноценные сезонные концепции. Авто — по календарю.', style: 'margin:4px 0 12px;color:var(--txt-2);font-size:12.5px' }),
      wrap);
  },

  intervalRow(s) {
    const sel = el('select', { class: 'select', style: 'width:140px' });
    for (const h of [1, 3, 6, 12, 24]) sel.appendChild(el('option', { value: String(h), text: h === 1 ? 'каждый час' : `каждые ${h} ч` }));
    sel.value = String(s.updateIntervalHours || 6);
    sel.addEventListener('change', async () => { await habzap.settingsSet({ updateIntervalHours: Number(sel.value) }); toast('Интервал сохранён', 'ok'); });
    return el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Интервал проверки обновлений' }), el('div', { class: 'd', text: 'Также проверка выполняется при запуске' })), sel);
  },

  manifestRow(s) {
    // removed: ad manifest is server-controlled, users cannot change it
    return el('div');
  },

  autostartRow() {
    const cb = el('input', { type: 'checkbox' });
    habzap.autostartGet().then((v) => { cb.checked = !!v; });
    cb.addEventListener('change', async () => { const r = await habzap.autostartSet(cb.checked); if (!r.ok) { toast('Ошибка автозапуска: ' + r.error, 'err'); cb.checked = !cb.checked; } });
    return el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Запускать HABZAP вместе с Windows' }), el('div', { class: 'd', text: 'Реестр текущего пользователя (HKCU\\…\\Run)' })), el('label', { class: 'switch' }, cb, el('span', { class: 'track' })));
  },

  switchRow(title, desc, checked, onChange) {
    const cb = el('input', { type: 'checkbox' }); cb.checked = !!checked;
    cb.addEventListener('change', async () => { await onChange(cb.checked); });
    return el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: title }), el('div', { class: 'd', text: desc })), el('label', { class: 'switch' }, cb, el('span', { class: 'track' })));
  },

  uninstall(app) {
    const done = (full) => habzap.uninstall({ full });
    const optKeep = el('button', { class: 'btn' }, 'Удалить, сохранив настройки');
    optKeep.addEventListener('click', async () => {
      if (!(await app.confirm('Удалить HABZAP?', 'Будут остановлены Zapret и Telegram Proxy, удалены программа и ярлыки. Настройки и данные сохранятся в профиле пользователя.', 'Удалить', true))) return;
      done(false);
    });
    const optFull = el('button', { class: 'btn btn-danger' }, 'Удалить вместе с данными');
    optFull.addEventListener('click', async () => {
      if (!(await app.confirm('Удалить HABZAP полностью?', 'Будут удалены программа, ярлыки, автозапуск и ВСЕ ваши данные: настройки, профили игр, кэш рекламы. Это действие нельзя отменить.', 'Удалить полностью', true))) return;
      done(true);
    });
    app.modal('Удаление HABZAP', el('div', { class: 'col' },
      el('div', { class: 'muted', text: 'Выберите режим удаления. Перед удалением компоненты будут остановлены корректно.' }),
      el('div', { class: 'col', style: 'gap:8px' }, optKeep, optFull)), { width: 520 });
  },

  async logs() {
    const box = document.getElementById('settings-logbox'); if (!box) return;
    const t = await habzap.logsTail();
    box.textContent = t || 'Журнал пуст';
    box.scrollTop = box.scrollHeight;
  },
};
