#!/bin/sh
# Build phase "Copy the game": puts the game and the pages of the app into the folder `www` of the app bundle.
# By hand, to look at the result in a browser: sh ios/copy-game.sh <new folder>
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${1:-$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/www}
GAME=$HERE/../minigame
rm -rf "$OUT"
mkdir -p "$OUT"
cp "$HERE/../preview/game.bundle.js" "$HERE/../preview/wx-shim.js" "$HERE/SHARDFALL/web/"* "$OUT/"
(cd "$GAME" && find art sub -type f ! -name '*.js' ! -name '.*') | while IFS= read -r f; do
  mkdir -p "$OUT/$(dirname "$f")"
  cp "$GAME/$f" "$OUT/$f"
done
[ "$CONFIGURATION" = Release ] || cp "$HERE/rehearsal.js" "$HERE/probe.js" "$HERE/pictures.js" "$OUT/"      # test builds can play by themselves and be tested
echo "$(find "$OUT" -type f | wc -l | tr -d ' ') files in $OUT"
