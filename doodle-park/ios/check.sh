#!/bin/sh
# Plays the app with real touches (DoodleParkUITests) in a simulator. Needs a Mac with Xcode; signs nothing.
#   sh ios/check.sh "iPhone 17 Pro Max" <new folder> [testA_FirstVisit testB_PauseHomeAndTurning ...]
# What was seen goes to <folder>/notes.txt, the pictures to <folder>/pictures. In Xcode the same tests run with Product > Test.
END=$(($(date +%s) + ${LIMIT:-3000})); HERE=$(cd "$(dirname "$0")" && pwd); WANT=$1; OUT=$2; shift 2; mkdir -p "$OUT"; ONLY=""
for t in "$@"; do ONLY="$ONLY -only-testing:DoodleParkUITests/PlayTests/$t"; done
ID=$(sh "$HERE/simulator.sh" "$WANT") || { echo "::error::no simulator $WANT"; exit 1; }
echo "simulator $(xcrun simctl list devices | grep "$ID" | head -1 | sed 's/^ *//'), up at $(date +%T)"
touch "$OUT/begin"
[ -n "$DERIVED" ] || { DERIVED="$OUT/build"; xcodebuild build-for-testing -project "$HERE/DoodlePark.xcodeproj" -scheme DoodlePark -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath "$DERIVED" > "$OUT/build.txt" 2>&1 || { grep "error:" "$OUT/build.txt" | sort -u | head; exit 1; }; }
NEEDED='SpringBoard|backboardd|runningboardd|WebKit|DoodlePark|testmanagerd|mediaserverd|audiomxd|cfprefsd|/lsd|installd|containermanagerd|trustd|notifyd|distnoted|/logd|TextInput|eyboard|kbd|ccessib|launchd'
give_way() { P=$(ps -axo pid=,nice=,command= | awk -v n="$NEEDED" '/RuntimeRoot\// && $2 < 20 && $0 !~ n { print $1 }'); [ -z "$P" ] || renice 20 -p $P > /dev/null 2>&1; }      # search index, photos, widgets ... of the simulator: the game comes first
look() {                                                                # how much of the Mac is idle; who is busy goes to a file
  ps -axo pcpu=,comm= -r | head -14 | awk '{ c = $1; $1 = ""; s = /RuntimeRoot/ ? "sim:" : ""; sub(/^.*\//, ""); sub(/^ */, ""); print c, s $0 }' >> "$OUT/busy.txt"; top -l 2 -n 0 -s "$1" | awk '/^CPU usage/ { i = $7 } END { print int(i) }'
}
busy() { awk -v n="$1" '{ c = $1; $1 = ""; s[$0] += c } END { for (p in s) printf "%d%s\n", s[p] / n, p }' "$OUT/busy.txt" 2>/dev/null | sort -rn | head -"$2" | tr '\n' ','; : > "$OUT/busy.txt"; }
if [ -n "$CI" ]; then                                                   # a Mac of GitHub has three processors, and collecting logs and waiting for push messages takes one of them; your own Mac is left alone
  sudo launchctl unload -w /System/Library/LaunchDaemons/com.apple.diagnosticd.plist > "$OUT/off.txt" 2>&1
  for d in diagnosticd apsd; do for D in system "user/$(id -u)"; do for c in disable bootout; do xcrun simctl spawn "$ID" launchctl $c "$D/com.apple.$d"; done; done; done >> "$OUT/off.txt" 2>&1
  sudo killall -9 diagnosticd 2>/dev/null; pkill -9 -f 'RuntimeRoot/.*/apsd'; sleep 5
  echo "switched off: log collectors and push messages; still running: $(pgrep -fl 'diagnosticd|/apsd' | sed 's#/.*/RuntimeRoot/#sim:#' | cut -c1-90 | tr '\n' ',') answers: $(sort "$OUT/off.txt" | uniq -c | cut -c1-170 | tr '\n' ',')"
fi
T=$(date +%s); CALM=0; IDLE=""; N=0                                     # a new simulator keeps the Mac busy for minutes: wait until a third of it has nothing to do, twice in a row
while [ $CALM -lt 2 ] && [ $(($(date +%s) - T)) -lt "${PATIENCE:-240}" ]; do give_way; I=$(look 8); N=$((N + 1)); IDLE="$IDLE $I"; [ "${I:-0}" -ge 33 ] && CALM=$((CALM + 1)) || CALM=0; done
echo "waited $(($(date +%s) - T)) s for the Mac to calm down after the start of the simulator, load $(sysctl -n vm.loadavg | cut -d' ' -f2), idle in percent:$IDLE"
echo "busy until then, in percent of one processor: $(busy $N 16)"
take_away() {                                                           # only from simulators: a browser on this Mac keeps what it has
  P=$(pgrep -f "CoreSimulator.*com.apple.WebKit.$1"); [ -n "$P" ] || [ -z "$CI" ] || P=$(pgrep -f "com.apple.WebKit.$1")
  [ -n "$P" ] || { echo "no process $1 to take away"; return; }
  echo "$(date +%T) taken away: $(ps -o comm= -p "$(echo $P | tr ' ' ',')" | sort -u | sed 's#.*/\(CoreSimulator\)#\1#' | cut -c1-200 | tr '\n' ' ')"; kill -9 $P
}
TEST_RUNNER_KILLER=yes xcodebuild test-without-building -parallel-testing-enabled NO -project "$HERE/DoodlePark.xcodeproj" -scheme DoodlePark -destination "platform=iOS Simulator,id=$ID" -derivedDataPath "$DERIVED" -resultBundlePath "$OUT/tests.xcresult" \
  -collect-test-diagnostics never -test-timeouts-enabled YES -default-test-execution-time-allowance 1500 -maximum-test-execution-time-allowance 1500 $ONLY > "$OUT/log.txt" 2>&1 &
