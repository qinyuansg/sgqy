"""The crest: the last slabs of a causeway on a dune, a sea of sand behind it, and the gate the letters go to. Background of the lobby, style and result pages.

    python crest.py tiles               lobby_sand, lobby_stone
    python crest.py far [w]             the view beyond the crest -> lobby_far_a.jpg, and the whole circle -> sky_lobby.jpg
    python crest.py look [views...]     path-traced pictures (cache folder)
    python crest.py bake [spp]          light maps, probes, lobby.bin

One idea: a wall like a mountain range with a single gap, and the light that comes through it falls on whoever stands here.
A courier stands at the origin; cameras stay within x -0.9..2.2, y 0.6..2.4, z 0.8..5.3. x right, y up, -z away from the camera.
"""
import sys, os, math, json, time, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'shardfall_crest')
os.environ['FF_TMP'] = TMP
os.makedirs(TMP, exist_ok=True)
import bpy
from ff import rend, mat, geo, img, ph, bake
import dunes as D

mat.OUT = os.path.join(GAME, 'minigame')
B = 'sub/core/'
LICENCES = os.path.join(GAME, 'docs', 'licences', 'crest.json')
EYE = np.array([0.3, 1.0, 4.6])                                # where the views stand: the far picture is right from here
GATE = 1.5                                                     # azimuth of the gap in the wall
SUN = D.towards(GATE + 3.4, 8.0)
SUNCOL = (3.4, 2.62, 1.72)
WIND = 128.0                                                   # azimuth the wind blows to on the crest
AIR = D.Air(SUN)
FAZ, FEL, FR, FK = (-50.0, 50.0), (-16.0, 34.0), 60.0, 2.6     # the far picture: azimuths, heights, distance of its sheet, light a white pixel stands for
SHIFT = (800, 300)
MACRO = [-2.4, -3.0, 2.4, 5.8]
FOG = {'col': [0.30, 0.235, 0.16], 'sunCol': [0.6, 0.47, 0.32], 'den': 0.00001, 'h0': 0, 'hf': 0.02}
VIEWS = {'lobby': ((0.3, 1.0, 4.6), (0.05, 1.12, 0)), 'style': ((1.65, 1.5, 3.7), (1.45, 1.05, 0)), 'results': ((0.2, 1.4, 4.2), (0, 1.1, 0)), 'low': ((-0.6, 0.65, 3.0), (0.6, 0.9, -2)), 'floor': ((0.6, 2.2, 3.6), (0, 0, -1))}


# ------------------------------------------------------------------ far away

def far_view():
    """The sea of dunes with the wall in it"""
    h = D.field(448, 3) * 0.5
    g = math.radians(GATE)
    c, ax = EYE[[0, 2]] + 470 * np.array([math.sin(g), -math.cos(g)]), np.array([math.cos(g), math.sin(g)])

    def wing(side, half, off, top, gap=56, **k):
        return D.Block(tuple(c + ax * side * (gap + half + off)), (half, 46), -48, top, GATE, lean=(8, 8, 9, 9), worn=1.8, **k)
    B_ = [wing(-1, 150, 0, 130, tip=-7), wing(1, 96, 0, 124, tip=4, seed=3, door=(-84, 3.2, -34)), wing(1, 60, 150, 52, tip=30, seed=5)]
    v = D.View(EYE, AIR, h, cell=2.0, wind=75, shift=SHIFT, base=-50, blocks=B_, clear=(110, -15, 0.05))
    # the causeway goes on below the sand: its posts, seven metres high, lead to the gap
    a, b = np.array([1.0, -6.0]), c + ax * 14
    for t in (0.075, 0.12, 0.17, 0.225, 0.285, 0.35, 0.42, 0.50, 0.59, 0.69, 0.80, 0.92):
        q = a + (b - a) * t + ax * 34 * math.sin(math.pi * t) * (1 - 0.6 * t)
        y = float(v.ground(q[0], q[1])[0])
        v.blocks.append(D.Block(tuple(q), (0.6, 0.6), y, y + 7, GATE, lean=(3, 3, 3, 3), step=2))
    v.dark += [b.shade(SUN) for b in v.blocks[3:]]
    return v


