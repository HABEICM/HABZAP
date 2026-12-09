'use strict';
// HABZAP 2.0 renderer utils. Created by HABEICM.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = !!v;
    else if (k === 'disabled') node.disabled = !!v;
    else node.setAttribute(k, v);
  }
  const append = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { for (const x of c) append(x); return; }
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  };
  for (const c of children) append(c);
  return node;
}

const $ = (sel, root = document) => root.querySelector(sel);

let toastSeq = 0;
function toast(message, kind = '', ms = 4200) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const id = ++toastSeq;
  const t = el('div', { class: `toast ${kind}`, 'data-toast': id }, el('span', { class: 'ico' }), el('div', { text: message }));
  box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { t.classList.add('leaving'); setTimeout(() => t.remove(), 380); }, ms);
  return id;
}

function fmtUptime(ms) {
  if (!ms || ms < 0) return '—';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? `${h} ч ` : '') + (m ? `${m} мин ` : '') + `${sec} с`;
}

function fmtTime(ts) {
  if (!ts) return '—';
  try { return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { return '—'; }
}

function fmtBytes(n) {
  if (!n && n !== 0) return '—';
  if (n < 1024) return `${n} Б`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} КБ`;
  return `${(n / 1048576).toFixed(1)} МБ`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function badge(text, state = '') {
  return el('span', { class: `badge ${state}` }, el('span', { class: 'dot' }), text);
}

function spinner() { return el('span', { class: 'spinner' }); }

/** Run an async action with a busy state on the button. */
async function busy(btn, fn) {
  if (!btn) return fn();
  const prev = btn.innerHTML;
  btn.disabled = true;
  btn.classList.add('is-busy');
  btn.innerHTML = '';
  btn.appendChild(spinner());
  try { return await fn(); }
  finally { btn.disabled = false; btn.classList.remove('is-busy'); btn.innerHTML = prev; }
}

function renderAdInto(canvas, ad) {
  if (!canvas) return;
  canvas.querySelectorAll('.aderr').forEach((n) => n.remove());
  const slot = canvas.closest('.ad-slot');
  if (!ad || (!ad.local && !ad.fallback)) {
    canvas.innerHTML = '';
    canvas.classList.add('empty');
    if (slot) slot.classList.remove('clickable');
    return;
  }

  // Native theme-aware fallback card (no static SVG buttons)
  if (ad.fallback) {
    if (slot) slot.classList.add('clickable');
    if (canvas.querySelector('.ad-fallback-card')) {
      canvas.classList.remove('empty');
      return;
    }
    canvas.innerHTML = '';
    canvas.classList.remove('empty');
    const act = el('button', { class: 'btn btn-sm ad-fb-act', text: 'Разместить рекламу ↗' });
    act.addEventListener('click', (e) => {
      e.stopPropagation();
      habzap.shellOpen('https://habeicm.github.io/HABZAP/advertisers.html');
    });
    const card = el('div', { class: 'ad-fallback-card' },
      el('img', { src: 'assets/brand/icon-128.png', alt: 'HABZAP', draggable: 'false' }),
      el('div', { class: 'ad-fb-text' },
        el('div', { class: 'ad-fb-title', html: 'HAB<b>ZAP</b> · Бесплатный проект с открытым кодом' }),
        el('div', { class: 'ad-fb-sub', text: 'Zapret · Telegram Proxy · Автообновления и поддержка в одном окне' })),
      act);
    canvas.appendChild(card);
    canvas.appendChild(el('span', { class: 'ad-tag', text: 'Реклама' }));
    canvas.onclick = () => habzap.shellOpen('https://habeicm.github.io/HABZAP/advertisers.html');
    return;
  }

  const src = 'file:///' + String(ad.local).replace(/\\/g, '/').replace(/^\/+/, '');
  const isVideo = ad.format === 'mp4' || ad.format === 'webm';
  if (slot) slot.classList.toggle('clickable', !!ad.clickUrl);

  // idempotent render: re-drawing the SAME banner must not stack layers or duplicate impressions
  const nodes = [...canvas.querySelectorAll('.ad-media')];
  const same = nodes.filter((n) => (n.getAttribute('src') || '') === src);
  if (same.length) {
    canvas.querySelectorAll('.ad-fallback-card').forEach((n) => n.remove());
    nodes.forEach((n) => { if (!same.includes(n)) { try { n.remove(); } catch { /* gone */ } } });
    canvas.querySelectorAll('.ad-tag').forEach((t, i) => { if (i > 0) t.remove(); });
    canvas.classList.remove('empty');
    if (slot) slot.style.height = '';
    return;
  }

  canvas.innerHTML = '';
  canvas.classList.remove('empty');

  if (!isVideo) {
    const bg = el('img', { class: 'ad-bg', src, alt: '', draggable: 'false' });
    bg.addEventListener('error', () => bg.remove());
    canvas.appendChild(bg);
  }

  const node = isVideo
    ? el('video', { src, muted: '', loop: '', playsinline: '', autoplay: '' })
    : el('img', { src, alt: 'Реклама', draggable: 'false' });
  node.className = 'ad-media ad-fade';
  node.addEventListener('error', () => {
    canvas.innerHTML = '';
    canvas.classList.add('empty');
    if (slot) slot.hidden = true;
  });
  node.addEventListener('load', () => { requestAnimationFrame(() => node.classList.add('on')); });
  if (isVideo) node.addEventListener('loadeddata', () => requestAnimationFrame(() => node.classList.add('on')));
  canvas.appendChild(node);
  canvas.appendChild(el('span', { class: 'ad-tag', text: 'Реклама' }));
  if (ad.clickUrl) canvas.appendChild(el('span', { class: 'ad-cta-pill', text: 'Открыть ↗' }));

  if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'impression');
  canvas.onclick = () => {
    if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'click');
    if (ad.clickUrl) habzap.shellOpen(ad.clickUrl);
  };
}

// pointer-following light on buttons
document.addEventListener('pointermove', (e) => {
  const t = e.target.closest && e.target.closest('.btn');
  if (!t) return;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
  t.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
});
