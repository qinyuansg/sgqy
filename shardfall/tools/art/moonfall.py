"""Court "hollow": Moonfall Orchard. Builds the whole scene, looks at it, bakes and exports it.

    python -I moonfall.py sky [samples]             panorama (needed once before looking and baking)
    python -I moonfall.py build                     textures and geometry, kept in the work folder (FF_WORK)
    python -I moonfall.py again [view ...]          small path traced pictures of the kept scene from player viewpoints
    python -I moonfall.py again check               visible surfaces against the collision blueprint
    python -I moonfall.py again draft               quick light bake and export to minigame/sub/hollow
    python -I moonfall.py again final [spp=N]       light bake and export for the game
    python -I moonfall.py again export              export with the light of the last final bake, after changes of colour only
"""
import math, os, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from ff import rend, mat, geo, img, ph, bake, pano, cards, check
import ff_moon_geo as mg
import ff_moon_tex as mt
import ff_moon_trees as tr
import ff_moon_plants as pl
import ff_moon_sky as sk
import ff_moon_pack as pk

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(os.path.dirname(HERE))
WORK = os.environ.get('FF_WORK', os.path.join(tempfile.gettempdir(), 'moonfall')) + '/'
os.makedirs(WORK + 'tmp', exist_ok=True)
os.environ['FF_TMP'] = WORK + 'tmp'
mat.OUT = os.path.join(GAME, 'minigame')
B = 'sub/hollow/'
RECT = [-14, -16, 14, 16]
BP = bake.blueprint('hollow')

EXP = 2.9
AZ, EL = -15.0, 31.0                                     # moonlight: degrees from -Z (negative = left), degrees above the horizon
DISC = 20.5                                              # the visible moon stands lower, above the gate and the spires
_a, _e = math.radians(AZ), math.radians(EL)
MOON = (math.sin(_a) * math.cos(_e), math.sin(_e), -math.cos(_a) * math.cos(_e))
MOONCOL = (0.43, 0.535, 0.745)
LAMP = np.array([3.30, 1.62, 0.60])                       # one hanging lantern: white wall at 1 m
VIOLET = np.array([1.35, .70, 2.55])                      # the two lanterns with violet paper, one in each half
_w = mt.PAPER * 4 / EXP                                   # the game shows a quarter of the tint times the picture
GLOW = np.maximum(_w, _w * [.466, .61, 8.4]) * 1.1        # one material for all lantern paper: its vertices choose between
WARM, COOL = _w / GLOW, _w * [.466, .61, 8.4] / GLOW      # these two colours
FILL = 4.6                                               # the sky fills the shadows more than it looks (film moonlight)

O = []                                                   # everything that goes into the game
T0 = time.time()


def lerp(a, b, t):
    """colours a -> b, t one value per point"""
    t = np.asarray(t, float)[..., None]
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


def log(*a):
    print('[moon %5.1f]' % (time.time() - T0), *a, flush=True)


def add(o, **tags):
    if tags:
        geo.tag(o, **tags)
    O.append(o)
    return o


M = {}


def split(P, name, m, key, **k):
    """Pieces -> objects with one light map chart per direction, all added to the court"""
    for o in mg.facets(P, name, M[m], key, **k):
        add(o)


def on_floor(x, z):
    """chart of the ground below a point: things that look up share its texels"""
    return 'floorS' if z > 0 else 'floorN'


def by_wall(c, n):
    """everything on the garden wall belongs to one of its two faces"""
    return '+z' if c[2] > ZC else '-z'


def materials():
    top = lambda s, k=1.0: (B + 'moss', s, k)
    mac = (B + 'macro.jpg', RECT)
    m = lambda name, *a, **k: M.__setitem__(name, mat.make(name, *a, **k))
    m('slab', B + 'slab', tint=(1.04, 1.02, 1.06), rough=(.9, .34), top=top(1.7), wet=1, macro=mac)
    m('soil', B + 'moss', tint=(1.50, 1.18, 1.10), wet=1, macro=mac)
    m('gravel', B + 'gravel', top=top(1.5), wet=.6, macro=mac)
    m('pebbles', B + 'pebbles', tint=(1.5, 1.5, 1.45))
    m('rock', B + 'rock', tint=(1.25, 1.25, 1.3), top=top(2.1))
    m('wall', B + 'wall', tint=(1.2, 1.2, 1.25), top=top(1.9))
    m('plaster', B + 'plaster', tint=(.62, .59, .60))
    m('tile', B + 'slab', tint=(1.10, 1.15, 1.32), rough=(.9, .05), top=top(1.7))
    m('bark', B + 'bark', tint=(1.02, .97, .98), top=top(1.1, .9))
    m('wood', B + 'wood')
    m('earth', B + 'moss', tint=(.80, .78, .72))
    m('green', B + 'green', sh='leaf', two=1, trans=.25, wind=.05)
    m('culm', B + 'culm')
    m('banner', B + 'banner', sh='cloth', two=1, trans=.2, wind=.12)
    m('falls', B + 'falls', sh='leaf', two=1, trans=.5, rough=(1, 0))
    m('pane', B + 'pane', tint=np.full(3, 4 / EXP), sh='glow')
    m('plum', B + 'plum', tint=(1.42, 1.42, 1.42), sh='leaf', two=1, trans=.55, wind=.07, rough=(1, 0))
    m('carve', B + 'carve', tint=(1.25, 1.22, 1.25), top=top(1.8))
    m('gilt', B + 'gilt', metal=.45)
    m('trim', None, rough=(0, .48), two=1)               # frame, knots, cord and tassels of the lanterns, coloured per vertex
    m('paper', B + 'paper', tint=GLOW, sh='glow', two=1)  # also the painted frames of the swinging lanterns: one draw call each
    m('water', None, tint=(.012, .022, .030), rough=(0, .05), sh='water')


# ------------------------------------------------------------------ the ground plan

def seg_dist(x, z, pts):
    d = np.full(np.shape(x), 99.0)
    for (ax, az), (bx, bz) in zip(pts[:-1], pts[1:]):
        dx, dz = bx - ax, bz - az
        t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - t * dx, z - az - t * dz))
    return d


PATHS = [([(0, 17), (0, 9.5), (0, 2)], 2.35), ([(0, 7.6), (0, 2.4)], 2.9), ([(-11.2, 3.1), (11.2, 3.1)], 1.05),
         ([(-1.5, 13.6), (-5.0, 10.7), (-7.9, 8.2), (-8.3, 5.4), (-6.2, 2.4)], 1.3), ([(1.6, 13.4), (5.2, 10.9), (7.8, 8.1), (8.2, 5.6), (6.1, 2.4)], 1.3),
         ([(-7.6, 8.4), (-8.0, 12.6), (-4.0, 14.6), (0, 14.4)], 1.0), ([(7.7, 8.2), (8.2, 12.8), (4.2, 14.7), (0, 14.4)], 1.0),
         ([(-8.2, 12.4), (-13.3, 13.0), (-13.4, 7.2), (-9.2, 4.6)], .85), ([(8.2, 12.5), (13.2, 12.8), (13.3, 7.4), (9.3, 4.4)], .85),
         ([(0, -2), (0, -17)], 2.3), ([(0, -3.6), (0, -7.4)], 3.0), ([(-11.0, -3.0), (11.0, -3.0)], 1.0),
         ([(-1.2, -11.8), (-8.3, -11.4), (-12.3, -10.2), (-12.5, -7.2), (-8.6, -5.6), (-6.1, -2.4)], 1.25),
         ([(1.2, -11.6), (8.2, -11.5), (12.3, -10.1), (12.5, -7.4), (8.4, -5.5), (6.1, -2.4)], 1.25),
         ([(-8.4, -11.6), (-9.6, -15.0), (0, -15.2), (9.6, -14.9), (8.4, -11.6)], .95)]
POOLS = [(-11.5, 6.35, 1.75, 1.95, .3), (11.35, 6.5, 1.8, 1.9, -.25), (-4.65, -6.35, 1.75, 1.75, .15), (4.75, -6.3, 1.7, 1.8, -.2)]    # raked gravel: x, z, rx, rz, turn


def paved(x, z):
    """> 0 inside paths, metres to the edge"""
    s = np.full(np.shape(x), -99.0)
    for p, w in PATHS:
        s = np.maximum(s, w - seg_dist(x, z, p))
    return s + mg.noise2(x, z, 1.5, 3) * 0.42


def pool(x, z, i):
    """elliptic radius of gravel pool i, 1 on its edge"""
    cx, cz, rx, rz, a = POOLS[i]
    c, s = math.cos(a), math.sin(a)
    u, v = (x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c
    t = np.arctan2(v / rz, u / rx)
    r = np.hypot(u / rx, v / rz)
    return r / (1 + 0.10 * np.sin(2 * t + i) + 0.07 * np.sin(3 * t + 2 * i))


def in_pool(x, z):
    return np.minimum.reduce([pool(x, z, i) for i in range(len(POOLS))])


BEDS = [s for s in BP['solids'] if s['role'] == 'planter']
STONES = ('bed4', 'bed9', 'bed2', 'bed7')                # beds made of boulders instead of masonry


def under_solid(p, grow=-0.10):
    """whole outline below a planting bed, the lantern rock, the stele or a wall"""
    x, z = p[:, 0], -p[:, 1]
    for s in BP['solids']:
        if s['role'] in ('planter', 'rock', 'stele', 'wall', 'gate') and s['min'][1] <= 0.01:
            a, b = s['min'], s['max']
            if (x > a[0] - grow).all() and (x < b[0] + grow).all() and (z > a[2] - grow).all() and (z < b[2] + grow).all():
                return True
    return False


def floor():
    rng = np.random.default_rng(41)
    stones = []                                          # (outline, height, tilt, joint, mossiness) for the masks
    P = {'S': mg.Pieces(), 'N': mg.Pieces()}
    raw = []

    def target(x, y):
        s = float(paved(np.array(x), np.array(-y)))
        k = 1.38 + 0.70 * float(mg.noise2(x, y, 3.4, 8, 2))
        return k * (1.0 if s > 0.5 else .66 if s > 0 else .40)
    for z0, z1 in ((2.52, 16.8), (-16.8, -2.52)):
        raw += mg.paving(-14.9, -z1, 14.9, -z0, target, rng)
    for p in raw:
        p = mg.tidy(p, .15)
        if len(p) < 3:
            continue
        c = mg.centroid(p)
        x, z = c[0], -c[1]
        s = float(paved(np.array(x), np.array(z)))
        q = float(in_pool(np.array(x), np.array(z)))
        if q < 1.13 or under_solid(p):
            continue
        a = mg.area(p)
        if s > 0.1:
            j = rng.uniform(.006, .014) + 0.018 * max(0, 0.7 - s)
        elif s > -0.55:
            if rng.random() < .25:
                continue
            j = rng.uniform(.035, .08)
        else:
            if rng.random() < .80 or a < .20:
                continue
            j = rng.uniform(.08, .14)
        r = mg.shrink(p, j * rng.uniform(.7, 1.3, len(p)))
        if r is None or mg.area(r) < .035:
            continue
        loose = s < 0.1
        r = mg.roughen(mg.tidy(r, .06), rng, (-.09, .055) if not loose else (-.02, .10), .012 if not loose else .02, 1.0)
        if len(r) < 4 or mg.area(r) < .03:
            continue
        h = float(np.clip(rng.normal(0, .0048), -.012, .012)) + (0.012 if loose else 0)
        tl = rng.normal(0, .0045, 2)
        green = float(np.clip(mg.noise2(x, z, 2.6, 5, 3) * .8 + .32 - s * .22, 0, 1))
        k = float(np.exp(rng.normal(0, .17)))
        hue = rng.normal(0, .05)
        tint = np.array([k * (1 + hue), k, k * (1 - hue * .8)])
        mg.slab(P['S' if z > 0 else 'N'], mg.fewer(r, .012), h, float(rng.uniform(.012, .022)), .045, mt.METRES['slab'], rng, tint, .15 + green * .75, green * .22, tl)
        stones.append((r, h, tl, green, s))
    for k, n in (('S', 'pavingS'), ('N', 'pavingN')):
        add(P[k].obj(n, M['slab'], lm='top', lmg='floor' + k, fl=6))
    log('paving', len(stones), 'stones', sum(geo.tris(o) for o in O))
    return stones


def ground_mesh(name, xs, zs, height, m, material, off=(0, 0), tint=None, **tags):
    X, Z = np.meshgrid(xs, zs)
    Y = height(X, Z)
    v = np.stack([X, Y, Z], -1).reshape(-1, 3)
    n = len(xs)
    i = np.arange(len(v)).reshape(len(zs), n)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    uv = np.stack([X.ravel() / m + off[0], -Z.ravel() / m + off[1]], 1)[f.ravel()]
    o = geo.mesh(name, v, f.tolist(), material, uv=uv, smooth=180, **tags)
    if tint:
        geo.settint(o, tint)
    return o


def ground():
    """Moss and earth between the stones, raked gravel pools"""
    def h(x, z):
        s = paved(x, z)
        y = -0.030 + img.smooth(.1, -.7, s) * (0.024 + 0.022 * mg.noise2(x, z, .9, 21))
        e = np.maximum(np.abs(x) - 14.2, np.abs(z) - 16.2)
        return np.where(in_pool(x, z) < 1.12, -0.045, y) - np.clip(e, 0, 9) * .02
    for k, (z0, z1) in (('S', (2.3, 16.8)), ('N', (-16.8, -2.3))):
        o = ground_mesh('earth' + k, np.linspace(-14.9, 14.9, 31), np.linspace(z0, z1, 16), h, mt.METRES['moss'], M['soil'], lm='top', lmg='floor' + k, fl=6)
        geo.settint(o, lambda p, n: np.concatenate([np.clip(1 + mg.noise2(p[:, 0], p[:, 2], 1.3, 31) * .35, .5, 1.6)[:, None] * [1, 1, 1] *
                                                    lerp(np.ones(3), (.62, .55, .5), img.smooth(-.2, .3, paved(p[:, 0], p[:, 2]))), np.zeros((len(p), 1))], 1))
        add(o)
    rng = np.random.default_rng(43)
    for i, (cx, cz, rx, rz, a) in enumerate(POOLS):
        nr, na = 5, 40
        V, F, U = [], [], []
        c, s = math.cos(a), math.sin(a)
        for j in range(nr + 1):
            for k in range(na + 1):
                t = k / na * 2 * math.pi
                r = (0.02 + 0.98 * j / nr) * (1 + 0.10 * math.sin(2 * t + i) + 0.07 * math.sin(3 * t + 2 * i)) * 1.06
                u, v = math.cos(t) * r * rx, math.sin(t) * r * rz
                V.append((cx + u * c - v * s, -0.012 - 0.018 * (j == nr) + 0.006 * math.sin(k * 1.7 + j), cz + u * s + v * c))
                U.append((k / na * 6, j / nr * (rx + rz) / 2 / mt.METRES['gravel']))
        w = na + 1
        for j in range(nr):
            for k in range(na):
                F.append([j * w + k, j * w + k + 1, (j + 1) * w + k + 1, (j + 1) * w + k])
        o = geo.mesh('raked%d' % i, V, F, M['gravel'], uv=[U[q] for f in F for q in f], smooth=180, lm='top', lmg='floor' + ('S' if cz > 0 else 'N'), fl=6)
        geo.settint(o, (.95, .97, 1.0, 0))
        geo.cover(o, lambda p, n, i=i: img.smooth(.86, 1.06, pool(p[:, 0], p[:, 2], i)) * .8)
        add(o)
        P = mg.Pieces()                                  # kerb of half buried cobbles
        k = 0
        n = int(2 * math.pi * (rx + rz) / 2 / .40)
        for k in range(n):
            t = (k + rng.uniform(-.25, .25)) / n * 2 * math.pi
            r = (1 + 0.10 * math.sin(2 * t + i) + 0.07 * math.sin(3 * t + 2 * i)) * 1.055 + rng.normal(0, .012)
            u, v = math.cos(t) * r * rx, math.sin(t) * r * rz
            x, z = cx + u * c - v * s, cz + u * s + v * c
            if under_solid(np.array([[x, -z]]), .1):
                continue
            d = math.atan2(math.cos(t) * rz, -math.sin(t) * rx) + a
            l, b = rng.uniform(.14, .215), rng.uniform(.07, .11)
            q = np.linspace(0, 2 * math.pi, 7)[:-1] + rng.uniform(-.2, .2, 6)
            e = np.stack([np.cos(q) * l, np.sin(q) * b], 1)
            e = np.stack([e[:, 0] * math.cos(d) - e[:, 1] * math.sin(d) + x, -(e[:, 0] * math.sin(d) + e[:, 1] * math.cos(d) + z)], 1)
            if mg.area(e) < 0:
                e = e[::-1]
            g = float(np.exp(rng.normal(0, .2)))
            mg.slab(P, e, rng.uniform(.008, .034), .036, .07, 1.7, rng, (g, g, g * 1.02), .5, .15, rng.normal(0, .05, 2))
        add(P.obj('kerb%d' % i, M['slab'], lm='top', lmg='floor' + ('S' if cz > 0 else 'N'), fl=6))


def stream(stones):
    rng = np.random.default_rng(47)

    def h(x, z):
        e = np.abs(z)
        return -0.425 + 0.05 * mg.noise2(x, z, .8, 51) + img.smooth(1.55, 2.0, e) * .16
    bed = ground_mesh('bed', np.linspace(-15, 15, 43), np.linspace(-2.25, 2.25, 10), h, mt.METRES['pebbles'], M['pebbles'], (.3, .1), lm='top', lmg='bed', lms=.7, fl=0)
    geo.settint(bed, lambda p, n: np.concatenate([np.clip(1 + mg.noise2(p[:, 0], p[:, 2], 1.1, 52) * .5, .4, 1.6)[:, None] * [.95, 1, .92], np.zeros((len(p), 1))], 1))
    add(bed)
    P = mg.Pieces()
    for side in (1, -1):                                 # bank: long stones whose faces drop into the water
        x = -15.0
        while x < 15.0:
            l = rng.uniform(.45, 1.25)
            z0 = 2.0 + rng.uniform(-.06, .03)
            z1 = 2.53
            q = np.array([(x + .012, z0 + rng.uniform(-.03, .03)), (x + l * .35, z0 + rng.uniform(-.05, .03)), (x + l * .7, z0 + rng.uniform(-.05, .03)), (x + l - .012, z0 + rng.uniform(-.02, .03)), (x + l - .012, z1), (x + .012, z1)])
            q = np.stack([q[:, 0], -q[:, 1] * side], 1)
            if mg.area(q) < 0:
                q = q[::-1]
            g = float(np.exp(rng.normal(0, .18)))
            y = rng.uniform(-.010, .022)
            br = any(abs(x + l / 2 - c) < 1.5 for c in (-6, 0, 6))
            mg.slab(P, q, min(y, .004) if br else y, rng.uniform(.03, .055), .47, 1.7, rng, (g, g, g * 1.03), rng.uniform(.5, 1), rng.uniform(.1, .5), (rng.normal(0, .008), rng.normal(0, .015)), drop=rng.uniform(.03, .06))
            stones.append((q, y, (0, 0), .6, .5))
            x += l
    add(P.obj('banks', M['slab'], lm='top', lmg='bed', lms=.7, fl=6))
    w = ground_mesh('stream', np.linspace(-15, 15, 25), np.linspace(-2.08, 2.08, 5), lambda x, z: np.full(x.shape, -0.075), 1.0, M['water'], lm='none', fl=4)
    add(w)
    return w


def bridges(stones):
    P, Q, K = mg.Pieces(), mg.Pieces(), mg.Pieces()
    rng = np.random.default_rng(53)
    top = lambda z: 0.2335 - 0.0585 * z * z

    def stone(x0, x1, z0, z1, lift, k, bev=.018, depth=.10):
        q = np.array([(x0, z0), (x0, z1), (x1, z1), (x1, z0)], float)
        q = np.stack([q[:, 0], -q[:, 1]], 1)
        if mg.area(q) < 0:
            q = q[::-1]
        r = mg.roughen(mg.shrink(q, .007), rng, (.012, .045), .006, .55)
        zc = (z0 + z1) / 2
        g = float(np.exp(rng.normal(0, .15))) * k
        mg.slab(P, r, top(zc) + lift + rng.normal(0, .003), bev, depth, 1.7, rng, (g, g, g * 1.02), rng.uniform(.25, .9), rng.uniform(0, .22), (rng.normal(0, .003), 0.117 * zc))
        stones.append((r, .002, (0, 0), .3, 1.2))
    for cx in (-6.0, 0.0, 6.0):
        z = -2.06
        c = 0
        while z < 2.05:
            d = min(rng.uniform(.40, .62), 2.06 - z)
            if 2.06 - (z + d) < .25:
                d = 2.06 - z
            cuts = [-1.165, rng.uniform(-.35, .35), 1.165] if c % 2 else [-1.165, rng.uniform(-.75, -.3), rng.uniform(.3, .75), 1.165]
            for a, b in zip(cuts[:-1], cuts[1:]):
                stone(cx + a, cx + b, z, z + d, 0, 1)
            z += d
            c += 1
        for s in (-1, 1):                                # raised edge stones
            z = -2.12
            while z < 2.1:
                d = min(rng.uniform(.55, .95), 2.12 - z)
                if 2.12 - (z + d) < .3:
                    d = 2.12 - z
                a, b = sorted((cx + s * 1.165, cx + s * rng.uniform(1.415, 1.44)))
                stone(a, b, z, z + d, .025, .95, .03, .16)
                z += d
            # voussoirs of the flat arch
            n = 11
            R = (1.78 ** 2 + .30 ** 2) / (2 * .30)
            cy = .082 - R
            am = math.asin(1.78 / R)
            x = cx + s * 1.402
            for i in range(n):
                a0, a1 = -am + (i + .03) / n * 2 * am, -am + (i + .97) / n * 2 * am
                pr = []
                for a_, hi in ((a0, 0), (a1, 0), (a1, 1), (a0, 1)):
                    zz, yy = R * math.sin(a_), cy + R * math.cos(a_)
                    if hi:
                        zz *= 1.03
                        yy = top(zz) - .055
                    pr.append((zz, yy))
                pr = np.array(pr)
                pc = pr.mean(0)
                pi_ = pc + (pr - pc) * (1 - .035 / np.maximum(np.linalg.norm(pr - pc, axis=1, keepdims=True), .05))
                o1 = rng.uniform(.0, .02)
                v = np.concatenate([np.stack([np.full(4, x + s * o1), pi_[:, 1], pi_[:, 0]], 1), np.stack([np.full(4, x - s * .022), pr[:, 1], pr[:, 0]], 1)])
                nn = np.concatenate([np.tile([s, 0, 0], (4, 1)), np.stack([np.full(4, s * .8), (pr - pc)[:, 1] * 3, (pr - pc)[:, 0] * 3], 1)])
                f = [[0, 1, 2, 3]] + [[4 + k, 4 + (k + 1) % 4, (k + 1) % 4, k] for k in range(4)]
                if np.cross(v[1] - v[0], v[2] - v[0])[0] * s < 0:
                    f = [q[::-1] for q in f]
                g = float(np.exp(rng.normal(0, .16)))
                wet = np.clip((v[:, 1] + .10) / .14, .45, 1)
                t = np.concatenate([(g * wet)[:, None] * [1, 1, 1], np.clip(rng.uniform(.2, .7) - wet[:, None] * .25, 0, 1)], 1)
                Q.add(v, f, nn, np.stack([v[:, 2], v[:, 1]], 1) / 1.7 + rng.random(2), t)
        # dark bed under the deck stones, seen through their joints
        zz = np.linspace(-2.0, 2.0, 7)
        V = [(x, top(z_) - .040, z_) for z_ in zz for x in (cx - 1.38, cx + 1.38)]
        K.add(V, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(6)], np.tile([0, 1.0, 0], (len(V), 1)), np.array(V)[:, [0, 2]] / 1.7, (.22, .22, .20, 0))
        # soffit
        zz = np.linspace(-1.78, 1.78, 9)
        V = []
        for z_ in zz:
            y_ = cy + math.sqrt(R * R - z_ * z_)
            V += [(cx - 1.40, y_, z_), (cx + 1.40, y_, z_)]
        F = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(8)]
        V = np.array(V)
        if np.cross(V[1] - V[0], V[3] - V[0])[1] > 0:
            F = [f[::-1] for f in F]
        Q.add(V, F, np.tile([0, -1.0, 0], (len(V), 1)), V[:, [0, 2]] / 1.7, (.6, .6, .62, 0))
    add(P.obj('bridges', M['slab'], lm='top', lmg='bridges', fl=6))
    add(K.obj('bridge beds', M['slab'], lm='top', lmg='bridge beds', lms=.12, fl=6))
    split(Q, 'bridge arches', 'slab', lambda c: 'arch%d' % round(c[0] / 6), lms=.9, pick=lambda c, n: 'bottom' if n[1] < -.9 and abs((c[0] + 3) % 6 - 3) < 1.2 else '+x' if (c[0] + 3) % 6 > 3 else '-x', fl=2)


