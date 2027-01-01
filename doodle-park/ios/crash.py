"""Says in a few lines why a program ended: reads the names of crash reports (.ips) from the input. Used by check.sh."""
import json, sys

for path in sys.stdin.read().splitlines():
    try:
        d = json.loads(open(path, errors="replace").read().split("\n", 1)[1])
    except Exception as e:
        print(f"NOTE crash report {path.rsplit('/', 1)[-1]}: not readable ({e})")
        continue
    images = d.get("usedImages", [])
    threads = d.get("threads", [])
    bad = d.get("faultingThread", 0)
    print(f"NOTE crash of {d.get('procName')} at {d.get('captureTime')}: {json.dumps(d.get('exception'))[:200]} {json.dumps(d.get('termination'))[:300]} {json.dumps(d.get('asi'))[:500]}")
    for f in (threads[bad] if bad < len(threads) else {}).get("frames", [])[:14]:
        i = f.get("imageIndex", -1)
        print("    ", images[i].get("name") if 0 <= i < len(images) else "?", f.get("symbol", hex(f.get("imageOffset", 0)))[:150])
