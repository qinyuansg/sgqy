"""Moonfall Orchard: the far scenery. Karst spires made of scanned, stretched rock with small pines, rendered once with depth; mist sheets,
moonlit clouds, halo and the moon are laid over it in numpy. Result: sky.jpg (360 degrees) and a linear copy that lights the bake."""
import math, os
import numpy as np
import bpy
from mathutils import Matrix, Vector
from ff import geo, img, mat, ph, rend

W, EL0, EL1 = 4096, -9.0, 61.0
H = int(round(W * (EL1 - EL0) / 360 / 8)) * 8


def dirs():
    """azimuth (degrees clockwise from -Z) and elevation of every pixel, row 0 = top"""
    w, h, el0, el1 = W, H, EL0, EL1
    az = (np.arange(w) + .5) / w * 360
    el = el1 - (np.arange(h) + .5) / h * (el1 - el0)
    return np.meshgrid(az, el)


def fbm(az, el, cx, cy, seed, oct_=5, gain=.55):
    """Noise on the horizon cylinder, seamless in azimuth. cx, cy = degrees per cell"""
    n = max(3, int(round(360 / cx)))
    x, y = az / 360 * n, el / cy + 500.0
    out, amp, tot = 0.0, 1.0, 0.0
    for o in range(oct_):
        xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
        fx, fy = x - xi, y - yi
        u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)

        def h(a, b):
            q = ((a % n) * 374761393 + b * 668265263 + (seed + o * 17) * 1442695041) & 0xFFFFFFFF
            q = ((q ^ (q >> 13)) * 1274126177) & 0xFFFFFFFF
            return ((q ^ (q >> 16)) & 0xFFFF) / 32767.5 - 1
        out = out + amp * ((h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v)
        tot += amp
        amp *= gain
        x, y, n = x * 2, y * 2 + 7.3, n * 2
    return out / tot


# ------------------------------------------------------------------ geometry

def _cliff_mat(name, id, tint, snow=.5):
    """Rock of a scan, cooled down; dark green on gentle slopes, traces of snow on ledges"""
    t = ph.tex(id) if not isinstance(id, dict) else id
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    bs.inputs['Roughness'].default_value = .85
    geo_ = N('ShaderNodeNewGeometry')
    tc = N('ShaderNodeTexCoord')
    mp = N('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (.045, .045, .022)
    L(geo_.outputs['Position'], mp.inputs[0])

    def tex(f, data):
        n = N('ShaderNodeTexImage')
        n.image = bpy.data.images.load(f, check_existing=True)
        n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        n.projection = 'BOX'
        n.projection_blend = .3
        L(mp.outputs[0], n.inputs[0])
        return n
    a = tex(t['diff'], False)
    hs = N('ShaderNodeHueSaturation')
    hs.inputs['Saturation'].default_value = .25
    L(a.outputs[0], hs.inputs['Color'])
    ml = N('ShaderNodeMix')
    ml.data_type, ml.blend_type = 'RGBA', 'MULTIPLY'
    ml.inputs[0].default_value = 1
    ml.inputs[7].default_value = (*tint, 1)
    L(hs.outputs[0], ml.inputs[6])
    sep = N('ShaderNodeSeparateXYZ')
    L(geo_.outputs['Normal'], sep.inputs[0])
    ns = N('ShaderNodeTexNoise')
    ns.inputs['Scale'].default_value = .09
    ns.inputs['Detail'].default_value = 6
    L(geo_.outputs['Position'], ns.inputs[0])

    def ramp(src, a, b):
        r = N('ShaderNodeMapRange')
        r.interpolation_type = 'SMOOTHSTEP'
        r.inputs[1].default_value, r.inputs[2].default_value = a, b
        L(src, r.inputs[0])
        return r.outputs[0]

    def op(k, x, y):
        q = N('ShaderNodeMath')
        q.operation = k
        for i, v in enumerate((x, y)):
            if isinstance(v, (int, float)):
                q.inputs[i].default_value = v
            else:
                L(v, q.inputs[i])
        return q.outputs[0]

    def mix(f, x, y):
        q = N('ShaderNodeMix')
        q.data_type = 'RGBA'
        L(f, q.inputs[0])
        L(x, q.inputs[6])
        q.inputs[7].default_value = (*y, 1)
        return q.outputs[2]
    slope = op('ADD', sep.outputs[2], op('MULTIPLY', op('SUBTRACT', ns.outputs[0], .5), 1.3))
    c = mix(ramp(slope, .42, .75), ml.outputs[2], (.030, .042, .026))
    if snow:
        c = mix(op('MULTIPLY', ramp(slope, .72, .95), snow), c, (.62, .68, .78))
    L(c, bs.inputs['Base Color'])
    bp = N('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 1
    bp.inputs['Distance'].default_value = 5.0
    d = tex(t['disp'], True)
    L(d.outputs[0], bp.inputs['Height'])
    L(bp.outputs[0], bs.inputs['Normal'])
    return m


def _source(id, part, tris, disp=.10, seed=0):
    """Scanned stone normalised to a unit box standing on 0, roughened with fractured noise"""
    objs = geo.import_gltf(ph.model(id))
    objs.sort(key=lambda o: o.name)
    o = objs[min(part, len(objs) - 1)]
    for q in objs:
        if q is not o:
            geo.remove(q)
    if geo.tris(o) > tris:
        geo.decimate(o, tris)
    me = o.data
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    lo, hi = v.min(0), v.max(0)
    v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) / (hi - lo)
    me.vertices.foreach_set('co', v.ravel())
    me.update()
    me.materials.clear()
    o.hide_render = True
    geo.tag(o, kind='skip')
    return o


def pine_mesh(seed, mats):
    """Old mountain pine: bent trunk, flat cushions of needles. About 1 m high (scaled later)"""
    rng = np.random.default_rng(seed)
    V, F, M = [], [], []

    def tube(pts, r0, r1, n=5):
        k = len(V)
        p = np.asarray(pts, float)
        for i, q in enumerate(p):
            r = r0 + (r1 - r0) * i / (len(p) - 1)
            for j in range(n):
                a = j / n * 2 * math.pi
                V.append(q + [math.cos(a) * r, 0, math.sin(a) * r])
        for i in range(len(p) - 1):
            for j in range(n):
                F.append([k + i * n + j, k + (i + 1) * n + j, k + (i + 1) * n + (j + 1) % n, k + i * n + (j + 1) % n])
                M.append(0)
    lean = rng.normal(0, .16)
    path = [np.array([0, -.05, 0.0])]
    for i in range(6):
        path.append(path[-1] + [lean * .16 + rng.normal(0, .05), .15, rng.normal(0, .04)])
    path = np.array(path)
    tube(path, .035, .012)
    pads = []
    for i in range(rng.integers(6, 10)):
        t = rng.uniform(.38, 1.0)
        q = np.array([np.interp(t * 6, range(7), path[:, k]) for k in range(3)])
        a = rng.uniform(0, 6.28)
        l = (1.12 - t) * rng.uniform(.35, .75) + .04
        e = q + [math.cos(a) * l, rng.uniform(-.02, .09), math.sin(a) * l]
        tube([q, (q + e) / 2 + [0, rng.uniform(-.03, .02), 0], e], .012, .006, 4)
        pads.append((e, rng.uniform(.15, .27) * (1.25 - .5 * t)))
    pads.append((path[-1], .17))
    for c, r in pads:
        for k in range(int(260 * (r / .2) ** 2)):
            d = rng.normal(0, 1, 3)
            d /= np.linalg.norm(d)
            u = rng.random() ** .4
            p = c + d * [r * u, r * .30 * u, r * u] + [0, r * .10, 0]
            s = rng.uniform(.012, .026)
            b = rng.normal(0, 1, (3, 3)) * [1, .8, 1] * s + p
            i0 = len(V)
            V.extend(b)
            F.append([i0, i0 + 1, i0 + 2])
            M.append(1)
    v = np.array(V)
    me = bpy.data.meshes.new('pine%d' % seed)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], F)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', M)
    me.update()
    return me


