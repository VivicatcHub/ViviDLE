#!/usr/bin/env bash
# Regenerates every per-universe icon from the source logos in brand/.
#   bash scripts/brand/build.sh
# brand/<universe>.png (art on flat black) → public/brand/<universe>/…
# The fill colour is each universe's dark --background (src/universes.css), used
# where an icon can't be transparent (iOS home screen, Android maskable).
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

declare -A FILL=([naruto]="#0d0d1f" [onepiece]="#00111d")

for universe in "${!FILL[@]}"; do
  python3 scripts/brand/cutout.py "brand/$universe.png" "$tmp/$universe.png"
  python3 scripts/brand/generate_icons.py --logo "$tmp/$universe.png" \
    --out "public/brand/$universe" --background "${FILL[$universe]}" --no-splash >/dev/null
  echo "public/brand/$universe ✓"
done
