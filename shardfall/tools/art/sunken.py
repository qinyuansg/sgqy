"""Court "sunken": Sunken Bell. The last relay hall of the couriers: four leaning walls of rammed earth, one gateway, one slit, and the bell that fell.

    python sunken.py tiles               picture sets of the court
    python sunken.py far [w]             the desert outside -> far_a.jpg, the whole circle -> sky.jpg and the light of the sky
    python sunken.py look [views...]     path-traced pictures (cache folder)
    python sunken.py check               visible surfaces against the collision blueprint
    python sunken.py bake [spp]          light maps, probes, scene.bin

The slit in the west wall is cut along the light of one hour: then the blade that falls through it stands on the bell. Everything else serves that.
Needs `blender` as a Python module (bpy), numpy, scipy, Pillow, pyoidn, xatlas. FF_TMP = cache folder.
"""
import json, math, os, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'shardfall_sunken')
os.environ['FF_TMP'] = TMP
os.makedirs(TMP, exist_ok=True)
import bpy
from scipy.ndimage import map_coordinates
from ff import rend, mat, geo, img, ph, bake, check
import dunes as D
import levels as LV

mat.OUT = os.path.join(GAME, 'minigame')
B = 'sub/sunken/'
OUT = os.path.join(mat.OUT, B)
LEAN, FOOT, (SZ, SW), (GX, GY) = LV.LEAN, LV.FOOT, LV.SLIT, LV.GATE
LIFT, TOP, THICK = 1.875, 26.25, 9.0                           # height of one lift of rammed earth, of the walls, and how thick they are at the foot
GATEY = 8 * LIFT
SUN = D.towards(-LV.SUN[0], LV.SUN[1])
SUNCOL = (4.8, 3.95, 2.85)
AZ = SUN[2] / SUN[0]                                           # how far the light travels along z for every metre along x
WIND, SPEED = 162.0, 5.0                                       # azimuth the wind blows to: in through the gateway
AIR = D.Air(SUN, low=(0.52, 0.44, 0.335), high=(0.33, 0.283, 0.222), glow=(1.0, 0.83, 0.61), aside=0.55, den=1 / 700.0, bands=0.07, disc=0.8)
FOG = {'col': [0.30, 0.25, 0.185], 'sunCol': [0.62, 0.515, 0.375], 'den': 0.0065, 'h0': 0, 'hf': 0.015, 'max': 0.22}
FAZ, FEL, FR, FK, NEAR = (-66.0, 44.0), (-5.0, 33.0), 260.0, 2.8, 105.0       # the far picture: azimuths, heights, distance of its sheet, light a white pixel stands for; the sand up to here is a mesh
EYE = np.array([1.0, 1.62, 0.0])
MACRO = [-15.5, -17.5, 15.5, 17.5]
FALLS = [(-9.4, 2.7, 22.3), (6.4, 13.8, 22.3)]                 # thin falls of sand: x, z, height
SHAFT = (0.62, 0.515, 0.375)                                   # dust in the light, seen from the side
HEM = -0.016                                                   # height of heap() at which the mesh of a drift ends and the painted film goes on
ROOF = (22.4, 3.0)                                             # what is left of the roof: its lower side, and where it broke off
VIEWS = {'spawnA': ((0, 1.62, 13.4), 0, 7), 'spawnB': ((0, 1.62, -13.2), 180, 6), 'slit': ((6.8, 1.62, 3.4), 52, 14), 'flank': ((-11.6, 1.62, 1.8), -8, 9),
         'plat': ((-11, 2.74, 8.2), -56, -2), 'dark': ((3, 1.62, -7.5), 172, 12), 'gate': ((7.6, 1.62, 2.2), 14, 9), 'east': ((-3.4, 1.62, 5.6), -78, 8), 'bell': ((-6.2, 1.62, -7.4), -140, 4), 'top': ((13, 24, 15), 42, -48)}

N = img.noise(512, 5, 21, 4)
N2 = img.noise(512, 40, 22, 3)


def nz(x, z, s, o=0, n=N):
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    return map_coordinates(n, [np.atleast_1d(z * s * 512 + 90 * o) % 512, np.atleast_1d(x * s * 512 + 37 * o) % 512], order=1, mode='grid-wrap').reshape(x.shape)


# ------------------------------------------------------------------ pictures

def tiles():
    n = D.sand_tile(OUT + 'sand', 512, 2.0, (0.47, 0.385, 0.285), 9, 15, 0.007, 78, 82, WIND)
    # rammed earth, four metres of it and two lifts high: gravel in clay, the layers of the rammer hardly to be seen, joints that wind has rubbed
    # out here and there, a few cracks from drying, one hole in which the scaffold stood
    s = 1024
    a, nr, r, h = img.scan(ph.tex('worn_rock_natural_01'), s, ao=0.5)
    a = img.recolor(a, (0.37, 0.302, 0.226), 0.0, 0.7)
    y, x = np.mgrid[0:s, 0:s] / s                                                       # y runs downwards
    v = ((1 - y) + 0.012 * img.noise(s, (2, 5), 3, 4)) * 2
    f = v % 1
    e = np.minimum(f, 1 - f)
    worn = np.clip(0.55 + 1.1 * img.noise(s, (2, 6), 4, 3), 0, 1)
    joint = np.exp(-(e / (0.012 + 0.020 * worn)) ** 2) * (0.25 + 0.75 * worn)
    ram = np.interp(v.ravel() * 9 % 18, np.arange(19), np.r_[(q := np.random.default_rng(5).normal(0, 1, 18)), q[0]]).reshape(s, s) * np.clip(0.5 + img.noise(s, 4, 5, 3), 0, 1)
    grit = img.noise(s, 90, 6, 3)
    clod = img.noise(s, 22, 9, 4)
    big = img.noise(s, 3, 7, 4)
    pit = np.clip(img.noise(s, 48, 8, 3) - 0.30, 0, 1) * 2.2
    crack = np.exp(-(img.noise(s, (3, 6), 10, 5) / 0.012) ** 2) * np.clip(img.noise(s, 3, 11, 2) * 2.4 - 0.45, 0, 1)
    d = np.maximum(np.abs(x - 0.31) * 4 / 0.085, np.abs((1 - y) - 0.745) * 3.75 / 0.08)
    hole = np.clip((1.25 - d) * 4, 0, 1)
    H = 0.007 * ram + 0.012 * clod + 0.007 * grit - 0.040 * joint - 0.03 * pit - 0.035 * crack - 0.10 * hole
    nr = img.add_n(img.normal_from_height(img.blur(H, 0.8).astype(np.float32), s / 4.0), img.scale_n(nr, 0.9), 0.8)
    tone = 1 + 0.075 * ram + 0.12 * clod + 0.06 * grit + 0.12 * big - 0.16 * joint - 0.22 * pit - 0.35 * crack
    a = a * tone[..., None] * np.stack([1 + 0.04 * big, np.ones((s, s)), 1 - 0.06 * big], -1) * (1 - 0.86 * hole[..., None])
    n += img.save_set(OUT + 'earth', np.clip(a, 0, 1), nr, np.clip(r * 0.2 + 0.78, 0, 1), 80, 70)
    a, nr, r, h = img.scan(ph.tex('sandstone_cracks'), 512, ao=0.6)
    n += img.save_set(OUT + 'stone', img.recolor(a, (0.36, 0.302, 0.238), 0.3, 1.1), img.scale_n(nr, 1.1), np.clip(r, 0.6, 1), 76, 76)
    # bronze that wind has polished and time has browned
    s = 512
    a, nr, r, h = img.scan(ph.tex('rust_coarse_01'), s, ao=0.4)
    l = img.lum(a)
    l = (l - l.mean()) / l.std()
    run = img.noise(s, 3, 31, 5) + 0.45 * img.noise(s, 17, 32, 4)
    k = np.clip(0.36 + 0.13 * l + 0.55 * run, 0, 1)[..., None]
    a = (1 - k) * np.array([0.082, 0.067, 0.050]) + k * np.array([0.300, 0.228, 0.148])
    n += img.save_set(OUT + 'bronze', a, img.scale_n(nr, 0.45), np.clip(0.60 - 0.24 * k[..., 0] + 0.05 * l, 0.3, 0.9), 78, 78)
    a, nr, r, h = img.scan(ph.tex('rough_wood'), s, ao=0.6)
    n += img.save_set(OUT + 'timber', img.recolor(a, (0.115, 0.082, 0.056), 0.35, 1.0), nr, np.clip(r, 0.55, 1), 76, 78)
    # banner: woven, sun-bleached cinnabar, paler towards the hem
    a, nr, r, h = img.scan(ph.tex('hessian_230'), s, ao=0.5)
    k = (1 + 0.20 * img.noise(s, (4, 9), 41, 4))[..., None]
    n += img.save_set(OUT + 'cloth', img.recolor(a, (0.40, 0.050, 0.026), 0.0, 0.8) * k, img.scale_n(nr, 0.7), np.clip(r, 0.7, 1), 78, 78)
    # what is seen of falling sand (threads that repeat downwards), and of dust in a blade of light (fades from left to right, repeats downwards)
    y, x = np.mgrid[0:512, 0:128] / np.array([512, 128])[:, None, None]
    t = img.noise((512, 128), (3, 16), 51, 5) + 0.6 * img.noise((512, 128), (9, 24), 52, 3)
    m = np.clip(0.62 + 0.42 * t, 0, 1) * np.exp(-(np.abs(x - 0.5) / 0.27) ** 2)
    q = np.stack([m, m * 0 + 0.5, m * 0 + 0.9], -1)
    n += img.save_jpg(OUT + 'fall_a.jpg', np.full((16, 16, 3), img.to_srgb(np.float32((0.52, 0.405, 0.275)))), 80) + img.save_jpg(OUT + 'fall_n.jpg', q, 80, 0)
    y, x = np.mgrid[0:256, 0:512] / np.array([256, 512])[:, None, None]
    t = img.noise((256, 512), (5, 9), 61, 5)
    m = (0.33 + 0.17 * t) * (1 - 0.45 * x)
    q = np.stack([m, m * 0 + 0.5, m * 0 + 0.9], -1)
    n += img.save_jpg(OUT + 'shaft_n.jpg', np.clip(q, 0, 1), 84, 0)
    ph.used_for('worn_rock_natural_01', 'Sunken Bell court: grain of the rammed earth')
    ph.used_for('sandstone_cracks', 'Sunken Bell court: slabs, blocks and steps')
    ph.used_for('rust_coarse_01', 'Sunken Bell court: skin of the bell and the hanging plates')
    ph.used_for('rough_wood', 'Sunken Bell court: beams')
    ph.used_for('hessian_230', 'Sunken Bell court: weave of the banners')
    ph.licence(os.path.join(GAME, 'docs', 'licences', 'sunken.json'))
    print('[tiles] %.0f KB' % (n / 1024))


