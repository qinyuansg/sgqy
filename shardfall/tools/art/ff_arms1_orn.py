"""Ornaments drawn as vectors in metres: plum branches, scrolls, clouds, cracks, leaves; and the canvas that puts them into a chart."""
import math
import numpy as np
from PIL import Image, ImageDraw
from ff_arms1 import spline, resample, unit, simplify, area2


def ribbon(p, w):
    """Outline polygon of a stroke with a width per point"""
    p = np.asarray(p, float)
    t = unit(np.gradient(p, axis=0))
    n = np.stack([-t[:, 1], t[:, 0]], 1) * np.asarray(w, float)[:, None] / 2
    return np.vstack([p + n, (p - n)[::-1]])


def petals(c, r, ang, fine=False, k=5, notch=0.50, seed=None):
    """Outline of a blossom; seed makes every petal a little different, as a brush does"""
    out = []
    rng = np.random.default_rng(int(abs(c[0] * 7919 + c[1] * 104729) * 1000) % (1 << 31) if seed is None else seed)
    q0 = rng.uniform(0.86, 1.06, k)
    da = rng.normal(0, 0.07, k)
    sq = rng.uniform(0.84, 1.0)                                    # seen a little from the side
    sa = rng.uniform(0, math.pi)
    for i in range(k):
        a = ang + 2 * math.pi * i / k + da[i]
        a1 = ang + 2 * math.pi * (i + 1) / k + da[(i + 1) % k]
        h = math.pi / k
        if fine:
            for t in np.linspace(-0.93, 0.93, 13):
                q = (1 - abs(t) ** 3.0 * 0.40) * (1 - 0.05 * math.exp(-(t / 0.16) ** 2))
                out.append((a + t * h, q * q0[i]))
            out.append(((a + a1) / 2 + (0 if i < k - 1 else 0), notch))
        else:
            out += [(a - 0.66 * h, 0.90 * q0[i]), (a, 1.0 * q0[i]), (a + 0.66 * h, 0.90 * q0[i]), ((a + a1) / 2, notch)]
    p = np.array([(r * q * math.cos(a), r * q * math.sin(a)) for a, q in out])
    e = np.array([math.cos(sa), math.sin(sa)])
    p = p + np.outer(p @ e, e) * (sq - 1)
    return p + np.asarray(c, float)


class Orn:
    def __init__(self):
        self.strokes, self.blooms, self.buds, self.leaves = [], [], [], []

    def solids(self, minw=0.0018, clip=None, margin=0.0, blooms=True):
        """Outlines that are cut into the mesh as real metal"""
        o = []
        lo, hi = (np.min(clip, 0) + margin, np.max(clip, 0) - margin) if clip is not None else (None, None)
        for p, w, main in self.strokes:
            if not main:
                continue
            k = np.flatnonzero(np.asarray(w) >= minw)
            if len(k) < 3:
                continue
            q = p[k[0]:k[-1] + 1]
            ww = np.asarray(w)[k[0]:k[-1] + 1]
            n = max(4, int(len(q) / 3.2))
            i = np.unique(np.linspace(0, len(q) - 1, n).round().astype(int))
            g = ribbon(q[i], ww[i])
            o.append(g)
        if blooms:
            for c, r, a in self.blooms:
                o.append(petals(c, r * 0.985, a))
        if clip is not None:
            o = [g for g in o if (g.max(0) > lo).all() and (g.min(0) < hi).all()]
        return o


