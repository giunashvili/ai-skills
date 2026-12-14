#!/usr/bin/env bash
# Build dist/<skill>.zip for uploading to the Claude app (Settings → Skills).
# Usage: ./package.sh            all skills
#        ./package.sh terse ...  only the named skills
set -euo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$REPO/dist"
cd "$REPO/skills"

if [ $# -gt 0 ]; then skills=("$@"); else
  skills=(); for d in */; do skills+=("${d%/}"); done
fi

for s in "${skills[@]}"; do
  rm -f "$REPO/dist/$s.zip"
  zip -qr "$REPO/dist/$s.zip" "$s" -x "$s/README.md" "*/.DS_Store" "*/__pycache__/*"
  echo "built dist/$s.zip"
done
