#!/bin/sh
# Plays the app with real touches (DoodleParkUITests) in a simulator. Needs a Mac with Xcode; signs nothing.
#   sh ios/check.sh "iPhone 17 Pro Max" <new folder> [testA_FirstVisit testB_PauseHomeAndTurning ...]
# What was seen goes to <folder>/notes.txt, the pictures to <folder>/pictures. In Xcode the same tests run with Product > Test.
HERE=$(cd "$(dirname "$0")" && pwd); WANT=$1; OUT=$2; shift 2; mkdir -p "$OUT"; ONLY=""
for t in "$@"; do ONLY="$ONLY -only-testing:DoodleParkUITests/PlayTests/$t"; done
ID=$(sh "$HERE/simulator.sh" "$WANT") || { echo "::error::no simulator $WANT"; exit 1; }
echo "simulator $(xcrun simctl list devices | grep "$ID" | head -1 | sed 's/^ *//'), up at $(date +%T)"
TEST_RUNNER_KILLER=yes xcodebuild test -project "$HERE/DoodlePark.xcodeproj" -scheme DoodlePark -destination "platform=iOS Simulator,id=$ID" -derivedDataPath "${DERIVED:-$OUT/build}" -resultBundlePath "$OUT/tests.xcresult" \
  -collect-test-diagnostics never -test-timeouts-enabled YES -default-test-execution-time-allowance 1500 -maximum-test-execution-time-allowance 1500 $ONLY > "$OUT/log.txt" 2>&1 &
X=$!; T=0; LOOKS=0                                                     # a test that hangs has to say so instead of using up the Mac
while kill -0 $X 2>/dev/null; do
  sleep 5; T=$((T + 5))
  [ -f "$OUT/taken" ] || ! grep -q "^NOTE .*TAKE THE PAGE AWAY" "$OUT/log.txt" || { pkill -9 -f com.apple.WebKit.WebContent; date +%T > "$OUT/taken"; echo "the page's process was ended"; }   # testF
  if [ $((T % 30)) = 0 ]; then                                         # does it talk to anybody, and how much memory does it take?
    P=$(pgrep -f 'DoodlePark.app/DoodlePark|com.apple.WebKit' | tr '\n' ','); APP=$(pgrep -f 'DoodlePark.app/DoodlePark')
    [ -z "$APP" ] || { LOOKS=$((LOOKS + 1)); lsof -nP -i -a -p "${P%,}" 2>/dev/null | tail -n +2 >> "$OUT/net.txt"; ps -axo rss=,comm= | awk '/WebKit.WebContent/ { a += $1 } /WebKit.GPU/ { b += $1 } /DoodlePark.app\/DoodlePark$/ { c += $1 } END { printf "%d %d %d\n", a / 1024, b / 1024, c / 1024 }' >> "$OUT/memory.txt"; }
  fi
  [ $((T % 60)) != 0 ] || echo "$(date +%T) $(grep -E '^NOTE|Test Case|error:' "$OUT/log.txt" | tail -1 | cut -c1-260)"
  [ $T -lt "${LIMIT:-2400}" ] || { echo "error: stopped after $T seconds" >> "$OUT/log.txt"; kill $X; sleep 5; kill -9 $X 2>/dev/null; }
done
wait $X; CODE=$?
grep -E "^NOTE|Test Case .*(passed|failed)|error:|Executed" "$OUT/log.txt" | awk '!seen[$0]++' | cut -c1-1500 > "$OUT/notes.txt"
touch "$OUT/net.txt" "$OUT/memory.txt"
echo "NOTE network: $LOOKS looks, $(sort -u "$OUT/net.txt" | wc -l | tr -d ' ') connections $(sort -u "$OUT/net.txt" | head -5 | cut -c1-160 | tr '\n' ';')" >> "$OUT/notes.txt"
echo "NOTE memory in MB, page graphics app, every half minute: $(tr '\n' ',' < "$OUT/memory.txt")" >> "$OUT/notes.txt"
[ $CODE = 0 ] || tail -40 "$OUT/log.txt" | cut -c1-500 >> "$OUT/notes.txt"
xcrun xcresulttool export attachments --path "$OUT/tests.xcresult" --output-path "$OUT/pictures" > /dev/null 2>&1
rm -f "$OUT"/pictures/*.mp4 "$OUT"/pictures/*.mov          # films of the whole test, hundreds of megabytes; they stay in tests.xcresult
cat "$OUT/notes.txt"
xcrun simctl shutdown "$ID" 2>/dev/null
exit $CODE
