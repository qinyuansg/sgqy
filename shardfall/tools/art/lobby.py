"""The couriers' armoury: an open pavilion terrace at blue hour after rain. Background of the lobby, style and result pages.

    python lobby.py tex                 tile sets and painted atlases -> minigame/sub/core/lobby_*.jpg
    python lobby.py sky [draft]         the mountain panorama -> sky_lobby.jpg (and a cached light picture)
    python lobby.py look [views...]     quick path-traced pictures (cache folder)
    python lobby.py draft | final [spp] light maps, probes, lobby.bin
    python lobby.py dry                 export again with the light of the last bake (or even light if something has moved)
    python lobby.py pictures [views...] path-traced pictures of the finished scene

A courier stands at the origin and faces the camera at about (1.0, 1.6, 4.6). x right, y up, -z away from the camera.
"""
import sys, os, math, json, time, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from ff import rend, mat, geo, img, ph, bake, cards, sfa
import ff_lobby_tex as T
import ff_lobby_paint as P
import ff_lobby_sky as K

GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
mat.OUT = os.path.join(GAME, 'minigame')
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'shardfall_lobby')                  # caches and look pictures
os.environ['FF_TMP'] = TMP
CACHE = os.path.join(TMP, 'cache')
os.makedirs(CACHE, exist_ok=True)
B = 'sub/core/lobby_'
MACRO = ('sub/core/macro_lobby.jpg', [-7.2, -6.6, 7.0, 4.05])
EXPOSURE = 1.0
VIEWS = {'lobby': ((1.0, 1.6, 4.6), (0.3, 1.05, 0)), 'style': ((1.15, 1.6, 3.7), (0.95, 1.0, 0)), 'results': ((0.2, 1.6, 4.2), (0, 1.1, 0)),
         'sway': ((1.2, 1.65, 4.6), (0.3, 1.05, 0)), 'left': ((0.6, 1.5, 2.2), (-2.9, 1.25, -2.4)), 'rack': ((1.2, 1.5, 0.6), (2.0, 0.9, -2.7)),
         'eave': ((0.4, 1.5, 1.6), (-2.6, 2.6, -3.4)), 'person': ((0.5, 1.5, 2.0), (0, 1.25, 0)), 'deck': ((0.4, 0.9, 1.6), (-0.3, 0.0, -2.0)), 'gate': ((1.6, 1.5, 1.2), (4.6, 1.75, -3.6)), 'screen': ((-1.3, 1.35, 0.6), (-2.7, 0.85, -2.4))}

# ---------------------------------------------------------------- light

LAN = [(-2.42, 2.24, z) for z in (2.30, 0.85, -0.60, -2.05, -3.50, -4.90)]            # hanging lanterns
RAIL = [(-7.2, -6.2), (3.2, -6.2), (5.2, -5.2), (6.25, -3.2), (6.35, 4.0)]            # edge of the terrace
POSTL = [(0.42, 0.706, -6.16), (3.2, 0.706, -6.13), (5.16, 0.706, -5.14), (6.19, 0.706, -3.18)]  # lamps on the rail
KEY = (-2.15, 2.10, 2.25)                                                             # lit doorway of the hall, beside the camera and never in view
SUN = ((0.42, 0.64, -0.64), (0.215, 0.290, 0.430))                                     # last skylight from behind, soft and cold
C_LAN, C_RAIL, C_KEY = (1.16, 0.47, 0.135), (1.25, 0.51, 0.145), (8.4, 4.2, 1.52)


def lights():
    for x, y, z in LAN:
        rend.lamp((x, y, z), C_LAN, 0.12)
        rend.lamp((x, y + 0.42, z), [c * 0.24 for c in C_LAN], 0.10)                   # what leaves through the vent in its roof: lights rafters and brackets
    for z in (0.35, -2.85):                                                            # two more inside the gallery, out of sight behind the beam: paper doors, boards and rafters
        rend.lamp((-4.60, 2.30, z), [c * 0.36 for c in C_LAN], 0.14)
    for p in POSTL:
        rend.lamp(p, C_RAIL, 0.10)
    rend.lamp(KEY, C_KEY, 0.32)
    rend.sun(SUN[0], SUN[1], 14)


# ---------------------------------------------------------------- floor mask: standing water, dirt

def rail_x(z):
    """Right end of the terrace at depth z"""
    p = np.array(RAIL[1:])
    return float(np.interp(z, p[:, 1], p[:, 0]))


def board_plan():
    """The boards of the deck, of random length: (x0, x1, z of the middle, width, how much its edges have lifted; negative = crowned)"""
    r = np.random.default_rng(5)
    z, out = 3.35, []
    while z > -6.30:
        w = r.uniform(0.190, 0.235)
        xe, x = rail_x(z - w / 2) + 0.05, -7.15 - r.uniform(0, 2.4)
        while x < xe:
            L = r.choice([2.25, 3.0, 3.0, 3.75, 4.5])
            a, b = max(x, -7.15), min(x + L, xe)
            x += L
            if b - a < 0.25:
                b = max(b, a + 0.02)
            out.append((a, b, z - w / 2, w, r.uniform(0.010, 0.078) * r.choice([1, 1, 1, -0.6])))
        z -= w
    return out


def macro_picture():
    """Red: water, blue: brown stain. Rain stands board by board in the hollow of the cupped planks; where the deck sags, almost every board holds some"""
    x0, z0, x1, z1 = MACRO[1]
    H, W = 480, 640
    X, Z = np.meshgrid(x0 + (np.arange(W) + 0.5) / W * (x1 - x0), z0 + (np.arange(H) + 0.5) / H * (z1 - z0))
    n = 512

    def N(cx, cz, seed, o=4):
        a = img.noise(n, (max(1, int(cz)), max(1, int(cx))), seed, o)
        return img.resize(a, (H, W))
    brd, big, rag, bay = N(9, 40, 62, 3), N(4, 5, 63, 3), N(34, 60, 66, 4), N(20, 24, 67, 3)

    def chance(x, z):
        """Share of the wood under water"""
        q = 0.13 + 0.80 * math.exp(-((x - 0.35) / 1.7) ** 2 - ((z - 0.95) / 0.95) ** 2) + 0.55 * math.exp(-((x + 0.42) / 0.7) ** 2 - ((z - 1.6) / 1.4) ** 2) \
            + 0.30 * math.exp(-((x + 1.5) / 0.9) ** 2 - ((z + 0.7) / 0.9) ** 2) + 0.30 * math.exp(-((x - 2.2) / 1.2) ** 2 - ((z + 1.3) / 0.6) ** 2)
        return q - 0.45 * math.exp(-(x * x + (z + 0.15) ** 2) / 0.12)                  # no puddle under the boots
    r = np.random.default_rng(12)
    v = np.zeros((H, W), np.float32)
    for a, b, zc, w, cup in board_plan():
        x = max(a, -2.6) + r.uniform(0.05, 0.4)
        while x < b - 0.12:
            k = chance(x, zc)
            l = min(r.uniform(0.14, 0.60) + 0.75 * max(k, 0) * r.random(), (b - x) / 2)
            if r.random() < k * (1.25 if cup > 0.02 else 0.55):
                hw = w * r.uniform(0.36, 0.60)
                j0, j1 = [int((q - z0) / (z1 - z0) * H) for q in (zc - 0.14, zc + 0.14)]
                i0, i1 = [int((q - x0) / (x1 - x0) * W) for q in (x - 0.1, x + 2 * l + 0.1)]
                s = np.s_[max(j0, 0):j1 + 1, max(i0, 0):i1 + 1]
                u, t = (X[s] - x - l) / l, (Z[s] - zc - r.normal(0, 0.012)) / (hw * (1 + 0.9 * bay[s]))
                v[s] = np.maximum(v[s], np.clip(1.15 - np.abs(u) ** 2.4 - t * t + 0.55 * rag[s] + 0.5 * bay[s], 0, 1))
            x += 2 * l + r.uniform(0.04, 0.5) * (1.2 - min(max(k, 0), 0.9))
    v = np.maximum(v, img.smooth(0.0, 0.5, brd + 0.6 * rag) * np.exp(-((X + 1.95 + 0.05 * bay) / 0.10) ** 2))          # the drip line of the eave
    p = img.blur(v.astype(np.float32), 0.8) ** 0.8                                     # shallow towards the rim: there the grain of the wood sticks out of the water
    damp = 0.42 + 0.06 * big + 0.05 * brd
    R = np.maximum(damp, 0.40 + 0.50 * p)
    film = img.smooth(-0.9, 0.3, X + 0.5 * big) * img.smooth(-5.6, -4.6, Z) * img.smooth(0.3, -0.9, Z + 0.5 * big)         # towards the railing a film of water runs in the grain: with
    R = np.maximum(R, damp + (0.16 + 0.10 * brd + 0.10 * rag) * film)                                                      # the wear of the boards it draws the rail lamps out into streaks
    hall = img.smooth(-2.25, -3.05, X + 0.18 * N(5, 14, 65))                            # dry under the roof
    R = R * (1 - hall) + hall * (0.10 + 0.10 * img.smooth(0.1, 0.5, big))
    D = np.clip(0.10 * img.smooth(0.0, 0.6, brd) + 0.22 * np.exp(-np.abs(Z + 6.05) / 0.10), 0, 0.3)
    D = np.maximum(D, 0.85 * p * (1 - hall))                                           # standing water is brown with tannin: darker wood, clearer mirror
    k = img.save_jpg(os.path.join(mat.OUT, MACRO[0]), np.stack([R, np.zeros_like(R), D], -1), 74, 0)
    print('[tex] macro_lobby %.0f KB, %.0f %% of the open deck under water' % (k / 1024, 100 * p[(X > -2) & (X < 5) & (Z > -5) & (Z < 3)].mean()))


# ---------------------------------------------------------------- materials

REG = {}


def textures(force=False):
    f = os.path.join(CACHE, 'atlas.json')
    if force or not os.path.exists(f) or not os.path.exists(os.path.join(mat.OUT, B + 'cut_a.jpg')):
        T.tiles()
        r = P.art_atlas(os.path.join(mat.OUT, B + 'art'))
        r.update(P.cut_atlas(os.path.join(mat.OUT, B + 'cut')))
        json.dump(r, open(f, 'w'))
        ph.licence(os.path.join(GAME, 'docs', 'licences', 'lobby.json'))
    REG.update({k: tuple(v) for k, v in json.load(open(f)).items()})
    macro_picture()


def _node(nt, kind, **k):
    n = nt.nodes.new(kind)
    for a, b in k.items():
        setattr(n, a, b)
    return n


