// HABZAP site generator: assembles static pages from a shared layout.
// Run: node tools/build_site.mjs   (writes final HTML into site/)
// Created by HABEICM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');

const BASE = 'https://habeicm.github.io/HABZAP';
const NAV = [
  ['/', 'Главная'],
  ['/download.html', 'Скачать'],
  ['/zapret.html', 'Zapret'],
  ['/telegram-proxy.html', 'Telegram Proxy'],
  ['/game-profiles.html', 'Игровые профили'],
  ['/demo.html', 'Демо'],
  ['/faq.html', 'Вопросы'],
  ['/advertisers.html', 'Рекламодателям'],
  ['/contacts.html', 'Контакты'],
  ['/versions.html', 'Версии'],
];

const ICONS = {
  play: '<path d="M7 5.5v13l11-6.5z"/>',
  zap: '<path d="M13 3 5 13.5h6L11 21l8-10.5h-6z"/>',
  send: '<path d="M20 4 4 11l5 2 2 5z"/><path d="M20 4 9 13"/>',
  game: '<path d="M7 9h10a4 4 0 0 1 4 4v2.5a2.5 2.5 0 0 1-4.6 1.4L15 15.5H9l-1.4 1.4A2.5 2.5 0 0 1 3 15.5V13a4 4 0 0 1 4-4z"/>',
  flask: '<path d="M9.5 3h5"/><path d="M10.5 3v6.2L5.3 18a1.8 1.8 0 0 0 1.6 2.7h10.2a1.8 1.8 0 0 0 1.6-2.7l-5.2-8.8V3"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
  shield: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/><path d="m9 12 2 2 4-4"/>',
  free: '<path d="M12 21C7 17 3 13.5 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4.5-4 8-9 12z"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
  bolt: '<path d="M13 3 5 13.5h6L11 21l8-10.5h-6z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  speed: '<path d="M12 20a8 8 0 1 1 8-8"/><path d="M12 12l5-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>',
  tg: '<path d="M21.5 3.4 2.9 10.6c-1 .4-1 1.8.1 2.1l4.4 1.4 1.7 5.3c.3.9 1.4 1.1 2 .4l2.5-2.6 4.6 3.4c.8.6 2 .1 2.2-.9l3-14c.2-1-.8-1.9-1.9-1.3z"/>',
  megaphone: '<path d="M4 11v2.5a1 1 0 0 0 1 1h2l5 4.5v-13L7 10H5a1 1 0 0 0-1 1z"/><path d="M15 9.5a3.5 3.5 0 0 1 0 5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  github: '<path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};

const head = (p) => `
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${p.title}</title>
  <meta name="description" content="${p.desc}">
  <meta name="keywords" content="${p.kw}">
  <link rel="canonical" href="${BASE}${p.path === '/' ? '/' : p.path}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="HABZAP">
  <meta property="og:title" content="${p.title}">
  <meta property="og:description" content="${p.desc}">
  <meta property="og:url" content="${BASE}${p.path === '/' ? '/' : p.path}">
  <meta property="og:image" content="${BASE}/assets/img/og.png">
  <meta property="og:locale" content="ru_RU">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${p.title}">
  <meta name="twitter:description" content="${p.desc}">
  <meta name="twitter:image" content="${BASE}/assets/img/og.png">
  <meta name="theme-color" content="#0B0F14">
  <link rel="icon" type="image/png" sizes="32x32" href="/HABZAP/assets/ico/favicon-32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/HABZAP/assets/ico/favicon-32.png">
  <link rel="apple-touch-icon" href="/HABZAP/assets/img/icon-512.png">
  <link rel="stylesheet" href="/HABZAP/assets/css/site.css">
  <script type="application/ld+json">${p.jsonld}</script>`;

const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const header = (active) => `
<header class="site-head"><div class="in">
  <a class="brand" href="/HABZAP/"><img src="/HABZAP/assets/img/icon-512.png" alt="Логотип HABZAP" width="30" height="30"><span class="w">HAB<b>ZAP</b></span></a>
  <nav class="nav" id="nav" aria-label="Основная навигация">
    ${NAV.map(([u, t]) => `<a href="/HABZAP${u === '/' ? '/' : u}"${u === active ? ' class="on"' : ''}>${t}</a>`).join('\n    ')}
  </nav>
  <div class="head-cta">
    <a class="btn btn-primary btn-sm" href="https://github.com/HABEICM/HABZAP/releases/latest/download/HABZAP-Setup-x64.exe" data-direct-dl>${icon('play')} Скачать</a>
    <button class="burger" id="burger" aria-label="Меню">☰</button>
  </div>
</div></header>`;

const footer = () => `
<footer class="site-foot"><div class="wrap">
  <div class="foot-grid">
    <div class="foot-brand">
      <a class="brand" href="/HABZAP/"><img src="/HABZAP/assets/img/icon-512.png" alt="HABZAP" width="30" height="30"><span class="w">HAB<b>ZAP</b></span></a>
      <p>Бесплатное Windows-приложение: Zapret и TG WS Proxy под единым управлением. Открытая бета-версия.</p>
    </div>
    <div><h4>Продукт</h4>
      <a href="/HABZAP/download.html">Скачать</a>
      <a href="/HABZAP/zapret.html">Zapret</a>
      <a href="/HABZAP/telegram-proxy.html">Telegram Proxy</a>
      <a href="/HABZAP/game-profiles.html">Игровые профили</a>
    </div>
    <div><h4>Поддержка</h4>
      <a href="/HABZAP/faq.html">Частые вопросы</a>
      <a href="https://github.com/HABEICM/HABZAP/issues">Сообщить о проблеме</a>
      <a href="https://t.me/hasimzq">Telegram автора</a>
      <a href="/HABZAP/contacts.html">Контакты</a>
    </div>
    <div><h4>Разработчик</h4>
      <a href="https://github.com/HABEICM/HABZAP">GitHub</a>
      <a href="https://github.com/HABEICM/HABZAP/blob/main/CHANGELOG.md">Изменения</a>
      <a href="/HABZAP/advertisers.html">Рекламодателям</a>
      <a href="/HABZAP/contacts.html">Связаться</a>
    </div>
  </div>
  <div class="foot-bottom">
    <span class="w">HAB<b>ZAP</b> · Created by HABEICM</span>
    <span>Public Beta · бесплатно · без телеметрии · MIT</span>
  </div>
</div></footer>
<script src="/HABZAP/assets/js/site.js" defer></script>`;

