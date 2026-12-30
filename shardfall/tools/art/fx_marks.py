"""Marks that impacts, feet and water leave on surfaces: height fields turned into a change of colour and a normal map.

Every mark returns (height, factor, opacity) on an n x n (or h x w) field: height in units of the mark's width (+ = towards the
viewer), factor = linear rgb by which the colour of the surface changes (1 = not at all), opacity 0..1.
"""
import math

import numpy as np

from ff import img

F = np.float32
S = img.smooth


def field(w, h=None, seed=0):
    """x, y in -1..1 (y up) and a noise function: nz(cells, octaves, k) -> about -1..1"""
    h = h or w
    x, y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2)
    x, y = x.astype(F), y.astype(F)
    if h > w:
        y = y * (h / w)
    if w > h:
        x = x * (w / h)
    m = max(w, h)

    def nz(cells, octaves=4, k=0, gain=.5):
        return img.noise(m, cells, seed * 31 + k, octaves, gain)[:h, :w] * 1.6
    return x, y, nz


def rgb(v, tint=(1, 1, 1)):
    return v[..., None] * np.array(tint, F)


def cracks(x, y, nz, rng, n, r0, r1, wid):
    """Crooked radial cracks: 1 on a crack"""
    out = np.zeros_like(x)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    wob = nz(5, 3, 40) * .30
    for i in range(n):
        c = (i + rng.uniform(-.32, .32)) / n * 2 * np.pi
        ln = rng.uniform(.55, 1) * (r1 - r0) + r0
        d = np.abs((a + wob * (.3 + r) - c + np.pi) % (2 * np.pi) - np.pi) * r
        w = wid * (1 - .75 * np.clip((r - r0) / (ln - r0), 0, 1))
        out = np.maximum(out, S(w, w * .25, d) * S(r0 * .3, r0, r) * S(ln, ln * .82, r))
    return out


