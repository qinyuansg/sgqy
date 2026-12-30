"""Court "court": Whitebell Pass. A temple yard on a mountain top, clear cold morning after snowfall.

    python whitebell.py look [view ...]     small pictures of the named views (a b mid westp eastp top ...), written to $FF_TMP
    python whitebell.py sky [small]         panorama of the mountains (kept in $FF_TMP)
    python whitebell.py draft               quick bake, game files for a test in $FF_TMP/eng
    python whitebell.py bake                full bake, kept in $FF_TMP
    python whitebell.py export              game files in minigame/sub/court from the last full bake
    python whitebell.py final               large pictures
    options: tex (rebuild all picture sheets), pine (rebuild the needle atlas), pano (rebuild the panorama), check (collision), stats

Everything is built from the frozen blueprint levels/court.json, CC0 scans (docs/licences/whitebell.json) and the building kit in ff_whitebell.py.
"""
import json, math, os, pickle, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
import bpy
from ff import bake, cards, check, geo, img, mat, pano, ph, rend
import ff_whitebell_tex as X
from ff_whitebell import DECO, LAC, MET, SEAMS, UP, Kit, Roof, bracket_set, cached, cell, crag, fbm, finial, lantern, ledge_snow, mossy, rail_post, railing, ridge, ridged, rocktint, roof, rope, shaped, smooth, tassel, terraces, unit, vnoise
import ff_whitebell as kitlib

GAME = os.path.dirname(os.path.dirname(HERE))
mat.OUT = os.path.join(GAME, 'minigame')
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'whitebell')
os.environ['FF_TMP'] = TMP
os.makedirs(TMP, exist_ok=True)
kitlib.CACHE = os.path.join(TMP, 'cache')
B = 'sub/court/'
RECT = [-14, -16, 14, 16]
SUN = ((.84, .50, -.22), (3.2, 2.8, 2.3))
EXP = .62
kitlib.TOSUN = SUN[0]
DECK = 6.2                                    # level of the gallery walk, the stair head and the bridge
T0 = time.time()

VIEWS = {'a': ((0, 1.62, 13), (-.6, 2.9, 0)), 'b': ((0, 1.62, -13), (.6, 2.9, 0)), 'mid': ((-.6, 1.62, 3.2), (4.6, 3.2, -8)), 'west': ((3.0, 1.62, 2.0), (-12, 3.0, -1.0)),
         'pa': ((-6, 1.62, 0), (8.5, 3.6, -6)), 'pb': ((5, 1.62, 1.4), (12, 2.6, 14)), 'pc': ((0, 1.62, -7.2), (-7, 3.4, -17)), 'pd': ((0, 1.62, 8.6), (3.5, 3.0, 20)),
         'east': ((-3, 1.62, 8.0), (14, 2.0, 2.0)), 'bell': ((5.0, 1.62, -1.2), (9.0, 4.6, -6.4)), 'gong': ((-6.2, 1.62, 2.4), (-11, 2.6, 5.6)), 'floor': ((1.6, 1.62, 9.5), (-3, -.4, 5.4))}


def log(*a):
    print('[wb %.0fs]' % (time.time() - T0), *a, flush=True)


# ------------------------------------------------------------------ where snow lies, water stands, moss grows

PATHS = [[(0, 16), (.4, 9), (-1.6, 3), (-1.4, -2), (.3, -8), (0, -16)], [(1.4, 3), (1.7, -1), (.4, -7)], [(-1.4, .5), (-7, -.1), (-10.4, .2), (-13, 0)], [(.5, 0), (5, .9), (9, .6), (12.8, .2)],
         [(0, 11.8), (-5, 11.2), (-10.4, 11.6)], [(0, -11), (-6, -13.2), (-9, -14.6)], [(.5, -13.2), (6, -13.6), (9, -13.4)], [(.6, 6), (5.6, 2.8), (7.4, 1.4)], [(0, 8.6), (7.6, 8.0), (12, 7.6)],
         [(-7.4, -10), (-7.2, 0), (-7.2, 10)]]


HOLLOWS = [(-1.2, 9.6, 2.3, .34), (2.4, 7.2, 2.0, .30), (-5.2, 4.4, 2.2, .26), (-3.6, 6.4, 1.8, .22), (3.4, .6, 2.0, .28), (-2.4, -.6, 1.7, .24), (.9, -9.8, 2.2, .32), (-2.6, -7.4, 1.8, .26),
           (3.2, -6.4, 1.9, .28), (-6.0, -2.6, 1.6, .2), (7.4, 4.0, 1.8, .22), (4.6, 11.6, 1.6, .2)]                  # x, z, radius, depth
DAIS = [(5.87, 12.05, -9.415, -3.385, .4997, 1.72), (-12.465, -8.255, 3.52, 7.48, .5005, 1.2), (-12.465, -8.255, -7.48, -3.52, .5005, 1.2)]      # x0, x1, z0, z1, depth of a step, eaves


def masks(bp, n=1024):
    """dict of n x n fields over the court (row = z from -16, column = x from -14)"""
    from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter, grey_opening
    x, z = (np.arange(n) + .5) / n * 28 - 14, (np.arange(n) + .5) / n * 32 - 16
    X_, Z_ = np.meshgrid(x, z)
    occ = np.zeros((n, n), bool)
    for s in bp['solids']:
        if s.get('role') in ('floor', 'bounds', 'pole'):
            continue
        if s['k'] == 'box':
            occ |= (X_ > s['min'][0]) & (X_ < s['max'][0]) & (Z_ > s['min'][2]) & (Z_ < s['max'][2])
        elif s['y0'] < .5:
            occ |= np.hypot(X_ - s['x'], Z_ - s['z']) < s['r']
    d, (iy, ix) = distance_transform_edt(~occ, sampling=(32 / n, 28 / n), return_indices=True)
    v = np.stack([X_ - x[ix], Z_ - z[iy]], -1)
    v /= np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)
    s2 = np.array([SUN[0][0], SUN[0][2]])
    lee = -(v @ (s2 / np.linalg.norm(s2)))                                                # 1 on the shady side of things
    P = np.stack([X_, 0 * X_, Z_], -1)
    n1, n2, n3 = fbm(P, .35, 4, 3), fbm(P, 1.3, 4, 5), fbm(P, 5.0, 3, 9)
    dp = np.full((n, n), 99.0)
    for l in PATHS:
        for a, b in zip(l[:-1], l[1:]):
            a, b = np.array(a, float), np.array(b, float)
            e = b - a
            t = np.clip(((X_ - a[0]) * e[0] + (Z_ - a[1]) * e[1]) / (e @ e), 0, 1)
            dp = np.minimum(dp, np.hypot(X_ - a[0] - t * e[0], Z_ - a[1] - t * e[1]))
    width = .42 + .50 * np.clip(lee, -.4, 1) + .42 * n1 + .16 * n2
    wall = 1 - smooth(0, 1, d / np.maximum(width, .10))
    be, bw, bn, bs = 14 - X_, X_ + 14, Z_ + 16, 16 - Z_
    edge = np.zeros((n, n))
    for q, w in ((be, .55), (bw, 1.25), (bn, .9), (bs, .8)):
        edge = np.maximum(edge, 1 - smooth(0, 1, q / np.maximum(w * (1 + .9 * n1 + .35 * n2), .12)))
    corner = smooth(2.6, 5.2, dp) * smooth(-.35, .35, n1 + .25)
    pot = np.maximum(np.maximum(wall, edge), corner * .9)
    wear = 1 - smooth(.55, 1.7, dp + .5 * n1)
    pot = pot - wear * .75 + .20 * n2 + .13 * n3
    drift = smooth(.44, .58, pot)                                                         # snow with thickness; the painted rim reaches further
    snow = smooth(.27, .47, pot)
    # crumbs of old snow in the middle of the slabs and footprints through the drifts
    crumbs = smooth(.40, .55, n2 * .9 + n3 * .5 - .12) * smooth(.9, 2.4, dp) * .85
    snow = np.maximum(snow, crumbs * smooth(.12, .3, pot + .12))
    rng = np.random.default_rng(12)
    foot = np.zeros((n, n))
    for l in ([(-6.6, 13.6), (-4.8, 12.4), (-2.0, 12.6)], [(-13.2, 11.6), (-13.1, 4), (-13.2, -4), (-13.0, -12), (-9.5, -14.8)], [(12.9, 12.6), (12.8, 5), (12.9, -2), (13.0, -10), (12.2, -14.6), (8.6, -14.6)], [(3.2, -14.9), (6, -15.0), (9, -14.4)], [(-3.0, -10.1), (-6.4, -10.0), (-7.4, -12)],
              [(7.6, 8.4), (8.2, 12.6), (6.4, 14.8)], [(-1, 7.2), (-4.4, 7.4), (-7.2, 6.8)]):
        l = np.array(l, float)
        c = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))])
        for i, t in enumerate(np.arange(.2, c[-1], .36)):
            q = np.array([np.interp(t, c, l[:, k]) for k in (0, 1)])
            e = np.array([np.interp(t + .1, c, l[:, k]) for k in (0, 1)]) - q
            e /= max(np.linalg.norm(e), 1e-6)
            q = q + np.array([-e[1], e[0]]) * (.09 if i % 2 else -.09) + rng.normal(0, .025, 2)
            dx, dz = X_ - q[0], Z_ - q[1]
            m = (np.abs(dx) < .3) & (np.abs(dz) < .3)
            u, w = dx[m] * e[0] + dz[m] * e[1], -dx[m] * e[1] + dz[m] * e[0]
            foot[m] = np.maximum(foot[m], 1 - smooth(.8, 1.15, np.hypot(u / .15, w / (.055 + .015 * np.sign(u)))))
    snow, drift = snow * (1 - .72 * foot), drift * (1 - .72 * foot)
    # standing water: hollows, and melt water at the sunny edge of the snow
    near = gaussian_filter(snow, 16)
    # below .34 the stone is damp, above .87 it stands under water; between the two the grain shows as speckles, so the banks are steep
    low = sum(a * np.exp(-((X_ - x) ** 2 + ((Z_ - z) * .8) ** 2) / r ** 2) for x, z, r, a in HOLLOWS)    # where the yard has sunk a little, in front of what is worth mirroring
    pool = smooth(.085, .135, -n1 * .75 + .22 * n2 + .085 * n3 + .02 + low - .20 * smooth(3.4, 6, dp) * (low < .05))
    film = .235 + .16 * n2 + .14 * n1 + .30 * near                                        # the whole yard is damp, drier where the sun has been
    wet = np.maximum(np.clip(film, .06, .335), pool) * (1 - .85 * snow)
    moss = np.clip(smooth(.9, .1, d) * .6 + smooth(1.6, .2, np.minimum(np.minimum(be, bw), np.minimum(bn, bs))) * .5 + .5 * smooth(.05, .5, n2 + .2 * n1), 0, 1) * (1 - .5 * wear)
    moss = gaussian_filter(np.where(occ, .6, moss), 2.5)
    # paint: a band narrower than a hand has melted, from a few metres away it would be a dotted line along the foot of the wall. Not so around the drifts, see drifts()
    b = drift.copy()
    for x0, x1, z0, z1, run, eave in DAIS:
        b[(X_ > x0 - .06) & (X_ < x1 + .06) & (np.maximum(z0 - Z_, Z_ - z1) < 6 * run)] = 0
    b = np.where(binary_dilation(gaussian_filter(b, 2.0) > .75, iterations=4), 9, np.minimum(d, np.minimum(np.minimum(be, bw), np.minimum(bn, bs))))
    snow = snow + (np.minimum(snow, grey_opening(np.where(occ, 0, snow), size=(5, 5), mode='constant')) - snow) * smooth(.5, .3, b)
    b = gaussian_filter(np.where(occ, 0., 1.), 4)                                          # and under the solids it goes on as it is beside them
    snow = np.where(occ, gaussian_filter(np.where(occ, 0, snow), 4) / np.maximum(b, .02), snow)
    # platforms and their flights: snow keeps to the corners of the steps and to the open edges, the middle is trodden
    for x0, x1, z0, z1, run, eave in DAIS:
        t = np.maximum(z0 - Z_, Z_ - z1)
        r = (X_ > x0 - .06) & (X_ < x1 + .06) & (t < 6 * run)
        i = np.floor(np.clip(t, 0, None) / run)
        u = np.clip(t, 0, None) - i * run                                                 # from the riser of the next step to the nose
        # yard and platform share this map: the paint ends one texel behind the face of the wall, or a dotted white line lies on the floor at its foot
        q = np.minimum(X_ - x0, x1 - X_) + np.where(t < 0, .01, -.035)
        out = smooth(-.7, .5, t - eave)                                                   # beyond the eaves
        luck = np.random.default_rng(int(abs(z0) * 100)).random((2, 2, 7))                # every step has kept its own share, left and right
        g = luck[(Z_ > z1).astype(int), (X_ > (x0 + x1) / 2).astype(int), i.astype(int).clip(0, 6)]
        ends = (1 - smooth(0, .18 + 1.25 * g ** 1.6 + .5 * np.clip(n1 + .5 * n2, -.2, 1), q)) * smooth(.05, .30, g)
        back = (1 - smooth(.03, .06 + .26 * np.clip(.35 + n2 + .3 * n3, 0, 1) * (.4 + g), u)) * (i > 0)
        mid = 1 - smooth(.8, 1.7, np.abs(X_ - (x0 + x1) / 2) + .6 * n1)
        k = np.maximum(ends, back * .95) * (.34 + .66 * out) * (1 - .62 * mid) * smooth(run, run - .09, u) + .16 * n2 + .13 * n3
        rim = np.minimum(q, np.where(t < 0, -t + 1.2 * smooth(.25, .95, q + .25 * n1), 9))         # not on the nose of the top step, where people walk up
        k = np.where(t < 0, (1 - smooth(0, .16 + .46 * np.clip(.15 + n1 + .5 * n2, 0, 1), rim)) * .72 + .12 * n2 + .10 * n3, k)
        a = smooth(.30, .50, k)
        snow, drift = np.where(r, snow + (a - snow) * smooth(-.02, .02, q), snow), np.where(r, 0, drift)
        wet = np.where(r, np.clip((.10 + .12 * n2 + .20 * out + .5 * gaussian_filter(np.where(r, a, 0), 7)), .03, .335) * (1 - .85 * a), wet)
        moss = np.where(r, np.clip(np.maximum((1 - smooth(0, .11, u)) * (i > 0) * (t >= 0) * .75, (1 - smooth(0, .22, q)) * .5) + .30 * n2 + .1, 0, 1), moss)
    return dict(X=X_, Z=Z_, drift=drift, snow=snow, wet=wet, moss=moss, pot=pot, d=d, dp=dp, occ=occ, foot=foot, n1=n1, n2=n2, n3=n3)


def at(field, x, z):
    n = field.shape[0]
    return field[np.clip(((np.asarray(z) + 16) / 32 * n).astype(int), 0, n - 1), np.clip(((np.asarray(x) + 14) / 28 * n).astype(int), 0, n - 1)]


# ------------------------------------------------------------------ materials

def materials():
    snow = (B + 'snow', 1.0, 1.0)
    mac = (B + 'macro.jpg', RECT)
    m = {}
    m['slate'] = mat.make('slate', B + 'slate', top=snow, wet=1, macro=mac)
    m['step'] = mat.make('step', B + 'slate', tint=(1.12, 1.10, 1.05), top=snow, wet=1, macro=mac)
    m['ashlar'] = mat.make('ashlar', B + 'ashlar', top=snow)
    m['plaster'] = mat.make('plaster', B + 'slate', tint=(3.15, 2.80, 2.36), rough=(1.15, .20))
    m['rock'] = mat.make('rock', B + 'rock', top=snow)
    m['cliff'] = mat.make('cliff', B + 'rock', tint=(1.30, 1.31, 1.36), top=snow)
    m['snow'] = mat.make('snow', B + 'snow')
    m['roof'] = mat.make('roof', B + 'roof', top=snow)
    m['lac'] = mat.make('lac', B + 'lac', tint=(.72, .72, .74), top=snow)
    m['deco'] = mat.make('deco', B + 'deco')
    m['met'] = mat.make('met', B + 'met', metal=.86, rough=(.92, .02))
    m['bark'] = mat.make('bark', B + 'bark', top=snow)
    m['cloth'] = mat.make('cloth', B + 'deco', sh='cloth', two=1, trans=.38, wind=.10)
    m['silk'] = mat.make('silk', B + 'deco', sh='cloth', two=1, trans=.45, wind=.22, rough=(.85, 0))
    m['skin'] = mat.make('skin', B + 'deco', em=(1.15, .36, .11), sh='glow', gear=1)
    m['glow'] = mat.make('glow', None, tint=(.85, .55, .28), em=(2.3, 1.0, .30), sh='glow')
    if os.path.exists(os.path.join(mat.OUT, B + 'pine_a.jpg')):
        m['pine'] = mat.make('pine', B + 'pine', sh='leaf', two=1, trans=.13, wind=.035, cut=.70, rough=(0, .62))
    if os.path.exists(os.path.join(mat.OUT, B + 'pinef_a.jpg')):
        m['pinef'] = mat.make('pinef', B + 'pinef', sh='leaf', two=1, trans=.10, wind=.03, cut=.80, rough=(0, .70))
    return m


# ------------------------------------------------------------------ paving

def cuts(rng, a, b, n, j=.13):
    w = 1 + rng.uniform(-j, j, n)
    return (a + np.concatenate([[0], np.cumsum(w)]) / w.sum() * (b - a)).tolist()


def stone_tint(rng, lo=.74, hi=1.24, warm=.05):
    k, w = rng.uniform(lo, hi), rng.normal(0, warm)
    return np.array([k * (1 + w), k, k * (1 - w * .9)])


FOOT = [(5.87, 12.05, -12.416, -.384), (-12.465, -8.255, .518, 10.482), (-12.465, -8.255, -10.482, -.518)]


def paving(K):
    rng = np.random.default_rng(31)
    K.on('floor', lm='top', lmg='floor', lms=1.4, fl=4)
    xs = cuts(rng, -14, -12.465, 2, .06) + cuts(rng, -12.465, -8.255, 4)[1:] + cuts(rng, -8.255, -.82, 7)[1:] + [.82] + cuts(rng, .82, 5.87, 5)[1:] + cuts(rng, 5.87, 12.05, 6)[1:] + cuts(rng, 12.05, 14, 2, .06)[1:]
    e = .016
    for x0, x1 in zip(xs[:-1], xs[1:]):
        xm = (x0 + x1) / 2
        seg = [(-16.47, 16.24)]                                                            # under the first step, the kerbs and the foot of the gate
        for a, b, c, d in FOOT:
            if a - .01 < xm < b + .01:
                seg = [q for s in seg for q in ((s[0], min(s[1], c)), (max(s[0], d), s[1])) if q[1] - q[0] > .05]
        for a, b in seg:
            n = max(1, round((b - a) / (1.24 if abs(xm) < .82 else 1.06)))
            zs = cuts(rng, a, b, n, .30)
            wry = rng.uniform(-.006, .006, (len(zs), 2)) * [[0 < q < len(zs) - 1] for q in range(len(zs))]     # joints are not quite square to the rows
            for q, (z0, z1) in enumerate(zip(zs[:-1], zs[1:])):
                t = stone_tint(rng)
                p = np.array([(x0, -z1 + wry[q + 1, 0]), (x1, -z1 + wry[q + 1, 1]), (x1, -z0 + wry[q, 1]), (x0, -z0 + wry[q, 0])])
                K.panel((0, 0, 0), (1, 0, 0), (0, 0, -1), p, e, 'slate', 2.0, None, t, slope=rng.normal(0, .0020, 2), out=rng.normal(0, .0012), rot=rng.integers(4), chip=.12, joint=(.72, .42), crease=True)
    K.on('back', lm='none', fl=0)                                                        # earth under the slabs: no light may come up through a joint
    K.quads('ashlar', [[(-14, -.030, 16.3), (14, -.030, 16.3), (14, -.030, -16.5), (-14, -.030, -16.5)]], UP, [[(.3, .3), (.32, .3), (.32, .32), (.3, .32)]], [.30, .31, .27, 0])
    K.on('floor')


def dais(K, nm, x0, x1, z0, z1, h, rise, run, seed):
    """stone platform with a flight of six steps at both ends (z0 and z1 = outer edges of the platform)"""
    rng = np.random.default_rng(seed)
    n = 6
    K.on(nm + '_w', lm='-x', lmg=nm + '_w')
    west = [(x0, z0, x0, z1)]
    # long sides: foot moulding, two courses, cap stones
    for sg, part in ((-1, '_w'), (1, '_e')):
        K.on(nm + part, lm='-x' if sg < 0 else '+x', lmg=nm + part)
        X_ = x0 if sg < 0 else x1
        a, b = ((X_ - sg * .015, z0), (X_ - sg * .015, z1)) if sg < 0 else ((X_ - sg * .015, z1), (X_ - sg * .015, z0))
        K.courses(a, b, .13, h - .15, .37, .62, 1.15, 'ashlar', 3.0, .014, (.72, 1.12))
        for u, w in zip(*(lambda c: (c[:-1], c[1:]))(cuts(rng, z0, z1, max(2, round((z1 - z0) / 1.25))))):
            K.stone((X_ + sg * .045, 0, u), (X_ - sg * .06, .15, w), 'ashlar', 3.0, .02, 'y' + ('X' if sg < 0 else 'x'), stone_tint(rng, .55, .8))
        mortar = []
        for i in range(n):                                                             # stepped side walls of the flights
            for q0, q1 in ((z0 - run * (n - i), z0 - run * (n - i - 1)), (z1 + run * (n - i - 1), z1 + run * (n - i))):
                y = rise * i
                if y > .02:
                    a, b = ((X_, q0), (X_, q1)) if sg < 0 else ((X_, q1), (X_, q0))
                    v = np.array([b[0] - a[0], 0, b[1] - a[1]]) / run
                    ys = np.linspace(0, y, max(1, round(y / .42)) + 1)
                    mortar.append([(q[0] - sg * .014, h_, q[1]) for q, h_ in ((a, 0), (b, 0), (b, y), (a, y))])
                    for r0, r1 in zip(ys[:-1], ys[1:]):
                        K.panel((a[0], 0, a[1]), v, UP, [(0, r0), (run, r0), (run, r1), (0, r1)], .009, 'ashlar', 3.0, None, stone_tint(rng, .62, .92))
        K.backing(mortar, (sg, 0, 0))
    # treads
    K.on(nm + '_t', lm='top', lmg=nm + '_t')
    xs0 = max(3, round((x1 - x0) / 1.35))
    for e, dr in ((z0, -1), (z1, 1)):
        for i in range(n):
            y1 = rise * (i + 1)
            a, b = e + dr * run * (n - i), e + dr * (run * (n - i - 1) - .05)
            c = cuts(rng, x0, x1, xs0 + (i % 2), .16)
            for j, (u, w) in enumerate(zip(c[:-1], c[1:])):
                K.tread(u, w, y1 - rise - .02, y1 + rng.uniform(-.004, .003), a, b, 'step', 2.0, stone_tint(rng, .72, 1.18), (j == 0, j == len(c) - 2))
    # cap stones and the paving between them
    for X_, sg in ((x0, -1), (x1, 1)):
        for u, w in zip(*(lambda c: (c[:-1], c[1:]))(cuts(rng, z0, z1, max(3, round((z1 - z0) / 1.05))))):
            K.stone((X_ + sg * .05, h - .16, u), (X_ - sg * .50, h + rng.uniform(-.002, .004), w), 'step', 2.0, .024, 'y' + ('X' if sg < 0 else 'x'), stone_tint(rng, .82, 1.2))
    for u, w in zip(*(lambda c: (c[:-1], c[1:]))(cuts(rng, x0 + .50, x1 - .50, round((x1 - x0 - 1) / .95)))):
        zs = cuts(rng, z0, z1, round((z1 - z0) / .9), .22)
        for a, b in zip(zs[:-1], zs[1:]):
            K.panel((0, h - .004, 0), (1, 0, 0), (0, 0, -1), [(u, -b), (w, -b), (w, -a), (u, -a)], .014, 'step', 2.0, None, stone_tint(rng, .74, 1.15), slope=rng.normal(0, .002, 2), chip=.12)
    # snow the wind has left along the open edges; what lies on the steps is painted (masks)
    K.on(nm + '_snow', lm='top', lmg=nm + '_t', free=1)
    open_ = ((x0, 1), (x1, -1)) if x0 > 0 else ((x0, 1),)
    for X_, sg in open_:
        for q in range(2):
            K.snowline([(X_ + sg * (.10 + .13 * q), h, z) for z in np.linspace(z0 + .05, z1 - .05, 14)], .24 - .06 * q, .055 - .015 * q, 0, .42, seed * 3 + q + int(X_), .18 + .15 * q)