# ------------------------------------------------------------------ moon gate and walls

ZC, CY, R0 = -9.36, 1.95, 2.35
EAVE = 3.40


def crown(x):
    """underside of the wall cap: concentric with the opening, then an S-curve down to the side walls"""
    x = np.abs(np.asarray(x, float))
    arc = CY + np.sqrt(np.maximum(3.02 ** 2 - x * x, 0))
    x0, x1 = 1.95, 4.75
    y0 = CY + math.sqrt(3.02 ** 2 - x0 ** 2)
    s0 = -x0 / math.sqrt(3.02 ** 2 - x0 ** 2)
    t = np.clip((x - x0) / (x1 - x0), 0, 1)
    h = (2 * t ** 3 - 3 * t ** 2 + 1) * y0 + (t ** 3 - 2 * t ** 2 + t) * (x1 - x0) * s0 + (-2 * t ** 3 + 3 * t ** 2) * EAVE
    y = np.where(x < x0, arc, h)
    return y + 0.20 * np.clip((x - 9.2) / 1.5, 0, 1.1) ** 2


def wall_out(x):
    """how far the garden wall reaches from its middle plane: the gate block stands 11 cm proud and eases into the side walls"""
    t = np.clip((np.abs(np.asarray(x, float)) - 3.05) / 1.30, 0, 1)
    return .45 - .11 * t * t * (3 - 2 * t)


def plaster_uv(p, off, flip=1):
    return np.stack([flip * p[:, 0] / 4.0 + off, p[:, 1] / 4.0 * (3.42 / crown(p[:, 0]))], 1)


def gate():
    rng = np.random.default_rng(61)
    PL = mg.Pieces()

    def shade_(p, seed):
        k = 1 + mg.noise2(p[:, 0], p[:, 1], 1.7, seed, 3) * .13
        k = k * (1 - .10 * np.clip(1 - p[:, 1] / .8, 0, 1))
        w = mg.noise2(p[:, 0], p[:, 1], 2.6, seed + 3, 2) * .04
        return np.stack([k * (1 + w), k, k * (1 - w), np.zeros(len(p))], 1)
    # gate block: rays from the centre of the opening
    a0, a1 = math.asin(-CY / 2.58), math.pi - math.asin(-CY / 2.58)
    th = np.linspace(a0, a1, 57)
    ca, cb = math.atan2(-CY, 3.7), math.atan2(float(crown(3.7)) - CY, 3.7)      # the corners of the block get a ray each
    own = np.array([ca, math.pi - ca, cb, math.pi - cb])
    th = np.sort(np.concatenate([th[np.abs(th[:, None] - own).min(1) > .03], own]))
    ring = []
    for t in th:
        d = np.array([math.cos(t), math.sin(t)])
        r = 2.58
        lim = 9.0
        if abs(d[0]) > 1e-6:
            lim = min(lim, 3.7 / abs(d[0]))
        if d[1] < -1e-6:
            lim = min(lim, CY / -d[1])
        if d[1] > 0:                                     # up to the cap
            u = np.linspace(2.6, lim, 700)
            over = CY + u * d[1] > crown(u * d[0])
            if over.any():
                lim = float(u[over.argmax()])
        ring.append([(d[0] * r_, CY + d[1] * r_) for r_ in np.linspace(r, max(lim, r + .01), 4)])
    ring = np.array(ring)                                # (angle, step, xy)
    na, ns = ring.shape[:2]
    for side, z, off, fl, sd in ((1, -8.91, .13, 1, 71), (-1, -9.81, .41, -1, 72)):
        p = np.concatenate([ring.reshape(-1, 2), np.full((na * ns, 1), z)], 1)
        p[:, 2] = ZC + side * wall_out(p[:, 0])
        f = []
        for i in range(na - 1):
            for j in range(ns - 1):
                q = [i * ns + j, i * ns + j + 1, (i + 1) * ns + j + 1, (i + 1) * ns + j]
                f.append(q if side > 0 else q[::-1])
        PL.add(p, f, np.tile([0, 0, side], (len(p), 1)), plaster_uv(p, off, fl), shade_(p, sd))
        for s in (-1, 1):                                # side walls, sewn to the rays that end on the edge of the block
            e = ring[:, -1][np.abs(ring[:, -1, 0] - s * 3.7) < 1e-6]
            e = e[np.argsort(e[:, 1])]
            xs = s * np.concatenate([[4.0, 4.35], np.linspace(5.2, 10.6, 8)])
            nv, ne = 6, len(e)
            V = np.concatenate([e, np.array([(x, crown(x) * v / nv) for x in xs for v in range(nv + 1)])])
            V = np.concatenate([V, (ZC + side * wall_out(V[:, 0]))[:, None]], 1)
            f, i, j = [], 0, 0
            while i < ne - 1 or j < nv:
                if j == nv or i < ne - 1 and e[i + 1, 1] / e[-1, 1] <= (j + 1) / nv:
                    f.append([i, i + 1, ne + j])
                    i += 1
                else:
                    f.append([i, ne + j + 1, ne + j])
                    j += 1
            for i in range(len(xs) - 1):
                for j in range(nv):
                    a = ne + i * (nv + 1) + j
                    f.append([a, a + nv + 1, a + nv + 2, a + 1])
            PL.add(V, f, np.tile([0, 0, side], (len(V), 1)), plaster_uv(V, off, fl), shade_(V, sd))
    for s in (-1, 1):                                    # wall ends
        y1 = float(crown(10.6))
        V = np.array([(s * 10.6, y, a) for y in np.linspace(0, y1, 7) for a in (-9.70, -9.02)])
        f = [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(6)]
        if np.cross(V[1] - V[0], V[2] - V[0])[0] * s < 0:
            f = [q[::-1] for q in f]
        PL.add(V, f, np.tile([s, 0, 0], (len(V), 1)), np.stack([V[:, 2] / 4 + .7, V[:, 1] / 4 * 3.42 / y1], 1), shade_(V, 78))
    # corbelled courses under the cap, whitewashed
    xs = np.concatenate([-np.linspace(10.62, 5.2, 8), np.linspace(-4.9, 4.9, 33), np.linspace(5.2, 10.62, 8)])
    path = np.stack([xs, crown(xs)], 1)
    t, n = mg.frames(path)
    prof = [(0, -.03), (.035, -.03), (.035, .035), (.075, .035), (.075, .095), (.125, .095), (.125, .15)]
    for side in (1, -1):
        z = wall_out(xs)
        V, N_, U = [], [], []
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        for i in range(len(xs)):
            for j, (a, b) in enumerate(prof):
                q = path[i] + n[i] * b
                V.append((q[0], q[1], ZC + side * (z[i] + a)))
                N_.append((n[i][0] * (-.5 if j % 2 else .1), n[i][1] * (-.5 if j % 2 else .1), side))
                U.append((d[i] / 4, .74 + b * .25 + a * .25))
        k = len(prof)
        f = [[i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1] for i in range(len(xs) - 1) for j in range(k - 1)]
        if side < 0:
            f = [q[::-1] for q in f]
        PL.add(V, f, N_, U, (.72, .72, .74, 0))
    split(PL, 'garden wall', 'plaster', 'wall', pick=lambda c, n: None if abs(c[0]) > 10 and abs(n[0]) > .9 else by_wall(c, n), fl=2)
    # foot course of dressed stone
    ST = mg.Pieces()
    for side in (1, -1):
        for s in (-1, 1):
            for x0, x1, z in ((1.72, 3.745, .45), (3.745, 10.64, .34)):
                x = x0
                while x < x1 - .05:
                    l = min(rng.uniform(.6, 1.25), x1 - x)
                    if x1 - x - l < .35:
                        l = x1 - x
                    h = .40 + rng.uniform(-.012, .012)
                    g = float(np.exp(rng.normal(0, .14)))
                    face_block(ST, s, side, x + .004, x + l - .004, 0, h, ZC + side * z, .045 + rng.uniform(-.006, .006), g, rng, lean=.36 if x < 1.75 else 0)
                    x += l
            # end faces
        # reveals at |x| = 3.745
    split(ST, 'wall foot', 'slab', 'wall', pick=by_wall, fl=2)
    lip(rng)
    cap(rng)


def face_block(P, s, side, x0, x1, y0, y1, z, out, g, rng, bev=.018, m=1.7, lean=0):
    """One dressed stone on a wall face looking along z*side; x mirrored by s; lean = how far its inner edge follows the moon ring"""
    xa, xb = sorted((s * x0, s * x1))
    zf = z + side * out
    v = [(xa + bev, y0, zf), (xb - bev, y0, zf), (xb - bev, y1 - bev, zf), (xa + bev, y1 - bev, zf),
         (xa, y0, zf - side * bev), (xb, y0, zf - side * bev), (xb, y1, zf - side * bev), (xa, y1, zf - side * bev), (xb, y1, z), (xa, y1, z), (xa, y0, z), (xb, y0, z)]
    f = [[0, 1, 2, 3], [1, 5, 6, 2], [3, 2, 6, 7], [4, 0, 3, 7], [7, 6, 8, 9], [10, 4, 7, 9], [5, 11, 8, 6]]
    n = [(0, 0, side)] * 4 + [(-.6, 0, side * .7), (.6, 0, side * .7), (.5, .6, side * .6), (-.5, .6, side * .6), (.3, 1, 0), (-.3, 1, 0), (-1, 0, 0), (1, 0, 0)]
    if side < 0:
        f = [q[::-1] for q in f]
    v = np.array(v, float)
    v[:, 0] += s * lean * (np.abs(v[:, 0]) < (x0 + x1) / 2) * v[:, 1] / y1
    mo = rng.uniform(.1, .6)
    t = np.array([[g, g, g * 1.02, mo * .3]] * 4 + [[g * .9, g * .9, g * .9, mo]] * 4 + [[g, g, g, .9]] * 2 + [[g * .5] * 3 + [0]] * 2)
    P.add(v, f, n, np.stack([v[:, 0] + v[:, 2] * .5, v[:, 1] + v[:, 2]], 1) / m + rng.random(2), t)


def lip(rng):
    """Ring of the moon gate: moulded voussoirs with a worn gilt line"""
    P, G = mg.Pieces(), mg.Pieces()
    sec = [(2.60, .445), (2.60, .485), (2.587, .497), (2.556, .497), (2.550, .488), (2.411, .488), (2.405, .499), (2.378, .499), (2.350, .470)]
    sec = [(r, z) for r, z in sec] + [(r, -z) for r, z in sec[::-1]]
    nrm = [(1, .1), (.7, .7), (.3, 1), (0, 1), (0, 1), (0, 1), (0, 1), (-.4, 1), (-.95, .3)]
    nrm = nrm + [(a, -b) for a, b in nrm[::-1]]
    a0, a1 = math.asin(-CY / R0), math.pi - math.asin(-CY / R0)
    n = 27
    d = np.concatenate([[0], np.cumsum([math.hypot(sec[i + 1][0] - sec[i][0], sec[i + 1][1] - sec[i][1]) for i in range(len(sec) - 1)])])
    for i in range(n):
        u0, u1 = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        g = float(np.exp(rng.normal(0, .13)))
        dr, dz = rng.normal(0, .0016), rng.normal(0, .0022)
        off = rng.random(2)
        V, N_, U, T = [], [], [], []
        ts = [u0 + .0008, u0 + .0050, u1 - .0050, u1 - .0008]
        for j, t in enumerate(ts):
            e = j in (0, 3)
            c, s = math.cos(t), math.sin(t)
            for (r, z), (nr_, nz), q in zip(sec, nrm, d):
                rr = r + dr + (.010 if r < 2.36 else -.006 if r > 2.59 else 0) * e
                zz = z + dz - math.copysign(.010, z) * e
                V.append((c * rr, CY + s * rr, ZC + zz))
                b = (.8 if j == 3 else -.8 if j == 0 else 0)
                N_.append((c * nr_ - s * b, s * nr_ + c * b, nz))
                U.append((q / 1.7 + off[0], (t * 2.5) / 1.7 + off[1]))
                k = g * (.72 if e else 1) * (1 - .25 * max(0, -s - .55)) * (2.3 if r < 2.40 else 1.9)
                T.append((k, k, k * 1.02, .75 * max(0, -s - .35) + .12 * (rng.random() < .3) + .25 * e))
        k = len(sec)
        f = [[j * k + q, j * k + q + 1, (j + 1) * k + q + 1, (j + 1) * k + q] for j in range(3) for q in range(k - 1)]
        P.add(V, f, N_, U, T)
        for side in (1, -1):                             # gilding in the groove
            ts = np.linspace(u0 + .004, u1 - .004, 4)
            V = [(math.cos(t) * r, CY + math.sin(t) * r, ZC + side * (.4895 + dz * side)) for t in ts for r in (2.4125, 2.5485)]
            f = [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(3)]
            if side < 0:
                f = [q[::-1] for q in f]
            G.add(V, f, [(0, 0, side)] * len(V), [((t * 2.45) / .8 + side * .37, r) for t in ts for r in (.02, .98)], (1, 1, 1, 0))
    split(P, 'moon ring', 'slab', 'ring', lms=1.2, groups={'+z': ('wall', 1.0), '-z': ('wall', 1.0)}, fl=2)
    C, V, N_, U = mg.Pieces(), [], [], []                # mortar behind the joints: nobody looks through them
    for i in range(n + 1):
        t = a0 + (a1 - a0) * i / n
        for r, z, nr_, nz in ((2.585, .466, 0, 1), (2.372, .466, 0, 1), (2.372, .466, -1, 0), (2.372, -.466, -1, 0), (2.372, -.466, 0, -1), (2.585, -.466, 0, -1)):
            V.append((math.cos(t) * r, CY + math.sin(t) * r, ZC + z))
            N_.append((math.cos(t) * nr_, math.sin(t) * nr_, nz))
            U.append((t * 1.5, (r + z) / 1.7))
    C.add(V, [[6 * i + j, 6 * i + j + 1, 6 * i + j + 7, 6 * i + j + 6] for i in range(n) for j in (0, 2, 4)], N_, U, (.42, .40, .39, 0))
    add(C.obj('moon ring core', M['slab'], lm='none', like='moon ring', fl=2))
    split(G, 'moon ring gilt', 'gilt', 'wall', pick=by_wall, fl=2)


def cap(rng):
    """Small tiled roof along the top of the wall, following its curve, ridge ends swept up. The mirror shows its underside, its ridge and a
    plain core below the tiles; the single tiles are for the eye only"""
    xs = np.concatenate([-np.linspace(10.72, 5.2, 30), np.linspace(-5.0, 5.0, 81), np.linspace(5.2, 10.72, 30)])
    path, s = mg.resample(np.stack([xs, crown(xs)], 1), .215)
    t, n = mg.frames(path)
    P, R, H, K = mg.Pieces(), mg.Pieces(), mg.Pieces(), mg.Pieces()
    W, RISE, E = .60, .285, .15                          # half width, rise, height of the eave above the wall line
    r = .052
    m = 1.7
    for i in range(len(path)):
        p, u, v = path[i], n[i], t[i]
        g = float(np.exp(rng.normal(0, .17)))
        gate_ = abs(p[0]) < 5.2
        mo = float(np.clip(mg.noise2(p[0], 0, 1.1, 91) * 1.2 + .25, 0, 1))
        j_ = rng.normal(0, .006)
        for side in (1, -1):
            L = np.hypot(W, RISE)
            sl = np.array([W / L, -RISE / L])            # (z, up) down the slope
            up = np.array([RISE / L, W / L])
            pt = lambda a, b, c: (p[0] + u[0] * (E + b) + v[0] * c, p[1] + u[1] * (E + b) + v[1] * c, ZC + side * a)      # a = across the wall, b = height, c = along
            # cover tile: half pipe
            seg = [0, .5, 1] if gate_ else [0, 1]
            ang = [math.radians(a) for a in ((0, 50, 90, 130, 180) if gate_ else (0, 60, 120, 180))]
            V, N_, U = [], [], []
            for q in seg:
                a = .055 + q * (W + .035 + j_ - .055)
                sag = -.022 * math.sin(q * math.pi) if gate_ else 0
                h = RISE * (1 - a / W) + sag
                for an in ang:
                    V.append(pt(a + math.sin(an) * r * up[0], h + math.sin(an) * r * up[1] + .012, math.cos(an) * r))
                    nz, ny, nc = math.sin(an) * up[0], math.sin(an) * up[1], math.cos(an)
                    N_.append((u[0] * ny + v[0] * nc, u[1] * ny + v[1] * nc, side * nz))
                    U.append((math.degrees(an) / 180 * .16 / m + i * .37, a / m + side * .3))
            k = len(ang)
            f = [[y * k + x, y * k + x + 1, (y + 1) * k + x + 1, (y + 1) * k + x] for y in range(len(seg) - 1) for x in range(k - 1)]
            if side > 0:
                f = [q[::-1] for q in f]
            T = [(g, g, g * 1.02, mo * .7)] * len(V)
            P.add(V, f, N_, U, T)
            # round end tile
            a = W + .038 + j_
            h = RISE * (1 - a / W) + .012
            c6 = [(math.cos(b) * r * 1.12, math.sin(b) * r * 1.12) for b in np.linspace(0, 2 * math.pi, 9)[:-1]]
            V = [pt(a, h + y * .98 + .008, x) for x, y in c6]
            q = list(range(8))
            P.add(V, [q if side < 0 else q[::-1]], [(0, -.1, side)] * 8, [(x / m + i * .31, y / m) for x, y in c6], (g * 2.6, g * 1.65, g * .62, 0))      # gilt worn thin
            V = [pt(W + .0125, -.028, -.08), pt(W + .0125, -.028, .08), pt(W + .031 + j_, .03, .046), pt(W + .031 + j_, .03, -.046)]
            K.add(V, [[0, 1, 2, 3]], [(0, -.3, side)] * 4, [(.1 + i * .31, .1), (.2 + i * .31, .1), (.18 + i * .31, .14), (.12 + i * .31, .14)], (g * .7, g * .68, g * .66, 0))    # mortar between it and the pan tiles
        # pan tiles between this row and the next, with the drip lip
        if i + 1 < len(path):
            p2, u2 = path[i + 1], n[i + 1]
            g2 = g * float(np.exp(rng.normal(0, .10)))
            for side in (1, -1):
                V, U, N_ = [], [], []
                for (pp, uu, c) in ((p, u, 0), ((p + p2) / 2, (u + u2) / 2, 1), (p2, u2, 2)):
                    for a in (.03, W + .012):
                        h = RISE * (1 - a / W) - (.026 if c == 1 else 0)
                        V.append((pp[0] + uu[0] * (E + h), pp[1] + uu[1] * (E + h), ZC + side * a))
                        U.append((i * .23 + c * .06, a / m))
                        b = (.45, 0, -.45)[c]
                        N_.append((uu[0] * .9 + v[0] * b, uu[1] * .9 + v[1] * b, side * .43))
                mid = ((p + p2) / 2, (u + u2) / 2)
                hw = RISE * (1 - (W + .012) / W)
                V.append((mid[0][0] + mid[1][0] * (E + hw - .095), mid[0][1] + mid[1][1] * (E + hw - .095), ZC + side * (W + .024)))      # tip of the drip tile
                U.append((i * .23 + .06, .42))
                N_.append((0, -.2, side))
                f = [[0, 1, 3, 2], [2, 3, 5, 4], [1, 6, 3], [3, 6, 5]]
                a_ = np.array(V)
                if np.dot(np.cross(a_[1] - a_[0], a_[3] - a_[0]), (0, 1, 0)) < 0:
                    f = [f[0][::-1], f[1][::-1], f[2], f[3]]
                if np.dot(np.cross(a_[6] - a_[1], a_[3] - a_[1]), (0, 0, side)) < 0:
                    f = f[:2] + [f[2][::-1], f[3][::-1]]
                P.add(V, f, N_, U, [(g2 * .8, g2 * .8, g2 * .82, mo * .5)] * 6 + [(g2 * 2.6, g2 * 1.65, g2 * .62, 0)])
    # underside of the eaves
    for side in (1, -1):
        V = []
        for i in [*range(0, len(path) - 1, 3), len(path) - 1]:
            p, u = path[i], n[i]
            for a in (.31, W + .01):
                h = RISE * (1 - a / W) - .035
                V.append((p[0] + u[0] * (E + h), p[1] + u[1] * (E + h), ZC + side * a))
        k = len(V) // 2
        f = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(k - 1)]
        a_ = np.array(V)
        if np.cross(a_[1] - a_[0], a_[3] - a_[0])[1] > 0:
            f = [q[::-1] for q in f]
        R.add(V, f, [(0, -1, 0)] * len(V), a_[:, [0, 2]] / m, (.5, .5, .5, 0))
        V, N_ = [], []
        for i in [*range(0, len(path) - 1, 3), len(path) - 1]:
            p, u = path[i], n[i]
            for a in (.04, W - .10):
                h = RISE * (1 - a / W) - .045
                V.append((p[0] + u[0] * (E + h), p[1] + u[1] * (E + h), ZC + side * a))
                N_.append((u[0] * W, u[1] * W, side * RISE))
        H.add(V, f, N_, np.array(V)[:, [0, 2]] / m, (1, 1, 1, .2))
    # ridge: stacked tiles under a round top, ends swept up
    e = 1.05
    xr = np.linspace(-1, 1, 71)
    base, _ = mg.resample(path, .30)
    base = base[tr._corners(np.pad(base, ((0, 0), (0, 1))), np.full(len(base), .004))]
    tl = [(-10.72 - k * .11, float(crown(10.72)) + .10 * k + .035 * k * k) for k in (4, 3, 2, 1)]
    te = [(-a, b) for a, b in tl[::-1]]
    rp = np.array(tl + base.tolist() + te)
    t2, n2 = mg.frames(rp)
    sec = [(.085, .24), (.085, .315), (.066, .33), (.066, .385), (.080, .395), (.062, .445), (0, .468)]
    sec = sec + [(-a, b) for a, b in sec[-2::-1]]
    nr = [(1, 0), (1, .2), (1, 0), (1, .1), (1, .4), (.7, .8), (0, 1)]
    nr = nr + [(-a, b) for a, b in nr[-2::-1]]
    V, N_, U = [], [], []
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rp, axis=0), axis=1))])
    for i in range(len(rp)):
        end = min(i, len(rp) - 1 - i)
        k = 1 if end > 3 else (.45 + .14 * end)
        for (a, b), (na, nb) in zip(sec, nr):
            h = E + RISE - .30 + .24 + (b - .24) * (k if end <= 3 else 1)
            V.append((rp[i][0] + n2[i][0] * h, rp[i][1] + n2[i][1] * h, ZC + a * k))
            N_.append((n2[i][0] * nb, n2[i][1] * nb, na))
            U.append((d[i] / m, (a + b) / m))
    k = len(sec)
    f = [[i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j][::-1] for i in range(len(rp) - 1) for j in range(k - 1)]
    a_ = np.array(V)
    if np.cross(a_[f[0][1]] - a_[f[0][0]], a_[f[0][2]] - a_[f[0][0]])[2] < 0:
        f = [q[::-1] for q in f]
    f += [list(range(k)), [(len(rp) - 1) * k + j for j in range(k)][::-1]]
    R.add(V, f, N_, U, [(.8, .8, .82, .25)] * len(V))
    for Q, nm, fl in ((P, 'wall cap', 0), (R, 'wall cap ridge', 2)):
        split(Q, nm, 'tile', 'cap', lms=.8, pick=lambda c, n: 'top' if n[1] > .45 else 'bottom' if n[1] < -.9 else by_wall(c, n), groups={'+z': ('wall', 1.0), '-z': ('wall', 1.0)}, fl=fl)
    add(H.obj('wall cap core', M['tile'], lm='none', like='wall cap', fl=2))
    add(K.obj('wall cap mortar', M['tile'], lm='none', like='wall cap', fl=0))


