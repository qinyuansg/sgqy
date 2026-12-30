"""Effect atlases: smoke, dust, snow, steam, fire, chips, splinters, petals, water, and the marks that impacts leave.

    python -I tools/art/fx.py soft [name ...]    simulate and light the soft bodies (cached; about a minute each)
    python -I tools/art/fx.py liquid [name ...]  render the splash crown, streams and drops (cached)
    python -I tools/art/fx.py bits               render chips, splinters, paper, petals, cranes (cached)
    python -I tools/art/fx.py pack               write minigame/sub/core/fx_*.jpg (with the marks) and the cell table js/fx_atlas.js
    python -I tools/art/fx.py look soft [name]   the soft bodies in three kinds of light, in $FF_TMP/look

Pictures (see js/sprites.js for the shader side):
  fx_a.jpg / fx_b.jpg   sprites. Soft bodies: a = light from the right, left, top; b = light from below, opacity, light from behind
                        Solid bits:  a = albedo (sRGB); b = normal x, opacity, normal y.   Fire: a = colour, b.g = opacity
  fx_c.jpg / fx_d.jpg   marks. c = how the mark changes the colour of the surface (mid grey = not at all); d = normal x, opacity, normal y
Opacity sits in green because JPEG keeps green most precisely.
"""
import math
import os
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

import fx_gas as G  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'minigame')
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'foldfire_fx')          # simulations are kept here between runs
CACHE = os.path.join(TMP, 'cache')
DRAFT = os.environ.get('FX_DRAFT') == '1'
F = np.float32


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)  # also falls when a > b
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ soft bodies

def sphere(rng, n, c, r):
    v = rng.standard_normal((3, n))
    v /= np.linalg.norm(v, axis=0)
    return np.array(c)[:, None] + v * rng.random(n) ** (1 / 3) * r


def ball(seed, t, n=80, push=1.1, lift=1.2, k0=2, swirl=.35, rise=.2, r=.15, grow=5.0, pts=3.0, squash=1.0, cool=1.0, fine=.2):
    """A burst of hot gas set free in still air: rolls outwards, tears, rises."""
    g, rng = G.Gas(n), np.random.default_rng(seed)
    m = g.ball((.5, .42, .5), r * 1.15, .5)
    g.u = G.turbulence(n, seed + 1, k0, 16) * m * push
    g.u[1] += m * rise
    g.T = m.copy()
    g.project()
    g.seed(int(pts * 1e6 * (.3 if DRAFT else 1)), lambda k: sphere(rng, k, (.5, .42, .5), r) * np.array([[1], [squash], [1]]) + np.array([[0], [.42 * (1 - squash)], [0]]))
    fi, dt = G.turbulence(64, seed + 2, 3, 26), .02
    for i in range(int(round(t / dt))):
        ex = g.T * grow * math.exp(-i * dt / .05) if i * dt < .2 else None
        g.step(dt, buoy=lift, eps=swirl, cool=cool, drag=.7, expand=ex, fine=fi, fine_amp=fine)
    return g