def far(w=2048):
    t0, v = time.time(), far_view()
    h = int(round(w * (FEL[1] - FEL[0]) / (FAZ[1] - FAZ[0]) / 8)) * 8
    f = v.render((*FAZ, w), (FEL[1], FEL[0], h), ss=2)
    np.save(os.path.join(TMP, 'far.npy'), f.astype(np.float32))
    d = img.to_srgb(np.clip(f / FK, 0, 1).astype(np.float32))
    if w < 2000:
        return img.save_jpg(os.path.join(TMP, 'far.jpg'), img.display(f), 90)
    n = img.save_jpg(os.path.join(mat.OUT, B + 'lobby_far_a.jpg'), d + np.random.default_rng(2).normal(0, 0.0022, d.shape[:2] + (1,)), 88, 2)
    f = v.render((0, 360, 2048), (62, -14, 432), ss=1)
    k = img.save_jpg(os.path.join(mat.OUT, B + 'sky_lobby.jpg'), img.resize(img.display(f), (216, 1024)), 80, 2)
    v.smoke = 0
    v.air.disc = 0
    np.save(os.path.join(TMP, 'world.npy'), np.minimum(v.render((0, 360, 512), (89.9, -89.9, 256), ss=2), 2.2).astype(np.float32))
    print('[far] %d x %d, %.0f KB, sky %.0f KB, %.0f s' % (w, h, n / 1024, k / 1024, time.time() - t0), flush=True)


def sheet():
    """Carries the far picture; in the game an ordinary surface under an even white light."""
    m = mat.make('far', None, tint=(FK, FK, FK), rough=(0, 1.0))
    mat.REG['far']['a'] = B + 'lobby_far_a.jpg'
    nu, nv = 24, 6
    az, el = np.radians(np.linspace(*FAZ, nu + 1)), np.radians(np.linspace(*FEL, nv + 1))
    V = [(EYE[0] + math.sin(a) * FR, EYE[1] + math.tan(e) * FR, EYE[2] - math.cos(a) * FR) for e in el for a in az]
    U = [(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    F = [[k, k + 1, k + nu + 2, k + nu + 1] for j in range(nv) for i in range(nu) for k in (j * (nu + 1) + i,)]
    o = geo.mesh('far', V, F, m, uv=[U[i] for f in F for i in f], smooth=180, lms=0.012, fl=0)
    for a in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + a, False)
    nt = m.node_tree
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    e, t, uv = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeUVMap')
    t.image, t.extension, uv.uv_map = bpy.data.images.load(os.path.join(mat.OUT, B + 'lobby_far_a.jpg'), check_existing=False), 'EXTEND', 'UV'
    e.inputs[1].default_value = FK
    nt.links.new(uv.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], e.inputs[0])
    nt.links.new(e.outputs[0], out.inputs[0])
    return o


# ------------------------------------------------------------------ close by

def tiles():
    n = D.sand_tile(os.path.join(mat.OUT, B + 'lobby_sand'), 512, 2.0, (0.46, 0.35, 0.23), 7, 16, 0.009, 78, 82, WIND)
    a, nr, r, h = img.scan(ph.tex('sandstone_cracks'), 512, ao=0.6)
    a = img.recolor(a, (0.38, 0.295, 0.205), 0.45, 1.15)
    n += img.save_set(os.path.join(mat.OUT, B + 'lobby_stone'), a, img.scale_n(nr, 1.2), np.clip(r, 0.6, 1), 76, 80)
    ph.used_for('sandstone_cracks', 'lobby: stone slabs and blocks')
    ph.licence(LICENCES)
    print('[tiles] %.0f KB' % (n / 1024))


N = img.noise(512, 5, 21, 4)


def nz(x, z, s=0.03, o=0):
    from scipy.ndimage import map_coordinates
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    return map_coordinates(N, [np.atleast_1d(z * s * 512 + 90 * o) % 512, np.atleast_1d(x * s * 512 + 37 * o) % 512], order=1, mode='grid-wrap').reshape(x.shape)


def brink(x):
    """z of the crest behind the causeway: beyond it the slope falls away"""
    return -3.7 - 0.6 * np.sin(x * 0.42 + 0.5) - 0.05 * x + 0.35 * np.sin(x * 1.1)