def branch(pts, width, seed=0, twigs=8, bloom=(0.007, 0.010), nbloom=5, buds=1.0, rough=1.0, tl=(0.010, 0.034)):
    """Old plum branch along the points: knotty stem, angular twigs, five-petalled blossoms, buds"""
    rng = np.random.default_rng(seed)
    o = Orn()
    pts = np.asarray(pts, float)
    L = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum()
    p = resample(spline(pts, 6), max(12, int(L / 0.0045)))
    t = unit(np.gradient(p, axis=0))
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    j = np.convolve(rng.normal(0, 1, len(p) + 4), [0.2, 0.3, 0.3, 0.2], 'same')[2:-2]
    p = p + n * (j * width * 0.42 * rough)[:, None]
    f = np.linspace(0, 1, len(p))
    w = width * (1 - 0.72 * f ** 0.9) * (1 + 0.22 * np.convolve(rng.normal(0, 1, len(p) + 2), [0.25, 0.5, 0.25], 'same')[1:-1])
    o.strokes.append((p, np.maximum(w, width * 0.16), True))
    ends = [(p[-1], t[-1], w[-1])]
    s = -1 if rng.random() < 0.5 else 1
    for i in range(twigs):
        k = int(len(p) * (0.10 + 0.86 * (i + rng.uniform(0.15, 0.85)) / twigs))
        k = min(k, len(p) - 2)
        s = -s if rng.random() < 0.8 else s
        a = math.atan2(t[k][1], t[k][0]) + s * math.radians(rng.uniform(32, 72))
        l = rng.uniform(*tl) * (1.0 if rng.random() < 0.75 else 1.5)
        q = [p[k]]
        m = max(3, int(l / 0.0045))
        for _ in range(m):
            a += rng.normal(0, 0.16) - s * 0.045
            q.append(q[-1] + V2(a) * l / m)
        q = np.array(q)
        ww = np.linspace(min(w[k] * 0.55, width * 0.45), width * 0.13, len(q))
        o.strokes.append((q, ww, False))
        ends.append((q[-1], unit(q[-1] - q[-2]), ww[-1]))
        for h in range(1, len(q) - 1):
            if rng.random() < 0.40:
                b = a + rng.choice([-1, 1]) * math.radians(rng.uniform(40, 80))
                ll = rng.uniform(0.004, 0.011)
                r = np.array([q[h], q[h] + V2(b) * ll * 0.55, q[h] + V2(b + rng.normal(0, 0.3)) * ll])
                o.strokes.append((r, np.linspace(ww[h] * 0.7, width * 0.10, 3), False))
                if rng.random() < 0.7 * buds:
                    o.buds.append((r[-1], rng.uniform(0.0010, 0.0017)))
    rng.shuffle(ends)
    cand = [(e[0] + e[1] * 0.002) for e in ends] + [p[int(len(p) * x)] + n[int(len(p) * x)] * width * rng.choice([-1, 1]) * 1.2 for x in rng.uniform(0.12, 0.95, nbloom * 2)]
    done = []
    for c in cand:
        if len(done) >= nbloom:
            break
        r = rng.uniform(*bloom)
        if all(np.linalg.norm(c - d) > r * 1.7 + 0.004 for d, _ in done):
            done.append((c, r))
            o.blooms.append((c, r, rng.uniform(0, 6.28)))
    for c, d, _ in ends:
        if all(np.linalg.norm(c - x) > r * 1.05 for x, r in done):
            o.buds.append((c + d * 0.001, rng.uniform(0.0012, 0.0021)))
    return o


def V2(a):
    return np.array([math.cos(a), math.sin(a)])


def scroll(x0, x1, y, h, seed=0, k=None, flip=False):
    """Running vine scroll between x0 and x1: list of (points, widths)"""
    rng = np.random.default_rng(seed)
    k = k or max(2, int(round((x1 - x0) / (h * 1.25))))
    d = (x1 - x0) / k
    out = []
    sg = -1 if flip else 1
    x = np.linspace(x0, x1, k * 12 + 1)
    st = np.stack([x, y + sg * h * 0.30 * np.sin((x - x0) / d * math.pi)], 1)
    out.append((st, np.full(len(st), h * 0.085)))
    for i in range(k):
        s = sg if i % 2 == 0 else -sg
        c = np.array([x0 + (i + 0.5) * d, y - s * h * 0.06])
        a = np.linspace(0, 4.6 + rng.uniform(-0.3, 0.3), 22)
        r = h * 0.36 * (1 - a / 5.6)
        q = np.stack([c[0] - np.cos(a + 0.9) * r * 1.05, c[1] + s * (np.sin(a + 0.9) * r - h * 0.05)], 1)
        out.append((q, np.linspace(h * 0.10, h * 0.045, len(q))))
        out.append((np.array([q[-1] - 0.0001, q[-1]]), np.full(2, h * 0.15)))
        for b in (1.2, 2.5):
            j = int(b / 4.6 * 21)
            dirn = unit(q[j] - c)
            lp = spline([q[j], q[j] + dirn * h * 0.13 + V2(b * s) * h * 0.05, q[j] + dirn * h * 0.24], 4)
            out.append((lp, np.sin(np.linspace(0.25, 2.9, len(lp))) * h * 0.11))
    return out


