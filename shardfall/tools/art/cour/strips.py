"""Pictures of the free tails: Ibis's scarf and Hart's ribbon. The game simulates the strips; one picture covers one whole tail, top = neck, bottom = free end."""
import math
import os
import numpy as np
from . import mats as M
from .bakery import Ctx, picture_set, unit
from .paint import Art, SCARFRED, VIOLET, ss

SIZE = {'ibis': (.24, 1.20), 'hart': (.17, 1.15)}                                       # width, length in metres


def drawing(who):
    w, h = SIZE[who]
    a = Art(-.01, -.01, w + .01, h + .01, px=.0006)
    if who == 'ibis':
        a.waves(-.02, w + .02, h - .115, h + .02, .088, 5, .0048, 7, .60)
        for x, y, r in ((.050, h - .195, .062), (.190, h - .178, .070)):                 # single crests above the field
            a.fans(x, y, r, 4, .0046, 188, 352, seed=int(x * 1000))
        a.fans(.118, h - .262, .048, 3, .0042, 192, 348, seed=77)
    else:
        a.plum(w * .97, h - .055, -1.95, .240, seed=5, w=.0056, leaf=.040)
        a.plum(w * .03, h - .335, -1.25, .100, seed=12, w=.0040, leaf=.030, depth=1)
    e = .0030 if who == 'ibis' else .0028                                                # gilded edge on three sides
    for p, q in (((0, -.01), (0, h)), ((w, -.01), (w, h)), ((0, h), (w, h))):
        a.stroke([p, q], e * 2, e * 2, e * 2, smooth=False)
    return a.done()


def pulled(c, C, R, g):
    """Threads and soft pleats that run along the ribbon"""
    f, k = lambda x, y: M.T('streak').at(x * 2.6, y * .10), lambda x, y: M.T('streak').at(x * .9 + .31, y * .035)
    x, y = c.m.T
    return C * (.80 + .24 * f(x, y) + .22 * k(x, y))[:, None], R - .08 * (f(x, y) - .5), g + M.slope(f, c.m) * .00022 + M.slope(k, c.m, .0015) * .0016


GATHERS = ((.07, .020, .0042, .3), (.17, .013, -.0030, 1.9), (.27, .024, .0050, 4.0), (.39, .014, -.0034, .8), (.48, .022, .0044, 2.7), (.60, .013, -.0030, 5.2), (.70, .026, .0052, 3.3), (.82, .014, -.0034, 1.2), (.92, .021, .0040, 4.6))


def gathers(x, y):
    """Height (m) of the long soft folds of the scarf: close together where it leaves the wound neck, wide and flat towards the free end"""
    w, h = SIZE['ibis']
    t = np.clip(y / h, 0, 1)
    o = 0 * x
    for x0, r, a, p in GATHERS:
        c = w * (.5 + (x0 - .5) * (.86 + .14 * t)) + .0075 * np.sin(2.6 * t * math.pi + p) * (.3 + t)
        o = o + a * (1.0 - .72 * t ** .8) * (.75 + .25 * np.sin(5 * t + 2 * p)) * np.exp(-((x - c) / (r * (.72 + .55 * t))) ** 2)
    return o


def gathered(c, C, R, g):
    x, y = c.m.T
    q = gathers(x, y)
    return C * np.clip(.90 + 46 * q, .62, 1.16)[:, None], R, g + M.slope(gathers, c.m, .0015)


def strip(who, nx=256, ny=512, ss_=3):
    """dict(albedo, normal, rough) of one tail"""
    w, h = SIZE[who]
    A = drawing(who)
    x, y = np.meshgrid((np.arange(nx * ss_) + .5) / (nx * ss_) * w, (np.arange(ny * ss_) + .5) / (ny * ss_) * h)
    m = np.stack([x.ravel(), y.ravel()], 1)
    n = len(m)
    P = np.stack([m[:, 0], np.full(n, 9.0), m[:, 1]], 1)
    c = Ctx(m=m, P=P, N=np.zeros((n, 3)), a={}, px=w / nx, ao=np.ones(n), part='strip', chart=0)
    if who == 'ibis':
        f = M.cloth(np.array(SCARFRED[0]) * .86, top=np.array(SCARFRED[1]) * .86, worn=SCARFRED[2], relief='fine', amp=.0007, scale=.95, rough=.84, hem=0, wear=0, dirt=0, contrast=.30, groove=.84, art=A, extra=gathered)
    else:
        f = M.cloth(np.array(VIOLET) * (.80, .95, .72), top=(.165, .062, .222), worn=(.26, .13, .33), relief='fine', amp=.00028, scale=.95, rough=.70, hem=0, wear=0, dirt=0, contrast=.14, groove=.92, art=A, extra=pulled)
    r = f(c)
    N = unit(np.stack([-r['g'][:, 0], r['g'][:, 1], np.ones(n)], 1))
    q = lambda a: a.reshape(ny, ss_, nx, ss_, -1).mean((1, 3)).astype(np.float32)
    return dict(albedo=q(r['c']), normal=unit(q(N)), rough=q(r['r'][:, None])[..., 0])


def save(who, out, ka=19, kn=18):
    t = strip(who)
    n = picture_set(os.path.join(out, 'sub/core/scarf_' + who), t['albedo'], t['normal'], t['rough'], ka, kn)
    return n, t


def ribbon(path, tilt, width, n=72, c=13, face=(0, 0, -1.0), fold=.050):
    """Strip mesh along a path for look pictures: path (k, 3); the cloth faces the direction `face`, turned about the path by tilt (deg, per point); soft folds run
    along it. Returns (V, F, uv with v up, normals)"""
    from .surf import gridfaces, spline
    P = spline(path, n)
    q = lambda x: np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(x)), x)
    T = unit(np.gradient(P, axis=0))
    N = np.broadcast_to(np.asarray(face, float), P.shape)
    N = unit(N - T * (N * T).sum(1, keepdims=True))
    S = np.cross(T, N)
    a = np.radians(q(tilt))[:, None]
    S, N = S * np.cos(a) + N * np.sin(a), N * np.cos(a) - S * np.sin(a)
    w = q(width)
    u = np.linspace(-.5, .5, c)
    s = np.linspace(0, 1, n)
    z = np.sin(u[None] * 9.5 + 5.0 * s[:, None] + 1.0) * (1.0 - .55 * s[:, None]) + .45 * np.sin(u[None] * 17 - 7.0 * s[:, None]) * (1 - .6 * s[:, None])
    V = P[:, None] + S[:, None] * (u[None, :, None] * w[:, None, None]) + N[:, None] * (z * (fold * w)[:, None])[..., None]
    uv = np.stack([np.tile(u + .5, n), 1 - np.repeat(s, c)], 1)
    return V.reshape(-1, 3), gridfaces(c, n), uv, np.repeat(N, c, 0)
