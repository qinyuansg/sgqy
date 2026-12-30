"""The stack of cloth between the two drying frames of the Saffron Works: dyed lengths folded and tied, bales in sacking, printed bolts, on a
low pallet. It stands in the middle of the yard so that no place of 'Begin' sees another one. The court itself was finished before: this script
adds a file of its own (scene3.bin), one picture set (bale_a.jpg, bale_n.jpg) and the stack's light in free space of the baked light map.

    export SAFFRON_TMP=<folder with scene_k.blend, scene_k.blend.json and light_1024.pkl of the finished court>
    python3 saffron_bales.py page            # the picture set
    python3 saffron_bales.py look [view ..]  # path-traced pictures of the stack alone
    python3 saffron_bales.py light [spp=..]  # its light, and the floor's with and without it (keeps bales.npz in SAFFRON_TMP)
    python3 saffron_bales.py export          # scene3.bin; lm.jpg and sun.jpg change only in the blocks that hold the new light
"""
import math, os, shutil, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
import bpy
from ff import bake, geo, img, mat, rend, sfa
import ff_saffron as fs
import saffron as court
import saffron_parts as parts
import saffron_tiles as tiles
from saffron_jpeg import Jpeg
from saffron_parts import V

FINE = 1600.0                                                # points per metre while a relief is drawn
SIZE = (512, 256)
CELL = {'wrap': (0, 0, 320, 128, 0.80, 0.35), 'wrapend': (320, 0, 128, 128, 0.34, 0.35), 'fold': (0, 128, 320, 128, 0.80, 0.35),       # x, y, w, h in the picture; metres
        'foldend': (320, 128, 128, 128, 0.34, 0.35), 'roll': (448, 0, 64, 64, 0.175, 0.175), 'roll2': (448, 64, 64, 64, 0.175, 0.175), 'roll3': (448, 128, 64, 64, 0.175, 0.175), 'top': (448, 192, 64, 64, 0.2, 0.2)}


# ------------------------------------------------------------------ the picture set: reliefs in metres, seen straight on

def wave(shape, size, seed, stretch=(1, 1)):
    """Smooth noise, about -1..1; size of its features in metres"""
    r = np.random.default_rng(seed)
    h, w = shape
    sy, sx = FINE * size * stretch[0], FINE * size * stretch[1]
    g = r.uniform(-1, 1, (max(3, int(h / sy) + 3) + 3, max(3, int(w / sx) + 3) + 3))
    y, x = np.mgrid[0:h, 0:w]
    return map_coordinates(g, [y / sy + 1 + r.random(), x / sx + 1 + r.random()], order=3, mode='nearest') * 1.5


def field(w, h):
    y, x = np.mgrid[0:int(round(h * FINE)), 0:int(round(w * FINE))]
    return (x + 0.5) / FINE, h - (y + 0.5) / FINE


def gathers(d, s, seed, gap=0.021, a=0.0026, l=0.075):
    """Creases that run out from a cord. d = distance to it (with sign), s = place along it"""
    r = np.random.default_rng(seed)
    z = np.zeros_like(d)
    for side in (-1, 1):
        q = s.min() + r.uniform(0, gap)
        while q < s.max():
            e, k = np.maximum(d * side, 0), l * r.uniform(0.5, 1.5)
            t = (s - q - r.normal(0, 0.16) * e - r.normal(0, 1.2) * e * e) / (0.0036 + 0.085 * e)
            z += np.where(d * side > 0, a * r.uniform(0.35, 1.25) * (1 - 1.6 * t * t) * np.exp(-t * t) * np.exp(-(e / k) ** 1.5), 0)
            q += gap * r.uniform(0.6, 1.5)
    return z


def folded(w, h, seed, ties=(0.2,), knots=(None,), thick=0.066, plies=(2, 3, 4), squeeze=0.085, sink=0.013):
    """Folded lengths of cloth lying on one another, seen from their folds, tied up with strips of cloth. Returns height, tone, what is tie."""
    u, v = field(w, h)
    H, W = u.shape
    r = np.random.default_rng(seed)
    path = lambda t: t + 0.004 * np.sin(v * 17 + t * 40)
    g = sum(np.exp(-((u - path(t)) / 0.045) ** 2) for t in ties)
    near = sum(np.exp(-((u - path(t)) / 0.09) ** 2) for t in ties)
    q = h / 2 + (v - h / 2) / (1 - squeeze * g)              # where this point lay before the tie was pulled tight
    q = q + 0.0045 * wave((H, W), 0.22, seed + 1, (0.35, 1)) + 0.0020 * wave((H, W), 0.07, seed + 2, (0.4, 1)) * (0.6 + near)
    lens, y0 = [], 0.0
    while y0 < h * 1.12:
        lens.append((y0, int(r.choice(plies)), r.uniform(0.8, 1.25)))
        y0 += thick * lens[-1][2]
    k = h / lens[-1][0] if lens[-1][0] > h * 0.95 else 1.0
    z, tone = np.full((H, W), -0.05), np.ones((H, W))
    for i, (a, m, f) in enumerate(lens):
        a, b = a * k, lens[i + 1][0] * k if i + 1 < len(lens) else (a + thick) * k
        a = a - 0.02 if i == 0 else a
        ed = np.concatenate([[a], a + (b - a) * (np.sort(r.uniform(0, 1, m - 1)) * 0.2 + np.arange(1, m) / m * 0.8), [b]])
        out, tn, lw = r.normal(0, 0.0035), r.uniform(0.86, 1.10), 0.004 * wave((1, W), 0.3, seed * 7 + i)[0]
        for j in range(m):
            c, e = (ed[j] + ed[j + 1]) / 2, (ed[j + 1] - ed[j]) / 2
            t = (q - c) / e
            hz = out + r.normal(0, 0.0016) + lw + 0.0016 * wave((1, W), 0.11, seed * 11 + i * 9 + j)[0] + min(e, 0.013) * 0.95 * (np.sqrt(np.clip(1 - np.abs(t) ** 2.3, 0, 1)) - 1)
            if r.random() < 0.3 and e > 0.007:               # an open edge: thin layers instead of one round fold
                n = max(2, int(e * 2 / 0.0045))
                hz = hz + 0.0011 * (np.abs(np.sin((t * 0.5 + 0.5) * n * np.pi)) ** 0.6 - 1)
            on = np.abs(t) <= 1
            z, tone = np.where(on, hz, z), np.where(on, tn * r.uniform(0.95, 1.05), tone)
    z = z + 0.0007 * wave((H, W), 0.030, seed + 3, (0.25, 1.0)) * (0.35 + 1.3 * near) + 0.0005 * wave((H, W), 0.012, seed + 4, (0.3, 1.2)) - sink * np.clip(g, 0, 1) ** 1.3
    tie = np.zeros((H, W), bool)
    base = gaussian_filter(z, (0.012 * FINE, 0.004 * FINE))

    def lay(m, zt):
        nonlocal z, tie
        m = m & (zt > z)
        z, tie = np.where(m, zt, z), tie | m
    for i, t in enumerate(ties):
        d = u - path(t)
        s = d / (0.012 * (1 + 0.16 * wave((H, 1), 0.06, seed + 20 + i)))
        lay(np.abs(s) < 1, base + 0.0045 + 0.005 * (np.sqrt(np.clip(1 - s ** 4, 0, 1)) - 1) + 0.0012 * np.sin(s * 5.2 + 1.2 * wave((H, 1), 0.10, seed + 30 + i)) + 0.0007 * np.sin(s * 11 + v * 60))
        if not knots[i]:
            continue
        ky = knots[i]
        for a0, L, wd, o in ((-0.35, 0.095, 0.021, -0.004), (0.55, 0.075, 0.019, 0.004)):      # knot with two loose ends
            dx, dy, ax, ay = d - o, v - ky, math.sin(a0), -math.cos(a0)
            al = dx * ax + dy * ay
            s2 = (dy * ax - dx * ay + 0.006 * np.sin(al * 45 + a0 * 7)) / (wd / 2 * (0.75 + 0.5 * np.clip(al / L, 0, 1)))
            lay((np.abs(s2) < 1) & (al > 0) & (al < L + 0.006 * s2), base + 0.006 + 0.0013 * np.sin(s2 * 4 + 1) + 0.002 * np.sqrt(np.clip(1 - s2 ** 4, 0, 1)) + 0.004 * np.exp(-al / 0.02))
        e2 = (d / 0.021) ** 2 + ((v - ky) / 0.016) ** 2
        lay(e2 < 1, base + 0.004 + 0.013 * np.sqrt(np.clip(1 - e2, 0, 1)) + 0.0015 * np.sin(d * 420 + (v - ky) * 260))
    return z, tone, tie


