'use strict';
const fs = require('fs');
let u = fs.readFileSync('src/renderer/js/util.js', 'utf8');
const fnStart = u.indexOf('renderAdInto(canvas, ad) {');
const fnBrace = u.indexOf('{', fnStart);
let depth = 0, fEnd = -1;
for (let k = fnBrace; k < u.length; k++) {
  if (u[k] === '{') depth++;
  if (u[k] === '}') { depth--; if (depth === 0) { fEnd = k; break; } }
}
const newFn = `renderAdInto(canvas, ad) {
  if (!canvas) return;
  canvas.innerHTML = '';
  canvas.classList.toggle('empty', !ad || !ad.local);
  if (!ad || !ad.local) return;
  const src = 'file:///' + String(ad.local).replace(/\\\\/g, '/').replace(/^\\/+/, '');
  const isVideo = ad.format === 'mp4' || ad.format === 'webm';
  const node = isVideo
    ? el('video', { src, controls: '', muted: '', loop: '', playsinline: '', autoplay: '' })
    : el('img', { src, alt: 'Реклама', draggable: 'false' });
  // graceful degradation: broken/unloadable media → inline notice, never an empty black box
  node.addEventListener('error', () => {
    canvas.innerHTML = '';
    canvas.appendChild(el('div', { class: 'aderr' }, 'Рекламный материал временно недоступен'));
  });
  canvas.appendChild(node);
  // server-side metrics: impression on render, click before navigation (ids like 'srv1')
  if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'impression');
  canvas.onclick = () => {
    if (String(ad.id).startsWith('srv')) habzap.adPing(ad.id, 'click');
    if (ad.clickUrl) habzap.shellOpen(ad.clickUrl);
  };
}`;
u = u.slice(0, fnStart) + newFn + u.slice(fEnd + 1);
fs.writeFileSync('src/renderer/js/util.js', u, 'utf8');
const { execSync } = require('child_process');
try { execSync('node --check src/renderer/js/util.js', { stdio: 'pipe' }); console.log('util.js OK'); } catch (e) { console.log('FAIL', String(e.stderr).split('\n')[1]); }
// richer built-in fallback banner (SVG, HABZAP branded)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="970" height="180" viewBox="0 0 970 180">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E1319"/><stop offset="1" stop-color="#131C26"/></linearGradient></defs>
<rect width="970" height="180" rx="14" fill="url(#g)"/>
<rect x="1" y="1" width="968" height="178" rx="13" fill="none" stroke="#243140"/>
<circle cx="152" cy="90" r="54" fill="#141C25" stroke="#2E5D3A" stroke-width="2"/>
<text x="152" y="83" text-anchor="middle" font-family="Segoe UI,Arial" font-size="24" font-weight="800" fill="#E8EDF2">HAB<tspan fill="#C6F44F">ZAP</tspan></text>
<text x="152" y="104" text-anchor="middle" font-family="Segoe UI,Arial" font-size="9" letter-spacing="2.5" fill="#6C7887">BY HABEICM</text>
<text x="260" y="72" font-family="Segoe UI,Arial" font-size="21" font-weight="700" fill="#E8EDF2">Обход замедлений — в одном приложении</text>
<text x="260" y="98" font-family="Segoe UI,Arial" font-size="13" fill="#AEB9C6">Zapret для Discord и YouTube · Telegram Proxy · игровые профили</text>
<text x="260" y="118" font-family="Segoe UI,Arial" font-size="13" fill="#AEB9C6">Автообновления · сезонные темы · поддержка внутри приложения</text>
<g font-family="Segoe UI,Arial" font-size="12.5" font-weight="700">
  <rect x="260" y="132" width="150" height="30" rx="8" fill="#C6F44F"/><text x="278" y="152" fill="#0B0F14">GitHub HABZAP</text>
  <rect x="420" y="132" width="170" height="30" rx="8" fill="none" stroke="#C6F44F"/><text x="436" y="152" fill="#C6F44F">Telegram @hasimzq</text>
  <rect x="600" y="132" width="150" height="30" rx="8" fill="none" stroke="#2E5D3A"/><text x="616" y="152" fill="#8FDB5A">Центр поддержки</text>
</g>
<text x="946" y="160" text-anchor="end" font-family="Segoe UI,Arial" font-size="9" letter-spacing="2" fill="#556374">РЕКЛАМА</text>
</svg>`;
fs.writeFileSync('src/renderer/assets/ads/fallback.svg', svg, 'utf8');
console.log('fallback.svg upgraded:', svg.length, 'bytes');