"""Splash crown, streams and drops for the effect atlas.

The crown follows the known kinematics of a splash: water leaves the opening neck of the cavity in a sheet, every element of it then
flies on its own ballistic path; the rim gathers into fingers, and drops pinch off from the fingers. Rendered as real glass-clear
water with some air in it, once for light from each direction (see fx_gas.LIGHTS).
"""
import math

import bpy
import bmesh  # only exists once bpy is loaded
import numpy as np

from ff import rend
from fx_bits import ns

F = np.float32
FRAMES = 12
DUR = .86                   # life of the crown in the units below (cell width = 1); in the game about 0.5 s for a splash 0.5 m high
V0, GR, FN = 2.75, 7.4, 17


def _obj(v, f, mat, smooth=True):
    me = bpy.data.meshes.new('w')
    me.from_pydata([(float(a), float(-c), float(b)) for a, b, c in v], [], [tuple(int(i) for i in q) for q in f])
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    me.materials.append(mat)
    o = bpy.data.objects.new('w', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def water(air=.10, rough=.03):
    m = bpy.data.materials.new('water')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    o, mx, g, tr, add, d = N('ShaderNodeOutputMaterial'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfGlass'), N('ShaderNodeBsdfTranslucent'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfDiffuse')
    g.inputs['IOR'].default_value = 1.333
    g.inputs['Roughness'].default_value = rough
    for q in (tr, d):
        q.inputs[0].default_value = (.96, .96, .96, 1)
    add.inputs[0].default_value = .5
    L(tr.outputs[0], add.inputs[1])
    L(d.outputs[0], add.inputs[2])
    mx.inputs[0].default_value = air
    L(g.outputs[0], mx.inputs[1])
    L(add.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs[0])
    return m


def light_from(d, spread=.55):
    """Soft light out of a cone around the game direction d; a white wall facing it reads 1"""
    w = bpy.data.worlds.new('W')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    tc, dot, mr, bg, o = N('ShaderNodeTexCoord'), N('ShaderNodeVectorMath'), N('ShaderNodeMapRange'), N('ShaderNodeBackground'), N('ShaderNodeOutputWorld')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (d[0], -d[2], d[1])
    mr.interpolation_type = 'SMOOTHSTEP'
    c = math.cos(spread)
    mr.inputs['From Min'].default_value = c - .10
    mr.inputs['From Max'].default_value = c + .10
    L(tc.outputs['Generated'], dot.inputs[0])
    L(dot.outputs['Value'], mr.inputs['Value'])
    mul = N('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 1 / math.sin(spread) ** 2
    L(mr.outputs[0], mul.inputs[0])
    L(mul.outputs[0], bg.inputs[1])
    L(bg.outputs[0], o.inputs[0])


def ball(c, r, stretch, vel, seed):
    """Drop, drawn out along its velocity"""
    n, m = 14, 8
    a, b = np.meshgrid(np.arange(n) / n * 2 * np.pi, np.linspace(0, np.pi, m), indexing='ij')
    p = np.stack([np.cos(a) * np.sin(b), np.cos(b), np.sin(a) * np.sin(b)], -1).reshape(-1, 3)
    p *= (1 + .10 * ns(p, 1.4, seed, 1))[:, None]
    y = np.asarray(vel, F) / (np.linalg.norm(vel) + 1e-6)
    x = np.cross(y, [.1, .2, 1.0])
    x /= np.linalg.norm(x) + 1e-6
    z = np.cross(x, y)
    p[:, 1] *= stretch
    p = (p[:, :1] * x + p[:, 1:2] * y + p[:, 2:] * z) * r + np.asarray(c, F)
    i = np.arange(n * m).reshape(n, m)
    j = np.roll(i, -1, 0)
    f = np.stack([i[:, :-1], i[:, 1:], j[:, 1:], j[:, :-1]], -1).reshape(-1, 4)
    return p, f


def crown(t, seed=3):
    """Sheet, jets and drops at time t: list of (vertices, faces). Water level y = 0, centre x = z = 0."""
    rng = np.random.default_rng(seed)
    NT, NA = 52, 420
    th = np.arange(NA) / NA * 2 * np.pi
    # jets: uneven spacing and strength
    ph = (np.arange(FN) + rng.uniform(-.34, .34, FN)) / FN * 2 * np.pi
    am = rng.uniform(.25, 1.0, FN)
    d = np.abs((th[:, None] - ph[None] + np.pi) % (2 * np.pi) - np.pi)
    fin = (am * np.exp(-(d / .10) ** 2)).max(1)
    ring = np.stack([np.cos(th), np.sin(th), th * 0], 1)
    slow = 1 + .17 * ns(ring, 1.0, 3.0 + seed, 2)               # one side stands higher
    fall = .5 * GR

    def fly(T, age, boost, k):
        """Element that left the neck at time T, seen age later; k = its angle index"""
        e = np.exp(-T * 3.0)
        v = V0 * e * slow[k] * boost
        out = (.80 * np.exp(-T * 5.0) + .20) * v * .62          # the first water is thrown outwards, later water rises steeply
        lag = age / (1 + .55 * age)                             # the thin sheet is braked by the air
        return .07 + .26 * (1 - np.exp(-3.4 * T)) + out * lag, v * age - fall * age * age, out, v

    tau = np.linspace(0, 1, NT) ** 1.8 * min(t, .40)
    T, A = np.meshgrid(tau, np.arange(NA), indexing='ij')
    age = np.maximum(t - T, 0)
    rim = np.exp(-T / .022)
    r, y, _, _ = fly(T, age, .84 + .13 * fin[A] * rim, A)
    q = np.stack([np.cos(th)[A] * r, y, np.sin(th)[A] * r], -1).reshape(-1, 3)
    # wrinkles in the sheet catch the light
    amp = .016 * np.clip(age, 0, .35).ravel() / .35
    n0 = np.stack([np.cos(th)[A], np.full_like(T, .5), np.sin(th)[A]], -1).reshape(-1, 3)
    n0 /= np.linalg.norm(n0, axis=1)[:, None]
    q = q + n0 * (amp * ns(q, 6.5, seed + 1.3, 3))[:, None]
    # thickness: the sheet drains into the rim
    thick = (.0045 + .012 * rim + .006 * np.exp(-age * 9)) * (1 - .35 * np.clip(t / DUR, 0, 1))
    th2 = thick.ravel()[:, None] * (1 + .6 * (fin[A] * rim).ravel()[:, None])
    a, b = q + n0 * th2, q - n0 * th2
    i = np.arange(NT * NA).reshape(NT, NA)
    k = np.roll(i, -1, 1)
    f1 = np.stack([i[:-1], i[1:], k[1:], k[:-1]], -1).reshape(-1, 4)
    # holes tear open late in life, where the sheet is thinnest
    m = ns(np.stack([np.cos(th)[A] * 2.0, T * 7, np.sin(th)[A] * 2.0], -1).reshape(-1, 3), 1.7, seed + 9.0, 2)
    tear = (m > 1.0 - 1.45 * smooth(.22, .85, t / DUR)) & (rim.ravel() < .72)
    bad = tear | (q[:, 1] < -.012)
    f1 = f1[bad[f1].sum(1) <= 1]
    out = [(a, f1), (b, f1[:, ::-1])]
    rimq = np.stack([i[0], k[0], k[0] + NT * NA, i[0] + NT * NA], -1)
    out.append((np.concatenate([a, b]), rimq[~bad[i[0]]]))
    # jets grow out of the rim, thin out and shed drops
    for s in range(FN):
        ki = int(ph[s] / (2 * np.pi) * NA) % NA
        c, z = math.cos(th[ki]), math.sin(th[ki])
        top = .84 + .13 * fin[ki]
        ln = .05 + .30 * am[s] * smooth(.03, .30, t)
        bs = np.linspace(top - .02, top + ln, 12)
        rr, yy, uu, vv = fly(np.zeros(12), np.full(12, t), bs, np.full(12, ki))
        ok = yy > -.02
        if ok.sum() > 3:
            path = np.stack([c * rr, yy, z * rr], 1)[ok]
            g = np.linspace(0, 1, len(path))
            w = .0125 * (.55 + .45 * am[s]) * (1 - .55 * g) * (1 + .30 * np.sin(g * 11 + s + t * 14)) * (1 - .4 * t / DUR)
            w[-1] *= 1.5
            out.append(_tube(path, w))
        for j in range(int(rng.integers(1, 4))):
            tb, sp, dw, sz = .05 + .09 * j + rng.uniform(0, .07), top + ln * (1.12 + .22 * j) + rng.uniform(0, .07), rng.uniform(-.05, .05), rng.uniform(.006, .0145) * (1 - .12 * j)
            if t < tb:
                continue
            rr, yy, uu, vv = fly(0.0, t, sp, ki)
            if yy < 0:
                continue
            az = th[ki] + dw
            vel = np.array([math.cos(az) * uu, vv - GR * t, math.sin(az) * uu])
            out.append(ball((math.cos(az) * rr, yy, math.sin(az) * rr), sz, 1.1 + .7 * min(np.linalg.norm(vel) / 3, 1), vel, seed + s + j))
    return out


def _tube(path, r, n=9):
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-6
    a = np.cross(t, np.array([.3, .1, 1.0]))
    a /= np.linalg.norm(a, axis=1)[:, None] + 1e-6
    b = np.cross(t, a)
    g = np.arange(n) / n * 2 * np.pi
    v = (path[:, None] + (a[:, None] * np.cos(g)[None, :, None] + b[:, None] * np.sin(g)[None, :, None]) * r[:, None, None]).reshape(-1, 3)
    i = np.arange(len(path) * n).reshape(len(path), n)
    k = np.roll(i, -1, 1)
    f = [tuple(q) for q in np.stack([i[:-1], k[:-1], k[1:], i[1:]], -1).reshape(-1, 4)]
    f += [tuple(i[-1]), tuple(i[0][::-1])]
    return v, f


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def stream(p, k):
    """Distance to a piece of a jet; k = 0: smooth as glass, right behind the hole; 1: twisted strands with loose drops, further down. Both
    end above and below with the same outline, 0.2 to either side, so that any piece fits any other."""
    x, y, z = p
    w = (y / 2 + .5) * 2 * np.pi
    tube = lambda cx, cz, r: np.hypot(x - cx, z - cz) - r
    if not k:
        a = np.arctan2(z, x)
        return tube(.014 * np.sin(w), 0, .195 * (1 + .06 * np.sin(w) + .06 * np.sin(w * 2 + a * 2) + .035 * np.sin(w * 3 - a * 3)) * (1 + .06 * np.cos(a * 2 + w)))
    d = np.full_like(x, 9)
    for q, f, s in ((0, 2, .30), (np.pi, 3, -.26), (np.pi / 2, 2, -.34)):
        e = tube(.115 * np.cos(w + q), .10 * np.sin(w + q), .088 * (1 + s * np.sin(w * f)))
        h = np.maximum(.035 - np.abs(d - e), 0) / .035                          # where strands touch, the skin of the water closes the gap
        d = np.minimum(d, e) - h * h * .035 / 4
    for cx, cy, r in ((.31, .55, .032), (-.33, -.18, .040), (.29, -.62, .026), (-.29, .80, .022)):
        d = np.minimum(d, (np.sqrt((x - cx) ** 2 + ((y - cy) / 1.8) ** 2 + z * z) - r) * .7)
    return d


def trace(dist, w, h, height, lights, air=.12, ss=4, spread=.75):
    """Water given by its distance function, seen along -z: light that is mirrored by its skin and light that is bent twice on its way through.
    Exact and free of grain, for shapes that are simple enough. What goes nearly straight on is a hole in the picture. Same result as render()"""
    y, x = np.meshgrid(height / 2 - (np.arange(h * ss) + .5) / (h * ss) * height, ((np.arange(w * ss) + .5) / (w * ss) - .5) * height * w / h, indexing='ij')
    P = np.stack([x.ravel(), y.ravel(), np.full(x.size, .6)])
    D = np.zeros_like(P)
    D[2] = -1
    L = np.stack([np.asarray(d, float) / np.linalg.norm(d) for d in lights.values()])
    c0, c1 = math.cos(spread * 1.25), math.cos(spread * .75)
    lamp = lambda d: smooth(c0, c1, L @ d) / math.sin(spread) ** 2                # soft cone; a white wall that faces it reads 1

    def march(p, d, s):
        on = np.ones(p.shape[1], bool)
        for _ in range(90):
            q = dist(p) * s
            on &= (q > 5e-4) & (np.abs(p[2]) < .7)
            if not on.any():
                break
            p = p + d * np.where(on, np.maximum(q * .75, 4e-4), 0)
        return p

    def normal(p):
        e = 1e-3 * np.eye(3)
        n = np.stack([dist(p + e[i][:, None]) - dist(p - e[i][:, None]) for i in range(3)])
        return n / np.maximum(np.linalg.norm(n, axis=0), 1e-9)

    P = march(P, D, 1)
    hit = np.abs(dist(P)) < 5e-3
    out = np.zeros((len(L), P.shape[1]))
    p, d = P[:, hit], D[:, hit]
    n = normal(p)
    fresnel = lambda c: .02 + .98 * (1 - np.clip(c, 0, 1)) ** 5
    c = -(d * n).sum(0)
    f = fresnel(c)
    got = f * lamp(d + 2 * c * n) + air * (.5 * np.abs(L @ n) + .25)
    left, thru = (1 - f) * (1 - air), 0
    r = 1 / 1.333
    d = r * d + (r * c - np.sqrt(np.maximum(1 - r * r * (1 - c * c), 0))) * n
    for _ in range(4):                                                            # what cannot leave is mirrored inside
        p = march(p + d * 4e-3, d, -1)
        n = -normal(p)
        c = -(d * n).sum(0)
        k = 1 - 1.333 ** 2 * (1 - c * c)
        go = k > 0
        f = np.where(go, fresnel(np.sqrt(np.maximum(k, 0))), 1)
        away = 1.333 * d + (1.333 * c - np.sqrt(np.maximum(k, 0))) * n
        e = np.where(go, left * (1 - f), 0)
        s = smooth(.55, .9, -away[2])
        thru = thru + e * s
        got += e * (1 - s) * lamp(away)
        left = left * f
        d = d + 2 * c * n
    out[:, hit], a = np.minimum(got, 4), np.zeros(hit.size)
    a[hit] = np.maximum(1 - thru, .32)
    box = lambda a: a.reshape(h, ss, w, ss).mean((1, 3))
    im = {name: box(out[i]) for i, name in enumerate(lights)}
    im['alpha'] = box(a)
    return im


def drops(rng, k):
    """0 a single drop, 1 a small group, 2 fine spray"""
    out = []
    for i in range((1, 6, 26)[k]):
        r = (.30, rng.uniform(.05, .15), rng.uniform(.012, .042))[k]
        a, q = rng.random() * 6.28, math.sqrt(rng.random()) * (0, .32, .42)[k]
        out.append(ball((math.cos(a) * q, math.sin(a) * q, 0), r, (1.18, 1.35, 1.3)[k], (.15, -1, 0), float(rng.random() * 40)))
    return out


def render(parts, w, h, height, center, lights, spp=48, air=.10, ss=2):
    """parts seen orthographically; height = world units over the picture. Returns {light: image, 'alpha': opacity}"""
    import pyoidn
    rend.reset()
    sc = bpy.context.scene
    sc.render.film_transparent = True
    sc.cycles.film_transparent_glass = True
    sc.cycles.film_transparent_roughness = .2
    sc.cycles.transmission_bounces = 8
    sc.cycles.max_bounces = 10
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = True
    sc.cycles.sample_clamp_direct = 6
    sc.cycles.sample_clamp_indirect = 3
    m = water(air)
    for v, f in parts:
        if len(f):
            _obj(v, f, m)
    rend.camera((center[0], center[1], 20), (center[0], center[1], 0), ortho=height)
    out = {}
    for name, d in lights.items():
        light_from(d)
        f = rend.frame(w * ss, h * ss, spp, denoise=False)
        rgba = pyoidn.denoise(np.ascontiguousarray(np.minimum(f['rgb'], 6.0)), hdr=True)
        al = pyoidn.denoise(np.ascontiguousarray(np.repeat(f['alpha'][..., None], 3, 2)), hdr=False)[..., 0] if 'alpha' not in out else None
        box = lambda a: a.reshape(h, ss, w, ss).mean((1, 3))
        out[name] = box(np.minimum(rgba.mean(-1), 4.0))
        if al is not None:
            out['alpha'] = np.clip(box(al), 0, 1)
    return out
