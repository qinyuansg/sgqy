#!/usr/bin/env python3
"""facade.py — paints what the village is built of.

    python3 facade.py <game's js/tex>

facade.jpg   512 × 2048, four square layers from top to bottom, all seamless:
  0 timber   3.0 m of sun-burnt vertical larch boards
  1 stone    2.4 m of rubble masonry
  2 windows  four windows of 1.2 m, lamps lit behind them, dark frames
  3 rock     4.0 m of weathered gneiss
Mean brightness is kept near 0.5 so that a vertex colour can set the shade.
"""
import sys
import numpy as np
from PIL import Image

N = 512
rng = np.random.default_rng(5)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N          # Y runs downward


def noise(fx, fy, octaves=4, gain=.5, seed=0):
    """seamless value noise, −1 … 1"""
    r = np.random.default_rng(seed)
    out, amp, tot = np.zeros((N, N), np.float32), 1., 0.
    for _ in range(octaves):
        g = r.uniform(-1, 1, (int(fy), int(fx))).astype(np.float32)
        u, v = X * fx, Y * fy
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        a, b = u - i, v - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        i0, i1, j0, j1 = i % fx, (i + 1) % fx, j % fy, (j + 1) % fy
        out += amp * ((g[j0, i0] * (1 - a) + g[j0, i1] * a) * (1 - b) + (g[j1, i0] * (1 - a) + g[j1, i1] * a) * b)
        tot += amp; amp *= gain; fx, fy = int(fx * 2), int(fy * 2)
        if max(fx, fy) > 256: break
    return out / tot


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t[..., None]


def rgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


# ---------- timber ----------
def timber():
    w = rng.uniform(.75, 1.25, 17); edges = np.concatenate([[0], np.cumsum(w) / w.sum()])
    k = np.searchsorted(edges, X, side='right') - 1; k = np.clip(k, 0, 16)
    pos = (X - edges[k]) / (edges[k + 1] - edges[k])                    # across the board
    width = (edges[k + 1] - edges[k]) * N
    tone = rng.uniform(-.13, .13, 17)[k]; grey = rng.uniform(0, 1, 17)[k]
    shift = rng.integers(0, N, 17)[k]
    yy = (np.arange(N)[:, None] + shift) % N; xx = np.tile(np.arange(N), (N, 1))
    fine, long_ = noise(128, 4, 2, seed=1)[yy, xx], noise(32, 3, 3, seed=2)[yy, xx]
    grain = .55 * fine + .45 * long_
    knots = np.zeros((N, N), np.float32)
    for _ in range(26):
        b = rng.integers(0, 17); cx = (edges[b] + edges[b + 1]) / 2 + rng.uniform(-.008, .008); cy = rng.uniform(0, 1)
        dx = (X - cx) * 1.0; dy = (Y - cy + .5) % 1 - .5
        r = np.sqrt(dx ** 2 + (dy * .55) ** 2)
        knots = np.maximum(knots, (1 - smooth(.004, .013, r)) * (k == b))
    c = mix(np.broadcast_to(rgb('8d6544'), (N, N, 3)), np.broadcast_to(rgb('8c8176'), (N, N, 3)), np.clip(.25 + .5 * grey + .25 * noise(3, 3, 3, seed=9), 0, 1))
    v = 1 + tone + .24 * grain - .5 * knots
    edge = np.minimum(pos, 1 - pos) * width                             # pixels to the joint
    v *= .22 + .78 * smooth(.3, 2.6, edge)
    v *= 1 + .10 * smooth(2, 5, pos * width) * (1 - smooth(5, 9, pos * width))
    return c * v[..., None]


# ---------- rubble masonry ----------
def stone():
    rows = 9; pts = []
    for j in range(rows):
        n = int(rng.integers(4, 7)); xs = (np.arange(n) + rng.uniform(-.22, .22, n) + rng.uniform()) / n
        pts += [(x % 1, (j + .5 + rng.uniform(-.17, .17)) / rows, rng.uniform(.85, 1.2)) for x in xs]
    d1 = np.full((N, N), 9., np.float32); d2 = d1.copy(); idx = np.zeros((N, N), int)
    warpx, warpy = X + .012 * noise(8, 8, 3, seed=3), Y + .010 * noise(8, 8, 3, seed=4)
    for i, (px, py, s) in enumerate(pts):
        dx = (warpx - px + .5) % 1 - .5; dy = (warpy - py + .5) % 1 - .5
        d = (np.abs(dx * .62) ** 3 + np.abs(dy) ** 3) ** (1 / 3) / s          # squarish cells, wider than high
        near = d < d1
        d2 = np.where(near, d1, np.minimum(d2, d)); idx = np.where(near, i, idx); d1 = np.where(near, d, d1)
    gap = (d2 - d1)
    face = smooth(.004, .020, gap)
    pal = np.array([rgb(h) for h in ('8a847b', '9a9184', '75716c', 'a39781', '6b6a6a', '8f8270', 'aba396')])
    base = pal[rng.integers(0, len(pal), len(pts))][idx] * rng.uniform(.82, 1.14, len(pts))[idx][..., None]
    h = np.minimum(gap, .05) / .05 + .30 * noise(24, 24, 4, seed=5)          # relief, lit from above
    sh = np.roll(h, 2, 0) - np.roll(h, -2, 0)
    v = 1 + .10 * noise(48, 48, 3, seed=6) - .42 * sh
    return mix(np.broadcast_to(rgb('4a4641'), (N, N, 3)) * (1 + .2 * noise(64, 64, 2, seed=7))[..., None], base * np.clip(v, .4, 1.5)[..., None], face)