X=$!; T=0; LOOKS=0; STUCK=0                                                     # a test that hangs has to say so instead of using up the Mac
( TAKEN=0; while kill -0 $X 2>/dev/null; do sleep 1; N=$(grep -c "^NOTE .*TAKE THE [PG]" "$OUT/log.txt"); [ "$N" -gt $TAKEN ] || continue; TAKEN=$N      # testF and testG wait for this, so it does not wait for anything below
  case "$(grep "^NOTE .*TAKE THE [PG]" "$OUT/log.txt" | tail -1)" in *"THE PAGE"*) take_away WebContent ;; *) take_away GPU ;; esac; done ) &
while kill -0 $X 2>/dev/null; do
  sleep 5; T=$((T + 5))
  OLD=$(tail -1 "$OUT/log.txt" | sed -nE 's/.*Terminate com\.huahuaxingla\.doodlepark:([0-9]+)$/\1/p')      # between two tests the app is closed; a busy Mac sometimes does not manage it
  if [ -n "$OLD" ]; then STUCK=$((STUCK + 1)); [ $STUCK != 5 ] || { kill -9 "$OLD" 2>/dev/null; echo "the app did not close within 20 seconds and was ended"; }; else STUCK=0; fi
  if [ $((T % 30)) = 0 ]; then                                         # does it talk to anybody, and how much memory does it take?
    APP=$(pgrep -f 'DoodlePark.app/DoodlePark'); P=$(pgrep -f 'DoodlePark.app/DoodlePark|com.apple.WebKit' | tr '\n' ',')      # the app first: with an empty list lsof would show every program of this Mac
    [ -z "$APP" ] || [ -z "$P" ] || { LOOKS=$((LOOKS + 1)); lsof -nP -i -a -p "${P%,}" 2>/dev/null | tail -n +2 >> "$OUT/net.txt"; ps -axo rss=,comm= | awk '/WebKit.WebContent/ { a += $1 } /WebKit.GPU/ { b += $1 } /DoodlePark.app\/DoodlePark$/ { c += $1 } END { printf "%d %d %d\n", a / 1024, b / 1024, c / 1024 }' >> "$OUT/memory.txt"; }
  fi
  [ $((T % 60)) != 0 ] || { give_way; I=$(look 2); echo "$(date +%T) load $(sysctl -n vm.loadavg | cut -d' ' -f2), idle $I%, memory free $(memory_pressure 2>/dev/null | tail -1 | grep -oE '[0-9]+%'), busy: $(busy 1 6) $(grep -E '^NOTE|Test Case|error:' "$OUT/log.txt" | tail -1 | cut -c1-260)"; }
  [ $(date +%s) -lt $END ] || { echo "error: stopped, ${LIMIT:-3000} seconds after the beginning" >> "$OUT/log.txt"; kill $X; sleep 5; kill -9 $X 2>/dev/null; }
done
wait $X; CODE=$?
grep -E "^NOTE|Test Case .*(passed|failed)|error:|Executed" "$OUT/log.txt" | awk '!seen[$0]++' | cut -c1-1500 > "$OUT/notes.txt"
touch "$OUT/net.txt" "$OUT/memory.txt"
echo "NOTE network: $LOOKS looks, $(sort -u "$OUT/net.txt" | wc -l | tr -d ' ') connections $(sort -u "$OUT/net.txt" | head -5 | cut -c1-160 | tr '\n' ';')" >> "$OUT/notes.txt"
echo "NOTE memory in MB, page graphics app, every half minute: $(tr '\n' ',' < "$OUT/memory.txt")" >> "$OUT/notes.txt"
find ~/Library/Logs/DiagnosticReports -name '*.ips' -newer "$OUT/begin" 2>/dev/null | head -6 | python3 "$HERE/crash.py" >> "$OUT/notes.txt"
[ $CODE = 0 ] || {
  tail -40 "$OUT/log.txt" | cut -c1-500; echo "NOTE WebKit says about its processes:"      # ended, crashed, graphics gone
  perl -e 'alarm 90; exec @ARGV' xcrun simctl spawn "$ID" log show --last 30m --style compact --predicate 'subsystem == "com.apple.WebKit" AND (eventMessage CONTAINS "xited" OR eventMessage CONTAINS "erminat" OR eventMessage CONTAINS "rash" OR eventMessage CONTAINS "nresponsive" OR eventMessage CONTAINS "ontext lost" OR eventMessage CONTAINS "ost context")' 2>/dev/null | grep -v "^Filtering\|^Timestamp" | cut -c1-330 | head -40
} >> "$OUT/notes.txt"
xcrun xcresulttool export attachments --path "$OUT/tests.xcresult" --output-path "$OUT/pictures" > /dev/null 2>&1
rm -f "$OUT"/pictures/*.mp4 "$OUT"/pictures/*.mov          # films of the whole test, hundreds of megabytes; they stay in tests.xcresult
cat "$OUT/notes.txt"
xcrun simctl shutdown "$ID" 2>/dev/null
exit $CODE