def wrapped(w, h, seed, up=(0.2,), along=0.17, bulge=0.016):
    """A bale in sacking, pulled in by its cords: up = cords that run upwards, along = height of the one that runs round it"""
    u, v = field(w, h)
    H, W = u.shape
    line = [(u - t - 0.005 * np.sin(v * 13 + t * 31), v, 1) for t in up] + ([(v - along - 0.006 * np.sin(u * 9 + seed), u, 0)] if along else [])
    z = bulge * (np.prod([1 - 0.95 * np.exp(-(np.abs(d) / 0.050) ** 1.5) for d, _, _ in line], axis=0) - 1)
    for i, (d, s, _) in enumerate(line):
        z = z + gathers(d, s, seed * 13 + i, a=0.0030 if i < len(up) else 0.0018)
    z = z + 0.0022 * wave((H, W), 0.085, seed + 1) + 0.0008 * wave((H, W), 0.026, seed + 2)
    hem = v - (h * 0.86 + 0.006 * np.sin(u * 7 + seed))      # the sacking overlaps and is sewn up
    z = z + 0.0022 * img.smooth(-0.0015, 0.0015, hem)
    st = (np.abs(((u + hem * 0.55) / 0.024) % 1 - 0.5) < 0.09) & (np.abs(hem) < 0.0085)
    z = z + np.where(st, 0.0016, 0)
    tone = 1 + 0.07 * wave((H, W), 0.12, seed + 3) + 0.05 * wave((H, W), 0.03, seed + 4) - 0.25 * st
    cord = np.zeros((H, W), bool)
    R = 0.0062
    for d, s, o in line:                                     # three strands
        b = gaussian_filter(z, (0.010 * FINE, 0.002 * FINE) if o else (0.002 * FINE, 0.010 * FINE))
        zt = b + 0.0005 + np.sqrt(np.clip(R * R - d * d, 0, None)) + 0.0011 * (np.abs(np.sin(np.pi * (s / 0.021 + d / 0.016))) ** 0.7 - 1)
        m = (np.abs(d) < R) & (zt > z)
        z, cord = np.where(m, zt, z), cord | m
        tone = np.where(m, 0.72 + 0.28 * np.abs(np.sin(np.pi * (s / 0.021 + d / 0.016))), tone)
    return z, tone, cord


def roll(seed, turns=9.5):
    """End of a rolled bolt with its bamboo core, a little out of round"""
    n = int(0.175 * FINE)
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    q = r * (1 + 0.05 * np.sin(a * 2 + seed) + 0.03 * np.sin(a * 3 + 2 * seed) + 0.02 * wave((n, n), 0.05, seed))
    t = (q * turns - a / (2 * np.pi)) % 1
    k = np.floor(q * turns - a / (2 * np.pi))
    z = 0.0040 * np.sqrt(np.clip(1 - np.abs(t * 2 - 1) ** 3, 0, 1)) + 0.003 * np.sin(k * 2.4 + seed) + 0.0009 * wave((n, n), 0.012, seed + 5)
    tone = 0.92 + 0.10 * np.sin(k * 3.7 + seed)
    z, tone = np.where(q < 0.16, 0.001, z), np.where(q < 0.16, 0.60, tone)                      # bamboo
    z, tone = np.where(q < 0.09, -0.012, z), np.where(q < 0.09, 0.10, tone)
    z, tone = np.where(r > 0.99, -0.020, z), np.where(r > 0.99, 0.03, tone)                     # what lies between round bolts is dark
    return z, tone


