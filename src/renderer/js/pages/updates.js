'use strict';
// HABZAP 3.0 Updates page. Created by HABEICM.
window.Pages = window.Pages || {};

const SRC_LABEL = { habzap: 'HABZAP', zapret: 'Zapret', tgws: 'TG WS Proxy' };
const SRC_REPO = { habzap: 'HABEICM/HABZAP', zapret: 'Flowseal/zapret-discord-youtube', tgws: 'Flowseal/tg-ws-proxy' };
const FRIENDLY_ERR = {
  'ENOENT': 'Не удалось завершить установку. Проверьте свободное место и повторите попытку.',
  'EBUSY': 'Файлы заняты другим процессом. Закройте приложения и повторите.',
  'EPERM': 'Недостаточно прав. Запустите HABZAP от имени администратора.',
  'ENOSPC': 'Недостаточно места на диске.',
  'sha256': 'Файл обновления повреждён при загрузке. Попробуйте ещё раз.',
};

function friendlyError(err) {
  const s = String(err || '');
  for (const k of Object.keys(FRIENDLY_ERR)) if (s.includes(k)) return FRIENDLY_ERR[k];
  if (/распаковать архив/.test(s)) return 'Архив повреждён. Повторите попытку.';
  if (/недоверен/i.test(s)) return 'Источник обновления не прошёл проверку безопасности.';
  return 'Не удалось завершить обновление. Попробуйте позже.';
}