# ------------------------------------------------------------------ outside

def far_view():
    """The dune sea to which the gateway opens. Two more halls stand in it, so far away that they are only a shade of the dust."""
    h = D.field(448, 5) * 0.34
    at = lambda az, r: (EYE[0] + math.sin(math.radians(az)) * r, EYE[2] - math.cos(math.radians(az)) * r)
    B_ = [D.Block(at(-6, 1050), (118, 60), -30, 250, -12, lean=(9, 7, 9, 9), tip=-10, worn=2.5, step=12),
          D.Block(at(6.5, 1900), (90, 60), -30, 330, 10, lean=(8, 9, 9, 9), tip=20, worn=3, step=14, seed=3),
          D.Block(at(-33, 1500), (210, 70), -30, 150, 20, lean=(9, 9, 9, 9), tip=30, worn=3, step=12, seed=5)]
    v = D.View(EYE, AIR, h, cell=2.0, wind=100, shift=(700, 560), base=-15, blocks=B_, clear=(45, 2.6, 0.06), light=(3.6, 2.8, 1.85), sand=(0.47, 0.385, 0.285), smoke=0.7)
    a, b = np.array([-1.5, -30.0]), np.array(at(-7, 1000))
    for t in (0.10, 0.14, 0.19, 0.25, 0.32, 0.40, 0.49):                       # the posts of the road, seven metres high
        q = a + (b - a) * t + np.array([1, 0]) * 46 * math.sin(math.pi * t)
        y = float(v.ground(q[0], q[1])[0])
        v.blocks.append(D.Block(tuple(q), (0.6, 0.6), y, y + 7, 8, lean=(3, 3, 3, 3), step=2))
    v.dark += [b.shade(SUN) for b in v.blocks[3:]]
    return v


def fogged(eye, d, dist):
    """Colour and share of the fog of the game on the way from the eye in the directions d."""
    h = d[..., 1] * dist * FOG['hf']
    k = np.where(np.abs(h) > 0.002, (1 - np.exp(-h)) / np.where(np.abs(h) > 0.002, h, 1), 1)
    s = np.clip(d @ SUN, 0, 1) ** 4
    s = (s * (0.35 + 0.65 * s))[..., None]
    return np.array(FOG['col']) * (1 - s) + np.array(FOG['sunCol']) * s, np.minimum(1 - np.exp(-FOG['den'] * dist * np.clip(k, 0, 24)), FOG['max'])[..., None]


def far(w=2048):
    t0, v = time.time(), far_view()
    h = w // 4                                                 # a little coarser upwards: the phone wants powers of two
    f = v.render((*FAZ, w), (FEL[1], FEL[0], h), ss=2, near=NEAR)
    np.save(os.path.join(TMP, 'court_far.npy'), f.astype(np.float32))
    if w < 2000:
        return img.save_jpg(os.path.join(TMP, 'court_far.jpg'), img.display(f), 90)
    # the game lays its own haze over the sheet: take it out beforehand
    A, E = np.meshgrid(np.radians(np.linspace(*FAZ, w)), np.radians(np.linspace(FEL[1], FEL[0], h)))
    d = np.stack([np.sin(A) * np.cos(E), np.sin(E), -np.cos(A) * np.cos(E)], -1)
    c, k = fogged(EYE, d, FR / np.cos(E))
    q = np.clip((f - c * k) / (1 - k) / FK, 0, 1).astype(np.float32)
    n = img.save_jpg(OUT + 'far_a.jpg', img.to_srgb(q) + np.random.default_rng(2).normal(0, 0.0022, (h, w, 1)), 86, 2)
    v.air.disc = 0
    f = v.render((0, 360, 2048), (62, -14, 432), ss=1, near=NEAR)
    k = img.save_jpg(OUT + 'sky.jpg', img.resize(img.display(f), (216, 1024)), 82, 2)
    v.smoke = 0
    np.save(os.path.join(TMP, 'court_world.npy'), np.minimum(v.render((0, 360, 512), (89.9, -89.9, 256), ss=2), 2.2).astype(np.float32))
    print('[far] %d x %d, %.0f KB, sky %.0f KB, %.0f s' % (w, h, n / 1024, k / 1024, time.time() - t0), flush=True)


def far_sheet():
    m = mat.make('far', None, tint=(FK, FK, FK), rough=(0, 1.0))
    mat.REG['far']['a'] = B + 'far_a.jpg'
    nu, nv = 24, 8
    az, el = np.radians(np.linspace(*FAZ, nu + 1)), np.radians(np.linspace(*FEL, nv + 1))
    V = [(EYE[0] + math.sin(a) * FR, EYE[1] + math.tan(e) * FR, EYE[2] - math.cos(a) * FR) for e in el for a in az]
    U = [(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    F = [[k, k + 1, k + nu + 2, k + nu + 1] for j in range(nv) for i in range(nu) for k in (j * (nu + 1) + i,)]
    o = geo.mesh('far', V, F, m, uv=[U[i] for f in F for i in f], smooth=180, lms=0.004, fl=0, free=1)
    glow(o, B + 'far_a.jpg', FK)
    return o


def glow(o, picture, k):
    """In Blender only: the object shines with its picture and lights nothing."""
    for a in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + a, False)
    nt = o.data.materials[0].node_tree
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    e, t, uv = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeUVMap')
    t.image, t.extension, uv.uv_map = bpy.data.images.load(os.path.join(mat.OUT, picture), check_existing=False), 'EXTEND', 'UV'
    e.inputs[1].default_value = k
    nt.links.new(uv.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], e.inputs[0])
    nt.links.new(e.outputs[0], out.inputs[0])


# ------------------------------------------------------------------ walls

def X_(y):
    return FOOT[0] + LEAN * y


def Z_(y):
    return FOOT[1] + LEAN * y


def G_(y):
    return GX - 0.06 * y


def half_slit(y):
    return SW / 2


