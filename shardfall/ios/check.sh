#!/bin/sh
# Plays the app with real touches (SHARDFALLUITests) in a simulator. Needs a Mac with Xcode; signs nothing.
#   sh ios/check.sh "iPhone 17 Pro Max" <new folder>          a simulator of that name is made if there is none
# What was seen goes to <folder>/notes.txt, the pictures to <folder>/pictures. In Xcode the same tests run with Product > Test.
HERE=$(cd "$(dirname "$0")" && pwd); WANT=$1; OUT=$2; mkdir -p "$OUT"
ID=$(sh "$HERE/simulator.sh" "$WANT") || { echo "::error::no simulator $WANT"; exit 1; }
xcodebuild test -project "$HERE/SHARDFALL.xcodeproj" -scheme SHARDFALL -destination "platform=iOS Simulator,id=$ID" -derivedDataPath "${DERIVED:-$OUT/build}" -resultBundlePath "$OUT/tests.xcresult" -test-timeouts-enabled YES -default-test-execution-time-allowance 900 -maximum-test-execution-time-allowance 900 > "$OUT/log.txt" 2>&1
CODE=$?
grep -E "^NOTE|Test Case .*(passed|failed)|error:|Executed" "$OUT/log.txt" | awk '!seen[$0]++' | cut -c1-900 > "$OUT/notes.txt"
[ $CODE = 0 ] || tail -40 "$OUT/log.txt" | cut -c1-500 >> "$OUT/notes.txt"
xcrun xcresulttool export attachments --path "$OUT/tests.xcresult" --output-path "$OUT/pictures" > /dev/null 2>&1
rm -f "$OUT"/pictures/*.mp4 "$OUT"/pictures/*.mov          # films of the whole test, hundreds of megabytes; they stay in tests.xcresult
cat "$OUT/notes.txt"
xcrun simctl shutdown "$ID" 2>/dev/null
exit $CODE