# ------------------------------------------------------------------ planting beds, rock with stone lantern, stele

def beds():
    rng = np.random.default_rng(67)
    W, C, E, R, Q = mg.Pieces(), mg.Pieces(), mg.Pieces(), mg.Pieces(), mg.Pieces()
    for bi, s in enumerate(BEDS):
        lo, hi = np.array(s['min']), np.array(s['max'])
        c = (lo + hi) / 2
        id = s['id']
        if id in STONES:                                 # beds of natural boulders by the water
            boulder_bed(R, E, lo, hi, 100 + bi)
            continue
        off = rng.random(2)
        for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
            o1 = 2 - ax
            nu, nv = (6, 3) if ax == 2 else (4, 3)
            V, N_ = [], []
            for j in range(nv + 1):
                for i in range(nu + 1):
                    p = np.zeros(3)
                    p[o1] = lo[o1] + (hi[o1] - lo[o1]) * i / nu
                    p[1] = 1.07 * j / nv
                    p[ax] = (hi if sg > 0 else lo)[ax]
                    batter = .03 * (1 - j / nv) - .012
                    w = mg.noise2(p[o1] * 1.7 + ax * 9 + sg, p[1] * 1.7, .5, 120 + bi) * .022
                    edge = i in (0, nu)
                    p[ax] += sg * (batter + (0 if edge else w))
                    if edge:
                        p[o1] += (1 if i else -1) * batter
                    V.append(p)
                    n_ = np.zeros(3)
                    n_[ax] = sg
                    if edge:
                        n_[o1] = (.35 if i else -.35)
                    N_.append(n_)
            f = [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]
            V = np.array(V)
            if np.cross(V[1] - V[0], V[nu + 2] - V[0])[ax] * sg < 0:
                f = [q[::-1] for q in f]
            uv = np.stack([V[:, o1] / 1.9 + off[0] + ax * .37 + sg * .21, V[:, 1] / 1.9 + off[1]], 1)
            g = 1 + mg.noise2(V[:, o1], V[:, 1], .9, 130 + bi) * .2
            g = g * (.70 + .30 * np.clip(V[:, 1] / .35, 0, 1)) * (1.3 if ax == 2 and sg > 0 else 1)     # this side never sees the moon
            W.add(V, f, N_, uv, np.concatenate([g[:, None] * [1, 1, 1.02], np.clip(.25 + mg.noise2(V[:, o1], V[:, 1], .7, 140 + bi), 0, 1)[:, None]], 1))
        quoins(Q, lo, hi, 200 + bi)
        # coping: heavy stones laid on the rim
        d = .30
        run = [((lo[0] - .03, lo[2] - .03), (hi[0] + .03, lo[2] - .03), (0, 1)), ((hi[0] + .03, lo[2] - .03 + d), (hi[0] + .03, hi[2] + .03 - d), (-1, 0)),
               ((hi[0] + .03, hi[2] + .03), (lo[0] - .03, hi[2] + .03), (0, -1)), ((lo[0] - .03, hi[2] + .03 - d), (lo[0] - .03, lo[2] - .03 + d), (1, 0))]
        for a, b, inn in run:
            a, b, inn = np.array(a), np.array(b), np.array(inn, float)
            L = np.linalg.norm(b - a)
            e = (b - a) / L
            q = np.array([(p_[0], h, p_[1]) for h in (1.04, 1.15) for p_ in (a + inn * .07, b + inn * .07)])      # dark core behind the joints
            C.D[len(C)] = 'top'
            C.add(q, [[0, 1, 3, 2]], np.tile([-inn[0], 0, -inn[1]], (4, 1)), q[:, :2] / 1.7, (.15, .092, .050, 0))
            x = 0
            while x < L - .02:
                l = min(rng.uniform(.42, .92), L - x)
                if L - x - l < .28:
                    l = L - x
                dd = d + rng.uniform(-.03, .03)
                q = np.array([a + e * (x + .004), a + e * (x + l - .004), a + e * (x + l - .004) + inn * dd, a + e * (x + .004) + inn * dd])
                q = np.stack([q[:, 0], -q[:, 1]], 1)
                if mg.area(q) < 0:
                    q = q[::-1]
                r_ = mg.roughen(q, rng, (.012, .05), .010, .5)
                g = float(np.exp(rng.normal(0, .16)))
                k0 = len(C)
                mg.slab(C, r_, 1.178 + rng.normal(0, .006), .024, .125, 1.7, rng, (g, g, g * 1.02), rng.uniform(.3, 1), rng.uniform(.05, .45), rng.normal(0, .010, 2),
                        crisp=lambda ox, oz: abs(ox * e[0] + oz * e[1]) < .8 * math.hypot(ox, oz) or inn[1] and (x == 0 if ox * e[0] < 0 else x + l > L - .02))      # ends show at the corners
                inward(C, k0, inn)
                x += l
        mound(E, lo, hi, d, 1.13, bi)
    mid = np.array([[(b['min'][0] + b['max'][0]) / 2, (b['min'][2] + b['max'][2]) / 2] for b in BEDS])
    key = lambda c: 'bed%d' % np.hypot(mid[:, 0] - c[0], mid[:, 1] - c[2]).argmin()
    for q, nm, m_ in ((W, 'bed walls', 'wall'), (C, 'bed coping', 'slab'), (E, 'bed earth', 'earth'), (R, 'bed boulders', 'rock'), (Q, 'bed quoins', 'rock')):
        split(q, nm, m_, key, floor=on_floor, fl=2, under=False)


def quoins(P, lo, hi, seed):
    """Corner stones of a bed: long and short sides alternate, a finger thick in front of the wall"""
    rng = np.random.default_rng(seed)
    for sx in (-1, 1):
        for sz in (-1, 1):
            y, k = .004, int(rng.random() < .5)
            while y < 1.04:
                h = min(rng.uniform(.165, .25), 1.066 - y)
                if 1.066 - y - h < .11:
                    h = 1.066 - y
                a, b = (rng.uniform(.30, .40), rng.uniform(.16, .21)) if k else (rng.uniform(.16, .21), rng.uniform(.27, .36))
                out, c = rng.uniform(.012, .024), rng.uniform(.018, .034)
                V, N_, T, U = [], [], [], []
                g = float(np.exp(rng.normal(.10, .14)))
                off = rng.random(2)
                for j, yy in enumerate((y + .004, y + h - .004)):
                    w = .03 * (1 - yy / 1.07) - .012 + out         # follows the batter of the wall behind
                    X, Z = (hi[0] if sx > 0 else -lo[0]) + w, (hi[2] if sz > 0 else -lo[2]) + w
                    for (x, z), (nx, nz), u in zip(((X - a, Z - out - .012), (X - a + .02, Z), (X - c, Z), (X, Z - c), (X, Z - b + .02), (X - out - .012, Z - b)),
                                                   ((-.5, 1), (0, 1), (.25, 1), (1, .25), (1, 0), (1, -.5)), (0, .02, a - c, a, a + b - c, a + b)):
                        V.append((sx * x, yy, sz * z))
                        N_.append((sx * nx, .35 if j else -.45, sz * nz))
                        U.append((u / 1.3 + off[0], yy / 1.3 + off[1]))
                        T.append((g * (1 if j else .72), g * (1 if j else .72), g * (1.02 if j else .74), .35 * j))
                a_, b_ = '+x' if sx > 0 else '-x', '+z' if sz > 0 else '-z'
                P.D.update(zip(range(len(P), len(P) + 5), (b_, b_, b_, a_, a_)))
                P.add(V, [[i, i + 1, i + 7, i + 6] for i in range(5)], N_, U, T)
                y += h
                k = 1 - k


def inward(P, k, inn):
    """Sides from face k on that look to the inside of a bed take the light from above: nobody sees them, and their places in the
    light map belong to the outer sides of the stones across the bed"""
    v, b = P.V[-1], P.k - len(P.V[-1])
    for i in range(k, len(P)):
        q = v[np.array(P.F[i]) - b]
        n = np.cross(q - q.mean(0), np.roll(q, -1, 0) - q.mean(0)).sum(0)
        if n[0] * inn[0] + n[2] * inn[1] > .4 * np.linalg.norm(n):
            P.D[i] = 'top'


def mound(E, lo, hi, d, y, seed):
    nx, nz = 7, 5
    xs, zs = np.linspace(lo[0] + d - .06, hi[0] - d + .06, nx), np.linspace(lo[2] + d - .06, hi[2] - d + .06, nz)
    c = (lo + hi) / 2
    V = np.array([(x, y + .085 * math.exp(-((x - c[0]) ** 2 + (z - c[2]) ** 2) / .28) + .022 * float(mg.noise2(x, z, .3, seed + 150)), z) for z in zs for x in xs])
    f = [[j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1] for j in range(nz - 1) for i in range(nx - 1)]
    t = np.array(f)
    n = mg.vnormals(V, np.concatenate([t[:, :3], t[:, [0, 2, 3]]]))
    g = 1.15 + mg.noise2(V[:, 0], V[:, 2], .4, seed + 160) * .3
    E.add(V, f, n, V[:, [0, 2]] * [1, -1], np.concatenate([g[:, None] * [1, 1, 1], np.zeros((len(V), 1))], 1))


def boxify(v, lo, hi, a, relief=1.0):
    """Push a boulder towards the faces of its collision box (0 = round, 1 = box); relief < 1 flattens its hollows"""
    c, h = (lo + hi) / 2, (hi - lo) / 2
    q = (v - c) / h
    m = np.maximum(np.abs(q).max(1, keepdims=True), 1e-6)
    l = np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6)
    q = q * ((1 - a) + a * l / m)
    m = np.maximum(np.abs(q).max(1, keepdims=True), 1e-6)
    return c + q * np.where(m < 1, (1 - (1 - m) * relief) / m, 1) * h


def boulder(P, id, part, tris, lo, hi, a, seed, rot=0.0, moss=.75, tint=(1, 1, 1), m=2.1, over=.02, flip=False, relief=.55):
    """Scanned stone stretched into the box lo..hi"""
    v, t, _ = mg.scan_rock(id, part, tris)
    rng = np.random.default_rng(seed)
    v = mg.yaw(v, rot)
    if flip:                                             # upside down: broad foot, narrow top
        v = v * [1, -1, -1]
    c0, e = (v.max(0) + v.min(0)) / 2, np.ptp(v, axis=0)
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    v = (v - c0) / e * (hi - lo) + (lo + hi) / 2
    v = boxify(v, lo, hi, a, relief)
    v = np.minimum(np.maximum(v, lo - over), hi + over)
    n = mg.vnormals(v, t)
    mg.add_mesh(P, v, t, m, rock_shades(v, n, seed, lo[1], moss, tint), tuple(rng.random(2)), n)


def rock_shades(v, n, seed, lo, moss, tint=(1, 1, 1), steep=.25):
    """Colours of a garden rock: moss on what looks up and at the damp foot, darker near the ground"""
    c = np.clip((n[:, 1] - steep) * 1.5 + mg.noise2(v[:, 0] + v[:, 1], v[:, 2] + v[:, 1] * .7, .33, seed + 5) * .7, 0, 1) * moss
    low = np.clip((v[:, 1] - lo) / .22, 0, 1)
    c = np.maximum(c, (1 - low) * .6 * np.clip(.4 + mg.noise2(v[:, 0], v[:, 2], .3, seed + 6), 0, 1))
    g = (1 + mg.noise2(v[:, 0] + v[:, 1], v[:, 2], .55, seed + 9) * .2) * (.62 + .38 * low)
    return np.concatenate([np.asarray(tint)[None] * g[:, None], c[:, None]], 1)


def quarry(P, lo, hi, seed, moss=.85, tint=(1, 1, 1), chips=9, m=2.1, deep=(.05, .24), keep=None, tilt=.07, flat=False, long=.52):
    """Angular stone that fills the box lo..hi: a block whose corners and edges split off along random planes.
    keep = (sx, sz): corner of the box that loses little; flat = level top"""
    from scipy.spatial import HalfspaceIntersection, ConvexHull
    rng = np.random.default_rng(seed)
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    c, h = (lo + hi) / 2, (hi - lo) / 2
    H = []
    for ax in range(3):
        for sg in (-1, 1):
            t = rng.uniform(-tilt, tilt, 3) * (0 if ax == 1 and (sg < 0 or flat) else 1)
            t[ax] = sg
            H.append([*t, -(h[ax] - np.abs(np.delete(t * h, ax)).sum() * .45)])
    for i in range(chips):
        s = rng.choice([-1, 1], 3)
        w = rng.uniform(.25, 1, 3)
        w[rng.integers(0, 3)] *= rng.choice([0, .3, 1])
        s[1] = 1 if rng.random() < .86 else -1
        n = s * w / np.linalg.norm(w)
        d = rng.uniform(*deep) * (1 if s[1] > 0 else .5)
        if keep is not None and (s[0], s[2]) == tuple(keep):
            d = min(d, deep[0] + .35 * (deep[1] - deep[0]))
        H.append([*n, -(np.abs(n) @ h - d)])
    H = np.array(H)
    H /= np.linalg.norm(H[:, :3], axis=1, keepdims=True)
    X = np.unique(HalfspaceIntersection(H, np.zeros(3)).intersections.round(5), axis=0)
    hull = ConvexHull(X)
    faces = {}
    for f, e in zip(hull.simplices, hull.equations):
        faces.setdefault(tuple(e.round(3)), set()).update(f.tolist())
    V, N_, T, own = [], [], [], {}
    polys = []
    for e, ids in faces.items():
        n = np.array(e[:3])
        q = X[list(ids)]
        g = q.mean(0)
        u = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(n, u)
        q = q[np.argsort(np.arctan2((q - g) @ w, (q - g) @ u))]
        r = []
        for i in range(len(q)):                          # long edges get a point in the middle, so that they are not ruler straight
            r.append(q[i])
            d = q[(i + 1) % len(q)]
            if np.linalg.norm(d - q[i]) > long:
                r.append((q[i] + d) / 2)
        area = np.linalg.norm(sum(np.cross(q[i] - g, q[(i + 1) % len(q)] - g) for i in range(len(q)))) / 2
        if area < .0015:
            continue
        polys.append((n, np.array(r), g))
        for p in r:
            k = tuple(p.round(4))
            own[k] = own.get(k, 0) + n * (area + .05)
    for n, r, g in polys:
        if n[1] < -.93:
            continue
        k = len(V)
        fan = len(r) > 4
        V += [*r] + ([g] if fan else [])
        for p in r:
            a_ = own[tuple(p.round(4))]
            v = n * .62 + a_ / np.linalg.norm(a_) * .38
            N_.append(v / np.linalg.norm(v))
        if fan:
            N_.append(n)
            T += [[k + i, k + (i + 1) % len(r), k + len(r)] for i in range(len(r))]
        else:
            T += [[k, k + i, k + i + 1] for i in range(1, len(r) - 1)]
    V, N_, T = np.array(V) + c, np.array(N_), np.array(T)
    V = V + np.stack([mg.noise2(V[:, 1] * 1.3 + V[:, 2 - ax], V[:, ax] * .9 + ax * 7, .42, seed + 31 + ax) for ax in range(3)], 1) * [.030, .022, .030]
    V = np.minimum(np.maximum(V, lo - .02), hi + .02)
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])     # moss lies on the split faces that really look up
    G = np.zeros_like(V)
    np.add.at(G, T.ravel(), np.repeat(f, 3, 0))
    G /= np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)
    k = len(P)
    mg.add_mesh(P, V, T, m, rock_shades(V, G, seed, lo[1], moss, tint, .52), tuple(rng.random(2)), N_)
    P.G.update({i: 'stone%d' % seed for i in range(k, len(P))})


def boulder_bed(R, E, lo, hi, seed):
    """Group of split boulders filling the box of a bed: one on every corner, two leaning in between"""
    rng = np.random.default_rng(seed)
    x0, x1, z0, z1 = lo[0], hi[0], lo[2], hi[2]
    X, Z = x1 - x0, z1 - z0
    big = rng.integers(0, 4)
    for i, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        w, d, t = (rng.uniform(1.35, 1.62), rng.uniform(.98, 1.12), 1.18) if i in (big, (big + 2) % 4) else (rng.uniform(.98, 1.28), rng.uniform(.74, .95), rng.uniform(1.0, 1.12))
        g = rng.uniform(.82, 1.18)
        a = (x0 if sx < 0 else x1 - w, -.08, z0 if sz < 0 else z1 - d)
        quarry(R, a, (a[0] + w, t, a[2] + d), seed * 5 + i, .9, (g, g, g * 1.02), chips=13, m=1.6, deep=(.06, .30), keep=(sx, sz), tilt=.11)
    for sz in (-1, 1):                                   # low stones in front of the gaps
        w, d, t = rng.uniform(.62, .85), rng.uniform(.42, .55), rng.uniform(.45, .72)
        x = (x0 + x1) / 2 + rng.uniform(-.3, .3)
        a = (x - w / 2, -.08, z0 if sz < 0 else z1 - d)
        g = rng.uniform(.82, 1.18)
        quarry(R, a, (a[0] + w, t, a[2] + d), seed * 5 + 7 + sz, .9, (g, g, g * 1.02), chips=9, m=1.6, deep=(.05, .20), tilt=.12)
    mound(E, lo, hi, .42, 1.10, seed)


def hero_rock():
    """The rock in the middle of the south court with its stone lantern"""
    P = mg.Pieces()
    for i, (a, b, k, n) in enumerate([((-.62, -.08, 4.05), (1.25, 1.19, 5.60), (1, -1), 16), ((-1.25, -.08, 4.08), (-.40, 1.10, 5.32), (-1, -1), 13),
                                      ((-1.22, -.08, 4.95), (-.18, .84, 5.75), (-1, 1), 12), ((.22, -.08, 5.10), (1.24, .70, 5.75), (1, 1), 12), ((-.40, -.08, 5.30), (.42, .46, 5.74), None, 10)]):
        g = (1.0, .9, 1.08, .94, 1.1)[i]
        quarry(P, a, b, 60 + i, .9, (g, g, g * 1.02), chips=n, m=1.45, deep=(.06, .36), keep=k, flat=i == 0, long=.45, tilt=.10)
    # flat seat for the lantern, small stones round the foot
    rng = np.random.default_rng(12)
    for i in range(9):
        t = rng.uniform(0, 2 * math.pi)
        x, z, k = math.cos(t) * 1.42, 4.9 + math.sin(t) * 1.02, len(P)
        mg.put_rock(P, 'rock_moss_set_02', int(rng.integers(0, 6)), 40, (x, 0, z), rng.uniform(.14, .26), rng.uniform(0, 6), 2.1, (1, 1, 1), .8, .45, 200 + i)
        P.D.update({j: 'top' for j in range(k, len(P))})   # lit like the ground they lie on
    split(P, 'lantern rock', 'rock', 'rock', floor=on_floor, lms=1.2, fl=2, under=False)
    stone_lantern(0, 1.17, 4.9)


