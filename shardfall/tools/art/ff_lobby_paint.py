"""Brush, ink and gold: a small painting kit, and the unique artwork of the lobby (folding screen, fan, banner, letters, lacquer ornament).

Everything is painted at several times the final resolution with real brush behaviour (bristles, wash edges, paper grain) and reduced
into one atlas. Coordinates inside a picture: x to the right, y up, in its own units.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from ff import img, mat, ph

INK = np.array([0.010, 0.010, 0.013], np.float32)
VERM = np.array([0.42, 0.040, 0.018], np.float32)
IVORY = np.array([0.66, 0.58, 0.44], np.float32)
GOLD = np.array([0.62, 0.40, 0.125], np.float32)
BRUSH = os.environ.get('FF_BRUSH', os.path.join(os.path.dirname(ph.CACHE), 'ui', 'ttf', 'ma-shan-zheng-chinese-simplified-400-normal.ttf'))
ph._used['ma-shan-zheng'] = dict(asset='Ma Shan Zheng (typeface)', author='The MaShanZheng Project Authors', licence='SIL Open Font License 1.1', url='https://github.com/googlefonts/mashanzheng',
                                 used_for='lobby: outlines of the characters on screen, letters, map and seals, drawn into a picture')


def curve(pts, n=24):
    """Smooth curve through the points (Catmull-Rom)"""
    p = np.asarray(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(out + [p[-2][None]])


class Canvas:
    """w x h units, px pixels per unit in the result, painted ss times finer. c = linear colour, z = height in millimetres, r = roughness."""

    def __init__(self, w, h, px, ss=3, color=(1, 1, 1), rough=0.6, seed=1):
        self.w, self.h, self.k = w, h, px * ss
        self.W, self.H, self.ss = int(round(w * px)) * ss, int(round(h * px)) * ss, ss
        self.c = np.empty((self.H, self.W, 3), np.float32)
        self.c[:] = color
        self.z = np.zeros((self.H, self.W), np.float32)
        self.r = np.full((self.H, self.W), rough, np.float32)
        self.rng = np.random.default_rng(seed)

    def noise(self, cells, seed=0, octaves=4):
        """cells = features per unit"""
        n = max(self.W, self.H)
        c = max(1, int(round(cells * n / self.k)))
        s = 512 if n > 1024 else n
        a = img.noise(s, min(c, s // 2), seed + 17, octaves)
        a = np.asarray(Image.fromarray(a, 'F').resize((n, n), Image.BICUBIC), np.float32) if s != n else a
        return a[:self.H, :self.W]

    def xy(self):
        x = (np.arange(self.W) + 0.5) / self.k
        y = self.h - (np.arange(self.H) + 0.5) / self.k
        return np.meshgrid(x, y)

    def mask(self, polys, soft=0.0, value=None):
        """Polygons (lists of (x, y)) -> (slice, coverage 0..1): only the part of the picture they touch"""
        P = [np.asarray(p, float) for p in polys if len(p) > 2]
        q = np.concatenate(P)
        m = 3 * soft * self.k + 3
        x0, x1 = int(max(0, q[:, 0].min() * self.k - m)), min(self.W, int(q[:, 0].max() * self.k + m) + 1)
        y0, y1 = int(max(0, (self.h - q[:, 1].max()) * self.k - m)), min(self.H, int((self.h - q[:, 1].min()) * self.k + m) + 1)
        if x1 <= x0 or y1 <= y0:
            return np.s_[0:0, 0:0], np.zeros((0, 0), np.float32)
        im = Image.new('L', (x1 - x0, y1 - y0), 0)
        d = ImageDraw.Draw(im)
        for i, p in enumerate(P):
            d.polygon([(float(x * self.k - x0), float((self.h - y) * self.k - y0)) for x, y in p], fill=255 if value is None else int(255 * value[i]))
        a = np.asarray(im, np.float32) / 255
        if soft:
            from scipy.ndimage import gaussian_filter
            a = gaussian_filter(a, soft * self.k)
        return np.s_[y0:y1, x0:x1], a

    def ribbon(self, pts, width):
        """Outline of a stroke with a width per point"""
        p = np.asarray(pts, float)
        w = np.broadcast_to(np.asarray(width, float), (len(p),))
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        n = np.stack([-t[:, 1], t[:, 0]], 1) * w[:, None] * 0.5
        return np.vstack([p + n, (p - n)[::-1]])

    def put(self, at, color, a=1.0, z=None, r=None):
        """at = (slice, coverage) from mask(), or a full-size coverage array"""
        s, m = at if isinstance(at, tuple) else (np.s_[:, :], at)
        m = np.clip(m * a, 0, 1)
        if not m.size:
            return
        self.c[s] = img.mix(self.c[s], np.asarray(color, np.float32), m)
        if z is not None:
            self.z[s] += z * m
        if r is not None:
            self.r[s] = self.r[s] * (1 - m) + r * m

    def fill(self, poly, color, a=1.0, z=None, r=None, soft=0.0):
        self.put(self.mask([poly], soft), color, a, z, r)

    def line(self, pts, width, color, a=1.0, z=None, r=None, soft=0.0):
        self.put(self.mask([self.ribbon(pts, width)], soft), color, a, z, r)

    def brush(self, pts, width, color, a=1.0, dry=0.25, bristles=11, z=None, r=None):
        """Brush stroke: separate bristles that run dry towards the end. width = number or one value per point."""
        p = np.asarray(pts, float)
        n = len(p)
        w = np.broadcast_to(np.asarray(width, float), (n,))
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        nr = np.stack([-t[:, 1], t[:, 0]], 1)
        P, V = [], []
        for b in range(bristles):
            o = ((b + 0.5) / bristles - 0.5) + self.rng.normal(0, 0.02)
            i0 = int(self.rng.uniform(0, 0.06 * dry) * n)
            i1 = int((1 - self.rng.uniform(0, 1) ** 2 * dry) * n)
            q = p + nr * (w * o)[:, None]
            P.append(self.ribbon(q[i0:max(i1, i0 + 2)], w[i0:max(i1, i0 + 2)] / bristles * self.rng.uniform(1.15, 1.7)))
            V.append(1 - dry * self.rng.uniform(0, 0.7))
        self.put(self.mask(P, 0, V), color, a, z, r)

    def wash(self, poly, color, a=0.6, soft=0.0, edge=0.35, grain=0.3, seed=3, cells=30):
        """Watercolour: darker rim, granulation"""
        from scipy.ndimage import gaussian_filter
        s, m = self.mask([poly], soft + 0.004)
        rim = np.clip(m - gaussian_filter(m, 0.012 * self.k), 0, 1) * 2
        g = 1 + grain * self.noise(cells, seed)[s]
        self.put((s, np.clip(m * g * (1 + edge * rim), 0, 1)), color, a)

    def done(self, wear=None):
        """(colour, height, roughness) at the final size"""
        s = (self.H // self.ss, self.W // self.ss)
        return img.resize(self.c, s), img.resize(self.z, s), img.resize(self.r, s)


# ------------------------------------------------------------------ motifs

def feather(base, tip, w, bend=0.0, blunt=0.55):
    """Outline of one feather from its quill to its tip"""
    b, t = np.asarray(base, float), np.asarray(tip, float)
    d = t - b
    n = np.array([-d[1], d[0]])
    s = np.linspace(0, 1, 13)
    prof = np.sin(np.clip(s ** blunt, 0, 1) * math.pi) ** 0.62
    prof[0], prof[-1] = 0.12, 0.0
    c = b + d * s[:, None] + n * (bend * 4 * s * (1 - s))[:, None]
    u = n / max(np.linalg.norm(n), 1e-9)
    return np.vstack([c + u * (w * 0.5 * prof)[:, None], (c - u * (w * 0.5 * prof)[:, None])[::-1]]), c


def crane(cv, pos, size, rot=0.0, flip=1, line=None, seed=2):
    """Red-crowned crane in flight, seen from above as in Song court painting: neck stretched, legs trailing, black inner wing feathers."""
    R = np.random.default_rng(seed)
    ca, sa = math.cos(math.radians(rot)), math.sin(math.radians(rot))

    def T(p):
        p = np.asarray(p, float).reshape(-1, 2) * size * [1, flip]
        return np.stack([p[:, 0] * ca - p[:, 1] * sa, p[:, 0] * sa + p[:, 1] * ca], 1) + pos
    white, shade, black = np.array([0.80, 0.77, 0.70]), np.array([0.50, 0.49, 0.47]), np.array([0.013, 0.013, 0.017])
    lw = size * 0.0065
    outline = np.array([0.055, 0.045, 0.04]) if line is None else np.asarray(line)

    def one(base, tip, w, col, bend=0.0, blunt=0.55, quill=0.35):
        o, c = feather(base, tip, w, bend, blunt)
        cv.fill(T(o), col, 1, 0.25)
        cv.line(T(np.vstack([o, o[:1]])), lw, outline if col[0] > 0.2 else np.array([0.10, 0.10, 0.11]), 0.7)
        if quill:
            cv.line(T(c[:-1]), lw * 0.7, shade if col[0] > 0.2 else np.array([0.07, 0.07, 0.08]), quill)
    # legs first, behind everything
    for dy, L in ((0.016, 1.0), (-0.020, 0.94)):
        g = curve([(-0.34, dy), (-0.68, dy * 1.8 - 0.012), (-1.02 * L, dy * 2.2 - 0.035)], 10)
        cv.line(T(g), size * np.linspace(0.020, 0.011, len(g)), np.array([0.03, 0.03, 0.035]), 1, 0.2)
        for a in (-0.35, 0.0, 0.35):
            e = g[-1] + np.array([-0.085 * math.cos(a), -0.075 * math.sin(a) - 0.01])
            cv.line(T([g[-1], e]), size * 0.007, np.array([0.03, 0.03, 0.035]))
    for s, lift, back in ((-1, 0.86, 0.10), (1, 1.0, 0.0)):                 # far wing (shorter through perspective), then near wing
        sh = np.array([0.13, 0.055 * s])
        el = np.array([0.20 - back * 0.3, 0.30 * s * lift])
        wr = np.array([0.29 - back, 0.60 * s * lift])
        tp = np.array([0.05 - back * 1.6, 1.16 * s * lift])
        arm = curve([sh + [0.05, 0], el + [0.060, 0.02 * s], wr + [0.050, 0.0], (tp * 0.5 + wr * 0.5) + [0.055, 0.02 * s], tp], 10)
        inner = np.vstack([arm, np.array([[-0.10, 0.62 * s * lift], [-0.16 - back, 0.48 * s * lift], [-0.12, 0.30 * s * lift], [-0.16, 0.05 * s]])])
        cv.fill(T(inner), white * 0.93, 1, 0.2)
        cv.fill(T([el + [0, 0.10 * s], [-0.20, 0.36 * s * lift], [-0.27, 0.05 * s], sh]), black, 1, 0.2)
        # primaries: white fingers
        for i in range(10):
            f = i / 9
            b = wr + (np.array([0.02, 0.10 * s]) * (1 - f)) + (el - wr) * f * 0.35
            t = tp * (1 - f) ** 1.0 + np.array([-0.30 - back, 0.56 * s * lift]) * f + np.array([-0.05 * math.sin(f * math.pi), 0.035 * s * math.sin(f * math.pi)])
            one(b, t, 0.088, white * R.uniform(0.93, 1.0), 0.05 * s, 0.5)
        # secondaries: white near the wrist, black towards the body
        for i in range(15):
            f = i / 14
            b = (wr * (1 - f) + el * f) if f < 0.5 else el * (2 - 2 * f) + sh * (2 * f - 1)
            t = np.array([-0.31 - back * (1 - f) - 0.10 * f, (0.53 * (1 - f) ** 0.9 * lift + 0.035 * f) * s])
            one(b + [-0.02, 0], t, 0.095, black if f > 0.30 else white * 0.96, 0.03 * s, 0.5, 0.5)
        # coverts: three rows of scales, white with grey rims
        for row, (n, L, w) in enumerate(((11, 0.215, 0.080), (10, 0.150, 0.070), (9, 0.095, 0.060))):
            for i in range(n):
                f = i / (n - 1)
                b = (wr + (tp - wr) * 0.10) * (1 - f) + sh * f if True else None
                m = np.array([0.055 * math.sin(f * math.pi), 0])
                b = b + m
                t = b + np.array([-L * (0.92 + 0.16 * f), 0.05 * s * (1 - f) * (1 - row * 0.2)])
                one(b, t, w, white * R.uniform(0.95, 1.03), 0.02 * s, 0.42, 0.2)
        cv.line(T(arm - [0.018, 0]), size * np.linspace(0.062, 0.010, len(arm)), white, 1, 0.3)
        cv.line(T(arm), lw * 1.2, outline, 0.8)
    # tail and body
    for i in range(7):
        f = (i - 3) / 3
        one((-0.22, 0.05 * f), (-0.50, 0.085 * f), 0.075, white * 0.97, 0.0, 0.5)
    body = curve([(0.31, 0.0), (0.24, 0.075), (0.05, 0.105), (-0.18, 0.082), (-0.40, 0.0), (-0.18, -0.082), (0.05, -0.105), (0.24, -0.075), (0.31, 0.0)], 10)
    cv.fill(T(body), white, 1, 0.5)
    low = curve([(0.27, -0.02), (0.05, -0.045), (-0.20, -0.03), (-0.38, 0.0), (-0.18, -0.08), (0.05, -0.104), (0.24, -0.074), (0.27, -0.02)], 8)
    cv.fill(T(low), shade, 0.35, soft=size * 0.012)
    cv.line(T(body), lw * 1.2, outline, 0.8)
    for i in range(26):                                                     # small down strokes
        x, y = R.uniform(-0.26, 0.2), R.uniform(-0.07, 0.07)
        cv.line(T([(x, y), (x - 0.045, y * 0.9)]), lw * 0.9, shade, 0.45)
    # neck: white nape, black throat
    nk = curve([(0.27, 0.0), (0.45, 0.035), (0.63, 0.022), (0.80, 0.045), (0.93, 0.090)], 14)
    cv.line(T(nk), size * np.linspace(0.125, 0.050, len(nk)) * (1 + 0.0), white, 1, 0.4)
    k = int(len(nk) * 0.30)
    cv.line(T(nk[k:] + [0, -0.004]), size * np.linspace(0.012, 0.046, len(nk) - k) ** 1.0, black, 1)
    cv.line(T(np.vstack([nk + np.array([0, 1]) * np.linspace(0.0625, 0.025, len(nk))[:, None]])), lw, outline, 0.7)
    cv.line(T(np.vstack([nk - np.array([0, 1]) * np.linspace(0.0625, 0.025, len(nk))[:, None]])), lw, outline, 0.7)
    hd = np.array([0.955, 0.102])
    a = np.linspace(0, 2 * math.pi, 22)
    cv.fill(T(hd + np.stack([0.046 * np.cos(a), 0.034 * np.sin(a)], 1)), white, 1, 0.5)
    cv.fill(T(hd + np.stack([0.030 * np.cos(a) + 0.012, 0.016 * np.sin(a) + 0.020], 1)), np.array([0.50, 0.018, 0.012]), 1, 0.2)      # the red crown
    cv.fill(T(hd + np.stack([0.026 * np.cos(a) + 0.008, 0.013 * np.sin(a) - 0.014], 1)), black, 0.95)
    cv.fill(T([hd + [0.036, 0.012], hd + [0.215, 0.010], hd + [0.036, -0.014]]), np.array([0.20, 0.17, 0.10]), 1, 0.2)
    cv.line(T([hd + [0.036, -0.001], hd + [0.20, 0.008]]), lw * 0.8, outline, 0.9)
    cv.fill(T(hd + np.stack([0.0065 * np.cos(a) + 0.016, 0.0065 * np.sin(a) + 0.002], 1)), np.array([0.5, 0.35, 0.1]))


def blossom(cv, p, r, color, rot=0.0, five=True, a=1.0, z=0.15, rough=0.35, center=None, tilt=1.0):
    """Plum blossom: five round petals, stamens"""
    ca = np.linspace(0, 2 * math.pi, 16)
    for i in range(5):
        t = rot + i * 2 * math.pi / 5
        c = np.array([math.cos(t), math.sin(t) * tilt]) * r * 0.58
        o = np.stack([np.cos(ca) * r * 0.46, np.sin(ca) * r * 0.46 * tilt], 1) + c + p
        cv.fill(o, color, a, z, rough)
    if center is not None:
        for i in range(9):
            t = rot + i * 2 * math.pi / 9
            e = np.array([math.cos(t), math.sin(t) * tilt]) * r * 0.42
            cv.line([p, p + e], r * 0.055, center, 0.9)
            cv.fill(np.stack([np.cos(ca), np.sin(ca)], 1) * r * 0.06 + p + e, center, 1)


def plum(cv, a, b, r, seed=1, color=GOLD, n=9, bend=0.18, twig=1.0, flower=1.0, center=None, wood=None, dry=0.2):
    """A plum branch from a to b with side twigs, buds and blossoms (gold lacquer painting or ink). r = thickness at the start"""
    R = np.random.default_rng(seed)
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    d = (b - a) / L
    nn = np.array([-d[1], d[0]])
    s = np.linspace(0, 1, 9)
    k = np.cumsum(R.normal(0, 0.055, 9))
    k = k - k[0] - (k[-1] - k[0]) * s
    main = curve(a + (b - a) * s[:, None] + nn * ((k + bend * 4 * s * (1 - s)) * L)[:, None], 8)
    col = color if wood is None else wood
    cv.brush(main, np.linspace(r, r * 0.25, len(main)), col, 1, dry, 7, 0.2, 0.35)
    fl = []
    for i in range(n):
        f = R.uniform(0.18, 0.98)
        p = main[int(f * (len(main) - 1))]
        side = 1 if i % 2 else -1
        an = math.atan2(d[1], d[0]) + side * R.uniform(0.5, 1.15)
        l = L * R.uniform(0.10, 0.24) * twig * (1.15 - 0.5 * f)
        q = curve([p, p + np.array([math.cos(an), math.sin(an)]) * l * 0.5 + R.normal(0, 0.02 * L, 2), p + np.array([math.cos(an + 0.15 * side), math.sin(an + 0.15 * side)]) * l], 8)
        cv.brush(q, np.linspace(r * 0.42, r * 0.12, len(q)), col, 1, dry, 4, 0.15, 0.35)
        fl += [q[-1], q[len(q) // 2] + R.normal(0, 0.01 * L, 2)]
    fl += [main[int(x * (len(main) - 1))] for x in (0.35, 0.62, 0.86, 1.0)]
    for i, p in enumerate(fl):
        if R.random() < 0.62:
            blossom(cv, p, L * R.uniform(0.030, 0.050) * flower, color, R.uniform(0, 6.28), center=center, tilt=R.uniform(0.65, 1))
        else:
            c = np.linspace(0, 2 * math.pi, 12)
            cv.fill(np.stack([np.cos(c), np.sin(c) * 0.85], 1) * L * R.uniform(0.010, 0.017) * flower + p, color, 1, 0.15, 0.35)


def bamboo(cv, x, y0, y1, w, seed=3, color=INK, lean=0.05, leaves=16, a=0.9):
    """Ink bamboo: stem in sections, leaves in one stroke each"""
    R = np.random.default_rng(seed)
    y, i, nodes = y0, 0, []
    while y < y1:
        L = (y1 - y0) * R.uniform(0.13, 0.19)
        p0, p1 = np.array([x + lean * (y - y0), y]), np.array([x + lean * (min(y + L, y1) - y0), min(y + L, y1)])
        g = p0 + (p1 - p0) * np.linspace(0.03, 0.97, 9)[:, None]
        ww = w * (1 - 0.35 * (y - y0) / (y1 - y0)) * (1 + 0.18 * np.abs(np.linspace(-1, 1, 9)) ** 3)
        cv.brush(g, ww, color, a * R.uniform(0.75, 1), 0.35, 7)
        nodes.append(p1)
        y += L
        i += 1
    for k in range(leaves):
        p = nodes[int(R.integers(max(0, len(nodes) // 3), len(nodes)))] + R.normal(0, w * 1.2, 2)
        an = R.choice([-0.6, -1.0, -1.5, -2.1, -2.6, -0.2]) + R.normal(0, 0.18)
        L = (y1 - y0) * R.uniform(0.13, 0.24)
        e = p + np.array([math.cos(an), math.sin(an)]) * L
        q = curve([p, (p + e) / 2 + R.normal(0, L * 0.04, 2), e], 9)
        s = np.linspace(0, 1, len(q))
        cv.brush(q, w * 0.95 * np.sin(np.clip(s * 1.12, 0, 1) * math.pi) ** 0.8 + 0.0008, color, a * R.uniform(0.6, 1), 0.2, 6)


def goldleaf(cv, leaf=0.109, seed=4, base=GOLD):
    """Aged gold leaf in squares with overlaps, scratches, patina towards the edges"""
    X, Y = cv.xy()
    R = np.random.default_rng(seed)
    nx, ny = int(cv.w / leaf) + 2, int(cv.h / leaf) + 2
    t = R.normal(1, 0.045, (ny, nx)).astype(np.float32)
    warp = 0.004 * cv.noise(6, seed + 1)
    i, j = np.clip(((X + warp) / leaf).astype(int), 0, nx - 1), np.clip(((Y + warp) / leaf).astype(int), 0, ny - 1)
    fx, fy = (X + warp) / leaf % 1, (Y + warp) / leaf % 1
    seam = np.exp(-np.minimum(fx, fy) * leaf * cv.k / 3.0)
    c = np.asarray(base, np.float32) * (t[j, i] * (1 + 0.16 * cv.noise(9, seed + 2) + 0.10 * cv.noise(60, seed + 3)))[..., None]
    c = c * (1 + 0.13 * (seam * (0.6 + 0.8 * cv.noise(14, seed + 9)))[..., None])
    worn = img.smooth(0.28, 0.62, cv.noise(7, seed + 5, 5) + 0.25 * cv.noise(45, seed + 6))
    c = img.mix(c, np.array([0.17, 0.075, 0.035], np.float32), worn * 0.55)                        # the red ground shows where the leaf is gone
    ed = np.minimum(np.minimum(X, cv.w - X), np.minimum(Y, cv.h - Y))
    c = img.mix(c, c * np.array([0.62, 0.52, 0.42], np.float32), np.exp(-ed / 0.05) * 0.7)
    cv.c = c
    cv.r[:] = 0.42 + 0.2 * worn + 0.06 * cv.noise(30, seed + 7)
    cv.z += 0.04 * seam


def disc(p, r, n=48, rx=1.0, wob=0.0, seed=0):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    k = 1 + wob * np.sin(a * 3 + seed) + wob * 0.6 * np.sin(a * 7 + seed * 2.3)
    return np.stack([p[0] + np.cos(a) * r * rx * k, p[1] + np.sin(a) * r * k], 1)


def pine(cv, pts, r, seed=5, pads=9, size=0.17, wood=(0.055, 0.030, 0.020), green=(0.020, 0.060, 0.038)):
    """Old pine in the court manner: scaly trunk, needles in round fans that overlap into flat cushions"""
    R = np.random.default_rng(seed)
    m = curve(pts, 12)
    w = np.linspace(r, r * 0.28, len(m))
    cv.line(m, w * 1.06, np.array([0.012, 0.010, 0.010]), 0.9, 0.2)
    cv.line(m, w * 0.92, np.asarray(wood), 1, 0.1)
    for i in range(int(len(m) * 2.4)):                                      # bark scales
        j = int(R.integers(2, len(m) - 2))
        t = m[j + 1] - m[j - 1]
        t /= np.linalg.norm(t)
        n = np.array([-t[1], t[0]])
        c = m[j] + n * R.uniform(-0.4, 0.4) * w[j]
        cv.line(disc(c, w[j] * 0.16, 9), w[j] * 0.05, np.array([0.16, 0.10, 0.055]), 0.55)
    ends = []
    for i in range(pads):
        f = 0.22 + 0.78 * (i + 0.5) / pads
        j = int(f * (len(m) - 1))
        side = 1 if i % 2 else -1
        an = math.atan2(*(m[min(j + 1, len(m) - 1)] - m[j - 1])[::-1]) + side * R.uniform(0.35, 1.0)
        L = size * R.uniform(1.0, 1.9)
        e = m[j] + np.array([math.cos(an) * 1.15, math.sin(an) * 0.75]) * L
        q = curve([m[j], (m[j] + e) / 2 + R.normal(0, 0.02, 2), e], 8)
        cv.line(q, np.linspace(w[j] * 0.42, w[j] * 0.14, len(q)), np.asarray(wood) * 0.8, 1, 0.1)
        ends += [e, (q[len(q) // 2] + e) / 2 + R.normal(0, 0.015, 2)]
    ends.append(m[-1])
    for e in ends:
        for k in range(5):
            c = e + np.array([R.normal(0, size * 0.55), R.normal(size * 0.05, size * 0.15)])
            s = size * R.uniform(0.42, 0.66)
            g = np.asarray(green) * R.uniform(0.7, 1.5)
            fan = np.vstack([[c], c + np.stack([np.cos(np.linspace(-0.3, math.pi + 0.3, 12)) * s, np.sin(np.linspace(-0.3, math.pi + 0.3, 12)) * s * 0.72], 1)])
            cv.fill(fan, g * 0.7, 0.72, soft=0.004)
            for a in np.linspace(-0.35, math.pi + 0.35, 24):
                cv.line([c, c + np.array([math.cos(a), math.sin(a) * 0.74]) * s * R.uniform(0.86, 1.12)], [s * 0.045, s * 0.012], g * R.uniform(0.7, 2.0), 0.9)
            if R.random() < 0.6:
                cv.line(c + np.stack([np.cos(np.linspace(0, math.pi, 12)) * s, np.sin(np.linspace(0, math.pi, 12)) * s * 0.74], 1), s * 0.02, GOLD * 1.1, 0.5, r=0.3)


def hills(cv, y, h, seed, body, top, n=7, x0=-0.2, x1=2.4):
    """Blue-and-green mountains: stacked rounded peaks, mineral pigment that fades towards the foot, gold outline"""
    R = np.random.default_rng(seed)
    X, Y = cv.xy()
    order = np.argsort(R.uniform(0, 1, n))
    for i in order:
        c = x0 + (x1 - x0) * (i + R.uniform(0.2, 0.8)) / n
        w, k = (x1 - x0) / n * R.uniform(0.8, 1.35), h * R.uniform(0.55, 1.0)
        s = np.linspace(-1, 1, 41)
        prof = (1 - np.abs(s) ** 1.8) * (1 + 0.10 * np.sin(s * 9 + R.uniform(0, 6)) + 0.06 * np.sin(s * 23 + R.uniform(0, 6)))
        ln = np.stack([c + s * w, y + k * np.clip(prof, 0, None)], 1)
        sl, m = cv.mask([np.vstack([ln, [[c + w, -1], [c - w, -1]]])])
        f = np.clip((Y[sl] - y) / max(k, 1e-4), 0, 1)
        col = img.mix(np.asarray(top), np.asarray(body), np.clip(f * 1.25, 0, 1)) * (1 + 0.35 * cv.noise(22, seed + i)[sl])[..., None]
        cv.c[sl] = img.mix(cv.c[sl], col, m * np.clip(0.25 + f * 1.1, 0, 0.93))
        for q in range(3):                                                   # folds of the slope
            o = R.uniform(-0.5, 0.5)
            t = np.linspace(0, 1, 12)
            cv.line(np.stack([c + o * w * (0.4 + 0.9 * t) + 0.01 * np.sin(t * 9), y + k * (1 - abs(o) ** 1.8) * (0.93 - 0.75 * t)], 1), np.linspace(0.006, 0.001, 12), np.asarray(body) * 0.45, 0.6)
        cv.line(ln, 0.0042, np.array([0.55, 0.36, 0.11]), 0.85, r=0.3)


def cloudband(cv, y, seed, color, h=0.05, a=0.9, x0=0.0, x1=2.2, outline=None):
    """Cloud band with round scalloped ends, as on painted screens"""
    R = np.random.default_rng(seed)
    P = []
    for i in range(5):
        a0 = R.uniform(x0 - 0.2, x1)
        L = R.uniform(0.35, 0.9)
        yy = y + R.normal(0, h * 0.8)
        hh = h * R.uniform(0.35, 0.8)
        t = np.linspace(0, math.pi, 10)
        P.append(np.vstack([np.stack([a0 + L + np.sin(t) * hh, yy + np.cos(t) * hh], 1), np.stack([a0 - np.sin(t) * hh, yy - np.cos(t) * hh], 1)]))
    m = cv.mask(P, 0.002)
    cv.put(m, color, a)
    if outline is not None:
        for p in P:
            cv.line(np.vstack([p, p[:1]]), 0.0035, outline, 0.35)


def writing(cv, text, x, y, s, color=INK, a=0.9):
    """A column of brush writing: x = its middle, y = its upper end, s = height of a character. Only real words in standard characters are written
    anywhere: strokes that merely look like writing are read as wrong characters."""
    f = ImageFont.truetype(BRUSH, int(round(s * cv.k)))
    for i, ch in enumerate(text):
        b = f.getbbox(ch)
        im = Image.new('L', (b[2] - b[0] + 2, b[3] - b[1] + 2), 0)
        ImageDraw.Draw(im).text((1 - b[0], 1 - b[1]), ch, font=f, fill=255)
        c, r = int(round(x * cv.k - im.width / 2)), int(round((cv.h - y + (i + 0.5) * s) * cv.k - im.height / 2))
        cv.put((np.s_[r:r + im.height, c:c + im.width], np.asarray(im, np.float32) / 255), color, a)


def seal(cv, p, s, color=(0.36, 0.022, 0.014)):
    """Square seal of the couriers, s = half its width: the character for letter and trust, cut out of the red"""
    x, y = p
    cv.fill([(x - s, y - s), (x + s, y - s), (x + s, y + s), (x - s, y + s)], np.asarray(color), 0.92)
    writing(cv, '信', x, y + s * 0.85, s * 1.7, np.array([0.55, 0.42, 0.28]))


# ------------------------------------------------------------------ the pictures of the lobby

SCREEN = (2.10, 1.70)


def screen_picture(px, ss=2):
    cv = Canvas(SCREEN[0], SCREEN[1], px, ss, seed=11)
    goldleaf(cv, 0.105, 4, (0.58, 0.375, 0.115))
    # pale moon behind the crane: the sky round it is washed darker, shell white lies on the leaf, clouds pass in front
    moon, X, Y = np.array([1.50, 1.20]), *cv.xy()
    q = np.hypot(X - moon[0], Y - moon[1]) - 0.235
    cv.c = img.mix(cv.c, np.array([0.30, 0.185, 0.070], np.float32), np.exp(-np.clip(q, 0, None) / 0.13) * 0.62)
    s, m = cv.mask([disc(moon, 0.235, 90)], 0.0015)
    cv.put((s, m * np.clip(0.86 + 0.22 * cv.noise(5, 8)[s], 0, 1)), np.array([0.72, 0.68, 0.55]), 0.95, 0.1, 0.55)
    cloudband(cv, 1.06, 3, np.array([0.60, 0.40, 0.135]), 0.045, 0.92, 1.0, 1.9, np.array([0.25, 0.14, 0.05]))
    hills(cv, 0.30, 0.42, 21, (0.075, 0.150, 0.150), (0.42, 0.31, 0.12), 6)
    cloudband(cv, 0.42, 9, np.array([0.60, 0.40, 0.135]), 0.05, 0.9, -0.2, 2.2, np.array([0.25, 0.14, 0.05]))
    hills(cv, 0.10, 0.36, 33, (0.030, 0.085, 0.125), (0.33, 0.27, 0.13), 7)
    hills(cv, -0.06, 0.26, 47, (0.045, 0.105, 0.070), (0.20, 0.17, 0.08), 6)
    cloudband(cv, 0.10, 15, np.array([0.60, 0.40, 0.135]), 0.05, 0.9, -0.2, 2.2, np.array([0.25, 0.14, 0.05]))
    pine(cv, [(-0.10, 0.42), (0.10, 0.74), (0.22, 1.02), (0.12, 1.26), (0.34, 1.46), (0.62, 1.50)], 0.10, 5, 9, 0.125)
    plum(cv, (-0.05, 0.60), (0.62, 0.74), 0.026, 14, np.array([0.55, 0.030, 0.022]), 7, 0.12, 1.0, 1.0, np.array([0.7, 0.5, 0.15]), np.array([0.05, 0.028, 0.02]))
    crane(cv, np.array([1.13, 1.00]), 0.50, 21)
    crane(cv, np.array([1.86, 0.60]), 0.155, 34, seed=5)
    writing(cv, '松鹤延年', 2.005, 1.57, 0.078)                                # pine and crane wish long years: what the picture says
    seal(cv, (2.005, 1.225), 0.020)
    # age: folds rubbed at every panel joint, soot from the lamps, fine craquelure
    d = np.abs((X / 0.42 + 0.5) % 1 - 0.5) * 0.42
    cv.c = img.mix(cv.c, cv.c * np.array([0.60, 0.52, 0.42], np.float32), np.exp(-d / 0.012) * 0.75)
    ed = np.minimum(Y, SCREEN[1] - Y)
    cv.c = img.mix(cv.c, cv.c * np.array([0.55, 0.48, 0.40], np.float32), np.exp(-ed / 0.05) * 0.7)
    cr = img.worley(512, 40, 3, 2) - img.worley(512, 40, 3, 1)
    cr = np.asarray(Image.fromarray(np.tile(cr, (1, 1))).resize((max(cv.W, cv.H),) * 2, Image.BICUBIC), np.float32)[:cv.H, :cv.W]
    cv.c = cv.c * (1 - 0.18 * np.clip(1 - cr / 0.05, 0, 1) * img.smooth(-0.1, 0.4, cv.noise(5, 71)))[..., None]
    return cv.done()


def fan_picture(px, ss=3):
    """Gale fan, unfolded flat: x -0.5..0.5 becomes 0..1, pivot at (0.5, 0). Ivory paper, browned towards the rim, with sprinkled gold; an old plum in ink
    enters from the right guard and bends over the leaf, a second twig answers from the left. Small red blossoms: no red field, no disc, nothing in rays."""
    cv = Canvas(1.0, 0.5, px, ss, IVORY, 0.7, 7)
    X, Y = cv.xy()
    r = np.hypot(X - 0.5, Y) * 2
    k = img.smooth(0.80, 1.02, r + 0.05 * cv.noise(7, 3))
    cv.c = img.mix(cv.c * (1.04 + 0.05 * cv.noise(60, 2) + 0.05 * cv.noise(6, 5))[..., None], np.array([0.50, 0.345, 0.190], np.float32), k * 0.55)
    R = np.random.default_rng(12)
    P = lambda a, q: np.array([0.5 + math.cos(math.radians(a)) * q * 0.5, math.sin(math.radians(a)) * q * 0.5])
    for i in range(260):                                                        # gold flecks, thicker towards the rim
        cv.fill(disc(P(R.uniform(8, 172), 0.98 - abs(R.normal(0, 0.13))), R.uniform(0.0008, 0.0026), 5, wob=0.4, seed=i), GOLD * R.uniform(0.75, 1.1), 0.8, r=0.35)
    red, eye = np.array([0.46, 0.030, 0.018]), np.array([0.72, 0.52, 0.20])
    trunk = curve([P(*q) for q in ((6, 0.93), (15, 0.90), (24, 0.79), (33, 0.75), (42, 0.78), (51, 0.68), (62, 0.71), (74, 0.64))], 10)
    cv.brush(trunk, np.linspace(0.027, 0.007, len(trunk)), INK, 0.95, 0.22, 13)
    for i in range(16):                                                         # moss dots on the old wood
        cv.fill(disc(trunk[int(R.uniform(0.05, 0.8) * len(trunk))] + R.normal(0, 0.007, 2), R.uniform(0.0022, 0.0042), 8), INK, 0.8)
    for a, b, w, seed, n, bend in (((36, 0.76), (69, 0.90), 0.0095, 3, 5, -0.10), ((72, 0.64), (108, 0.80), 0.0085, 8, 6, -0.10), ((48, 0.69), (30, 0.52), 0.0060, 5, 3, 0.10), ((172, 0.78), (138, 0.80), 0.0085, 14, 5, 0.06)):
        plum(cv, P(*a), P(*b), w, seed, red, n, bend, 1.0, 0.0165 / np.linalg.norm(P(*a) - P(*b)) / 0.04, eye, INK, 0.3)
    a = np.linspace(0.03, math.pi - 0.03, 80)
    for q, w in ((0.489, 0.014), (0.232, 0.008)):
        cv.line(np.stack([0.5 + np.cos(a) * q, np.sin(a) * q], 1), w, GOLD * 1.05, 0.97, r=0.3)
    return cv.done()


def thread_picture(px, w=0.10, h=0.24, ss=4):
    """Red silk fringe: hanging threads, thicker shadows between the strands"""
    cv = Canvas(w, h, px, ss, (0.10, 0.007, 0.006), 0.55, 4)
    R = np.random.default_rng(6)
    for i in range(150):
        x = R.uniform(0, w)
        y = np.linspace(-0.01, h + 0.01, 14)
        cv.line(np.stack([x + R.normal(0, 0.0014) + 0.0022 * np.sin(y * R.uniform(8, 26) + R.uniform(0, 6)), y], 1), R.uniform(0.0008, 0.0020), np.array([0.40, 0.030, 0.020]) * R.uniform(0.45, 1.25), 0.9, 0.35 * R.uniform(0.4, 1))
    return cv.done()


def chart_picture(px, w=0.42, h=0.30, ss=3):
    """Courier's route map: ink mountains, a river, red route between three seals, its title in a box at the right"""
    cv = Canvas(w, h, px, ss, IVORY * np.array([0.92, 0.86, 0.76]), 0.72, 21)
    cv.c *= (1 + 0.16 * cv.noise(12, 2) + 0.08 * cv.noise(120, 3, 2))[..., None]
    R = np.random.default_rng(5)
    for i in range(26):
        c, y = R.uniform(0.02, w - 0.02), R.uniform(0.03, h * 0.86)
        s, k = R.uniform(0.018, 0.045), R.uniform(0.018, 0.050)
        t = np.linspace(-1, 1, 15)
        ln = np.stack([c + t * s, y + k * (1 - np.abs(t) ** 1.4) * (1 + 0.16 * np.sin(t * 8 + i))], 1)
        cv.wash(np.vstack([ln, [[c, y - 0.004]]]), INK * 6, 0.40, 0.003, 0.3, 0.3, i)
        cv.brush(ln, 0.0022, INK, 0.8, 0.3, 3)
    rv = curve([(-0.01, 0.10), (0.08, 0.13), (0.16, 0.09), (0.25, 0.15), (0.34, 0.12), (0.43, 0.19)], 14)
    cv.line(rv, 0.012, np.array([0.10, 0.19, 0.22]), 0.55, soft=0.001)
    rt = curve([(0.05, 0.22), (0.13, 0.19), (0.19, 0.23), (0.27, 0.20), (0.36, 0.07)], 16)
    for i in range(0, len(rt) - 3, 5):
        cv.line(rt[i:i + 4], 0.0030, VERM, 0.95)
    for p in ((0.05, 0.22), (0.19, 0.23), (0.36, 0.07)):
        seal(cv, p, 0.0085)
    x, y, s = w - 0.032, h - 0.022, 0.030
    b = [(x - 0.019, y - 0.098), (x + 0.019, y - 0.098), (x + 0.019, y + 0.006), (x - 0.019, y + 0.006)]
    cv.fill(b, IVORY * 0.95, 0.85)
    cv.line(b + b[:1], 0.0018, INK, 0.7)
    writing(cv, '驿路图', x, y, s)
    for x in (w / 3, w * 2 / 3):
        cv.line([(x, 0), (x, h)], 0.0016, IVORY * 0.5, 0.5, -0.12)
    cv.line([(0, h / 2), (w, h / 2)], 0.0016, IVORY * 0.5, 0.5, -0.12)
    X, Y = cv.xy()
    ed = np.minimum(np.minimum(X, w - X), np.minimum(Y, h - Y))
    cv.c = img.mix(cv.c, cv.c * np.array([0.62, 0.50, 0.36], np.float32), np.exp(-ed / 0.010) * 0.8)
    return cv.done()


