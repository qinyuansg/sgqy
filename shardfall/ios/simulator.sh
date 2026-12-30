#!/bin/sh
# Prints the id of an iPhone or iPad simulator of that name and starts it: sh ios/simulator.sh "iPhone 17 Pro Max". Makes one if there is none.
WANT=$1
find_it() { xcrun simctl list devices available | grep -F "    $WANT (" | tail -1 | grep -oE '[0-9A-F]{8}-[0-9A-F-]{27}'; }
ID=$(find_it)
[ -n "$ID" ] || ID=$(xcrun simctl create "$WANT" "$WANT" 2>/dev/null)
[ -n "$ID" ] || exit 1
xcrun simctl boot "$ID" 2>/dev/null
xcrun simctl bootstatus "$ID" -b > /dev/null 2>&1 &
B=$!; T=0
while kill -0 $B 2>/dev/null; do sleep 5; T=$((T + 5)); [ $T -lt 720 ] || { echo "the simulator is not ready after $T seconds, going on" >&2; kill $B; sleep 1; }; done
echo "$ID"