def occlusion(z, reach=0.03, dirs=12, steps=7):
    """Share of the sky that each point of a relief sees"""
    o = np.zeros_like(z)
    for i in range(dirs):
        a, best = i / dirs * 2 * np.pi, np.zeros_like(z)
        for s in np.linspace(0.12, 1, steps) ** 1.6 * reach:
            dx, dy = int(round(math.cos(a) * s * FINE)), int(round(math.sin(a) * s * FINE))
            if dx or dy:
                q = np.pad(z, ((max(dy, 0), max(-dy, 0)), (max(dx, 0), max(-dx, 0))), 'edge')
                q = q[max(-dy, 0):max(-dy, 0) + z.shape[0], max(-dx, 0):max(-dx, 0) + z.shape[1]]
                best = np.maximum(best, (q - z) / math.hypot(dx, dy) * FINE)
        o += 1 - best / np.sqrt(1 + best ** 2)
    return o / dirs


def page(show=None):
    """bale_a.jpg, bale_n.jpg: pale cloth, the stack's corner colours dye it"""
    W, H = SIZE
    A, N, R = np.full((H, W, 3), 0.4, np.float32), tiles.flat_n(H, W), np.full((H, W), 0.86, np.float32)
    hemp, ink = np.array([0.66, 0.60, 0.50]), np.array([0.30, 0.27, 0.34])

    def put(name, z, tone, tint=1.0, k=1.0):
        x, y, w, h, mw, mh = CELL[name]
        c = (tone * (0.22 + 0.78 * occlusion(z)))[..., None] * np.broadcast_to(tint, z.shape + (3,)) * 0.62
        f = lambda a: np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.BOX), np.float32)
        A[y:y + h, x:x + w] = np.stack([f(c[..., i]) for i in range(3)], -1)
        gy, gx = np.gradient(f(z))
        n = np.stack([-gx * w / mw * k, gy * h / mh * k, np.ones((h, w))], -1)
        N[y:y + h, x:x + w] = n / np.linalg.norm(n, axis=-1, keepdims=True)
    z, t, tie = folded(0.80, 0.35, 3, (0.2, 0.61), (0.205, None))
    put('fold', z, t * np.where(tie, 1.12, 1))
    z, t, tie = folded(0.34, 0.35, 8, (0.17,), (None,), 0.05, (3, 4, 5))
    put('foldend', z, t * np.where(tie, 1.12, 1))
    z, t, cord = wrapped(0.80, 0.35, 4, (0.19, 0.60), 0.215)
    u, v = field(0.80, 0.35)
    p = np.asarray(Image.fromarray((tiles.plume(180, 230) * 255).astype(np.uint8)).resize((int(0.15 * FINE), int(0.17 * FINE))), np.float32) / 255      # the works' mark, stamped on
    m = np.zeros(z.shape, np.float32)
    i, j = int((0.35 - 0.195) * FINE), int(0.325 * FINE)
    m[i:i + p.shape[0], j:j + p.shape[1]] = p
    m = np.clip(gaussian_filter(m, 3) * 2.2 - 0.25, 0, 1) * np.clip(0.8 + 0.3 * wave(z.shape, 0.02, 60), 0, 1) * ~cord
    put('wrap', z, t, np.where(cord[..., None], hemp, 1 + (ink - 1) * 0.85 * m[..., None]))
    z, t, cord = wrapped(0.34, 0.35, 9, (0.165,), 0.225)
    put('wrapend', z, t, np.where(cord[..., None], hemp, 1.0))
    for i, n in enumerate(('roll', 'roll2', 'roll3')):
        put(n, *roll(i + 1, (9.5, 8.5, 11.5)[i]))
    u, v = field(0.2, 0.2)                                   # a flat length of cloth with a few creases
    put('top', 0.0030 * wave(u.shape, 0.09, 71) + 0.0012 * wave(u.shape, 0.03, 72, (0.4, 1.5)), 1 + 0.05 * wave(u.shape, 0.05, 73))
    r = np.random.default_rng(5)                             # threads
    g = lambda s: gaussian_filter(r.normal(0, 1, (H, W)), s)
    A *= (1 + 0.07 * g((0.4, 1.8)) + 0.05 * g((1.8, 0.4)))[..., None]
    tiles.put('bale', A, N, R, 70, 47)


# ------------------------------------------------------------------ the stack

MID = V(0, 0, 0.10)                                          # centre of symmetry of the two drying frames: both sides of the stack are alike
HX, HZ, DECK, TOP = 0.80, 0.34, 0.135, 1.88                  # half length, half depth, top of the pallet, top of the stack
LAY = (TOP - DECK) / 5
INNER = 0.055                                                # how far inside the dark core lies
SACK, IVORY, SAFF, MADDER, INDIGO = V(0.46, 0.345, 0.225), V(0.68, 0.575, 0.42), V(0.78, 0.325, 0.032), V(0.36, 0.030, 0.022), V(0.046, 0.060, 0.165)
WOOD = V(0.60, 0.54, 0.48)


def cell(n, x, y):
    """Place in the picture of a point of a cell; x to the right and y up as shares 0..1"""
    a, b, w, h = CELL[n][:4]
    p = 1.5
    return np.stack([(a + p + (w - 2 * p) * np.clip(x, 0, 1)) / SIZE[0], 1 - (b + h - p - (h - 2 * p) * np.clip(y, 0, 1)) / SIZE[1]], -1)


class Side:
    """One long side. Everything is given for the side that looks to +z, the other one is the same turned round."""
    def __init__(self, sg, seed):
        self.sg, self.r = sg, np.random.default_rng(seed)

    def p(self, q):
        return np.asarray(q, float) * [self.sg, 1, self.sg] + MID

    def n(self, q):
        return np.asarray(q, float) * [self.sg, 1, self.sg]

    def sheet(self, b, P, U, tint):
        """Points P (rows upwards), uv U (rows, columns - 1, left and right end), tint per point"""
        nv, nu = P.shape[:2]
        N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)).reshape(-1, 3)
        i = np.arange(nv * nu).reshape(nv, nu)
        Q = [[i[v, u], i[v, u + 1], i[v + 1, u + 1], i[v + 1, u]] for v in range(nv - 1) for u in range(nu - 1)]
        W = [[U[v, u, 0], U[v, u, 1], U[v + 1, u, 1], U[v + 1, u, 0]] for v in range(nv - 1) for u in range(nu - 1)]
        b.add(self.p(P.reshape(-1, 3)), Q, W, self.n(N), np.concatenate([tint, np.zeros(tint.shape[:2] + (1,))], 2).reshape(-1, 4))

    def quad(self, b, P, uv, n, tint):
        b.add(self.p(P), [[0, 1, 2, 3]], [uv], self.n(np.tile(n, (4, 1))), tuple(np.clip(tint, 0, 1)) + (0,))