def banner_picture(px, ss=3, w=0.56, h=1.90):
    """Dark vermilion silk with a woven ground, a roundel with a flowering plum sprig in gold, a gold brocade heading and hem"""
    cv = Canvas(w, h, px, ss, (0.225, 0.016, 0.012), 0.62, 9)
    X, Y = cv.xy()
    base = cv.c.copy()
    P = []
    for j in range(24):                                                      # damask: small hexagon lattice, tone on tone
        for i in range(8):
            c = (i * 0.08 + (j % 2) * 0.04, j * 0.0693 * 1.2)
            P.append(disc(c, 0.030, 6, 1.0))
    s, m = cv.mask(P)
    cv.put((s, m), (0.275, 0.022, 0.015), 0.65, None, 0.45)
    s, m = cv.mask([disc(p.mean(0), 0.012, 6) for p in P])
    cv.put((s, m), (0.18, 0.012, 0.010), 0.7)
    c = np.array([w / 2, h * 0.60])
    R = 0.185
    for q, t in ((R, 0.011), (R * 0.93, 0.0035)):
        o = disc(c, q, 72)
        cv.line(np.vstack([o, o[:1]]), t, GOLD * 1.1, 0.97, 0.15, 0.33)
    dark = np.array([0.16, 0.05, 0.02])
    # a sprig bent to the ring, as in woven roundels: one open blossom, two smaller ones, buds. No crest: no ring of petals, no symmetry
    for q, t in ((((-0.50, -0.66), (-0.62, -0.22), (-0.42, 0.20), (0.02, 0.56), (0.46, 0.62)), 0.085), (((-0.56, -0.44), (-0.18, -0.60), (0.30, -0.62), (0.64, -0.38)), 0.060), (((-0.47, 0.10), (-0.66, 0.34), (-0.60, 0.56)), 0.040)):
        q = curve([c + R * np.array(p) for p in q], 10)
        cv.line(q, R * np.linspace(t, t * 0.4, len(q)), GOLD * 0.92, 0.97, 0.15, 0.33)
    for (u, v), q, a0 in (((0.10, 0.02), 0.50, 0.35), ((0.46, 0.58), 0.235, 1.0), ((0.60, -0.40), 0.215, 0.1)):
        p = c + R * np.array([u, v])
        for i in range(5):                                                   # five round petals, one over the other
            a = a0 + i * 2 * math.pi / 5
            o = disc(p + R * q * 0.55 * np.array([math.cos(a), math.sin(a)]), R * q * 0.47, 24)
            cv.fill(o, GOLD * 1.14, 1, 0.15, 0.33)
            cv.line(np.vstack([o, o[:1]]), R * 0.016, dark, 0.75)
        cv.fill(disc(p, R * q * 0.20, 16), GOLD * 1.14, 1, 0.1, 0.33)
        for i in range(10):
            a = a0 + 0.31 + i * math.pi / 5
            e = p + R * q * (0.50 if i % 2 else 0.40) * np.array([math.cos(a), math.sin(a)])
            cv.line([p, e], R * 0.014, dark, 0.85)
            cv.fill(disc(e, R * q * 0.045, 8), dark, 0.9)
    for u, v, q in ((-0.60, 0.60, 0.085), (-0.70, 0.02, 0.070), (-0.10, 0.66, 0.075), (0.16, -0.72, 0.075), (-0.20, -0.42, 0.065)):
        p = c + R * np.array([u, v])
        cv.fill(disc(p, R * q, 14), GOLD * 1.10, 1, 0.15, 0.33)
        cv.line(np.vstack([disc(p, R * q, 14), disc(p, R * q, 14)[:1]]), R * 0.014, dark, 0.6)
    for y0, y1 in ((h - 0.16, h), (0, 0.13)):                                # brocade bands
        cv.fill([(0, y0), (w, y0), (w, y1), (0, y1)], np.array([0.30, 0.18, 0.055]), 1, 0.1, 0.45)
        n = 14
        for i in range(n):
            x = (i + 0.5) * w / n
            blossom(cv, np.array([x, (y0 + y1) / 2]), w / n * 0.42, np.array([0.19, 0.014, 0.010]) if i % 2 else np.array([0.60, 0.40, 0.13]), i, z=0.1, rough=0.45)
        for y in (y0 + 0.008, y1 - 0.008):
            cv.line([(0, y), (w, y)], 0.006, GOLD * 1.1, 0.95, 0.1, 0.33)
    for x in (0.018, w - 0.018):
        cv.line([(x, 0.13), (x, h - 0.16)], 0.007, GOLD * 0.95, 0.9, 0.1, 0.35)
    weave = 1 + 0.10 * cv.noise((90), 4, 2) + 0.12 * cv.noise(5, 6)
    cv.c = cv.c * weave[..., None]
    return cv.done()