def spurt(seed, t, n=80, fingers=18, spread=.45, reach=.16, r=.016, speed=1.6, pts=2.6, body=.45, lift=0.0, fine=.3, drag=2.5, swirl=.5, tail=1.0, jet=8):
    """Impact on a surface (the plane y = 0.5). Ejecta leave as thin fingers inside a cone, faster ones reach farther and drop a
    trail of powder; the air they drag along rolls the trails up, and powder keeps welling out of the hole for a moment."""
    g, rng = G.Gas(n), np.random.default_rng(seed)
    g.floor = True
    k = int(pts * 1e6 * (.3 if DRAFT else 1))
    th = (np.arange(fingers) + rng.random(fingers) * .9) * 2.39996
    el = np.abs(rng.normal(0, spread, fingers)) + .03
    d = np.stack([np.cos(th) * np.sin(el), np.cos(el), np.sin(th) * np.sin(el)])
    ln = reach * np.clip(rng.lognormal(-.1, .38, fingers), .3, 1.9) * (1 - .35 * np.minimum(el, 1.2))
    wt = rng.random(fingers) ** .7 + .25
    # tracers along the fingers: dense at the root, thinning out towards the tip, widening with the distance
    ka = int(k * (1 - body))
    f = rng.choice(fingers, ka, p=wt / wt.sum())
    q = rng.random(ka) ** tail
    side = rng.standard_normal((3, ka)) * r * (.35 + 1.5 * q ** .8)
    wob = np.stack([np.sin(q * 9 + f), np.sin(q * 7 + f * 2.3), np.cos(q * 8 + f * 1.7)]) * .012 * q
    pa = d[:, f] * (q * ln[f]) + side + wob
    # and the body: powder that wells up around the root
    kb = k - ka
    e2, t2 = np.abs(rng.normal(0, spread * 1.25, kb)), rng.random(kb) * 2 * np.pi
    pb = np.stack([np.cos(t2) * np.sin(e2), np.cos(e2), np.sin(t2) * np.sin(e2)]) * (rng.random(kb) ** 1.2 * reach * .62) + rng.standard_normal((3, kb)) * r
    p0 = np.concatenate([pa, pb], 1)
    p0[1] = np.abs(p0[1])
    p0 += .5
    g.seed(k, lambda _: p0)
    # the air moves with the powder in it, at the speed that carried the powder there
    m = G.gaussian_filter(g.density(n, 0), 1.3)
    m = np.clip(m / np.percentile(m[m > 1e-3], 88), 0, 1)
    X = g.C - .5
    up = np.where(X[1] >= 0, 1, -1)
    mir = np.maximum(m, m[:, ::-1])
    rr = np.sqrt((X ** 2).sum(0)) + 1e-3
    v = speed * (.25 + rr / reach)
    for i in range(3):
        g.u[i] = mir * v * X[i] / rr
    g.u += G.turbulence(n, seed + 1, 4, 22) * mir * speed * .55
    g.T = mir.astype(F)
    g.project()
    fi, dt = G.turbulence(64, seed + 2, 3, 28), .01
    for i in range(int(round(t / dt))):
        push = np.exp(-((X[0] ** 2 + X[2] ** 2) / .03 ** 2)) * np.exp(-(X[1] / .04) ** 2) * math.exp(-i * dt / .05)
        g.u[1] += up * push * speed * dt * jet
        g.step(dt, buoy=lift, eps=swirl, cool=1, drag=drag, fine=fi, fine_amp=fine)
    q = (g.p[1] + .5) / g.n - .5                                # nothing goes below the surface
    g.p[1] = (.5 + np.abs(q)) * g.n - .5
    return g


def veil(seed, t, n=80, pts=3.0, stretch=(1.0, .35, 1.0), flow=.9, fine=.25, r=.25):
    """A thin sheet of powder or droplets pulled apart by the wind."""
    g, rng = G.Gas(n), np.random.default_rng(seed)
    g.u = G.turbulence(n, seed + 1, 1.5, 14) * flow
    g.u[0] += .6 * np.sin(2 * np.pi * g.C[1] * 2 + 1)
    g.project()
    g.seed(int(pts * 1e6 * (.3 if DRAFT else 1)), lambda k: sphere(rng, k, (0, 0, 0), r) * np.array(stretch)[:, None] + .5)
    fi, dt = G.turbulence(64, seed + 2, 3, 26), .02
    for i in range(int(round(t / dt))):
        g.step(dt, eps=.3, drag=.3, fine=fi, fine_amp=fine)
    return g


# name: (cell size, simulation, density blur, optical depth, albedo, phase g, grains, anchored at the bottom)
SOFT = {
    'pow0': (256, lambda: ball(11, .30, push=1.0, r=.13, grow=3.5), .7, 13, .985, .4, 0, 0),
    'pow1': (256, lambda: ball(23, .52, push=1.1, r=.125, lift=1.4, grow=3.5), .7, 8, .985, .4, 0, 0),
    'pow2': (256, lambda: ball(37, .80, push=1.15, r=.12, lift=1.2, fine=.3, grow=3), .8, 4, .985, .4, 0, 0),
    'plume': (256, lambda: spurt(41, .12, fingers=30, spread=.52, reach=.17, r=.017, speed=1.9), .55, 6, .99, .5, .5, 1),
    'dust0': (128, lambda: ball(51, .30, push=1.35, r=.13, lift=.1, grow=3.2, k0=3, swirl=.5, fine=.4), .7, 5, .94, .45, .22, 0),
    'dust1': (128, lambda: veil(63, .55, stretch=(1, .75, 1), flow=1.1, fine=.35, r=.22), .9, 4, .94, .45, .1, 0),
    'dust2': (128, lambda: ball(71, .6, push=1.1, r=.14, lift=.2, grow=3), .9, 3.2, .94, .45, .06, 0),
    'dust3': (128, lambda: veil(83, .7), .9, 2.2, .94, .45, .05, 0),
    'snow0': (128, lambda: ball(93, .24, push=1.7, r=.12, lift=-.2, grow=3.6, k0=4, swirl=.5, fine=.5), .6, 4.5, .99, .55, .7, 0),
    'snow1': (128, lambda: veil(97, .5, stretch=(1, .5, 1)), .8, 2.4, .99, .6, .4, 0),
    'steam0': (128, lambda: ball(101, .75, push=.6, r=.12, lift=1.5, grow=2, swirl=.1, k0=1.5, fine=0), 1.6, 2.6, .99, .6, 0, 0),
    'steam1': (128, lambda: ball(113, 1.05, push=.65, r=.115, lift=1.3, grow=2, swirl=.1, k0=1.5, fine=0), 1.8, 1.8, .99, .6, 0, 0),
    'mist0': (256, lambda: veil(127, .9, stretch=(1.6, .34, 1.0), flow=.7, fine=.1, r=.27), 1.8, 1.8, .99, .6, 0, 0),
}


