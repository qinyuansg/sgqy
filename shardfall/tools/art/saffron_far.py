"""Far scenery of the Saffron Works court for the panorama picture: red mesas, a terraced dyers' town, snow mountains, cloud banks, haze."""
import math, os
import numpy as np
import bpy
from ff import geo, img, mat, pano, ph, rend
import ff_saffron as fs
from ff_saffron import Build, fbm, ss
import saffron_parts as parts

V = parts.V
STF = fs.Strata(19, y0=-60, y1=260, scale=5.5, relief=4.0)


def materials():
    M = {}
    M['mesa'] = mat.make('far_mesa', parts.B + 'cliff', (1.45, 1.45, 1.45), top=(parts.B + 'sand', 1.0, 1.0))
    M['alp'] = mat.make('far_alp', None, tint=(1, 1, 1), rough=(0, 0.75))
    M['wall'] = mat.make('far_wall', parts.B + 'plaster', (1.25, 1.2, 1.15))
    M['wood'] = mat.make('far_wood', parts.B + 'timber', (1.4, 1.35, 1.3))
    M['cloth'] = mat.make('far_cloth', None, tint=(1, 1, 1), rough=(0, 0.8), two=1, trans=0.35)
    M['sand'] = mat.make('far_sand', parts.B + 'sand', (0.95, 0.9, 0.86))
    return M


LEVELS = ((5.5, 6.0), (11.5, 6.5), (18.5, 7.5), (27.0, 9.0), (38.0, 12.0))      # terraces: height above the street, depth


def _floor_y(z):
    """The street climbs away from the court"""
    return 0.075 * np.clip(-z - 44, 0, 260) - 0.4


def _mid(d):
    return 3.0 + 9.0 * np.sin(d * 0.012 - 0.55) * ss(50, 190, d)


def _half(d):
    return 14.5 + 0.13 * np.clip(d - 45, 0, 300)


def mesas(p):
    """Canyon beyond the arch: terraced walls on both sides of a street, open towards the distance"""
    x, y, z = p.T
    d = -z
    yr = y - _floor_y(z)
    half = _half(d) + 3.0 * fbm(p * [0, 0.02, 1], 0.035, 3, seed=61)
    step = 0.0
    for h, w in LEVELS:
        step = step + w * ss(h - 0.9, h + 0.3, yr)
    a = half + 0.10 * yr + step - np.abs(x - _mid(d))         # > 0 inside the open canyon
    top = 46 + 24 * fbm(p * [1, 0, 1], 0.012, 3, seed=62) + 9 * fbm(p * [1, 0, 1], 0.05, 2, seed=63)
    top = np.minimum(top, 2.0 + 0.255 * d * (1 + 0.35 * fbm(p * [1, 0, 1], 0.02, 3, seed=65)))    # the snow range must show above
    top = top * (1 - 0.92 * ss(205, 300, d))
    r = np.maximum(np.maximum(a - STF.out(p, 0.8), y - top), z + 43.5 - 1.6 * STF.out(p, 0.8))      # ends in a cliff on this side
    fl = yr - 0.7 * fbm(p * [1, 0, 1], 0.06, 3, seed=64)
    return np.minimum(r, fl).astype(np.float32)


BUTTES = ((-265, -900, 85, 120), (-70, -1500, 140, 205), (205, -1040, 95, 150), (430, -1500, 190, 235), (-640, -1700, 230, 255), (70, -2350, 230, 330), (690, -2150, 280, 330), (-330, -2400, 240, 345), (960, -1300, 210, 220))


def buttes(p):
    """Single table mountains in the haze"""
    x, y, z = p.T
    n = 34 * fbm(p * [1, 0.15, 1], 0.012, 4, seed=66)
    out = np.full(len(p), 1e3, np.float32)
    for cx, cz, r, h in BUTTES:
        q = np.hypot(x - cx, (z - cz) * 1.25)
        foot = 1.45 * np.clip(0.42 * h - y, 0, None)          # talus below, cliffs above
        ledge = 0.10 * r * ss(0.66 * h, 0.70 * h, y)
        out = np.minimum(out, np.maximum(q - (r + foot - ledge + n * (0.45 + 0.55 * ss(0.3 * h, 0.5 * h, y))), y - h - 0.25 * n))
    return out


