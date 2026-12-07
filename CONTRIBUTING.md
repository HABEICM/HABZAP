# Вклад в HABZAP

Автор проекта: HABEICM. Спасибо за интерес к проекту!

## Как внести вклад

1. Сделайте fork репозитория и создайте ветку: `git checkout -b feature/my-feature`
2. Внесите изменения в соответствии с архитектурой (см. [docs/OWNER-GUIDE/ARCHITECTURE.md](docs/OWNER-GUIDE/ARCHITECTURE.md))
3. Добавьте или обновите тесты: `npm test` — все тесты должны проходить
4. Стиль кода: CommonJS, 2 пробела, осмысленные имена
5. Создайте Pull Request с понятным описанием: что изменено и зачем

## Правила

- **Не изменяйте** файлы оригинального дистрибутива zapret в `resources/zapret` (кроме разрешённых механизмов состояния самого проекта: `utils/game_filter.enabled`, `lists/ipset-all.txt` через менеджер)
- Не добавляйте телеметрию и внешние сетевые запросы без обсуждения
- Не выдумывайте результаты тестов и характеристики стратегий
- Логи не должны содержать секретов (в коде есть redaction — не обходите её)
- Все сетевые источники — только HTTPS и доверенные хосты

## Сборка и тесты

```bash
npm install
npm test    # 35 модульных тестов (node --test)
npm start
npm run dist:user
```

## Сообщения об ошибках и предложения

Пожалуйста, используйте шаблоны Issues: [bug report](.github/ISSUE_TEMPLATE/bug_report.yml) и [feature request](.github/ISSUE_TEMPLATE/feature_request.yml). Для вопросов и поддержки — [контакты на сайте](https://habeicm.github.io/HABZAP/contacts.html) или Telegram [@hasimzq](https://t.me/hasimzq).
