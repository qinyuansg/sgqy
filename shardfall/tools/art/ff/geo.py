"""Geometry helpers. All coordinates in and out are GAME coordinates (x right, y up, -z forward), metres.

Every object made here has a UV map 'UV' in units of texture tiles and a corner colour attribute 'tint'
(rgb = linear tint, a = how much the material's top layer may cover this corner).
Export settings are custom properties on the object, see tag().
"""
import math
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
from .rend import G


# ------------------------------------------------------------------ basic mesh creation

def mesh(name, verts, faces, mat=None, uv=None, smooth=None, tint=(1, 1, 1, 0), m=1.0, **tags):
    """verts (n, 3) game coords, faces = list of index lists (CCW from outside).
    uv = per-corner list/array, or None for a box projection of m metres per tile. smooth = angle in degrees or None (flat)."""
    v = np.asarray(verts, np.float64)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], [list(map(int, f)) for f in faces])
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if mat:
        me.materials.append(mat)
    l = me.uv_layers.new(name='UV')
    if uv is not None:
        l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    else:
        uvbox(o, m)
    settint(o, tint)
    if smooth is not None:
        shade(o, smooth)
    tag(o, **tags)
    return o


def tag(o, **k):
    """lm   = 'auto' | 'top' | 'bottom' | '+x' | '-x' | '+z' | '-z' (planar light map seen from that side; objects with the same lmg share one chart)
             | 'point' (one texel per loose part: leaf cards) | 'none' (lit by probes)
       lmg  = chart group name for planar maps
       lms  = light map density factor (1 = standard)
       fl   = mesh flags of the scene format (1 = casts dynamic shadows, 2 = drawn in the planar reflection, 4 = shows the planar reflection)
       kind = 'static' | 'dyn:<id>' | 'occluder' (blocks light, not exported) | 'skip'"""
    for a, b in k.items():
        o[a] = b
    return o


def shade(o, angle=35):
    """Smooth shading with hard edges above the angle."""
    me = o.data
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if angle < 180:
        bm = bmesh.new()
        bm.from_mesh(me)
        lim = math.radians(angle)
        for e in bm.edges:
            e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < lim
        bm.to_mesh(me)
        bm.free()
    me.update()
    return o


