'use strict';
// demo.html: fully isolated interactive mock of the HABZAP app — no real processes, no network, local state only.
const fs = require('fs');
const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Интерактивная демонстрация — HABZAP</title>
<meta name="description" content="Попробуйте интерфейс HABZAP прямо в браузере: Zapret, Telegram Proxy, игровые профили и поддержка — всё в изолированной демо-версии." />
<link rel="icon" href="assets/brand/favicon-32.png" />
<link rel="stylesheet" href="assets/css/site.css" />
<style>
.demo-shell { display: flex; min-height: 88vh; border-radius: 18px; overflow: hidden; border: 1px solid var(--line); background: #0B0F14; color: #E8EDF2; box-shadow: 0 30px 80px rgba(0,0,0,.45); }
.dside { width: 210px; flex: none; background: #10151C; border-right: 1px solid #1E2630; padding: 16px 10px; display: flex; flex-direction: column; gap: 2px; }
.dbrand { display: flex; gap: 9px; align-items: center; padding: 4px 8px 14px; font-weight: 800; letter-spacing: 1.6px; }
.dbrand b { color: var(--lime); }
.dnav { display: flex; flex-direction: column; gap: 2px; }
.dnav button { text-align: left; background: none; border: none; color: #AEB9C6; font: inherit; font-size: 13px; padding: 8px 10px; border-radius: 8px; cursor: pointer; }
.dnav button:hover { background: #18202A; color: #fff; }
.dnav button.on { background: #1B2430; color: #fff; }
.dnav button.on::before { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--lime); margin-right: 8px; }
.dmain { flex: 1; min-width: 0; padding: 22px 26px; overflow-y: auto; }
.dpage { display: none; } .dpage.on { display: block; animation: rise .35s var(--ease) both; }
.dtitle { font-size: 22px; font-weight: 800; margin-bottom: 6px; }
.dsub { color: #8D99A8; font-size: 12.5px; margin-bottom: 16px; }
.dcard { background: #121923; border: 1px solid #1E2630; border-radius: 14px; padding: 16px 18px; margin-bottom: 12px; }
.seg { display: flex; gap: 6px; flex-wrap: wrap; }
.seg button { background: #18202A; border: 1px solid #243140; color: #AEB9C6; border-radius: 9px; padding: 7px 14px; font: inherit; font-size: 12.5px; cursor: pointer; transition: all .15s; }
.seg button.on { background: var(--lime); color: #0B0F14; border-color: var(--lime); font-weight: 700; }
.seg button.applying { opacity: .6; cursor: wait; }
.dbtn { background: var(--lime); color: #0B0F14; border: none; border-radius: 10px; padding: 10px 20px; font: inherit; font-weight: 700; cursor: pointer; }
.dbtn.ghost { background: #18202A; color: #E8EDF2; border: 1px solid #243140; }
.dstat { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; background: #18202A; border: 1px solid #243140; font-size: 12.5px; }
.dstat.ok::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--lime); }
.dtoast { position: fixed; right: 18px; bottom: 18px; background: var(--lime); color: #0B0F14; font-weight: 700; padding: 10px 18px; border-radius: 10px; animation: rise .3s var(--ease) both; z-index: 9; }
.demo-banner { max-width: 1120px; margin: 18px auto 8px; display: flex; gap: 10px; align-items: center; justify-content: center; color: var(--txt-3); font-size: 12.5px; }
.demo-banner b { color: var(--lime); }
.strat { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
.strat button { background: #18202A; border: 1px solid #243140; color: #AEB9C6; border-radius: 8px; padding: 6px 12px; font: inherit; font-size: 12px; cursor: pointer; }
.strat button.on { background: #22422C; color: var(--lime); border-color: #2E5D3A; }
.dswitch { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; }
.sw { width: 42px; height: 24px; border-radius: 999px; background: #243140; position: relative; cursor: pointer; transition: background .2s; flex: none; }
.sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform .2s var(--ease); }
.sw.on { background: var(--lime); } .sw.on::after { transform: translateX(18px); }
@media (max-width: 760px) { .dside { width: 64px; } .dside .lbl { display: none; } .dbrand .n { display: none; } .dmain { padding: 16px; } }
</style>
</head>
<body>
<div class="wrap">
  <header class="site-head" id="top"><nav class="nav-inner">
    <a class="brand" href="index.html"><img src="assets/brand/icon-64.png" alt="" width="30" height="30" /><span>HAB<b>ZAP</b></span></a>
    <div class="nav-links"><a href="index.html">Главная</a><a href="download.html">Скачать</a><a href="demo.html" class="active">Демо</a><a href="support.html">Поддержка</a></div>
  </nav></header>
  <main class="page-wrap" style="padding: 20px 18px 40px">
    <div class="demo-banner">🟡 <b>Интерактивная демонстрация</b> — это макет интерфейса в браузере. Никакие системные настройки и процессы не затрагиваются. <a href="download.html">Установить настоящее приложение →</a></div>
    <div class="demo-shell">
      <aside class="dside">
        <div class="dbrand"><img src="assets/brand/icon-64.png" width="26" height="26" alt="" /><span class="n">HAB<b>ZAP</b></span></div>
        <div class="dnav">
          <button data-p="home" class="on">🏠 <span class="lbl">Главная</span></button>
          <button data-p="zapret">🛡 <span class="lbl">Zapret</span></button>
          <button data-p="tg">✈️ <span class="lbl">Telegram Proxy</span></button>
          <button data-p="profiles">🎮 <span class="lbl">Профили</span></button>
          <button data-p="settings">⚙️ <span class="lbl">Настройки</span></button>
          <button data-p="support">🛟 <span class="lbl">Поддержка</span></button>
        </div>
        <div style="margin-top:auto; padding: 10px 8px; font-size: 10px; color: #5C6975; letter-spacing: 1.4px;">DEMO · HABEICM</div>
      </aside>
      <div class="dmain">
        <section class="dpage on" id="dp-home">
          <div class="dtitle">Управление обходом — в одном окне</div>
          <div class="dsub">Так выглядит главное окно HABZAP: статус компонентов, запуск одной кнопкой и быстрый доступ ко всему.</div>
          <div class="dcard"><div class="dstat ok" id="home-status">Всё работает</div><div style="margin-top:10px;color:#8D99A8;font-size:12.5px">Zapret и Telegram Proxy активны — стратегия <b id="home-strat" style="color:#E8EDF2">general (ALT11)</b></div>
          <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap"><button class="dbtn" onclick="stopAll()">Остановить всё</button><button class="dbtn ghost" onclick="startAll()">Запустить всё</button></div></div>
          <div class="dcard"><b>Zapret</b><div style="color:#8D99A8;font-size:12px;margin-top:4px">Обход DPI для Discord и YouTube · v2.0.0</div></div>
          <div class="dcard"><b>Telegram Proxy</b><div style="color:#8D99A8;font-size:12px;margin-top:4px">MTProto → WebSocket · локальный прокси · v1.12.0</div></div>
        </section>
        <section class="dpage" id="dp-zapret">
          <div class="dtitle">Zapret</div>
          <div class="dsub">Попробуйте так же, как в приложении: выбор стратегии и фильтры применяются с мгновенной подсветкой.</div>
          <div class="dcard"><div style="margin-bottom:8px; font-size: 13px; color:#AEB9C6">Game Filter</div>
            <div class="seg" id="gf"><button data-v="disabled">Выкл</button><button data-v="tcp">TCP</button><button data-v="udp">UDP</button><button data-v="all">TCP + UDP</button></div></div>
          <div class="dcard"><div style="margin-bottom:8px; font-size: 13px; color:#AEB9C6">IPSet Filter</div>
            <div class="seg" id="ips"><button data-v="none">none</button><button data-v="loaded">loaded</button><button data-v="any">any</button></div></div>
          <div class="dcard"><div style="font-size: 13px; color:#AEB9C6">Стратегия</div>
            <div class="strat" id="strats"></div></div>
          <div style="display:flex; gap:10px; flex-wrap:wrap"><button class="dbtn" id="zrun" onclick="zStart()">Запустить</button><button class="dbtn ghost" onclick="zStop()">Остановить</button><span class="dstat" id="zstat">Остановлен</span></div>
        </section>
        <section class="dpage" id="dp-tg">
          <div class="dtitle">Telegram Proxy</div>
          <div class="dsub">Локальный MTProto-прокси поверх WebSocket для Telegram.</div>
          <div class="dcard"><div style="display:flex; justify-content:space-between; align-items:center"><b>Движок</b><span class="dstat" id="tgstat">Остановлен</span></div>
          <div style="margin-top:12px; display:flex; gap:10px"><button class="dbtn" onclick="tgStart()">Запустить</button><button class="dbtn ghost" onclick="tgStop()">Остановить</button></div></div>
          <div class="dcard"><b>Как подключить Telegram</b><div style="color:#8D99A8;font-size:12.5px;margin-top:6px">В настройках Telegram: прокси SOCKS5 → 127.0.0.1:1443. HABZAP показывает ссылку и статус соединения.</div></div>
        </section>
        <section class="dpage" id="dp-profiles">
          <div class="dtitle">Игровые профили</div>
          <div class="dsub">Профиль привязывает игру к стратегии. Добавьте демо-профиль — карточки полностью интерактивны.</div>
          <div id="plist"></div>
          <button class="dbtn ghost" onclick="addProfile()">＋ Добавить демо-профиль</button>
        </section>
        <section class="dpage" id="dp-settings">
          <div class="dtitle">Настройки</div>
          <div class="dsub">Переключатели — настоящие, меняют этот демо-интерфейс.</div>
          <div class="dcard"><div class="dswitch"><span>Тёмная тема демо</span><div class="sw on" id="swDark" onclick="this.classList.toggle('on'); document.querySelector('.demo-shell').style.background = this.classList.contains('on') ? '#0B0F14' : '#F4F7FA'; document.querySelector('.demo-shell').style.color = this.classList.contains('on') ? '#E8EDF2' : '#101820'"></div></div>
          <div class="dswitch"><span>Сезонное оформление: Зима ❄️</span><div class="sw on" onclick="this.classList.toggle('on'); toast(this.classList.contains('on') ? 'Зимняя тема: акценты холодные' : 'Стандартная тема')"></div></div>
          <div class="dswitch"><span>Автозапуск компонентов</span><div class="sw" onclick="this.classList.toggle('on'); toast('Демо: настройка сохранена')"></div></div></div>
          <div class="dcard"><b>Профиль пользователя</b><div class="dstat" style="margin-top:10px">ID: HAB-DEMO</div></div>
        </section>
        <section class="dpage" id="dp-support">
          <div class="dtitle">Центр поддержки</div>
          <div class="dsub">Сценарий создания обращения. Демо-данные не покидают браузер.</div>
          <div class="dcard">
            <div class="seg" id="cat"><button data-v="zapret" class="on">Не запускается Zapret</button><button data-v="tgproxy">Telegram Proxy</button><button data-v="other">Другое</button></div>
            <input id="subj" placeholder="Тема обращения" style="width:100%; margin-top:12px; background:#18202A; border:1px solid #243140; color:#E8EDF2; border-radius:10px; padding:10px 12px; font: inherit" />
            <button class="dbtn" style="margin-top:12px" onclick="sendTicket()">Отправить обращение</button>
            <div id="ticket-flow" style="margin-top:14px"></div>
          </div>
        </section>
      </div>
    </div>
  </main>
  <footer class="site-foot"><div class="foot-in">
    <div class="fb">HAB<b>ZAP</b></div>
    <div class="fl"><a href="download.html">Скачать</a><a href="demo.html">Демо</a><a href="support.html">Поддержка</a><a href="https://github.com/HABEICM/HABZAP">GitHub</a></div>
    <div class="fc">© HABEICM · demo-режим полностью локальный</div>
  </div></footer>
</div>
<script>
(function () {
  var state = { zapret: 'stopped', tg: 'stopped', strat: 'general (ALT11)', gf: 'disabled', ips: 'none', profiles: [
    { name: 'Counter-Strike 2', strat: 'general (ALT7)' },
    { name: 'Fortnite', strat: 'general (ALT11)' }
  ] };
  function toast(msg) { var t = document.createElement('div'); t.className = 'dtoast'; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function seg(id, onChange) {
    var box = document.getElementById(id);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (box.dataset.busy) return;
      box.dataset.busy = '1';
      [...box.children].forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('applying');
      setTimeout(function () {
        b.classList.remove('applying'); b.classList.add('on');
        delete box.dataset.busy;
        onChange(b.dataset.v);
      }, 700);
    });
  }
  seg('gf', function (v) { state.gf = v; toast('Game Filter: ' + ({ disabled: 'Выкл', tcp: 'TCP', udp: 'UDP', all: 'TCP + UDP' })[v] + ' — применено'); });
  seg('ips', function (v) { state.ips = v; toast('IPSet: ' + v + ' — применено'); });
  var strategies = ['general', 'general (ALT5)', 'general (ALT6)', 'general (ALT7)', 'general (ALT8)', 'general (ALT9)', 'general (ALT10)', 'general (ALT11)', 'general (ALT12)', 'general (FAKE TLS)'];
  function paintStrats() {
    var box = document.getElementById('strats'); box.innerHTML = '';
    strategies.forEach(function (s) {
      var b = document.createElement('button'); b.textContent = s;
      if (s === state.strat) b.classList.add('on');
      b.onclick = function () { state.strat = s; paintStrats(); document.getElementById('home-strat').textContent = s; toast('Стратегия: ' + s); };
      box.appendChild(b);
    });
  }
  paintStrats();
  function zStart() { state.zapret = 'running'; document.getElementById('zstat').textContent = 'Запуск…'; document.getElementById('zstat').className = 'dstat'; setTimeout(function () { document.getElementById('zstat').textContent = 'Работает · ' + state.strat; document.getElementById('zstat').className = 'dstat ok'; document.getElementById('home-status').textContent = state.tg === 'running' ? 'Всё работает' : 'Zapret работает'; toast('Zapret запущен'); }, 900); }
  function zStop() { state.zapret = 'stopped'; document.getElementById('zstat').textContent = 'Остановлен'; document.getElementById('zstat').className = 'dstat'; toast('Zapret остановлен'); }
  window.zStart = zStart; window.zStop = zStop;
  function tgStart() { state.tg = 'running'; var s = document.getElementById('tgstat'); s.textContent = 'Подключение…'; s.className = 'dstat'; setTimeout(function () { s.textContent = 'Порт 1443 · готов'; s.className = 'dstat ok'; toast('Telegram Proxy запущен'); }, 800); }
  function tgStop() { state.tg = 'stopped'; var s = document.getElementById('tgstat'); s.textContent = 'Остановлен'; s.className = 'dstat'; toast('Telegram Proxy остановлен'); }
  window.tgStart = tgStart; window.tgStop = tgStop;
  function startAll() { zStart(); tgStart(); }
  function stopAll() { zStop(); tgStop(); }
  window.startAll = startAll; window.stopAll = stopAll;
  function paintProfiles() {
    var box = document.getElementById('plist'); box.innerHTML = '';
    state.profiles.forEach(function (p, i) {
      var d = document.createElement('div'); d.className = 'dcard';
      d.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>' + p.name + '</b><span class="dstat ok">' + p.strat + '</span></div>';
      var del = document.createElement('button'); del.className = 'dbtn ghost'; del.style.cssText = 'margin-top:10px;padding:6px 12px;font-size:12px'; del.textContent = 'Удалить';
      del.onclick = function () { state.profiles.splice(i, 1); paintProfiles(); toast('Профиль удалён'); };
      d.appendChild(del);
      box.appendChild(d);
    });
    if (!state.profiles.length) { var e = document.createElement('div'); e.className = 'dcard'; e.textContent = 'Профилей нет — добавьте первый демо-профиль.'; box.appendChild(e); }
  }
  paintProfiles();
  window.addProfile = function () { state.profiles.push({ name: 'Моя игра ' + (state.profiles.length + 1), strat: state.strat }); paintProfiles(); toast('Демо-профиль добавлен'); };
  seg('cat', function (v) { });
  window.sendTicket = function () {
    var s = document.getElementById('subj').value || 'Без темы';
    var flow = document.getElementById('ticket-flow');
    flow.innerHTML = '<div class="dstat">Отправлено: ' + s + '</div>';
    setTimeout(function () {
      flow.innerHTML += '<div class="dcard" style="border-color: rgba(198,244,50,.35)"><b>Поддержка:</b> Спасибо за обращение! Это демо-ответ. В настоящем приложении ответ появится в разделе «Поддержка» автоматически.</div>';
      toast('Демо-ответ получен');
    }, 1400);
  };
  document.querySelector('.dnav').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('.dnav button').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    document.querySelectorAll('.dpage').forEach(function (p) { p.classList.remove('on'); });
    document.getElementById('dp-' + b.dataset.p).classList.add('on');
  });
})();
</script>
</body>
</html>`;
fs.writeFileSync('site/demo.html', html, 'utf8');
console.log('demo.html written:', html.length, 'chars');
// add "Демо" to the site NAV
let bs = fs.readFileSync('tools/build_site.mjs', 'utf8');
if (!bs.includes('demo.html')) {
  bs = bs.replace("'Поддержка': 'support.html'", "'Поддержка': 'support.html',\n  'Демо': 'demo.html'");
  fs.writeFileSync('tools/build_site.mjs', bs, 'utf8');
  console.log('NAV: Демо added');
}