# ------------------------------------------------------------------ fire

HOT = np.array([[900, 1, .10, .004], [1300, 1, .22, .02], [1700, 1, .38, .07], [2100, 1, .53, .16], [2600, 1, .68, .32], [3200, 1, .80, .55]], F)


def glow(T):
    """Light of burning powder at temperature T (kelvin): colour of a black body, brightness normalised to 1 at 2300 K"""
    c = np.stack([np.interp(T, HOT[:, 0], HOT[:, i]) for i in (1, 2, 3)], -1)
    return c * (np.clip(T, 500, 3400) / 2300)[..., None] ** 7


def fire(name):
    """Muzzle flame and fireballs: emission of the hot gas, dimmed by the soot in front of it"""
    t0 = time.time()
    if name == 'fire0':                                         # tongue out of a barrel, two cells high
        g = spurt(131, .03, fingers=12, spread=.13, reach=.36, r=.020, speed=2.6, pts=1.6, body=.5, fine=.5, tail=.8)
        res, zoom, c = 256, 1.9, (.5, .5 + .5 / 1.9 * .97, .5)
        q = (g.p + .5) / g.n - np.array([[.5], [.5], [.5]])
        heat = 2750 - 1750 * np.clip(q[1] / .42, 0, 1) ** 1.6 - 4200 * np.sqrt(q[0] ** 2 + q[2] ** 2)
    else:
        i = int(name[-1])
        g = ball(137 + i, (.06, .16)[i - 1], push=(1.7, 1.5)[i - 1], r=.12, grow=(9, 6)[i - 1], pts=1.6, swirl=.6, k0=3, fine=.3)
        res = 192
        zoom, c = fit(g, 0)
        q = (g.p + .5) / g.n - np.array(c)[:, None]
        heat = (2750, 2350)[i - 1] - 3600 * np.sqrt((q ** 2).sum(0))
    rng = np.random.default_rng(7)
    fi = G.turbulence(64, 17, 3, 24)[0]
    heat += 260 * G.samp(fi, g.p * 1.4)
    d = g.density(res, .8, zoom=zoom, c=c)
    w = g.w.copy()
    g.w = w * np.clip(heat, 300, 3400).astype(F)
    T = g.density(res, .8, zoom=zoom, c=c) / np.maximum(d, 1e-4)
    g.w = w
    d /= max(np.percentile(d.sum(2)[d.sum(2) > 0], 97), 1e-6)
    ext = d * 3.0
    od = np.cumsum(ext[:, :, ::-1], 2)[:, :, ::-1]
    W = np.exp(-(od - ext)) * (1 - np.exp(-ext))
    L = (W[..., None] * glow(T)).sum(2)
    a = 1 - np.exp(-od[:, :, 0])
    if name == 'fire0':
        k = res // 4
        L, a = L[k:-k], a[k:-k]
    L, a = np.transpose(L, (1, 0, 2))[::-1], a.T[::-1]
    h, w2 = a.shape
    x, y = (np.arange(w2) + .5) / w2, (np.arange(h) + .5) / h
    e = (smooth(0, .1, x) * smooth(1, .9, x))[None] * (smooth(0, .06, y) * (1 if name == 'fire0' else smooth(1, .94, y)))[:, None]
    np.savez_compressed(os.path.join(CACHE, '%s.npz' % name), rgb=L * e[..., None], alpha=a * e)
    print(name, L.shape, round(float(L.max()), 2), '%.0f s' % (time.time() - t0), flush=True)