def bale(b, s, x0, x1, k, kind, dye, part=(0, 1), top=False):
    """Soft block of layer k from x0 to x1: its front, its end where the stack ends (the two halves overlap), its upper side if nothing lies on it.
    part = piece of the 0.8 m long picture that its front shows"""
    r, w = s.r, x1 - x0
    R, J = 0.034, 0.030                                      # rounding of its edges, depth of the joints
    y0, y1 = DECK + LAY * k, DECK + LAY * (k + 1)
    left, right = x0 < 0.01 - HX, x1 > HX - 0.01
    ties = [x0 + w * (t / 0.8 - part[0]) / (part[1] - part[0]) for t in ((0.2, 0.61) if kind == 'fold' else (0.19, 0.60))]
    ties = [t for t in ties if x0 + 2.5 * R < t < x1 - 2.5 * R] if kind == 'fold' else [x0 + w / 2]
    c = [(-HX, -0.01, None, 0.0), (-HX, HZ - R, None, 1 - R / HZ), (-HX + 0.3 * R, HZ - 0.3 * R, 0.0, 1.0)] if left else [(x0, HZ - J, 0.0, None)]
    c += [(x, HZ, (x - x0) / w, None) for x in [x0 + R] + ties + [x1 - R]]
    c += [(HX - 0.3 * R, HZ - 0.3 * R, 1.0, 0.0), (HX, HZ - R, None, R / HZ), (HX, -0.01, None, 1.0)] if right else [(x1, HZ - J, 1.0, None)]
    n = len(c)
    P, U = np.empty((4, n, 3)), np.empty((4, n - 1, 2, 2))
    edge = [j for j in range(n) if c[j][2] is not None and c[j][3] is not None]      # its upright edges
    dz, dx, turn, fat = r.uniform(-0.011, 0.005), r.uniform(-0.016, 0.002), r.uniform(-0.007, 0.007), r.uniform(0.003, 0.010)
    for j, (x, z, f, e) in enumerate(c):
        tie = x in ties and kind == 'fold'
        for i, y in enumerate((y0, y0 + R, y1 - R, y1)):
            rim = i in (0, 3)
            q = V(x, y, z + dz + turn * x / 0.4)
            d = -J * (0.6 if {j - 1, j + 1} & set(edge) else 1) if rim else fat * (0.15 if tie else 1)
            if k == i == 0:                                  # it lies flat on its boards: one must not look through beside it
                d = 0.004 - (dx if f is None else 0)
            if f is None:
                q[0] += np.sign(x) * (d + dx)
            elif e is None:
                q[2] += d
            else:
                q += V(np.sign(x), 0, 1) * d * 0.72 + V(np.sign(x) * dx, 0, 0)
            if tie:
                q[1] += (-1 if i > 1 else 1) * 0.010
            P[i, j] = q + r.normal(0, 0.0026, 3) * [1, 0.5, 1]
    for j in edge:                                           # in the joints they go in as far as the sides beside them
        P[::3, j] = (P[::3, j - 1] + P[::3, j + 1]) / 2 + V(np.sign(c[j][0]), 0, 1) * 0.007
    for j in range(n - 1):
        g, h = c[j], c[j + 1]
        for i, y in enumerate((0, R / LAY, 1 - R / LAY, 1)):
            if g[2] is None or h[2] is None:
                U[i, j] = cell(kind + 'end', g[3], y), cell(kind + 'end', h[3], y)
            else:
                U[i, j] = [cell(kind, part[0] + (part[1] - part[0]) * q[2], y) for q in (g, h)]
    T = np.clip(dye * r.uniform(0.90, 1.06, (4, n, 1)) * r.normal(1, 0.02, (4, n, 3)), 0, 1)
    if k == 0:                                               # red dust of the yard
        T[:2] *= [[[0.86, 0.74, 0.66]], [[0.95, 0.90, 0.86]]]
    s.sheet(b, P, U, T)
    if top:
        q = P[3, [j for j in range(n) if c[j][2] is not None]]
        x = np.clip(q[:, 0], x0, x1)
        P = np.stack([q, np.stack([x, np.full(len(x), y1 + 0.006), np.full(len(x), HZ * 0.55)], 1), np.stack([x, np.full(len(x), y1), np.zeros(len(x))], 1)])
        f = (x - x0) / w
        U = np.array([[(cell(kind + 'end', f[j], v), cell(kind + 'end', f[j + 1], v)) for j in range(len(f) - 1)] for v in (0, 0.45, 1)])
        s.sheet(b, P, U, np.broadcast_to(dye, P.shape))


def bolt(b, pr, s, x0, x1, layer, deep, which, dye, arc, seg, end, face, at=None):
    """Rolled length of printed cloth along x. layer = height in layers, deep = place in the depth (0 front, 1 behind it), arc = part of its
    skin that shows, degrees from the front upwards; end = the side whose end shows (-1, 1), face = picture of the end, at = where its print begins"""
    r = s.r
    y, z, ry, rz = DECK + LAY * layer, HZ * (0.75 - 0.5 * deep) + r.uniform(-0.008, 0.003), LAY / 4, HZ / 4
    f = lambda a: 1 / (np.abs(np.cos(a)) ** 2.5 + np.abs(np.sin(a)) ** 2.5) ** 0.4      # pressed a little square by its neighbours
    a = np.radians(np.linspace(*(arc or (0, 0)), seg + 1))
    q = np.stack([z + rz * f(a) * np.cos(a), y + ry * f(a) * np.sin(a)], 1)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]) / 2.05
    u0, u1, v0, v1 = parts.cell(which)
    v = r.uniform(0.08, 0.7)
    v = v0 + (v1 - v0) * ((v if at is None else at) + d)
    x0, x1 = x0 + r.uniform(0, 0.008), x1 - r.uniform(0, 0.008)
    P = np.array([[V(x, t[1], t[0]) for x in (x0, x1)] for t in q])
    N = np.array([[V(0, math.sin(t), math.cos(t))] * 2 for t in a])
    i = np.arange(2 * len(a)).reshape(-1, 2)
    if seg:
        pr.add(s.p(P.reshape(-1, 3)), [[i[k, 0], i[k, 1], i[k + 1, 1], i[k + 1, 0]] for k in range(seg)], [[(u0, v[k]), (u1, v[k]), (u1, v[k + 1]), (u0, v[k + 1])] for k in range(seg)],
               s.n(N.reshape(-1, 3)), (0.95, 0.95, 0.95, 0))
    n = 8 if seg else 4                                      # those in the second row fill their gap: the corners of the picture are dark
    a = (np.arange(n) + 0.5) / n * 2 * np.pi
    k, x = (1.05 * f(a), 0.541) if seg else (1.41, 0.707), x0 if end < 0 else x1
    O = np.stack([np.full(n, x), y + ry * k[0] * np.sin(a), z + rz * k[0] * np.cos(a)], 1)
    T = np.array([[0, i, i + 1] for i in range(1, n - 1)])
    w = cell(face, 0.5 - end * k[1] * np.cos(a), 0.5 + k[1] * np.sin(a))
    b.add(s.p(O), None, None, s.n(np.tile([end, 0, 0], (n, 1))), tuple(np.clip(dye, 0, 1)) + (0,), T, w[T])


