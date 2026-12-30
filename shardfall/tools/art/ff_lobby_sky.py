"""The far view of the lobby: snow mountains, cliffs with pavilions, waterfalls and banks of mist under a dusk sky.

The sky is an evening HDRI. The snow range grows by uplift and rivers in a height field and is drawn by ray marching, the cliffs and
halls are modelled and path-traced, the mist is integrated along every ray afterwards.
    build(cache, out)   -> sky_lobby.jpg (all round, soft), lobby_far_a.jpg (the part players look at, twice as fine, shown on a curved
                           sheet of 70 m radius) and cache/pano.npy (the same picture as light, for look renders and the bake)
    world(cache)        -> uses that picture as Blender world
Azimuth 0 = straight ahead (-z), positive to the right.
"""
import math, os, time
import numpy as np
import bpy
from ff import rend, mat, geo, img, ph, pano

W, EL0, EL1 = 4096, -13.0, 41.0                       # all round picture (the game gets half of it)
AZ0, AZ1, TEL0, TEL1 = -49.0, 49.0, -10.5, 14.5       # window with solid things in it
FAZ, FEL = (-46.0, 46.0), (-9.5, 13.5)                # part of it that becomes the fine sheet, 2048 x 512
PD = 2048 / (FAZ[1] - FAZ[0])                         # its pixels per degree
FARC, FARR, FARK = (0.8, 1.6, 4.2), 70.0, 1.5         # centre and radius of the sheet; light a white pixel stands for
SS = 1.5
HDRI, TURN, GAIN = 'glasshouse_sunset', 17.0, 0.165     # degrees to the right for the brightest part of the sky; scale to scene units
SKY = {'img': 'sub/core/sky_lobby.jpg', 'el0': EL0, 'el1': EL1, 'yaw': 0}
FAR = 'sub/core/lobby_far_a.jpg'


# ------------------------------------------------------------------ noise in space

def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff).astype(np.float32) / 32767.5 - 1


def n3(x, y, z, seed=0):
    x, y, z = (np.asarray(a, np.float64) for a in (x, y, z))
    i, j, k = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64)
    f, g, h = x - i, y - j, z - k
    f, g, h = (a * a * (3 - 2 * a) for a in (f, g, h))
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                r = r + _h(i + a, j + b, k + c, seed) * (f if a else 1 - f) * (g if b else 1 - g) * (h if c else 1 - h)
    return r


def fbm(x, y, z, seed=0, o=4, gain=0.5):
    r, a, t = 0, 1.0, 0
    for q in range(o):
        r = r + a * n3(x * 2 ** q, y * 2 ** q, z * 2 ** q, seed + q)
        t += a
        a *= gain
    return r / t


# ------------------------------------------------------------------ solid things

def bigmesh(name, v, f, m, col=None, smooth=True):
    """Fast mesh from arrays: v (n, 3) game coordinates, f (k, 3|4), col = colour per vertex"""
    me = bpy.data.meshes.new(name)
    v, f = np.asarray(v, np.float32), np.asarray(f, np.int32)
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, f.shape[1], dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(f), f.shape[1], np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.full(len(f), smooth))
    if col is not None:
        a = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.concatenate([col, np.zeros((len(col), 1))], 1).astype(np.float32).ravel())
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def normals_grid(P):
    a = np.gradient(P, axis=1)
    b = np.gradient(P, axis=0)
    n = np.cross(a, b)
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)


def pillar(m, cx, cz, r, y0, y1, seed, na=190, nh=170, squash=1.0, turn=0.0, flat=True):
    """Weathered granite pillar with deep vertical cracks and ledges; flat top for a building or a tapering summit.
    Returns (points, normals) for planting."""
    H = y1 - y0
    t = np.linspace(0, 1, nh) ** 0.85
    a = np.linspace(0, 2 * math.pi, na)
    T, A = np.meshgrid(t, a, indexing='ij')
    cr = min(0.10, 0.45 * r / H * 1.6) if flat else min(0.75, 2.9 * r / H)              # length of the crown
    crown = np.clip((T - 1 + cr) / cr, 0, 1)
    prof = (1.38 - 0.42 * T ** 0.8) * (np.sqrt(np.clip(1 - crown ** 2.4, 0, 1)) if flat else np.clip(1 - crown ** 1.35, 0, 1) ** 0.80)
    dx, dz = np.cos(A), np.sin(A) * squash
    ca, sa = math.cos(turn), math.sin(turn)
    dx, dz = dx * ca - dz * sa, dx * sa + dz * ca
    Y = y0 + H * T
    wob = r * 0.42 * (1 - T) * (0.4 if flat else 1.0)
    ox, oz = wob * n3(Y * 0.03, 0 * Y + seed, 0 * Y, 4), wob * n3(Y * 0.03, 0 * Y + seed + 7, 0 * Y, 5)
    X, Z = cx + ox + dx * r * prof, cz + oz + dz * r * prof
    k = 9.0 / r
    q = 0.10 * k
    rid = 1 - np.abs(fbm(X * q, Y * 0.022, Z * q, seed, 3)) * 2.6                          # buttresses and gullies
    med = 0.8 - np.abs(fbm(X * 0.34, Y * 0.085, Z * 0.34, seed + 9, 4)) * 3.2
    blk = np.round(fbm(X * 0.22, Y * 0.30, Z * 0.22, seed + 31, 3) * 5) / 5              # blocks split along joints
    led = np.tanh(fbm(X * 0.07, Y * 0.26, Z * 0.07, seed + 5, 3) * 6) * 0.5                 # ledges: sudden steps with height
    fin = fbm(X * 1.5, Y * 0.9, Z * 1.5, seed + 13, 3)
    amp = np.clip(prof * 1.6, 0.12, 1)
    R = r * prof * (1 + 0.30 * rid - 0.14) + (1.25 * med + 1.5 * blk + 1.15 * led + 0.42 * fin) * amp
    X, Z = cx + ox + dx * R, cz + oz + dz * R
    Y = Y + crown * (1.5 * blk + 1.0 * rid) * (1.0 if flat else 2.2) + 0.5 * fin
    P = np.stack([X, Y, Z], -1)
    n = normals_grid(P)
    n = np.where((n[..., 0] * dx + n[..., 2] * dz + 0.3 * n[..., 1] < 0)[..., None], -n, n)
    rock = np.array([0.128, 0.122, 0.118]) * (1 + 0.40 * blk + 0.22 * fin + 0.25 * np.clip(med, -1, 0.5))[..., None]
    streak = np.clip(fbm(X * 0.7, Y * 0.03, Z * 0.7, seed + 21, 3) * 2.4, 0, 1)
    rock = rock * (1 - 0.62 * streak[..., None])
    grn = np.clip((n[..., 1] - 0.30 + 0.30 * fin + 0.25 * led) * 4.5, 0, 1)
    c = rock * (1 - grn[..., None]) + np.array([0.019, 0.026, 0.015]) * (1 + 0.6 * fin)[..., None] * grn[..., None]
    i = np.arange(nh * na).reshape(nh, na)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    bigmesh('cliff', P.reshape(-1, 3), f, m, np.clip(c, 0.004, 1).reshape(-1, 3))
    return P.reshape(-1, 3), n.reshape(-1, 3)


