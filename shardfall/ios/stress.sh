#!/bin/sh
# What a finger cannot do: the system takes the page away, nobody asks the network, duel after duel for minutes, an iPad opens the iPhone app.
#   sh ios/stress.sh <SHARDFALL.app of a Debug simulator build> <new folder> ["iPhone ..."] ["iPad ..."] [minutes]
HERE=$(cd "$(dirname "$0")" && pwd); APP=$1; OUT=$2; PHONE=${3:-iPhone 17}; PAD=${4:-iPad Pro 13-inch (M5)}; MIN=${5:-10}; BAD=0
mkdir -p "$OUT"; : > "$OUT/notes.txt"
B=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist")
say() { echo "NOTE $1" | tee -a "$OUT/notes.txt"; }
bad() { BAD=1; say "FAILED $1"; }
last() { grep '"state"' "$1" | tail -1 | tr -d '\r'; }
wait_for() { i=0; while [ $i -lt "$3" ] && ! last "$1" | grep -q "$2"; do sleep 3; i=$((i + 3)); done; last "$1" | grep -q "$2"; }
# the processes of this simulator that draw the page, speak to the network and show the app
run_of() { ps -axo pid=,rss=,command= | grep "$1" | grep -v grep | grep CoreSimulator; }

ID=$(sh "$HERE/simulator.sh" "$PHONE") || { bad "no simulator $PHONE"; exit 1; }
xcrun simctl install "$ID" "$APP"

# 1. the page is taken away in the middle of the lobby: the app has to load it again and find its progress
xcrun simctl launch --terminate-running-process --console-pty "$ID" "$B" -rehearse menu > "$OUT/crash.txt" 2>&1 &
wait_for "$OUT/crash.txt" '"state":"menu"' 120 || bad "no lobby before the crash"
KILL=$(run_of com.apple.WebKit.WebContent | awk '{print $1}')
say "page processes found: $(echo $KILL | wc -w | tr -d ' ')"
LINES=$(wc -l < "$OUT/crash.txt")
for p in $KILL; do kill -9 "$p"; done
since() { tail -n +$((LINES + 2)) "$OUT/crash.txt"; }
i=0; while [ $i -lt 90 ] && ! since | grep -q '"state":"menu"'; do sleep 3; i=$((i + 3)); done
NEW=$(run_of com.apple.WebKit.WebContent | awk '{print $1}')
if [ -n "$KILL" ] && [ -n "$NEW" ] && [ "$KILL" != "$NEW" ] && since | grep '"state":"menu"' | grep -q 'shardfall_save_v1'; then say "page killed ($KILL), new page ($NEW), lobby is back with the progress"; else bad "after the kill: old $KILL new $NEW $(last "$OUT/crash.txt" | cut -c1-300)"; fi

# 2. duel after duel, played by the machine; memory at the start and at the end; open connections meanwhile
xcrun simctl launch --terminate-running-process --console-pty "$ID" "$B" -rehearse whole > "$OUT/whole.txt" 2>&1 &
wait_for "$OUT/whole.txt" '"phase":"live"' 150 || bad "no duel"
t=0; : > "$OUT/net.txt"
while [ $t -lt $((MIN * 60)) ]; do
  echo "$t $(run_of com.apple.WebKit.WebContent | awk '{s += $2} END {print int(s / 1024)}') $(run_of com.apple.WebKit.GPU | awk '{s += $2} END {print int(s / 1024)}') $(run_of "SHARDFALL.app/SHARDFALL" | awk '{s += $2} END {print int(s / 1024)}') $(last "$OUT/whole.txt" | sed -E 's/.*"phase":"([a-zA-Z]*)","court":"([a-z]*)".*/\2-\1/')" >> "$OUT/memory.txt"
  P=$( { run_of com.apple.WebKit; run_of "SHARDFALL.app/SHARDFALL"; } | awk '{printf "%s%s", s, $1; s = ","}')
  [ -z "$P" ] || lsof -nP -i -a -p "$P" 2>/dev/null | grep -v '^COMMAND' >> "$OUT/net.txt"
  sleep 20; t=$((t + 20))
done
say "after $MIN minutes: $(last "$OUT/whole.txt" | cut -c1-420)"
last "$OUT/whole.txt" | grep -q '"errors":\[\]' || bad "errors in the long play"
say "duels finished: $(grep -oE '"played":[0-9]+' "$OUT/whole.txt" | tail -1)"
say "memory in MB (seconds page graphics app place): $(tr '\n' ';' < "$OUT/memory.txt")"
if [ -s "$OUT/net.txt" ]; then bad "connections: $(sort -u "$OUT/net.txt" | head -3 | tr '\n' ' ')"; else say "no network connection of the app or its page in $(wc -l < "$OUT/memory.txt" | tr -d ' ') looks"; fi
xcrun simctl shutdown "$ID"

# 3. Apple also opens iPhone apps on an iPad
if ID=$(sh "$HERE/simulator.sh" "$PAD"); then
  xcrun simctl install "$ID" "$APP" || bad "cannot be installed on $PAD"
  xcrun simctl launch --console-pty "$ID" "$B" -rehearse court > "$OUT/ipad.txt" 2>&1 &
  wait_for "$OUT/ipad.txt" '"phase":"live"' 180 || bad "no duel on $PAD"
  sleep 6; xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/ipad.jpg" > /dev/null 2>&1
  say "$PAD: $(last "$OUT/ipad.txt" | cut -c1-420)"
  xcrun simctl shutdown "$ID"
else say "no simulator $PAD here"; fi
exit $BAD
