#!/usr/bin/env bash
# Restore binary PNG assets from their base64 text form (assets-b64/).
# The GitHub snapshot-push tool only carries UTF-8 text, so every binary file in
# this repo is stored as base64 under assets-b64/ and decoded here before
# the Android build (aapt2 needs the real PNGs in android/app/src/main/res/).
# Verifies each decoded file against assets-b64/MANIFEST.txt (sha256).
set -euo pipefail
cd "$(dirname "$0")/.."
count=0
while IFS= read -r -d '' b64; do
  rel="${b64#assets-b64/}"
  target="${rel%.b64}"
  mkdir -p "$(dirname "$target")"
  base64 -d "$b64" > "$target"
  count=$((count+1))
done < <(find assets-b64 -name '*.b64' -print0)
echo "decoded $count binary assets"
if [ -f assets-b64/MANIFEST.txt ]; then
  (cd . && sha256sum -c assets-b64/MANIFEST.txt)
fi