def cloud(c, r, seed=0, turn=1, tail=1.0):
    """Curled auspicious cloud: spiral heads on a flowing tail. List of (points, widths)"""
    rng = np.random.default_rng(seed)
    out = []
    c = np.asarray(c, float)
    for dx, dy, q, a0 in ((0, 0, 1.0, 0.0), (-0.95, -0.20, 0.72, 0.4), (0.98, -0.30, 0.66, -0.3)):
        a = np.linspace(-0.6, 6.6, 34)
        rr = r * q * 0.56 * (0.16 + 0.84 * (1 - a / 7.4))
        p = np.stack([c[0] + dx * r * turn + turn * np.cos(a + 3.6 + a0) * rr, c[1] + dy * r + np.sin(a + 3.6 + a0) * rr], 1)
        out.append((p, np.linspace(r * 0.10, r * 0.055, len(p))))
    t = spline([c + [-1.45 * r * turn, -0.52 * r], c + [-0.5 * r * turn, -0.66 * r], c + [0.6 * r * turn, -0.62 * r], c + [(1.5 + tail * 0.6) * r * turn, -0.42 * r], c + [(2.0 + tail) * r * turn, -0.52 * r]], 6)
    out.append((t, np.sin(np.linspace(0.2, 2.95, len(t))) * r * 0.13))
    return out


def crack(p0, a, length, seed=0, w=0.0004, step=0.004):
    """Jagged hairline with a few side cracks (gold-filled like mended lacquer). List of (points, widths)"""
    rng = np.random.default_rng(seed)
    out = []

    def go(p, a, l, w, lev):
        q = [np.asarray(p, float)]
        n = max(3, int(l / step))
        for i in range(n):
            a2 = a + rng.normal(0, 0.30)
            a += rng.normal(0, 0.07)
            q.append(q[-1] + V2(a2) * l / n * rng.uniform(0.6, 1.4))
            if lev < 1 and rng.random() < 0.10:
                go(q[-1], a + rng.choice([-1, 1]) * rng.uniform(0.5, 1.1), l * rng.uniform(0.2, 0.45), w * 0.7, lev + 1)
        out.append((np.array(q), w * np.linspace(1, 0.35, len(q)) * rng.uniform(0.7, 1.3, len(q))))
    go(p0, a, length, w, 0)
    return out


def ginkgo(c, r, ang, seed=0):
    """Outline and veins of a ginkgo leaf with its stem: (outline, veins, stem)"""
    rng = np.random.default_rng(seed)
    a = np.linspace(-1.12, 1.12, 61)
    split = 1 - 0.32 * np.exp(-(np.abs(a) / 0.070) ** 1.5) - 0.095 * np.exp(-(np.abs(a - 0.52) / 0.065) ** 1.6) - 0.075 * np.exp(-(np.abs(a + 0.58) / 0.070) ** 1.6)
    ph = rng.uniform(0, 6)
    rr = r * (0.90 + 0.10 * np.cos(a * 1.4)) * split * (1 + 0.018 * np.sin(a * 8.5 + ph) + 0.007 * np.sin(a * 19 + ph))      # soft lobes, no teeth
    e = np.stack([np.sin(a) * rr, np.cos(a) * rr], 1)
    lo = np.array([(0.33 * r, 0.205 * r), (0.045 * r, 0.0), (-0.045 * r, 0.0), (-0.33 * r, 0.205 * r)])
    out = np.vstack([e, lo])
    veins = [np.array([(0, 0), (np.sin(x) * r * 0.45, np.cos(x) * r * 0.48), (np.sin(x * 1.06) * r * 0.93 * s, np.cos(x * 1.06) * r * 0.93 * s)])
             for x, s in zip(np.linspace(-1.0, 1.0, 17), np.interp(np.linspace(-1.0, 1.0, 17), a, split))]
    st = spline([(0, 0.02 * r), (0.03 * r, -0.30 * r), (0.12 * r, -0.62 * r), (0.26 * r, -0.86 * r)], 5)
    R = np.array([[math.cos(ang), math.sin(ang)], [-math.sin(ang), math.cos(ang)]])
    f = lambda q: np.asarray(q) @ R + np.asarray(c, float)
    return f(out), [f(v) for v in veins], f(st)