def apply_mods(o):
    """Freeze modifiers into the mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear()
    o.data = me
    return o


def edit(o, fn):
    """fn(bmesh) with Blender coordinates"""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    fn(bm)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return o


def bevel(o, w=0.012, seg=1, angle=30):
    """Round sharp edges, then weight normals so flat faces stay flat."""
    lim = math.radians(angle)

    def f(bm):
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]
        if es:
            bmesh.ops.bevel(bm, geom=es, offset=w, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
    edit(o, f)
    me = o.data
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    md = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    md.keep_sharp = False
    md.weight = 60
    apply_mods(o)
    return o


# ------------------------------------------------------------------ attributes

def corners(o):
    """(positions, normals) of all face corners in game coordinates"""
    me = o.data
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    mw = np.array(o.matrix_world)
    p = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    nr = np.empty(n * 3, np.float32)
    me.corner_normals.foreach_get('vector', nr)
    nr = nr.reshape(-1, 3) @ np.linalg.inv(mw[:3, :3])
    nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
    p = p[vi]
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1), np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)


def _attr(o, name='tint', kind='FLOAT_COLOR'):
    me = o.data
    a = me.attributes.get(name)
    if a is None:
        a = me.attributes.new(name, kind, 'CORNER')
        if kind == 'FLOAT_COLOR':
            a.data.foreach_set('color', np.tile(np.array([1, 1, 1, 0], np.float32), len(me.loops)))
    return a


def settint(o, c):
    """c = (r, g, b[, cover]) or a function(pos, normal) -> (n, 3|4)"""
    a = _attr(o)
    n = len(o.data.loops)
    cur = np.empty(n * 4, np.float32)
    a.data.foreach_get('color', cur)
    cur = cur.reshape(-1, 4)
    v = np.asarray(c(*corners(o)) if callable(c) else c, np.float32)
    v = np.broadcast_to(v, (n, v.shape[-1])) if v.ndim == 1 else v
    cur[:, :v.shape[1]] = v
    a.data.foreach_set('color', cur.ravel())
    return o


def cover(o, amount):
    """Set only the top-layer amount: number or function(pos, normal) -> (n,)"""
    a = _attr(o)
    n = len(o.data.loops)
    cur = np.empty(n * 4, np.float32)
    a.data.foreach_get('color', cur)
    cur = cur.reshape(-1, 4)
    cur[:, 3] = amount(*corners(o)) if callable(amount) else amount
    a.data.foreach_set('color', cur.ravel())
    return o


def gear(o, ao=1.0, metal=0.0, mask=0.0, em=0.0):
    """Vertex data of gear materials (weapons, couriers, props): each a number or function(pos, normal) -> (n,)"""
    n = len(o.data.loops)
    pn = corners(o) if any(callable(x) for x in (ao, metal, mask, em)) else None
    a = _attr(o)
    v = np.stack([np.broadcast_to(np.asarray(x(*pn) if callable(x) else x, np.float32), (n,)) for x in (ao, metal, mask, em)], 1)
    a.data.foreach_set('color', v.astype(np.float32).ravel())
    return o


def wind(o, w):
    """Sway weight per corner: number or function(pos, normal) -> (n,), 0 = fixed, 1 = free tip"""
    a = _attr(o, 'wind', 'FLOAT')
    n = len(o.data.loops)
    v = np.broadcast_to(np.asarray(w(*corners(o)) if callable(w) else w, np.float32), (n,))
    a.data.foreach_set('value', np.ascontiguousarray(v))
    return o


# ------------------------------------------------------------------ texture coordinates

def uvbox(o, m=1.0, rot=0, off=(0, 0), grain=None):
    """Box projection at real scale: m = metres per texture tile. Walls get v = up, floors u = x and v = -z.
    grain = 'x' | 'y' | 'z' puts the picture's vertical direction along that game axis (wood grain running up the image);
    rot turns by quarter turns after that. off = shift in tiles (use random numbers to hide repetition)."""
    me = o.data
    p, _ = corners(o)
    nf = len(me.polygons)
    fn = np.empty(nf * 3, np.float32)
    me.polygons.foreach_get('normal', fn)
    mw = np.array(o.matrix_world)[:3, :3]
    fn = fn.reshape(-1, 3) @ np.linalg.inv(mw)
    fn = np.stack([fn[:, 0], fn[:, 2], -fn[:, 1]], 1)
    tot = np.empty(nf, np.int32)
    me.polygons.foreach_get('loop_total', tot)
    n = np.repeat(fn, tot, 0)
    ax = np.abs(n).argmax(1)
    s = np.sign(n[np.arange(len(n)), ax])
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    if grain is None:
        u = np.where(ax == 0, -z * s, np.where(ax == 1, x, x * s))
        v = np.where(ax == 1, -z * s, y)
    else:
        g = 'xyz'.index(grain)
        q = [x, y, z]
        v = q[g]
        oth = [(1, 2), (2, 0), (0, 1)][g]
        u = np.where(ax == oth[0], q[oth[1]] * s, np.where(ax == oth[1], -q[oth[0]] * s, q[oth[0]]))
        v = np.where(ax == g, q[oth[1]], v)
    for _ in range(rot % 4):
        u, v = -v, u
    l = me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    l.data.foreach_set('uv', np.stack([u / m + off[0], v / m + off[1]], 1).astype(np.float32).ravel())
    return o


# ------------------------------------------------------------------ primitives

def box(name, lo, hi, mat, bev=0.01, m=1.0, seg=1, grain=None, off=(0, 0), tint=(1, 1, 1, 0), **tags):
    """Axis-aligned box from corner lo to corner hi."""
    a, b = np.minimum(lo, hi).astype(float), np.maximum(lo, hi).astype(float)
    v = [[(a, b)[i & 1][0], (a, b)[i >> 1 & 1][1], (a, b)[i >> 2 & 1][2]] for i in range(8)]
    f = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]
    o = mesh(name, v, f, mat, tint=tint, **tags)
    if bev:
        bevel(o, min(bev, 0.45 * float((b - a).min())), seg)
    uvbox(o, m, grain=grain, off=off)
    settint(o, tint)
    return o


def lathe(name, profile, mat, center=(0, 0, 0), seg=24, m=1.0, angle=40, closed=False, tint=(1, 1, 1, 0), **tags):
    """Turned shape: profile = [(radius, y)...] from bottom to top, outside on the right. u = around (real length at the widest radius), v = along the profile."""
    pr = np.asarray(profile, float)
    n = len(pr)
    a = np.arange(seg) / seg * 2 * np.pi
    v = np.stack([pr[:, None, 0] * np.sin(a) + center[0], np.repeat(pr[:, 1:2], seg, 1) + center[1], pr[:, None, 0] * np.cos(a) + center[2]], -1).reshape(-1, 3)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]) / m
    rep = max(1, round(2 * np.pi * pr[:, 0].max() / m))
    f, uv = [], []
    for i in range(n - 1):
        for j in range(seg):
            k = (j + 1) % seg
            q = [i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j]
            t = [(j / seg * rep, d[i]), ((j + 1) / seg * rep, d[i]), ((j + 1) / seg * rep, d[i + 1]), (j / seg * rep, d[i + 1])]
            if pr[i, 0] < 1e-6:
                q, t = [q[0], q[2], q[3]], [t[0], t[2], t[3]]
            elif pr[i + 1, 0] < 1e-6:
                q, t = q[:3], t[:3]
            f.append(q)
            uv += t
    o = mesh(name, v, f, mat, uv=uv, tint=tint, **tags)
    edit(o, lambda bm: bmesh.ops.remove_doubles(bm, verts=[x for x in bm.verts], dist=1e-5))
    shade(o, angle)
    return o


def tube(name, pts, r, mat, seg=8, m=1.0, caps=True, tint=(1, 1, 1, 0), **tags):
    """Round bar along a polyline. r = radius or one radius per point."""
    p = np.asarray(pts, float)
    n = len(p)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    ref = np.array([0, 1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0])
    s = np.cross(t[0], ref)
    s /= np.linalg.norm(s)
    V = []
    for i in range(n):
        s = s - t[i] * (s @ t[i])
        s /= max(np.linalg.norm(s), 1e-9)
        b = np.cross(t[i], s)
        a = np.arange(seg) / seg * 2 * np.pi
        V.append(p[i] + r[i] * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * b))
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]) / m
    rep = max(1, round(2 * np.pi * r.max() / m)) if 2 * np.pi * r.max() > 0.5 * m else 2 * np.pi * r.max() / m
    f, uv = [], []
    for i in range(n - 1):
        for j in range(seg):
            k = (j + 1) % seg
            f.append([i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j])
            uv += [(j / seg * rep, d[i]), ((j + 1) / seg * rep, d[i]), ((j + 1) / seg * rep, d[i + 1]), (j / seg * rep, d[i + 1])]
    if caps:
        a = np.arange(seg) / seg * 2 * np.pi
        c = np.stack([np.cos(a) * r[0] / m, np.sin(a) * r[0] / m], 1)
        f.append(list(range(seg))[::-1])
        uv += c[::-1].tolist()
        f.append([(n - 1) * seg + j for j in range(seg)])
        uv += c.tolist()
    o = mesh(name, np.concatenate(V), f, mat, uv=uv, tint=tint, **tags)
    shade(o, 50)
    fix_outside(o)
    return o


def fix_outside(o):
    """Make face orientation consistent and pointing outwards (closed shapes)."""
    return edit(o, lambda bm: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]))


def sweep(name, section, path, mat, m=1.0, up=(0, 1, 0), closed_section=True, angle=35, tint=(1, 1, 1, 0), **tags):
    """Extrude a 2D section [(right, up)...] along a polyline (mouldings, rails, eaves, kerbs)."""
    p, sec = np.asarray(path, float), np.asarray(section, float)
    n, k = len(p), len(sec)
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    u = np.asarray(up, float)
    V = []
    for i in range(n):
        r = np.cross(t[i], u)
        r /= max(np.linalg.norm(r), 1e-9)
        w = np.cross(r, t[i])
        V.append(p[i] + sec[:, :1] * r + sec[:, 1:] * w)
    ds = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([sec, sec[:1]]), axis=0), axis=1))]) / m
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]) / m
    f, uv = [], []
    for i in range(n - 1):
        for j in range(k if closed_section else k - 1):
            q = (j + 1) % k
            f.append([i * k + j, i * k + q, (i + 1) * k + q, (i + 1) * k + j])
            uv += [(ds[j], d[i]), (ds[j + 1], d[i]), (ds[j + 1], d[i + 1]), (ds[j], d[i + 1])]
    if closed_section:
        for i, rev in ((0, False), (n - 1, True)):
            q = [i * k + j for j in range(k)]
            c = (sec / m).tolist()
            f.append(q[::-1] if not rev else q)
            uv += c[::-1] if not rev else c
    o = mesh(name, np.concatenate(V), f, mat, uv=uv, tint=tint, **tags)
    if closed_section:
        fix_outside(o)
    shade(o, angle)
    return o


def grid(name, fn, nu, nv, mat, m=None, smooth=180, tint=(1, 1, 1, 0), **tags):
    """Surface from fn(u, v) -> (x, y, z) arrays with u, v in 0..1; faces look along du x dv. uv = 0..1 or metres / m."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    x, y, z = fn(u, v)
    V = np.stack([np.broadcast_to(c, u.shape) for c in (x, y, z)], -1).reshape(-1, 3)
    w = nu + 1
    f, uv = [], []
    U, W = u.ravel(), v.ravel()
    if m:
        P = V.reshape(nv + 1, nu + 1, 3)
        U = (np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1) / m).ravel()
        W = (np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)], 0) / m).ravel()
    for j in range(nv):
        for i in range(nu):
            q = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]
            f.append(q)
            uv += [(U[k], W[k]) for k in q]
    return mesh(name, V, f, mat, uv=uv, smooth=smooth, tint=tint, **tags)