def pallet(b, s):
    """Boards across two beams"""
    r, n = s.r, 8
    e = np.linspace(-HX, HX, n + 1)
    for i in range(n):
        x0, x1, y0, y1, z, k, o = e[i] + 0.007, e[i + 1] - 0.007, 0.097, DECK + r.uniform(-0.004, 0.003), HZ + r.uniform(-0.012, 0.008), r.uniform(0.75, 1.12), r.random(2)
        w = lambda h: np.array([o, o + [0.16, 0], o + [0.16, h], o + [0, h]])
        s.quad(b, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], w(0.03), (0, 0.15, 1), WOOD * k * 0.9)
    X, z0, z1, k = HX - 0.02, HZ - 0.115, HZ - 0.018, WOOD * 0.85
    s.quad(b, [(-HX, DECK, HZ), (HX, DECK, HZ), (HX, DECK, HZ - 0.05), (-HX, DECK, HZ - 0.05)], [(0.4, 0.1), (0.4, 1.7), (0.45, 1.7), (0.45, 0.1)], (0, 1, 0.2), k)
    s.quad(b, [(-X, 0, z1), (X, 0, z1), (X, 0.097, z1), (-X, 0.097, z1)], [(0.1, 0.1), (0.1, 1.35), (0.18, 1.35), (0.18, 0.1)], (0, 0, 1), k)
    for g in (1, -1):
        s.quad(b, [(g * X, 0, z1), (g * X, 0, z0), (g * X, 0.097, z0), (g * X, 0.097, z1)][::g], [(0, 0), (0.08, 0), (0.08, 0.08), (0, 0.08)], (g, 0, 0), k)
        s.quad(b, [(g * HX, 0.097, HZ - 0.004), (g * HX, 0.097, 0), (g * HX, DECK, 0), (g * HX, DECK, HZ - 0.004)][::g], [(0.3, 0), (0.3, 0.27), (0.33, 0.27), (0.33, 0)], (g, 0.1, 0), k)
        s.quad(b, [(g * (HX - 0.10), 0, z0), (g * (HX - 0.10), 0, 0), (g * (HX - 0.10), 0.097, 0), (g * (HX - 0.10), 0.097, z0)][::g], [(0, 0), (0.1, 0), (0.1, 0.05), (0, 0.05)], (g, 0, 0), k * 0.12)     # dark between the beams


def core(b, s):
    """What one sees in the gaps between the bales: dark"""
    x, z, y0, y1 = HX - INNER, HZ - INNER, 0.10, TOP - INNER
    s.quad(b, [(-x, y0, z), (x, y0, z), (x, y1, z), (-x, y1, z)], cell('top', V(0.4, 0.6, 0.6, 0.4), V(0.4, 0.4, 0.6, 0.6)), (0, 0, 1), IVORY * 0.03)
    s.quad(b, [(x, y0, z), (x, y0, -z), (x, y1, -z), (x, y1, z)], cell('top', V(0.4, 0.6, 0.6, 0.4), V(0.4, 0.4, 0.6, 0.6)), (1, 0, 0), IVORY * 0.03)


def lashing(b, x, seed, hid=()):
    """A rope round the whole stack: half a tube, two faces wide. hid = pieces that lie under the thrown cloth"""
    r, R = np.random.default_rng(seed), 0.0115
    half = [None, (HZ - 0.006, 0.004), (HZ + 0.012, DECK + LAY * 0.45), (HZ + 0.008, DECK + LAY * 1.7), (HZ + 0.010, DECK + LAY * 2.5), (HZ + 0.010, DECK + LAY * 3.5), (HZ + 0.006, DECK + LAY * 4.4), (HZ - 0.030, TOP + 0.006), (HZ * 0.5, TOP + 0.004)]
    P = np.array([V(0, y, z) for z, y in half[1:]] + [V(0, y, -z) for z, y in half[:0:-1]])
    P[:, 0] = x + np.cumsum(r.normal(0, 0.004, len(P)))
    n = np.array([(0, 0, 1)] * 6 + [(0, 0.8, 0.6), (0, 1, 0.1)] + [(0, 1, -0.1), (0, 0.8, -0.6)] + [(0, 0, -1)] * 6, float)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    t = np.gradient(P, axis=0)
    e = np.cross(t, n)
    e /= np.linalg.norm(e, axis=1, keepdims=True)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]) / 0.36
    Q = np.stack([P - e * R, P + n * R * 1.1, P + e * R], 1) + MID
    N = np.stack([n * 0.35 - e, n, n * 0.35 + e], 1)
    i = np.arange(len(P) * 3).reshape(-1, 3)
    F, W = [], []
    for k in range(len(P) - 1):
        for j in range(0 if k in hid else 2):
            F.append([i[k, j], i[k, j + 1], i[k + 1, j + 1], i[k + 1, j]])
            W.append([(d[k], 0.26 + 0.12 * j), (d[k], 0.38 + 0.11 * j), (d[k + 1], 0.38 + 0.11 * j), (d[k + 1], 0.26 + 0.12 * j)])
    b.add(Q.reshape(-1, 3), F, W, N.reshape(-1, 3), (0.80, 0.78, 0.74, 0))