def fit(g, anchored, wide=1.0):
    """Centre and zoom that fill the cell. Anchored bodies stand on the lower edge."""
    q = (g.p + .5) / g.n
    if anchored:
        lo, hi = np.percentile(q, 1.5, 1), np.percentile(q, 98.5, 1)
        s = max(hi[1] - .5, 2 * max(hi[0] - .5, .5 - lo[0]) * .98) * 1.24
        return 1 / s, (.5, .5 + s * .485, .5)
    lo, hi = np.percentile(q, .4, 1), np.percentile(q, 99.6, 1)
    c = (lo + hi) / 2
    s = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.09
    return 1 / s, tuple(c)


def soft(name):
    size, sim, blur, tau, alb, g_, grain, anch = SOFT[name]
    t0 = time.time()
    g = sim()
    t1 = time.time()
    res = (128 if DRAFT else (256 if size > 128 else 192))
    zoom, c = fit(g, anch)
    d = g.density(res, blur * res / 192, zoom=zoom, c=c)
    lim = float(np.percentile(d[d > 1e-4], 96))                 # the root of a plume must not outweigh the rest
    d /= 1 + d / lim
    bits = None
    if grain:                                                   # single grains and clumps that catch the light
        rng = np.random.default_rng(len(name) * 7 + 5)
        k = rng.choice(g.p.shape[1], min(g.p.shape[1], int(9000 * grain)), replace=False)
        p, w = g.p, g.w
        g.p, g.w = p[:, k], np.minimum(rng.pareto(1.6, len(k)) * .28, 3).astype(F)
        bits = G.gaussian_filter(g.density(res, 0, zoom=zoom, c=c), .42) * 5
        g.p, g.w = p, w
    x = (np.arange(res, dtype=F) + .5) / res                     # nothing may touch the border of the cell
    sx = smooth(0, .13, x) * smooth(1, .87, x) if anch else smooth(.01, .07, x) * smooth(.99, .93, x)
    sy = smooth(1, .80, x) if anch else sx
    rim = sx[:, None, None] * sy[None, :, None]
    if anch:
        rim = rim * smooth(0, .05, x)[None, :, None]
    d *= rim
    if bits is not None:
        bits *= rim
    im = G.sixway(d, tau=tau, albedo=alb, g=g_, half=2, iters=30, bits=bits)
    a, wide = im['alpha'], lambda v: G.gaussian_filter(v, res / 110)
    im['back'] = a * wide(im['back']) / (wide(a) + 1e-3) * .7 + im['back'] * .3
    os.makedirs(CACHE, exist_ok=True)
    np.savez_compressed(os.path.join(CACHE, 'soft_%s%s.npz' % (name, '_d' if DRAFT else '')), **{k: v.astype(np.float16) for k, v in im.items()})
    print('%-7s sim %.0f s, light %.0f s,' % (name, t1 - t0, time.time() - t1), {k: round(float(v.max()), 2) for k, v in im.items()}, flush=True)


# ------------------------------------------------------------------ water, solid bits, small analytic pictures

def liquid(names):
    """Crown sequence, falling stream and drops, lit from five sides"""
    import fx_water as W
    L = {k: G.LIGHTS[k] for k in ('right', 'left', 'top', 'bottom', 'back')}
    for name in names or ['crown%d' % i for i in range(W.FRAMES)] + ['stream0', 'stream1', 'drop0', 'drop1', 'drop2']:
        t0, rng, k = time.time(), np.random.default_rng(31 + int(name[-1])), int(name[-1])
        if name[:5] == 'crown':
            k = int(name[5:])
            im = W.render(W.crown(W.DUR * (k + .55) / W.FRAMES), 128, 128, 1.17, (0, .545), L, spp=64, air=.15, ss=1)
        elif name[:6] == 'stream':
            im = W.trace(lambda p: W.stream(p, k), 64, 128, 2.0, L)
        else:
            im = W.render(W.drops(rng, k), 64, 64, 1.0, (0, 0), L, spp=96, air=.08, ss=1)
        # what only mirrors the dark is see-through in the game
        lit = sum(im[q] for q in L) / 5
        im['alpha'] = im['alpha'] * (.30 + .70 * np.clip(lit * 2.6, 0, 1))
        np.savez_compressed(os.path.join(CACHE, 'liq_%s.npz' % name), **im)
        print(name, '%.0f s' % (time.time() - t0), flush=True)


