#!/usr/bin/env python3
"""Look through the frames kept by `node tools/play.cjs --frames <dir>` for blank and flashing pictures.

  python3 blink.py <dir> [--sheet out.png]

A flash is a frame that differs from the frames around it although those agree with each other (A-B-A).
Reports: frames that are almost one flat colour, whole-picture flashes, and where on screen short flashes pile up.
"""
import json, sys, os, glob
import numpy as np
from PIL import Image

def load(d):
    files = sorted(glob.glob(os.path.join(d, '[0-9]*.jpg')))
    meta = json.load(open(os.path.join(d, 'frames.json'))) if os.path.exists(os.path.join(d, 'frames.json')) else {'frames': [], 'log': []}
    ts = {f['n']: f['t'] for f in meta['frames']}
    small, t = [], []
    for f in files:
        im = Image.open(f).convert('RGB').resize((64, 36), Image.BILINEAR)
        small.append(np.asarray(im, dtype=np.float32)); t.append(ts.get(int(os.path.basename(f)[:5]), t[-1] if t else 0.0))
    return files, np.stack(small) if small else np.zeros((0, 36, 64, 3), np.float32), np.array(t), meta.get('log', [])

def main():
    d = sys.argv[1]; sheet = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else None
    files, a, t, log = load(d)
    n = len(files)
    if n < 5: print('too few frames:', n); return 1
    t = t - t[0]
    luma = a @ np.array([.299, .587, .114], np.float32)            # n, 36, 64
    mean = luma.mean(axis=(1, 2)); std = luma.std(axis=(1, 2))
    dur = t[-1]; gaps = np.diff(t)
    print(f'{n} frames over {dur:.1f} s ({n / max(dur, .01):.1f} per second); longest gap between frames {gaps.max():.2f} s at {t[int(gaps.argmax())]:.1f} s')
    # 1. flat frames (nothing but one colour)
    flat = [i for i in range(n) if std[i] < 3.0]
    # 2. A-B-A flashes over the whole picture and per cell (8 x 8 pixel cells -> 8 x 4.5)
    cells = luma.reshape(n, 9, 4, 8, 8).mean(axis=(2, 4))          # n, 9, 8
    whole = []; local = np.zeros((9, 8), int); events = []
    for i in range(1, n - 1):
        around = np.abs(cells[i - 1] - cells[i + 1]); jump = np.minimum(np.abs(cells[i] - cells[i - 1]), np.abs(cells[i] - cells[i + 1]))
        hit = (jump > 18) & (around < 6)
        if hit.any(): local += hit; events.append((i, int(hit.sum()), float(jump[hit].max())))
        g_jump = min(abs(mean[i] - mean[i - 1]), abs(mean[i] - mean[i + 1])); g_around = abs(mean[i - 1] - mean[i + 1])
        if g_jump > 10 and g_around < 4: whole.append((i, float(mean[i - 1]), float(mean[i]), float(mean[i + 1])))
    # 3. sudden lasting changes of the whole picture (cuts): useful to see quality switches
    cuts = [(i, float(mean[i - 1]), float(mean[i])) for i in range(1, n) if abs(mean[i] - mean[i - 1]) > 25]
    print(f'flat one-colour frames: {len(flat)}' + (': ' + ', '.join(f'#{i} at {t[i]:.2f}s (luma {mean[i]:.0f})' for i in flat[:20]) if flat else ''))
    print(f'whole-picture flashes (one frame unlike its neighbours): {len(whole)}' + (': ' + ', '.join(f'#{i} at {t[i]:.2f}s {b:.0f}->{c:.0f}->{e:.0f}' for i, b, c, e in whole[:20]) if whole else ''))
    print(f'frames with a local one-frame flash: {len(events)}; biggest: ' + ', '.join(f'#{i} at {t[i]:.2f}s ({k} cells, {j:.0f})' for i, k, j in sorted(events, key=lambda e: -e[1])[:12]))
    print(f'big brightness steps between two frames: {len(cuts)}' + (': ' + ', '.join(f'#{i} at {t[i]:.2f}s {b:.0f}->{c:.0f}' for i, b, c in cuts[:16]) if cuts else ''))
    if local.any():
        print('where local flashes happen (count per screen cell, top row first):')
        for r in local: print('   ' + ' '.join(f'{v:3d}' for v in r))
    if sheet:
        pick = sorted(set(flat[:6] + [w[0] for w in whole[:6]] + [e[0] for e in sorted(events, key=lambda e: -e[1])[:6]]))[:12]
        if pick:
            tiles = []
            for i in pick:
                row = [Image.open(files[j]).convert('RGB') for j in (max(0, i - 1), i, min(n - 1, i + 1))]
                w, h = row[0].size; strip = Image.new('RGB', (w * 3 + 8, h), (255, 0, 255))
                for k, im in enumerate(row): strip.paste(im, (k * (w + 4), 0))
                tiles.append(strip)
            w, h = tiles[0].size; out = Image.new('RGB', (w, (h + 4) * len(tiles)), (0, 0, 0))
            for k, s in enumerate(tiles): out.paste(s, (0, k * (h + 4)))
            out.thumbnail((1500, 4000)); out.save(sheet); print('contact sheet (before | flash | after):', sheet, 'frames', pick)
    return 0

if __name__ == '__main__': sys.exit(main())
