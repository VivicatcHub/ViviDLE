#!/usr/bin/env bash
# Regenerates every per-universe icon from the source logos in brand/.
#   bash scripts/brand/build.sh
# brand/<universe>.png (art on flat black, or already transparent)
#   → public/brand/<universe>/…
# The fill colour is each universe's dark --background (src/universes.css), used
# where an icon can't be transparent (iOS home screen, Android maskable).
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

declare -A FILL=([naruto]="#0d0d1f" [onepiece]="#00111d" [towerofgod]="#0f090a" [pokemon]="#0f0a18" [genshin]="#0a0d1d" [demonslayer]="#160914" [jujutsukaisen]="#030e14" [bleach]="#0b0b09")

for universe in "${!FILL[@]}"; do
  # A universe with no logo yet keeps the plain mark (src/lib/brand.ts).
  if [[ ! -f "brand/$universe.png" ]]; then
    echo "brand/$universe.png missing: skipped"
    continue
  fi
  # A logo that already has transparency is used as is; flood-filling it
  # would flatten its glow onto black.
  if python3 -c 'import sys; from PIL import Image; im = Image.open(sys.argv[1]); sys.exit(0 if im.mode == "RGBA" and im.getchannel("A").getextrema()[0] < 255 else 1)' "brand/$universe.png"; then
    python3 -c 'import sys; from PIL import Image; im = Image.open(sys.argv[1]); im.crop(im.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()).save(sys.argv[2])' "brand/$universe.png" "$tmp/$universe.png"
  else
    python3 scripts/brand/cutout.py "brand/$universe.png" "$tmp/$universe.png"
  fi
  python3 scripts/brand/generate_icons.py --logo "$tmp/$universe.png" \
    --out "public/brand/$universe" --background "${FILL[$universe]}" --no-splash >/dev/null
  echo "public/brand/$universe ✓"
done