def bits():
    import fx_bits as B
    T = B.table()
    c, n, a = T.render(128, 64)
    box = lambda v: v.reshape(256, 2, 1024, 2, -1).mean((1, 3))
    w = box(a[..., None])
    c, n = box(c * a[..., None]) / np.maximum(w, 1e-3), box(n * a[..., None]) / np.maximum(w, 1e-3)
    np.savez_compressed(os.path.join(CACHE, 'bits.npz'), rgb=c, normal=n, alpha=w[..., 0], cells=np.array([(k,) + tuple(str(q) for q in v) for k, v in T.cells.items()]))


def disc(h, w=None):
    w = w or h
    x, y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, 1 - (np.arange(h) + .5) / h * 2)
    return x.astype(F), y.astype(F)


def small(name):
    """(colour, x normal, y normal, opacity) of pictures that need no simulation"""
    from ff import img
    if name == 'dot':                                           # soft point, the profile the old particles had
        x, y = disc(64)
        a = np.clip(1 - np.hypot(x, y) / .94, 0, 1)
        o = a * a * (3 - 2 * a)
    elif name == 'glow':                                        # light scattered in the lens: narrow core, wide skirt
        x, y = disc(64)
        g = np.clip(1 - np.hypot(x, y) / .97, 0, 1)
        o = .45 * g ** 2 + .55 * g ** 7
    elif name == 'streak':                                      # flying spark during the exposure: bright head on the right, cooling tail
        x, y = disc(32, 128)
        t = (x + 1) / 2
        w = .16 + .34 * t ** 2
        o = np.exp(-(y / w) ** 2 * 2.2) * smooth(0, .75, t) * smooth(1, .90, t) * smooth(1, .7, np.abs(y))
    elif name == 'trail':                                       # disturbed air behind a dart: fades out to the left
        x, y = disc(32, 128)
        t = (x + 1) / 2
        wob = .10 * np.sin(t * 17) * (1 - t) + .06 * np.sin(t * 41 + 1) * (1 - t)
        w = .50 - .34 * t
        o = (np.exp(-((y - wob) / w) ** 2 * 2.4) * .8 + np.exp(-((y + wob) / .10) ** 2) * .5 * t) * smooth(0, .55, t) * smooth(1, .985, t) * smooth(1, .75, np.abs(y))
    elif name[:4] == 'flak':                                    # clump of snow crystals out of focus
        rng = np.random.default_rng(int(name[-1]) + 3)
        x, y = disc(64)
        o = np.zeros_like(x)
        for _ in range(7):
            cx, cy, a0, r = *rng.normal(0, .24, 2), rng.random() * 3, rng.uniform(.28, .52)
            for i in range(3):
                a = a0 + i * math.pi / 3
                u, v = (x - cx) * math.cos(a) + (y - cy) * math.sin(a), -(x - cx) * math.sin(a) + (y - cy) * math.cos(a)
                o = np.maximum(o, np.exp(-(v / .055) ** 2) * smooth(r, r * .7, np.abs(u)))
        o = np.clip(img.blur(o, 1.5) * 1.4 + .35 * img.blur(o, 5), 0, 1) * smooth(.98, .8, np.hypot(x, y))
    elif name == 'ring':                                        # wave train of a drop: crest, trough, small forerunners
        x, y = disc(128)
        r = np.hypot(x, y) + 1e-4
        s = np.sin((r - .62) * 46) * np.exp(-((r - .66) / .16) ** 2) + .4 * np.sin(r * 60) * np.exp(-((r - .33) / .14) ** 2)
        o = np.clip(np.exp(-((r - .66) / .17) ** 2) + .4 * np.exp(-((r - .33) / .15) ** 2), 0, 1) * smooth(.99, .90, r)
        return np.full((128, 128, 3), .9, F), s * x / r * .62, s * y / r * .62, o
    elif name == 'foam':                                        # froth that is left on churned water: rags of small bubbles, thinner outside
        x, y = disc(128)
        c = lambda n, s: np.minimum(img.worley(128, n, s, 2) - img.worley(128, n, s, 1), 1)
        rag = img.noise(128, 3, 9, 4)
        r = np.hypot(x, y) + .42 * rag
        k = smooth(.92, .10, r) * smooth(-.42, .25, img.noise(128, 7, 21, 3) + .15)
        o = np.zeros((128, 128), F)
        for n, s, w, g in ((13, 4, .30, .55), (23, 5, .34, .8), (41, 6, .42, .9)):
            o = np.maximum(o, smooth(w * k + .02, w * k * .35, c(n, s)) * g * np.clip(k * 1.5, 0, 1))
        o = np.clip(img.blur(o, .5), 0, 1) * smooth(.97, .75, np.hypot(x, y))
        n = img.normal_from_height(o, 1.2)
        return np.full((128, 128, 3), .93, F), n[..., 0], n[..., 1], o
    return np.full(o.shape + (3,), .98, F), np.zeros_like(o), np.zeros_like(o), o