def rim(p):
    """High ground round the court on the other sides, seen above the near walls"""
    x, y, z = p.T
    r = np.hypot(x, z)
    a = np.arctan2(x, -z)
    base = 74 + 16 * np.sin(a * 3 + 1) + 14 * fbm(p * [1, 0, 1], 0.018, 3, seed=71) + 300 * ss(0.62, 0.50, np.abs(a))      # open to the north
    top = 37 + 17 * fbm(p * [1, 0, 1], 0.014, 3, seed=72) + 9 * np.cos(a * 2 + 0.5)
    top = np.where((a > 1.2) & (a < 2.9), top * 0.62, top)     # low towards the sun
    s = STF.out(p, 0.8)
    st = 9 * ss(20, 21.5, y) + 7 * ss(34, 35.5, y)
    return np.maximum(base + 0.15 * y + st - r - s, y - top).astype(np.float32)


def rocky(o, m, seed):
    geo.uvbox(o, m, off=(0.3, 0.7))

    def f(p, n):
        c = STF.tint(p)
        up = np.clip(1 - np.abs(n[:, 1]) * 1.3, 0, 1)
        k = ss(0.12, 0.55, fbm(p * [1, 0.08, 1], 0.12, 4, seed=seed)) * up
        c = c * (1 - 0.40 * k[:, None])
        return np.clip(c, 0.02, 1.45) / 1.45
    geo.settint(o, f)
    geo.cover(o, lambda p, n: ss(0.62, 0.92, n[:, 1]) * 0.9)
    geo.shade(o, 40)
    geo.tag(o, kind='skip')
    return o


