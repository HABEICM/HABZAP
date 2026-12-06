// Robust apply: strip comments; 18 split on ';'; 19 split on function boundaries ($$;) + grants.
import pg from 'pg';
import fs from 'node:fs';
const cs = 'postgresql://postgres.hhqoebmchqmmjkwbvfsb:' + encodeURIComponent(fs.readFileSync(process.env.TEMP + '/supabase-db-pw.txt', 'utf8').trim()) + '@aws-1-eu-west-1.pooler.supabase.com:5432/postgres';
async function q(sql, label, attempt = 1) {
  const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
  try { await c.connect(); await c.query(sql); await c.end().catch(() => {}); return true; }
  catch (e) {
    await c.end().catch(() => {});
    const m = e.message || '';
    if (/already exists/i.test(m)) { console.log('SKIP', label); return true; }
    if (attempt < 4) { console.log(`retry ${attempt} ${label} — ${m.slice(0, 90)}`); await new Promise((r) => setTimeout(r, 2500 * attempt)); return q(sql, label, attempt + 1); }
    console.log('GIVE UP', label, '—', m.slice(0, 150)); return false;
  }
}
const strip = (s) => s.split(/\r?\n/).filter((l) => !l.trim().startsWith('--')).join('\n');

// 18: tables/indexes — no functions → split on ';'
const s18 = strip(fs.readFileSync('18_support_schema.sql', 'utf8'));
const stmts18 = s18.split(';').filter((s) => s.trim().length > 5).map((s) => s + ';');
console.log('18 →', stmts18.length, 'statements');
let fail = false;
for (let i = 0; i < stmts18.length; i++) { if (!(await q(stmts18[i], `18#${i}`))) fail = true; }

// 19: functions → split AFTER $$; ; grants split on ';'
const s19 = strip(fs.readFileSync('19_support_rpcs.sql', 'utf8'));
const parts = s19.split(/(?<=\$\$;)/).filter((p) => p.trim().length > 5);
const stmts19 = [];
for (const p of parts) {
  if (p.includes('create or replace function')) stmts19.push(p);
  else stmts19.push(...p.split(';').filter((s) => s.trim().length > 5).map((s) => s + ';'));
}
console.log('19 →', stmts19.length, 'statements');
for (let i = 0; i < stmts19.length; i++) { if (!(await q(stmts19[i], `19#${i}`))) fail = true; }

// templates
const tpl = strip(`insert into public.support_templates (title, body) values
  ('Запрос информации', 'Здравствуйте! Чтобы помочь быстрее, уточните: как воспроизводится проблема, какая стратегия выбрана, и приложите скриншот ошибки.'),
  ('Проблема с Zapret', 'Проверьте раздел Zapret → «Диагностика Zapret» и пришлите результат. Часто помогает смена стратегии на general (ALT11).'),
  ('Ошибка обновления', 'Повторите обновление через 15–20 минут — GitHub может ограничивать частоту. Или скачайте установщик вручную.'),
  ('Нужен скриншот', 'Пришлите, пожалуйста, скриншот окна с ошибкой — это ускорит разбор.'),
  ('Проблема устранена', 'Рад, что всё заработало! Если вернётся — ответьте в это обращение.'),
  ('Обращение отклонено', 'К сожалению, обращение не относится к поддержке HABZAP. Если считаете это ошибкой — ответьте с уточнением.');`);
await q(tpl, 'templates');

// notify + verify
const c = new pg.Client({ connectionString: cs, ssl: { rejectUnauthorized: false } });
await c.connect();
await c.query("NOTIFY pgrst, 'reload schema'");
const t = await c.query("select table_name from information_schema.tables where table_schema='public' and table_name like 'support%' order by 1");
console.log('support tables:', t.rows.map((r) => r.table_name).join(', '));
const f = await c.query("select count(*) n from information_schema.routines where routine_schema='public' and routine_name like 'support%'");
console.log('support functions:', f.rows[0].n);
await c.end();
if (fail) process.exit(1);