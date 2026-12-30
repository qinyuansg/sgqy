"""Pictures in cloth coordinates (metres): embossed weaves, leather, paper, cords, gold embroidery drawn as brush strokes."""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
from ff import img
from .surf import TAU, spline, ss, unit

BLACK = (.0355, .0305, .0325)
INDIGO = (.0340, .0330, .0660)
RED = (.41, .0335, .0335)
IVORY = (.655, .540, .435)
GOLD = (.68, .375, .165)                                                              # old gold thread, as measured in the line-up painting
SCARFRED = (.275, .0200, .0200), (.385, .0385, .0340), (.50, .092, .074)                 # hollows, ridges and worn edges of Ibis's scarf
VIOLET = (.125, .034, .212)
TAN = (.30, .185, .085)
SKIN = (.47, .235, .147)


class Tile:
    """Periodic height or value picture; w = size of the tile in metres"""

    def __init__(s, H, w):
        s.H, s.w = np.asarray(H, np.float32), float(w)
        s.P = np.pad(s.H, 2, mode='wrap')

    def at(s, x, y):
        n = s.H.shape[0]
        i, j = (np.asarray(x) / s.w % 1) * n - .5, (np.asarray(y) / s.w % 1) * n - .5
        return map_coordinates(s.P, [j + 2, i + 2], order=1, mode='nearest')


def noise(w, cells, seed=0, octaves=5, size=512, gain=.55):
    """Cloudy values around 0.5"""
    return Tile(np.clip(.5 + 1.1 * img.noise(size, cells, seed, octaves, gain), 0, 1), w)              # the library's noise lies around 0


def slope(h, m, e=0.0006):
    """Slopes of a height function h(x, y) in metres"""
    x, y = m[:, 0], m[:, 1]
    return np.stack([(h(x + e, y) - h(x - e, y)) / (2 * e), (h(x, y + e) - h(x, y - e)) / (2 * e)], 1)


def turing(lam, w=0.30, n=256, angles=(0, 90, 45, -45), patch=0.045, seed=0, sharp=0.5, it=40, gain=2.6, wob=0.25):
    """Embossed maze: ribs with period lam (m) that run in patches of different directions and join where the patches meet"""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n, w / n)
    fx, fy = np.meshgrid(f, f)
    fr, fa = np.hypot(fx, fy), np.arctan2(fy, fx)
    k = max(2, int(round(w / patch)))
    # patches: nearest of jittered centres, each with its own direction
    c = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2).astype(float)
    c = (c + .5 + rng.uniform(-.38, .38, c.shape)) / k * w
    d = rng.integers(0, len(angles), len(c))
    X, Y = np.meshgrid((np.arange(n) + .5) * w / n, (np.arange(n) + .5) * w / n)
    best, own = np.full((n, n), 1e9), np.zeros((n, n), int)
    for (cx, cy), q in zip(c, d):
        dx, dy = (X - cx + w / 2) % w - w / 2, (Y - cy + w / 2) % w - w / 2
        r = np.maximum(np.abs(dx), np.abs(dy)) * .6 + np.hypot(dx, dy) * .4
        m = r < best
        best[m], own[m] = r[m], q
    x = rng.normal(0, 1, (n, n))
    ring = np.exp(-((fr * lam - 1) / .22) ** 2)
    K, M = [], []
    for i, a in enumerate(angles):
        t = math.radians(a) + math.pi / 2
        da = (fa - t + math.pi / 2) % math.pi - math.pi / 2
        K.append(ring * (wob + np.exp(-(da / .30) ** 2)))
        M.append(gaussian_filter((own == i).astype(float), lam / 5 / (w / n), mode='wrap'))
    for _ in range(it):
        F = np.fft.fft2(x)
        y = sum(np.fft.ifft2(F * kk).real * mm for kk, mm in zip(K, M))
        x = np.tanh(gain * y / (y.std() + 1e-9))
    x = np.tanh(x * (1 + 2 * sharp)) / np.tanh(1 + 2 * sharp)
    x = gaussian_filter(x, .0007 / (w / n), mode='wrap')
    return Tile((x - x.min()) / (x.max() - x.min()), w)