def thrown():
    """A printed length thrown over the stack, an end on either side"""
    n, w, a, c = 13, 0.66, HZ + 0.56, HZ + 0.40              # width, how far it reaches to the front and to the back
    z = np.linspace(a, -c, 34)
    x = np.linspace(-w / 2, w / 2, n)
    Z, X = np.meshgrid(z, x, indexing='ij')
    t = math.radians(7)
    P = np.stack([0.40 + X * math.cos(t) + Z * math.sin(t), TOP + 0.035 + 0.022 * np.sin(X * 23 + Z * 2) * np.clip((np.abs(Z) - HZ + 0.06) / 0.2, 0, 1), 0.03 + Z * math.cos(t) - X * math.sin(t)], -1) + MID
    u0, u1, v0, v1 = parts.cell(1)
    U = np.stack(np.meshgrid(np.linspace(0, 1, n) * (u1 - u0) + u0, v0 + (v1 - v0) * (a - z) / 2.05), -1)
    under = geo.box('under', MID - V(HX - 0.012, -0.2, HZ - 0.004), MID + V(HX - 0.012, TOP - 0.002, HZ - 0.004), None, 0.03)
    o = fs.cloth('bale_cloth', P, U, (np.abs(Z) < 0.10) & (np.abs(X) < 0.12), bpy.data.materials['print'], frames=110, stiff=9, bend=0.5, colliders=(under,), seed=3, tris=92, key='e')
    geo.remove(under)
    top = TOP - 0.10
    geo.wind(o, lambda p, q: 0.14 * np.clip((top - p[:, 1]) / 0.4, 0, 1))
    geo.settint(o, (1, 1, 1, 0))
    return geo.tag(o, fl=2)


def stack():
    mat.make('bale', parts.B + 'bale', (1.5, 1.5, 1.5))
    b, pr, w, rp = (fs.Build(n, bpy.data.materials[m], i) for i, (n, m) in enumerate((('bales', 'bale'), ('bale_bolts', 'print'), ('bale_wood', 'timber'), ('bale_ropes', 'craft'))))
    for sg in (1, -1):
        s, c = Side(sg, 7 + sg), (lambda a, z: a if sg > 0 else z)
        bale(b, s, -HX, 0, 0, 'wrap', SACK * 0.96)
        bale(b, s, 0, HX, 0, 'wrap', SACK * 0.88)
        bale(b, s, -HX, -0.27, 1, 'fold', c(MADDER, SAFF), (0.0, 0.66))
        bolt(b, pr, s, -0.265, HX - 0.01, 1.25, 0, c(7, 5), c(INDIGO, INDIGO), (-75, 75), 4, 1, 'roll')
        bolt(b, pr, s, -0.265, HX - 0.01, 1.75, 0, c(2, 1), c(SAFF, MADDER), (-75, 75), 4, 1, 'roll2', c(None, 0.02))      # its two stripes only
        bolt(b, pr, s, -0.265, HX - 0.03, 1.25, 1, 4, c(IVORY, SAFF), None, 0, 1, 'roll3')
        bolt(b, pr, s, -0.265, HX - 0.02, 1.75, 1, 4, c(MADDER, IVORY), None, 0, 1, 'roll')
        bale(b, s, -HX, 0, 2, 'fold', c(INDIGO, MADDER))
        bale(b, s, 0, HX, 2, 'fold', c(SAFF, IVORY))
        bale(b, s, -HX, -0.40, 3, 'fold', c(SAFF, INDIGO), (0.5, 1.0))
        bale(b, s, -0.40, 0.40, 3, 'wrap', c(IVORY, SACK * 1.1))
        bale(b, s, 0.40, HX, 3, 'fold', c(MADDER, SAFF), (0.0, 0.5))
        bolt(b, pr, s, 0.01 - HX, 0.265, 4.25, 0, c(0, 6), c(SAFF, INDIGO), (-75, 75), 4, -1, 'roll2')
        bolt(b, pr, s, 0.01 - HX, 0.265, 4.75, 0, c(6, 1), c(INDIGO, MADDER), (-75, 165), 6, -1, 'roll')
        bolt(b, pr, s, 0.03 - HX, 0.265, 4.25, 1, 4, c(MADDER, IVORY), None, 0, -1, 'roll')
        bolt(b, pr, s, 0.02 - HX, 0.265, 4.75, 1, c(5, 0), c(IVORY, SAFF), (15, 165), 4, -1, 'roll3')
        bale(b, s, 0.27, HX, 4, 'fold', c(IVORY, INDIGO), (0.34, 1.0), top=True)
        pallet(w, s)
        core(b, s)
    lashing(rp, -0.47, 1)
    lashing(rp, 0.50, 2, range(4, 10))
    return [q.done(fl=2) for q in (b, pr, w, rp)] + [thrown()]


# ------------------------------------------------------------------ its light

FLOOR = np.array([[0.0, -18.73], [18.75, 0.0], [300.55, 761.51]])      # x, z, 1 -> texel of the paving in lm.jpg, read from the finished scene.bin
D = 46.0                                                     # texels per metre on the stack, the court has 18.7
CHART = {'+z': (681, 840.2), '-z': (759, 840.2), '+x': (837, 840.2), '-x': (873, 840.2), 'top': (842, 937.5), 'cloth': (922, 937.5), 'rope': (957, 937.5)}      # corners in two empty rectangles
FREE = ((680, 840, 912, 928), (840, 936, 1024, 1024))        # these, in whole blocks of the picture


