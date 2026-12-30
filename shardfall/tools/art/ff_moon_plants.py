"""Moonfall Orchard: ferns, grass, azaleas and bamboo. Scanned plants are photographed into one small atlas and planted as crossed, bent cards."""
import hashlib, inspect, json, math, os
import numpy as np
import bpy
from ff import cards, geo, img, mat, ph
import ff_moon_geo as mg
from ff_moon_trees import Bag, _plain, _unit, stick

CELLS = ['fern', 'grass', 'azalea', 'bamboo']
HALF = {'fern': .46, 'grass': .27, 'azalea': .36, 'bamboo': .42}
FOOT = {'fern': (.5, .245), 'grass': (.5, .12), 'azalea': (.5, .22), 'bamboo': (.14, .85)}


def _import(id):
    o = geo.import_gltf(ph.model(id))
    o.sort(key=lambda q: q.name)
    for q in o:
        geo.tag(q, kind='skip')
    return o


def _place(o, pos, yaw, scale, tilt=0.0, foot=True):
    """Copy of a scanned plant with its foot at pos (seen from +z)"""
    c = geo.copy(o) if hasattr(geo, 'copy') else o
    p = geo.corners(c)[0]
    lo, hi = p.min(0), p.max(0)
    geo.xform(c, (-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2))
    geo.freeze(c)
    geo.xform(c, pos, yaw, scale, (tilt, 0))
    geo.freeze(c)
    return c


def _leaf(B, p, d, n, L, W, col, droop=.25):
    """Lance shaped leaf"""
    d, n = _unit(d), _unit(n)
    s = np.cross(n, d)
    V, C = [], []
    prof = [0, .55, .95, 1.0, .82, .45, 0]
    for i, w in enumerate(prof):
        t = i / (len(prof) - 1)
        c = p + d * L * t - np.array([0, 1, 0]) * droop * L * t * t
        for k in ((-1, 0, 1) if 0 < i < len(prof) - 1 else (0,)):
            V.append(c + s * k * W * w / 2 + n * (abs(k) * W * w * .10))
            C.append(np.asarray(col) * (1.15 if k == 0 else .92))
    F = [[0, 1, 2], [0, 2, 3]]
    for i in range(len(prof) - 3):
        a = 1 + i * 3
        F += [[a, a + 3, a + 4, a + 1], [a + 1, a + 4, a + 5, a + 2]]
    a = 1 + (len(prof) - 3) * 3
    F += [[a, a + 3, a + 1], [a + 1, a + 3, a + 2]]
    B.surf(V, F, C)


def bamboo_spray(seed=5):
    rng = np.random.default_rng(seed)
    B = Bag()
    path = [np.array([-.30, .30, 0])]
    d = _unit([1, .18, 0])
    for i in range(8):
        d = _unit(d + [0, -.10, rng.normal(0, .05)])
        path.append(path[-1] + d * .075)
    stick(B, path, .0028, .0012, (.10, .13, .035), 4)
    for i in range(1, 9):
        for s in (1, -1, 1):
            if rng.random() < .10:
                continue
            q = path[i]
            e = _unit(d * .7 + np.array([0, s * .5 - .45, rng.normal(0, .35)]) + rng.normal(0, .15, 3))
            tw = [q, q + e * .05, q + e * .10 - [0, .008, 0]]
            stick(B, tw, .0014, .0009, (.10, .13, .035), 3)
            for k in range(rng.integers(4, 8)):
                f = _unit(e + rng.normal(0, .42, 3) - [0, .45, 0])
                g = rng.uniform(.7, 1.2)
                col = np.array([.060, .105, .026]) * g if rng.random() < .9 else np.array([.20, .17, .05]) * g
                _leaf(B, q + e * rng.uniform(.04, .10), f, _unit([rng.normal(0, .5), rng.normal(0, .5), 1]), rng.uniform(.11, .19), rng.uniform(.014, .021), col, rng.uniform(.1, .5))
    return B