def _plain(name, c, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = .9
    return m


# spire groups: azimuth, distance, height of the top above eye level (m), width, number of stones, character seed
#   the gate looks north (azimuth 0); the moon stands at azimuth -27
GROUPS = [
    # near crags with pines (110-260 m)
    (-58, 150, 62, 60, 5, 1), (-41, 235, 70, 62, 5, 2), (17, 190, 52, 50, 5, 3), (47, 165, 78, 66, 6, 4), (78, 210, 88, 80, 6, 5), (112, 150, 50, 62, 5, 6),
    (150, 205, 92, 78, 6, 7), (186, 170, 60, 58, 5, 8), (214, 230, 104, 84, 6, 9), (243, 160, 58, 60, 5, 10), (272, 220, 96, 84, 6, 11),
    # the great spires (380-650 m)
    (-74, 460, 210, 170, 7, 21), (-14, 430, 120, 120, 6, 22), (3, 520, 150, 120, 6, 23), (26, 440, 215, 190, 8, 24), (62, 520, 265, 220, 8, 25), (98, 480, 190, 180, 7, 26),
    (132, 540, 250, 210, 8, 27), (170, 470, 235, 200, 8, 28), (200, 560, 200, 190, 7, 29), (232, 500, 262, 220, 8, 30), (262, 540, 205, 200, 7, 31), (296, 470, 170, 170, 7, 32),
    # far ranges (900-1600 m)
    (-33, 1150, 175, 330, 7, 41), (-4, 1250, 260, 360, 8, 42), (38, 1300, 520, 480, 9, 43), (84, 1100, 420, 420, 8, 44), (120, 1300, 470, 480, 9, 45), (158, 1200, 520, 460, 9, 46),
    (192, 1350, 430, 480, 8, 47), (222, 1150, 500, 460, 9, 48), (254, 1300, 540, 500, 9, 49), (288, 1250, 420, 440, 8, 50), (312, 1300, 330, 420, 8, 51)]


def mountains(moon):
    """Build the spires; returns nothing (everything goes into the current scene)"""
    rng = np.random.default_rng(5)
    rockA = _cliff_mat('cliff', 'rock_face_03', (.62, .68, .80), .35)
    rockB = _cliff_mat('cliff far', 'rock_face_03', (.55, .62, .76), .75)
    src = [_source('boulder_01', 0, 60000), _source('rock_moss_set_01', 5, 14000), _source('rock_moss_set_01', 1, 14000), _source('namaqualand_boulder_06', 0, 50000),
           _source('rock_moss_set_02', 6, 14000), _source('rock_moss_set_01', 3, 14000), _source('namaqualand_boulder_02', 0, 50000)]
    needles = _plain('needles', (.022, .038, .024))
    trunkm = _plain('pine wood', (.035, .026, .020))
    pines = [pine_mesh(s, (trunkm, needles)) for s in range(5)]
    scn = bpy.context.scene.collection
    stones = {}

    def variant(k, far):
        """mesh copy with its own cliff material"""
        if (k, far) not in stones:
            me = src[k].data.copy()
            me.materials.clear()
            me.materials.append(rockB if far else rockA)
            stones[k, far] = me
        return stones[k, far]
    tops = []
    for az, dist, top, width, n, seed in GROUPS:
        r = np.random.default_rng(seed * 101)
        a = math.radians(az)
        c = np.array([math.sin(a) * dist, 0, -math.cos(a) * dist])
        side = np.array([math.cos(a), 0, math.sin(a)])
        fwd = np.array([math.sin(a), 0, -math.cos(a)])
        far = dist > 800
        if far:                                          # distant ranges: many slim crags instead of a few broad ones
            n = int(n * 1.7)
        pool_ = [1, 2, 4, 5] if far else [1, 2, 3, 4, 5, 6]
        for i in range(n):
            u = (i / max(1, n - 1) - .5) * 2 + r.normal(0, .12)
            h = top * (1.0 if i == n // 2 + (seed % 3) - 1 else r.uniform(.42, .86) * (1 - .30 * abs(u)))
            w = width * r.uniform(.42, .74) * (.80 + .35 * h / top) * (.60 if far else 1)
            p = c + side * u * width * .55 + fwd * r.normal(0, width * .22)
            deep = dist * .16 + 25                       # feet vanish in the mist
            k = pool_[int(r.integers(len(pool_)))]
            o = bpy.data.objects.new('peak', variant(k, far))
            o.location = (p[0], -p[2], -deep)
            o.rotation_euler = (r.normal(0, .07), r.normal(0, .07), r.uniform(0, 6.28))
            o.scale = (w * r.uniform(.8, 1.2), w * r.uniform(.8, 1.2), h + deep)
            scn.objects.link(o)
            geo.tag(o, kind='skip')
            tops.append((o, p, h, w, dist, far))
            for j in range(3):                           # buttresses
                q = p + side * r.normal(0, w * .55) + fwd * r.normal(-w * .25, w * .35)
                hh = h * r.uniform(.30, .72)
                o2 = bpy.data.objects.new('peak', variant(pool_[int(r.integers(len(pool_)))], far))
                o2.location = (q[0], -q[2], -deep)
                o2.rotation_euler = (r.normal(0, .10), r.normal(0, .10), r.uniform(0, 6.28))
                ww = w * r.uniform(.40, .75)
                o2.scale = (ww, ww * r.uniform(.8, 1.2), hh + deep)
                scn.objects.link(o2)
                geo.tag(o2, kind='skip')
                tops.append((o2, q, hh, ww, dist, far))
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o, p, h, w, dist, far in tops:                   # pines on the crests and ledges
        if dist > 700:
            continue
        for k in range(26 if dist < 300 else 18):
            x, z = p[0] + rng.normal(0, w * .30), p[2] + rng.normal(0, w * .30)
            hit, loc, nr, _, ob, _ = bpy.context.scene.ray_cast(dg, Vector((x, -z, h * 1.4 + 60)), Vector((0, 0, -1)))
            if not hit or nr.z < .45 or loc.z < h * .25 or 'pine' in ob.name:
                continue
            q = bpy.data.objects.new('pinetree', pines[int(rng.integers(5))])
            s = rng.uniform(5.5, 10.0) * (1 if dist < 300 else 1.35)
            q.location = loc
            q.scale = (s * rng.uniform(.9, 1.3), s * rng.uniform(.9, 1.3), s)
            q.rotation_euler = (0, 0, rng.uniform(0, 6.28))
            scn.objects.link(q)
            geo.tag(q, kind='skip')
            n += 1
    # wooded foot hills close to the garden, dark, half drowned in mist
    from ff import pano
    hf = pano.heightfield(256, 7, .45, 7, 5, .3)
    hills = _plain('woods', (.020, .030, .022))
    t = pano.terrain('foothills', hf, 640, 46, (0, -34, 0), hills, 1, 40, clear=(52, 9, .10))
    for o in src:
        o.hide_render = True
    print('[sky] %d stones, %d pines' % (len(tops), n), flush=True)
    return t


def blossom_far(seed, mats):
    """Blossoming tree for the middle distance"""
    rng = np.random.default_rng(seed)
    V, F, M = [], [], []

    def bar(a, b, r):
        k = len(V)
        for p, q in ((a, r), (b, r * .6)):
            for j in range(4):
                V.append(p + np.array([math.cos(j * 1.57) * q, 0, math.sin(j * 1.57) * q]))
        for j in range(4):
            F.append([k + j, k + 4 + j, k + 4 + (j + 1) % 4, k + (j + 1) % 4])
            M.append(0)
    top = np.array([rng.normal(0, .06), .42, rng.normal(0, .06)])
    bar(np.array([0, -.05, 0.0]), top, .045)
    for i in range(9):
        a = rng.uniform(0, 6.28)
        l = rng.uniform(.12, .46)
        c = top + [math.cos(a) * l, rng.uniform(.08, .42) * (1.15 - l), math.sin(a) * l]
        bar(top, c, .022)
        r = rng.uniform(.13, .22)
        for k in range(230):
            d = rng.normal(0, 1, 3)
            d /= np.linalg.norm(d)
            p = c + d * [r, r * .62, r] * rng.random() ** .4
            i0 = len(V)
            V.extend(rng.normal(0, 1, (3, 3)) * rng.uniform(.010, .020) + p)
            F.append([i0, i0 + 1, i0 + 2])
            M.append(1)
    v = np.array(V)
    me = bpy.data.meshes.new('blossom%d' % seed)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], F)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', M)
    me.update()
    return me