def pine_mesh(m, seed):
    """Wind-shaped mountain pine, about 7 m: leaning trunk, flat cushions of needles"""
    r = np.random.default_rng(seed)
    V, F, C = [], [], []

    def tri(c, d1, d2, s, col):
        b = len(V)
        V.extend([c - d1 * s * 0.5 - d2 * s * 0.3, c + d1 * s * 0.5 - d2 * s * 0.3, c + d2 * s * 0.6])
        F.append([b, b + 1, b + 2])
        C.extend([col] * 3)
    lean = r.uniform(-0.35, 0.35, 2)
    pts = [np.array([lean[0] * t * t * 4 + r.normal(0, 0.12), t * 6.6, lean[1] * t * t * 4 + r.normal(0, 0.12)]) for t in np.linspace(0, 1, 6)]
    for a, b, w0, w1 in [(pts[i], pts[i + 1], 0.24 - 0.035 * i, 0.205 - 0.035 * i) for i in range(5)]:
        for q in range(5):
            u0, u1 = q * 1.2566, (q + 1) * 1.2566
            k = len(V)
            V.extend([a + np.array([math.cos(u0), 0, math.sin(u0)]) * w0, a + np.array([math.cos(u1), 0, math.sin(u1)]) * w0, b + np.array([math.cos(u1), 0, math.sin(u1)]) * w1, b + np.array([math.cos(u0), 0, math.sin(u0)]) * w1])
            F.extend([[k, k + 1, k + 2], [k, k + 2, k + 3]])
            C.extend([(0.035, 0.026, 0.02)] * 4)
    for i in range(8):
        t = 0.36 + 0.64 * (i / 7)
        p = pts[min(4, int(t * 5))] * (1 - (t * 5) % 1) + pts[min(5, int(t * 5) + 1)] * ((t * 5) % 1) if t < 1 else pts[5]
        a = i * 2.4 + r.uniform(-0.5, 0.5)
        o = np.array([math.cos(a), 0.05, math.sin(a)]) * (2.5 * (1.25 - t) + 0.25) * r.uniform(0.7, 1.2)
        c = p + o
        for q in range(4):                                                              # bough
            e = p + o * (q + 1) / 4
            tri(p + o * (q + 0.5) / 4, o / np.linalg.norm(o), np.array([0, 1.0, 0]), 0.5, (0.03, 0.022, 0.018))
        rx, ry = r.uniform(1.1, 1.75) * (1.25 - 0.5 * t), r.uniform(0.22, 0.38)
        n = int(230 * rx * rx / 2)
        for q in range(n):
            u = r.normal(0, 1, 3)
            u /= np.linalg.norm(u)
            u = u * r.uniform(0.25, 1.0) ** 0.5 * [rx, ry, rx]
            u[1] = abs(u[1]) * 1.2 - 0.05
            d1 = r.normal(0, 1, 3) * [1, 0.35, 1]
            d1 /= np.linalg.norm(d1)
            d2 = np.array([0, 1.0, 0]) + r.normal(0, 0.5, 3)
            d2 /= np.linalg.norm(d2)
            g = r.uniform(0.6, 1.5) * (0.6 + 0.9 * u[1] / max(ry, 0.1) * 0.5)
            tri(c + u, d1, d2, r.uniform(0.28, 0.55), (0.019 * g, 0.029 * g, 0.016 * g))
    return bigmesh('pine', np.array(V), np.array(F), m, np.array(C), False)


def instances(src, places):
    for p, s, yaw in places:
        o = bpy.data.objects.new(src.name, src.data)
        bpy.context.scene.collection.objects.link(o)
        geo.xform(o, p, yaw, s)
    src.hide_render = True


def pavilion(M_, c, yaw, w=7.0, tiers=2, h=3.1):
    """Timber hall with curved roofs and lamplight behind its lattice"""
    objs = []
    c = np.asarray(c, float)
    objs.append(geo.box('base', (-w * 0.62, -2.5, -w * 0.62), (w * 0.62, 0.25, w * 0.62), M_['base'], bev=0))
    y = 0.25
    for t in range(tiers):
        k = w * (1 - 0.22 * t)
        s = k / 2
        n = 6                                                                             # every bay behind the lattice lit differently
        rg = np.random.default_rng(int(abs(c[0]) * 7) + t)
        objs.append(geo.box('core', (-s * 0.70, y, -s * 0.70), (s * 0.70, y + h * 0.86, s * 0.70), M_['wood'], bev=0))
        for i in range(n):
            a0, a1 = -s * 0.80 + 1.6 * s * i / n, -s * 0.80 + 1.6 * s * (i + 1) / n
            for q in range(4):
                m = M_[('lit', 'lit', 'lit1', 'lit1', 'lit2')[rg.integers(0, 5)]]
                for y0, y1_, mm in ((y + h * 0.30, y + h * 0.84, m), (y, y + h * 0.30, M_['lit2'] if rg.random() < 0.4 else M_['wood'])):
                    lo, hi = [(a0, s * 0.72), (a0, -s * 0.80), (s * 0.72, a0), (-s * 0.80, a0)][q], [(a1, s * 0.80), (a1, -s * 0.72), (s * 0.80, a1), (-s * 0.72, a1)][q]
                    objs.append(geo.box('lit', (lo[0], y0, lo[1]), (hi[0], y1_, hi[1]), mm, bev=0))
        n = 7
        for i in range(n):
            q = -s * 0.80 + 1.6 * s * i / (n - 1)
            for a, b in ((q, s * 0.82), (q, -s * 0.82), (s * 0.82, q), (-s * 0.82, q)):
                objs.append(geo.box('mul', (a - 0.10, y, b - 0.10), (a + 0.10, y + h * 0.9, b + 0.10), M_['wood'], bev=0))
        for yy, d in ((y + h * 0.30, 0.10), (y + h * 0.66, 0.16), (y + h * 0.80, 0.30)):
            objs.append(geo.box('trn', (-s * 0.84, yy, -s * 0.84), (s * 0.84, yy + d, s * 0.84), M_['wood'], bev=0))
        for a in (-1, -0.33, 0.33, 1):
            for b in (-1, 1):
                for x, z in ((a * s, b * s), (b * s, a * s)):
                    objs.append(geo.box('col', (x - 0.14, y, z - 0.14), (x + 0.14, y + h, z + 0.14), M_['red'], bev=0))
        objs.append(geo.box('rl', (-s * 1.06, y + 0.55, -s * 1.06), (s * 1.06, y + 0.66, s * 1.06), M_['wood'], bev=0))
        objs.append(geo.box('fl', (-s * 1.10, y - 0.22, -s * 1.10), (s * 1.10, y, s * 1.10), M_['wood'], bev=0))
        top = t == tiers - 1
        R, rh = s * 1.52, h * (0.95 if top else 0.42)
        yr = y + h * 0.94

        def rf(u, v):
            a, b = u * 2 - 1, v * 2 - 1
            m = np.maximum(np.abs(a), np.abs(b))
            n_ = np.minimum(np.abs(a), np.abs(b))
            f = np.clip((1 - m) / (1.0 if top else 0.42), 0, 1)
            return a * R, yr + rh * f ** 1.55 + 0.75 * (n_ / np.maximum(m, 1e-6)) ** 5 * m ** 6 * (k / 7), -b * R
        g = geo.grid('roof', rf, 28, 28, M_['tile'], smooth=30)
        objs.append(g)
        for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):                                 # hip ridges
            P = [np.array(rf(np.array(0.5 + a * m / 2), np.array(0.5 + b * m / 2)), float).ravel() + [0, 0.10, 0] for m in np.linspace(0.02 if top else 0.58, 1.0, 8)]
            objs.append(geo.tube('hip', P, 0.13, M_['tile'], 5))
        y = yr + rh * (0.0 if top else 1.0) - 0.05
        if top:
            objs.append(geo.lathe('fin', [(0.30, yr + rh - 0.2), (0.22, yr + rh + 0.2), (0.30, yr + rh + 0.45), (0.10, yr + rh + 0.8), (0, yr + rh + 1.2)], M_['gold'], (0, 0, 0), 8))
    o = geo.join(objs, 'pavilion')
    geo.xform(o, c, yaw)
    return o


def az(a, d, y):
    """Point at azimuth a (degrees), horizontal distance d, height y"""
    t = math.radians(a)
    return np.array([math.sin(t) * d, y, -math.cos(t) * d])


