"""What the surfaces are made of. Every function gets a bakery.Ctx (flat coordinates in metres, position, normal, attributes) and returns linear colour c,
roughness r and the slopes g of its fine relief."""
import functools
import math
import numpy as np
from . import paint
from .paint import BLACK, GOLD, INDIGO, IVORY, RED, SKIN, TAN, VIOLET, slope, ss
from .surf import TAU


@functools.lru_cache(None)
def T(name):
    return dict(maze=lambda: paint.hatch(.60, .047, .0080, .064, bend=(.045, .40), m=(4, 9), seed=5), fine=lambda: paint.crepe(.0064, long=1.6, patch=.035, seed=2, gain=1.2),
                linen=lambda: paint.crepe(.0078, angles=(55, 72, 90, 108, 125), long=2.0, seed=7, gain=1.4), twill=lambda: paint.crepe(.0074, angles=(40, 52, 64), long=3.0, seed=3, gain=1.3),
                grain=lambda: paint.crepe(.0064, angles=(76, 84, 90, 97, 105), long=1.5, patch=.060, seed=8, gain=1.1), weft=lambda: paint.crepe(.0070, angles=(-10, 5, 20, 35), long=2.2, seed=6, gain=1.2), crack=lambda: paint.crackle(.10, 24, 0), crack2=lambda: paint.crackle(.16, 14, 4, width=.05),
                scratch=lambda: paint.crepe(.0047, w=.16, angles=(0, 35, 70, 105, 140), long=2.0, patch=.014, seed=11, gain=1.5),
                hatch=lambda: paint.hatch(seed=3), tool=lambda: paint.hatch(.40, .026, .0080, .036, m=(2, 5), seed=9),
                n1=lambda: paint.noise(.60, 5, 1), n2=lambda: paint.noise(.16, 7, 2), n3=lambda: paint.noise(.07, 9, 3, 4), streak=lambda: paint.noise(.12, 12, 6, 4))[name]()


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def col(c, n):
    return np.broadcast_to(np.asarray(c, float), (n, 3)).copy()


def gild(c, k, h, C, R, g, amp=.0006, tone=GOLD, rough=.44):
    """Lay gold (0..1 picture k, k as function h(x, y) for its thickness) over colour C, roughness R, slopes g"""
    x, y = c.m.T
    q = T('n2').at(x * 1.3, y * 1.3)
    t = col(tone, len(x)) * (.62 + .76 * T('n3').at(x, y))[:, None]
    C = mix(C, t, k)
    R = R * (1 - k) + k * (rough + .22 * (1 - q))
    if h is not None:
        g = g + slope(h, c.m, .0008) * amp
    return C, R, g


def cloth(base=BLACK, top=None, worn=(.15, .122, .105), relief='maze', amp=.00090, rough=.84, wear=.30, art=None, hem=.0032, tone=GOLD, dirt=.15, scale=1.0, rot=0.0, contrast=.80, inner=None, extra=None,
          band=None, groove=.62, fold=.45):
    """Heavy woven cloth with an embossed pattern, gold embroidery (art: part or chart name -> Art) and a gilded edge"""
    top = np.asarray(base) * 2.0 if top is None else np.asarray(top)
    base = np.asarray(base, float)

    def f(c):
        x, y = c.m.T
        n = len(x)
        if rot:
            q = math.radians(rot)
            X, Y = x * math.cos(q) - y * math.sin(q), x * math.sin(q) + y * math.cos(q)
        else:
            X, Y = x, y
        X, Y = X / scale, Y / scale
        tl = T(relief)
        h = tl.at(X, Y)
        n1, n2, n3 = T('n1').at(x, y), T('n2').at(x, y), T('n3').at(x, y)
        fade = .62 + .38 * ss(.36, .60, n1 * .55 + n2 * .45)                             # the woven pattern is flatter in places
        h = .42 + (h - .42) * fade
        C = mix(col(base, n) * (groove + (1.17 - groove) * ss(.10, .50, h))[:, None], top, np.clip((h - .25) * contrast * 1.3 + (n1 - .5) * .26 + (n2 - .5) * .16, 0, 1.3))
        cv = c.get('cv')
        e = ss(.0004, .0024, cv) * ss(.38, .72, n2 * .6 + n3 * .4)
        C = mix(C, worn, np.clip(e * wear * (.25 + .95 * ss(.35, .8, h)), 0, 1))           # rubbed on the ridges of the pattern
        C = C * ((1 - .46 * ss(-.0002, -.0024, cv)) * (1 + fold * ss(.0002, .0026, cv)))[:, None]          # folds: faded on the crests, deep in the hollows
        R = rough + .10 * (n2 - .5) - .06 * h
        g = slope(lambda a, b: tl.at((a * math.cos(math.radians(rot)) - b * math.sin(math.radians(rot))) / scale, (a * math.sin(math.radians(rot)) + b * math.cos(math.radians(rot))) / scale), c.m) * amp * fade[:, None]
        g = g + slope(T('n3').at, c.m, .001) * .0003
        if band is not None:                                                            # a border of another colour along the edge
            wd, bc = band
            k = ss(wd + .001, wd - .001, c.get('hem', 1.0))
            C = mix(C, col(bc, n) * (.7 + .5 * h + .4 * (n2 - .5))[:, None], k)
        a = art(c) if callable(art) else art
        if a is not None:
            k = a.at(x, y) * (.62 + .38 * ss(.30, .50, n3 * .4 + n2 * .4 + h * .2 + .04))     # thread worn off in places, first between the ridges
            C, R, g = gild(c, k, a.at, C, R, g, tone=tone)
        if hem and 'hem' in c.a:
            d = c.get('hem', 1.0)
            k = ss(hem + .0009, hem - .0009, d + (n3 - .5) * .0034) * (.20 + .80 * ss(.34, .50, n2 * .5 + n3 * .5 + .04))
            fl = ss(hem + .020, hem, d) * ss(.62, .72, n3 * .62 + n1 * .22 + h * .16) * .75                                   # flakes of gold leaf that rubbed off the edge
            C, R, g = gild(c, np.maximum(k, fl), None, C, R, g, tone=tone)
        if dirt:
            dd = ss(.55, .05, c.P[:, 1]) * dirt * ss(.35, .75, n1 * .5 + n2 * .5)
            C = mix(C, (.16, .13, .10), dd * .5)
        if extra:
            C, R, g = extra(c, C, R, g)
        return dict(c=np.maximum(C, .004), r=np.clip(R, .2, 1), g=g)
    return f


