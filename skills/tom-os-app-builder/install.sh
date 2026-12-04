#!/usr/bin/env bash
set -euo pipefail
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

for DEST in "$HOME/.gemini/config/skills/tom-os-app-builder" "$HOME/.claude/skills/tom-os-app-builder" "$HOME/.codex/skills/tom-os-app-builder"; do
  mkdir -p "$(dirname "$DEST")"
  rm -rf "$DEST"
  cp -R "$SRC_DIR" "$DEST"
  echo "Installed tom-os-app-builder skill -> $DEST"
done