# ------------------------------------------------------------------ belfry

BX, BZ = (6.318, 11.602), (-8.935, -3.865)
BC = np.array([8.96, 0, -6.4])


def plinth(K, x, z, y0, r, h, medals=True, m='ashlar', tint=(.95, .95, .92)):
    pr = [(r, y0), (r, y0 + h * .12), (r * .945, y0 + h * .17), (r * .945, y0 + h * .84), (r * .975, y0 + h * .90), (r * .94, y0 + h), (r * .6, y0 + h)] if medals else [(r, y0), (r, y0 + h * .16), (r * .94, y0 + h * .24), (r * .94, y0 + h), (r * .6, y0 + h)]
    K.lathe(m, pr, (x, 0, z), 8, tile=3.0, angle=20, turn=22.5, tint=tint)
    if medals:
        c = cell(MET, 'medal')
        a = r * .945 * math.cos(math.pi / 8) + .004
        w = r * .27
        for k in range(4):
            t = k * math.pi / 2
            n = np.array([math.sin(t), 0, math.cos(t)])
            u = np.cross(UP, n)
            o = np.array([x, y0 + h * .505, z]) + n * a
            K.quads('met', [[o - u * w - UP * w, o + u * w - UP * w, o + u * w + UP * w, o - u * w + UP * w]], n, [[(c[0], c[1]), (c[2], c[1]), (c[2], c[3]), (c[0], c[3])]])


QUETI = np.array([(0, 0), (1.0, 0), (1.0, -.07), (.82, -.19), (.66, -.17), (.54, -.34), (.38, -.34), (.27, -.58), (.17, -.62), (.10, -.95), (0, -1.0)])
QUETI2 = np.array([(0, 0), (1.0, 0), (1.0, -.08), (.74, -.20), (.50, -.30), (.30, -.48), (.17, -.68), (.10, -.97), (0, -1.0)])                # simpler outline for places out of reach


def queti(K, O, U, q, th):
    """carved board in the corner between column and beam"""
    return K.cutout(O, U, UP, q, th, hide=((q[0], q[1]), (q[-1], q[0])))


def collar(K, x, z, y0, y1, r, seg=20):
    """gilded band around a column"""
    K.lathe('met', [(r + .016, y0), (r + .016, y1)], (x, 0, z), seg, cell(MET, 'plate'), rep=2, mirror=True, angle=30)


def belfry(K):
    dais(K, 'dbell', 5.87, 12.05, -9.415, -3.385, 1.08, .18, .4997, 41)
    K.on('bf_col', lms=.62)
    for x in BX:
        for z in BZ:
            plinth(K, x, z, 1.08, .470, .50)
            K.column(x, z, 1.57, 8.46, .395, 20, 2, .46, taper=.93)
            collar(K, x, z, 7.62, 7.86, .372)
            collar(K, x, z, 5.62, 5.72, .378)
    K.on('bf_beam', lms=.5)
    (x0, x1), (z0, z1) = BX, BZ
    # lower ties carry the great bell beam, upper ties under the bracket sets
    for x in BX:
        K.beam((x, 5.95, z0 + .30), (x, 5.95, z1 - .30), .30, .46, 'beam')
        K.beam((x, 8.13, z0 - .62), (x, 8.13, z1 + .62), .28, .46, 'beamg', ends='SE')
        for z, s in ((z0, 1), (z1, -1)):
            K.sleeve((x, 5.95, z + s * .34), (0, 0, -s), .30, .46, .34, end=False)
            K.sleeve((x, 8.13, z + s * .34), (0, 0, -s), .28, .46, .42, end=False)
            queti(K, (x, 7.90, z + s * .36), (0, 0, s), QUETI * [1.02, .86], .10)
            queti(K, (x, 5.72, z + s * .36), (0, 0, s), QUETI * [.62, .52], .10)
    for z in BZ:
        K.beam((x0 + .30, 6.42, z), (x1 - .30, 6.42, z), .28, .42, 'beam')
        K.beam((x0 - .62, 8.13, z), (x1 + .62, 8.13, z), .28, .46, 'beamg', ends='SE')
        for x, s in ((x0, 1), (x1, -1)):
            K.sleeve((x + s * .34, 6.42, z), (-s, 0, 0), .28, .42, .34, end=False)
            K.sleeve((x + s * .34, 8.13, z), (-s, 0, 0), .28, .46, .42, end=False)
            queti(K, (x + s * .36, 7.90, z), (s, 0, 0), QUETI * [1.02, .86], .10)
            queti(K, (x + s * .36, 6.21, z), (s, 0, 0), QUETI * [.62, .52], .10)
    K.beam((x0 - .55, 6.47, BC[2]), (x1 + .55, 6.47, BC[2]), .50, .58, 'beamg', ends='SE')
    for x, s in ((x0 - .55, -1), (x1 + .55, 1)):
        K.sleeve((x, 6.47, BC[2]), (s, 0, 0), .50, .58, .22, end=False)
    # straps that hold the bell
    for s in (-1, 1):
        K.on('bf_met', lms=.4)
        K.beam((BC[0] + s * .24, 6.47, BC[2] - .31), (BC[0] + s * .24, 6.47, BC[2] + .31), .14, .64, 'plate', 'met', ends='', up=UP)
        K.beam((BC[0] + s * .24, 5.88, BC[2]), (BC[0] + s * .24, 6.20, BC[2]), .13, .05, 'plate', 'met', up=(0, 0, 1))
    K.on('bf_beam')
    # wall plate and bracket sets
    for z in BZ:
        K.beam((x0 - .55, 8.58, z), (x1 + .55, 8.58, z), .42, .22, 'beam', ends='SE')
    for x in BX:
        K.beam((x, 8.58, z0 - .55), (x, 8.58, z1 + .55), .42, .22, 'beam', ends='SE')
    br, h = bracket_set(K, .80, 2)
    bc, _ = bracket_set(K, .80, 2, corner=True)
    side = lambda k: K.on('bf_brk%d' % k, lm=('+z', '+x', '-z', '-x')[k], lmg='bf_brk%d' % k, lms=.75)
    for k, (yaw, fx, L) in enumerate(((0, z1, x1 - x0), (90, x1, z1 - z0), (180, z0, x1 - x0), (270, x0, z1 - z0))):
        side(k)
        for t in (1 / 3, 2 / 3):
            p = (x0 + L * t, 8.69, fx) if k % 2 == 0 else (fx, 8.69, z0 + L * t)
            K.put(br, p, yaw)
    for x, z, yaw in ((x1, z1, 0), (x1, z0, 90), (x0, z0, 180), (x0, z1, 270)):
        side(0 if z > BC[2] else 2)
        K.put(bc, (x, 8.69, z), yaw)
    # purlins above the brackets, closing boards behind them
    K.on('bf_beam')
    y = 8.69 + h + .07
    for s in (-1, 1):
        K.beam((x0 - .95, y, BC[2] + s * (z1 - z0 + 1.62) / 2), (x1 + .95, y, BC[2] + s * (z1 - z0 + 1.62) / 2), .15, .16, 'beam', ends='SE')
        K.beam((BC[0] + s * (x1 - x0 + 1.62) / 2, y, z0 - .95), (BC[0] + s * (x1 - x0 + 1.62) / 2, y, z1 + .95), .15, .16, 'beam', ends='SE')
        K.beam((x0, 9.12, BC[2] + s * (z1 - z0) / 2), (x1, 9.12, BC[2] + s * (z1 - z0) / 2), .06, .86, 'field', skip='tb')
        K.beam((BC[0] + s * (x1 - x0) / 2, 9.12, z0), (BC[0] + s * (x1 - x0) / 2, 9.12, z1), .06, .86, 'field', skip='tb')
    r = Roof((BC[0], BC[2]), (4.70, 4.60), 8.72, 4.45, 0, 'x', .82, .34, .40)
    roof(K, r, (2.64, 2.535), .29, .070, 5, 10, .34, .11, .13, .11, .18, 5, 'bfr')
    finial(K, BC[0], 8.72 + 4.45 + .12, BC[2], .95, 'bfr')
    # ceiling closes the view into the roof
    K.on('bf_beam')
    c = cell(LAC, 'field')
    for i in range(4):
        z = z0 + (z1 - z0) * (i + .5) / 4
        w = (z1 - z0) / 8
        K.quads('lac', [[(x0, 9.45, z - w), (x1, 9.45, z - w), (x1, 9.45, z + w), (x0, 9.45, z + w)]], (0, -1, 0), [[(0, c[1]), (2.6, c[1]), (2.6, c[3]), (0, c[3])]], [.6, .6, .6, 0])
        if i:
            K.beam((x0, 9.38, z - w), (x1, 9.38, z - w), .14, .16, 'beam', skip='t')
    # gold ropes with bows
    K.on('bf_rope', lms=.45, fl=2)
    for p, drop in (((5.98, 7.88, -5.05), 4.0), ((5.98, 7.88, -7.85), 3.3), ((7.55, 7.88, -3.52), 3.7), ((10.1, 7.88, -9.28), 3.8)):
        p = np.array(p)
        t = np.linspace(0, 1, 10)
        q = p - UP * (t * drop)[:, None] + np.stack([.02 * np.sin(5 * t + p[2]), 0 * t, .025 * np.sin(4 * t + p[0])], 1)
        inw = unit(np.array([BC[0] - p[0] if abs(p[0] - 6) < .5 else 0, 0, BC[2] - p[2] if abs(p[0] - 6) > .5 else 0]))
        top = [p + inw * .50 - UP * .10, p + inw * .50 + UP * .50, p + inw * .05 + UP * .52, p + UP * .25]
        rope(K, np.concatenate([top, q]), .034, 6)
        yaw = 90 if abs(p[0] - 6) < .5 else 0
        old = K.R, K.t, K.k
        K.frame(q[-1], yaw)
        tassel(K, (0, -.05, 0), 1.05)
        K.R, K.t, K.k = old
    for a, b, sag in (((5.98, 7.35, -7.85), (5.98, 7.35, -5.05), .55), ((7.55, 7.4, -3.52), (10.9, 7.75, -3.52), .5)):
        t = np.linspace(0, 1, 12)[:, None]
        q = np.array(a) * (1 - t) + np.array(b) * t - UP * (sag * 4 * t * (1 - t))
        rope(K, q, .030, 6)
    # striker log
    K.on('bf_log', lms=.5)
    y = 3.86
    K.tube('lac', [(5.62, y, BC[2]), (6.6, y + .01, BC[2]), (7.72, y, BC[2])], .115, 12, cell(LAC, 'dark'), 2.0)
    for x, s in ((5.62, -1), (7.72, 1)):
        K.on('bf_log')
        t = np.linspace(0, 2 * np.pi, 13)
        c = cell(MET, 'plate')
        for q0, q1, r0, r1 in ((x - s * .20, x + s * .012, .124, .124), (x + s * .012, x + s * .013, .124, 0)):
            P = np.stack([np.stack([np.full(13, q), y + rr * np.sin(t), BC[2] + rr * np.cos(t)], 1) for q, rr in ((q0, r0), (q1, r1))])
            N = np.stack([np.stack([np.full(13, s * 1.0 if r1 == 0 else 0), np.sin(t) * (r1 > 0), np.cos(t) * (r1 > 0)], 1)] * 2)
            K.surf('met', P, np.stack([np.stack([np.linspace(c[0], c[2], 13), np.full(13, v)], 1) for v in (c[1], c[3])]), N)
    for x in (6.05, 7.25):
        rope(K, [(x, y - .13, BC[2]), (x, y + .13, BC[2]), (x - .01, y + 1.2, BC[2]), (x, 6.2, BC[2])], .022, 5)