# a paper crane, as folded planes: (along the wall, up, how far it stands out), metres from the middle of its body
CRANE = [((0, 1.9, .50), (4.3, 6.6, .16), (1.35, 1.1, .34)), ((0, 1.9, .50), (.55, 3.6, .30), (4.3, 6.6, .16)), ((0, 1.9, .50), (-1.35, 1.2, .34), (-3.5, 7.2, .16)), ((0, 1.9, .50), (-3.5, 7.2, .16), (-.35, 3.7, .30)),
         ((-1.35, 1.2, .34), (0, 1.9, .50), (0, -.5, .30)), ((1.35, 1.1, .34), (0, -.5, .30), (0, 1.9, .50)), ((-1.35, 1.2, .34), (0, -.5, .30), (-4.9, 3.6, .16)), ((-4.9, 3.6, .16), (-6.1, 2.3, .10), (-4.3, 2.95, .20)),
         ((1.35, 1.1, .34), (5.7, 3.1, .12), (0, -.5, .30))]
CRANE_AT = (1.2, 6.2)


def crane(x, y):
    """The relief with its edges rubbed round."""
    return sum(folds(x + a, y + b) for a, b in ((0, 0), (0.22, 0.1), (-0.22, -0.1), (0.1, -0.22), (-0.1, 0.22))) / 5


def folds(x, y):
    """How far the relief on the south wall stands out at (x, y): most of it is worn away."""
    u, v, out = x - CRANE_AT[0], y - CRANE_AT[1], np.zeros(np.shape(x))
    for a, b, c in CRANE:
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        p, q = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (v - c[1])) / d, ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (v - c[1])) / d
        r = 1 - p - q
        out = np.maximum(out, np.where((p > -0.02) & (q > -0.02) & (r > -0.02), p * a[2] + q * b[2] + r * c[2], 0))
    return 1.3 * out * np.clip(1.0 + 0.9 * nz(x, y, 0.05, 11) - 0.35 * img.smooth(2.5, 6, u) * img.smooth(4.0, 6.5, v), 0.15, 1.15)


def rows(y0, y1, extra=()):
    """Heights of the mesh lines of a wall: every lift has a groove at its foot, eroded edges and a middle."""
    ys = [y0]
    k = int(math.floor(y0 / LIFT))
    while k * LIFT < y1:
        for f in (0, 0.04, 0.13) + ((0.24, 0.36, 0.48, 0.60, 0.72) if extra and extra[0] <= k * LIFT < extra[1] else (0.36, 0.62)) + (0.86, 0.96):
            ys.append(k * LIFT + f * LIFT)
        k += 1
    ys = sorted(y for y in set(ys) if y0 <= y <= y1) + [y1]
    return np.array([y for i, y in enumerate(ys) if i == 0 or y - ys[i - 1] > 0.02])


def face(name, P, n, a, b, ys, step, m, wear=1.0, fine=None, relief=None, seed=0, **tags):
    """A wall face: P(s, y) -> (x, y, z), n = where it looks to, a(y)..b(y) = its ends along s. wear = how much the wind took."""
    ym = (ys[0] + ys[-1]) / 2
    s0, s1 = a(ym), b(ym)
    t = [0.0]
    while t[-1] < 1:
        x = s0 + (s1 - s0) * t[-1]
        t.append(min(1.0, t[-1] + (step if not fine or not fine[0] <= x <= fine[1] else fine[2]) / (s1 - s0)))
    if len(t) > 2 and t[-1] - t[-2] < 0.3 * step / (s1 - s0):
        t.pop(-2)
    T, Y = np.meshgrid(np.array(t), ys)
    A, C = np.vectorize(a)(Y), np.vectorize(b)(Y)
    S = A + (C - A) * T
    k = np.floor(Y / LIFT + 1e-6)
    q = (Y / LIFT) % 1
    edge = np.minimum(q, 1 - q) < 0.03
    d = 0.05 * wear * np.where(edge, 0.55 + 0.45 * np.clip(nz(S, k * 7.3, 0.03, 1 + seed) + 0.3, 0, 1), 0)                       # into the wall
    d = d + wear * (0.05 * nz(S, k * 5.1, 0.02, 2 + seed) + 0.16 * nz(S, Y, 0.012, 3 + seed) + 0.03 * nz(S, Y, 0.12, 4 + seed))
    low = np.exp(-(Y / 1.9) ** 2)
    d = d + wear * low * (0.10 + 0.22 * np.clip(nz(S, Y * 0.4, 0.035, 5 + seed) + 0.15, 0, 1))                                     # sand grinds the foot away
    rill = np.clip(nz(S, Y * 0.06, 0.09, 6 + seed) - 0.12, 0, 1)
    d = d + wear * 0.9 * rill * img.smooth(TOP - 9, TOP, Y)
    if relief is not None:
        d = d - relief(S, Y)
    on = (T > 1e-6) & (T < 1 - 1e-6)
    d = np.where(on, d, 0)                                                                           # corners meet
    crown = np.where(Y > TOP - 1e-3, 1.3 * np.clip(0.25 + nz(S, 0 * S, 0.03, 7 + seed) + 0.8 * nz(S, 0 * S, 0.11, 8 + seed), 0, 1.5) * np.clip(np.minimum(T, 1 - T) * 14, 0, 1), 0)
    n = np.asarray(n, float)
    V = np.stack(P(S, Y - crown), -1) - n * d[..., None]
    nr, nc = S.shape
    i = np.arange(nr * nc).reshape(nr, nc)
    F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    V = V.reshape(-1, 3)
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 0]]).sum(0)
    if c @ n < 0:
        F = F[:, ::-1]
    U = np.stack([S.ravel() / 4 + 0.37 * seed, Y.ravel() / (2 * LIFT)], -1)
    o = geo.mesh(name, V, F.tolist(), m, uv=U[F.ravel()], smooth=48, lms=0.55, fl=1, free=1, **tags)

    def tint(p, _):
        s = p[:, 0] + p[:, 2] * 0.71 + seed * 13
        y = p[:, 1]
        l = np.floor(y / LIFT + 0.02)
        k = 1 + 0.13 * nz(l * 31.7, s * 0.25, 0.01, 1) + 0.20 * nz(s, y, 0.011, 2) + 0.10 * nz(s, y * 0.12, 0.07, 3) - 0.16 * rillm(s, y)
        k = k * (1 + 0.16 * np.exp(-(y / 1.6) ** 2))                                                                              # scoured clean
        if relief is not None:
            e = 0.25
            gx, gy = ((relief(p[:, 0] + e * a, y + e * b) - relief(p[:, 0] - e * a, y - e * b)) / (2 * e) for a, b in ((1, 0), (0, 1)))
            k = k * (1 + np.clip(-5.0 * gy + 3.0 * gx, -0.36, 0.42))
        w = 0.03 * nz(s, y, 0.02, 9)
        return np.stack([k * (1 + w), k, k * (1 - w), 0 * k], -1)
    geo.settint(o, tint)
    return o


def rillm(s, y):
    return np.clip(nz(s, y * 0.05, 0.05, 6) - 0.05, 0, 1) * img.smooth(TOP - 16, TOP - 2, y) * 2


def walls(m):
    O = []
    full = rows(-0.15, TOP)
    E = lambda s, y: (X_(y), y, s)
    W = lambda s, y: (-X_(y), y, s)
    Nn = lambda s, y: (s, y, -Z_(y))
    Ss = lambda s, y: (s, y, Z_(y))
    O.append(face('east', E, (-1, 0.13, 0), lambda y: -Z_(y), Z_, full, 1.05, m, seed=1))
    O.append(face('west1', W, (1, 0.13, 0), lambda y: -Z_(y), lambda y: SZ - half_slit(y), full, 0.9, m, seed=2))
    O.append(face('west2', W, (1, 0.13, 0), lambda y: SZ + half_slit(y), Z_, full, 1.05, m, seed=3))
    c = CRANE_AT[0]
    O.append(face('south', Ss, (0, 0.13, -1), lambda y: -X_(y), X_, rows(-0.15, TOP, (CRANE_AT[1] - 1.5, CRANE_AT[1] + 7.5)), 1.1, m, fine=(c - 6.4, c + 6.0, 0.32), relief=crane, seed=4))
    g = rows(-0.15, GATEY)
    O.append(face('north1', Nn, (0, 0.13, 1), lambda y: -X_(y), lambda y: -G_(y), g, 0.9, m, seed=5))
    O.append(face('north2', Nn, (0, 0.13, 1), G_, X_, g, 0.9, m, seed=6))
    O.append(face('north3', Nn, (0, 0.13, 1), lambda y: -X_(y), X_, rows(GATEY, TOP), 1.05, m, seed=7))
    # how thick they are shows where they are cut: s runs outwards, 0..1
    T = lambda y: THICK - 2 * LEAN * y
    for i, (z, sg) in enumerate(((SZ - SW / 2, 1), (SZ + SW / 2, -1))):                 # the slit: its sides lie in the light of the hour
        n = np.array([-AZ, 0, 1]) * sg
        O.append(face('slit%d' % i, lambda s, y, z=z: (-X_(y) - s * T(y), y, z - s * T(y) * AZ), n / np.linalg.norm(n), lambda y: 0, lambda y: 1, full, 0.17, m, wear=0.35, seed=8 + i, lmg='slit'))
    for i, (sg, out) in enumerate(((-1, 6.4), (1, 3.0))):                              # the gateway opens outwards
        n = np.array([-sg * THICK, 0, -out])
        O.append(face('jamb%d' % i, lambda s, y, sg=sg, out=out: (sg * (G_(y) + s * out), y, -Z_(y) - s * T(y)), n / np.linalg.norm(n), lambda y: 0, lambda y: 1, g, 0.12, m, wear=0.6, seed=10 + i))
    y = GATEY
    V = [(-G_(y), y, -Z_(y)), (G_(y), y, -Z_(y)), (G_(y) + 3.0, y, -Z_(y) - T(y)), (-G_(y) - 6.4, y, -Z_(y) - T(y))]
    O.append(geo.mesh('lintel', V, [[0, 1, 2, 3]], m, uv=[(p[0] / 4, p[2] / 4) for p in V], lms=0.4, fl=1, free=1))
    return O