def chip(n, seed):
    """Spall in stone: shallow conchoidal bowl with a ragged outline and a crushed white centre"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    k = int(rng.integers(5, 8))
    lim = np.full_like(r, 9)
    for i in range(k):                                          # broken outline: a few flat bites
        c = (i + rng.uniform(-.3, .3)) / k * 2 * np.pi
        lim = np.minimum(lim, rng.uniform(.42, .66) / np.maximum(np.cos(a - c), .12))
    lim = np.minimum(lim, .80) * (1 + .13 * nz(5, 3, 1)) + .05 * nz(17, 2, 2)
    q = r / lim
    bowl = np.clip(1 - q ** 2.2, 0, 1)
    step = .018 * np.sin(q * 15 + nz(4, 2, 5) * 2.2) * S(1, .7, q) * S(.1, .4, q)
    h = -.21 * bowl ** .8 - .12 * S(.30, .0, r + .05 * nz(9, 2, 7)) + step * 1.3 + .042 * nz(11, 4, 3) * S(1.05, .9, q)
    cr = cracks(x, y, nz, rng, 5, .30, .95, .022)
    h -= .03 * cr * S(.95, 1.02, q)
    inside = S(1.03, .95, q)
    fresh = 1.62 + .50 * nz(13, 4, 4) + .95 * S(.36, .05, r + .08 * nz(12, 2, 8))
    f = 1 + (fresh - 1) * inside
    f *= 1 - .62 * S(.91, 1.0, q) * S(1.09, 1.0, q)              # shadow line at the lip
    powder = S(.98, .45, r + .12 * nz(6, 3, 9)) * (1 - inside)
    f = f * (1 - cr * .5) + powder * .16
    o = np.clip(np.maximum(inside, np.maximum(powder * .8, cr * .9)), 0, 1)
    return h, rgb(f), o


def wood(n, seed):
    """A dart or ball tears wood open along the grain (y): dark hole, pale fibres standing up, lacquer flaked off"""
    x, y, nz = field(n, seed=seed)
    grain = img.noise((n, n), (4, 46), seed + 3, 3)[:n, :n] * 1.6
    g2 = img.noise((n, n), (7, 90), seed + 4, 2)[:n, :n] * 1.6
    # torn outline: every fibre ends somewhere else
    lng = .56 + .40 * grain + .16 * g2
    wide = .30 + .05 * nz(6, 2, 1)
    q = np.maximum(np.abs(x) / wide, 0) ** 2 + (np.abs(y) / np.maximum(lng, .12)) ** 2
    bare = S(1.12, .92, q)
    hole = S(1.15, .75, (x / .125) ** 2 + ((y + .03) / (.20 + .10 * grain)) ** 2)
    lift = S(1.1, .4, q) * (1 - hole)
    h = .05 * lift * (1 + grain) - .30 * hole + .030 * grain * bare + .015 * g2 * bare
    f = 1 + bare[..., None] * (rgb(2.15 + .85 * grain + .45 * g2, (1.0, 1.0, .86)) - 1)
    f *= (1 - .93 * hole)[..., None]
    f *= (1 - .45 * S(.80, 1.0, q) * S(1.25, 1.0, q))[..., None]
    return h, f, np.clip(np.maximum(bare, S(1.35, 1.05, q) * .8), 0, 1)


def plaster(n, seed):
    """Thrown-off lime plaster: layered rim, clay ground in the middle, hairline cracks"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed + 5)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    lim = .66 * (1 + .20 * nz(4, 3, 1) + .07 * nz(13, 2, 2))
    l2 = lim * (.62 + .12 * nz(6, 3, 3))
    q, q2 = r / lim, r / l2
    top, low = S(1.0, .965, q), S(1.0, .95, q2)
    h = -.045 * top - .055 * low - .10 * S(.24, .05, r) + .010 * nz(15, 3, 5) * top + .022 * nz(21, 3, 6) * low
    cr = cracks(x, y, nz, rng, 7, .5, 1.0, .013)
    h -= .02 * cr
    f = np.ones((n, n, 3), F)
    f = f * (1 + top * (.10 + .12 * nz(9, 3, 7)))[..., None]
    clay = np.array((.74, .60, .44), F) * (1 + .22 * nz(17, 3, 8))[..., None]
    straw = S(.55, .75, img.noise((n, n), (60, 9), seed + 9, 2)[:n, :n] * 1.6 + .3)
    clay = clay * (1 + .35 * straw)[..., None]
    f = f * (1 - low[..., None]) + clay * low[..., None]
    for e in (S(.955, 1, q) * S(1.05, 1, q), S(.93, 1, q2) * S(1.07, 1, q2)):
        f *= (1 - .42 * e)[..., None]
    f *= (1 - .55 * cr * (1 - top))[..., None]
    o = np.maximum(top, cr * .9)
    return h, f, np.clip(np.maximum(o, S(1.08, 1.0, q) * .7), 0, 1)


def snowhole(n, seed):
    """Where a missile vanished in the snow: a deep soft hole, a pushed-up rim, cracks in the crust"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed + 11)
    r = np.hypot(x, y * 1.06) * (1 + .10 * nz(5, 3, 1))
    hole = S(.34, .16, r)
    rim = np.exp(-((r - .43) / .13) ** 2)
    cr = cracks(x, y, nz, rng, 5, .42, .92, .035)
    h = -.34 * hole + .070 * rim * (1 + .8 * nz(8, 3, 2)) + .018 * nz(12, 3, 3) * S(.95, .5, r) - .03 * cr
    f = rgb(1 - .52 * hole ** .8, (.86, .93, 1.0))
    f = np.where(hole[..., None] > .01, f, 1.0) * rgb(1 + .06 * rim - .10 * cr)
    return h, f, S(.97, .62, r)


def splat(n, seed):
    """Lump of snow that burst on a wall: thick crumbs in the middle, thrown powder around it"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    d = r - .34 * (1 + .34 * nz(5, 3, 1) + .15 * nz(13, 2, 2))
    for i in range(60):
        c, q = rng.random() * 2 * np.pi, .30 + .62 * rng.random() ** 1.5
        d = np.minimum(d, np.hypot(x - math.cos(c) * q, y - math.sin(c) * q) - rng.uniform(.008, .055) * (1.25 - q))
    lump = S(.015, -.05, d)
    veil = S(.86, .15, r + .12 * nz(7, 3, 3)) * (.35 + .5 * nz(26, 3, 4)).clip(0, 1)
    h = .14 * lump * (.7 + .5 * nz(9, 3, 5)) + .05 * lump * nz(24, 2, 6)
    o = np.clip(np.maximum(lump, veil * .7), 0, 1)
    return h, rgb(np.full_like(x, 3.6)), o