function page(p) {
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>${head(p)}</head>
<body><div class="bg"><div class="orb orb-1"></div><div class="orb orb-2"></div><div class="orb orb-3"></div></div>
${header(p.path)}
<main>
${p.body}
</main>
${footer()}
<!-- data-direct-dl resolver -->
<script>
(function () {
  var links = document.querySelectorAll('a[data-direct-dl]');
  if (!links.length) return;
  links.forEach(function (a) { a.setAttribute('download', ''); });
  fetch('https://api.github.com/repos/HABEICM/HABZAP/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rel) {
      if (!rel || !rel.assets) return;
      var setup = rel.assets.find(function (a) { return a.name === 'HABZAP-Setup-x64.exe'; });
      if (setup) links.forEach(function (a) { a.href = setup.browser_download_url; });
    }).catch(function () { });
})();
</script>
</body>
</html>`;
  const file = p.path === '/' ? 'index.html' : p.path.replace(/^\//, '');
  fs.writeFileSync(path.join(SITE, file), html, 'utf8');
  console.log('built', file);
}

const APP_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'HABZAP',
  operatingSystem: 'Windows 10, Windows 11 (x64)',
  applicationCategory: 'UtilitiesApplication',
  softwareVersion: '1.0.0-beta.1',
  author: { '@type': 'Person', name: 'HABEICM' },
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
  description: 'Бесплатное Windows-приложение, объединяющее Zapret и TG WS Proxy под единым управлением.',
  downloadUrl: 'https://github.com/HABEICM/HABZAP/releases/latest',
  softwareHelp: 'https://github.com/HABEICM/HABZAP/blob/main/HABZAP_INSTALLATION.md',
};

const heroImg = '/HABZAP/assets/img/page-home.jpg';

// ---------------- index ----------------
page({
  path: '/',
  title: 'HABZAP — скачать бесплатно для Windows. Zapret и Telegram Proxy в одном приложении',
  desc: 'HABZAP — бесплатное Windows-приложение: обход замедлений (Zapret) и ускорение Telegram (TG WS Proxy) одной кнопкой. Открытая бета, без телеметрии. Скачайте установщик или portable.',
  kw: 'HABZAP, HABZAP скачать, HABZAP Windows, бесплатная программа для Zapret, Telegram Proxy для Windows, HABZAP GitHub',
  jsonld: JSON.stringify(APP_LD),
  body: `
  <section class="wrap hero">
    <div class="rv">
      <span class="kick"><span class="dot"></span> Public Beta · бесплатно</span>
      <h1>Zapret и Telegram Proxy — <b>одной кнопкой</b></h1>
      <p class="lead">HABZAP объединяет <b>Zapret</b> (обход замедлений Discord и YouTube) и <b>TG WS Proxy</b> (ускорение Telegram Desktop) в одном красивом приложении. Выберите стратегию, нажмите «Запустить всё» — и пользуйтесь.</p>
      <div class="hero-cta">
        <a class="btn btn-primary" href="https://github.com/HABEICM/HABZAP/releases/latest/download/HABZAP-Setup-x64.exe" data-direct-dl>${icon('play')} Скачать HABZAP</a>
        <a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP">${icon('github')} Исходный код на GitHub</a>
      </div>
      <div class="hero-note">
        <span><span class="ok">●</span> Бесплатно, без регистрации</span>
        <span><span class="ok">●</span> Windows 10/11 x64</span>
        <span><span class="ok">●</span> Открытый код</span>
      </div>
    </div>
    <div class="shot-wrap rv-s">
      <figure class="shot"><img src="${heroImg}" alt="Интерфейс HABZAP — главный экран приложения" width="960" loading="eager"></figure>
      <div class="shot-badge"><span class="ok">●</span> Все компоненты работают</div>
    </div>
  </section>

  <div class="marquee" aria-hidden="true"><div class="track">
    <span>Zapret без чёрных окон</span><span>Скрытый запуск winws</span><span>Telegram Proxy без лишнего трея</span><span>Поиск лучшей стратегии</span><span>Игровые профили</span><span>Автообновления с откатом</span><span>Полное удаление одной кнопкой</span><span>Открытый исходный код</span>
    <span>Zapret без чёрных окон</span><span>Скрытый запуск winws</span><span>Telegram Proxy без лишнего трея</span><span>Поиск лучшей стратегии</span><span>Игровые профили</span><span>Автообновления с откатом</span><span>Полное удаление одной кнопкой</span><span>Открытый исходный код</span>
  </div></div>

  <section><div class="wrap sec">
    <div class="stats-band rv" data-stagger data-counters>
      <div class="stat"><div class="num" data-release-downloads data-count="0">0</div><div class="cap">скачиваний с GitHub</div></div>
      <div class="stat"><div class="num">22</div><div class="cap">стратегии Zapret внутри</div></div>
      <div class="stat"><div class="num" data-release-version>2.0.0</div><div class="cap">актуальная версия</div></div>
      <div class="stat"><div class="num" data-release-size>≈ 115 <small>МБ</small></div><div class="cap">размер установщика</div></div>
    </div>
  </div></section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Возможности</span><h2>Всё, что нужно, — <b>в одном окне</b></h2>
    <p>HABZAP не заменяет zapret и tg-ws-proxy, а бережно управляет их оригинальными компонентами: единый интерфейс, tray, профили, обновления.</p></div>
    <div class="grid g3" data-stagger>
      <div class="card rv"><div class="ic">${icon('zap')}</div><h3>Zapret без консоли</h3><p>Все 22 оригинальные стратегии Flowseal запускаются в фоне — без чёрных окон и лишних значков. Game Filter и IPSet — переключателями.</p></div>
      <div class="card rv"><div class="ic">${icon('send')}</div><h3>Telegram Proxy без трея</h3><p>Официальный движок TG WS Proxy работает в фоне: одно подключение «Открыть в Telegram» — и никакой путаницы в системном трее.</p></div>
      <div class="card rv"><div class="ic">${icon('flask')}</div><h3>Поиск лучшей стратегии</h3><p>Встроенный тестер по очереди проверяет стратегии на реальных сайтах и показывает фактический результат — без выдуманных цифр.</p></div>
      <div class="card rv"><div class="ic">${icon('game')}</div><h3>Игровые профили</h3><p>Dead by Daylight, Rust, CS2, Dota 2, PUBG, Apex, Fortnite — и свои игры: у каждого профиля своя стратегия.</p></div>
      <div class="card rv"><div class="ic">${icon('refresh')}</div><h3>Автообновления</h3><p>Приложение, Zapret и TG WS Proxy обновляются независимо. Проверка контрольных сумм, резервные копии, откат при ошибке.</p></div>
      <div class="card rv"><div class="ic">${icon('shield')}</div><h3>Уважение к системе</h3><p>Стандартный UAC, никакого отключения антивируса, опциональная анонимная статистика. Полное удаление — одной кнопкой в настройках.</p></div>
    </div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Интерфейс</span><h2>Продуманный <b>до деталей</b></h2>
    <p>Тёмная и светлая темы, сезонные оформления, плавные анимации, честные статусы. Скриншоты — реального приложения.</p></div>
    <div class="shots" data-stagger>
      <figure class="rv-s"><img src="/HABZAP/assets/img/page-home.jpg" alt="Главный экран HABZAP" loading="lazy"><figcaption>Главная</figcaption></figure>
      <figure class="rv-s"><img src="/HABZAP/assets/img/page-zapret.jpg" alt="Раздел Zapret — стратегии HABZAP" loading="lazy"><figcaption>Стратегии Zapret</figcaption></figure>
      <figure class="rv-s"><img src="/HABZAP/assets/img/page-tgproxy.jpg" alt="Раздел Telegram Proxy в HABZAP" loading="lazy"><figcaption>Telegram Proxy</figcaption></figure>
      <figure class="rv-s"><img src="/HABZAP/assets/img/page-testing.jpg" alt="Тестирование стратегий HABZAP" loading="lazy"><figcaption>Тестирование</figcaption></figure>
    </div>
  </div></section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Начать</span><h2>Три шага до результата</h2></div>
    <div class="steps rv">
      <div class="step"><div><h3>Скачайте и установите</h3><p>Установщик весит около 115 МБ, установка в профиль пользователя — без прав администратора. Есть portable-версия.</p></div></div>
      <div class="step"><div><h3>Нажмите «Запустить всё»</h3><p>Подтвердите запрос прав администратора (нужен драйверу WinDivert) — Zapret запустится скрыто, а Telegram Proxy поднимется локально.</p></div></div>
      <div class="step"><div><h3>Подключите Telegram</h3><p>Кнопка «Открыть в Telegram» настроит Telegram Desktop автоматически. Если сервис не открывается — тестер найдёт рабочую стратегию.</p></div></div>
    </div>
    <div class="hero-cta rv" style="margin-top:28px">
      <a class="btn btn-primary" href="https://github.com/HABEICM/HABZAP/releases/latest">Скачать для Windows x64</a>
      <a class="btn btn-ghost" href="/HABZAP/download.html">Все варианты загрузки</a>
    </div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Честно</span><h2>Что нужно знать</h2></div>
    <div class="grid g2">
      <div class="card rv"><div class="ic">${icon('eye')}</div><h3>Открытая бета</h3><p>Функции могут работать не во всех сетях и не со всеми играми: провайдеры и блокировки меняются. О проблемах пишите автору — <a href="https://t.me/hasimzq" style="color:var(--lime)">@hasimzq</a>.</p></div>
      <div class="card rv"><div class="ic">${icon('lock')}</div><h3>Приватность</h3><p style="margin-top:10px">Анонимная статистика опциональна (отключается в настройках). Что хранится на вашем ПК и когда HABZAP выходит в сеть — <a href="https://github.com/HABEICM/HABZAP/blob/main/PRIVACY.md" style="color:var(--lime)">в политике конфиденциальности</a>.</p></div>
    </div>
  </div></section>`,
});

// ---------------- download ----------------
page({
  path: '/download.html',
  title: 'Скачать HABZAP бесплатно — установщик и Portable для Windows x64',
  desc: 'Скачать HABZAP: установщик Windows x64 и portable-версия с GitHub Releases. Бесплатно, без регистрации. Системные требования, контрольные суммы SHA-256, история изменений.',
  kw: 'HABZAP скачать, HABZAP скачать бесплатно, HABZAP Windows, HABZAP portable, zapret программа скачать',
  jsonld: JSON.stringify(APP_LD),
  body: `
  <section class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Загрузка</span><h2>Скачать HABZAP</h2>
    <p>Версия <span class="ver" data-release-version>1.0.0-beta.1</span> · обновлено <span data-release-date>2 декабря 2026</span>. Файлы публикуются на GitHub Releases — ссылка всегда ведёт на актуальную версию.</p></div>

    <div class="dl rv">
      <div class="dl-item">
        <div class="t">Установщик Windows x64</div>
        <div class="m" data-release-size>≈ 115 МБ · Windows 10/11 · рекомендуются</div>
        <a class="btn btn-primary" href="https://github.com/HABEICM/HABZAP/releases/latest">${icon('play')} Скачать установщик</a>
        <div class="m">Запустите → «Установить». Ярлыки создадутся автоматически.</div>
      </div>
      <div class="dl-item">
        <div class="t">Portable-версия</div>
        <div class="m" data-release-size>≈ 115 МБ · без установки</div>
        <a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP/releases/latest">${icon('play')} Скачать portable</a>
        <div class="m">Запускается из любой папки без установки.</div>
      </div>
      <div class="dl-item">
        <div class="t">Исходный код</div>
        <div class="m">Electron + Node · лицензия MIT</div>
        <a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP">${icon('github')} Открыть на GitHub</a>
        <div class="m">Компоненты Flowseal (zapret, tg-ws-proxy) — MIT, WinDivert — LGPL/GPL.</div>
      </div>
      <div class="dl-item">
        <div class="t">История изменений</div>
        <div class="m">Что нового в каждой версии</div>
        <a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP/blob/main/CHANGELOG.md">${icon('refresh')} CHANGELOG.md</a>
        <div class="m">Релизы выходят по тегам, сборка — через GitHub Actions.</div>
      </div>
    </div>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Проверка</span><h2>Контрольные суммы</h2>
    <p>К каждому релизу прилагается файл <code>SHA256SUMS.txt</code>. Сравните хеш скачанного файла:</p></div>
    <div class="card rv"><code style="display:block;white-space:pre-wrap">Get-FileHash .\\HABZAP-Setup-x64.exe -Algorithm SHA256</code>
    <p style="margin-top:10px">Совпадает со строкой в <code>SHA256SUMS.txt</code> — файл оригинальный.</p></div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Требования</span><h2>Системные требования</h2></div>
    <div class="grid g3 rv">
      <div class="card"><h3>ОС</h3><p>Windows 10 или Windows 11, 64-разрядная (x64). Для portable — то же.</p></div>
      <div class="card"><h3>Права</h3><p>Права администратора запрашиваются только для запуска Zapret (драйвер WinDivert) — стандартный UAC.</p></div>
      <div class="card"><h3>Место</h3><p>Около 350 МБ после установки. Интернет нужен для обновлений и рекламы; сам zapret работает и без него.</p></div>
    </div>
    <p class="rv" style="margin-top:18px;color:var(--txt3);font-size:13px">Антивирусы иногда помечают WinDivert как RiskTool — известная реакция на перехват трафика, это не вирус. Добавьте папку HABZAP в исключения.</p>
  </div></section>`,
});

// ---------------- zapret ----------------
page({
  path: '/zapret.html',
  title: 'Zapret в HABZAP — обход замедлений Discord и YouTube на Windows',
  desc: 'Как работает Zapret в составе HABZAP: 22 оригинальные стратегии Flowseal, скрытый запуск без консоли, Game Filter, тестирование стратегий. Бесплатно, открытый код.',
  kw: 'zapret windows, zapret discord youtube, обход замедления discord, habzap zapret, zapret программа',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: [
      { '@type': 'Question', name: 'Что делает Zapret в HABZAP?', acceptedAnswer: { '@type': 'Answer', text: 'Zapret обходит замедление и блокировки протоколов DPI для Discord, YouTube и других сервисов. В HABZAP он запускается в фоне одной кнопкой, без консольных окон.' } },
      { '@type': 'Question', name: 'Нужны ли права администратора?', acceptedAnswer: { '@type': 'Answer', text: 'Да, драйверу WinDivert требуются права администратора — HABZAP запрашивает их стандартным диалогом UAC и не обходит защиту Windows.' } },
    ],
  }),
  body: `
  <section class="wrap hero">
    <div>
      <span class="kick">Раздел Zapret</span>
      <h1>Обход замедлений — <b>без чёрных окон</b></h1>
      <p class="lead">В составе HABZAP работает оригинальный <b>zapret-discord-youtube</b> от Flowseal: те же стратегии, те же списки, тот же драйвер WinDivert. HABZAP лишь приводит это в порядок: скрытый запуск, живой статус, понятные переключатели.</p>
      <div class="hero-cta"><a class="btn btn-primary" href="/HABZAP/download.html">Скачать HABZAP</a><a class="btn btn-ghost" href="https://github.com/Flowseal/zapret-discord-youtube">Оригинальный проект</a></div>
    </div>
    <figure class="shot"><img src="/HABZAP/assets/img/page-zapret.jpg" alt="Раздел Zapret в HABZAP: стратегии и фильтры" width="960" loading="eager"></figure>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Стратегии</span><h2>22 стратегии — выбор на главной</h2>
    <p>Стратегия — это набор приёмов обхода DPI. Разные провайдеры по-разному режут трафик, поэтому рабочая стратегия у всех своя.</p></div>
    <div class="grid g3">
      <div class="card rv"><h3>general</h3><p>Базовая стратегия: fake-пакеты для QUIC, Discord voice, multisplit для TLS. Хороший старт по умолчанию.</p></div>
      <div class="card rv"><h3>ALT1–ALT14</h3><p>Альтернативные комбинации техник: разный порядок разбиений, поддельные пакеты, режимы для строгих провайдеров.</p></div>
      <div class="card rv"><h3>FAKE TLS AUTO</h3><p>Автоподбор fake TLS-сертификатов из набора bin-файлов — когда ручные варианты не помогают.</p></div>
    </div>
    <div class="card rv" style="margin-top:14px"><h3>Game Filter и IPSet</h3><p>Game Filter включает обход для портов игр (TCP/UDP выше 1023), IPSet управляет списком IP. Переключаются сегментами в разделе Zapret — формат совместим с оригинальным <code>service.bat</code>.</p></div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Тестирование</span><h2>«Найти лучшую стратегию»</h2>
    <p>HABZAP запускает фирменную утилиту zapret: она по очереди проверяет каждую стратегию на реальных целях (Discord, YouTube, Google, Cloudflare) и пишет отчёт. Приложение показывает фактический рейтинг — без выдуманных цифр, потому что его пишет сам zapret.</p></div>
    <div class="steps rv">
      <div class="step"><div><h3>Запуск</h3><p>Раздел «Тестирование» → «Найти лучшую стратегию». Потребуется UAC, займёт несколько минут.</p></div></div>
      <div class="step"><div><h3>Отчёт</h3><p>Утилита сохраняет отчёт в <code>utils/test results</code>; HABZAP разбирает его и показывает рейтинг: сколько проверок прошло, сколько провалилось.</p></div></div>
      <div class="step"><div><h3>Применение</h3><p>Кнопка «Применить и запустить» включит лучшую стратегию сразу после теста.</p></div></div>
    </div>
  </div></section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Честно</span><h2>Ограничения</h2></div>
    <div class="grid g2 rv">
      <div class="card"><h3>Работает не везде</h3><p>Способы обхода периодически перестают работать: блокировки адаптируются. Если ни одна стратегия не помогла — напишите автору, он следит за обновлениями zapret.</p></div>
      <div class="card"><h3>Только ваши процессы</h3><p>HABZAP останавливает только zapret, который запустил сам. Если zapret работает вне HABZAP, приложение спросит подтверждение, прежде чем его трогать.</p></div>
    </div>
  </div></section>`,
});

// ---------------- telegram proxy ----------------
page({
  path: '/telegram-proxy.html',
  title: 'Telegram Proxy для Windows — ускорение Telegram Desktop в HABZAP',
  desc: 'TG WS Proxy в составе HABZAP: локальный MTProto-прокси для Telegram Desktop, подключение одной кнопкой «Открыть в Telegram», работа без значка в трее. Бесплатно.',
  kw: 'telegram proxy windows, telegram медленно грузит, tg ws proxy, ускорить telegram desktop, habzap telegram',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'HowTo',
    name: 'Подключить Telegram Desktop к прокси HABZAP',
    step: [
      { '@type': 'HowToStep', name: 'Запустить прокси', text: 'В HABZAP откройте раздел «Telegram Proxy» и нажмите «Запустить».' },
      { '@type': 'HowToStep', name: 'Открыть в Telegram', text: 'Нажмите «Открыть в Telegram» — Telegram Desktop предложит подключиться автоматически.' },
    ],
  }),
  body: `
  <section class="wrap hero">
    <div>
      <span class="kick">Раздел Telegram Proxy</span>
      <h1>Telegram — <b>быстрее</b>, без лишних значков</h1>
      <p class="lead">TG WS Proxy поднимает <b>локальный MTProto-прокси</b> и уводит трафик Telegram Desktop через WebSocket-соединения. Данные остаются зашифрованными протоколом Telegram, сторонние серверы не нужны.</p>
      <div class="hero-cta"><a class="btn btn-primary" href="/HABZAP/download.html">Скачать HABZAP</a><a class="btn btn-ghost" href="https://github.com/Flowseal/tg-ws-proxy">Оригинальный проект</a></div>
    </div>
    <figure class="shot"><img src="/HABZAP/assets/img/page-tgproxy.jpg" alt="Раздел Telegram Proxy в HABZAP" width="960" loading="eager"></figure>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Как подключить</span><h2>Одна кнопка вместо настроек</h2></div>
    <div class="steps rv">
      <div class="step"><div><h3>Запустите прокси</h3><p>Раздел «Telegram Proxy» → «Запустить». Через секунду локальный порт будет слушать соединения.</p></div></div>
      <div class="step"><div><h3>«Открыть в Telegram»</h3><p>Telegram Desktop получит ссылку <code>tg://proxy</code> и предложит подключение — подтвердите.</p></div></div>
      <div class="step"><div><h3>Готово</h3><p>Проверить состояние можно кнопкой «Проверить доступность». Ссылку можно скопировать и отправить себе в «Избранное».</p></div></div>
    </div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Фон</span><h2>Работает в фоне — трей остаётся чистым</h2>
    <p>В отличие от оригинального приложения с собственным значком в трее, HABZAP запускает <b>движок прокси без графической оболочки</b>: оригинальный код, тот же конфиг (порт и секрет), но интерфейс — только у HABZAP. Никаких дублирующих значков и окон.</p></div>
    <div class="grid g3 rv">
      <div class="card"><div class="ic">${icon('settings')}</div><h3>Порт и секрет</h3><p>Берутся из стандартного конфига <code>%APPDATA%\\TgWsProxy\\config.json</code>. Настройки Telegram Desktop сохраняются.</p></div>
      <div class="card"><div class="ic">${icon('eye')}</div><h3>Диагностика</h3><p>Если порт занят другой программой, HABZAP покажет её имя и PID вместо загадочной ошибки.</p></div>
      <div class="card"><div class="ic">${icon('bolt')}</div><h3>Независимость</h3><p>Прокси работает отдельно от Zapret: можно включать оба, каждый по отдельности или ничего.</p></div>
    </div>
  </div></section>`,
});

// ---------------- game profiles ----------------
page({
  path: '/game-profiles.html',
  title: 'Игровые профили HABZAP — стратегии для DBD, Rust, CS2, Dota 2 и других',
  desc: 'Игровые профили HABZAP: своя стратегия zapret для каждой игры — Dead by Daylight, Rust, Counter-Strike 2, Dota 2, PUBG, Apex Legends, Fortnite. Автоопределение запущенной игры.',
  kw: 'zapret для игр, dbd лаги решение, cs2 высокий пинг блокировка, dota 2 лаги провайдер, игровой профиль zapret',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList',
    name: 'Игровые профили HABZAP',
    itemListElement: ['Dead by Daylight', 'Rust', 'Counter-Strike 2', 'Dota 2', 'PUBG', 'Apex Legends', 'Fortnite'].map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n })),
  }),
  body: `
  <section class="wrap hero">
    <div>
      <span class="kick">Игровые профили</span>
      <h1>Своя стратегия — <b>для каждой игры</b></h1>
      <p class="lead">Профиль связывает игру со стратегией zapret: включили профиль — при обнаружении запущенной игры HABZAP подскажет нужный режим. Никаких выдуманных конфигураций: профиль применяет выбранные вами стратегии.</p>
      <div class="hero-cta"><a class="btn btn-primary" href="/HABZAP/download.html">Скачать HABZAP</a></div>
    </div>
    <figure class="shot"><img src="/HABZAP/assets/img/page-profiles.jpg" alt="Игровые профили HABZAP" width="960" loading="eager"></figure>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Предустановленные</span><h2>7 игр из коробки</h2></div>
    <div class="grid g3">
      ${['Dead by Daylight', 'Rust', 'Counter-Strike 2', 'Dota 2', 'PUBG', 'Apex Legends', 'Fortnite'].map((n) => `<div class="card rv"><div class="ic">${icon('game')}</div><h3>${n}</h3><p>Профиль готов: укажите EXE и стратегию — остальное HABZAP запомнит.</p></div>`).join('')}
      <div class="card rv"><div class="ic">${icon('plus2')}</div><h3>Своя игра</h3><p>Кнопка «Добавить игру»: имя, EXE, процессы для автоопределения, стратегия.</p></div>
    </div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Механика</span><h2>Без конфликтов</h2></div>
    <div class="grid g2 rv">
      <div class="card"><h3>Автоопределение</h3><p>Кнопка «Определить игру» находит запущенный процесс из ваших профилей и подсказывает, какой профиль активен.</p></div>
      <div class="card"><h3>Проверка конфликтов</h3><p>Если два профиля претендуют на одну игру с разными стратегиями, HABZAP предупредит и переключит профили эксклюзивно.</p></div>
    </div>
  </div></section>`,
});

// ---------------- updates ----------------
page({
  path: '/updates.html',
  title: 'Обновления HABZAP — автообновление приложения, Zapret и TG WS Proxy',
  desc: 'Как обновляется HABZAP: три независимых источника (приложение, Zapret, TG WS Proxy), проверка SHA-256, резервные копии, откат при ошибке. Настройка интервала проверки.',
  kw: 'habzap обновление, обновление zapret автоматически, tg ws proxy обновить, автообновление windows приложение',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'HowTo',
    name: 'Обновить HABZAP',
    step: [{ '@type': 'HowToStep', name: 'Проверка', text: 'Откройте раздел «Обновления» и нажмите «Проверить обновления».' }, { '@type': 'HowToStep', name: 'Установка', text: 'Нажмите «Обновить» — HABZAP скачает версию, проверит SHA-256 и установит с резервной копией.' }],
  }),
  body: `
  <section class="wrap hero">
    <div>
      <span class="kick">Обновления</span>
      <h1>Всегда <b>актуальная версия</b></h1>
      <p class="lead">Три независимых источника обновлений: само приложение, дистрибутив Zapret и TG WS Proxy. Ничего не зависит друг от друга: обновление прокси не трогает zapret и наоборот.</p>
      <div class="hero-cta"><a class="btn btn-primary" href="https://github.com/HABEICM/HABZAP/releases/latest">Последний релиз</a></div>
    </div>
    <figure class="shot"><img src="/HABZAP/assets/img/page-updates.jpg" alt="Раздел обновлений HABZAP" width="960" loading="eager"></figure>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Механика</span><h2>Безопасно и предсказуемо</h2></div>
    <div class="grid g3 rv">
      <div class="card"><div class="ic">${icon('shield')}</div><h3>Контрольные суммы</h3><p>Каждая загрузка проверяется по SHA-256, архив распаковывается во временную папку и валидируется до установки.</p></div>
      <div class="card"><div class="ic">${icon('lock')}</div><h3>Резервные копии</h3><p>Перед заменой компонента старая версия сохраняется в папку backups — при ошибке всё откатывается.</p></div>
      <div class="card"><div class="ic">${icon('settings')}</div><h3>Без прав администратора</h3><p>Обновлённые компоненты ставятся в профиль пользователя и работают и в установленной, и в portable-версии.</p></div>
    </div>
    <div class="card rv" style="margin-top:14px"><h3>Интервал проверки</h3><p>Проверка выполняется при запуске и далее по расписанию: каждый час, раз в 3, 6, 12 или 24 часа. О доступных обновлениях сообщает системное уведомление и значок в меню.</p></div>
  </div></section>`,
});

// ---------------- faq ----------------
page({
  path: '/faq.html',
  title: 'Частые вопросы о HABZAP — установка, zapret, Telegram, антивирус',
  desc: 'Ответы на частые вопросы о HABZAP: что это, безопасно ли, почему антивирус ругается, как работает zapret, нужен ли VPN, какие требования к Windows.',
  kw: 'habzap что это, zapret безопасно, почему антивирус ругается на windivert, telegram proxy безопасно',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: [
      { '@type': 'Question', name: 'Что такое HABZAP?', acceptedAnswer: { '@type': 'Answer', text: 'Бесплатное Windows-приложение, объединяющее zapret (обход замедлений Discord/YouTube) и TG WS Proxy (ускорение Telegram Desktop) под единым управлением.' } },
      { '@type': 'Question', name: 'HABZAP бесплатный?', acceptedAnswer: { '@type': 'Answer', text: 'Да. Приложение распространяется бесплатно по лицензии MIT. Содержится за счёт ненавязчивой рекламной полосы, которую можно отключить в настройках.' } },
      { '@type': 'Question', name: 'Почему антивирус ругается на WinDivert?', acceptedAnswer: { '@type': 'Answer', text: 'WinDivert — драйвер перехвата трафика, который используют и злонамеренные программы. Это известная реакция на zapret, средство не является вирусом. Добавьте папку HABZAP в исключения антивируса.' } },
      { '@type': 'Question', name: 'Нужен ли VPN?', acceptedAnswer: { '@type': 'Answer', text: 'Нет. Zapret работает с вашим обычным соединением, изменяя пакеты так, чтобы DPI-системы не распознавали и не замедляли их. TG WS Proxy тоже работает локально без сторонних серверов.' } },
      { '@type': 'Question', name: 'Какие данные собирает HABZAP?', acceptedAnswer: { '@type': 'Answer', text: 'Никакие. Нет телеметрии, аналитики и трекеров. Единственные сетевые запросы — проверка обновлений на GitHub и загрузка рекламных баннеров.' } },
      { '@type': 'Question', name: 'Почему Zapret не работает у меня?', acceptedAnswer: { '@type': 'Answer', text: 'Способы обхода периодически перестают действовать: блокировки адаптируются. Запустите «Найти лучшую стратегию» в разделе «Тестирование» — утилита проверит все стратегии на реальных сайтах и покажет фактический результат.' } },
      { '@type': 'Question', name: 'Это законно?', acceptedAnswer: { '@type': 'Answer', text: 'HABZAP — сетевой инструмент для доступа к уже доступным вам сервисам. Он не взламывает ничего и не скрывает вашу личность. Используйте в соответствии с законодательством вашей страны.' } },
      { '@type': 'Question', name: 'Как полностью удалить HABZAP?', acceptedAnswer: { '@type': 'Answer', text: 'Настройки → «Удалить HABZAP полностью». Есть два режима: с сохранением настроек и с полным удалением всех данных.' } },
    ],
  }),
  body: `
  <section class="wrap sec">
    <div class="sec-head rv"><span class="kick2">FAQ</span><h2>Частые вопросы</h2></div>
    <div class="faq rv">
      <details open><summary>Что такое HABZAP?</summary><p>Бесплатное Windows-приложение, объединяющее zapret (обход замедлений Discord/YouTube) и TG WS Proxy (ускорение Telegram Desktop) под единым управлением. Оба компонента — оригинальные проекты Flowseal, HABZAP управляет ими без изменения файлов.</p></details>
      <details><summary>HABZAP бесплатный?</summary><p>Да, лицензия MIT. Проект содержится за счёт ненавязчивой рекламной полосы в главном окне — её можно отключить в настройках. Никаких платных функций и подписок нет.</p></details>
      <details><summary>Почему антивирус ругается на WinDivert?</summary><p>WinDivert — легитимный драйвер перехвата трафика, который используется в том числе вредоносным ПО, поэтому антивирусы относятся к нему настороженно. Это известная реакция на zapret. Добавьте папку HABZAP в исключения — отключать антивирус полностью не нужно.</p></details>
      <details><summary>Нужен ли VPN?</summary><p>Нет. Zapret работает с вашим обычным соединением, изменяя пакеты так, чтобы системы анализа трафика не распознавали и не замедляли их. TG WS Proxy тоже работает локально, без сторонних серверов.</p></details>
      <details><summary>Какие данные собирает HABZAP?</summary><p>Никакие. Нет телеметрии, аналитики и трекеров. Приложение обращается в сеть только за обновлениями (GitHub) и рекламными баннерами.</p></details>
      <details><summary>Почему Zapret не работает у меня?</summary><p>Обходы периодически перестают действовать. Откройте «Тестирование» → «Найти лучшую стратегию»: утилита zapret по очереди проверит все стратегии на реальных сайтах и покажет фактический результат. Если ничего не помогло — напишите автору в Telegram.</p></details>
      <details><summary>Это законно?</summary><p>HABZAP — сетевой инструмент для доступа к сервисам, доступным вам; он ничего не взламывает и не скрывает личность. Используйте в соответствии с законодательством вашей страны.</p></details>
      <details><summary>Как полностью удалить HABZAP?</summary><p>Настройки → «Удалить HABZAP полностью». Два режима: с сохранением настроек и с полным удалением всех данных. Также работает стандартное удаление через «Параметры → Приложения».</p></details>
      <details><summary>Где исходный код?</summary><p><a href="https://github.com/HABEICM/HABZAP" style="color:var(--lime)">github.com/HABEICM/HABZAP</a> — сборка через GitHub Actions, каждый релиз сопровождается контрольными суммами SHA-256.</p></details>
    </div>
  </section>`,
});

// ---------------- advertisers ----------------
page({
  path: '/advertisers.html',
  title: 'Реклама в HABZAP — размещение для рекламодателей',
  desc: 'Разместите рекламу в HABZAP: компактный баннер в приложении для Windows, форматы PNG/JPG/GIF/WebP/SVG/MP4/WebM, точные сроки и приоритеты. Контакты: Telegram @hasimzq.',
  kw: 'реклама в приложении windows, разместить рекламу софт, реклама zapret аудитория, habzap реклама',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Service',
    name: 'Размещение рекламы в HABZAP',
    provider: { '@type': 'Person', name: 'HABEICM' },
    areaServed: 'RU',
    description: 'Баннерное размещение в настольном приложении HABZAP для Windows.',
  }),
  body: `
  <section class="wrap hero">
    <div>
      <span class="kick">Рекламодателям</span>
      <h1>Ваш баннер — <b>в приложении</b>, которым пользуются каждый день</h1>
      <p class="lead">HABZAP — утилита, которую открывают, когда нужно, чтобы интернет просто работал: Discord, YouTube, Telegram. Один баннер, аккуратная полоса внизу, никакого pop-up ада.</p>
      <div class="hero-cta"><a class="btn btn-primary" href="https://t.me/hasimzq">${icon('tg')} Обсудить в Telegram</a></div>
      <div class="hero-note"><span>Telegram: <a href="https://t.me/hasimzq" style="color:var(--lime)">@hasimzq</a></span><span>E-mail: по запросу</span></div>
    </div>
    <figure class="shot"><img src="/HABZAP/assets/img/page-ads.jpg" alt="Рекламный раздел HABZAP" width="960" loading="eager"></figure>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Место</span><h2>Что получает рекламодатель</h2></div>
    <div class="grid g3 rv">
      <div class="card"><div class="ic">${icon('eye')}</div><h3>Компактная полоса</h3><p>Один баннер в главном окне: не перекрывает интерфейс, без кнопки закрытия, с честной подписью «Реклама».</p></div>
      <div class="card"><div class="ic">${icon('settings')}</div><h3>Точные условия</h3><p>Даты начала и окончания, приоритет показа, порядок ротации — всё фиксируется в манифесте.</p></div>
      <div class="card"><div class="ic">${icon('refresh')}</div><h3>Мгновенная смена</h3><p>Креативы обновляются удалённо: заменили баннер — пользователи увидят его в течение часа, без обновления приложения.</p></div>
    </div>
  </div></section>

  <section><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Форматы</span><h2>Требования к материалам</h2></div>
    <div class="grid g2 rv">
      <div class="card"><h3>Изображения</h3><p>PNG, JPG, JPEG, GIF, WebP, SVG — до 5 МБ. Рекомендуемый размер 720×62 (компактная полоса).</p></div>
      <div class="card"><h3>Видео</h3><p>MP4, WebM — до 25 МБ и 30 секунд, воспроизводится без звука и по кругу.</p></div>
      <div class="card"><h3>Правила</h3><p>Только HTTPS-источник, проверка SHA-256. Запрещены материалы, нарушающие законодательство РФ.</p></div>
      <div class="card"><h3>Честность</h3><p>Никакой скрытой телеметрии показов: HABZAP не сообщает никому, что и когда показано. Аналитику согласовывайте отдельно.</p></div>
    </div>
  </div></section>`,
});

// ---------------- contacts ----------------
page({
  path: '/contacts.html',
  title: 'Контакты HABZAP — Telegram автора, поддержка и реклама',
  desc: 'Связаться с автором HABZAP: Telegram @hasimzq — поддержка, сообщения об ошибках, предложения и размещение рекламы.',
  kw: 'habzap контакты, habzap telegram, связаться habzap',
  jsonld: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ContactPage',
    name: 'Контакты HABZAP',
    mainEntity: { '@type': 'Person', name: 'HABEICM', sameAs: 'https://t.me/hasimzq' },
  }),
  body: `
  <section class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Контакты</span><h2>Связаться с автором</h2>
    <p>HABZAP — проект одного разработчика. Самый быстрый способ связи — Telegram.</p></div>
    <div class="tg-card rv">
      <div class="tg-ava">${icon('tg')}</div>
      <div style="flex:1">
        <h3 style="font-size:16px">HABEICM · автор HABZAP</h3>
        <p style="color:var(--txt2);font-size:13.5px;margin-top:4px">Поддержка, ошибки, предложения, сотрудничество и размещение рекламы.</p>
        <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn btn-primary" href="https://t.me/hasimzq">${icon('tg')} Открыть @hasimzq в Telegram</a>
          <a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP/issues">${icon('github')} Сообщить о проблеме на GitHub</a>
        </div>
      </div>
    </div>
    <div class="card rv" style="margin-top:14px"><h3>E-mail</h3><p>Пока не подключён — будет добавлен позже. Все вопросы сейчас принимает Telegram.</p></div>
  </section>

  <section class="sec-alt"><div class="wrap sec">
    <div class="sec-head rv"><span class="kick2">Реклама</span><h2>Рекламодателям</h2>
    <p>Компактный баннер в приложении HABZAP: форматы PNG/JPG/GIF/WebP/SVG/MP4/WebM, точные сроки и приоритеты показа.</p></div>
    <div class="hero-cta rv"><a class="btn btn-primary" href="https://t.me/hasimzq">${icon('tg')} Обсудить размещение</a><a class="btn btn-ghost" href="/HABZAP/advertisers.html">Подробнее о месте</a></div>
  </div></section>`,
});

// ---------------- versions (changelog) ----------------
function mdToHtml(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const out = [];
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (/^##\s/.test(line)) { if (out.length) out.push('</section>'); out.push(`<section class="panel card" style="margin-bottom:16px"><h2 style="font-family:var(--fd);font-size:19px;font-weight:700;margin-bottom:10px">${esc(line.replace(/^##\s/, ''))}</h2>`); continue; }
    if (/^###\s/.test(line)) { out.push(`<h3 style="font-family:var(--fd);font-size:14.5px;font-weight:600;margin:14px 0 6px">${esc(line.replace(/^###\s/, ''))}</h3>`); continue; }
    if (/^[-*]\s/.test(line)) { out.push(`<li style="margin:4px 0 4px 18px;color:var(--txt2);font-size:13.5px">${esc(line.replace(/^[-*]\s/, '')).replace(/\*\*(.+?)\*\*/g, '<b style="color:var(--txt)">$1</b>').replace(/`(.+?)`/g, '<code style="font-family:var(--mono);font-size:12px">$1</code>')}</li>`); continue; }
    if (/^\s*$/.test(line)) continue;
    out.push(`<p style="color:var(--txt2);font-size:13.5px;margin:6px 0">${esc(line)}</p>`);
  }
  if (out.length) out.push('</section>');
  return out.join('\n');
}
const changelog = mdToHtml(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'));
page({
  path: '/versions.html',
  title: 'История версий HABZAP — все изменения по релизам',
  description: 'Changelog HABZAP: что нового в каждой версии — исправления, новые функции, изменения в Zapret и Telegram Proxy.',
  keywords: 'HABZAP changelog, история версий, обновления',
  jsonld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Главная', item: BASE + '/' }, { '@type': 'ListItem', position: 2, name: 'История версий', item: BASE + '/versions.html' }] },
  body: `
  <section class="wrap hero"><div>
    <span class="kick">Changelog</span>
    <h1>История версий <b>HABZAP</b></h1>
    <p class="lead">Все изменения — от первого публичного релиза до текущей сборки. Приложение обновляется автоматически, но здесь можно всегда посмотреть, что именно изменилось.</p>
    <div class="hero-cta"><a class="btn btn-primary" href="/HABZAP/download.html">Скачать последнюю версию</a><a class="btn btn-ghost" href="https://github.com/HABEICM/HABZAP/releases">Все релизы на GitHub</a></div>
  </div></section>
  <section class="wrap"><div style="max-width:860px">
    ${changelog}
  </div></section>`,
});

// ---------------- sitemap / robots / 404 ----------------
const urls = ['/', '/download.html', '/zapret.html', '/telegram-proxy.html', '/game-profiles.html', '/updates.html', '/faq.html', '/advertisers.html', '/contacts.html', '/versions.html'];
fs.writeFileSync(path.join(SITE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${BASE}${u === '/' ? '/' : u}</loc><changefreq>weekly</changefreq><priority>${u === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n')}
</urlset>`, 'utf8');
fs.writeFileSync(path.join(SITE, 'robots.txt'), `User-agent: *
Allow: /
Sitemap: ${BASE}/sitemap.xml
`, 'utf8');
fs.writeFileSync(path.join(SITE, '404.html'), fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), 'utf8');
console.log('sitemap, robots, 404 written');