# ------------------------------------------------------------------ sand

def obstacles(bp):
    """Boxes and rounds sand can lie against: (centre, half size) or (centre, radius), with how high it lies there."""
    L = []
    for s in bp['solids']:
        if s['role'] in ('dais', 'fallen', 'stele') and s.get('min') and s['min'][1] < 0.1:
            a, b = np.array(s['min']), np.array(s['max'])
            L.append(('box', (a + b)[[0, 2]] / 2, (b - a)[[0, 2]] / 2, 0.42 if s['role'] != 'stele' else 0.5))
        if s['role'] == 'bell' and s['y0'] == 0:
            L.append(('cyl', np.array([s['x'], s['z']]), s['r'], 0.62))
    return L


WD = np.array([math.sin(math.radians(WIND)), -math.cos(math.radians(WIND))])


def heap(x, z, bp):
    """Height of the sand over the floor: it lies against whatever stands in the wind, in the corners, and under the two falls."""
    h = np.full(np.shape(x), -0.05)
    wob = 1 + 0.55 * nz(x, z, 0.05, 1) + 0.2 * nz(x, z, 0.16, 2)
    for k, c, r, top in obstacles(bp):
        if k == 'box':
            q = np.stack([np.abs(x - c[0]) - r[0], np.abs(z - c[1]) - r[1]], -1)
            e = np.maximum(q, 0)
            d = np.hypot(e[..., 0], e[..., 1]) + np.minimum(q.max(-1), 0)
            n = np.where((q[..., :1] > q[..., 1:]), np.stack([np.sign(x - c[0]), 0 * x], -1), np.stack([0 * x, np.sign(z - c[1])], -1))
        else:
            d = np.hypot(x - c[0], z - c[1]) - r
            n = np.stack([x - c[0], z - c[1]], -1) / np.maximum(np.hypot(x - c[0], z - c[1]), 1e-6)[..., None]
        w = 0.30 + 0.70 * np.clip(-(n @ WD), 0, 1)
        d = np.maximum(d, 0)
        s = (top * w - 0.05) * wob * np.exp(-(d / (0.20 + 0.42 * w)) ** 1.25) + 0.055 * w * np.exp(-d / 1.1) * wob
        h = np.maximum(h, s - 0.05 * img.smooth(0.7, 2.6, d))
    # the walls: it is blown in from the north and comes to rest in the south
    dx, dz, dn = X_(0) - np.abs(x), Z_(0) - z, Z_(0) + z
    far_ = np.minimum(dx, np.minimum(dz, np.where(np.abs(x) > GX - 0.3, dn, 99)))
    base = 0.50 + 0.25 * nz(x, z, 0.03, 4) + 0.30 * img.smooth(-4, 14, z)
    h = np.maximum(h, base * np.exp(-(np.maximum(far_, 0) / 0.95) ** 1.5) * wob - 0.05 * img.smooth(1.0, 2.2, far_))
    corner = np.exp(-(dx / 1.7) ** 2 - (np.minimum(dz, np.where(np.abs(x) > GX, dn, 99)) / 1.7) ** 2)
    h = np.maximum(h, 1.15 * corner - 0.05)
    # through the gateway a tongue of it comes in
    t = np.clip(1 - (z + 17.4) / (4.6 + 2.0 * nz(x, 0 * x, 0.045, 5)), 0, 1) * img.smooth(GX + 1.0, GX - 2.5, np.abs(x + 1.0))
    h = np.maximum(h, 0.55 * t ** 1.8 - 0.05 * (1 - np.clip(t * 6, 0, 1)))
    for fx, fz, _ in FALLS:
        h = np.maximum(h, 0.26 * np.exp(-((x - fx) ** 2 + (z - fz) ** 2) / 0.75 ** 2) * wob - 0.05 * img.smooth(0.6, 1.6, np.hypot(x - fx, z - fz)))
    return h


def film(x, z, bp):
    """How much of the slabs the sand hides, 0..1: long tongues that run with the wind, and all of it close to the heaps."""
    u, v = x * WD[0] + z * WD[1], -x * WD[1] + z * WD[0]
    c = 0.40 * nz(v * 1.0, u * 0.22, 0.10, 1) * 2 + 0.45 * nz(x, z, 0.035, 2) + 0.18 * nz(x, z, 0.16, 3)
    c = c + 0.45 * img.smooth(-7.5, -15.5, z) + 0.20 * img.smooth(8, 15, z) + 0.42 * img.smooth(11.4, 14.2, np.abs(x)) + 0.05
    # beside the ways that are walked most the wind has swept it off
    c = c - 0.18 * np.exp(-((np.abs(x) - 6.6) / 1.6) ** 2) * np.exp(-(z / 7) ** 2)
    return np.clip(np.maximum(img.smooth(0.18, 0.72, c), img.smooth(-0.050, -0.012, heap(x, z, bp))), 0, 1)


def macro(bp, n=1024):
    x, z = np.meshgrid(MACRO[0] + (np.arange(n) + 0.5) / n * (MACRO[2] - MACRO[0]), MACRO[1] + (np.arange(n) + 0.5) / n * (MACRO[3] - MACRO[1]))
    g = film(x, z, bp)
    b = img.smooth(-0.1, 0.55, nz(x, z, 0.045, 6) + 0.3 * nz(x, z, 0.2, 7))
    return img.save_jpg(OUT + 'macro.jpg', np.stack([0 * g, g, b], -1), 80, 0)


def drifts(bp, m):
    """Mesh of the heaps where they stand out of the floor, finer where they are steep."""
    s = 0.25
    x, z = np.meshgrid(np.arange(-15.6, 15.61, s), np.arange(-18.2, 17.61, s))
    x, z = x + 0, z + 0
    h = heap(x, z, bp)
    ok = h > HEM
    q = ok[:-1, :-1] | ok[1:, :-1] | ok[1:, 1:] | ok[:-1, 1:]
    i = np.arange(x.size).reshape(x.shape)
    F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[q]
    use = np.unique(F)
    new = np.zeros(x.size, int)
    new[use] = np.arange(len(use))
    # the hem is drawn in to the line where the sand ends, and lies on the slabs, so that no edge shows
    P, Q = np.stack([x, z], -1), np.stack([x, z], -1)
    best = np.full(x.shape, HEM)
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)):
        g = np.full(x.shape, -9.0)
        a, b = slice(max(0, dz), x.shape[0] + min(0, dz)), slice(max(0, dx), x.shape[1] + min(0, dx))
        c, d = slice(max(0, -dz), x.shape[0] + min(0, -dz)), slice(max(0, -dx), x.shape[1] + min(0, -dx))
        g[c, d] = h[a, b]
        k = ~ok & (g > best)
        t = np.clip((HEM - h) / np.maximum(g - h, 1e-6), 0, 0.92)
        Q[k] = (P + t[..., None] * np.array([dx, dz]) * s)[k]
        best = np.where(k, g, best)
    V = np.stack([Q[..., 0], np.maximum(h, 0.007), Q[..., 1]], -1).reshape(-1, 3)[use]
    F = new[F]
    o = geo.mesh('drift', V, F.tolist(), m, uv=D.lie(V, 0, 2.0)[F.ravel()], smooth=180, lm='top', lmg='drift', lms=1.1, fl=0, free=1)
    if geo.tris(o) > 9000:
        # flat parts need fewer: planar decimation keeps the outline
        geo.decimate(o, 9000)
        p, _ = geo.corners(o)
        o.data.uv_layers['UV'].data.foreach_set('uv', D.lie(p, 0, 2.0).astype(np.float32).ravel())
        geo.shade(o, 180)
    return o