def dusting(n, seed):
    """Powder beaten into a dark wall"""
    x, y, nz = field(n, seed=seed)
    r = np.hypot(x, y) * (1 + .22 * nz(5, 3, 1))
    a = np.arctan2(y, x)
    ray = .5 + .5 * np.sin(a * 9 + nz(3, 2, 2) * 3)
    o = S(.95, .10, r + ray * .14) * (.70 + .5 * nz(20, 4, 3))
    return .012 * nz(24, 3, 4) * o, rgb(np.full_like(x, 2.6)), np.clip(o * .85, 0, 1)


def sand(n, seed):
    """Small crater in dry sand with a slumped rim and rays of thrown grains"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed + 2)
    a = np.arctan2(y, x)
    r = np.hypot(x, y) * (1 + .07 * nz(5, 3, 1))
    ray = np.zeros_like(x)
    for i in range(11):
        c = rng.random() * 2 * np.pi
        ray = np.maximum(ray, S(rng.uniform(.05, .13), 0, np.abs((a - c + np.pi) % (2 * np.pi) - np.pi)) * S(rng.uniform(.75, 1), .5, r))
    pit = S(.46, .06, r)
    rim = np.exp(-((r - .50) / .10) ** 2)
    h = -.17 * pit + .055 * rim * (1 + .5 * nz(9, 2, 2)) + .020 * ray * S(.5, .62, r) + .010 * nz(40, 2, 3)
    f = rgb(1 - .20 * pit + .07 * rim + .06 * ray, (1, .97, .93))
    return h, f, S(.98, .62, r + (1 - ray) * .15)


def scratch(n, seed):
    """Bright score in patinated bronze"""
    x, y, nz = field(n, seed=seed)
    f, h, o = np.ones_like(x), np.zeros_like(x), np.zeros_like(x)
    rng = np.random.default_rng(seed + 4)
    for i in range(5):
        a, c, l, w = rng.normal(0, .10), rng.normal(0, .09) * (i > 0), rng.uniform(.4, .95), (.050 if i == 0 else rng.uniform(.010, .022))
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a) - c
        ww = w * (1 - np.abs(u / l) ** 2).clip(0, 1) ** .6 * (1 + .35 * nz(9, 2, 10 + i))
        d = np.abs(v) / np.maximum(ww, 1e-4)
        m = S(1.1, .5, d)
        h = np.minimum(h, -.05 * m) + .018 * np.exp(-((d - 1.35) / .35) ** 2) * (np.abs(u) < l)
        o = np.maximum(o, np.maximum(m, .8 * np.exp(-((d - 1.35) / .35) ** 2) * (np.abs(u) < l)))
        f = np.where(m > .02, 1 + m * (2.1 + .6 * nz(30, 2, 5)), f)
    return h, rgb(f, (1.06, .92, .62)) * (f > 1.02)[..., None] + (f <= 1.02)[..., None] * 1.0, np.clip(o, 0, 1)


def dent(n, seed):
    """Dart mark in bronze: a shallow dish, the patina gone where the point struck and flaked off around it"""
    x, y, nz = field(n, seed=seed)
    r = np.hypot(x, y) * (1 + .10 * nz(4, 2, 1))
    h = -.12 * np.clip(1 - (r / .46) ** 2, 0, 1) ** 1.4 + .03 * np.exp(-((r - .50) / .07) ** 2)
    bare = S(.05, -.05, r - .21 - .13 * nz(6, 3, 2))
    flakes = S(.30, .48, nz(13, 2, 3)) * S(.66, .40, r)
    m = np.maximum(bare * (.82 + .3 * nz(26, 2, 4)), .8 * flakes)
    f = 1 + (rgb(np.full_like(r, 2.7), (1.05, .92, .64)) - 1) * np.clip(m, 0, 1.1)[..., None]
    return h, f, S(.72, .56, r)


def glaze(n, seed):
    """Glazed jar: a pale bite out of the glaze and long cracks around it"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed + 8)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    lim = np.full_like(r, 9)
    for i in range(6):
        c = (i + rng.uniform(-.35, .35)) / 6 * 2 * np.pi
        lim = np.minimum(lim, rng.uniform(.24, .40) / np.maximum(np.cos(a - c), .1))
    lim = np.minimum(lim, .5)
    q = r / lim
    bite = S(1.03, .97, q)
    cr = np.maximum(cracks(x, y, nz, rng, 7, .28, .98, .016), .0)
    ring = np.zeros_like(r)
    for rr in (.52, .74):
        w = np.abs(r * (1 + .10 * nz(4, 2, 6)) - rr)
        ring = np.maximum(ring, S(.014, .004, w) * S(-.1, .3, nz(3, 2, int(rr * 100))))
    cr = np.maximum(cr, ring)
    h = -.09 * bite * (1 - .5 * q.clip(0, 1) ** 2) + .02 * nz(14, 3, 2) * bite - .03 * cr * (1 - bite)
    f = 1 + bite * (1.55 + .35 * nz(12, 3, 3))
    f = rgb(f, (1.0, .93, .80)) * bite[..., None] + (1 - bite[..., None])
    f *= (1 - .78 * cr * (1 - bite))[..., None] * (1 - .4 * S(.95, 1, q) * S(1.1, 1, q))[..., None]
    return h, f, np.clip(np.maximum(bite, np.maximum(cr, S(1.12, 1.02, q) * .7)), 0, 1)


