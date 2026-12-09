'use strict';
// HABZAP 3.0 Liquid Glass renderer utils. Created by HABEICM.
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

function safeHostOf(url) {
  if (!url) return '';
  try { return new URL(url).hostname.replace(/^www\./i, ''); } catch { return ''; }
}

function extractDominantGlow(imgEl, slot) {
  if (!imgEl || !slot) return;
  try {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0, 8, 8);
    const d = ctx.getImageData(0, 0, 8, 8).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const lum = d[i] + d[i + 1] + d[i + 2];
      if (lum < 60 || lum > 720) continue;
      r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
    }
    if (n > 4) {
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
      slot.style.setProperty('--ad-accent', `rgba(${r}, ${g}, ${b}, .48)`);
    }
  } catch { /* cross-origin or file taint: keep default --lime glow */ }
}

function renderAdInto(canvas, ad) {
  if (!canvas) return;
  canvas.querySelectorAll('.aderr').forEach((n) => n.remove());
  const slot = canvas.closest('.ad-slot');
  if (!ad || (!ad.local && !ad.fallback)) {
    canvas.innerHTML = '';
    canvas.classList.add('empty');
    if (slot) { slot.classList.remove('clickable'); slot.style.removeProperty('--ad-accent'); }
    return;
  }

  // Native Liquid Glass fallback showcase card
  if (ad.fallback) {
    if (slot) { slot.classList.add('clickable'); slot.style.removeProperty('--ad-accent'); }
    if (canvas.querySelector('.ad-fallback-card')) {
      canvas.classList.remove('empty');
      return;
    }
    canvas.innerHTML = '';
    canvas.classList.remove('empty');
    const act = el('button', { class: 'btn btn-sm btn-primary ad-fb-act', text: 'Разместить рекламу ↗' });
    act.addEventListener('click', (e) => {
      e.stopPropagation();
      habzap.shellOpen('https://habeicm.github.io/HABZAP/advertisers.html');
    });
    const card = el('div', { class: 'ad-fallback-card' },
      el('div', { class: 'ad-fb-emblem' },
        el('img', { src: 'assets/brand/icon-128.png', alt: 'HABZAP', draggable: 'false' })),
      el('div', { class: 'ad-fb-text' },
        el('div', { class: 'ad-fb-top' },
          el('span', { class: 'ad-kicker' }, el('i'), 'РЕКЛАМА · HABZAP'),
          el('div', { class: 'ad-fb-title', html: 'HAB<b>ZAP</b> · Бесплатный проект с открытым кодом' })),
        el('div', { class: 'ad-fb-sub', text: 'Разместите свой бренд в окне HABZAP · PNG · WebP · SVG · MP4 · HTTPS' })),
      act);
    canvas.appendChild(card);
    canvas.onclick = () => habzap.shellOpen('https://habeicm.github.io/HABZAP/advertisers.html');
    return;
  }

  const src = 'file:///' + String(ad.local).replace(/\\/g, '/').replace(/^\/+/, '');
  const isVideo = ad.format === 'mp4' || ad.format === 'webm';
  const isSvg = ad.format === 'svg';
  if (slot) slot.classList.toggle('clickable', !!ad.clickUrl);

  // Idempotent render: re-drawing the SAME banner must not stack layers or duplicate impressions
  const nodes = [...canvas.querySelectorAll('.ad-media')];
  const same = nodes.filter((n) => (n.getAttribute('src') || '') === src);
  if (same.length) {
    canvas.querySelectorAll('.ad-fallback-card').forEach((n) => n.remove());
    nodes.forEach((n) => { if (!same.includes(n)) { try { n.remove(); } catch { /* gone */ } } });
    canvas.classList.remove('empty');
    if (slot) slot.style.height = '';
    return;
  }

  canvas.innerHTML = '';
  canvas.classList.remove('empty');

  if (!isVideo) {
    const amb = el('img', { class: 'ad-ambient', src, alt: '', draggable: 'false' });
    amb.addEventListener('error', () => amb.remove());
    canvas.appendChild(amb);
  }

  const showcase = el('div', { class: 'ad-showcase' });
  const visual = el('div', { class: 'ad-visual' });
  const node = isVideo
    ? el('video', { src, muted: '', loop: '', playsinline: '', autoplay: '' })
    : el('img', { src, alt: 'Реклама', draggable: 'false' });
  node.className = 'ad-media ad-fade' + (isSvg ? ' is-svg' : '');

  node.addEventListener('error', () => {
    canvas.innerHTML = '';
    canvas.classList.add('empty');
    if (slot) slot.hidden = true;
  });

  const applyAspect = (w, h) => {
    if (w > 0 && h > 0) {
      showcase.classList.toggle('is-ultrawide', (w / h) >= 4.2);
    }
  };

  node.addEventListener('load', () => {
    applyAspect(node.naturalWidth, node.naturalHeight);
    extractDominantGlow(node, slot);
    requestAnimationFrame(() => node.classList.add('on'));
  });
  if (isVideo) {
    node.addEventListener('loadedmetadata', () => applyAspect(node.videoWidth, node.videoHeight));
    node.addEventListener('loadeddata', () => requestAnimationFrame(() => node.classList.add('on')));
  }

  visual.appendChild(node);
  visual.appendChild(el('span', { class: 'ad-corner-tag', text: 'Реклама' }));

  const host = safeHostOf(ad.clickUrl);
  const titleText = (ad.headline && ad.headline.trim()) || (ad.advertiser && ad.advertiser.trim()) || 'Партнёр HABZAP';
  const subText = (ad.description && ad.description.trim()) || (host ? `🔒 ${host}` : 'Проверенное размещение');
  const cta = ad.clickUrl
    ? el('span', { class: 'ad-glass-cta', text: 'Открыть ↗' })
    : el('span', { class: 'ad-glass-cta passive', text: 'Партнёр' });

  const rail = el('div', { class: 'ad-meta-rail' },
    el('div', { class: 'ad-meta-info' },
      el('div', { class: 'ad-kicker-row' },
        el('span', { class: 'ad-kicker' }, el('i'), 'РЕКЛАМА'),
        host ? el('span', { class: 'ad-brand-host', text: `🔒 ${host}` }) : null),
      el('div', { class: 'ad-brand-title', text: titleText }),
      ad.description && ad.description.trim()
        ? el('div', { class: 'ad-brand-host', text: ad.description.trim() })
        : null),
    cta);

  showcase.appendChild(visual);
  showcase.appendChild(rail);
  canvas.appendChild(showcase);

  if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'impression');
  canvas.onclick = () => {
    if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'click');
    if (ad.clickUrl) habzap.shellOpen(ad.clickUrl);
  };
}

// Pointer-following Liquid Glass specular refraction on buttons & glass surfaces
document.addEventListener('pointermove', (e) => {
  if (document.body.classList.contains('no-anim') || document.body.classList.contains('no-glass')) return;
  const btn = e.target.closest && e.target.closest('.btn');
  if (btn) {
    const r = btn.getBoundingClientRect();
    btn.style.setProperty('--mx', `${((e.clientX - r.left) / Math.max(1, r.width)) * 100}%`);
    btn.style.setProperty('--my', `${((e.clientY - r.top) / Math.max(1, r.height)) * 100}%`);
  }
  const surf = e.target.closest && e.target.closest('.panel, .sc, .qa, .ad-slot');
  if (surf) {
    const r = surf.getBoundingClientRect();
    surf.style.setProperty('--mx', `${e.clientX - r.left}px`);
    surf.style.setProperty('--my', `${e.clientY - r.top}px`);
  }
});