def paper(base=IVORY, edge=GOLD, stain=(.50, .245, .085), relief=.00034, line=.0021, rough=.66, dark=(.445, .345, .260), wear=1.0, art=None):
    """Folded, lacquered hand-made paper: long fibres, soft dark folds, worn gilding on the sharp edges only (attribute gd), rust-brown stains beside some of them"""
    def f(c):
        x, y = c.m.T
        n = len(x)
        n1, n2, n3 = T('n1').at(x * 1.7, y * 1.7), T('n2').at(x, y), T('n3').at(x, y)
        w = T('weft').at(x * 1.15, y * 1.15)
        C = mix(col(base, n), dark, np.clip((n1 - .5) * .60 + (n2 - .5) * .50 + (.55 - w) * .26, 0, 1))
        C = C * (.92 + .16 * n3)[:, None]
        d = c.get('ed', 1.0)
        e = c.get('gd', d)
        C = C * (1 - .30 * ss(.0019, .0004, np.abs(d - .0004)) * ss(.0020, .0034, e))[:, None]                               # shadow in the crease
        C = mix(C, np.minimum(np.asarray(base) * 1.18, .86), ss(.0046, .0020, d) * ss(.0010, .0022, d) * .45)                # rubbed bright beside it
        s = np.maximum(ss(.024, .0, e) * ss(.53, .74, n2 * .60 + n1 * .40), ss(.60, .74, n1 * .55 + n2 * .45) * ss(.030, .0, d) * .8) * wear
        C = mix(C, stain, np.clip(s * .58, 0, 1))
        R = rough + .14 * (n2 - .5) - .06 * w
        g = slope(lambda a, b: T('weft').at(a * 1.15, b * 1.15), c.m) * relief + slope(T('n3').at, c.m, .001) * .0005
        k = ss(line + .0007, line - .0007, e + (n3 - .5) * .0024) * (.35 + .65 * ss(.34, .50, n2 * .6 + n3 * .4 + .03)) * min(1, line * 1e6)
        C, R, g = gild(c, k, None, C, R, g, tone=edge, rough=.42)
        if art is not None:
            a = art(c) if callable(art) else art
            if a is not None:
                C, R, g = gild(c, a.at(x, y), a.at, C, R, g, tone=edge)
        return dict(c=C, r=np.clip(R, .2, 1), g=g)
    return f


