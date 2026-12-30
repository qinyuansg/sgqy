"""Hand-drawn decoration for lacquer, metal and paper: gold blossom branches, swallows, clouds, frets, cracks, feathers, brush characters.

Everything is drawn with tapered strokes on an Ink canvas measured in millimetres (origin bottom left, y up) and returned as a float
picture 0..1 (row 0 = top). Values below 1 stand for thinner gold; negative strokes (v=0) are scratched-out detail lines.
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter


class Ink:
    def __init__(self, w, h, ppm=8, ss=2):
        """w, h in mm; ppm = finished pixels per mm; ss = supersampling"""
        self.w, self.h, self.k, self.ss = w, h, ppm * ss, ss
        self.W, self.H = int(round(w * ppm)), int(round(h * ppm))
        self.im = Image.new('L', (self.W * ss, self.H * ss), 0)
        self.d = ImageDraw.Draw(self.im)

    def px(self, p):
        p = np.asarray(p, float).reshape(-1, 2)
        return [(x * self.k, (self.h - y) * self.k) for x, y in p]

    def poly(self, pts, v=1.0):
        q = self.px(pts)
        if len(q) > 2:
            self.d.polygon(q, fill=int(round(255 * v)))

    def disc(self, c, r, v=1.0, sx=1.0, rot=0.0):
        a = np.linspace(0, 2 * np.pi, 40, endpoint=False)
        x, y = np.cos(a) * r * sx, np.sin(a) * r
        self.poly(np.stack([c[0] + x * math.cos(rot) - y * math.sin(rot), c[1] + x * math.sin(rot) + y * math.cos(rot)], 1), v)

    def stroke(self, pts, w0, w1=None, v=1.0, prof=None, n=None, raw=False):
        """Smooth stroke through pts; width runs from w0 to w1 (mm) or follows prof(t) * w0."""
        p = np.asarray(pts, float) if raw else curve(pts, n)
        m = len(p)
        t = np.linspace(0, 1, m)
        w = prof(t) * w0 if prof else w0 + ((w0 if w1 is None else w1) - w0) * t
        w = np.maximum(w, 0.02) / 2
        d = np.gradient(p, axis=0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        s = np.stack([-d[:, 1], d[:, 0]], 1) * w[:, None]
        for i in range(m - 1):
            self.poly([p[i] + s[i], p[i + 1] + s[i + 1], p[i + 1] - s[i + 1], p[i] - s[i]], v)
        for i in range(0, m, 1):
            if w[i] * self.k > 0.8:
                self.disc(p[i], w[i], v)
        return p

    def get(self):
        a = np.asarray(self.im, np.float32) / 255
        s = self.ss
        return a.reshape(self.H, s, self.W, s).mean((1, 3))


def curve(pts, n=None):
    """Catmull-Rom curve through the points"""
    p = np.asarray(pts, float)
    if len(p) < 3:
        n = n or 12
        t = np.linspace(0, 1, n)[:, None]
        return p[0] * (1 - t) + p[-1] * t
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    n = n or 8 * (len(p) - 1) + 1
    u = np.linspace(0, len(p) - 1 - 1e-9, n)
    i = u.astype(int)
    f = (u - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


# ------------------------------------------------------------------ plants

def blossom(k, c, r, rot=0.0, v=1.0, petals=5, rng=None):
    """Plum blossom: round petals with scratched veins and a star of stamens"""
    rng = rng or np.random.default_rng(int(c[0] * 97 + c[1] * 31))
    for i in range(petals):
        a = rot + i * 2 * math.pi / petals + rng.normal(0, 0.05)
        q = rng.uniform(0.9, 1.08)
        k.disc((c[0] + math.cos(a) * r * 0.56, c[1] + math.sin(a) * r * 0.56), r * 0.46 * q, v * rng.uniform(0.86, 1.0), 1.06, a)
    for i in range(petals):                                    # gaps between the petals, a notch and two veins in each
        a = rot + (i + 0.5) * 2 * math.pi / petals
        k.stroke([(c[0] + math.cos(a) * r * 0.2, c[1] + math.sin(a) * r * 0.2), (c[0] + math.cos(a) * r * 1.05, c[1] + math.sin(a) * r * 1.05)], r * 0.03, r * 0.16, 0.0)
        a = rot + i * 2 * math.pi / petals
        for o in (-0.22, 0, 0.22):
            k.stroke([(c[0] + math.cos(a + o * 0.6) * r * 0.26, c[1] + math.sin(a + o * 0.6) * r * 0.26),
                      (c[0] + math.cos(a + o) * r * (0.62 - abs(o)), c[1] + math.sin(a + o) * r * (0.62 - abs(o)))], r * 0.05, r * 0.02, 0.25)
    k.disc(c, r * 0.17, 0.15)
    k.disc(c, r * 0.10, v)


def bud(k, c, r, a, v=1.0):
    k.disc(c, r, v, 1.25, a)
    k.stroke([(c[0] - math.cos(a) * r * 1.9, c[1] - math.sin(a) * r * 1.9), c], r * 0.7, r * 0.5, v)


def branch(k, pts, w0, w1, seed=0, twigs=6, flowers=6, fr=3.2, v=1.0, spread=0.9, twig_len=0.26, buds=8, side=0):
    """Gnarled bough with side twigs, blossoms and buds. fr = blossom radius in mm."""
    rng = np.random.default_rng(seed)
    p = curve(pts, 10 * len(pts))
    L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
    j = rng.normal(0, w0 * 0.22, p.shape)
    j[1:-1] = (j[:-2] + j[1:-1] * 2 + j[2:]) / 4
    p = p + j * np.linspace(1, 0.5, len(p))[:, None]
    k.stroke(p, w0, w1, v, prof=lambda t: (1 - t * (1 - w1 / w0)) * (1 + 0.22 * np.sin(t * 37 + seed) * (1 - t)), raw=True)
    k.stroke(p[2:int(len(p) * 0.7)] + np.array([0.1, -0.12]) * w0, w0 * 0.10, w0 * 0.05, 0.35, raw=True)              # scratched light line
    spots = []
    for i in range(twigs):
        t = (i + rng.uniform(0.35, 0.85)) / twigs
        q = int(t * (len(p) - 2))
        d = p[q + 1] - p[q]
        d /= max(np.linalg.norm(d), 1e-9)
        s = side if side else (1 if (i + seed) % 2 else -1)
        a = math.atan2(d[1], d[0]) + s * rng.uniform(0.45, 1.0) * spread
        ln = L * twig_len * rng.uniform(0.5, 1.15) * (1.15 - 0.6 * t)
        c = [p[q]]
        for _ in range(4):
            a += rng.normal(0, 0.28) - s * 0.06
            c.append(c[-1] + np.array([math.cos(a), math.sin(a)]) * ln / 4)
        w = (w0 + (w1 - w0) * t) * 0.42
        k.stroke(c, w, max(w1 * 0.35, 0.12), v)
        spots += [(np.array(c[-1]), a, 1), (np.array(c[2]) + rng.normal(0, 0.25, 2) * fr, a + 1.2 * s, 0)]
        if rng.random() < 0.6:
            b = a + s * rng.uniform(0.5, 0.9)
            e = c[2] + np.array([math.cos(b), math.sin(b)]) * ln * 0.34
            k.stroke([c[2], (c[2] + e) / 2 + rng.normal(0, 0.3, 2), e], w * 0.7, max(w1 * 0.3, 0.1), v)
            spots.append((e, b, 1))
    rng.shuffle(spots)
    for c, a, tip in spots[:flowers]:
        blossom(k, c, fr * rng.uniform(0.72, 1.12), rng.uniform(0, 6.28), v, rng=rng)
    for c, a, tip in spots[flowers:flowers + buds]:
        bud(k, c, fr * rng.uniform(0.16, 0.28), a, v)
    return spots


def bamboo_leaves(k, c, size, seed=0, n=7, v=1.0, base=-1.3, fan=1.7):
    """Tuft of slender leaves with long tips that spring from one joint and do not touch each other"""
    rng = np.random.default_rng(seed)
    for i in range(n):
        a = base + (i / max(n - 1, 1) - 0.5) * fan + rng.normal(0, 0.06)
        L = size * rng.uniform(0.72, 1.12)
        b = a + rng.normal(0, 0.10) + (0.10 if math.cos(a) < 0 else -0.10)       # the tips hang
        c0 = (c[0] + math.cos(a) * size * 0.07, c[1] + math.sin(a) * size * 0.07)
        q = [c0, (c[0] + math.cos(a) * L * 0.5, c[1] + math.sin(a) * L * 0.5), (c[0] + math.cos(b) * L, c[1] + math.sin(b) * L)]
        k.stroke(q, size * 0.105, None, v, prof=lambda t: np.clip(np.sin(np.clip(t * 1.0, 0, 1) ** 0.55 * math.pi) ** 1.15, 0.05, 1))
        k.stroke([q[0], q[1], (np.array(q[1]) * 0.3 + np.array(q[2]) * 0.7)], size * 0.010, None, 0.25)
    k.disc(c, size * 0.025, v)


def bamboo_spray(k, pts, size, seed=0, tufts=5, w=0.9, v=1.0):
    """Thin stem with joints and tufts of leaves on short twigs, as brushed on a fan"""
    rng = np.random.default_rng(seed)
    p = k.stroke(pts, w, w * 0.45, v)
    m = len(p)
    for i in range(1, 5):
        j = int(m * i / 5)
        d = p[min(j + 1, m - 1)] - p[j - 1]
        d = d / max(np.linalg.norm(d), 1e-9)
        k.stroke([p[j] - [d[1] * w * 0.9, -d[0] * w * 0.9], p[j] + [d[1] * w * 0.9, -d[0] * w * 0.9]], w * 0.35, None, v, raw=True)
    for i in range(tufts):
        t = 0.18 + 0.82 * i / max(tufts - 1, 1)
        j = min(int(m * t), m - 1)
        s = 1 if i % 2 else -1
        e = p[j] + np.array([s * size * rng.uniform(0.18, 0.34), size * rng.uniform(0.05, 0.22)])
        k.stroke([p[j], (p[j] + e) / 2 + [0, size * 0.04], e], w * 0.45, w * 0.3, v)
        bamboo_leaves(k, e, size * rng.uniform(0.8, 1.1), seed * 7 + i, int(rng.integers(3, 6)), v, -math.pi / 2 + s * rng.uniform(0.35, 0.75), 1.5)


def ginkgo(k, c, r, a, v=1.0, seed=0):
    """Fan-shaped leaf with a wavy, notched rim; a = direction of the leaf"""
    rng = np.random.default_rng(seed)
    t = np.linspace(-1.05, 1.05, 60)
    R = r * (1 + 0.05 * np.sin(t * 9 + seed) + 0.03 * np.sin(t * 23)) * (1 - 0.35 * np.exp(-(t / 0.07) ** 2))
    p = [(c[0], c[1])] + [(c[0] + math.cos(a + x * 0.95) * q, c[1] + math.sin(a + x * 0.95) * q) for x, q in zip(t, R)]
    k.poly(p, v)
    for x in np.linspace(-0.9, 0.9, 17):
        b = a + x * 0.95 + rng.normal(0, 0.01)
        k.stroke([(c[0] + math.cos(b) * r * 0.22, c[1] + math.sin(b) * r * 0.22), (c[0] + math.cos(b) * r * 0.95, c[1] + math.sin(b) * r * 0.95)], r * 0.012, r * 0.03, 0.3)
    e = (c[0] - math.cos(a) * r * 0.9 + math.sin(a) * r * 0.2, c[1] - math.sin(a) * r * 0.9 - math.cos(a) * r * 0.2)
    k.stroke([c, ((c[0] * 1.1 + e[0] * 0.9) / 2, (c[1] + e[1]) / 2), e], r * 0.09, r * 0.05, v)


def willow(k, x, y, length, seed=0, v=1.0, lean=0.12, leaf=5.0):
    """Hanging willow twig"""
    rng = np.random.default_rng(seed)
    n = 9
    p = [np.array([x, y], float)]
    a = -math.pi / 2 + lean
    for i in range(n):
        a += rng.normal(0, 0.07) - lean * 0.12
        p.append(p[-1] + np.array([math.cos(a), math.sin(a)]) * length / n)
    q = k.stroke(p, 0.5, 0.16, v)
    m = int(length / leaf * 2.6)
    for i in range(m):
        c = q[int((i + rng.uniform(0.1, 0.9)) / m * (len(q) - 1))]
        s = 1 if i % 2 else -1
        b = -math.pi / 2 + s * rng.uniform(0.3, 0.75)
        L = leaf * rng.uniform(0.6, 1.1)
        e = c + np.array([math.cos(b), math.sin(b)]) * L
        k.stroke([c, (c + e) / 2 + np.array([s * 0.06 * L, 0]), e], leaf * 0.2, None, v * rng.uniform(0.75, 1), prof=lambda t: np.clip(np.sin(t ** 0.75 * math.pi), 0.05, 1))


# ------------------------------------------------------------------ animals

def swallow(k, c, s, rot=0.0, flip=1, v=1.0, bank=0.0):
    """Flying swallow seen from the side and above: crescent wings, forked tail. s = wing span in mm"""
    def P(x, y):
        x, y = x * flip, y
        return (c[0] + (x * math.cos(rot) - y * math.sin(rot)) * s, c[1] + (x * math.sin(rot) + y * math.cos(rot)) * s)

    def shape(a, b, v_):
        k.poly(np.vstack([curve([P(*q) for q in a], 40), curve([P(*q) for q in b], 40)[::-1]]), v_)
    # far wing, near wing: leading edge, trailing edge
    shape([(0.10, 0.03), (0.02, 0.20), (-0.16, 0.36), (-0.42, 0.44)], [(-0.08, 0.02), (-0.12, 0.13), (-0.24, 0.27), (-0.42, 0.44)], v * 0.82)
    shape([(0.12, 0.00), (0.10, -0.16), (-0.02, -0.34), (-0.26, -0.52)], [(-0.10, -0.01), (-0.08, -0.14), (-0.13, -0.32), (-0.26, -0.52)], v)
    # tail streamers
    k.stroke([P(-0.16, 0.0), P(-0.34, 0.05), P(-0.62, 0.13)], s * 0.06, s * 0.012, v)
    k.stroke([P(-0.16, -0.02), P(-0.34, -0.04), P(-0.60, -0.03)], s * 0.06, s * 0.012, v)
    # body, head, beak
    k.stroke([P(-0.24, 0.0), P(-0.05, -0.005), P(0.12, 0.01), P(0.23, 0.035)], s * 0.145, None, v, prof=lambda t: 0.28 + 0.75 * np.sin(np.clip(t * 1.03, 0, 1) ** 0.85 * math.pi * 0.82) ** 0.8)
    k.stroke([P(0.25, 0.045), P(0.315, 0.04)], s * 0.045, s * 0.008, v)
    # scratched detail: throat line, eye, wing quills
    k.stroke([P(0.20, -0.015), P(0.14, -0.045), P(0.06, -0.058)], s * 0.014, None, 0.1)
    k.disc(P(0.222, 0.052), s * 0.011, 0.0)
    for i in range(7):
        t = i / 6
        a = np.array([0.075 - 0.10 * t, -0.03 - 0.22 * t])
        b = np.array([-0.085 - 0.11 * t, -0.10 - 0.33 * t])
        k.stroke([P(*a), P(*((a + b) / 2 + [0.012, -0.01])), P(*b)], s * 0.011, s * 0.007, 0.15)
        a = np.array([0.03 - 0.17 * t, 0.10 + 0.20 * t])
        b = np.array([-0.10 - 0.20 * t, 0.07 + 0.25 * t])
        k.stroke([P(*a), P(*b)], s * 0.009, s * 0.006, 0.2)


def swallow_top(k, c, s, v=1.0):
    """Swallow seen from above, flying up the page: swept wings, forked tail; s = half the wing span. The two halves are equal."""
    P = lambda x, y, g=1: (c[0] + g * x * s, c[1] + y * s)
    for g in (-1, 1):
        lead = curve([P(0.13, 0.66, g), P(0.40, 0.76, g), P(0.66, 0.66, g), P(0.86, 0.30, g), P(1.0, -0.34, g)], 40)
        back = curve([P(1.0, -0.34, g), P(0.76, 0.06, g), P(0.52, 0.22, g), P(0.32, 0.16, g), P(0.16, 0.02, g)], 40)
        k.poly(list(lead) + list(back) + [P(0, 0.1, g), P(0, 0.66, g)], v)
        body = curve([P(0, 1.10, g), P(0.045, 0.99, g), P(0.13, 0.88, g), P(0.145, 0.70, g), P(0.19, 0.40, g), P(0.17, 0.02, g), P(0.09, -0.34, g), P(0.05, -0.50, g)], 60)
        k.poly(list(body) + [P(0, -0.50, g)], v)
        tail = curve([P(0.03, -0.38, g), P(0.13, -0.62, g), P(0.25, -0.98, g), P(0.36, -1.42, g)], 30)
        tin = curve([P(0.36, -1.42, g), P(0.17, -0.96, g), P(0.06, -0.72, g), P(0.0, -0.64, g)], 30)
        k.poly(list(tail) + list(tin) + [P(0, -0.38, g)], v)
        for i in range(7):                                                         # flight feathers and coverts, scratched out
            t = i / 6
            a, b = np.array(P(0.26 + 0.50 * t, 0.58 - 0.16 * t * t, g)), back[int(37 - 30 * t)]
            k.stroke([a, (a + b) / 2 + np.array([g * 0.03, 0.02]) * s, b], 0.030 * s, 0.018 * s, 0.0)
        k.stroke([P(0.17, 0.52, g), P(0.42, 0.61, g), P(0.66, 0.50, g), P(0.82, 0.22, g)], 0.028 * s, 0.014 * s, 0.0)
        k.stroke([P(0.02, 0.80, g), P(0.11, 0.73, g)], 0.028 * s, 0.028 * s, 0.0)
        k.stroke([P(0.075, 0.55, g), P(0.095, 0.20, g), P(0.05, -0.22, g)], 0.026 * s, 0.012 * s, 0.0)
        k.stroke([P(0.10, -0.62, g), P(0.22, -1.02, g), P(0.31, -1.30, g)], 0.022 * s, 0.01 * s, 0.0)


def koi_scales(k, x0, y0, x1, y1, r, v=1.0, w=0.35):
    """Overlapping scale rows as line work"""
    row, y = 0, y0
    while y < y1 + r:
        x = x0 + (r if row % 2 else 0)
        while x < x1 + r:
            a = np.linspace(math.pi, 2 * math.pi, 14)
            k.stroke(np.stack([x + np.cos(a) * r, y + np.sin(a) * r], 1), w, None, v, raw=True)
            x += 2 * r
        y += r * 0.86
        row += 1


# ------------------------------------------------------------------ clouds, scrolls, bands

def scroll(k, c, r, a0, turn=1.35, d=1, w=1.0, v=1.0, tail=None):
    """Curl that winds from its rim into its centre; tail = extra points before the start"""
    t = np.linspace(0, 1, 40)
    a = a0 + d * t * turn * 2 * math.pi
    q = r * (1 - 0.86 * t ** 0.85)
    p = np.stack([c[0] + np.cos(a) * q, c[1] + np.sin(a) * q], 1)
    if tail is not None:
        p = np.vstack([curve(np.vstack([tail, p[:1]]), 24)[:-1], p])
    k.stroke(p, w, None, v, prof=lambda s: 0.35 + 0.75 * np.sin(np.clip(s * 0.93 + 0.07, 0, 1) * math.pi) ** 0.6, raw=True)
    k.disc(p[-1], w * 0.62, v)


def cloud(k, c, s, flip=1, w=None, v=1.0, tails=True):
    """Auspicious cloud head: three curls on a common foot with streaming tails. s = width of the head in mm"""
    w = w or s * 0.045
    x, y = c

    def Q(px, py):
        return (x + flip * px * s, y + py * s)
    scroll(k, Q(0.0, 0.20), s * 0.21, math.radians(-90 if flip > 0 else -90), 1.4, flip, w * 1.15, v)
    scroll(k, Q(-0.30, 0.02), s * 0.16, math.radians(-60 if flip > 0 else -120), 1.35, flip, w, v)
    scroll(k, Q(0.32, 0.04), s * 0.15, math.radians(-110 if flip > 0 else -70), 1.35, -flip, w, v)
    # outline of the lobes
    for a, b, r in (((-0.52, -0.02), (-0.18, 0.22), 0.20), ((-0.22, 0.24), (0.24, 0.26), 0.27), ((0.18, 0.24), (0.52, 0.0), 0.20)):
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + r * 0.62)
        k.stroke([Q(*a), Q(a[0] * 0.75 + m[0] * 0.25 - 0.02 * flip, a[1] * 0.35 + m[1] * 0.65), Q(*m), Q(b[0] * 0.75 + m[0] * 0.25 + 0.02 * flip, b[1] * 0.35 + m[1] * 0.65), Q(*b)], w, None, v,
                 prof=lambda t: 0.45 + 0.6 * np.sin(t * math.pi))
    if tails:
        k.stroke([Q(-0.54, -0.04), Q(-0.2, -0.17), Q(0.3, -0.12), Q(0.75, -0.2), Q(1.15, -0.14)], w * 1.05, w * 0.25, v)
        k.stroke([Q(-0.35, -0.20), Q(0.05, -0.28), Q(0.5, -0.23), Q(0.95, -0.30)], w * 0.8, w * 0.2, v)
        k.stroke([Q(0.42, -0.06), Q(0.72, -0.10), Q(1.0, -0.04)], w * 0.7, w * 0.2, v)


def vine(k, x0, x1, y, h, n=5, w=0.6, v=1.0, leaves=True):
    """Running scroll (tendrils alternately above and below a wave)"""
    L = (x1 - x0) / n
    t = np.linspace(0, n, n * 16 + 1)
    p = np.stack([x0 + t * L, y + np.sin(t * math.pi) * h * 0.30], 1)
    k.stroke(p, w, None, v, raw=True)
    for i in range(n):
        s = 1 if i % 2 == 0 else -1
        cx, cy = x0 + (i + 0.55) * L, y - s * h * 0.12
        scroll(k, (cx, cy), h * 0.27, math.radians(90 * s), 1.2, -s, w * 0.9, v)
        if leaves:
            for a in (0.4, 1.5, 2.4):
                b = s * a + (0 if s > 0 else 0)
                c0 = (cx + math.cos(b) * h * 0.30, cy + math.sin(b) * h * 0.30)
                k.stroke([c0, (c0[0] + math.cos(b) * h * 0.16, c0[1] + math.sin(b) * h * 0.16)], h * 0.11, h * 0.015, v)


def fret(k, x0, x1, y0, y1, n, w=0.5, v=1.0):
    """Angular meander band, n repeats"""
    L, h = (x1 - x0) / n, y1 - y0
    u = [(0.0, 0.0), (0.0, 1.0), (0.84, 1.0), (0.84, 0.28), (0.32, 0.28), (0.32, 0.66), (0.58, 0.66)]
    for i in range(n):
        p = [(x0 + (i + a) * L + w / 2, y0 + b * h) for a, b in u]
        for a, b in zip(p[:-1], p[1:]):
            k.stroke([a, b], w, None, v, raw=True)
        k.stroke([(x0 + i * L + w / 2, y0), (x0 + (i + 1) * L + w / 2, y0)], w, None, v, raw=True)


def petals(k, x0, x1, y0, y1, n, v=1.0, w=0.4):
    """Row of upright lotus petals with an inner line"""
    L, h = (x1 - x0) / n, y1 - y0
    for i in range(n):
        c = x0 + (i + 0.5) * L
        for s, q in ((0.94, w), (0.62, w * 0.7)):
            a = [(c - L * 0.5 * s, y0), (c - L * 0.52 * s, y0 + h * 0.45 * s), (c - L * 0.26 * s, y0 + h * 0.82 * s), (c, y0 + h * s)]
            k.stroke(a, q, None, v)
            k.stroke([(2 * c - x, y) for x, y in a], q, None, v)
        k.stroke([(c, y0), (c, y0 + h * 0.4)], w * 0.6, w * 0.2, v)


def seigaiha(k, x0, x1, y0, y1, r, v=1.0, w=0.3, rings=3):
    """Overlapping wave arcs"""
    row, y = 0, y1 + r * 0.5
    while y > y0 - r:
        x = x0 + (r if row % 2 else 0)
        while x < x1 + r:
            k.disc((x, y), r, 0.0)
            for i in range(rings):
                a = np.linspace(0, math.pi, 22)
                q = r * (1 - 0.3 * i) - w / 2
                k.stroke(np.stack([x + np.cos(a) * q, y + np.sin(a) * q], 1), w, None, v, raw=True)
            x += 2 * r
        y -= r * 0.5
        row += 1


def lattice(k, x0, x1, y0, y1, r, v=1.0, w=0.3, kind='hex'):
    """Tortoise-shell (hex) or diamond net"""
    if kind == 'hex':
        row, y = 0, y0
        while y < y1 + r:
            x = x0 + (r * 0.866 if row % 2 else 0)
            while x < x1 + r:
                a = np.radians(np.arange(7) * 60 + 90)
                p = np.stack([x + np.cos(a) * r, y + np.sin(a) * r], 1)
                for i in range(6):
                    k.stroke(p[i:i + 2], w, None, v, raw=True)
                x += r * 1.732
            y += r * 1.5
            row += 1
    else:
        L = (x1 - x0) + (y1 - y0)
        for s in np.arange(-L, L, r):
            k.stroke([(x0 + s, y0), (x0 + s + (y1 - y0), y1)], w, None, v, raw=True)
            k.stroke([(x0 + s + (y1 - y0), y0), (x0 + s, y1)], w, None, v, raw=True)


def feather(k, a, b, w, n=26, v=1.0, lw=0.3, sweep=0.75, bow=0.0):
    """Quill from a to b with barbs on both sides (line work)"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    s = np.array([-d[1], d[0]])
    f = lambda t: a + d * L * t + s * bow * math.sin(t * math.pi)
    k.stroke([f(t) for t in np.linspace(0, 1, 12)], lw * 2.4, lw * 0.7, v)
    for i in range(n):
        t = (i + 0.5) / n
        q = w * max(math.sin((t * 0.80 + 0.16) * math.pi), 0.0) ** 0.55
        for g in (-1, 1):
            c = f(t)
            e = c + s * g * q + d * q * sweep
            k.stroke([c, (c + e) / 2 + d * q * 0.10, e], lw, lw * 0.6, v)


