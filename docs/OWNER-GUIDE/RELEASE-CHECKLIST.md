# Чек-лист релиза

## Код
- [ ] `npm test` — 35/35 локально
- [ ] `node --check` всех `src/**/*.js` и `Supabase (server/supabase)`
- [ ] Запуск dev: `npm start` — splash скрывается, все страницы открываются
- [ ] Сезонные темы переключаются (визуально проверить 2+ сезона + светлая/тёмная)
- [ ] Страница обновлений: карточки без «вечной загрузки»

## Версия и метаданные
- [ ] `package.json` version = тегу (semver)
- [ ] CHANGELOG.md — новая запись
- [ ] docs/OWNER-GUIDE/PROJECT-STATUS.md обновлён

## Изоляция и безопасность
- [ ] `git grep -E "adPublisher|OWNER_GUIDE|HABZAP-admin"` — только workflow-чёрный список
- [ ] Секретов в файлах нет (github_pat_, ghp_, пароли)
- [ ] site/admin.html — серверное уведомление (не PAT-форма)

## Сборка и публикация
- [ ] `git tag -a vX.Y.Z && git push origin main vX.Y.Z`
- [ ] CI: check → isolation → build → release — зелёные
- [ ] Release assets: Setup, Portable, SHA256SUMS (blockmap/latest.yml удалены)
- [ ] SHA-256 локально совпадает с SHA256SUMS
- [ ] Установка `/S` поверх предыдущей — настройки сохранились
- [ ] Обновление с предыдущей версии через updater — предложение пришло, установка прошла
- [ ] Обновление Zapret — без браузера, рестарт той же стратегии
- [ ] Сайт: HTTP 200, версия на download подтянулась

## После релиза
- [ ] Проверить `/releases/latest` возвращает новый тег
- [ ] Прогнать smoke: запуск → статусы → стоп