# ---------- windows with the lamps on ----------
def windows():
    out = np.zeros((N, N, 3), np.float32); M = N // 2
    y, x = np.mgrid[0:M, 0:M].astype(np.float32) / M
    for q in range(4):
        r = np.random.default_rng(40 + q)
        lx, ly = r.uniform(.3, .7), r.uniform(.18, .34)
        glow = np.exp(-((x - lx) ** 2 + (y - ly) ** 2) / .10)
        wall = mix(np.broadcast_to(rgb('7a4a1e'), (M, M, 3)), np.broadcast_to(rgb('ffd592'), (M, M, 3)), np.clip(.35 + .75 * glow - .35 * (y - .3), 0, 1))
        lamp = 1 - smooth(.03, .06, np.sqrt(((x - lx) / 1.5) ** 2 + (y - ly) ** 2))
        wall = mix(wall, np.broadcast_to(rgb('fff3d6'), (M, M, 3)), lamp)
        # what stands in the room: a shelf, a table, a plant
        for _ in range(3):
            a, b, t = r.uniform(.12, .8), r.uniform(.10, .24), r.uniform(.55, .8)
            wall = mix(wall, wall * .32, ((x > a) & (x < a + b) & (y > t)).astype(np.float32) * .85)
        if q % 2 == 0:                                                        # curtains
            for s in (x, 1 - x):
                fold = .72 + .28 * np.sin(s * 95 + 3 * np.sin(y * 3))
                wall = mix(wall, np.broadcast_to(rgb('e9b06a'), (M, M, 3)) * fold[..., None], (1 - smooth(.20, .23, s + .03 * y)) * .9)
        frame = np.zeros((M, M), np.float32)
        for d in (x, 1 - x, y, 1 - y): frame = np.maximum(frame, 1 - smooth(.050, .056, d))
        frame = np.maximum(frame, 1 - smooth(.022, .027, np.abs(x - .5)))
        if q in (0, 3): frame = np.maximum(frame, 1 - smooth(.012, .017, np.abs(y - .33)))
        wood = np.broadcast_to(rgb('2a1d14'), (M, M, 3)) * (1 + .5 * (y < .056))[..., None]
        out[(q // 2) * M:(q // 2 + 1) * M, (q % 2) * M:(q % 2 + 1) * M] = mix(wall, wood, frame)
    return out


# ---------- rock ----------
def rock():
    # broken along flat planes, at three sizes: every piece leans its own way
    h = np.zeros((N, N), np.float32); crack = np.ones((N, N), np.float32)
    wx, wy = noise(6, 6, 4, seed=11), noise(6, 6, 4, seed=12)
    for n, amp, wide, warp in ((9, 1., .012, .030), (34, .42, .007, .014), (130, .16, .004, .006)):
        px, py = rng.uniform(0, 1, n), rng.uniform(0, 1, n); tx, ty = rng.uniform(-1, 1, n), rng.uniform(-1, 1, n); lv = rng.uniform(-.5, .5, n)
        d1 = np.full((N, N), 9., np.float32); d2 = d1.copy(); z = np.zeros((N, N), np.float32)
        size = 1 / np.sqrt(n)
        for i in range(n):
            dx = (X + warp * wx - px[i] + .5) % 1 - .5; dy = (Y + warp * wy - py[i] + .5) % 1 - .5
            d = np.abs(dx * .8 + dy * .25) + np.abs(dy * 1.15 - dx * .2)       # angular pieces, longer than high
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1)
            z = np.where(near, (lv[i] + (dx * tx[i] + dy * ty[i]) / size * .8) * amp * size * 3, z)
        h += z; crack = np.minimum(crack, .35 + .65 * smooth(0, wide, d2 - d1))
    h += .020 * noise(48, 48, 3, seed=14)
    gy = np.roll(h, 1, 0) - np.roll(h, -1, 0); gx = np.roll(h, 1, 1) - np.roll(h, -1, 1)
    sh = np.clip(-gy * 26 + gx * 12, -1.1, 1.1)
    c = mix(np.broadcast_to(rgb('75716d'), (N, N, 3)), np.broadcast_to(rgb('9b9184'), (N, N, 3)), np.clip(.5 + 1.2 * noise(4, 6, 4, seed=17), 0, 1))
    c = mix(c, np.broadcast_to(rgb('93805f'), (N, N, 3)), np.clip(noise(5, 5, 4, seed=18) * 1.6 - .25, 0, .5))   # rust
    v = (1 + .30 * noise(20, 20, 4, seed=19) + .36 * sh) * crack
    return c * np.clip(v, .15, 1.7)[..., None]


strip = np.concatenate([timber(), stone(), windows(), rock()], 0)
for k in range(4):
    print('layer', k, 'mean', strip[k * N:(k + 1) * N].mean((0, 1)).round(3))
p = sys.argv[1] + '/facade.jpg'
Image.fromarray((np.clip(strip, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=86, optimize=True)
import os
print(p, os.path.getsize(p) // 1024, 'KB')