def quill(k, pts, wl, wr, n=40, v=1.0, lw=0.3, sweep=0.9, shaft=0.8, start=0.03):
    """Feather along a curve: double shaft, barbs that bend towards the tip; wl, wr = widths to the left and right of the run at even steps"""
    c = curve(pts, 160)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    s /= s[-1]
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    at = lambda t: np.array([np.interp(t, s, c[:, 0]), np.interp(t, s, c[:, 1])])
    dr = lambda t: np.array([np.interp(t, s, d[:, 0]), np.interp(t, s, d[:, 1])])
    wl, wr = (np.asarray(w, float) for w in (wl, wr))
    rng = np.random.default_rng(int(abs(c[0, 0] * 7 + c[-1, 1] * 13)))
    k.stroke(c, shaft, shaft * 0.4, v, raw=True)
    for i in range(n):
        t = start + (0.985 - start) * (i + 0.5) / n
        p, e = at(t), dr(t)
        o = np.array([-e[1], e[0]])
        for g, w in ((1, wl), (-1, wr)):
            q = np.interp(t, np.linspace(0, 1, len(w)), w)
            if q < 0.6:
                continue
            j = rng.uniform(0.90, 1.0)
            k.stroke([p, p + o * g * q * 0.42 * j + e * q * 0.22, p + o * g * q * 0.80 * j + e * q * 0.58 * sweep, p + o * g * q * j + e * q * sweep], lw, lw * 0.55, v)


