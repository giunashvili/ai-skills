#!/usr/bin/env bash
# Symlink every skill in ./skills into Claude Code and Codex skill folders.
# Usage: ./install.sh            install all skills
#        ./install.sh terse ...  install only the named skills
set -euo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
TARGETS=("$HOME/.claude/skills" "${CODEX_HOME:-$HOME/.codex}/skills")

if [ $# -gt 0 ]; then skills=("$@"); else
  skills=(); for d in "$REPO"/skills/*/; do skills+=("$(basename "$d")"); done
fi

for target in "${TARGETS[@]}"; do
  mkdir -p "$target"
  for s in "${skills[@]}"; do
    src="$REPO/skills/$s"
    dst="$target/$s"
    [ -f "$src/SKILL.md" ] || { echo "skip $s: no SKILL.md"; continue; }
    if [ -e "$dst" ] && [ ! -L "$dst" ]; then
      echo "skip $dst: real folder exists (move it away first)"; continue
    fi
    ln -sfn "$src" "$dst"
    echo "linked $dst"
  done
done
