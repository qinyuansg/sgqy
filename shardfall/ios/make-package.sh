#!/bin/sh
# Puts the iOS project into a folder that stands on its own: open <folder>/ios/SHARDFALL.xcodeproj in Xcode and build. Changes nothing here.
#   sh ios/make-package.sh <new folder>
set -e
HERE=$(cd "$(dirname "$0")" && pwd); GAME=$(dirname "$HERE"); OUT=$1
[ -n "$OUT" ] && [ ! -e "$OUT" ] || { echo "name a folder that does not exist yet"; exit 1; }
mkdir -p "$OUT/tools" "$OUT/preview" "$OUT/docs"
cp -R "$HERE" "$OUT/ios"; rm -rf "$OUT"/ios/SHARDFALL.xcodeproj/project.xcworkspace "$OUT"/ios/SHARDFALL.xcodeproj/xcuserdata
cp -R "$GAME/minigame" "$OUT/minigame"
cp "$GAME/preview/game.bundle.js" "$GAME/preview/wx-shim.js" "$GAME/preview/index.html" "$OUT/preview/"
cp "$GAME/tools/build-preview.js" "$GAME/tools/build-manifest.js" "$OUT/tools/"
cp -R "$GAME/tools/tests" "$OUT/tools/tests"
cp "$GAME/package.json" "$OUT/"
cp -R "$GAME/docs/LICENCES.md" "$GAME/docs/licences" "$GAME/docs/appstore-publish-sop.md" "$GAME/docs/iphone-playtest.md" "$GAME/docs/rights.md" "$GAME/docs/ios-test-report.md" "$OUT/docs/"
mkdir -p "$OUT/docs/assets"; cp -R "$GAME/docs/assets/appstore" "$OUT/docs/assets/"
cp "$HERE/BUILD.md" "$OUT/BUILD.md"
sum() { (shasum -a 256 "$1" 2>/dev/null || sha256sum "$1") | cut -c1-64; }
get() { sed -n "s/.*$1 = \(.*\);/\1/p" "$HERE/SHARDFALL.xcodeproj/project.pbxproj" | head -1; }
{
  echo "SHARDFALL for iPhone, version $(get MARKETING_VERSION) ($(get CURRENT_PROJECT_VERSION)), edition $(sed -n 's/.*EDITION = \([0-9]*\).*/\1/p' "$GAME/minigame/js/diary.js") of the game"
  echo "commit   $(git -C "$HERE" rev-parse HEAD 2>/dev/null || echo unknown)$(git -C "$HERE" diff --quiet HEAD -- "$GAME" 2>/dev/null || echo ' with changes')"
  echo "game     $(sum "$GAME/preview/game.bundle.js")  preview/game.bundle.js"
  echo "files    $(find "$OUT" -type f | wc -l | tr -d ' ')"
} > "$OUT/VERSION.txt"
cat "$OUT/VERSION.txt"