# ------------------------------------------------------------------ the sheets

R0 = .75                    # radiance that a stored 1 stands for; colours are stored as square roots
# where everything lies on the sprite sheet, cells of 64 px: x, y, w, h
CELLS = {'pow0': (0, 0, 4, 4), 'pow1': (4, 0, 4, 4), 'pow2': (8, 0, 4, 4), 'plume': (12, 0, 4, 4), 'mist0': (0, 4, 4, 4),
         'dust0': (4, 4, 2, 2), 'dust1': (6, 4, 2, 2), 'dust2': (4, 6, 2, 2), 'dust3': (6, 6, 2, 2), 'snow0': (8, 4, 2, 2), 'snow1': (10, 4, 2, 2),
         'steam0': (8, 6, 2, 2), 'steam1': (10, 6, 2, 2), 'fire0': (12, 4, 2, 4), 'fire1': (14, 4, 2, 2), 'fire2': (14, 6, 2, 2),
         'ring': (12, 8, 2, 2), 'foam': (14, 8, 2, 2), 'stream0': (12, 10, 1, 2), 'stream1': (13, 10, 1, 2), 'drop0': (14, 10, 1, 1), 'drop1': (15, 10, 1, 1),
         'drop2': (14, 11, 1, 1), 'dot': (15, 11, 1, 1), 'streak': (6, 15, 2, .5), 'trail': (6, 15.5, 2, .5), 'glow': (8, 15, 1, 1), 'flak0': (9, 15, 1, 1), 'flak1': (10, 15, 1, 1)}
