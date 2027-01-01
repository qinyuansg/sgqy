#!/bin/sh
# Signs an archive of the app and sends it to App Store Connect, where it turns into a TestFlight build. Needs a Mac with Xcode 26 or newer.
#   TEAM=ABCDE12345 KEY_ID=... ISSUER_ID=... KEY_FILE=/path/AuthKey_....p8 sh ios/testflight.sh <DoodlePark.xcarchive> <new folder>
# The key is an App Store Connect API key of the team with the role Admin. Xcode makes the certificate and the profile with it, Apple keeps them;
# nothing has to be installed on this Mac. Only people of the team can test the build; EXTERNAL=yes allows other testers and the App Store.
# The app itself (its name and bundle ID) has to exist in App Store Connect before.
# DRY=export or DRY=upload is a rehearsal without a key and without Apple: it has to stop at the missing account or certificate, and at nothing before that.
# DRY=send tries the second way with a file and a key that do not exist: altool has to miss the file or the key, and not one of its options.
set -e
ARCHIVE=$1; OUT=$2; : "${ARCHIVE:?which archive}" "${OUT:?which folder}" "${TEAM:?the team ID}"
[ -n "$DRY" ] || : "${KEY_ID:?the key ID}" "${ISSUER_ID:?the issuer ID}" "${KEY_FILE:?the .p8 file}"
send() {                                                                # Xcode 27 writes the two options differently
  K=--apiKey; I=--apiIssuer; case "$(xcrun altool --help 2>&1)" in *--api-issuer*) K=--api-key; I=--api-issuer ;; esac
  xcrun altool --upload-app -f "$1" -t ios $K "$2" $I "$3"
}
mkdir -p "$OUT"
[ "$DRY" != send ] || { cd "$OUT"; send nothing.ipa NOKEY00000 00000000-0000-0000-0000-000000000000; exit; }
cat > "$OUT/options.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>${DRY:-upload}</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$TEAM</string>
<key>uploadSymbols</key><true/>
<key>testFlightInternalTestingOnly</key>$([ -n "$EXTERNAL" ] && echo '<false/>' || echo '<true/>')
</dict></plist>
P
set -- -exportArchive -archivePath "$ARCHIVE"
[ -n "$DRY" ] || set -- "$@" -allowProvisioningUpdates -authenticationKeyPath "$KEY_FILE" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER_ID"
if ! xcodebuild "$@" -exportOptionsPlist "$OUT/options.plist" -exportPath "$OUT/signed"; then
  [ -z "$DRY" ] || exit 1
  echo "Xcode did not send it. Second way: Xcode signs it here, and altool, Apple's tool for uploads, sends it."
  sed 's#<string>upload</string>#<string>export</string>#' "$OUT/options.plist" > "$OUT/options-file.plist"
  xcodebuild "$@" -exportOptionsPlist "$OUT/options-file.plist" -exportPath "$OUT/file"
  mkdir -p "$OUT/private_keys"; cp "$KEY_FILE" "$OUT/private_keys/AuthKey_$KEY_ID.p8"            # altool looks for its key in this folder
  (cd "$OUT" && send file/*.ipa "$KEY_ID" "$ISSUER_ID") || { rm -rf "$OUT/private_keys"; exit 1; }
  rm -rf "$OUT/private_keys"
fi
echo "Sent. Apple now checks the build; it then shows up in App Store Connect under TestFlight, and a mail says so."