def bell(K):
    K.on('bell', kind='dyn:bell', fl=3)
    c = tuple(BC)
    b, n, l = cell(MET, 'body', 1), cell(MET, 'nao', 1), cell(MET, 'lip', 1)
    S = 32
    K.lathe('met', [(.955, 3.30), (1.002, 3.32), (1.0, 3.385), (.955, 3.52), (.915, 3.665)], c, S, l, rep=2, angle=60, turn=90)
    K.lathe('met', [(.915, 3.665), (.937, 3.690), (.908, 3.725)], c, S, cell(MET, 'gold'), rep=2, mirror=True, angle=40, tint=(.62, .60, .55))
    K.lathe('met', [(.906, 3.725), (.880, 4.03), (.858, 4.55), (.826, 5.03)], c, S, b, rep=2, angle=60, turn=90)
    K.lathe('met', [(.826, 5.03), (.846, 5.054), (.824, 5.08)], c, S, cell(MET, 'gold'), rep=2, mirror=True, angle=40, tint=(.62, .60, .55))
    K.lathe('met', [(.822, 5.08), (.795, 5.25), (.740, 5.395), (.67, 5.465)], c, S, n, rep=2, angle=60, turn=90)
    K.lathe('met', [(.67, 5.465), (.56, 5.52), (.34, 5.55), (.30, 5.585), (0, 5.605)], c, S // 2, cell(MET, 'dark'), rep=2, mirror=True, angle=50)
    # inside
    pr = [(.976, 3.301), (.875, 3.46), (.80, 4.4), (.72, 5.1), (.45, 5.42), (0, 5.47)]    # 16 corners reach the rim of 32 also between them
    th = np.linspace(0, 2 * np.pi, 17)
    d = cell(MET, 'dark')
    P = np.stack([np.stack([c[0] + r * np.sin(th), np.full(17, y), c[2] + r * np.cos(th)], 1) for r, y in pr])
    N = unit(np.stack([np.stack([-np.sin(th), np.full(17, -.25), -np.cos(th)], 1) for _ in pr]))
    K.surf('met', P, np.stack([np.stack([d[0] + (d[2] - d[0]) * (1 - np.abs(np.linspace(0, 4, 17) % 2 - 1)), np.full(17, d[1] + (d[3] - d[1]) * i / 5)], 1) for i in range(6)]), N, np.array([.42, .42, .42, 0]))
    # lotus bosses where the log strikes
    m = cell(MET, 'medal')
    for a in (-90, 0, 90, 180):
        t = math.radians(a)
        nrm = np.array([math.sin(t), 0, math.cos(t)])
        u = np.cross(UP, nrm)
        o = np.array(c) + UP * 3.93 + nrm * .884
        th = np.linspace(0, 2 * np.pi, 12)
        P, N, U = [], [], []
        for r, h, q in ((.150, -.01, .9), (.138, .032, .6), (0, .052, 0)):
            e = np.cos(th)[:, None] * u + np.sin(th)[:, None] * UP
            P.append(o + e * r + nrm * h)
            N.append(unit(e * q + nrm * (1 - q * .8)))
            U.append(np.stack([(m[0] + m[2]) / 2 + (m[2] - m[0]) * .46 * r / .15 * np.cos(th), (m[1] + m[3]) / 2 + (m[3] - m[1]) * .46 * r / .15 * np.sin(th)], 1))
        K.surf('met', np.array(P), np.array(U), np.array(N), np.array([.72, .70, .62, 0]))
    # crown: a two-headed dragon as loop
    t = np.linspace(-1, 1, 11)
    p = np.stack([c[0] + .30 * np.sin(t * np.pi / 2) * (1 + .12 * np.cos(t * np.pi)), 5.56 + .36 * np.cos(t * np.pi / 2) ** .8, c[2] + .03 * np.sin(t * 6)], 1)
    r = .058 + .022 * np.cos(t * np.pi / 2) + .012 * np.sin(t * 20)
    K.tube('met', p, r, 7, tile=1.0, tint=(1, .95, .85))
    for s in (-1, 1):
        q = np.array([c[0] + s * .30, 5.60, c[2]])
        K.tube('met', [q + (s * -.02, .05, 0), q + (s * .06, .03, 0), q + (s * .15, -.02, 0), q + (s * .20, -.055, 0)], [.085, .090, .065, .03], 6, tile=1.0)
        for w in (-1, 1):
            K.tube('met', [q + (s * .02, .08, w * .04), q + (s * -.03, .15, w * .07), q + (s * -.10, .18, w * .09)], [.024, .016, .005], 4, tile=1.0)


# ------------------------------------------------------------------ gallery on the west side

BAYS = (('A', 5.5), ('B', -5.5))
GX = (-12.114, -8.606)


def gong(K, nm, zc):
    K.on('gong' + nm, kind='dyn:gong' + nm, fl=3)
    c = np.array([-10.36, 2.4, zc])
    g = cell(MET, 'gong')
    n = 28
    th = np.linspace(0, 2 * np.pi, n + 1)
    for s in (1, -1):
        P, N, U = [], [], []
        boss = ((.160, .066, .8), (.09, .096, .4), (0, .104, 0)) if s > 0 else ((.160, .008, -1.1), (.095, -.030, -.55), (0, -.046, 0))
        for r, h, q in ((.750, .0, 1.4), (.742, .036, .5), (.655, .034, -.35), (.62, .010, -.2), (.185, .034, -.2), *boss):
            e = np.stack([0 * th, np.sin(th), -np.cos(th) * s], 1)
            P.append(c + e * r + np.array([s * h, 0, 0]))
            N.append(unit(e * q + np.array([s, 0, 0])))
            U.append(np.stack([(g[0] + g[2]) / 2 + (g[2] - g[0]) * .5 * r / .752 * np.cos(th), (g[1] + g[3]) / 2 + (g[3] - g[1]) * .5 * r / .752 * np.sin(th)], 1))
        K.surf('met', np.array(P), np.array(U), np.array(N))
    for s in (-1, 1):
        z = zc + s * .40
        K.tube('met', [(-10.36, 2.98, z), (-10.36, 3.12, z), (-10.36, 3.35, z)], [.030, .022, .026], 6, tile=1.0, tint=(1, .92, .75))
        t = np.linspace(0, 2 * np.pi, 9)
        K.tube('met', np.stack([-10.36 + .062 * np.sin(t), 2.99 + .062 * np.cos(t), np.full(9, z)], 1), .016, 5, tile=1.0)


def gallery(K):
    y = DECK
    for nm, zc in BAYS:
        dais(K, 'dg' + nm, -12.465, -8.255, zc - 1.98, zc + 1.98, .96, .16, .5005, 50 + ord(nm))
        zs = (zc - 1.683, zc + 1.683)
        K.on('g_col', lms=.6)
        for x in GX:
            for z in zs:
                plinth(K, x, z, .96, .325, .30, False)
                K.column(x, z, 1.25, 5.86, .262, 16, 1, .40, taper=.95, halves=2)
                collar(K, x, z, 4.98, 5.10, .252, 16)
        K.on('g_beam', lms=.5)
        for z in zs:
            K.beam((-12.9, 5.66, z), (-8.10, 5.66, z), .22, .40, 'beamg', ends='SE')
            K.beam((-12.1, 4.72, z), (-8.62, 4.72, z), .18, .30, 'beam')
            for x, s in ((GX[0], 1), (GX[1], -1)):
                K.sleeve((x + s * .22, 4.72, z), (-s, 0, 0), .18, .30, .26, end=False)
                K.sleeve((x + s * .22, 5.66, z), (-s, 0, 0), .22, .40, .30, end=False)
                queti(K, (x + s * .24, 5.46, z), (s, 0, 0), QUETI2 * [.74, .62], .08)
        for x in GX:
            K.beam((x, 5.66, zc - 2.28), (x, 5.66, zc + 2.28), .22, .40, 'beamg', ends='SE')
            for z, s in ((zs[0], 1), (zs[1], -1)):
                K.sleeve((x, 5.66, z + s * .22), (0, 0, -s), .22, .40, .30, end=False)
                queti(K, (x, 5.46, z + s * .24), (0, 0, s), QUETI2 * [.74, .62], .08)
        K.beam((-10.36, 4.70, zs[0] - .28), (-10.36, 4.70, zs[1] + .28), .20, .26, 'beamg', ends='SE')
        K.on('bf_rope')
        for s in (-1, 1):
            rope(K, [(-10.36, 4.92, zc + s * .40), (-10.36, 4.2, zc + s * .40), (-10.36, 3.34, zc + s * .40)], .024, 5)
        # skirt roof around the bay
        r = Roof((-12.05, zc), (4.95, 3.12), 5.42, 2.0, 1.83, 'x', .34, .16, .30)
        roof(K, r, (3.6, 1.95), .28, .066, 5, 10, .34, .09, .11, .10, .20, 60 + ord(nm), 'gr' + nm, vm=.36, only=(0, 1, 2), span={0: (.35, 4.95), 2: (-4.95, -.35)}, soff=True, hipk=.72)
        # the walk above: deck edge, joists, boards
        K.on('g_beam')
        for a, b in (((-14.0, zc + 2.12), (-8.16, zc + 2.12)), ((-8.16, zc + 2.12), (-8.16, zc - 2.12)), ((-8.16, zc - 2.12), (-14.0, zc - 2.12))):
            K.beam((a[0], y - .17, a[1]), (b[0], y - .17, b[1]), .16, .34, 'beam', ends='se')
        K.on('g_ceil', lm='bottom', lmg='g_ceil' + nm, lms=.45)
        f = cell(DECO, 'floor')
        for i in range(8):
            x0, x1 = -14 + 5.84 * i / 8, -14 + 5.84 * (i + 1) / 8
            K.quads('deco', [[(x0, 5.93, zc - 2.05), (x1, 5.93, zc - 2.05), (x1, 5.93, zc + 2.05), (x0, 5.93, zc + 2.05)]], (0, -1, 0), [[(f[0], f[1]), (f[0], f[3]), (f[2], f[3]), (f[2], f[1])]], [.9, .85, .8, 0])
            K.beam((x0 + .1, 5.88, zc - 2.05), (x0 + .1, 5.88, zc + 2.05), .10, .12, 'beam', skip='t')
        for i in range(3):
            z0 = zc - 4.4 / 2 + 4.4 * i / 3
            K.quads('deco', [[(-16.7, 5.88, z0), (-14.0, 5.88, z0), (-14.0, 5.88, z0 + 4.4 / 3), (-16.7, 5.88, z0 + 4.4 / 3)]], (0, -1, 0), [[(f[0], f[1]), (f[2], f[1]), (f[2], f[3]), (f[0], f[3])]], [.9, .85, .8, 0])
    # long skirt roofs between the bays and to the north and south
    for i, (a, b) in enumerate(((-3.30, 3.30), (-15.6, -7.7), (7.7, 13.2))):
        r = Roof((-21, 0), (7.85, 60), 5.46, 3.2, 40, 'z', 0, 0, .30)
        roof(K, r, (6.75, 50), .28, .066, 9, 40, .34, .09, .11, .10, .20, 70 + i, 'gs%d' % i, vm=.155, only=(1,), span={1: (-b, -a)}, hips=False)
        K.on('g_beam')
        a, b = a - (.8 if i == 1 else 0), b + (1.4 if i == 2 else 0)                        # the walk goes on beyond the last roof: closed from below as far as its boards reach
        K.beam((-14.02, y - .17, b), (-14.02, y - .17, a), .16, .34, 'beam')
        K.beam((-14.36, 5.70, b + .1), (-14.36, 5.70, a - .1), .22, .36, 'beamg')
        K.on('g_ceil', lm='bottom', lmg='g_ceil_s%d' % i, lms=.4)
        f = cell(DECO, 'floor')
        n = max(1, round((b - a) / 1.0))
        for j in range(n):
            z0, z1 = a + (b - a) * j / n, a + (b - a) * (j + 1) / n
            K.quads('deco', [[(-16.7, 5.88, z0), (-14.0, 5.88, z0), (-14.0, 5.88, z1), (-16.7, 5.88, z1)]], (0, -1, 0), [[(f[0], f[1]), (f[2], f[1]), (f[2], f[3]), (f[0], f[3])]], [.9, .85, .8, 0])
            K.beam((-16.7, 5.82, z0 + .15), (-14.0, 5.82, z0 + .15), .10, .13, 'beam', skip='t')
    # columns of the lower walk, low railing between them, plaster wall behind
    K.on('g_col')
    zz = [-15.2, -11.9, -8.9, -5.5, -2.2, 2.2, 5.5, 8.9, 12.2]
    for z in zz:
        plinth(K, -14.36, z, 0, .27, .24, False)
        K.column(-14.36, z, .23, 5.55, .20, 12, 1, .36, taper=.96, halves=2)
        collar(K, -14.36, z, 4.9, 5.0, .192, 12)
        K.on('g_beam')
        for s in (-1, 1):
            queti(K, (-14.36, 5.52, z + s * .19), (0, 0, s), QUETI2 * [.70, .52], .07)
        K.on('g_col')
    for a, b in zip(zz[:-1], zz[1:]):
        if abs((a + b) / 2) < 1.5:
            continue
        railing(K, (-14.36, b - .22), (-14.36, a + .22), 'g_rail', posts=False, seed=int(a * 7) % 97, h=.98, planar='+x')
    K.on('g_wall', lm='+x', lmg='g_wall', lms=.5)
    zz = np.arange(-16.4, 15.0, 1.9)
    for a, b in zip(zz[:-1], zz[1:]):
        P = np.array([[(-16.72, h, z) for h in np.linspace(.52, 5.9, 9)] for z in np.linspace(b, a, 4)])
        t = .62 + .22 * fbm(P, .42, 3, 61) - .15 * smooth(4.4, 5.9, P[..., 1]) - .13 * smooth(-.1, .5, vnoise(P * [1, .10, 1], 1.5, 63)) * smooth(1.2, 3.6, P[..., 1])
        w = smooth(1.9, .7, P[..., 1] + 1.1 * vnoise(P, .8, 62))[..., None]                # damp foot, a little green
        C = np.concatenate([t[..., None] * (1 - w) + t[..., None] * w * np.array([.60, .68, .52]), 0 * w], -1)
        K.surf('plaster', P, np.stack([-P[..., 2], P[..., 1]], -1) / 2.6, np.broadcast_to(np.array([1.0, 0, 0]), P.shape), C)
    for z in (-15.2, -11.9, -8.9, -5.5, -2.2, 2.2, 5.5, 8.9, 12.2):                        # timber frame in the wall
        K.beam((-16.70, .55, z), (-16.70, 5.9, z), .24, .16, 'beam', skip='b', up=(1, 0, 0), tint=(.50, .46, .46))
    K.beam((-16.69, 5.40, 14.6), (-16.69, 5.40, -16.4), .14, .30, 'beam', skip='lt', tint=(.50, .46, .46))
    K.courses((-16.64, 14.8), (-16.64, -16.4), 0, .55, .28, .7, 1.3)
    K.on('g_floor', lm='top', lmg='g_floor', lms=.7)
    for i in range(18):
        z = -16 + 32 * i / 18
        for j in range(2):
            x = -16.7 + 1.35 * j
            K.panel((0, 0, 0), (1, 0, 0), (0, 0, -1), [(x, -z - 1.78), (x + 1.35, -z - 1.78), (x + 1.35, -z), (x, -z)], .015, 'step', 2.0, None, stone_tint(K.rng, .8, 1.1))
    # railing of the upper walk
    pts = [(-13.92, 14.4), (-13.92, 7.52), (-8.24, 7.52), (-8.24, 3.48), (-13.92, 3.48), (-13.92, -3.48), (-8.24, -3.48), (-8.24, -7.52), (-13.92, -7.52), (-13.92, -16.4)]
    for i, (a, b) in enumerate(zip(pts[:-1], pts[1:])):
        railing(K, a, b, 'g_up' + 'xzxzxzxzx'[i], y=y, h=.96, simple=True, seed=200 + i, first=i == 0, lms=.5, planar=('-z' if b[0] < a[0] else '+z') if a[1] == b[1] else '+x')
    # snow on the walk
    K.on('g_snow', lm='top', lmg='g_snow', lms=.35)
    K.snowcap((-16.9, -16), (-14.0, 14.6), y, .10, 4, 26, 8)
    for _, zc in BAYS:
        K.snowcap((-14.0, zc - 2.1), (-8.2, zc + 2.1), y, .10, 8, 6, 9 + int(zc))


# ------------------------------------------------------------------ north: stairs, arch bridge

def north(K):
    rng = np.random.default_rng(77)
    y = DECK
    # great stairs
    xa, xb = -10.7, -6.9
    n, z0, z1 = 32, -16.45, -25.0
    K.on('st', lm='top', lmg='st', lms=.6)
    for i in range(n):
        a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        c = cuts(rng, xa, xb, 3 - i % 2, .2)
        for u, w in zip(c[:-1], c[1:]):
            K.tread(u, w, y * i / n - .02, y * (i + 1) / n, a, b - .04, 'step', 2.0, stone_tint(rng, .75, 1.1))
    # stringers with sloping handrails
    for x, front in ((xa - .24, 1), (xb + .24, -1)):
        for i in range(8):
            q0, q1 = z0 + .35 + (z1 - z0 - .35) * i / 8, z0 + .35 + (z1 - z0 - .35) * (i + 1) / 8
            h0, h1 = max(0, (z0 - q0) / (z0 - z1) * y) + .22, max(0, (z0 - q1) / (z0 - z1) * y) + .22
            t = stone_tint(rng, .8, 1.1)
            P = [(x - .24, h0, q0), (x + .24, h0, q0), (x + .24, h1, q1), (x - .24, h1, q1)]
            nn = unit(np.cross(np.array(P[1]) - P[0], np.array(P[2]) - P[0]))
            K.quads('ashlar', [P], nn, [[(0, q0 / 3), (.16, q0 / 3), (.16, q1 / 3), (0, q1 / 3)]], [*t, .75])
            for s in (-1, 1):
                X_ = x + .24 * s
                lo0, lo1 = (0, 0) if (s == 1) == (x < -8) else (-6, -6)
                K.quads('ashlar', [[(X_, lo0, q0), (X_, lo1, q1), (X_, h1, q1), (X_, h0, q0)]], (s, 0, 0), [[(q0 / 3, lo0 / 3), (q1 / 3, lo1 / 3), (q1 / 3, h1 / 3), (q0 / 3, h0 / 3)]], [*t, 0])
        K.quads('ashlar', [[(x - .24, -.3, z0 + .35), (x + .24, -.3, z0 + .35), (x + .24, .22, z0 + .35), (x - .24, .22, z0 + .35)]], (0, 0, 1), [[(0, 0), (.16, 0), (.16, .17), (0, .17)]])
        a, b = (x, z0 + .15), (x, z1)
        if x > -8:
            railing(K, b, a, 'st_rail', 5, .96, True, y=y + .2, y1=.24, simple=True, seed=300, planar='+x')
        else:
            railing(K, a, b, 'st_rail2', 5, .96, True, y=.24, y1=y + .2, simple=True, seed=301, planar='+x')
    K.on('st_snow', lm='top', lmg='st_snow', lms=.4)
    for i in range(n):                                                                    # untrodden snow at the ends of the steps
        a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        for x, s in ((xa, 1), (xb, -1)):
            w = .55 + .45 * vnoise(np.array([[i * .23, 3.1 * s, 0]]), 1.0, 5)[0]
            K.snowcap((min(x, x + s * w), b), (max(x, x + s * w), a + .02), y * (i + 1) / n, .07, 3, 1, i * 7 + int(s), .0, .05)
    # rope across the foot of the stairs
    K.on('st_rail')
    t = np.linspace(0, 1, 15)[:, None]
    rope(K, np.array([xa + .05, .92, z0 + .30]) * (1 - t) + np.array([xb - .05, .92, z0 + .30]) * t - UP * (.34 * 4 * t * (1 - t)), .026, 6, tint=(.70, .13, .10))
    # landing and bridge
    X0, X1, ZN, ZS = -10.9, 21.0, -28.6, -25.6
    cam = lambda x: y + .75 * np.exp(-((np.asarray(x, float) - 2.6) / 6.5) ** 2)              # gentle rise of the deck over the great arch
    K.on('br_top', lm='top', lmg='br_top', lms=.35)
    K.wall((xa - .5, z1), (xb + .5, z1), y - .4, y - .02)
    xs = np.linspace(X0, X1, 27)
    P = np.array([[(x, float(cam(x)), z) for z in (ZS, ZN)] for x in xs])
    K.surf('step', P, P[..., [0, 2]] / 2, np.broadcast_to(UP, P.shape), np.array([.9, .9, .9, .85]))
    K.surf('step', np.array([[(x, y, z) for z in (z1, ZS)] for x in (X0, xb + .5)]), np.array([[(x / 2, z / 2) for z in (z1, ZS)] for x in (X0, xb + .5)]), np.broadcast_to(UP, (2, 2, 3)), np.array([.9, .9, .9, .85]))
    arches = [(2.6, 1.04, 4.6), (12.4, 1.66, 3.4)]                                         # they spring from a bed joint of the courses
    K.on('br', lm='+z', lmg='br', lms=.42)
    # voussoirs
    for cx, cy, r in arches:
        m = 17 if r > 4 else 13
        for i in range(m):
            a0, a1 = math.pi * (1 - i / m), math.pi * (1 - (i + 1) / m)
            o = .62 if i != m // 2 else .80
            po = [(cx + r * math.cos(a0), cy + r * math.sin(a0)), (cx + (r + o) * math.cos(a0), cy + (r + o) * math.sin(a0)), (cx + (r + o) * math.cos(a1), cy + (r + o) * math.sin(a1)), (cx + r * math.cos(a1), cy + r * math.sin(a1))]
            K.panel((0, 0, ZS + .06), (1, 0, 0), UP, po[::-1], .022, 'ashlar', 3.0, None, stone_tint(rng, .85, 1.15))
        c = cell(MET, 'medal')
        q, w = cy + r + .42, .26
        K.quads('met', [[(cx - w, q - w, ZS + .11), (cx + w, q - w, ZS + .11), (cx + w, q + w, ZS + .11), (cx - w, q + w, ZS + .11)]], (0, 0, 1), [[(c[0], c[1]), (c[2], c[1]), (c[2], c[3]), (c[0], c[3])]])
        # reveal of the arch
        th = np.linspace(0, np.pi, m + 1)                                                  # same corners as the arch stones, else daylight shows between the two
        P = np.array([[(cx + (r + .003) * math.cos(t), cy + (r + .003) * math.sin(t), z) for z in (ZS + .045, ZN)] for t in th])
        N = np.array([[(-math.cos(t), -math.sin(t), 0)] * 2 for t in th])
        K.surf('ashlar', P, np.array([[(t * r / 3, z / 3) for z in (ZS, ZN)] for t in th]), N, np.array([.8, .8, .78, 0]))
        for s in (-1, 1):
            K.surf('ashlar', np.array([[(cx + s * (r + .003), h, z) for z in (ZS - .012, ZN)] for h in (-14, cy)]), np.array([[(z / 3, h / 3) for z in (ZS, ZN)] for h in (-14, cy)]), np.broadcast_to(np.array([-s, 0, 0.0]), (2, 2, 3)), np.array([.75, .75, .74, 0]))
            x_ = sorted((cx + s * (r + .01), cx + s * (r + .34)))
            K.backing([[(x_[0], -3.4, ZS - .045), (x_[1], -3.4, ZS - .045), (x_[1], cy + .5, ZS - .045), (x_[0], cy + .5, ZS - .045)]], (0, 0, 1), .5)
    # spandrels: courses of stone cut by the arches
    h = .62
    for j in range(-5, 12):
        a, b = j * h - .2, (j + 1) * h - .2
        x = X0 + rng.uniform(0, .5)
        xe = X0
        while xe < X1:
            x = min(xe + rng.uniform(1.0, 2.2), X1)
            po = [[xe, a], [x, a], [x, b], [xe, b]]
            xe = x
            top = float(cam((po[0][0] + po[1][0]) / 2)) - .32
            if a >= top - .08:
                continue
            po[2][1] = po[3][1] = min(b, top)
            skip = False
            for cx, cy, r in arches:                                                     # keep out of the openings
                R = r + (.58 if b > cy + .01 else 0)                                      # the arch stones stand on the pier
                d = lambda q: math.hypot(q[0] - cx, max(q[1] - cy, 0))
                if all(d(q) < R for q in po):
                    skip = True
                elif any(d(q) < R for q in po):
                    s = -1 if (po[0][0] + po[1][0]) / 2 < cx else 1
                    for q in po:
                        if d(q) < R:
                            q[0] = cx + s * math.sqrt(max(R * R - max(q[1] - cy, 0) ** 2, 0))
                    if abs(po[1][0] - po[0][0]) + abs(po[2][0] - po[3][0]) < .16 or po[1][0] < po[0][0] - .01 or po[2][0] < po[3][0] - .01:
                        skip = True
            if not skip:
                q = np.array(po)
                keep = [i for i in range(4) if np.linalg.norm(q[i] - q[(i + 1) % 4]) > .02]
                if len(keep) >= 3:
                    k = .62 + .38 * smooth(-3, 3, a)
                    K.panel((0, 0, ZS), (1, 0, 0), UP, q[keep], .022, 'ashlar', 3.0, None, stone_tint(rng, .78, 1.1) * k, out=rng.uniform(-.02, .02))
    K.arch_backing(ZS, 1, X0, X1, -3.4, lambda x: cam(x) - .10, [(cx, cy, r + .30) for cx, cy, r in arches])
    # cornice with snow, railing with banner posts
    xs = np.linspace(xb + .5, X1, 15)
    for a, b in zip(xs[:-1], xs[1:]):
        q = [(a, float(cam(a)) - .30, ZS + .16), (b, float(cam(b)) - .30, ZS + .16), (b, float(cam(b)) + .02, ZS + .16), (a, float(cam(a)) + .02, ZS + .16)]
        K.quads('ashlar', [q], (0, 0, 1), [[(a / 3, 0), (b / 3, 0), (b / 3, .1), (a / 3, .1)]], [*stone_tint(rng, .9, 1.15), 0])
        railing(K, (a, ZS + .02), (b, ZS + .02), 'br_rail', 1, .98, y=float(cam(a)), y1=float(cam(b)), last=b == xs[-1], simple=True, seed=int(a * 3) % 89, lms=.5, planar='+z')
        if a > -5:                                                                       # far side: seen only through the near one
            K.on('br_rail2', lms=.2)
            for h_ in (.98, .69):
                K.beam((a, float(cam(a)) + h_, ZN + .1), (b, float(cam(b)) + h_, ZN + .1), .10, .09, 'beam', skip='lb')
            K.post(b, ZN + .1, float(cam(b)), float(cam(b)) + 1.16, .15, skip='bl')
            K.on('br')
    K.on('br_snow', lm='top', lmg='br_top', lms=.35)
    K.snowline([(x, float(cam(x)) + .02, ZS + .10) for x in np.linspace(xb + .6, X1, 30)], .15, .09, 0, .45, 11, .5)
    # end pier walls towards the gorge under the stairs
    K.on('br_e', lm='+x', lmg='br_e', lms=.4)
    K.wall((xb + .48, z0 + .35), (xb + .48, ZS), -14, .0, nx=4, ny=4, tint=(.8, .8, .8))
    # parapet along the north edge of the yard
    para(K, (-6.4, -16.2), (14.15, -16.2), 'pn', 500)


def para(K, a, b, nm, seed, y=0.0, kerb=.17):
    """stone kerb with a lacquer railing on it; visible side on the right going from a to b"""
    a, b = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float)
    L = np.linalg.norm(b - a)
    t = (b - a) / L
    f = np.cross(t, UP)
    rng = np.random.default_rng(seed)
    K.on(nm + '_k', lms=.8)
    c = cuts(rng, 0, L, round(L / 1.15))
    old = K.R, K.t, K.k
    yaw = math.degrees(math.atan2(f[0], f[2]))
    for u, w in zip(c[:-1], c[1:]):                                                      # x along, z towards the yard
        K.frame(a + t * u, yaw)
        K.stone((0, -.05, -.24), (w - u, kerb, .20), 'ashlar', 3.0, .025, 'y', stone_tint(rng, .72, 1.0))
    K.R, K.t, K.k = old
    railing(K, (a[0], a[2]), (b[0], b[2]), nm, h=1.0, y=kerb, seed=seed, planar=('+x' if f[0] > 0 else '-x') if abs(f[0]) > .7 else '+z' if f[2] > 0 else '-z')
    K.on(nm + '_snow')
    K.snowline([a + t * u - f * .03 + UP * (kerb - .01) for u in np.linspace(.2, L - .2, 12)], .30, .10, 0, .5, seed + 1, .35)


# ------------------------------------------------------------------ gate tower on the south side