def lacquer(base=(.34, .0270, .0265), dark=(.195, .0135, .0145), light=(.46, .058, .050), art=None, rough=.58, tone=GOLD, streak=1.0):
    """Lacquered plates with brush streaks along the plate; art = gold drawing"""
    def f(c):
        x, y = c.m.T
        n = len(x)
        s = .55 * T('streak').at(x * 5.2, y * .20) + .45 * T('streak').at(x * 2.2 + .013, y * .12)               # fine brush lines along the plate
        n2, n3 = T('n2').at(x, y), T('n3').at(x, y)
        C = mix(col(dark, n), base, np.clip(.52 + 1.3 * (s - .34) + .28 * (n2 - .5), 0, 1))
        C = mix(C, light, np.clip(ss(.52, .80, s) * .50 + ss(.0002, .0016, c.get('cv')) * .6, 0, 1))
        R = rough + .16 * (n2 - .4) + .10 * (s - .5)
        g = slope(lambda a, b: T('streak').at(a * 5.2, b * .20), c.m) * .0004 * streak + slope(T('n3').at, c.m, .001) * .00012
        a = art(c) if callable(art) else art
        if a is not None:
            k = a.at(x, y) * (.74 + .26 * ss(.32, .52, n3 * .55 + n2 * .45 + .04))
            C, R, g = gild(c, k, a.at, C, R, g, amp=.0003, tone=tone, rough=.42)
        return dict(c=C, r=np.clip(R, .16, 1), g=g)
    return f


def leather(base=(.030, .027, .029), worn=(.15, .112, .082), rough=.60, amp=.0004, tile='scratch', art=None, hem=0, tone=GOLD, wear=.8, line=0.0, rim=.44):
    def f(c):
        x, y = c.m.T
        n = len(x)
        n1, n2, n3 = T('n1').at(x, y), T('n2').at(x, y), T('n3').at(x, y)
        t = T(tile).at(x, y)
        C = col(base, n) * (.65 + .55 * t + .6 * (n2 - .4))[:, None]
        cv = c.get('cv')
        C = mix(C, worn, np.clip((ss(.0002, .0014, cv) * ss(.40, .70, n2) + ss(.66, .85, n2 * .5 + n3 * .5) * .35 + ss(.55, .95, t) * ss(.44, .66, n2 * .6 + n1 * .4) * .38) * wear, 0, 1))
        C = C * (1 - .4 * ss(0, -.0016, cv))[:, None]
        R = rough + .24 * (n2 - .5) - .10 * t
        g = slope(T(tile).at, c.m) * amp + slope(T('n3').at, c.m, .001) * .0004
        d = c.get('ed', 1.0)
        if line:
            k = ss(line + .0008, line - .0008, d + (n3 - .5) * .002) * ss(.25, .42, n2)
            C, R, g = gild(c, k, None, C, R, g, tone=tone)
        if hem:
            k = ss(hem + .0010, hem - .0010, c.get('hem', 1.0) + (n3 - .5) * .003) * ss(.12, .30, n2 * .5 + n3 * .5)
            C, R, g = gild(c, k, None, C, R, g, tone=tone, rough=rim)
        a = art(c) if callable(art) else art
        if a is not None:
            C, R, g = gild(c, a.at(x, y) * (.45 + .55 * ss(.34, .52, n3 * .5 + n2 * .5)), a.at, C, R, g)
        return dict(c=np.maximum(C, .004), r=np.clip(R, .2, 1), g=g)
    return f


def metal(base=(.80, .485, .215), dark=(.27, .130, .050), rough=.40, amp=1.0, wear=1.0, tile=None):
    """Old gilded metal: smooth, with brown in the hollows, rubbed bright edges, few dents and fine scratches"""
    def f(c):
        x, y = c.m.T
        n = len(x)
        n1, n2, n3 = T('n1').at(x * 2, y * 2), T('n2').at(x, y), T('n3').at(x, y)
        cv = c.get('cv')
        C = mix(col(base, n), dark, np.clip(ss(.50, .78, n2 * .5 + n1 * .5 + .02) * .55 * wear + ss(-.0001, -.0012, cv) * .75, 0, 1))
        C = mix(C, (.95, .66, .36), np.clip(ss(.0002, .0010, cv) * .6, 0, 1))
        R = rough + .26 * (n2 - .45) + .12 * (n3 - .5)
        g = slope(T('n2').at, c.m, .0015) * .0011 * amp + slope(T('n3').at, c.m, .001) * .00035 * amp + slope(T('scratch').at, c.m) * .00010 * amp
        if tile:
            g = g + slope(T(tile).at, c.m) * .0005
        return dict(c=C, r=np.clip(R, .18, .9), g=g)
    return f


