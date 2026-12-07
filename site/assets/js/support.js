'use strict';
// HABZAP site — support page. Created by HABEICM.
// Talks directly to the same Supabase RPCs the desktop app uses
// (the anon key is public by design — see src/main/core/backend.js).
// No fake data, no demo tickets: everything below comes from the server.

(function () {

  /* ================= server config (mirrors src/main/core/backend.js) ================= */
  var SUPABASE_URL = 'https://hhqoebmchqmmjkwbvfsb.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhocW9lYm1jaHFtbWprd2J2ZnNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTU2OTQsImV4cCI6MjExMjA3MTY5NH0.yaovzxSdZ8PEejsQA3G585saHbOy_E9XhoPNLi9ZJMY';
  var STORAGE_KEY = 'habzap-support-install';

  /* exact SQL rules (server/supabase/20_support_v2.sql) */
  var ID_RE = /^[a-f0-9-]{8,64}$/;            // p_install_id format check
  var TKT_RE = /^TKT-[A-Z0-9]{6}$/;           // ticket number format
  var FILE_FMTS = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
  var MAX_BYTES = 4000000;                    // sp_upload: decode(p_b64) > 4000000 → TOO_LARGE
  var MAX_BODY = 8000;                        // sp_ticket_create/reply truncate to 8000
  var MAX_SUBJECT = 150;                      // sp_ticket_create truncates to 150
  var NAME_RE = /^[a-zA-Z0-9._ -]{1,64}$/;    // sp_upload p_name check

  var CATEGORIES = {
    zapret: 'Не запускается Zapret',
    tgproxy: 'Не работает Telegram Proxy',
    update: 'Проблема с обновлением',
    app_error: 'Ошибка приложения',
    profiles: 'Проблема с игровыми профилями',
    suggestion: 'Предложение по улучшению',
    other: 'Другое'
  };
  var PRIORITIES = { low: 'Низкий', normal: 'Обычный', high: 'Высокий' };
  var STATUSES = {
    new: 'Новое', queued: 'В очереди', in_progress: 'В работе', waiting_user: 'Ждёт ответа',
    resolved: 'Решено', rejected: 'Отклонено', archived: 'Архив'
  };
  var ERRORS = {
    BAD_INSTALL_ID: 'ID установки указан неверно: нужны символы 0–9 / A–F из поля installId в settings.json.',
    INSTALL_NOT_REGISTERED: 'Сервер не знает такую установку. Скопируйте installId из %APPDATA%\\HABZAP\\settings.json и запустите приложение хотя бы раз.',
    SUBJECT_TOO_SHORT: 'Тема слишком короткая — минимум 4 символа.',
    BODY_TOO_SHORT: 'Текст слишком короткий.',
    BAD_CATEGORY: 'Неизвестная категория.',
    BAD_PRIORITY: 'Неизвестный приоритет.',
    NOT_FOUND_OR_NOT_YOURS: 'Обращение не найдено. Проверьте ID установки — обращения привязаны к установке, а не к HAB-ID.',
    TICKET_ARCHIVED: 'Обращение в архиве — ответить в него нельзя.',
    NOT_RESOLVED: 'Подтвердить можно только обращение со статусом «Решено».',
    NOT_CLOSED: 'Переоткрыть можно только закрытое обращение.',
    TOO_LARGE: 'Скриншот больше 4 МБ — сожмите его и попробуйте снова.',
    BAD_FORMAT: 'Формат файла не поддерживается: PNG, JPG, GIF или WebP.',
    BAD_NAME: 'Имя файла не подходит: до 64 символов — буквы, цифры, точка, пробел, дефис.',
    NOT_YOURS: 'Файл можно прикрепить только к обращению своей установки.',
    NETWORK: 'Нет соединения с сервером поддержки — проверьте интернет.',
    BAD_RESPONSE: 'Сервер поддержки вернул неожиданный ответ. Попробуйте ещё раз.'
  };
  function errText(res) {
    if (!res) return ERRORS.NETWORK;
    if (res.net) return ERRORS.NETWORK;
    if (res.badJson) return ERRORS.BAD_RESPONSE;
    var m = res.message || '';
    if (ERRORS[m]) return ERRORS[m];
    return m ? ('Ошибка сервера: ' + m) : ('Ошибка сервера (HTTP ' + (res.status || '?') + ').');
  }

  /* ================= tiny dom helpers ================= */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function fmtDate(iso) { return iso ? String(iso).slice(0, 16).replace('T', ' ') : ''; }
  function fmtSize(bytes) {
    var b = Number(bytes) || 0;
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' МБ';
    if (b >= 1024) return Math.round(b / 1024) + ' КБ';
    return b + ' Б';
  }
  function bytesToB64(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || '');
        var i = s.indexOf(',');
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      fr.onerror = function () { reject(new Error('read')); };
      fr.readAsDataURL(file);
    });
  }

  /* ================= toasts ================= */
  var OK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 7"/></svg>';
  var ERR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/></svg>';
  function toast(msg, kind) {
    var box = $('sp-toasts');
    if (!box) return;
    var t = el('div', 'sp-toast ' + (kind === 'ok' ? 'sp-ok' : 'sp-err'));
    t.setAttribute('role', 'status');
    var ico = el('span', 'sp-t-ico');
    ico.innerHTML = kind === 'ok' ? OK_SVG : ERR_SVG;
    t.appendChild(ico);
    t.appendChild(el('span', null, msg));
    box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, kind === 'ok' ? 4200 : 6500);
  }

  /* ================= rpc ================= */
  var lastRetry = null;
  function setRetry(fn) {
    lastRetry = fn;
  }
  function rpc(fn, body) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    return fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.text().then(function (text) {
        var json = null;
        try { json = JSON.parse(text); } catch (e) { json = undefined; }
        if (json === undefined) return { ok: false, status: r.status, badJson: true };
        if (!r.ok) return { ok: false, status: r.status, code: json.code, message: json.message || json.error || json.hint };
        return { ok: true, data: json };
      });
    }).catch(function () {
      if (timer) clearTimeout(timer);
      return { ok: false, net: true };
    });
  }

  /* ================= state ================= */
  var view = null;        // { installId, ticketId, number }
  var attach = null;      // { file, name, fmt }
  var busy = false;

  function normId(v) { return String(v || '').trim().toLowerCase(); }
  function idValid(v) { return ID_RE.test(v); }
  function normTkt(v) { return String(v || '').trim().toUpperCase(); }
  function rememberId(v) {
    try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* private mode */ }
  }
  function recallId() {
    try { return localStorage.getItem(STORAGE_KEY) || ''; } catch (e) { return ''; }
  }

  function spinnerBox(text) {
    var d = el('div', 'sp-state');
    d.setAttribute('aria-busy', 'true');
    var s = el('div', 'sp-spin');
    s.setAttribute('role', 'status');
    d.appendChild(s);
    d.appendChild(el('div', null, text || 'Загрузка…'));
    return d;
  }
  function errorBox(msg, retry) {
    var d = el('div', 'sp-state');
    d.appendChild(el('div', 'sp-err', 'Не получилось'));
    d.appendChild(el('div', null, msg));
    d.lastChild.style.marginTop = '4px';
    if (retry) {
      setRetry(retry);
      var b = el('button', 'btn btn-sm btn-primary', 'Повторить');
      b.style.marginTop = '12px';
      b.addEventListener('click', function () { var f = lastRetry; if (f) f(); });
      d.appendChild(b);
    }
    return d;
  }
  function emptyBox(titleText, sub) {
    var d = el('div', 'sp-state');
    var title = el('div', null, titleText);
    title.style.fontWeight = '700';
    title.style.color = 'var(--txt)';
    d.appendChild(title);
    if (sub) d.appendChild(el('div', null, sub));
    return d;
  }
  function statusBadge(status) {
    var st = STATUSES[status] || status;
    var b = el('span', 'sp-st sp-st-' + String(status || '').replace(/[^a-z_]/g, ''), st);
    return b;
  }
  function setBusy(btn, on, label) {
    if (!btn) return;
    btn.disabled = !!on;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Отправка…'; }
    else if (btn.dataset.label) { btn.textContent = btn.dataset.label; }
  }

  /* ================= new ticket form ================= */
  function initNewForm() {
    var form = $('sp-new-form');
    if (!form) return;
    var idIn = $('sp-new-id'), catIn = $('sp-new-cat'), prioIn = $('sp-new-prio');
    var subjIn = $('sp-new-subj'), bodyIn = $('sp-new-body'), verIn = $('sp-new-ver');
    var fileIn = $('sp-new-file'), drop = $('sp-new-drop'), send = $('sp-new-send');
    var counter = $('sp-new-body-n');

    var stored = recallId();
    if (stored) idIn.value = stored;

    bodyIn.addEventListener('input', function () { counter.textContent = String(bodyIn.value.length); });

    function pickFile(f) {
      if (!f) return;
      var ext = String(f.name.split('.').pop() || '').toLowerCase();
      if (FILE_FMTS.indexOf(ext) < 0) { toast(ERRORS.BAD_FORMAT, 'err'); fileIn.value = ''; return; }
      if (f.size > MAX_BYTES) { toast(ERRORS.TOO_LARGE, 'err'); fileIn.value = ''; return; }
      var base = f.name.replace(/\.[^.]+$/, '');
      var safeName = (base + '.' + ext).replace(/[^\w.\- ]/g, '_').slice(0, 64);
      if (!NAME_RE.test(safeName)) safeName = 'screenshot.' + ext;
      attach = { file: f, name: safeName, fmt: ext === 'jpeg' ? 'jpeg' : ext };
      drop.classList.add('sp-has');
      drop.textContent = '';
      drop.appendChild(el('span', null, 'Прикреплено: ' + f.name + ' (' + fmtSize(f.size) + ')'));
      var clr = el('span', 'sp-drop-clear', 'убрать');
      clr.addEventListener('click', function (e) { e.stopPropagation(); clearFile(); });
      drop.appendChild(clr);
    }
    function clearFile() {
      attach = null;
      fileIn.value = '';
      drop.classList.remove('sp-has');
      drop.textContent = 'Прикрепить скриншот — PNG, JPG, GIF или WebP до 4 МБ';
    }
    drop.addEventListener('click', function () { fileIn.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } });
    fileIn.addEventListener('change', function () { pickFile(fileIn.files && fileIn.files[0]); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var id = normId(idIn.value);
      var subject = subjIn.value.trim();
      var body = bodyIn.value.trim();

      var bad = null;
      if (!idValid(id)) bad = idIn;
      else if (subject.length < 4) bad = subjIn;
      else if (body.length < 4) bad = bodyIn;
      idIn.classList.remove('sp-bad'); subjIn.classList.remove('sp-bad'); bodyIn.classList.remove('sp-bad');
      if (bad) {
        bad.classList.add('sp-bad');
        bad.focus();
        toast(bad === idIn ? ERRORS.BAD_INSTALL_ID : (bad === subjIn ? ERRORS.SUBJECT_TOO_SHORT : ERRORS.BODY_TOO_SHORT), 'err');
        return;
      }

      busy = true;
      setBusy(send, true, 'Отправка…');
      var okBox = $('sp-new-ok');
      if (okBox) okBox.parentNode.removeChild(okBox);

      rpc('sp_ticket_create', {
        p_install_id: id,
        p_subject: subject,
        p_category: catIn.value,
        p_priority: prioIn.value,
        p_body: body,
        p_app_version: verIn.value.trim().slice(0, 32)
      }).then(function (res) {
        if (!res.ok) throw errText(res);
        var tid = res.data.id, num = res.data.number;
        rememberId(id);

        var afterUpload = function (warn) {
          busy = false;
          setBusy(send, false);
          subjIn.value = ''; bodyIn.value = ''; counter.textContent = '0'; clearFile();
          toast(warn || 'Обращение отправлено — номер ' + num, 'ok');
          findTickets(id, num, true);
        };

        if (attach) {
          var att = attach;
          bytesToB64(att.file).then(function (b64) {
            return rpc('sp_upload', { p_install_id: id, p_ticket_id: tid, p_name: att.name, p_fmt: att.fmt, p_b64: b64 });
          }).then(function (up) {
            if (!up.ok) toast('Обращение создано (' + num + '), но скриншот не загрузился: ' + errText(up), 'err');
            afterUpload();
          }).catch(function () {
            toast('Обращение создано (' + num + '), но скриншот не загрузился.', 'err');
            afterUpload();
          });
        } else {
          afterUpload();
        }
      }).catch(function (msg) {
        busy = false;
        setBusy(send, false);
        toast(String(msg && msg.message ? msg.message : msg), 'err');
      });
    });
  }

  /* ================= lookup ================= */
  function initFindForm() {
    var form = $('sp-find-form');
    if (!form) return;
    var idIn = $('sp-find-id'), tktIn = $('sp-find-tkt'), send = $('sp-find-send');
    var stored = recallId();
    if (stored) idIn.value = stored;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var id = normId(idIn.value);
      var tkt = normTkt(tktIn.value);
      idIn.classList.remove('sp-bad'); tktIn.classList.remove('sp-bad');
      if (!idValid(id)) {
        idIn.classList.add('sp-bad'); idIn.focus();
        toast(ERRORS.BAD_INSTALL_ID, 'err');
        return;
      }
      if (tkt && !TKT_RE.test(tkt)) {
        tktIn.classList.add('sp-bad'); tktIn.focus();
        toast('Номер выглядит как TKT-XXXXXX — 6 символов после дефиса.', 'err');
        return;
      }
      setBusy(send, true, 'Ищем…');
      findTickets(id, tkt || null).finally(function () { setBusy(send, false); });
    });
  }

  function findTickets(id, tkt, silent) {
    var box = $('sp-result');
    if (!box) return Promise.resolve();
    rememberId(id);
    view = { installId: id, ticketId: null, number: tkt || null };
    if (!silent) {
      box.textContent = '';
      box.appendChild(spinnerBox('Загружаем обращения…'));
    }
    return rpc('sp_ticket_list_user', { p_install_id: id }).then(function (res) {
      if (!res.ok) throw errText(res);
      var rows = (res.data && res.data.rows) || [];
      if (tkt) {
        var hit = null;
        for (var i = 0; i < rows.length; i++) {
          if (String(rows[i].number || '').toUpperCase() === tkt) { hit = rows[i]; break; }
        }
        if (!hit) {
          box.textContent = '';
          box.appendChild(emptyBox('Обращение ' + tkt + ' не найдено', 'Проверьте номер и ID установки: тикет ищется среди обращений этой установки.'));
          return;
        }
        openThread(id, hit.id, hit.number);
        return;
      }
      renderList(box, id, rows);
    }).catch(function (msg) {
      if (!box) return;
      box.textContent = '';
      box.appendChild(errorBox(String(msg && msg.message ? msg.message : msg), function () { findTickets(id, tkt); }));
    });
  }

  function renderList(box, id, rows) {
    box.textContent = '';
    if (!rows.length) {
      box.appendChild(emptyBox('Обращений пока нет',
        'У этой установки ещё нет обращений — если что-то не работает, создайте новое слева.'));
      return;
    }
    box.appendChild(el('div', 'sp-hint', 'Найдено обращений: ' + rows.length + '. Нажмите на обращение, чтобы открыть переписку.'));
    var list = el('div', 'sp-list');
    list.style.marginTop = '10px';
    rows.forEach(function (t) {
      var unread = Number(t.unread_user) > 0 && t.last_sender === 'admin';
      var row = el('button', 'sp-trow' + (unread ? ' sp-unread' : ''));
      row.type = 'button';
      var left = el('div');
      left.appendChild(el('div', 'sp-t-sub', t.subject || '(без темы)'));
      left.appendChild(el('div', 'sp-t-meta', (t.number || '') + ' · создано ' + fmtDate(t.created_at)));
      if (t.status === 'rejected' && t.reject_reason) left.appendChild(el('div', 'sp-t-rej', 'Причина: ' + t.reject_reason));
      var right = el('div', 'sp-t-right');
      right.appendChild(statusBadge(t.status));
      if (unread) right.appendChild(el('div', 'sp-t-new', 'новый ответ!'));
      right.appendChild(el('div', 'sp-t-meta', 'обновлено ' + fmtDate(t.last_message_at)));
      row.appendChild(left);
      row.appendChild(right);
      row.addEventListener('click', function () { openThread(id, t.id, t.number); });
      list.appendChild(row);
    });
    box.appendChild(list);
  }

  /* ================= thread ================= */
  function openThread(id, ticketId, number, silent) {
    var box = $('sp-result');
    if (!box) return;
    view = { installId: id, ticketId: ticketId, number: number || null };
    if (!silent) {
      box.textContent = '';
      box.appendChild(spinnerBox('Загружаем переписку…'));
    }
    return rpc('sp_ticket_thread_user', { p_install_id: id, p_ticket_id: ticketId }).then(function (res) {
      if (!res.ok) throw errText(res);
      renderThread(box, id, res.data || {});
    }).catch(function (msg) {
      box.textContent = '';
      box.appendChild(errorBox(String(msg && msg.message ? msg.message : msg), function () { openThread(id, ticketId, number); }));
    });
  }

  function renderThread(box, id, data) {
    box.textContent = '';
    var t = data.ticket || {};
    var msgs = data.messages || [];
    var atts = data.attachments || [];

    var back = el('button', 'btn btn-sm btn-ghost sp-back', '← Ко всем обращениям');
    back.type = 'button';
    back.addEventListener('click', function () { findTickets(id, null, true); });
    box.appendChild(back);

    var head = el('div', 'sp-th-head');
    var hl = el('div');
    var titleRow = el('div');
    titleRow.style.display = 'flex';
    titleRow.style.alignItems = 'center';
    titleRow.style.gap = '10px';
    titleRow.style.flexWrap = 'wrap';
    titleRow.appendChild(el('span', 'sp-th-title', t.subject || '(без темы)'));
    titleRow.appendChild(statusBadge(t.status));
    hl.appendChild(titleRow);
    var meta = el('div', 'sp-th-meta');
    meta.appendChild(el('span', 'sp-mono', t.number || ''));
    meta.appendChild(document.createTextNode(' · создано ' + fmtDate(t.created_at) +
      (t.app_version ? ' · HABZAP v' + t.app_version : '') +
      (t.hab_id ? ' · ' + t.hab_id : '') +
      (CATEGORIES[t.category] ? ' · ' + CATEGORIES[t.category] : '') +
      (PRIORITIES[t.priority] ? ' · приоритет: ' + PRIORITIES[t.priority] : '')));
    hl.appendChild(meta);
    if (t.status === 'rejected' && t.reject_reason) hl.appendChild(el('div', 'sp-t-rej', 'Причина отклонения: ' + t.reject_reason));
    head.appendChild(hl);
    var refresh = el('button', 'btn btn-sm btn-ghost', 'Обновить');
    refresh.type = 'button';
    refresh.addEventListener('click', function () { openThread(id, view.ticketId, view.number); });
    head.appendChild(refresh);
    box.appendChild(head);

    var wrap = el('div');
    wrap.style.borderTop = '1px solid var(--line)';
    wrap.style.paddingTop = '14px';
    var msgsBox = el('div', 'sp-msgs');
    msgsBox.setAttribute('aria-busy', 'false');
    if (!msgs.length) msgsBox.appendChild(emptyBox('Сообщений пока нет'));
    msgs.forEach(function (m) {
      var mine = m.sender === 'user';
      var msg = el('div', 'sp-msg ' + (mine ? 'sp-me' : 'sp-them'));
      msg.appendChild(el('div', 'sp-who', mine ? 'Вы' : 'Поддержка'));
      var b = el('div', 'sp-bubble', m.body || '');
      msg.appendChild(b);
      msg.appendChild(el('div', 'sp-when', fmtDate(m.created_at)));
      msgsBox.appendChild(msg);
    });
    wrap.appendChild(msgsBox);
    msgsBox.scrollTop = msgsBox.scrollHeight;

    if (atts.length) {
      var attBox = el('div', 'sp-atts');
      atts.forEach(function (a) {
        var chip = el('span', 'sp-att');
        var ico = el('span');
        ico.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.5l-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/></svg>';
        chip.appendChild(ico);
        chip.appendChild(el('span', 'sp-att-name', a.name || 'файл'));
        chip.appendChild(el('span', null, fmtSize(a.bytes)));
        chip.title = (a.name || '') + ' · ' + (a.mime || '') + ' · ' + fmtSize(a.bytes);
        attBox.appendChild(chip);
      });
      wrap.appendChild(attBox);
      wrap.appendChild(el('div', 'sp-atts-note', 'Просмотр вложений — в приложении HABZAP: на сайте сервер отдаёт только список файлов.'));
    }

    box.appendChild(wrap);

    /* actions: confirm / reopen per SQL status rules */
    var actions = el('div');
    actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-top:16px';
    if (t.status === 'resolved') {
      var okB = el('button', 'btn btn-sm btn-primary', 'Подтвердить решение');
      okB.type = 'button';
      okB.addEventListener('click', function () {
        setBusy(okB, true, 'Сохраняем…');
        rpc('sp_ticket_confirm', { p_install_id: id, p_ticket_id: view.ticketId }).then(function (r) {
          setBusy(okB, false);
          if (!r.ok) { toast(errText(r), 'err'); return; }
          toast('Спасибо! Обращение закрыто', 'ok');
          openThread(id, view.ticketId, view.number, true);
        });
      });
      actions.appendChild(okB);
    }
    if (t.status === 'resolved' || t.status === 'rejected' || t.status === 'archived') {
      var reB = el('button', 'btn btn-sm btn-ghost', 'Открыть заново');
      reB.type = 'button';
      reB.addEventListener('click', function () {
        setBusy(reB, true, 'Сохраняем…');
        rpc('sp_ticket_reopen', { p_install_id: id, p_ticket_id: view.ticketId }).then(function (r) {
          setBusy(reB, false);
          if (!r.ok) { toast(errText(r), 'err'); return; }
          toast('Обращение снова в работе', 'ok');
          openThread(id, view.ticketId, view.number, true);
        });
      });
      actions.appendChild(reB);
    }
    if (actions.childNodes.length) box.appendChild(actions);

    /* reply form (archived → cannot reply per SQL TICKET_ARCHIVED) */
    if (t.status !== 'archived') {
      var replyWrap = el('div');
      replyWrap.style.marginTop = '14px';
      var ra = el('div', 'sp-field');
      var lb = el('label', null, 'Ответить');
      lb.setAttribute('for', 'sp-reply-body');
      ra.appendChild(lb);
      var ta = document.createElement('textarea');
      ta.className = 'sp-textarea';
      ta.id = 'sp-reply-body';
      ta.rows = 3;
      ta.maxLength = MAX_BODY;
      ta.placeholder = 'Новое сообщение — уточнение, детали, результат после рекомендаций…';
      ra.appendChild(ta);
      replyWrap.appendChild(ra);
      var rrow = el('div', 'sp-actions');
      var rsend = el('button', 'btn btn-primary btn-sm', 'Отправить');
      rsend.type = 'submit';
      rrow.appendChild(rsend);
      replyWrap.appendChild(rrow);
      var rform = document.createElement('form');
      rform.noValidate = true;
      rform.appendChild(replyWrap);
      rform.addEventListener('submit', function (e) {
        e.preventDefault();
        var body = ta.value.trim();
        if (body.length < 2) { toast('Сообщение слишком короткое.', 'err'); ta.focus(); return; }
        setBusy(rsend, true, 'Отправка…');
        rpc('sp_ticket_reply_user', { p_install_id: id, p_ticket_id: view.ticketId, p_body: body }).then(function (r) {
          setBusy(rsend, false);
          if (!r.ok) { toast(errText(r), 'err'); return; }
          ta.value = '';
          toast('Отправлено', 'ok');
          openThread(id, view.ticketId, view.number, true);
        });
      });
      box.appendChild(rform);
    }
  }

  /* ================= boot ================= */
  function boot() {
    initNewForm();
    initFindForm();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();