def outside(m, rock):
    """The sand from the foot of the walls to where the far picture takes over."""
    v, O = far_view(), []
    az = np.radians(np.linspace(-78, 40, 66))
    f = np.linspace(0, 1, 26) ** 1.7
    r0 = np.minimum(np.where(np.abs(np.sin(az)) > 1e-6, 15.0 / np.maximum(np.abs(np.sin(az)), 1e-6), 1e6), 17.4 / np.maximum(np.cos(az), 1e-6))
    R = r0[None] + (NEAR + 6 - r0[None]) * f[:, None]
    X, Z = R * np.sin(az)[None], -R * np.cos(az)[None]
    y = v.ground(X.ravel(), Z.ravel()).reshape(X.shape)
    k = img.smooth(0, 11, R - r0[None])
    Y = 0.30 * (1 - k) + y * k
    # the first two posts of the road
    for x, z_, a in ((-3.6, -31, 8), (2.4, -58, 14)):
        gy = float(v.ground(x, z_)[0])
        O.append(geo.box('milepost', (x - 0.6, gy - 1.5, z_ - 0.6), (x + 0.6, gy + 7, z_ + 0.6), rock, bev=0.12, m=2.4, lms=0.3, fl=0, free=1))
    return O + [D.terrain('outside', X[::-1], Z[::-1], Y[::-1], m, 0, 2.0, lm='top', lmg='outside', lms=0.10, fl=0, free=1)]


# ------------------------------------------------------------------ stone

def slabs(m, rng):
    S, z = [], -19.2
    while z < 17.2:
        d = rng.uniform(1.5, 2.5)
        x = -15.4 - rng.uniform(0, 1.5)
        while x < 15.4:
            w = rng.uniform(1.7, 3.3)
            a, b = max(x, -15.4), min(x + w, 15.4)
            if b - a > 0.25:
                o = geo.box('slab', (-(b - a) / 2 + 0.009, -0.16, -d / 2 + 0.009), ((b - a) / 2 - 0.009, 0, d / 2 - 0.009), m, bev=0.013, m=2.4, off=tuple(rng.random(2)))
                geo.xform(o, ((a + b) / 2, rng.normal(0, 0.005), z + d / 2), rng.normal(0, 0.12), 1, (rng.normal(0, 0.10), rng.normal(0, 0.10)))
                geo.freeze(o)
                k = rng.uniform(0.80, 1.16)
                geo.settint(o, (k, k * rng.uniform(0.98, 1.01), k * rng.uniform(0.95, 1.01), 0))
                S.append(o)
            x += w
        z += d
    o = geo.join(S, 'slabs')
    # nobody sees them from below
    geo.edit(o, lambda bm: __import__('bmesh').ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context='FACES'))
    return geo.tag(o, lm='top', lmg='floor', lms=1.5, fl=0)


