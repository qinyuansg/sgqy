"""The solid bits of the effect atlas, modelled and rendered: stone chips, crumbs, shards, paper scraps, petals, leaves, gold leaf,
fibres, splinters, feathers and folded cranes. One render of a 16 x 4 table of cells gives colour (with occlusion), normal and opacity.

The picture plane is x right, y up, z towards the viewer (game axes); every bit fills a cell of size 1 around its centre.
"""
import math

import bpy
import bmesh  # only exists once bpy is loaded
import numpy as np
from mathutils import Vector, noise

from ff import rend

F = np.float32


def ns(p, f, seed=0.0, o=3):
    """fractal noise -1..1 at the points p (n, 3)"""
    out = np.zeros(len(p), F)
    a = 1.0
    for _ in range(o):
        out += np.array([noise.noise(Vector((float(q[0] * f + seed), float(q[1] * f - seed * 1.7), float(q[2] * f + seed * .6)))) for q in p], F) * a
        f *= 2.1
        a *= .5
    return out


def matte():
    m = bpy.data.materials.new('bit')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o, d, c = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeBsdfDiffuse'), nt.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'c'
    nt.links.new(c.outputs[0], d.inputs[0])
    nt.links.new(d.outputs[0], o.inputs[0])
    return m


class Table:
    def __init__(self, cols, rows):
        self.cols, self.rows, self.cells = cols, rows, {}
        self.mat = matte()

    def put(self, v, f, col, cx, cy, smooth=False, size=.92, rot=None, fit=True):
        """v (n, 3), faces, colours (n, 3) or one value, centre of the cell (cx, cy) counted from the upper left"""
        v = np.asarray(v, F).copy()
        if rot is not None:
            v = v @ np.asarray(rot, F).T
        if fit:
            lo, hi = v.min(0), v.max(0)
            v = (v - (lo + hi) / 2) * (size / max(hi[0] - lo[0], hi[1] - lo[1]))
        v[:, 0] += cx
        v[:, 1] += self.rows - cy
        me = bpy.data.meshes.new('bit')
        me.from_pydata([(float(a), float(-c), float(b)) for a, b, c in v], [], [tuple(int(i) for i in q) for q in f])
        c = np.ones((len(v), 4), F)
        c[:, :3] = np.asarray(col, F).reshape(-1, 1) if np.ndim(col) == 1 else col
        at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.clip(c, 0, 1).ravel())
        me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
        me.materials.append(self.mat)
        me.update()
        bpy.context.scene.collection.objects.link(bpy.data.objects.new('bit', me))

    def render(self, px, spp):
        """(rows * px, cols * px): colour, normal, opacity"""
        sc = bpy.context.scene
        sc.render.film_transparent = True
        rend.world_color((1, 1, 1), 1.0)
        rend.camera((self.cols / 2, self.rows / 2, 30), (self.cols / 2, self.rows / 2, 0), ortho=self.rows)
        f = rend.frame(self.cols * px, self.rows * px, spp, denoise=False)
        a = f['alpha']
        rgb = f['rgb'] / np.maximum(a, 1e-3)[..., None]
        n = f['normal']
        n = np.stack([n[..., 0], n[..., 1], -n[..., 2]], -1) / np.maximum(a, 1e-3)[..., None]     # this pass is in camera space
        return np.clip(rgb, 0, 1), np.clip(n, -1, 1), a


def euler(x, y, z):
    x, y, z = (math.radians(q) for q in (x, y, z))
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return rz @ rx @ ry


def hull(p):
    bm = bmesh.new()
    for q in p:
        bm.verts.new([float(x) for x in q])
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[g for g in set(r['geom_interior'] + r['geom_unused']) if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    return bm


def bm_out(bm):
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    v = np.array([q.co[:] for q in bm.verts], F)
    f = [[q.index for q in p.verts] for p in bm.faces]
    bm.free()
    return v, f


# ------------------------------------------------------------------ the bits

def chip(rng, flat=.55, pts=13, rough=.085):
    """Flake broken off stone: flat conchoidal faces, one sharp edge, fine grain on the fractures"""
    p = rng.standard_normal((pts, 3))
    p /= np.linalg.norm(p, axis=1)[:, None]
    p *= np.array([1, rng.uniform(.55, .85), flat]) * rng.uniform(.75, 1.05, (pts, 1))
    bm = hull(p)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=.03, segments=1, affect='EDGES')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(2):
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    v, f = bm_out(bm)
    s = float(rng.random() * 50)
    v = v * (1 + rough * ns(v, 2.6, s, 2)[:, None] + rough * .55 * ns(v, 9, s, 2)[:, None])
    c = .74 + .16 * ns(v, 4, s + 9, 3) + .16 * ns(v, 17, s, 1)
    return v, f, c