def chest_picture(px, w=0.84, h=0.46, seed=3, ss=3):
    """Black lacquer front with a plum tree in raised gold lacquer"""
    cv = Canvas(w, h, px, ss, (0.0125, 0.0085, 0.0080), 0.17, seed)
    cv.c *= (1 + 0.25 * cv.noise(6, seed))[..., None]
    R = np.random.default_rng(seed)
    for i in range(700):                                                     # gold dust thrown on in drifts
        p = np.array([R.uniform(0, w), abs(R.normal(0, h * 0.28))])
        cv.fill(disc(p, R.uniform(0.0006, 0.0018), 6), GOLD * R.uniform(0.4, 0.9), 0.7, 0, 0.35)
    plum(cv, (w * 0.02, h * 0.18), (w * 0.60, h * 0.72), 0.020, seed + 5, GOLD * 1.12, 10, 0.16, 1.15, 1.0, np.array([0.33, 0.03, 0.02]), None, 0.12)
    plum(cv, (w * 1.0, h * 0.92), (w * 0.62, h * 0.55), 0.012, seed + 9, GOLD * 1.0, 6, -0.12, 1.2, 1.2, np.array([0.33, 0.03, 0.02]), None, 0.12)
    o = 0.014
    b = [(o, o), (w - o, o), (w - o, h - o), (o, h - o), (o, o)]
    cv.line(b, 0.0045, GOLD * 1.1, 0.9, 0.2, 0.3)
    X, Y = cv.xy()
    ed = np.minimum(np.minimum(X, w - X), np.minimum(Y, h - Y))
    rub = np.exp(-ed / 0.006) * np.clip(cv.noise(30, 5) * 2 + 0.4, 0, 1)      # rubbed edges show the red under-coat
    cv.c = img.mix(cv.c, np.array([0.13, 0.020, 0.012], np.float32), rub * 0.8)
    cv.r = np.clip(cv.r + 0.10 * np.clip(cv.noise(18, 2), 0, 1) + rub * 0.25, 0.08, 0.9)
    return cv.done()