def south(K):
    rng = np.random.default_rng(91)
    zf = 16.22
    W, H, ar, ay = 7.4, 4.35, 1.75, 2.05
    K.on('ga', lm='-z', lmg='ga', lms=.8)
    # masonry front with an arch (seen from the yard: x runs to the left)
    for j in range(9):
        a, b = H * j / 9 + (rng.uniform(-.03, .03) if j else 0), H * (j + 1) / 9
        xe = -W + rng.uniform(-.5, 0)
        while xe < W:
            x = min(xe + rng.uniform(.7, 1.45), W)
            if W - x < .35:
                x = W
            po = [[max(xe, -W), a], [x, a], [x, b], [max(xe, -W), b]]
            xe = x
            R = ar + .50
            d = lambda q: math.hypot(q[0], max(q[1] - ay, 0))
            if all(d(q) < R for q in po):
                continue
            if any(d(q) < R for q in po):
                s = -1 if po[0][0] + po[1][0] < 0 else 1
                for q in po:
                    if d(q) < R:
                        q[0] = s * math.sqrt(max(R * R - max(q[1] - ay, 0) ** 2, 0))
                if abs(po[1][0] - po[0][0]) + abs(po[2][0] - po[3][0]) < .16 or po[1][0] < po[0][0] - .01 or po[2][0] < po[3][0] - .01:
                    continue
            q = np.array(po)
            q = np.stack([-q[:, 0], q[:, 1]], 1)[::-1]
            keep = [i for i in range(4) if np.linalg.norm(q[i] - q[(i + 1) % 4]) > .02]
            if len(keep) >= 3:
                g = 1 - .42 * math.exp(-max(a, 0) / .45)
                K.panel((0, 0, zf), (-1, 0, 0), UP, q[keep], .020, 'ashlar', 3.0, None, stone_tint(rng, .82, 1.15) * g, out=rng.uniform(-.015, .015))
    m = 13
    for i in range(m):
        a0, a1 = math.pi * i / m, math.pi * (i + 1) / m
        o = .52 if i != m // 2 else .66
        po = [(ar * math.cos(a0), ay + ar * math.sin(a0)), ((ar + o) * math.cos(a0), ay + (ar + o) * math.sin(a0)), ((ar + o) * math.cos(a1), ay + (ar + o) * math.sin(a1)), (ar * math.cos(a1), ay + ar * math.sin(a1))]
        K.panel((0, 0, zf - .07), (-1, 0, 0), UP, po, .022, 'ashlar', 3.0, None, stone_tint(rng, .95, 1.25))
    for s in (-1, 1):
        for j in range(3):
            K.panel((0, 0, zf - .07), (-1, 0, 0), UP, [(s * ar if s > 0 else -ar - .52, ay * j / 3), (s * ar + .52 if s > 0 else -ar, ay * j / 3), (s * ar + .52 if s > 0 else -ar, ay * (j + 1) / 3), (s * ar if s > 0 else -ar - .52, ay * (j + 1) / 3)], .022, 'ashlar', 3.0, None, stone_tint(rng, .8, 1.1))
    K.on('ga_w', lm='+x', lmg='ga_w', lms=.5)                                              # flanks of the gate
    K.wall((W - .03, zf + 6.0), (W - .03, zf), 0, H, nx=5, ny=4, tint=(.85, .85, .85))
    K.wall((W - .03, zf + 6.0), (W - .03, zf), -12, 0, 'rock', 4.0, 3, 5, tint=(.62, .62, .62), batter=-.06)
    for i in range(4):
        K.stone((W - .4, H - .02, zf + .5 + 1.4 * i), (W + .12, H + .22, zf + .5 + 1.4 * (i + 1)), 'ashlar', 3.0, .03, 'xzZ', stone_tint(rng, .9, 1.2), cov=.9)
    K.on('ga_w2', lm='-x', lmg='ga_w2', lms=.5)
    K.wall((.03 - W, zf), (.03 - W, zf + 6.0), 0, H, nx=5, ny=4, tint=(.85, .85, .85))
    K.wall((.03 - W, zf), (.03 - W, zf + 6.0), -12, 0, 'rock', 4.0, 3, 5, tint=(.62, .62, .62), batter=-.06)
    for i in range(4):
        K.stone((-W - .12, H - .02, zf + .5 + 1.4 * i), (-W + .4, H + .22, zf + .5 + 1.4 * (i + 1)), 'ashlar', 3.0, .03, 'XzZ', stone_tint(rng, .9, 1.2), cov=.9)
    K.on('ga')
    c = cell(MET, 'medal')
    q, w = ay + ar + .33, .23
    K.quads('met', [[(w, q - w, zf - .11), (-w, q - w, zf - .11), (-w, q + w, zf - .11), (w, q + w, zf - .11)]], (0, 0, -1), [[(c[0], c[1]), (c[2], c[1]), (c[2], c[3]), (c[0], c[3])]])
    K.arch_backing(zf, -1, -W + .02, W - .02, 0, H, [(0, ay, ar + .25)])
    # reveal and doors
    K.on('ga_in', lms=.6)
    th = np.linspace(0, np.pi, 13)
    zd = zf + .62
    P = np.array([[(ar * math.cos(t), ay + ar * math.sin(t), z) for z in (zf - .07, zd)] for t in th])
    K.surf('ashlar', P, np.array([[(t * ar / 3, z / 3) for z in (zf, zd)] for t in th]), np.array([[(-math.cos(t), -math.sin(t), 0)] * 2 for t in th]), np.array([.7, .7, .7, 0]))
    for s in (-1, 1):
        K.quads('ashlar', [[(s * ar, 0, zf - .07), (s * ar, 0, zd), (s * ar, ay, zd), (s * ar, ay, zf - .07)]], (-s, 0, 0), [[(0, 0), (.23, 0), (.23, .7), (0, .7)]], [.7, .7, .7, 0])
    d = cell(DECO, 'door')
    for s in (-1, 1):                                                                   # two leaves; the ring plate sits at the middle
        x = np.sin(np.linspace(0, np.pi / 2, 9)) * 1.025                                 # a little larger than the opening
        top = ay + 1.025 * ar * np.cos(np.linspace(0, np.pi / 2, 9))
        for i in range(8):
            u0, u1 = d[2] + (d[0] - d[2]) * x[i], d[2] + (d[0] - d[2]) * x[i + 1]
            v = lambda t: d[1] + (d[3] - d[1]) * t / (ay + ar)
            K.quads('deco', [[(s * x[i + 1] * ar, 0, zd), (s * x[i] * ar, 0, zd), (s * x[i] * ar, top[i], zd), (s * x[i + 1] * ar, top[i + 1], zd)]], (0, 0, -1), [[(u1, d[1]), (u0, d[1]), (u0, v(top[i])), (u1, v(top[i + 1]))]])
    # cornice and railing on the platform
    K.on('ga2', lms=.6)
    xs = cuts(rng, -W - .12, W + .12, 11)
    for a, b in zip(xs[:-1], xs[1:]):
        K.stone((a, H - .02, zf - .20), (b, H + .22, zf + .5), 'ashlar', 3.0, .03, 'Z', stone_tint(rng, .9, 1.2), cov=.9)
    railing(K, (W, zf + .02), (-W, zf + .02), 'ga_rail', 7, .92, y=H + .22, simple=True, seed=600, planar='-z', lms=.5)
    for s in (-1, 1):
        railing(K, *(((W, zf + 5.4), (W, zf + .02)) if s > 0 else ((-W, zf + .02), (-W, zf + 5.4))), 'ga_rail%d' % s, 2, .92, y=H + .22, simple=True, snow=False, seed=601, planar='+x' if s > 0 else '-x', lms=.4, first=s < 0, last=s > 0, both=False)
    K.on('ga_top', lm='top', lmg='ga_top', lms=.3)
    K.snowcap((-W, zf + .25), (W, zf + 6), H + .2, .10, 12, 4, 3)
    # tower: five bays of columns, lit lattice screens, two roofs
    y0 = H + .22
    zc = zf + 3.4
    xs = [-5.0, -3.0, -1.05, 1.05, 3.0, 5.0]
    z1 = zc - 1.75
    K.on('gt', lms=.45)
    for x in xs:
        plinth(K, x, z1, y0, .27, .22, False)
        K.column(x, z1, y0 + .21, y0 + 3.0, .185, 12, 2, .30, halves=2)
    for x in (-5.0, 5.0):
        K.column(x, zc + 1.75, y0, y0 + 3.0, .185, 8, 1, .30, halves=2)
        s = np.sign(x)
        a, b = ((x, z1), (x, zc + 1.75)) if s < 0 else ((x, zc + 1.75), (x, z1))
        K.beam((a[0], y0 + 1.5, a[1]), (b[0], y0 + 1.5, b[1]), .10, 2.8, 'field', skip='tb')
        K.beam((x, y0 + 2.82, z1 - .4), (x, y0 + 2.82, zc + 2.1), .20, .34, 'beamg', ends='SE')
    K.beam((-5.5, y0 + 2.82, z1), (5.5, y0 + 2.82, z1), .20, .34, 'beamg', ends='SE')
    K.beam((-5.0, y0 + 2.42, z1), (5.0, y0 + 2.42, z1), .12, .16, 'beam')
    for x, w in ((-4.0, .8), (-2.03, .78), (2.03, .78), (4.0, .8), (0, .85)):
        lattice(K, (x, y0 + .30, z1 + .05), w, 2.02, (0, 0, -1), 5 if w < .82 else 6, 7)
    for x in xs:
        K.on('gt')
        for s in (-1, 1):
            if abs(x + s) < 5.2:
                queti(K, (x + s * .18, y0 + 2.34, z1 - .02), (s, 0, 0), QUETI2 * [.55, .42], .06)
    br, h = bracket_set(K, .86, 1, light=True)
    K.on('gt_brk', lm='-z', lmg='gt_brk', lms=.5)
    for x in np.linspace(-5.0, 5.0, 9):
        K.put(br, (x, y0 + 3.0, z1), 180)
    r = Roof((0, zc), (6.95, 3.65), y0 + 2.95, 3.2, 3.3, 'x', .72, .32, .36)
    roof(K, r, (5.0, 1.75), .34, .078, 6, 16, .42, .11, .13, .11, .20, 80, 'gt1', lod=1, vm=.52, only=(1, 2, 3), lms=.6)
    y1 = r.at(2, 0, .52)[1]
    K.on('gt')
    zz = zc - 1.45
    for x in (-4.35, -2.6, -.9, .9, 2.6, 4.35):
        K.column(x, zz, y1 - .5, y1 + 1.45, .15, 10, 1, .2, halves=2)
    K.beam((-4.7, y1 + 1.36, zz), (4.7, y1 + 1.36, zz), .18, .28, 'beamg', ends='SE')
    K.beam((-4.4, y1 + .10, zz), (4.4, y1 + .10, zz), .16, .20, 'beam')
    for x, w in ((-3.48, .72), (-1.75, .70), (1.75, .70), (3.48, .72)):
        lattice(K, (x, y1 + .2, zz + .05), w, 1.0, (0, 0, -1), 6, 4)
    p = cell(DECO, 'plaque')
    K.on('gt')
    a, b = np.array([0, y1 + .62, zz - .20]), np.array([0, .40, -.10])                     # name board leans forward
    K.quads('deco', [[a + (1.0, 0, 0) - b * .9, a + (-1.0, 0, 0) - b * .9, a + (-1.0, 0, 0) + b * .9, a + (1.0, 0, 0) + b * .9]], unit((0, -.24, -1)), [[(p[0], p[1]), (p[2], p[1]), (p[2], p[3]), (p[0], p[3])]])
    for s in (-1, 1):
        K.beam((s * 4.35, y1 + .7, zz) if s < 0 else (s * 4.35, y1 + .7, zc + 1.45), (s * 4.35, y1 + .7, zc + 1.45) if s < 0 else (s * 4.35, y1 + .7, zz), .10, 1.5, 'field', skip='tb')
    K.on('gt_brk2', lm='-z', lmg='gt_brk2', lms=.5)
    for x in np.linspace(-4.35, 4.35, 7):
        K.put(br, (x, y1 + 1.5, zz), 180)
    r = Roof((0, zc), (6.1, 3.45), y1 + 1.42, 3.0, 2.75, 'x', .78, .34, .38)
    roof(K, r, (4.35, 1.45), .34, .078, 6, 14, .42, .11, .13, .11, .20, 81, 'gt2', lod=1, only=(1, 2, 3), lms=.6)
    ridge(K, r, .50, .20, 'gt2', 1.0)


def lattice(K, c, hw, h, n, nx, ny):
    """window: glowing paper behind a lattice of thin bars. c = middle of the lower edge, hw = half width"""
    c, n = np.asarray(c, float), np.asarray(n, float)
    u = np.cross(UP, n)
    part = K.part
    K.on('glow', lm='none', fl=2)
    K.quads('glow', [[c - u * hw, c + u * hw, c + u * hw + UP * h, c - u * hw + UP * h]], n, [[(0, 0), (1, 0), (1, 1), (0, 1)]], [.55, .50, .45, 0])
    K.on(part)
    f = c + n * .035
    s = cell(LAC, 'field')
    for i in range(nx + 1):
        x = -hw + 2 * hw * i / nx
        w = .045 if i in (0, nx) else .016
        K.quads('lac', [[f + u * (x - w), f + u * (x + w), f + u * (x + w) + UP * h, f + u * (x - w) + UP * h]], n, [[(0, s[1]), (0, s[1] + .02), (h / 2, s[1] + .02), (h / 2, s[1])]], [.8, .8, .8, 0])
    for j in range(ny + 1):
        y = h * j / ny
        w = .05 if j in (0, ny) else .016
        K.quads('lac', [[f - u * hw + UP * (y - w), f + u * hw + UP * (y - w), f + u * hw + UP * (y + w), f - u * hw + UP * (y + w)]], n, [[(0, s[1]), (hw, s[1]), (hw, s[1] + .02), (0, s[1] + .02)]], [.9, .9, .9, 0])


# ------------------------------------------------------------------ things in the yard

def screens(K):
    """four double folding screens: six leaves a side, standing in a shallow zigzag, pictures running over three leaves"""
    for i, (x0, x1, z0, z1) in enumerate(((-6.09, -2.85, 5.765, 6.435), (2.85, 6.09, 5.765, 6.435), (-4.73, -1.49, -4.755, -4.085), (1.49, 4.73, -4.755, -4.085))):
        rng = np.random.default_rng(700 + i)
        K.on('scr%d' % i, lms=1.0)
        zc, n = (z0 + z1) / 2, 6
        w = (x1 - x0 - .054) / n
        crest = np.array([(-.5, 0), (-.5, .045), (-.36, .055), (-.20, .092), (0, .114), (.20, .092), (.36, .055), (.5, .045), (.5, 0)])
        g = cell(MET, 'plate')
        for sd in (1, -1):
            K.on('scr%d%s' % (i, 's' if sd > 0 else 'n'), lm='+z' if sd > 0 else '-z', lmg='scr%d%s' % (i, 's' if sd > 0 else 'n'), lms=1.0)
            fold = lambda k: np.array([x0 + .027 + w * k, 0, zc + sd * (.292 + (.034 if (k + (sd < 0)) % 2 else -.034))])
            P = [fold(k) for k in range(n + 1)]
            for k in range(n):
                a, b = (P[k], P[k + 1]) if sd > 0 else (P[k + 1], P[k])                    # left to right seen from the front
                t = unit(b - a)
                f = np.cross(t, UP)
                L = np.linalg.norm(b - a)
                e = .0265                                                                  # the stiles of neighbours overlap at the fold
                for q, s_ in ((a + t * e, -1), (b - t * e, 1)):                             # stiles with gilded shoes
                    K.beam(q + UP * .03, q + UP * 1.345, .058, .050, 'beam', up=f, skip='b', ends='e')           # closed at the top: the board stands a little further back
                    K.sleeve(q + UP * .028, -UP, .058, .050, .115, .005, end=False, up=f, skip='b')
                back = [np.array([v[0], 1.329, zc + sd * .22]) for v in (b, a)]
                K.quads('lac', [[a + UP * 1.329, b + UP * 1.329, *back]], UP, [[(0, .62), (.27, .62), (.27, .60), (0, .60)]], [.5, .45, .45, 0])      # closes the top between leaf and lid
                a1, b1 = a + t * .052, b - t * .052
                for y, h, st in ((.125, .085, 'beam'), (.50, .060, 'beam'), (1.305, .080, 'beamg')):
                    K.beam(a1 + UP * y, b1 + UP * y, .042, h, st, skip='l')
                c = cell(LAC, 'panel')
                m = L - .104
                u = .012 + rng.integers(2) * .5 + rng.uniform(0, .47 - m / 2)
                r = [a1 + UP * .165, b1 + UP * .165, b1 + UP * .472, a1 + UP * .472]
                K.quads('lac', [[q + f * .004 for q in r]], f, [[(u, c[1]), (u + m / 2, c[1]), (u + m / 2, c[3]), (u, c[3])]], [.92, .85, .85, 0])
                j = k if sd > 0 else n - 1 - k
                c = cell(DECO, 'scrA' if (j < 3) == (i % 2 == 0) else 'scrB', 2)
                u0, u1 = c[0] + (c[2] - c[0]) * ((j % 3) + .06) / 3, c[0] + (c[2] - c[0]) * ((j % 3) + .94) / 3
                r = [a1 + UP * .53, b1 + UP * .53, b1 + UP * 1.265, a1 + UP * 1.265]
                K.quads('deco', [[q + f * .003 for q in r]], f, [[(u0, c[1]), (u1, c[1]), (u1, c[3]), (u0, c[3])]], [.72, .66, .70, 0])
                K.cutout((a + b) / 2 + UP * 1.341 - f * .004, t, UP, crest * [L - .012, 1.0], .040, 'lac', 'beam', hide=((crest[-1] * [L - .012, 1], crest[0] * [L - .012, 1]),))
                if rng.random() < .62:                                                    # a little snow has stayed on the crown of the leaf and follows its curve
                    q0, q1 = (rng.uniform(.7, 1.0) - .7) / .3, (rng.uniform(-.06, .06) + .06) / .12
                    c = np.array([-.27 - .09 * q0, -.20, 0, .20, .27 + .09 * q1])            # corners of the crown, or its edge comes through between them
                    c = np.stack([c, np.interp(c, crest[1:-1, 0], crest[1:-1, 1])], 1)
                    K.on('scr_snow', free=1)
                    K.snowcrest((a + b) / 2 + UP * 1.341 - f * .004 + t * (c[:, :1] * (L - .012)) + UP * c[:, 1:], .050, .032)
                    K.on('scr%d%s' % (i, 's' if sd > 0 else 'n'))
            for k in range(1, n):                                                         # hinges at the outer folds
                if (k + (sd < 0)) % 2:
                    for y in (.32, .88, 1.20):
                        K.beam(P[k] + np.array([0, y - .035, sd * .024]), P[k] + np.array([0, y + .035, sd * .024]), .044, .012, 'gold', 'met', up=(0, 0, sd), skip='b')
        K.on('scr%d' % i, lms=.7)
        for x, sg in ((x0 + .012, -1), (x1 - .012, 1)):                                    # board that ties the two screens together at the ends
            K.beam((x, .72, zc - .322), (x, .72, zc + .262), .030, 1.18, 'field', skip='b' + ('r' if sg > 0 else 'l'), ends='se')
            for y in (.16, .72, 1.28):
                K.beam((x + sg * .012, y, zc - .332), (x + sg * .012, y, zc + .272), .036, .070, 'beam', skip='r' if sg > 0 else 'l', ends='se')
        K.beam((x0 + .02, 1.315, zc), (x1 - .02, 1.315, zc), .50, .03, 'field', skip='lrb')
        K.on('scr_snow', free=1)
        K.snowcap((x0 + .02, zc - .275), (x1 - .02, zc + .275), 1.33, .105, 9, 4, 20 + i, .016, .02, stand=True)


def burner(K):
    """great bronze censer on three beast legs with a small roof on six posts"""
    c = (0, 0, .85)
    K.on('burn', lms=1.0)
    K.lathe('ashlar', [(.80, 0), (.80, .10), (.755, .13), (.755, .25), (.80, .29), (.78, .34)], c, 8, tile=3.0, angle=20, turn=22.5, tint=(.80, .80, .78))
    q = np.array([(c[0] + .78 * math.sin(math.radians(22.5 + 45 * i)), .34, c[2] + .78 * math.cos(math.radians(22.5 + 45 * i))) for i in range(8)])
    q = np.stack([np.broadcast_to(q.mean(0), q.shape), q, np.roll(q, -1, 0)], 1).reshape(-1, 3)
    K.add('ashlar', q, UP, q[:, [0, 2]] / 3.0 + [.31, .17], [.80, .80, .78, 0])
    L, D_, G = cell(MET, 'lei'), cell(MET, 'dark'), cell(MET, 'gold')
    for a in (0, 120, 240):                                                               # beast legs
        t = math.radians(a + 30)
        r = lambda q, y: np.array([c[0] + q * math.sin(t), y, c[2] + q * math.cos(t)])
        K.tube('met', [r(.64, .34), r(.655, .39), r(.58, .47), r(.575, .58), r(.655, .74), r(.665, .86)], [.10, .092, .066, .070, .105, .125], 8, tile=1.1, tint=(1, .95, .85))
    K.lathe('met', [(0, .50), (.32, .51), (.55, .57), (.69, .70), (.745, .88)], c, 26, D_, rep=4, mirror=True, angle=70)
    K.lathe('met', [(.745, .875), (.768, .884), (.777, .905), (.768, .926), (.752, .935)], c, 26, G, rep=14, mirror=True, angle=60, tint=(.62, .57, .48))
    K.lathe('met', [(.750, .93), (.758, 1.05), (.750, 1.18)], c, 26, L, rep=2, angle=70)
    K.lathe('met', [(.750, 1.18), (.80, 1.185), (.812, 1.22), (.80, 1.26), (.715, 1.265), (.69, 1.215), (.665, 1.12)], c, 26, D_, rep=4, mirror=True, angle=40, tint=(1, .95, .85))
    th = np.linspace(0, 2 * np.pi, 15)
    P = np.array([[(c[0] + r * math.sin(t), y, c[2] + r * math.cos(t)) for t in th] for r, y in ((.70, 1.13), (.40, 1.18), (0, 1.20))])
    K.surf('rock', P, P[..., [0, 2]] / 1.5, np.broadcast_to(UP, P.shape), np.array([.85, .82, .80, 0]))
    rng = np.random.default_rng(66)
    for i in range(9):                                                                    # incense sticks, a few still burning
        x, z = c[0] + rng.uniform(-.26, .26), c[2] + rng.uniform(-.26, .26)
        dx, dz, h = rng.normal(0, .035), rng.normal(0, .035), rng.uniform(.22, .34)
        K.tube('lac', [(x, 1.18, z), (x + dx, 1.18 + h, z + dz)], .0055, 3, cell(LAC, 'field'), 2.0, tint=(1, .8, .6))
    for s in (-1, 1):                                                                    # handles
        x = c[0] + s * .715
        t = np.linspace(-1, 1, 13)
        q = np.stack([x + s * .050 * (1 - t ** 4), 1.18 + .33 * (1 - np.abs(t) ** 3.2), c[2] + .195 * np.sign(t) * (1 - (1 - np.abs(t)) ** 1.9) * (1 - .10 * np.abs(t) ** 4)], 1)
        K.tube('met', q, .034 + .010 * np.abs(t) ** 3, 8, tile=1.0, tint=(1, .95, .85))
    for a in range(6):                                                                   # six posts, fretwork under the roof
        t = math.radians(30 + 60 * a)
        x, z = c[0] + .655 * math.sin(t), c[2] + .655 * math.cos(t)
        K.tube('met', [(x, 1.20, z), (x, 1.34, z), (x, 1.40, z), (x, 1.98, z)], [.052, .040, .032, .036], 6, tile=1.0)
    K.lathe('met', [(.665, 1.78), (.665, 1.94)], c, 6, L, rep=3, mirror=False, angle=10, turn=30, tint=(.9, .85, .75))
    K.lathe('met', [(.640, 1.94), (.640, 1.78)], c, 6, D_, rep=6, angle=10, turn=30, tint=(.6, .6, .6))
    r = [(.812, 2.005), (.808, 2.050), (.66, 2.115), (.44, 2.205), (.27, 2.275), (.16, 2.32)]
    K.lathe('met', r, c, 6, D_, rep=6, angle=20, turn=0, tint=(.9, .9, .9))
    K.lathe('met', [(.40, 1.95), (.812, 2.005)], c, 6, D_, rep=6, angle=20, tint=(.5, .5, .5))
    for a in range(6):                                                                   # ribs with curled ends
        t = math.radians(60 * a)
        q = np.array([[c[0] + rr * math.sin(t), yy + .012, c[2] + rr * math.cos(t)] for rr, yy in r[1:]])[::-1]
        K.tube('met', np.concatenate([q, [[c[0] + .806 * math.sin(t), 2.105, c[2] + .806 * math.cos(t)]]]), [.020, .022, .024, .024, .026, .014], 5, tile=1.0, tint=(1, .9, .75))
    K.lathe('met', [(.18, 2.30), (.12, 2.325), (.10, 2.335), (.105, 2.365), (.06, 2.392), (0, 2.408)], c, 9, G, rep=2, mirror=True, angle=50)
    K.on('burn_snow', free=1, lms=.7)
    for a in range(6):
        t = math.radians(60 * a + 30)
        if a not in (1, 5):
            K.blob((c[0] + .50 * math.sin(t), 2.115, c[2] + .50 * math.cos(t)), .20, .15, .06, a, 8, 3, yaw=60 * a + 30, slope=(-.0, -.36))
    for a in (160, 215, 262, 310):
        t = math.radians(a)
        K.blob((c[0] + .62 * math.sin(t), .34, c[2] + .62 * math.cos(t)), .20, .12, .06, a, 8, 3, yaw=a)


