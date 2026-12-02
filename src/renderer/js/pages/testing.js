'use strict';
// HABZAP 3.0 Strategy testing. Created by HABEICM.
window.Pages = window.Pages || {};

Pages.testing = {
  render(page, app) {
    page.innerHTML = '';
    page.appendChild(el('div', { class: 'head' },
      el('div', {}, el('div', { class: 't-display', text: 'Тестирование' }), el('div', { class: 'sub', text: '«Найти лучшую стратегию» запускает оригинальную утилиту zapret: проверяет каждую стратегию на реальных целях и сохраняет отчёт. Только фактические результаты.' }))));

    const run = el('button', { class: 'btn btn-primary' }, icon('flask'), 'Найти лучшую стратегию');
    run.id = 'btn-run-tests'; run.addEventListener('click', () => this.run(app));
    page.appendChild(el('section', { class: 'panel card' },
      el('div', { class: 'row-between' }, run, el('span', { class: 't-sm muted', text: 'Нужны права администратора · несколько минут' })),
      el('div', { class: 'progress', id: 'test-progress', style: 'display:none;margin-top:14px' }, el('div')),
      el('div', { class: 'row', id: 'test-stage', style: 'margin-top:12px;min-height:20px' }),
      el('div', { class: 't-sm muted-2', style: 'margin-top:8px', text: 'Во время теста утилита сама временно останавливает zapret, проверяет стратегии по очереди и восстанавливает ваш экземпляр. Не закрывайте окно консоли.' })));

    page.appendChild(el('div', { class: 'gap' }));
    page.appendChild(el('div', { class: 'grid-2' },
      el('section', { class: 'panel card', id: 'best-result' }, el('div', { class: 't-h3', text: 'Лучшая стратегия' }), el('div', { class: 't-sm muted', style: 'margin-top:6px', text: 'Появится после теста или из последнего отчёта.' })),
      el('section', { class: 'panel card' },
        el('div', { class: 'card-head' }, el('div', {}, el('div', { class: 't-h3', text: 'Последние отчёты' }), el('div', { class: 'sub', text: 'utils/test results' })),
          el('button', { class: 'icon-btn', onclick: () => this.refresh(app) }, icon('refresh'))),
        el('div', { class: 'col', id: 'reports-list', style: 'gap:6px' }))));
    this.refresh(app);
  },

  async run(app) {
    if (!(await app.confirm('Запустить тест стратегий?', 'Будет запущена оригинальная утилита zapret с правами администратора. Она по очереди проверит все стратегии на реальных сайтах — несколько минут.', 'Запустить'))) return;
    const bar = document.getElementById('test-progress'); if (bar) bar.style.display = '';
    const unsub = habzap.on('tester:progress', (p) => {
      const stage = document.getElementById('test-stage'); if (!stage || !stage.isConnected) return;
      stage.innerHTML = '';
      const map = { started: 'Тесты выполняются — это займёт несколько минут…', parsing: 'Разбор отчёта…', done: 'Готово', error: 'Ошибка: ' + (p.error || '') };
      if (p.stage !== 'done') stage.appendChild(spinner());
      stage.appendChild(el('span', { class: 't-sm muted', text: map[p.stage] || p.stage }));
      const w = { started: 15, parsing: 85, done: 100, error: 100 }[p.stage];
      if (w != null && bar) bar.querySelector('div').style.width = w + '%';
    });
    await busy(document.getElementById('btn-run-tests'), async () => {
      const res = await habzap.testerRun();
      if (!res.ok) toast(res.error, 'err', 8000);
      else { toast(res.best ? `Лучшая стратегия: ${res.best.name}` : 'Тест завершён', 'ok'); this.refresh(app); }
    });
    unsub();
  },

  async refresh(app) {
    const reports = await habzap.testerPast();
    const bestBox = document.getElementById('best-result');
    const latest = reports[0];
    if (bestBox && latest && latest.summary) {
      bestBox.innerHTML = '';
      bestBox.appendChild(el('div', { class: 't-h3', text: 'Лучшая стратегия' }));
      const best = latest.summary.best;
      if (best) {
        bestBox.appendChild(el('div', { class: 'row', style: 'margin:12px 0 6px' }, el('span', { class: 't-title accent', text: best }), badge('из отчёта', 'ok')));
        bestBox.appendChild(el('div', { class: 't-sm muted', text: `${latest.file} · ${new Date(latest.mtime).toLocaleString('ru-RU')}` }));
        const apply = el('button', { class: 'btn btn-primary', style: 'margin-top:14px' }, icon('play'), 'Применить и запустить');
        apply.addEventListener('click', (e) => busy(e.currentTarget, async () => { const r = await habzap.zapretStart(best); toast(r.ok ? `Запущено: ${best}` : r.error, r.ok ? 'ok' : 'err', 7000); }));
        bestBox.appendChild(apply);
        const rank = el('div', { class: 'col', style: 'gap:2px;margin-top:16px' });
        latest.summary.strategies.slice().sort((a, b) => (b.ok - b.fail * 2) - (a.ok - a.fail * 2)).slice(0, 6).forEach((s, i) => {
          rank.appendChild(el('div', { class: 'rank' }, el('span', { class: 'pos', text: String(i + 1) }), el('span', { class: 'mono', style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: s.name }),
            el('span', { class: 'ok', text: `${s.ok} ok` }), el('span', { class: 'bad', text: s.fail ? `${s.fail} fail` : '—' })));
        });
        bestBox.appendChild(rank);
      } else bestBox.appendChild(el('div', { class: 't-sm muted', style: 'margin-top:6px', text: 'В отчёте нет строки «Best strategy».' }));
    }
    const list = document.getElementById('reports-list'); if (!list) return;
    list.innerHTML = '';
    if (!reports.length) { list.appendChild(el('div', { class: 'empty', text: 'Отчётов пока нет. Запустите «Найти лучшую стратегию».' })); return; }
    for (const r of reports.slice(0, 8)) {
      const s = r.summary;
      const it = el('div', { class: 'row', style: 'padding:8px 10px;border-radius:8px;cursor:pointer;gap:10px', onclick: () => habzap.testerRead(r.path).then((res) => { if (!res.ok) return toast(res.error, 'err'); app.modal('Отчёт ' + r.file, el('div', { class: 'logbox', style: 'max-height:420px', text: res.text }), { width: 760 }); }) },
        el('span', { class: 'mono', style: 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: r.file }),
        s && s.best ? el('span', { class: 'tag lime', text: s.best }) : null,
        el('span', { class: 't-xs muted-2', text: new Date(r.mtime).toLocaleDateString('ru-RU') }));
      it.addEventListener('mouseenter', () => { it.style.background = 'var(--ink-3)'; }); it.addEventListener('mouseleave', () => { it.style.background = ''; });
      list.appendChild(it);
    }
  },
};
