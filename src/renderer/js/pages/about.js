'use strict';
// HABZAP 3.0 About. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.about = {
  render(page, app) {
    page.innerHTML = '';
    const v = app.info ? app.info.version : null;
    const isBeta = v && /beta/i.test(v);
    page.appendChild(el('section', { class: 'about-hero panel', style: 'padding:24px 26px' },
      el('img', { src: 'assets/brand/icon-512.png', alt: 'HABZAP' }),
      el('div', {},
        el('div', { class: 'w' }, 'HAB', el('b', { text: 'ZAP' })),
        el('div', { class: 's', text: 'BY HABEICM' }),
        el('div', { class: 'row', style: 'margin-top:12px' },
          v ? badge(isBeta ? 'Public Beta 1.0' : 'v' + v, 'ok') : null, badge('Windows x64', ''), badge('Бесплатно', '')),
        isBeta ? el('div', { class: 't-sm', style: 'margin-top:10px;color:var(--warn);max-width:420px', text: 'Открытая бета-версия: функции могут работать не во всех сетях и со всеми играми. О проблемах сообщайте автору в Telegram @hasimzq.' }) : null)));

    const pal = el('div', { class: 'pal' });
    for (const [n, c] of [['Canvas', '#0B0F14'], ['Surface', '#10161D'], ['Line', '#243040'], ['Text', '#F2F5F8'], ['Muted', '#9AA6B6'], ['Signal', '#C6F432']]) pal.appendChild(el('span', {}, el('i', { style: `background:${c}` }), n));
    const btnZ = el('button', { class: 'btn btn-sm' }, icon('ext'), 'Zapret'); btnZ.addEventListener('click', () => habzap.shellOpen('https://github.com/Flowseal/zapret-discord-youtube'));
    const btnT = el('button', { class: 'btn btn-sm' }, icon('ext'), 'TG WS Proxy'); btnT.addEventListener('click', () => habzap.shellOpen('https://github.com/Flowseal/tg-ws-proxy'));
    const btnH = el('button', { class: 'btn btn-sm' }, icon('ext'), 'HABZAP на GitHub'); btnH.addEventListener('click', () => habzap.shellOpen('https://github.com/HABEICM/HABZAP'));

    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(el('div', { class: 'grid-2' },
      el('section', { class: 'panel card' },
        el('div', { class: 't-h3', text: 'О программе' }),
        el('div', { class: 't-sm muted', style: 'line-height:1.75;margin:8px 0 14px', html: 'HABZAP — бесплатное Windows-приложение, объединяющее <b style="color:var(--txt)">Zapret</b> и <b style="color:var(--txt)">TG WS Proxy</b> под единым управлением: одна кнопка запускает оба компонента, есть игровые профили, системный трей, автозапуск, независимые обновления и рекламный модуль.' }),
        el('div', { class: 't-eyebrow', style: 'margin-bottom:8px', text: 'Фирменная палитра' }), pal),
      el('section', { class: 'panel card' },
        el('div', { class: 't-h3', text: 'Лицензии и авторство' }),
        el('div', { class: 't-sm muted', style: 'line-height:1.75;margin:8px 0 14px', html:
          '<b style="color:var(--txt)">HABZAP</b> — MIT, © HABEICM.<br/><br/>' +
          '<b style="color:var(--txt)">Zapret</b> (Flowseal/zapret-discord-youtube) — MIT, © bol-van, © Flowseal. Бинарные файлы zapret и WinDivert (LGPL v3 / GPL v2, © basil00) распространяются без изменений; условия — в resources/zapret/LICENSE.txt.<br/><br/>' +
          '<b style="color:var(--txt)">TG WS Proxy</b> (Flowseal/tg-ws-proxy) — MIT, © Flowseal.' }),
        el('div', { class: 'row wrap', style: 'gap:6px' }, btnZ, btnT, btnH))));

    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(el('section', { class: 'panel card' }, el('div', { class: 't-h3', text: 'Сведения о системе' }), el('div', { class: 'hr' }), el('div', { class: 'kv', id: 'about-kv' })));
    habzap.appInfo().then((info) => {
      const kv = document.getElementById('about-kv'); if (!kv) return;
      for (const [k, val] of [['Версия', info.version], ['Electron', info.electron], ['Платформа', info.platform], ['Каталог данных', info.userData], ['Компоненты', info.resources]]) {
        kv.appendChild(el('span', { class: 'k', text: k }));
        kv.appendChild(el('span', { class: 'mono', style: 'word-break:break-all', text: String(val) }));
      }
    });
  },
};