def crepe(lam=.0062, w=.30, n=256, angles=(-60, -35, -10, 15, 40, 65), patch=.05, long=2.4, seed=0, gain=1.1, main=None):
    """Hand-woven crepe: short broken ridges about lam apart whose direction drifts over the cloth. main = angle that is seen more often"""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(n, w / n)
    fx, fy = np.meshgrid(f, f)
    fr, fa = np.hypot(fx, fy), np.arctan2(fy, fx)
    A = np.radians(np.asarray(angles, float))
    z = gaussian_filter(rng.normal(0, 1, (n, n)), patch / (w / n) / 2.2, mode='wrap')
    r = np.argsort(np.argsort(z.ravel())).reshape(n, n) / (n * n - 1.0)                     # evenly spread 0..1: which direction rules here
    if main is not None:
        r = np.interp(r, [0, .25, .75, 1], [0, main - .12, main + .12, 1])
    x = np.zeros((n, n))
    for i, a in enumerate(A):
        m = np.exp(-(((r * (len(A) - 1) - i) / .62) ** 2))
        t = a + math.pi / 2
        c, o = np.cos(fa - t) * fr, np.sin(fa - t) * fr                                     # across and along the ridges
        K = np.exp(-(((np.abs(c) * lam - 1) / .30) ** 2)) * np.exp(-((o * lam * long) ** 2))
        x += np.fft.ifft2(np.fft.fft2(rng.normal(0, 1, (n, n))) * K).real / math.sqrt((K ** 2).mean()) * m
    x = np.tanh(gain * x / x.std())
    return Tile((x - x.min()) / (x.max() - x.min()), w)


