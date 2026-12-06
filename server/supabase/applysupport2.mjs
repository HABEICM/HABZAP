// Resilient per-statement apply for 18+19 + templates + smoke.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
async function q(sql, label, attempt = 1) {
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
  try { await c.connect(); await c.query(sql); console.log('OK  ', label); await c.end().catch(() => {}); return true; }
  catch (e) {
    await c.end().catch(() => {});
    const m = e.message || '';
    if (/already exists/i.test(m)) { console.log('SKIP', label); return true; }
    console.log(`retry ${attempt} ${label} — ${m.slice(0, 90)}`);
    if (attempt < 4) { await new Promise((r) => setTimeout(r, 3000 * attempt)); return q(sql, label, attempt + 1); }
    console.log('GIVE UP', label); return false;
  }
}
// split 18+19 into statements by ';' at line ends (safe for these files: no functions with $$)
for (const f of ['18_support_schema.sql', '19_support_rpcs.sql']) {
  const src = fs.readFileSync(f, 'utf8');
  const stmts = src.split(/;\s*\n/).filter((s) => s.trim().length > 5).map((s) => s + ';');
  console.log(f, '→', stmts.length, 'statements');
  for (let i = 0; i < stmts.length; i++) { const ok = await q(stmts[i], `${f}#${i}`); if (!ok) process.exit(1); }
}
// templates
const tpl = `insert into public.support_templates (title, body) values
  ('Запрос информации', 'Здравствуйте! Чтобы помочь быстрее, уточните: как воспроизводится проблема, какая стратегия выбрана, и приложите скриншот ошибки.'),
  ('Проблема с Zapret', 'Проверьте раздел Zapret → «Диагностика Zapret» и пришлите результат. Часто помогает смена стратегии на general (ALT11).'),
  ('Ошибка обновления', 'Повторите обновление через 15–20 минут — GitHub может ограничивать частоту. Или скачайте установщик вручную.'),
  ('Нужен скриншот', 'Пришлите, пожалуйста, скриншот окна с ошибкой — это ускорит разбор.'),
  ('Проблема устранена', 'Рад, что всё заработало! Если вернётся — ответьте в это обращение.'),
  ('Обращение отклонено', 'К сожалению, обращение не относится к поддержке HABZAP. Если считаете это ошибкой — ответьте с уточнением.')`;
await q(tpl, 'default templates');