def crumb(rng, lumps=5, rough=.16, fine=5.0):
    """Clump of plaster or packed snow"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    v, f = bm_out(bm)
    c = rng.standard_normal((lumps, 3)) * .42
    r = rng.uniform(.42, .8, lumps)
    # union of balls seen from the centre, rounded
    d = np.zeros(len(v), F)
    for i in range(lumps):
        b = v @ c[i]
        k = np.maximum(b * b - (c[i] @ c[i]) + r[i] ** 2, 0)
        d = np.maximum(d, b + np.sqrt(k)) if i else b + np.sqrt(k)
    s = float(rng.random() * 50)
    v = v * (np.maximum(d, .3) * (1 + rough * ns(v, 2.4, s, 4) + rough * .35 * ns(v, fine * 2, s, 2)))[:, None]
    return v, f, .86 + .06 * ns(v, 6, s, 2)


def grid(nu, nv):
    u, w = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv), indexing='ij')
    i = np.arange(nu * nv).reshape(nu, nv)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    return u.ravel().astype(F), w.ravel().astype(F), f


def cut(v, f, keep, *more):
    """Drop the vertices outside an outline"""
    f = f[keep[f].all(1)]
    idx = np.unique(f)
    new = np.full(len(v), -1)
    new[idx] = np.arange(len(idx))
    return (v[idx], new[f]) + tuple(m[idx] for m in more)


def solidify(v, f, col, th, edge=1.0):
    """Give a sheet thickness; the broken edge gets its own colour"""
    bm = bmesh.new()
    lay = bm.verts.layers.float.new('c')
    vs = [bm.verts.new([float(x) for x in q]) for q in v]
    for q, k in zip(vs, col):
        q[lay] = float(k)
    for q in f:
        bm.faces.new([vs[i] for i in q])
    rim = [e for e in bm.edges if e.is_boundary]
    r = bmesh.ops.extrude_edge_only(bm, edges=rim)
    nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for q in nv:
        q.co.z -= th
        q[lay] = edge
    bm.verts.ensure_lookup_table()
    c = np.array([q[lay] for q in bm.verts], F)
    v, f = bm_out(bm)
    return v, f, c


def shard(rng):
    """Sherd of a glazed jar: curved, polygonal, pale where it broke"""
    u, w, f = grid(130, 130)
    n = int(rng.integers(3, 6))
    a = np.sort(rng.random(n) * .7 + np.arange(n)) / n * 2 * np.pi
    d = rng.uniform(.52, .8, n)
    keep = np.ones(len(u), bool)
    wob = .02 * ns(np.stack([u, w, u * 0], 1), 6, float(rng.random() * 50), 2)
    for i in range(n):
        keep &= u * math.cos(a[i]) + w * math.sin(a[i]) + wob < d[i]
    z = -.30 * u * u + .02 * w * w
    c = .66 + .06 * ns(np.stack([u, w, z], 1), 4, 3, 2) + np.where(np.abs(w - .22) < .05, -.22, 0)
    v, f, c = cut(np.stack([u, w, z], 1), f, keep, c)
    return solidify(v, f, c, .16, 1.0)


def scrap(rng, kind):
    """Torn piece of mulberry paper: soft torn rim with fibres, a curl, sometimes an old crease or a brush stroke"""
    u, w, f = grid(170, 170)
    s = float(rng.random() * 90)
    asp = rng.uniform(.62, .95)
    n = int(rng.integers(3, 6))
    a = np.sort(rng.random(n) * .8 + np.arange(n)) / n * 2 * np.pi
    p = np.stack([u, w, u * 0], 1)
    tear = .05 * ns(p, 3.5, s, 3) + .03 * ns(p, 15, s, 2)
    keep = np.ones(len(u), bool)
    dist = np.full(len(u), 9, F)
    for i in range(n):
        q = rng.uniform(.6, .82) - (u * math.cos(a[i]) + w / asp * math.sin(a[i])) + tear
        keep &= q > 0
        dist = np.minimum(dist, q)
    b, t = rng.uniform(.25, .75), rng.random() * np.pi
    x = u * math.cos(t) + w * math.sin(t)
    z = b * x * x + .10 * ns(p, 1.3, s + 5, 2)
    if kind % 2:                                                # an old fold
        q = rng.uniform(-.2, .2)
        z += .55 * np.abs(u * math.sin(t) - w * math.cos(t) - q)
    c = .90 + .04 * ns(p, 9, s, 2) - .03 * np.clip(ns(p * np.array([1, 6, 1]), 5, s, 2), 0, 1)
    if kind % 3 == 0:                                           # part of a written character
        q = np.abs(w - .25 * np.sin(u * 2.2 + s) - .05) - .11 * (1 - u * .4)
        c = np.where(q < 0, .16 + .1 * np.clip(ns(p * np.array([1, 5, 1]), 9, s, 1), 0, 1), c)
    c = np.where(dist < .05, np.maximum(c, .95), c)
    v, f, c = cut(np.stack([u, w, z], 1), f, keep, c)
    return v, f, c


def curl(rng, turns=1.6):
    """Strip of thin paper that springs back into a roll"""
    n = 90
    t = np.linspace(0, 1, n)
    r = .22 + .55 * t
    a = t * turns * 2 * np.pi
    x, y = np.cos(a) * r, np.sin(a) * r
    v, f = [], []
    for i in range(n):
        v += [(x[i], y[i], -.34 + .1 * t[i]), (x[i], y[i], .34 + .22 * t[i])]
        if i:
            f.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    return np.array(v, F), f, np.full(len(v), .88, F)


def petal(rng, k):
    """Plum petal: broad and round, notched at the tip, drawn together at the claw, hollow like a spoon"""
    u, w, f = grid(150, 150)
    r = np.sqrt(u * u + w * w)
    a = np.arctan2(u, w)
    s = float(rng.random() * 90)
    p = np.stack([u, w, u * 0], 1)
    lim = .90 * (1 - .16 * np.exp(-(a / .20) ** 2) - .42 * np.clip(-np.cos(a) - .35, 0, 1) ** .9) * (1 + .02 * np.sin(a * 6 + k)) + .02 * ns(p, 2.5, s, 1)
    q = np.clip(-w * .75 + .05, 0, 1)
    vein = np.abs(np.sin(np.arctan2(u, w + 1.15) * 15 + ns(p, 2, s, 1) * .5))
    z = .75 * r * r * (.8 + .25 * k / 3) + .10 * u * w + .07 * ns(p, 1.8, s, 2) + .012 * vein
    c3 = np.stack([.95 - .10 * q, .88 - .42 * q - .05 * (vein < .25), .90 - .30 * q - .03 * (vein < .25)], 1)
    v, f, c3 = cut(np.stack([u, w, z], 1), f, r < lim, c3)
    return v, f, c3


def leaf(rng, k):
    """0 plum leaf, 1 narrow bamboo leaf, 2 dry curled leaf"""
    u, w, f = grid(60, 120)
    t = (w + 1) / 2
    wide = (.92, .26, .70)[k]
    half = wide * np.clip(np.sin(np.pi * np.clip(t, 0, 1) ** (.8, .62, .75)[k]), 0, 1) ** (.9, .8, .85)[k] * .5
    x = u * (half + .004)
    if k == 0:
        x *= 1 + .05 * (np.mod(t * 22, 1) - .5) * np.abs(u)
    z = (.35, .5, 1.1)[k] * x * x / max(wide * wide, .1) * .5 + (.10, .16, .55)[k] * w * w - (.0, .0, .14)[k] * np.sin(w * 5) * u
    side = np.abs(np.mod(t * 9 + np.abs(u) * -1.6, 1) - .5) * 2
    c = np.stack([.62 + .10 * (side < .16) + .22 * (np.abs(u) < .05), .70 + .08 * (side < .16) + .16 * (np.abs(u) < .05), .52 + .22 * (np.abs(u) < .05)], 1)
    return np.stack([x, w, z], 1), f, c * (1 - .08 * np.abs(u))[:, None]


def gold(rng):
    """Flake of beaten gold: gossamer, crumpled, with holes and ragged rims"""
    u, w, f = grid(110, 110)
    p = np.stack([u, w, u * 0], 1)
    s = float(rng.random() * 90)
    r = np.sqrt(u * u * rng.uniform(1, 1.7) + w * w)
    hole = ns(p, 3.1, s + 40, 2)
    keep = (r < .72 + .28 * ns(p, 2.1, s, 3)) & (hole < .62)
    crease = 1 - np.abs(ns(p, 2.4, s + 3, 3))
    z = .30 * crease + .12 * (1 - np.abs(ns(p, 6, s, 2))) + .3 * u * w
    v, f, c = cut(np.stack([u, w, z], 1), f, keep, .80 + .15 * crease)
    return v, f, c


def tube(path, r, sides=5):
    path = np.asarray(path, F)
    n = len(path)
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-6
    a = np.cross(t, np.array([.3, .2, 1.0]))
    a /= np.linalg.norm(a, axis=1)[:, None] + 1e-6
    b = np.cross(t, a)
    v, f = [], []
    for i in range(n):
        for k in range(sides):
            q = 2 * math.pi * k / sides
            v.append(path[i] + (a[i] * math.cos(q) + b[i] * math.sin(q)) * r[i])
            if i:
                j, m = (i - 1) * sides, (k + 1) % sides
                f.append((j + k, j + m, j + sides + m, j + sides + k))
    return np.array(v, F), f


def fibres(rng, k):
    """A few threads pulled out of cloth or rope"""
    V, Fc, C = [], [], []
    for _ in range((2, 3, 4, 3)[k]):
        t = np.linspace(-1, 1, 46)
        ph, am = rng.random(4) * 6.28, rng.uniform(.08, .34, 4)
        y = am[0] * np.sin(t * 2.4 + ph[0]) + am[1] * .5 * np.sin(t * 6 + ph[1]) + rng.uniform(-.18, .18)
        z = am[2] * np.sin(t * 3 + ph[2])
        x = t * rng.uniform(.6, .95) + .18 * np.sin(t * 5 + ph[3])
        a = rng.uniform(-.7, .7)
        p = np.stack([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z], 1)
        v, f = tube(p, .030 * (1 - .5 * t ** 6))
        o = sum(len(q) for q in V)
        V.append(v)
        Fc += [tuple(i + o for i in q) for q in f]
        C.append(np.full(len(v), rng.uniform(.75, .95), F))
    return np.concatenate(V), Fc, np.concatenate(C)


def splinter(rng, k):
    """Bundle of split wood fibres with long broken tips; lies along x"""
    V, Fc, C = [], [], []
    m = int(rng.integers(5, 9))
    w = rng.uniform(.045, .085)
    for i in range(m):
        y0, z0 = (i / (m - 1) - .5) * w * 1.6, rng.uniform(-.5, .5) * w
        a, b = -1 + rng.random() ** 2 * .9, 1 - rng.random() ** 1.4 * 1.0
        t = np.linspace(0, 1, 26)
        x = a + (b - a) * t
        r = w * rng.uniform(.30, .5) * np.minimum(1, np.minimum(t / .30, (1 - t) / .42)) ** .75 + .002
        bend = .025 * np.sin(x * 1.8 + k) + .006 * np.sin(x * 7 + i)
        v, f = tube(np.stack([x, y0 + bend + (x > 0) * x * x * rng.uniform(-.09, .09), z0 + x * 0], 1), r, 4)
        o = sum(len(q) for q in V)
        V.append(v)
        Fc += [tuple(j + o for j in q) for q in f]
        C.append(rng.uniform(.62, .98) - .12 * np.abs(np.sin(v[:, 0] * 23 + i)))
    return np.concatenate(V), Fc, np.concatenate(C)


def feather(rng, k):
    """Body feather: soft vane that parts here and there"""
    u, w, f = grid(120, 160)
    t = (w + 1) / 2
    half = .30 * np.clip(np.sin(np.pi * np.clip(t * .97 + .03, 0, 1) ** .7), 0, 1) ** .7
    p = np.stack([u, w, u * 0], 1)
    barb = np.sin((t * 1.0 - np.abs(u) * .16) * 150)
    s = float(rng.random() * 40)
    keep = (np.abs(u) < 1 - .5 * np.clip(ns(np.stack([np.sign(u) * 3, t * 5 - np.abs(u) * 1.2, u * 0], 1), 1.4, s, 1) * 2 - .5, 0, 1)) & (half > .012)
    x = u * half + .10 * w * w
    z = .5 * x * x + .22 * w * w + .012 * barb
    c = .70 + .10 * barb * np.abs(u) + .25 * (np.abs(u) < .06) - .12 * (t < .22)
    v, f, c = cut(np.stack([x, w, z], 1), f, keep, c)
    return v, f, c


def crane(flap):
    """Folded paper crane, seen from the front quarter; flap = wing angle in degrees"""
    a = math.radians(flap)
    tip = .98
    def wing(sg, fwd):
        return (sg * math.cos(a) * tip, math.sin(a) * tip + .10, fwd)
    V = [(0, .30, .06), (0, -.30, .30), (0, -.30, -.26), (0, .24, -.10),          # back ridge, keel front, keel rear, back rear
         (0, .30, .74), (0, .34, .70), (0, .12, .92),                               # neck, head, beak
         (0, .46, -.92),                                                          # tail
         (.13, -.02, .10), (-.13, -.02, .10), (.10, -.02, -.12), (-.10, -.02, -.12)]
    f = []
    def tri(*p):
        o = len(V)
        V.extend(p)
        f.append((o, o + 1, o + 2))
    b0, k0, k1, b1 = V[0], V[1], V[2], V[3]
    for sg in (1, -1):
        s0, s1 = (sg * .15, .02, .12), (sg * .13, .02, -.16)
        tri(b0, s0, k0); tri(b0, s1, s0); tri(b0, b1, s1); tri(s0, s1, k0); tri(k0, s1, k1); tri(b1, k1, s1)     # body
        tri((sg * .015, .16, .20), k0, (sg * .012, .66, .60)); tri((sg * .012, .66, .60), k0, (sg * .02, .34, .40))          # neck
        tri((sg * .012, .70, .58), (sg * .012, .60, .62), (0, .54, .86))                                        # head
        tri((sg * .015, .10, -.18), k1, (sg * .01, .62, -.86))                                                  # tail
        w0, w1, w2 = (sg * .05, .22, .22), (sg * .05, .18, -.22), wing(sg, -.10)
        mid = tuple((w0[i] + w1[i]) / 2 * .55 + w2[i] * .45 + (.05 if i == 1 else 0) for i in range(3))
        tri(w0, mid, w1); tri(w0, w2, mid); tri(w1, mid, w2)
    v = np.array(V, F)
    c = np.full(len(v), .92, F)
    return v, f, c


def table(seed=5):
    """All bits; returns {name: (x, y, w, h) in cells} and the filled scene"""
    rend.reset()
    rng = np.random.default_rng(seed)
    T = Table(16, 4)
    C = T.cells

    def put(name, bit, x, y, w=1, h=1, rot=None, smooth=False, size=.90):
        v, f, c = bit
        T.put(v, f, c, x + w / 2, y + h / 2, smooth=smooth, rot=rot, size=size * w)
        C[name] = (x, y, w, h)
    for i in range(6):
        put('chip%d' % i, chip(rng, flat=(.6, .35, .5, .28, .7, .4)[i], pts=(12, 10, 14, 9, 16, 11)[i]), i, 0, rot=euler(*rng.uniform(-28, 28, 2), rng.uniform(0, 360)))
    for i in range(4):
        put('crumb%d' % i, crumb(rng, lumps=(4, 6, 5, 7)[i], rough=(.18, .16, .12, .14)[i]), 6 + i, 0, smooth=True)
    for i in range(4):
        put('shard%d' % i, shard(rng), 10 + i, 0, rot=euler(-14, 12, rng.uniform(0, 360)), smooth=False)
    for i in range(6):
        put('scrap%d' % i, scrap(rng, i), i, 1, rot=euler(*rng.uniform(-22, 22, 2), rng.uniform(0, 360)), smooth=True)
    for i in range(2):
        put('curl%d' % i, curl(rng, 1.3 + .5 * i), 6 + i, 1, rot=euler(48, 24 - 60 * i, 20 + 50 * i), smooth=True)
    for i in range(4):
        put('petal%d' % i, petal(rng, i), 8 + i, 1, rot=euler((-8, 20, -38, 55)[i], (6, -18, 30, 10)[i], 0), smooth=True)
    for i in range(3):
        put('leaf%d' % i, leaf(rng, i), 12 + i, 1, rot=euler(-12, 14, (28, 40, 35)[i]), smooth=True)
    for i in range(3):
        x, y = ((15, 1), (6, 2), (7, 2))[i]
        put('gold%d' % i, gold(rng), x, y, smooth=True)
    for i in range(6):
        put('crane%d' % i, crane((48, 30, 8, -14, -30, 10)[i]), i, 2, rot=euler(24, -38, 0))
    for i in range(8):
        put('splin%d' % i, splinter(rng, i), 8 + 2 * (i % 4), 2 + .5 * (i // 4), 2, .5, smooth=True, size=.94)
    for i in range(4):
        put('fibre%d' % i, fibres(rng, i), 14 + i if i < 2 else i, 0 if i < 2 else 3, smooth=True)
    for i in range(2):
        put('feather%d' % i, feather(rng, i), i, 3, rot=euler(10, 12, 30 - 70 * i), smooth=True)
    for i in range(2):                                          # thin flat flakes: glaze, bark, paint
        put('flake%d' % i, chip(rng, flat=.12, pts=8, rough=.04), 4 + i, 3, rot=euler(*rng.uniform(-20, 20, 2), 40 * i))
    return T