def wet_floor(m):
    """Give the preview material of the deck the same water rules as the game's floor shader (damp film, standing pools in the low grain)."""
    nt = m.node_tree
    L = nt.links.new
    bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    col, rgh = bs.inputs['Base Color'].links[0].from_socket, bs.inputs['Roughness'].links[0].from_socket
    nm = bs.inputs['Normal'].links[0].from_node

    def M(op, a, b=None, c=None, clamp=False):
        n = _node(nt, 'ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def step(a, b, x):
        n = _node(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        n.inputs[1].default_value, n.inputs[2].default_value = a, b
        L(x, n.inputs[0])
        return n.outputs[0]

    def mixf(f, a, b):
        return M('ADD', M('MULTIPLY', a, M('SUBTRACT', 1.0, f)), M('MULTIPLY', b, f))
    # height of the grain: stored picture against its own blur (the game reads mip level 4)
    a = img.load(os.path.join(mat.OUT, B + 'deck_a.jpg'), color=False)[..., 1]
    lo = np.repeat(np.repeat(a.reshape(a.shape[0] // 16, 16, a.shape[1] // 16, 16).mean((1, 3)), 16, 0), 16, 1)
    hb = np.clip(0.5 + (a - img.blur(lo, 6)) * 2.4, 0, 1)
    f = os.path.join(CACHE, 'deck_hb.png')
    img.save_png(f, np.repeat(hb[..., None], 3, -1))
    uv = _node(nt, 'ShaderNodeUVMap', uv_map='UV')
    th = _node(nt, 'ShaderNodeTexImage')
    th.image = bpy.data.images.load(f)
    th.image.colorspace_settings.name = 'Non-Color'
    L(uv.outputs[0], th.inputs[0])
    g = _node(nt, 'ShaderNodeNewGeometry')
    sp, sn = _node(nt, 'ShaderNodeSeparateXYZ'), _node(nt, 'ShaderNodeSeparateXYZ')
    L(g.outputs['Position'], sp.inputs[0])
    L(g.outputs['Normal'], sn.inputs[0])
    x0, z0, x1, z1 = MACRO[1]
    cb = _node(nt, 'ShaderNodeCombineXYZ')
    L(M('MULTIPLY_ADD', sp.outputs[0], 1 / (x1 - x0), -x0 / (x1 - x0)), cb.inputs[0])
    L(M('MULTIPLY_ADD', sp.outputs[1], 1 / (z1 - z0), 1 + z0 / (z1 - z0)), cb.inputs[1])
    tm = _node(nt, 'ShaderNodeTexImage', extension='EXTEND')
    tm.image = mat._img(MACRO[0], True)
    L(cb.outputs[0], tm.inputs[0])
    s = _node(nt, 'ShaderNodeSeparateColor')
    L(tm.outputs[0], s.inputs[0])
    wet = M('MULTIPLY', s.outputs[0], step(0.55, 0.9, sn.outputs[2]))
    damp = step(0.03, 0.45, wet)
    pool = step(0.52, 0.70, M('MULTIPLY_ADD', M('SUBTRACT', 0.5, th.outputs[0]), 0.35, wet))
    dk = _node(nt, 'ShaderNodeVectorMath', operation='SCALE')
    L(col, dk.inputs[0])
    L(M('MULTIPLY_ADD', damp, -0.45, 1.0), dk.inputs['Scale'])
    L(dk.outputs[0], bs.inputs['Base Color'])
    film = M('MINIMUM', M('MAXIMUM', M('MULTIPLY', rgh, 0.42), 0.12), 0.34)
    L(mixf(pool, mixf(damp, rgh, film), M('ADD', 0.055, 0.0)), bs.inputs['Roughness'])
    L(M('SUBTRACT', 1.0, M('MAXIMUM', M('MULTIPLY', pool, 0.985), M('MULTIPLY', damp, 0.45))), nm.inputs[0])


GLOW = {'glow': ((10.2, 2.95, 0.72), (0.20, 0.07, 0.026)),                               # lit paper: light of a white picture point is a quarter of the first plus the second.
        'lamp': ((14.5, 3.9, 0.98), (0.30, 0.10, 0.036)),
        'path': ((11.0, 4.85, 1.85), (0, 0, 0))}                                 # Golden rather than red, so that dim mirror images in wet wood are amber, too


def glowing(m):
    """The game's lamp paper: picture * T / 4 + E * (half + half of the picture as displayed)"""
    nt = m.node_tree
    L = nt.links.new
    T_, E = GLOW[m.name.split('.')[0]]
    t = [n for n in nt.nodes if n.type == 'TEX_IMAGE'][0]
    V = lambda op: _node(nt, 'ShaderNodeVectorMath', operation=op)
    g = _node(nt, 'ShaderNodeGamma')
    L(t.outputs[0], g.inputs[0])
    g.inputs[1].default_value = 1 / 2.2
    a, b, c = V('MULTIPLY_ADD'), V('MULTIPLY'), V('ADD')
    L(g.outputs[0], a.inputs[0])
    a.inputs[1].default_value, a.inputs[2].default_value = [v * 0.5 for v in E], [v * 0.5 for v in E]
    L(t.outputs[0], b.inputs[0])
    b.inputs[1].default_value = [v * 0.25 for v in T_]
    L(a.outputs[0], c.inputs[0])
    L(b.outputs[0], c.inputs[1])
    e = _node(nt, 'ShaderNodeEmission')
    L(c.outputs[0], e.inputs[0])
    L(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0])
    m.cycles.emission_sampling = 'NONE'                      # the lamps stand for it; hitting it by chance would only add noise


MT = {}


def materials():
    mk = mat.make
    MT['deck'] = mk('deck', B + 'deck', tint=(1.00, 1.14, 1.32), rough=(0.70, 0.0), wet=1)
    wet_floor(MT['deck'])
    MT['timber'] = mk('timber', B + 'deck', tint=(0.82, 0.70, 0.62), rough=(0.95, 0.0))
    MT['polish'] = mk('polish', B + 'deck', tint=(0.30, 0.215, 0.19), rough=(0.42, 0.02))
    MT['lacq'] = mk('lacq', B + 'lacq', tint=(0.70, 0.60, 0.80), rough=(1.0, 0.0))
    MT['brass'] = mk('brass', B + 'brass', rough=(1.0, 0.0), metal=1)
    MT['stone'] = mk('stone', B + 'stone', rough=(0.85, 0.0))
    MT['tile'] = mk('tile', B + 'stone', tint=(0.62, 0.68, 0.78), rough=(0.62, 0.0))
    MT['art'] = mk('art', B + 'art', rough=(1.0, 0.0), two=1)
    MT['gilt'] = mk('gilt', B + 'art', rough=(1.0, 0.0), metal=0.3)
    MT['silk'] = mk('silk', B + 'art', rough=(1.0, 0.0), sh='cloth', two=1, trans=0.12, wind=0.05)
    MT['cord'] = mk('cord', None, tint=(0.150, 0.011, 0.012), rough=(0.0, 0.62))
    MT['leaf'] = mk('leaf', B + 'cut', tint=(1.42, 1.02, 1.12), rough=(0.75, 0.0), sh='leaf', two=1, trans=0.35, wind=0.035, cut=0.45)
    for k, (a, e) in GLOW.items():
        MT[k] = mk(k, B + 'art', tint=a, em=e, sh='glow')
        glowing(MT[k])
    MT['grey'] = mk('grey', None, tint=(0.36, 0.36, 0.36), rough=(0, 0.6))


# ---------------------------------------------------------------- building blocks

O = []
RNG = np.random.default_rng(11)


def add(o, **tags):
    geo.tag(o, **tags)
    O.append(o)
    return o


def shades(o, k=0.18, warm=0.03, rng=None):
    r = rng or RNG
    s = r.uniform(1 - k, 1 + k)
    w = r.uniform(-warm, warm)
    return geo.settint(o, (min(1.6, s * (1 + w)), s, max(0.0, s * (1 - w)), 0))


def grain(o, axis, seed=None, rows=4):
    """Lay the board scan along a timber: u along the axis, every face takes one board of the picture"""
    me = o.data
    p, _ = geo.corners(o)
    nf = len(me.polygons)
    fn = np.empty(nf * 3, np.float32)
    me.polygons.foreach_get('normal', fn)
    fn = fn.reshape(-1, 3)
    fn = np.stack([fn[:, 0], fn[:, 2], -fn[:, 1]], 1)
    tot = np.empty(nf, np.int32)
    me.polygons.foreach_get('loop_total', tot)
    n = np.repeat(fn, tot, 0)
    r = np.random.default_rng(seed if seed is not None else int(RNG.integers(1 << 30)))
    ax = 'xyz'.index(axis)
    oth = [i for i in range(3) if i != ax]
    lo, hi = p.min(0), p.max(0)
    a = np.abs(n[:, oth])
    side = np.where(a[:, 0] >= a[:, 1], 0, 1)                        # which of the two cross directions the face looks along
    along = p[:, ax]
    across = np.where(side == 0, p[:, oth[1]], p[:, oth[0]])
    l, h = np.where(side == 0, lo[oth[1]], lo[oth[0]]), np.where(side == 0, hi[oth[1]], hi[oth[0]])
    size = np.maximum(h - l, 1e-6)
    t = (across - l) / size
    row = r.integers(0, rows, 4)[side * 2 + (np.take_along_axis(n[:, oth], side[:, None], 1)[:, 0] > 0)]
    k = np.minimum(1.0, size / 0.21) * 0.92
    v = (row + 0.04 + (0.92 - k) * r.random() + t * k) / rows
    uv = np.stack([along / T.DECK_U + r.random(), v], 1)
    l_ = me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    l_.data.foreach_set('uv', uv.astype(np.float32).ravel())
    return o


def roundgrain(o, seed=0):
    """The same for turned or bent bars made by geo.tube / geo.lathe with m = 1: their u runs around, v along"""
    me = o.data
    l = me.uv_layers['UV']
    uv = np.empty(len(l.data) * 2, np.float32)
    l.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    r = np.random.default_rng(seed)
    um = max(uv[:, 0].max(), 1e-6)
    a = np.abs((uv[:, 0] / um * 2) % 2 - 1)
    k = int(r.integers(0, 4))
    l.data.foreach_set('uv', np.stack([uv[:, 1] / T.DECK_U + r.random(), (k + 0.06 + 0.88 * a) / 4], 1).astype(np.float32).ravel())
    return o


def beam(name, lo, hi, m='timber', axis=None, bev=0.012, k=0.15, **tags):
    lo, hi = np.minimum(lo, hi).astype(float), np.maximum(lo, hi).astype(float)
    axis = axis or 'xyz'[int(np.argmax(hi - lo))]
    o = geo.box(name, lo, hi, MT[m], bev=bev, m=0.8, grain=axis, off=tuple(RNG.random(2)))
    if m in ('timber', 'polish', 'deck'):
        grain(o, axis)
    shades(o, k)
    return add(o, **tags)


def bar(name, a, b, w, h, m='timber', up=(0, 1, 0), k=0.15, **tags):
    """Square timber between two points; w across, h along up"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    r = np.cross(d, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, d)
    V = [q + r * (x * w / 2) + u * (y * h / 2) for q in (a, b) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0], [4, 5, 6, 7]]
    L = np.linalg.norm(b - a)
    rg = RNG
    uv = []
    ro = rg.random()
    for i in range(4):
        s = w if i % 2 == 0 else h
        q = int(rg.integers(0, 4))
        v0, v1 = (q + 0.08) / 4, (q + 0.08 + min(0.84, s / 0.21)) / 4
        uv += [(ro, v0), (ro, v1), (ro + L / T.DECK_U, v1), (ro + L / T.DECK_U, v0)]
    q = int(rg.integers(0, 4))
    for i in range(2):
        uv += [(ro, (q + 0.1) / 4), (ro + w / 2, (q + 0.1) / 4), (ro + w / 2, (q + 0.1 + min(0.8, h / 0.21)) / 4), (ro, (q + 0.1 + min(0.8, h / 0.21)) / 4)]
    if m not in ('timber', 'polish', 'deck'):
        uv = [(v * 1.05, u * 2.5) for u, v in uv]
    o = geo.mesh(name, V, F, MT[m], uv=uv)
    geo.fix_outside(o)
    shades(o, k)
    return add(o, **tags)


def region(name, x, y):
    """Atlas coordinates of the point (x, y) in 0..1 of a picture"""
    u0, v0, u1, v1 = REG[name]
    return (u0 + (u1 - u0) * x, v0 + (v1 - v0) * y)


def sheet(name, corners_, reg, m='art', nx=1, ny=1, fn=None, sub=(0, 0, 1, 1), **tags):
    """Rectangle with a picture of the atlas. corners_ = bottom left, bottom right, top right, top left. fn(u, v, p) may move the points."""
    a, b, c, d = [np.asarray(q, float) for q in corners_]
    V, F, U = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            s, t = i / nx, j / ny
            p = (a * (1 - s) + b * s) * (1 - t) + (d * (1 - s) + c * s) * t
            V.append(fn(s, t, p) if fn else p)
    for j in range(ny):
        for i in range(nx):
            F.append([j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i])
            U += [region(reg, sub[0] + (sub[2] - sub[0]) * s, sub[1] + (sub[3] - sub[1]) * t) for s, t in ((i / nx, j / ny), ((i + 1) / nx, j / ny), ((i + 1) / nx, (j + 1) / ny), (i / nx, (j + 1) / ny))]
    o = geo.mesh(name, V, F, MT[m], uv=U, smooth=60 if fn else None)
    return add(o, **tags)


# ---------------------------------------------------------------- the deck

def deck():
    """The joints are part of the picture (a gap of a few millimetres would flicker); every board is cupped and tilted a little in its normals,
    so that mirror images break from board to board"""
    r = np.random.default_rng(6)
    V, F, U, C, NN = [], [], [], [], []
    plan = board_plan()
    for a, b, z, w, cup in plan:
        near = z > -2.7 and b - a > 0.5
        ts = [a, a + 0.011, a + (b - a) * r.uniform(0.35, 0.65), b - 0.011, b] if near else [a, (a + b) / 2, b]
        # between the rail lamps and the camera the boards are worn into ridges and hollows: each one catches a lamp again, which draws its image out into a streak
        worn = -4.7 < z < -0.1 and b > -0.6
        rows = (-1, 0, 1) if worn else (-1, 1)
        m = len(rows)
        q = int(r.integers(0, 4))
        uo, fl, fv = r.random(), r.choice([-1, 1]), r.choice([-1, 1])
        base = len(V)
        tone, hue, tilt = r.uniform(0.70, 1.22), r.normal(0, 0.05), r.normal(0, 0.014)
        P = []
        for i, x in enumerate(ts):
            e = 0.10 if near and i in (0, len(ts) - 1) else r.uniform(0.88, 1.08)
            roll, c = r.normal(0, 0.0035), cup * r.uniform(0.35, 1.3)
            flat = 1 - max(0.72 * math.exp(-((x - 0.35) / 1.6) ** 2 - ((z - 0.8) / 1.1) ** 2),       # where much water stands the mirror is smooth
                           0.70 * math.exp(-((x - 3.8) / 2.2) ** 2 - ((z - 1.8) / 1.6) ** 2))        # and here lifted edges would glitter against the last light
            k = img.smooth(-4.7, -3.6, z) * img.smooth(-0.1, -1.3, z) * img.smooth(-0.9, 0.0, x)
            mid = r.uniform(-0.09, 0.09) * k
            for s in rows:
                V.append((x, 0.0, z + s * (w / 2 + 0.0012)))                                  # a hair of overlap: no cracks where boards of different length meet
                NN.append((roll, 1.0, ((tilt - c * s * (1 + 0.9 * k)) * flat if s else mid)))
                P.append((((x - a) * fl / T.DECK_U + uo, (q + 0.5 + s * fv * 0.5) / 4), tone * e))
        for i in range(len(ts) - 1):
            for j in range(m - 1):
                f = [i * m + j, i * m + j + 1, i * m + j + m + 1, i * m + j + m]
                F.append([base + k for k in f])
                U += [P[k][0] for k in f]
                C += [(P[k][1] * (1 + hue), P[k][1], P[k][1] * (1 - hue)) for k in f]
    o = geo.mesh('deck', V, F, MT['deck'], uv=U, smooth=180)
    geo.settint(o, lambda p, nn: np.concatenate([np.array(C, np.float32), np.zeros((len(C), 1), np.float32)], 1))
    NN = np.array(NN)
    NN /= np.linalg.norm(NN, axis=1, keepdims=True)
    o.data.normals_split_custom_set_from_vertices(np.stack([NN[:, 0], -NN[:, 2], NN[:, 1]], 1).tolist())
    add(o, lm='top', lmg='deck', fl=6)
    print('boards', len(plan))


# ---------------------------------------------------------------- the gallery on the left

XC, ZC = -3.35, (2.0, -1.2, -4.4)
EX, EY, ZEND = -1.98, 3.03, -5.72                                         # eave edge


def column(x, z, y1, r=0.185, seg=22, tone=1.0, rich=True, seed=0, plain=False):
    rg = np.random.default_rng(seed)
    ys = [0.15, 0.8, 1.6, 2.4, y1]
    o = geo.lathe('column', [(r * (1 - 0.055 * (y / y1) ** 2) * (1 + rg.normal(0, 0.004)), y) for y in ys], MT['lacq'], (x, 0, z), seg, m=0.60, angle=60)

    def t(p, n):
        y = p[:, 1]
        a = np.arctan2(p[:, 0] - x, p[:, 2] - z)
        d = 1 - 0.42 * np.exp(-(y - 0.15) / 0.22) - 0.10 * np.sin(a * 2 + seed) - 0.12 * np.exp(-(y1 - y) / 0.25)
        return np.stack([d * tone, d * tone * 0.97, d * tone * 0.95, 0 * d], 1)
    geo.settint(o, t)
    add(o)
    if rich:
        c = [(r + 0.002, 0.155), (r + 0.030, 0.165), (r + 0.034, 0.195), (r + 0.018, 0.212), (r + 0.018, 0.365), (r + 0.032, 0.385), (r + 0.030, 0.412), (r + 0.004, 0.425)]
        add(geo.lathe('cuff', c, MT['brass'], (x, 0, z), seg, m=0.35, angle=50))
        c = [(r - 0.004, y1 - 0.42), (r + 0.018, y1 - 0.41), (r + 0.018, y1 - 0.385), (r + 0.007, y1 - 0.375), (r + 0.007, y1 - 0.265), (r + 0.018, y1 - 0.255), (r + 0.018, y1 - 0.23), (r - 0.004, y1 - 0.22)]
        add(geo.lathe('collar', c, MT['brass'], (x, 0, z), seg, m=0.35, angle=50))
        for i in range(5):                                                # round nails on the visible side of the cuff
            a = (i - 2) * math.pi / 4 + (0.62 if x < 0 else -0.55)
            p = (x + math.sin(a) * (r + 0.018), 0.288, z + math.cos(a) * (r + 0.018))
            s = geo.lathe('nail', [(0.017, 0), (0.012, 0.009), (0, 0.011)], MT['brass'], (0, 0, 0), 6, m=0.35, angle=80)
            geo.xform(s, p, math.degrees(a), 1, (90, 0))
            geo.freeze(s)
            add(s, fl=0, lms=0.6)
    b = geo.lathe('plinth', [(r + 0.135, 0.0), (r + 0.130, 0.08), (r + 0.02, 0.155)] if plain else [(r + 0.135, 0.0), (r + 0.138, 0.055), (r + 0.110, 0.085), (r + 0.085, 0.125), (r + 0.020, 0.155), (r - 0.02, 0.158)], MT['stone'], (x, 0, z), seg, m=0.75, angle=40)
    geo.settint(b, lambda p, n: np.stack([np.clip(0.75 + p[:, 1] * 2.2, 0.6, 1.05)] * 3 + [0 * p[:, 0]], 1))
    add(b)


class Eave:
    """Corner of a curved roof. C = corner of the straight eaves, a / b = directions of the front and of the end eave away from the corner."""

    def __init__(self, C, a, b, La, Lb, reach=2.3, lift=0.40, out=0.15):
        self.C, self.a, self.b, self.La, self.Lb = np.asarray(C, float), np.asarray(a, float), np.asarray(b, float), La, Lb
        self.reach, self.lift, self.out = reach, lift, out
        self.hip = self.C + (self.a + self.b) * 1.40 + [0, 0.45, 0]

    def edge(self, t):
        """t < 0: metres along the front, t > 0: along the end"""
        s = abs(t)
        k = max(0.0, 1 - s / self.reach)
        return self.C + (self.a if t <= 0 else self.b) * s - (self.a + self.b) * self.out * k ** 2.2 + np.array([0, self.lift * k ** 2.3, 0])

    def base(self, t):
        """Where the rafter that ends at edge(t) starts"""
        s = abs(t)
        if s < 1.40:
            return self.hip.copy()
        d, n = (self.a, self.b) if t <= 0 else (self.b, self.a)
        return self.C + d * s + n * 2.57 + np.array([0, 0.83, 0])

    def normal(self, t):
        return -(self.b if t <= 0 else self.a)


LEFT = Eave((EX, EY, ZEND), (0, 0, 1), (-1, 0, 0), 3.6 - ZEND, 4.9)


def bracket(x, z, y, s=1.0, corner=False):
    """Bracket set: bearing block, two tiers of arms, small blocks"""
    rg = RNG

    def b(cx, cy, cz, w, h, d, m='lacq', bev=0.0):
        o = geo.box('br', (cx - w / 2, cy, cz - d / 2), (cx + w / 2, cy + h, cz + d / 2), MT[m], bev=bev, m=0.8, grain='x' if w > d else 'z', off=tuple(rg.random(2)))
        shades(o, 0.12)
        geo.tag(o, lms=0.55)
        O.append(o)
    b(x, y, z, 0.22 * s, 0.10 * s, 0.22 * s, bev=0.012)
    y1 = y + 0.10 * s
    b(x, y1, z, 0.085 * s, 0.10 * s, 0.70 * s)
    b(x + 0.14 * s, y1, z, 0.74 * s, 0.10 * s, 0.085 * s)
    for dx, dz in ((0, -0.31), (0, 0.31), (0.46, 0), (-0.18, 0)):
        b(x + dx * s, y1 + 0.10 * s, z + dz * s, 0.115 * s, 0.065 * s, 0.115 * s)
    y2 = y1 + 0.165 * s
    b(x + 0.46 * s, y2, z, 0.080 * s, 0.085 * s, 0.62 * s)
    for dz in (-0.27, 0, 0.27):
        b(x + 0.46 * s, y2 + 0.085 * s, z + dz * s, 0.10 * s, 0.05 * s, 0.10 * s)


def gallery():
    # sill, columns
    for z0, z1 in ((3.35, 0.1), (0.1, -2.9), (-2.9, -4.72)):
        beam('sill', (XC - 0.24, 0.0, z1 + 0.004), (XC + 0.21, 0.115, z0 - 0.004), 'timber', 'z', 0.030, 0.12, lms=1.0)
    beam('sill2', (-7.2, 0.0, -4.62), (XC - 0.25, 0.10, -4.20), 'timber', 'x', 0.016, 0.12, lms=0.6)
    y1 = 2.62
    column(XC, ZC[0], y1, seg=12, rich=False, seed=1, plain=True)
    column(XC, ZC[1], y1, seg=26, seed=2)
    column(XC, ZC[2], y1, seg=22, seed=3)
    for z in ZC:
        column(-6.35, z, y1, seg=10, tone=0.7, rich=False, seed=4, plain=True)
    # beams: main lintel, tie beam under it with a carved lattice between, cross beams
    for z0, z1 in ((3.4, -1.18), (-1.22, -4.95)):
        beam('lintel', (XC - 0.12, y1, z1), (XC + 0.12, y1 + 0.27, z0), 'lacq', 'z', 0.014, 0.08)
    for x0, x1 in ((-7.2, XC - 0.13),):
        beam('lintel', (x0, y1, -4.52), (x1, y1 + 0.26, -4.28), 'lacq', 'x', 0.014, 0.08, lms=0.6)
        beam('lintel', (x0, y1, -1.32), (x1, y1 + 0.26, -1.08), 'lacq', 'x', 0.014, 0.08, lms=0.4)
    for x, z, ax in ((XC, -4.95, 'z'), (XC + 0.12, -4.4, 'x')):           # beam heads pushed through the corner column, brass caps
        if ax == 'x':
            beam('head', (XC + 0.10, y1 + 0.03, -4.50), (XC + 0.40, y1 + 0.24, -4.30), 'lacq', 'x', 0.02, 0.05)
            c = geo.box('cap', (XC + 0.36, y1 + 0.02, -4.51), (XC + 0.425, y1 + 0.25, -4.29), MT['brass'], bev=0.012, m=0.35)
        else:
            c = geo.box('cap', (XC - 0.13, y1 - 0.01, -4.985), (XC + 0.13, y1 + 0.28, -4.92), MT['brass'], bev=0.012, m=0.35)
        add(c)
    for z in (-1.2, -4.4):                                                 # brass shoes where the beams meet the columns
        for s in (-1, 1):
            c = geo.box('shoe', (XC - 0.126, y1 + 0.012, z + s * 0.185), (XC + 0.126, y1 + 0.258, z + s * 0.255), MT['brass'], bev=0.006, m=0.35)
            add(c, lms=0.7)
    frieze(-1.40, -4.20, y1 - 0.40, y1 - 0.10)
    fretwork(2.40, -1.00, y1 - 0.42, y1 - 0.10)
    # brackets carry the eave purlin
    for z in (-1.2, -2.8, -4.4, 0.4):
        bracket(XC, z, y1 + 0.27, 1.0)
    pu = geo.tube('purlin', [(-2.87, 3.235, 3.4), (-2.87, 3.235, -3.0), (-2.87, 3.25, -5.0)], 0.062, MT['lacq'], 10, m=0.6)
    add(pu, lms=0.6)
    roof(LEFT, (4.6, 1.4))
    doors()


def frieze(z0, z1, y0, y1):
    """Carved lattice between two columns: frame, turned diagonals, small flowers at the crossings"""
    x = XC
    for y in (y0, y1):
        bar('fr', (x, y, z0), (x, y, z1), 0.055, 0.042, 'timber', lms=0.6)
    n = max(3, int(round(abs(z1 - z0) / 0.30)))
    s = (z1 - z0) / n
    for i in range(n + 1):
        bar('fr', (x, y0, z0 + s * i), (x, y1, z0 + s * i), 0.026, 0.030, 'timber', up=(0, 0, 1), lms=0.4)
    for i in range(n):
        a, b = z0 + s * i, z0 + s * (i + 1)
        c, m = (a + b) / 2, (y0 + y1) / 2
        h, w = (y1 - y0) / 2, abs(s) / 2
        q = [(x, m, a), (x, y1, c), (x, m, b), (x, y0, c)]
        for j in range(4):
            bar('fr', q[j], q[(j + 1) % 4], 0.020, 0.020, 'timber', up=(1, 0, 0), lms=0.35)
        f = geo.lathe('fl', [(0.052, 0), (0.046, 0.012), (0.018, 0.016), (0.0, 0.024)], MT['brass'], (0, 0, 0), 8, m=0.35, angle=60)
        geo.xform(f, (x + 0.004, m, c), 90, 1, (90, 0))
        geo.freeze(f)
        add(f, lms=0.5, fl=0)
        for j in range(4):
            bar('fr', (x, m, c), q[j], 0.014, 0.016, 'timber', up=(1, 0, 0), lms=0.35)


def fretwork(z0, z1, y0, y1):
    """Hanging fretwork of the bay next to the camera: straight bars that step inwards from the frame, a brass blossom in the middle of every field"""
    x, n = XC, 5
    for y in (y0, y1):
        bar('fr', (x, y, z0), (x, y, z1), 0.055, 0.042, 'timber', lms=0.6)
    s = (z1 - z0) / n
    for i in range(n + 1):
        bar('fr', (x, y0, z0 + s * i), (x, y1, z0 + s * i), 0.030, 0.034, 'timber', up=(0, 0, 1), lms=0.4)
    k = dict(up=(1, 0, 0), lms=0.35)
    for i in range(n):
        c, m = z0 + s * (i + 0.5), (y0 + y1) / 2
        w, h, g = abs(s) / 2, (y1 - y0) / 2, 0.062
        P = lambda a, b: (x, m + b, c + a)
        a, b, t = w - g, h - g, 0.019
        for q0, q1 in ((P(-a, b), P(a, b)), (P(-a, -b), P(a, -b)), (P(-a, -b), P(-a, b)), (P(a, -b), P(a, b))):        # inner frame
            bar('fr', q0, q1, t, t, 'timber', **k)
        for u in (-1, 1):
            bar('fr', P(u * w, 0), P(u * a, 0), t, t, 'timber', **k)                       # ties to the outer frame
            for v in (-1, 1):
                bar('fr', P(u * a * 0.52, v * b), P(u * a * 0.52, v * h), t, t, 'timber', **k)
            bar('fr', P(u * a * 0.60, -b), P(u * a * 0.60, b), t, t, 'timber', **k)
            bar('fr', P(u * a * 0.60, 0), P(u * 0.040, 0), t, t, 'timber', **k)
            bar('fr', P(0, u * b), P(0, u * 0.040), t, t, 'timber', **k)
        f = geo.lathe('fl', [(0.050, 0), (0.044, 0.012), (0.018, 0.016), (0.0, 0.026)], MT['brass'], (0, 0, 0), 8, m=0.35, angle=60)
        geo.xform(f, (x + 0.006, m, c), 90, 1, (90, 0))
        geo.freeze(f)
        add(f, lms=0.5, fl=0)


def roof(E, show=(9.0, 3.4), lid=True):
    """Eave seen from below: two layers of rafters, boards, fascia, tile ends with drip tiles, upturned corner with a wind bell.
    show = metres from the corner along front and end that get the full detail"""
    up = np.array([0, 1.0, 0])
    for sgn, L, det in ((-1, E.La, show[0]), (1, E.Lb, show[1])):
        n = int(min(L, det + 1.2) / 0.272)
        for i in range(n):
            t = sgn * (i + 0.5) * 0.272
            e, a = E.edge(t), E.base(t)
            m = a + (e - a) * 0.80
            m[1] += 0.036
            bar('raf', a, m, 0.062, 0.078, 'timber', k=0.2, lms=0.4)                              # rafter
            f0 = a + (e - a) * 0.56 + up * 0.115
            bar('fly', f0, e - E.normal(t) * 0.045 + up * 0.030, 0.052, 0.060, 'lacq', k=0.15, lms=0.4)      # flying rafter
    c, hip = E.edge(0), E.hip
    o = geo.sweep('hip', [(-0.06, -0.075), (0.06, -0.075), (0.06, 0.075), (-0.06, 0.075)], [hip, hip + (c - hip) * 0.55 - up * 0.045, c - up * 0.02 - (E.a + E.b) * 0.02], MT['lacq'], m=0.8)
    shades(o, 0.05)
    add(o, lms=0.6)
    d = c - hip
    d[1] = 0
    d /= np.linalg.norm(d)
    add(geo.xform(geo.lathe('hipcap', [(0.088, 0), (0.092, 0.02), (0.088, 0.10), (0.05, 0.125), (0, 0.13)], MT['brass'], (0, 0, 0), 9, m=0.35), c + d * 0.02 - up * 0.02, math.degrees(math.atan2(-d[0], -d[2])), 1, (-78, 0)), lms=0.6)
    b = c + d * 0.05 - up * 0.13
    add(geo.tube('bw', [b + up * 0.05, b - up * 0.06], 0.004, MT['brass'], 4, caps=False), lms=0.4, fl=0)
    add(geo.lathe('bell', [(0.050, -0.19), (0.044, -0.175), (0.036, -0.12), (0.030, -0.080), (0.016, -0.062), (0, -0.060)], MT['brass'], tuple(b), 10, m=0.35, angle=50), lms=0.7)
    add(geo.tube('clap', [b - up * 0.15, b - up * 0.25], 0.003, MT['brass'], 3, caps=False), lms=0.3, fl=0)
    q = [b + np.array(v) for v in ((-0.022, -0.25, 0), (0.026, -0.25, 0.004), (0.020, -0.325, 0.006), (-0.026, -0.318, 0))]
    add(geo.mesh('fish', q + [v - [0, 0, 0.003] for v in q], [[0, 3, 2, 1], [4, 5, 6, 7]], MT['brass'], m=0.35), lms=0.4, fl=0)
    # boards above the rafters
    for sgn, L in ((-1, E.La), (1, E.Lb)):
        ts = np.concatenate([np.linspace(0, 2.0, 7), np.linspace(2.6, L, 4)]) * sgn
        V, F, U = [], [], []
        for t in ts:
            e, a = E.edge(t), E.base(t)
            V += [e + up * 0.075, a + (e - a) * 0.5 + up * 0.12, a + up * 0.06]
        for i in range(len(ts) - 1):
            for j in range(2):
                q = [i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3]
                F.append(q)
                U += [(ts[k // 3] / 2.0, (0.05 + 0.90 * ((k % 3) / 2)) * 0.5) for k in q]
        o = geo.mesh('soffit', V, F, MT['timber'], uv=U, tint=(1.75, 1.50, 1.28, 0))
        geo.edit(o, lambda bm: [bm.normal_update()] + [f.normal_flip() for f in bm.faces if f.normal.z > 0])       # they look down
        geo.shade(o, 70)
        add(o, lms=0.5)
        o = geo.sweep('fascia', [(-0.020, 0.0), (0.020, 0.0), (0.022, 0.108), (-0.020, 0.108)], [E.edge(t) for t in np.concatenate([np.linspace(0, 2.1, 8), [2.6, L]]) * sgn], MT['lacq'], m=0.8)
        shades(o, 0.05)
        add(o, lms=0.7)
        # tile batten: closes the hollows between the tiles and the boards
        ts = np.concatenate([np.linspace(-0.02, 2.1, 8), [2.6, L]]) * sgn
        V = [E.edge(t) - E.normal(t) * d + up * h for d, h in ((-0.004, 0.100), (0.42, 0.215)) for t in ts]
        n = len(ts)
        F = [[i, i + 1, i + n + 1, i + n] for i in range(n - 1)]
        o = geo.mesh('batten', V + V, F + [[k + 2 * n for k in f[::-1]] for f in F], MT['tile'], m=0.5, tint=(0.30, 0.30, 0.32, 0))
        add(o, lm='point', fl=2)
    # round tile ends and drip tiles
    rg = np.random.default_rng(8)
    V, F, C = [], [], []
    an = np.linspace(0, 2 * math.pi, 9)[:-1]
    for sgn, L in ((-1, min(E.La, show[0])), (1, min(E.Lb, show[1]))):
        for i in range(int(L / 0.215)):
            t = sgn * (i + 0.25) * 0.215
            e, e2 = E.edge(t), E.edge(t + sgn * 0.08)
            tn = (e2 - e) / np.linalg.norm(e2 - e)
            k = max(0.0, 1 - abs(t) / 1.6)
            out = E.normal(t) * (1 - 0.35 * k) + E.normal(-t if t else 1) * 0.35 * k
            out = out - tn * (out @ tn)
            out /= np.linalg.norm(out)
            c0 = e + up * 0.135 + out * (0.055 + rg.normal(0, 0.004)) + up * rg.normal(0, 0.004)
            u2 = up - out * 0.10
            r = 0.052
            ring = [c0 + (tn * math.cos(q) + u2 * math.sin(q)) * r for q in an]
            rin = [c0 + (tn * math.cos(q) + u2 * math.sin(q)) * r * 0.70 - out * 0.010 for q in an]
            bk = [p - out * 0.34 + up * 0.10 for p in ring]
            f0, c1 = len(F), len(C)
            b0 = len(V)
            V += ring + rin + bk
            k = rg.uniform(0.75, 1.2)
            for j in range(8):
                q = (j + 1) % 8
                F.append([b0 + j, b0 + q, b0 + 8 + q, b0 + 8 + j])
                C += [k] * 4
                if j < 4 or j == 7:
                    F.append([b0 + 16 + j, b0 + 16 + q, b0 + q, b0 + j])
                    C += [k * 0.9] * 4
            F.append([b0 + 8 + j for j in range(8)])
            C += [k * 0.8] * 8
            m = c0 + tn * 0.1075 - up * 0.040                              # drip tile: curved tongue between two round tiles
            b0 = len(V)
            V += [m - tn * 0.058 + up * 0.030, m - tn * 0.034 - u2 * 0.020, m - u2 * 0.066 + out * 0.004, m + tn * 0.034 - u2 * 0.020, m + tn * 0.058 + up * 0.030, m + u2 * 0.004]
            F.append([b0, b0 + 1, b0 + 2, b0 + 3, b0 + 4, b0 + 5])
            C += [k * 1.05] * 6
            b0 = len(V)
            V += [m - tn * 0.058 + up * 0.030, m + u2 * 0.004, m + tn * 0.058 + up * 0.030, m + tn * 0.058 - out * 0.30 + up * 0.12, m - out * 0.30 + up * 0.094, m - tn * 0.058 - out * 0.30 + up * 0.12]
            F += [[b0 + 5, b0 + 4, b0 + 1, b0], [b0 + 4, b0 + 3, b0 + 2, b0 + 1]]             # its hollow, seen from below
            C += [k * 0.8] * 8
            if np.cross(tn, up) @ out < 0:                                  # keep the faces looking outwards on every side of the roof
                c2 = []
                for j in range(f0, len(F)):
                    n = len(F[j])
                    F[j] = F[j][::-1]
                    c2 += C[c1:c1 + n][::-1]
                    c1 += n
                C[len(C) - len(c2):] = c2
    o = geo.mesh('eavetiles', V, F, MT['tile'], m=0.5, smooth=40)
    geo.settint(o, lambda p, n: np.stack([np.array(C, np.float32)] * 3 + [np.zeros(len(C), np.float32)], 1))
    add(o, lms=0.6)
    if lid:                                                                 # the roof itself is never seen: it only keeps the light out
        ri = lambda s, dpt: E.C + (E.a * s) + E.b * dpt
        q = [E.edge(-E.La) + up * 0.1, E.edge(-2.0) + up * 0.1, c + up * 0.1, E.edge(2.0) + up * 0.1, E.edge(E.Lb) + up * 0.1,
             ri(2.6, E.Lb) + up * 1.25, ri(2.6, 2.6) + up * 1.25, ri(E.La, 2.6) + up * 1.25, ri(E.La, E.Lb) + up * 1.25]
        o = geo.mesh('rooflid', q, [[0, 1, 6, 7], [1, 2, 6], [2, 3, 6], [3, 4, 5, 6], [7, 6, 5, 8]], MT['timber'])
        add(o, kind='occluder')


def roofing(E, D=2.6, L=3.3, n=4):
    """Upper side of a roof, seen flat across the eave: courses of round tiles with their joints, the pans between them, the hip ridge"""
    rg = np.random.default_rng(21)
    up = np.array([0, 1.0, 0])

    def at(s, v):
        """s metres along the front, v = 0 at the eave ... 1 at the ridge or the hip"""
        d = min(D, s + 0.12)
        p0, p1 = E.edge(-s) + up * 0.125, E.C + E.a * s + E.b * d + up * (0.14 + 1.16 * d / D)
        return p0 + (p1 - p0) * v - up * 0.10 * (d / D) * math.sin(math.pi * v)
    V, F, C = [], [], []
    sec = [(math.cos(q), math.sin(q)) for q in np.linspace(-0.1, math.pi + 0.1, 6)]
    for i in range(int(L / 0.215)):
        s = (i + 0.25) * 0.215
        m = max(1, int(round(n * min(D, s + 0.12) / D)))
        for j in range(m):
            a, b = at(s, (j - 0.02) / m), at(s, (j + 1.02) / m)
            r0, r1, k = 0.058 + rg.normal(0, 0.0012), 0.047, rg.uniform(0.62, 1.25)
            c = len(V)
            V += [a + E.a * (x * r0) + up * (y * r0) for x, y in sec] + [b + E.a * (x * r1) + up * (y * r1) for x, y in sec]
            for q in range(5):
                F.append([c + q, c + q + 1, c + q + 7, c + q + 6])
                C += [k * (0.85 if q in (0, 4) else 1.0)] * 4
            F.append([c + q for q in range(6)])                             # the lip of the joint
            C += [k * 0.5] * 6
    for j in range(n):                                                      # pans: one low step to every course
        ss = np.linspace(0.05, L, 7)
        c = len(V)
        for t in ss:
            V += [at(t, j / n) + up * 0.012, at(t, (j + 1.03) / n) - up * 0.016]
        for i in range(6):
            F.append([c + 2 * i, c + 2 * i + 2, c + 2 * i + 3, c + 2 * i + 1])
            C += [0.55] * 4
    o = geo.mesh('rooftiles', V, F, MT['tile'], m=0.5, smooth=45)
    geo.settint(o, lambda p, nn: np.stack([np.array(C, np.float32)] * 3 + [np.zeros(len(C), np.float32)], 1))
    geo.edit(o, lambda bm: [bm.normal_update()] + [f.normal_flip() for f in bm.faces if f.normal.z < 0 and len(f.verts) == 4])
    geo.shade(o, 45)
    add(o, lms=0.45, fl=2)
    # hip ridge: stacked flat tiles under a round one, curling up over the corner
    tip = E.edge(0) - (E.a + E.b) * 0.03
    path = [tip + up * 0.31, tip + (E.a + E.b) * 0.16 + up * 0.20] + [E.C + (E.a + E.b) * d + up * (0.24 + 1.16 * d / D - 0.10 * (d / D) * math.sin(math.pi * d / D)) for d in (0.5, 1.1, 1.8, 2.6)]
    o = geo.sweep('ridge', [(-0.085, -0.10), (0.085, -0.10), (0.070, -0.02), (0.070, 0.045), (0.035, 0.095), (-0.035, 0.095), (-0.070, 0.045), (-0.070, -0.02)], path, MT['tile'], m=0.5)
    geo.shade(o, 40)
    shades(o, 0.10)
    add(o, lms=0.5, fl=2)


def doors():
    """Back of the gallery: lattice doors with lamp-lit paper, only a dim warm pattern at the edge of the picture"""
    x = -6.42
    zz = np.linspace(1.85, -4.25, 8)
    add(sheet('doorglow', [(x - 0.03, 0.12, zz[0]), (x - 0.03, 0.12, zz[-1]), (x - 0.03, 2.5, zz[-1]), (x - 0.03, 2.5, zz[0])], 'letter0', 'art', sub=(0.02, 0.90, 0.10, 0.98)), lms=0.3)
    geo.settint(O[-1], (0.80, 0.62, 0.45, 0))
    beam('lintel', (x - 0.12, 2.51, -4.30), (x + 0.08, 2.77, 2.05), 'lacq', 'z', 0.014, 0.05, lms=0.4)                # beam over the doors, plaster up to the ceiling
    add(sheet('plaster', [(x - 0.02, 2.77, 2.05), (x - 0.02, 2.77, -4.30), (x - 0.02, 4.0, -4.30), (x - 0.02, 4.0, 2.05)], 'letter0', 'art', sub=(0.02, 0.90, 0.10, 0.98)), lms=0.3)
    geo.settint(O[-1], (0.62, 0.52, 0.42, 0))
    for i in range(7):
        a, b = zz[i] - 0.012, zz[i + 1] + 0.012
        for z in (a - 0.03, b + 0.03):
            bar('dr', (x, 0.10, z), (x, 2.52, z), 0.05, 0.06, 'polish', up=(0, 0, 1), lms=0.35)
        for y in (0.13, 0.72, 2.48):
            bar('dr', (x, y, a - 0.05), (x, y, b + 0.05), 0.05, 0.07, 'polish', lms=0.35)
        p = geo.box('dp', (x - 0.012, 0.15, b + 0.05), (x + 0.004, 0.70, a - 0.05), MT['polish'], bev=0, m=2, grain='y', off=tuple(RNG.random(2)))
        add(p, lms=0.3)
        for k in range(1, 4):
            z = a + (b - a) * k / 4
            bar('dr', (x, 0.74, z), (x, 2.46, z), 0.018, 0.022, 'polish', up=(0, 0, 1), lms=0.2)
        for k in range(1, 7):
            y = 0.74 + 1.72 * k / 7
            bar('dr', (x, y, a - 0.05), (x, y, b + 0.05), 0.018, 0.018, 'polish', lms=0.2)


# ---------------------------------------------------------------- lanterns

def tassel(x, y, z, L=0.26, r=0.030, seg=9, m='art', knot=True):
    """Cord, knot, brass cap and a silk fringe; hangs from (x, y, z)"""
    out = [geo.tube('cord', [(x, y, z), (x, y - 0.06, z)], 0.0045, MT['cord'], 5)]
    y -= 0.055
    if knot:
        out.append(geo.lathe('kn', [(0.004, -0.030), (0.015, -0.020), (0.019, -0.004), (0.014, 0.014), (0.004, 0.020)], MT['cord'], (x, y, z), 8, m=0.1))
        y -= 0.030
    out.append(geo.lathe('tc', [(0.013, -0.036), (0.016, -0.034), (0.015, -0.020), (0.018, -0.014), (0.015, 0.0), (0.004, 0.006)], MT['brass'], (x, y, z), seg, m=0.35, angle=50))
    y -= 0.034
    a = np.linspace(0, 2 * math.pi, seg + 1)
    pr = [(0.55, 0.0), (0.98, 0.22), (0.90, 0.62), (1.10, 1.0)]
    V, F, U = [], [], []
    for i, (k, t) in enumerate(pr):
        for j, q in enumerate(a):
            f = 1 + 0.13 * (j % 2) - 0.06
            V.append((x + math.cos(q) * r * k * f, y - L * t - (0.010 * (j % 3) if i == 3 else 0), z + math.sin(q) * r * k * f))
    w = seg + 1
    for i in range(len(pr) - 1):
        for j in range(seg):
            F.append([i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j])
            U += [region('thread', 0.04 + 0.92 * jj / seg, 0.98 - 0.94 * pr[ii][1]) for ii, jj in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
    o = geo.settint(geo.mesh('fringe', V, F, MT['art'], uv=U, smooth=70), (0.46, 0.36, 0.44, 0))         # deep crimson even right under a lantern
    out.append(geo.fix_outside(o))
    return out


def tracery(c, s, n, w, h0, h1):
    """Openwork of one lantern panel in flat bronze bars: tortoiseshell with a lozenge in every cell. c = middle of the panel at height 0, s = to the right, n = outwards"""
    V, F = [], []

    def quad(*P):
        F.append([len(V) + i for i in range(4)])
        V.extend(c + s * x + n * (0.0025 + k) + np.array([0, y, 0]) for x, y, k in P)

    def strip(pts, b, k=0.0):
        P = np.array(pts, float)
        d = np.diff(P, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        t = np.vstack([d[:1], d[:-1] + d[1:], d[-1:]])
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        m = np.stack([t[:, 1], -t[:, 0]], 1) * b / 2
        for i in range(len(P) - 1):
            quad((*(P[i] - m[i]), k), (*(P[i] + m[i]), k), (*(P[i + 1] + m[i + 1]), k), (*(P[i + 1] - m[i + 1]), k))
    q, H, b, e = 0.041, 0.078, 0.0080, 0.013
    y0, y1 = h0 + e, h1 - e
    ph0 = 0.5 * (y0 + y1) / H
    for k in (-1, 0, 1):
        g = -1 if k else 1
        pts = []
        for j in range(-3, 4):
            for f, a in ((-0.13, 1), (0.13, 1), (0.37, -1), (0.63, -1)):
                pts.append((k * q + g * a * (q / 2 - b / 2), (j + f + ph0) * H))
        # cut to the panel
        out = []
        for a, z in zip(pts, pts[1:]):
            for u in (a, z):
                lo, hi = (a, z) if a[1] < z[1] else (z, a)
                yy = min(max(u[1], y0 - 0.004), y1 + 0.004)
                if lo[1] <= yy <= hi[1]:
                    t = (yy - lo[1]) / (hi[1] - lo[1])
                    v = (lo[0] + (hi[0] - lo[0]) * t, yy)
                    if not out or abs(out[-1][1] - v[1]) > 1e-5:
                        out.append(v)
        strip(out, b)
        for j in range(-6, 7):                                              # lozenges in the wide places of the cells left of each line, and right of the last one
            y = (j * 0.5 + ph0) * H
            wide = (j % 2 == 0) == (g < 0)
            for x in ((k - 0.5) * q, (k + 0.5) * q) if k == 1 else ((k - 0.5) * q,):
                if y0 + 0.012 < y < y1 - 0.012 and abs(x) < w / 2 - 0.012 and (wide if x < k * q else (j % 2 == 0) == (g > 0)):
                    quad((x, y - 0.0135, 0), (x + 0.0085, y, 0), (x, y + 0.0135, 0), (x - 0.0085, y, 0))
    for x0, x1, a, z in ((-w / 2, w / 2, h0, y0), (-w / 2, w / 2, y1, h1), (-w / 2, -w / 2 + 0.011, y0, y1), (w / 2 - 0.011, w / 2, y0, y1)):
        quad((x0, a, 0.0006), (x1, a, 0.0006), (x1, z, 0.0006), (x0, z, 0.0006))
    return V, F


def lantern(i, p):
    """Hexagonal brass lantern: lit paper behind tracery, flared roof with turned-up ribs, red cord and tassel. Built hanging at p (centre of the light)."""
    id = 'lantern%d' % i
    out = []
    R, h0, h1 = 0.128, -0.150, 0.120                                       # corner radius, bottom and top of the panels
    a = np.arange(6) * math.pi / 3 + math.pi / 6
    pt = lambda r, y, q: (math.sin(q) * r, y, math.cos(q) * r)
    near = i in (1, 2, 3)
    # paper behind bronze tracery: bars on the near lanterns, painted ones on the others
    V, F, U = [], [], []
    for k in range(6):
        q0, q1 = a[k], a[(k + 1) % 6]
        b = len(V)
        V += [pt(R * 0.985, h0, q0), pt(R * 0.985, h0, q1), pt(R * 0.985, h1, q1), pt(R * 0.985, h1, q0)]
        F.append([b, b + 1, b + 2, b + 3])
        U += [region('glow' if near else 'lattice', s, t) for s, t in ((0.02, 0.02), (0.98, 0.02), (0.98, 0.98), (0.02, 0.98))]
    out.append(geo.mesh('paper', V, F, MT['glow'], uv=U))
    if near:
        V, F = [], []
        for k in range(6):
            A, Z = [np.array(pt(R * 0.985, 0, q)) for q in (a[k], a[(k + 1) % 6])]
            m = (A + Z) / 2
            v, f = tracery(m, (Z - A) / np.linalg.norm(Z - A), m / np.linalg.norm(m), np.linalg.norm(Z - A), h0, h1)
            F += [[len(V) + j for j in g] for g in f]
            V += v
        out.append(geo.settint(geo.mesh('bars', V, F, MT['brass'], m=0.35), (0.42, 0.34, 0.28, 0)))
    # frame: corner posts, rims
    for q in a:
        out.append(geo.tube('post', [pt(R + 0.002, h0 - 0.012, q), pt(R + 0.002, h1 + 0.010, q)], 0.0075, MT['brass'], 5 if near else 3, m=0.35, caps=False))
        if near:
            out.append(geo.lathe('foot', [(0.0, -0.045), (0.011, -0.034), (0.011, -0.022), (0.007, -0.010)], MT['brass'], pt(R + 0.004, h0, q), 5, m=0.35))
    six = lambda prof, name: geo.lathe(name, prof, MT['brass'], (0, 0, 0), 6, m=0.35, angle=25)

    def turn(o):                                                            # lathe corners start at angle 0; the panels start at 30 degrees
        geo.xform(o, (0, 0, 0), 30)
        return geo.freeze(o)
    out.append(turn(six([(0.0, h0 - 0.020), (R * 0.55, h0 - 0.026), (R + 0.006, h0 - 0.018), (R + 0.014, h0 - 0.008), (R + 0.010, h0 + 0.006), (R - 0.006, h0 + 0.008)], 'rim0')))
    out.append(turn(six([(R - 0.006, h1 - 0.008), (R + 0.010, h1 - 0.004), (R + 0.012, h1 + 0.012), (R + 0.052, h1 + 0.020), (R + 0.056, h1 + 0.030), (R * 0.80, h1 + 0.066), (R * 0.42, h1 + 0.108), (R * 0.30, h1 + 0.118)], 'roof')))
    for q in a:                                                             # ribs that curl up at the corners
        rib = [pt(R * 0.34, h1 + 0.120, q), pt(R * 0.80, h1 + 0.074, q), pt(R + 0.040, h1 + 0.036, q), pt(R + 0.074, h1 + 0.040, q), pt(R + 0.088, h1 + 0.062, q)]
        out.append(geo.tube('rib', rib, [0.006, 0.007, 0.008, 0.007, 0.003], MT['brass'], 4 if near else 3, m=0.35, caps=False))
    out.append(geo.lathe('crown', [(R * 0.34, h1 + 0.112), (R * 0.36, h1 + 0.124), (R * 0.22, h1 + 0.136), (0.014, h1 + 0.148), (0.022, h1 + 0.164), (0.017, h1 + 0.182), (0.005, h1 + 0.194), (0.004, h1 + 0.202)], MT['brass'], (0, 0, 0), 10 if near else 6, m=0.35, angle=50))
    # hanger: ring and red cord up to the purlin
    top = EY + 0.10 - p[1]
    th = np.linspace(0, 2 * math.pi, 9)
    if near:
        out.append(geo.tube('ring', [(math.cos(t) * 0.017, h1 + 0.216 + math.sin(t) * 0.017, 0) for t in th], 0.0035, MT['brass'], 4, m=0.35, caps=False))
    out.append(geo.tube('rope', [(0, h1 + 0.230, 0), (0, top, 0)], 0.0065, MT['cord'], 6))
    out.append(geo.lathe('kn', [(0.004, -0.02), (0.017, -0.010), (0.019, 0.004), (0.010, 0.018), (0.004, 0.022)], MT['cord'], (0, h1 + 0.262, 0), 8, m=0.1))
    out += tassel(0, h0 - 0.022, 0, 0.19, 0.027, 10 if near else 7)
    yaw = (13, -8, 5, 17, -12, 9)[i]
    for o in out:
        geo.xform(o, p, yaw)
        geo.freeze(o)
    j = {}
    for o in out:
        j.setdefault(o.data.materials[0].name, []).append(o)
    for m, os_ in j.items():
        o = geo.join(os_, id + '_' + m)
        o.visible_shadow = m not in ('glow',)                     # the lamp inside shines through
        add(o, kind='dyn:' + id, fl=3 if m != 'glow' else 2)
    return id, {'pivot': [p[0], EY + 0.10, p[2]]}


# ---------------------------------------------------------------- screen, chest, letters, fan, censer

def folding_screen():
    px = np.array([-3.88, -3.47, -3.05, -2.63, -2.21, -1.79])
    pz = np.array([-2.56, -2.76, -2.52, -2.77, -2.50, -2.72])
    y0, y1 = 0.075, 1.775
    fw, ft = 0.030, 0.022
    for i in range(5):
        a, b = np.array([px[i], 0, pz[i]]), np.array([px[i + 1], 0, pz[i + 1]])
        d = (b - a) / np.linalg.norm(b - a)
        n = np.array([-d[2], 0, d[0]])
        n = n if n[2] > 0 else -n
        W = np.linalg.norm(b - a) - 0.008
        q = lambda s, y, k=0.0: a + d * (0.004 + s) + n * k + np.array([0, y, 0])
        sheet('panel', [q(fw * 0.8, y0 + fw * 0.8, 0.004), q(W - fw * 0.8, y0 + fw * 0.8, 0.004), q(W - fw * 0.8, y1 - fw * 0.8, 0.004), q(fw * 0.8, y1 - fw * 0.8, 0.004)], 'screen', 'gilt',
              sub=(i / 5 + 0.002, 0.002, (i + 1) / 5 - 0.002, 0.998), lms=0.9)
        sheet('back', [q(W, y0, -0.012), q(0, y0, -0.012), q(0, y1, -0.012), q(W, y1, -0.012)], 'banner', 'art', sub=(0.1, 0.1, 0.9, 0.5), lms=0.25)
        for s0, s1, ya, yb in ((0, fw, y0, y1), (W - fw, W, y0, y1), (fw, W - fw, y0, y0 + fw), (fw, W - fw, y1 - fw, y1)):        # lacquer frame
            V = [q(s0, ya, ft / 2 + 0.004), q(s1, ya, ft / 2 + 0.004), q(s1, yb, ft / 2 + 0.004), q(s0, yb, ft / 2 + 0.004), q(s0, ya, -ft / 2), q(s1, ya, -ft / 2), q(s1, yb, -ft / 2), q(s0, yb, -ft / 2)]
            o = geo.mesh('sf', V, [[0, 1, 2, 3], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]], MT['polish'])
            grain(o, 'y' if yb - ya > 0.5 else 'x')
            geo.settint(o, (0.55, 0.45, 0.42, 0))
            add(o, lms=0.7)
        for s in (0, 1):                                                    # brass corner mounts and feet
            for y in (y0, y1 - 0.085):
                s0 = -0.001 if s == 0 else W - 0.044
                up = y > 1
                V = [(s0, y), (s0 + 0.045, y), (s0 + 0.045, y + 0.085), (s0, y + 0.085)]
                if up:
                    V = [(s0, y + 0.085), (s0, y - 0.0), (s0 + 0.032 * (1 if s == 0 else 1), y + 0.0), (s0 + 0.045, y + 0.055), (s0 + 0.045, y + 0.085)] if s == 0 else [(s0 + 0.045, y + 0.085), (s0, y + 0.085), (s0, y + 0.055), (s0 + 0.013, y), (s0 + 0.045, y)]
                else:
                    V = [(s0, y), (s0 + 0.045, y), (s0 + 0.045, y + 0.030), (s0 + 0.032, y + 0.085), (s0, y + 0.085)] if s == 0 else [(s0, y), (s0 + 0.045, y), (s0 + 0.045, y + 0.085), (s0 + 0.013, y + 0.085), (s0, y + 0.030)]
                P3 = [q(x, yy, ft / 2 + 0.0065) for x, yy in V]
                o = geo.mesh('mount', P3, [list(range(5))], MT['brass'], m=0.35)
                if (geo.corners(o)[1] @ n).mean() < 0:
                    geo.edit(o, lambda bm: [f.normal_flip() for f in bm.faces])
                add(o, lms=0.6, fl=0)
        for s in (0.03, W - 0.03):
            c = q(s, 0)
            add(geo.box('foot', c - [0.016, 0, 0.012], c + [0.016, y0 + 0.002, 0.012], MT['brass'], bev=0.0, m=0.35), lms=0.4)


def place(objs, pos, yaw, **tags):
    for o in objs:
        geo.xform(o, pos, yaw)
        geo.freeze(o)
        add(o, **tags)


def chest():
    W, H, D = 0.86, 0.44, 0.46
    pos, yaw, y0 = (-2.40, 0, -1.62), 9, 0.075
    x, z = W / 2, D / 2
    q = []

    def sh(cs, reg, sub=(0, 0, 1, 1)):
        o = sheet('cs', cs, reg, 'art', sub=sub)
        O.pop()
        q.append(o)
    sh([(-x, y0, z), (x, y0, z), (x, y0 + H, z), (-x, y0 + H, z)], 'chest')
    sh([(x, y0, z), (x, y0, -z), (x, y0 + H, -z), (x, y0 + H, z)], 'chesttop', (0.42, 0, 0.98, 1))
    sh([(-x, y0, -z), (-x, y0, z), (-x, y0 + H, z), (-x, y0 + H, -z)], 'chesttop', (0.02, 0, 0.58, 1))
    lid = geo.box('lid', (-x - 0.012, y0 + H, -z - 0.012), (x + 0.012, y0 + H + 0.035, z + 0.012), MT['polish'], bev=0.010, seg=2, m=2, grain='x')
    grain(lid, 'x')
    geo.settint(lid, (0.42, 0.34, 0.32, 0))
    q.append(lid)
    seam = geo.box('seam', (-x - 0.003, y0 + H * 0.72, -z - 0.003), (x + 0.003, y0 + H * 0.72 + 0.006, z + 0.003), MT['polish'], bev=0, m=2)
    geo.settint(seam, (0.08, 0.07, 0.07, 0))
    q.append(seam)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y, h in ((y0 - 0.004, 0.075), (y0 + H - 0.052, 0.056)):
                a = np.array([sx * x, y, sz * z])
                q.append(geo.box('cm', a - [0.035 if sx > 0 else 0.0035, 0, 0.035 if sz > 0 else 0.0035], a + [0.0035 if sx > 0 else 0.035, h, 0.0035 if sz > 0 else 0.035], MT['brass'], bev=0.003, m=0.35))
            a = np.array([sx * (x - 0.05), 0, sz * (z - 0.045)])
            q.append(geo.lathe('foot', [(0.022, 0), (0.030, 0.012), (0.026, 0.035), (0.036, y0)], MT['brass'], tuple(a), 8, m=0.35))
    # lock plate and drop handles
    lp = geo.lathe('lock', [(0.058, 0), (0.060, 0.005), (0.050, 0.008), (0.022, 0.009), (0.020, 0.018), (0.0, 0.020)], MT['brass'], (0, 0, 0), 14, m=0.35, angle=40)
    geo.xform(lp, (0, y0 + H * 0.70, z), 0, 1, (90, 0))
    q.append(lp)
    q.append(geo.box('hasp', (-0.012, y0 + H * 0.70 - 0.09, z + 0.012), (0.012, y0 + H * 0.70 + 0.02, z + 0.020), MT['brass'], bev=0.003, m=0.35))
    for s in (-1, 1):
        t = np.linspace(math.pi, 2 * math.pi, 8)
        q.append(geo.tube('hd', [(s * x * 0.60 + math.cos(k) * 0.050, y0 + H * 0.42 + math.sin(k) * 0.036, z + 0.016) for k in t], 0.0055, MT['brass'], 5, m=0.35))
        for k in (-1, 1):
            r = geo.lathe('ro', [(0.014, 0), (0.012, 0.006), (0.006, 0.018), (0, 0.020)], MT['brass'], (0, 0, 0), 7, m=0.35)
            geo.xform(r, (s * x * 0.60 + k * 0.050, y0 + H * 0.42, z), 0, 1, (90, 0))
            q.append(r)
    top = y0 + H + 0.035
    # letters
    r = np.random.default_rng(9)
    y = top
    for i, (lx, lz, a) in enumerate(((0.20, 0.07, 82), (0.21, 0.065, 97), (0.19, 0.075, 88), (0.215, 0.06, 74), (0.20, 0.08, 91))):
        h = r.uniform(0.006, 0.011)
        q += letter(i % 3, (lx, y, lz), a, h)
        y += h
    q += letter(1, (0.335, top + 0.001, 0.13), 38, 0.007)
    q += letter(0, (0.03, top + 0.001, 0.145), -24, 0.006)
    # the route map slides over the front edge
    def bend(s, t, p):
        d = (1 - t) * 0.30
        flat = max(0.0, 0.17 - d)
        over = max(0.0, d - 0.17)
        x_ = -0.40 + 0.42 * s + 0.05 * (t - 0.5)
        return (x_, top + 0.002 + 0.004 * math.sin(s * 7) * (1 - min(1, over * 9)) - max(0.0, over - 0.012) * 0.98, z + 0.013 - flat + min(over, 0.012) + 0.010 * math.sin(over * 14) * (1 + 0.6 * math.sin(s * 5)))
    m = sheet('map', [(0, 0, 0)] * 4, 'chart', 'art', 7, 10, bend)
    O.pop()
    q.append(m)
    q += fan((-0.19, top, -0.075), 0.315)
    place(q, pos, yaw, lms=0.9)


def letter(k, p, yaw, h, w=0.105, d=0.225):
    b = geo.box('letter', (-w / 2, 0, -d / 2), (w / 2, h, d / 2), MT['art'], bev=0, m=1)
    me = b.data
    pos, nr = geo.corners(b)
    uv = np.array([region('letter%d' % k, 0.03 + 0.94 * (x / w + 0.5), 0.02 + 0.96 * (0.5 - z / d)) if n[1] > 0.5 else region('letter0', 0.03 + 0.04 * (z / d + 0.5), 0.965) for (x, y, z), n in zip(pos, nr)], np.float32)
    me.uv_layers['UV'].data.foreach_set('uv', uv.ravel())
    geo.settint(b, lambda p_, n_: np.stack([np.where(n_[:, 1] > 0.5, 1.0, 0.75)] * 3 + [0 * p_[:, 0]], 1))
    geo.xform(b, p, yaw, 1, tuple(RNG.normal(0, 0.8, 2)))
    geo.freeze(b)
    return [b]


def fan(p, R, a0=9, a1=171, n=22, r0=0.42):
    """Open pleated war fan on a small stand, facing +z"""
    V, F, U = [], [], []
    th = np.radians(np.linspace(a1, a0, n * 2 + 1))
    for i, t in enumerate(th):
        k = 0.0085 * (1 if i % 2 else -1)
        for r, z in ((r0, k * 0.55), (1.0, k)):
            V.append((p[0] + math.cos(t) * R * r, p[1] + 0.085 + math.sin(t) * R * r, p[2] + z))
    tr = math.radians
    for i in range(n * 2):
        F.append([i * 2, (i + 1) * 2, (i + 1) * 2 + 1, i * 2 + 1])
        for j, r in ((i, r0), (i + 1, r0), (i + 1, 1.0), (i, 1.0)):
            U.append(region('fan', 0.5 + math.cos(th[j]) * 0.5 * r * 0.985, math.sin(th[j]) * r * 0.985))
    out = [geo.mesh('fan', V, F, MT['art'], uv=U, tint=(1, 1, 1, 0))]
    if (geo.corners(out[0])[1][:, 2]).mean() < 0:
        geo.edit(out[0], lambda bm: [f.normal_flip() for f in bm.faces])
    for i in range(0, n * 2 + 1, 2):                                        # sticks
        t = th[i]
        g = i in (0, n * 2)
        a = np.array([p[0], p[1] + 0.085, p[2]]) + [0, 0, 0.0022 * (1 if i % 4 else -1)]
        d = np.array([math.cos(t), math.sin(t), 0])
        s = np.array([-d[1], d[0], 0])
        L = R * (1.0 if g else r0 + 0.04)
        w0, w1 = (0.0075, 0.013) if g else (0.0045, 0.0075)
        b = a - d * 0.025
        e = a + d * L
        z = np.array([0, 0, 0.011 if g else 0.002])
        o = geo.mesh('stick', [b - s * w0 + z, b + s * w0 + z, e + s * w1 + z, e - s * w1 + z, b - s * w0 - z, b + s * w0 - z, e + s * w1 - z, e - s * w1 - z],
                     [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]] if g else [[0, 3, 2, 1], [4, 5, 6, 7]], MT['polish'], m=2, tint=(0.75, 0.6, 0.55, 0))
        if (geo.corners(o)[1][:4, 2]).mean() < 0:
            geo.edit(o, lambda bm: [f.normal_flip() for f in bm.faces])
        out.append(o)
    r = geo.lathe('rivet', [(0.015, -0.016), (0.016, 0.0), (0.013, 0.014), (0.006, 0.018), (0, 0.019)], MT['brass'], (0, 0, 0), 10, m=0.35, angle=50)
    geo.xform(r, (p[0], p[1] + 0.085, p[2]), 0, 1, (90, 0))
    geo.freeze(r)
    out.append(r)
    for s in (-1, 1):                                                       # stand
        out.append(geo.box('fs', (p[0] + s * 0.035 - 0.007, p[1], p[2] - 0.055), (p[0] + s * 0.035 + 0.007, p[1] + 0.072, p[2] + 0.045), MT['polish'], bev=0.003, m=2))
    out.append(geo.box('fs', (p[0] - 0.075, p[1], p[2] - 0.045), (p[0] + 0.075, p[1] + 0.014, p[2] + 0.040), MT['polish'], bev=0.004, m=2))
    return out


CENSER = (-1.32, 0, -1.92)


def censer():
    """Bronze incense burner on a tall lacquer stand"""
    x, _, z = CENSER
    top = 0.62
    q = []
    s = geo.box('stt', (-0.165, top, -0.165), (0.165, top + 0.026, 0.165), MT['polish'], bev=0.008, seg=2, m=2, grain='x')
    grain(s, 'x')
    q.append(s)
    b = geo.box('stb', (-0.140, top - 0.060, -0.140), (0.140, top, 0.140), MT['polish'], bev=0.004, m=2, grain='x')
    grain(b, 'x')
    q.append(b)
    for sx in (-1, 1):
        for sz in (-1, 1):
            q.append(roundgrain(geo.tube('leg', [(sx * 0.125, top - 0.03, sz * 0.125), (sx * 0.142, top * 0.72, sz * 0.142), (sx * 0.118, top * 0.30, sz * 0.118), (sx * 0.150, 0.0, sz * 0.150)], [0.017, 0.015, 0.012, 0.017], MT['polish'], 6), 3))
    q.append(geo.box('shelf', (-0.115, 0.17, -0.115), (0.115, 0.185, 0.115), MT['polish'], bev=0.003, m=2))
    for o in q:
        geo.settint(o, (0.62, 0.42, 0.38, 0))
    y = top + 0.026
    a = np.arange(3) * 2 * math.pi / 3 + 0.4
    for t in a:
        q.append(geo.tube('cl', [(math.sin(t) * 0.062, y, math.cos(t) * 0.062), (math.sin(t) * 0.058, y + 0.026, math.cos(t) * 0.058), (math.sin(t) * 0.066, y + 0.055, math.cos(t) * 0.066)], [0.012, 0.008, 0.015], MT['brass'], 6, m=0.35))
    q.append(geo.lathe('bowl', [(0.0, y + 0.030), (0.050, y + 0.036), (0.086, y + 0.062), (0.095, y + 0.092), (0.086, y + 0.118), (0.076, y + 0.126), (0.080, y + 0.134), (0.094, y + 0.138), (0.094, y + 0.146), (0.074, y + 0.148)], MT['brass'], (0, 0, 0), 20, m=0.35, angle=45))
    q.append(geo.lathe('lid', [(0.082, y + 0.146), (0.080, y + 0.158), (0.060, y + 0.184), (0.032, y + 0.198), (0.014, y + 0.202), (0.017, y + 0.214), (0.024, y + 0.226), (0.016, y + 0.243), (0.0, y + 0.250)], MT['brass'], (0, 0, 0), 20, m=0.35, angle=45))
    for s_ in (-1, 1):
        t = np.linspace(-0.4, math.pi + 0.4, 8)
        q.append(geo.tube('ear', [(s_ * (0.086 + math.sin(k) * 0.026), y + 0.118 - math.cos(k) * 0.030 + 0.012, 0) for k in t], 0.0070, MT['brass'], 6, m=0.35))
    for t in np.arange(6) * math.pi / 3:                                     # smoke slots, dark
        c = np.array([math.sin(t) * 0.064, y + 0.180, math.cos(t) * 0.064])
        o = geo.lathe('slot', [(0.0105, 0.0), (0.0, 0.0012)], MT['polish'], (0, 0, 0), 6, m=1, tint=(0.03, 0.03, 0.03, 0))
        geo.xform(o, tuple(c), math.degrees(t), 1, (52, 0))
        q.append(o)
    place(q, CENSER, 18, lms=0.8)
    return [x, y + 0.235, z]


# ---------------------------------------------------------------- weapon stand on the right

def rack():
    z = -2.72
    x0, x1 = 1.30, 2.50
    for x in (x0, x1):
        up = geo.sweep('up', [(-0.028, -0.036), (0.028, -0.036), (0.028, 0.036), (-0.028, 0.036)], [(x, 0.05, z), (x, 0.7, z), (x, 1.30, z), (x, 1.42, z - 0.03)], MT['polish'], m=2, up=(0, 0, 1))
        grain(up, 'y')
        add(up)
        f = geo.sweep('ft', [(-0.032, 0.0), (0.032, 0.0), (0.028, 0.060), (-0.028, 0.060)], [(x, 0.0, z - 0.27), (x, 0.012, z - 0.16), (x, 0.02, z), (x, 0.012, z + 0.16), (x, 0.0, z + 0.27)], MT['polish'], m=2)
        grain(f, 'z')
        add(f)
        for zz in (z - 0.27, z + 0.27):
            add(geo.box('fc', (x - 0.036, 0, zz - 0.02), (x + 0.036, 0.066, zz + 0.02), MT['brass'], bev=0.006, m=0.35), lms=0.6)
        add(geo.lathe('fin', [(0.034, 1.405), (0.040, 1.42), (0.030, 1.435), (0.022, 1.445), (0.030, 1.470), (0.016, 1.498), (0, 1.505)], MT['brass'], (x, 0, z - 0.03), 10, m=0.35, angle=50), lms=0.6)
        for y in (0.46, 0.80, 1.14):                                        # padded cradle hooks
            h = [(x, y - 0.045, z + 0.02), (x, y - 0.052, z + 0.075), (x, y - 0.035, z + 0.115), (x, y + 0.012, z + 0.128)]
            add(geo.tube('hk', h, [0.013, 0.012, 0.011, 0.008], MT['brass'], 7, m=0.35), lms=0.6)
    for y, h in ((0.10, 0.05), (1.255, 0.055)):
        beam('rr', (x0 + 0.028, y, z - 0.018), (x1 - 0.028, y + h, z + 0.018), 'polish', 'x', 0.006)
    pn = sheet('rp', [(x0 + 0.03, 0.155, z), (x1 - 0.03, 0.155, z), (x1 - 0.03, 0.37, z), (x0 + 0.03, 0.37, z)], 'chest', 'art', sub=(0.0, 0.28, 1.0, 0.74), lms=0.7)
    sheet('rp2', [(x1 - 0.03, 0.155, z - 0.01), (x0 + 0.03, 0.155, z - 0.01), (x0 + 0.03, 0.37, z - 0.01), (x1 - 0.03, 0.37, z - 0.01)], 'chesttop', 'art', sub=(0.0, 0.28, 1.0, 0.74), lms=0.3)
    zz = z + 0.085
    needle(1.92, 1.145, zz)
    spindle(1.86, 0.800, zz)
    mallet(1.88, 0.462, zz)


def turned(name, prof, m, y, z, seg=12, mm=0.35, angle=45, tint=None):
    """Turned part lying along x: prof = [(x, radius)...]"""
    o = geo.lathe(name, [(r, x) for x, r in prof], MT[m], (0, 0, 0), seg, m=mm, angle=angle)
    geo.xform(o, (0, y, z), 0, 1, (0, 90))
    geo.freeze(o)
    if tint:
        geo.settint(o, tint)
    return o


def needle(x, y, z):
    """Long ink-needle rifle: gold pen nib, indigo barrel with gold bands, brass scope, dark stock"""
    q = []
    q.append(turned('barrel', [(-0.62, 0.0), (-0.62, 0.016), (-0.60, 0.0175), (-0.05, 0.021), (0.02, 0.024), (0.02, 0.0)], 'polish', 0, 0, 12, 1.0, 45, (0.12, 0.14, 0.42, 0)))
    for bx, w, r in ((-0.655, 0.035, 0.0215), (-0.60, 0.018, 0.0225), (-0.36, 0.016, 0.0235), (-0.07, 0.022, 0.0265), (0.0, 0.05, 0.029)):
        q.append(turned('band', [(bx - w / 2, r - 0.004), (bx - w / 2 + 0.003, r), (bx, r * 1.05), (bx + w / 2 - 0.003, r), (bx + w / 2, r - 0.004)], 'brass', 0, 0, 12))
    nib = [(-0.835, 0.0), (-0.80, 0.0045), (-0.76, 0.013), (-0.72, 0.020), (-0.69, 0.018), (-0.665, 0.014)]
    q.append(turned('nib', nib, 'brass', 0, 0, 10))
    V = [(0.02, 0.020), (0.02, -0.026), (0.17, -0.034), (0.21, -0.115), (0.25, -0.118), (0.245, -0.045), (0.36, -0.052), (0.55, -0.105), (0.565, 0.006), (0.38, 0.002), (0.23, 0.022)]
    f = [(vx, vy, 0.016) for vx, vy in V] + [(vx, vy, -0.016) for vx, vy in V]
    n = len(V)
    st = geo.mesh('stock', f, [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)], MT['polish'])
    geo.fix_outside(st)
    geo.bevel(st, 0.007, 1)
    grain(st, 'x')
    geo.settint(st, (0.95, 0.72, 0.62, 0))
    q.append(st)
    q.append(geo.box('butt', (0.553, -0.108, -0.019), (0.575, 0.010, 0.019), MT['brass'], bev=0.005, m=0.35))
    q.append(turned('scope', [(-0.045, 0.0), (-0.045, 0.024), (-0.02, 0.025), (0.0, 0.017), (0.10, 0.017), (0.12, 0.021), (0.155, 0.021), (0.155, 0.0)], 'polish', 0.066, 0, 12, 1.0, 45, (0.3, 0.25, 0.22, 0)))
    for bx, r in ((-0.045, 0.0265), (0.005, 0.0195), (0.095, 0.0195), (0.153, 0.023)):
        q.append(turned('sb', [(bx - 0.008, r - 0.003), (bx - 0.006, r), (bx + 0.006, r), (bx + 0.008, r - 0.003)], 'brass', 0.066, 0, 12))
    for bx in (0.02, 0.085):
        q.append(geo.box('sm', (bx - 0.008, 0.018, -0.008), (bx + 0.008, 0.050, 0.008), MT['brass'], bev=0.002, m=0.35))
    t = np.linspace(0, 2 * math.pi, 9)
    q.append(geo.tube('guard', [(0.125 + math.cos(k) * 0.030, -0.052 + math.sin(k) * 0.024, 0) for k in t], 0.0035, MT['brass'], 5, m=0.35, caps=False))
    q.append(geo.lathe('vial', [(0.0, -0.105), (0.018, -0.102), (0.022, -0.085), (0.020, -0.050), (0.011, -0.040), (0.011, -0.026)], MT['polish'], (-0.03, 0, 0), 10, m=1, tint=(0.35, 0.10, 0.75, 0)))
    for yy in (-0.095, -0.046):
        q.append(geo.lathe('vb', [(0.021, yy - 0.004), (0.0245, yy), (0.021, yy + 0.004)], MT['brass'], (-0.03, 0, 0), 10, m=0.35))
    q += tassel(-0.36, -0.018, 0.0, 0.10, 0.016, 7, knot=False)
    place(q, (x, y, z), 0, lms=0.8)


def gearwheel(c, r, n, w=0.010):
    """Small brass gear facing +z"""
    V, F = [], []
    m = n * 4
    for k, z in ((0, 0), (1, w)):
        for i in range(m):
            t = 2 * math.pi * i / m
            q = r * (1.0 if i % 4 in (0, 1) else 0.84)
            V.append((c[0] + math.cos(t) * q, c[1] + math.sin(t) * q, c[2] + z))
    V.append((c[0], c[1], c[2] + w * 1.25))
    F += [[i, (i + 1) % m, (i + 1) % m + m, i + m] for i in range(m)]
    F += [[i + m, (i + 1) % m + m, 2 * m] for i in range(m)]
    o = geo.mesh('gear', V, F, MT['brass'], m=0.35)
    return [o, geo.xform(geo.lathe('hub', [(r * 0.34, 0), (r * 0.30, w * 0.7), (r * 0.12, w), (0, w * 1.1)], MT['brass'], (0, 0, 0), 8, m=0.35), (c[0], c[1], c[2] + w), 0, 1, (90, 0))]


def spindle(x, y, z):
    """Repeating crossbow with folded lacquer-paper crane wings, laid flat so the wings show"""
    q = []
    st = geo.box('body', (-0.24, -0.020, -0.018), (0.26, 0.020, 0.018), MT['polish'], bev=0.006, m=2, grain='x')
    grain(st, 'x')
    geo.settint(st, (1.0, 0.70, 0.60, 0))
    q.append(st)
    for bx, w in ((-0.235, 0.022), (-0.10, 0.018), (0.075, 0.018), (0.25, 0.030)):
        q.append(geo.box('bb', (bx - w / 2, -0.026, -0.023), (bx + w / 2, 0.026, 0.024), MT['brass'], bev=0.004, m=0.35))
    q.append(turned('dart', [(-0.36, 0.0), (-0.345, 0.004), (-0.31, 0.0065), (0.16, 0.0065), (0.16, 0.0)], 'cord', 0.0, 0.028, 6, 1.0, 45, (2.6, 32.0, 40.0, 0)))
    V = [(0.17, -0.014), (0.235, -0.014), (0.275, -0.150), (0.262, -0.172), (0.205, -0.162)]
    f = [(vx, vy, 0.015) for vx, vy in V] + [(vx, vy, -0.015) for vx, vy in V]
    n = len(V)
    g = geo.mesh('grip', f, [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)], MT['polish'])
    geo.fix_outside(g)
    grain(g, 'y')
    geo.settint(g, (1.0, 0.70, 0.60, 0))
    q.append(g)
    for k in range(4):
        c = np.array([0.215 + 0.011 * k, -0.060 - 0.020 * k, 0])
        q.append(geo.box('wr', c - [0.034, 0.008, 0.019], c + [0.034, 0.008, 0.019], MT['cord'], bev=0, m=1))
    for s_ in (1, -1):
        W = [np.array(v) for v in ((-0.155, s_ * 0.016, 0.020), (0.100, s_ * 0.020, 0.016), (0.215, s_ * 0.245, 0.004), (-0.010, s_ * 0.205, 0.022), (0.040, s_ * 0.110, 0.052), (0.150, s_ * 0.120, 0.022))]
        F = [[0, 1, 4], [1, 5, 4], [5, 2, 4], [2, 3, 4], [3, 0, 4]]
        w = geo.mesh('wing', W, F if s_ > 0 else [f_[::-1] for f_ in F], MT['lacq'], m=0.45, tint=(1.15, 1.0, 1.0, 0))
        q.append(w)
        bk = geo.mesh('wingb', [v * [1, 1, 0] + [0, 0, -0.004] for v in W], [f_[::-1] for f_ in F] if s_ > 0 else F, MT['lacq'], m=0.45, tint=(0.6, 0.5, 0.5, 0))
        q.append(bk)
        for path in ([W[0], W[3], W[2]], [W[0], W[4], W[2]], [W[1], W[5], W[2]]):
            q.append(geo.tube('edge', path, 0.0030, MT['brass'], 4, m=0.35, caps=False))
        q.append(geo.lathe('tip', [(0.0, -0.014), (0.011, -0.010), (0.011, 0.010), (0.0, 0.014)], MT['brass'], tuple(W[2]), 7, m=0.35))
        q.append(geo.tube('string', [W[2], np.array([0.165, s_ * 0.012, 0.026])], 0.0022, MT['cord'], 4, caps=False))
        nk = [np.array(v) for v in ((-0.150, s_ * 0.012, 0.022), (-0.215, s_ * 0.042, 0.026), (-0.245, s_ * 0.108, 0.022), (-0.268, s_ * 0.128, 0.020))]
        q.append(geo.tube('neck', nk, [0.016, 0.012, 0.009, 0.013], MT['lacq'], 5, m=0.45))
        q.append(geo.tube('beak', [nk[3], nk[3] + [-0.030, -s_ * 0.008, 0], nk[3] + [-0.078, -s_ * 0.026, 0]], [0.010, 0.0075, 0.001], MT['brass'], 5, m=0.35))
    q += gearwheel((0.020, 0.0, 0.052), 0.044, 14)
    q += gearwheel((0.092, 0.006, 0.030), 0.028, 10)
    place(q, (x, y, z), 0, lms=0.8)


def mallet(x, y, z):
    """Bell-striker mallet: bronze head on a long wrapped shaft"""
    q = [roundgrain(geo.tube('shaft', [(-0.72, 0, 0), (-0.2, 0.002, 0), (0.3, -0.002, 0), (0.70, 0, 0)], [0.017, 0.018, 0.018, 0.016], MT['polish'], 10), 2)]
    geo.settint(q[0], (1.2, 0.85, 0.7, 0))
    for a, b in ((-0.36, -0.12), (0.18, 0.40)):
        q.append(geo.tube('wrap', [(a, 0, 0), (b, 0, 0)], 0.0215, MT['cord'], 10))
        for c in (a, b):
            q.append(turned('wb', [(c - 0.010, 0.019), (c - 0.007, 0.0245), (c + 0.007, 0.0245), (c + 0.010, 0.019)], 'brass', 0, 0, 10))
    q.append(turned('pommel', [(0.69, 0.016), (0.70, 0.024), (0.725, 0.026), (0.745, 0.016), (0.752, 0.0)], 'brass', 0, 0, 10))
    h = geo.lathe('head', [(0.0, -0.150), (0.050, -0.150), (0.062, -0.140), (0.064, -0.115), (0.054, -0.100), (0.054, 0.100), (0.064, 0.115), (0.062, 0.140), (0.050, 0.150), (0, 0.150)], MT['brass'], (-0.66, 0, 0), 16, m=0.35, angle=40)
    q.append(h)
    place(q, (x + 0.02, y, z), 0, lms=0.8)


# ---------------------------------------------------------------- edge of the terrace

def rail():
    P_ = np.array(RAIL, float)
    for (a, b) in zip(P_[:-1], P_[1:]):
        L = np.linalg.norm(b - a)
        d = (b - a) / L
        n = max(1, int(round(L / 2.6)))
        for i in range(n):                                                  # kerb timbers, butt-jointed
            p, q = a + d * (L * i / n + 0.003), a + d * (L * (i + 1) / n - 0.003)
            o = bar('kerb', (p[0], 0.055 + RNG.normal(0, 0.002), p[1]), (q[0], 0.055 + RNG.normal(0, 0.002), q[1]), 0.19, 0.15, 'timber', k=0.12, lms=0.9)
            geo.bevel(o, 0.012, 1)
        m = max(1, int(round(L / 1.02)))
        for i in range(m + 1):
            p = a + d * L * i / m
            if i == m and not np.allclose(b, P_[-1]):
                continue
            lampy = any(abs(p[0] - l[0]) + abs(p[1] - l[2]) < 0.45 for l in POSTL)
            if lampy:
                continue
            o = geo.box('rp', (p[0] - 0.036, 0.12, p[1] - 0.036), (p[0] + 0.036, 0.60, p[1] + 0.036), MT['timber'], bev=0.006, m=2, grain='y')
            grain(o, 'y')
            shades(o, 0.15)
            add(o, lms=0.6)
            add(geo.lathe('rc', [(0.052, 0.60), (0.050, 0.618), (0.024, 0.636), (0.0, 0.642)], MT['brass'], (p[0], 0, p[1]), 7, m=0.35, angle=40), lms=0.5)
        for y, r in ((0.505, 0.026), (0.300, 0.018)):
            k = [a + d * t for t in np.linspace(0, L, max(2, int(L / 1.6)))]
            o = roundgrain(geo.tube('rt', [(c[0], y + RNG.normal(0, 0.003), c[1]) for c in k], r, MT['timber'], 7), 5)
            add(o, lms=0.6)
    for i, p in enumerate(POSTL):
        raillamp(p, (4, -7, 24, 48)[i])


def raillamp(p, yaw):
    """Square brass lamp on the kerb: lit paper behind a few bars, hipped roof, finial"""
    y, k0 = 0.50, 1.55                                                      # drawn small, put up larger
    w, h0, h1 = 0.098, -0.125, 0.125
    q = [geo.box('lb', (-0.135, 0.125 - y, -0.135), (0.135, 0.165 - y, 0.135), MT['timber'], bev=0.008, m=2),
         geo.lathe('ls', [(0.105, 0.160 - y), (0.112, 0.180 - y), (0.060, 0.205 - y), (0.048, 0.245 - y), (0.066, 0.300 - y), (0.125, h0 - 0.030), (0.135, h0 - 0.020), (0.135, h0 - 0.002), (0, h0 - 0.002)], MT['brass'], (0, 0, 0), 4, m=0.35, angle=30)]
    geo.xform(q[1], (0, 0, 0), 45)
    for k in range(4):
        a = k * math.pi / 2
        d, s = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
        r = w - 0.010
        o = sheet('lp', [d * r - s * r + [0, h0, 0], d * r + s * r + [0, h0, 0], d * r + s * r + [0, h1, 0], d * r - s * r + [0, h1, 0]], 'glow', 'lamp', sub=(0.03, 0.03, 0.97, 0.97))
        O.pop()
        q.append(o)
        B4 = []                                                              # a cross bar high up, one below, one upright between them
        for x0, x1, y0, y1 in ((-w, w, 0.066, 0.075), (-w, w, -0.080, -0.071), (-0.0045, 0.0045, -0.071, 0.066), (-w, w, h1 - 0.016, h1), (-w, w, h0, h0 + 0.014)):
            B4 += [d * w + s * x0 + [0, y0, 0], d * w + s * x1 + [0, y0, 0], d * w + s * x1 + [0, y1, 0], d * w + s * x0 + [0, y1, 0]]
        q.append(geo.mesh('lx', B4, [[4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3] for i in range(5)], MT['brass'], m=0.35))
        q.append(geo.box('lc', d * w + s * w + [-0.009, h0 - 0.004, -0.009], d * w + s * w + [0.009, h1 + 0.004, 0.009], MT['brass'], bev=0, m=0.35))
    rf = geo.lathe('lr', [(w * 1.30, h1 - 0.004), (w * 1.36, h1 + 0.010), (w * 2.02, h1 + 0.020), (w * 2.06, h1 + 0.032), (w * 1.25, h1 + 0.072), (w * 0.48, h1 + 0.118), (w * 0.34, h1 + 0.124)], MT['brass'], (0, 0, 0), 4, m=0.35, angle=25)
    geo.xform(rf, (0, 0, 0), 45)
    q.append(rf)
    q.append(geo.lathe('lf', [(0.034, h1 + 0.118), (0.036, h1 + 0.130), (0.018, h1 + 0.140), (0.026, h1 + 0.162), (0.012, h1 + 0.186), (0, h1 + 0.192)], MT['brass'], (0, 0, 0), 8, m=0.35))
    b = geo.xform(geo.box('lbk', (-0.23, -0.02, -0.23), (0.23, 0.128, 0.23), MT['stone'], bev=0.014, m=1.0), (p[0], 0, p[2]), yaw)          # block under the lamp
    shades(geo.freeze(b), 0.1)
    add(b, lms=0.7)
    for o in q:
        geo.freeze(o)
    for o in q:
        geo.xform(o, p, yaw, k0)
        geo.freeze(o)
        o.visible_shadow = o.data.materials[0].name not in ('lamp',)
        add(o, lms=0.7 if o.data.materials[0].name != 'lamp' else 0.2, fl=2)


def glitter():
    """The long golden paths that lamps lay over wet planks come from ripples much finer than a board. The mirror of the game shows one image per board only, so
    help it along: strips of lamp light that hang low in front of every rail lamp and face straight down. Eyes above the deck never see them, the mirror does,
    and the cupped boards break them up like everything else."""
    r = np.random.default_rng(31)
    V, F, U = [], [], []
    eye, y = np.array([0.85, 4.3]), 0.46                                       # under the lowest eye there is (0.6)
    for x, _, z in POSTL:
        a = np.array([x, z])
        d = eye - a
        L = np.linalg.norm(d)
        d /= L
        s, end = 0.22, min(5.0, L - 5.0)
        while s < end:
            t = s / end
            w, l = (0.42 - 0.22 * t) * r.uniform(0.55, 1.0), r.uniform(0.050, 0.095)
            c = a + d * s + [r.normal(0, 0.015 + 0.05 * t), 0]
            F.append([len(V) + i for i in range(4)])
            V += [(c[0] - w / 2, y, c[1] - l / 2), (c[0] + w / 2, y, c[1] - l / 2), (c[0] + w / 2, y, c[1] + l / 2), (c[0] - w / 2, y, c[1] + l / 2)]
            U += [region('glow', q, 0.42) for q in (0.3, 0.7, 0.7, 0.3)]
            s += l + r.uniform(0.0, 0.055) * (0.25 + 3.4 * t * t + t)
    o = geo.mesh('glitter', V, F, MT['path'], uv=U)
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + k, False)                                      # neither the bake nor the pictures know about them
    add(o, lm='none', fl=2)


# ---------------------------------------------------------------- right wing: column, beam, banner

GX, GZ = 4.72, -3.90
RIGHT = Eave((GX - 1.40, EY, GZ + 1.40), (1, 0, 0), (0, 0, -1), 4.2, 3.6)


def gate():
    """Corner of the other wing: same carpentry, in shadow"""
    y1 = 2.62
    column(GX, GZ, y1, 0.185, 20, 0.80, True, 7)
    beam('lintel', (GX + 0.10, y1, GZ - 0.12), (8.2, y1 + 0.27, GZ + 0.12), 'lacq', 'x', 0.014, 0.06, lms=0.8)
    beam('lintel', (GX - 0.12, y1, -6.4), (GX + 0.12, y1 + 0.27, GZ + 0.10), 'lacq', 'z', 0.014, 0.06, lms=0.7)
    beam('head', (GX - 0.42, y1 + 0.03, GZ - 0.10), (GX + 0.12, y1 + 0.24, GZ + 0.10), 'lacq', 'x', 0.02, 0.05)
    beam('head', (GX - 0.10, y1 + 0.03, GZ - 0.10), (GX + 0.10, y1 + 0.24, GZ + 0.42), 'lacq', 'z', 0.02, 0.05)
    add(geo.box('cap', (GX - 0.46, y1 + 0.02, GZ - 0.11), (GX - 0.39, y1 + 0.25, GZ + 0.11), MT['brass'], bev=0.012, m=0.35))
    add(geo.box('cap', (GX - 0.11, y1 + 0.02, GZ + 0.39), (GX + 0.11, y1 + 0.25, GZ + 0.46), MT['brass'], bev=0.012, m=0.35))
    for x in (GX + 0.22,):
        add(geo.box('shoe', (x - 0.035, y1 + 0.012, GZ - 0.126), (x + 0.035, y1 + 0.258, GZ + 0.126), MT['brass'], bev=0.006, m=0.35), lms=0.7)
    # purlins, brackets, roof
    for p in ([(GX - 0.5, 3.24, GZ + 0.50), (8.2, 3.24, GZ + 0.50)], [(GX - 0.50, 3.24, GZ + 0.5), (GX - 0.50, 3.24, -6.4)]):
        add(geo.tube('purlin', p, 0.062, MT['lacq'], 9, m=0.6), lms=0.5)
        (x0, y, z0), (x1, _, z1) = p                                             # board between the rafters, else the sky shines through over the purlin
        o = geo.mesh('gap', [(x0, y + 0.03, z0), (x1, y + 0.03, z1), (x1, y + 0.24, z1), (x0, y + 0.24, z0)], [[0, 1, 2, 3], [3, 2, 1, 0]], MT['lacq'], m=0.8, tint=(0.40, 0.36, 0.42, 0))
        add(o, lm='none')
    n0 = len(O)
    bracket(0, 0, 0, 1.0)
    bracket(0, 1.6, 0, 1.0)
    for o in O[n0:]:
        geo.xform(o, (GX, y1 + 0.27, GZ), -90)                              # arms reach towards the camera
        geo.freeze(o)
    roof(RIGHT, (3.2, 2.6))
    roofing(RIGHT)
    # silk banner on a brass rod under the lintel
    x0, x1, yb, L, z = 5.10, 5.66, 2.54, 1.66, GZ + 0.10
    add(roundgrain(geo.tube('rod', [(x0 - 0.07, yb, z), (x1 + 0.07, yb, z)], 0.013, MT['polish'], 7), 1), lms=0.5)
    for x in (x0 - 0.07, x1 + 0.07):
        s = 1 if x > x0 else -1
        add(turned('rk', [(x - 0.018, 0.010), (x - 0.010, 0.021), (x + 0.010, 0.021), (x + 0.018, 0.010)], 'brass', yb, z, 8), lms=0.4)
        add(geo.tube('rh', [(x - s * 0.10, yb, z), (x - s * 0.10, y1 + 0.02, z + 0.01)], 0.004, MT['cord'], 4, caps=False), lms=0.3)
    b = geo.grid('banner', lambda u, v: (x0 + u * (x1 - x0), yb - 0.012 - (1 - v) * L, z + 0.015 + 0 * u), 8, 18, MT['silk'])
    geo.drape(b, lambda p: p[:, 1] > yb - 0.02, 40, wind=(0.35, 0, 0.55), stiff=14, seed=3)
    n = len(b.data.loops)
    uv = np.empty(n * 2, np.float32)
    b.data.uv_layers['UV'].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    b.data.uv_layers['UV'].data.foreach_set('uv', np.array([region('banner', 0.01 + 0.98 * u, 0.01 + 0.98 * v) for u, v in uv], np.float32).ravel())
    geo.wind(b, lambda p, n_: np.clip((yb - p[:, 1]) / L, 0, 1) ** 1.3)
    geo.shade(b, 180)
    add(b, lms=0.8, fl=2)


def knot():
    """Red rope around the second column with a large tied knot and two tassels"""
    x, z = XC, ZC[1]
    r = 0.185 + 0.004
    q = []
    for k in range(3):
        t = np.linspace(0, 2 * math.pi, 21)
        q.append(geo.tube('rw', [(x + math.sin(a) * (r + 0.010), 1.93 + k * 0.024 + 0.003 * math.sin(a * 2 + k), z + math.cos(a) * (r + 0.010)) for a in t], 0.0125, MT['cord'], 6, caps=False))
    # the knot hangs on the side that faces the terrace and the camera
    a = math.radians(48)
    d, s = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
    c = np.array([x, 1.80, z]) + d * (r + 0.050)
    pt = lambda u, v, w=0.0: c + s * u + np.array([0, v, 0]) + d * w
    th = np.linspace(0, 2 * math.pi, 49)
    q.append(geo.tube('kt', [pt(0.105 * math.cos(2 * t) * math.cos(t) + 0.0 * t, 0.115 * math.cos(2 * t) * math.sin(t), 0.012 * math.sin(4 * t)) for t in th], 0.0120, MT['cord'], 6, caps=False))
    q.append(geo.tube('kt2', [pt(0.052 * math.cos(t), 0.052 * math.sin(t), 0.014 * math.cos(4 * t)) for t in np.linspace(0, 2 * math.pi, 25)], 0.0110, MT['cord'], 6, caps=False))
    q.append(geo.lathe('kc', [(0.0, -0.026), (0.020, -0.020), (0.026, 0.0), (0.020, 0.020), (0.0, 0.026)], MT['cord'], tuple(pt(0, 0, 0.006)), 8))
    q.append(geo.tube('kr', [pt(0, 0.10), c + np.array([0, 0.16, 0]) - d * 0.030], 0.0110, MT['cord'], 6))
    for u, L, y in ((-0.034, 0.30, -0.10), (0.036, 0.34, -0.12)):
        q.append(geo.tube('kd', [pt(u * 0.4, -0.05), pt(u, y)], 0.0085, MT['cord'], 6))
        p = pt(u, y + 0.02)
        q += tassel(p[0], p[1], p[2], L, 0.036, 11)
    for o in q:
        add(o, lms=0.7)


# ---------------------------------------------------------------- maple behind the rail, fallen leaves

def maple_tree():
    r = np.random.default_rng(23)
    base = np.array([-5.0, -1.2, -7.9])
    items, wood = [], []
    greyb = (0.55, 0.50, 0.50, 0)

    def limb(p, d, rad, L, dep, reach):
        pts = [p]
        for i in range(5):
            d = d + r.normal(0, 0.16, 3) + np.array([0.05, 0.05 if dep < 1 else -0.02, 0.02]) * (1 if dep else 0.3)
            d /= np.linalg.norm(d)
            pts.append(pts[-1] + d * L / 5)
        o = roundgrain(geo.tube('br', pts, np.linspace(rad, rad * 0.55, 6), MT['timber'], (7, 5, 3, 3)[dep], caps=False), dep)
        geo.settint(o, greyb)
        wood.append(o)
        if dep < reach:
            for k in range(3 if dep else 4):
                a = r.normal(0, 1, 3) * [1.0, 0.35, 0.8] + d * 0.9 + np.array([0.35, 0.10, 0.25])
                a /= np.linalg.norm(a)
                limb(pts[-1 - (k % 3) * (1 if dep else 1)], a, rad * 0.55, L * r.uniform(0.62, 0.80), dep + 1, reach)
        if dep >= reach - 1:
            for i in range(2, 6):
                for k in range(2 if dep == reach else 1):
                    e = pts[i]
                    dr = d * 0.6 + r.normal(0, 0.55, 3) * [1, 0.45, 1]
                    dr /= np.linalg.norm(dr)
                    fc = np.array([0.25, 0.75, 0.75]) + r.normal(0, 0.38, 3)
                    s = r.uniform(0.62, 0.86)
                    t = r.uniform(0.70, 1.25)
                    items.append(dict(cell='spray%d' % r.integers(0, 2), w=s * 0.655, h=s, pos=e - dr * 0.05, dir=dr, face=fc, tint=(t, t * r.uniform(0.75, 1.25), t), bend=0.10))
    limb(base, np.array([0.16, 1.0, 0.10]), 0.125, 3.0, 0, 3)
    # one long branch reaches out over the terrace edge towards the middle of the picture
    p = np.array([-3.6, 2.55, -7.2])
    pts = [p]
    d = np.array([0.93, 0.30, 0.20])
    for i in range(9):
        d = d + np.array([0.02, -0.055, 0.0]) + r.normal(0, 0.07, 3)
        d /= np.linalg.norm(d)
        pts.append(pts[-1] + d * 0.36)
    o = roundgrain(geo.tube('arm', pts, np.linspace(0.040, 0.008, 10), MT['timber'], 6, caps=False), 9)
    geo.settint(o, greyb)
    wood.append(o)
    for i in range(1, 10):
        for k in range(3):
            dr = (pts[i] - pts[i - 1]) / 0.36 * 0.5 + r.normal(0, 0.55, 3) * [1, 0.5, 0.8]
            dr /= np.linalg.norm(dr)
            s = r.uniform(0.52, 0.74)
            t = r.uniform(0.75, 1.25)
            items.append(dict(cell='spray%d' % r.integers(0, 2), w=s * 0.655, h=s, pos=pts[i], dir=dr, face=np.array([0.2, 0.7, 0.8]) + r.normal(0, 0.35, 3), tint=(t, t, t), bend=0.10))
    w = geo.join(wood, 'maplewood')
    add(w, lms=0.35, fl=2)
    leaves('maple', items, puff=((-4.2, 2.6, -7.8), 0.35))


def leaves(name, items, puff=None, **tags):
    """cards.place expects cells whose picture stands upright; our sprays grow from left to right, so turn their coordinates"""
    P_, F, U, C, W, k = [], [], [], [], [], 0
    for it in items:
        u0, v0, u1, v1 = REG[it['cell']]
        side = it['cell'] in ('spray0', 'spray1')
        up = np.asarray(it['dir'], float)
        up /= np.linalg.norm(up)
        f = np.asarray(it['face'], float)
        r = np.cross(up, f)
        r /= max(np.linalg.norm(r), 1e-6)
        f = np.cross(r, up)
        w, h, b = it['w'], it['h'], it.get('bend', 0.1)
        nx, ny = it.get('n', (1, 2))
        for j in range(ny + 1):
            for i in range(nx + 1):
                s, t = i / nx, j / ny
                P_.append(np.asarray(it['pos'], float) + r * ((s - 0.5) * w) + up * (t * h) - f * (b * h * t * t))
        for j in range(ny):
            for i in range(nx):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                F.append([k + b_ * (nx + 1) + a_ for a_, b_ in q])
                for a_, b_ in q:
                    s, t = a_ / nx, b_ / ny
                    U.append((u0 + (u1 - u0) * t, v0 + (v1 - v0) * s) if side else (u0 + (u1 - u0) * s, v0 + (v1 - v0) * t))
                    W.append(it.get('w0', 0.35) + (1 - it.get('w0', 0.35)) * t)
                    C.append(it.get('tint', (1, 1, 1)))
        k += (nx + 1) * (ny + 1)
    o = geo.mesh(name, P_, F, MT['leaf'], uv=U, smooth=180)
    geo.settint(o, lambda p, n: np.concatenate([np.array(C, np.float32), np.zeros((len(C), 1), np.float32)], 1))
    geo.wind(o, np.clip(np.array(W, np.float32), 0, 1))
    if puff:
        c, a = np.asarray(puff[0], float), puff[1]
        P_ = np.array(P_)
        d = P_ - c
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        me = o.data
        n = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('normal', n)
        n = n.reshape(-1, 3)
        d = np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1)
        n = np.where((n * d).sum(1, keepdims=True) < 0, -n, n) * (1 - a) + d * a
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        me.normals_split_custom_set_from_vertices(n.tolist())
    return add(o, lm='point', **{'fl': 2, **tags})


def fallen():
    """Wet maple leaves on the boards: thick along the rail and the sill, few where people walk"""
    r = np.random.default_rng(31)
    items = []
    spots = [(r.uniform(-1.9, 2.8), -6.0 + abs(r.normal(0, 0.45))) for _ in range(26)] + [(r.uniform(-3.05, -1.5), r.uniform(-4.4, 1.2)) for _ in range(14)] + \
            [(r.uniform(-1.6, 4.5), r.uniform(-4.8, 1.3)) for _ in range(20)] + [(0.95, 0.72), (-0.82, 0.55), (1.45, 0.15), (0.55, 1.08), (-1.15, 1.02)]
    for x, z in spots:
        if math.hypot(x, z) < 0.55:
            continue
        a = r.uniform(0, 2 * math.pi)
        s = r.uniform(0.075, 0.120)
        up = np.array([math.cos(a), 0, math.sin(a)])
        t = r.uniform(0.26, 0.58)
        items.append(dict(cell='leaf%d' % r.integers(0, 4), w=s * 0.95, h=s, pos=np.array([x, 0.0045 + r.uniform(0, 0.002), z]) - up * s / 2, dir=up + [0, r.uniform(0.02, 0.42), 0], face=np.array([r.normal(0, 0.12), 1, r.normal(0, 0.12)]),
                          tint=(t, t * r.uniform(0.7, 1.6), t), bend=r.uniform(-0.16, 0.02), w0=0.0, n=(1, 1)))
    o = leaves('fallen', items, lms=1.0)
    geo.wind(o, 0.0)
    geo.tag(o, fl=0)


# ---------------------------------------------------------------- a person to judge the light

def dummy():
    g = MT['grey']
    q = [geo.lathe('d', [(0.0, 1.35), (0.10, 1.36), (0.165, 1.42), (0.20, 1.47), (0.12, 1.53), (0.058, 1.56), (0.056, 1.60), (0.075, 1.64), (0.098, 1.72), (0.092, 1.79), (0.05, 1.835), (0, 1.845)], g, (0, 0, 0), 24, angle=180)]
    q.append(geo.lathe('d', [(0.0, 0.82), (0.175, 0.83), (0.180, 0.92), (0.145, 1.08), (0.165, 1.25), (0.185, 1.38), (0.12, 1.46), (0.0, 1.47)], g, (0, 0, 0), 24, angle=180))
    for s in (-1, 1):
        q.append(geo.tube('d', [(s * 0.09, 0.90, 0), (s * 0.115, 0.5, 0.01), (s * 0.13, 0.08, -0.01)], [0.088, 0.062, 0.045], g, 14))
        q.append(geo.box('d', (s * 0.13 - 0.045, 0, -0.08), (s * 0.13 + 0.045, 0.08, 0.17), g, bev=0.02, seg=2))
        q.append(geo.tube('d', [(s * 0.19, 1.42, 0), (s * 0.29, 1.15, 0.0), (s * 0.31, 0.90, 0.06)], [0.058, 0.043, 0.032], g, 12))
    q.append(geo.mesh('beak', [(-0.05, 1.70, 0.08), (0.05, 1.70, 0.08), (0, 1.78, 0.085), (0, 1.60, 0.24)], [[0, 1, 3], [1, 2, 3], [2, 0, 3]], g))
    o = geo.join(q, 'dummy')
    geo.shade(o, 60)
    geo.tag(o, kind='skip')
    return o


# ---------------------------------------------------------------- world

def world():
    return K.world(CACHE)


def build():
    t0 = time.time()
    rend.reset()
    textures()
    materials()
    deck()
    gallery()
    dyn = dict(lantern(i, p) for i, p in enumerate(LAN))
    folding_screen()
    chest()
    smoke = censer()
    rack()
    rail()
    glitter()
    gate()
    knot()
    maple_tree()
    fallen()
    if os.path.exists(os.path.join(mat.OUT, K.FAR)):
        add(K.far_sheet())
    lights()
    n = sum(geo.tris(o) for o in O if o.get('kind', 'static') not in ('skip', 'occluder'))
    by = {}
    for o in O:
        if o.get('kind', 'static') not in ('skip', 'occluder'):
            by[o.name.split('.')[0]] = by.get(o.name.split('.')[0], 0) + geo.tris(o)
    print('built %d objects, %d tris, %.1f s' % (len(O), n, time.time() - t0))
    print('  '.join('%s %d' % k for k in sorted(by.items(), key=lambda k: -k[1])[:26]), flush=True)
    return dyn, smoke


def look(names, w=780, h=360, spp=16, name=None):
    d = dummy()
    os.makedirs(os.path.join(TMP, 'look'), exist_ok=True)
    for k in names:
        d.hide_render = k in ('left', 'rack', 'eave', 'gate', 'screen')
        p, l = VIEWS[k]
        t = time.time()
        rend.shot(os.path.join(TMP, name % k if name else 'look/%s.jpg' % k), p, l, 44, w, h, spp, EXPOSURE)
        print('look', k, round(time.time() - t, 1), flush=True)
    geo.remove(d)


# ---------------------------------------------------------------- bake and export

GRID = {'o': [-4.2, 0.15, -5.4], 'd': [0.6, 0.6, 0.6], 'n': [14, 5, 16]}


def save_maps(res, base, qa=76, qs=74):
    """Light map and sun mask under the names the loader treats as such (lm.. and sun..). The evening sky casts such soft shadows that the
    mask needs only half the size."""
    L = res['L']
    rng = max(1.3, float(np.percentile(L[res['ok']].max(-1), 99.6)))
    a = img.save_jpg(os.path.join(mat.OUT, base, 'lm_lobby.jpg'), np.power(np.clip(L / rng, 0, 1), 1 / 2.2), qa, 2)
    n = res['S'].shape[0] // 2
    b = img.save_jpg(os.path.join(mat.OUT, base, 'sun_lobby.jpg'), img.resize(res['S'].astype(np.float32), (n, n)), qs, 0)
    print('[bake] lm_lobby.jpg %.0f KB (range %.2f), sun_lobby.jpg %.0f KB' % (a / 1024, rng, b / 1024))
    return {'img': base + '/lm_lobby.jpg', 'range': round(rng, 4)}, {'img': base + '/sun_lobby.jpg'}


# thin or tiny things, one light value each: hundreds of slivers in the light map would cost more than all the rest of it
ONE = {'fr', 'dr', 'dp', 'stick', 'rivet', 'rw', 'kt', 'kt2', 'kc', 'kr', 'kd', 'kn', 'wr', 'wrap', 'cord', 'fringe', 'fs', 'neck', 'rh', 'slot', 'grip', 'dart', 'eavetiles', 'letter', 'map', 'leg', 'body',
       'scope', 'stock', 'string', 'vial', 'rod', 'ear', 'tc', 'hk', 'bw', 'sm', 'lc', 'foot', 'mount'}

EYES = np.array([[x, y, z] for x in (-0.9, 2.2) for y in (0.6, 2.4) for z in (0.8, 5.3)])     # no camera ever leaves this box
_all_faces = bake._faces


def seen_faces(o, dg):
    """What bake.Layout asks for, without the triangles that turn their back on every possible camera (and on its mirror image in the deck).
    The light is still baked with the complete objects."""
    out = []
    moving = bake.kind(o) != 'static'
    for p in _all_faces(o, dg):
        if p['mat'] and not mat.REG[p['mat']].get('two'):
            a = p['pos'].reshape(-1, 3, 3)
            n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
            E = np.concatenate([EYES, EYES * [1, -1, 1]]) if int(o.get('fl', 2)) & 2 else EYES
            d = E[None] - a.mean(1)[:, None]
            d /= np.linalg.norm(d, axis=-1, keepdims=True)
            k = np.repeat(((d * n[:, None]).sum(-1) > (-0.35 if moving else 0.0)).any(1), 3)
            if not k.any():
                continue
            for q in ('pos', 'nrm', 'uv', 'tint', 'wind'):
                p[q] = p[q][k]
        out.append(p)
    return out


def aim_points(lay):
    """Metal and lamp paper get one light value per piece. bake.Layout measures it in the middle, which for a ring around a column is inside the
    wood: measure in front of the side that faces the camera instead."""
    cen, nor, org, ex, ey = lay.cards
    j = 0
    for p in lay.parts:
        if p['lm'] != 'point' or p['luv'] is None:
            continue
        n = int(p['part'].max()) + 1
        if p['mat'] != 'leaf':
            a = p['pos'].reshape(-1, 3, 3)
            c, m = a.mean(1), np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
            ar = np.linalg.norm(m, axis=1)
            m /= np.maximum(ar[:, None], 1e-12)
            d = np.array([0.8, 1.9, 4.4]) - c
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            s = (m * d).sum(1) + 0.15 * ar / ar.max()
            for i in range(n):
                k = np.nonzero(p['part'] == i)[0]
                k = k[np.argmax(s[k])]
                cen[j + i], nor[j + i] = c[k] + m[k] * 0.03, m[k] * 100
        j += n
    lay.cards = (cen, nor, org, ex, ey)


_add_mesh = sfa.add_mesh
TEXELS = {'deck': 1024, 'timber': 1024, 'polish': 1024, 'art': 1024, 'gilt': 1024, 'silk': 1024, 'glow': 1024, 'lamp': 1024, 'leaf': 512, 'lacq': 512, 'far': 8192}


def packed_mesh(w, m, tri, pos, nrm, tan=None, uv=None, luv=None, col=None, extra=None, name='', flags=0, **k):
    """sfa.add_mesh with no more precision than the eye can use: positions to 0.5 mm, light map places to a quarter texel, pictures to a third of a
    pixel. The steps are powers of two of the file's own units: their low bits stay zero and pack away."""
    def coarse(v, unit, want, top):
        """v in units of the file, rounded to the largest power of two of them that is finer than want; the outermost values stay (they set the scale)"""
        q = 2 ** int(max(0, math.floor(math.log2(max(want / unit, 1)))))
        v = np.round(v)
        return np.where(np.abs(v) >= top - 1, v, np.clip(np.round(v / q) * q, -top, top))
    pos = np.asarray(pos, np.float64)
    lo = pos.min(0)
    u = float(max((pos.max(0) - lo).max(), 1e-6)) / 65535
    pos = lo + coarse((pos - lo) / u, u, 0.0011 if flags & 4 == 0 else 0.00025, 65535) * u
    if luv is not None:
        luv = np.array(luv, np.float64)
        luv[:, 1] = 1 - luv[:, 1]
        luv = np.round(luv * 65535 / 16) * 16 / 65535
        luv[:, 1] = 1 - luv[:, 1]
    uv = np.array(uv, np.float64)
    if name == 'cord':                                                                # plain colour: no picture, no grain
        uv[:] = 0
    else:
        uv[:, 1] = 1 - uv[:, 1]
        o = np.floor((uv.min(0) + uv.max(0)) / 2)
        u = float(max(np.abs(uv - o).max(), 1e-6)) / 32767
        uv = o + coarse((uv - o) / u, u, (1.0 if name in ('brass', 'stone', 'tile') else 0.34) / TEXELS.get(name, 256), 32767) * u
        uv[:, 1] = 1 - uv[:, 1]
    if name in ('cord', 'leaf', 'glow', 'lamp', 'far'):
        tan = np.tile([[1.0, 0, 0, 1]], (len(pos), 1))
    elif name in ('brass', 'stone', 'tile'):                                          # grain without a direction: any vector along the surface will do
        n = np.asarray(nrm, np.float64)
        tan = np.where(np.abs(n[:, :1]) < 0.72, [[1.0, 0, 0, 1]], [[0, 0, 1.0, 1]])
    return _add_mesh(w, m, tri, pos, nrm, tan, uv, luv, col, extra=extra, name=name, flags=flags, **k)


def white_sheet(lay, res):
    """The far picture is lit by an even white light: write it over its place in the maps"""
    for p in lay.parts:
        if p['mat'] != 'far':
            continue
        for k, v in (('L', 1.0), ('S', 0.0)):
            n = res[k].shape[0]
            x0, y0 = np.floor(p['luv'].min(0) * n).astype(int) - 2
            x1, y1 = np.ceil(p['luv'].max(0) * n).astype(int) + 2
            res[k][max(0, n - y1):n - y0, max(0, x0):x1] = v
            print('[bake] far sheet in %s: %d x %d texels' % (k, x1 - x0, y1 - y0))


GARDEN = ((-2.7, 1.5, -6.7), (2.3, 0.95, 0.30))                                       # a lamp in the garden behind the folding screen, felt only by the maple


def leaf_light(lay, L):
    """The baker measures leaves lying flat under the sky. Thin leaves glow with every lamp around them, also with those below: add that light spray by spray"""
    cen, nor, org, ex, ey = lay.cards
    n, j, q = L.shape[0], 0, []
    lamps = [(p, C_LAN) for p in LAN] + [(KEY, C_KEY), GARDEN]
    for p in lay.parts:
        if p['lm'] != 'point' or p['luv'] is None:
            continue
        m = int(p['part'].max()) + 1
        for i in range(j, j + m) if p['mat'] == 'leaf' else ():
            if cen[i][1] < 0.8:                                                        # fallen leaves lie flat indeed
                continue
            e = sum(np.array(c) * 0.32 / max(float(((cen[i] - np.array(a)) ** 2).sum()), 0.5) for a, c in lamps)
            a, b = np.minimum(org[i], org[i] + ex + ey), np.maximum(org[i], org[i] + ex + ey)
            x0, y0, x1, y1 = [int(round(v * n)) for v in (*a, *b)]
            L[n - max(y1, y0 + 1):n - y0, x0:max(x1, x0 + 1)] += e
            q.append(e[0])
        j += m
    print('[bake] %d leaf sprays, lamp light %.2f to %.2f' % (len(q), min(q), max(q)))


def layout_mark(lay):
    """All light map coordinates in one row: two builds whose marks agree can share one baked light"""
    return np.concatenate([np.asarray(p['luv'], np.float32) for p in lay.parts if p['luv'] is not None])


def same_light(lay, old):
    """Does the light baked for the layout with the mark `old` fit this one? The deck may be cut into other boards as long as its place in the map stays"""
    P = [p for p in lay.parts if p['luv'] is not None]
    more, i = len(old) - sum(len(p['luv']) for p in P), 0
    for p in P:
        deck = p['mat'] == 'deck'
        a, b = np.asarray(p['luv'], np.float32), old[i:i + len(p['luv']) + (more if deck else 0)]
        i += len(b)
        if not len(b) or (not deck and len(a) != len(b)):
            return False
        d = max(np.abs(a.min(0) - b.min(0)).max(), np.abs(a.max(0) - b.max(0)).max()) if deck else np.abs(a - b).max()
        if d > 1.5 / 1024:
            print('[bake] %s has moved by %.1f texels in the light map' % (p['obj'].name, d * 1024))
            return False
    return i == len(old)


def scene_doc(dyn, smoke):
    """Everything of the scene file that is not a mesh or a map"""
    r2 = lambda v: [round(float(x), 4) for x in v]
    # four lights glint on still things at a time and equals cancel each other out: let the three lanterns in the middle lead
    li = [{'p': r2(p), 'c': r2(np.array(C_LAN) * (1.0 if i in (1, 2, 3) else 0.6)), 'r': 4.6, 'fl': 0.10} for i, p in enumerate(LAN)] + [{'p': r2(p), 'c': r2(C_RAIL), 'r': 5.0, 'fl': 0.12} for p in POSTL] + [{'p': r2(KEY), 'c': r2(C_KEY), 'r': 10.0, 'fl': 0.0}]
    gl = [{'p': r2(p), 'size': 1.05, 'c': [0.34, 0.145, 0.045], 'r': 0.16} for p in LAN] + [{'p': r2(p), 'size': 0.80, 'c': [0.28, 0.115, 0.035], 'r': 0.13} for p in POSTL]
    em = [{'kind': 'smoke', 'p': r2(smoke)}, {'kind': 'mist', 'rate': 0.45}] + [{'kind': 'drip', 'p': r2(LEFT.edge(t) + [0, -0.02, 0])} for t in (-0.02, -1.35, -2.90, -4.45, -6.10)]
    env = {'sunDir': r2(np.array(SUN[0]) / np.linalg.norm(SUN[0])), 'sunCol': r2(SUN[1]), 'sky': r2(ENV_SKY), 'ground': r2(ENV_GROUND), 'fog': K.FOG, 'exposure': EXPOSURE,
           'grade': {'sat': 1.0, 'con': 1.0, 'tint': [1, 1, 1], 'vig': 0.22}, 'wind': [0.9, 0.4]}
    pv = {k: {'pivot': v['pivot'], 'kind': 'lantern', 'mass': 0.8, 'len': round(float(v['pivot'][1] - LAN[int(k[7:])][1]), 4), 'r': 0.15} for k, v in dyn.items()}
    return env, li, gl, em, pv


ENV_SKY, ENV_GROUND = (0.115, 0.140, 0.215), (0.050, 0.042, 0.040)


def make(quick, dry=False, spp=0):
    """Bake the light and write lobby.bin with its maps"""
    t0 = time.time()
    dyn, smoke = build()
    world()
    env, li, gl, em, pv = scene_doc(dyn, smoke)
    bake._faces, sfa.add_mesh = seen_faces, packed_mesh
    for o in O:
        if bake.kind(o) == 'static' and (o.data.materials[0].name in ('brass', 'glow', 'lamp') or o.name.split('.')[0] in ONE) and o.get('lm') != 'none':
            geo.tag(o, lm='point')
    lay = bake.Layout([o for o in O], size=1024, pad=2, sun_mult=1)
    by = {}
    for q in lay.parts:
        k = q['obj'].name.split('.')[0]
        by[k] = by.get(k, 0) + len(q['pos']) // 3
    print('seen: %d tris   ' % sum(by.values()) + '  '.join('%s %d' % k for k in sorted(by.items(), key=lambda k: -k[1])[:40]), flush=True)
    aim_points(lay)
    f, mark = os.path.join(CACHE, 'bake.npz'), layout_mark(lay)
    old = np.load(f) if dry and os.path.exists(f) else None
    if old is not None and 'mark' in old.files and same_light(lay, old['mark']):      # nothing moved since the last bake: use its light again
        res = {k: old[k].astype(np.float32) for k in ('L', 'S', 'probes', 'psun')}
        res['ok'], res['grid'] = old['ok'], GRID
        print('[bake] light of the last bake')
    elif dry:                                                                          # even light, to look at shapes and materials in the game
        n = GRID['n'][0] * GRID['n'][1] * GRID['n'][2]
        res = {'L': np.full((1024, 1024, 3), 0.22, np.float32), 'ok': np.ones((1024, 1024), bool), 'S': np.zeros((1024, 1024), np.float32), 'probes': np.full((n, 6, 3), 0.22), 'psun': np.ones(n), 'grid': GRID}
    else:
        res = bake.light(lay, sun=SUN, spp=spp or (16 if quick else 48), sun_spp=8 if quick else 16, grid=GRID)
        res['S'] = np.clip(rend.denoise_map(np.repeat(res['S'][..., None], 3, 2).astype(np.float32))[..., 0], 0, 1)
        np.savez_compressed(f, L=res['L'].astype(np.float16), S=res['S'].astype(np.float16), ok=res['ok'], probes=res['probes'].astype(np.float32), psun=res['psun'].astype(np.float32), mark=mark)
    white_sheet(lay, res)
    leaf_light(lay, res['L'])
    res['probes'] = np.minimum(res['probes'], 2.2)                                    # right beside a lamp
    bake.save_maps = save_maps
    doc = bake.export('lobby', lay, res, env, base='sub/core', macro={'img': MACRO[0], 'rect': MACRO[1]}, sky=K.SKY, lights=li, glows=gl, pivots=pv, emit=em, cells=1, name='lobby.bin',
                      extra={'eye': [0.4, 1.35, 1.2]})
    ph.licence(os.path.join(GAME, 'docs', 'licences', 'lobby.json'))
    size = 0
    for f in sorted(os.listdir(os.path.join(mat.OUT, 'sub/core'))):
        if 'lobby' in f:
            n = os.path.getsize(os.path.join(mat.OUT, 'sub/core', f))
            size += n
            print('   %-22s %6.1f KB' % (f, n / 1024))
    print('lobby files together %.3f MB (budget 1.1), %.0f s' % (size / 1048576, time.time() - t0), flush=True)
    return lay, res, doc


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'look'
    if mode == 'tex':
        textures(True)
    elif mode == 'sky':
        K.build(CACHE, mat.OUT, 'draft' in sys.argv)
        ph.licence(os.path.join(GAME, 'docs', 'licences', 'lobby.json'))
    elif mode == 'mist':
        K.compose(CACHE, mat.OUT)
        ph.licence(os.path.join(GAME, 'docs', 'licences', 'lobby.json'))
    elif mode == 'look':
        build()
        world()
        look(sys.argv[2:] or ['lobby'])
    elif mode == 'dry':
        make(True, True)
    elif mode in ('draft', 'final'):
        if not os.path.exists(os.path.join(CACHE, 'pano.npy')):
            K.build(CACHE, mat.OUT, mode == 'draft')
        lay, res, doc = make(mode == 'draft', spp=int(sys.argv[2]) if len(sys.argv) > 2 else 0)
        bake.preview(lay, res, SUN)
        look(['lobby'], 780, 360, 12, 'look/baked_%s.jpg')
    elif mode == 'pictures':
        build()
        world()
        look(sys.argv[2:] or ['lobby', 'style', 'results', 'left', 'rack', 'person'], 936, 432, 32, 'final_%s.jpg')
