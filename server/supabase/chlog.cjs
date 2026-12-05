// Prepend real 2.0 beta history to the owner's CHANGELOG.md (keeping their entries).
const fs = require('fs');
let t = fs.readFileSync('CHANGELOG.md', 'utf8');
const add = `## [2.0.0-beta.3] — 2026-12-06

- Backend развёрнут на Supabase: постоянный Postgres, HTTPS, RLS. Телеметрия установок, ошибок и обновлений — живая.
- Реклама управляется сервером: манифест, баннеры (Edge Function), показы и клики с защитой от дублей.
- Новая веб-админка: дашборд, пользователи, логи, рекламный кабинет (доступ только владельца).

## [2.0.0-beta.2] — 2026-12-05

- Сезонные темы исправлены и проверены: зима/весна/лето/осень + авто по календарю.
- Сайт полностью переработан: аврора-фон, анимации, адаптивность.

## [2.0.0-beta.1] — 2026-12-05

- Исправлено критическое: ошибка ENOENT при обновлении Zapret (создание components/, безопасная замена с откатом).
- Больше не открывается браузер Flowseal при запуске (check_updates отфильтрован).
- Управление рекламой полностью убрано из настроек пользователя.
- Редизайн страницы обновлений: понятные состояния, компактные ошибки, кнопка «Повторить».

`;

// insert after the intro block (before the first "## " heading)
const idx = t.indexOf('\n## ');
if (idx === -1) t = add + '\n' + t;
else t = t.slice(0, idx + 1) + add + t.slice(idx + 1);
fs.writeFileSync('CHANGELOG.md', t, 'utf8');
console.log('entries prepended; first headings now:');
console.log(t.split('\n').filter(l => l.startsWith('## ')).slice(0, 6).join('\n'));