def hexring(P, rings, m=2.1, tint=(1, 1, 1), moss=0.0, center=(0, 0, 0), rot=0.0, n=6, sharp=True, curl=0.0, uvo=(0, 0)):
    """Stack of n-sided rings [(radius, y)...]; flat facets. curl lifts the corners of the widest ring."""
    a = np.arange(n) / n * 2 * math.pi + rot
    cx, cy, cz = center
    for (r0, y0), (r1, y1) in zip(rings[:-1], rings[1:]):
        for k in range(n):
            b, c = a[k], a[(k + 1) % n]
            v = [(math.sin(b) * r0, y0, math.cos(b) * r0), (math.sin(c) * r0, y0, math.cos(c) * r0), (math.sin(c) * r1, y1, math.cos(c) * r1), (math.sin(b) * r1, y1, math.cos(b) * r1)]
            v = np.array(v)
            if r0 < 1e-6:
                v = v[[0, 2, 3]]
            elif r1 < 1e-6:
                v = v[:3]
            nn = np.cross(v[1] - v[0], v[2] - v[0])
            nn /= max(np.linalg.norm(nn), 1e-9)
            u = np.stack([v[:, 0] * math.cos((b + c) / 2) - v[:, 2] * math.sin((b + c) / 2) + k * .3, v[:, 1] + np.hypot(v[:, 0], v[:, 2])], 1) / m + uvo
            P.add(v + [cx, cy, cz], [list(range(len(v)))], np.tile(nn, (len(v), 1)), u, (*tint, moss * max(0, nn[1])))


def carved(P, prof, n, c, rot=0.0, m=1.0, moss=0.0, seed=0, soft=False):
    """Stone worked on n sides: prof = [(corner radius, height, shade), ...]. The picture follows the profile, so that nothing is stretched"""
    a = np.arange(n + 1) / n * 2 * math.pi + rot
    q = np.array(prof, float)
    k = math.cos(math.pi / n)
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(q[:, 0]) * k, np.diff(q[:, 1])))]) / m
    w = 2 * q[:, 0].max() * math.sin(math.pi / n) / m
    if soft:
        d = np.gradient(q[:, :2], axis=0)
        V, N_, U, T = [], [], [], []
        for (r, y, g), (dr, dy), t in zip(q, d, s):
            for i, b in enumerate(a):
                V.append((c[0] + math.sin(b) * r, c[1] + y, c[2] + math.cos(b) * r))
                N_.append((math.sin(b) * dy + 1e-6, -dr, math.cos(b) * dy))
                U.append((i * w, t))
                T.append((g, g, g, moss * float(np.clip(-dr / max(math.hypot(dr, dy), 1e-6), 0, 1))))
        F = [[j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i] for j in range(len(q) - 1) for i in range(n)]
        if q[-1, 0] < 1e-6:
            F = F[:-n] + [f[:3] for f in F[-n:]]
        P.add(V, F, N_, U, T)
        return
    for (r0, y0, g0), (r1, y1, g1), t0, t1 in zip(q[:-1], q[1:], s[:-1], s[1:]):
        for i in range(n):
            b, d = a[i], a[i + 1]
            v = np.array([(math.sin(b) * r0, y0, math.cos(b) * r0), (math.sin(d) * r0, y0, math.cos(d) * r0), (math.sin(d) * r1, y1, math.cos(d) * r1), (math.sin(b) * r1, y1, math.cos(b) * r1)])
            nn = np.cross(v[1] - v[0], v[2] - v[0]) + np.cross(v[2] - v[0], v[3] - v[0])
            nn /= max(np.linalg.norm(nn), 1e-9)
            h0, h1 = r0 * math.sin(math.pi / n) / m, r1 * math.sin(math.pi / n) / m
            f = 1 + .12 * float(mg.noise2(i * 1.7 + seed, y0 * 9, .8, seed))
            P.add(v + c, [[0, 1, 2, 3] if r1 > 1e-6 else [0, 1, 2]], np.tile(nn, (4, 1)), [(i * w - h0, t0), (i * w + h0, t0), (i * w + h1, t1), (i * w - h1, t1)],
                  [(g * f, g * f, g * f, moss * max(0, nn[1])) for g in (g0, g0, g1, g1)])


def lotus(P, root, tip, n, c, bow, rot=0.0, m=1.0):
    """Ring of carved petals from root = (radius, height) to tip; bow = how late they turn over"""
    for k in range(n):
        b = k / n * 2 * math.pi + rot
        V, U, T = [], [], []
        for t, w in ((0, .97), (.45, 1.0), (.82, .80), (1, 0)):
            r, y = root[0] + (tip[0] - root[0]) * t, root[1] + (tip[1] - root[1]) * t ** bow
            for s in ((-1, 0, 1) if w else (0,)):
                q = b + s * w * math.pi / n
                r_ = r - .013 * s * s
                V.append((c[0] + math.sin(q) * r_, c[1] + y - (.004 * s * s), c[2] + math.cos(q) * r_))
                U.append(((k * .37 % 1) + s * w * r * math.pi / n / m, t * .17 / m + k * .13))
                g = (.55 if s else 1.06) * (.80 + .25 * t)
                T.append((g, g, g, 0))
        F = [[i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3] for i in range(2) for j in range(2)] + [[6, 7, 9], [7, 8, 9]]
        V = np.array(V)
        nn = mg.vnormals(V, np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)]))
        mid = np.array([math.sin(b), 0, math.cos(b)])
        P.add(V, F, nn if (nn @ mid).mean() > 0 else -nn, U, T)


def windowed(P, I, R, y0, y1, c, side, sill, top, depth, blind=False, m=1.0):
    """Hexagonal storey with one opening on each side; I receives the depth of the openings (it needs light map places of its own)"""
    for k in range(6):
        b = (k + .5) / 6 * 2 * math.pi
        n, e = np.array([math.sin(b), 0, math.cos(b)]), np.array([math.cos(b), 0, -math.sin(b)])
        at = lambda x, y, d=0.0: np.array(c) + n * (R * math.cos(math.pi / 6) - d) + e * x + [0, y, 0]
        h, o = R / 2, R / 2 - side
        A, B_ = [(-h, y0), (h, y0), (h, y1), (-h, y1)], [(-o, y0 + sill), (o, y0 + sill), (o, y1 - top), (-o, y1 - top)]
        g = 1 + .10 * float(mg.noise2(k * 1.3, y0 * 7, .8, 77))
        P.add([at(*q) for q in A + B_], [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)], np.tile(n, (8, 1)), [((x + k * R) / m, y / m) for x, y in A + B_], [(g, g, g, 0)] * 4 + [(g * .9, g * .9, g * .9, 0)] * 4)
        cen = np.array(c) + n * R + [0, (y0 + y1) / 2, 0]
        for i in range(4):
            p, q = B_[i], B_[(i + 1) % 4]
            v = np.array([at(*p), at(*q), at(*q, depth), at(*p, depth)])
            nn = np.cross(v[1] - v[0], v[2] - v[0])
            nn /= np.linalg.norm(nn)
            nn = nn if nn @ (cen - v.mean(0)) > 0 else -nn
            I.add(v, [[0, 1, 2, 3]], np.tile(nn, (4, 1)), [(p[0] / m, p[1] / m), (q[0] / m, q[1] / m), (q[0] / m + .03, q[1] / m + .03), (p[0] / m + .03, p[1] / m + .03)], (.62, .62, .62, 0) if blind else (.24, .22, .20, 0))
        if blind:
            I.add([at(*q, depth) for q in B_], [[0, 1, 2, 3]], np.tile(n, (4, 1)), [(x / m + .4, y / m) for x, y in B_], (.55, .55, .55, 0))


def stone_roof(P, c, r, y0, h, r1, lift, seed, m=1.0):
    """Hexagonal roof of a stone lantern: hollow slopes, a rib on every corner that curls up at its end"""
    a = np.arange(7) / 6 * 2 * math.pi
    nu, nv = 4, 3
    c = np.array(c, float)
    for k in range(6):
        A, B_ = np.array([math.sin(a[k]), 0, math.cos(a[k])]), np.array([math.sin(a[k + 1]), 0, math.cos(a[k + 1])])
        up = lambda u, v: lift * abs(2 * u - 1) ** 2.4 * (1 - v) ** 1.6
        V, U = [], []
        for j in range(nv + 1):
            v = j / nv
            rr = r + (r1 - r) * v
            for i in range(nu + 1):
                u = i / nu
                V.append(c + (A * (1 - u) + B_ * u) * rr * (1 - .045 * math.sin(math.pi * u) * (1 - v)) + [0, y0 + .040 + h * v ** 1.5 + up(u, v), 0])
                U.append(((u - .5) * rr / m + k * .41, (v * math.hypot(r - r1, h) + k * .17) / m))
        V = np.array(V)
        F = [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]
        nn = mg.vnormals(V, np.array([[f[0], f[i], f[i + 1]] for f in F for i in (1, 2)]))
        nn = nn if nn[:, 1].mean() > 0 else -nn
        g = 1 + .22 * mg.noise2(V[:, 0] * 2 + V[:, 1], V[:, 2] * 2, .35, seed)
        mo = np.clip(nn[:, 1] * .9 - .35 + 1.0 * mg.noise2(V[:, 0], V[:, 2], .16, seed + 3), 0, .9)
        P.add(V, F, nn, U, np.concatenate([g[:, None] * [1, 1, 1], mo[:, None]], 1))
        n = np.array([math.sin((a[k] + a[k + 1]) / 2), 0, math.cos((a[k] + a[k + 1]) / 2)])
        e = V[:nu + 1]
        lo = e - [0, .036, 0] - n * .006
        ins = np.array([c + (A * (1 - i / nu) + B_ * i / nu) * (.245 if r > .37 else .215) + [0, y0 + .004, 0] for i in range(nu + 1)])
        q = [[i, i + 1, nu + 2 + i, nu + 1 + i] for i in range(nu)]
        w = [((i / nu - .5) * r / m, s_) for s_ in (0, .036 / m) for i in range(nu + 1)]
        P.add(np.concatenate([lo, e]), q, np.tile(n * [1, 0, 1] + [0, .15, 0], (2 * nu + 2, 1)), w, (.98, .98, .98, .12))
        w = [((i / nu - .5) * r / m + .3, s_) for s_ in (0, .17 / m) for i in range(nu + 1)]
        P.add(np.concatenate([ins, lo]), q, np.tile(n * .25 + [0, -1, 0], (2 * nu + 2, 1)), w, (.80, .80, .80, 0))
        s = np.cross(A, [0, 1, 0])                       # rib
        pts = [(r + .022, .040 + lift + .030, .002, .004), (r + .008, .040 + lift + .006, .013, .014)] + [(r + (r1 - r) * v, .040 + h * v ** 1.5 + lift * (1 - v) ** 1.6, .016, .015) for v in (.22, .60, 1)]
        V, N_, U = [], [], []
        for i, (rr, y, wd, hg) in enumerate(pts):
            p = c + A * rr + [0, y0 + y, 0]
            V += [p - s * wd - [0, .004, 0], p + [0, hg, 0], p + [0, hg, 0], p + s * wd - [0, .004, 0]]
            N_ += [-s * .8 + [0, .5, 0], -s * .4 + [0, .9, 0], s * .4 + [0, .9, 0], s * .8 + [0, .5, 0]]
            U += [(.02 * j / m + k * .2, i * .09 / m) for j in range(4)]
        P.add(V, [[i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4] for i in range(len(pts) - 1) for j in (0, 2)], N_, U, (1.12, 1.12, 1.10, .15))
        p = c + A * (r + .008) + [0, y0 + .040 + lift, 0]       # underside of the curl
        P.add([p - s * .013, p + s * .013, c + A * (r + .022) + [0, y0 + .040 + lift + .030, 0], c + A * r + [0, y0 + lift + .004, 0]], [[0, 1, 2], [0, 1, 3]], np.tile(A * 1.0 + [0, -.4, 0], (4, 1)), [(0, 0), (.026, 0), (.013, .03), (.013, -.03)], (.9, .9, .9, 0))


def stone_lantern(x, y, z):
    """Stout double-eaved garden lantern, carved with lotus rings; it fills its collision cylinder (r .36, 1.5 m high)"""
    P, I = mg.Pieces(), mg.Pieces()
    c = (x, y, z)
    carved(P, [(.356, -.06, .62), (.356, .066, 1.0), (.343, .084, 1.12), (.20, .088, .5)], 6, c, moss=.8, seed=1)
    carved(P, [(.325, .088, .34), (.205, .190, .34)], 12, c, rot=.13, seed=2)
    lotus(P, (.205, .205), (.336, .092), 12, c, 2.0)
    carved(P, [(.196, .195, .55), (.214, .207, .95), (.217, .228, 1.08), (.200, .246, .80), (.187, .290, 1.0), (.184, .345, 1.0), (.200, .356, 1.08), (.200, .378, 1.05), (.184, .390, .85), (.187, .440, 1.0), (.205, .485, .70)], 10, c, soft=True)
    carved(P, [(.205, .482, .34), (.322, .566, .34)], 12, c, rot=.13, seed=3)
    lotus(P, (.205, .478), (.334, .572), 12, c, 1.7, rot=math.pi / 12)
    carved(P, [(.300, .562, .55), (.347, .572, .95), (.350, .586, 1.05), (.350, .628, 1.05), (.336, .645, 1.18), (.27, .651, 1.0)], 6, c, moss=.55, seed=4)
    windowed(P, I, .287, .648, .968, c, .046, .046, .040, .034)
    stone_roof(P, c, .394, .962, .165, .262, .052, 5)
    carved(P, [(.262, 1.160, .6), (.264, 1.180, 1.05), (.246, 1.194, 1.1)], 6, c, moss=.5, seed=6)
    windowed(P, I, .243, 1.188, 1.318, c, .040, .026, .024, .012, blind=True)
    stone_roof(P, c, .352, 1.308, .135, .080, .046, 8)
    carved(P, [(.074, 1.470, .6), (.106, 1.490, 1.0), (.100, 1.508, 1.1), (.058, 1.516, .6), (.075, 1.534, .95), (.081, 1.554, 1.05), (.058, 1.580, 1.1), (0, 1.604, 1.15)], 8, c, soft=True, moss=.3)
    split(P, 'stone lantern', 'rock', lambda c: 'slan%d' % int((c[1] - 1.1) / .24), lms=1.6, fl=2)
    split(I, 'stone lantern openings', 'rock', lambda c: 'slin%d' % (c[1] > 2.2), lms=1.2, fl=0)
    G = Tinted(mg.Pieces(), WARM)                        # paper of the light box
    for k in range(6):
        a, b = k / 6 * 2 * math.pi, (k + 1) / 6 * 2 * math.pi
        r = .250
        v = [(x + math.sin(a) * r, y + .690, z + math.cos(a) * r), (x + math.sin(b) * r, y + .690, z + math.cos(b) * r), (x + math.sin(b) * r, y + .932, z + math.cos(b) * r), (x + math.sin(a) * r, y + .932, z + math.cos(a) * r)]
        nn = np.array([math.sin((a + b) / 2), 0, math.cos((a + b) / 2)])
        G.add(v, [[0, 1, 2, 3]], np.tile(nn, (4, 1)), [(.12, .10), (.88, .10), (.88, .90), (.12, .90)], (.9, .85, .8, 0))
    add(G.P.obj('stone lantern paper', M['paper'], lm='none', fl=2))
    FIXED.append(((x, y + .81, z), .3, 'stone'))


FIXED = []
HANG = []


def stele():
    lo, hi = np.array([-.95, 0, -5.65]), np.array([.95, 2.2, -5.15])
    c = (lo + hi) / 2
    rng = np.random.default_rng(71)
    P, C = mg.Pieces(), mg.Pieces()

    def block(x0, x1, y0, y1, z0, z1, bev, g, moss=.6, P=P, m=1.7):
        o = geo.box('b', (x0, y0, z0), (x1, y1, z1), M['slab'], bev, m, off=tuple(rng.random(2)))
        pos, nr = geo.corners(o)
        uv = np.empty(len(o.data.loops) * 2, np.float32)
        o.data.uv_layers['UV'].data.foreach_get('uv', uv)
        f, i = [], 0
        for p in o.data.polygons:
            f.append(list(range(i, i + len(p.vertices))))
            i += len(p.vertices)
        t = np.concatenate([np.full((len(pos), 3), g) * (.75 + .25 * np.clip(pos[:, 1:2] / .3, 0, 1)), np.clip(nr[:, 1:2], 0, 1) * moss + .12], 1)
        P.add(pos, f, nr, uv.reshape(-1, 2), t)
        geo.remove(o)
    block(-.97, .97, 0, .20, -5.68, -5.12, .022, .95)
    block(-.93, .93, .20, .36, -5.645, -5.155, .02, 1.05)
    # slab with shouldered top
    out = [(-.86, .36), (.86, .36), (.87, 1.86), (.82, 1.995), (.70, 2.06), (.60, 2.075), (.50, 2.155), (.25, 2.20), (0, 2.215), (-.25, 2.20), (-.50, 2.155), (-.60, 2.075), (-.70, 2.06), (-.82, 1.995), (-.87, 1.86)]
    q = np.array(out)
    k = len(q)
    e = np.roll(q, -1, 0) - np.roll(q, 1, 0)
    e /= np.linalg.norm(e, axis=1, keepdims=True)
    on = np.stack([e[:, 1], -e[:, 0]], 1)
    for side in (1, -1):
        zf, zb = c[2] + side * .205, c[2] + side * .18
        inn = mg.offset(q, .028)
        v = np.concatenate([np.stack([inn[:, 0], inn[:, 1], np.full(k, zf)], 1), np.stack([q[:, 0], q[:, 1], np.full(k, zb)], 1)])
        nn = np.concatenate([np.tile([0, 0, side], (k, 1)), np.stack([on[:, 0] * .7, on[:, 1] * .7, np.full(k, side * .7)], 1)])
        f = [list(range(k))] + [[k + i, k + (i + 1) % k, (i + 1) % k, i] for i in range(k)]
        if side < 0:
            f = [x[::-1] for x in f]
        uv = np.stack([side * v[:, 0] / 1.72 + .5, (v[:, 1] - .36) / 1.86 + .0], 1)
        C.add(v, f, nn, uv, np.concatenate([np.ones((2 * k, 3)), np.concatenate([np.zeros(k), np.clip(on[:, 1], 0, 1) * .9])[:, None]], 1))
    v = np.concatenate([np.stack([q[:, 0], q[:, 1], np.full(k, c[2] + .18)], 1), np.stack([q[:, 0], q[:, 1], np.full(k, c[2] - .18)], 1)])
    nn = np.tile(np.stack([on[:, 0], on[:, 1], np.zeros(k)], 1), (2, 1))
    f = [[k + i, k + (i + 1) % k, (i + 1) % k, i] for i in range(k)]
    if np.dot(np.cross(v[f[1][1]] - v[f[1][0]], v[f[1][2]] - v[f[1][0]]), nn[1]) < 0:
        f = [x[::-1] for x in f]
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    P.add(v, f, nn, np.stack([np.tile(d, 2), v[:, 2]], 1) / 1.7, np.concatenate([np.ones((2 * k, 3)), np.clip(nn[:, 1:2], 0, 1) * .9], 1))
    split(P, 'stele stone', 'slab', 'stele', lms=1.2, fl=2)
    split(C, 'stele face', 'carve', 'stele', lms=1.2, fl=2)
    X, Q = mg.Pieces(), Tinted(mg.Pieces(), WARM)        # three oil lamps somebody left before it
    for x, z, k in ((-.52, -4.60, 1.0), (.06, -4.52, 1.15), (.58, -4.64, .92)):
        lathe(X, [(.030 * k, .0), (.052 * k, .030 * k), (.047 * k, .031 * k), (0, .020 * k)], 7, (x, .008, z), (.115, .070, .050), rng.uniform(0, 1))
        a = rng.uniform(0, 3.1)
        for b in (a, a + math.pi / 2):
            c_, s_ = math.cos(b), math.sin(b)
            v = [(x + c_ * u * k, .008 + y * k, z + s_ * u * k) for u, y in ((0, .024), (.0105, .040), (.0065, .058), (0, .082), (-.0065, .058), (-.0105, .040))]
            Q.add(v, [[0, 1, 2, 3, 4, 5]], np.tile([-s_, 0, c_], (6, 1)), [(.5, .42), (.56, .46), (.54, .5), (.5, .54), (.46, .5), (.44, .46)], (1, 1, .9, 0))
    add(X.obj('oil lamps', M['trim'], lm='none', near=1, fl=0))
    add(Q.P.obj('oil lamp flames', M['paper'], lm='none', fl=2))
    FIXED.append(((.03, .15, -4.59), .15, 'oil'))


# ------------------------------------------------------------------ hanging lanterns

def lathe(P, prof, n, center=(0, 0, 0), tint=(1, 1, 1), rot=0.0, strand=0.0):
    """Turned shape with shared vertices, for small untextured parts: prof = [(radius, y), ...] from bottom to top.
    strand = difference between neighbouring stripes from top to bottom (threads of silk)"""
    a = np.arange(n) / n * 2 * math.pi + rot
    V, N_, F, rows = [], [], [], []
    q = np.array(prof, float)
    d = np.gradient(q, axis=0)
    for (r, y), (dr, dy) in zip(q, d):
        rows.append(range(len(V), len(V) + (1 if r < 1e-6 else n)))
        if r < 1e-6:
            V.append((0, y, 0))
            N_.append((0, -np.sign(dr) or 1, 0))
        else:
            for b in a:
                V.append((math.sin(b) * r, y, math.cos(b) * r))
                N_.append((math.sin(b) * dy, -dr, math.cos(b) * dy))
    for r0, r1 in zip(rows[:-1], rows[1:]):
        for k in range(n):
            f = [r0[k % len(r0)], r0[(k + 1) % len(r0)], r1[(k + 1) % len(r1)], r1[k % len(r1)]]
            f = [v for j, v in enumerate(f) if v != f[j - 1]]
            F.append(f)
    k = np.concatenate([[1.0] if len(r) == 1 else 1 + strand * (-1.0) ** np.arange(n) for r in rows])
    P.add(np.array(V) + center, F, N_, np.zeros((len(V), 2)), np.concatenate([k[:, None] * tint, np.zeros((len(V), 1))], 1))


class Tinted:
    """Pieces that receive everything in one colour"""

    def __init__(self, P, c):
        self.P, self.c = P, np.array([*c, 1.0])

    def add(self, v, f, n, uv, t):
        self.P.add(v, f, n, uv, np.broadcast_to(np.asarray(t, float), (len(v), 4)) * self.c)


