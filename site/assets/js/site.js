'use strict';
// HABZAP site scripts v2. Created by HABEICM.
(function () {
  // mobile nav
  var burger = document.getElementById('burger');
  if (burger) burger.addEventListener('click', function () {
    var n = document.getElementById('nav');
    if (n) n.classList.toggle('open');
  });

  // header scroll state
  var head = document.querySelector('.site-head');
  var onScroll = function () { if (head) head.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // reveal choreography: auto-stagger siblings marked with [data-stagger]
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        if (el.hasAttribute('data-stagger')) {
          var kids = el.querySelectorAll(':scope > *');
          kids.forEach(function (k, i) { k.style.setProperty('--d', (i * 0.08).toFixed(2) + 's'); });
        }
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.rv, .rv-l, .rv-s').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.rv, .rv-l, .rv-s').forEach(function (el) { el.classList.add('in'); });
  }

  // animated counters [data-count]
  var countersDone = false;
  function runCounters() {
    if (countersDone) return;
    countersDone = true;
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var dur = 1400;
      var t0 = performance.now();
      var step = function (t) {
        var p = Math.min(1, (t - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toLocaleString('ru-RU');
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  if ('IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { runCounters(); io2.disconnect(); } });
    }, { threshold: .3 });
    var band = document.querySelector('[data-counters]');
    if (band) io2.observe(band); else runCounters();
  } else runCounters();

  // hero tilt (fine pointers only)
  var shot = document.querySelector('.shot');
  if (shot && window.matchMedia('(pointer: fine)').matches) {
    var hero = shot.closest('.hero');
    hero.addEventListener('mousemove', function (e) {
      var r = shot.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      shot.style.transform = 'perspective(1500px) rotateY(' + (-7 + dx * 6).toFixed(2) + 'deg) rotateX(' + (2.5 - dy * 4).toFixed(2) + 'deg)';
    });
    hero.addEventListener('mouseleave', function () { shot.style.transform = ''; });
  }

  // live version + download links from GitHub Releases API
  var VER = 'https://api.github.com/repos/HABEICM/HABZAP/releases/latest';
  fetch(VER, { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rel) {
      if (!rel) return;
      var v = rel.tag_name.replace(/^v/, '');
      document.querySelectorAll('[data-release-version]').forEach(function (el) { el.textContent = v; });
      var setup = rel.assets.filter(function (a) { return a.name === 'HABZAP-Setup-x64.exe'; })[0];
      if (setup) {
        var mb = (setup.size / 1048576).toFixed(0);
        document.querySelectorAll('[data-release-size]').forEach(function (el) { el.textContent = '≈ ' + mb + ' МБ'; });
      }
      var date = new Date(rel.published_at);
      document.querySelectorAll('[data-release-date]').forEach(function (el) { el.textContent = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); });
      var dl = document.querySelectorAll('[data-release-downloads]');
      if (dl.length) {
        var total = rel.assets.reduce(function (s, a) { return s + (a.download_count || 0); }, 0);
        dl.forEach(function (el) { el.setAttribute('data-count', total); el.textContent = '0'; });
        if (countersDone) runCounters(); else { var b = document.querySelector('[data-counters]'); if (b) { runCounters(); } }
      }
    })
    .catch(function () { /* keep defaults */ });
})();