def braid(base=RED, turns=42, amp=.0042):
    """Flat plaited rope (ring with attribute uv): strands with fine threads, dark where they dive under each other"""
    from .ibis import plait

    def f(c):
        u, v = c.a['uv'].T if np.ndim(c.a.get('uv')) == 2 else (c.m[:, 0], c.m[:, 1])
        x, y = c.m.T
        h, p = plait(u * turns, v)
        n2, n3 = T('n2').at(x, y), T('n3').at(x * 2, y * 2)
        th = .5 + .5 * np.sin(p * 9 + (u * turns) * 5)                                   # threads along the strand
        C = col(base, len(x)) * (.22 + .85 * h ** .8)[:, None] * (.74 + .30 * n2 + .22 * th)[:, None]
        C = mix(C, np.minimum(np.asarray(base) * 1.5 + .03, 1), ss(.7, 1, h) * ss(.45, .8, n3) * .5)
        return dict(c=C, r=np.full(len(x), .70) + .12 * (n2 - .5), g=slope(T('scratch').at, c.m) * .0004)
    return f


def cord(base=RED, r=.006, pitch=.013, kind='braid', dark=.35, amp=None, tone=None):
    """Plaited or twisted cord; flat x runs round it (2 pi r)"""
    amp = r * .34 if amp is None else amp

    def h(x, y):
        a = x / (TAU * r)
        if kind == 'twist':
            q = (y / pitch + a) % 1 * 2 - 1
            return np.sqrt(np.clip(1 - q * q, 0, 1))
        s = 2 if kind == 'braid' else 3
        p, q = (y / pitch + a * s) % 1 * 2 - 1, (y / pitch - a * s) % 1 * 2 - 1
        up = ((np.floor(y / pitch + a * s) + np.floor(y / pitch - a * s)) % 2) == 0
        A, B = np.sqrt(np.clip(1 - p * p, 0, 1)), np.sqrt(np.clip(1 - q * q, 0, 1))
        return np.where(up, np.maximum(A, B * .55), np.maximum(B, A * .55))

    def f(c):
        x, y = c.m.T
        n = len(x)
        k = h(x, y)
        n2, n3 = T('n2').at(x, y), T('n3').at(x * 2, y * 2)
        C = col(base, n) * (dark + (1 - dark) * k ** 1.2)[:, None] * (.75 + .5 * n2)[:, None]
        C = mix(C, np.minimum(np.asarray(base) * 1.6 + .03, 1), ss(.75, 1, k) * ss(.45, .8, n3) * .5)
        if tone is not None:
            C = mix(C, tone, ss(.6, .8, n3) * .6)
        return dict(c=C, r=np.full(n, .66) + .15 * (n2 - .5), g=slope(h, c.m, .0005) * amp)
    return f


def fringe(base=RED, n_=44):
    """Threads of a tassel: flat y runs down"""
    def f(c):
        x, y = c.m.T
        n = len(x)
        t = T('streak').at(x * 5.0, y * .16)
        t2 = T('n3').at(x * 3, y * .4)
        k = np.clip(ss(.25, .72, t * .65 + t2 * .35), 0, 1)
        C = col(base, n) * (.28 + .95 * k)[:, None]
        g = slope(lambda a, b: T('streak').at(a * 5.0, b * .16), c.m, .0005) * .0030
        return dict(c=C, r=np.full(n, .62), g=g)
    return f


def hair(base=(.013, .0105, .010), top=(.060, .046, .040)):
    def f(c):
        x, y = c.m.T
        n = len(x)
        t = T('streak').at(x * 3.2, y * .14)
        t2 = T('streak').at(x * 7, y * .3 + .05)
        k = np.clip(t * .6 + t2 * .4, 0, 1)
        C = mix(col(base, n), top, ss(.42, .80, k) * .8)
        g = slope(lambda a, b: T('streak').at(a * 3.2, b * .14) * .7 + T('streak').at(a * 7, b * .3 + .05) * .3, c.m, .0006) * .0042
        return dict(c=C, r=np.clip(.46 + .25 * (1 - k), .3, .9), g=g)
    return f


def skin(base=SKIN, red=(.52, .20, .13)):
    def f(c):
        x, y = c.P[:, 0] * 1.0 + c.P[:, 2], c.P[:, 1]
        n = len(x)
        n1, n2 = T('n1').at(x * 2, y * 2), T('n2').at(x, y)
        C = mix(col(base, n), red, np.clip((n1 - .35) * .7 + ss(0, -.0012, c.get('cv')) * .5 + c.get('tip') * .55, 0, 1))
        C = C * (.86 + .28 * n2)[:, None]
        return dict(c=C, r=.62 + .12 * (n2 - .5), g=slope(T('n3').at, c.m, .001) * .0004)
    return f


def plain(base, rough=.6):
    return lambda c: dict(c=col(base, len(c.P)), r=np.full(len(c.P), rough), g=None)