def houses(M):
    """Dyers' town on the terraces beyond the arch and along the street"""
    w, t, c = Build('town', M['wall'], 5, kind='skip'), Build('town_wood', M['wood'], 6, kind='skip'), Build('town_cloth', M['cloth'], 7, kind='skip')
    r = np.random.default_rng(77)

    def roof(x, y, z, sx, sz, h, tint):
        """hipped roof with wide, slightly hollow slopes"""
        e = r.uniform(0.45, 0.85)
        rx, rz = max(sx / 2 - sz * 0.42, 0.15), max(sz / 2 - sx * 0.42, 0.15)
        rings = [(sx / 2 + e, sz / 2 + e, -0.16), (sx * 0.30 + rx * 0.4, sz * 0.30 + rz * 0.4, h * 0.42), (rx, rz, h)]
        P = np.array([[(x + i * a, y + b, z + j * k) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1))] for a, k, b in rings])
        t.sheet(P, np.zeros((3, 5, 2)), tint=tuple(tint) + (0,), flip=False)
        t.bar((x - sx / 2 - e, y - 0.22, z + sz / 2 + e), (x + sx / 2 + e, y - 0.22, z + sz / 2 + e), 0.16, 0.16, ch=0, tint=(0.35, 0.30, 0.26))

    def house(x, yb, z, sx, sz, sy, sg, near):
        tn = np.array([0.80, 0.76, 0.72]) * r.uniform(0.70, 1.15)
        w.block((x - sx / 2, yb - 3.0, z - sz / 2), (x + sx / 2, yb + sy, z + sz / 2), 0.10, 0.05, 3.0, yaw=r.normal(0, 5), tint=tn, var=0.1, skip='b')
        dark = (0.10, 0.08, 0.07)
        for i in range(max(1, int(sx / 1.7))):               # openings towards us and towards the street
            for y0 in np.arange(yb + 0.5, yb + sy - 1.2, 2.6):
                if r.random() < 0.7:
                    a = x + (i + 0.5) * sx / max(1, int(sx / 1.7)) - sx / 2 + r.normal(0, 0.1)
                    lit = r.random() < 0.18
                    (c if lit else t).quad([(a - 0.36, y0, z + sz / 2 + 0.08), (a + 0.36, y0, z + sz / 2 + 0.08), (a + 0.36, y0 + 1.25, z + sz / 2 + 0.08), (a - 0.36, y0 + 1.25, z + sz / 2 + 0.08)], tint=((0.95, 0.55, 0.18) if lit else dark) + (0,))
        xs = x - sg * (sx / 2 + 0.08)
        for i in range(max(1, int(sz / 1.8))):
            y0, a = yb + 0.6, z + (i + 0.5) * sz / max(1, int(sz / 1.8)) - sz / 2
            q = [(xs, y0, a + 0.36), (xs, y0, a - 0.36), (xs, y0 + 1.3, a - 0.36), (xs, y0 + 1.3, a + 0.36)]
            t.quad(q if sg < 0 else q[::-1], tint=dark + (0,))
        if r.random() < 0.62:                                # timber gallery
            yy = yb + sy * r.choice([0.42, 0.55, 1.0])
            z1 = z + sz / 2
            t.bar((x - sx * 0.55, yy, z1 + 0.75), (x + sx * 0.55, yy, z1 + 0.75), 1.6, 0.14, ch=0, up=(0, 1, 0))
            for a in np.linspace(-0.52, 0.52, max(3, int(sx / 1.5))):
                t.bar((x + a * sx, yb - 2.0, z1 + 1.45), (x + a * sx, yy + 0.95, z1 + 1.45), 0.13, 0.13, ch=0)
            for q in (0.5, 0.92):
                t.bar((x - sx * 0.55, yy + q, z1 + 1.45), (x + sx * 0.55, yy + q, z1 + 1.45), 0.08, 0.08, ch=0)
            if r.random() < 0.45:                            # awning over it
                col = [parts.CREAM, parts.SAFFRON, parts.CRIMSON, parts.CREAM][r.integers(4)]
                P = np.array([[(x - sx * 0.55 + sx * 1.1 * u, yy + 2.6 - 0.75 * v - 0.18 * math.sin(math.pi * v) - 0.10 * math.sin(math.pi * u), z1 + 0.05 + 2.1 * v) for u in np.linspace(0, 1, 6)] for v in np.linspace(0, 1, 4)])
                c.sheet(P, np.zeros((4, 6, 2)), tuple(np.array(col) * r.uniform(0.7, 1.1)) + (0,), flip=False)
        k = r.random()
        if k < 0.46:
            roof(x, yb + sy, z, sx, sz, r.uniform(0.8, 1.5), np.array([0.55, 0.42, 0.34]) * r.uniform(0.6, 1.15))
        else:                                                # flat roof with a rim, beams and drying cloth
            w.block((x - sx / 2 - 0.12, yb + sy - 0.02, z - sz / 2 - 0.12), (x + sx / 2 + 0.12, yb + sy + 0.45, z + sz / 2 + 0.12), 0.08, 0.04, 3.0, tint=tn * 1.08, skip='b')
            for a in np.linspace(-0.42, 0.42, 5):
                t.bar((x + a * sx, yb + sy - 0.35, z + sz / 2 - 0.1), (x + a * sx, yb + sy - 0.35, z + sz / 2 + 0.55), 0.14, 0.14, ch=0)
            if k > 0.70:
                y1 = yb + sy + 0.4
                for a in (-0.42, 0.42):
                    t.bar((x + a * sx, y1, z), (x + a * sx, y1 + 2.1, z), 0.11, 0.11, ch=0)
                t.bar((x - 0.46 * sx, y1 + 2.0, z), (x + 0.46 * sx, y1 + 2.0, z), 0.07, 0.07, ch=0)
                n = int(sx * 0.84 / 0.8)
                for i in range(n):
                    if r.random() < 0.85:
                        a = x - 0.42 * sx + 0.05 + i * 0.8
                        l = r.uniform(1.3, 1.8)
                        col = [parts.SAFFRON, parts.CRIMSON, parts.CREAM, (0.05, 0.07, 0.2), parts.SAFFRON][r.integers(5)]
                        c.quad([(a, y1 + 1.98 - l, z + 0.05), (a + 0.68, y1 + 1.98 - l, z + 0.05), (a + 0.68, y1 + 1.98, z), (a, y1 + 1.98, z)], tint=tuple(col) + (0,))
    n = 0
    for lev in range(-1, 5):
        for sg in (-1, 1):
            d = 46.0 + r.uniform(0, 4)
            while d < (250 if lev < 2 else 215):
                sz = r.uniform(3.2, 5.6)
                d += sz / 2
                fy = float(_floor_y(-d))
                h0 = LEVELS[lev][0] if lev >= 0 else 0.0
                off = _half(d) + 0.10 * h0 + sum(q for _, q in LEVELS[:max(lev, 0)])
                dep = LEVELS[lev][1] if lev >= 0 else 7.5
                if r.random() < (0.93 if lev < 1 else 0.80 if lev < 3 else 0.5):
                    sx = dep * r.uniform(0.50, 0.80)
                    x = float(_mid(d)) + sg * (off + (sx / 2 + r.uniform(0.6, 1.4) if lev >= 0 else -sx / 2 - r.uniform(-0.5, 1.5)))
                    sy = r.choice([2.9, 3.3, 5.4, 6.2]) if lev < 2 else r.choice([2.8, 3.2, 4.6])
                    foot = V(x, fy + h0 - 1.6, -d) + np.array([(0, 0, 0), (sg * sx * 0.3, 0, 0), (-sg * sx * 0.2, 0, sz * 0.2)])
                    if lev < 0 or (mesas(foot) < 0.4).all():  # only where there is rock below it
                        house(x, fy + h0 + 0.15, -d, sx, sz, sy, sg, d < 90)
                        n += 1
                d += sz / 2 + r.uniform(0.2, 2.2) * (1 if lev < 1 else 1.5)
    # strings of flags over the street
    for d in (52, 63, 77, 92, 112, 135, 165):
        fy, m = float(_floor_y(-d)), float(_mid(d))
        a, b = V(m - _half(d) - 1, fy + r.uniform(7, 12), -d + r.uniform(-4, 4)), V(m + _half(d) + 1, fy + r.uniform(7, 12), -d + r.uniform(-4, 4))
        p = fs.catenary(a, b, r.uniform(1.6, 3.0), 26)
        for i in range(25):
            t.bar(p[i], p[i + 1], 0.05, 0.05, ch=0)
            if i % 2 and r.random() < 0.9:
                col = (parts.SAFFRON, parts.CRIMSON, parts.CREAM)[r.integers(3)]
                e = p[i] + (p[i + 1] - p[i]) * 0.9
                l = r.uniform(1.0, 1.6)
                c.quad([p[i] - V(0, l, 0), e - V(0, l, 0), e, p[i]], tint=tuple(col) + (0,))
    # poles with banners on both sides of the street
    for d in np.arange(48, 150, 7.5):
        for sg in (-1, 1):
            fy, x = float(_floor_y(-d)), float(_mid(d)) + sg * (4.6 + 0.03 * d) + r.normal(0, 0.4)
            t.bar((x, fy - 0.3, -d), (x, fy + 5.2, -d), 0.14, 0.14, ch=0)
            col = (parts.SAFFRON, parts.CRIMSON)[r.integers(2)]
            c.quad([(x + 0.1, fy + 2.4, -d + 0.05), (x + 1.1, fy + 2.4, -d + 0.05), (x + 1.1, fy + 5.0, -d + 0.05), (x + 0.1, fy + 5.0, -d + 0.05)], tint=tuple(col) + (0,))
    fs.log('town: %d houses' % n)
    return [b.done() for b in (w, t, c)]