def letter_picture(px, seed, w=0.11, h=0.235, ss=4):
    """Folded letter: an envelope with the red strip, or an open sheet; both with a seal"""
    cv = Canvas(w, h, px, ss, IVORY * np.array([1.02, 1.0, 0.95]), 0.75, seed)
    cv.c *= (1 + 0.10 * cv.noise(40, seed) + 0.14 * cv.noise(260, seed + 1, 2))[..., None]
    if seed % 2:
        cv.fill([(w * 0.30, 0), (w * 0.70, 0), (w * 0.70, h), (w * 0.30, h)], np.array([0.40, 0.045, 0.028]), 0.85)
        cv.fill([(w * 0.35, h * 0.12), (w * 0.65, h * 0.12), (w * 0.65, h * 0.9), (w * 0.35, h * 0.9)], IVORY * 1.02, 0.95)
        writing(cv, '平安家书', w * 0.5, h * 0.87, 0.0310)
        seal(cv, (w * 0.5, h * 0.215), 0.0115)
    else:
        for i, t in enumerate(('见字如面', '山高路远', '一路平安')):
            writing(cv, t, w * (0.81 - i * 0.28), h * 0.90, 0.0265)
        seal(cv, (w * 0.25, h * 0.32), 0.0095)
    for y in (h * 0.335, h * 0.665):                                         # folds
        cv.line([(0, y), (w, y)], 0.0016, IVORY * 0.55, 0.45, -0.1)
    return cv.done()


