#!/bin/sh
# Writes the pictures of a test run into the log, small and as text, so that they can be seen where only the log can be read: sh ios/show.sh <folder>
cd "$1" 2>/dev/null || { echo "no pictures"; exit 0; }
[ -f manifest.json ] && python3 - <<'P'
import json, os, re
for t in json.load(open('manifest.json')):
    for a in t.get('attachments', []):
        f, n = a.get('exportedFileName'), re.sub(r'_\d+_[0-9A-Fa-f-]{36}', '', a.get('suggestedHumanReadableName', ''))
        if f and n and os.path.exists(f) and not os.path.exists(n): os.rename(f, n)
P
for f in *.png *.jpg *.jpeg *.heic; do
  [ -f "$f" ] || continue
  case "$f" in 0[1-5]-*) Z=1400; Q=70 ;; *) Z=760; Q=55 ;; esac          # the first visit in more detail
  sips -Z $Z -s format jpeg -s formatOptions $Q "$f" --out small.jpg > /dev/null 2>&1 || continue
  echo "@@PICTURE ${f%.*}"; base64 -b 2000 -i small.jpg; echo "@@END"
done
rm -f small.jpg
