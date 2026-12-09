'use strict';
// HABZAP 3.0 Aurora Support Center. All network calls go through IPC (main process).
window.Pages = window.Pages || {};

const SP_CATS = [
  ['zapret', 'Не запускается Zapret'],
  ['tgproxy', 'Не работает Telegram Proxy'],
  ['update', 'Проблема с обновлением'],
  ['app_error', 'Ошибка приложения'],
  ['profiles', 'Проблема с игровыми профилями'],
  ['suggestion', 'Предложение по улучшению'],
  ['other', 'Другое'],
];
const SP_STATUS = {
  new: 'Новое',
  queued: 'В очереди',
  in_progress: 'В работе',
  waiting_user: 'Ждёт ответа',
  resolved: 'Решено',
  rejected: 'Отклонено',
  archived: 'Архив',
};

Pages.support = {
  _installId: null,
  _habId: null,
  _tickets: [],
  _view: null,
  _timer: null,
  _q: '',

  async rpc(fn, body) {
    const r = await habzap.supportRpc(fn, body || {});
    if (!r) throw new Error('Сервер не ответил — проверьте интернет');
    if (r.error) throw new Error(r.error);
    return r;
  },

  render(page, app) {
    page.innerHTML = '';
    this._app = app;
    this._installId = (app.settings && app.settings.installId) || null;
    this._habId = (app.settings && app.settings.habId) || null;

    const copyBtn = el('button', { class: 'btn btn-sm btn-ghost' }, icon('copy'), 'Копировать ID');
    copyBtn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(this._habId || ''); toast('ID скопирован', 'ok'); }
      catch { toast('Не удалось скопировать', 'err'); }
    });
    const ghLink = el('a', { class: 'btn btn-ghost btn-sm', href: 'https://github.com/HABEICM/HABZAP', target: '_blank' }, icon('github'), 'GitHub');

    page.appendChild(el('div', { class: 'head' },
      el('div', {},
        el('div', { class: 't-display', text: 'Центр поддержки' }),
        el('div', { class: 'sub', text: 'Быстрые решения и прямая связь с разработчиком. Ответы приходят прямо сюда.' }),
        el('div', { class: 'row wrap', style: 'gap:10px;margin-top:12px' },
          el('span', { class: 'tag lime' }, 'Мой ID: ' + (this._habId || 'HAB-????')),
          copyBtn)),
      ghLink));

    // Self-help FAQ cards
    page.appendChild(el('div', { class: 'sp-faq' },
      el('details', {},
        el('summary', { text: 'Не запускается Zapret' }),
        el('p', { text: 'Добавьте папку HABZAP в исключения антивируса и нажмите «Диагностика Zapret» в разделе Zapret — она проверит наличие WinDivert и бинарников.' })),
      el('details', {},
        el('summary', { text: 'Telegram Proxy: ошибка 10048' }),
        el('p', { text: 'Порт 1443 или 1080 занят другим приложением (VPN/прокси). Откройте «Telegram Proxy» и нажмите «Подобрать свободный» → «Применить порт».' })),
      el('details', {},
        el('summary', { text: 'Не работает Discord / YouTube' }),
        el('p', { text: 'Откройте «Тестирование» → «Найти лучшую стратегию» или переключите стратегию (например, ALT6 / ALT11 / FAKE TLS AUTO) в разделе Zapret.' }))));

    page.appendChild(el('section', { class: 'panel card', id: 'sp-root' }));
    this.showList();
    if (this._timer) clearInterval(this._timer);
    this._timer = setInterval(() => { if (this._view && app.page === 'support') this.openTicket(this._view.id, this._view.number, true); }, 30000);
  },

  async showList() {
    const box = document.getElementById('sp-root');
    if (!box) return;
    box.innerHTML = '';
    this._view = null;
    const create = el('button', { class: 'btn btn-primary', style: 'flex:none' }, icon('plus'), 'Создать обращение');
    create.addEventListener('click', () => this.createForm());
    const search = el('input', {
      class: 'input',
      placeholder: 'Поиск по теме или номеру…',
      value: this._q,
      style: 'width:240px;flex:none;height:36px',
      oninput: (e) => { this._q = e.target.value; this.paintTickets(); },
    });
    box.appendChild(el('div', { class: 'row-between wrap', style: 'gap:12px' },
      el('div', {}, el('div', { class: 't-title', text: 'Мои обращения' }), el('div', { class: 't-sm muted', text: 'Ответы появляются здесь автоматически' })),
      el('div', { class: 'row', style: 'gap:8px;flex:none' }, search, create)));
    box.appendChild(el('div', { class: 'hr' }));
    const list = el('div', { class: 'col', id: 'sp-tickets-list', style: 'gap:10px' });
    box.appendChild(list);

    if (!this._installId) {
      list.appendChild(el('div', { class: 'empty', text: 'Установка ещё регистрируется — подождите 30 секунд и откройте раздел снова.' }));
      return;
    }
    list.appendChild(el('div', { class: 'row muted t-sm', style: 'padding:14px 0' }, spinner(), 'Загрузка обращений…'));
    try {
      this._tickets = (await this.rpc('sp_ticket_list_user', { p_install_id: this._installId })).rows || [];
      this.paintTickets();
      if (this._app) this._app.checkSupportUnread();
    } catch (e) {
      list.innerHTML = '';
      list.appendChild(el('div', { class: 'empty' },
        el('div', { style: 'color:var(--err);font-weight:700', text: 'Не удалось загрузить обращения' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: String(e.message || e) }),
        (() => { const b = el('button', { class: 'btn btn-sm btn-primary', text: 'Повторить' }); b.addEventListener('click', () => this.showList()); return b; })()));
    }
  },

  paintTickets() {
    const list = document.getElementById('sp-tickets-list');
    if (!list) return;
    list.innerHTML = '';
    const q = (this._q || '').trim().toLowerCase();
    const rows = q ? this._tickets.filter((t) => (t.subject || '').toLowerCase().includes(q) || (t.number || '').toLowerCase().includes(q)) : this._tickets;
    if (!rows.length) {
      const emptyBtn = q ? null : el('button', { class: 'btn btn-sm btn-primary', style: 'margin-top:6px' }, icon('plus'), 'Новое обращение');
      if (emptyBtn) emptyBtn.addEventListener('click', () => this.createForm());
      list.appendChild(el('div', { class: 'sp-empty' },
        el('div', { class: 'sp-empty-ico' }, icon('chat')),
        el('div', { class: 't-h3', text: q ? 'Ничего не найдено' : 'Обращений пока нет' }),
        el('div', { class: 't-sm muted', text: q ? 'Попробуйте другой запрос.' : 'Если возникла проблема или есть идея — напишите разработчику прямо отсюда.' }),
        emptyBtn));
      return;
    }
    for (const t of rows) {
      const st = SP_STATUS[t.status] || t.status;
      const unread = t.unread_user > 0 && t.last_sender === 'admin';
      const card = el('div', { class: `sp-ticket${unread ? ' unread' : ''}`, onclick: () => this.openTicket(t.id, t.number) },
        el('div', { style: 'min-width:0' },
          el('div', { style: 'font-weight:700;font-size:14px', text: t.subject }),
          el('div', { class: 't-xs muted', style: 'margin-top:4px', text: t.number + ' · ' + t.created_at.slice(0, 16).replace('T', ' ') }),
          t.status === 'rejected' && t.reject_reason ? el('div', { class: 't-xs', style: 'color:var(--err);margin-top:4px', text: 'Причина: ' + t.reject_reason }) : null),
        el('div', { style: 'text-align:right;flex:none' },
          el('span', { class: 'tag' + (unread ? ' lime' : ''), text: unread ? `${st} · новый ответ` : st }),
          el('div', { class: 't-xs muted', style: 'margin-top:5px', text: 'обновлено ' + (t.last_message_at || '').slice(0, 16).replace('T', ' ') })));
      list.appendChild(card);
    }
  },

  createForm() {
    const subject = el('input', { class: 'input', placeholder: 'Кратко: что происходит?' });
    const cat = el('select', { class: 'select' }, ...SP_CATS.map(([v, l]) => el('option', { value: v, text: l })));
    const prio = el('select', { class: 'select' },
      el('option', { value: 'low', text: 'Низкий' }),
      el('option', { value: 'normal', text: 'Обычный', selected: '' }),
      el('option', { value: 'high', text: 'Высокий — ничего не работает' }));
    const body = el('textarea', { class: 'input', style: 'height:110px;padding:10px', placeholder: 'Опишите подробно: что делали, что ожидали, что произошло. Текст ошибки — тоже сюда.' });
    const diagFill = el('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: async (e) => busy(e.currentTarget, async () => {
      try {
        const [info, st] = await Promise.all([habzap.appInfo(), habzap.fullStatus()]);
        const block = `\n\n--- Диагностика ---\nВерсия: ${info.version} (${info.platform})\nZapret: ${st.zapret.running ? st.zapret.strategy : (st.zapret.external ? 'external' : 'stopped')}\nTG Proxy: ${st.tgproxy.listening ? st.tgproxy.host + ':' + st.tgproxy.port : 'stopped'}`;
        if (!body.value.includes('--- Диагностика ---')) body.value = (body.value.trim() + block).trim();
        toast('Диагностика добавлена', 'ok');
      } catch { toast('Не удалось получить диагностику', 'err'); }
    }) }, icon('activity'), 'Вставить диагностику');
    const file = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.gif,.webp', style: 'display:none' });
    let attach = null;
    const drop = el('div', { style: 'border:1px dashed var(--line-2);border-radius:10px;padding:14px;text-align:center;color:var(--txt-3);cursor:pointer;font-size:12.5px', text: 'Скриншот (PNG/JPG до 4 МБ) — по желанию' });
    drop.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 4 * 1024 * 1024) { toast('Файл больше 4 МБ — выберите изображение поменьше', 'err'); file.value = ''; return; }
      attach = f;
      drop.textContent = 'Прикреплено: ' + f.name;
      drop.style.color = 'var(--lime)';
      drop.style.borderColor = 'rgba(198,244,50,.5)';
    });
    const send = el('button', { class: 'btn btn-primary', text: 'Отправить обращение' });
    const cancel = el('button', { class: 'btn btn-ghost', onclick: () => this._app.closeModal(), text: 'Отмена' });
    send.addEventListener('click', async () => {
      if (subject.value.trim().length < 4) { toast('Опишите тему кратко', 'err'); return; }
      if (body.value.trim().length < 4) { toast('Опишите проблему подробнее', 'err'); return; }
      busy(send, async () => {
        const r = await this.rpc('sp_ticket_create', {
          p_install_id: this._installId,
          p_subject: subject.value.trim(),
          p_category: cat.value,
          p_priority: prio.value,
          p_body: body.value.trim(),
          p_app_version: (this._app.info && this._app.info.version) || '',
        });
        const tid = r.id;
        if (attach) {
          const b64 = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(attach); });
          await this.rpc('sp_upload', { p_install_id: this._installId, p_ticket_id: tid, p_name: attach.name, p_fmt: (attach.name.split('.').pop() || 'png').toLowerCase(), p_b64: b64 });
        }
        toast('Обращение отправлено — ответ придёт здесь', 'ok');
        this._app.closeModal();
        this.openTicket(tid, r.number);
      });
    });
    this._app.modal('Новое обращение', el('div', { class: 'form-col' },
      el('div', { class: 'field' }, el('label', { text: 'Тема' }), subject),
      el('div', { class: 'form-grid' },
        el('div', { class: 'field' }, el('label', { text: 'Категория' }), cat),
        el('div', { class: 'field' }, el('label', { text: 'Приоритет' }), prio)),
      el('div', { class: 'field' },
        el('div', { class: 'row-between' }, el('label', { text: 'Подробное описание' }), diagFill),
        body),
      el('div', { class: 'field' }, el('label', { text: 'Вложение' }), drop, file),
      el('div', { class: 'actions' }, cancel, send)), { width: 620 });
  },

  async openTicket(id, number, silent) {
    const box = document.getElementById('sp-root'); if (!box) return;
    if (!silent) { box.innerHTML = ''; box.appendChild(el('div', { class: 'row muted t-sm' }, spinner(), 'Загрузка переписки…')); }
    try {
      const d = await this.rpc('sp_ticket_thread_user', { p_install_id: this._installId, p_ticket_id: id });
      this._view = { id, number };
      box.innerHTML = '';
      const t = d.ticket;
      const back = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => this.showList() }, icon('arrowLeft'), 'Все обращения');
      const st = SP_STATUS[t.status] || t.status;
      box.appendChild(el('div', { class: 'row-between', style: 'margin-bottom:14px' }, back, el('span', { class: 'tag lime', text: st })));
      box.appendChild(el('div', { class: 'row-between wrap', style: 'margin-bottom:6px;gap:8px' },
        el('div', { class: 't-title', text: t.subject }),
        el('span', { class: 'tag', text: t.number })));
      box.appendChild(el('div', { class: 't-xs muted', style: 'margin-bottom:12px', text: 'Создано ' + t.created_at.slice(0, 16).replace('T', ' ') + ' · v' + (t.app_version || '?') + (t.status === 'rejected' && t.reject_reason ? ' · Причина отклонения: ' + t.reject_reason : '') }));
      box.appendChild(el('div', { class: 'hr' }));

      const msgs = el('div', { class: 'col', style: 'gap:12px;max-height:380px;overflow-y:auto;padding-right:4px' });
      box.appendChild(msgs);
      for (const m of d.messages || []) {
        const mine = m.sender === 'user';
        msgs.appendChild(el('div', { style: 'align-self:' + (mine ? 'flex-end' : 'flex-start') + ';max-width:82%' },
          el('div', { class: `sp-bubble ${mine ? 'me' : 'them'}` },
            el('div', { text: m.body }),
            el('div', { class: 'sp-meta', style: 'text-align:right', text: (m.sender === 'admin' ? 'Поддержка · ' : '') + m.created_at.slice(0, 16).replace('T', ' ') }))));
      }
      msgs.scrollTop = msgs.scrollHeight;
      box.appendChild(el('div', { class: 'hr' }));

      if (t.status === 'resolved') {
        const row = el('div', { class: 'row', style: 'gap:10px;margin-bottom:12px' });
        const okB = el('button', { class: 'btn btn-sm btn-primary', text: 'Подтвердить решение' });
        okB.addEventListener('click', async () => { await this.rpc('sp_ticket_confirm', { p_install_id: this._installId, p_ticket_id: id }); toast('Спасибо! Обращение закрыто', 'ok'); this.openTicket(id, number, true); });
        const reB = el('button', { class: 'btn btn-sm btn-ghost', text: 'Открыть заново' });
        reB.addEventListener('click', async () => { await this.rpc('sp_ticket_reopen', { p_install_id: this._installId, p_ticket_id: id }); toast('Обращение снова в работе', 'ok'); this.openTicket(id, number, true); });
        row.appendChild(okB); row.appendChild(reB);
        box.appendChild(row);
      }
      if (t.status !== 'archived') {
        const reply = el('textarea', { class: 'input', placeholder: 'Напишите сообщение (Ctrl+Enter для отправки)…' });
        const send = el('button', { class: 'btn btn-primary', text: 'Отправить' });
        const doSend = () => {
          if (reply.value.trim().length < 2) return;
          busy(send, async () => {
            await this.rpc('sp_ticket_reply_user', { p_install_id: this._installId, p_ticket_id: id, p_body: reply.value.trim() });
            toast('Отправлено', 'ok');
            this.openTicket(id, number, true);
          });
        };
        send.addEventListener('click', doSend);
        reply.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); doSend(); } });
        box.appendChild(el('div', { class: 'sp-composer' }, reply, send));
      }
      if (this._app) this._app.checkSupportUnread();
    } catch (e) {
      box.innerHTML = '';
      box.appendChild(el('div', { class: 'empty' },
        el('div', { style: 'color:var(--err);font-weight:700', text: 'Ошибка загрузки обращения' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: String(e.message || e) }),
        el('button', { class: 'btn btn-sm', onclick: () => this.showList(), text: '← Назад' })));
    }
  },
};