def glow_picture(px, lattice=False, w=0.17, h=0.26, ss=3):
    """Lantern paper lit from inside: brightest around the flame, ribs and fibres, darker towards the frame. lattice = with the bronze tracery
    of the hanging lanterns in front of it: a plum blossom in a ring on a ground of linked circles. As a part of the picture its fine bars stay
    smooth at any distance."""
    cv = Canvas(w, h, px, ss, (1, 1, 1), 0.8, 3)
    X, Y = cv.xy()
    d = np.hypot((X - w / 2) / w * 1.15, (Y - h * 0.42) / h * 1.05)
    k = 0.20 + 0.80 * np.exp(-(d / 0.42) ** 2)
    k *= 1 + 0.10 * cv.noise(60, 4) + 0.10 * cv.noise(200, 5, 2)
    c = np.stack([k ** 0.55, k ** 0.95 * 0.86, k ** 1.55 * 0.62], -1)
    cv.c = np.clip(c, 0, 1).astype(np.float32)
    if lattice:
        g = cv.c.copy()
        bars = g * 0.07 + np.array([0.024, 0.013, 0.006], np.float32)                 # bronze against the light: the flame still shines round it

        def lay(polys, soft=0.0):
            s, m = cv.mask(polys, soft)
            cv.c[s] = cv.c[s] * (1 - m[..., None]) + bars[s] * m[..., None]
        th = np.linspace(0, 2 * math.pi, 49)
        ring = lambda x, y, r: np.stack([x + np.cos(th) * r, y + np.sin(th) * r], 1)
        cx, cy, q, r = w / 2, h / 2, 0.0425, 0.0300
        lay([cv.ribbon(ring(cx + i * q, cy + j * q, r), 0.0036) for i in range(-2, 3) for j in range(-3, 4)])
        s, m = cv.mask([ring(cx, cy, 0.0455)])                                         # clear the middle for the flower
        cv.c[s] = cv.c[s] * (1 - m[..., None]) + g[s] * m[..., None]
        P = [cv.ribbon(ring(cx, cy, 0.0455), 0.0056), ring(cx, cy, 0.0065)]
        for i in range(5):                                                             # five round petals; more of them would make a chrysanthemum crest
            a = math.pi / 2 + i * 2 * math.pi / 5
            e, t = np.array([math.cos(a), math.sin(a)]), a + np.radians(np.linspace(-92, 92, 21))
            P.append(cv.ribbon(np.array([cx, cy]) + e * 0.0205 + 0.0145 * np.stack([np.cos(t), np.sin(t)], 1), 0.0034))
            P += [cv.ribbon(np.array([[cx, cy], [cx, cy] + e * 0.0185]), 0.0024), ring(cx + e[0] * 0.0190, cy + e[1] * 0.0190, 0.0030)]
        lay(P)
        t = 0.0085
        o = 0.01                                                                       # a little beyond the edge of the picture
        lay([[(-o, -o), (w + o, -o), (w + o, t), (-o, t)], [(-o, h - t), (w + o, h - t), (w + o, h + o), (-o, h + o)], [(-o, -o), (t, -o), (t, h + o), (-o, h + o)],
             [(w - t, -o), (w + o, -o), (w + o, h + o), (w - t, h + o)]])
    return cv.done()