def gullies(h, cell, wave, amp, octaves=6, seed=0, fade=0.52):
    """Branching ridges and gullies that run down the slopes. h = metres on a grid of cell metres, wave = metres between the first ridges, amp = their height."""
    from scipy.ndimage import gaussian_filter
    n = max(h.shape)
    y, x = np.mgrid[0:h.shape[0], 0:h.shape[1]].astype(np.float32)
    r = np.random.default_rng(seed)
    out = h.astype(np.float32).copy()
    f, a = cell / wave, amp
    for o in range(octaves):
        if f > 0.45:
            break
        gy, gx = np.gradient(gaussian_filter(out, 0.12 / f), cell)
        s = np.hypot(gx, gy) + 1e-6
        dx, dy = -gy / s, gx / s
        X, Y = x * f, y * f
        ix, iy = np.floor(X).astype(int), np.floor(Y).astype(int)
        m = int(n * f) + 6
        J = r.uniform(-0.42, 0.42, (2, m, m)).astype(np.float32)
        num, den = np.zeros_like(out), np.full_like(out, 1e-6)
        for b in range(-1, 3):
            for c in range(-1, 3):
                u, v = np.clip(iy + b + 1, 0, m - 1), np.clip(ix + c + 1, 0, m - 1)
                rx, ry = X - ix - c - J[0][u, v], Y - iy - b - J[1][u, v]
                w = np.exp(-2.2 * (rx * rx + ry * ry))
                num += np.cos(2 * np.pi * (rx * dx + ry * dy)) * w
                den += w
        e = num / den
        out += a * (1 - np.abs(e - 0.15) * 1.5) * ss(0.12, 0.75, s)      # sharp crests, round gullies
        f, a = f * 2.05, a * fade
    return out