def rivers(U, cell, steps=60, K=1.0, m=0.45, talus=1.25, seed=0, h=None):
    """Height field in balance between uplift U and river erosion (implicit stream power law): the ridges and valleys of real mountains."""
    nz, nx = U.shape
    n = nx * nz
    rng = np.random.default_rng(seed)
    h = (rng.uniform(0, 1, U.shape) * 4 + U / U.max() * 60 if h is None else h).astype(np.float64)
    dirs = [(0, 1, 1.0), (0, -1, 1.0), (1, 0, 1.0), (-1, 0, 1.0), (1, 1, 1.4142), (1, -1, 1.4142), (-1, 1, 1.4142), (-1, -1, 1.4142)]
    base = np.arange(n).reshape(nz, nx)
    # slightly irregular slopes keep the valleys from following the grid
    J = np.stack([np.tile(img.noise(256, 24, seed + 90 + i, 3), (nz // 256 + 1, nx // 256 + 1))[:nz, :nx] for i in range(8)]) * 0.28 + 1
    hard = np.exp(0.9 * np.tile(img.noise(512, 9, seed + 33, 4), (nz // 512 + 1, nx // 512 + 1))[:nz, :nx])               # harder and softer rock
    for s in range(steps):
        h[1:-1, 1:-1] += U[1:-1, 1:-1]
        best, rec, dist = np.full(U.shape, 1e-9), base.copy(), np.ones(U.shape) * cell
        for i, (dz, dx, l) in enumerate(dirs):
            nb = np.full(U.shape, 1e9)
            zs, xs = slice(max(0, -dz), nz - max(0, dz)), slice(max(0, -dx), nx - max(0, dx))
            zt, xt = slice(max(0, dz), nz - max(0, -dz)), slice(max(0, dx), nx - max(0, -dx))
            nb[zs, xs] = h[zt, xt]
            sl = (h - nb) / (l * cell) * J[i]
            k = sl > best
            best = np.where(k, sl, best)
            rec = np.where(k, base + dz * nx + dx, rec)
            dist = np.where(k, l * cell, dist)
        edge = np.zeros(U.shape, bool)
        edge[0], edge[-1] = True, True
        edge[:, 0], edge[:, -1] = True, True
        rec = np.where(edge, base, rec).ravel()
        order = np.argsort(h, axis=None, kind='stable')
        A = [cell * cell] * n
        R, O = rec.tolist(), order.tolist()
        for i in reversed(O):
            r = R[i]
            if r != i:
                A[r] += A[i]
        F = (K * np.asarray(A) ** m / dist.ravel() / hard.ravel()).tolist()
        T = (talus * dist.ravel() * (0.75 + 0.35 * hard.ravel().clip(0.4, 1.8))).tolist()
        H = h.ravel().tolist()
        for i in O:
            r = R[i]
            if r != i:
                f = F[i]
                hr = H[r]
                v = (H[i] + f * hr) / (1 + f)
                t = hr + T[i]
                H[i] = v if v < t else t
        h = np.asarray(H).reshape(nz, nx)
    return h


def snow_range(cache):
    """The range as a height field: dict(x0, z0, cell, h, rid = crags, st = steepness)"""
    from scipy.ndimage import zoom, gaussian_filter
    f = os.path.join(cache, 'range.npz')
    x0, x1, z0, z1, cell = -9400, 9400, -13000, -5200, 30.0
    nx, nz = int((x1 - x0) / cell), int((z1 - z0) / cell)
    if not os.path.exists(f):
        X, Z = np.meshgrid(x0 + (np.arange(nx) + 0.5) * cell, z0 + (np.arange(nz) + 0.5) * cell)
        n = np.tile(img.noise(1024, 9, 71, 5), (1, 1))[:nz, :nx]
        line = -8700 + 900 * np.interp(np.arange(nx), np.linspace(0, nx, 12), np.random.default_rng(3).uniform(-1, 1, 12))
        A = np.degrees(np.arctan2(X, -Z))
        q = [(-54, .34), (-46, .44), (-39, .34), (-31, .46), (-24, .33), (-17, .40), (-10, .31), (-4, .40), (0, .46), (3.6, .80), (6.0, .92), (8.4, 1.0), (10.6, .88), (13, .70), (16, .42), (21, .46), (26, .32), (33, .42), (40, .32), (47, .42), (54, .34)]
        U = np.interp(A, [a for a, _ in q], [e for _, e in q]) * np.exp(-(np.abs(Z - line) / 2100) ** 2.4) * (1 + 0.75 * n)
        U = U.clip(0.012)
        h = rivers(U * 55, cell, 44, 0.12, 0.45, 1.02, 4, h=np.random.default_rng(4).uniform(0, 1, U.shape) * 30 + U * 1100 * (1 + 0.5 * n))
        # finer valleys on the massif the player looks at
        ci, cj = [int((v - x0) / cell) for v in (-1500, 4300)], [int((v - z0) / cell) for v in (-10900, -5900)]
        hc, Uc = zoom(h[cj[0]:cj[1], ci[0]:ci[1]], 2, order=1), zoom(U[cj[0]:cj[1], ci[0]:ci[1]], 2, order=1)
        hc = hc + np.random.default_rng(5).normal(0, 3.0, hc.shape)
        hc = rivers(Uc * 55, cell / 2, 12, 0.13, 0.45, 1.12, 9, h=hc)
        full = zoom(h, 2, order=1)
        e = np.minimum(np.arange(hc.shape[0]), np.arange(hc.shape[0])[::-1])[:, None]
        e = np.minimum(e, np.minimum(np.arange(hc.shape[1]), np.arange(hc.shape[1])[::-1])[None])
        k = img.smooth(6, 50, e.astype(np.float32))
        sl = (slice(cj[0] * 2, cj[0] * 2 + hc.shape[0]), slice(ci[0] * 2, ci[0] * 2 + hc.shape[1]))
        full[sl] = full[sl] * (1 - k) + hc * k
        np.savez_compressed(f, h=full.astype(np.float32))
    h = zoom(np.load(f)['h'], 2, order=3)
    c = cell / 4
    nz, nx = h.shape
    X, Z = np.meshgrid(x0 + (np.arange(nx) + 0.5) * c, z0 + (np.arange(nz) + 0.5) * c)
    hs = gaussian_filter(h, 2)
    st = np.hypot(np.gradient(hs, c, axis=1), np.gradient(hs, c, axis=0))
    # crags on the steep faces
    rid = np.zeros_like(h)
    for i, (fr, am) in enumerate(((1 / 150, 1.0), (1 / 62, 0.5), (1 / 27, 0.25))):
        rid += (0.62 - np.abs(n3(X * fr + 0.6 * h * fr, h * fr * 0.35, Z * fr, 40 + i)) * 1.7) * am
    h = h + rid * 20 * img.smooth(0.5, 1.2, st)
    return {'x0': x0, 'z0': z0, 'cell': c, 'h': h.astype(np.float32), 'rid': rid.astype(np.float32), 'st': st.astype(np.float32)}


def range_layer(cache, w, h_, base=-700.0, top=2050.0):
    """The snow range as seen from the deck: (rgb, alpha, distance) for the window, w x h_ pixels"""
    from scipy.ndimage import gaussian_filter, map_coordinates
    g = snow_range(cache)
    h, c = g['h'], g['cell']
    h = h * (top / h.max()) + base * 0.0 - 420
    nz, nx = h.shape
    N = np.stack([-np.gradient(h, c, axis=1), np.ones_like(h), -np.gradient(h, c, axis=0)], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    # colour: snow lies where the rock is not too steep, more of it higher up and in the gullies
    X, Z = np.meshgrid(np.arange(nx) * c, np.arange(nz) * c)
    pat = n3(X / 160, h / 90, Z / 160, 5) * 0.6 + n3(X / 60, h / 40, Z / 60, 6) * 0.4
    lap = gaussian_filter(h, 5) - h
    ny = 1 / np.hypot(1, gaussian_filter(g['st'], 3))
    s = (ny - 0.62) * 4.2 + (N[..., 1] - ny) * 1.6 + (h - 500) / 1300 + 0.22 * pat + np.clip(lap / 16, -0.6, 0.8) - 0.22 * g['rid']
    snow = img.smooth(-0.10, 0.30, s) * img.smooth(-60, 420, h + 160 * pat)
    rock = np.array([0.058, 0.055, 0.058]) * (1 + 0.45 * pat)[..., None]
    low = img.smooth(320, -80, h)[..., None]
    alb = rock * (1 - low) + np.array([0.020, 0.026, 0.024]) * low
    alb = alb * (1 - snow[..., None]) + np.array([0.80, 0.83, 0.88]) * snow[..., None]
    # light: open sky, a last cool light from the left, the warm rim of the west behind the range
    ao = np.ones_like(h)
    for r, k in ((4, 0.30), (12, 0.35), (36, 0.30)):
        ao -= k * np.clip((gaussian_filter(h, r) - h) / (r * c * 0.55), -0.15, 1)
    ao = np.clip(ao, 0.15, 1.1)

    def shadow(d):
        k = c / math.hypot(d[0], d[2])
        sh = np.zeros_like(h)
        for i in range(1, 70, 2 if i_quick else 1):
            q = map_coordinates(h, [np.arange(nz)[:, None] + np.zeros(nx)[None] + d[2] * k / c * i, np.arange(nx)[None] + np.zeros(nz)[:, None] + d[0] * k / c * i], order=1, mode='nearest')
            sh = np.maximum(sh, (q - h - d[1] * k * i) / (6 + i * 2.5))
        return np.clip(1 - sh, 0, 1)
    i_quick = True
    key, warm = np.array([-0.80, 0.40, 0.45]), np.array([0.66, 0.22, -0.72])
    key, warm = key / np.linalg.norm(key), warm / np.linalg.norm(warm)
    E = (0.5 + 0.5 * N[..., 1:2]) * ao[..., None] * np.array([0.120, 0.150, 0.225])
    E = E + (np.clip(N @ key, 0, 1) * shadow(key))[..., None] * np.array([0.255, 0.270, 0.330])
    E = E + (np.clip(N @ warm, 0, 1) * shadow(warm))[..., None] * np.array([0.42, 0.215, 0.140])
    col = (alb * E).astype(np.float32)
    # draw: walk outwards along every column of the picture, the first hill higher than the ray is what it hits
    ss = 2
    az_ = np.radians(AZ0 + (np.arange(w * ss) + 0.5) / (w * ss) * (AZ1 - AZ0))
    el = np.radians(TEL1 - (np.arange(h_ * ss) + 0.5) / (h_ * ss) * (TEL1 - TEL0))
    d = np.geomspace(5200, 13000, 1500)
    out = np.zeros((h_ * ss, w * ss, 5), np.float32)
    out[..., 4] = 1e9
    te = np.tan(el)[::-1]                                                          # rising
    for i in range(0, w * ss, 256):
        a = az_[i:i + 256]
        x = (np.sin(a)[:, None] * d - g['x0']) / c - 0.5
        z = (-np.cos(a)[:, None] * d - g['z0']) / c - 0.5
        hh = map_coordinates(h, [z, x], order=1, mode='nearest')
        t = np.maximum.accumulate((hh - 1.6) / d, 1)
        for j in range(len(a)):
            k = np.searchsorted(t[j], te, 'left')
            ok = k < len(d)
            kk = np.minimum(k, len(d) - 1)
            r = np.array([map_coordinates(col[..., q], [z[j][kk], x[j][kk]], order=1, mode='nearest') for q in range(3)]).T
            out[::-1, i + j, :3][ok] = r[ok]
            out[::-1, i + j, 3][ok] = 1
            out[::-1, i + j, 4][ok] = d[kk][ok]
    q = out.reshape(h_, ss, w, ss, 5)
    al = q[..., 3].mean((1, 3))
    return (q[..., :3] * q[..., 3:4]).sum((1, 3)) / np.maximum(q[..., 3:4].sum((1, 3)), 1), al, q[..., 4].min((1, 3))


def crumble(m):
    """Small cracks and grain on the rock, finer than its mesh"""
    nt = m.node_tree
    bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    g, nz, bp = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.0, 1.0, 0.42)
    nz.inputs['Scale'].default_value, nz.inputs['Detail'].default_value, nz.inputs['Roughness'].default_value = 0.85, 7, 0.68
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 1.0, 1.1
    nt.links.new(g.outputs['Position'], mp.inputs[0])
    nt.links.new(mp.outputs[0], nz.inputs['Vector'])
    nt.links.new(nz.outputs[0], bp.inputs['Height'])
    nt.links.new(bp.outputs[0], bs.inputs['Normal'])


def solids(quick):
    mk = mat.make
    M_ = {'rock': mk('p_rock', None, tint=(1, 1, 1), rough=(0, 0.85)), 'wood': mk('p_wood', None, tint=(0.030, 0.020, 0.016), rough=(0, 0.7)), 'red': mk('p_red', None, tint=(0.16, 0.020, 0.014), rough=(0, 0.6)),
          'tile': mk('p_tile', None, tint=(0.030, 0.034, 0.042), rough=(0, 0.45)), 'gold': mk('p_gold', None, tint=(0.4, 0.26, 0.09), rough=(0, 0.4)),
          'lit': mk('p_lit', None, tint=(0, 0, 0), rough=(0, 1), em=(1.25, 0.47, 0.115)), 'lit1': mk('p_lit1', None, tint=(0, 0, 0), rough=(0, 1), em=(0.80, 0.285, 0.066)), 'lit2': mk('p_lit2', None, tint=(0, 0, 0), rough=(0, 1), em=(0.42, 0.145, 0.034)), 'base': mk('p_base', None, tint=(0.085, 0.080, 0.078), rough=(0, 0.8))}
    crumble(M_['rock'])
    rng = np.random.default_rng(12)
    det = 0.6 if quick else 1.0
    # slender peaks standing in the mist between the near cliffs and the range
    r2 = np.random.default_rng(77)
    for k in range(34):
        a, d = r2.uniform(AZ0 + 4, AZ1 - 4), r2.uniform(420, 1150)
        if -7.5 < a < 1 and d < 700:
            a -= 9
        e = r2.uniform(0.2, 3.3) if not 4 < a < 13 else r2.uniform(-0.5, 1.7)
        c = az(a, d, 0)
        pillar(M_['rock'], c[0], c[2], d * r2.uniform(0.020, 0.044), -170, 1.6 + d * math.tan(math.radians(e)), 200 + k, 90, 120, r2.uniform(0.6, 1.0), r2.uniform(0, 3), False)
    # near cliffs: (azimuth, distance, radius, top, flat)
    pts, nrm = [], []
    groups = [(-2.6, 158, 9.2, 5.6, 1), (0.4, 150, 5.6, -2.5, 0), (-5.9, 166, 6.0, 13.0, 0), (-8.2, 175, 5.6, -1.0, 0), (-10.0, 190, 4.6, -15.0, 0), (3.0, 174, 7.4, -4.6, 1), (5.5, 184, 5.0, -10.0, 0), (7.2, 198, 4.2, -18.0, 0),
              (14.4, 262, 9.5, 0.5, 1), (17.2, 266, 7.0, 11.0, 0), (19.5, 278, 7.6, 2.0, 0), (12.0, 280, 6.0, 3.5, 0), (10.2, 290, 5.0, -10.0, 0), (21.6, 292, 6.0, -12.0, 0),
              (28.0, 178, 10.5, 3.0, 1), (31.6, 184, 7.6, 14.0, 0), (34.6, 188, 9.0, 8.0, 0), (38.2, 192, 11.0, 17.0, 0), (42.6, 202, 12.0, 10.0, 0), (25.0, 192, 6.0, -7.0, 0),
              (-24.0, 150, 10.5, 5.5, 1), (-28.0, 143, 8.0, 15.0, 0), (-32.5, 150, 11.0, 12.0, 0), (-20.4, 160, 6.6, -3.0, 0), (-38.0, 146, 12.0, 19.0, 0), (-45.0, 150, 13.0, 14.0, 0)]
    tops = {}
    for k, (a, d, r, y1, fl) in enumerate(groups):
        c = az(a, d, 0)
        p, q = pillar(M_['rock'], c[0], c[2], r, -95.0, y1, 40 + k * 3, int(230 * det), int(300 * det), rng.uniform(0.75, 1.1), rng.uniform(0, 3), bool(fl))
        s = p[:, 1] > y1 - 60
        pts.append(p[s])
        nrm.append(q[s])
        t = p[(np.hypot(p[:, 0] - c[0], p[:, 2] - c[2]) < 3.2)]
        tops[k] = np.array([c[0], np.percentile(t[:, 1], 55) if len(t) else y1, c[2]])
    pts, nrm = np.concatenate(pts), np.concatenate(nrm)
    halls = [(0, 7.6, 3, 24), (5, 5.6, 1, -18), (8, 8.4, 2, -14), (14, 7.6, 2, -34), (20, 8.0, 2, 30)]
    keep = np.ones(len(pts), bool)
    for k, w, t, y in halls:
        p = tops[k] + [0, 0.8, 0]
        pavilion(M_, p, y, w, t)
        keep &= np.hypot(pts[:, 0] - p[0], pts[:, 2] - p[2]) > w * 0.80
    # pines on every flat spot and in the cracks
    cand = np.nonzero(keep & (nrm[:, 1] > 0.42))[0]
    cr = np.nonzero(keep & (nrm[:, 1] > 0.10) & (nrm[:, 1] <= 0.42))[0]
    src = [pine_mesh(M_['rock'], 70 + i) for i in range(4)]
    pl = [[] for _ in src]
    for arr, m, s0, s1 in ((cand, 330, 0.42, 1.20), (cr, 330, 0.22, 0.62)):
        for j in rng.choice(arr, min(m, len(arr)), replace=False):
            pl[rng.integers(4)].append((pts[j] - [0, 0.5, 0], rng.uniform(s0, s1), rng.uniform(0, 360)))
    for s, q in zip(src, pl):
        instances(s, q)
    # path lamps
    lm = [(0, 7), (5, 5), (8, 7), (14, 8), (20, 8)]
    for k, m in lm:
        for i in range(m):
            t = rng.uniform(0, 6.28)
            p = tops[k] + [math.cos(t) * rng.uniform(5, 9), rng.uniform(-3, 0.5), math.sin(t) * rng.uniform(5, 9)]
            geo.box('pl', p - 0.22, p + 0.22, M_['lit'], bev=0)
    return tops


# ------------------------------------------------------------------ sky and mist

def sky_array(w=8192):
    """HDRI as (rows from +90 to -90, azimuth 0 at column 0, clockwise), scene units"""
    im = bpy.data.images.load(ph.hdri(HDRI, '4k'), check_existing=True)
    ph.used_for(HDRI, 'lobby: evening sky of the mountain panorama and its light')
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[::-1, :, :3]
    n = a.shape[1]
    glow = 0.53                                                                   # where the picture is brightest
    u0, u1 = int(0.985 * n) - n, int(0.158 * n)                                       # the photographed house: mirror the sky beside it
    e = 90 - (np.arange(a.shape[0]) + 0.5) / a.shape[0] * 180
    k = img.smooth(36, 27, e)[:, None, None]
    x = np.arange(u0, u1)
    src = a[:, (2 * u1 - x) % n]
    f = np.clip(np.minimum(x - u0, (u1 - x) * 2.0) / (0.02 * n), 0, 1)[None, :, None]
    a = a.copy()
    a[:, x % n] = a[:, x % n] * (1 - k * f) + src * k * f
    return np.roll(a, int(round((-glow + TURN / 360) * n)), 1) * GAIN


def sample(a, azd, eld):
    """Bilinear lookup in a full-sphere array"""
    h, w = a.shape[:2]
    x = (azd / 360 % 1) * w - 0.5
    y = np.clip((90 - eld) / 180 * h - 0.5, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    g = lambda i, j: a[j, i % w]
    return ((g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy).astype(np.float32)


def grade_sky(c, eld, azd):
    """Blue hour: quiet blue clouds, a thin warm band above the horizon where the sun went down"""
    l = img.lum(c)[..., None]
    near = np.exp(-((((azd + 180 - TURN - 6) % 360 - 180) / 46) ** 2))
    band = (np.exp(-((eld - 4.0) / 5.0) ** 2) * (0.25 + 0.75 * near))[..., None]
    hue = np.clip((c[..., :1] - c[..., 2:3]) / np.maximum(l, 1e-4) + 0.35, 0, 1)               # how rosy this bit of cloud is
    cool = l + (c - l) * 0.80
    cool = cool * np.array([0.80, 0.97, 1.20], np.float32)
    rose = (l + (c - l) * 1.15) * np.array([1.08, 0.92, 0.92], np.float32)
    k = np.clip(band + hue * (0.35 + 0.45 * near[..., None]), 0, 1)
    c = cool * (1 - k) + rose * k
    c = c * (1 + 0.55 * band * near[..., None]) * (1 - 0.40 * img.smooth(8, 42, eld)[..., None])
    # behind the camera the picture shows a house and wires: nothing but soft sky there
    m = (img.smooth(85, 60, np.abs(azd - 190)) * img.smooth(44, 34, eld))[..., None]
    c = np.maximum(c, 0).astype(np.float32)
    return c * (1 - m) + img.blur(c, 60) * m


def view_sky(H=2048, w=4096, c0=60.0):
    """The sky that stands behind the mountains: the most dramatic part of the same evening. Its clouds are pressed flat towards the
    horizon and drawn out sideways (as clouds are far away), and the light between them is rosy where the sun went down."""
    src = sky_array()
    e, a = (90 - (np.arange(H) + 0.5) / H * 180).astype(np.float32), ((np.arange(w) + 0.5) / w * 360).astype(np.float32)
    E, v = e[:, None], ((a + 180) % 360 - 180)[None]
    sa = (c0 + v - 0.27 * 57.3 * np.sin(np.radians(v))) % 360
    se = np.interp(E, (-90, -10, 0, 4, 8, 13, 18, 26, 41, 90), (-20, 4.4, 4.8, 5.6, 9.5, 19.0, 28.0, 39.0, 53.0, 90.0)).astype(np.float32)
    c = np.concatenate([sample(src, np.repeat(sa, H // 8, 0), np.repeat(se[i:i + H // 8], w, 1)) for i in range(0, H, H // 8)])
    del src
    m = (img.smooth(85, 60, np.abs(sa - 190)) * img.smooth(44, 34, se))[..., None].astype(np.float32)               # house and wires of the photograph
    c = c * (1 - m) + img.blur(c, 40) * m
    l = np.maximum(img.lum(c)[..., None], 1e-4)
    base = img.blur(l[..., 0], 46)[..., None]
    c = (c * np.clip(l / base, 0.4, 2.2) ** 0.55).astype(np.float32)                           # clouds stand out more
    l = np.maximum(img.lum(c)[..., None], 1e-4)
    rosy = np.clip((c[..., :1] - 0.92 * c[..., 2:3]) / l + 0.10, 0, 1)
    near = np.exp(-((v - 6) / 48.0) ** 2)[..., None]
    low = np.exp(-(np.maximum(E - 9.0, 0) / 7.5) ** 2)[..., None]
    cool = (l + (c - l) * 0.62) * np.array([0.96, 0.94, 1.11], np.float32)                      # slate and mauve
    rose = (l + (c - l) * 1.12) * np.array([1.16, 0.92, 0.88], np.float32)
    k = np.clip(rosy * (0.55 + 0.6 * near) + 0.30 * low * near, 0, 1)
    c = cool * (1 - k) + rose * k
    c = c * (1 + 0.30 * low * near) * (1 - 0.35 * img.smooth(11, 40, E)[..., None])
    c = c * 0.80 / (1 + 0.95 * img.lum(np.maximum(c, 0))[..., None])                             # the sun is long gone
    return np.maximum(c, 0).astype(np.float32)


class Mist:
    """Banks of mist integrated along every ray of a coarse grid; ask for (transmittance, light) in front of anything at distance z"""

    def __init__(self, az_, el_, sky, seed=2):
        a, e = np.radians(az_), np.radians(el_)
        h_, w_ = az_.shape
        dx, dy, dz = np.cos(e) * np.sin(a), np.sin(e), -np.cos(e) * np.cos(a)
        n = 256
        nz = [img.noise(n, 4, seed + i, 5) for i in range(3)]

        def look(i, x, y):
            u, v = x * n, y * n
            i0, j0 = np.floor(u).astype(int), np.floor(v).astype(int)
            f, g = (u - i0).astype(np.float32), (v - j0).astype(np.float32)
            t = nz[i]
            return (t[j0 % n, i0 % n] * (1 - f) + t[j0 % n, (i0 + 1) % n] * f) * (1 - g) + (t[(j0 + 1) % n, i0 % n] * (1 - f) + t[(j0 + 1) % n, (i0 + 1) % n] * f) * g
        # the mist is lit by the sky around it: wide blur of the horizon band; bluish, warm only below the glow
        from scipy.ndimage import gaussian_filter
        band = sample(sky, az_, np.clip(np.abs(el_) * 0.5 + 7, 5, 25))
        wrap = np.ptp(az_) > 300
        amb = gaussian_filter(band, (h_ // 8, w_ // 32 if wrap else w_ // 10, 0), mode=('nearest', 'wrap' if wrap else 'nearest', 'nearest'))
        l = img.lum(amb)[..., None]
        warm = np.exp(-((((az_ + 180 + 4) % 360 - 180) / 26) ** 2))[..., None] * img.smooth(-9, 5, el_)[..., None]
        amb = (l * np.array([0.80, 0.97, 1.36]) * (1 - warm) + (0.45 * l + 0.55 * amb) * np.array([1.12, 0.93, 0.96]) * warm).astype(np.float32) * 0.92
        ws = look(0, az_ / 34 + 0.2, el_ / 9 + 0.013 * az_) + 0.6 * look(2, az_ / 13, el_ / 3.6 + 0.02 * az_)          # drifting veils
        amb = amb * (1 + 0.34 * np.clip(ws, -1, 1.1))[..., None]
        T, L = np.ones(az_.shape, np.float32), np.zeros(az_.shape + (3,), np.float32)
        self.d, self.T, self.L, self.rho = [25.0], [T], [L], []
        for k, d1 in enumerate(np.geomspace(45, 16000, 54)):
            d0 = self.d[-1]
            dm = 0.5 * (d0 + d1)
            x, y, zz = dx * dm, dy * dm + 1.6, dz * dm
            s1, s2 = 420.0, 95.0
            b = look(0, x / s1 + 0.31, zz / s1 + 0.11 * (k % 5)) + 0.45 * look(1, x / s2 + y / 60, zz / s2 + 0.07)
            top = -25 + 19 * b + 0.010 * min(dm, 2500)                               # surface of the sea of cloud
            sea = 0.026 * img.smooth(11, -15, y - top)
            w = look(2, x / 610 + 0.17, y / 90 + zz / 1300) + 0.4 * look(1, x / 170, y / 40 + zz / 400)
            bank = 0.0023 * img.smooth(0.05, 0.62, w) * np.exp(-np.abs(y - 4) / 50) * float(img.smooth(110, 420, dm))
            c3 = look(1, x / 2600 + 0.4, zz / 2600 + y / 900)
            far = 0.000052 * np.exp(-np.maximum(y, 0) / 1500) + 0.00085 * img.smooth(-0.35, 0.55, c3 - (y - 170) / 420) * float(img.smooth(700, 2600, dm)) * np.exp(-np.maximum(y, 0) / 420)
            rho = (sea + bank + far).astype(np.float32)
            t = np.exp(-rho * (d1 - d0))
            lit = 0.40 + 0.62 * img.smooth(-34, 16, y - top)                           # deep mist is darker, its crests catch the sky
            L = L + (T * (1 - t) * lit)[..., None] * amb
            T = T * t
            self.d.append(float(d1)); self.T.append(T); self.L.append(L); self.rho.append(rho)

    def __call__(self, z):
        up = lambda q: img.resize(q.astype(np.float32), z.shape)
        T, L = np.ones(z.shape, np.float32), np.zeros(z.shape + (3,), np.float32)
        far = z >= self.d[-1]
        if far.any():
            T[far], L[far] = up(self.T[-1])[far], up(self.L[-1])[far]
        for k in range(len(self.rho)):
            m = (z > self.d[k]) & (z <= self.d[k + 1]) & ~far
            if not m.any():
                continue
            r, T0, L0, T1, L1 = up(self.rho[k])[m], up(self.T[k])[m], up(self.L[k])[m], up(self.T[k + 1])[m], up(self.L[k + 1])[m]
            t = np.exp(-r * (z[m] - self.d[k]))
            T[m] = T0 * t
            L[m] = L0 + (L1 - L0) * ((T0 - T0 * t) / np.maximum(T0 - T1, 1e-6)).clip(0, 1)[:, None]
        return T, L


def lights():
    """Cool last light from the left, as on the range"""
    rend.sun((-0.80, 0.46, 0.45), (0.235, 0.255, 0.32), 5)


def build(cache, out, quick=False):
    t0 = time.time()
    rend.reset()
    sky = sky_array()
    H, w = sky.shape[:2]
    E, Az = np.meshgrid(90 - (np.arange(H) + 0.5) / H * 180, (np.arange(w) + 0.5) / w * 360, indexing='ij')
    sky = grade_sky(sky, E, Az)
    # the photographed hills at the horizon go: continue the sky down behind the mountains
    r3 = int((90 - 3.2) / 180 * H)
    line = img.blur(sky[r3 - 6:r3 + 1].mean(0, keepdims=True).repeat(3, 0), 6)[1]
    f = img.smooth(4.6, 3.2, E)[..., None]
    sky = sky * (1 - f) + line[None] * f
    solids(quick)
    use_world(np.where(E[..., None] < -2, line[None] * 0.45, sky)[::2, ::2])
    lights()
    print('[sky] solids %.1f s' % (time.time() - t0), flush=True)
    s = 0.75 if quick else SS
    px, hh = int(round(PD * (AZ1 - AZ0) * s)), int(round(PD * (TEL1 - TEL0) * s))
    sc = bpy.context.scene
    cam = rend.camera((0, 1.6, 0), (0, 1.6, -1))
    c = cam.data
    c.type = 'PANO'
    t = c if hasattr(c, 'panorama_type') else c.cycles
    t.panorama_type = 'EQUIRECTANGULAR'
    t.latitude_min, t.latitude_max = math.radians(TEL0), math.radians(TEL1)
    t.longitude_min, t.longitude_max = math.radians(-AZ1), math.radians(-AZ0)
    sc.render.film_transparent = True
    fr = rend.frame(px, hh, 12 if quick else 32, extra=('z',))
    np.save(os.path.join(cache, 'sky_layers.npy'), np.concatenate([fr['rgb'], fr['alpha'][..., None], fr['z'][..., None]], -1).astype(np.float32))
    print('[sky] rendered %d x %d, %.1f s' % (px, hh, time.time() - t0), flush=True)
    rgb, al, z = range_layer(cache, px, hh)
    np.save(os.path.join(cache, 'sky_range.npy'), np.concatenate([rgb, al[..., None], z[..., None]], -1).astype(np.float32))
    print('[sky] range %.1f s' % (time.time() - t0), flush=True)
    compose(cache, out)


FALLS = ((3.4, -3.4, -13, 0.62), (15.4, -1.3, -13, 0.50), (26.3, -2.4, -13, 0.72))      # waterfalls: azimuth, upper and lower end, half width in degrees


def _look(t, x, y):
    n = t.shape[0]
    u, v = x * n, y * n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    f, g = (u - i).astype(np.float32), (v - j).astype(np.float32)
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    return (t[j % n, i % n] * (1 - f) + t[j % n, (i + 1) % n] * f) * (1 - g) + (t[(j + 1) % n, i % n] * (1 - f) + t[(j + 1) % n, (i + 1) % n] * f) * g


def assemble(a, b, sky, El, Az, near, behind, onrange, k):
    """Solid things a and snow range b (colour, cover, distance), sky, mist and falling water -> picture. k = size of a pixel against 834 lines"""
    rgb, al, z = a[..., :3], np.clip(a[..., 3], 0, 1), a[..., 4]
    (T, L), (Tb, Lb), (Tr, Lr) = near, behind, onrange
    solid = rgb / np.maximum(al, 1e-3)[..., None]
    lum = img.lum(solid)
    lamp = np.clip(lum - 0.45, 0, None) * al
    halo = sum(img.blur(lamp, r * k) * q for r, q in ((4, 0.25), (12, 0.30), (36, 0.45)))
    # stone under a wide pale sky: more light in the hollows than the lamp of the render gives, wet faces shine
    rock = img.smooth(0.30, 0.12, lum)[..., None]
    solid = np.where(rock > 0, solid * (1 + 1.55 * rock) * np.clip(solid / 0.020, 0.55, 1.35) ** 0.22, solid)
    ar = np.clip(b[..., 3:4], 0, 1)
    back = (b[..., :3] * Tr[..., None] + Lr) * ar + (sample(sky, Az, El) * Tb[..., None] + Lb) * (1 - ar)
    air = img.blur(back, 46 * k)                                                       # colour of the humid air
    air = air * 0.5 + img.lum(air)[..., None] * np.array([0.46, 0.50, 0.60], np.float32)
    # waterfalls: strands of falling water in front of the rock, torn at the ledges, lost in their own spray
    rn = np.random.default_rng(5)
    spray = np.zeros_like(lum)
    n1, n2 = img.noise(512, (3, 40), 301, 4), img.noise(512, (9, 56), 302, 3)
    for a0, e0, e1, wd in FALLS:
        q = np.clip((e0 - El) / (e0 - e1), 0, 1)
        x = Az - a0 - 0.10 * np.interp(q, np.linspace(0, 1, 9), np.cumsum(rn.normal(0, 0.7, 9)))
        wq = wd * (0.34 + 0.95 * q ** 0.7) * (1 + 0.30 * np.interp(q, np.linspace(0, 1, 23), rn.uniform(-1, 1, 23)))
        u = x / wq
        f1, f2 = _look(n1, x / wd * 0.085, q * 0.62 - np.abs(u) * 0.05), _look(n2, x / wd * 0.085, q * 0.62 - np.abs(u) * 0.05)
        st = 0.62 + 0.75 * f1 + 0.45 * f2
        cov = img.smooth(1.0, 0.40, np.abs(u) + 0.55 * f1) * img.smooth(0.0, 0.03, q) * np.clip(st + 0.30, 0, 1) * (1 - 0.35 * q) * (al > 0.5)
        solid = solid * (1 - cov[..., None]) + cov[..., None] * np.array([0.215, 0.235, 0.285], np.float32) * np.clip(st, 0.25, 1.35)[..., None]
        spray += np.exp(-(x / (wd * 2.1)) ** 2) * img.smooth(0.0, 0.62, q) * img.smooth(0.25, 0.5, q) * 0.55
    haze = (1 - np.exp(-np.maximum(z - 70, 0) / 420.0)) * np.exp(-np.maximum(El - 1.0, 0) / 9.0)
    haze = np.clip(haze + spray * (0.8 + 0.5 * _look(n1, Az / 9, El / 5)), 0, 0.9)[..., None]
    solid = solid * (1 - haze) + air * haze
    al = al[..., None]
    p = (solid * T[..., None] + L) * al + back * (1 - al)
    p += halo[..., None] * np.array([1.0, 0.46, 0.15], np.float32) * 0.55
    # banks of cloud between the cliffs, each with a billowing crest that catches the sky
    nz = [img.noise(512, (4, 4), 311 + i, 7) for i in range(3)]
    for i, (dist, top, amp, sc, den) in enumerate(((620.0, -0.2, 1.5, 30.0, 0.55), (230.0, -3.3, 1.8, 22.0, 0.62), (150.0, -5.8, 1.7, 17.0, 0.70), (90.0, -8.2, 1.3, 14.0, 0.60))):
        t = nz[i % 3]
        g = _look(t, Az / sc / 4 + 0.17 * i, np.full_like(Az, 0.21 * i))
        w1 = _look(nz[(i + 1) % 3], Az / sc * 0.8 + 0.3 * i, El / sc * 1.25 + 0.4 * i)
        w2 = _look(nz[i % 3], Az / sc * 2.1 + 0.6 * i + 0.05 * w1, El / sc * 3.0 + 0.1 * i)
        wob = np.abs(w1) * 1.5 - 0.35 + 0.45 * np.abs(w2)                               # cauliflower rather than smoke
        edge = top + amp * g + 0.75 * amp * wob - El                                   # how deep inside the bank
        body = img.smooth(-0.15, 1.5, edge)
        crest = np.exp(-np.maximum(edge, 0) / 0.8) * img.smooth(-0.15, 0.35, edge)
        gap = img.smooth(-0.55, 0.25, _look(nz[(i + 2) % 3], Az / 60 + 0.5 * i, np.full_like(Az, 0.4)))
        c = (den * body * gap * np.where(al[..., 0] > 0.5, z > dist, True))[..., None]
        p = p * (1 - c) + air * (0.80 + 0.42 * crest + 0.30 * np.clip(wob, -0.6, 1.0))[..., None] * c
    return p


def compose(cache, out):
    """Sky, range, cliffs and mist together, and the two pictures for the game"""
    sky = view_sky()
    np.save(os.path.join(cache, 'sky_full.npy'), sky[::2, ::2])
    a = np.load(os.path.join(cache, 'sky_layers.npy'))
    b = np.load(os.path.join(cache, 'sky_range.npy'))
    if b.shape[:2] != a.shape[:2]:
        b = np.concatenate([img.resize(b[..., :4], a.shape[:2]), img.resize(np.minimum(b[..., 4], 2e4), a.shape[:2])[..., None]], -1)
    al, z = np.clip(a[..., 3], 0, 1), a[..., 4]
    h, w = al.shape
    grid = lambda h, w: np.meshgrid(TEL1 - (np.arange(h) + 0.5) / h * (TEL1 - TEL0), AZ0 + (np.arange(w) + 0.5) / w * (AZ1 - AZ0), indexing='ij')
    El, Az = grid(h, w)
    e4, a4 = grid(h // 4, w // 4)
    M = Mist(a4, e4, sky)
    p = assemble(a, b, sky, El, Az, M(np.where(al > 0.5, z, 1e9)), M(np.full(z.shape, 1e9)), M(np.where(b[..., 3] > 0.5, b[..., 4], 1e9)), h / 834.0)
    p = p.astype(np.float32)
    # the fine sheet
    fine = img.resize(p, (int(round(PD * (TEL1 - TEL0))), int(round(PD * (AZ1 - AZ0)))))
    np.save(os.path.join(cache, 'fine.npy'), fine)
    far_picture(cache, out)
    H = int(round(W * (EL1 - EL0) / 360 / 8)) * 8
    q = H / (EL1 - EL0)
    p = img.resize(p, (int(round((TEL1 - TEL0) * q)), int(round((AZ1 - AZ0) * W / 360))))
    # everywhere else: sky above, mist below, no detail
    E, A = np.meshgrid(EL1 - (np.arange(H) + 0.5) / H * (EL1 - EL0), (np.arange(W) + 0.5) / W * 360, indexing='ij')
    full = sample(sky, A, E)
    A2 = (A + 180) % 360 - 180
    T, L = Mist(A2[::8, ::8], E[::8, ::8], sky)(np.full(E.shape, 1e9))
    full = full * T[..., None] + L
    low = img.smooth(3.5, -1.5, E)[..., None]
    full = full * (1 - low) + img.blur(full, 14) * low
    r0 = int(round((EL1 - TEL1) * q))
    ph_, pw = p.shape[:2]
    X = (int(round((AZ0 % 360) / 360 * W)) + np.arange(pw)) % W
    fx = img.smooth(0, 1, np.clip(np.minimum(np.arange(pw), pw - 1 - np.arange(pw)) / 34.0, 0, 1))
    fy = np.clip(np.arange(ph_) / 11.0, 0, 1)
    m = (fx[None] * fy[:, None])[..., None]
    ph_ = min(ph_, H - r0)
    full[r0:r0 + ph_, X] = full[r0:r0 + ph_, X] * (1 - m[:ph_]) + p[:ph_] * m[:ph_]
    np.save(os.path.join(cache, 'pano.npy'), full.astype(np.float32))
    rng = np.random.default_rng(1)
    d = img.display(img.resize(full.astype(np.float32), (H // 2, W // 2)), 1.0)
    k = img.save_jpg(os.path.join(out, SKY['img']), d + rng.normal(0, 0.0025, d.shape[:2] + (1,)), 82, 2)
    print('[sky] sky_lobby.jpg %d x %d, %.0f KB' % (W // 2, H // 2, k / 1024), flush=True)


FOG = {'col': [0.105, 0.112, 0.152], 'sunCol': [0.105, 0.112, 0.152], 'den': 0.0011, 'h0': 0.0, 'hf': 0.02}


def far_picture(cache, out, q=77):
    """lobby_far_a.jpg: the fine part as albedo of a white-lit sheet; the game's own air in front of it is taken out beforehand"""
    f = np.load(os.path.join(cache, 'fine.npy'))
    x0, y0 = int(round((FAZ[0] - AZ0) * PD)), int(round((TEL1 - FEL[1]) * PD))
    f = f[y0:y0 + 512, x0:x0 + 2048]
    el = np.radians(FEL[1] - (np.arange(512) + 0.5) / PD)
    y = FARR * np.tan(el) * FOG['hf']
    k = np.where(np.abs(y) > 0.002, (1 - np.exp(-y)) / np.where(np.abs(y) > 0.002, y, 1), 1)
    fg = (1 - np.exp(-FOG['den'] * FARR / np.cos(el) * k))[:, None, None]
    f = (f - 0.004 - fg * np.array(FOG['col'])) / (1 - fg)
    d = img.to_srgb(np.clip(f / FARK, 0, 1).astype(np.float32))
    n = img.save_jpg(os.path.join(out, FAR), d + np.random.default_rng(2).normal(0, 0.002, d.shape[:2] + (1,)), q, 2)
    print('[sky] lobby_far_a.jpg %d x %d, %.0f KB' % (d.shape[1], d.shape[0], n / 1024), flush=True)


def far_sheet():
    """The curved sheet that carries the fine picture. In the game it is an ordinary surface lit white by the light map (see lobby.py)."""
    m = mat.make('far', None, tint=(FARK, FARK, FARK), rough=(0, 1.0))
    mat.REG['far']['a'] = FAR
    nu, nv = 23, 4
    V, U, F = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv
            a, e = math.radians(FAZ[0] + (FAZ[1] - FAZ[0]) * u), math.radians(FEL[0] + (FEL[1] - FEL[0]) * v)
            V.append((FARC[0] + math.sin(a) * FARR, FARC[1] + math.tan(e) * FARR, FARC[2] - math.cos(a) * FARR))
            U.append((0.5 / 2048 + u * 2047 / 2048, 0.5 / 512 + v * 511 / 512))
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            F.append([k, k + 1, k + nu + 2, k + nu + 1])
    o = geo.mesh('far', V, F, m, uv=[U[i] for f in F for i in f], smooth=180)
    geo.tag(o, lms=0.012, fl=2, far=1)
    for a in ('diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + a, False)
    nt = m.node_tree
    out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    e, t, uv, k = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeUVMap'), nt.nodes.new('ShaderNodeVectorMath')
    t.image = bpy.data.images.load(os.path.join(mat.OUT, FAR), check_existing=False)
    t.extension = 'EXTEND'
    uv.uv_map = 'UV'
    k.operation = 'MULTIPLY_ADD'
    k.inputs[1].default_value = (FARK * 0.93,) * 3                                    # what is left after the air in front
    k.inputs[2].default_value = tuple(0.004 + 0.07 * c for c in FOG['col'])
    nt.links.new(uv.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], k.inputs[0])
    nt.links.new(k.outputs[0], e.inputs[0])
    nt.links.new(e.outputs[0], out.inputs[0])
    return o


def use_world(a, name='SkyLight'):
    """Full-sphere array (azimuth 0 at column 0, clockwise, top row first) as Blender world"""
    h, w = a.shape[:2]
    b = np.roll(a, w // 4, 1)[::-1]
    im = bpy.data.images.new(name, w, h, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([b, np.ones((h, w, 1), np.float32)], -1).astype(np.float32).ravel())
    im.update()
    im.pack()
    wd = rend.world_color((1, 1, 1), 1.0)
    nt = wd.node_tree
    bg = [n for n in nt.nodes if n.type == 'BACKGROUND'][0]
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = im
    nt.links.new(env.outputs[0], bg.inputs[0])
    return wd


def world(cache, far=True):
    """The finished panorama, completed to a sphere: sky above, mist below"""
    f = os.path.join(cache, 'pano.npy')
    if not os.path.exists(f):
        rend.world_hdri(ph.hdri('glasshouse_sunset', '2k'), 0.14, yaw=-105)
        return
    p = np.load(f)
    H, w = p.shape[:2]
    k = H / (EL1 - EL0)
    sky = np.load(os.path.join(cache, 'sky_full.npy'))
    n = int(round(180 * k))
    E, A = np.meshgrid(90 - (np.arange(n) + 0.5) / n * 180, (np.arange(w) + 0.5) / w * 360, indexing='ij')
    full = sample(sky, A, E)
    foot = img.blur(np.repeat(p[-6:].mean(0, keepdims=True), 4, 0), 60)[1]
    lo = E[:, 0] < EL0
    full[lo] = foot[None] * np.linspace(1.0, 0.55, lo.sum())[:, None, None]
    r = int(round((90 - EL1) * k))
    full[r:r + H] = p[:min(H, n - r)]
    use_world(full, 'Pano')