def art_atlas(out, q=(80, 78), cache=None):
    """All unique pictures in one 1024 x 512 atlas. Returns {name: (u0, v0, u1, v1)} with v up (Blender)."""
    W, H = 1024, 512
    A = np.zeros((H, W, 3), np.float32) + 0.05
    Z = np.zeros((H, W), np.float32)
    R = np.full((H, W), 0.6, np.float32)
    reg = {}

    def put(name, pic, x, y, pad=3):
        c, z, r = pic
        h, w = z.shape
        c, z, r = (np.pad(a, ((pad, pad), (pad, pad)) + ((0, 0),) * (a.ndim - 2), 'edge') for a in (c, z, r))
        assert x >= 0 and y >= 0 and x + w + 2 * pad <= W and y + h + 2 * pad <= H, (name, x, y, w, h)
        s = np.s_[y:y + h + 2 * pad, x:x + w + 2 * pad]
        A[s], Z[s], R[s] = c, z, r
        reg[name] = ((x + pad + 0.5) / W, 1 - (y + pad + h - 0.5) / H, (x + pad + w - 0.5) / W, 1 - (y + pad + 0.5) / H)
    put('screen', screen_picture(236), 0, 0)
    put('chest', chest_picture(186), 0, 408)                                 # 156 x 86
    put('chesttop', chest_picture(186, 0.84, 0.46, 8), 164, 408)
    for i in range(3):
        put('letter%d' % i, letter_picture(400, 10 + i), 330 + i * 52, 408)  # 44 x 94
    put('banner', banner_picture(262), 504, 0)                               # 147 x 498
    put('fan', fan_picture(352), 660, 0)                                     # 352 x 176
    put('glow', glow_picture(700), 660, 186)                                 # 119 x 182
    put('lattice', glow_picture(760, True), 862, 304)                        # 129 x 198
    put('thread', thread_picture(620), 792, 186)                             # 62 x 149
    put('chart', chart_picture(360), 862, 186)                               # 151 x 108
    n = img.normal_from_height(img.blur(Z, 0.6), 0.9)
    k = img.save_set(out, A, n, np.clip(R, 0.05, 0.95), *q)
    print('[tex] %s %.0f KB' % (os.path.basename(out), k / 1024))
    return reg