def ground(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    d = brink(x) - z                                          # > 0: beyond the crest
    up = 0.13 * np.exp(-np.maximum(-d, 0) / 2.4)              # the back of the dune climbs towards the crest
    y = -0.16 + up * img.smooth(1.0, 3.2, np.abs(x - 0.2)) + 0.13 * up
    y = y + 0.62 * np.exp(-((x + 6.9) / 2.6) ** 2 - ((z - 0.2) / 2.6) ** 2) + 0.45 * np.exp(-((x - 7.4) / 2.8) ** 2 - ((z - 0.6) / 2.6) ** 2) - 0.012 * np.maximum(np.abs(x) - 5, 0) ** 2
    # the wind has cut a notch into the crest beside the end of the road: there one looks down on the way
    y = y - 0.42 * np.exp(-((x - 2.4) / 1.7) ** 2) * img.smooth(-1.0, -3.4, z)
    y = y + 0.05 * nz(x, z, 0.05) * img.smooth(1.4, 3, np.abs(x))
    # it lies against the kerbs and over the end of the slabs
    y = y + 0.13 * np.exp(-((x + 1.95) / 0.5) ** 2) * np.clip(0.6 + nz(z, 0 * z, 0.06, 1), 0, 1.4)
    return y - np.where(d > 0, np.minimum(d * 0.62, 5) - 0.10 * (1 - np.exp(-d * 6)), 0)


def build():
    rend.reset()
    rng = np.random.default_rng(8)
    sand = mat.make('sand', B + 'lobby_sand')
    n = 256
    x, z = np.meshgrid(MACRO[0] + (np.arange(n) + 0.5) / n * (MACRO[2] - MACRO[0]), MACRO[1] + (np.arange(n) + 0.5) / n * (MACRO[3] - MACRO[1]))
    c = 1.3 * nz(x, z, 0.07, 3) + 0.5 * nz(x, z, 0.21, 4) + 0.95 * img.smooth(0.75, 1.75, np.abs(x + 0.12)) + 1.1 * img.smooth(-0.7, -2.1, z) - 0.10
    img.save_jpg(os.path.join(mat.OUT, B + 'macro_lobby.jpg'), np.stack([0 * c, img.smooth(0.12, 0.62, c), img.smooth(-0.1, 0.5, nz(x, z, 0.05, 6))], -1), 80, 0)
    stone = mat.make('stone', B + 'lobby_stone', top=(B + 'lobby_sand', 1.0, 1.0), wet=1, macro=(B + 'macro_lobby.jpg', MACRO))
    O = []
    # the crest, denser where one looks closest
    t = np.linspace(-1, 1, 61)
    xs = 13 * (0.55 * t + 0.45 * t ** 3)
    s = np.linspace(0, 1, 47)
    zf = lambda x: brink(x)
    X = np.repeat(xs[None], 58, 0)
    Z = np.empty_like(X)
    for i, x in enumerate(xs):
        b = float(zf(x))
        Z[:47, i] = 6.0 + (b - 6.0) * (1 - (1 - s) ** 1.35)
        Z[47:, i] = b - np.array([0.06, 0.16, 0.3, 0.6, 1.0, 1.6, 2.5, 3.6, 5.0, 6.8, 9.0])
    O.append(D.terrain('ground', X[::-1], Z[::-1], ground(X, Z)[::-1], sand, 0, 2.0, lm='top', lmg='ground', fl=0))
    # what is left of the causeway: slabs in rows, the last ones broken and tilted
    S, z = [], 5.6
    while z > -2.4:
        d = rng.uniform(0.74, 1.0)
        x, row = -1.72, rng.uniform(0.7, 1.5)
        while x < 1.70:
            w = min(row, 1.72 - x) if 1.72 - x > 0.45 else 1.72 - x
            row = rng.uniform(0.9, 1.5)
            end = z - d < -1.55 + 0.55 * math.sin(x * 2.3)
            if w > 0.08 and not (end and (x + w / 2 > 0.45 or z - d < -2.35)):
                o = geo.box('slab', (-w / 2 + 0.012, -0.2, -d / 2 + 0.012), (w / 2 - 0.012, 0, d / 2 - 0.012), stone, bev=0.016, m=2.0)
                tilt = (rng.normal(0, 0.25), rng.normal(0, 0.25)) if not end else (rng.uniform(2, 5), rng.uniform(-3, 3))
                geo.xform(o, (x + w / 2, rng.normal(0, 0.004) - (0.05 if end else 0), z - d / 2), rng.normal(0, 0.3) + (4 if end else 0), 1, tilt)
                geo.freeze(o)
                k = rng.uniform(0.82, 1.15)
                geo.settint(o, (k, k * rng.uniform(0.97, 1.02), k * rng.uniform(0.94, 1.02), 0))
                S.append(o)
            x += w
        z -= d
    fl = geo.join(S, 'slabs')
    p, _ = geo.corners(fl)
    fl.data.uv_layers['UV'].data.foreach_set('uv', D.lie(p, WIND, 2.0).astype(np.float32).ravel())
    geo.tag(fl, lm='top', lmg='slabs', lms=1.6, fl=0)
    O.append(fl)
    # kerbs: long blocks, wind-worn, half buried; on the right they end where he stands
    K = []
    for side, end in ((-1, -1.3), (1, 0.9)):
        z = 5.6
        while z > end:
            l = min(rng.uniform(1.5, 2.3), z - end + 0.35)
            o = geo.box('kerb', (-0.17, -0.3, -l / 2 + 0.015), (0.17, rng.uniform(0.15, 0.21), l / 2 - 0.015), stone, bev=0.035, seg=2, m=1.6, off=tuple(rng.random(2)))
            geo.xform(o, (side * 1.93, 0, z - l / 2), rng.normal(0, 0.8), 1, (rng.normal(0, 0.6), rng.normal(0, 1.2)))
            geo.freeze(o)
            k = rng.uniform(0.85, 1.1)
            geo.settint(o, (k, k, k * 0.98, 0))
            geo.cover(o, lambda q, n: 0.75 * np.clip(n[:, 1], 0, 1) * np.clip(0.5 + nz(q[:, 0], q[:, 2], 0.09, 5), 0, 1))
            K.append(o)
            z -= l
    k = geo.join(K, 'kerbs')
    geo.tag(k, lms=1.3, fl=0)
    O.append(k)
    # the first post of the road stands beside him, taller than a man, leaning with the wind; the others go on in the far picture
    p = geo.box('post', (-0.2, -0.7, -0.2), (0.2, 2.5, 0.2), stone, bev=0.03, seg=2, m=1.6)
    geo.edit(p, lambda bm: [setattr(v, 'co', type(v.co)((v.co.x * (1 - 0.13 * max(v.co.z, 0)), v.co.y * (1 - 0.13 * max(v.co.z, 0)), v.co.z))) for v in bm.verts] and None)
    geo.xform(p, (-2.75, -0.1, -2.7), 12, 1, (-2, 4))
    geo.freeze(p)
    geo.tag(p, fl=0)
    O.append(p)
    # a few stones that came off the end
    for i, (x, z_, a, y) in enumerate(((1.25, -2.35, 0.55, 20), (0.75, -2.9, 0.34, 70), (2.35, -1.7, 0.42, -30), (-0.9, -3.3, 0.4, 45), (3.4, -3.2, 0.7, 10))):
        o = geo.box('chip', (-a / 2, -a * 0.35, -a * 0.35), (a / 2, a * 0.2, a * 0.35), stone, bev=0.02 + a * 0.03, seg=2, m=1.6)
        geo.xform(o, (x, float(ground(x, z_)) + a * 0.06, z_), y, 1, (rng.uniform(-14, 14), rng.uniform(-14, 14)))
        geo.freeze(o)
        geo.cover(o, 0.5)
        geo.tag(o, fl=0)
        O.append(o)
    O.append(sheet())
    return O


def world():
    D.use_world(np.load(os.path.join(TMP, 'world.npy')))
    rend.sun(SUN, SUNCOL, 1.2)


def person():
    """Stands in for the courier in the path-traced pictures"""
    dark = mat.make('dummy', None, tint=(0.05, 0.04, 0.035), rough=(0, 0.8))
    red = mat.make('dummyred', None, tint=(0.42, 0.045, 0.02), rough=(0, 0.7), two=1)
    o = [geo.lathe('body', [(0.26, 0.05), (0.24, 0.6), (0.2, 1.0), (0.27, 1.38), (0.12, 1.5), (0.11, 1.72), (0, 1.8)], dark, seg=18),
         geo.mesh('scarf', [(0.1, 1.5, 0.1), (0.1, 1.3, 0.1), (0.9, 1.4, 0.5), (0.9, 1.15, 0.5)], [[0, 1, 3, 2]], red)]
    return o


def look(names, w=1000, h=562, spp=24, pre='look_'):
    for n in names:
        rend.shot(os.path.join(TMP, pre + n + '.jpg'), *VIEWS[n], 44, w, h, spp, 1.0)


# ------------------------------------------------------------------ bake

GRID = {'o': [-1.8, 0.15, -1.6], 'd': [0.9, 0.7, 0.9], 'n': [5, 4, 5]}


def save_maps(res, base, qa=80, qs=80):
    """Light map and sun mask under the names of the lobby. The even light of the far picture stands in the map as 1."""
    L = res['L']
    rng = max(1.0, float(np.percentile(L[res['ok']].max(-1), 99.6)))
    a = img.save_jpg(os.path.join(mat.OUT, base, 'lm_lobby.jpg'), np.power(np.clip(L / rng, 0, 1), 1 / 2.2), qa, 2)
    b = img.save_jpg(os.path.join(mat.OUT, base, 'sun_lobby.jpg'), res['S'], qs, 0)
    print('[bake] lm_lobby.jpg %.0f KB (range %.2f), sun_lobby.jpg %.0f KB' % (a / 1024, rng, b / 1024))
    return {'img': base + '/lm_lobby.jpg', 'range': round(rng, 4)}, {'img': base + '/sun_lobby.jpg'}


def export(spp):
    O = build()
    world()
    lay = bake.Layout(O, 768, sun_mult=2)
    res = bake.light(lay, (SUN, SUNCOL), spp, 16, GRID)
    for p in lay.parts:                                       # the far picture is finished: even white light, no sun
        if p['mat'] == 'far':
            for k, v in (('L', 1.0), ('S', 0.0)):
                n = res[k].shape[0]
                (x0, y0), (x1, y1) = np.floor(p['luv'].min(0) * n).astype(int) - 2, np.ceil(p['luv'].max(0) * n).astype(int) + 2
                res[k][max(0, n - y1):n - y0, max(0, x0):x1] = v
    bake.save_maps = save_maps
    r4 = lambda v: [round(float(x), 4) for x in v]
    env = {'sunDir': r4(SUN), 'sunCol': list(SUNCOL), 'sky': [0.30, 0.232, 0.155], 'ground': [0.20, 0.147, 0.092], 'fog': FOG, 'exposure': 1.0,
           'grade': {'sat': 1.0, 'con': 1.0, 'tint': [1, 1, 1], 'vig': 0.25}, 'wind': r4(np.array([math.sin(math.radians(WIND)), -math.cos(math.radians(WIND))]) * 3.2)}
    # the wind carries sand over the crest: grains that run over the ground, and smoke where the edge is sharpest
    em = [{'kind': 'sand', 'rate': 1, 'y': -0.13}, {'kind': 'dust', 'rate': 0.7}]
    em += [{'kind': 'drift', 'r': 1.6, 'p': r4((x, float(ground(x, brink(x))) - 0.05, float(brink(x)) - 0.3)), 'rate': k} for x, k in ((-7, 1), (-4.2, 0.8), (3.6, 0.7), (6.6, 1))]
    bake.export('lobby', lay, res, env, base='sub/core', macro={'img': B + 'macro_lobby.jpg', 'rect': MACRO}, sky={'img': B + 'sky_lobby.jpg', 'el0': -14, 'el1': 62, 'yaw': 0}, emit=em, cells=1, name='lobby.bin', extra={'eye': [0.3, 1.2, 1.2]})
    size = {f: os.path.getsize(os.path.join(mat.OUT, B, f)) for f in sorted(os.listdir(os.path.join(mat.OUT, B))) if 'lobby' in f}
    for f in size:
        print('   %-22s %6.1f KB' % (f, size[f] / 1024))
    print('lobby files together %.3f MB' % (sum(size.values()) / 1048576), flush=True)


if __name__ == '__main__':
    mode, a = (sys.argv[1:] or ['look'])[0], sys.argv[2:]
    if mode == 'tiles':
        tiles()
    elif mode == 'far':
        if len(a) > 2:
            SHIFT = (float(a[1]), float(a[2]))
        far(int(a[0]) if a else 2048)
    elif mode == 'look':
        build()
        world()
        person()
        look(a or ['lobby'])
    elif mode == 'bake':
        export(int(a[0]) if a else 48)
