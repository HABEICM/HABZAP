// Support UI E2E on beta.9: open page, create form, submit, thread renders.
const targets = await (await fetch('http://127.0.0.1:9241/json/list')).json();
const page = targets.find((t) => t.type === 'page');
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
let pass = 0, fail = 0;
const ok = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); c ? pass++ : fail++; };

await ev(`document.querySelector('.nav-item[data-page="support"]')?.click()`);
await new Promise((r) => setTimeout(r, 1800));
const listState = await ev(`(() => { const t = document.getElementById('sp-root')?.textContent || ''; return t.includes('Не удалось') ? 'ERROR: ' + t.slice(0, 60) : t.includes('Обращений') ? 'LOADED' : 'OTHER: ' + t.slice(0, 50); })()`);
ok('support list loads', listState === 'LOADED', listState);

// open the create form
await ev(`(() => { const b = [...document.querySelectorAll('#sp-root button')].find((x) => x.textContent.includes('Создать обращение')); b?.click(); })()`);
await new Promise((r) => setTimeout(r, 800));
const modal = await ev(`(() => { const m = document.querySelector('.modal'); return m ? 'MODAL: ' + m.textContent.slice(0, 60) : 'NO MODAL'; })()`);
ok('create form opens', modal.startsWith('MODAL'), modal);

// fill and submit
const submit = await ev(`(async () => {
  try {
    const m = document.querySelector('.modal');
    const subj = m.querySelector('input.input');
    const body = m.querySelector('textarea.input');
    if (!subj || !body) return 'NO FIELDS';
    subj.value = 'Проверка формы — beta.9';
    body.value = 'Обращение создано реальной формой приложения в собранной версии.';
    [...m.querySelectorAll('button')].find((b) => b.textContent.includes('Отправить'))?.click();
    await new Promise((r) => setTimeout(r, 4000));
    const root = document.getElementById('sp-root')?.textContent || '';
    return root.includes('Проверка формы — beta.9') ? 'THREAD-RENDERED' : 'AFTER: ' + root.slice(0, 90);
  } catch (e) { return 'ERR: ' + e.message; }
})()`);
ok('ticket created via form + thread rendered', submit === 'THREAD-RENDERED', submit);

// reply box visible in the thread
const replyBox = await ev(`(() => { const root = document.getElementById('sp-root'); return root && root.querySelector('textarea') ? 'REPLY-BOX-OK' : 'NO REPLY BOX'; })()`);
ok('reply box available', replyBox === 'REPLY-BOX-OK', replyBox);

console.log('=== ' + pass + ' pass, ' + fail + ' fail ===');
ws.close();
process.exit(fail ? 1 : 0);