def fern_plant(seed=9):
    """Shield fern: arching fronds with two rows of toothed leaflets"""
    rng = np.random.default_rng(seed)
    B = Bag()
    n = 13
    for k in range(n):
        a = (k + rng.uniform(-.3, .3)) / n * 2 * math.pi
        up = rng.uniform(.75, 1.25)
        L = rng.uniform(.40, .56) * (1 if k % 3 else .8)
        h = np.array([math.cos(a), 0, math.sin(a) * .8])
        m = 26
        P = []
        th = up
        p = np.array([0, 0, 0.0]) + h * .012
        for i in range(m + 1):
            P.append(p)
            d = h * math.cos(th) + np.array([0, 1, 0]) * math.sin(th)
            p = p + d * L / m
            th -= (1.75 + rng.normal(0, .3)) / m * (.4 + 1.3 * i / m)
        P = np.array(P)
        stick(B, P[::3], .0030, .0008, (.055, .060, .020), 4)
        g = rng.uniform(.75, 1.2)
        old = rng.random() < .15
        for i in range(3, m + 1):
            t = i / m
            w = .115 * (math.sin(math.pi * min(1, .10 + .90 * (1 - t)) ** .8) ** .9) * (L / .5)
            d = _unit(P[i] - P[i - 1])
            s = _unit(np.cross(d, [0, 1, 0]) if abs(d[1]) < .97 else np.array([-h[2], 0, h[0]]))
            nn = _unit(np.cross(s, d))
            nn = nn if nn[1] > 0 else -nn
            for sg in (1, -1):
                f = _unit(s * sg + d * (.45 + .5 * t) - [0, .10, 0] + rng.normal(0, .06, 3))
                col = np.array([.050, .098, .024]) * g * rng.uniform(.8, 1.2) * (.8 + .5 * t)
                if old:
                    col = np.array([.15, .115, .035]) * rng.uniform(.6, 1.2)
                _leaf(B, P[i], f, _unit(nn + rng.normal(0, .18, 3)), w * rng.uniform(.9, 1.08), .0165 * (L / .5), col, .16)
    return B


def grass_tuft(seed=21):
    """Sedge: fine arching blades from one root"""
    rng = np.random.default_rng(seed)
    B = Bag()
    for i in range(230):
        a = rng.uniform(0, 6.28)
        r = .055 * math.sqrt(rng.random())
        out = np.array([math.cos(a), 0, math.sin(a) * .8])
        th = math.pi / 2 - abs(rng.normal(0, .42)) - r * 5
        L = rng.uniform(.18, .44) * (1 - .25 * (math.pi / 2 - th))
        W = rng.uniform(.0034, .0062)
        g = rng.uniform(.55, 1.3)
        col = np.array([.058, .098, .024]) * g if rng.random() < .86 else np.array([.23, .185, .075]) * g
        p = out * r
        m = 6
        bend = rng.uniform(.5, 1.9) * (1.3 if L > .3 else 1)
        s = _unit(np.cross(out, [0, 1, 0]) + rng.normal(0, .25, 3))
        V, C = [], []
        for k in range(m + 1):
            t = k / m
            w = W * (1 - t ** 2.2) + .0004
            V += [p - s * w, p + s * w]
            C += [col * (.45 + .75 * t)] * 2
            d = out * math.cos(th) + np.array([0, 1, 0]) * math.sin(th)
            p = p + d * L / m
            th -= bend / m * (.35 + 1.3 * t)
        B.surf(V, [[2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1] for k in range(m)], C)
    return B


def azalea_bush(seed=14):
    """Low cushion of small leathery leaves covered with magenta flowers"""
    from ff_moon_trees import blossom, bud
    rng = np.random.default_rng(seed)
    B = Bag()
    R = np.array([.30, .36, .26])
    for i in range(16):
        a, u = rng.uniform(0, 6.28), rng.uniform(.2, 1)
        e = np.array([math.cos(a) * u, 1.0 - .35 * u, math.sin(a) * u]) * R
        stick(B, [np.array([math.cos(a) * .03, -.02, math.sin(a) * .03]), e * .55 + rng.normal(0, .02, 3), e], .005, .0015, (.055, .040, .030), 4)
    lumps = [(_unit(rng.normal(0, 1, 3) * [1, .6, 1] + [0, .5, 0]), rng.uniform(.05, .13)) for _ in range(9)]

    def surf(n):
        return n * R * (1 + sum(k * math.exp(-((1 - float(n @ c)) / .10)) for c, k in lumps) - .05)
    for i in range(1900):
        a, u = rng.uniform(0, 6.28), rng.uniform(-.16, 1)
        q = math.sqrt(max(0, 1 - u * u))
        n = np.array([math.cos(a) * q, u, math.sin(a) * q])
        if n[2] < -.35:
            continue
        p = surf(n) * rng.uniform(.72, 1.0) + [0, .02, 0]
        g = rng.uniform(.55, 1.25)
        _leaf(B, p, _unit(rng.normal(0, 1, 3) + n * .7), _unit(n + rng.normal(0, .5, 3) + [0, .3, .2]), rng.uniform(.026, .044), rng.uniform(.012, .019), np.array([.036, .062, .022]) * g, .15)
    for i in range(210):
        a, u = rng.uniform(0, 6.28), rng.uniform(-.05, 1)
        q = math.sqrt(max(0, 1 - u * u))
        n = np.array([math.cos(a) * q, u, math.sin(a) * q])
        if n[2] < -.2 or mg.noise2(n[0] * 3, n[1] * 3 + n[2], .8, 15) < -.28:
            continue
        p = surf(n) * rng.uniform(.98, 1.07) + [0, .02, 0]
        blossom(B, p, _unit(n + rng.normal(0, .35, 3) + [0, .05, .45]), rng.uniform(.036, .052), rng, rng.uniform(.3, .9), stamens=False)
    for i in range(50):
        a, u = rng.uniform(0, 6.28), rng.uniform(0, 1)
        q = math.sqrt(max(0, 1 - u * u))
        n = np.array([math.cos(a) * q, u, abs(math.sin(a)) * q])
        bud(B, surf(n) * 1.03 + [0, .02, 0], n, .007, rng)
    return B


