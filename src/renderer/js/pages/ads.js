'use strict';
// HABZAP 3.0 Ads page (state + advertiser offer with brand templates). Created by HABEICM.
window.Pages = window.Pages || {};

Pages.ads = {
  render(page, app) {
    page.innerHTML = '';
    page.appendChild(el('div', { class: 'head' },
      el('div', {}, el('div', { class: 't-display', text: 'Реклама' }), el('div', { class: 'sub', text: 'Реклама обновляется удалённо, независимо от версии приложения. Материалы проверяются по SHA-256 и никогда не исполняют код.' })),
      ));

    page.appendChild(el('section', { class: 'panel card', id: 'ads-state' }));
    page.appendChild(el('div', { class: 'gap' }));

    const prev = el('div', { class: 'ad-slot', style: 'position:static;transform:none;width:100%;max-width:none;height:68px;box-shadow:none' }, el('span', { class: 'lbl', text: 'Реклама' }), el('div', { class: 'canvas', id: 'ads-preview' }));
    page.appendChild(el('div', { class: 'grid-3' },
      el('section', { class: 'panel card' },
        el('div', { class: 't-eyebrow', text: 'Место в приложении' }), el('div', { class: 't-h3', style: 'margin-top:6px', text: 'Компактная полоса' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: 'Внизу главного окна, без кнопки закрытия, с подписью «Реклама». Не перекрывает управление.' }), prev),
      el('section', { class: 'panel card' },
        el('div', { class: 't-eyebrow', text: 'Шаблон · большой' }), el('div', { class: 't-h3', style: 'margin-top:6px', text: 'Баннер 1600 × 600' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: 'Для изображений и первых кадров видео. Фирменная рамка HABZAP.' }),
        el('img', { src: 'assets/brand/ads/template-large.png', style: 'width:100%;border-radius:8px', alt: 'Шаблон большого баннера' })),
      el('section', { class: 'panel card' },
        el('div', { class: 't-eyebrow', text: 'Шаблон · видео' }), el('div', { class: 't-h3', style: 'margin-top:6px', text: 'GIF / MP4 / WebM' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: '15–30 секунд, без звука, зациклено. Первый кадр — как у шаблона.' }),
        el('img', { src: 'assets/brand/ads/template-video-frame.png', style: 'width:100%;border-radius:8px', alt: 'Шаблон видео' }))));

    page.appendChild(el('div', { class: 'gap' }));
    const contact = el('button', { class: 'btn btn-primary' }, 'Написать в Telegram');
    contact.addEventListener('click', () => {
      const c = (app.adStatus && app.adStatus.contacts) || {};
      const tg = (c.telegram && c.telegram !== 'НАСТРОИТЬ') ? c.telegram : '@hasimzq';
      habzap.shellOpen('https://t.me/' + tg.replace(/^@/, ''));
    });
    const cTg = (app.adStatus && app.adStatus.contacts && app.adStatus.contacts.telegram) || '@hasimzq';
    const cEm = (app.adStatus && app.adStatus.contacts && app.adStatus.contacts.email) || '';
    page.appendChild(el('section', { class: 'panel card' },
      el('div', { class: 'row-between' },
        el('div', {}, el('div', { class: 't-title', text: 'Разместить рекламу' }), el('div', { class: 't-sm muted', style: 'margin-top:4px;max-width:560px', text: 'Одна компактная полоса в главном окне, ротация по приоритету, точные сроки, контрольные суммы. Форматы: PNG, JPG, JPEG, GIF, WebP, SVG, MP4, WebM.' })),
        contact),
      el('div', { class: 'hr' }),
      el('div', { class: 'kv' },
        el('span', { class: 'k', text: 'Telegram' }), el('a', { class: 'mono', href: '#', id: 'c-tg', text: cTg, onclick: (e) => { e.preventDefault(); habzap.shellOpen('https://t.me/' + cTg.replace(/^@/, '')); } }),
        cEm ? [el('span', { class: 'k', text: 'E-mail' }), el('span', { class: 'mono', id: 'c-email', text: cEm })] : [el('span', { class: 'k', text: 'E-mail' }), el('span', { class: 'mono muted-2', text: 'не указан' })])));
    this.refresh(app);
  },

  async refresh(app) {
    const st = await habzap.adsStatus();
    app.adStatus = st;
    const box = document.getElementById('ads-state'); if (!box) return;
    box.innerHTML = '';
    const cb = el('input', { type: 'checkbox' }); cb.checked = !!st.enabled;
    cb.addEventListener('change', async () => { await habzap.adsSetEnabled(cb.checked); await app.refreshSettings(); this.refresh(app); });
    const refresh = el('button', { class: 'btn btn-sm' }, icon('refresh'), 'Обновить сейчас');
    refresh.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.adsRefresh(); toast(r.ok ? (r.updated ? `Манифест обновлён (${r.count})` : 'Манифест актуален') : 'Ошибка: ' + r.error, r.ok ? 'ok' : 'err', 6000); this.refresh(app); }));
    const clear = el('button', { class: 'btn btn-sm btn-ghost', onclick: async () => { await habzap.clearCache(); toast('Кэш очищен', 'ok'); this.refresh(app); } }, 'Очистить кэш');
    box.appendChild(el('div', { class: 'row-between' },
      el('div', {}, el('div', { class: 't-title', text: 'Состояние' }), el('div', { class: 't-sm muted', text: 'Манифест проверяется каждый час и при запуске' })),
      el('label', { class: 'switch', title: 'Показывать рекламу' }, cb, el('span', { class: 'track' }))));
    box.appendChild(el('div', { class: 'hr' }));
    const grid = el('div', { class: 'grid-3', style: 'gap:10px' });
    for (const [k, v, on] of [
      ['Версия манифеста', st.manifestVersion ? 'v' + st.manifestVersion : '—', !!st.manifestVersion],
      ['Баннеров в кэше', String(st.cachedBanners ?? (st.banners || []).length), !!((st.banners || []).length)],
      ['Последняя проверка', st.lastFetch ? new Date(st.lastFetch).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—', false],
    ]) grid.appendChild(el('div', { class: 'stat' }, el('div', { class: 'k', text: k }), el('div', { class: 'v' + (on ? ' on' : ''), text: v })));
    box.appendChild(grid);
    box.appendChild(el('div', { class: 'row-between', style: 'margin-top:14px' },
      el('span', { class: 't-sm ' + (st.lastError ? '' : 'muted-2'), style: st.lastError ? 'color:var(--err)' : '', text: st.lastError ? 'Последняя ошибка: ' + st.lastError : 'Ошибок нет' }),
      el('div', { class: 'row' }, refresh, clear)));
    box.appendChild(el('div', { class: 'hr' }));
    box.appendChild(el('div', { class: 'mono muted-2', style: 'word-break:break-all', text: st.manifestUrl }));
    const preview = document.getElementById('ads-preview'); if (preview) renderAdInto(preview, await habzap.adsCurrent());
    const c = st.contacts || {};
    const tg = document.getElementById('c-tg'), em = document.getElementById('c-email');
    if (tg) tg.textContent = c.telegram || '@hasimzq';
    if (em) em.textContent = c.email || 'не указан';
  },
};
