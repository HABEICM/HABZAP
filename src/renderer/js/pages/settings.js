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

    const secTheme = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Оформление' }), el('div', { class: 'hr' }), this.themeRow(app, s));
    const secBehavior = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Поведение' }), el('div', { class: 'hr' }),
      this.autostartRow(),
      sw('Запускать свёрнутым (в трей)', 'Окно не показывается при старте', 'autostartMinimized'),
      sw('Сворачивать в трей вместо закрытия', 'Крестик скрывает окно, компоненты продолжают работать', 'closeToTray'),
      sw('Восстанавливать компоненты при старте', 'Запускать то, что работало до закрытия HABZAP', 'restoreStateOnStart'));
    const secUpdates = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Обновления и уведомления' }), el('div', { class: 'hr' }),
      sw('Проверять обновления', 'HABZAP, Zapret и TG WS Proxy', 'checkUpdates'),
      sw('Спрашивать перед установкой', 'Подтверждение перед обновлением', 'autoUpdateConfirm'),
      this.intervalRow(s),
      sw('Уведомления Windows', 'Системные уведомления об обновлениях', 'notifications'));
    const secAds = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Реклама' }), el('div', { class: 'hr' }),
      sw('Показывать рекламу', 'Компактная полоса внизу главного окна', 'adsEnabled'),
      this.manifestRow(s));
    const secFx = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Эффекты' }), el('div', { class: 'hr' }),
      sw('Отключить анимации', 'Для слабых ПК и экономии батареи', 'disableAnimations'));

    page.appendChild(el('div', { class: 'grid-2' },
      el('div', { class: 'col', style: 'gap:12px' }, secTheme, secBehavior, secFx),
      el('div', { class: 'col', style: 'gap:12px' }, secUpdates, secAds)));
    page.appendChild(el('div', { class: 'gap' }));

    const reload = el('button', { class: 'icon-btn', title: 'Обновить', onclick: () => this.logs() }, icon('refresh'));
    const open = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => habzap.logsOpen() }, icon('ext'), 'Открыть файл');
    const secLog = el('section', { class: 'panel card' },
      el('div', { class: 'card-head' }, el('div', {}, el('div', { class: 't-h3', text: 'Журнал HABZAP' }), el('div', { class: 'sub', text: 'Секреты автоматически скрываются' })), el('div', { class: 'row' }, reload, open)),
      el('div', { class: 'logbox', id: 'settings-logbox', style: 'max-height:220px' }));
    const clearCache = el('button', { class: 'btn', onclick: async () => { await habzap.clearCache(); toast('Кэш очищен', 'ok'); } }, icon('trash'), 'Очистить кэш');
    const reset = el('button', { class: 'btn btn-danger' }, 'Сбросить все настройки');
    reset.addEventListener('click', async () => {
      if (!(await app.confirm('Сбросить настройки?', 'Все настройки HABZAP вернутся к значениям по умолчанию. Профили игр и настройки zapret сохранятся.', 'Сбросить', true))) return;
      await habzap.settingsReset(); await app.refreshSettings(); this.render(page, app); toast('Настройки сброшены', 'ok');
    });
    const uninstall = el('button', { class: 'btn btn-danger' }, icon('trash'), 'Удалить HABZAP полностью');
    uninstall.addEventListener('click', () => this.uninstall(app));
    const secMaint = el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Обслуживание' }), el('div', { class: 'hr' }), el('div', { class: 'col' }, clearCache, reset, uninstall));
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
    // season selector
    const seg2 = el('div', { class: 'seg', style: 'margin-top:8px' });
    for (const [v, l] of [['auto', 'Авто'], ['winter', '❄ Зима'], ['spring', '🌱 Весна'], ['summer', '☀ Лето'], ['autumn', '🍂 Осень']]) {
      const b = el('button', { class: s.season === v ? 'active' : '', text: l });
      b.addEventListener('click', async () => { await habzap.settingsSet({ season: v }); await app.refreshSettings(); app.applyTheme(); this.render(document.getElementById('page-settings'), app); });
      seg2.appendChild(b);
    }
    return el('div', {},
      el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Тема' }), el('div', { class: 'd', text: 'Оформление интерфейса' })), seg),
      el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Сезон' }), el('div', { class: 'd', text: 'Сезонное оформление или авто по календарю' })), seg2));
  },

  intervalRow(s) {
    const sel = el('select', { class: 'select', style: 'width:140px' });
    for (const h of [1, 3, 6, 12, 24]) sel.appendChild(el('option', { value: String(h), text: h === 1 ? 'каждый час' : `каждые ${h} ч` }));
    sel.value = String(s.updateIntervalHours || 6);
    sel.addEventListener('change', async () => { await habzap.settingsSet({ updateIntervalHours: Number(sel.value) }); toast('Интервал сохранён', 'ok'); });
    return el('div', { class: 'row-t' }, el('div', {}, el('div', { class: 't', text: 'Интервал проверки обновлений' }), el('div', { class: 'd', text: 'Также проверка выполняется при запуске' })), sel);
  },

  manifestRow(s) {
    const url = el('input', { class: 'input', value: s.adManifestUrl || '', placeholder: 'По умолчанию: github.com/HABEICM/HABZAP → ads/manifest.json' });
    const save = el('button', { class: 'btn btn-sm', text: 'Сохранить' });
    save.addEventListener('click', async () => { await habzap.settingsSet({ adManifestUrl: url.value.trim() }); toast('Сохранено', 'ok'); });
    return el('div', { class: 'row-t', style: 'align-items:flex-start' },
      el('div', { style: 'flex:1;min-width:0' }, el('div', { class: 't', text: 'URL манифеста рекламы' }), el('div', { class: 'd', text: 'Только HTTPS. Пусто — манифест по умолчанию.' }), el('div', { style: 'margin-top:8px' }, url)),
      save);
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