def green_atlas(base='sub/hollow/green', size=512, spp=48, force=False):
    """fern, grass, azalea, bamboo. Returns {name: cell}"""
    cells = {k: (i % 2 / 2, 1 - (i // 2 + 1) / 2, (i % 2 + 1) / 2, 1 - (i // 2) / 2) for i, k in enumerate(CELLS)}
    src = ''.join(inspect.getsource(f) for f in (bamboo_spray, green_atlas, _leaf, _place, fern_plant, azalea_bush, grass_tuft))
    sig = hashlib.md5((src + str((size, spp))).encode()).hexdigest()
    st = os.path.join(os.environ.get('FF_TMP', '/tmp'), 'green_atlas.json')
    if not force and os.path.exists(os.path.join(mat.OUT, base + '_a.jpg')) and os.path.exists(st) and json.load(open(st)) == sig:
        return cells
    rng = np.random.default_rng(3)
    jobs = [[fern_plant().obj('fern', _plain('petal', .6, .25), kind='skip')]]
    jobs.append([grass_tuft().obj('grass', _plain('petal', .6, .25), kind='skip')])
    o = azalea_bush().obj('azalea', _plain('petal', .6, .25), kind='skip')

    def recolour(p, n):
        """petals of the plum flower become magenta, leaves keep their green"""
        c = _tints(o)[:, :3]
        k = np.clip((c[:, 0] - .16) / .2, 0, 1)[:, None]
        m = np.array([.70, .115, .46]) * (c[:, 1:2] / .75) ** .8 + np.array([.10, .06, .09]) * np.clip(c[:, 1:2] - .6, 0, 1)
        return np.concatenate([c * (1 - k) + m * k, np.zeros((len(p), 1))], 1)
    geo.settint(o, recolour)
    jobs.append([o])
    jobs.append([bamboo_spray().obj('bamboo spray', _plain('petal', .6, .25), kind='skip')])
    cl = [(jobs[0], .46, (0, .24)), (jobs[1], .27, (0, .21)), (jobs[2], .36, (0, .22)), (jobs[3], .42, (0, .0))]
    out = cards.atlas(base, cl, 2, 2, size, spp, .02, .75, 80)
    for os_, _, _ in cl:
        for q in os_:
            geo.remove(q)
    json.dump(sig, open(st, 'w'))
    return dict(zip(CELLS, out))


def _tints(o):
    a = o.data.attributes['tint']
    v = np.empty(len(a.data) * 4, np.float32)
    a.data.foreach_get('color', v)
    return v.reshape(-1, 4)


def clump(items, cells, name, pos, size, rng, tint=(1, 1, 1), n=3, lean=.25, spread=.0, bend=.18):
    """n crossed cards of one plant standing at pos"""
    a0 = rng.uniform(0, math.pi)
    for i in range(n):
        a = a0 + i * math.pi / n + rng.normal(0, .15)
        f = np.array([math.sin(a), 0, math.cos(a)])
        d = _unit([rng.normal(0, lean), 1, rng.normal(0, lean)])
        w = HALF[name] * 2 * size * rng.uniform(.88, 1.12)
        g = rng.uniform(.75, 1.0)
        items.append(dict(cell=cells[name], w=w, h=w, pos=np.asarray(pos, float) + f * rng.normal(0, .02 + spread) + [0, -.01, 0], dir=d, face=f if rng.random() < .5 else -f, bend=bend * rng.uniform(.3, 1.2),
                          tint=tuple(np.clip(np.asarray(tint) * g, 0, 1)), nx=1, ny=2 if name == 'grass' else 1, anchor=FOOT[name], w0=.15))