def forest(t, count=3400, seed=3):
    """Conifers, blossom trees and a few lantern lights on the foot hills"""
    rng = np.random.default_rng(seed)
    dg = bpy.context.evaluated_depsgraph_get()
    needles, trunkm = bpy.data.materials['needles'], bpy.data.materials['pine wood']
    pines = [pine_mesh(20 + s, (trunkm, needles)) for s in range(4)]
    plums = [blossom_far(60 + s, (trunkm, _plain('far bloom %d' % s, c))) for s, c in enumerate([(.80, .50, .60), (.82, .74, .78), (.78, .40, .54)])]
    glow = bpy.data.materials.new('far lantern')
    glow.use_nodes = True
    b = [q for q in glow.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'][0]
    b.inputs['Emission Color'].default_value = (1, .46, .15, 1)
    b.inputs['Emission Strength'].default_value = 3.2
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    bulb = bpy.context.object
    bulb.data.materials.append(glow)
    bulb.hide_render = True
    n = 0
    for k in range(count):
        a, r = rng.uniform(0, 6.28), 46 + 240 * rng.random() ** 1.5
        x, z = math.sin(a) * r, -math.cos(a) * r
        hit, loc, nr, _, ob, _ = bpy.context.scene.ray_cast(dg, Vector((x, -z, 400)), Vector((0, 0, -1)))
        if not hit or not ob.name.startswith('foothills'):
            continue
        bloom = r < 120 and rng.random() < .72
        q = bpy.data.objects.new('pinetree', plums[int(rng.integers(3))] if bloom else pines[int(rng.integers(4))])
        s = rng.uniform(5, 10.5) if not bloom else rng.uniform(4.5, 7.5)
        q.location = loc
        q.scale = (s * .9, s * .9, s * rng.uniform(.9, 1.3))
        if bloom and rng.random() < .16 and r < 95:
            l = bpy.data.objects.new('pinelight', bulb.data)
            l.location = (loc.x + rng.normal(0, 2), loc.y + rng.normal(0, 2), loc.z + rng.uniform(2.0, 3.2))
            l.scale = (.17, .17, .23)
            bpy.context.scene.collection.objects.link(l)
            geo.tag(l, kind='skip')
        q.rotation_euler = (0, 0, rng.uniform(0, 6.28))
        bpy.context.scene.collection.objects.link(q)
        geo.tag(q, kind='skip')
        n += 1
    print('[sky] %d trees on the hills' % n, flush=True)


# ------------------------------------------------------------------ painting

def moon_disc(d, up, right, moon, radius):
    """Painting of the full moon: ragged grey seas, bright rays, bright rim. Returns (mask, brightness 0..1)"""
    x, y = (d @ right) / math.sin(math.radians(radius)), (d @ up) / math.sin(math.radians(radius))
    r = np.hypot(x, y)
    mask = np.clip((1.0 - r) * radius * W / 360 * 1.3 + .5, 0, 1) * ((d @ moon) > 0)
    from ff_moon_geo import noise2
    k = mask > 0
    x, y, r = x[k], y[k], r[k]
    wx, wy = x + noise2(x, y, .42, 3, 5, .6) * .17, y + noise2(x, y, .42, 4, 5, .6) * .17
    f = np.zeros_like(x)
    for cx, cy, rx, ry, a in [(-.32, .44, .33, .27, 1), (.20, .44, .21, .18, 1), (.42, .16, .27, .20, 1), (.70, .32, .10, .09, .8), (.66, -.08, .15, .20, .8), (.36, -.16, .15, .12, .7), (-.60, .10, .30, .42, .9),
                              (-.24, -.30, .27, .20, .8), (-.55, -.40, .16, .14, .8), (-.08, .12, .24, .13, .6), (.02, .74, .44, .06, .5)]:
        f = f + a * np.exp(-1.15 * (((wx - cx) / rx) ** 2 + ((wy - cy) / ry) ** 2))
    n = noise2(x, y, .20, 5, 5, .62)
    sea = img.smooth(.20, .78, f + n * .34) * (.86 + .26 * noise2(x, y, .11, 6, 4))
    ray = np.zeros_like(x)
    for cx, cy, s, n_ in [(-.10, -.70, .9, 9), (-.34, .16, .35, 7), (-.62, .20, .22, 5)]:       # bright ray craters
        dx, dy = x - cx, y - cy
        q, a = np.hypot(dx, dy), np.arctan2(dy, dx)
        ray = np.maximum(ray, np.exp(-(q / .040) ** 2) + .50 * np.exp(-q / s * 2.4) * np.clip(np.cos(a * n_ + noise2(a * 2, 0 * a, .7, 9) * 2) * .5 + .3, 0, 1))
    b = np.zeros(mask.shape, np.float32)
    b[k] = np.clip(.80 - .62 * sea + .28 * ray * (1 - .5 * sea) + .16 * noise2(x, y, .09, 7, 5) + .26 * img.smooth(.87, 1.0, r), 0, 1)
    return mask, b


def night_clouds(az, el, moon_az, moon_el):
    """Thin cloud from a daylight scan: its sun is moved to the moon, luminance keeps the structure. Returns (cover, glow)"""
    f = ph.hdri('kloofendal_38d_partly_cloudy_puresky', '4k')
    ph.used_for('kloofendal_38d_partly_cloudy_puresky', 'structure of the moonlit clouds in the sky panorama')
    im = bpy.data.images.load(f, check_existing=True)
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[::-1, :, :3]
    h, w = a.shape[:2]
    l = a.mean(-1)
    k = np.unravel_index(int(l.argmax()), l.shape)
    sun_az, sun_el = (k[1] + .5) / w * 360, 90 - (k[0] + .5) / h * 180
    from scipy.ndimage import map_coordinates
    q = np.where(el < moon_el, el * sun_el / moon_el, sun_el + (el - moon_el) * (90 - sun_el) / (90 - moon_el))
    x = ((az - moon_az + sun_az) % 360) / 360 * w - .5
    y = (90 - np.maximum(q, 1.5)) / 180 * h - .5
    s = [map_coordinates(a[..., i], [y, x], order=1, mode='wrap') for i in range(3)]
    s = np.stack(s, -1)
    red = s[..., 0] / np.maximum(s[..., 2], 1e-6)                          # blue sky .4 .. grey cloud 1
    cover = img.smooth(np.percentile(red[el > 15], 25), np.percentile(red[el > 15], 97), red)
    return cover.astype(np.float32), s


def tone(c, exposure):
    """Radiance that the game shows as the sRGB colour c (0..255)"""
    x = np.linspace(0, 12, 60000)
    y = img.display(np.repeat(x[:, None], 3, 1).astype(np.float32), 1.0)[:, 0]
    return np.interp(np.asarray(c, float) / 255, y, x) / exposure


def paint(f, moon_dir, exposure, seed=11, moon_el=None):
    """Compose sky, spires, mist and moon. f = render with rgb (moonlit rock on black), alpha, z. Returns linear picture (h, w, 3)"""
    from scipy.ndimage import gaussian_filter
    T = lambda *c: tone(c, exposure)
    az, el = dirs()
    a, e = np.radians(az), np.radians(el)
    D = np.stack([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)], -1).astype(np.float32)
    m = np.asarray(moon_dir, float)
    if moon_el is not None:                                                # the visible disc may stand a little lower than the light
        h = math.hypot(m[0], m[2])
        q = math.radians(moon_el)
        m = np.array([m[0] / h * math.cos(q), math.sin(q), m[2] / h * math.cos(q)])
    maz, mel = math.degrees(math.atan2(m[0], -m[2])) % 360, math.degrees(math.asin(m[1]))
    ang = np.degrees(np.arccos(np.clip(D @ m, -1, 1)))
    # --- sky
    zen, mid, hor = T(27, 37, 79), T(49, 65, 121), T(82, 101, 156)
    t = np.clip(el, 0, 90)[..., None]
    sky = zen + (mid - zen) * np.exp(-t / 30) + (hor - mid) * np.exp(-t / 9)
    glow = lambda s: np.exp(-ang / s)[..., None]
    sky = sky + glow(2.2) * T(112, 104, 122) + glow(8) * T(54, 58, 92) + glow(26) * T(32, 40, 76)
    cov, _ = night_clouds(az, el, maz, mel)
    cov = np.clip(cov * 1.05, 0, 1) * img.smooth(-2, 9, el)
    u, v = (az - maz + 180) % 360 - 180, el - mel                           # a torn cloud drifts across the foot of the moon
    veil = img.smooth(.0, .75, 1 - ((u - 3.3) / 5.6) ** 2 - ((v + 1.15 - .05 * u) / .85) ** 2 + 1.15 * fbm(az, el, 2.6, .55, seed + 77, 5))
    veil = np.where(np.abs(u) < 14, veil, 0) * .9
    cov = np.maximum(cov, veil)
    lit = T(60, 75, 124) + glow(7) * T(150, 150, 152) + glow(22) * T(78, 88, 118)
    c = cov[..., None]
    sky = sky * (1 - .62 * c) + lit * (.45 + .75 * c) * c * .80
    rng = np.random.default_rng(seed)                                       # a few stars away from the moon
    st = np.zeros(az.shape, np.float32)
    for i in range(520):
        y, x = int(H * rng.random() ** 1.4 * .75), int(rng.random() * W)
        st[y, x] = rng.random() ** 6 * .95 + .03
    st = gaussian_filter(st, .60 * W / 4096 + .08) * .55
    sky = sky + (st * np.clip(1 - cov * 1.6, 0, 1) * img.smooth(9, 26, el) * img.smooth(6, 22, ang))[..., None] * np.array([.85, .92, 1.0])
    up = np.array([0, 1.0, 0]) - m * m[1]
    up /= np.linalg.norm(up)
    right = np.cross(m, up)
    mask, b = moon_disc(D, up, right, m, 3.75)
    dim = 1 - .40 * cov - .45 * veil
    bb = b[..., None]                                                        # painted in display values: the seas stay visible on the bright disc
    disc = np.zeros_like(sky)
    near = mask > 0
    disc[near] = tone(np.array([198, 180, 178]) * (1 - bb[near]) + np.array([243, 229, 212]) * bb[near], exposure)
    sky = sky * (1 - mask[..., None]) + (mask * dim)[..., None] * disc + (mask * (1 - dim))[..., None] * lit * .6
    # --- mist: colour follows the moon
    fogc = T(74, 89, 142) + (T(99, 114, 167) - T(74, 89, 142)) * np.exp(-np.maximum(el, 0) / 5)[..., None] + glow(13) * T(84, 88, 122) + glow(42) * T(46, 54, 92)
    z = np.where(f['alpha'] > .5, np.minimum(f['z'], 1e5), 1e5)
    al = f['alpha'][..., None]
    rock = f['rgb'] / np.maximum(al, 1e-3) * .29
    hgt = 1.6 + np.sin(e) * z                                              # world height of what is seen
    far = 1 - np.exp(-z / 900.0)                                           # aerial haze
    n1 = fbm(az, el, 26, 7, seed, 5)
    n2 = fbm(az, el, 9, 2.6, seed + 1, 5)
    low = np.exp(-np.maximum(hgt + 6 + n1 * 34 + n2 * 14, 0) / (22 + z * .040)) * (1 - np.exp(-z / 130))
    cover = 1 - (1 - np.clip(far, 0, 1) * .90) * (1 - np.clip(low * 1.1, 0, .96))
    # waterfalls: thin pale threads on three cliffs
    for faz, e0, e1, wd in [(31.0, 9.8, 3.6, .22), (-52.5, 11.5, 5.0, .20), (128.0, 12.5, 4.5, .24), (231.0, 12.0, 4.8, .22)]:
        d = (az - faz + 180) % 360 - 180 + .25 * fbm(az, el, 3, 1.1, seed + 90, 3)
        k = np.exp(-(d / (wd * (1 + .5 * np.clip((e0 - el) / (e0 - e1), 0, 1)))) ** 2) * img.smooth(e0 + .3, e0 - .3, el) * img.smooth(e1 - .4, e1 + 1.2, el)
        k = k * np.clip(.62 + fbm(az, el, .30, 1.6, seed + 91, 3) * .9, 0, 1) * (z < 5e4) * .55
        rock = rock * (1 - k[..., None]) + T(128, 142, 180) * k[..., None]
    rock = rock * (1 - cover[..., None]) + fogc * cover[..., None]
    out = sky * (1 - al) + rock * al
    # drifting sheets between the layers: they hide what lies behind them
    for i, (dist, top, op) in enumerate([(1000, 9.0, .60), (640, 6.5, .62), (330, 4.0, .66), (185, 2.2, .66), (90, .2, .75)]):
        s1 = fbm(az, el, 30 - i * 3, 5.5 - i * .5, seed + 20 + i, 6, .56)
        s2 = fbm(az, el, 12, 1.5, seed + 40 + i, 5, .55)
        edge = top + s1 * 8.5 + 1.8 * fbm(az, el * 0, 40, 9, seed + 60 + i, 3)
        d = img.smooth(edge + 3.4, edge - 4.4, el) * (.60 + .62 * s2 + .28 * s1)
        d = np.clip(d, 0, 1) * op
        d = d * np.where(z > dist, 1, 0) if i < 4 else d * np.where(z > 60, 1, 0)
        d = gaussian_filter(d.astype(np.float32), .8, mode=('nearest', 'wrap'))
        c = fogc * (1.04 + .40 * s2[..., None])
        out = out * (1 - d[..., None]) + c * d[..., None]
    # nothing but mist below the horizon
    k = img.smooth(.6, -5.0, el + n2 * 1.5)[..., None]
    out = out * (1 - k * .9) + fogc * .62 * k * .9
    # the top edge runs into one colour: straight up the game repeats the first row
    k = img.smooth(47, 60, el)[..., None]
    out = out * (1 - k) + out[:3].mean((0, 1)) * k
    return np.maximum(out, 0).astype(np.float32), mask