# ------------------------------------------------------------------ wear

def cracks(w, h, ppm=6, seed=0, n=10, wid=0.35, step=3.0, branchy=0.35, bend=0.38, length=(20, 60)):
    """Hairline cracks filled with gold: wandering lines that fork. Size in mm."""
    rng = np.random.default_rng(seed)
    k = Ink(w, h, ppm)

    def run(p, a, L, q, dep):
        c = [np.array(p, float)]
        m = max(3, int(L / step))
        for i in range(m):
            a += rng.normal(0, bend) * (1 if rng.random() < 0.75 else 2.2)
            c.append(c[-1] + np.array([math.cos(a), math.sin(a)]) * step * rng.uniform(0.5, 1.5))
            if dep < 2 and rng.random() < branchy / 3:
                run(c[-1], a + rng.choice([-1, 1]) * rng.uniform(0.5, 1.2), L * rng.uniform(0.25, 0.55), q * 0.7, dep + 1)
        c = np.array(c)
        g = rng.uniform(0, 9)
        k.stroke(c, q, None, 1.0, prof=lambda t: np.clip((1 - t ** 3) * (0.55 + 0.6 * np.sin(t * 13 + g) ** 2), 0.12, 1.2), raw=True)
    for _ in range(n):
        run((rng.uniform(0, w), rng.uniform(0, h)), rng.uniform(0, 6.28), rng.uniform(*length), wid * rng.uniform(0.6, 1.3), 0)
    return k.get()