def charts(O):
    """Triangles of the stack with their places in the light map (texels, y down) -> parts as bake.add_parts wants them, those that measure light in 'ok'"""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for o in O:
        for p in bake._faces(o, dg):
            P = p['pos'].astype(float) - MID
            T = P.reshape(-1, 3, 3)
            n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
            n /= np.linalg.norm(n, axis=1, keepdims=True)
            m = np.abs(T.mean(1))
            low = (np.abs(T[:, :, 1] - DECK).max(1) < 0.02) | (m[:, 0] < HX - INNER + 0.001) & (m[:, 2] < HZ - INNER + 0.001) & (np.abs(n).max(1) > 0.999)       # top of the pallet and dark core borrow their light
            up = (n[:, 1] > 0.5) & (m[:, 1] > TOP - 0.11) | (m[:, 1] > TOP - LAY / 2 + 0.01) & (m[:, 2] < 0.24) & o.name.startswith('bale_bolts')
            ax = np.where(up, 1, np.where((np.abs(n[:, 0]) > np.abs(n[:, 2])) & (m[:, 0] > HX - 0.11) & ~low, 0, 2))       # seen from above, from an end, from a long side
            if o.name.startswith('bale_cloth'):
                q = (p['uv'] - [parts.cell(1)[0], parts.cell(1)[2]]) / [parts.cell(1)[1] - parts.cell(1)[0], parts.cell(1)[3] - parts.cell(1)[2]] * [0.66, 2.05]
                q[:, 1] -= q[:, 1].min()
                L, ok = CHART['cloth'] + q * D, np.ones(len(T), bool)            # as it lay on the table
            elif o.name.startswith('bale_ropes'):
                s = np.where(P[:, 2] > 0, 2 * TOP - P[:, 1], P[:, 1])       # up the back, over the top and down the front
                q = np.stack([np.where(P[:, 0] > 0, 5.0, 0.0) + 1.5 + np.clip((P[:, 0] - np.where(P[:, 0] > 0, 0.50, -0.47)) / 0.0115, -1, 1), (s + np.where(P[:, 2] > 0, 0.68, 0)) * 19], 1)
                L, ok = CHART['rope'] + q, np.ones(len(T), bool)
            else:
                a = np.repeat(ax, 3)
                sg = np.repeat(np.where(ax == 0, np.sign(n[:, 0]), np.sign(T[:, :, 2].mean(1))), 3)
                h = np.where(a == 2, P[:, 0] * sg + 0.815, np.where(a == 0, 0.355 - P[:, 2] * sg, P[:, 0] + 0.815))
                v = np.where(a == 1, P[:, 2] + 0.355, 1.905 - P[:, 1])
                c = np.array([[CHART['-x'], CHART['+x']], [CHART['top'], CHART['top']], [CHART['-z'], CHART['+z']]])[a, (sg > 0).astype(int)]
                L, ok = c + np.stack([h, v], 1) * D, ~low
            f = np.array(FREE, float)[(L[:, 1] > 932).astype(int)]
            L = np.clip(L, f[:, :2] + 0.5, f[:, 2:] - 0.5)
            p.update(px=L, luv=np.stack([L[:, 0], 1024 - L[:, 1]], 1) / 1024, ok=ok, kind='static', fl=int(o.get('fl', 2)), lm='own')
            out.append(p)
    return out


def open_court():
    """The finished court with its lights; its pictures come from the game folder"""
    O = court.load(os.path.join(fs.TMP, 'scene_k.blend'))
    for im in bpy.data.images:
        f = os.path.join(mat.OUT, parts.B, os.path.basename(im.filepath))
        if im.filepath and os.path.exists(f):
            im.filepath = f
            im.reload()
    court.sky_light()
    court.lamps()
    for o in O:
        if o.get('ride') or o.get('grp') == 'stains' or o.get('gone'):
            o.hide_render = True
        if o.name.startswith('lotus'):
            o.visible_shadow = False
    return O


class Target:
    """What bake.light needs to know of a layout"""
    size, sun_mult, cards = 1024, 2, None

    def __init__(self, ps):
        self.parts = [dict(pos=p['pos'][m], nrm=p['nrm'][m], luv=p['luv'][m], lm='own') for p, m in ((p, np.repeat(p['ok'], 3)) for p in ps) if m.any()]


def light(spp=256, sun=32):
    O = open_court()
    S = stack()
    k = dict(sun=(tuple(court.SUN), court.SUNC), spp=spp, sun_spp=sun)
    out = {}
    smooth = lambda s: np.clip(rend.denoise_map(np.repeat(s[..., None], 3, 2)), 0, 1).mean(2).astype(np.float32)
    r = bake.light(Target(charts(S)), **k)
    out.update(L=r['L'].astype(np.float32), S=smooth(r['S']), ok=r['ok'])
    f = []
    for p in bake._faces([o for o in O if o.name == 'floor'][0], bpy.context.evaluated_depsgraph_get()):
        T = p['pos'].reshape(-1, 3, 3).astype(float)
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        ok = (n[:, 1] > 0.6 * np.linalg.norm(n, axis=1)) & (np.abs(T[:, :, 0] + 0.9).max(1) < 5.4) & (np.abs(T[:, :, 2] + 0.5).max(1) < 5.0)
        L = np.c_[p['pos'][:, [0, 2]], np.ones(len(p['pos']))] @ FLOOR
        f.append(dict(p, ok=ok, luv=np.stack([L[:, 0], 1024 - L[:, 1]], 1) / 1024))
    for i in (1, 0):                                         # the paving with the stack, then without it
        for o in S:
            o.hide_render = not i
        r = bake.light(Target(f), **k)
        out.update({'FL%d' % i: r['L'].astype(np.float32), 'FS%d' % i: smooth(r['S'])})
    np.savez_compressed(os.path.join(fs.TMP, 'bales.npz'), **out)


def untouched(f):
    """A picture of the court as it was before the stack came; kept in SAFFRON_TMP by the first export"""
    a = os.path.join(fs.TMP, f.replace('.', '0.'))
    if not os.path.exists(a):
        shutil.copy(os.path.join(mat.OUT, parts.B, f), a)
    return a


def patch(f, new, blocks):
    """Write picture f with new texels (0..255) in some blocks of 8 x 8 (rows, columns); all others keep their data bit for bit"""
    was, now = untouched(f), os.path.join(mat.OUT, parts.B, f)
    j = Jpeg(was)
    for y, x in zip(*np.nonzero(blocks)):
        j.put(x * 8, y * 8, np.clip(np.round(new[y * 8:y * 8 + 8, x * 8:x * 8 + 8]), 0, 255))
    j.save(now)
    d = np.abs(np.asarray(Image.open(now)).astype(int) - np.asarray(Image.open(was)))
    d = d.reshape(d.shape[0], d.shape[1], -1).max(-1)[~np.repeat(np.repeat(blocks, 8, 0), 8, 1)]
    print('%s: %d of %d blocks new, largest change of a texel in the others %d, %d -> %d bytes' % (f, blocks.sum(), blocks.size, d.max(), os.path.getsize(was), os.path.getsize(now)))


