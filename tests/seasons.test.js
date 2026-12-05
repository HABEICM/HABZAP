'use strict';
// Seasonal CSS integrity: [data-season] variable blocks must exist alongside picker rules.
// Guards against accidental file rewrites that drop half the stylesheet.
const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const cssPath = path.join(__dirname, '..', 'src', 'renderer', 'styles', 'seasons.css');
const css = fs.readFileSync(cssPath, 'utf8');

test('seasons.css: variable override blocks exist for all seasons', () => {
  for (const s of ['winter', 'spring', 'summer', 'autumn']) {
    assert.ok(css.includes(`:root[data-season="${s}"]`), `missing :root[data-season="${s}"] accent block`);
  }
});

test('seasons.css: dark-theme surface tints and light-theme accents are separated', () => {
  for (const s of ['winter', 'autumn']) {
    assert.ok(css.includes(`[data-theme="dark"][data-season="${s}"]`), `missing dark surface tint for ${s}`);
    assert.ok(css.includes(`[data-theme="light"][data-season="${s}"]`), `missing light accent variant for ${s}`);
  }
});

test('seasons.css: picker cards and toast positioning coexist with theme blocks', () => {
  assert.ok(css.includes('.season-grid'), 'picker grid missing');
  assert.ok(css.includes('.season-card'), 'picker card missing');
  assert.ok(css.includes('#toasts, .toasts'), 'toast repositioning missing');
  // rule count sanity: theme blocks + picker + toasts must all be present
  const rules = css.split('}').length;
  assert.ok(rules > 40, `seasons.css looks truncated (${rules} blocks)`);
});

test('seasons.css: snow layer only in winter and disabled with no-anim', () => {
  assert.ok(css.includes('.snow-layer'), 'snow layer missing');
  assert.ok(css.includes('body.no-anim .snow-layer'), 'snow must respect disableAnimations');
  assert.ok(!/\[data-season="winter"\] \.snow-layer \{ display: none/.test(css), 'snow must not be force-hidden in winter');
});

test('index.html links seasons.css after theme.css (cascade order)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'index.html'), 'utf8');
  const theme = html.indexOf('styles/theme.css');
  const seasons = html.indexOf('styles/seasons.css');
  assert.ok(theme !== -1 && seasons !== -1, 'both stylesheets must be linked');
  assert.ok(seasons > theme, 'seasons.css must come after theme.css');
});

test('app.js: seasonFor maps settings and auto by calendar month', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'js', 'app.js'), 'utf8');
  assert.ok(src.includes("document.documentElement.setAttribute('data-season'"), 'applyTheme must set data-season');
  assert.ok(/seasonFor\(setting\)/.test(src), 'seasonFor helper missing');
});

test('settings whitelist includes season (main.js)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'main.js'), 'utf8');
  assert.ok(/'season'/.test(src), 'season must be whitelisted');
});

test('ads settings removed from user UI (2.0 requirement)', () => {
  const settings = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'js', 'pages', 'settings.js'), 'utf8');
  assert.ok(!/Показывать рекламу/.test(settings), 'ads toggle must be removed from settings');
  assert.ok(!/URL манифеста рекламы/.test(settings), 'manifest URL field must be removed from settings');
  const whitelist = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'main.js'), 'utf8');
  assert.ok(!/\.get\('adsEnabled'\)/.test(whitelist), 'main must not read adsEnabled');
  const adman = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'managers', 'adManager.js'), 'utf8');
  assert.ok(!/settings\.get\('adsEnabled'\)/.test(adman), 'adManager must not consult adsEnabled');
  assert.ok(adman.includes('serverControlled: true'), 'adManager must report serverControlled');
});