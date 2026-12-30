#!/bin/sh
# Lets a test build play by itself in an iPhone simulator and takes a picture of every place. Needs a Mac with Xcode.
# sh ios/rehearse.sh <SHARDFALL.app of a Debug simulator build> <folder for pictures> [name of the iPhone]
# It fails when a place is not reached, when the page reports an error, or when a picture in the graphics memory differs from its file.
# PLACES="court hollow" chooses other places, see ios/rehearsal.js.
APP=$1; OUT=$2; WANT=${3:-Pro Max}; BAD=0
mkdir -p "$OUT"
ID=$(xcrun simctl list devices available | grep "iPhone" | grep "$WANT" | tail -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$ID" ] || ID=$(xcrun simctl list devices available | grep "iPhone" | tail -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$ID" ] || { echo "::error::no iPhone simulator"; exit 1; }
say() { echo "$1"; [ -z "$GITHUB_ACTIONS" ] || echo "::notice title=$2::$1"; }
say "$(xcrun simctl list devices | grep "$ID" | head -1)" Simulator
xcrun simctl boot "$ID" 2>/dev/null
xcrun simctl bootstatus "$ID" -b >/dev/null
xcrun simctl install "$ID" "$APP" || exit 1
B=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
for place in ${PLACES:-menu lost early court foundry hollow sunken run storm eclipse}; do
  LOG=$OUT/$place.txt
  xcrun simctl launch --terminate-running-process --console-pty "$ID" "$B" -rehearse $place > "$LOG" 2>&1 &
  i=0; while [ $i -lt 90 ] && ! grep -q '"pictures":{' "$LOG"; do sleep 3; i=$((i + 1)); done
  xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/$place.jpg" >/dev/null 2>&1
  LINE=$(grep '"state"' "$LOG" | tail -1 | tr -d '\r')
  say "$place: $LINE" "$place"
  STATE=match; case $place in menu|lost|early) STATE=menu;; esac
  case $place in lost|early) echo "$LINE" | grep -q '"lost":[1-9]' || { say "$place: the graphics memory was not taken away" "$place"; BAD=1; };; esac
  echo "$LINE" | grep "\"state\":\"$STATE\"" | grep '"errors":\[\]' | grep -q '"wrong":\[\]' || { say "$place: NOT AS IT SHOULD BE" "$place"; BAD=1; }
done
xcrun simctl terminate "$ID" "$B" 2>/dev/null
xcrun simctl launch --console-pty "$ID" "$B" -rehearse menu > "$OUT/again.txt" 2>&1 & sleep 25
grep SHARDFALL "$OUT/again.txt" | tail -1 | grep -q 'shardfall_save_v1' && say "progress is back after a restart" Progress || { say "progress was lost" Progress; BAD=1; }
xcrun simctl shutdown "$ID"
exit $BAD