def hatch(w=.18, cell=.0105, lam=.0032, L=.0150, bend=None, m=(2, 6), n=512, seed=0, layers=2, blur=.11, floor=30):
    """Hand-tooled pattern: loose groups of short parallel strokes that change direction from group to group; bend = (from, to) radius of nested arcs"""
    rng = np.random.default_rng(seed)
    q = 3
    im = Image.new('L', (n * q, n * q), floor)
    d = ImageDraw.Draw(im)
    s = n * q / w
    k = int(round(w / cell))
    for o in np.concatenate([rng.permutation(k * k) for _ in range(layers)]):
        c = (np.array([o % k, o // k]) + .5 + rng.uniform(-.55, .55, 2)) * w / k
        a = rng.uniform(0, TAU)
        u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        S = []
        num = int(rng.integers(*m))
        R = rng.uniform(*bend) if bend else rng.uniform(.6, 3.0) * L * 3
        for i in range(num):
            r = R + (i - (num - 1) / 2) * lam * rng.uniform(.92, 1.08)
            t = np.linspace(-L * rng.uniform(.30, .60), L * rng.uniform(.30, .60), 7) / R
            S.append((c + (v * np.cos(t)[:, None] + u * np.sin(t)[:, None]) * r - v * R, int(rng.uniform(130, 255)), rng.uniform(.42, .60)))
        for ox in (-w, 0, w):
            for oy in (-w, 0, w):
                f = lambda P: [tuple(p) for p in (P + (ox, oy)) * s]
                for P, g, z in S:                                                       # a groove beside every stroke cuts what lies below
                    d.line(f(P), fill=0, width=max(1, int(lam * 1.25 * s)), joint='curve')
                for P, g, z in S:
                    d.line(f(P), fill=g, width=max(1, int(lam * z * s)), joint='curve')
    H = np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255
    H = gaussian_filter(H, lam * blur / (w / n), mode='wrap')
    return Tile(np.clip((H - H.min()) / np.percentile(H - H.min(), 99), 0, 1), w)


def crackle(w=0.10, cells=26, seed=0, n=512, width=.09):
    """Old leather: flat grains with thin cracks between them"""
    a, b = img.worley(n, cells, seed, 1), img.worley(n, cells, seed, 2)
    d = (b - a)
    d = np.clip(d / (np.percentile(d, 95) * width * 6), 0, 1)
    return Tile(gaussian_filter(d, .8, mode='wrap'), w)


# ------------------------------------------------------------------ gold drawing

class Art:
    """A drawing on a flat piece: x0..x1, y0..y1 in metres"""

    def __init__(s, x0, y0, x1, y1, px=.0008):
        s.x0, s.y0, s.px = x0, y0, px
        s.w, s.h = int((x1 - x0) / px) + 1, int((y1 - y0) / px) + 1
        s.im = Image.new('L', (s.w, s.h), 0)
        s.d = ImageDraw.Draw(s.im)
        s.H = None

    def p(s, q):
        q = np.asarray(q, float)
        return (q - (s.x0, s.y0)) / s.px

    def stroke(s, pts, w0=.004, w1=None, w2=None, smooth=True, v=255):
        """Brush stroke, widths at start, middle and end"""
        pts = np.asarray(pts, float)
        if smooth and len(pts) > 2:
            P = spline(pts, step=.0012)
        else:                                                                           # straight pieces
            s0 = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
            q = np.unique(np.concatenate([np.linspace(0, s0[-1], max(12, int(s0[-1] / min(.0008, w0 * .4 + 1e-4)))), s0]))
            P = np.stack([np.interp(q, s0, pts[:, k]) for k in (0, 1)], 1)
        n = len(P)
        w1 = w0 if w1 is None else w1
        w2 = w1 if w2 is None else w2
        t = np.linspace(0, 1, n)
        r = np.interp(t, [0, .5, 1], [w0, w1, w2]) / 2 / s.px
        q = s.p(P)
        for (x, y), a in zip(q, r):
            s.d.ellipse([x - a, y - a, x + a, y + a], fill=v)
        return P

    def blob(s, pts, v=255):
        s.d.polygon([tuple(x) for x in s.p(spline(pts, step=.0015, closed=True))], fill=v)

    def poly(s, pts, v=255):
        s.d.polygon([tuple(x) for x in s.p(pts)], fill=v)

    def done(s, blur=.0006):
        s.H = gaussian_filter(np.asarray(s.im, np.float32) / 255, blur / s.px)
        return s

    def at(s, x, y):
        if s.H is None:
            s.done()
        return map_coordinates(s.H, [(np.asarray(y) - s.y0) / s.px, (np.asarray(x) - s.x0) / s.px], order=1, mode='constant')

    # motifs ------------------------------------------------------

    def fans(s, cx, cy, r, rings=4, w=.0035, a0=200, a1=340, squash=1.0, hand=1.0, seed=None):
        """Concentric arcs (one wave of the old wave pattern), opening downwards by default (y runs down the piece); hand = how freely they are drawn"""
        rng = np.random.default_rng(int(abs(cx * 7919 + cy * 104729) * 1000) % 2 ** 31 if seed is None else seed)
        f1, f2 = rng.uniform(0, TAU, 2)
        for k in range(rings):
            q = r * (1 - k / rings * .82)
            c = rng.normal(0, 5, 2) * hand
            a = np.radians(np.linspace(a0 + 4 * hand + abs(c[0]), a1 - 4 * hand - abs(c[1]), 24))
            v = 1 + hand * (.022 * np.sin(2.1 * a + f1) + .016 * np.sin(4.3 * a + f2 + k * .4))    # a line drawn by hand
            z = w * (1 + hand * rng.uniform(-.22, .18))
            s.stroke(np.stack([cx + q * v * np.cos(a), cy + q * v * np.sin(a) * squash], 1), z * .45, z, z * .35)

    def waves(s, x0, x1, y0, y1, r, rings=4, w=.003, seed=0, step=.52):
        """Overlapping waves, drawn from far to near so that every fan covers the one behind"""
        rng = np.random.default_rng(seed)
        row = 0
        y = y0
        while y < y1 + r:
            x = x0 - r + (row % 2) * r
            while x < x1 + 2 * r:
                q = r * rng.uniform(.88, 1.12)
                cx, cy = x + rng.normal(0, r * .07), y + rng.normal(0, r * .06)
                a = np.radians(np.linspace(180, 360, 40))
                s.poly(np.stack([cx + q * np.cos(a), cy + q * np.sin(a)], 1), 0)
                s.fans(cx, cy, q, rings, w, 182, 358, seed=int(rng.integers(1 << 30)))
                x += 2 * r
            y += r * step
            row += 1

    def curl(s, x, y, r, turn=1, ang=0.0, w=.004, tail=1.2, loops=1.3):
        """Cloud curl: a spiral that runs out into a long wavy tail"""
        t = np.linspace(0, 1, 40)
        a = ang + turn * TAU * loops * t
        q = r * (.12 + .88 * t)
        P = np.stack([x + q * np.cos(a), y + q * np.sin(a)], 1)
        d = unit(P[-1] - P[-2])
        n = np.array([-d[1], d[0]]) * turn
        T = [P[-1] + d * r * tail * k + n * r * (.32 * math.sin(k * 3.6) - .1 * k) for k in (.3, .6, .9, 1.2)]
        s.stroke(np.concatenate([P, T]), w * .5, w, w * .35)

    def streams(s, P, n=3, gap=.009, w=.0035):
        """n parallel wavy lines along the path P"""
        P = spline(P, 40)
        d = unit(np.gradient(P, axis=0))
        m = np.stack([-d[:, 1], d[:, 0]], 1)
        for k in range(n):
            f = 1 - .16 * abs(k - (n - 1) / 2)
            q = P + m * (k - (n - 1) / 2) * gap
            a, b = int(40 * (1 - f) / 2), int(40 * (1 + f) / 2)
            s.stroke(q[a:b], w * .4, w, w * .4)

    def plume(s, x, y, r, ang, tail, n=4, gap=.0075, w=.0034, turn=1, seed=0, wave=.010, over=210):
        """Wave crest: nested arches round (x, y) whose one foot runs out into long wavy lines. ang = place on the circle (deg) where the lines leave, tail = their length"""
        rng = np.random.default_rng(seed)
        f1, amp = rng.uniform(0, TAU), wave
        for k in range(n):
            q = r - k * gap * rng.uniform(.92, 1.08)
            if q < gap * .4:
                break
            a = math.radians(ang) + turn * np.radians(np.linspace(0, over - 14 * k + rng.normal(0, 6), 22))
            q_ = q * (1 + .035 * np.sin(2.3 * a + f1 + .3 * k)) * np.interp(np.linspace(0, 1, 22), [0, .8, 1], [1, 1, .86])
            A = np.stack([x + q_ * np.cos(a), y + q_ * np.sin(a)], 1)
            d = unit(A[0] - A[1])
            m = np.array([-d[1], d[0]]) * turn
            l = tail * rng.uniform(.72, 1.0) * (1 - .09 * k)
            t = np.linspace(1, .12, 8)
            B = A[0] + d * (l * t)[:, None] + m * (amp * np.sin(t * 5.2 + .16 * k) * t ** .6 - .22 * l * t * t)[:, None]
            z = w * rng.uniform(.82, 1.12)
            s.stroke(np.concatenate([B, A]), z * .35, z, z * .45)

    def leaf(s, x, y, ang, L, B=.45, w=.0028, veins=3, full=.0):
        """Leaf outline with ribs; ang = direction from stem to tip"""
        c, n = np.array([math.cos(ang), math.sin(ang)]), np.array([-math.sin(ang), math.cos(ang)])
        o = np.array([x, y])
        t = np.linspace(0, 1, 9)
        f = np.sin(np.pi * t ** .8) * L * B / 2
        up, dn = o + c * (t * L)[:, None] + n * f[:, None], o + c * (t * L)[:, None] - n * f[:, None]
        if full:
            s.poly(np.concatenate([up, dn[::-1]]), int(255 * full))
        s.stroke(up, w * .6, w, w * .5)
        s.stroke(dn, w * .6, w, w * .5)
        s.stroke([o, o + c * L * .5, o + c * L * .92], w * .8, w * .7, w * .3)
        for k in range(1, veins + 1):
            q = k / (veins + 1)
            a = o + c * L * q
            h = np.interp(q + .16, t, f) * .8
            for sg in (1, -1):
                s.stroke([a, a + c * L * .16 + n * h * sg], w * .5, w * .4, w * .3, smooth=False)

    def spray(s, pts, leaf=.030, n=7, w=.0034, seed=0, flowers=2):
        """Painted spray: curved stem with solid leaves to both sides, a cluster at each end, few open flowers"""
        rng = np.random.default_rng(seed)
        P = np.asarray(s.stroke(pts, w * .7, w, w * .55))
        for k in range(n):
            i = min(max(int(len(P) * (.04 + .92 * k / max(n - 1, 1))), 1), len(P) - 2)
            d = P[i + 1] - P[i - 1]
            sg = 1 if k % 2 else -1
            a = math.atan2(d[1], d[0]) + sg * rng.uniform(.45, 1.0)
            if flowers and k in (n // 3, (2 * n) // 3 + 1):
                q = P[i] + leaf * .55 * np.array([math.cos(a), math.sin(a)])
                s.stroke([P[i], q], w * .5, w * .5, w * .4, smooth=False)
                s.blossom(*q, leaf * .46, w * .62, seed + k, full=.35)
            else:
                s.leaf(*P[i], a, leaf * rng.uniform(.75, 1.15), .44, w * .45, veins=0, full=.92)
        for end, i, j in ((P[-1], -1, -4), (P[0], 0, 3)):
            d = P[i] - P[j]
            a = math.atan2(d[1], d[0])
            for t in ((-.55, 0, .6) if i == -1 else (-.4, .5)):
                s.leaf(*end, a + t, leaf * rng.uniform(.7, 1.0), .42, w * .45, veins=0, full=.92)

    def blossom(s, x, y, r, w=.0028, seed=0, full=.0):
        rng = np.random.default_rng(seed)
        a0 = rng.uniform(0, TAU)
        for k in range(5):
            a = a0 + k * TAU / 5
            c = np.array([x + r * .55 * math.cos(a), y + r * .55 * math.sin(a)])
            q = [c + r * .46 * np.array([math.cos(a + b), math.sin(a + b)]) * (1 if abs(b) > 1.2 else 1.08) for b in np.linspace(-2.2, 2.2, 9)]
            if full:
                s.poly(np.concatenate([np.array(q), [[x, y]]]), int(255 * full))
            s.stroke(q, w * .7, w, w * .7)
            s.stroke([(x, y), (x + r * .42 * math.cos(a + .3), y + r * .42 * math.sin(a + .3))], w * .5, w * .4, w * .7, smooth=False)

    def sprig(s, x, y, ang, L, n=5, bend=.5, w=.004, leaf=.045, seed=0, blossoms=0, twig=True, B=.5):
        """Curved branch with leaves on both sides"""
        rng = np.random.default_rng(seed)
        P = [np.array([x, y])]
        a = ang
        for k in range(n + 1):
            P.append(P[-1] + L / (n + 1) * np.array([math.cos(a), math.sin(a)]))
            a += bend / (n + 1) + rng.normal(0, .16)
        P = np.array(P)
        C = s.stroke(P, w * 1.25, w, w * .5)
        for k in range(1, n + 2):
            i = min(len(C) - 2, int(len(C) * k / (n + 1.2)))
            d = C[i + 1] - C[i]
            h = math.atan2(d[1], d[0])
            sg = 1 if k % 2 else -1
            l = leaf * rng.uniform(.8, 1.2) * (1 - .25 * k / (n + 1))
            if k == n + 1:
                s.leaf(*C[-1], h, l, B, w * .72)
                break
            b = h + sg * rng.uniform(.7, 1.05)
            q = C[i] + l * .35 * np.array([math.cos(b), math.sin(b)])
            if twig:
                s.stroke([C[i], (C[i] + q) / 2 + rng.normal(0, .002, 2), q], w * .7, w * .6, w * .6)
            if blossoms and k % blossoms == 0:
                s.blossom(*(q + l * .3 * np.array([math.cos(b), math.sin(b)])), l * .5, w * .7, seed + k)
            else:
                s.leaf(*q, b + sg * .12, l, B, w * .72)
        return C

    def bloom(s, x, y, ang, r, w=.003, seed=0, full=.0):
        """Half open flower seen from the side: a fan of three or four lobes with fine ribs; ang = where it opens"""
        rng = np.random.default_rng(seed)
        o = np.array([x, y])
        d = lambda a: np.array([math.cos(a), math.sin(a)])
        n = rng.integers(3, 5)
        sp = rng.uniform(.62, .80)
        e = np.linspace(-sp, sp, n + 1)
        rim = []
        for i in range(n):
            q = r * rng.uniform(.88, 1.08)
            for t in np.linspace(0, 1, 7)[:-1 if i < n - 1 else None]:
                rim.append(o + d(ang + e[i] + (e[i + 1] - e[i]) * t) * q * (.80 + .22 * math.sin(math.pi * t) ** .6))
        if full:
            s.poly(np.concatenate([[o], np.array(rim)]), int(255 * full))
        s.stroke(np.array(rim), w * .6, w, w * .6)
        s.stroke([o, rim[0]], w * .7, w, w * .7)
        s.stroke([o, rim[-1]], w * .7, w, w * .7)
        for i in range(1, n):
            s.stroke([o + d(ang + e[i]) * r * .12, o + d(ang + e[i]) * r * .78], w * .6, w * .7, w * .5)
        for a in np.linspace(-sp * .8, sp * .8, n * 2):
            s.stroke([o + d(ang + a) * r * .22, o + d(ang + a + .04) * r * rng.uniform(.45, .68)], w * .35, w * .45, w * .2)
        s.stroke([o - d(ang) * r * .10, o + d(ang) * r * .06], w * 1.6, w * 2.0, w * 1.4)               # the calyx

    def plum(s, x, y, ang, L, seed=0, w=.0055, leaf=.04, depth=2):
        """Branch of a plum tree: slightly angular stem, twigs to both sides, half open flowers, buds and a few leaves at their ends"""
        rng = np.random.default_rng(seed)
        d = lambda a: np.array([math.cos(a), math.sin(a)])

        def line(p, a, l, bend, n=5, j=.10):
            P = [np.asarray(p, float)]
            for k in range(n):
                P.append(P[-1] + d(a) * l / n)
                a += bend / n + rng.normal(0, j)
            return np.array(P), a

        def end(p, a, wd, k):
            if k == 0:
                s.leaf(*p, a, leaf * rng.uniform(.8, 1.1), .50, wd * .8, veins=2, full=.30)
            elif k == 1:
                s.stroke([p, p + d(a) * leaf * .30], wd * 1.3, wd * 2.4, wd * .8)                    # bud
            else:
                s.bloom(*p, a, leaf * rng.uniform(.70, .95), max(wd * .85, .0018), int(rng.integers(1 << 30)), full=.22)

        def grow(p, a, l, wd, dep, top):
            P, e = line(p, a, l, rng.uniform(.15, .5) * rng.choice([-1, 1]), 5 if top else 3)
            C = s.stroke(P, wd * (1.15 if top else 1), wd * .85, wd * .55)
            end(C[-1], e, wd * .7, 2)
            if dep <= 0:
                return
            n = 4 if top else 2
            sg = rng.choice([-1, 1])
            for k in range(n):
                i = int(len(C) * (.22 + .66 * (k + rng.uniform(-.15, .15)) / max(n - 1, 1)))
                i = min(max(i, 1), len(C) - 2)
                h = math.atan2(*(C[i + 1] - C[i - 1])[::-1])
                b = h + sg * rng.uniform(.55, .95)
                q = l * rng.uniform(.26, .42) * (1 - .10 * k)
                if top and k in (0, 2) and dep > 1:
                    grow(C[i], b, q, wd * .62, dep - 1, False)
                else:
                    T, z = line(C[i], b, q * .8, -sg * .5, 3, .06)
                    D = s.stroke(T, wd * .60, wd * .52, wd * .42)
                    end(D[-1], z, wd * .55, (2, 0, 2, 1)[k % 4])
                sg = -sg
        grow((x, y), ang, L, w, depth, True)