def tear(n, seed, paper=False):
    """Hole in cloth with frayed threads, or in paper with folded-back flaps"""
    x, y, nz = field(n, seed=seed)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    if paper:
        k = 5
        lim = .34 * (1 + .35 * np.abs(((a * k / (2 * np.pi)) % 1) * 2 - 1) + .10 * nz(9, 2, 1))
        hole = S(1.03, .97, r / lim)
        fl = S(1.9, 1.75, r / lim + .25 * nz(5, 2, 3)) * (1 - hole) * S(.35, .6, np.abs(((a * k / (2 * np.pi)) % 1) * 2 - 1))
        h = -.30 * hole + .10 * fl * S(1.8, 1.0, r / lim)
        f = rgb((1 - .86 * hole) * (1 + .16 * fl))
        return h, f, np.clip(np.maximum(hole, np.maximum(fl, S(1.2, 1.03, r / lim) * .7)), 0, 1)
    th = np.maximum(img.noise((n, n), (3, 58), seed + 1, 1)[:n, :n], img.noise((n, n), (58, 3), seed + 2, 1)[:n, :n]) * 1.6
    q = ((x / .22) ** 2 + (y / .46) ** 2) * (1 + .25 * nz(6, 3, 4)) - .35 * np.clip(th, 0, 1)
    hole = S(1.0, .82, q)
    fr = S(1.7, 1.0, q) * S(.25, .6, th) * (1 - hole)
    pull = np.exp(-(x / .75) ** 2) * np.exp(-(y / .9) ** 2)
    h = -.18 * hole + .03 * fr + .02 * np.sin(np.arctan2(y, x) * 9 + nz(4, 2, 5)) * pull * (1 - hole)
    f = rgb((1 - .84 * hole) * (1 + .30 * fr))
    return h, f, np.clip(np.maximum(hole, np.maximum(fr, pull * .55 * S(1.0, .75, r))), 0, 1)


