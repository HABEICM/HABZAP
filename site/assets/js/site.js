'use strict';
// HABZAP site scripts. Created by HABEICM.
(function () {
  // mobile nav
  var burger = document.getElementById('burger');
  if (burger) burger.addEventListener('click', function () {
    var n = document.getElementById('nav');
    if (n) n.classList.toggle('open');
  });

  // scroll reveal
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: .12 });
    document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  // live version + download links from GitHub Releases API
  var VER = 'https://api.github.com/repos/HABEICM/HABZAP/releases/latest';
  var nodes = { version: document.querySelectorAll('[data-release-version]'), size: document.querySelectorAll('[data-release-size]') };
  fetch(VER, { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rel) {
      if (!rel) return;
      var v = rel.tag_name.replace(/^v/, '');
      nodes.version.forEach(function (el) { el.textContent = v; });
      var setup = rel.assets.filter(function (a) { return a.name === 'HABZAP-Setup-x64.exe'; })[0];
      if (setup) {
        var mb = (setup.size / 1048576).toFixed(0);
        nodes.size.forEach(function (el) { el.textContent = '≈ ' + mb + ' МБ'; });
      }
      var date = new Date(rel.published_at);
      var d = document.querySelectorAll('[data-release-date]');
      d.forEach(function (el) { el.textContent = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); });
    })
    .catch(function () { /* keep defaults */ });
})();