LACQUER, SILK, GOLD = (.021, .0085, .0055), (.105, .0066, .0050), (.30, .17, .055)      # dark, because the lamp is a hand away


def lantern_mesh(paper, lamp):
    """One hexagonal paper lantern, hanging point of the cage at the origin. Everything has the material of the paper, so that it takes one
    draw call: the light on frame and tassels, nearly all of it from the lamp inside, is painted on them. paper, lamp = colours"""
    X, panels = mg.Pieces(), []
    W, S, G = Tinted(X, LACQUER), Tinted(X, SILK), Tinted(X, GOLD)
    rings = [(.128, 0.0), (.212, -.165), (.120, -.43)]
    a = np.arange(6) / 6 * 2 * math.pi

    def pt(r, y, k):
        return np.array([math.sin(a[k % 6]) * r, y, math.cos(a[k % 6]) * r])

    def bar(p, q, r, mat_=W, t=(1, 1, 1)):               # three sides: the fourth lies against the paper
        p, q = np.asarray(p, float), np.asarray(q, float)
        d = q - p
        L = np.linalg.norm(d)
        d /= L
        s = np.cross(d, [0, 1, .01])
        s /= np.linalg.norm(s)
        b = np.cross(d, s)
        an = np.arange(4) / 4 * 2 * math.pi + math.pi / 4
        o = np.cos(an)[:, None] * s + np.sin(an)[:, None] * b
        v = np.concatenate([p + o * r, q + o * r])
        away = (p + q) * [1, 0, 1]
        back = min(range(4), key=lambda i: (o[i] + o[(i + 1) % 4]) @ away)
        f = [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4) if i != back]
        if np.dot(np.cross(v[f[0][1]] - v[f[0][0]], v[f[0][2]] - v[f[0][0]]), o[f[0][0]] + o[f[0][1]]) < 0:
            f = [x[::-1] for x in f]
        uv = np.concatenate([np.stack([an / 6.28 * .1, np.zeros(4)], 1), np.stack([an / 6.28 * .1, np.full(4, L / .7)], 1)])
        mat_.add(v, f, np.concatenate([o, o]), uv, (*t, 0))
    for (r0, y0), (r1, y1), v1, v0 in ((rings[0], rings[1], 1.0, .64), (rings[1], rings[2], .64, .0)):
        for k in range(6):
            v = np.array([pt(r1 * .985, y1, k), pt(r1 * .985, y1, k + 1), pt(r0 * .985, y0, k + 1), pt(r0 * .985, y0, k)])
            n = np.cross(v[1] - v[0], v[2] - v[0])
            w0, w1 = r1 / .212 / 2, r0 / .212 / 2
            panels.append((v, np.tile(n / np.linalg.norm(n), (4, 1)), [(.5 - w0, v0), (.5 + w0, v0), (.5 + w1, v1), (.5 - w1, v1)]))
            bar(pt(r0, y0, k), pt(r1, y1, k), .0075)
    for r, y in rings:
        for k in range(6):
            bar(pt(r, y, k), pt(r, y, k + 1), .0095)
    # lid, hanger, base
    hexring(W, [(.060, .055), (.150, .012), (.150, -.004)][::-1], m=.7, center=(0, 0, 0))
    hexring(W, [(.0, -.464), (.085, -.458), (.135, -.4405)], m=.7)      # covers the lowest bars
    lathe(S, [(.011, .05), (.011, 1.0)], 4)              # cord, cut to length by the caller
    lathe(G, [(.030, .045), (.034, .072), (.018, .10), (0, .105)], 6)
    # knot and tassel below
    for s_ in (1, -1):
        for (cx, cy, r) in ((.022, -.505, .018), (0, -.485, .016), (0, -.527, .016)):
            lathe(G, [(0, -r), (r, 0), (0, r)], 4, (s_ * cx, cy, 0))
    silk = []

    def tassel(prof, n, at):
        a = len(X.T)
        lathe(S, prof, n, at)
        silk.append((slice(a, len(X.T)), at, prof[0][1], prof[-1][1]))
    tassel([(0, -.862), (.037, -.86), (.030, -.66), (.017, -.60), (.024, -.585), (.018, -.545)], 8, (0, 0, 0))
    for k in (1, 3, 5):
        p = pt(.214, -.165, k)
        tassel([(.012, -.378), (.012, -.27), (.006, -.25), (.004, -.01)], 4, tuple(p))
        lathe(G, [(0, -.262), (.012, -.25), (0, -.238)], 4, tuple(p))
    at, uv = np.concatenate(X.F), (.5, .32)              # brightest spot of the picture
    v, n = np.concatenate(X.V)[at], np.concatenate(X.N)[at]
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    d = np.array([0, -.2, 0]) - v
    q = (d * d).sum(1, keepdims=True)
    e = lamp / 2 / (q + .05) * (np.maximum((n * d).sum(1, keepdims=True) / np.sqrt(q + 1e-4), 0) * .9 + .1)      # like a lamp in the game
    turn = math.radians(LTURN)
    m = np.array([MOON[0] * math.cos(turn) - MOON[2] * math.sin(turn), MOON[1], MOON[0] * math.sin(turn) + MOON[2] * math.cos(turn)])
    e = e + np.array([.08, .07, .11]) * (.7 + .3 * n[:, 1:2]) + np.array(MOONCOL) * .5 * np.maximum(n @ m, 0)[:, None]
    pic = img.load(os.path.join(mat.OUT, B + 'paper_a.jpg'))                                                   # linear, first row on top
    r, c = int((1 - uv[1]) * len(pic)), int(uv[0] * len(pic))
    pic = pic[r - 3:r + 3, c - 3:c + 3].mean((0, 1))
    T, U, pic = np.array(X.T), np.tile(uv, (len(at), 1)), np.tile(pic, (len(at), 1))
    for k, c, y0, y1 in silk:                            # a quarter of the way round shows all threads, then they run back
        x, y, z = (v[k] - c).T
        a = np.where(np.hypot(x, z) < 1e-6, .5, np.abs((np.arctan2(x, z) / (math.pi / 2) + 5) % 2 - 1))
        U[k] = np.stack([a, (y - y0) / (y1 - y0)], 1) * np.subtract(mt.THREADS[2:], mt.THREADS[:2]) + mt.THREADS[:2]
        pic[k] = .72
    X.T = np.concatenate([T[:, :3] * e * 4 / (GLOW * pic), T[:, 3:]], 1).tolist()
    X.U = U.tolist()
    for v, n, u in panels:
        X.add(v, [[0, 1, 2, 3]], n, u, (*paper, 0))
    return X


LTURN = 17.0                                             # all lanterns alike: repeated numbers cost nothing in the packed file


def lantern(i, x, y, z, drop, size=1.0, violet=False):
    """Lantern i: centre of the light at (x, y, z), hanging `drop` metres below its pivot"""
    rng = np.random.default_rng(300 + i)
    g = rng.uniform(.88, 1.1)
    X = lantern_mesh((COOL if violet else WARM) * (g, g * rng.uniform(.93, 1.02), g * (1 if violet else rng.uniform(.88, 1.0))), VIOLET if violet else LAMP)
    piv = np.array([x, y + .20 * size + drop, z])
    X.V = [np.where(v[:, 1:2] > .9, v * [size, 0, size] + [0, drop, 0], v * size) for v in X.V]                  # cord reaches the pivot
    shade = i in (0, 1, 3, 8, 9)                         # no moonlight comes there, so no shadow either
    o = X.obj('lantern%d' % i, M['paper'], kind='dyn:lantern%d' % i, fl=2 if shade else 3)
    geo.xform(o, (x, y + .20 * size, z), LTURN)
    geo.freeze(o)
    add(o)
    HANG.append({'i': i, 'p': (x, y, z), 'pivot': [float(v) for v in piv], 'len': float(drop + .2 * size), 'r': .22 * size, 'c': [float(c) for c in (VIOLET if violet else LAMP) * (.55 if i < 2 else 1.0)]})


PINK, ROSE, WHITE, CREAM = (1, .67, .61), (1, .56, .54), (1, .89, .78), (1, .85, .70)      # warm, because moonlight turns them blue again
EYES = np.array([(0, 1.6, 13), (0, 1.6, -13), (0, 1.6, 11.5), (0, 1.6, 8.0), (0, 1.6, 2.5), (-3, 1.6, 0), (3, 1.6, 0), (0, 1.6, -3), (-3, 1.6, -7), (3, 1.6, -7), (0, 1.6, -11.5), (-7, 1.6, 8.5), (7, 1.6, 8.5), (-7.5, 1.6, -1.5), (7.5, 1.6, -1.5), (-7.5, 1.6, -7), (7.5, 1.6, -7)])
TREES = [                                                # trunk x, z (blueprint), colour, crown radius, crown top, seed, extra cloud pads (centre, half size)
    (-5.0, 6.0, WHITE, 2.35, 5.3, 1, [((-2.7, 3.55, 7.9), (.8, .36, .7)), ((-3.1, 3.7, 4.3), (.7, .36, .6))]),
    (5.0, 6.0, PINK, 2.35, 5.1, 2, [((2.75, 3.6, 7.7), (.8, .36, .7)), ((3.3, 3.6, 4.2), (.7, .36, .6))]),
    (-10.77, 10.0, ROSE, 2.5, 5.6, 3, [((-8.3, 3.7, 9.2), (.8, .38, .7))]), (10.77, 10.0, WHITE, 2.5, 5.7, 4, [((8.4, 3.7, 9.0), (.8, .38, .7))]),
    (-10.73, -4.62, PINK, 2.3, 5.2, 5, [((-8.6, 3.6, -3.4), (.75, .36, .7))]), (10.73, -4.62, WHITE, 2.3, 5.3, 6, [((8.7, 3.6, -3.5), (.75, .36, .7))]),
    (-6.16, -13.53, WHITE, 2.3, 5.4, 7, [((-3.9, 3.65, -12.0), (.75, .36, .7))]), (6.16, -13.53, ROSE, 2.3, 5.2, 8, [((4.0, 3.65, -11.9), (.75, .36, .7))]),
    (-12.28, 2.62, CREAM, 2.0, 4.9, 9, [((-10.0, 3.6, 1.6), (.7, .34, .6))]), (12.28, 2.62, PINK, 2.0, 4.9, 10, [((10.0, 3.6, 1.6), (.7, .34, .6))])]
PUFF = np.array(MOON) * 1.7                              # normals of a crown lean towards the moon: soft light round the cloud
SKEL = []


def moon_window(card):
    """no blossoms before the moon for somebody who enters from the south"""
    a, e = math.radians(AZ), math.radians(DISC)
    m = np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])
    for eye, deg in (((0, 1.62, 13), 8.0), ((0, 1.62, 10.5), 6.0)):
        d = card['pos'] + np.asarray(card['dir']) * card['h'] * .4 - eye
        if d @ m > math.cos(math.radians(deg)) * np.linalg.norm(d):
            return False
    return True


def wood(T, seed, **k):
    """Trunk and boughs, which the mirror shows, smaller limbs, and the thin ones that have no light map of their own"""
    P, N, Q = mg.Pieces(), mg.Pieces(), mg.Pieces()
    tr.bark_mesh(P, T, seed, mid=N, thin=Q, **k)
    add(P.obj('plum%d wood' % seed, M['bark'], lm='none', tube=1, fl=2))
    add(N.obj('plum%d boughs' % seed, M['bark'], lm='none', tube=1, fl=0))
    add(Q.obj('plum%d limbs' % seed, M['bark'], lm='none', near=1, fl=0))


def trees():
    """Ten old plum trees on the beds and framing trees behind both spawns"""
    cells = tr.plum_atlas(B + 'plum')
    n = 0
    for x, z, col, R, H, seed, extra in TREES:
        T = tr.grow((x, 1.14, z), seed, R=R, H=H, y1=2.74, pads=8, limbs=extra, twigs=17)
        SKEL.append(T)
        wood(T, seed, limit=(x, z, .355, 2.62))
        it, c = tr.crown_cards(T, cells, seed, col, 1.40, extra=.47, eyes=EYES, keep=moon_window)
        add(cards.place('plum%d crown' % seed, it, M['plum'], puff=(c - PUFF, .9), fl=2))
        n += len(it)
    for x, z, col, seed, pads_ in [(-4.4, 17.1, WHITE, 21, [((-3.2, 4.6, 14.6), (1.0, .45, .9)), ((-1.9, 4.0, 11.9), (.95, .40, .8)), ((.35, 3.75, 8.7), (.95, .30, .7)), ((-3.9, 4.2, 12.2), (.9, .42, .8)), ((-6.4, 4.9, 15.6), (1, .5, .9))]),
                                   (4.6, -17.2, PINK, 22, [((3.3, 4.6, -14.7), (1.0, .45, .9)), ((1.8, 4.1, -12.4), (.95, .42, .8)), ((.95, 4.0, -11.0), (.8, .38, .7)), ((6.6, 5.0, -16.6), (1, .5, .9))])]:
        T = tr.grow((x, -.05, z), seed, R=2.4, H=6.4, y1=2.7, pads=5, limbs=pads_, twigs=16, r0=.33, bulk=2.2, lean=(.3 * np.sign(-x), .4 * np.sign(-z)), reach=6)
        SKEL.append(T)
        wood(T, seed, rmin=.022)                         # finer twigs, because they hang close to the eye
        it, c = tr.crown_cards(T, cells, seed, col, 1.40, extra=.6, eyes=EYES, keep=moon_window)
        add(cards.place('plum%d crown' % seed, it, M['plum'], puff=(c - PUFF, .9), fl=2))
        n += len(it)
    log('trees', n, 'cards')


CORD = .70


def hook(x, y, z, tol=1.2):
    """Place on a limb, as it is drawn, that can carry a lantern near (x, z), above y: point on its axis and radius"""
    for e in (0, .12, .24):                              # first at the wanted height, then a little off it
        best, bc = None, tol
        for p, r, trunk in [q for T in SKEL for q in T.lines]:
            if trunk or len(p) < 3:
                continue
            t = np.arange(0, len(p) - 1.95, .1)          # not on the pointed end
            q, s = np.stack([np.interp(t, np.arange(len(p)), p[:, i]) for i in range(3)], 1), np.interp(t, np.arange(len(p)), r)
            ok = (q[:, 1] > y + CORD + .10 - e) & (q[:, 1] < y + CORD + .42 + e)
            d = np.where(ok, np.hypot(q[:, 0] - x, q[:, 2] - z) + .3 * np.abs(q[:, 1] - y - CORD - .22), 9)
            i = int(d.argmin())
            if d[i] < bc:
                best, bc = (q[i], s[i]), d[i]
        if best:
            return best


def lanterns():
    spots = [(-3.0, 2.60, -8.16, CORD), (3.0, 2.60, -8.16, CORD),        # brackets beside the moon gate
             (-3.0, 2.50, 4.5, 0), (3.2, 2.42, 4.4, 0),                  # on the trees by the south bank path
             (-10.0, 2.45, 1.6, 0), (10.0, 2.50, 1.6, 0),                # over the stream
             (-8.7, 2.45, -3.5, 0), (8.8, 2.40, -3.6, 0),
             (-3.95, 2.45, -12.1, 0), (4.05, 2.50, -12.0, 0),
             (-2.7, 2.45, 7.9, 0)]                               # near the south spawn, before the dark side of the rock
    for i, (x, y, z, d) in enumerate(spots):
        size = 1.08
        if not d:
            h = hook(x, y, z)
            if h is None:
                raise RuntimeError('lantern %d finds no limb' % i)
            p, r = h
            x, z, d = float(p[0]), float(p[2]), CORD
            y = float(p[1] - r * .8 - .20 * size - d)
            log('lantern', i, 'hangs at %.2f %.2f %.2f, cord %.2f' % (x, y, z, d))
        lantern(i, x, y, z, d, size, violet=i in (5, 6))
    for i in (0, 1):                                     # wrought brackets on the gate
        h = HANG[i]
        x, y, z = h['pivot']
        tb = geo.tube('b', [(x, y - .30, -8.905), (x, y - .04, -8.86), (x, y + .055, -8.66), (x, y + .03, z - .02), (x, y - .01, z), (x, y - .035, z + .02)], [.017, .017, .016, .014, .012, .009], M['wood'], 6, m=.7, lm='+z', lmg='wall', fl=0)
        geo.settint(tb, (.35, .33, .36, 0))
        add(tb)


def lamps():
    """The lights that belong to the lanterns (also exported for fighters)"""
    out = []
    for h in HANG:
        rend.lamp(h['p'], tuple(h['c']), .10)
        out.append(dict(p=[round(float(v), 3) for v in h['p']], c=[round(float(v), 3) for v in h['c']], r=7.5, fl=.22, n='lantern'))
    for p in STAND:                                      # a faint pool on the coping, for the baked light only
        rend.lamp(p, tuple(LAMP * .10), .08)
        out.append(dict(p=[round(float(v), 3) for v in p], c=[round(float(v), 3) for v in LAMP * .10], r=2.0, fl=.2, n='oil'))
    for p, k, n in FIXED:
        rend.lamp(p, tuple(LAMP * k), .10)
        out.append(dict(p=[round(float(v), 3) for v in p], c=[round(float(v), 3) for v in LAMP * k], r=7.0, fl=.3, n=n))
    return out


# ------------------------------------------------------------------ surroundings

def standing_lantern(X, Q, x, y, z, k, turn):
    """Little six-sided lantern with a pointed roof standing at (x, y, z), 0.42 m high"""
    W = Tinted(X, LACQUER)
    lathe(W, [(.125 * k, 0), (.125 * k, .030 * k), (.105 * k, .045 * k)], 6, (x, y, z), (1.5, 1.4, 1.4), rot=turn)
    a = np.arange(7) / 6 * 2 * math.pi + turn
    for j in range(6):
        b, c, r = a[j], a[j + 1], .098 * k
        v = np.array([(math.sin(q) * r, h, math.cos(q) * r) for q, h in ((b, .04 * k), (c, .04 * k), (c, .27 * k), (b, .27 * k))])
        n = np.array([math.sin((b + c) / 2), 0, math.cos((b + c) / 2)])
        Q.add(v + [x, y, z], [[0, 1, 2, 3]], np.tile(n, (4, 1)), [(.16, .12), (.84, .12), (.84, .92), (.16, .92)], (.95, .86, .76, 0))
    lathe(W, [(.10 * k, .262 * k), (.165 * k, .258 * k), (.160 * k, .278 * k), (.060 * k, .335 * k), (.022 * k, .355 * k), (.030 * k, .385 * k), (0, .42 * k)], 6, (x, y, z), (1.5, 1.4, 1.4), rot=turn)
    STAND.append((x, y + .16 * k, z))


STAND = []


def low_wall():
    """Dry stone wall around the court, just outside the playing field; open where the stream enters and leaves"""
    rng = np.random.default_rng(83)
    W, C = mg.Pieces(), mg.Pieces()
    runs = []
    for s in (-1, 1):
        for z0, z1 in ((2.75, 16.5), (-16.5, -2.75)):
            runs.append(((s * 14.13, z0), (s * 14.13, z1), (-s, 0)))
        runs.append(((-14.5, s * 16.2), (14.5, s * 16.2), (0, -s)))
    for a, b, inn in runs:
        a, b, inn = np.array(a), np.array(b), np.array(inn, float)
        L = np.linalg.norm(b - a)
        e = (b - a) / L
        n = int(L / 1.25)
        off = rng.random(2)
        V, N_, U, T = [], [], [], []
        top = lambda u: .80 + .10 * float(mg.noise2(a[0] + e[0] * u, a[1] + e[1] * u, 3.1, 84, 2))
        for i in range(n + 1):
            u = L * i / n
            for j, f in enumerate((0, .5, 1)):
                h = top(u) * f
                w = mg.noise2(u * 1.3 + a[0], h * 1.7 + a[1], .6, 85) * .035 + .05 * (1 - f)
                p = a + e * u + inn * w
                V.append((p[0], h - .03, p[1]))
                N_.append((inn[0], .1, inn[1]))
                U.append((u / 1.9 + off[0], h / 1.9 + off[1]))
                g = (.66 + .34 * f) * (1 + .22 * mg.noise2(u, h, .9, 86))
                T.append((g, g, g * 1.02, np.clip(.45 + mg.noise2(u, h, .7, 87), 0, 1)))
        f = [[i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1] for i in range(n) for j in range(2)]
        V = np.array(V)
        if np.cross(V[f[0][1]] - V[f[0][0]], V[f[0][2]] - V[f[0][0]]) @ np.array([inn[0], 0, inn[1]]) < 0:
            f = [q[::-1] for q in f]
        W.add(V, f, N_, U, np.array(T))
        u = 0
        while u < L - .02:
            l = min(rng.uniform(.85, 1.55), L - u)
            if L - u - l < .5:
                l = L - u
            o0, o1 = rng.uniform(.03, .09), rng.uniform(-.48, -.38)
            q = np.array([a + e * (u + .006) + inn * o0, a + e * (u + l - .006) + inn * o0, a + e * (u + l - .006) + inn * o1, a + e * (u + .006) + inn * o1])
            q = np.stack([q[:, 0], -q[:, 1]], 1)
            if mg.area(q) < 0:
                q = q[::-1]
            g = float(np.exp(rng.normal(0, .18)))
            h = max(top(u), top(u + l)) + .10 + rng.normal(0, .012)
            mg.slab(C, mg.roughen(q, rng, (-.03, .07), .02, 1.0), h, .035, .16, 1.7, rng, (g, g, g * 1.02), rng.uniform(.5, 1), rng.uniform(.15, .75), rng.normal(0, .02, 2),
                    crisp=lambda ox, oz: ox * inn[0] + oz * inn[1] > .4 * math.hypot(ox, oz))
            u += l
    X, Q = mg.Pieces(), Tinted(mg.Pieces(), WARM)        # small lanterns somebody has put on the wall for the festival
    for i, (x, z) in enumerate([(-14.13, 5.1), (-14.13, 12.7), (-14.13, -6.9), (-14.13, -13.8), (14.13, 4.5), (14.13, 11.6), (14.13, -8.3), (14.13, -14.7), (-8.3, 16.2), (8.7, 16.2), (-2.2, -16.2), (1.95, -16.2)]):
        near = [float(v[:, 1].max()) for v in C.V if v[:, 0].min() < x + .06 and v[:, 0].max() > x - .06 and v[:, 2].min() < z + .06 and v[:, 2].max() > z - .06]
        standing_lantern(X, Q, x + (.08 if x > 0 else -.08) * (abs(x) > 14), max(near) - .012, z, rng.uniform(.9, 1.15), rng.uniform(0, 1))
    add(X.obj('wall lantern trim', M['trim'], lm='none', near=1, fl=0))
    add(Q.P.obj('wall lantern paper', M['paper'], lm='none', fl=2))
    key = lambda c: 'low' + ('E' if c[0] > 14.0 and abs(c[2]) < 16.0 else 'W' if c[0] < -14.0 and abs(c[2]) < 16.0 else '') + ('S' if c[2] > 0 else 'N')
    split(W, 'low wall', 'wall', key, lms=.5, floor=on_floor, fl=2)
    split(C, 'low wall coping', 'slab', key, lms=.5, floor=on_floor, fl=2, under=False)