# crest lines of the snow range: x, z in km, height in m
CREST = (((-15, -12.0, 2300), (-11.5, -12.8, 2900), (-8.6, -12.2, 3000), (-6.6, -12.9, 3500), (-4.8, -12.6, 3950), (-3.4, -12.0, 3150), (-2.0, -11.6, 3250), (-0.9, -11.2, 4050), (0.15, -11.0, 4820), (0.95, -10.9, 4150),
           (1.7, -11.0, 4000), (2.55, -11.1, 4620), (3.3, -11.3, 4050), (4.3, -11.7, 3650), (5.4, -12.1, 3500), (6.6, -12.3, 3950), (8.2, -12.6, 3200), (11.0, -12.4, 2900), (15, -12.2, 2300)),
         ((0.15, -11.0, 4820), (-0.35, -10.2, 3700), (-0.55, -9.4, 2700), (-1.1, -8.4, 1500)), ((0.15, -11.0, 4820), (0.75, -10.1, 3300), (0.9, -9.2, 2200)), ((2.55, -11.1, 4620), (2.75, -10.2, 3500), (2.5, -9.4, 2500), (2.9, -8.4, 1400)),
         ((3.3, -11.3, 4050), (4.0, -10.4, 3000), (4.4, -9.4, 1900)), ((-4.8, -12.6, 3950), (-4.1, -11.3, 3000), (-3.9, -10.1, 1900)), ((-6.6, -12.9, 3500), (-6.8, -11.4, 2500), (-6.5, -10.2, 1500)),
         ((6.6, -12.3, 3950), (6.7, -11.0, 2900), (6.3, -9.8, 1800)), ((-2.0, -11.6, 3250), (-2.2, -10.4, 2300)))


def alps():
    """Snow range to the north: two groups of peaks right above the footbridge when seen from the south gate"""
    cell, w, d = 25.0, 1200, 480
    x, z = (np.arange(w) - w / 2) * cell, -17500 + np.arange(d) * cell
    X, Z = np.meshgrid(x, z)
    q = np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3).astype(np.float32) / 1000
    U, W = X + 1000 * 0.42 * fbm(q, 0.55, 4, seed=85).reshape(X.shape), Z + 1000 * 0.42 * fbm(q, 0.55, 4, seed=86).reshape(X.shape)
    h = np.zeros(X.shape)
    for line in CREST:
        for (x0, z0, h0), (x1, z1, h1) in zip(line, line[1:]):
            a, b = np.array([x0, z0]) * 1000, np.array([x1, z1]) * 1000
            t = np.clip(((U - a[0]) * (b - a)[0] + (W - a[1]) * (b - a)[1]) / ((b - a) @ (b - a)), 0, 1)
            top = h0 + (h1 - h0) * t
            g = top * np.exp(-np.hypot(U - a[0] - t * (b - a)[0], W - a[1] - t * (b - a)[1]) * 1.02 / top)
            h = np.maximum(h, g) + 90 * np.exp(-((h - g) / 130) ** 2)
    h = gullies(h, cell, 2100.0, 330.0, 7, seed=84, fade=0.56) * 1.24 - 200
    v = np.stack([X, h, Z], -1).reshape(-1, 3)
    i = np.arange(w * d).reshape(d, w)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    o = fs.mesh_arrays('alps', v, f, parts.M['alp'])
    o.data.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    geo.tag(o, kind='skip')

    def paint(p, nr):
        y = p[:, 1]
        q = p / 1000.0
        line = 1900 + 500 * fbm(q, 0.7, 3, seed=81)
        snow = ss(line - 500, line + 900, y) * ss(0.52, 0.70, nr[:, 1] + 0.14 * fbm(q, 3.0, 4, seed=82) + 0.09 * ss(2500, 4500, y))
        rock = np.array([0.150, 0.118, 0.105])[None] * (1 + 0.5 * fbm(q * [1, 3, 1], 2.4, 4, seed=83))[:, None]
        return np.clip(rock * (1 - snow[:, None]) + np.array([0.82, 0.85, 0.90])[None] * snow[:, None], 0, 1)
    geo.settint(o, paint)
    return o


