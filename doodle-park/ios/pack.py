#!/usr/bin/env python3
"""Packs all that Xcode needs into one zip for a Mac: python3 ios/pack.py <file.zip> [--family <folder>] [more files for the top of the zip]
<folder> has the voices and the name of a family (README.md); it may lie anywhere, best outside the repository. A zip made with it is private."""
import argparse, os, zipfile
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(HERE); TOP = 'DoodlePark-iPhone'
LEAVE = {'build', 'out', 'family', 'xcuserdata', '.gitignore', 'pack.py', 'show.sh', '__pycache__', '.DS_Store'}
p = argparse.ArgumentParser(); p.add_argument('zip'); p.add_argument('--family', default=os.path.join(HERE, 'family')); p.add_argument('more', nargs='*'); a = p.parse_args()
def tree(folder, leave=()):
    for d, dirs, names in os.walk(folder):
        dirs[:] = sorted(x for x in dirs if x not in leave)
        yield from (os.path.join(d, n) for n in sorted(names) if n not in leave)
files = [(os.path.join(GAME, f), f'doodle-park/{f}') for f in ('index.html', 'test/bot.js')]
for part in ('css', 'js', 'assets', 'ios'): files += [(f, 'doodle-park/' + os.path.relpath(f, GAME)) for f in tree(os.path.join(GAME, part), LEAVE)]
own = [(f, 'doodle-park/ios/family/' + os.path.relpath(f, a.family)) for f in tree(a.family)] if os.path.isdir(a.family) else []
if own:
    want, have = (set(x for x in os.listdir(d) if x.endswith('.mp3')) for d in (os.path.join(GAME, 'assets/voice'), os.path.join(a.family, 'voice')))
    if want - have: raise SystemExit(f'these voices are missing: {sorted(want - have)[:10]}')
    if have - want: raise SystemExit(f'the game does not know these voices: {sorted(have - want)[:10]}')
with zipfile.ZipFile(a.zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for src, name in files + own + [(f, os.path.basename(f)) for f in a.more]: z.write(src, f'{TOP}/{name}')
print(f'{a.zip}: {len(files) + len(own) + len(a.more)} files, {os.path.getsize(a.zip) / 1e6:.1f} MB, ' + (f'with {len(own)} files of a family: private' if own else 'neutral voices'))
