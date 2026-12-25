#!/usr/bin/env python3
"""spruce.py — packs what spruce.c photographed into the game's four pictures.

    python3 spruce.py <dir with trees.f32, boughs.f32> <game's js/tex>

*-look.jpg    R snow, G tone of the needles, 0.5 is average (above 0.8: bark), B cut-out
*-shape.jpg   R, G which way the surface faces (across, up), B how much sky it sees
"""
import sys, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
for name, h in (('trees', 1024), ('boughs', 512)):
    a = np.fromfile(os.path.join(src, name + '.f32'), np.float32).reshape(h, 1024, 6)
    hit = a[..., 2] > 0
    # let the colours run on past the cut-out, so that no dark rim creeps in when the picture is shrunk
    fill = [0, 1, 3, 4, 5]
    f = a.copy()
    w = hit.astype(np.float32)
    for r in (1, 2, 4, 8, 16, 32):
        acc = np.zeros_like(f[..., fill]); ws = np.zeros_like(w)
        for dy, dx in ((r, 0), (-r, 0), (0, r), (0, -r), (r, r), (-r, -r), (r, -r), (-r, r)):
            ws += np.roll(w, (dy, dx), (0, 1)); acc += np.roll(f[..., fill] * w[..., None], (dy, dx), (0, 1))
        new = (w == 0) & (ws > 0)
        for i, c in enumerate(fill):
            f[..., c][new] = (acc[..., i] / np.maximum(ws, 1e-6))[new]
        w = np.maximum(w, new.astype(np.float32))
    to8 = lambda x: np.clip(np.rint(x * 255), 0, 255).astype(np.uint8)
    look = np.stack([to8(f[..., 0]), to8(np.clip(f[..., 1], 0, 2) / 2), to8(f[..., 2])], -1)
    shape = np.stack([to8(f[..., 3] * .5 + .5), to8(f[..., 4] * .5 + .5), to8(np.sqrt(np.clip(f[..., 5], 0, 1)))], -1)
    for part, im in (('look', look), ('shape', shape)):
        p = os.path.join(dst, f'{name}-{part}.jpg')
        Image.fromarray(im).save(p, quality=88 if part == 'look' else 84, subsampling=0, optimize=True)
        print(os.path.basename(p), im.shape[1], im.shape[0], os.path.getsize(p) // 1024, 'KB')
