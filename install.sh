#!/bin/sh
# Ставит agent-workflow.
#   ./install.sh --agent antigravity|codex|claude                 - глобально /setup-workflow с архивом остальных скиллов
#   ./install.sh --agent antigravity|codex|claude <путь к проекту> - сразу все скиллы в проект
#   --agent (обязательный): antigravity (алиас: gemini), codex, claude
#   --rules: плюс личные правила общения из rules/*.md
# Повторный запуск обновляет до версии из репозитория.
set -e
here=$(cd "$(dirname "$0")" && pwd)
rules=0
agent=""
project=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help)
      echo "Использование: ./install.sh --agent antigravity|codex|claude [--rules] [<путь к проекту>]"
      echo "Алиас для antigravity: gemini"
      exit 0
      ;;
    --rules) rules=1 ;;
    --agent)
      if [ $# -lt 2 ]; then
        echo "После --agent укажи клиента: antigravity (или gemini), codex, claude" >&2
        exit 1
      fi
      shift
      agent="$1"
      ;;
    --agent=*) agent="${1#--agent=}" ;;
    *) project="$(cd "$1" && pwd)" ;;
  esac
  shift
done

if [ -z "$agent" ]; then
  echo "Флаг --agent обязателен: antigravity (или gemini), codex, claude" >&2
  echo "Пример: ./install.sh --agent antigravity --rules" >&2
  exit 1
fi

case "$agent" in
  claude|claude-code)
    agent="claude"
    rel_dir=".claude/skills"
    global_dir="$HOME/.claude/skills"
    ;;
  antigravity|gemini)
    agent="antigravity"
    rel_dir=".agents/skills"
    global_dir="$HOME/.agents/skills"
    ;;
  codex)
    rel_dir=".agents/skills"
    global_dir="$HOME/.agents/skills"
    ;;
  *)
    echo "Неизвестный клиент: $agent (поддерживаются: antigravity, gemini, codex, claude)" >&2
    exit 1
    ;;
esac

if [ -n "$project" ]; then
  target="$project/$rel_dir"
  mkdir -p "$target"
  for s in "$here"/skills/*/; do
    name=$(basename "$s")
    [ "$name" = "setup-workflow" ] && continue
    rm -rf "$target/$name"
    cp -R "$s" "$target/$name"
    # кейсы эвалов с внутренними ТЗ остаются только в клоне
    rm -rf "$target/$name/evals/cases"/0* "$target/$name/evals/runs" "$target/$name/evals/LOG.md"
    echo "скилл $name → $target/$name"
  done
  echo "$(cat "$here/VERSION") ($(cd "$here" && git rev-parse --short HEAD 2>/dev/null))" > "$target/.agent-workflow-version"
else
  dst="$global_dir/setup-workflow"
  mkdir -p "$global_dir"
  rm -rf "$dst"
  cp -R "$here/skills/setup-workflow" "$dst"
  # tar, а не папки: SKILL.md внутри архива клиент не подхватит как отдельные скиллы
  (cd "$here/skills" && ls -d */ | sed 's#/##' | grep -v '^setup-workflow$' | xargs tar -czf "$dst/bundle.tar.gz" --exclude='*/evals/cases/0*' --exclude='*/evals/runs' --exclude='*/evals/LOG.md')
  echo "$(cat "$here/VERSION") ($(cd "$here" && git rev-parse --short HEAD 2>/dev/null))" > "$dst/bundle.version"
  echo "скилл setup-workflow → $dst"
  echo "в архиве: $(tar -tzf "$dst/bundle.tar.gz" | grep '/SKILL.md$' | sed 's#/SKILL.md##' | tr '\n' ' ')"
fi

if [ "$agent" = "antigravity" ]; then
  mkdir -p "$HOME/.gemini/config"
  if [ ! -e "$HOME/.gemini/config/skills.json" ]; then
    printf '{\n  "entries": [\n    { "path": "%s/.agents/skills" }\n  ]\n}\n' "$HOME" > "$HOME/.gemini/config/skills.json"
    echo "подключил ~/.agents/skills → ~/.gemini/config/skills.json"
  fi
fi

if [ $rules = 1 ]; then
  case "$agent" in
    antigravity)
      pdir="$HOME/.gemini/config/plugins/agent-workflow-rules"
      mkdir -p "$pdir/rules"
      printf '{\n  "name": "agent-workflow-rules"\n}\n' > "$pdir/plugin.json"
      {
        echo "# Личные правила общения и работы (agent-workflow)"
        echo
        for r in "$here"/rules/*.md; do
          cat "$r"
          echo
        done
      } > "$pdir/rules/AGENTS.md"
      echo "правила → $pdir/rules/AGENTS.md"
      ;;
    codex)
      mkdir -p "$HOME/.codex"
      dst="$HOME/.codex/AGENTS.md"
      if [ -s "$dst" ] && ! head -n 1 "$dst" | grep -qx "# Личные правила общения и работы (agent-workflow)"; then
        echo "правило уже есть и не наше, не трогаю: $dst" >&2
      else
        {
          echo "# Личные правила общения и работы (agent-workflow)"
          echo
          for r in "$here"/rules/*.md; do
            cat "$r"
            echo
          done
        } > "$dst"
        echo "правила → $dst"
      fi
      ;;
    claude)
      mkdir -p "$HOME/.claude/rules"
      for r in "$here"/rules/*.md; do
        dst="$HOME/.claude/rules/$(basename "$r")"
        if [ -e "$dst" ]; then echo "правило уже есть, не трогаю: $dst"; else cp "$r" "$dst"; echo "правило → $dst"; fi
      done
      ;;
  esac
fi

missing=""
for s in to-spec to-tickets tdd code-review codebase-design to-questionnaire wait-what grill-with-docs; do
  [ -d "$global_dir/$s" ] || missing="$missing $s"
done
if [ -n "$missing" ]; then
  echo
  echo "Не хватает скиллов Покока в $global_dir:$missing"
  for s in $missing; do echo "  npx -y skills add mattpocock/skills -g -y -s $s"; done
fi

echo
echo "Дальше: в корне проекта открой клиент ($agent) и запусти /setup-workflow"