def shared(tex, mats, base):
    """The list of pictures in another order: the loader draws what comes from several files together if the materials are the same word for word,
    and that includes their places in this list"""
    was = {m['name']: m for f in ('scene.bin', 'scene2.bin') for m in sfa.load(base + f)[0]['mats']}
    out = {was[m['name']][k]: tex[m[k]] for m in mats if m['name'] in was for k in 'an'}
    for m in mats:
        if m['name'] not in was:
            i = min(i for i in range(0, 99, 2) if i not in out)
            out.update({i: tex[m['a']], i + 1: tex[m['n']]})
    for m in mats:
        m['a'], m['n'] = ([i for i in out if out[i] == tex[m[k]]][0] for k in 'an')
    return [out.get(i, tex[0]) for i in range(max(out) + 1)], mats


def export():
    """scene3.bin with the stack; its light in free blocks of lm.jpg and sun.jpg, its shadow in the blocks of the paving around it"""
    B, R = os.path.join(mat.OUT, parts.B), np.load(os.path.join(fs.TMP, 'bales.npz'))
    rend.reset()
    parts.materials()
    w, names = sfa.Writer(), []
    meshes = bake.add_parts(w, charts(stack()), names)
    tex, mats = shared(*bake.tex_doc(names), B)
    n = w.save(B + 'scene3.bin', dict(v=1, kind='scene', id='foundry', tex=tex, mats=mats, meshes=meshes, eye=[0, TOP + 1.0, 0]))      # reflections are photographed from above the stack
    print('scene3.bin: %d bytes, %d triangles' % (n, sum(m['ni'] for m in meshes) // 3))
    rng = sfa.load(B + 'scene.bin')[0]['lm']['range']
    for f, own, one, none, m in (('lm.jpg', R['L'], R['FL1'], R['FL0'], 1), ('sun.jpg', R['S'], R['FS1'], R['FS0'], 2)):
        old = np.asarray(Image.open(untouched(f))).astype(float)
        old = old.reshape(old.shape[0], old.shape[1], -1)
        one, none, own = (a.reshape(old.shape[:2] + (-1,)) for a in (one, none, own))
        # the paving: old light times what the stack takes away and gives, nothing where that is only noise
        k = (one + 0.004) / (none + 0.004) if m == 1 else np.where(none > 0.03, np.clip(one / np.maximum(none, 0.03), 0, 1), 1)
        Y, X = (np.mgrid[0:len(old), 0:len(old)] + 0.5) / m
        c = V(0, 0, 1) @ FLOOR
        edge = np.clip((4.2 * 18.74 - np.maximum(np.abs(X - c[0]), np.abs(Y - c[1]))) / 10, 0, 1)
        d = gaussian_filter(np.abs(k - 1).max(-1) * edge, 1.5 * m)
        k = 1 + (k - 1) * (edge * img.smooth(0.008, 0.03, d))[..., None]
        new = old * (k ** (1 / 2.2) if m == 1 else k)
        put = np.abs(new - old).max(-1).reshape(len(old) // 8, 8, len(old) // 8, 8).max((1, 3)) > 1.5
        for x0, y0, x1, y1 in np.array(FREE) * m:           # the stack: the court was brightened by FILL when its light was written
            new[y0:y1, x0:x1] = 255 * (np.clip(own[y0:y1, x0:x1] * court.FILL[''] / rng, 0, 1) ** (1 / 2.2) if m == 1 else own[y0:y1, x0:x1])
            put[y0 // 8:y1 // 8, x0 // 8:x1 // 8] = True
        patch(f, new, put)


VIEWS = {'a': ((-1.3, 1.62, 2.6), (0.1, 0.88, 0.2)), 'b': ((2.6, 1.62, 1.6), (0, 0.88, 0.1)), 'c': ((1.4, 1.62, -2.3), (0, 0.88, 0.1)), 't': ((3.2, 2.75, 2.8), (0, 1.0, 0.1)), 'n': ((0.4, 1.62, 1.75), (0.3, 1.0, 0.3)), 'e': ((-2.2, 1.62, -0.4), (0, 0.9, 0.1))}


def look(names, w=760, h=640, spp=6, where=''):
    """The stack alone, or (where='court') in the court"""
    if where:
        open_court()
    else:
        rend.reset()
        parts.materials()
    O = stack()
    print('  '.join('%s %d' % (o.name, geo.tris(o)) for o in O), ' all', sum(geo.tris(o) for o in O))
    if where:
        for n in names or ('a', 'b'):
            rend.camera(*VIEWS[n], 60)
            img.save_jpg(os.path.join(fs.TMP, 'court_%s.jpg' % n), court.compose(rend.frame(w, h, spp, extra=('z',)), *VIEWS[n], 60), 90, 0)
        return
    geo.mesh('ground', [(-6, 0, 6), (6, 0, 6), (6, 0, -6), (-6, 0, -6)], [[0, 1, 2, 3]], parts.M['stone'], m=2.0)
    rend.world_color((0.62, 0.68, 0.86), 0.8)
    rend.sun(tuple(court.SUN), court.SUNC, 1.2)
    for n in names or ('a', 'b'):
        rend.camera(*VIEWS[n], 60)
        img.save_jpg(os.path.join(fs.TMP, 'bales_%s.jpg' % n), img.display(rend.frame(w, h, spp)['rgb'], court.ENV['exposure']), 90, 0)


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if '=' not in x] or ['look']
    kw = dict(x.split('=', 1) for x in sys.argv[1:] if '=' in x)
    t = time.time()
    if a[0] == 'page':
        page()
    elif a[0] == 'look':
        look(a[1:], int(kw.get('w', 760)), int(kw.get('h', 640)), int(kw.get('spp', 6)), kw.get('in', ''))
    elif a[0] == 'light':
        light(int(kw.get('spp', 256)), int(kw.get('sun', 32)))
    elif a[0] == 'export':
        export()
    print('%.1f s' % (time.time() - t))