def lamp(K, x, z, seed):
    """garden lantern: mossy boulder, square light box with lattice windows, heavy slab with a cushion of snow"""
    K.on('lamp', lms=1.2)
    c = np.array([x, 0, z], float)
    yaw = 12 if seed % 2 else -14
    K.frame(c, yaw)
    K.stone((-.265, .97, -.265), (.265, 1.05, .265), 'ashlar', 3.0, .02, '', (.9, .9, .88))
    K.stone((-.225, 1.04, -.225), (.225, 1.10, .225), 'ashlar', 3.0, .012, 'y', (.8, .8, .8))
    w, y0, y1 = .195, 1.10, 1.46
    for a in (-1, 1):
        for b in (-1, 1):
            K.stone((a * w - .032, y0, b * w - .032), (a * w + .032, y1, b * w + .032), 'ashlar', 3.0, .008, 'yY', (.85, .85, .83))
    K.stone((-.22, y1 - .03, -.22), (.22, y1 + .02, .22), 'ashlar', 3.0, .01, 'Y', (.85, .85, .83))
    for n in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)):
        n = np.array(n, float)
        u = np.cross(UP, n)
        o = n * (w - .035) + UP * y0
        K.on('lampglow', lm='none', fl=2)
        K.quads('glow', [[o - u * .165, o + u * .165, o + u * .165 + UP * (y1 - y0 - .03), o - u * .165 + UP * (y1 - y0 - .03)]], n, [[(0, 0), (1, 0), (1, 1), (0, 1)]])
        K.on('lamp')
        f, h, s = n * (w - .008) + UP * y0, y1 - y0 - .03, cell(LAC, 'dark')
        bars = [((-.165, 0), (-.165, h)), ((.165, 0), (.165, h)), ((-.165, .01), (.165, .01)), ((-.165, h - .01), (.165, h - .01)), ((0, 0), (0, h)), ((-.165, h / 2), (.165, h / 2)), ((-.165, h / 2), (0, h)), ((0, h), (.165, h / 2)), ((.165, h / 2), (0, 0)), ((0, 0), (-.165, h / 2))]
        for (a0, b0), (a1, b1) in bars:
            p, q = f + u * a0 + UP * b0, f + u * a1 + UP * b1
            t = unit(q - p)
            r = np.cross(n, t) * .0075
            K.quads('lac', [[p - r, q - r, q + r, p + r]], n, [[(0, s[1]), (.1, s[1]), (.1, s[1] + .02), (0, s[1] + .02)]], [.95, .85, .7, 0])
    k = .318                                                                             # slab roof with cut corners
    q = .205
    o8 = [(-q, -k), (q, -k), (k, -q), (k, q), (q, k), (-q, k), (-k, q), (-k, -q)]
    for (y, s0), (yy, s1) in (((1.475, .86), (1.50, 1.0)), ((1.50, 1.0), (1.565, 1.0)), ((1.565, 1.0), (1.60, .93))):
        a, b = np.array([(p[0] * s0, y, p[1] * s0) for p in o8]), np.array([(p[0] * s1, yy, p[1] * s1) for p in o8])
        a, b = np.vstack([a, a[:1]]), np.vstack([b, b[:1]])
        nr = np.stack([(a[:-1, 0] + a[1:, 0]), np.full(8, 0), (a[:-1, 2] + a[1:, 2])], 1)
        nr = unit(nr) + UP * (s0 - s1) * 6
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]) / 3
        K.quads('ashlar', np.stack([a[:-1], a[1:], b[1:], b[:-1]], 1), unit(nr), np.stack([np.stack([l[:-1], np.full(8, y / 3)], 1), np.stack([l[1:], np.full(8, y / 3)], 1), np.stack([l[1:], np.full(8, yy / 3)], 1), np.stack([l[:-1], np.full(8, yy / 3)], 1)], 1), [.85, .85, .84, 0])
    for y, s0, nn in ((1.475, .86, -1), (1.60, .93, 1)):
        p = np.array([(a * s0, y, b * s0) for a, b in o8])
        K.add('ashlar', p[[j for i in range(1, 7) for j in (0, i, i + 1)]], (0, nn, 0), p[[j for i in range(1, 7) for j in (0, i, i + 1)]][:, [0, 2]] / 3, [.8, .8, .8, 0])
    K.on('lamp_snow', free=1)
    K.blob((0, 1.60, 0), .315, .315, .18, seed, 12, 4, yaw=20)
    K.blob((-.36, -.02, .20), .30, .24, .12, seed + 5, 12, 3, yaw=25)                     # snow caught by the stones at the foot
    K.blob((.30, -.02, -.34), .25, .20, .10, seed + 6, 11, 3, yaw=-30)
    K.world()


def chests(K):
    d = cell(DECO, 'chest')
    f = cell(LAC, 'field')
    K.on('chest', lms=1.0)

    def chest(x0, x1, y0, y1, z0, z1, k):
        h = y1 - y0
        for n, a, b in (((0, 0, 1), (x0, z1), (x1, z1)), ((0, 0, -1), (x1, z0), (x0, z0)), ((1, 0, 0), (x1, z1), (x1, z0)), ((-1, 0, 0), (x0, z0), (x0, z1))):
            n = np.array(n, float)
            a, b = np.array([a[0], y0, a[1]]), np.array([b[0], y0, b[1]])
            u = (0, 1) if np.linalg.norm(b - a) > 1.0 else (.02, .62)
            U = [d[0] + (d[2] - d[0]) * q for q in u]
            K.quads('deco', [[a, b, b + UP * h, a + UP * h]], n, [[(U[0], d[1]), (U[1], d[1]), (U[1], d[3]), (U[0], d[3])]], [k, k, k, 0])
        for x in (x0, x1):                                                               # brass-bound edges
            for z in (z0, z1):
                K.post(x + (.012 if x == x0 else -.012), z + (.012 if z == z0 else -.012), y0, y1, .045, strip='gold', m='met')
        K.beam((x0 - .015, y1 + .012, (z0 + z1) / 2), (x1 + .015, y1 + .012, (z0 + z1) / 2), z1 - z0 + .03, .035, 'field', ends='se', tint=(k * .8, k * .7, k * .7))
        for z in (z0 - .012, z1 + .012):
            K.beam((x0 - .02, y1 + .012, z), (x1 + .02, y1 + .012, z), .02, .045, 'gold', 'met', tint=(.8, .8, .75))
    chest(8.33, 9.50, .04, .64, 4.10, 5.11, 1.0)
    chest(9.55, 10.47, .04, .60, 4.09, 5.10, .82)
    chest(8.36, 9.28, .68, 1.17, 4.12, 5.06, .86)
    chest(9.34, 10.44, .64, 1.14, 4.10, 5.10, 1.08)
    rope(K, [(8.80, .02, 5.13), (8.80, .67, 5.13), (8.80, 1.21, 5.09), (8.80, 1.215, 4.6), (8.80, 1.20, 4.09), (8.80, .66, 4.08), (8.80, .02, 4.08)], .017, 5)
    rope(K, [(10.0, .02, 5.12), (10.0, 1.18, 5.13), (10.0, 1.19, 4.6), (10.0, 1.18, 4.07), (10.0, .02, 4.07)], .017, 5)
    for x in (8.5, 9.3, 9.7, 10.3):
        K.beam((x, .02, 4.1), (x, .02, 5.1), .10, .05, 'dark')
    K.on('chest_snow', free=1)
    K.snowcap((8.37, 4.13), (9.26, 5.04), 1.20, .085, 5, 5, 31, .01, .03)
    K.snowcap((9.36, 4.12), (10.42, 5.08), 1.17, .10, 6, 5, 32, .015, .03, gap=.5)


def planter(K):
    x0, x1, z0, z1, h = 8.8, 11.6, 9.4, 11.8, .8
    rng = np.random.default_rng(88)
    K.on('plan', lms=1.0)
    for a, b in (((x0 + .02, z0), (x0 + .02, z1)), ((x1, z0 + .02), (x0, z0 + .02)), ((x1 - .02, z1), (x1 - .02, z0)), ((x0, z1 - .02), (x1, z1 - .02))):
        if a[1] == z0 + .02 or a[1] == z1 - .02:
            a, b = (a, b) if (a[0] > b[0]) == (a[1] < 10) else (b, a)
        K.courses(a, b, 0, h - .13, .33, .5, .95, 'ashlar', 3.0, .016, (.7, 1.0))
    for a, b, ax in ((x0 - .05, x1 + .05, 'z0'), (x0 - .05, x1 + .05, 'z1')):
        z = z0 if ax == 'z0' else z1
        s = -1 if ax == 'z0' else 1
        c = cuts(rng, a, b, 3)
        for u, w in zip(c[:-1], c[1:]):
            K.stone((u, h - .14, z + s * .05), (w, h, z - s * .28), 'ashlar', 3.0, .024, 'y', stone_tint(rng, .85, 1.1), cov=.35)
    for x, s in ((x0, -1), (x1, 1)):
        c = cuts(rng, z0 + .28, z1 - .28, 2)
        for u, w in zip(c[:-1], c[1:]):
            K.stone((x + s * .05, h - .14, u), (x - s * .28, h, w), 'ashlar', 3.0, .024, 'y', stone_tint(rng, .85, 1.1), cov=.35)
    K.on('plan_snow', lm='top', lmg='plan_snow', lms=1.0, free=1)
    K.snowcap((x0 + .22, z0 + .22), (x1 - .22, z1 - .22), h - .06, .15, 10, 9, 41, .06, .05)
    K.snowcap((x0 - .02, z0 + .3), (x0 + .24, z1 + .02), h, .075, 2, 9, 42, .015, .03, gap=.45)
    K.snowcap((x0, z1 - .24), (x1, z1 + .02), h, .07, 10, 2, 43, .015, .03, gap=.45)


def poles(K):
    K.on('pole', lms=.5)
    for x in (-12.55, 12.55):
        for z in (-13.0, 0, 13.0):
            K.lathe('ashlar', [(.205, 0), (.205, .16), (.185, .20), (.185, .45)], (x, 0, z), 8, tile=3, angle=20, tint=(.8, .8, .78))
            K.column(x, z, .42, 7.05, .118, 10, 1, .34, taper=.80, halves=1)
            for y in (2.4, 5.2):
                collar(K, x, z, y, y + .10, .115 - .01 * y / 5, 10)
            K.lathe('met', [(.10, 7.0), (.13, 7.04), (.05, 7.12), (.115, 7.22), (.095, 7.35), (.025, 7.44), (0, 7.56)], (x, 0, z), 8, cell(MET, 'gold'), rep=2, mirror=True, angle=50)
            if z:
                s = -1 if x > 0 else 1
                K.beam((x - s * .30, 6.52, z), (x + s * 1.02, 6.52, z), .06, .07, 'beam', ends='SE')
                K.tube('deco', [(x + s * .95, 6.55, z), (x, 6.95, z)], .010, 4, cell(DECO, 'cord'), .5)


def lids(K):
    """tops of the poles' stone feet"""
    K.on('pole_lid', late=1, lms=.5)
    for x in (-12.55, 12.55):
        for z in (-13.0, 0, 13.0):
            K.lathe('ashlar', [(.185, .45), (.10, .456)], (x, 0, z), 8, tile=3, tint=(.60, .60, .58))


def plugs(K):
    """small closing pieces where the eye could slip past a corner: between the flights of steps and the platforms, behind corner posts, between the end posts of two railings"""
    K.on('plug', late=1, lms=.5)
    for x0, x1, z0, z1, h in [(5.87, 12.05, -9.415, -3.385, 1.08)] + [(-12.465, -8.255, zc - 1.98, zc + 1.98, .96) for _, zc in BAYS]:
        for X_, sg in ((x0, -1), (x1, 1)):
            lo, hi = sorted((X_ - sg * .30, X_ - sg * .004))
            for z in (z0, z1):
                for n, a, b in ((1, lo, hi), (-1, hi, lo)):                                # seen from either side
                    K.quads('ashlar', [[(a, -.03, z), (b, -.03, z), (b, h - .15, z), (a, h - .15, z)]], (0, 0, n), [[(.3, .3), (.32, .3), (.32, .32), (.3, .32)]], [.12, .12, .11, 0])
    for x, z in ((-13.92, 7.52), (-8.24, 7.52), (-8.24, 3.48), (-13.92, 3.48), (-13.92, -3.48), (-8.24, -3.48), (-8.24, -7.52), (-13.92, -7.52)):
        K.post(x, z, DECK, DECK + 1.10, .143)
    for x, z in ((14.18, -16.10), (14.18, 16.10)):
        K.post(x, z, .17, 1.10, .12)


# ------------------------------------------------------------------ hanging things that move

HANG = []


def hanging(K):
    """lanterns and wind bells: separate moving bodies"""
    def lant(p, k, mass):
        i = len(HANG)
        K.on('lantern%d' % i, kind='dyn:lantern%d' % i, fl=3)
        K.frame((p[0], p[1] - .30 * k - .34 * k, p[2]), 15 * i, k)
        lantern(K, 1.0, 10)
        K.world()
        K.on('lantern%d' % i)
        HANG.append(dict(id='lantern%d' % i, pivot=list(p), kind='lantern', mass=mass, len=round(.64 * k, 3), r=round(.26 * k, 3)))

    def chime(p, k):
        i = len(HANG)
        K.on('lantern%d' % i, kind='dyn:lantern%d' % i, fl=3)
        x, y, z = p
        K.tube('met', [(x, y - .14 * k, z), (x, y, z)], .008, 4, tile=1.0)
        K.lathe('met', [(.085, -.42), (.092, -.40), (.075, -.30), (.062, -.20), (.035, -.15), (0, -.14)], (x, y, z), 10, cell(MET, 'plate'), rep=2, mirror=True, angle=60) if k == 1 else None
        K.quads('met', [[(x - .06, y - .62, z), (x + .06, y - .62, z), (x + .045, y - .50, z), (x - .045, y - .50, z)]] * 2, np.array([(0, 0, 1.0), (0, 0, -1.0)]), [[(c0, c1) for c0, c1 in ((.7, .06), (.75, .06), (.75, .1), (.7, .1))]] * 2)
        K.tube('met', [(x, y - .52, z), (x, y - .2, z)], .005, 3, tile=1.0)
        HANG.append(dict(id='lantern%d' % i, pivot=list(p), kind='lantern', mass=1.6, len=.32, r=.09))
    for x in (-3.0, 3.0):                                                                 # gate, under the lower eave
        lant((x, 7.05, 17.35), 1.25, 5.5)
    for z in (0.0, -9.9, 10.4):
        lant((-13.55, 5.35, z), .85, 3.2)
    for sx, sz in ((-1, 1), (-1, -1), (1, 1)):                                            # wind bells at the eave corners of the belfry
        chime((BC[0] + sx * 4.86, 9.34, BC[2] + sz * 4.76), 1)


# ------------------------------------------------------------------ boulders, cliffs, drifts of snow

def boulder(name, c, size, m, seed, tris=500, cover=1.0, tile=2.2, box=0.0, cuts_=7, lim=None, amp=1.0, raw=False, **tags):
    """weathered stone; box > 0 squares it off so that it fills its collision box, lim = (lo, hi) or radius around the axis it must not leave,
    raw = only the dense points and triangles"""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    v = np.array([p.co for p in bm.verts])
    f = np.array([[q.index for q in t.verts] for t in bm.faces])
    bm.free()
    p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    if box:
        e = 2 / (1 - box)
        p = p / ((np.abs(p) ** e).sum(1, keepdims=True) ** (1 / e))
    rng = np.random.default_rng(seed)
    for _ in range(cuts_):                                                               # split faces
        d = unit(rng.normal(size=3))
        q = np.abs(p @ d).max()
        k = (p @ d) - rng.uniform(.74, .95) * q
        p = p - np.maximum(k, 0)[:, None] * d * .9
    p = p * np.asarray(size) / 2
    nr = unit(p / (np.asarray(size) / 2) ** 2)
    s = float(np.mean(size))
    q = p + np.asarray(c)
    p = p + nr * (amp * (.070 * s * fbm(q, 1.6 / s, 4, seed) + .040 * s * (ridged(q, 3.4 / s, 4, seed + 5) - .35) - .012 * s))[:, None] + np.asarray(c)
    if lim is not None:
        if np.ndim(lim[0]):
            p = np.clip(p, np.asarray(lim[0], float), np.asarray(lim[1], float))
        else:
            r = np.hypot(p[:, 0] - c[0], p[:, 2] - c[2])
            k = np.minimum(1, lim[0] / np.maximum(r, 1e-6))
            p[:, 0], p[:, 2] = c[0] + (p[:, 0] - c[0]) * k, c[2] + (p[:, 2] - c[2]) * k
    return (p, f) if raw else stone(name, p, f, m, seed, tris, cover, tile, **tags)


def fused(name, stones, m, seed, tris, cover=1.0, tile=2.2, voxel=.034, fill=16, **tags):
    """several stones (points, triangles) grown together into one rock: what was a gap between them becomes a furrow"""
    def make():
        k = np.cumsum([0] + [len(p) for p, _ in stones])
        f = np.concatenate([f + i for (_, f), i in zip(stones, k)])
        o = geo.mesh('tmp', np.concatenate([p for p, _ in stones]), f, None, uv=np.zeros((f.size, 2)))
        r = o.modifiers.new('r', 'REMESH')
        r.mode, r.voxel_size = 'VOXEL', voxel
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        me.calc_loop_triangles()
        v, t = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.loop_triangles) * 3, np.int32)
        me.vertices.foreach_get('co', v)
        me.loop_triangles.foreach_get('vertices', t)
        geo.remove(o)
        v, t = v.reshape(-1, 3), t.reshape(-1, 3)
        p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(float)
        a, b = np.concatenate([t[:, 0], t[:, 1], t[:, 2]]), np.concatenate([t[:, 1], t[:, 2], t[:, 0]])
        mean = lambda x: np.stack([np.bincount(a, x[b, i], len(p)) for i in range(3)], 1) / np.maximum(np.bincount(a, minlength=len(p)), 1)[:, None]
        for _ in range(fill):                                                            # hollows fill up, edges stay
            c = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
            nr = unit(np.stack([np.bincount(t.ravel(), np.repeat(c[:, i], 3), len(p)) for i in range(3)], 1) + 1e-12)
            p = p + nr * np.clip(((mean(p) - p) * nr).sum(1), -.0015, None)[:, None] * .9
        return p.astype(np.float32), t
    p, f = cached([q.astype(np.float32) for s in stones for q in s] + [voxel, fill, 1], make)
    return stone(name, p, f, m, seed, tris, cover, tile, **tags)


def stone(name, p, f, m, seed, tris, cover, tile, **tags):
    """dense stone -> game mesh with moss below and snow above"""
    p0, f0 = p, f
    p, f = cached([p.astype(np.float32), f.astype(np.int32), tris], lambda: kitlib.reduce_mesh(p, f, tris))
    o = geo.mesh(name, p, f, m, uv=np.zeros((len(f) * 3, 2)))
    geo.shade(o, 180)
    kitlib.relief(o, p0, f0, .85)
    geo.uvbox(o, tile, off=tuple(np.random.default_rng(seed + 9).random(2)))
    geo.settint(o, mossy(rocktint(seed, .62, 1.05), seed, float(p[:, 1].max()) * .8))
    if cover:
        geo.cover(o, ledge_snow(.50, .78, seed, cover, 1.4))
    geo.tag(o, **tags)
    return o


