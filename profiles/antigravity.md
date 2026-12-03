# Профиль клиента: Antigravity

Справочник для секции `## Агенты и модели` в `docs/agents/workflow.md`.

## Куда ставятся файлы

- Проектные скиллы: `.agents/skills/` (выше по приоритету, чем глобальные)
- Глобальные скиллы (Покок и др.): `~/.agents/skills`, подключены через `~/.gemini/config/skills.json`
- Правила проекта: `AGENTS.md` (в git) + локальный `GEMINI.md` (вне git, ссылается на `CLAUDE.local.md` и `docs/agents/workflow.md`)
- Личные правила общения (`rules/*.md`): можно подключить через локальный плагин в `~/.gemini/config/plugins/` или указать в `GEMINI.md`
- MCP (Context7 и др.): `~/.gemini/config/mcp_config.json`

## Роли и модели (Neon / Carbon)

Главная идея: автор и судья - разные модели (как `Opus` и `Fable` в Claude Code). Конкретное распределение задаётся в `docs/agents/workflow.md` и проверяется на эвалах скиллов (`skills/*/evals/`).

Рекомендуемая стартовая раскладка:
- `analyst`: Neon (High)
- `judge`: Carbon
- `triage`: Neon (или tier `pro` / `flash`)
- `test_judge`: модель сессии (read-only субагент)
- `reviewer`: Carbon (другая модель от автора тикета)

## Как запускаются субагенты и кросс-модельные проверки

В Antigravity `invoke_subagent` и `run_workflow` принимают только тиры (`inherit`, `pro`, `flash`, `flash_lite`), а не конкретное имя модели (`neon` / `carbon`). Поэтому:

- **Роль на модели сессии** (`test_judge`, лёгкие проверки): `invoke_subagent` (для судей без правок - `research` или `define_subagent` с `EnableWriteTools=False`).
- **Параллельный fan-out на одной модели** (2 аналитика, 2-3 судьи по диапазонам): параллельные `invoke_subagent` или `run_workflow` (Python `parallel(...)` + JSON `schema`).
- **Кросс-модельная проверка (`judge` ≠ `analyst`, `reviewer` ≠ автор)**:
  1. **Отдельная чистая сессия** с переключённой моделью в UI (естественно для `/spec-check`, `/ticket-check`, `/code-review`).
  2. **Режим `/swarm`** (если нужна кросс-модельность внутри одной сессии, например полный `/intake`): каждому воркеру при `add` явно задаётся `model` (`Neon` / `Carbon`), читателям/судьям - `workspace: "inherit"`.
  3. **Фоллбэк**: если пользователь не включил `/swarm` и не переключает сессию, сказать об этом прямо (не молчать) и запустить свежего субагента на модели сессии (`inherit`).
- **Повторное сообщение тому же субагенту** (починка JSON или битых цитат): `send_message` по `conversationId` субагента (в `run_workflow` - повторный вызов stateful-агента).
- **Artifact для `/solution-design`**: нативные Artifacts Antigravity с Mermaid-диаграммами.