def beyond():
    """Ground outside the wall: planted rim, then a drop into the mist; cascade in the west, outflow in the east"""
    rng = np.random.default_rng(89)
    P = []
    hx, hz = 14.35, 16.35
    per = [(-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)]
    pts, nrm = [], []
    for i in range(4):
        a, b = np.array(per[i]), np.array(per[(i + 1) % 4])
        e = (b - a) / np.linalg.norm(b - a)
        nn = np.array([e[1], -e[0]])
        k = 15
        for j in range(k):
            pts.append(a + (b - a) * j / k)
            nrm.append(nn if j else nn + np.array([e[1], -e[0]]) * 0 + _corner(per, i))
    pts, nrm = np.array(pts), np.array(nrm)
    ds = [0, 1.4, 3.0, 4.8, 7.0, 10.5, 16]
    V = []
    for d in ds:
        for p, nn in zip(pts, nrm):
            q = p + nn * d
            y = -.05 + .30 * float(mg.noise2(q[0], q[1], 3.2, 90, 3)) * min(1, d / 1.5) + .12 * min(1, d / 2)
            y -= .16 * max(0, d - 4.0 - 1.2 * float(mg.noise2(q[0], q[1], 5, 91))) ** 1.75
            if abs(q[1]) < 3.4 and abs(q[0]) > 14:
                c = 1 - np.clip((abs(q[1]) - 2.0) / 1.4, 0, 1)
                c = c * c * (3 - 2 * c)
                y = y * (1 - c) + c * (-.50 - .02 * d if q[0] > 0 else -.45 + min(1.45, d * .42) * (1 + .5 * float(mg.noise2(q[0], q[1], 1.6, 94, 2))))
            V.append((q[0], y, q[1]))
    V = np.array(V)
    n = len(pts)
    F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(len(ds) - 1) for i in range(n)]
    if np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]])[1] < 0:
        F = [q[::-1] for q in F]
    uv = np.stack([V[:, 0] + .9 * V[:, 1], -V[:, 2] + .9 * V[:, 1]], 1)[np.array(F).ravel()]      # sheared, so that steep banks are not streaked
    o = geo.mesh('slopes', V, F, M['earth'], uv=uv, smooth=180, lm='top', lmg='slopes', lms=.13, fl=0)
    geo.settint(o, lambda p, n_: np.concatenate([np.clip(.62 + mg.noise2(p[:, 0], p[:, 2], 1.7, 92) * .45, .25, 1)[:, None] * [1, 1, 1], np.zeros((len(p), 1))], 1))
    add(o)
    R = mg.Pieces()
    rocks = [  # cascade in the west: id part, position, size, turn
        (6, (-15.3, -.45, -2.75), (1.7, 1.25, 1.5), .3), (0, (-15.4, -.45, 2.7), (1.9, 1.15, 1.4), 1.9), (3, (-15.55, -.45, -.9), (1.3, .62, 1.5), .9), (5, (-15.6, -.45, .75), (1.4, .58, 1.6), 2.4),
        (6, (-16.9, -.2, -1.7), (1.9, 1.35, 1.8), 1.2), (4, (-16.8, -.2, 1.6), (1.7, 1.30, 1.7), 4.0), (2, (-17.0, -.1, .0), (1.6, 1.05, 1.7), .2), (0, (-18.4, 0, -.9), (2.2, 1.8, 2.0), 2.8), (3, (-18.5, 0, 1.2), (2.0, 1.75, 2.0), 5.1),
        (3, (-16.3, -.15, -4.1), (2.3, 1.35, 1.7), .7), (0, (-18.3, -.1, -3.9), (2.6, 1.75, 2.1), 2.2), (5, (-17.2, -.2, -5.3), (1.5, .85, 1.3), 4.4), (4, (-16.5, -.15, 4.1), (2.2, 1.30, 1.7), 3.6), (6, (-17.7, -.15, -2.7), (1.7, 1.55, 1.6), 3.3),      # shoulders of the rise
        (5, (15.3, -.5, -2.6), (1.7, 1.05, 1.4), 2.0), (2, (15.2, -.5, 2.65), (1.6, 1.15, 1.4), .7), (4, (15.7, -.5, -.6), (1.2, .52, 1.3), 1.1), (3, (15.8, -.5, .9), (1.3, .50, 1.4), 3.1)]
    for i, (k, p, s, r) in enumerate(rocks):
        mg.put_rock(R, 'rock_moss_set_02', k, 112, p, s, r, 2.1, (.85, .87, .9), .9, .06, 400 + i)
    for i in range(16):                                  # boulders on the rim
        q = pts[rng.integers(n)]
        d = q + nrm[0] * 0
        u = q * (1 + rng.uniform(.10, .24))
        if abs(u[1]) < 3.6:
            continue
        s = rng.uniform(.8, 1.9)
        mg.put_rock(R, 'rock_moss_set_02', int(rng.integers(7)), 44, (u[0], -.1, u[1]), (s, s * rng.uniform(.5, .9), s * rng.uniform(.7, 1.1)), rng.uniform(0, 6), 2.1, (.85, .87, .9), .95, .15, 440 + i)
    add(R.obj('outer rocks', M['rock'], lm='top', lmg='slopes', lms=.13, fl=0))
    cascade(R, V, F)


FEET = [(-14.95, -.50, .40, .30), (-14.93, .30, .34, .24), (-14.82, -1.40, .20, .18), (-15.08, 1.42, .18, .14)]      # spray where the ribbons meet the stream: x, z, radius, rate


