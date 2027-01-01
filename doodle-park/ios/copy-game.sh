#!/bin/sh
# Build phase "Copy the game": puts the game into the folder `www` of the app. Nothing is fetched from a network.
# By hand, to look at the result in a browser: sh ios/copy-game.sh <new folder>
#
# A folder ios/family, which git ignores, makes the family's own version:
#   family/voice/*.mp3    the same file names as assets/voice; every one of them has to be there
#   family/name.txt       the name of the little painter, shown on the first page
set -e
HERE=$(cd "$(dirname "$0")" && pwd); GAME=$(cd "$HERE/.." && pwd)
OUT=${1:-${TARGET_BUILD_DIR:?Xcode runs this, or give a new folder}/$UNLOCALIZED_RESOURCES_FOLDER_PATH/www}
rm -rf "$OUT"; mkdir -p "$OUT"
cp -R "$GAME/css" "$GAME/js" "$GAME/assets" "$HERE/phone.js" "$OUT/"
sed 's#<script type="importmap">#<script src="saved.js"></script><script src="phone.js"></script>&#' "$GAME/index.html" > "$OUT/index.html"
grep -q 'src="phone.js"' "$OUT/index.html" || { echo "error: index.html has changed, phone.js was not put in"; exit 1; }
WHO="neutral voices"
if [ -d "$HERE/family/voice" ]; then
  for f in "$GAME"/assets/voice/*.mp3; do
    f=$(basename "$f"); [ -s "$HERE/family/voice/$f" ] || { echo "error: family/voice/$f is missing"; exit 1; }
    cp "$HERE/family/voice/$f" "$OUT/assets/voice/$f"
  done
  WHO="family voices"
fi
if [ -s "$HERE/family/name.txt" ]; then
  printf "export const ARTIST = '%s';\n" "$(head -1 "$HERE/family/name.txt" | tr -d "'\\\\\r\n")" > "$OUT/js/artist.js"
  WHO="$WHO, with a name"
fi
# A zip from the internet and a folder in iCloud leave marks on the files that stop the signature.
! command -v xattr > /dev/null || xattr -cr "$OUT" 2> /dev/null || true
# Test builds can be looked into and can play by themselves (Probe.swift).
[ "$CONFIGURATION" != Debug ] || cp "$HERE/probe.js" "$GAME/test/bot.js" "$OUT/"
echo "$(find "$OUT" -type f | wc -l | tr -d ' ') files, $WHO, in $OUT"
