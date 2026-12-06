'use strict';
// Ad slot v2: fluid container (no fixed height), proportional media, graceful degradation.
const fs = require('fs');
let css = fs.readFileSync('src/renderer/styles/layout.css', 'utf8');
const start = css.indexOf('.ad-slot {');
const end = css.indexOf('.ad-slot .canvas img, .ad-slot .canvas video');
const end2 = css.indexOf('\n', css.indexOf('}', end)); // end of that rule
const newBlock = `.ad-slot { flex: none; margin: 0 16px 14px; display: flex; align-items: stretch; border-radius: 12px; overflow: hidden; border: 1px solid var(--line-2); background: var(--ink-2); box-shadow: var(--shadow-1); max-height: 244px; }
.ad-slot[hidden] { display: none; }
.ad-slot .lbl { writing-mode: vertical-rl; transform: rotate(180deg); font-size: 9px; letter-spacing: 2px; padding: 8px 5px; border-right: 1px solid var(--line); color: var(--txt-3); text-transform: uppercase; flex: none; font-weight: 600; display: flex; align-items: center; }
.ad-slot .canvas { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer; position: relative; background: var(--ink); }
.ad-slot .canvas img, .ad-slot .canvas video { display: block; max-width: 100%; max-height: 210px; width: auto; height: auto; object-fit: contain; animation: ad-in .45s var(--ease) both; }
.ad-slot .canvas video { cursor: default; }
.ad-slot .canvas .aderr { padding: 18px 22px; color: var(--txt-3); font-size: 12px; }`;
css = css.slice(0, start) + newBlock + css.slice(end2);
fs.writeFileSync('src/renderer/styles/layout.css', css, 'utf8');
console.log('css updated');
const { execSync } = require('child_process');
// util.js: renderAdInto v2 — video controls, error fallback, no layout shift
let u = fs.readFileSync('src/renderer/util.js', 'utf8');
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
fs.writeFileSync('src/renderer/util.js', u, 'utf8');
try { execSync('node --check src/renderer/util.js', { stdio: 'pipe' }); console.log('util.js OK'); } catch (e) { console.log('util FAIL', String(e.stderr).split('\n')[1]); }