EVEN = {'fire0': .85, 'fire1': .60, 'fire2': 1.9}
for _i in range(12):
    CELLS['crown%d' % _i] = ((_i % 6) * 2, 8 + (_i // 6) * 2, 2, 2)


def shrink(a, h, w):
    """Area average to h x w"""
    if a.shape[:2] == (h, w):
        return a
    f = lambda c: np.asarray(Image.fromarray(np.ascontiguousarray(c, F), 'F').resize((w, h), Image.BOX if a.shape[0] % h == 0 else Image.LANCZOS))
    return f(a) if a.ndim == 2 else np.stack([f(a[..., i]) for i in range(a.shape[2])], -1)


def guard(h, w):
    """One dark texel around every cell keeps neighbours apart in the smaller versions"""
    g = np.ones((h, w), F)
    g[0] = g[-1] = 0
    g[:, 0] = g[:, -1] = 0
    return g


def window(h, w):
    """Smoke that reaches the edge of its box melts away instead of ending in a straight line"""
    x, y = (np.arange(w) + .5) / w, (np.arange(h) + .5) / h
    f = lambda t, a, b: smooth(0, a, t) * smooth(0, b, 1 - t)
    return (f(y, .09, .13)[:, None] * f(x, .10, .10)[None]).astype(F) * guard(h, w)


def melt(h, w, anchored, seed):
    """The same for clouds, but round and ragged: a straight side shows at once on a sheet of mist three metres wide"""
    from ff import img
    x, y = np.abs((np.arange(w) + .5) / w * 2 - 1)[None], 1 - (np.arange(h) + .5)[:, None] / h       # y: height over the lower edge
    y = y if anchored else np.abs(2 * y - 1)
    r = (x ** 2.6 + y ** 2.6) ** (1 / 2.6) + .16 * shrink(img.noise(128, 3, seed, 3).astype(F), h, w)
    k = smooth(.98, .56, r)
    if anchored:
        k = k * smooth(0, .13, y)
    return k.astype(F) * guard(h, w)


def sides(h, w):
    """Water that flies out of the picture thins out before the edge (streams are cut above and below on purpose)"""
    x = (np.arange(w) + .5) / w
    return (smooth(0, .07, x) * smooth(1, .93, x))[None].repeat(h, 0).astype(F)


def pack(qa=80, qb=71, qc=76, qd=72):
    from ff import img
    A, B = np.zeros((1024, 1024, 3), F), np.zeros((1024, 1024, 3), F)
    enc = lambda v: np.sqrt(np.clip(v / R0, 0, 1))
    bz = np.load(os.path.join(CACHE, 'bits.npz'))
    cells = dict(CELLS)
    for row in bz['cells']:
        cells[str(row[0])] = (float(row[1]), 12 + float(row[2]), float(row[3]), float(row[4]))
    # solid bits: colour bleeds outwards so that no dark rim appears
    c, n, a = (bz[k].astype(F) for k in ('rgb', 'normal', 'alpha'))
    m = a[..., None]
    for r in (1.2, 3, 8):
        w = G.gaussian_filter(m, (r, r, 0)) + 1e-4
        c, n = c * m + G.gaussian_filter(c * m, (r, r, 0)) / w * (1 - m), n * m + G.gaussian_filter(n * m, (r, r, 0)) / w * (1 - m)
        m = np.maximum(m, np.clip(w * 4, 0, 1))
    A[768:] = np.sqrt(np.clip(c, 0, 1))
    B[768:] = np.stack([n[..., 0] * .5 + .5, a, n[..., 1] * .5 + .5], -1)
    for name, (cx, cy, cw, ch) in CELLS.items():
        x, y, w, h = (int(q * 64) for q in (cx, cy, cw, ch))
        g = guard(h, w)
        f = [os.path.join(CACHE, q % name) for q in ('soft_%s.npz', 'liq_%s.npz', '%s.npz')]
        if os.path.exists(f[0]) or os.path.exists(f[1]):
            wet = not os.path.exists(f[0])
            g = sides(h, w) * (1 if name[:5] == 'strea' else g) if wet else melt(h, w, SOFT[name][-1], len(name) * 13 + sum(map(ord, name)))
            im = {k: shrink(v.astype(F), h, w) * g for k, v in np.load(f[1] if wet else f[0]).items()}
            k = 1 / 2.4 if wet else 1                           # highlights in water are far brighter: the game multiplies them back
            A[y:y + h, x:x + w] = np.stack([enc(im['right'] * k), enc(im['left'] * k), enc(im['top'] * k)], -1)
            B[y:y + h, x:x + w] = np.stack([enc(im['bottom'] * k), np.clip(im['alpha'], 0, 1), enc(im['back'] * k)], -1)
        elif os.path.exists(f[2]):
            z, g = np.load(f[2]), window(h, w)
            rgb, al = shrink(z['rgb'].astype(F), h, w) * g[..., None], shrink(z['alpha'].astype(F), h, w) * g
            rgb = rgb * EVEN[name]                              # all three equally bright: the game decides how hot a flame is
            al = np.minimum(al, np.clip(rgb.max(-1) * 2.2, 0, 1)) * .88 + al * .12      # burnt gas in front of a flame is smoke, and smoke has its own pictures
            A[y:y + h, x:x + w] = np.sqrt(np.clip(rgb / 2.5, 0, 1))
            B[y:y + h, x:x + w] = np.stack([al * 0, al, al * 0], -1)
        elif name[:5] not in ('crown', 'strea') and name[:4] not in ('drop',) or name == 'streak':
            c, nx, ny, o = small(name)
            A[y:y + h, x:x + w] = np.sqrt(c)
            if name in ('ring', 'foam'):                        # they lie below flames, whose shape is in the colour: white here would be a line along the edge of the fire
                A[y:y + 10, x:x + w] *= np.clip(np.arange(10) / 5 - 1, 0, 1)[:, None, None]
            B[y:y + h, x:x + w] = np.stack([nx * .5 + .5, o * g, ny * .5 + .5], -1)
        else:
            print('missing', name)
    import fx_marks as M
    Cc, D = M.sheet()
    d = os.path.join(OUT, 'sub', 'core')
    os.makedirs(d, exist_ok=True)
    n = [img.save_jpg(os.path.join(d, 'fx_a.jpg'), A, qa, 0), img.save_jpg(os.path.join(d, 'fx_b.jpg'), B, qb, 0),
         img.save_jpg(os.path.join(d, 'fx_c.jpg'), Cc, qc, 0), img.save_jpg(os.path.join(d, 'fx_d.jpg'), D, qd, 0)]
    q = lambda v: ('%g' % v)
    with open(os.path.join(OUT, 'js', 'fx_atlas.js'), 'w') as f:
        f.write("'use strict';\n/** Written by tools/art/fx.py: where the pictures of fx_a/b.jpg (sprites, 16 x 16 cells) and fx_c/d.jpg (marks, 16 x 8 cells) lie: [x, y, w, h]. */\n")
        f.write('module.exports = {\n  sprites: {\n')
        f.write(',\n'.join('    %s: [%s]' % (k, ', '.join(q(v) for v in c)) for k, c in cells.items()))
        f.write('\n  },\n  marks: {\n')
        f.write(',\n'.join('    %s: [%s]' % (k, ', '.join(q(v) for v in c[:4])) for k, c in M.SHEET.items()))
        f.write('\n  }\n};\n')
    print('fx_a %d, fx_b %d, fx_c %d, fx_d %d: %d KB' % tuple([v // 1024 for v in n] + [sum(n) // 1024]))


# ------------------------------------------------------------------ judging

def aces(x):
    x = np.maximum(x, 0)
    return np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1)


def disp(x):
    return np.power(aces(x), 1 / 2.2)


def relight(im, sun, suncol, up, down, tint=(1, 1, 1), gain=1.0):
    """Six-way images -> display rgb (straight) and opacity, exactly as the sprite shader does it"""
    a = np.maximum(im['alpha'], 1e-3)[..., None]
    x, y, z = sun
    s = im['right' if x > 0 else 'left'] * x * x + im['top' if y > 0 else 'bottom'] * y * y + im['front' if z > 0 else 'back'] * z * z
    side = (im['right'] + im['left']) * .5
    u, d = im['top'] * .6 + side * .4, im['bottom'] * .6 + side * .4
    L = (s[..., None] * np.array(suncol) + u[..., None] * np.array(up) + d[..., None] * np.array(down)) * np.array(tint) * gain / a
    return disp(L), im['alpha']


def sheet(names, path):
    """Every puff under sun from the upper left, back light, and lantern light at night, on backgrounds of the courts"""
    cases = [((-.55, .65, .52), (1.1, 1.0, .85), (.42, .5, .62), (.18, .17, .16), (.24, .27, .3)),
             ((.3, .45, -.84), (1.1, .72, .42), (.38, .36, .4), (.3, .18, .12), (.36, .2, .13)),
             ((.8, .1, .55), (.5, .26, .1), (.03, .045, .09), (.05, .035, .03), (.02, .03, .06))]
    n = 256
    rows = []
    for c in cases:
        row = []
        for k in names:
            f = os.path.join(CACHE, 'soft_%s%s.npz' % (k, '_d' if DRAFT else ''))
            if not os.path.exists(f):
                continue
            im = {q: np.asarray(Image.fromarray(v.astype(F), 'F').resize((n, n), Image.BICUBIC)) for q, v in np.load(f).items()}
            sun = np.array(c[0]) / np.linalg.norm(c[0])
            rgb, a = relight(im, sun, c[1], c[2], c[3])
            bg = disp(np.array(c[4]))[None, None] * np.linspace(1.08, .9, n)[:, None, None]
            row.append(rgb * a[..., None] + bg * (1 - a[..., None]))
        rows.append(np.concatenate(row, 1))
    a = np.concatenate(rows, 0)
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(path, quality=90)


def main():
    cmd, args = sys.argv[1], sys.argv[2:]
    os.makedirs(CACHE, exist_ok=True)
    if cmd == 'soft':
        for k in args or list(SOFT) + ['fire0', 'fire1', 'fire2']:
            (fire if k[:4] == 'fire' else soft)(k)
    elif cmd == 'liquid':
        liquid(args)
    elif cmd == 'bits':
        bits()
    elif cmd == 'pack':
        pack(*[int(q) for q in args])
    elif cmd == 'look':
        os.makedirs(os.path.join(TMP, 'look'), exist_ok=True)
        if args[0] == 'soft':
            sheet(args[1:] or list(SOFT), os.path.join(TMP, 'look', 'soft.jpg'))


if __name__ == '__main__':
    main()
