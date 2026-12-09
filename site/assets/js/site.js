'use strict';
// HABZAP site scripts v3.1. Created by HABEICM.
// Navigation · reveal choreography · counters · GitHub release data ·
// gallery lightbox (native <dialog>) · hero parallax · ad-slot showcase.
// No external dependencies.
(function () {

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

  /* ================= mobile navigation ================= */
  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');
  function closeNav(refocus) {
    if (!nav || !nav.classList.contains('open')) return;
    nav.classList.remove('open');
    if (burger) {
      burger.setAttribute('aria-expanded', 'false');
      if (refocus) burger.focus();
    }
  }
  if (burger && nav) {
    burger.setAttribute('aria-controls', 'nav');
    burger.setAttribute('aria-expanded', 'false');
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeNav(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        closeNav(document.activeElement && nav.contains(document.activeElement));
      }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !e.target.closest('.site-head')) closeNav(false);
    });
  }

  /* ================= header scroll state ================= */
  var head = document.querySelector('.site-head');
  var onScroll = function () { if (head) head.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ================= reveal choreography ================= */
  function revealAll() {
    document.querySelectorAll('.rv, .rv-l, .rv-s, .rv-f').forEach(function (el) { el.classList.add('in'); });
  }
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
    document.querySelectorAll('.rv, .rv-l, .rv-s, .rv-f').forEach(function (el) { io.observe(el); });
  } else {
    revealAll();
  }

  /* ================= animated counters ================= */
  var countersDone = false;
  function animateCounter(el) {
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
  }
  function runCounters() {
    if (countersDone) return;
    countersDone = true;
    document.querySelectorAll('[data-count]').forEach(animateCounter);
  }
  if ('IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { runCounters(); io2.disconnect(); } });
    }, { threshold: .3 });
    var band = document.querySelector('[data-counters]');
    if (band) io2.observe(band); else runCounters();
  } else {
    runCounters();
  }

  /* ================= GitHub release data =================
     Version / size / date appear only after a successful API response;
     on failure the placeholders stay hidden — no invented numbers. */
  var RELEASES_API = 'https://api.github.com/repos/HABEICM/HABZAP/releases/latest';
  var DIRECT_ASSETS = { 'setup': 'HABZAP-Setup-x64.exe', 'portable': 'HABZAP-Portable-x64.exe' };

  function findAsset(rel, name) {
    if (!rel || !rel.assets) return null;
    return rel.assets.filter(function (a) { return a.name === name; })[0] || null;
  }

  function resolveDirectDl(rel) {
    document.querySelectorAll('a[data-direct-dl]').forEach(function (a) {
      a.setAttribute('download', '');
      var kind = (a.getAttribute('data-direct-dl') || 'setup').toLowerCase();
      var asset = findAsset(rel, DIRECT_ASSETS[kind] || kind);
      if (asset && asset.browser_download_url) a.href = asset.browser_download_url;
    });
  }

  fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rel) {
      if (!rel) return;
      var v = String(rel.tag_name || '').replace(/^v/, '');
      if (v) {
        document.querySelectorAll('[data-release-version]').forEach(function (el) { el.textContent = v; });
        document.querySelectorAll('[data-release-chip]').forEach(function (el) { el.hidden = false; });
      }
      var setup = findAsset(rel, DIRECT_ASSETS.setup);
      if (setup) {
        var mb = (setup.size / 1048576).toFixed(0);
        document.querySelectorAll('[data-release-size]').forEach(function (el) { el.textContent = mb + ' \u041C\u0411'; el.hidden = false; });
      }
      var portable = findAsset(rel, DIRECT_ASSETS.portable);
      if (portable) {
        var pmb = (portable.size / 1048576).toFixed(0);
        document.querySelectorAll('[data-release-size-portable]').forEach(function (el) { el.textContent = pmb + ' \u041C\u0411'; el.hidden = false; });
      }
      if (rel.published_at) {
        var date = new Date(rel.published_at);
        var text = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
        document.querySelectorAll('[data-release-date]').forEach(function (el) { el.textContent = text; el.hidden = false; });
      }
      var dl = document.querySelectorAll('[data-release-downloads]');
      if (dl.length) {
        var total = rel.assets.reduce(function (s, a) { return s + (a.download_count || 0); }, 0);
        dl.forEach(function (el) {
          el.setAttribute('data-count', total);
          if (countersDone) animateCounter(el); else el.textContent = '0';
        });
        if (!countersDone) runCounters();
      }
      resolveDirectDl(rel);
    })
    .catch(function () { /* keep placeholders hidden */ });

  /* ================= hero tilt (fine pointers only) ================= */
  function attachTilt(target, zone, baseX, baseY) {
    if (!target || !zone || !finePointer || reduceMotion) return;
    zone.addEventListener('mousemove', function (e) {
      var r = target.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      target.style.transform = 'perspective(1600px) rotateX(' + (baseY - dy * 2.4).toFixed(2) + 'deg) rotateY(' + (baseX + dx * 3.2).toFixed(2) + 'deg)';
    });
    zone.addEventListener('mouseleave', function () { target.style.transform = ''; });
  }
  var winFrame = document.querySelector('.win-frame');
  if (winFrame) attachTilt(winFrame, winFrame.closest('.win-zone') || winFrame.parentElement, 0, 1.6);
  var legacyShot = document.querySelector('.shot');
  if (legacyShot) {
    var legacyHero = legacyShot.closest('.hero');
    if (legacyHero && finePointer && !reduceMotion) {
      legacyHero.addEventListener('mousemove', function (e) {
        var r = legacyShot.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        legacyShot.style.transform = 'perspective(1500px) rotateY(' + (-7 + dx * 6).toFixed(2) + 'deg) rotateX(' + (2.5 - dy * 4).toFixed(2) + 'deg)';
      });
      legacyHero.addEventListener('mouseleave', function () { legacyShot.style.transform = ''; });
    }
  }

  /* ================= premium: hero parallax (floating chips) =================
     Moves the whole floating layer a few pixels against the cursor via
     CSS custom properties. Fine pointers only, disabled for
     prefers-reduced-motion; touch devices never bind the listener. */
  function attachParallax(zone) {
    if (!zone || !finePointer || reduceMotion) return;
    var raf = 0;
    var mx = 0, my = 0;
    var apply = function () {
      raf = 0;
      zone.style.setProperty('--px', mx.toFixed(3));
      zone.style.setProperty('--py', my.toFixed(3));
    };
    zone.addEventListener('mousemove', function (e) {
      var r = zone.getBoundingClientRect();
      if (!r.width || !r.height) return;
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    zone.addEventListener('mouseleave', function () {
      mx = 0; my = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    });
  }
  var heroVisual = document.querySelector('.hero-visual');
  if (heroVisual) attachParallax(heroVisual);

  /* ================= premium: gentle card tilt (gallery) ================= */
  function attachTiltEx(target, zone, ampX, ampY) {
    if (!target || !zone || !finePointer || reduceMotion) return;
    zone.addEventListener('mousemove', function (e) {
      var r = target.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      if (!target.classList.contains('tilting')) target.classList.add('tilting');
      target.style.transform = 'perspective(900px) rotateX(' + (-dy * ampY).toFixed(2) + 'deg) rotateY(' + (dx * ampX).toFixed(2) + 'deg)';
    });
    zone.addEventListener('mouseleave', function () {
      target.classList.remove('tilting');
      target.style.transform = '';
    });
  }
  document.querySelectorAll('.gal-item').forEach(function (item) {
    attachTiltEx(item, item, 2.2, 2);
  });

  /* ================= premium: ad-slot showcase switcher =================
     Buttons toggle the data-mode of the preview stage; CSS decides which
     placeholder is visible. Pure presentation — no invented numbers. */
  var adslot = document.getElementById('adslot');
  if (adslot) {
    var slotTabs = Array.prototype.slice.call(document.querySelectorAll('[data-slot-btn]'));
    var applySlotMode = function (mode) {
      adslot.setAttribute('data-mode', mode);
      slotTabs.forEach(function (b) {
        var on = b.getAttribute('data-slot-btn') === mode;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    slotTabs.forEach(function (b) {
      b.addEventListener('click', function () {
        applySlotMode(b.getAttribute('data-slot-btn'));
      });
    });
    applySlotMode(adslot.getAttribute('data-mode') || 'big');
  }

  /* ================= gallery lightbox (native <dialog>) ================= */
  var galItems = Array.prototype.slice.call(document.querySelectorAll('.gal-item'));
  if (galItems.length && typeof HTMLDialogElement !== 'undefined') {
    var total = galItems.length;
    var current = 0;
    var dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', '\u041F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0441\u043A\u0440\u0438\u043D\u0448\u043E\u0442\u0430');
    dlg.innerHTML =
      '<img alt="" width="960" height="619">' +
      '<div class="lightbox-bar">' +
      '<button type="button" class="lb-btn lb-prev" aria-label="\u041F\u0440\u0435\u0434\u044B\u0434\u0443\u0449\u0438\u0439 \u0441\u043A\u0440\u0438\u043D\u0448\u043E\u0442"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<span class="lightbox-count"></span>' +
      '<span class="lightbox-cap"></span>' +
      '<button type="button" class="lb-btn lb-next" aria-label="\u0421\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u0441\u043A\u0440\u0438\u043D\u0448\u043E\u0442"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '<button type="button" class="lb-btn lb-close" aria-label="\u0417\u0430\u043A\u0440\u044B\u0442\u044C" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '</div>';
    document.body.appendChild(dlg);

    var lbImg = dlg.querySelector('img');
    var lbCap = dlg.querySelector('.lightbox-cap');
    var lbCount = dlg.querySelector('.lightbox-count');

    function show(i) {
      current = ((i % total) + total) % total;
      var item = galItems[current];
      var src = item.querySelector('img');
      var cap = item.querySelector('figcaption');
      lbImg.src = src.currentSrc || src.getAttribute('src');
      lbImg.alt = src.alt || '';
      lbCap.textContent = cap ? cap.textContent.trim() : (src.alt || '');
      lbCount.textContent = (current + 1) + ' / ' + total;
      // preload neighbours for instant switching
      [current + 1, current - 1].forEach(function (j) {
        var k = ((j % total) + total) % total;
        var im = galItems[k].querySelector('img');
        if (im) { var pre = new Image(); pre.src = im.currentSrc || im.getAttribute('src'); }
      });
    }

    function openLb(i) { show(i); if (!dlg.open) dlg.showModal(); }

    galItems.forEach(function (item, i) {
      var trigger = item.querySelector('button');
      if (!trigger) return;
      trigger.addEventListener('click', function () { openLb(i); });
    });
    dlg.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
    dlg.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
    dlg.querySelector('.lb-close').addEventListener('click', function () { dlg.close(); });

    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { show(current + 1); }
      else if (e.key === 'ArrowLeft') { show(current - 1); }
    });

    // swipe
    var touchX = null;
    dlg.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) touchX = e.touches[0].clientX;
    }, { passive: true });
    dlg.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 48) show(dx < 0 ? current + 1 : current - 1);
    }, { passive: true });

    // light dismiss: close when a press starts AND ends outside the dialog
    // (deterministic across browsers; the opening click cannot trigger it
    // because its pointerdown happens while the dialog is still closed)
    var outside = function (e, dialog) {
      var r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    var pressedOutside = false;
    dlg.addEventListener('pointerdown', function (e) { pressedOutside = outside(e, dlg); });
    dlg.addEventListener('pointerup', function (e) {
      if (pressedOutside && outside(e, dlg)) dlg.close();
    });
  }
})();
// reading progress bar & 1-click code copy
(function () {
  var bar = document.createElement('div'); bar.id = 'readbar'; document.body.appendChild(bar);
  var up = function () { var h = document.documentElement; var p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); bar.style.width = (p * 100).toFixed(2) + '%'; };
  addEventListener('scroll', up, { passive: true }); up();

  document.querySelectorAll('[data-copy-code]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sel = btn.getAttribute('data-copy-code');
      var target = sel ? document.querySelector(sel) : null;
      var text = target ? target.textContent.trim() : '';
      if (!text || !navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        var orig = btn.textContent;
        btn.classList.add('copied');
        btn.textContent = 'Скопировано ✓';
        setTimeout(function () { btn.classList.remove('copied'); btn.textContent = orig; }, 2000);
      }).catch(function () {});
    });
  });
})();