# ------------------------------------------------------------------ cut-out pictures: maple leaves

def maple(cv, c, r, rot, seed):
    """Full-moon maple leaf in autumn red: seven toothed lobes, veins, uneven colour. Painted with its mask in cv.m and thickness in cv.t"""
    R = np.random.default_rng(seed)
    lobes = ((90, 1.00, 0.118), (50, 0.94, 0.112), (130, 0.96, 0.112), (10, 0.78, 0.100), (170, 0.76, 0.100), (-34, 0.44, 0.075), (214, 0.46, 0.075))
    P, veins = [], []
    for a, L, w in lobes:
        a = math.radians(a + rot + R.normal(0, 3))
        L = L * r * R.uniform(0.93, 1.05)
        d, n = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        bend = R.normal(0, 0.05)
        side = []
        for s in (-1, 1):
            t = np.linspace(0, 1, 15)
            wd = np.interp(t, [0, 0.20, 0.50, 0.74, 0.9, 1.0], [0.60, 0.62, 1.0, 0.56, 0.20, 0.0]) * w * r * 1.12
            wd = wd * (1 + np.where(np.arange(15) % 2, 0.16, -0.10) * (t > 0.2))
            side.append(c + d * (t * L)[:, None] + n * (s * wd + bend * L * t * t)[:, None])
        P.append(np.vstack([side[0], side[1][::-1]]))
        t = np.linspace(0, 0.96, 10)
        veins.append((c + d * (t * L)[:, None] + n * (bend * L * t * t)[:, None], np.linspace(0.022, 0.004, 10) * r))
    P.append(disc(c, r * 0.15, 14))
    s, m = cv.mask(P)
    tone = 0.5 + 0.5 * cv.noise(5 / max(r, 1e-3) * 0.35, seed)[s] + 0.25 * cv.noise(30 / max(r, 1e-3) * 0.35, seed + 1)[s]
    X, Y = cv.xy()
    q = np.hypot(X[s] - c[0], Y[s] - c[1]) / r
    col = img.mix(np.array([0.235, 0.014, 0.012], np.float32), np.array([0.52, 0.060, 0.022], np.float32), np.clip(tone, 0, 1))
    col = img.mix(col, np.array([0.13, 0.012, 0.010], np.float32), np.clip((q - 0.72) * 2.2, 0, 1) * 0.65)
    keep = m > 0.02
    cv.c[s] = np.where(keep[..., None], col, cv.c[s])
    cv.m[s] = np.maximum(cv.m[s], m)
    cv.t[s] = np.where(keep, 0.72 + 0.2 * tone, cv.t[s])
    for p, w in veins:
        cv.put(cv.mask([cv.ribbon(p, w)]), np.array([0.33, 0.055, 0.030]), 0.85)
        sv, mv = cv.mask([cv.ribbon(p, w * 1.3)])
        cv.t[sv] = cv.t[sv] * (1 - 0.5 * mv)
    st = c + np.array([[0, 0], [R.normal(0, 0.06), -0.30], [R.normal(0, 0.12), -0.62]]) @ np.array([[math.cos(math.radians(rot)), math.sin(math.radians(rot))], [-math.sin(math.radians(rot)), math.cos(math.radians(rot))]]) * r
    sm = cv.mask([cv.ribbon(curve(st, 6), r * 0.030)])
    cv.m[sm[0]] = np.maximum(cv.m[sm[0]], sm[1])
    cv.put(sm, np.array([0.20, 0.020, 0.014]))


