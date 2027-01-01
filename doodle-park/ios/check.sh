#!/bin/sh
# Plays the app with real touches (DoodleParkUITests) in a simulator. Needs a Mac with Xcode; signs nothing.
#   sh ios/check.sh "iPhone 17 Pro Max" <new folder> [testA_FirstVisit testB_PauseHomeAndTurning ...]
# What was seen goes to <folder>/notes.txt, the pictures to <folder>/pictures. In Xcode the same tests run with Product > Test.
HERE=$(cd "$(dirname "$0")" && pwd); WANT=$1; OUT=$2; shift 2; mkdir -p "$OUT"; ONLY=""
for t in "$@"; do ONLY="$ONLY -only-testing:DoodleParkUITests/PlayTests/$t"; done
ID=$(sh "$HERE/simulator.sh" "$WANT") || { echo "::error::no simulator $WANT"; exit 1; }
echo "simulator $(xcrun simctl list devices | grep "$ID" | head -1 | sed 's/^ *//'), up at $(date +%T)"
xcodebuild test -project "$HERE/DoodlePark.xcodeproj" -scheme DoodlePark -destination "platform=iOS Simulator,id=$ID" -derivedDataPath "${DERIVED:-$OUT/build}" -resultBundlePath "$OUT/tests.xcresult" \
  -test-timeouts-enabled YES -default-test-execution-time-allowance 1200 -maximum-test-execution-time-allowance 1200 $ONLY > "$OUT/log.txt" 2>&1 &
X=$!; T=0                                                              # a test that hangs has to say so instead of using up the Mac
while kill -0 $X 2>/dev/null; do
  sleep 5; T=$((T + 5))
  [ $((T % 60)) != 0 ] || echo "$(date +%T) $(grep -E '^NOTE|Test Case|error:' "$OUT/log.txt" | tail -1 | cut -c1-260)"
  [ $T -lt "${LIMIT:-1500}" ] || { echo "error: stopped after $T seconds" >> "$OUT/log.txt"; kill $X; sleep 5; kill -9 $X 2>/dev/null; }
done
wait $X; CODE=$?
grep -E "^NOTE|Test Case .*(passed|failed)|error:|Executed" "$OUT/log.txt" | awk '!seen[$0]++' | cut -c1-1500 > "$OUT/notes.txt"
[ $CODE = 0 ] || tail -40 "$OUT/log.txt" | cut -c1-500 >> "$OUT/notes.txt"
xcrun xcresulttool export attachments --path "$OUT/tests.xcresult" --output-path "$OUT/pictures" > /dev/null 2>&1
rm -f "$OUT"/pictures/*.mp4 "$OUT"/pictures/*.mov          # films of the whole test, hundreds of megabytes; they stay in tests.xcresult
cat "$OUT/notes.txt"
xcrun simctl shutdown "$ID" 2>/dev/null
exit $CODE