Pages.updates = {
  res: null,
  state: {}, // key -> { stage, progress, error, done }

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
    this.state = {};
    const placeholders = [];
    for (const key of ['habzap', 'zapret', 'tgws']) {
      const ph = el('div', { class: 'upd panel', 'data-ph': key }, el('div', { class: 'row muted t-sm' }, spinner(), 'Проверка…'));
      grid0.appendChild(ph); placeholders.push(ph);
    }
    const keys = ['habzap', 'zapret', 'tgws'];
    let all = null;
    try { all = await habzap.updatesCheck(); } catch (e) { all = { _error: String((e && e.message) || e) }; }
    if (!grid0.isConnected) return;
    keys.forEach((k, i) => {
      const v = all && !all._error ? (all[k] || { error: 'Нет данных' }) : { error: (all && all._error) || 'Ошибка проверки' };
      if (placeholders[i] && placeholders[i].isConnected) placeholders[i].replaceWith(this.card(app, k, v));
    });
    const l = document.getElementById('upd-checked'); if (l) l.textContent = 'Проверено: ' + fmtTime(Date.now());
    this.history(app);
  },

  card(app, key, r) {
    const name = SRC_LABEL[key];
    if (!r || r.error) {
      return el('section', { class: 'upd panel' },
        el('div', { class: 'row-between' }, el('div', { class: 't-h3', text: name }), badge('недоступно', 'warn')),
        el('div', { class: 't-sm muted', text: 'Не удалось проверить обновления. Проверьте подключение к интернету.' }),
        (() => { const b = el('button', { class: 'btn btn-sm', style: 'margin-top:8px' }, icon('refresh'), 'Повторить'); b.addEventListener('click', (e) => busy(e.currentTarget, () => this.check(app))); return b; })());
    }
    const size = r.assets && r.assets[0] && r.assets[0].size ? fmtBytes(r.assets[0].size) : '';
    const card = el('section', { class: `upd panel${r.hasUpdate ? ' edge' : ''}` },
      el('div', { class: 'row-between' }, el('div', { class: 't-h3', text: name }), r.hasUpdate ? badge('доступно', 'ok') : badge('актуально', '')),
      el('div', { class: 'ver' },
        el('b', { text: r.current || '?' }),
        r.hasUpdate ? el('span', { class: 'arrow', text: '→' }) : null,
        r.hasUpdate ? el('b', { class: 'new', text: r.latest }) : null),
      el('div', { class: 't-xs muted-2', text: (r.publishedAt ? new Date(r.publishedAt).toLocaleDateString('ru-RU') + ' · ' : '') + SRC_REPO[key] + (size ? ' · ' + size : '') }),
      el('div', { class: 'row wrap', style: 'gap:6px;margin-top:4px' },
        r.hasUpdate ? (() => { const b = el('button', { class: 'btn btn-sm btn-primary' }, icon('upload'), 'Обновить'); b.addEventListener('click', (e) => this.apply(app, key, r, e.currentTarget)); return b; })() : null,
        (() => { const b = el('button', { class: 'btn btn-sm btn-ghost' }, 'Список изменений'); b.addEventListener('click', () => app.modal(`${name} ${r.latest} — изменения`, el('div', { class: 'logbox', style: 'max-height:420px', text: r.notes || 'Описание изменений в релизе отсутствует.' }), { width: 720 })); return b; })(),
        (() => { const b = el('button', { class: 'icon-btn', title: 'Страница релиза', onclick: () => habzap.shellOpen(r.url) }, icon('ext')); return b; })()),
      el('div', { class: 'progress', id: 'updp-' + key, style: 'display:none;margin-top:8px' }, el('div', { style: 'width:0%' })),
      el('div', { class: 't-xs muted', id: 'upds-' + key, style: 'min-height:16px' }));
    return card;
  },

  async apply(app, key, r, btn) {
    const extra = key === 'habzap' ? ' Приложение перезапустится.' : key === 'zapret' ? ' Zapret будет остановлен и запущен заново.' : ' Прокси будет остановлен на время обновления.';
    if (!(await app.confirm(`Обновить ${SRC_LABEL[key]}?`, `${r.current} → ${r.latest}. Будет создана резервная копия.${extra}`, 'Обновить'))) return;
    const bar = document.getElementById('updp-' + key); const lab = document.getElementById('upds-' + key);
    if (bar) { bar.style.display = ''; bar.querySelector('div').style.width = '0%'; }
    if (lab) { lab.textContent = 'Подготовка…'; lab.style.color = ''; }
    const map = { stopping: 'Остановка компонента…', downloading: 'Загрузка…', verifying: 'Проверка целостности…', extracting: 'Распаковка…', installing: 'Установка…', restarting: 'Перезапуск…', 'launching-installer': 'Запуск установщика…', restoring: 'Восстановление предыдущей версии…', done: 'Готово' };
    let lastStage = '';
    const unsub = habzap.on('updates:progress', (p) => {
      if (p.key !== key) return;
      lastStage = p.stage;
      const l = document.getElementById('upds-' + key); if (l) l.textContent = map[p.stage] || p.stage;
      const b = document.getElementById('updp-' + key);
      if (b && p.progress != null) b.querySelector('div').style.width = Math.max(2, p.progress) + '%';
    });
    await busy(btn, async () => {
      let res;
      try { res = await habzap.updatesApply(key, r); }
      catch (e) { res = { ok: false, error: String(e.message || e) }; }
      if (res.ok) {
        if (bar) { bar.querySelector('div').style.width = '100%'; setTimeout(() => { bar.style.display = 'none'; }, 600); }
        if (lab) lab.textContent = `Установлено: ${res.version}`;
        toast(`${SRC_LABEL[key]} обновлён до ${res.version}`, 'ok', 6000);
        if (key !== 'habzap') setTimeout(() => this.check(app), 1500);
      } else {
        if (bar) { if (lastStage === 'installing') { bar.querySelector('div').style.width = '100%'; } setTimeout(() => { bar.style.display = 'none'; }, 1500); }
        console.error('[update:' + key + ']', res.error); // full details go to the log
        if (lab) { lab.textContent = friendlyError(res.error); lab.style.color = 'var(--err)'; }
        toast(`Обновление ${SRC_LABEL[key]} не удалось`, 'err', 6000);
        // retry button in the card
        const card = btn.closest('.upd');
        if (card && !card.querySelector('.retry-btn')) {
          const retry = el('button', { class: 'btn btn-sm retry-btn' }, icon('refresh'), 'Повторить');
          retry.addEventListener('click', (e) => { card.querySelectorAll('.retry-btn').forEach((x) => x.remove()); this.apply(app, key, r, e.currentTarget); });
          btn.after(retry);
        }
      }
    });
    unsub();
  },

  history(app) {
    const box = document.getElementById('upd-history'); if (!box) return;
    box.innerHTML = '';
    for (const [ver, text] of [
      ['2.0.0-beta.38', 'Выровненная витрина рекламы без боковых полей, аккуратная вёрстка Центра поддержки и усиленная изоляция сборок'],
      ['2.0.0-beta.37', 'Дизайн «Liquid Glass» (жидкое стекло), адаптивная витрина рекламных баннеров, радар задержек сети с автомониторингом, быстрый поиск стратегий в Ctrl+K'],
      ['2.0.0-beta.36', 'Компактная рекламная полоса Aurora, фирменная палитра в настройках, живой статус в заголовке, диагностика в поддержке и профилях'],
      ['2.0.0-beta.35', 'Дизайн «Aurora», палитра команд Ctrl+K, проверка сети, обновлённый центр поддержки'],
      ['2.0.0-beta.34', 'Исправление конфликтов портов TG Proxy (WinError 10048), импорт/экспорт и автопереключение игровых профилей'],
      ['2.0.0-beta.8', 'Сезонные темы, веб-админка, backend, исправление обновлений Zapret (ENOENT)'],
      ['1.0.0-beta.1', 'Первый публичный релиз: Zapret + TG WS Proxy, трей, профили, обновления'],
    ]) box.appendChild(el('div', { class: 'row', style: 'align-items:flex-start;gap:12px' }, el('span', { class: 'tag lime', text: 'v' + ver }), el('span', { class: 't-sm muted', text })));
  },
};