def relight(f, moon_az):
    """Spires in front of the moon show us their dark side: a painter's light from the upper left and stronger relief give them form.
    Normals come from the depth of the render."""
    from scipy.ndimage import gaussian_filter
    wrap = dict(mode=('nearest', 'wrap'))
    az, el = dirs()
    a, e = np.radians(az), np.radians(el)
    D = np.stack([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)], -1).astype(np.float32)
    z = np.where(f['alpha'] > .5, np.minimum(f['z'], 6e4), 6e4).astype(np.float32)
    ok = z < 5e4
    P = D * z[..., None]
    d = lambda v, ax: np.roll(v, -1, ax) - np.roll(v, 1, ax)
    n = np.cross(d(P, 1), d(P, 0))
    n *= -np.sign((n * D).sum(-1, keepdims=True))
    good = ok & (np.abs(d(z, 1)) < .05 * z) & (np.abs(d(z, 0)) < .05 * z)
    good[0] = good[-1] = False
    n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9) * good[..., None]
    n = np.stack([gaussian_filter(n[..., i], 1.1, **wrap) for i in range(3)], -1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
    l = np.stack([-np.cos(a), 0 * a, -np.sin(a)], -1) * .62 - D * [.42, 0, .42] + np.array([0, .66, 0])
    l /= np.linalg.norm(l, axis=-1, keepdims=True)
    q = np.clip((n * l).sum(-1), 0, 1) * gaussian_filter(good.astype(np.float32), .8, **wrap)
    y, m = f['rgb'].mean(-1), ok.astype(np.float32)
    detail = np.clip(y / np.maximum(gaussian_filter(y * m, 7, **wrap) / np.maximum(gaussian_filter(m, 7, **wrap), 1e-3), 1e-5), .25, 3)
    w = img.smooth(112, 48, np.abs((az - moon_az + 180) % 360 - 180))
    k = 1 + w * (detail ** 1.45 * (.52 + 3.7 * q ** 1.35) - 1)
    top = float(np.percentile(y[ok & (w < .1)], 90))     # nothing gets brighter than rock in full moonlight on the other side
    v = np.maximum(y * k, 1e-6)
    k = k * np.where(w > 0, np.minimum(1, (.7 * top + .5 * top * (1 - np.exp(-np.maximum(v - .7 * top, 0) / (.5 * top)))) / v), 1)
    return dict(f, rgb=f['rgb'] * k[..., None].astype(np.float32))


def _denoise(f, n=6, lap=48):
    """Denoise the picture in strips: a whole panorama at once would need several GB"""
    import pyoidn
    out = np.empty_like(f['rgb'])
    w = out.shape[1]
    e = [w * i // n for i in range(n + 1)]
    for a, b in zip(e[:-1], e[1:]):
        x0, x1 = max(0, a - lap), min(w, b + lap)
        cut = lambda k, lo: np.ascontiguousarray(np.clip(f[k][:, x0:x1], lo, 1))
        d = pyoidn.denoise(np.ascontiguousarray(f['rgb'][:, x0:x1]), cut('albedo', 0), cut('normal', -1), hdr=True)
        out[:, a:b] = d[:, a - x0:b - x0]
    return out


def _mem(what):
    import resource
    now = [l for l in open('/proc/self/status') if l.startswith('VmRSS')][0].split()[1]
    print('[sky] memory %-10s now %5d MB, peak %5d MB' % (what, int(now) // 1024, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024), flush=True)


def make(path, moon_dir, moon_col, exposure, spp=48, cache=None, q=84, repaint=False, moon_el=None):
    """Render (or reuse) the spires and write the panorama picture. Returns (sky entry, linear picture, mask of the moon)"""
    npz = (cache or os.environ.get('FF_TMP', '/tmp')) + '/spires.npz'
    if repaint and os.path.exists(npz):
        d = np.load(npz)
        f = {k: d[k].astype(np.float32) for k in d}
    else:
        rend.reset()
        _mem('start')
        t = mountains(moon_dir)
        _mem('mountains')
        forest(t)
        _mem('forest')
        rend.world_color((.085, .115, .20), 1.0)
        rend.sun(moon_dir, [c * 1.0 for c in moon_col], 3)
        bpy.context.scene.render.film_transparent = True
        cam = rend.camera((0, 1.62, 0), (0, 1.62, 1))                     # centre of the picture = +Z, so u = 0 is -Z
        c = cam.data
        c.type = 'PANO'
        t = c if hasattr(c, 'panorama_type') else c.cycles
        t.panorama_type = 'EQUIRECTANGULAR'
        t.latitude_min, t.latitude_max = math.radians(EL0), math.radians(EL1)
        t.longitude_min, t.longitude_max = -math.pi, math.pi
        c.clip_end = 1e5
        bpy.context.scene.cycles.max_bounces = 2
        f = rend.frame(W, H, spp, denoise=False, extra=('z',))
        _mem('render')
        rend.reset()
        f['rgb'] = _denoise(f)
        _mem('denoise')
        f = {k: f[k] for k in ('rgb', 'alpha', 'z')}
        np.savez(npz, rgb=f['rgb'].astype(np.float16), alpha=f['alpha'].astype(np.float16), z=np.minimum(f['z'], 6e4).astype(np.float32))
    f = relight(f, math.degrees(math.atan2(moon_dir[0], -moon_dir[2])) % 360)
    lin, mask = paint(f, moon_dir, exposure, moon_el=moon_el)
    n = img.save_jpg(os.path.join(mat.OUT, path), img.display(lin, exposure), q, 2)
    np.save((cache or os.environ.get('FF_TMP', '/tmp')) + '/sky_lin.npy', lin.astype(np.float16))
    np.save((cache or os.environ.get('FF_TMP', '/tmp')) + '/sky_moon.npy', mask.astype(np.float16))
    print('[sky] %s %dx%d %d KB' % (path, W, H, n // 1024), flush=True)
    return {'img': path, 'el0': EL0, 'el1': EL1, 'yaw': 0}, lin, mask


def world(cache=None, gain=1.0, tint=(1, 1, 1)):
    """Use the painted sky as the scene's world. The moon lights through rend.sun, so its disc is taken out for diffuse light.
    gain = how much stronger the sky fills the shadows than it looks (film light)."""
    d = cache or os.environ.get('FF_TMP', '/tmp')
    lin, mask = np.load(d + '/sky_lin.npy').astype(np.float32), np.load(d + '/sky_moon.npy').astype(np.float32)
    w, h = 2048, 1024
    small = img.resize(lin, (H // 2, W // 2))
    ms = img.resize(mask, (H // 2, W // 2))

    def full(a, fill_low):
        F = np.zeros((h, w, 3), np.float32)
        r1 = int(round((90 - EL1) / 180 * h))
        k = a.shape[0]
        F[:r1] = a[:2].mean((0, 1))
        F[r1:r1 + k] = a[:h - r1]
        F[r1 + k:] = fill_low
        return F
    low = small[-6:].mean((0, 1)) * .35
    A = full(small, low)
    dark = small.copy()
    near = (small * 1.0)
    k = ms > .02
    if k.any():
        from scipy.ndimage import binary_dilation
        ring = binary_dilation(k, iterations=5) & ~binary_dilation(k, iterations=1)
        near[k] = small[ring].mean(0)
    Bk = full(near, low)
    # equirectangular picture of Blender: u = 0.25 looks along +Y (game -Z), u grows clockwise
    im = []
    for n_, a in (('skycam', A), ('skylight', Bk)):
        a = np.roll(a, w // 4, 1)
        b = bpy.data.images.new(n_, w, h, float_buffer=True)
        b.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h, w, 1), np.float32)], -1).ravel())
        b.update()
        im.append(b)
    wd = rend.world_color((1, 1, 1), 1.0)
    nt = wd.node_tree
    bg = rend._bg(wd)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    e = []
    for b in im:
        n_ = nt.nodes.new('ShaderNodeTexEnvironment')
        n_.image = b
        nt.links.new(tc.outputs['Generated'], n_.inputs[0])
        e.append(n_)
    lp, mx = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    ml = nt.nodes.new('ShaderNodeVectorMath')
    ml.operation = 'MULTIPLY'
    ml.inputs[1].default_value = [gain * c for c in tint]
    nt.links.new(e[1].outputs[0], ml.inputs[0])
    nt.links.new(lp.outputs['Is Diffuse Ray'], mx.inputs[0])
    nt.links.new(e[0].outputs[0], mx.inputs[6])
    nt.links.new(ml.outputs[0], mx.inputs[7])
    nt.links.new(mx.outputs[2], bg.inputs[0])
    return wd