# ------------------------------------------------------------------ copies, joining, decimation

def xform(o, pos=(0, 0, 0), yaw=0.0, scale=1.0, tilt=(0, 0)):
    """Place an object modelled around the origin: scale, tilt (around x, z in degrees), yaw (degrees, left positive), move."""
    s = (scale,) * 3 if np.isscalar(scale) else scale
    S = Matrix.Diagonal((s[0], s[2], s[1], 1))
    R = Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(tilt[0]), 4, 'X') @ Matrix.Rotation(math.radians(-tilt[1]), 4, 'Y')
    o.matrix_world = Matrix.Translation(G(pos)) @ R @ S @ o.matrix_world
    return o


def freeze(o):
    """Apply the object matrix to the mesh."""
    o.data = o.data.copy() if o.data.users > 1 else o.data
    flip = o.matrix_world.determinant() < 0
    o.data.transform(o.matrix_world)
    if flip:
        o.data.flip_normals()
    o.matrix_world = Matrix.Identity(4)
    return o


def copy(o, name=None):
    c = o.copy()
    c.data = o.data.copy()
    c.name = name or o.name
    bpy.context.scene.collection.objects.link(c)
    return c


def scatter(o, places, name=None):
    """Many copies in one mesh. places = list of dict(pos, yaw, scale, tilt, tint). The original is removed."""
    parts = []
    for p in places:
        c = copy(o)
        xform(c, p.get('pos', (0, 0, 0)), p.get('yaw', 0), p.get('scale', 1), p.get('tilt', (0, 0)))
        freeze(c)
        if 'tint' in p:
            k = np.asarray(p['tint'], np.float32)
            a = _attr(c)
            cur = np.empty(len(c.data.loops) * 4, np.float32)
            a.data.foreach_get('color', cur)
            cur = cur.reshape(-1, 4)
            cur[:, :3] *= k[:3]
            a.data.foreach_set('color', cur.ravel())
        parts.append(c)
    r = join(parts, name or o.name)
    for k in o.keys():
        if k not in ('cycles',):
            r[k] = o[k]
    remove(o)
    return r