def scorch(n, seed):
    """Burnt powder: soot thrown outwards, thin in the middle where the blast swept it away"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    ray = np.zeros_like(x)
    for i in range(34):
        c, w = rng.random() * 2 * np.pi, rng.uniform(.02, .10)
        ray = np.maximum(ray, S(w, 0, np.abs((a + .25 * nz(3, 2, 9) * r - c + np.pi) % (2 * np.pi) - np.pi)) * S(rng.uniform(.45, .95), .1, r) * rng.uniform(.2, 1))
    body = S(.95, .08, r * (1 + .30 * nz(4, 4, 1)) - ray * .10)
    soot = np.clip(body * (.78 + .55 * nz(9, 5, 2)) + ray * .16 * S(1, .4, r), 0, 1)
    soot *= 1 - .45 * S(.26, .02, r + .06 * nz(6, 3, 3))
    f = rgb(1 - .90 * soot ** .85, (.94, .97, 1.0))
    f = f + (1 - f) * (1 - S(0, .2, soot))[..., None]
    return .006 * nz(30, 3, 4) * soot, f, np.clip(soot * 1.25, 0, 1) * S(1, .93, r)


def plates(x, y, nz, seed, rays, rings, grow=1.0):
    """Fracture pattern of a blow: cells in (angle, log radius), so plates get bigger outwards. Returns (0 on a crack.., cell id)"""
    rng = np.random.default_rng(seed)
    a = (np.arctan2(y, x) / (2 * np.pi) + .5) * rays
    r = np.log(np.hypot(x, y) * 14 + 1) / math.log(15) * rings + .10 * nz(9, 2, 31)
    a = a + .10 * nz(9, 2, 32)
    pa, pr, pv = rng.random((rays, rings + 4)), rng.random((rays, rings + 4)), rng.random((rays, rings + 4))
    ia, ir = np.floor(a).astype(int), np.floor(r).astype(int)
    d1, d2, v = np.full_like(x, 9), np.full_like(x, 9), np.zeros_like(x)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            ca, cr = (ia + i) % rays, np.clip(ir + j + 1, 0, rings + 3)
            d = np.hypot(ia + i + pa[ca, cr] - a, (ir + j + pr[ca, cr] - r) * grow)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            v = np.where(near, pv[ca, cr], v)
            d1 = np.where(near, d, d1)
    return (d2 - d1) * np.hypot(x, y), v


def quake(n, seed):
    """Mallet blow on paving: crushed centre, plates tilted and lifted between long angular cracks"""
    x, y, nz = field(n, seed=seed)
    r = np.hypot(x, y)
    e1, v1 = plates(x, y, nz, seed, 9, 5)
    e2, v2 = plates(x, y, nz, seed + 7, 17, 9)
    reach = S(1.0, .55, r + .28 * (v1 - .5) + .08 * nz(5, 2, 3))
    near = S(.50, .16, r + .16 * (v2 - .5))
    cr = np.maximum(S(.034, .008, e1) * reach, S(.020, .005, e2) * near)
    crush = S(.22, .07, r + .06 * nz(8, 3, 4))
    a = np.arctan2(y, x)
    tilt = (v1 - .5) * np.cos(a * 3 + v1 * 40) * .16 * reach + (v2 - .5) * .05 * near
    h = -.030 * cr + tilt * r - .06 * S(.45, 0, r) - .05 * crush + .045 * nz(16, 4, 5) * crush
    f = rgb((1 - .80 * cr) * (1 + crush * (.75 + .7 * nz(14, 3, 6))) * (1 + .16 * (v1 - .5) * reach + .22 * (v2 - .4) * near))
    dust = S(.80, .1, r + .15 * nz(6, 3, 8)) * .22
    return h, f + dust[..., None], np.clip(np.maximum(np.maximum(cr, crush), np.maximum(reach * .85, dust)), 0, 1) * S(1, .92, r)


def wet(n, seed, drops=26, core=.46):
    """Splash of water (or dye): a blot with fingers and thrown drops; darkens"""
    x, y, nz = field(n, seed=seed)
    rng = np.random.default_rng(seed + 6)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    d = r - core * (1 + .30 * nz(4, 3, 1) + .16 * nz(11, 2, 2))
    for i in range(drops):
        c, q = rng.random() * 2 * np.pi, core + rng.random() ** 1.3 * (.90 - core)
        s, st = rng.uniform(.012, .055) * (1.3 - q), rng.uniform(1, 2.6)
        u, v = x - math.cos(c) * q, y - math.sin(c) * q
        p, t = u * math.cos(c) + v * math.sin(c), -u * math.sin(c) + v * math.cos(c)
        d = np.minimum(d, np.hypot(p / st, t) - s)
        if i % 3 == 0:                                          # finger that threw the drop
            d = np.minimum(d, np.maximum(np.abs(((a - c + np.pi) % (2 * np.pi)) - np.pi) * r - .035 * (1 - r / q), r - q * .85))
    o = S(.020, -.022, d) * S(1, .93, np.maximum(np.abs(x), np.abs(y)))
    rimd = np.exp(-(d / .03) ** 2)
    f = rgb(1 - .52 * o - .10 * rimd * o, (.97, .985, 1.0))
    f = np.where(o[..., None] > .01, f, 1)
    return .010 * S(.02, -.05, d), f, o


def run(w, h, seed):
    """Water (or dye) that leaks out of a hole near the upper edge and runs down the wall in threads of different length"""
    x, y, nz = field(w, h, seed=seed)
    rng = np.random.default_rng(seed)
    top = 1.62
    d = (np.hypot(x / .24, (y - top + .10) / .25) - 1 + .55 * nz(7, 3, 1)) * .24
    for i in range(6):
        c, ln = (i + rng.uniform(.2, .8)) / 6 * .56 - .28, (1 - rng.random() ** 1.4) * 3.0 + .35
        end, wd = top - .2 - ln, rng.uniform(.040, .075)
        path = c * (1 + .35 * S(top - .2, end, y)) + .045 * nz(3, 2, 3 + i)
        d = np.minimum(d, np.maximum(np.abs(x - path) - wd * (1 - .35 * S(top, end, y)), np.maximum(end - y, y - top + .1)))
        d = np.minimum(d, np.hypot(x - path, (y - end) / 1.7) - wd * .92)       # the drop at the end of the thread
    o = np.maximum(S(.022, -.022, d), .42 * S(.17, 0, d + .05 * nz(9, 3, 20))) * S(1, .84, np.abs(x)) * S(2, 1.85, np.abs(y))      # the stone around it is soaked
    f = rgb(1 - .50 * o - .12 * np.exp(-(d / .03) ** 2) * o, (.97, .985, 1.0))
    return .020 * S(.02, -.05, d), np.where(o[..., None] > .01, f, 1), o


def patch(n, seed):
    """Where a blast swept the snow off the stone: bare in the middle, streaks of snow left behind towards the rim"""
    x, y, nz = field(n, seed=seed)
    a, r = np.arctan2(y, x), np.hypot(x, y)
    streak = img.noise((n, n), (3, 26), seed + 2, 3)[:n, :n]
    iy = np.clip(r * n * .7, 0, n - 1).astype(int)
    ix = ((a / (2 * np.pi) + .5) * (n - 1)).astype(int)
    st = streak[iy, ix] * 1.6
    q = r + .12 * nz(5, 3, 1) + .20 * st * S(.15, .7, r)
    o = S(.74, .56, q)
    rim = np.exp(-((q - .74) / .07) ** 2)
    f = rgb(1 - .83 * o * (1 + .10 * nz(14, 3, 4)), (.90, .95, 1.0))
    return .07 * rim * (1 + nz(12, 3, 6)) - .05 * o, f, np.clip(np.maximum(o, rim * .6), 0, 1) * S(1, .92, r)


def cut(w, h, seed):
    """Slash of a blade: a thin line, wider where it bit in, with a pale lip"""
    x, y, nz = field(w, h, seed)
    x = x / (w / h)
    c = .16 * np.sin(x * 1.4 + seed) + .05 * nz(6, 2, 1)
    q = np.clip(1 - np.abs(x * 1.08) ** 2.0, 0, 1)
    ww = .075 * q ** .7 * (1 + .30 * nz(20, 2, 2)) * (1 - .35 * x)
    d = np.abs(y - c) / np.maximum(ww, 1e-3)
    m = S(1.1, .6, d) * (q > 0)
    lip = np.exp(-((d - 1.55) / .45) ** 2) * (q > .02)
    return -.10 * m + .03 * lip, rgb((1 - .78 * m) * (1 + .85 * lip)), np.clip(np.maximum(m, lip * .9), 0, 1)


def sole(w, h, seed, kind):
    """Print of a stitched cloth boot with a rope sole. kind: 'snow' deep and crisp, 'sand' slumped, 'wet' only darkens"""
    x, y, nz = field(w, h, seed)
    t = (y / (h / w) + 1) / 2                                   # 0 heel .. 1 toe
    mid = .10 * np.sin(np.pi * np.clip(t, 0, 1)) - .05 * S(.55, 1, t)
    half = np.interp(t, [.05, .10, .20, .32, .45, .60, .74, .85, .92, .955], [0, .33, .46, .42, .36, .50, .60, .52, .33, 0]).astype(F)
    e = np.abs(x - mid) - half + .03 * nz(8, 3, 1)
    e = np.where((t < .05) | (t > .955), 9, e)
    e = np.minimum(e + .0, 9)
    ins = S(.05, -.06, e)
    rope = np.sin((t * 27 + np.sin((x - mid) * 5) * .55) * 2 * np.pi) * .5 + .5
    edge = np.exp(-((e + .10) / .045) ** 2)                     # stitched welt
    if kind == 'wet':
        dab = np.clip(ins * (.62 + .45 * rope) * (.95 + .55 * nz(9, 4, 3)) - .10 * S(.32, .42, t) * S(.55, .46, t), 0, 1)
        f = np.where(dab[..., None] > .01, rgb(1 - .50 * dab, (.97, .985, 1)), 1)
        return .0 * dab, f, dab
    rim = np.exp(-(np.clip(e - .02, -.05, 9) / .10) ** 2) * (1 - ins)
    if kind == 'snow':
        hgt = -.22 * ins + .035 * ins * rope + .03 * edge * ins + .055 * rim * (1 + .8 * nz(12, 3, 4)) + .012 * nz(22, 3, 5)
        f = rgb(1 - .36 * ins * (1 - .25 * rope) - .10 * edge * ins, (.88, .94, 1.0))
        f = np.where(ins[..., None] > .01, f, 1) * rgb(1 + .05 * rim)
    else:
        hgt = -.13 * ins + .022 * ins * rope * S(-.3, .4, nz(7, 3, 6)) + .06 * rim * (1 + .7 * nz(9, 3, 4)) + .012 * nz(30, 3, 5)
        f = rgb(1 - .24 * ins + .06 * rim, (1, .97, .93))
    return hgt, f, np.clip(np.maximum(ins, rim * 1.2), 0, 1) * S(1, .90, np.abs(x)) * S(1, .97, np.abs(t * 2 - 1))


# name: (x, y, w, h) in cells of 64 px on a 1024 x 512 sheet, maker(width, height) at the working size
SHEET = {
    'stone0': (0, 0, 2, 2, lambda w, h: chip(w, 3)), 'stone1': (2, 0, 2, 2, lambda w, h: chip(w, 8)), 'stone2': (4, 0, 2, 2, lambda w, h: chip(w, 15)),
    'wood0': (6, 0, 2, 2, lambda w, h: wood(w, 2)), 'wood1': (8, 0, 2, 2, lambda w, h: wood(w, 9)),
    'plaster0': (10, 0, 2, 2, lambda w, h: plaster(w, 4)), 'plaster1': (12, 0, 2, 2, lambda w, h: plaster(w, 12)),
    'dusting': (14, 0, 2, 2, lambda w, h: dusting(w, 5)),
    'snow0': (0, 2, 2, 2, lambda w, h: snowhole(w, 6)), 'splat': (2, 2, 2, 2, lambda w, h: splat(w, 7)),
    'sand0': (4, 2, 2, 2, lambda w, h: sand(w, 3)), 'scratch': (6, 2, 2, 2, lambda w, h: scratch(w, 4)),
    'dent': (8, 2, 2, 2, lambda w, h: dent(w, 5)), 'glaze0': (10, 2, 2, 2, lambda w, h: glaze(w, 6)),
    'glaze1': (12, 2, 2, 2, lambda w, h: glaze(w, 13)), 'wet1': (14, 2, 2, 2, lambda w, h: wet(w, 21, 40, .26)),
    'scorch': (0, 4, 4, 4, lambda w, h: scorch(w, 2)), 'quake': (4, 4, 4, 4, lambda w, h: quake(w, 3)),
    'wet0': (8, 4, 2, 2, lambda w, h: wet(w, 3)), 'cloth': (10, 4, 2, 2, lambda w, h: tear(w, 4)),
    'paper': (12, 4, 2, 2, lambda w, h: tear(w, 6, True)),
    'psnow': (14, 4, 1, 2, lambda w, h: sole(w, h, 3, 'snow')), 'psand': (15, 4, 1, 2, lambda w, h: sole(w, h, 5, 'sand')),
    'pwet': (12, 6, 1, 2, lambda w, h: sole(w, h, 8, 'wet')), 'run': (13, 6, 1, 2, lambda w, h: run(w, h, 2)), 'patch': (14, 6, 2, 2, lambda w, h: patch(w, 5)),
    'cut0': (8, 6, 4, 1, lambda w, h: cut(w, h, 2)), 'cut1': (8, 7, 4, 1, lambda w, h: cut(w, h, 7)),
}


def sheet(ss=3):
    """Two 512 x 1024 x 3 pictures: change of colour (display encoded, .5 = none) and normal x, opacity, normal y"""
    A, B = np.full((512, 1024, 3), .5, F), np.full((512, 1024, 3), .5, F)
    B[..., 1] = 0
    for name, (cx, cy, cw, ch, fn) in SHEET.items():
        w, h = cw * 64, ch * 64
        hh, f, o = fn(w * ss, h * ss)
        hh = img.blur(hh, .5 * ss)
        # cavities see less sky
        cav = np.clip((img.blur(hh, .05 * w * ss) - hh) * 5, 0, .55)
        f = f * (1 - cav)[..., None]
        s = w * ss / 2 / 2                                      # texels per unit of height
        gy, gx = np.gradient(hh)
        nx, ny = -gx * s, gy * s
        k = 1 / np.sqrt(nx * nx + ny * ny + 1)
        box = lambda a: a.reshape(h, ss, w, ss, -1).mean((1, 3))
        nx, ny, o = box(nx * k)[..., 0], box(ny * k)[..., 0], box(o)[..., 0]
        m = np.power(np.clip(box(f), 0, 4.5), 1 / 2.2) * .5
        fade = S(0, .02, o)
        y0, x0 = cy * 64, cx * 64
        A[y0:y0 + h, x0:x0 + w] = .5 + (np.clip(m, 0, 1) - .5) * fade[..., None]
        B[y0:y0 + h, x0:x0 + w] = np.stack([.5 + nx * .5 * fade, o, .5 + ny * .5 * fade], -1)
    return A, B
