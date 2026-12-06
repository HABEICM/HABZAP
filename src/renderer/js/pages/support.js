'use strict';
// HABZAP Support Center page. Created by HABEICM.
window.Pages = window.Pages || {};

const SP_SUPA = 'https://hhqoebmchqmmjkwbvfsb.supabase.co';
const SP_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhocW9lYm1jaHFtbWprd2J2ZnNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTU2OTQsImV4cCI6MjExMjA3MTY5NH0.yaovzxSdZ8PEejsQA3G585saHbOy_E9XhoPNLi9ZJMY';
const SP_CATS = [['zapret', 'Не запускается Zapret'], ['tgproxy', 'Не работает Telegram Proxy'], ['update', 'Проблема с обновлением'], ['app_error', 'Ошибка приложения'], ['profiles', 'Игровые профили'], ['suggestion', 'Предложение по улучшению'], ['other', 'Другое']];
const SP_STATUS = { new: 'Новое', queued: 'В очереди', in_progress: 'В работе', waiting_user: 'Ждёт ответа', resolved: 'Решено', rejected: 'Отклонено', archived: 'Архив' };

Pages.support = {
  _installId: null,
  _habId: null,
  _tickets: [],
  _view: null, // {id, number, ...} when reading a thread

  async rpc(fn, body) {
    const r = await fetch(`${SP_SUPA}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SP_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch {}
    if (r.status !== 200) { const m = (j && j.message) || 'HTTP ' + r.status; throw new Error(m); }
    return j;
  },

  render(page, app) {
    page.innerHTML = '';
    this._app = app;
    this._installId = (app.settings && app.settings.installId) || null;
    this._habId = (app.settings && app.settings.habId) || null;

    const head = el('div', { class: 'head' },
      el('div', {},
        el('div', { class: 't-display', text: 'Центр поддержки' }),
        el('div', { class: 'sub', text: 'Опишите проблему — ответ придёт сюда же. Обычно отвечаю в течение суток.' }),
        el('div', { class: 'row', style: 'gap:10px;margin-top:12px' },
          el('span', { class: 'ver' }, 'Мой ID: ' + (this._habId || 'HAB-????')),
          (() => { const b = el('button', { class: 'btn btn-sm btn-ghost' }, icon('edit'), 'Копировать ID'); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(this._habId || ''); toast('ID скопирован', 'ok'); } catch { toast('Не удалось скопировать', 'err'); } }); return b; })())),
      (() => { const gh = el('a', { class: 'btn btn-ghost btn-sm', href: 'https://github.com/HABEICM/HABZAP', target: '_blank' }, icon('github'), 'GitHub HABZAP'); return gh; })());
    page.appendChild(head);

    page.appendChild(el('section', { class: 'panel card', id: 'sp-root' }));
    this.showList();
    this._timer = setInterval(() => { if (this._view) this.openTicket(this._view.id, this._view.number, true); }, 20000);
    // stop timer when leaving the page
    new MutationObserver(() => {
      if (!document.getElementById('sp-root')) { clearInterval(this._timer); this._timer = null; }
    }).observe(page, { childList: true });
  },

  async showList() {
    const box = document.getElementById('sp-root');
    if (!box) return;
    box.innerHTML = '';
    const create = el('button', { class: 'btn btn-primary' }, icon('plus'), 'Создать обращение');
    create.addEventListener('click', () => this.createForm());
    const head = el('div', { class: 'row-between' }, el('div', {}, el('div', { class: 't-title', text: 'Мои обращения' }), el('div', { class: 't-sm muted', text: 'Ответы появляются здесь автоматически' })), create);
    box.appendChild(head);
    box.appendChild(el('div', { class: 'hr' }));
    const list = el('div', { class: 'col', style: 'gap:10px' });
    box.appendChild(list);
    const loading = el('div', { class: 't-sm muted', text: 'Загрузка…' });
    list.appendChild(loading);
    try {
      this._tickets = (await this.rpc('sp_ticket_list_user', { p_install_id: this._installId })).rows || [];
      list.innerHTML = '';
      if (!this._tickets.length) {
        list.appendChild(el('div', { style: 'text-align:center;padding:28px' },
          el('div', { class: 't-title', text: 'Обращений пока нет' }),
          el('div', { class: 't-sm muted', style: 'margin:6px 0 14px', text: 'Если что-то не работает — создайте обращение, я отвечу здесь же.' })));
        return;
      }
      for (const t of this._tickets) {
        const st = SP_STATUS[t.status] || t.status;
        const unread = t.unread_user > 0 && t.last_sender === 'admin';
        list.appendChild(el('div', { class: 'card', style: 'padding:16px 18px;cursor:pointer;border-color:' + (unread ? 'rgba(198,244,50,.5)' : 'var(--line)'), onclick: () => this.openTicket(t.id, t.number) },
          el('div', { class: 'row-between' },
            el('div', {},
              el('div', { style: 'font-weight:700;font-size:14px', text: t.subject }),
              el('div', { class: 't-xs muted', style: 'margin-top:3px', text: t.number + ' · ' + t.created_at.slice(0, 16).replace('T', ' ') }),
              t.status === 'rejected' && t.reject_reason ? el('div', { class: 't-xs', style: 'color:var(--err);margin-top:4px', text: 'Причина: ' + t.reject_reason }) : null),
            el('div', { style: 'text-align:right' },
              el('span', { class: 'tag' + (unread ? ' lime' : ''), text: st }),
              unread ? el('div', { class: 't-xs', style: 'color:var(--lime);margin-top:4px;font-weight:700', text: 'новый ответ!' }) : null,
              el('div', { class: 't-xs muted', style: 'margin-top:4px', text: 'обновлено ' + (t.last_message_at || '').slice(0, 16).replace('T', ' ') })))));
      }
    } catch (e) {
      list.innerHTML = '';
      list.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:26px' },
        el('div', { style: 'color:var(--err);font-weight:700', text: 'Не удалось загрузить обращения' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: String(e.message || e) }),
        (() => { const b = el('button', { class: 'btn btn-sm btn-primary', text: 'Повторить' }); b.addEventListener('click', () => this.showList()); return b; })()));
    }
  },

  createForm() {
    const subject = el('input', { class: 'input', placeholder: 'Кратко: что происходит?' });
    const cat = el('select', { class: 'select' }, ...SP_CATS.map(([v, l]) => el('option', { value: v, text: l })));
    const prio = el('select', { class: 'select' }, el('option', { value: 'low', text: 'Низкий' }), el('option', { value: 'normal', text: 'Обычный', selected: '' }), el('option', { value: 'high', text: 'Высокий — ничего не работает' }));
    const body = el('textarea', { class: 'input', style: 'height:110px;padding:10px', placeholder: 'Опишите подробно: что делали, что ожидали, что произошло. Текст ошибки — тоже сюда.' });
    const file = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.gif,.webp', style: 'display:none' });
    let attach = null;
    const drop = el('div', { style: 'border:1px dashed var(--line2);border-radius:10px;padding:14px;text-align:center;color:var(--txt3);cursor:pointer;font-size:12.5px', text: 'Скриншот (PNG/JPG до 4 МБ) — по желанию' });
    drop.addEventListener('click', () => file.click());
    file.addEventListener('change', () => { const f = file.files[0]; if (f) { attach = f; drop.textContent = 'Прикреплено: ' + f.name; drop.style.color = 'var(--lime)'; drop.style.borderColor = 'rgba(198,244,50,.5)'; } });
    const send = el('button', { class: 'btn btn-primary', text: 'Отправить обращение' });
    const cancel = el('button', { class: 'btn btn-ghost', onclick: () => this.showList(), text: 'Отмена' });
    send.addEventListener('click', async (e) => {
      if (subject.value.trim().length < 4) { toast('Опишите тему кратко', 'err'); return; }
      if (body.value.trim().length < 4) { toast('Опишите проблему подробнее', 'err'); return; }
      busy(send, async () => {
        const r = await this.rpc('sp_ticket_create', { p_install_id: this._installId, p_subject: subject.value.trim(), p_category: cat.value, p_priority: prio.value, p_body: body.value.trim(), p_app_version: (this._app.settings && this._app.settings.appVersion) || '' });
        const tid = r.id;
        if (attach) {
          const b64 = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(attach); });
          await this.rpc('sp_upload', { p_install_id: this._installId, p_ticket_id: tid, p_name: attach.name, p_fmt: (attach.name.split('.').pop() || 'png').toLowerCase(), p_b64: b64 });
        }
        toast('Обращение отправлено — ответ придёт здесь', 'ok');
        this.openTicket(tid, r.number);
      });
    });
    this._app.modal('Новое обращение', el('div', { class: 'form-col' },
      el('div', { class: 'field' }, el('label', { text: 'Тема' }), subject),
      el('div', { class: 'form-grid' }, el('div', { class: 'field' }, el('label', { text: 'Категория' }), cat), el('div', { class: 'field' }, el('label', { text: 'Приоритет' }), prio)),
      el('div', { class: 'field' }, el('label', { text: 'Подробное описание' }), body),
      el('div', { class: 'field' }, el('label', { text: 'Вложение' }), drop, file),
      el('div', { class: 'row', style: 'justify-content:flex-end;gap:10px' }, cancel, send)), { width: 620 });
  },

  async openTicket(id, number, silent) {
    const box = document.getElementById('sp-root'); if (!box) return;
    if (!silent) { box.innerHTML = ''; box.appendChild(el('div', { class: 't-sm muted', text: 'Загрузка…' })); }
    try {
      const d = await this.rpc('sp_ticket_thread_user', { p_install_id: this._installId, p_ticket_id: id });
      this._view = { id, number };
      box.innerHTML = '';
      const t = d.ticket;
      const back = el('button', { class: 'btn btn-sm btn-ghost', onclick: () => { this._view = null; this.showList(); } }, '← Все обращения');
      const st = SP_STATUS[t.status] || t.status;
      box.appendChild(el('div', { class: 'row-between', style: 'margin-bottom:14px' }, back, el('span', { class: 'tag lime', text: st })));
      box.appendChild(el('div', { class: 'row-between', style: 'margin-bottom:6px' },
        el('div', { class: 't-title', text: t.subject }),
        el('span', { class: 'ver', text: t.number })));
      box.appendChild(el('div', { class: 't-xs muted', style: 'margin-bottom:12px', text: 'Создано ' + t.created_at.slice(0, 16).replace('T', ' ') + ' · v' + (t.app_version || '?') + (t.status === 'rejected' && t.reject_reason ? ' · Причина отклонения: ' + t.reject_reason : '') }));
      box.appendChild(el('div', { class: 'hr' }));
      const msgs = el('div', { class: 'col', style: 'gap:12px;max-height:380px;overflow-y:auto;padding-right:4px' });
      box.appendChild(msgs);
      const addMsg = (sender, text, ts) => {
        const mine = sender === 'user';
        msgs.appendChild(el('div', { style: 'align-self:' + (mine ? 'flex-end' : 'flex-start') + ';max-width:82%' },
          el('div', { style: 'background:' + (mine ? 'var(--ink3)' : 'rgba(198,244,50,.08)') + ';border:1px solid ' + (mine ? 'var(--line2)' : 'rgba(198,244,50,.25)') + ';border-radius:14px;padding:12px 15px' },
            el('div', { style: 'font-size:13.5px;line-height:1.6;white-space:pre-wrap', text: text }),
            el('div', { class: 't-xs muted', style: 'margin-top:6px;text-align:right', text: (sender === 'admin' ? 'Поддержка · ' : '') + ts.slice(0, 16).replace('T', ' ') }))));
      };
      for (const m of d.messages || []) addMsg(m.sender, m.body, m.created_at);
      msgs.scrollTop = msgs.scrollHeight;
      box.appendChild(el('div', { class: 'hr' }));
      if (t.status === 'resolved') {
        const row = el('div', { class: 'row', style: 'gap:10px;margin-bottom:12px' },
          (() => { const b = el('button', { class: 'btn btn-sm btn-primary', text: 'Подтвердить решение' }); b.addEventListener('click', async () => { await this.rpc('sp_ticket_confirm', { p_install_id: this._installId, p_ticket_id: id }); toast('Спасибо! Обращение закрыто', 'ok'); this.openTicket(id, number, true); }); return b; })(),
          (() => { const b = el('button', { class: 'btn btn-sm btn-ghost', text: 'Открыть заново' }); b.addEventListener('click', async () => { await this.rpc('sp_ticket_reopen', { p_install_id: this._installId, p_ticket_id: id }); toast('Обращение снова в работе', 'ok'); this.openTicket(id, number, true); }); return b; })());
        box.appendChild(row);
      }
      if (t.status !== 'archived') {
        const reply = el('textarea', { class: 'input', style: 'height:76px;padding:10px', placeholder: 'Новое сообщение…' });
        const send = el('button', { class: 'btn btn-primary btn-sm', text: 'Отправить' });
        send.addEventListener('click', async (e) => {
          if (reply.value.trim().length < 2) return;
          busy(send, async () => {
            await this.rpc('sp_ticket_reply_user', { p_install_id: this._installId, p_ticket_id: id, p_body: reply.value.trim() });
            toast('Отправлено', 'ok');
            this.openTicket(id, number, true);
          });
        });
        box.appendChild(el('div', { class: 'col', style: 'gap:10px' }, reply, el('div', { class: 'row', style: 'justify-content:flex-end' }, send)));
      }
      const atts = (d.attachments || []).filter((a) => a.name.startsWith('screenshots/'));
      if (atts.length) {
        box.appendChild(el('div', { class: 'hr' }));
        for (const a of atts) {
          const r = await this.rpc('sp_support_attachment', { token: '', p_attachment_id: a.id }).catch(() => null);
          box.appendChild(el('img', { src: a.name, style: 'max-width:100%;border-radius:10px;border:1px solid var(--line)' }));
        }
      }
    } catch (e) {
      box.innerHTML = '';
      box.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:26px' },
        el('div', { style: 'color:var(--err);font-weight:700', text: 'Ошибка загрузки обращения' }),
        el('div', { class: 't-sm muted', style: 'margin:6px 0 12px', text: String(e.message || e) }),
        (() => { const b = el('button', { class: 'btn btn-sm btn-primary', text: 'К списку' }); b.addEventListener('click', () => { this._view = null; this.showList(); }); return b; })()));
    }
  },
};