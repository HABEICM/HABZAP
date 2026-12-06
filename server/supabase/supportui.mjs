// Test the support create-form end-to-end in the installed app.
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page');
if (!page) { console.log('no CDP'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
let mid = 0;
const pending = new Map();
ws.addEventListener('message', (d) => { const m = JSON.parse(d.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } });
await new Promise((r) => { ws.addEventListener('open', r); });
const ev = async (expr) => {
  const i = ++mid;
  ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } }));
  return new Promise((res) => { pending.set(i, (r) => res(r?.result?.value !== undefined ? r.result.value : 'THROW: ' + (r.exceptionDetails?.exception?.description || '').slice(0, 220))); });
};

await ev(`document.querySelector('.nav-item[data-page="support"]')?.click()`);
await new Promise((r) => setTimeout(r, 1500));
console.log('list state:', await ev(`document.getElementById('sp-root')?.textContent.slice(0, 60)`));
// open create form
await ev(`(() => { const btns = [...document.querySelectorAll('#sp-root button')]; const b = btns.find((x) => x.textContent.includes('Создать обращение')); if (b) b.click(); })()`);
await new Promise((r) => setTimeout(r, 700));
console.log('modal:', await ev(`(() => { const m = document.querySelector('.modal'); return m ? m.textContent.slice(0, 80) : 'NO MODAL'; })()`));
// fill and submit
const result = await ev(`(async () => {
  try {
    const modal = document.querySelector('.modal');
    if (!modal) return 'NO MODAL';
    const subject = modal.querySelector('input.input');
    const body = modal.querySelector('textarea.input');
    if (!subject || !body) return 'NO FIELDS: inputs=' + modal.querySelectorAll('input').length + ' textareas=' + modal.querySelectorAll('textarea').length;
    subject.value = 'Проверка формы из интерфейса';
    body.value = 'Создано через реальную форму создания обращения в приложении.';
    const send = [...modal.querySelectorAll('button')].find((b) => b.textContent.includes('Отправить'));
    if (!send) return 'NO SEND BUTTON';
    send.click();
    await new Promise((r) => setTimeout(r, 3500));
    const root = document.getElementById('sp-root');
    return 'AFTER: ' + (root ? root.textContent.slice(0, 100) : 'no root');
  } catch (e) { return 'ERR: ' + e.message; }
})()`);
console.log('submit:', result);
ws.close();
process.exit(0);