def build():
    M = materials()
    parts.M.update(M)
    O = [alps()]
    fs.log('snow range %d tris' % geo.tris(O[0]))
    a = fs.cached('mesas', 'v7', lambda: _mesh(mesas, (-100, -6, -310), (106, 78, -40), 1.3, 220000))
    b = fs.cached('rim', 'v4', lambda: _mesh(rim, (-135, -4, -120), (135, 72, 135), 1.9, 150000))
    c = fs.cached('buttes', 'v1', lambda: _mesh(buttes, (-1000, -20, -2800), (1320, 400, -640), 13.0, 90000))
    for o, m, s in ((a, 11.0, 91), (b, 13.0, 92), (c, 90.0, 93)):
        o.data.materials.clear()
        o.data.materials.append(M['mesa'])
        O.append(rocky(o, m, s))
    O += houses(M)
    g = geo.mesh('far_ground', [(-6000, -0.55, 6000), (6000, -0.55, 6000), (6000, -0.55, -6000), (-6000, -0.55, -6000)], [[0, 1, 2, 3]], M['sand'], m=9, kind='skip')
    O.append(g)
    x, z = np.meshgrid(np.linspace(-70, 70, 71), np.array([-52, -48, -45.5, -43.5, -41, -38, -34, -29.0]))      # sand blown against the foot of the street
    y = _floor_y(z) + 0.7 * fbm(np.stack([x, x * 0, z], -1).reshape(-1, 3), 0.06, 3, seed=64).reshape(x.shape) + 0.10
    y = y + (-0.62 - y) * ss(-44.5, -30, z) - 0.6 * ss(-50, -52, z)
    k = Build('far_drift', M['sand'], 8, kind='skip')
    k.sheet(np.stack([x, y, z], -1), np.stack([x, -z], -1) / 9, (1, 1, 1, 0), flip=np.cross([0, 0, 1], [1, 0, 0])[1] < 0)
    O.append(k.done())
    return O


def _mesh(fn, lo, hi, h, tris):
    V_, Q = fs.nets(fn, lo, hi, h)
    o = fs.mesh_arrays('x', V_, Q, None)
    geo.decimate(o, tris)
    fs.log('far rock %d tris' % geo.tris(o))
    return o


