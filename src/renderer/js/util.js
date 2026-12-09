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
  if (!ad || !ad.local) { canvas.innerHTML = ''; canvas.classList.add('empty'); return; }
  const src = 'file:///' + String(ad.local).replace(/\\/g, '/').replace(/^\/+/, '');
  const isVideo = ad.format === 'mp4' || ad.format === 'webm';
  // idempotent render: re-drawing the SAME banner (theme switch, settings refresh) must not
  // stack a second layer, duplicate the badge or count another impression
  const nodes = [...canvas.querySelectorAll('img, video')];
  const same = nodes.filter((n) => (n.getAttribute('src') || '') === src);
  if (same.length) {
    nodes.forEach((n) => { if (!same.includes(n)) { try { n.remove(); } catch { /* gone */ } } });
    canvas.querySelectorAll('.ad-tag').forEach((t, i) => { if (i > 0) t.remove(); });
    canvas.classList.remove('empty');
    if (slot) slot.style.height = '';
    return;
  }
  const old = nodes[nodes.length - 1];
  // freeze the slot height during the cross-fade so a different banner ratio does not jerk the layout
  if (slot && old) { slot.style.height = old.getBoundingClientRect().height + 'px'; }
  const node = isVideo
    ? el('video', { src, controls: '', muted: '', loop: '', playsinline: '', autoplay: '' })
    : el('img', { src, alt: 'Реклама', draggable: 'false' });
  node.className = 'ad-fade';
  // graceful degradation: broken media → hide the whole slot (no dead text blocks)
  node.addEventListener('error', () => {
    node.remove();
    canvas.innerHTML = '';
    canvas.classList.add('empty');
    if (slot) slot.hidden = true;
  });
  // cross-fade: new layer fades in above the old one; ALL stale layers removed after the transition
  node.addEventListener('load', () => { requestAnimationFrame(() => node.classList.add('on')); });
  if (isVideo) node.addEventListener('loadeddata', () => requestAnimationFrame(() => node.classList.add('on')));
  canvas.appendChild(node);
  canvas.appendChild(el('span', { class: 'ad-tag', text: 'Реклама' }));
  if (old) setTimeout(() => { try { nodes.forEach((n) => n.remove()); if (slot) slot.style.height = ''; } catch { /* gone */ } }, 650);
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