class Canvas:
    """High-resolution drawing board over one chart of an atlas; coordinates in chart metres. Every layer is a grey picture."""

    def __init__(self, at, c, S=3, fx=1, off=(0, 0)):
        self.at, self.c, self.S = at, c, S
        ys, xs = np.nonzero(at.ch == c)
        self.y0, self.y1, self.x0, self.x1 = max(ys.min() - 2, 0), min(ys.max() + 3, at.H), max(xs.min() - 2, 0), min(xs.max() + 3, at.W)
        self.size = ((self.x1 - self.x0) * S, (self.y1 - self.y0) * S)
        self.k = at.scale_of(c) * S                      # canvas pixels per metre
        self.fx, self.off = fx, np.asarray(off, float)
        self.im = {}

    def layer(self, name):
        if name not in self.im:
            i = Image.new('L', self.size, 0)
            self.im[name] = (i, ImageDraw.Draw(i))
        return self.im[name][1]

    def pt(self, p):
        q = np.asarray(p, float) * [self.fx, 1] + self.off
        r = (self.at.px(self.c, q) - [self.x0, self.y0]) * self.S
        return [(float(x), float(y)) for x, y in r.reshape(-1, 2)]

    def poly(self, name, p, v=255):
        self.layer(name).polygon(self.pt(p), fill=int(v))

    def stroke(self, name, p, w, v=255, minpx=1.0):
        p = np.asarray(p, float)
        w = np.broadcast_to(np.asarray(w, float), (len(p),))
        w = np.maximum(w, minpx * self.S / self.k)
        d = self.layer(name)
        d.polygon(self.pt(ribbon(p, w)), fill=int(v))
        for q, r in zip(p, w):
            if r * self.k > 2.2:
                self.dot(name, q, r / 2, v)

    def dot(self, name, c, r, v=255):
        x, y = self.pt([c])[0]
        r = r * self.k
        self.layer(name).ellipse([x - r, y - r, x + r, y + r], fill=int(v))

    def get(self, name, soft=0.0):
        """full-atlas float picture of a layer, limited to the chart"""
        from ff import img
        at = self.at
        out = np.zeros((at.H, at.W), np.float32)
        if name in self.im:
            a = np.asarray(self.im[name][0], np.float32) / 255
            h, w = self.y1 - self.y0, self.x1 - self.x0
            a = a.reshape(h, self.S, w, self.S).mean((1, 3))
            if soft:
                from scipy.ndimage import gaussian_filter
                a = gaussian_filter(a, soft * at.scale_of(self.c))
            m = at.ch[self.y0:self.y1, self.x0:self.x1] == self.c
            out[self.y0:self.y1, self.x0:self.x1] = a * m
        return out


def draw_branch(cv, o, gold='gold', dark='dark', grow=0.0):
    """Paint a plum branch: gold shapes, and the dark lines that separate petals and mark the bark"""
    rng = np.random.default_rng(5)
    for p, w, main in o.strokes:
        cv.stroke(gold, p, np.asarray(w) + grow, minpx=0.9)
        if main:                                              # knots and bark strokes left open
            for i in range(2, len(p) - 2, 2):
                if rng.random() < 0.55 and w[i] > 0.0016:
                    t = unit(p[i + 1] - p[i - 1])
                    n = np.array([-t[1], t[0]])
                    q = p[i] + n * w[i] * rng.uniform(-0.3, 0.3)
                    cv.stroke(dark, np.array([q - t * 0.0016, q + n * w[i] * 0.10, q + t * rng.uniform(0.001, 0.0028)]), [0.0001, 0.00034, 0.0001], minpx=0.35, v=150)
    for c, r in o.buds:
        cv.dot(gold, c, r)
        cv.dot(gold, c + [r * 0.7, r * 0.5], r * 0.7)
    for c, r, a in o.blooms:
        c = np.asarray(c, float)
        cv.poly(gold, petals(c, r + grow, a, True))
        for i in range(5):
            b = a + 2 * math.pi * (i + 0.5) / 5
            cv.stroke(dark, np.array([c + V2(b) * r * 0.16, c + V2(b) * r * 0.62]), [r * 0.075, r * 0.05], v=235, minpx=0.5)
            e = a + 2 * math.pi * i / 5
            for d in (-0.24, 0.0, 0.24):
                cv.stroke(dark, np.array([c + V2(e + d) * r * 0.20, c + V2(e + d * 0.9) * r * (0.50 - abs(d) * 0.3)]), r * 0.030, v=165, minpx=0.35)
                cv.dot(dark, c + V2(e + d * 0.9) * r * (0.53 - abs(d) * 0.3), r * 0.042, v=190)
            q = petals(c, r * 0.93, a, True)
        cv.dot(dark, c, r * 0.12, v=225)


def flakes(cv, path, spread, n, seed=0, gold='gold', size=(0.0006, 0.0030)):
    """Torn gold leaf laid along a path, dense in the middle and scattered outwards"""
    rng = np.random.default_rng(seed)
    path = np.asarray(path, float)
    for _ in range(n):
        i = rng.integers(0, len(path))
        c = path[i] + rng.normal(0, 1, 2) * spread * (0.5 if rng.random() < 0.7 else 1.3)
        r = rng.uniform(*size) * (1.0 if rng.random() < 0.6 else 0.55)
        k = int(rng.integers(5, 9))
        a = np.sort(rng.uniform(0, 2 * math.pi, k))
        q = c + np.stack([np.cos(a), np.sin(a)], 1) * (r * rng.uniform(0.55, 1.15, k))[:, None]
        cv.poly(gold, q, rng.uniform(150, 255))