def block(name, a, b, m, rng, bev=0.05, m_=2.4, wear=0.02, k=1.0, cover=0.55, cut=3, **tags):
    """One stone, a little uneven, sand on its back."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    o = geo.box(name, a, b, m, bev=bev, seg=2, m=m_, off=tuple(rng.random(2)))
    if wear:
        s = rng.uniform(0, 90, 3)

        def f(bm):
            import bmesh
            e = [e for e in bm.edges if e.calc_length() > 0.8]
            bmesh.ops.subdivide_edges(bm, edges=e, cuts=cut, use_grid_fill=True)
            for v in bm.verts:
                p = np.array([v.co.x, v.co.z, -v.co.y])
                q = np.array([float(nz(p[1] + s[0], p[2] + s[1], 0.11, 1)), float(nz(p[0] + s[1], p[2] + s[2], 0.11, 2)), float(nz(p[0] + s[2], p[1] + s[0], 0.11, 3))]) * wear * 1.6
                v.co.x += q[0]
                v.co.z += min(q[1], 0) * (1 if p[1] > a[1] + 0.05 else 0)
                v.co.y -= q[2]
        geo.edit(o, f)
        geo.shade(o, 40)
    t = k * rng.uniform(0.86, 1.12)
    geo.settint(o, (t, t * 0.995, t * 0.98, 0))
    s = rng.uniform(0, 50)
    geo.cover(o, lambda p, n: np.clip(n[:, 1], 0, 1) * np.clip(cover + 0.9 * nz(p[:, 0] + s, p[:, 2], 0.10, 5), 0, 1))
    return geo.tag(o, **dict(dict(lms=1.0, fl=1), **tags))


def stones(m, rng, turn):
    """The dais with its two flights of steps, blocks and the leaning slab of one half of the court; turn = -1: the other half."""
    O = []
    X = (lambda x: x) if turn > 0 else (lambda x: -x)

    def put(name, a, b, **k):
        p, q = np.array(a, float) * [turn, 1, turn], np.array(b, float) * [turn, 1, turn]
        O.append(block(name, np.minimum(p, q), np.maximum(p, q), m, rng, **k))
        return O[-1]
    # dais: two courses of long blocks under a floor of slabs that reaches out a little
    for y0, y1, off in ((-0.2, 0.42, 0), (0.42, 0.86, 1)):
        for (ax, u0, u1, w0, w1) in (('z', 4.6, 10.6, -9.5, -8.63), ('x', -15.2, -9.5, 4.63, 5.5), ('x', -15.2, -9.5, 9.7, 10.57)):
            u = u0
            while u < u1 - 0.01:
                l = min(rng.uniform(1.7, 2.6), u1 - u)
                l = u1 - u if u1 - u - l < 0.7 else l
                g = 0.008
                put('course', *(((w0, y0, u + g), (w1, y1 - g, u + l - g)) if ax == 'z' else ((u + g, y0, w0), (u + l - g, y1 - g, w1))), bev=0.03, wear=0.012, cut=1, cover=0)
                u += l
    o = put('deck', (-15.2, 0.86, 4.6), (-8.6, 1.12, 10.6), bev=0.03, wear=0.012, cut=11, cover=0)
    geo.cover(o, lambda p, n: np.clip(0.50 + 0.9 * nz(p[:, 0], p[:, 2], 0.05, 4) + 0.30 * img.smooth(11.5, 15.0, np.abs(p[:, 0])) - 0.30 * img.smooth(1.5, 0, np.minimum(np.abs(p[:, 0]) - 8.6, np.minimum(np.abs(p[:, 2]) - 4.6, 10.6 - np.abs(p[:, 2])))), 0, 1))
    for i in range(1, 6):
        y = 1.12 / 6 * i
        put('step', (-8.66, y - 0.30, 7.2), (-8.6 + 0.3 * (6 - i), y, 10.0), bev=0.022, wear=0.012, cut=2, cover=0.25)
        put('step', (-13.4, y - 0.30, 4.6 - 0.3 * (6 - i)), (-10.8, y, 4.66), bev=0.022, wear=0.012, cut=2, cover=0.25)
    for a, b in (((3.1, -0.2, 6.8), (5.7, 1.2, 8.1)), ((-5.6, -0.2, 2.4), (-4.3, 1.2, 4.8)), ((9.7, -0.2, 10.8), (11.5, 1.2, 12.6))):
        put('fallen', a, b, bev=0.07, wear=0.035)
    # the slab that leans: a piece of the roof, broken off at the top
    o = geo.box('leaning', (8.2, -0.25, 2.0), (9.1, 3.0, 5.2), m, bev=0.06, seg=2, m=2.4, off=tuple(rng.random(2)))

    def lean(bm):
        import bmesh
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.8], cuts=3, use_grid_fill=True)
        for v in bm.verts:
            y, z = v.co.z, -v.co.y
            t = np.clip(y / 3, 0, 1)
            if y > 2.0:
                v.co.z -= (y - 2.0) * (0.12 + 0.25 * float(img.smooth(2.9, 2.0, z)) + 0.10 * float(nz(z, 0, 0.13, 3)))
            v.co.x += 0.35 * t + 0.03 * float(nz(y, z, 0.12, 2))
    geo.edit(o, lean)
    geo.shade(o, 40)
    if turn < 0:
        geo.xform(o, (0, 0, 0), 180)
        geo.freeze(o)
    geo.cover(o, lambda p, n: np.clip(n[:, 1] * 1.2, 0, 1) * 0.8)
    O.append(geo.tag(o, lms=1.0, fl=1))
    return O


def bell(m, dark):
    """Four metres high and as heavy as a house: its lip lies half a metre below the floor on one side, on the other one can look into it."""
    P = LV.BELL
    a = math.radians(P['tilt'])
    u = np.array(P['to']) / math.hypot(*P['to'])
    from scipy.interpolate import PchipInterpolator
    at = PchipInterpolator(*np.array(P['shape']).T)
    # a thick lip, and two plain bands: the only thing its makers allowed themselves
    out = [(2.46, 0.0), (2.48, 0.10), (2.40, 0.24)] + [(float(at(h)), h) for h in (0.35, 0.6, 0.9, 1.3, 1.7, 2.2, 2.7, 3.2, 3.6, 3.95, 4.12, 4.27, 4.41, 4.53, 4.64, 4.74, 4.83, 4.92, 5.0, 5.07, 5.13)] + [(0.0, P['h'])]
    for h in (0.76, 3.76):
        out += [(at(h) + 0.004, h - 0.075), (at(h) + 0.045, h - 0.05), (at(h) + 0.045, h + 0.05), (at(h) + 0.004, h + 0.075)]
    out = sorted(out, key=lambda q: q[1])
    inner = [(0.0, 4.95), (0.9, 4.62), (1.36, 4.1), (1.52, 3.3), (1.66, 2.2), (1.86, 1.2), (2.10, 0.4), (2.30, 0.0), (2.46, 0.0)]
    O = [geo.lathe('bell', out, m, seg=72, m=2.0, angle=30, lms=1.4, fl=1), geo.lathe('hollow', inner, dark, seg=40, m=2.0, angle=60, lms=0.4, fl=0, free=1)]
    # the loop it hung from
    t = np.linspace(0, math.pi, 15)
    O.append(geo.tube('loop', np.stack([0.42 * np.cos(t), 5.10 + 0.66 * np.sin(t), 0 * t], -1), 0.13, m, seg=10, m=1.0, lms=1.0, fl=1))
    O.append(geo.lathe('boss', [(0.66, 5.04), (0.64, 5.18), (0.52, 5.23), (0.0, 5.24)], m, seg=32, m=1.0, lms=1.0, fl=1))
    R = np.array([[u[0] * math.cos(a), u[0] * math.sin(a), -u[1]], [-math.sin(a), math.cos(a), 0], [u[1] * math.cos(a), u[1] * math.sin(a), u[0]]])
    for o in O:
        def f(bm):
            for v in bm.verts:
                q = R @ np.array([v.co.x, v.co.z, -v.co.y])
                v.co = (P['at'][0] + q[0], -(P['at'][1] + q[2]), P['lip'] + q[1])
        geo.edit(o, f)
        geo.shade(o, 30)

        def tint(p, n):
            y = p[:, 1]
            w = np.clip(-(n[:, 0] * WD[0] + n[:, 2] * WD[1]), 0, 1)                    # the side in the wind is ground bright
            k = 0.86 + 0.25 * nz(p[:, 0] + p[:, 2], y * 0.35, 0.06, 1) + 0.55 * w * img.smooth(2.6, 0.2, y) + 0.30 * np.exp(-(y / 0.7) ** 2)
            return np.stack([k, k * 0.98, k * 0.94, 0 * k], -1)
        geo.settint(o, tint)
        geo.cover(o, lambda p, n: np.clip((n[:, 1] - 0.62) * 3 + 0.4 * nz(p[:, 0], p[:, 2], 0.10, 2), 0, 1))
    geo.settint(O[1], (0.35, 0.33, 0.30))
    return O


# ------------------------------------------------------------------ the few other things

def roof(m, rng):
    """One plain slab over the dark half, four metres thick; it broke off along a line that runs across the hall."""
    y, z = ROOF
    fx, fz, _ = FALLS[1]
    h = 0.55
    O = []
    for a, b in (((-21, y, z), (21, y + 4.2, fz - h)), ((-21, y, fz - h), (fx - h, y + 4.2, fz + h)), ((fx + h, y, fz - h), (21, y + 4.2, fz + h)), ((-21, y, fz + h), (21, y + 4.2, 24))):
        o = geo.box('roof', a, b, m, bev=0, m=4.0, lms=0.35, fl=1, free=1)
        geo.edit(o, lambda bm: __import__('bmesh').ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 6], cuts=5, use_grid_fill=True))
        geo.edit(o, lambda bm: __import__('bmesh').ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > 0.5], context='FACES'))
        O.append(o)

    def broken(bm):
        for v in bm.verts:
            if abs(-v.co.y - z) < 0.01:
                q = v.co.x
                v.co.y += 1.2 * float(nz(q, 0, 0.035, 3)) + 0.5 * float(nz(q, v.co.z, 0.11, 4))
    geo.edit(O[0], broken)
    for o in O:
        geo.settint(o, lambda p, n: np.repeat((0.92 + 0.22 * nz(p[:, 0], p[:, 2] + p[:, 1], 0.02, 5))[:, None], 3, 1))
    return O


def hangings(wood, bronze, cloth, rope, bp):
    O = []
    for d in bp['dyn']:
        x, y, z = d['pivot']
        s = 1 if x > 0 else -1
        O.append(geo.box('beam', (min(s * 10.9, s * 16.4), y + 0.09, z - 0.22), (max(s * 10.9, s * 16.4), y + 0.53, z + 0.22), wood, bev=0.03, m=1.4, grain='x', fl=1, free=1))
        k = dict(kind='dyn:' + d['id'], fl=3)
        r, c, t = d['r'], y - d['cy'], d['th'] / 2
        g = geo.lathe('plate', [(0, -t), (r * 0.80, -t), (r * 0.97, -t * 1.5), (r, -t * 0.6), (r, t * 0.6), (r * 0.97, t * 1.5), (r * 0.80, t), (0, t)], bronze, seg=40, m=1.0, angle=30, **k)
        geo.xform(g, (x, c, z), 0, 1, (0, 90))
        geo.freeze(g)
        geo.settint(g, lambda p, n: np.repeat((0.9 + 1.1 * np.exp(-(np.hypot(p[:, 1] - c, p[:, 2] - z) / 0.22) ** 2))[:, None], 3, 1) * np.array([1.0, 0.95, 0.86]))
        O.append(g)
        O.append(geo.box('bar', (x - 0.06, y - 0.42, z - 0.55), (x + 0.06, y - 0.30, z + 0.55), wood, bev=0.02, m=0.8, grain='z', **k))
        O.append(geo.tube('sling', [(x, y - 0.32, z - 0.30), (x, y + 0.10, z), (x, y - 0.32, z + 0.30)], 0.022, rope, seg=5, m=0.5, **k))
        for q in (-1, 1):
            O.append(geo.tube('rope', [(x, y - 0.36, z + q * 0.47), (x, c + r * 0.80, z + q * 0.44)], 0.02, rope, seg=5, m=0.5, **k))
    # two banners before the east wall, where the low sun finds them
    for z, w, l, sd in ((-6.3, 1.55, 13.0, 1), (-3.2, 1.55, 12.2, 2)):
        y, x = 16.6, 15.25
        O.append(geo.tube('pole', [(X_(y) + 0.3, y + 0.05, z - 0.62), (x - 0.12, y + 0.05, z - 0.62)], 0.05, wood, seg=6, m=1.0, fl=1, free=1))
        O.append(geo.tube('pole', [(X_(y) + 0.3, y + 0.05, z + 0.62), (x - 0.12, y + 0.05, z + 0.62)], 0.05, wood, seg=6, m=1.0, fl=1, free=1))
        O.append(geo.tube('pole', [(x, y, z - w / 2 - 0.12), (x, y, z + w / 2 + 0.12)], 0.045, wood, seg=6, m=1.0, fl=1, free=1))

        def f(u, v, z=z, w=w, l=l, sd=sd):
            q = (1 - v)
            hem = 0.22 * nz(u * 9 + sd * 7, 0 * u, 0.13, sd) * q ** 8
            return x + 0.10 * np.sin(u * 7.5 + sd + 1.2 * q) * q ** 0.5 + 0.30 * nz(u * 1.2, v * 2.2 + sd * 3, 0.16, sd) * q, y - l * q + hem, z + (u - 0.5) * w * (1 - 0.06 * np.sin(q * 5 + sd) * q)
        c = geo.grid('banner', f, 8, 30, cloth, m=1.0, lms=0.9, fl=1, free=1)
        geo.wind(c, lambda p, n, y=y, l=l: np.clip((y - p[:, 1]) / l, 0, 1) ** 1.6)
        geo.settint(c, lambda p, n, y=y, l=l: np.stack([1 - 0.05 * (y - p[:, 1]) / l, 1 + 0.7 * ((y - p[:, 1]) / l) ** 3, 1 + 0.7 * ((y - p[:, 1]) / l) ** 3], -1))
        O.append(c)
    return O


def door(stone, dark, rng):
    """The only thing here made to the measure of a man."""
    x, z = 9.2, Z_(1.2)
    O = [block('post', (x - 0.95, -0.2, z - 0.32), (x - 0.62, 2.25, z + 0.8), stone, rng, bev=0.03, wear=0.015, free=1), block('post', (x + 0.62, -0.2, z - 0.32), (x + 0.95, 2.25, z + 0.8), stone, rng, bev=0.03, wear=0.015, free=1),
         block('head', (x - 1.25, 2.25, z - 0.36), (x + 1.25, 2.72, z + 0.8), stone, rng, bev=0.04, wear=0.02, free=1)]
    O.append(geo.mesh('dark', [(x - 0.63, -0.1, z - 0.06), (x + 0.63, -0.1, z - 0.06), (x + 0.63, 2.3, z - 0.02), (x - 0.63, 2.3, z - 0.02)], [[3, 2, 1, 0]], dark, uv=[(0, 0), (1, 0), (1, 1), (0, 1)], lms=0.3, fl=0, free=1))
    return O


def air(m_fall, m_shaft):
    """Sand that falls from the roof, and the light that stands in the hall. Both are sheets that move by themselves."""
    O = []
    for i, (x, z, y) in enumerate(FALLS):
        for k in range(2):
            a = math.radians(35 + 90 * k + 20 * i)
            c, s = math.cos(a), math.sin(a)
            V, U, F = [], [], []
            for j, t in enumerate(np.linspace(0, 1, 7)):
                w = 0.10 + 0.17 * t
                h = y + (0.12 - y) * t
                for q in (-1, 1):
                    V.append((x + q * w * c, h, z + q * w * s))
                    U.append((0.5 + 0.5 * q, -t * y / 5.5))
            for j in range(6):
                F.append([2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1])
            O.append(geo.mesh('fall', V, F, m_fall, uv=[U[n] for f in F for n in f], lms=0.12, fl=0, free=1))
    # the blade: from the slit over the bell to the opposite wall; its upper edge comes down with the light
    d = np.array([-SUN[0], -SUN[1], -SUN[2]])
    dn = d[1] / d[0]                                            # metres it sinks for every metre towards +x
    side = np.array([AZ, 0, -1]) / math.hypot(AZ, 1)
    for off in (-0.42, 0.42):
        V, U, F = [], [], []
        x0, x1 = -X_(8) + 0.2, X_(6) - 0.2
        xs = np.concatenate([np.linspace(x0, -0.7, 7), np.linspace(1.0, x1, 7)])
        for j, x in enumerate(xs):
            t = (x - x0) / (x1 - x0)
            z = SZ + (x + FOOT[0]) * AZ
            top = TOP - 1.2 + (x + X_(TOP)) * dn
            bot = 0.0 if x < 0 else max(0.0, 4.2 + (x - 1.0) * dn)            # behind the bell stands its shadow
            for y in (bot, top):
                V.append((x + side[0] * off, y, z + side[2] * off))
                U.append((t, y / 9.0 + off))
        for j in range(13):
            F.append([2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1])
        O.append(geo.mesh('shaft', V, F, m_shaft, uv=[U[n] for f in F for n in f], lms=0.02, fl=0, free=1))
    for m, k, c in ((m_fall, 0.30, (0.30, 0.245, 0.18)), (m_shaft, 0.14, SHAFT)):              # in Blender: an even veil
        nt = m.node_tree
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        mx, tr, e = nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeEmission')
        mx.inputs[0].default_value = k
        e.inputs[0].default_value = (*c, 1)
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(e.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs[0])
    for o in O:
        for a in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
            setattr(o, 'visible_' + a, False)
    return O


# ------------------------------------------------------------------ everything

def build():
    rend.reset()
    bp = bake.blueprint('sunken')
    print('[macro] %.0f KB' % (macro(bp) / 1024))
    sand = mat.make('sand', B + 'sand')
    top = (B + 'sand', 1.0, 1.0)
    mac = (B + 'macro.jpg', MACRO)
    slab = mat.make('slab', B + 'stone', top=top, wet=0.01, macro=mac)
    rock = mat.make('rock', B + 'stone', top=top, tint=(1.22, 1.20, 1.18))
    earth = mat.make('wall', B + 'earth')
    bron = mat.make('bronze', B + 'bronze', top=top, metal=0.4)
    plate = mat.make('plate', B + 'bronze', metal=0.6, tint=(1.15, 0.98, 0.72), rough=(0.5, 0.36))
    dark = mat.make('hollow', B + 'bronze', tint=(0.5, 0.5, 0.5))
    wood = mat.make('timber', B + 'timber')
    rope = mat.make('rope', B + 'timber', tint=(2.2, 2.1, 1.9))
    cloth = mat.make('cloth', B + 'cloth', sh='cloth', two=1, trans=0.35, wind=0.10)
    fall = mat.make('fall', B + 'fall', sh='leaf', cut=0.58, trans=0.5, rough=(0, 1.0), em=(0.20, 0.165, 0.12))
    mat.REG['fall']['flow'] = 1.35
    shaft = mat.make('shaft', None, tint=(0, 0, 0), sh='leaf', cut=0.5, trans=0.5, rough=(0, 1.0), em=SHAFT)
    mat.REG['shaft'].update(n=B + 'shaft_n.jpg', flow=0.012)
    void = mat.make('void', None, tint=(0.018, 0.014, 0.011), rough=(0, 1))
    rng = np.random.default_rng(5)
    O = walls(earth)
    O.append(slabs(slab, rng))
    O.append(geo.mesh('bed', [(-15.6, -0.028, -19.3), (-15.6, -0.028, 17.4), (15.6, -0.028, 17.4), (15.6, -0.028, -19.3)], [[0, 1, 2, 3]], sand, uv=[(-7.8, 9.65), (-7.8, -8.7), (7.8, -8.7), (7.8, 9.65)], lm='top', lmg='bed', lms=0.5, fl=0, free=1))
    O += stones(rock, rng, 1) + stones(rock, rng, -1)
    O += bell(bron, dark)
    O.append(drifts(bp, sand))
    O += outside(sand, rock)
    O += roof(earth, rng) + hangings(wood, plate, cloth, rope, bp) + door(rock, void, rng)
    O.append(far_sheet())
    O += air(fall, shaft)
    print('[build] ' + ', '.join('%s %d' % (n, k) for n, k in tally(O)) + ', all %d' % sum(geo.tris(o) for o in O), flush=True)
    return O, bp


def tally(O):
    T = {}
    for o in O:
        n = o.name.split('.')[0].rstrip('0123456789')
        T[n] = T.get(n, 0) + geo.tris(o)
    return sorted(T.items(), key=lambda t: -t[1])


def world():
    D.use_world(np.load(os.path.join(TMP, 'court_world.npy')))
    rend.sun(SUN, SUNCOL, 0.9)


def look(names, w=960, h=540, spp=20, fov=60, pre='court_'):
    for n in names:
        p, az, el = VIEWS[n]
        a, e = math.radians(az), math.radians(el)
        rend.shot(os.path.join(TMP, pre + n + '.jpg'), p, (p[0] - math.sin(a) * math.cos(e), p[1] + math.sin(e), p[2] - math.cos(a) * math.cos(e)), fov, w, h, spp, 1.0)


# ------------------------------------------------------------------ bake

def paint(A, part, v):
    """Fill the charts of a part, and a seam around them, with one value. Charts of all parts lie mixed: never the box around them."""
    from PIL import Image, ImageDraw
    n = A.shape[0]
    im = Image.new('1', (n, n))
    d = ImageDraw.Draw(im)
    q = part['luv'].reshape(-1, 3, 2) * n
    for t in np.stack([q[..., 0] - 0.5, n - 0.5 - q[..., 1]], -1):
        d.polygon([tuple(c) for c in t], fill=1, outline=1)
    m = np.asarray(im)
    m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    A[m] = v


def buried(lay, res, bp):
    """The foot of a stone goes down into the sand and is black there. Filtering would draw that up into the light: such texels take the light
    of the nearest one above the sand."""
    from scipy.ndimage import distance_transform_edt
    n = res['L'].shape[0]
    below, open_ = np.zeros((n, n), bool), np.zeros((n, n), bool)
    for p in lay.parts:
        if p['mat'] not in ('rock', 'bronze', 'wall') or p['lm'] == 'point' or p['luv'] is None:
            continue
        T, P = p['luv'].reshape(-1, 3, 2) * n - 0.5, p['pos'].reshape(-1, 3, 3)
        for t, q in zip(T, P):
            (x0, y0), (x1, y1) = np.floor(t.min(0)).astype(int), np.ceil(t.max(0)).astype(int) + 1
            d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
            if abs(d) < 1e-9:
                continue
            X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1, n)), np.arange(max(y0, 0), min(y1, n)))
            b = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (Y - t[0, 1])) / d
            c = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (X - t[0, 0]) * (t[1, 1] - t[0, 1])) / d
            k = (b > -0.02) & (c > -0.02) & (b + c < 1.02)
            w = q[0] + b[k][:, None] * (q[1] - q[0]) + c[k][:, None] * (q[2] - q[0])
            u = w[:, 1] < np.maximum(heap(w[:, 0], w[:, 2], bp), 0) + 0.03
            i, j = n - 1 - Y[k], X[k]
            below[i[u], j[u]] = True
            open_[i[~u], j[~u]] = True
    d, at = distance_transform_edt(~(open_ & ~below), return_indices=True)
    k = below & (d < 24)
    res['L'][k] = res['L'][tuple(a[k] for a in at)]
    print('   buried: %.1f %% of the picture' % (100 * k.mean()))


def under_sand(lay, res, bp):
    """What lies below a heap, a block or behind the foot of a wall is baked black (or, outside, in full sun), and where the cover ends that
    would show as a line: such spots take the light of the nearest open one. Joints keep a third of their darkness; the sand in them takes the
    light of the slabs."""
    from scipy.ndimage import distance_transform_edt, grey_closing, median_filter

    def chart(g, n):
        P = [p for p in lay.parts if p['g'] == g]
        q, u = np.concatenate([p['pos'][:, [0, 2]] for p in P]), np.concatenate([p['luv'] for p in P])
        M = np.linalg.lstsq(np.c_[q, np.ones(len(q))], u * n, rcond=None)[0]              # (x, z, 1) -> texels, counted from below
        (x0, y0), (x1, y1) = np.floor(u.min(0) * n).astype(int) - 2, np.ceil(u.max(0) * n).astype(int) + 2
        X, Y = np.meshgrid(np.arange(max(0, x0), min(n, x1)), np.arange(max(0, y0), min(n, y1)))
        w = (np.stack([X, Y], -1) + 0.5 - M[2]) @ np.linalg.inv(M[:2])
        return n - 1 - Y, X, w, M

    def hidden(x, z, sand):
        u = (np.abs(x) > FOOT[0] - 0.06) | (z > FOOT[1] - 0.06) | ((z < 0.06 - FOOT[1]) & (np.abs(x) > GX - 0.06))
        if sand:
            u |= heap(x, z, bp) > HEM - 0.012
        for t, c, r, _ in obstacles(bp):
            u |= (np.maximum(np.abs(x - c[0]) - r[0], np.abs(z - c[1]) - r[1]) if t == 'box' else np.hypot(x - c[0], z - c[1]) - r) < 0.05
        return u
    fill = lambda c, u: c[tuple(distance_transform_edt(u, return_distances=False, return_indices=True))]
    L, S = res['L'], res['S']
    n, m = L.shape[0], S.shape[0]
    for g in ('floor', 'drift'):
        i, j, w, M = chart(g, n)
        u = hidden(w[..., 0], w[..., 1], g == 'floor')
        c = fill(L[i, j], u)
        y = c.mean(-1)
        dark = y < 0.62 * median_filter(y, 31)                 # wedges where a tilted slab dips into the sand
        u |= dark
        c = fill(L[i, j], u)
        if g == 'floor':
            y = c.mean(-1)
            c = c * (1 + 0.67 * (grey_closing(y, 5) / np.maximum(y, 1e-4) - 1))[..., None]
        L[i, j] = c
        i2, j2, w2, _ = chart(g, m)
        q = np.c_[w2.reshape(-1, 2), np.ones(w2[..., 0].size)] @ M
        a, b = np.floor(q[:, 1]).astype(int) - (n - 1 - i[0, 0]), np.floor(q[:, 0]).astype(int) - j[0, 0]
        d = dark[np.clip(a, 0, dark.shape[0] - 1), np.clip(b, 0, dark.shape[1] - 1)].reshape(w2.shape[:2])
        S[i2, j2] = fill(S[i2, j2], d | hidden(w2[..., 0], w2[..., 1], g == 'floor'))
        print('   light of the %s: %.0f %% filled in' % (g, 100 * u.mean()))
    for A in (L, S):
        k = A.shape[0]
        M = chart('floor', k)[3]
        i, j, w, _ = chart('bed', k)
        t = np.c_[w.reshape(-1, 2), np.ones(w[..., 0].size)] @ M
        c = A[np.clip(k - 1 - np.floor(t[:, 1]).astype(int), 0, k - 1), np.clip(np.floor(t[:, 0]).astype(int), 0, k - 1)].reshape(A[i, j].shape)
        A[i, j] = c * (0.78 + 0.22 * film(w[..., 0], w[..., 1], bp))[..., None] if A is L else c


def mend(lay, res, bp):
    """What the renderer cannot know of the baked light"""
    for p in lay.parts:
        if p['mat'] in ('far', 'shaft'):                       # finished pictures: even white light, no sun
            paint(res['L'], p, 1.0)
            paint(res['S'], p, 0.0)
        if p['g'] == 'slit':                                   # the sun only grazes these: every grain would glitter
            paint(res['S'], p, 0.0)
    buried(lay, res, bp)
    under_sand(lay, res, bp)


def export(spp, size=1024, sun_mult=2):
    O, bp = build()
    world()
    lay = bake.Layout(O, size, sun_mult=sun_mult)
    solid = [s for s in bp['solids'] if s['role'] not in ('drift', 'wall', 'bell')]
    for o in O:                                                # sheets of air and the far picture stand in nobody's light
        if o.name.split('.')[0] in ('fall', 'shaft', 'far'):
            o.hide_render = True
    res = bake.light(lay, (SUN, SUNCOL), spp, 16, dict(o=[-13.5, 0.35, -15.5], d=[2.25, 1.55, 2.385], n=[13, 5, 14]), solid)
    mend(lay, res, bp)
    r4 = lambda v: [round(float(x), 4) for x in v]
    env = {'sunDir': r4(SUN), 'sunCol': list(SUNCOL), 'sky': [0.36, 0.29, 0.205], 'ground': [0.17, 0.132, 0.09], 'fog': FOG, 'exposure': 1.0,
           'grade': {'sat': 1.0, 'con': 1.0, 'tint': [1, 1, 1], 'vig': 0.22}, 'wind': r4(WD * SPEED)}
    em = [{'kind': 'sand', 'rate': 1, 'y': 0.0}, {'kind': 'dust', 'rate': 0.8}] + [{'kind': 'sandfall', 'p': [x, 0.15, z], 'r': 0.3, 'rate': 1} for x, z, _ in FALLS]
    em += [{'kind': 'drift', 'p': [x, 0.35, -16.6], 'r': 2.4, 'rate': 1} for x in (-5, 0.5, 5)]
    piv = {d['id']: {k: d[k] for k in ('pivot', 'kind', 'mass', 'r')} for d in bp['dyn']}
    for d in bp['dyn']:
        piv[d['id']]['len'] = d['cy']
    bake.export('sunken', lay, res, env, macro={'img': B + 'macro.jpg', 'rect': MACRO}, sky={'img': B + 'sky.jpg', 'el0': -14, 'el1': 62, 'yaw': 0}, pivots=piv, emit=em, cells=1, extra={'eye': [4.0, 2.2, -5.0]})
    size = {f: os.path.getsize(OUT + f) for f in sorted(os.listdir(OUT))}
    mine = {f: n for f, n in size.items() if not f.endswith(('.mp3', '.js')) and f != 'tail.bin'}
    print('   ' + ', '.join('%s %d' % (f, n // 1024) for f, n in sorted(mine.items(), key=lambda t: -t[1])))
    print('court files without sound %.2f MB' % (sum(mine.values()) / 1048576), flush=True)


if __name__ == '__main__':
    mode, a = (sys.argv[1:] or ['look'])[0], sys.argv[2:]
    if mode == 'tiles':
        tiles()
    elif mode == 'far':
        far(int(a[0]) if a else 2048)
    elif mode == 'look':
        O, bp = build()
        world()
        look(a or ['spawnA', 'slit'])
    elif mode == 'check':
        O, bp = build()
        check.solids(O, bp)
    elif mode == 'bake':
        export(int(a[0]) if a else 64)
