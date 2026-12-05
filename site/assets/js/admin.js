'use strict';
// HABZAP web admin panel. Created by HABEICM.
// Auth: SHA-256 password check. Publishing: GitHub Contents API with owner PAT.
(function () {
  'use strict';

  const REPO = 'HABEICM/HABZAP';
  const BRANCH = 'main';
  const ADMIN_HASH = 'c30af2da5d2474723261c1842a22f22f89d67b9f2ed3d14d4d371c156ae880a2';
  const MANIFEST_PATH = 'ads/manifest.json';
  const API = 'https://api.github.com';

  let campaigns = [];
  let stagedAsset = null; // { name, base64, format, bytes }
  let pat = localStorage.getItem('habzap_pat') || '';

  const $ = (id) => document.getElementById(id);
  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const c of kids) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return n;
  };

  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function showMsg(msg, type) {
    const box = $('adm-msg');
    box.textContent = msg;
    box.className = 'adm-msg ' + (type || '');
    setTimeout(() => { box.className = 'adm-msg'; }, 8000);
  }

  // ---- GITHUB API HELPERS ----
  function ghFetch(path, method, body, raw) {
    return fetch(API + path, {
      method: method || 'GET',
      headers: {
        'User-Agent': 'HABZAP-Admin',
        'Authorization': 'Bearer ' + pat,
        'Accept': raw ? 'application/vnd.github.raw' : 'application/vnd.github+json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async function getManifest() {
    try {
      const r = await ghFetch(`/repos/${REPO}/contents/${MANIFEST_PATH}?ref=${BRANCH}`, 'GET', null, true);
      if (!r.ok) return { version: 0, campaigns: [], contacts: {} };
      return JSON.parse(await r.text());
    } catch { return { version: 0, campaigns: [], contacts: {} }; }
  }

  async function putFile(filePath, contentB64, message, sha) {
    const body = { message, content: contentB64, branch: BRANCH };
    if (sha) body.sha = sha;
    const r = await ghFetch(`/repos/${REPO}/contents/${filePath}`, 'PUT', body);
    if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.message || `HTTP ${r.status}`); }
    return r.json();
  }

  async function deleteFile(filePath, sha, message) {
    const r = await ghFetch(`/repos/${REPO}/contents/${filePath}`, 'DELETE', { message, sha, branch: BRANCH });
    if (!r.ok && r.status !== 404) throw new Error(`Delete failed: HTTP ${r.status}`);
    return true;
  }

  async function getFileSha(filePath) {
    try {
      const r = await ghFetch(`/repos/${REPO}/contents/${filePath}?ref=${BRANCH}`);
      if (!r.ok) return null;
      return (await r.json()).sha;
    } catch { return null; }
  }

  function b64FromFile(file) {
    return new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => {
        const dataUrl = fr.result;
        const b64 = dataUrl.split(',')[1];
        res(b64);
      };
      fr.readAsDataURL(file);
    });
  }

  function formatOf(name) {
    const m = /\.([a-z0-9]+)$/i.exec(name || '');
    return m ? m[1].toLowerCase() : null;
  }

  // ---- LOGIN ----
  $('adm-login-btn').addEventListener('click', async () => {
    const pass = $('adm-pass').value;
    if (!pass) { $('adm-login-err').textContent = 'Введите пароль'; return; }
    const hash = await sha256('HABEICM:' + pass);
    if (hash !== ADMIN_HASH) { $('adm-login-err').textContent = 'Неверный пароль'; return; }
    sessionStorage.setItem('habzap_admin', hash);
    showPanel();
  });
  $('adm-pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('adm-login-btn').click(); });

  $('adm-logout').addEventListener('click', () => {
    sessionStorage.removeItem('habzap_admin');
    localStorage.removeItem('habzap_pat');
    pat = '';
    $('adm-panel-screen').style.display = 'none';
    $('adm-login-screen').style.display = 'block';
    $('adm-pass').value = '';
  });

  function showPanel() {
    $('adm-login-screen').style.display = 'none';
    $('adm-panel-screen').style.display = 'block';
    loadCampaigns();
    loadStats();
  }

  // ---- TABS ----
  document.querySelectorAll('.adm-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.adm-tabs button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      document.querySelectorAll('.adm-tab').forEach(t => t.classList.remove('active'));
      $('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // ---- CAMPAIGNS ----
  async function loadCampaigns() {
    const m = await getManifest();
    campaigns = (m.campaigns || []).map(c => ({ ...c, _file: c.file }));
    // contacts
    if (m.contacts) {
      $('set-tg').value = m.contacts.telegram || '@hasimzq';
      $('set-email').value = m.contacts.email || '';
    }
    // token status
    $('token-status').textContent = pat ? 'Сохранён в этом браузере' : 'Не настроен';
    renderCampaignList();
  }

  function renderCampaignList() {
    const box = $('nc-list');
    box.innerHTML = '';
    if (!campaigns.length) {
      box.innerHTML = '<div class="empty" style="text-align:center;padding:20px;color:var(--txt3)">Кампаний пока нет</div>';
      return;
    }
    campaigns.forEach((c, i) => {
      const active = c.active !== false;
      const card = el('div', { class: 'adm-camp' },
        el('div', { class: 'top' },
          el('div', {},
            el('div', { class: 'name', text: c.advertiser || c.id }),
            el('div', { class: 'meta', text: `${(c.format || '').toUpperCase()} · приоритет ${c.priority ?? 0} · ${active ? 'активна' : 'выключена'}` }),
          ),
          el('div', { class: 'actions' },
            el('button', { class: 'btn btn-sm btn-red', onclick: () => { campaigns.splice(i, 1); renderCampaignList(); } }, 'Убрать'),
          ),
        ),
      );
      box.appendChild(card);
    });
  }

  // file picker
  $('nc-drop').addEventListener('click', () => $('nc-file').click());
  $('nc-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { showMsg('Файл больше 25 МБ', 'err'); return; }
    stagedAsset = {
      name: f.name,
      format: formatOf(f.name),
      bytes: f.size,
      base64: await b64FromFile(f),
      dataUrl: URL.createObjectURL(f),
    };
    $('nc-drop').textContent = `Выбрано: ${f.name} (${(f.size / 1024).toFixed(0)} КБ)`;
    // show preview
    let prev = document.getElementById('nc-preview');
    if (!prev) { prev = el('div', { class: 'adm-prev-box', id: 'nc-preview' }); $('nc-drop').after(prev); }
    prev.innerHTML = '';
    if (['mp4', 'webm'].includes(stagedAsset.format)) {
      const v = el('video', { src: stagedAsset.dataUrl, muted: '', loop: '', autoplay: '' }); prev.appendChild(v);
    } else {
      const i = el('img', { src: stagedAsset.dataUrl }); prev.appendChild(i);
    }
  });

  $('nc-add').addEventListener('click', () => {
    const adv = $('nc-advertiser').value.trim();
    if (!adv) { showMsg('Укажите рекламодателя', 'err'); return; }
    if (!stagedAsset) { showMsg('Загрузите баннер', 'err'); return; }
    const c = {
      id: 'c' + Date.now().toString(36),
      advertiser: adv,
      format: stagedAsset.format,
      clickUrl: $('nc-click').value.trim() || null,
      active: true,
      priority: Number($('nc-priority').value) || 1,
      order: Number($('nc-order').value) || 0,
      startsAt: $('nc-start').value ? new Date($('nc-start').value).toISOString() : null,
      endsAt: $('nc-end').value ? new Date($('nc-end').value + 'T23:59:59').toISOString() : null,
      _staged: { ...stagedAsset },
    };
    campaigns.push(c);
    renderCampaignList();
    // clear form
    $('nc-advertiser').value = ''; $('nc-click').value = ''; $('nc-priority').value = '1'; $('nc-order').value = '0'; $('nc-start').value = ''; $('nc-end').value = '';
    $('nc-drop').textContent = 'Нажмите или перетащите файл';
    const prev = document.getElementById('nc-preview'); if (prev) prev.remove();
    stagedAsset = null;
    $('nc-file').value = '';
    showMsg('Кампания добавлена. Нажмите «ОПУБЛИКОВАТЬ» для отправки.', 'ok');
  });

  $('nc-publish').addEventListener('click', async () => {
    if (!pat) { showMsg('Сначала настройте GitHub токен в разделе «Настройки»', 'err'); return; }
    const btn = $('nc-publish');
    btn.disabled = true; btn.textContent = 'Публикация…';
    try {
      const cur = await getManifest();
      const nextVersion = (cur.version || 0) + 1;
      const published = [];

      for (const c of campaigns) {
        let file = c._file || null;
        if (c._staged) {
          // upload banner
          const safeName = `${c.id}-${Date.now().toString(36)}.${c.format}`;
          const filePath = `ads/banners/${safeName}`;
          const existingSha = await getFileSha(filePath);
          await putFile(filePath, c._staged.base64, `HABZAP Admin: banner ${c.advertiser}`, existingSha);
          file = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${filePath}`;
          c.checksum = await sha256OfB64(c._staged.base64);
        }
        if (!file) { throw new Error(`Кампания «${c.advertiser}» без баннера`); }
        const { _staged, _file, ...clean } = c;
        published.push({ ...clean, file });
      }

      // upload manifest
      const manifest = {
        version: nextVersion,
        updatedAt: new Date().toISOString(),
        contacts: cur.contacts || { telegram: '@hasimzq', email: '' },
        campaigns: published,
      };
      const mSha = await getFileSha(MANIFEST_PATH);
      const mContent = btoa(unescape(encodeURIComponent(JSON.stringify(manifest, null, 2))));
      await putFile(MANIFEST_PATH, mContent, `HABZAP Admin: manifest v${nextVersion}`, mSha);

      showMsg(`Опубликовано! Манифест v${nextVersion}, кампаний: ${published.length}`, 'ok');
      campaigns = published.map(c => ({ ...c, _file: c.file }));
      renderCampaignList();
    } catch (e) {
      showMsg('Ошибка публикации: ' + e.message, 'err');
    } finally {
      btn.disabled = false; btn.textContent = 'ОПУБЛИКОВАТЬ РЕКЛАМУ';
    }
  });

  async function sha256OfB64(b64) {
    const bin = atob(b64);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ---- STATS ----
  $('stats-refresh').addEventListener('click', loadStats);

  async function loadStats() {
    if (!pat) { renderStatsBox({ error: 'Настройте токен в разделе «Настройки»' }); return; }
    try {
      // traffic data (requires push access)
      const [views, clones] = await Promise.all([
        ghFetch(`/repos/${REPO}/traffic/views`).then(r => r.ok ? r.json() : null),
        ghFetch(`/repos/${REPO}/traffic/clones`).then(r => r.ok ? r.json() : null),
      ]);
      const rel = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`).then(r => r.json()).catch(() => ({}));
      const totalDownloads = (rel.assets || []).reduce((sum, a) => sum + (a.download_count || 0), 0);

      const data = {
        views14d: views ? views.count : null,
        uniques14d: views ? views.uniques : null,
        clones14d: clones ? clones.count : null,
        cloneUniques: clones ? clones.uniques : null,
        releaseTag: rel.tag_name || '?',
        downloads: totalDownloads,
      };
      renderStatsBox(data);
    } catch (e) {
      renderStatsBox({ error: e.message });
    }
  }

  function renderStatsBox(data) {
    const grid = $('stats-grid');
    grid.innerHTML = '';
    if (data.error) {
      grid.innerHTML = `<div class="empty" style="padding:20px;color:var(--err)">${data.error}</div>`;
      return;
    }
    const items = [
      ['Просмотры репо (14д)', data.views14d != null ? data.views14d : '—'],
      ['Уникальные посетители (14д)', data.uniques14d != null ? data.uniques14d : '—'],
      ['Клоны репо (14д)', data.clones14d != null ? data.clones14d : '—'],
      ['Уникальные клоны', data.cloneUniques != null ? data.cloneUniques : '—'],
      ['Текущая версия', data.releaseTag],
      ['Скачиваний (все ассеты)', data.downloads],
    ];
    for (const [k, v] of items) {
      grid.appendChild(el('div', { class: 'box' },
        el('div', { class: 'k', text: k }),
        el('div', { class: 'v' + (typeof v === 'number' ? '' : ' gray'), text: String(v) })));
    }
  }

  // ---- SETTINGS ----
  $('set-save').addEventListener('click', async () => {
    if (!pat) { showMsg('Сначала настройте токен', 'err'); return; }
    try {
      const cur = await getManifest();
      cur.contacts = { telegram: $('set-tg').value.trim(), email: $('set-email').value.trim() };
      const mSha = await getFileSha(MANIFEST_PATH);
      const content = btoa(unescape(encodeURIComponent(JSON.stringify(cur, null, 2))));
      await putFile(MANIFEST_PATH, content, 'HABZAP Admin: update contacts', mSha);
      showMsg('Контакты сохранены', 'ok');
    } catch (e) { showMsg('Ошибка: ' + e.message, 'err'); }
  });

  $('set-token-save').addEventListener('click', () => {
    const t = $('set-token').value.trim();
    if (!t) { showMsg('Введите токен', 'err'); return; }
    pat = t;
    localStorage.setItem('habzap_pat', pat);
    $('token-status').textContent = 'Сохранён в этом браузере';
    showMsg('Токен сохранён', 'ok');
  });

  // ---- INIT ----
  if (sessionStorage.getItem('habzap_admin') === ADMIN_HASH) {
    showPanel();
  }
})();