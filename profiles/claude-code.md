# Профиль клиента: Claude Code

Справочник для секции `## Агенты и модели` в `docs/agents/workflow.md`.

## Куда ставятся файлы

- Проектные скиллы: `.claude/skills/`
- Глобальные скиллы (Покок, `setup-workflow`): `~/.claude/skills/`
- Правила проекта: `CLAUDE.md` (в git) + `CLAUDE.local.md` (вне git)
- Личные правила общения (`rules/*.md`): `~/.claude/rules/`

## Роли и модели

- `analyst`: `opus`
- `judge`: `fable`
- `triage`: `opus`
- `test_judge`: модель сессии
- `reviewer`: `opus` (`effort: high`)

## Как запускаются субагенты

- Свежий субагент: `Agent` tool (`general-purpose`), модель из таблицы ролей.
- Повторное сообщение тому же субагенту (починка JSON или битых цитат): `SendMessage`.
- Если указанная модель недоступна (ошибка запуска) - сказать пользователю и запустить без override, не молчать.
- Чистый контекст: новая сессия или `/clear`.
