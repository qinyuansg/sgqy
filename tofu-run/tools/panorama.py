#!/usr/bin/env python3
"""panorama.py — packs what panorama.c photographed into the game's three pictures.

    python3 panorama.py <dir with pano.f32> <game's js/tex>

pano-light.jpg   how much light the ground sends back under each of three suns
                 (R sunrise, G midday, B golden hour), square-root encoded
pano-land.jpg    R light from the open sky (square root), G bare rock, B forest;
                 water is where rock and forest are both full
pano-depth.png   R distance: 600 m · 100^R, G land (1) or sky (0), B lit windows
"""
import sys, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
W, H, C, E0, E1 = open(os.path.join(src, 'pano.txt')).read().split()
W, H, C = int(W), int(H), int(C)
a = np.fromfile(os.path.join(src, 'pano.f32'), np.float32).reshape(H, W, C)
s0, s1, s2, sky, rock, forest, emit, dist, water, cov = [a[..., i] for i in range(C)]


def spread(ch):
    """carry the land's values up into the sky, so that filtering at the skyline finds land on both sides"""
    out = ch.copy()
    for y in range(H - 2, -1, -1):
        empty = cov[y] <= 0
        out[y][empty] = out[y + 1][empty]
    return out


def im(*chs):
    return Image.fromarray(np.stack([np.clip(np.rint(c * 255), 0, 255).astype(np.uint8) for c in chs], -1))


os.makedirs(dst, exist_ok=True)
root = lambda c: np.sqrt(np.clip(spread(c), 0, 1))
im(root(s0), root(s1), root(s2)).save(os.path.join(dst, 'pano-light.jpg'), quality=86, subsampling=0, optimize=True)
im(root(sky), np.maximum(spread(rock), water), np.maximum(spread(forest), water)).save(os.path.join(dst, 'pano-land.jpg'), quality=84, subsampling=0, optimize=True)
im(spread(dist), cov, emit).save(os.path.join(dst, 'pano-depth.png'), optimize=True)
for f in ('pano-light.jpg', 'pano-land.jpg', 'pano-depth.png'):
    print(f, W, H, os.path.getsize(os.path.join(dst, f)) // 1024, 'KB')
