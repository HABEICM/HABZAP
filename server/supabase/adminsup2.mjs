// Insert support JS before the pw-save block (reliable anchor).
import fs from 'node:fs';
const p = 'C:/Users/habeicm/Desktop/HABZAPRETOW/site/admin.html';
let t = fs.readFileSync(p, 'utf8');
if (t.includes('loadSupport')) { console.log('already inserted'); process.exit(0); }
const anchor = "  $('pw-save').addEventListener";
if (!t.includes(anchor)) { console.log('anchor missing'); process.exit(1); }
const js = `
// ===== SUPPORT =====
async function loadSupport() {
  try {
    const rows = (await rpc('sp_support_list', { p_status: $('sup-status').value, p_category: '', q: $('sup-q').value })).rows;
    const tbl = $('tbl-support');
    if (!rows.length) { tbl.innerHTML = '<tr><td colspan="7" class="empty">Обращений нет</td></tr>'; return; }
    tbl.innerHTML = '<tr><th>Номер</th><th>HAB</th><th>Тема</th><th>Категория</th><th>Статус</th><th>Обновлено</th><th></th></tr>';
    rows.forEach((x) => {
      const st = { new: 'Новое', queued: 'В очереди', in_progress: 'В работе', waiting_user: 'Ждёт ответа', resolved: 'Решено', rejected: 'Отклонено', archived: 'Архив' }[x.status] || x.status;
      const unread = x.unread_admin > 0 && x.last_sender === 'user';
      const tr = document.createElement('tr');
      if (unread) tr.style.background = 'rgba(198,244,50,.05)';
      tr.innerHTML = '<td class="mono">' + x.number + '</td><td><b style="color:var(--lime)">' + (x.hab_id || '—') + '</b></td><td style="max-width:260px;overflow:hidden;text-overflow:ellipsis">' + x.subject + (unread ? ' <span class="pill ok">новое</span>' : '') + '</td><td>' + x.category + '</td><td><span class="pill ' + (x.status === 'new' ? 'ok' : 'gray') + '">' + st + '</span></td><td style="font-size:12px;color:var(--txt3)">' + (x.last_message_at || '').slice(0, 16).replace('T', ' ') + '</td><td><button class="btn sm" data-open="' + x.id + '">Открыть</button></td>';
      tr.querySelector('[data-open]').addEventListener('click', () => openSupportTicket(x.id));
      tbl.appendChild(tr);
    });
  } catch (e) { toast(e.message, 'err'); }
}
async function openSupportTicket(id) {
  try {
    const d = await rpc('sp_support_thread', { p_ticket_id: id });
    const tk = d.ticket;
    const bk = document.createElement('div'); bk.className = 'modal-bk';
    const stOptions = ['new', 'queued', 'in_progress', 'waiting_user', 'resolved', 'rejected', 'archived'].map((s) => { const lbl = { new: 'Новое', queued: 'В очереди', in_progress: 'В работе', waiting_user: 'Ждёт ответа', resolved: 'Решено', rejected: 'Отклонено', archived: 'Архив' }[s]; return '<option value="' + s + '"' + (tk.status === s ? ' selected' : '') + '>' + lbl + '</option>'; }).join('');
    const msgsHtml = (d.messages || []).map((m) => {
      const mine = m.sender === 'admin';
      return '<div style="align-self:' + (mine ? 'flex-end' : 'flex-start') + ';max-width:85%;margin-bottom:10px"><div style="background:' + (mine ? 'rgba(198,244,50,.08)' : 'var(--bg3)') + ';border:1px solid ' + (mine ? 'rgba(198,244,50,.25)' : 'var(--line2)') + ';border-radius:12px;padding:12px 15px"><div style="font-size:13px;white-space:pre-wrap">' + (m.body || '').replace(/</g, '&lt;') + '</div><div style="font-size:10.5px;color:var(--txt3);margin-top:6px;text-align:right">' + (m.sender === 'admin' ? 'Вы · ' : 'Пользователь · ') + (m.created_at || '').slice(0, 16).replace('T', ' ') + '</div></div></div>';
    }).join('');
    const inst = d.install || {};
    const evs = (d.recent_events || []).slice(0, 8).map((e) => '<div style="font-size:11px;color:var(--txt3);padding:2px 0">' + (e.ts || '').slice(0, 16).replace('T', ' ') + ' · ' + e.type + '</div>').join('');
    const notesHtml = (d.notes || []).map((nn) => '<div style="background:rgba(240,180,41,.08);border:1px solid rgba(240,180,41,.25);border-radius:8px;padding:8px 12px;margin-bottom:6px;font-size:12px">' + (nn.body || '').replace(/</g, '&lt;') + '</div>').join('');
    bk.innerHTML = '<div class="modal" style="width:840px;max-width:96vw"><h2>' + (tk.subject || '') + ' <span class="pill gray">' + (tk.number || '') + '</span></h2>'
      + '<div style="display:flex;gap:18px;align-items:flex-start">'
      + '<div style="width:220px;flex:none"><div class="card" style="padding:14px"><div style="font-weight:700;color:var(--lime);margin-bottom:8px">' + (tk.hab_id || '—') + '</div>'
      + '<div style="font-size:11.5px;color:var(--txt2);line-height:1.8">Версия: ' + (inst.app_version || '?') + '<br>Zapret: ' + (inst.zapret_version || '?') + '<br>TG Proxy: ' + (inst.tgws_version || '?') + '<br>Запусков: ' + (inst.launches || 0) + '</div></div>'
      + '<div class="card" style="padding:14px;margin-top:10px"><div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:var(--txt3);margin-bottom:8px">События установки</div>' + (evs || '<div style="font-size:11px;color:var(--txt3)">нет</div>') + '</div></div>'
      + '<div style="flex:1;min-width:0"><div style="max-height:300px;overflow-y:auto;display:flex;flex-direction:column">' + msgsHtml + '</div>'
      + '<textarea id="sp-reply" style="width:100%;height:70px;margin-top:12px;padding:10px;border-radius:8px;background:var(--bg);border:1px solid var(--line2);color:var(--txt);font-family:inherit;font-size:13px" placeholder="Ответ пользователю…"></textarea>'
      + '<div style="display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap"><select id="sp-status">' + stOptions + '</select>'
      + '<button class="btn primary sm" id="sp-send">Ответить</button><button class="btn sm" id="sp-note">В заметки</button><button class="btn danger sm" id="sp-del">Удалить</button></div>'
      + '<div id="sp-notes" style="margin-top:12px">' + notesHtml + '</div></div></div>'
      + '<button class="btn" id="sp-close" style="margin-top:14px">Закрыть</button></div>';
    document.body.appendChild(bk);
    bk.querySelector('#sp-close').addEventListener('click', () => bk.remove());
    bk.querySelector('#sp-send').addEventListener('click', async () => {
      try { await rpc('sp_support_reply', { p_ticket_id: id, p_body: bk.querySelector('#sp-reply').value, p_new_status: bk.querySelector('#sp-status').value }); toast('Ответ отправлен', 'ok'); bk.remove(); loadSupport(); } catch (e) { toast(e.message, 'err'); }
    });
    bk.querySelector('#sp-note').addEventListener('click', async () => { try { await rpc('sp_support_note', { p_ticket_id: id, p_body: bk.querySelector('#sp-reply').value }); toast('Заметка сохранена', 'ok'); bk.remove(); openSupportTicket(id); } catch (e) { toast(e.message, 'err'); } });
    bk.querySelector('#sp-del').addEventListener('click', async () => { if (!confirm('Удалить обращение безвозвратно?')) return; await rpc('sp_support_delete', { p_ticket_id: id }); bk.remove(); toast('Удалено', 'ok'); loadSupport(); });
  } catch (e) { toast(e.message, 'err'); }
}
$('sup-refresh').addEventListener('click', loadSupport);
$('sup-find').addEventListener('click', loadSupport);
$('sup-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadSupport(); });
  ` + anchor;
t = t.replace(anchor, js);
fs.writeFileSync(p, t, 'utf8');
console.log('support JS inserted; size:', t.length, '| has loadSupport:', t.includes('loadSupport'));