def relief(a, r, ppm):
    """Flat mask -> domed height 0..1: r = distance (mm) over which the dome rises"""
    d = distance_transform_edt(a > 0.5) / ppm
    return np.sqrt(np.clip(1 - (1 - np.clip(d / r, 0, 1)) ** 2, 0, 1)).astype(np.float32)


def speckle(a, seed=0, amount=0.35, soft=1.2):
    """Sprinkled gold powder: the rim of every stroke breaks up into dots, thin spots inside"""
    rng = np.random.default_rng(seed)
    n = gaussian_filter(rng.random(a.shape), 0.8)
    n = (n - n.mean()) / n.std()
    b = gaussian_filter(a, soft)
    big = gaussian_filter(rng.random(a.shape), 14)
    big = (big - big.mean()) / big.std()
    keep = np.clip((b * 2.4 - 0.55 + n * amount * 0.55 - np.clip(big - 0.7, 0, 1) * 0.6) * 1.6, 0, 1)
    return (np.maximum(keep * np.clip(a * 1.2 + 0.25, 0, 1), a * 0.35) * np.clip(1 - np.clip(-n - 1.7, 0, 1) * 0.8, 0, 1)).astype(np.float32)


# ------------------------------------------------------------------ brush character

def cha(k, c, s, v=1.0):
    """The character for tea, written with a brush; c = centre, s = height"""
    def P(x, y):
        return (c[0] + (x - 0.5) * s, c[1] + (y - 0.5) * s)

    def st(p, w, prof=None):
        k.stroke([P(*q) for q in p], w * s, None, v, prof=prof or (lambda t: 0.62 + 0.45 * np.cos(t * 5.2) ** 2 * (1 - 0.35 * t)))
    st([(0.10, 0.845), (0.45, 0.862), (0.90, 0.885)], 0.052)
    st([(0.325, 0.985), (0.338, 0.87), (0.318, 0.745)], 0.055)
    st([(0.668, 1.0), (0.655, 0.89), (0.622, 0.765)], 0.052)
    st([(0.525, 0.745), (0.42, 0.61), (0.25, 0.475), (0.04, 0.385)], 0.064, lambda t: 1.15 - 0.95 * t ** 1.3)
    st([(0.485, 0.715), (0.62, 0.575), (0.78, 0.455), (0.985, 0.375)], 0.082, lambda t: 0.42 + 0.95 * t ** 1.2 * (1 - 0.75 * np.clip((t - 0.8) / 0.2, 0, 1)))
    st([(0.235, 0.345), (0.5, 0.358), (0.785, 0.378)], 0.05)
    st([(0.505, 0.50), (0.512, 0.28), (0.505, 0.085), (0.47, 0.03), (0.415, 0.075)], 0.062, lambda t: 1.0 - 0.8 * np.clip((t - 0.72) / 0.28, 0, 1))
    st([(0.345, 0.275), (0.285, 0.185), (0.18, 0.105)], 0.055, lambda t: 1.1 - 0.85 * t)
    st([(0.655, 0.275), (0.74, 0.205), (0.835, 0.115)], 0.07, lambda t: 0.45 + 0.75 * t)


def seal(k, c, s, v=1.0, seed=3):
    """Square stamp with an abstract maze of strokes (no readable text)"""
    x, y = c[0] - s / 2, c[1] - s / 2
    k.poly([(x, y), (x + s, y + 0.02 * s), (x + s * 0.99, y + s), (x + 0.01 * s, y + s * 0.985)], v)
    w = s * 0.07
    for p in ([(0.16, 0.84), (0.44, 0.84), (0.44, 0.56), (0.16, 0.56), (0.16, 0.70)], [(0.16, 0.42), (0.44, 0.42)], [(0.30, 0.42), (0.30, 0.14)], [(0.16, 0.14), (0.44, 0.14)],
              [(0.58, 0.86), (0.58, 0.14), (0.86, 0.14), (0.86, 0.30)], [(0.58, 0.62), (0.86, 0.62), (0.86, 0.84), (0.72, 0.84)], [(0.72, 0.46), (0.72, 0.30)]):
        for a, b in zip(p[:-1], p[1:]):
            k.stroke([(x + a[0] * s, y + a[1] * s), (x + b[0] * s, y + b[1] * s)], w, None, 0.0, raw=True)