def air(rgb, z, d, el, az, sun, seed=5):
    """Air between the eye and the distance, cloud banks at the feet of the snow range. d = directions, el and az = their angles."""
    s = np.clip(d @ np.asarray(sun, np.float32), 0, 1)[..., None] ** 4
    sky = z > 1e6
    col = np.array([0.44, 0.61, 0.98], np.float32) * (1 - s) + np.array([1.25, 1.0, 0.72], np.float32) * s
    warm = np.array([0.86, 0.70, 0.58], np.float32) * (1 - s) + np.array([1.25, 0.95, 0.66], np.float32) * s
    dist = np.where(sky, 0, z)
    # dust hangs in the canyon, 18 m thick; the clear air above it is blue
    up = np.maximum(d[..., 1], 0.004)
    near = (1 - np.exp(-0.0042 * 18 / up * (1 - np.exp(-np.clip(dist - 38, 0, None) * up / 18))))[..., None] * 0.92
    far = np.where(dist > 500, 1 - np.exp(-(dist - 500) / 15500), 0)[..., None]
    far = 1 - (1 - far) * (1 - 0.62 * np.exp(-(np.degrees(el) / 10.5) ** 2) * ss(3000, 9000, dist))[..., None]      # the foot of the range drowns in haze
    low = np.clip(0.14 + 0.50 * np.exp(-np.degrees(el) / 24), 0, 0.64)[..., None]        # paler towards the horizon
    blue = rgb * np.array([1.05, 1.16, 1.00], np.float32)
    out = np.where(sky[..., None], blue * (1 - low) + col * low, rgb * (1 - far) + col * 0.80 * far)
    out = np.where(sky[..., None], out, out * (1 - near) + warm * near)
    # cumulus banks in front of the range
    p = np.stack([np.broadcast_to(np.sin(az) * 5.2, z.shape), np.broadcast_to(el * 9.5, z.shape), np.broadcast_to(np.cos(az) * 5.2, z.shape)], -1).reshape(-1, 3).astype(np.float32)
    e = np.degrees(el)

    def bank(o):
        q = p + np.asarray(o, np.float32)
        low = fbm(q, 0.75, 3, 0.5, seed=seed)
        puff = sum((0.5 - np.abs(fbm(q, 1.7 * 2 ** k, 2, 0.5, seed=seed + 7 + k)) * 2.6) * 0.30 * 0.58 ** k for k in range(4))
        h = (np.broadcast_to(e, z.shape).reshape(-1) + o[1] * 57.3 / 9.5 - 18.4 - 3.6 * low) / 4.6
        return (0.42 + 1.5 * low + puff - np.where(h > 0, 1.25, 0.62) * h * h).reshape(z.shape)
    n = bank((0, 0, 0))
    a = ss(0.02, 0.24, n) * (sky | (dist > 5000)) * ss(48, 34, np.abs((np.degrees(az) + 180) % 360 - 180))
    lit = 0.55 + 1.05 * (n - bank((0.07, 0.10, 0.0))) + 0.55 * (n - bank((0.20, 0.26, 0.0)))
    lit = np.clip(lit, 0, 1)[..., None]
    cl = np.array([0.46, 0.53, 0.68], np.float32) * (1 - lit) + np.array([1.55, 1.46, 1.38], np.float32) * lit
    out = out * (1 - a[..., None] * 0.95) + cl * a[..., None] * 0.95
    return out.astype(np.float32)


def panorama(path, w, spp, exposure, sun, el0=-12, el1=66, q=82, over=2, strips=8, keep=''):
    """w = width of the finished picture; it is rendered over times larger and averaged, for clean edges. The picture is made in
    upright strips; with keep = start of a file name every finished strip stays on disk, and an interrupted run goes on from there."""
    cam = rend.camera((0, 1.62, 0), (0, 1.62, 1))
    c = cam.data
    c.type = 'PANO'
    t = c if hasattr(c, 'panorama_type') else c.cycles
    t.panorama_type = 'EQUIRECTANGULAR'
    t.latitude_min, t.latitude_max = math.radians(el0), math.radians(el1)
    h = int(round(w * (el1 - el0) / 360 / 8)) * 8
    n, m, step = w // strips * over, 16 * over, 2 * np.pi / (w * over)
    el = np.radians(el1 - (np.arange(h * over) + 0.5) / (h * over) * (el1 - el0))[:, None]
    out = []
    for i in range(strips):
        p = keep and '%s_%d.npz' % (keep, i)
        az = ((i * n - m + np.arange(n + 2 * m) + 0.5) * step)[None]           # clockwise from -z
        if p and os.path.exists(p):
            with np.load(p) as d:
                rgb, z = d['rgb'].astype(np.float32), d['z']
        else:
            t.longitude_min, t.longitude_max = -math.pi + (i * n - m) * step, -math.pi + (i * n + n + m) * step
            front = min(i, strips - 1 - i) < strips * 0.2                      # the town and the snow range get more samples
            f = rend.frame(n + 2 * m, h * over, spp if front else max(spp // 2, 2), extra=('z',))
            rgb, z = f['rgb'], f['z'].reshape(h * over, -1).astype(np.float32)
            if p:
                np.savez(p, rgb=rgb.astype(np.float16), z=z)
        d = np.stack([np.cos(el) * np.sin(az), np.broadcast_to(np.sin(el), z.shape), -np.cos(el) * np.cos(az)], -1).astype(np.float32)
        a = img.display(air(rgb, z, d, el, az, sun), exposure)[:, m:-m]
        out.append(a.reshape(h, over, n // over, over, 3).mean((1, 3)))
    k = img.save_jpg(os.path.join(mat.OUT, path), np.concatenate(out, 1), q, 2)
    fs.log('panorama %dx%d %.0f KB' % (w, h, k / 1024))
    bpy.data.objects.remove(cam)
    return {'img': path, 'el0': el0, 'el1': el1, 'yaw': 0}
