#!/bin/sh
# Looks at an archive as the store would: sh ios/inspect.sh <DoodlePark.xcarchive> [build log]. Stops when something is missing, or when test files are inside.
A="$1/Products/Applications/DoodlePark.app"; BAD=0
say() { echo "$1"; }; bad() { echo "::error title=Archive::$1"; BAD=1; }
for k in CFBundleDisplayName CFBundleIdentifier CFBundleShortVersionString CFBundleVersion MinimumOSVersion DTSDKName DTXcode ITSAppUsesNonExemptEncryption UIDeviceFamily; do
  V=$(/usr/libexec/PlistBuddy -c "Print $k" "$A/Info.plist" 2>/dev/null | tr '\n' ' '); [ -n "$V" ] || bad "Info.plist has no $k"; say "$k: $V"
done
for f in Assets.car PrivacyInfo.xcprivacy www/index.html www/phone.js www/js/main.js www/assets/voice; do [ -e "$A/$f" ] || bad "$f is missing"; done
ls "$A"/AppIcon*.png > /dev/null 2>&1 || bad "no icon"; say "icons: $(cd "$A" && ls AppIcon*.png | tr '\n' ' ')"
for f in www/probe.js www/bot.js; do [ ! -e "$A/$f" ] || bad "$f belongs to tests only"; done
! strings "$A/DoodlePark" | grep -q -- "^-probe" || bad "the test hooks are in the store version"
say "voices: $(ls "$A/www/assets/voice" | wc -l | tr -d ' '), app $(du -sk "$A" | cut -f1) KB, packed $(cd "$1/Products/Applications" && zip -qr - DoodlePark.app | wc -c | awk '{printf "%.1f MB", $1 / 1e6}'), processor $(lipo -archs "$A/DoodlePark")"
[ -z "$2" ] || { say "warnings: $(grep -c 'warning:' "$2")"; grep 'warning:' "$2" | sort -u | head -12 | cut -c1-300; grep " files, " "$2"; }
exit $BAD