def snow_on(name, o, x0, x1, z0, z1, m, t=.10, tris=260, seed=0, flat=.62, n=84, hold=.0, least=0.0, paint=0.0, **tags):
    """snow lying on whatever the object offers to the sky within the rectangle: thick in the middle, rounded towards the rim; patches smaller than
    least (m2) stay out. paint = the object itself is white that far (m) beyond the rim, so that the frayed edge of the painted snow is the one that shows"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    obs = o if isinstance(o, (list, tuple)) else [o]
    dg = bpy.context.evaluated_depsgraph_get()
    T = [BVHTree.FromObject(q, dg) for q in obs]
    nx, nz = n, max(8, int(n * (z1 - z0) / (x1 - x0)))
    X_, Z_ = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(z0, z1, nz), indexing='ij')
    H, U = np.full(X_.shape, -9.0), np.zeros(X_.shape)
    for i in range(nx):
        for j in range(nz):
            for t_ in T:
                q, nr, _, _ = t_.ray_cast(Vector((X_[i, j], -Z_[i, j], 60)), Vector((0, 0, -1)))
                if q is not None and q.z > H[i, j]:
                    H[i, j], U[i, j] = q.z, abs(nr.z)
    c = (x1 - x0) / (nx - 1)
    P = np.stack([X_, H, Z_], -1)
    k = gaussian_filter(np.where(H > -8, U, 0), 1.2) + .16 * fbm(P, 1.1 / max(t * 8, .3), 3, seed) - hold
    from scipy.ndimage import maximum_filter, minimum_filter
    on = (k > flat) & (H > -8) & (maximum_filter(H, 3) - minimum_filter(H, 3) < 2.6 * c)     # no curtains over steps in the rock
    on &= gaussian_filter(on.astype(float), 1.6) > .42
    if least:
        from scipy.ndimage import label
        part, k_ = label(on)
        on &= (np.bincount(part.ravel()) * c * c >= least)[part]
    if paint:
        from scipy.ndimage import map_coordinates
        w = gaussian_filter((distance_transform_edt(~on) * c < paint).astype(float), 1.5)
        at_ = geo._attr(o)
        old = np.empty(len(o.data.loops) * 4, np.float32)
        at_.data.foreach_get('color', old)

        def white(p, nr):
            q = [(p[:, 0] - x0) / c, (p[:, 2] - z0) / (z1 - z0) * (nz - 1)]
            near = np.abs(map_coordinates(H, q, order=0, cval=-99) - p[:, 1]) < .9
            return np.maximum(old.reshape(-1, 4)[:, 3], map_coordinates(w, q, order=1, cval=0) * near)
        geo.cover(o, white)
    d = distance_transform_edt(on) * c
    Hm = maximum_filter(np.where(on, H, -9), 3)
    T_ = t * (1 - np.exp(-d / (.55 * t))) * (1 + .30 * vnoise(P, .35 / t, seed + 2) + .15 * vnoise(P, 1.0 / t, seed + 3))
    lo = np.where(H > -8, H, np.nan)
    Hs = gaussian_filter(np.where(on, H, 0), 1.5) / np.maximum(gaussian_filter(on.astype(float), 1.5), 1e-3)
    P[..., 1] = np.where(on, np.maximum(Hs * .8 + H * .2, H) + T_, np.where((H > -8) & (np.abs(H - Hm) < .7 * t + 1.5 * c), H - .02, Hm - .3 * t))
    keep = on
    return shaped(name, P[:, ::-1], m, tris, 2.0, keep=keep[:, ::-1], seed=seed, smooth_=180, **tags)


CRAGS = []


def stand(x, z, y, r=.22):
    """height of the crag under (x, z), lowest of a few points around it; y where there is none"""
    out = []
    for a, b in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r)):
        q, hit = np.array([x + a, z + b]), []
        for T in CRAGS:
            A, B, C = T[:, 0], T[:, 1], T[:, 2]
            e, f, g = B[:, [0, 2]] - A[:, [0, 2]], C[:, [0, 2]] - A[:, [0, 2]], q - A[:, [0, 2]]
            d = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
            d = np.where(np.abs(d) < 1e-9, 1e-9, d)
            u, v = (g[:, 0] * f[:, 1] - g[:, 1] * f[:, 0]) / d, (e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]) / d
            k = (u >= 0) & (v >= 0) & (u + v <= 1)
            if k.any():
                hit.append(float((A[k, 1] + u[k] * (B - A)[k, 1] + v[k] * (C - A)[k, 1]).max()))
        if hit:
            out.append(max(hit))
    return min(out) if out else y


def spire(name, c, R, y0, y1, m, seed, tris=900, top=.75, lean=(0, 0), amp=1.0, size=(3.2, 5.5, 3.2), tile=4.0, nth=240, nh=110, cover=1.0, levels=3, steps=(2.6, .9), slim=True, **tags):
    """crag: rises from y0 to y1 around c = (x, z) with radii R = (rx, rz) at the foot, top = share of the radius at the shoulder"""
    th = np.linspace(0, 2 * np.pi, nth)
    b = np.linspace(0, 1, nh)
    B_, T_ = np.meshgrid(b, th)
    prof = np.where(B_ < .86, 1 + (top - 1) * (B_ / .86) ** 1.15, top * np.sqrt(np.clip(1 - ((B_ - .86) / .14) ** 2, 0, 1)))
    y = y0 + (y1 - y0) * np.where(B_ < .86, B_ / .86 * .95, .95 + .05 * np.sin((B_ - .86) / .14 * np.pi / 2))
    x = c[0] + R[0] * prof * np.sin(T_) + lean[0] * B_
    z = c[1] + R[1] * prof * np.cos(T_) + lean[1] * B_
    P = np.stack([x, y, z], -1)
    d = np.stack([np.sin(T_), 0 * T_, np.cos(T_)], -1)
    k = crag(P, seed, size, amp, levels) + terraces(P, *steps, seed)
    if slim:                                                                             # needles of rock: finer relief towards the tip, slanting summit
        k = k * np.clip(np.mean(R) * prof / 3.3, .26, 1)
    P = P + d * (k * np.clip((1.0 - B_) / .14, 0, 1))[..., None]
    P[..., 1] += (1.25 if slim else .55) * k * smooth(*((.55, .95) if slim else (.70, .95)), B_)
    if slim:
        g = np.random.default_rng(seed).uniform(0, 2 * np.pi)
        P[..., 1] += .62 * np.mean(R) * prof * np.cos(T_ - g) * np.clip((B_ - .5) / .45, 0, 1) ** 1.5
    P[-1] = P[0]
    o = shaped(name, P, m, tris, tile, cover=ledge_snow(.34, .58, seed, cover, .35) if cover else None, tint=rocktint(seed, .70, 1.0), seed=seed, soft=.90, closed=True, **tags)
    CRAGS.append(geo.corners(o)[0].reshape(-1, 3, 3))
    return o


def slope(name, P, d, m, seed, tris, amp, size, fade, tile=4.0, cover=1.0, **tags):
    """rock face from a grid of points, pushed along d where fade is 1"""
    k = crag(P, seed, size, amp) + terraces(P, 2.5, .95, seed)
    P = P + np.asarray(d, float) * (k * fade)[..., None]
    return shaped(name, P, m, tris, tile, cover=ledge_snow(.34, .58, seed, cover, .35), tint=rocktint(seed, .70, 1.0), seed=seed, soft=.90, **tags)


def cliffs(m):
    O = []
    r = m['cliff']
    # mountain side behind the gallery: rises from the upper walk
    a, b = np.linspace(-30, 20, 330), np.linspace(0, 1, 90)
    A, B_ = np.meshgrid(a, b, indexing='ij')
    top = 13.4 + 2.6 * vnoise(np.stack([A, 0 * A, 0 * A], -1), .16, 4) + 4.5 * smooth(6, 20, A) - 3.8 * smooth(-10, -20, A)
    low = 4.4 - 17 * smooth(11.6, 14.6, A) - 17 * smooth(-15.5, -18.5, A)
    y = low + (top - low) * np.minimum(B_ / .84, 1) + .8 * smooth(.84, 1, B_)
    x = -17.5 - 3.6 * B_ ** 1.3 - 9.0 * smooth(.80, 1, B_) - 1.0 * smooth(-14, -22, A)
    P = np.stack([x, y, A], -1)
    O.append(slope('cliff_w', P[::-1], (1, .25, 0), r, 21, 3300, 1.0, (3.0, 4.6, 3.0), smooth(0, .10, B_) * .92, lms=.24, fl=2))
    side = geo.corners(O[-1])[0].reshape(-1, 3, 3)
    # crag with the small pavilion, left of the great stairs
    O.append(spire('crag_nw', (-15.8, -24.6), (5.6, 7.0), -14, 9.6, r, 31, 3700, .84, amp=1.0, lms=.22, fl=2, nth=300, nh=170, slim=False))
    O.append(spire('crag_ne', (21.8, -30.5), (6.0, 5.6), -14, 8.4, r, 69, 560, .46, lean=(1.0, -.6), amp=1.2, lms=.22, fl=0))
    O.append(spire('crag_ne2', (28.5, -21.0), (3.8, 3.4), -15, 3.4, r, 62, 330, .34, lean=(-.8, .5), amp=1.1, lms=.2, fl=0))
    O.append(spire('crag_e1', (24.5, 6.5), (3.2, 2.9), -15, 4.0, r, 66, 400, .36, lean=(.6, .4), amp=1.0, size=(2.7, 5.6, 2.7), lms=.22, fl=0))
    O.append(spire('crag_e2', (33.0, -3.0), (4.2, 4.0), -16, 6.0, r, 65, 340, .34, lean=(-.7, .8), amp=1.25, lms=.2, fl=0))
    O.append(spire('crag_se', (20.5, 25.5), (4.8, 5.2), -14, 5.6, r, 66, 420, .44, lean=(.4, .9), amp=1.15, lms=.22, fl=0))
    CRAGS.append(side)
    # rock that carries the yard, seen when looking down over the parapet
    a, b = np.linspace(-18, 18, 150), np.linspace(0, 1, 50)
    A, B_ = np.meshgrid(a, b, indexing='ij')
    P = np.stack([14.38 + 3.6 * (1 - B_) ** 1.3, -13 + 12.95 * B_, A], -1)
    O.append(slope('foot_e', P[::-1], (1, 0, 0), r, 81, 260, .8, (2.6, 3.4, 2.6), smooth(1, .82, B_[::-1]), lms=.18, fl=0))
    a = np.linspace(-6.6, 18, 110)
    A, B_ = np.meshgrid(a, b, indexing='ij')
    P = np.stack([A, -13 + 12.95 * B_, -16.48 - 2.6 * (1 - B_) ** 1.3], -1)
    O.append(slope('foot_n', P[::-1], (0, 0, -1), r, 85, 200, .8, (2.6, 3.4, 2.6), smooth(1, .82, B_[::-1]), lms=.18, fl=0))
    # stones in the yard
    lim = ((-5.845, -.4, -12.195), (-3.755, 1.15, -10.605))
    k = dict(m=None, lim=lim, raw=True)
    Y = [fused('yardrock', [boulder('', (-5.16, .36, -11.42), (1.48, 1.70, 1.76), seed=5, box=.60, cuts_=6, amp=1.15, **k),
                            boulder('', (-4.40, .32, -11.46), (1.40, 1.50, 1.66), seed=8, box=.60, cuts_=6, amp=1.15, **k),
                            boulder('', (-4.86, .20, -11.05), (1.62, 1.36, .98), seed=9, box=.45, cuts_=5, amp=1.0, **k)], m['rock'], 5, 1080, tile=1.9, lms=1.0)]
    O += Y
    O.append(snow_on('yardrock_snow', Y, -5.9, -3.7, -12.25, -10.55, m['snow'], .115, 420, 3, .70, 96, lms=.8, free=1))
    for x, z, s in ((-6.4, 11.6, 11), (4.6, -12.4, 12)):
        o = boulder('lampfoot%d' % s, (x, .42, z), (.70, 1.24, .70), m['rock'], s, 230, .9, 1.4, .40, 5, (.358, 0), lms=1.2)
        O.append(o)
        g = np.random.default_rng(s)
        for i in range(8):                                                               # small stones around it
            a, q, w = i * 2 * np.pi / 8 + g.uniform(-.35, .35), .37 + .34 * g.random() ** 1.6, g.uniform(.12, .27)
            O.append(boulder('stone%d_%d' % (s, i), (x + q * np.cos(a), w * .16, z + q * np.sin(a)), (w, w * .66, w * g.uniform(.6, .9)), m['rock'], 700 + s * 10 + i, 34, .9, 1.4, .25, 4,
                             ((x - 2, -.05, z - 2), (x + 2, .110, z + 2)), lms=1.0, fl=0, free=1))
    for o in O:
        o['lmsoft'] = 1
    c = [o for o in O if o.name == 'crag_nw'][0]
    O.append(snow_on('crag_snow', c, -23.5, -8.5, -33.5, -16, m['snow'], .20, 900, 5, .60, 150, least=2.4, paint=.42, lms=.3, fl=2))
    return O + SEAMS


def drifts(m, M):
    """snow with real thickness where the mask says so"""
    from scipy.ndimage import gaussian_filter
    n = 330
    x, z = np.linspace(-14, 14, n), np.linspace(-16, 16, n)
    X_, Z_ = np.meshgrid(x, z, indexing='ij')
    s = gaussian_filter(M['drift'], 2.0)
    g = at(s, X_, Z_)
    wide = at(gaussian_filter(M['drift'], 13), X_, Z_)
    P = np.stack([X_, 0 * X_, Z_], -1)
    h = .118 * smooth(.62, 1.0, g) * (.30 + .95 * smooth(.35, 1.0, wide)) * (1 + .25 * vnoise(P, 1.1, 8) + .16 * vnoise(P, 3.2, 9)) - .012
    h = np.minimum(h, .114)
    h = np.where(at(M['foot'], X_, Z_) > .4, np.minimum(h, .03), h)
    P[..., 1] = h
    occ = at(M['occ'], X_, Z_)
    from scipy.ndimage import binary_erosion
    keep = (h > -.007) & ~binary_erosion(occ, iterations=2)                                # the rim dips under the paving
    return shaped('drift', P[:, ::-1], m['snow'], 3000, 2.0, keep=keep[:, ::-1], seed=4, smooth_=180, lm='top', lmg='floor', lms=1.4, fl=2, free=1)


# ------------------------------------------------------------------ pines

def foliage(base, clu, cols, rows, body, half=False, q=(80, 70)):
    """cards.atlas for needles, see finish()"""
    old, bake.fill = bake.fill, lambda a, ok: a                                           # the sheet as it was rendered; filled here instead
    try:
        cards.atlas(B + base, clu, cols, rows, 512, 24, ao=.62, qa=96)
    finally:
        bake.fill = old
    f = os.path.join(mat.OUT, B + base)
    a = np.asarray(Image.open(f + '_a.jpg').convert('RGB'), np.float32) / 255
    m = np.asarray(Image.open(f + '_n.jpg').convert('RGB'), np.float32)[..., 0] / 255
    finish(base, a, m, cols, rows, body, half, q)


def finish(base, a, m, cols, rows, body, half=False, q=(80, 70)):
    """colour and mask of a needle sheet -> files. Under the clear texels lies the mean green of the needles around them, else every smaller mip level draws a pale seam;
    body = what the mask gives to the gaps inside a clump (nothing up close, but small mip levels keep the clump closed)"""
    from scipy.ndimage import gaussian_filter
    f = os.path.join(mat.OUT, B + base)
    a, m = a.copy(), m.copy()
    for r in range(rows):
        for c in range(cols):
            s = np.s_[r * 512 // rows:(r + 1) * 512 // rows, c * 512 // cols:(c + 1) * 512 // cols]
            A_, M_ = a[s], m[s]
            w = smooth(.45, .85, M_) * (1 - .75 * smooth(.45, .75, A_.mean(-1)))           # snow does not colour the gaps
            out, have = np.zeros_like(A_), np.zeros_like(M_)
            for sg in (2, 5, 12, 30, 80):
                g = gaussian_filter(w, sg, mode='nearest')
                z = gaussian_filter(A_ * w[..., None], (sg, sg, 0), mode='nearest') / np.maximum(g, 1e-6)[..., None]
                k = (1 - have) * smooth(.004, .06, g)
                out, have = out + z * k[..., None], have + k
            out = out / np.maximum(have, 1e-6)[..., None]
            k = smooth(.30, .70, M_)[..., None]
            a[s] = A_ * k + out * .92 * (1 - k)
            full = smooth(.0, .50, gaussian_filter(M_, 4.5, mode='constant'))
            m[s] = np.maximum((1 - body) * M_ + body * full, .80 * M_)
            m[s][[0, 1, -1, -2]] = 0                                                      # cells do not bleed into each other
            m[s][:, [0, 1, -1, -2]] = 0
    a, m = np.clip(a * 255 + .5, 0, 255).astype(np.uint8), np.clip(m * 255 + .5, 0, 255).astype(np.uint8)
    if half:
        a, m = (np.asarray(Image.fromarray(v).resize((256, 256), Image.BOX)) for v in (a, m))
    Image.fromarray(a).save(f + '_a.jpg', quality=q[0], subsampling=2, optimize=True)
    Image.fromarray(np.stack([m] * 3, -1)).save(f + '_n.jpg', quality=q[1], subsampling=2, optimize=True)      # mask, thickness and roughness in one grey picture: half the size


def cushions():
    """eight pads of pine as one sees them from the yard, drawn needle by needle: flat layers with ragged tufts, dark twigs below, snow along the top"""
    if os.path.exists(os.path.join(mat.OUT, B + 'pinef_a.jpg')) and not {'tex', 'pine'} & set(sys.argv):
        return
    from PIL import ImageDraw
    W, H, k = 1536, 768, 6                                                                 # one cell, six times as fine as the sheet before it is halved
    sheet_, mask = np.zeros((512, 512, 3), np.float32), np.zeros((512, 512), np.float32)
    enc = lambda c: tuple(int(255 * max(v, 0) ** (1 / 2.2) + .5) for v in c)
    for n in range(8):
        rng = np.random.default_rng(900 + n)
        im, ma = Image.new('RGB', (W, H), enc((.022, .036, .017))), Image.new('L', (W, H), 0)
        di, dm = ImageDraw.Draw(im), ImageDraw.Draw(ma)
        P = lambda x, y: (x * W, (1 - y) * H)

        def line(pts, w, c):
            q = [P(*p) for p in pts]
            di.line(q, enc(c), w)
            dm.line(q, 255, w)
        # clumps of the pad: a row from side to side with air between them, one or two on top of it
        m = rng.integers(4, 7)
        x = np.linspace(.16, .84, m) + rng.uniform(-.05, .05, m)
        lens = 1 - np.abs(x * 2 - 1) ** 2.2
        cl = [(x[i], .44 + .07 * lens[i] + rng.uniform(-.07, .07), rng.uniform(.070, .115), rng.uniform(.085, .13) + .05 * lens[i]) for i in range(m)]
        cl += [(rng.uniform(.32, .68), rng.uniform(.58, .66), rng.uniform(.065, .105), rng.uniform(.08, .12)) for _ in range(rng.integers(1, 3))]
        cl = sorted(((min(max(cx, w + .15), .85 - w), cy, w, h) for cx, cy, w, h in cl), key=lambda c: -c[1])       # room for the longest brush: at the rim of its field a picture is cut off
        for sd in (-1, 1):                                                                  # limbs fan out from the stem and rise into the needles
            t = np.linspace(0, 1, 7)
            q = np.stack([.5 + sd * t * rng.uniform(.27, .33), .325 + rng.uniform(.13, .18) * t ** .85 + np.cumsum(rng.normal(0, .007, 7))], 1)
            for i in range(6):
                line(q[i:i + 2], 15 - 2 * i, (.040, .028, .021))
        for cx, cy, w, h in cl:
            for _ in range(2):
                u = .5 + (cx - .5) * rng.uniform(.35, .8)
                e = cx + rng.uniform(-.5, .5) * w, cy + rng.uniform(-.2, .3) * h
                line([(u, .335 + .45 * abs(u - .5)), ((u + e[0]) / 2 + rng.normal(0, .008), (cy + .36) / 2), e], int(rng.integers(5, 9)), (.032, .023, .017))

        def tuft(x, y, d0, size, spread, col, count):
            """a brush of needles: dark where it grows out of the twig, light at the tips that look up"""
            for e in d0 + np.clip(rng.normal(0, spread, count), -1.5, 1.5):
                L = size * rng.uniform(.65, 1.15)
                dx, dy = math.cos(e) * L * .5, math.sin(e) * L
                c = col * rng.uniform(.75, 1.3) * (.55 + .60 * max(math.sin(e), 0))
                line([(x, y), (x + dx * .5, y + dy * .5)], 5, c * .45)
                line([(x + dx * .4, y + dy * .4), (x + dx, y + dy)], 4, c)
        for cx, cy, w, h in cl:
            tone = np.array([.042, .072, .030]) * rng.uniform(.75, 1.25) * (rng.uniform(.88, 1.18), 1, rng.uniform(.85, 1.1))
            snowy, f0, f1 = rng.random() < .68, np.pi * rng.uniform(.10, .36), np.pi * rng.uniform(.64, .90)
            todo = []
            for _ in range(int(80 * (w / .10) * (h / .13) ** .5)):                           # inside
                f, q = rng.uniform(-.25, np.pi + .25), rng.uniform(0, 1) ** .5 * .80
                todo.append((np.cos(f) * q, max(np.sin(f), -.28) * q, .080, .75, 16))
            f = -.50
            while f < np.pi + .50:                                                          # around it single brushes, a hand's breadth of air between them
                q = rng.uniform(.74, 1.0)
                if not (snowy and f0 < f < f1):
                    todo.append((np.cos(f) * q, max(np.sin(f), -.26) * q, rng.uniform(.11, .20), .24, 42))
                f += rng.uniform(.36, .72)
            todo.sort(key=lambda t: t[1] + rng.uniform(-.16, .16))
            for tx, ty, size, spread, count in todo:
                px, py = cx + tx * w, cy + ty * h
                up = np.clip(.5 + .5 * ty + .10 * tx, 0, 1)                                # light comes from above
                col = tone * (.16 + 1.20 * up ** 1.6) * rng.uniform(.70, 1.30)
                tuft(px, py, math.atan2(.35 + 1.1 * ty, tx * 1.3 + rng.normal(0, .15)), size, spread, col, count)
            if snowy:                                                                       # snow lies on top like a cushion and is the outline there; needles stand in front of its lower rim
                f, u = np.linspace(f0, f1, 34), np.linspace(-1, 1, 34)
                bump = .82 + .18 * np.sin(u * rng.uniform(3, 7) + rng.uniform(0, 6)) + rng.normal(0, .04, 34)
                th = rng.uniform(.075, .125) * (1 - np.abs(u) ** 3) ** .7 * bump
                bx, by = cx + np.cos(f) * w * .96, cy + np.sin(f) * h * .97
                low_ = by - .012 - .040 * (1 - u ** 2) * (.6 + .4 * np.sin(u * rng.uniform(7, 12) + rng.uniform(0, 6)))
                for g_, c in ((0, (.36, .43, .55)), (.26, (.60, .66, .75)), (.46, (.82, .85, .90))):                     # blue shade below, light above
                    lo_ = low_ + (by + th - low_) * g_ + rng.normal(0, .005, 34)
                    q_ = [P(*v) for v in zip(bx, by + th)] + [P(*v) for v in zip(bx[::-1], lo_[::-1])]
                    di.polygon(q_, enc(c))
                    dm.polygon(q_, 255)
                for i in range(1, 33):
                    if rng.random() < .45:
                        tuft(bx[i], low_[i] - .020, math.atan2(.9, rng.normal(0, .5)), rng.uniform(.045, .085), .35, tone * rng.uniform(.4, 1.1), 9)
        r, c = n // 2, n % 2
        s_ = np.s_[r * 128:(r + 1) * 128, c * 256:(c + 1) * 256]
        lin = (np.asarray(im, np.float32) / 255) ** 2.2
        cov = np.asarray(ma, np.float32)[..., None] / 255
        box = lambda v: v.reshape(128, k, 256, k, -1).mean((1, 3))
        mask[s_] = box(cov)[..., 0]
        sheet_[s_] = np.clip(box(lin * cov) / np.maximum(box(cov), 1e-4), 0, 1) ** (1 / 2.2) * (box(cov) > .004)
    finish('pinef', sheet_, mask, 2, 4, .04, True, (86, 80))


def needles():
    """picture atlas of four pine sprays, two of them with snow"""
    if os.path.exists(os.path.join(mat.OUT, B + 'pine_a.jpg')) and not {'tex', 'pine'} & set(sys.argv):
        return
    g = mat.make('needle', None, tint=(1, 1, 1), rough=(0, .55))
    w = mat.make('sprig', None, tint=(.085, .052, .034), rough=(0, .85))
    s_ = mat.make('sprigsnow', None, tint=(.82, .86, .92), rough=(0, .7))
    clu = []
    for k in range(4):
        rng = np.random.default_rng(140 + k)
        V, C, ob = [], [], []
        tips = []
        x = np.cumsum(np.concatenate([[0], rng.normal(0, .030, 6)]))
        main = np.stack([x - x.mean(), np.linspace(-.50, .27, 7), rng.normal(0, .02, 7)], 1)
        ob.append(geo.tube('m', main, np.linspace(.015, .006, 7), w, 5))
        tips.append((main[-1], np.array([x[-1] * .3, 1, 0])))
        for j in range(9):
            t = .10 + .86 * j / 8
            p = np.array([np.interp(t * 6, range(7), main[:, i]) for i in range(3)])
            sg = 1 if (j + k) % 2 else -1
            an = sg * rng.uniform(.65, 1.25)
            L = rng.uniform(.27, .49) * (1.15 - .62 * t)
            d = np.array([math.sin(an), math.cos(an), rng.normal(0, .16)])
            e = p + d * L
            ob.append(geo.tube('t', [p, p + d * L * .5 + (0, .012, 0), e], [.008, .006, .004], w, 4))
            tips.append((e, d))
            if L > .20:
                tips.append((p + d * L * .55, d + rng.normal(0, .3, 3)))
        frost = (0, 0, .30, .52)[k]
        for q, d in tips:                                                                # a tuft: needles spread like a brush around the twig's end
            d = unit(d)
            n = 26
            a = rng.uniform(0, 2 * np.pi, n)
            sp = np.radians(rng.uniform(5, 95, n))
            u = unit(np.cross(d, [0, 0, 1.0]))
            v = np.cross(d, u)
            dr = np.cos(sp)[:, None] * d + np.sin(sp)[:, None] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v)
            L = rng.uniform(.13, .23, n)[:, None]
            b = q + d * rng.uniform(-.08, .0, n)[:, None]
            sd = unit(np.cross(dr, [0, 0, 1.0]) + 1e-6) * .0070
            tip = b + dr * L + np.array([0, .012, 0])
            V.append(np.stack([b - sd, b + sd, tip], 1).reshape(-1, 3))
            r = rng.random((n, 1))
            t = rng.uniform(.5, 1.5, n)[:, None] * np.where(r < .10, [[.120, .098, .026]], [[.030, .060, .020]])
            fz = frost * smooth(-.35, .25, q[1]) * rng.uniform(.4, 1.5)
            t = np.where((rng.random((n, 1)) < fz) & (dr[:, 2:] > -.25), np.array([[.66, .71, .80]]) * rng.uniform(.75, 1.1, (n, 1)), t)
            C.append(np.repeat(t, 3, 0))
        V, C = np.concatenate(V), np.concatenate(C)
        o = geo.mesh('ndl', V, np.arange(len(V)).reshape(-1, 3), g, uv=np.zeros((len(V), 2)))
        geo.settint(o, C)
        ob.append(o)
        if k >= 2:                                                                       # small clots of snow caught between the needles
            for j, (q, d) in enumerate(tips):
                for _ in range(3 if k == 3 else 2):
                    if rng.random() < .55:
                        c = np.array(q) + unit(d) * rng.uniform(-.06, .05) + np.array([rng.normal(0, .025), rng.normal(0, .02), rng.uniform(.0, .06)])
                        r = rng.uniform(.012, .034)
                        ob.append(geo.rock('sn', c, (r * 2.6, r * 1.5, .04), s_, 300 + 20 * k + j, 2, .30, 2, tris_max=120))
        lo, hi = np.percentile(V, .3, 0), np.percentile(V, 99.7, 0)
        lo[1] = min(lo[1], -.50)
        c = (lo + hi) / 2
        clu.append((ob, float(max(hi[0] - lo[0], hi[1] - lo[1])) / 2, (float(c[0]) * .5, float(c[1]))))
    foliage('pine', clu, 2, 2, .36)
    for ob, _, _ in clu:
        for o in ob:
            geo.remove(o)


CELLS = [(.0, .5, .5, 1), (.5, .5, 1, 1), (0, 0, .5, .5), (.5, 0, 1, .5)]                  # no snow, no snow, some snow, much snow
CUSHIONS = [(i % 2 / 2, 1 - (i // 2 + 1) / 4, i % 2 / 2 + .5, 1 - i // 2 / 4) for i in range(8)]


class Pines:
    """collects needle cards, builds trunks, limbs and the snow lying on the pads"""

    def __init__(s, K, seed):
        s.K, s.items, s.rng, s.caps = K, [], np.random.default_rng(seed), True

    def pad(s, c, r, snow=.7, n=(8, 5), lod=0):
        """cushion of sprays around c, r = radius. lod 0 near, 1 small, 2 far away"""
        rng, c = s.rng, np.asarray(c, float)
        a0 = rng.uniform(0, 6)
        if lod == 2:                                                                      # far away: whole cushions, three pictures across each other
            for i in range(3):
                a, w = a0 + i * np.pi / 3 + rng.uniform(-.18, .18), 2.54 * r * rng.uniform(.88, 1.10)
                u0, v0, u1, v1 = CUSHIONS[rng.integers(8)]
                b = rng.uniform(.80, 1.15)
                s.items.append(dict(cell=(u0, v0, u1, v1) if rng.random() < .5 else (u1, v0, u0, v1), w=w, h=w * .5, pos=c - UP * w * .203, dir=UP + rng.normal(0, .05, 3), face=np.array([math.sin(a), 0, math.cos(a)]),
                                    cen=c - UP * r * .6, bend=0.0, tint=(b, b, b), nx=1, ny=1, w0=.7))
            return
        for lay, (m, tilt, q, h) in enumerate(((n[0], .10, .12, 1.0), (n[1], .62, .05, .82))):
            for i in range(m):
                a = a0 + (i + rng.uniform(-.3, .3)) * 2 * np.pi / m + lay * .4
                d = np.array([math.cos(a), 0, math.sin(a)])
                t = tilt + rng.uniform(-.16, .18)
                w = r * rng.uniform(.85, 1.15) * h
                b = rng.uniform(.74, 1.18)
                white = rng.random() < snow and (lay == 1 or rng.random() < .55)
                ce = CELLS[2 + rng.integers(2)] if white else CELLS[rng.integers(2)]
                fc = UP + d * -.25 + rng.normal(0, .18, 3)
                s.items.append(dict(cell=ce, w=w * 1.0, h=w * 1.12, pos=c + d * r * q + UP * r * (.10 * lay - .02), dir=d + UP * t, face=fc, cen=c - UP * r * .7,
                                    bend=.16, tint=(b, b, b * rng.uniform(.9, 1.0)), nx=1, ny=1 if lod or lay else 2, w0=.25))
        if s.caps and lod < 2:                                                            # lumps of snow that the sprays have caught
            for _ in range(2):
                if rng.random() < snow:
                    a, q, w = rng.uniform(0, 6.3), r * rng.uniform(.05, .50), r * rng.uniform(.17, .32)
                    s.K.blob(c + np.array([math.cos(a) * q, r * rng.uniform(.10, .20), math.sin(a) * q]), w, w * rng.uniform(.6, .9), w * rng.uniform(.45, .7), rng.integers(1000), 5, 2, yaw=rng.uniform(0, 180))

    def limb(s, p, az, L, r, lift=.1, droop=.25, pads=3, size=.5, snow=.7, seg=6, lod=0, side=.55):
        """crooked branch that carries pads towards its end"""
        rng = s.rng
        d = np.array([math.sin(az), 0, math.cos(az)])
        q = np.cross(UP, d)
        n = (6, 4, 3)[lod]
        t = np.linspace(0, 1, n)
        wob = np.cumsum(rng.normal(0, .075, n)) * L * .5
        P = np.asarray(p, float) + d * (t * L)[:, None] + q * (wob - wob[0])[:, None] + UP * (L * (lift * t * 2.0 - droop * 2.2 * t ** 2 + .16 * t ** 4 + .03 * np.sin(t * 9 + rng.uniform(0, 6))))[:, None]
        s.K.tube('bark', P, r * (1 - .82 * t ** .8), seg, tile=1.3, tint=np.ones(3) * rng.uniform(.8, 1.05))
        for i in range(pads):
            u = 1 - i * (.62 / max(pads - 1, 1)) if pads > 1 else 1.0
            c = np.array([np.interp(u, t, P[:, k]) for k in range(3)])
            if i:
                o = q * (1 if (i + int(az * 3)) % 2 else -1) * size * side * rng.uniform(.9, 1.6) + UP * size * rng.uniform(.1, .35) + d * size * .3
                if lod < 2:
                    s.K.tube('bark', [c, c + o * .5 + UP * .03, c + o], [r * .30, r * .22, r * .10], 3, tile=1.3)
                c = c + o
            s.pad(c + UP * size * .10, size * rng.uniform(.82, 1.15), snow, ((7, 5), (5, 2), (4, 2))[lod], lod)
        return P

    def tree(s, base, h, r, seed, lean=(0, 0), limbs=8, size=.8, snow=.7, start=.35, spread=.42, lod=1, seg=7):
        """small mountain pine: leaning trunk, flat layers of pads"""
        rng = s.rng = np.random.default_rng(seed)
        n = 6 if lod < 2 else 4
        t = np.linspace(0, 1, n)
        w = np.cumsum(rng.normal(0, .05, (n, 2)), 0) * h * .5
        P = np.asarray(base, float) + np.stack([lean[0] * t ** 1.4 + w[:, 0] - w[0, 0], h * t, lean[1] * t ** 1.4 + w[:, 1] - w[0, 1]], 1)
        s.K.tube('bark', P, r * (1 - .75 * t), seg, tile=1.6)
        a = rng.uniform(0, 6)
        for i in range(limbs):
            u = start + (1 - start) * i / max(limbs - 1, 1)
            c = np.array([np.interp(u, t, P[:, k]) for k in range(3)])
            L = h * spread * (1.08 - .75 * (u - start) / (1 - start)) * rng.uniform(.75, 1.2)
            a += 2.4 + rng.normal(0, .4)
            if u > .97:
                s.pad(c + UP * size * .2, size * .8, snow, ((6, 4), (5, 2), (4, 2))[lod], lod)
            else:
                s.limb(c, a, L, r * .42 * (1.1 - u * .5), .12, .10, 2 if L > h * .30 else 1, size * rng.uniform(.8, 1.1), snow, 3, lod)


def leaves(K, part, items, m='pine', **tags):
    """needle cards; their normals swell away from the middle of the pad so that it is lit as a volume"""
    K.on(part, lm='point', **tags)
    for it in items:
        v, f, u = cards.card(it['cell'], it['w'], it['h'], it['bend'], it['nx'], it['ny'])
        up = unit(it['dir'])
        r = unit(np.cross(up, it['face']))
        fc = np.cross(r, up)
        q = it['pos'] + v[:, :1] * r + v[:, 1:2] * up + v[:, 2:] * fc
        n = unit(unit(q - it['cen']) * .75 + UP * .35 + fc * .25)
        ix = np.array(f)
        K.quads(m, q[ix], n[ix], np.array(u).reshape(-1, 4, 2), [*it['tint'], 0], it['w0'] + (1 - it['w0']) * (v[:, 1] / it['h'])[ix])


def pines(K):
    """old pine in the planter, a big one that hangs over the yard, saplings, wind-bent trees on the crags"""
    # old pine in the stone planter: straight inside its collision, crooked above
    K.on('pinewood', lms=.7)
    near = Pines(K, 5)
    rng = near.rng
    P = np.array([(10.2, .74, 10.6), (10.17, 1.3, 10.62), (10.22, 2.0, 10.58), (10.16, 2.65, 10.61), (9.92, 3.25, 10.52), (9.50, 3.85, 10.36), (9.36, 4.55, 10.22), (9.62, 5.2, 10.26), (9.92, 5.75, 10.4)])
    r = np.array([.225, .185, .17, .165, .150, .130, .105, .075, .04])
    K.tube('bark', P, r, 12, tile=1.5)
    for i in range(6):                                                                   # roots
        a = i * 1.05 + .3
        d = np.array([math.sin(a), 0, math.cos(a)])
        K.tube('bark', [P[0] + UP * .26, P[0] + d * .20 + UP * .09, P[0] + d * .44 + UP * .02, P[0] + d * .64 - UP * .05], [.085, .065, .045, .02], 6, tile=1.2)
    at_ = lambda y: np.array([np.interp(y, P[:, 1], P[:, k]) for k in range(3)])
    for y, az, L, pads, size in ((2.95, -2.05, 2.5, 4, .62), (3.25, 1.2, 1.9, 3, .58), (3.55, -.75, 2.3, 4, .60), (3.9, 2.55, 2.1, 3, .60), (4.3, -2.7, 1.9, 3, .56), (4.6, .55, 1.7, 3, .55), (4.95, 1.9, 1.3, 2, .52), (5.2, -1.4, 1.35, 2, .52), (5.6, .2, .7, 1, .50)):
        near.limb(at_(y), az, L, .078 - .008 * (y - 3), .22, .12, pads, size, .72)
    near.pad(P[-1] + UP * .12, .55, .9)
    K.on('pinewood2', lms=.6)
    # cascade pine: grows out of the cliff behind the gallery and hangs over roof and yard
    P = np.array([(-18.0, 6.9, 3.7), (-17.2, 8.2, 3.2), (-16.2, 9.2, 3.5), (-15.0, 9.8, 3.0), (-13.8, 9.9, 3.3), (-12.7, 9.65, 2.8), (-11.9, 9.7, 2.5)])
    r = np.array([.40, .33, .27, .22, .17, .12, .06])
    K.tube('bark', P, r, 9, tile=1.8)
    at_ = lambda u: np.array([np.interp(u, np.linspace(0, 1, len(P)), P[:, k]) for k in range(3)])
    for u, az, L, pads, size, lift, dr in ((.36, 2.35, 2.9, 3, .74, .12, .16), (.42, .85, 3.0, 3, .76, .12, .16), (.55, 1.95, 4.2, 5, .78, .08, .26), (.66, 1.25, 4.8, 6, .80, .07, .29), (.76, 1.75, 5.0, 6, .78, .06, .30), (.88, 1.10, 3.6, 4, .72, .08, .24),
                                           (.97, 1.85, 3.6, 4, .70, .10, .26), (.50, .2, 1.9, 2, .70, .34, .10), (.70, 2.9, 2.0, 3, .68, .26, .12), (.84, .1, 1.5, 2, .62, .30, .10)):
        near.limb(at_(u), az, L, .105 - .045 * u, lift, dr, pads, size, .8, 5)
    for u, h in ((.45, .55), (.62, .60), (.80, .50), (1.0, .15)):
        near.pad(at_(u) + UP * h + near.rng.normal(0, .15, 3), .66, .9)
    # old pine at the south end of the gallery
    P = np.array([(-15.0, -.2, 14.9), (-14.9, 1.4, 14.7), (-14.6, 2.9, 14.75), (-14.75, 4.3, 14.3), (-14.3, 5.7, 13.8), (-13.6, 6.9, 13.5), (-13.4, 8.1, 13.0), (-13.8, 9.2, 12.7)])
    r = np.array([.42, .34, .31, .28, .24, .19, .13, .06])
    K.tube('bark', P, r, 8, tile=1.8)
    at_ = lambda y: np.array([np.interp(y, P[:, 1], P[:, k]) for k in range(3)])
    for y, az, L, pads, size, lift in ((4.8, 2.05, 4.2, 4, .80, .10), (5.8, 1.65, 4.6, 4, .84, .10), (6.6, 2.5, 3.8, 3, .80, .12), (7.2, 1.05, 3.0, 3, .78, .12), (8.0, 2.7, 2.6, 2, .74, .12), (8.6, .9, 2.0, 2, .72, .12)):
        near.limb(at_(y), az, L, .115 - .010 * (y - 4.6), lift, .12, pads, size, .8, 5)
    near.pad(P[-1] + UP * .15, .70, .9)
    # saplings beside the lantern, the rock and in the planter
    K.on('pinewood3', lms=.5, free=1)
    small = Pines(K, 7)
    small.caps = False
    for x, z, h, sz, sd in ((-7.35, 12.35, 1.05, .36, 1), (-6.2, -12.1, .95, .35, 3), (9.2, 11.35, .70, .30, 5), (13.45, 11.2, 1.1, .38, 7), (13.4, -15.3, 1.2, .40, 8)):
        y0 = .76 if 8.8 < x < 11.6 and 9.4 < z < 11.8 else 0
        small.tree((x, y0, z), h, .032, 900 + sd, (small.rng.normal(0, .1), small.rng.normal(0, .1)), 4, sz, .75, .15, .34, 1, 5)
    # weather-beaten pines on the crags
    K.on('pinefar', lms=.3)
    far_ = Pines(K, 9)
    for i, (x, y, z, h, sz) in enumerate(FARPINES):
        if i < 7:
            y = stand(x, z, y)
        else:                                                                            # x, z = distance from the summit of crag number y
            p = CRAGS[y].reshape(-1, 3)
            p = p[p[:, 1].argmax()]
            x, z = p[0] + x, p[2] + z
            y = stand(x, z, p[1]) - .05
        far_.tree((x, y - .35, z), h, .13, 40 + i, (.8 * math.sin(i * 2.1), .6 * math.cos(i * 1.7)), 7, sz, .8, .38, .36, 2, 5)
    leaves(K, 'needles', near.items, fl=3)
    leaves(K, 'needles2', small.items, fl=3)
    leaves(K, 'needles3', far_.items, 'pinef', fl=2)


FARPINES = ((-20.6, 11.6, -10.5, 3.6, 1.15), (-20.8, 12.6, 1.5, 3.4, 1.15), (-21.4, 13.6, 7.5, 4.4, 1.3), (-20.9, 12.4, -5.0, 2.8, 1.0), (-20.6, 9.6, -17.0, 3.4, 1.15), (-11.6, 8.2, -27.4, 3.4, 1.1), (-19.5, 9.2, -21.0, 3.8, 1.2),
            (-.7, 1, .5, 4.2, 1.3), (1.2, 1, -.4, 3.4, 1.15), (-.4, 2, .3, 3.4, 1.1), (-.45, 3, .2, 3.0, 1.05), (-.5, 4, .3, 3.8, 1.2), (-.6, 5, -.5, 3.8, 1.2), (.7, 5, .5, 2.6, .95))


# ------------------------------------------------------------------ cloth

def cloth(K):
    """banners fall into place by simulation, ribbons ride the wind along drawn curves"""
    def sim(w, h, nu, nv, wind, seed, frames=34, hold=2):
        """hanging sheet, pinned along the top; local x across, y down from 0, returned as (nu + 1, nv + 1, 3)"""
        def run():
            o = geo.grid('sim', lambda u, v: ((u - .5) * w, -v * h, 0 * u + .01 * np.sin(u * 9 + seed)), nu, nv, None)
            geo.drape(o, lambda p: p[:, 1] > -h / nv * .5, frames, wind=wind, stiff=6, mass=.22, seed=seed)
            v = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get('co', v)
            geo.remove(o)
            v = v.reshape(nv + 1, nu + 1, 3)
            return [np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1).transpose(1, 0, 2)]
        return cached(['cloth', w, h, nu, nv, wind, seed, frames], run)[0].astype(float)

    def hang(name, P, pos, yaw, m='cloth', k=.8, tint=None):
        a = math.radians(yaw)
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        t = np.clip(-P[..., 1] / -P[..., 1].min(), 0, 1)
        C = None if tint is None else np.broadcast_to(np.array([*tint, 0.0]), P.shape[:2] + (4,))
        K.cloth(m, P @ R.T + np.asarray(pos, float), cell(DECO, name, 2), C, k * t ** 1.3)
    K.on('cloth', lms=.6, fl=3, free=1)
    A = sim(1.32, 3.05, 9, 16, (.25, 0, .9), 1)
    hang('plum', A, (-14.02, 5.42, 0), 90)
    F = [sim(.86, 2.25, 6, 11, (.8, 0, 1.0), 3), sim(.86, 2.25, 6, 11, (1.2, 0, .5), 4), sim(.86, 2.25, 6, 11, (-.7, 0, 1.2), 6)]
    for i, (x, z) in enumerate(((-12.55, -13), (-12.55, 13), (12.55, -13), (12.55, 13))):
        s = -1 if x > 0 else 1
        hang('flag', F[i % 3], (x + s * .52, 6.47, z), 0 if z > 0 else 180)
    G_ = sim(.80, 2.7, 5, 9, (.3, 0, .5), 8)
    for x in (-3.4, 3.4):
        hang('flag', G_, (x, 4.05, 16.02), 180)
    K.on('cloth2', lms=.4, fl=2, free=1)
    for x, z, y, i in ((-3.6, -25.4, 10.6, 0), (7.6, -25.4, 10.2, 1), (17.4, -25.4, 9.4, 2)):
        hang('flag', F[i], (x + .1, y, z), 0)
    # long silk ribbons from the pole beside the gallery and from the belfry side
    K.on('silk', lms=.5, fl=3, free=1)
    c = cell(DECO, 'silk', 2)

    def ribbon(p0, d, L, w, amp, seed, n=44, drop=.16):
        rng = np.random.default_rng(seed)
        t = np.linspace(0, 1, n + 1)
        d = unit(d)
        q = np.cross(UP, d)
        f1, f2 = rng.uniform(0, 6, 2)
        g = t ** .8
        C_ = np.asarray(p0, float) + d * (t * L)[:, None] + UP * (-drop * L * t ** 1.25 + amp * g * np.sin(t * 7.4 + f1) - amp * np.sin(f1) * 0)[:, None] + q * (amp * .8 * g * np.sin(t * 5.6 + f2))[:, None]
        tn = unit(np.gradient(C_, axis=0))
        roll = .35 + .85 * np.sin(t * 5.2 + f2) * g + .25 * np.sin(t * 13 + f1)
        s_ = unit(np.cross(tn, UP))
        u_ = np.cross(s_, tn)
        ac = u_ * np.cos(roll)[:, None] + s_ * np.sin(roll)[:, None]
        wd = w * np.where(t < .82, 1 - .25 * t, .795 * np.sqrt(np.clip((1 - t) / .18, 0, 1)) + .02)
        nn = np.cross(tn, ac)
        P = np.stack([C_ + ac * (wd * (x - .5))[:, None] + nn * (w * .10 * math.sin(np.pi * x) * np.cos(t * 9 + f2))[:, None] for x in (0, .5, 1)], 0)
        U = np.stack([np.broadcast_to(t * L / 6.4 + rng.random(), (3, n + 1)), np.broadcast_to(np.array([[c[1]], [(c[1] + c[3]) / 2], [c[3]]]), (3, n + 1))], -1)
        K.surf('silk', P, U, None, None, np.broadcast_to(np.clip(t * 1.05, 0, 1), (3, n + 1)))
    ribbon((-12.40, 7.02, 0), (1, 0, -.42), 11.5, .50, .42, 1)
    ribbon((-12.40, 6.62, .02), (1, 0, .10), 9.0, .44, .38, 7, 36, .17)
    ribbon((12.42, 7.02, 0), (-1, 0, .55), 7.6, .42, .34, 11, 32, .15)
    ribbon((-3.6, 12.9, -25.5), (1, 0, .25), 9.0, .55, .5, 5, 26, .14)


def far_pavilion(K):
    """small temple on the crag beside the stairs, poles on the bridge"""
    K.on('pav', lms=.35)
    c, y0, yaw = np.array([-15.0, 0, -23.6]), 9.25, 24
    K.frame((c[0], y0, c[2]), yaw)
    K.stone((-3.1, -.9, -2.5), (3.1, .30, 2.5), 'ashlar', 3.0, .06, 'y', (.9, .9, .9), cov=.9)
    xs, z0, z1 = (-2.3, -.8, .8, 2.3), 1.6, -1.6
    for x in xs:
        K.column(x, z0, .3, 2.75, .13, 8, 1, .25, halves=1)
    for z in (z1, 0):
        for x in (xs[0], xs[-1]):
            K.column(x, z, .3, 2.75, .13, 8, 1, .25, halves=1)
    for a, b in (((-2.7, z0), (2.7, z0)),):
        K.beam((a[0], 2.68, a[1]), (b[0], 2.68, b[1]), .16, .26, 'beamg', ends='SE')
    for x in (-2.3, 2.3):
        K.beam((x, 2.68, z1 - .4), (x, 2.68, z0 + .4), .16, .26, 'beamg', ends='SE')
    K.beam((-2.2, 1.5, .7), (2.2, 1.5, .7), .1, 2.4, 'field', skip='tb')
    K.beam((-2.2, 1.5, -1.5), (-2.2, 1.5, .7), .1, 2.4, 'field', skip='tb')
    K.beam((2.2, 1.5, .7), (2.2, 1.5, -1.5), .1, 2.4, 'field', skip='tb')
    lattice(K, (-1.55, .5, .76), .55, 1.7, (0, 0, 1), 4, 6)
    lattice(K, (1.55, .5, .76), .55, 1.7, (0, 0, 1), 4, 6)
    r = Roof((0, 0), (3.9, 3.15), 2.72, 2.35, 1.35, 'x', .62, .26, .38)
    roof(K, r, (2.3, 1.6), .42, .085, 4, 7, .60, .12, .12, .11, .16, 90, 'pavr', lod=1, lms=.4, ends=False, plain=(2, 3))
    ridge(K, r, .40, .17, 'pavr', .85, seed=4)
    K.on('pav')
    for a, b in (((-3.0, 2.4), (-.8, 2.4)), ((.8, 2.4), (3.0, 2.4)), ((3.0, 2.4), (3.0, -2.4)), ((-3.0, -2.4), (-3.0, 2.4))):
        q = [K.R @ np.array([p[0], 0, p[1]]) + K.t for p in (a, b)]
        old = K.R, K.t, K.k
        K.world()
        railing(K, (q[0][0], q[0][2]), (q[1][0], q[1][2]), 'pav_rail', h=.85, simple=True, y=y0 + .30, seed=950, both=False, lms=.3)
        K.R, K.t, K.k = old
    K.world()
    K.on('br_pole', lms=.35)
    for x, z, y1 in ((-3.6, -25.5, 13.0), (7.6, -25.5, 12.4), (17.4, -25.5, 11.4)):
        K.tube('lac', [(x, DECK - .1, z), (x, (DECK + y1) / 2, z), (x, y1, z)], [.10, .085, .065], 7, cell(LAC, 'field'), 2.0)
        K.beam((x - .55, y1 - 2.35, z + .02), (x + .75, y1 - 2.35, z + .02), .06, .06, 'beam', ends='SE')
        K.lathe('met', [(.05, 0), (.11, .06), (.10, .16), (.03, .24), (0, .42)], (x, y1, z), 7, cell(MET, 'gold'), rep=1, mirror=True, angle=60)


# ------------------------------------------------------------------ light and air

LAMPS = [((-6.4, 1.30, 11.6), (5.2, 2.5, .85), 3.2, .12), ((4.6, 1.30, -12.4), (5.2, 2.5, .85), 3.2, .12)]


def temples():
    """picture of a mountain monastery, pasted onto the far hills: linear colour times cover, cover"""
    f = os.path.join(TMP, 'temple.npy')
    if os.path.exists(f) and 'pano' not in sys.argv:
        return np.load(f)
    rend.reset()
    K = Kit(3)

    def hall(x, y, z, w, d, h, two, sd):
        K.frame((x, y, z), 0)
        K.on('t')
        K.stone((-w - .8, -5, -d - .8), (w + .8, .4, d + .8), 'ashlar', 3.0, .05, 'y', (.9, .9, .9), cov=.8)
        n = 6
        for i in range(n):
            K.post(-w + 2 * w * i / (n - 1), d, .4, h, .34, strip='field')
        K.beam((-w, h * .55, d - .5), (w, h * .55, d - .5), .1, h * .95, 'field', skip='tb')
        for s_ in (-1, 1):
            K.beam((s_ * w, h * .55, -d), (s_ * w, h * .55, d - .5), .1, h * .95, 'field', skip='tb')
        for i in range(n - 1):
            a = -w + 2 * w * (i + .5) / (n - 1)
            K.quads('glow', [[(a - .6, .9, d - .42), (a + .6, .9, d - .42), (a + .6, h - .7, d - .42), (a - .6, h - .7, d - .42)]], (0, 0, 1), [[(0, 0), (1, 0), (1, 1), (0, 1)]], [.10, .09, .08, 0])
        K.beam((-w - .4, h - .2, d), (w + .4, h - .2, d), .3, .5, 'beamg')
        r = Roof((0, 0), (w + 1.9, d + 1.7), h + .05, h * (.62 if two else .95), w * .55, 'x', 1.1, .5, .40)
        roof(K, r, (w, d), .55, .11, 6, 12, .9, .16, .18, .22, .30, sd, 'tr', lod=1, ends=False, vm=.6 if two else 1.0)
        if two:
            y1 = r.at(0, 0, .6)[1]
            K.on('t')
            K.beam((-w * .62, y1 + 1.0, d * .4), (w * .62, y1 + 1.0, d * .4), .1, 2.6, 'field', skip='tb')
            K.beam((w * .62, y1 + 1.0, -d * .4), (w * .62, y1 + 1.0, d * .4), .1, 2.6, 'field', skip='tb')
            K.beam((-w * .62, y1 + 1.0, -d * .4), (-w * .62, y1 + 1.0, d * .4), .1, 2.6, 'field', skip='tb')
            r = Roof((0, 0), (w * .62 + 1.9, d * .4 + 2.0), y1 + 2.1, h * .85, w * .36, 'x', 1.2, .5, .40)
            roof(K, r, (w * .6, d * .4), .55, .11, 6, 12, .9, .16, .18, .22, .30, sd + 1, 'tr', lod=1, ends=False)
        ridge(K, r, .9, .34, 'tr', 1.6)
    hall(0, 5.0, 0, 7.5, 4.6, 5.2, True, 1)
    hall(-14.5, 1.4, 4, 5.0, 3.6, 4.4, False, 5)
    hall(13.0, .6, 5, 4.6, 3.4, 4.2, False, 9)
    hall(1.5, -3.0, 11, 4.2, 3.0, 4.2, False, 13)
    K.world()
    K.on('t')
    K.courses((-21, 9.6), (20, 9.6), -8.0, -.4, .9, 1.6, 3.2)
    K.snowline([(-21, -.4, 9.4), (20, -.4, 9.4)], 1.0, .35, 0, .8, 3, .7)
    O = K.objects(materials())
    rend.sun(*SUN)
    rend.world_color((.42, .56, .82), 1.0)
    sc = bpy.context.scene
    sc.render.film_transparent = True
    cam = rend.camera((-14, 14, 90), (-.5, 5.2, 4), ortho=44)
    a = rend.frame(704, 396, 48)
    sc.render.film_transparent = False
    bpy.data.objects.remove(cam)
    out = np.concatenate([a['rgb'], a['alpha'][..., None]], -1).astype(np.float32)
    np.save(f, out)
    img.save_jpg(os.path.join(TMP, 'temple.jpg'), img.display(out[..., :3] + .5 * (1 - out[..., 3:]), EXP), 90, 0)
    return out


def sky(W=4096, q=1.0, steps=64):
    """panorama of the far mountains (kept in the cache folder), as light of the scene and as sky.jpg"""
    f = os.path.join(TMP, 'pano_%d.npz' % W)
    if not os.path.exists(f) or 'pano' in sys.argv:
        import ff_whitebell_sky as Y
        d = os.path.join(TMP, 'cache')
        os.makedirs(d, exist_ok=True)
        t = temples()
        sp = [dict(rgba=t, az=16.8, wdeg=3.7, far=1700, sink=.62), dict(rgba=t[:, ::-1], az=-20.0, wdeg=2.3, far=1900, sink=.40), dict(rgba=t, az=112.2, wdeg=3.3, far=1700, sink=.60)]
        p = Y.build(SUN, W, cache=d, q=q, steps=steps, sprites=sp)
        np.savez(f, rgb=p['rgb'].astype(np.float16), el0=p['el0'], el1=p['el1'])
    z = np.load(f)
    return dict(rgb=z['rgb'].astype(np.float32), el0=float(z['el0']), el1=float(z['el1']))


def best_sky():
    """the largest panorama painted so far"""
    for w in (4096, 2048, 1536, 1024):
        if os.path.exists(os.path.join(TMP, 'pano_%d.npz' % w)):
            return sky(w)


def daylight():
    """sun, panorama as surroundings, lamps in the stone lanterns"""
    rend.sun(*SUN)
    have = best_sky()
    if have:
        import ff_whitebell_sky as Y
        f = os.path.join(TMP, 'sphere.exr')
        a = Y.sphere(have)
        im = bpy.data.images.new('sphere', a.shape[1], a.shape[0], float_buffer=True)
        im.pixels.foreach_set(np.concatenate([a[::-1], np.ones(a.shape[:2] + (1,), np.float32)], -1).ravel())
        im.filepath_raw, im.file_format = f, 'OPEN_EXR'
        im.save()
        bpy.data.images.remove(im)
        rend.world_hdri(f, 1.0, yaw=0)
    else:
        rend.world_hdri(ph.hdri('kloofendal_48d_partly_cloudy_puresky', '2k'), 1.0, yaw=-104 - 75.3 + 90, clamp=8)
    for p, c, r, _ in LAMPS:
        rend.lamp(p, [x * .35 for x in c], .05)


# ------------------------------------------------------------------ main

def build():
    rend.reset()
    X.run(force='tex' in sys.argv)
    bp = bake.blueprint('court')
    M = masks(bp)
    from scipy.ndimage import gaussian_filter
    img.save_jpg(os.path.join(mat.OUT, B + 'macro.jpg'), np.stack([gaussian_filter(M['wet'], 1.0), gaussian_filter(M['snow'], .5), gaussian_filter(M['moss'], 2)], -1), 58, 2)
    log('masks')
    needles()
    cushions()
    m = materials()
    K = Kit(7)
    paving(K)
    belfry(K)
    bell(K)
    gallery(K)
    for nm, zc in BAYS:
        gong(K, nm, zc)
    north(K)
    south(K)
    para(K, (14.2, -16.0), (14.2, 16.0), 'pe', 510)
    para(K, (14.15, 16.2), (7.46, 16.2), 'ps', 520)
    para(K, (-7.42, 16.2), (-14.3, 16.2), 'ps2', 530)
    screens(K)
    burner(K)
    lamp(K, -6.4, 11.6, 1)
    lamp(K, 4.6, -12.4, 2)
    chests(K)
    planter(K)
    poles(K)
    hanging(K)
    cloth(K)
    far_pavilion(K)
    R = cliffs(m)
    pines(K)
    lids(K)
    plugs(K)
    O = K.objects(m)
    c = K.count()
    log('kit %d tris: ' % sum(c.values()) + ', '.join('%s %d' % q for q in sorted(c.items(), key=lambda q: -q[1])[:60]))
    R.append(drifts(m, M))
    log('rocks and drifts: ' + ', '.join('%s %d' % (o.name, geo.tris(o)) for o in R))
    O += R
    log('all %d tris in %d objects' % (sum(geo.tris(o) for o in O), len(O)))
    return bp, M, m, O


def backs(O, n=130):
    """the game draws front faces only: which pieces show their back to somebody in the yard?"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get()
    P, own, two, names = [], [], [], []
    for o in O:
        for p in bake._faces(o, dg):
            k = len(p['pos']) // 3
            P.append(p['pos'])
            own.append(np.full(k, len(names)))
            names.append(o.name)
            two.append(bool(mat.REG[p['mat']].get('two')) or mat.REG[p['mat']].get('sh') in ('leaf', 'cloth'))
    P, own = np.concatenate(P), np.concatenate(own)
    t = BVHTree.FromPolygons([tuple(v) for v in P.tolist()], np.arange(len(P)).reshape(-1, 3).tolist(), epsilon=0)
    eyes = [(0, 1.62, 13), (0, 1.62, -13), (-6, 1.62, 0), (5, 1.62, 1.4), (0, 1.62, -7.2), (0, 1.62, 8.6), (-12, 1.62, 13.5), (12.0, 1.62, -14), (11.8, 1.62, 13.4), (-7, 1.62, -14), (9, 2.7, -5), (-12, 2.6, 5.5), (-9, 2.6, -5.5), (13, 1.62, 3)]
    bad, at, tot = {}, {}, 0
    for ei, e in enumerate(eyes):
        for i in range(n):
            a = (i + .5) / n * 2 * math.pi
            for j in range(n // 3):
                b = math.radians(-50 + 125 * (j + .5) / (n // 3))
                d = Vector((math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)))
                q, nr, f, _ = t.ray_cast(Vector(e), d)
                tot += 1
                if f is not None and nr.dot(d) > .02 and not two[own[f]]:
                    k = names[own[f]]
                    bad[k] = bad.get(k, 0) + 1
                    at.setdefault(k, []).append([ei] + [round(v, 2) for v in q])
    for k, v in sorted(bad.items(), key=lambda q: -q[1])[:40]:
        log('back side of %s seen by %d of %d rays, e.g. %s' % (k, v, tot, at[k][len(at[k]) // 2]))
    return bad


def look(views, spp=16, w=640, h=360, tag='look'):
    for v in views:
        if v == 'top':
            cam = rend.camera((0, 60, 0), (0, 0, 0), ortho=34)
            f = rend.frame(600, 640, 8)
            img.save_jpg(os.path.join(TMP, tag + '_top.jpg'), img.display(f['rgb'], EXP), 90, 0)
            bpy.data.objects.remove(cam)
        else:
            p, l = VIEWS[v][:2]
            rend.shot(os.path.join(TMP, '%s_%s.jpg' % (tag, v)), p, l, VIEWS[v][2] if len(VIEWS[v]) > 2 else 60, w, h, spp, EXP)
        log('view', v)


# ------------------------------------------------------------------ light maps and game files

def mark(lay, luv=False):
    """fingerprint of the geometry a bake belongs to (luv = and of its place in the light map)"""
    import hashlib
    h = hashlib.md5()
    for p in lay.parts:
        h.update(np.round(p['pos'], 3).astype(np.float32).tobytes())
        if luv and p['luv'] is not None:
            h.update(np.round(p['luv'], 5).astype(np.float32).tobytes())
    return h.hexdigest()


def bake_all(bp, O, size, spp, sun_spp, f):
    """light map, sun mask and probes; result kept in the file f"""
    import ff_whitebell_pack as pack
    lay = pack.layout(O, size)
    daylight()
    grid = dict(o=[-14, .35, -16], d=[2, 1.3, 2], n=[15, 6, 17])
    only = {int(x) for x in os.environ.get('FF_PASS', '').split(',') if x}                 # part of the work, see pack.light
    res = pack.light(lay, SUN, spp, sun_spp, grid, bp['solids'], f[:-4] + '_' + mark(lay, True)[:10], only)
    if only:
        return lay, res
    pickle.dump(dict(res=res, luv=[p['luv'] for p in lay.parts], pos=[p['pos'] for p in lay.parts], size=size, mark=mark(lay), tpm=lay.tpm, cards=lay.cards), open(f, 'wb'), 4)
    return lay, res


def saved_bake(O, f):
    """the parts of the scene with the light map positions of an earlier bake. Objects tagged late, if they came after it, take the light of the nearest corner of the same material"""
    d = pickle.load(open(f, 'rb'))
    dg = bpy.context.evaluated_depsgraph_get()
    lay = bake.Layout.__new__(bake.Layout)
    lay.parts, lay.size, lay.sun_mult, lay.tpm, lay.cards = [], d['size'], 2, d['tpm'], d.get('cards')
    for o in O:
        if bake.kind(o) in ('skip', 'occluder'):
            continue
        for p in bake._faces(o, dg):
            p['lm'], p['kind'], p['fl'], p['luv'], p['late'] = o.get('lm', 'auto') if bake.kind(o) == 'static' else 'none', bake.kind(o), int(o.get('fl', 2)), None, bool(o.get('late'))
            lay.parts.append(p)
    late = [p for p in lay.parts if p['late']] if len(lay.parts) > len(d['luv']) else []
    if late:
        lay.parts = [p for p in lay.parts if not p['late']]
    if mark(lay) != d['mark']:
        off = [np.abs(p['pos'] - q).max() if p['pos'].shape == q.shape else 9 for p, q in zip(lay.parts, d.get('pos') or [np.zeros(0)] * len(lay.parts))]
        if len(d['luv']) != len(lay.parts) or any(o > (.16 if p['mat'] == 'snow' else .0006) for o, p in zip(off, lay.parts)):
            raise SystemExit('the saved bake belongs to another state of the scene, bake again: %s' % sorted({p['mat'] for o, p in zip(off, lay.parts) if o > .0006}))
        log('snow moved by up to %.0f mm since the bake' % (max(off) * 1000))
    for p, l in zip(lay.parts, d['luv']):
        p['luv'] = l
    for p in late:
        from scipy.spatial import cKDTree
        q = [a for a in lay.parts if a['mat'] == p['mat'] and a['luv'] is not None and not a['late']]
        i = cKDTree(np.concatenate([a['pos'] for a in q])).query(p['pos'].reshape(-1, 3, 3).mean(1))[1]
        p['luv'] = np.repeat(np.concatenate([a['luv'] for a in q])[i], 3, 0)
    lay.parts += late
    return lay, d['res']


def sheet(name, size=None, qa=None, qn=None):
    """smaller copies of a picture sheet for the game: size of the normal map, qualities"""
    from PIL import Image
    d = os.path.join(mat.OUT, B)
    a, n = Image.open(d + name + '_a.jpg'), Image.open(d + name + '_n.jpg')
    a.load(), n.load()
    if qa:
        a.save(d + name + '_a.jpg', quality=qa, subsampling=0, optimize=True)
    if size or qn:
        if size:
            n = n.resize((size, size), Image.BOX)
        n.save(d + name + '_n.jpg', quality=qn, subsampling=0, optimize=True)


def licences():
    """what this court took from elsewhere"""
    ph.hdri('kloofendal_48d_partly_cloudy_puresky', '2k')
    ph.used_for('kloofendal_48d_partly_cloudy_puresky', 'Whitebell Pass: clouds and light of the sky above the painted mountains')
    f = os.path.join(GAME, 'docs', 'licences', 'whitebell.json')
    ph.licence(f)
    rows = [r for r in json.load(open(f)) if 'typeface' not in r['asset']]
    rows.append({'asset': 'Noto Serif SC, weight 900 (typeface)', 'author': 'Adobe, Google', 'licence': 'SIL Open Font License 1.1', 'url': 'https://fonts.google.com/noto/specimen/Noto+Serif+SC',
                 'used_for': 'Whitebell Pass: outline of the three characters on the gate plaque, drawn into a picture; the typeface itself is not shipped with it'})
    json.dump(rows, open(f, 'w'), indent=1, ensure_ascii=False)


def clear_air(p, amt=.42, deep=.04):
    """the panorama as the eye sees it on a cold morning: blue of the open sky richer, zenith without a grey cap"""
    a, H = p['rgb'].copy(), len(p['rgb'])
    el = np.linspace(p['el1'], p['el0'], H)[:, None, None]
    k = smooth(p['el1'] - 9, p['el1'] - .3, el)
    ring = a[(el[:, 0, 0] > p['el1'] - 16) & (el[:, 0, 0] < p['el1'] - 9)].reshape(-1, 3)
    blue = np.median(ring[(ring[:, 2] - ring[:, 0]) / ring[:, 2] > .4], 0)
    a = a + (blue - a[:1].mean((0, 1), keepdims=True)) * k
    l = (a @ np.array([.2126, .7152, .0722]))[..., None]
    b = smooth(.12, .42, (a[..., 2:] - a[..., :1]) / np.maximum(a[..., 2:], 1e-4))
    return np.maximum(l + (a - l) * (1 + amt * b), 0) * (1 - deep * b)


def rims(lay, M):
    """snow on the rounded outer edge of the cap stones. The yard shares the map of the painted snow with the platforms, so the paint has to end behind that edge (masks)"""
    k = 0
    for p in lay.parts:
        if p['mat'] != 'step' or p['kind'] != 'static':
            continue
        x, y, z = p['pos'].T
        for x0, x1, z0, z1, run, eave in DAIS:
            h = 1.08 if x0 > 0 else .96
            q = np.minimum(np.abs(x - x0 + .05), np.abs(x - x1 - .05))                    # from the outermost line of the edge, .024 m of it are bevelled
            t = np.nonzero((q < .03) & (np.abs(y - h) < .04) & (z > z0 - .01) & (z < z1 + .01))[0]
            p['tint'][t, 3] = np.maximum(p['tint'][t, 3], .45 + .5 * smooth(-.15, .45, at(M['n1'], x[t], z[t]) + .5 * at(M['n2'], x[t], z[t])))
            k += len(t)
    log('snow on the edges of the platforms: %d corners' % k)


def export(bp, M, O, f, out=None):
    """write the game files; out = another folder for tests"""
    import ff_whitebell_pack as pack
    lay, res = saved_bake(O, f)
    rims(lay, M)
    pack.install(res, lay, SUN)
    if out:
        import shutil
        d = os.path.join(out, B)
        os.makedirs(d, exist_ok=True)
        for x in os.listdir(os.path.join(mat.OUT, B)):
            if x.endswith('.jpg'):
                shutil.copy(os.path.join(mat.OUT, B, x), d)
        mat.OUT = out
    p = best_sky()
    rgb = p['rgb']
    sky_doc = dict(img=B + 'sky.jpg', el0=p['el0'], el1=p['el1'], yaw=0)
    n = img.save_jpg(os.path.join(mat.OUT, B + 'sky.jpg'), img.display(clear_air(p), EXP), SKYQ, 2)
    log('sky.jpg %d KB' % (n // 1024))
    el = np.radians(np.linspace(p['el1'], p['el0'], len(rgb)))
    up, dn = np.clip(np.sin(el), 0, 1) * np.cos(el), np.clip(-np.sin(el), 0, 1) * np.cos(el)
    row = np.minimum(rgb, 6).mean(1)
    top, low = [[round(float(c), 3) for c in (row * w[:, None]).sum(0) / w.sum()] for w in (up, dn)]
    hz = np.minimum(rgb, 3)[np.abs(el) < math.radians(4)].mean((0, 1))
    env = dict(sunDir=[round(float(x), 4) for x in unit(SUN[0])], sunCol=list(SUN[1]), sky=top, ground=[round(.45 * c + .02, 3) for c in low],
               fog=dict(col=[round(float(c), 3) for c in hz], sunCol=[1.0, .86, .68], den=.0042, h0=0, hf=.045), exposure=EXP, grade=dict(sat=1.04, con=1.03, tint=[1.0, .995, .985], vig=.16))
    log('env', env)
    lights = [dict(p=list(q), c=list(c), r=r, fl=fl) for q, c, r, fl in LAMPS]
    glows = [dict(p=[q[0], 1.28, q[2]], size=.55, c=[1.0, .50, .16]) for q, *_ in LAMPS]
    pivots = {}
    for h in HANG:
        pivots[h['id']] = {k: v for k, v in h.items() if k != 'id'}
        if h['r'] > .15:
            x, y, z = h['pivot']
            lights.append(dict(p=[x, round(y - h['len'], 3), z], c=[2.4, 1.05, .34], r=3.0, fl=.06))
            glows.append(dict(p=[x, round(y - h['len'], 3), z], size=.75, c=[.55, .22, .07]))
    for d in bp['dyn']:
        pivots[d['id']] = d['pivot']
    emit = [dict(kind='snow'), dict(kind='smoke', p=[0, 1.46, .85]), dict(kind='drip', p=[-7.12, 5.36, 5.5], r=1.4)] + [dict(kind='dust', p=[round(x, 2), round(y, 2), round(z, 2)]) for x, y, z in DUST]
    doc = bake.export('court', lay, res, env, B[:-1], dict(img=B + 'macro.jpg', rect=RECT), sky_doc, lights, glows, pivots, emit, [], cells=2)
    if not out:
        licences()
    log('tex', doc['tex'])
    return doc


SKYQ = 84
DUST = ((8.96, 9.2, -11.0), (-8.0, 6.3, 3.4), (-8.0, 6.3, -7.4), (0, 7.2, 17.4))         # edges of roofs from which the wind lifts snow


if __name__ == '__main__':
    arg = sys.argv[1:]
    if 'sky' in arg:
        p = sky(*((1536, .5, 40) if 'small' in arg else ()))
        d = img.display(p['rgb'], EXP)
        img.save_jpg(os.path.join(TMP, 'pano.jpg'), np.roll(d, d.shape[1] // 2, 1), 90, 0)
        log('panorama')
        if len(set(arg) - {'sky', 'small', 'pano'}) == 0:
            sys.exit()
    views = [a for a in arg if a in VIEWS or a == 'top']
    bp, M, m, O = build()
    if {'check', 'stats'} & set(arg):
        check.solids(O, bp)
        backs(O)
    if 'look' in arg:
        daylight()
        look(views or ['a'])
    if 'plain' in arg:                                                                    # no bake at all: even light, to test files and geometry
        import ff_whitebell_pack as pack
        lay = pack.layout(O, 1024)
        g = dict(o=[-14, .35, -16], d=[2, 1.3, 2], n=[15, 6, 17])
        k = 15 * 6 * 17
        res = dict(L=np.full((1024, 1024, 3), (.42, .52, .70), np.float32), ok=np.ones((1024, 1024), bool), S=np.ones((1024, 1024), np.float32), probes=np.full((k, 6, 3), .5, np.float32), psun=np.ones(k, np.float32), grid=g)
        pickle.dump(dict(res=res, luv=[p['luv'] for p in lay.parts], size=1024, mark=mark(lay), tpm=lay.tpm), open(os.path.join(TMP, 'plain.pkl'), 'wb'), 4)
        export(bp, M, O, os.path.join(TMP, 'plain.pkl'), os.path.join(TMP, 'eng'))
    if 'draft' in arg:                                                                    # quick bake for a look in the game's own renderer
        lay, res = bake_all(bp, O, 1024, 12, 3, os.path.join(TMP, 'draft.pkl'))
        export(bp, M, O, os.path.join(TMP, 'draft.pkl'), os.path.join(TMP, 'eng'))
    if 'bake' in arg:
        bake_all(bp, O, 1024, min(36, int(os.environ.get('FF_SPP', 36))), 12, os.path.join(TMP, 'bake.pkl'))
    if 'export' in arg:
        export(bp, M, O, os.path.join(TMP, 'bake.pkl'))
    if 'final' in arg:                                                                    # pictures for the record
        daylight()
        look(views or ['a', 'b', 'mid', 'west', 'pc'], 64, 1280, 720, 'final')
