#!/bin/sh
# Pictures for the App Store out of the running app, in the size of the largest iPhone (2868 x 1320).
#   sh ios/pictures.sh <SHARDFALL.app of a Debug simulator build> <new folder> zh|en ["iPhone 17 Pro Max"]
HERE=$(cd "$(dirname "$0")" && pwd); APP=$1; OUT=$2; LG=$3; PHONE=${4:-iPhone 17 Pro Max}; BAD=0
mkdir -p "$OUT"; : > "$OUT/notes.txt"
B=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
SAVE='{"name":"Courier2046","settings":{"quality":2,"lang":"'$LG'","music":0,"sfx":0},"lvl":6,"xp":210,"shards":1480,"cores":3,"capsules":2,"rating":465,"peak":465,"matches":14,"wins":9,"kills":61,"deaths":33,"streak":2,"bestStreak":4,"tutorial":2,"owned":{"pulsar":1,"sidekick":1,"shiv":1,"frag":1,"hornet":1,"breaker":1,"medi":1,"farsight":1},"finishes":{"stock":1,"ember":1,"tide":1,"rust":1,"nebula":1},"story":{"done":3,"seen":1},"season":{"xp":3100,"claimed":5}}'
ID=$(sh "$HERE/simulator.sh" "$PHONE") || { echo "::error::no simulator $PHONE"; exit 1; }
xcrun simctl install "$ID" "$APP"
n=0
for pair in sunken:sunken-bell fold:choose-a-fold eclipse:eclipse foundry:saffron-works hollow:moonfall-orchard sand:sandstorm loadout:armoury lobby:lobby; do
  n=$((n + 1)); scene=${pair%%:*}; LOG=$OUT/$scene.txt; HOME_OF=$(xcrun simctl get_app_container "$ID" "$B" data)
  rm -f "$HOME_OF/Documents/picture.jpg"
  xcrun simctl launch --terminate-running-process --console-pty "$ID" "$B" -picture "$scene" -save "$SAVE" > "$LOG" 2>&1 &
  i=0; while [ $i -lt 60 ] && ! grep -q "PICTURE" "$LOG"; do sleep 3; i=$((i + 1)); done
  LINE=$(grep PICTURE "$LOG" | tail -1 | tr -d '\r'); echo "NOTE $LG $n $scene: $LINE" | tee -a "$OUT/notes.txt"
  cp "$HOME_OF/Documents/picture.jpg" "$OUT/$n-${pair#*:}.jpg" 2>/dev/null && echo "$LINE" | grep -qv FAILED || BAD=1
  [ $n != 1 ] || xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/screen-as-the-simulator-shows-it.jpg" > /dev/null 2>&1
done
xcrun simctl shutdown "$ID"
exit $BAD