def join(objs, name):
    """Join meshes (world transforms applied). Keeps material slots, 'UV', 'tint', 'wind'."""
    for o in objs:
        freeze(o)
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def remove(o):
    me = o.data
    bpy.data.objects.remove(o)
    if me and me.users == 0:
        bpy.data.meshes.remove(me)


def decimate(o, tris):
    """Reduce to about this many triangles."""
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris:
        md = o.modifiers.new('dec', 'DECIMATE')
        md.ratio = tris / n
        apply_mods(o)
    return o


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def import_gltf(path):
    """Import a scanned model; returns its mesh objects with transforms applied, UV layer renamed to 'UV'."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    out = []
    for o in new:
        if o.type != 'MESH':
            continue
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        o.data = o.data.copy()
        freeze(o)
        if o.data.uv_layers:
            o.data.uv_layers[0].name = 'UV'
        else:
            uvbox(o, 1.0)
        for a in [a.name for a in o.data.color_attributes if a.name != 'tint']:
            o.data.color_attributes.remove(o.data.color_attributes[a])
        _attr(o)
        out.append(o)
    for o in new:
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    return out


# ------------------------------------------------------------------ rocks, cloth

def rock(name, center, size, mat, seed=0, detail=4, rough=0.22, cuts=7, m=1.0, tris_max=900, tint=(1, 1, 1, 0), **tags):
    """Weathered boulder: sphere cut by random planes, then displaced by noise. size = (x, y, z) extents."""
    from mathutils import noise as N
    rng = np.random.default_rng(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail + 1, radius=1.0)
    pl = [(Vector(rng.normal(size=3)).normalized(), rng.uniform(0.55, 0.92)) for _ in range(cuts)]
    off = Vector(rng.uniform(-50, 50, 3))
    for v in bm.verts:
        c = v.co.copy()
        for n, d in pl:
            e = c.dot(n) - d
            if e > 0:
                c -= n * e * 0.93
        k = N.fractal(c * 1.3 + off, 1.0, 2.1, 5) * rough + N.fractal(c * 5 + off, 0.8, 2.1, 4) * rough * 0.18
        v.co = c * (1 + k)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    co = np.array([v.co for v in me.vertices])
    e = co.max(0) - co.min(0)
    o.matrix_world = Matrix.Translation(G(center)) @ Matrix.Diagonal((size[0] / e[0], size[2] / e[1], size[1] / e[2], 1))
    freeze(o)
    if mat:
        me.materials.append(mat)
    decimate(o, tris_max)
    shade(o, 60)
    uvbox(o, m, off=tuple(rng.random(2)))
    settint(o, tint)
    tag(o, **tags)
    return o


def drape(o, pinned, frames=50, wind=(0, 0, 0), stiff=8.0, mass=0.25, colliders=(), gravity=1.0, seed=0):
    """Let a cloth mesh fall into place. pinned = function(pos) -> bool array. Physically simulated, then frozen."""
    sc = bpy.context.scene
    me = o.data
    p = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices])
    g = o.vertex_groups.new(name='pin')
    g.add([int(i) for i in np.nonzero(pinned(p))[0]], 1.0, 'REPLACE')
    md = o.modifiers.new('cloth', 'CLOTH')
    s = md.settings
    s.quality = 6
    s.mass = mass
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness = stiff * 0.6
    s.bending_stiffness = 0.05 * stiff
    s.air_damping = 1.0
    s.vertex_group_mass = 'pin'
    s.effector_weights.gravity = gravity
    md.collision_settings.use_collision = bool(colliders)
    md.collision_settings.distance_min = 0.01
    md.point_cache.frame_end = frames + 1
    for c in colliders:
        if not any(x.type == 'COLLISION' for x in c.modifiers):
            c.modifiers.new('col', 'COLLISION')
    f = None
    if any(wind):
        bpy.ops.object.effector_add(type='WIND')
        f = bpy.context.object
        w = G(wind)
        f.rotation_mode = 'QUATERNION'
        f.rotation_quaternion = w.to_track_quat('Z', 'Y')
        f.location = o.location - w.normalized() * 5
        f.field.type = 'WIND'
        f.field.strength = w.length * 60
        f.field.noise = 1.0
        f.field.seed = seed + 1
    sc.frame_start, sc.frame_end = 1, frames + 1
    for i in range(1, frames + 1):
        sc.frame_set(i)
    apply_mods(o)
    sc.frame_set(1)
    if f:
        bpy.data.objects.remove(f)
    for c in colliders:
        for x in [x for x in c.modifiers if x.type == 'COLLISION']:
            c.modifiers.remove(x)
    return o
