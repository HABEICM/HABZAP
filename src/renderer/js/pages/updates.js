'use strict';
// HABZAP 3.0 Updates page. Created by HABEICM.
window.Pages = window.Pages || {};

const SRC_LABEL = { habzap: 'HABZAP', zapret: 'Zapret', tgws: 'TG WS Proxy' };
const SRC_REPO = { habzap: 'HABEICM/HABZAP', zapret: 'Flowseal/zapret-discord-youtube', tgws: 'Flowseal/tg-ws-proxy' };

Pages.updates = {
  res: null,

  render(page, app) {
    page.innerHTML = '';
    const check = el('button', { class: 'btn' }, icon('refresh'), 'Проверить обновления'); check.id = 'btn-check-updates';
    check.addEventListener('click', (e) => busy(e.currentTarget, () => this.check(app)));
    page.appendChild(el('div', { class: 'head' },
      el('div', {}, el('div', { class: 't-display', text: 'Обновления' }), el('div', { class: 'sub', text: 'Три независимых источника. Перед установкой создаётся резервная копия, настройки пользователя сохраняются.' })),
      el('div', { class: 'row' }, el('span', { class: 't-sm muted', id: 'upd-checked' }), check)));
    page.appendChild(el('div', { class: 'grid-3', id: 'upd-grid' }));
    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'История версий HABZAP' }), el('div', { class: 'hr' }), el('div', { class: 'col', id: 'upd-history', style: 'gap:8px' })));
    this.check(app);
  },

  async check(app) {
    const grid0 = document.getElementById('upd-grid'); if (!grid0) return;
    grid0.innerHTML = '';
    // render each source card as soon as its check resolves — no eternal spinner
    const placeholders = [];
    for (const key of ['habzap', 'zapret', 'tgws']) {
      const ph = el('div', { class: 'upd panel', 'data-ph': key }, el('div', { class: 'row muted t-sm' }, spinner(), 'Проверка…'));
      grid0.appendChild(ph); placeholders.push(ph);
    }
    const keys = ['habzap', 'zapret', 'tgws'];
    const results = await Promise.allSettled(keys.map((k) => habzap.updatesCheck().then((all) => all[k])));
    if (!grid0.isConnected) return;
    results.forEach((r, i) => {
      const v = r.status === 'fulfilled' ? r.value : { error: String((r.reason && r.reason.message) || r.reason) };
      if (placeholders[i] && placeholders[i].isConnected) placeholders[i].replaceWith(this.card(app, keys[i], v));
    });
    const l = document.getElementById('upd-checked'); if (l) l.textContent = 'Проверено: ' + fmtTime(Date.now());
    this.history(app);
  },

  card(app, key, r) {
    const name = SRC_LABEL[key];
    if (!r || r.error) {
      return el('section', { class: 'upd panel' },
        el('div', { class: 'row-between' }, el('div', { class: 't-h3', text: name }), badge('недоступно', 'warn')),
        el('div', { class: 't-sm muted', style: 'word-break:break-word', text: r ? r.error : 'нет данных' }),
        key === 'habzap' ? el('div', { class: 't-xs muted-2', text: 'Репозиторий ещё не опубликован или нет сети.' }) : null);
    }
    const card = el('section', { class: `upd panel${r.hasUpdate ? ' edge' : ''}` },
      el('div', { class: 'row-between' }, el('div', { class: 't-h3', text: name }), r.hasUpdate ? badge('доступно', 'ok') : badge('актуально', '')),
      el('div', { class: 'ver' },
        el('b', { text: r.current || '?' }),
        r.hasUpdate ? el('span', { class: 'arrow', text: '→' }) : null,
        r.hasUpdate ? el('b', { class: 'new', text: r.latest }) : null),
      el('div', { class: 't-xs muted-2', text: (r.publishedAt ? new Date(r.publishedAt).toLocaleDateString('ru-RU') + ' · ' : '') + SRC_REPO[key] }),
      el('div', { class: 'row wrap', style: 'gap:6px;margin-top:4px' },
        r.hasUpdate ? (() => { const b = el('button', { class: 'btn btn-sm btn-primary' }, icon('upload'), 'Обновить'); b.addEventListener('click', (e) => this.apply(app, key, r, e.currentTarget)); return b; })() : null,
        (() => { const b = el('button', { class: 'btn btn-sm btn-ghost' }, 'Список изменений'); b.addEventListener('click', () => app.modal(`${name} ${r.latest} — изменения`, el('div', { class: 'logbox', style: 'max-height:420px', text: r.notes || 'Описание изменений в релизе отсутствует.' }), { width: 720 })); return b; })(),
        (() => { const b = el('button', { class: 'icon-btn', title: 'Страница релиза', onclick: () => habzap.shellOpen(r.url) }, icon('ext')); return b; })()),
      el('div', { class: 'progress', id: 'updp-' + key, style: 'display:none;margin-top:8px' }, el('div')),
      el('div', { class: 't-xs muted', id: 'upds-' + key, style: 'min-height:16px' }));
    return card;
  },

  async apply(app, key, r, btn) {
    const extra = key === 'habzap' ? ' Приложение перезапустится.' : key === 'tgws' ? ' Прокси будет остановлен на время обновления.' : '';
    if (!(await app.confirm(`Обновить ${SRC_LABEL[key]}?`, `${r.current} → ${r.latest}. Будет создана резервная копия.${extra}`, 'Обновить'))) return;
    const bar = document.getElementById('updp-' + key); const lab = document.getElementById('upds-' + key);
    if (bar) bar.style.display = '';
    const map = { downloading: 'Загрузка…', verifying: 'Проверка…', stopping: 'Остановка прокси…', extracting: 'Распаковка…', installing: 'Установка…', 'launching-installer': 'Запуск установщика…', done: 'Готово' };
    const unsub = habzap.on('updates:progress', (p) => {
      if (p.key !== key) return;
      const l = document.getElementById('upds-' + key); if (l) l.textContent = map[p.stage] || p.stage;
      const b = document.getElementById('updp-' + key); if (b && p.progress != null) b.querySelector('div').style.width = p.progress + '%';
    });
    await busy(btn, async () => {
      const res = await habzap.updatesApply(key, r);
      const l = document.getElementById('upds-' + key); if (l) l.textContent = res.ok ? `Установлено: ${res.version}` : 'Ошибка: ' + res.error;
      toast(res.ok ? `${SRC_LABEL[key]} обновлён до ${res.version}` : 'Ошибка обновления: ' + res.error, res.ok ? 'ok' : 'err', 8000);
      if (res.ok && key !== 'habzap') setTimeout(() => this.check(app), 1500);
    });
    unsub();
  },

  history(app) {
    const box = document.getElementById('upd-history'); if (!box) return;
    box.innerHTML = '';
    for (const [ver, text] of [
      [app.info && app.info.version || '3.0.0', 'Новая айдентика «Signal», дизайн-система, рекламные шаблоны, акцент на аккуратной композиции'],
      ['2.0.0', 'Рекламная система с публикацией в GitHub, безопасная остановка Zapret, offline-кэш рекламы'],
      ['1.0.0', 'Первый релиз: Zapret + TG WS Proxy, трей, профили, обновления'],
    ]) box.appendChild(el('div', { class: 'row', style: 'align-items:flex-start;gap:12px' }, el('span', { class: 'tag lime', text: 'v' + ver }), el('span', { class: 't-sm muted', text })));
  },
};