def cascade(R, V, F):
    """Ribbons of water that find their way over the outer rocks R and the slope (V, F) down to the stream"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    t = BVHTree.FromPolygons(np.concatenate(R.V + [V]).tolist(), [list(map(int, f)) for f in R.F] + [[int(i) + R.k for i in f] for f in F])

    def top(x, z):
        h = t.ray_cast(Vector((x, 5, z)), Vector((0, -1, 0)))[0]
        return -1.0 if h is None else h.y
    P = mg.Pieces()
    for i, (z0, w0, u0, u1, x) in enumerate(((-.55, .84, .0, .5, -18.3), (.30, .70, .5, .8, -18.1), (1.42, .36, .8, 1.0, -17.2), (-1.38, .42, .5, .8, -17.2))):
        path, y, v, dt = [], None, 0.0, .05 / .75
        while x < -14.2:
            z = z0 + .10 * float(mg.noise2(x * .9, i * 5.0, 1.0, 95, 2))
            h = float(np.median([top(x, z + k * w0) for k in (-.32, 0, .32)])) + .045
            if y is None:
                y = h
            v += 9.8 * dt
            n = max(y - v * dt, min(h, y))
            if n > y - v * dt + 1e-6:
                v = 0.0
            y = n
            path.append((x, y, z))
            if y < -.10:
                break
            x += .05
        p = np.array(path)
        p[1:-1] = p[1:-1] * .5 + (p[:-2] + p[2:]) * .25
        s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        g = np.gradient(p, axis=0)
        g /= np.linalg.norm(g, axis=1, keepdims=True)
        k = tr._corners(p, np.full(len(p), .022))
        steep = np.clip(-g[:, 1] * 1.25, 0, 1)
        rows = []
        for a in k:
            w = w0 * (.80 + .28 * steep[a] + .22 * float(mg.noise2(s_[a] * 1.7, i * 3.0, .8, 96)))
            n = np.array([-g[a, 1], g[a, 0], 0])
            c = .34 + .66 * steep[a]
            for e in (-1, 0, 1):
                q = p[a] + [0, 0, e * w / 2] - n * .03 * abs(e)
                if e:                                    # the edges lie on the stones beside it
                    q[1] = np.clip(top(q[0], q[2]) + .02, q[1] - .16, q[1])
                rows.append((q, n + [0, 0, .4 * e], ((u0 + u1) / 2 + e * (u1 - u0) / 2, -s_[a] / 1.15), (c, c, c, 0)))
        for a in range(0, len(k) - 1, 3):                # short pieces, each finds its own light
            q = rows[a * 3:(a + 4) * 3]
            P.add(np.array([r[0] for r in q]) + [.0004 * (a // 3 % 2), 0, 0], [[r * 3 + c, r * 3 + c + 1, r * 3 + c + 4, r * 3 + c + 3] for r in range(len(q) // 3 - 1) for c in (0, 1)],
                  [r[1] for r in q], [r[2] for r in q], [r[3] for r in q])
    add(P.obj('falls', M['falls'], lm='point', fl=2))
    log('cascade', len(P) * 2, 'tris')


def _corner(per, i):
    """averaged outward direction at corner i of the rectangle minus the edge normal"""
    p, a, b = np.array(per[i]), np.array(per[i - 1]), np.array(per[(i + 1) % 4])
    e0, e1 = (p - a) / np.linalg.norm(p - a), (b - p) / np.linalg.norm(b - p)
    n0, n1 = np.array([e0[1], -e0[0]]), np.array([e1[1], -e1[0]])
    return n0


def bamboo():
    rng = np.random.default_rng(97)
    cells = pl.green_atlas(B + 'green')
    P, items = mg.Pieces(), []
    for cx, cz, n in [(-16.3, 14.6, 6), (-16.6, 6.6, 5), (16.4, 13.6, 6), (16.5, 5.4, 4), (-16.4, -7.6, 5), (-15.9, -15.3, 6), (16.3, -8.4, 5), (15.9, -15.2, 6), (-9.6, 18.4, 5), (10.2, 18.5, 5), (-10.4, -18.4, 5), (11.0, -18.3, 5)]:
        for i in range(n):
            x, z = cx + rng.normal(0, .55), cz + rng.normal(0, .55)
            H = rng.uniform(5.2, 8.4)
            a = math.atan2(-cx, -cz) + rng.normal(0, 1.0)
            lean = rng.uniform(.3, 1.5)
            k = 6
            t = np.linspace(0, 1, k)
            p = np.stack([x + math.sin(a) * lean * t ** 2.4, -.2 + H * (t - .06 * t ** 3), z + math.cos(a) * lean * t ** 2.4], 1)
            r = np.interp(t, [0, .5, 1], [.034, .027, .006]) * rng.uniform(.8, 1.2)
            seg = 4
            V, N_, U = [], [], []
            for q, rr, tt in zip(p, r, t):
                for j in range(seg + 1):
                    b = j / seg * 2 * math.pi
                    V.append((q[0] + math.cos(b) * rr, q[1], q[2] + math.sin(b) * rr))
                    N_.append((math.cos(b), 0, math.sin(b)))
                    U.append((j / seg, tt * H / 1.3))
            f = [[m * (seg + 1) + j, (m + 1) * (seg + 1) + j, (m + 1) * (seg + 1) + j + 1, m * (seg + 1) + j + 1] for m in range(k - 1) for j in range(seg)]
            g = rng.uniform(.6, 1)
            P.add(V, f, N_, U, (g, g * rng.uniform(.9, 1), g * .9, 0))
            for m in range(int(rng.integers(15, 21))):
                tt = rng.uniform(.12, 1.0) ** .7
                q = np.array([np.interp(tt, t, p[:, c]) for c in range(3)])
                b = rng.uniform(0, 6.28)
                out = np.array([math.sin(b), rng.uniform(-.5, .40), math.cos(b)])
                w = pl.HALF['bamboo'] * 2 * rng.uniform(.80, 1.30) * (1.2 - .45 * tt)
                g2 = rng.uniform(.6, 1)
                # the spray grows to the right in its picture: right axis = out
                out /= np.linalg.norm(out)
                up = np.array([0, 1, 0]) - out * out[1]
                fc = np.cross(out, up)
                up = up + fc * rng.normal(0, .55)            # turned about the branch, so that the sprays do not lie in tiers
                fc = np.cross(out, up)
                items.append(dict(cell=cells['bamboo'], w=w, h=w, pos=q, dir=up, face=fc, bend=0, tint=(g2, g2, g2 * .95), nx=1, ny=1, anchor=pl.FOOT['bamboo'], w0=.5))
    add(P.obj('bamboo culms', M['culm'], lm='none', near=1, fl=0))
    add(cards.place('bamboo leaves', items, M['green'], puff=(np.array(MOON) * -1e3, .55), fl=0))      # they all catch some moonlight


def plants():
    """Ferns, grass and azaleas in the beds, joints, along banks and walls"""
    rng = np.random.default_rng(101)
    cells = pl.green_atlas(B + 'green')
    it = []
    MAG, ROS, WHT = (1, .8, 1), (1, .95, .95), (1, 1, 1)

    def put(name, x, y, z, s, n=3, lean=.22, tint=None):
        tint = tint or ((1, 1, 1) if name != 'azalea' else [MAG, ROS, WHT][rng.integers(3)])
        pl.clump(it, cells, name, (x, y, z), s, rng, tint, n, lean)
    for b in BEDS:
        lo, hi = b['min'], b['max']
        cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
        for k in range(6):
            t = k / 6 * 6.28 + rng.normal(0, .3)
            x, z = cx + math.cos(t) * (hi[0] - lo[0]) * .36, cz + math.sin(t) * (hi[2] - lo[2]) * .33
            nm = ['fern', 'azalea', 'grass'][(k + int(abs(cx) * 7)) % 3]
            put(nm, x, 1.13, z, rng.uniform(.65, .95) if nm != 'azalea' else rng.uniform(.75, 1.0), 3)
        for k in range(5):                               # at its foot
            sd = rng.integers(4)
            u = rng.uniform(.05, .95)
            x = lo[0] + (hi[0] - lo[0]) * u if sd < 2 else (lo[0] - .08 if sd == 2 else hi[0] + .08)
            z = lo[2] + (hi[2] - lo[2]) * u if sd >= 2 else (lo[2] - .08 if sd == 0 else hi[2] + .08)
            put(rng.choice(['grass', 'fern', 'grass']), x, -.02, z, rng.uniform(.45, .8), 2)
    for k in range(9):                                   # lantern rock
        t = k / 9 * 6.28
        put(rng.choice(['fern', 'grass', 'azalea', 'grass']), math.cos(t) * 1.36, -.02, 4.9 + math.sin(t) * .98, rng.uniform(.5, .85), 2)
    put('fern', -.85, 1.10, 5.3, .55)
    put('fern', .92, 1.12, 4.55, .5)
    for nm, x, y, z, s, n in (('azalea', -1.34, -.04, 5.86, 1.15, 4), ('azalea', 1.30, -.04, 5.88, .95, 3), ('fern', .34, -.02, 5.92, .95, 4), ('grass', -.52, -.02, 5.94, .85, 3), ('azalea', 1.42, -.04, 4.35, .9, 3),
                              ('azalea', -1.44, -.04, 4.30, 1.0, 3), ('fern', -.98, .82, 5.66, .72, 3), ('fern', 1.10, .68, 5.62, .70, 3), ('grass', .30, 1.14, 5.52, .5, 3), ('grass', -.40, .42, 5.70, .5, 2)):
        put(nm, x, y, z, s, n, .34)                      # it stands in green, so that the block does not end in straight lines
    for x in (-1.12, 1.12):
        put('fern', x, -.02, -5.3, .75)
        put('grass', x * .9, -.02, -5.78, .7, 2)
    for side, z in ((1, -8.80), (-1, -9.92)):            # foot of the garden wall
        for s in (-1, 1):
            x = 1.95
            while x < 10.4:
                put(rng.choice(['fern', 'grass', 'azalea', 'grass', 'fern']), s * x, -.02, z + (-.10 if x > 3.8 else 0) * side + rng.normal(0, .03), rng.uniform(.55, .95), 2)
                x += rng.uniform(.7, 1.9)
    for side in (1, -1):                                 # stream banks, hanging over the water
        x = -13.8
        while x < 13.8:
            if min(abs(x - c) for c in (-6, 0, 6)) > 1.75:
                put(rng.choice(['grass', 'fern', 'grass', 'azalea']), x, rng.uniform(-.06, .0), side * rng.uniform(1.98, 2.10), rng.uniform(.6, 1.0), 2, .35)
            x += rng.uniform(.55, 1.5)
    for i, (cx, cz, rx, rz, a) in enumerate(POOLS):
        for k in range(5):
            t = rng.uniform(0, 6.28)
            put(rng.choice(['grass', 'fern']), cx + math.cos(t) * rx * 1.13, -.02, cz + math.sin(t) * rz * 1.13, rng.uniform(.4, .75), 2)
    for s in (-1, 1):                                    # along the outer wall
        z = -15.8
        while z < 15.8:
            if abs(z) > 3.0:
                put(rng.choice(['grass', 'fern', 'azalea']), s * 13.95, -.02, z, rng.uniform(.5, 1.0), 2)
            z += rng.uniform(.9, 2.3)
        x = -13.5
        while x < 13.5:
            put(rng.choice(['grass', 'fern', 'azalea', 'grass']), x, -.02, s * 15.98, rng.uniform(.5, 1.0), 2)
            x += rng.uniform(.9, 2.3)
        for k in range(26):                              # shrubs behind it
            z = rng.uniform(-17, 17)
            if abs(z) > 3.2:
                put('azalea', s * rng.uniform(15.0, 17.6), .05, z, rng.uniform(1.4, 2.6), 3)
            x = rng.uniform(-14, 14)
            put('azalea', x, .05, s * rng.uniform(17.0, 19.4), rng.uniform(1.4, 2.6), 3)
    for q in it:
        d, f = tr.turned(np.asarray(q['pos'], float), tr._unit(np.asarray(q['dir'], float)), tr._unit(np.asarray(q['face'], float)), EYES, .36)
        q['dir'], q['face'] = tr._unit(d * [1, 0, 1] * .75 + [0, d[1], 0]), f      # they still grow upwards
    add(cards.place('plants', it, M['green'], puff=(np.array(MOON) * -1e3, .35), fl=0))
    log('plants', len(it), 'cards')


def scraps():
    """Cuts from the photographed blossoms: small groups of loose petals and single whole flowers, as (cell, width, height in pixels)"""
    from PIL import Image
    from scipy.ndimage import find_objects, label
    a = np.asarray(Image.open(os.path.join(mat.OUT, B + 'plum_n.jpg')).convert('RGB'))[..., 0] > 100
    n = a.shape[0]
    lab, _ = label(a)
    cells = tr.plum_atlas(B + 'plum')
    rng = np.random.default_rng(31)

    def cut(x0, y0, x1, y1):
        return (x0 / n, 1 - y1 / n, x1 / n, 1 - y0 / n), x1 - x0, y1 - y0
    few, one = [], []
    for name in ('fall', 'drift'):
        u0, v0, u1, v1 = cells[name]
        X0, X1, Y0, Y1 = int(u0 * n) + 2, int(u1 * n) - 2, int((1 - v1) * n) + 2, int((1 - v0) * n) - 2
        for _ in range(6000):
            w, h = rng.integers(50, 125, 2)
            x, y = rng.integers(X0, X1 - w), rng.integers(Y0, Y1 - h)
            q = a[y:y + h, x:x + w]
            if q[0].any() or q[-1].any() or q[:, 0].any() or q[:, -1].any():
                continue
            k = len(np.unique(lab[y:y + h, x:x + w])) - 1
            if k < 4:
                continue
            r, c = np.flatnonzero(q.any(1)), np.flatnonzero(q.any(0))
            x0, y0, x1, y1 = x + c[0] - 1, y + r[0] - 1, x + c[-1] + 2, y + r[-1] + 2
            few.append((k / ((x1 - x0) * (y1 - y0)) ** .8, cut(x0, y0, x1, y1), (x0, y0)))
    few.sort(key=lambda t: -t[0])
    pick, at = [], []
    for k, c, o in few:                                  # the richest ones that differ from each other
        if all(abs(o[0] - q[0]) + abs(o[1] - q[1]) > 24 for q in at):
            pick.append(c)
            at.append(o)
        if len(pick) == 16:
            break
    for name in ('pom', 'pom2'):
        u0, v0, u1, v1 = cells[name]
        X0, X1, Y0, Y1 = int(u0 * n), int(u1 * n), int((1 - v1) * n), int((1 - v0) * n)
        L, _ = label(a[Y0:Y1, X0:X1])
        for i, (r, c) in enumerate(find_objects(L)):
            w, h = c.stop - c.start, r.stop - r.start
            if min(w, h) < 24 or max(w, h) > 46 or not .8 < w / h < 1.25 or (L[r, c] == i + 1).mean() < .62:
                continue
            y0, y1, x0, x1 = r.start - 2, r.stop + 2, c.start - 2, c.stop + 2
            if (L[max(y0, 0):y1, max(x0, 0):x1] > 0).sum() <= (L == i + 1).sum() + 3:
                one.append(cut(X0 + x0, Y0 + y0, X0 + x1, Y0 + y1))
    log('petals', len(pick), 'groups', len(one), 'flowers in the atlas')
    return pick, one


def petals(stones):
    """Fallen petals and flowers: thick below the crowns, blown against walls, rocks and kerbs, rafts of them on the stream"""
    rng = np.random.default_rng(103)
    few, one = scraps()
    it = []
    crowns = [(x, z, R) for x, z, _, R, *_ in TREES] + [(-2.4, 13.4, 2.6), (2.4, -13.6, 2.6)]
    boxes = np.array([(s['min'][0], s['min'][2], s['max'][0], s['max'][2]) for s in BP['solids'] if s['role'] in ('planter', 'rock', 'stele')] + [(-10.7, -9.75, -1.8, -8.97), (1.8, -9.75, 10.7, -8.97)])

    def put(x, y, z, kind, s, up=(0, 1, 0)):
        c, w, h = kind[rng.integers(len(kind))]
        m = (1.0 if kind is few else .55) / 341 * s
        a = rng.uniform(0, 6.28)
        up = np.asarray(up, float)
        d = np.array([math.sin(a), 0, math.cos(a)])
        d = d - up * (d @ up)
        g = rng.uniform(.70, .92)
        tint = (g, g * rng.uniform(.62, .84), g * rng.uniform(.58, .76)) if kind is few else (g, g * rng.uniform(.80, .92), g * rng.uniform(.70, .82))
        it.append(dict(cell=c, w=w * m, h=h * m, pos=(x, y, z), dir=d, face=up, bend=0, tint=tint, nx=1, ny=1, anchor=(.5, .5), w0=0))

    def edge(x, z):
        dx, dz = np.maximum(boxes[:, 0] - x, x - boxes[:, 2]), np.maximum(boxes[:, 1] - z, z - boxes[:, 3])
        return float(np.hypot(np.maximum(dx, 0), np.maximum(dz, 0)).min()) if ((dx > 0) | (dz > 0)).all() else -1.0
    n = 0
    while n < 290:
        x, z = rng.uniform(-13.7, 13.7), rng.uniform(-15.7, 15.7)
        e = edge(x, z)
        if abs(z) < 2.40 or e < .16:
            continue
        near = min((math.hypot(x - a, z - b) / r) for a, b, r in crowns)
        k = math.exp(-max(0, near - .70) * 1.5) * (.55 + .45 * float(mg.noise2(x, z, 1.1, 104, 2) > .05)) + .55 * math.exp(-max(0, e - .2) / .16)
        if rng.random() > k:
            continue
        put(x, .0165 + rng.uniform(0, .003), z, few if n % 4 else one, rng.uniform(2.1, 3.1) if n % 4 else rng.uniform(1.35, 1.8))
        n += 1
    for c in (-6, 0, 6):
        for k in range(7):
            z = rng.uniform(-1.8, 1.8)
            put(c + rng.uniform(-.75, .75), .2335 - .0585 * z * z + .016, z, few if k % 3 else one, rng.uniform(1.8, 2.4) if k % 3 else 1.5, (0, 1, .117 * z))
    rafts = [(rng.uniform(-13, 13), rng.choice([-1, 1]) * rng.uniform(.9, 1.6)) for _ in range(9)]
    for k in range(48):                                  # drifting on the stream
        a, b = rafts[k % 9]
        x, z = a + rng.normal(0, .55), float(np.clip(b + rng.normal(0, .22), -1.8, 1.8))
        put(x, -.0725, z, few if k % 4 else one, rng.uniform(2.1, 3.1) if k % 4 else rng.uniform(1.3, 1.7))
    for b in BEDS:
        for k in range(3):
            put(rng.uniform(b['min'][0] + .5, b['max'][0] - .5), 1.235, rng.uniform(b['min'][2] + .5, b['max'][2] - .5), few, 2.2)
    add(cards.place('petals', it, M['plum'], fl=0))


def wall_ornaments():
    """Blind lattice windows and two pairs of silk banners on the garden wall"""
    rng = np.random.default_rng(107)
    F_, L_, D = mg.Pieces(), mg.Pieces(), mg.Pieces()
    items = []
    for side in (1, -1):
        zf = ZC + side * .34
        for s in (-1, 1):
            cx, cy, R = s * 7.75, 1.78, .52
            a = np.arange(8) / 8 * 2 * math.pi + math.pi / 8
            oct_ = np.stack([np.cos(a), np.sin(a)], 1)
            P3 = lambda q, z: np.concatenate([q * [1, 1] + [cx, cy], np.full((len(q), 1), zf + side * z)], 1)
            at = np.array([.25 + .5 * (s > 0), .75 if side > 0 else .25])     # its quarter of the picture
            D.add(P3(oct_ * R, .006), [list(range(8)) if side > 0 else list(range(8))[::-1]], np.tile([0, 0, side], (8, 1)), at + oct_ * [side, 1] * .5 * .487, (1, 1, 1, 0))
            # frame: outer flank, face, inner flank
            rs = [(R + .125, .0), (R + .115, .040), (R + .045, .046), (R + .035, .034), (R + .005, .034), (R - .004, .006)]
            for k in range(8):
                e = np.array([oct_[k], oct_[(k + 1) % 8]])
                m = e.mean(0) / np.linalg.norm(e.mean(0))
                for (r0, z0), (r1, z1) in zip(rs[:-1], rs[1:]):
                    v = np.concatenate([P3(e * r0, z0), P3(e[::-1] * r1, z1)])
                    nn = np.cross(v[1] - v[0], v[2] - v[0]) * side
                    f = [0, 1, 2, 3]
                    if nn[2] * side < 0 or abs(nn[2]) < 1e-6 and (nn[:2] @ m) * (r0 - R) < 0:
                        nn = -nn
                        f = f[::-1]
                    if side < 0:
                        f = f[::-1]
                    nn = np.cross(v[f[1]] - v[f[0]], v[f[2]] - v[f[0]])
                    nn /= np.linalg.norm(nn)
                    g = 1.25 + .1 * rng.normal()
                    F_.add(v, [f], np.tile(nn, (4, 1)), v[:, :2] / 1.7 + z0, (g, g, g * .98, .3 * max(0, m[1])))
            # ice crack lattice
            cr = []
            mg.crack(oct_ * R * 1.0, lambda x, y: .092, rng, cr, .5)
            seen = set()
            for p in cr:
                for i in range(len(p)):
                    u, v = p[i], p[(i + 1) % len(p)]
                    if min(np.linalg.norm(u), np.linalg.norm(v)) > R * .90 and abs(np.linalg.norm((u + v) / 2) - R * .96) < .06:
                        continue
                    key = tuple(sorted([tuple(np.round(u, 2)), tuple(np.round(v, 2))]))
                    if key in seen or np.linalg.norm(u - v) < .03:
                        continue
                    seen.add(key)
                    e = (v - u) / np.linalg.norm(v - u)
                    w = np.array([-e[1], e[0]]) * .011
                    u, v = u - e * .004, v + e * .004
                    q = np.array([u + w, u - w, v - w, v + w])
                    V = np.concatenate([P3(q, .024), P3(q, .006)])
                    f = [[0, 1, 2, 3], [1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4]]
                    if np.cross(V[1] - V[0], V[2] - V[0])[2] * side < 0:
                        f = [x[::-1] for x in f]
                    nn = np.concatenate([np.stack([w * 20 * k for k in (1, -1, -1, 1)]), np.full((4, 1), side)], 1)
                    L_.add(V, f, np.concatenate([nn, nn * [1, 1, .1]]), np.stack([V[:, 0] / .7, V[:, 1] / .7], 1), (.9, .85, .8, 0))
            # banner on a rod
            bx, by = s * 5.22, 3.10
            zb = zf + side * .10
            tb = geo.tube('b', [(bx - .37, by, zb), (bx + .37, by, zb)], .016, M['wood'], 5, m=.7, lm='+z' if side > 0 else '-z', lmg='wall', fl=0)
            geo.settint(tb, (.5, .45, .45, 0))
            add(tb)
            for k in (-.30, .30):
                tb = geo.tube('b', [(bx + k, by + .06, zf - side * .02), (bx + k, by + .012, zb)], .010, M['wood'], 4, m=.7, lm='+z' if side > 0 else '-z', lmg='wall', fl=0)
                geo.settint(tb, (.4, .38, .38, 0))
                add(tb)
            nx, ny = 3, 9
            V = []
            for j in range(ny + 1):
                for i in range(nx + 1):
                    u, t = i / nx, j / ny
                    V.append((bx + (u - .5) * .60, by - .005 - t * 1.86, zb + side * (.012 + .030 * math.sin(u * 5.5 + t * 3 + s) * t + .05 * t * t * math.sin(t * 5 + s * 2 + side))))
            f = [[j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1] for j in range(ny) for i in range(nx)]
            uv = [(.5 + side * ((k % (nx + 1)) / nx - .5), 1 - (k // (nx + 1)) / ny) for q in f for k in q]
            o = geo.mesh('banner', V, f, M['banner'], uv=uv, smooth=180, lms=.9, fl=2, free=1, turn=int(side < 0))
            geo.wind(o, lambda p, n: np.clip((by - p[:, 1]) / 1.86, 0, 1) ** 1.5)
            add(o)
    split(D, 'window panes', 'pane', 'wall', pick=by_wall, fl=0)
    split(F_, 'window frames', 'slab', 'wall', pick=by_wall, fl=2)
    split(L_, 'window lattice', 'wood', 'wall', pick=by_wall, fl=0)


FAR = []


def far_lantern(W, P, S, x, y, z, k, turn, violet):
    """Simple lantern in the distance (glows, but is no lamp)"""
    rings = [(.128 * k, .20 * k), (.212 * k, .035 * k), (.120 * k, -.23 * k)]
    a = np.arange(6) / 6 * 2 * math.pi + turn
    for (r0, y0), (r1, y1), v1, v0 in ((rings[0], rings[1], 1.0, .64), (rings[1], rings[2], .64, 0)):
        for j in range(6):
            b, c = a[j], a[(j + 1) % 6]
            v = np.array([(math.sin(b) * r1, y1, math.cos(b) * r1), (math.sin(c) * r1, y1, math.cos(c) * r1), (math.sin(c) * r0, y0, math.cos(c) * r0), (math.sin(b) * r0, y0, math.cos(b) * r0)])
            nn = np.cross(v[1] - v[0], v[2] - v[0])
            w0, w1 = r1 / .424 / k, r0 / .424 / k
            P.add(v + [x, y, z], [[0, 1, 2, 3]], np.tile(nn / np.linalg.norm(nn), (4, 1)), [(.5 - w0, v0), (.5 + w0, v0), (.5 + w1, v1), (.5 - w1, v1)], (.85, .82, .8, 0))
    lathe(W, [(.15 * k, .195 * k), (.15 * k, .215 * k), (.04 * k, .26 * k)], 6, (x, y, z), rot=turn)
    lathe(W, [(.05 * k, -.27 * k), (.13 * k, -.245 * k), (.13 * k, -.225 * k)], 6, (x, y, z), rot=turn)
    lathe(S, [(0, -.62 * k), (.036 * k, -.60 * k), (.018 * k, -.27 * k)], 4, (x, y, z))
    lathe(S, [(.010, .24 * k), (.010, .85)], 3, (x, y, z))
    FAR.append((x, y, z, float(violet)))


def outer_trees():
    cells = tr.plum_atlas(B + 'plum')
    rng = np.random.default_rng(113)
    X, Q = mg.Pieces(), mg.Pieces()
    W, S = Tinted(X, LACQUER), Tinted(X, SILK)
    n = 0
    for x, z, col, seed in [(-18.2, 3.9, PINK, 31), (18.4, -2.9, WHITE, 32), (-17.8, -12.2, WHITE, 33), (18.2, 10.4, ROSE, 34), (-12.4, 19.3, PINK, 35), (13.4, -19.2, PINK, 36), (-3.0, -20.6, ROSE, 37)]:
        T = tr.grow((x, -.2, z), seed, R=2.7, H=6.0, y1=1.9, pads=7, twigs=11, r0=.24, bulk=2.4)
        P = mg.Pieces()
        tr.bark_mesh(P, T, seed, sides=8, detail=.55, rmin=.070, loose=1.25)
        add(P.obj('plum%d wood' % seed, M['bark'], lm='none', near=1, fl=0))
        it, c = tr.crown_cards(T, cells, seed, col, 1.9, extra=.3, eyes=EYES, single=0)
        add(cards.place('plum%d crown' % seed, it, M['plum'], puff=(c - PUFF, .9), fl=2))
        n += len(it)
        q = np.array(T.p)
        ok = np.flatnonzero((q[:, 1] > 2.7) & (q[:, 1] < 4.3) & (T.r > .012) & (np.hypot(q[:, 0], q[:, 2]) < math.hypot(x, z) - .4))
        for j in rng.permutation(ok)[:2]:                # lanterns in the trees beyond the wall
            v = len(FAR) % 4 == 1
            far_lantern(W, Tinted(Q, COOL if v else WARM), S, q[j, 0], q[j, 1] - .85, q[j, 2], rng.uniform(1.1, 1.45), rng.uniform(0, 1), v)
    add(X.obj('far lantern trim', M['trim'], lm='none', near=1, fl=0))
    add(Q.obj('far lantern paper', M['paper'], lm='none', fl=2))
    log('outer trees', n, 'cards', len(FAR), 'lanterns')


# ------------------------------------------------------------------ masks, sky, views

def macro_map(stones):
    """R puddles and damp, G moss, B dirt over the court rectangle (1024 x 1024)"""
    from PIL import Image, ImageDraw
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    n, k = 1024, 3
    im = Image.new('L', (n * k, n * k), 0)
    hi = Image.new('F', (n * k, n * k), 0.0)
    d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi)
    X, Z = np.meshgrid(RECT[0] + (np.arange(n) + .5) / n * 28, RECT[1] + (np.arange(n) + .5) / n * 32)
    for p, h, tl, green, s in stones:
        q = [((x - RECT[0]) / 28 * n * k, (-y - RECT[1]) / 32 * n * k) for x, y in p]
        d.polygon(q, fill=255)
        dh.polygon(q, fill=float(h * 100 + 5))
    S = np.asarray(im, np.float32) / 255
    H = np.asarray(hi, np.float32)
    S = S.reshape(n, k, n, k).mean((1, 3))
    H = H.reshape(n, k, n, k).mean((1, 3))
    dj = distance_transform_edt(S > .5) * .029                            # metres to the nearest joint
    pv = paved(X, Z)
    f1, f2, f3 = (mg.noise2(X, Z, c, sd, 5) for c, sd in ((2.6, 5), (.55, 6), (.16, 7)))
    moss = img.smooth(.16, -.02, dj + f2 * .10 + f3 * .06 - .14 * np.clip(f1 * .9 + .25 - pv * .20, -.5, 1.1))
    moss = np.clip(moss, 0, 1) * img.smooth(-.45, .1, f1 + .25 - pv * .14)
    traffic = np.clip(pv / 1.2, 0, 1)
    moss = moss * (1 - .55 * traffic)
    damp = np.clip(.30 + f1 * .5 + .25 * img.smooth(4.2, 2.0, np.abs(Z)), 0, 1)
    low = img.smooth(5.35, 4.55, H + f2 * .55)                            # sunken stones hold water
    pud = img.smooth(.10, .42, mg.noise2(X, Z, 1.25, 27, 4) + low * .34 - .10 + .10 * traffic) * (S > .5)
    joint = img.smooth(.035, .0, dj)
    wet = np.clip(np.maximum(damp * .62, pud) + joint * .2, 0, 1) * (1 - .75 * moss)
    dirt = np.clip(img.smooth(.14, 0, dj) * .8 + f2 * .5 + .15, 0, 1)
    g = in_pool(X, Z)
    wet = np.where(g < 1.05, wet * .2, wet)
    moss = moss * img.smooth(.84, 1.04, g + f2 * .10 + f3 * .06)
    # dry along the foot of walls and rocks: the game mirrors floor and stream in one plane a hand below the floor, which would show there
    foot = [(s['min'][0], s['min'][2], s['max'][0], s['max'][2]) for s in BP['solids'] if s['role'] in ('planter', 'rock', 'stele')] + [(-10.7, -9.75, -1.8, -8.97), (1.8, -9.75, 10.7, -8.97)]
    near = np.min([np.hypot(np.maximum(np.maximum(a - X, X - c), 0), np.maximum(np.maximum(b - Z, Z - e), 0)) for a, b, c, e in foot], 0)
    wet = wet * (.10 + .90 * img.smooth(.34, .95, near + f3 * .10))
    out = np.stack([gaussian_filter(wet, .9), gaussian_filter(moss, .8), gaussian_filter(dirt, 1.3)], -1)
    z = img.save_jpg(os.path.join(mat.OUT, B + 'macro.jpg'), out, 50, 2)
    log('macro.jpg', z // 1024, 'KB  wet %.2f moss %.2f' % (wet.mean(), moss.mean()))


def sky(spp=16, repaint=False, fast=False):
    """Panorama picture; the linear picture stays in the work folder and lights the court"""
    if fast:
        sk.W, sk.H = 2048, int(round(2048 * (sk.EL1 - sk.EL0) / 360 / 8)) * 8
    return sk.make(B + 'sky.jpg', MOON, MOONCOL, EXP, spp, cache=WORK + 'tmp', q=82, repaint=repaint, moon_el=DISC)


def sky_rough(tint=1.0):
    """Stand-in for the panorama: night gradient, glow around the moon, pale mist at the horizon, dark ridges"""
    w, h = 1024, 512
    im = bpy.data.images.new('nightsky', w, h, float_buffer=True)
    lon, lat = np.meshgrid((np.arange(w) + .5) / w * 2 * np.pi - np.pi, (np.arange(h) + .5) / h * np.pi - np.pi / 2)
    # Blender equirectangular: u = .5 looks along +Y (game -Z) after the default mapping
    dx, dy, dz = np.cos(lat) * np.sin(lon), np.cos(lat) * np.cos(lon), np.sin(lat)
    D = np.stack([dx, dz, -dy], -1)
    m = np.clip(D @ np.asarray(MOON), -1, 1)
    ang = np.degrees(np.arccos(m))
    el = np.degrees(lat)
    base = lerp((.052, .078, .155), (.125, .168, .285), np.exp(-np.maximum(el, 0) / 16))
    glow = np.exp(-ang / 9)[..., None] * np.array([.42, .46, .52]) + np.exp(-ang / 30)[..., None] * np.array([.055, .07, .10])
    rid = 4 + 9 * np.abs(mg.noise2(np.degrees(lon), 0 * lon, 22, 5, 5)) + 3 * mg.noise2(np.degrees(lon), 0 * lon, 7, 6, 3)
    col = base + glow
    col = np.where((el < rid)[..., None], col * .52 + np.array([.02, .028, .055]), col)
    col = np.where((el < 0)[..., None], np.array([.045, .058, .085]), col)
    disc = ang < 3.2
    col = np.where(disc[..., None], np.array([1.15, 1.10, .98]), col)
    a = np.concatenate([col, np.ones((h, w, 1))], -1).astype(np.float32)
    im.pixels.foreach_set(a.ravel())
    im.update()
    wd = rend.world_color((1, 1, 1), 1.0)
    nt = wd.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = im
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Generated'], env.inputs[0])
    nt.links.new(env.outputs[0], rend._bg(wd).inputs[0])


def look_water():
    """Path traced stand-in for the game's water: clear dark water with ripples (the game has its own shader)"""
    m = M['water']
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    out = N('ShaderNodeOutputMaterial')
    gl, tr, mx = N('ShaderNodeBsdfGlossy'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader')
    gl.inputs['Roughness'].default_value = .03
    tr.inputs[0].default_value = (.30, .40, .42, 1)
    fr = N('ShaderNodeFresnel')
    fr.inputs[0].default_value = 1.33
    tc, mp = N('ShaderNodeTexCoord'), N('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 2.6, 1)
    L(tc.outputs['Object'], mp.inputs[0])
    n1, n2 = N('ShaderNodeTexNoise'), N('ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value, n1.inputs['Detail'].default_value = 1.7, 3
    n2.inputs['Scale'].default_value, n2.inputs['Detail'].default_value = 6.5, 2
    L(mp.outputs[0], n1.inputs[0])
    L(mp.outputs[0], n2.inputs[0])
    ad = N('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    ad.inputs[1].default_value = .3
    L(n2.outputs[0], ad.inputs[0])
    L(n1.outputs[0], ad.inputs[2])
    bp = N('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 1
    bp.inputs['Distance'].default_value = .035
    L(ad.outputs[0], bp.inputs['Height'])
    L(bp.outputs[0], gl.inputs['Normal'])
    L(bp.outputs[0], fr.inputs['Normal'])
    L(fr.outputs[0], mx.inputs[0])
    L(tr.outputs[0], mx.inputs[1])
    L(gl.outputs[0], mx.inputs[2])
    L(mx.outputs[0], out.inputs[0])


def glow_paper():
    """Lantern paper as the game shows it: a quarter of the tinted picture, no light from outside"""
    for k in ('paper', 'pane'):
        nt = M[k].node_tree
        bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        ml = nt.nodes.new('ShaderNodeVectorMath')
        ml.operation = 'SCALE'
        ml.inputs['Scale'].default_value = .25
        nt.links.new(bs.inputs['Base Color'].links[0].from_socket, ml.inputs[0])
        nt.links.new(ml.outputs[0], bs.inputs['Emission Color'])
        nt.links.remove(bs.inputs['Base Color'].links[0])
        bs.inputs['Base Color'].default_value = (0, 0, 0, 1)
        bs.inputs['Emission Strength'].default_value = 1.0


VIEWS = {'bloom': ((-3.0, 1.62, 7.9), (-3.4, 3.35, 5.0), 24), 'slan': ((1.5, 1.7, 6.9), (0, 1.9, 4.9)), 'win': ((-6.4, 1.62, -6.4), (-7.3, 1.8, -9.0)), 'a': ((0, 1.62, 13), (0, 1.75, -9)), 'b': ((0, 1.62, -13), (0, 1.6, 9)), 'w': ((-6, 1.85, 0), (2.5, 1.9, -9.3)), 'e': ((6, 1.85, 0), (-5, 1.3, 7)),
         'n': ((0, 1.62, -7.4), (4.5, 1.3, 3)), 's': ((0, 1.62, 7.8), (-6.5, 1.5, -5)), 'p4': ((-3.4, 1.35, 6.4), (1.2, 1.75, -9)), 'p8': ((-1.6, 1.25, 3.4), (.6, 1.95, -9)),
         'stream': ((9.6, 1.62, 2.9), (-6, .3, -.5)), 'floor': ((-2.2, 1.62, 10.5), (-3.6, 0, 7.4)), 'gate': ((-2.6, 1.62, -4.6), (1.6, 2.5, -9.4)), 'wall': ((-6.6, 1.62, -12.6), (-3.2, 1.9, -9.3)),
         'tree': ((-3.0, 1.62, 7.9), (-5.2, 3.2, 5.9)), 'rock': ((2.0, 1.62, 7.6), (0, 1.3, 4.9)), 'lan': ((-3.9, 1.7, 2.8), (-3.3, 2.45, 4.4)), 'bed': ((-2.4, 1.62, 4.2), (-5, .8, 6)), 'stele': ((1.3, 1.55, -2.7), (0, 1.1, -5.4))}


def look(names, w=640, h=360, spp=20):
    for n in names:
        if n == 'top':
            cam = rend.camera((0, 40, 0), (0, 0, 0), ortho=34)
            f = rend.frame(560, 640, 12)
            img.save_jpg(WORK + 'look_top.jpg', img.display(f['rgb'], EXP), 90, 0)
            bpy.data.objects.remove(cam)
        else:
            v = VIEWS[n]                                 # (eye, target[, angle])
            rend.shot(WORK + 'look_%s.jpg' % n, v[0], v[1], v[2] if len(v) > 2 else 60, w, h, spp, EXP)
        log('look', n)


def scene():
    rend.reset()
    mt.build()
    if not os.path.exists(os.path.join(mat.OUT, B + 'gilt_a.jpg')):
        mt.small(B)
    a, b = pl.green_atlas(B + 'green'), tr.plum_atlas(B + 'plum')
    if not os.path.exists(os.path.join(mat.OUT, B + 'pane_a.jpg')):
        mt.windows(sk.EL0, sk.EL1, a, b, B)
    if not os.path.exists(os.path.join(mat.OUT, B + 'macro.jpg')):
        img.save_jpg(os.path.join(mat.OUT, B + 'macro.jpg'), np.zeros((64, 64, 3), np.float32), 80, 0)
    materials()
    ground()
    st = floor()
    stream(st)
    bridges(st)
    macro_map(st)
    for i in bpy.data.images:                            # the masks were rewritten
        if 'macro' in i.name:
            i.reload()
    gate()
    beds()
    hero_rock()
    stele()
    trees()
    lanterns()
    wall_ornaments()
    low_wall()
    beyond()
    bamboo()
    outer_trees()
    plants()
    petals(st)
    glow_paper()
    log('geometry', sum(geo.tris(o) for o in O), 'tris')
    by = {}
    for o in O:
        k = ('tree ' if o.name.startswith('plum') else 'lantern ' if o.name.startswith('lantern') and o.name[7].isdigit() else '') + (o.name.split('.')[0].split(' ')[-1] if o.name[:4] in ('plum', 'lant') and o.name != 'lantern rock' else o.name.split('.')[0].rstrip('0123456789'))
        by[k] = by.get(k, 0) + geo.tris(o)
    log('parts:', ', '.join('%s %d' % (k, v) for k, v in sorted(by.items(), key=lambda t: -t[1]) if v > 150))


def keep():
    """Store the built scene, so that looking again needs no rebuild"""
    import json
    bpy.ops.wm.save_as_mainfile(filepath=WORK + 'tmp/scene.blend', check_existing=False, compress=False)
    json.dump(dict(O=[o.name for o in O], HANG=HANG, FIXED=FIXED, FAR=FAR, STAND=STAND, REG=mat.REG), open(WORK + 'tmp/scene.json', 'w'), default=lambda v: v.tolist() if hasattr(v, 'tolist') else float(v))


def reuse():
    import json
    bpy.ops.wm.open_mainfile(filepath=WORK + 'tmp/scene.blend')
    d = json.load(open(WORK + 'tmp/scene.json'))
    O.extend(bpy.data.objects[n] for n in d['O'])
    HANG.extend(d['HANG'])
    FIXED.extend((tuple(p), k, n) for p, k, n in d['FIXED'])
    FAR.extend(tuple(p) for p in d.get('FAR', []))
    STAND.extend(tuple(p) for p in d.get('STAND', []))
    for m in list(bpy.data.materials):                   # materials as they are written now, on the kept geometry
        m.name = 'old ' + m.name
    for i in bpy.data.images:
        if i.filepath:
            i.reload()
    materials()
    for o in O:
        for k in o.material_slots:
            k.material = M[k.material.name[4:].split('.')[0]]
    glow_paper()
    log('kept scene', len(O), 'objects')


def light_setup():
    """Lamps, moon and sky; returns the light list for the game"""
    for o in O:                                          # the paper and frame of a lantern do not shade their own lamp
        if o.get('kind', '').startswith('dyn:lantern') or o.name.startswith(('stone lantern paper', 'far lantern', 'wall lantern')):
            o.visible_shadow = False
            o.visible_diffuse = False
    L = lamps()
    if os.path.exists(WORK + 'tmp/sky_lin.npy'):
        sk.world(WORK + 'tmp', FILL)
    else:
        sky_rough()
    rend.sun(MOON, MOONCOL, 1.0)
    return L


USED = {'tex': {'dark_rock_02': 'paving slate, roof tiles, stele', 'mossy_rock': 'garden rocks, lichen on slate and bark', 'rock_wall_02': 'garden rocks', 'japanese_stone_wall': 'walls of the planting beds',
                'moss_wood': 'moss', 'concrete_moss': 'moss', 'pebble_ground_01': 'raked gravel', 'clean_pebbles': 'raked gravel', 'ganges_river_pebbles': 'stream bed', 'bark_willow': 'plum bark',
                'rough_wood': 'lantern frames', 'worn_mossy_plasterwall': 'garden wall plaster', 'plastered_wall_04': 'garden wall plaster', 'white_rough_plaster': 'garden wall plaster', 'rock_face_03': 'cliffs of the panorama'},
        'model': {'rock_moss_set_01': 'boulders, cliffs of the panorama', 'rock_moss_set_02': 'boulders, cliffs of the panorama', 'boulder_01': 'cliffs of the panorama', 'namaqualand_boulder_06': 'cliffs of the panorama',
                  'namaqualand_boulder_02': 'cliffs of the panorama'},
        'hdri': {'kloofendal_38d_partly_cloudy_puresky': 'structure of the moonlit clouds in the panorama'}}


def licences():
    for kind, d in USED.items():
        for id, text in d.items():
            getattr(ph, kind)(id, *(['4k'] if kind == 'hdri' else []))
            ph.used_for(id, text)
    ph.licence(os.path.join(GAME, 'docs', 'licences', 'moonfall.json'))


def nearest_light(lay):
    """Thin limbs and bamboo stems take the light of the leaf card next to them, hidden cores that of the object they are `like`"""
    from scipy.spatial import cKDTree
    for p in lay.parts:
        if p['obj'].get('like'):
            q = [q for q in lay.parts if q['obj'].name.split('.')[0] == p['obj']['like'] and q['luv'] is not None]
            v, u, w = (np.concatenate([o[k] for o in q]) for k in ('pos', 'luv', 'nrm'))
            _, j = cKDTree(np.concatenate([v, w * .3], 1)).query(np.concatenate([p['pos'], p['nrm'] * .3], 1))
            p['luv'], p['lm'] = u[j], 'point'
    cen, _, org, ex, ey = lay.cards
    t = cKDTree(cen)
    n = 0
    for p in lay.parts:
        if p['obj'].get('near'):
            _, inv = bake.weld(p['pos'])
            lab = np.repeat(bake._loose(inv.reshape(-1, 3)), 3)
            k = lab.max() + 1
            c = np.stack([np.bincount(lab, p['pos'][:, i], k) for i in range(3)], 1) / np.bincount(lab, minlength=k)[:, None]
            _, j = t.query(c)
            p['luv'] = (org[j] + .5 * ex + .5 * ey)[lab]
            p['lm'] = 'point'
            n += k
    log(n, 'thin limbs lit by their neighbours')


def soft_crowns(lay, res, r=1.25):
    """Blossoms and leaves pass light on to each other: a card takes most of its light from the cards around it"""
    from scipy.spatial import cKDTree
    cen, _, org, ex, ey = lay.cards
    d, j = cKDTree(cen).query(cen, k=48, distance_upper_bound=r)
    ok = np.isfinite(d)
    w = np.where(ok, np.exp(-(np.where(ok, d, 0) / (r * .5)) ** 2), 0)
    w /= w.sum(1, keepdims=True)
    j = np.where(ok, j, 0)
    leaf = [p['luv'][::3] for p in lay.parts if p['mat'] == 'green' and p['luv'] is not None]
    leafy = np.isin(np.arange(len(cen)), cKDTree(org + .5 * ex + .5 * ey).query(np.concatenate(leaf))[1])
    a, b = np.minimum(org, org + ex + ey), np.maximum(org, org + ex + ey)
    a, b = np.stack([a[:, 0], 1 - b[:, 1]], 1), np.stack([b[:, 0], 1 - a[:, 1]], 1)     # the first row of a map is its upper edge
    for k in ('S', 'L'):
        m = res[k]
        h = m.shape[0]
        lo, hi = np.round(a * h).astype(int), np.round(b * h).astype(int)
        n = int((hi - lo).max())
        iy, ix = (np.clip(lo[:, i, None] + np.arange(n), 0, h - 1) for i in (1, 0))
        v = m[iy[:, :, None], ix[:, None, :]].reshape(len(cen), n * n, -1).mean(1)
        v = .2 * v + .8 * (v[j] * w[..., None]).sum(1)
        if k == 'S':
            moon = v / np.sqrt(1 + (v / .85) ** 2)
            v[~leafy] = moon[~leafy] * .5
        else:
            v[leafy] *= np.maximum(1, (.27 / np.maximum(v[leafy].mean(1, keepdims=True), 1e-4)) ** .6)
            v[~leafy] += moon[~leafy] * [.43, .35, .40]  # half of the moonlight on the blossoms has the warmer colour that painters give it
        m[iy[:, :, None], ix[:, None, :]] = v.reshape(len(cen), 1, 1, *m.shape[2:])


def shoulder(L, k=.55, top=1.25):
    """Beside a lamp the light map would clip to yellow: bright spots keep their hue and turn to a warm white"""
    m = L.max(-1, keepdims=True)
    t = np.where(m > k, k + (top - k) * (1 - np.exp(-np.maximum(m - k, 0) / (top - k))), m)
    c = L * t / np.maximum(m, 1e-6)
    return (c + (t - c) * np.clip((m - k) / 3, 0, 1) * [.42, .34, .19]).astype(np.float32)


def fit_tints(lay):
    """Vertex colours are stored as 0..1: move brighter ones into the material's own tint"""
    for m in sorted({p['mat'] for p in lay.parts}):
        ps = [p for p in lay.parts if p['mat'] == m]
        k = float(np.percentile(np.concatenate([p['tint'][:, :3].max(1) for p in ps]), 99.5))
        if k > 1.001:
            for p in ps:
                p['tint'] = p['tint'].copy()
                p['tint'][:, :3] = np.clip(p['tint'][:, :3] / k, 0, 1)
            mat.REG[m]['tint'] = [round(c * k, 4) for c in mat.REG[m]['tint']]


def slim():
    """Leaf pictures: the alpha mask stays sharp, thickness and roughness need less detail"""
    import hashlib, json
    from PIL import Image
    from scipy.ndimage import gaussian_filter, distance_transform_edt
    st = WORK + 'tmp/slim.json'
    old = json.load(open(st)) if os.path.exists(st) else {}
    for n in ('plum', 'green'):
        p = os.path.join(mat.OUT, B + n + '_n.jpg')
        h = hashlib.md5(open(p, 'rb').read()).hexdigest()
        if old.get(n) == h:
            continue
        a = np.asarray(Image.open(p).convert('RGB'), np.float32) / 255
        a = np.stack([a[..., 0], gaussian_filter(a[..., 1], 1.6), gaussian_filter(a[..., 2], 2.2)], -1)
        z = img.save_jpg(p, a, 70, 0)
        old[n] = hashlib.md5(open(p, 'rb').read()).hexdigest()
        json.dump(old, open(st, 'w'))
        log(n + '_n.jpg', z // 1024, 'KB')
    p = os.path.join(mat.OUT, B + 'plum_a.jpg')          # flowers with pink hearts and shade between them, so that they read from afar
    h = hashlib.md5(open(p, 'rb').read()).hexdigest()
    if old.get('flowers') != h:
        a = np.asarray(Image.open(p).convert('RGB'), np.float32) / 255
        n = np.asarray(Image.open(p.replace('_a', '_n')).convert('RGB'), np.float32) / 255
        m, y = (n[..., 0] > .5).astype(np.float32), a.mean(-1)
        near = lambda v, s: gaussian_filter(v * m, s) / np.maximum(gaussian_filter(m, s), 1e-3)
        petal = np.clip((y - .45) / .2, 0, 1)
        k = np.clip((y / np.maximum(near(y, 6), 1e-3)) ** 1.3 * (y / np.maximum(near(y, 2.2), 1e-3)) ** .8, .3, 1.3)
        k = (k * (1 - .42 * petal * (1 - np.clip((near(n[..., 1], 1.0) - .28) / .5, 0, 1))))[..., None]
        petal = petal[..., None]
        c = np.clip(a * (np.power(k, [.40, 1.12, .86]) * petal + k * (1 - petal)) * 1.03, 0, 1)
        t = img.smooth(2.0, 7.0, distance_transform_edt(m < .5))[..., None]      # the gaps are dark, so that far crowns keep their grain
        z = img.save_jpg(p, np.where(m[..., None] > 0, c, a) * (1 - t) + np.array([.33, .21, .27], np.float32) * t, 78, 2)
        old['flowers'] = hashlib.md5(open(p, 'rb').read()).hexdigest()
        json.dump(old, open(st, 'w'))
        log('plum_a.jpg', z // 1024, 'KB')


THRIFT = {'plum_n': (1, 60), 'plum_a': (1, 74), 'sky': (1, 78), 'macro': (.875, 50)}      # size factor and quality of the largest pictures in the game


def pack_pictures():
    """Progressive scans for all pictures: smaller at no cost. The largest are saved a little coarser as well"""
    import hashlib, io, json
    from PIL import Image, JpegImagePlugin
    d, st = os.path.join(mat.OUT, B), WORK + 'tmp/slim.json'
    old = json.load(open(st)) if os.path.exists(st) else {}
    md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f)
        if not f.endswith('.jpg') or os.path.islink(p):
            continue
        im = Image.open(p)
        if im.info.get('progressive'):
            continue
        b = io.BytesIO()
        if f[:-4] in THRIFT:
            z, q = THRIFT[f[:-4]]
            sub = JpegImagePlugin.get_sampling(im)
            im = im if z == 1 else im.resize((int(im.width * z), int(im.height * z)), Image.LANCZOS)
            im.save(b, 'JPEG', quality=q, subsampling=sub, optimize=True, progressive=True)
        else:
            im.save(b, 'JPEG', quality='keep', optimize=True, progressive=True)
        if len(b.getvalue()) < .99 * os.path.getsize(p):
            k = [n for n, h in old.items() if h == md5(p)]
            open(p, 'wb').write(b.getvalue())
            for n in k:                                  # still the picture that slim() has finished
                old[n] = md5(p)
    json.dump(old, open(st, 'w'))


def layout(size, pad=3):
    """Light map places; trunks and limbs go into a field of their own"""
    f = geo.mesh('limb field', np.array([(0, -9, 0), (0, -9, 13.0), (16.0, -9, 13.0), (16.0, -9, 0)]), [[0, 1, 2, 3]], M['bark'], lm='top', lmg='limbs')
    lay = bake.Layout(O + [f], size=size, pad=pad)
    pk.tubes(lay, f.name)
    geo.remove(f)
    for p in lay.parts:                                  # cloth on the north side of the wall: its light is measured on the side that shows
        if p['obj'].get('turn'):
            for k in ('pos', 'nrm', 'uv', 'tint', 'wind', 'luv'):
                p[k] = p[k].reshape(-1, 3, *p[k].shape[1:])[:, ::-1].reshape(p[k].shape)
            p['nrm'] = -p['nrm']
    return lay


def buried():
    """Solids for finding texels hidden inside other things: smaller than the collision, because stones and boulders lie
    a little inside their boxes; the gate is replaced by its two piers and lintel"""
    r = []
    for s in BP['solids']:
        role = s.get('role')
        if s.get('player') or role in ('gate', 'trunk', 'lantern', 'bridge'):
            continue
        d = {'floor': .05, 'bed': .05, 'wall': .10, 'rock': .5}.get(role, .5 if s.get('id') in STONES else .16)
        a, b = np.array(s['min'], float), np.array(s['max'], float)
        k = np.minimum(d, (b - a) * .4)
        r.append(dict(k='box', min=(a + k * [1, 0, 1]).tolist(), max=(b - k).tolist()))
    r += [dict(k='box', min=[x - .52, 0, ZC - .30], max=[x + .52, 4.0, ZC + .30]) for x in (-3.15, 3.15)]
    r.append(dict(k='box', min=[-1.6, 4.52, ZC - .25], max=[1.6, 4.68, ZC + .25]))
    return r


def finish(mode):
    """Bake light, write scene.bin, lm.jpg and sun.jpg"""
    slim()
    k = [int(a[4:]) for a in sys.argv if a.startswith('spp=')]                  # samples of the final bake, the denoiser does the rest
    size, spp, ssp = (512, 16, 4) if mode == 'draft' else (1024, k[0] if k else 64, 8)
    import hashlib, json
    L = light_setup()
    for o in O:                                          # the game's water shader does its own refraction and tint
        if o.name.startswith('stream'):
            o.visible_shadow = o.visible_diffuse = False
    lay = layout(size, 2 if mode == 'draft' else 3)
    sig = hashlib.md5(b''.join(np.round(p['luv'], 4).astype(np.float32).tobytes() for p in lay.parts if p['luv'] is not None)).hexdigest()
    kept = WORK + 'tmp/bake_%s.npz' % ('final' if mode == 'export' else mode)
    if mode == 'export':                                 # the light of the last final bake with other colours
        f = np.load(kept)
        if str(f['sig']) != sig:
            raise SystemExit('the scene has other shapes than the kept light: bake again')
        res = {k: f[k] for k in ('L', 'S', 'ok', 'probes', 'psun')}
        res['grid'] = json.loads(str(f['grid']))
    else:
        inside = bake.inside                             # light probes avoid the full solids, texels only what is truly buried
        bake.inside = lambda q, sol, shrink=.02: inside(q, BP['solids'] if shrink < 0 else sol, shrink)
        res = bake.light(lay, sun=(MOON, MOONCOL), spp=spp, sun_spp=ssp, solids=buried(),
                         grid=dict(o=[-13.5, .35, -15.5], d=[2.25, 1.3, 2.385], n=[13, 4, 14]))
        bake.inside = inside
        np.savez(kept, L=res['L'], S=res['S'], ok=res['ok'], probes=res['probes'], psun=res['psun'], grid=json.dumps(res['grid']), sig=sig)
    soft_crowns(lay, res)
    res['L'] = shoulder(res['L'])
    piv = {'lantern%d' % h['i']: {'pivot': h['pivot'], 'kind': 'lantern', 'mass': .8, 'len': round(h['len'], 3), 'r': round(h['r'], 3)} for h in HANG}
    glows = [dict(p=l['p'], size=round(1.5 * min(1, max(l['c']) / 2) ** .5, 2), c=[round(c * .16, 4) for c in l['c']]) for l in L]
    glows += [dict(p=[round(float(v), 3) for v in p[:3]], size=1.2, c=[round(float(c) * .10, 4) for c in (VIOLET if p[3] else LAMP)]) for p in FAR]
    emit = [{'kind': 'petals'}, {'kind': 'fireflies'}, {'kind': 'mist'}, *({'kind': 'spray', 'p': [x, .05, z], 'r': r, 'rate': k} for x, z, r, k in FEET)]
    nearest_light(lay)
    if 'preview' in sys.argv:                            # what the game will show, without gloss, moss and moving things
        made = bake.preview(lay, res, (MOON, MOONCOL))
        for n in ('a', 'b', 'w', 'gate', 'bed', 'rock'):
            rend.shot(WORK + 'bake_%s.jpg' % n, *VIEWS[n][:2], 60, 640, 360, 4, EXP)
            log('preview', n)
        for o in made:
            geo.remove(o)
        for o in O:
            o.hide_render = False
    fit_tints(lay)
    pk.shades(lay)
    pk.install()
    env = dict(sunDir=[round(c, 4) for c in MOON], sunCol=list(MOONCOL), sky=SKYCOL, ground=GROUNDCOL, fog=FOG, exposure=EXP, grade=GRADE)
    doc = bake.export('hollow', lay, res, env, macro={'img': B + 'macro.jpg', 'rect': RECT}, sky={'img': B + 'sky.jpg', 'el0': sk.EL0, 'el1': sk.EL1, 'yaw': 0},
                      lights=[l for l in L if l.pop('n') != 'oil'], glows=glows, pivots=piv, emit=emit, water=BP['water'], cells=2)
    n1 = img.save_jpg(os.path.join(mat.OUT, B + 'lm.jpg'), np.power(np.clip(res['L'] / doc['lm']['range'], 0, 1), 1 / 2.2), 80 if mode == 'draft' else 77, 0)
    S = res['S']
    if S.shape[0] > 1536:                                # moonlight between the blossoms is soft: three quarters of the baked size are enough
        from PIL import Image
        S = np.asarray(Image.fromarray(S.astype(np.float32), mode='F').resize((1536, 1536), Image.BOX))
    n2 = img.save_jpg(os.path.join(mat.OUT, B + 'sun.jpg'), S, 68 if mode == 'draft' else 58, 0)
    log('lm %d KB, sun %d KB' % (n1 // 1024, n2 // 1024))
    d = os.path.join(mat.OUT, B)
    if mode != 'draft':
        pack_pictures()
        for q in (54, 50, 46, 42, 38):                   # the shadows of the moon take what the budget of the folder leaves
            z = sum(os.path.getsize(d + f) for f in os.listdir(d))
            if z <= 3.3 * 1048576:                       # leaves room for the sounds of the court
                break
            from PIL import Image
            Image.fromarray(np.clip(S * 255 + .5, 0, 255).astype(np.uint8)).save(d + 'sun.jpg', quality=q, optimize=True, progressive=True)
            log('folder %.3f MB, sun at quality %d: %d KB' % (z / 1048576, q, os.path.getsize(d + 'sun.jpg') // 1024))
    licences()
    fs = sorted(os.listdir(d), key=lambda f: -os.path.getsize(d + f))
    log('folder %.2f MB:' % (sum(os.path.getsize(d + f) for f in fs) / 1048576), ', '.join('%s %d' % (f, os.path.getsize(d + f) // 1024) for f in fs))
    log('meshes %d, moving %d' % (len(doc['meshes']), sum(len(q['meshes']) for q in doc['dyn'])))
    return lay, res


SKYCOL, GROUNDCOL = [.050, .070, .125], [.030, .034, .040]
FOG = dict(col=[.030, .042, .082], sunCol=[.085, .092, .112], den=.010, h0=0, hf=.16)
GRADE = dict(sat=1.06, con=1.12, tint=[1, 1, 1], vig=.24)


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'look'
    if mode == 'sky':                                    # sky [samples] [fast] [repaint]
        sky(int(sys.argv[2]) if len(sys.argv) > 2 else 16, 'repaint' in sys.argv, 'fast' in sys.argv)
        sys.exit()
    if mode == 'again':                                  # work with the scene of the last build: again <views> | draft | final | export (light of the last final bake)
        reuse()
        mode = sys.argv[2] if sys.argv[2:3] and sys.argv[2] in ('draft', 'final', 'export', 'check') else 'look'
    else:
        scene()
        keep()
    if mode == 'build':
        sys.exit()
    if mode == 'check':
        check.solids(O, BP)
        sys.exit()
    if mode == 'look':
        light_setup()
        look_water()
        look(sys.argv[2:] or ['a', 'b', 'w', 'p4', 's'])
    if mode in ('draft', 'final', 'export'):
        finish(mode)