def spray(cv, x0, y0, w, h, seed, n=17, r=0.088, down=0.0):
    """A maple twig with its leaves in flat layers. The twig enters at the left edge (down = 0) or at the top (down = 1)."""
    R = np.random.default_rng(seed)
    if down:
        ax = curve([(x0 + w * 0.5, y0 + h), (x0 + w * 0.42, y0 + h * 0.72), (x0 + w * 0.58, y0 + h * 0.42), (x0 + w * 0.5, y0 + h * 0.16)], 10)
    else:
        ax = curve([(x0, y0 + h * 0.52), (x0 + w * 0.30, y0 + h * 0.62), (x0 + w * 0.60, y0 + h * 0.56), (x0 + w * 0.88, y0 + h * 0.42)], 10)
    tw = np.array([0.045, 0.022, 0.016])

    def stick(p, w0, w1):
        sm = cv.mask([cv.ribbon(p, np.linspace(w0, w1, len(p)))])
        cv.m[sm[0]] = np.maximum(cv.m[sm[0]], sm[1])
        cv.put(sm, tw)
    stick(ax, 0.013, 0.005)
    lv = []
    for i in range(n):
        f = 0.12 + 0.88 * (i + R.uniform(0.2, 0.8)) / n
        p = ax[int(f * (len(ax) - 1))]
        sd = 1 if i % 2 else -1
        d = ax[min(int(f * (len(ax) - 1)) + 1, len(ax) - 1)] - ax[max(int(f * (len(ax) - 1)) - 1, 0)]
        an = math.atan2(d[1], d[0]) + sd * R.uniform(0.5, 1.15)
        L = (h if not down else w) * R.uniform(0.10, 0.36)
        e = p + np.array([math.cos(an), math.sin(an)]) * L
        rr = r * R.uniform(0.80, 1.12)
        e = np.clip(e, [x0 + rr, y0 + rr * 0.95], [x0 + w - rr, y0 + h - rr])
        stick(curve([p, (p + e) / 2 + R.normal(0, 0.008, 2), e], 5), 0.006, 0.003)
        lv.append((e, rr, math.degrees(an) - 90 + R.normal(0, 16) - 25 * math.cos(an)))
    for i in R.permutation(len(lv)):
        e, rr, rot = lv[i]
        maple(cv, e, rr, rot, seed * 50 + int(i))
        s, m = cv.mask([disc(e, rr * 1.0, 20)], 0.01)                       # layers shade each other a little
        cv.c[s] *= (1 - 0.10 * R.random() * m)[..., None]


def cut_atlas(out, q=(80, 66)):
    """512 x 256: two flat maple sprays (192 x 128), a hanging one (84 x 256), four single leaves (64 px).
    Second picture: R mask, G thickness, B roughness."""
    W, H, ss = 512, 256, 4
    cv = Canvas(W / 256, H / 256, 256, ss, (0.20, 0.014, 0.011), 0.5, 3)
    cv.m, cv.t = np.zeros((cv.H, cv.W), np.float32), np.full((cv.H, cv.W), 0.8, np.float32)
    spray(cv, 0.0, 0.505, 0.745, 0.49, 7)
    spray(cv, 0.0, 0.005, 0.745, 0.49, 11)
    spray(cv, 1.690, 0.005, 0.305, 0.99, 15, 16, 0.080, 1)
    for i, rot in enumerate((3, -9, 8, -4)):
        maple(cv, np.array([0.875, 0.192 + 0.25 * i - 0.092]), 0.140, rot, 30 + i)
    reg = {'spray0': (0.0, 0.505, 0.3725, 0.995), 'spray1': (0.0, 0.005, 0.3725, 0.495), 'spray2': (0.845, 0.005, 0.9975, 0.995)}
    for i in range(4):
        reg['leaf%d' % i] = (0.379, 0.25 * i + 0.004, 0.496, 0.25 * i + 0.246)
    # colour bleeds beyond the mask so that small mip levels keep it
    from scipy.ndimage import distance_transform_edt
    sm = img.resize(cv.m, (H, W))
    col = img.resize(cv.c * np.maximum(cv.m, 1e-3)[..., None], (H, W)) / np.maximum(img.resize(np.maximum(cv.m, 1e-3), (H, W)), 1e-3)[..., None]
    d, (iy, ix) = distance_transform_edt(sm < 0.35, return_indices=True)
    col = np.where((d > 0)[..., None], col[iy, ix], col)
    n = img.save_jpg(out + '_a.jpg', img.to_srgb(col), q[0], 2)
    n += img.save_jpg(out + '_n.jpg', np.stack([sm, img.blur(img.resize(cv.t, (H, W)), 1.2), img.blur(img.resize(cv.r, (H, W)), 2.5)], -1), q[1], 0)
    print('[tex] %s %.0f KB' % (os.path.basename(out), n / 1024))
    return reg
