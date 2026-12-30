"""Moonfall Orchard: geometry helpers (many small pieces in one mesh, crazy paving, scanned rocks, tiled wall caps).

Coordinates are GAME coordinates (x right, y up, -z forward) in metres, like everything in ff.geo.
"""
import math
import numpy as np
import bpy
from ff import geo, ph


class Pieces:
    """Collects many small shapes and makes one object of them. Normals are given per vertex and kept."""

    def __init__(self):
        self.V, self.N, self.F, self.U, self.T, self.W, self.k = [], [], [], [], [], [], 0
        self.D = {}                                      # face number -> direction of its picture projection
        self.G = {}                                      # face number -> light map chart of its own (stones that overlap)

    def add(self, v, f, n, uv, tint, wind=None):
        """v, n (k, 3); f = lists of vertex numbers; uv (k, 2) per vertex or a list per face corner; tint (4,) or (k, 4)"""
        v = np.asarray(v, float)
        k = len(v)
        self.V.append(v)
        self.N.append(np.asarray(n, float))
        t = np.broadcast_to(np.asarray(tint, float), (k, 4))
        uv = np.asarray(uv, float)
        per_corner = len(uv) != k or sum(len(q) for q in f) == len(uv) and len(uv) != k
        nn = self.N[-1]
        j = 0
        for q in f:
            q = list(q)
            c = uv[j:j + len(q)] if per_corner else None
            j += len(q)
            a = v[q]
            g = np.cross(a, np.roll(a, -1, 0)).sum(0)    # the winding follows the given normals: the game draws front sides only
            if float(g @ nn[q].sum(0)) < 0:
                q = q[::-1]
                c = None if c is None else c[::-1]
            self.F.append([i + self.k for i in q])
            self.U += (uv[q] if c is None else c).tolist()
            self.T += t[q].tolist()
            if wind is not None:
                self.W += [float(wind[i]) for i in q]
        self.k += k

    def __len__(self):
        return len(self.F)

    def obj(self, name, mat, **tags):
        o = geo.mesh(name, np.concatenate(self.V), self.F, mat, uv=self.U, smooth=180, **tags)
        n = np.concatenate(self.N)
        n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        o.data.normals_split_custom_set_from_vertices(np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1).tolist())
        a = o.data.attributes['tint']
        a.data.foreach_set('color', np.asarray(self.T, np.float32).ravel())
        if self.W:
            geo.wind(o, np.asarray(self.W, np.float32))
        return o


def facets(P, name, mat, key, floor=None, pick=None, groups=None, lms=1.0, under=True, **tags):
    """Objects of the pieces in P, split by the way their faces look, so that each group gets one flat light map chart.
    key = chart name or f(centre) -> name; floor(x, z) -> chart name for faces that look up (they share the texels of the ground below);
    pick(centre, normal) -> direction or None; groups = {direction: (chart name, scale)} for exceptions; under=False drops faces
    that look down (they lie on the ground)."""
    if not len(P):
        return []
    V, N = np.concatenate(P.V), np.concatenate(P.N)
    st = np.concatenate([[0], np.cumsum([len(f) for f in P.F])])
    slots = {}
    for i, f in enumerate(P.F):
        q = V[f]
        c = q.mean(0)
        n = np.cross(q - c, np.roll(q, -1, 0) - c).sum(0)
        n = n / max(np.linalg.norm(n), 1e-12)
        d = pick(c, n) if pick else P.D.get(i)
        if d == 'bottom' and not under:
            continue
        if d is None:
            if n[1] > .60:
                d = 'top'
            elif n[1] < -.82:
                if not under:
                    continue
                d = 'bottom'
            else:
                d = ('+x' if n[0] > 0 else '-x') if abs(n[0]) > abs(n[2]) else ('+z' if n[2] > 0 else '-z')
        g = groups.get(d) if groups else None
        if g is None and i in P.G:
            g = (P.G[i], lms)
        if g is None:
            g = (floor(c[0], c[2]), 1.0) if d == 'top' and floor else (key(c) if callable(key) else key, lms)
        slots.setdefault((d, *g), []).append(i)
    out = []
    for (d, g, s), ix in sorted(slots.items()):
        Q = Pieces()
        use = np.unique(np.concatenate([P.F[i] for i in ix]))
        new = np.full(len(V), -1)
        new[use] = np.arange(len(use))
        Q.V, Q.N, Q.k = [V[use]], [N[use]], len(use)
        for i in ix:
            Q.F.append(new[P.F[i]].tolist())
            Q.U += P.U[st[i]:st[i + 1]]
            Q.T += P.T[st[i]:st[i + 1]]
            if P.W:
                Q.W += P.W[st[i]:st[i + 1]]
        out.append(Q.obj(name, mat, lm=d, lmg=g, lms=s, **tags))
    return out


def noise2(x, y, cell=1.0, seed=0, octaves=4, gain=0.5):
    """Smooth value noise at arbitrary points, about -1..1"""
    x, y = np.asarray(x, float) / cell + 1000.0, np.asarray(y, float) / cell + 1000.0
    out, amp, tot = 0.0, 1.0, 0.0
    for o in range(octaves):
        xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
        fx, fy = x - xi, y - yi
        u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)

        def h(a, b):
            q = (a * 374761393 + b * 668265263 + (seed + o * 17) * 1442695041) & 0xFFFFFFFF
            q = ((q ^ (q >> 13)) * 1274126177) & 0xFFFFFFFF
            return ((q ^ (q >> 16)) & 0xFFFF) / 32767.5 - 1
        out = out + amp * ((h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v)
        tot += amp
        amp *= gain
        x, y = x * 2.03 + 5.3, y * 2.03 + 9.1
    return out / tot


# ------------------------------------------------------------------ polygons in the plane (n, 2), counter-clockwise

def area(p):
    x, y = p[:, 0], p[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def centroid(p):
    x, y = p[:, 0], p[:, 1]
    c = x * np.roll(y, -1) - np.roll(x, -1) * y
    a = c.sum() * 3
    return np.array([((x + np.roll(x, -1)) * c).sum() / a, ((y + np.roll(y, -1)) * c).sum() / a])


def clip(p, q, n):
    """Part of polygon p on the side of the line through q where dot(x - q, n) >= 0"""
    d = (p - q) @ n
    out = []
    for i in range(len(p)):
        j = (i + 1) % len(p)
        if d[i] >= 0:
            out.append(p[i])
        if (d[i] >= 0) != (d[j] >= 0):
            t = d[i] / (d[i] - d[j])
            out.append(p[i] + (p[j] - p[i]) * t)
    return np.array(out) if len(out) >= 3 else None


def crack(poly, target, rng, out, wild=0.38):
    """Split a convex polygon like cracked ice until every piece is about target(x, y) square metres (window lattice)."""
    a = area(poly)
    c = centroid(poly)
    if a < target(c[0], c[1]) * rng.uniform(0.75, 1.7) or a < 0.005:
        out.append(poly)
        return
    th = np.arange(12) * math.pi / 12
    ex = [np.ptp(poly @ d) for d in np.stack([np.cos(th), np.sin(th)], 1)]
    t = th[int(np.argmax(ex))] + rng.normal(0, wild)
    n = np.array([math.cos(t), math.sin(t)])
    q = c + n * rng.normal(0, 0.12) * max(ex)
    for s in (1, -1):
        r = clip(poly, q, n * s)
        if r is not None and area(r) > 1e-4:
            crack(r, target, rng, out, wild)


def paving(x0, y0, x1, y1, target, rng, relax=1, uneven=0.30):
    """Irregular flat stones filling a rectangle: weighted Voronoi cells of loosely spaced points. target(x, y) = square metres."""
    from scipy.spatial import cKDTree
    pts, rad = [], []
    cell = {}
    g = 0.45
    for k in range(26000):                                       # dart throwing with varying distance
        q = np.array([rng.uniform(x0, x1), rng.uniform(y0, y1)])
        r = math.sqrt(target(q[0], q[1])) * 0.80
        i, j = int(q[0] // g), int(q[1] // g)
        m = int(r // g) + 1
        ok = True
        for a in range(i - m, i + m + 1):
            for b in range(j - m, j + m + 1):
                for t in cell.get((a, b), ()):
                    if (pts[t][0] - q[0]) ** 2 + (pts[t][1] - q[1]) ** 2 < (0.5 * (r + rad[t])) ** 2:
                        ok = False
                        break
                if not ok:
                    break
            if not ok:
                break
        if ok:
            cell.setdefault((i, j), []).append(len(pts))
            pts.append(q)
            rad.append(r)
    pts, rad = np.array(pts), np.array(rad)
    w = rad ** 2 * rng.uniform(-uneven, uneven, len(pts))
    out = []
    for it in range(relax + 1):
        tree = cKDTree(pts)
        out, cen = [], []
        for i, q in enumerate(pts):
            R = rad[i] * 3.2
            p = np.array([(q[0] - R, q[1] - R), (q[0] + R, q[1] - R), (q[0] + R, q[1] + R), (q[0] - R, q[1] + R)])
            for j in sorted(tree.query_ball_point(q, R * 1.3), key=lambda j: ((pts[j] - q) ** 2).sum()):
                if j == i:
                    continue
                v = pts[j] - q
                d2 = v @ v
                p = clip(p, q + v * (0.5 + (w[i] - w[j]) / (2 * d2)), -v / math.sqrt(d2))
                if p is None:
                    break
            for a, n in (((x0, y0), (1, 0)), ((x1, y1), (-1, 0)), ((x0, y0), (0, 1)), ((x1, y1), (0, -1))):
                if p is not None:
                    p = clip(p, np.array(a, float), np.array(n, float))
            if p is None or area(p) < 1e-3:
                cen.append(q)
                continue
            out.append(p)
            cen.append(centroid(p))
        if it < relax:
            pts = pts + (np.array(cen) - pts) * 0.6
    return out


def tidy(p, d=0.07):
    """Drop corners that are closer together than d"""
    q = [p[0]]
    for v in p[1:]:
        if np.linalg.norm(v - q[-1]) > d:
            q.append(v)
    while len(q) > 3 and np.linalg.norm(q[-1] - q[0]) < d:
        q.pop()
    return np.array(q)


def shrink(p, d):
    """Convex polygon moved inwards by d (number or one value per edge)"""
    d = np.broadcast_to(d, (len(p),))
    r = p
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        e = b - a
        l = np.linalg.norm(e)
        if l < 1e-6:
            continue
        n = np.array([-e[1], e[0]]) / l
        r = clip(r, a + n * d[i], n)
        if r is None:
            return None
    return r


def roughen(p, rng, corner=(0.02, 0.07), wob=0.012, step=0.4):
    """Knock off the corners and make long edges slightly uneven"""
    n = len(p)
    out = []
    for i in range(n):
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
        k = min(rng.uniform(*corner), la * 0.3, lc * 0.3)
        if k > 0.008:
            out += [b + (a - b) / la * k, b + (c - b) / lc * k * rng.uniform(0.7, 1.3)]
        else:
            out.append(b)
        m = int(lc / step)
        for j in range(1, m + 1 if lc > step * 0.9 else 1):
            t = j / (m + 1) + rng.uniform(-0.08, 0.08)
            e = (c - b) / lc
            out.append(b + (c - b) * t + np.array([-e[1], e[0]]) * abs(rng.normal(0, wob)))
    return np.array(out)


def fewer(p, tol, least=5):
    """Outline without the points that lie less than tol beside the line between their neighbours"""
    p = np.array(p, float)
    while len(p) > least:
        b, c = np.roll(p, 1, 0), np.roll(p, -1, 0)
        e, g = c - b, p - b
        h = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]) / np.maximum(np.linalg.norm(e, axis=1), 1e-9)
        if h.min() > tol:
            break
        p = np.delete(p, h.argmin(), 0)
    return p


def offset(p, d):
    """Outline moved inwards by d using averaged edge normals (keeps the vertex count)"""
    e = np.roll(p, -1, 0) - p
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n = np.stack([-e[:, 1], e[:, 0]], 1)
    m = n + np.roll(n, 1, 0)
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    c = np.clip((m * n).sum(1, keepdims=True), 0.5, 1)
    return p + m * d / c


def slab(P, p, y, bevel, depth, mat_m, rng, tint, moss_edge=0.0, moss_top=0.0, tilt=(0, 0), drop=None, rot=None, crisp=None):
    """One paving stone with outline p ((x, -z) pairs, counter-clockwise), top at height y. The flank is one ring that runs from
    the worn edge down to the joint (or two rings when drop is given: worn edge, then the visible side of a thick stone).
    crisp(outward x, z) -> is this side of a thick stone visible: gives those sides bare upright faces of their own"""
    n = len(p)
    q = offset(p, bevel)
    c = p.mean(0)
    tilt = np.asarray(tilt, float)
    top = y + (q - c) @ tilt
    g = lambda a, h: np.stack([a[:, 0], h, -a[:, 1]], 1)
    e = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    out = np.stack([e[:, 1], np.zeros(n), e[:, 0]], 1)              # outward in game coordinates (z = -second coordinate)
    o2 = np.stack([out[:, 0], -out[:, 2]], 1)
    up = np.array([0, 1.0, 0])
    th = rng.uniform(0, 2 * math.pi) if rot is None else rot
    R = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
    of = rng.random(2)
    i = np.arange(n)
    j = (i + 1) % n
    me = np.clip(moss_edge + rng.normal(0, .12) + .75 * noise2(p[:, 0], p[:, 1], .34, 77, 2), 0, 1)
    if crisp is not None:
        lip = y - bevel * .7 + (p - c) @ tilt
        a = p + o2 * .003
        v = np.concatenate([g(q, top), g(p, lip), g(p, lip), g(a, np.full(n, y - depth))])
        nr = np.concatenate([np.tile(up, (n, 1)), up * .8 + out * .6, out + up * .06, out])
        f = [list(range(n))] + [[n + a_, n + b_, b_, a_] for a_, b_ in zip(i, j)]
        for a_, b_ in zip(i, j):
            w = o2[a_] + o2[b_]
            if crisp(w[0], -w[1]):
                f.append([3 * n + a_, 3 * n + b_, 2 * n + b_, 2 * n + a_])
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(p, -1, 0) - p, axis=1))])[:n]
        side = lambda h: np.stack([run, h], 1)
        uv = np.concatenate([q @ R.T, p @ R.T, side(np.full(n, 0.0)), side(np.full(n, -depth))]) / mat_m + of
        t = np.ones((4 * n, 4)) * np.array([*tint, 0.0])
        t[:n, 3] = np.maximum(moss_top, me * .35)
        t[n:2 * n, 3] = me
        t[3 * n:, :3] *= .6
    elif drop is None:
        v = np.concatenate([g(q, top), g(p + o2 * 0.004, y - depth + (p - c) @ tilt)])
        nr = np.concatenate([np.tile(up, (n, 1)), up * 0.45 + out])
        f = [list(range(n))] + [[n + a, n + b, b, a] for a, b in zip(i, j)]
        uv = np.concatenate([q @ R.T, (p + o2 * depth) @ R.T]) / mat_m + of
        t = np.ones((2 * n, 4)) * np.array([*tint, 0.0])
        t[:n, 3] = np.maximum(moss_top, me * 0.35)
        t[n:, 3] = me
        t[n:, :3] *= 0.62
    else:
        edge = y - drop + (p - c) @ tilt
        v = np.concatenate([g(q, top), g(p, edge), g(p - o2 * 0.006, np.full(n, y - depth))])
        nr = np.concatenate([np.tile(up, (n, 1)), up * 0.75 + out * 0.75, out * 0.97 + up * 0.25])
        f = [list(range(n))] + [[n + a, n + b, b, a] for a, b in zip(i, j)] + [[2 * n + a, 2 * n + b, n + b, n + a] for a, b in zip(i, j)]
        uv = np.concatenate([q @ R.T, p @ R.T, (p + o2 * depth) @ R.T]) / mat_m + of
        t = np.ones((3 * n, 4)) * np.array([*tint, 0.0])
        t[:n, 3] = moss_top
        t[n:2 * n, 3] = me
        t[2 * n:, 3] = np.clip(me + 0.3, 0, 1)
        t[2 * n:, :3] *= 0.6
    P.add(v, f, nr, uv, t)


# ------------------------------------------------------------------ scanned rocks

_cache = {}


def scan_rock(id, part, tris):
    """Reduced copy of one stone of a scanned set, centred, longest side 1 m, resting on y = 0. Returns (verts, tri, normals)."""
    k = (id, part, tris)
    if k in _cache:
        return _cache[k]
    objs = geo.import_gltf(ph.model(id))
    objs.sort(key=lambda o: o.name)
    o = objs[part]
    for q in objs:
        if q is not o:
            geo.remove(q)
    geo.decimate(o, tris)
    geo.shade(o, 180)
    me = o.data
    me.calc_loop_triangles()
    v = np.array([x.co for x in me.vertices])
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    t = np.array([x.vertices for x in me.loop_triangles])
    lo, hi = v.min(0), v.max(0)
    v = (v - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / (hi - lo).max()
    geo.remove(o)
    _cache[k] = (v, t, None)
    return _cache[k]


def vnormals(v, t):
    n = np.zeros_like(v)
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3):
        np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def yaw(v, a):
    c, s = math.cos(a), math.sin(a)
    return np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1)


def boxuv(v, n, m, off=(0, 0)):
    """Box projection per vertex group: returns (uv, axis)"""
    ax = np.abs(n).argmax(1)
    s = np.sign(n[np.arange(len(n)), ax])
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    u = np.where(ax == 0, -z * s, np.where(ax == 1, x, x * s))
    w = np.where(ax == 1, -z * s, y)
    return np.stack([u / m + off[0], w / m + off[1]], 1)


def add_mesh(P, v, t, m, tint, off=(0, 0), n=None):
    """Triangles with box projected texture: vertices are doubled where the projection axis changes"""
    n = vnormals(v, t) if n is None else n
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    fn = fn / np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12) + n[t].mean(1) * 0.6
    ax = np.abs(fn).argmax(1)
    sg = fn[np.arange(len(fn)), ax] < 0
    key = t * 6 + (ax * 2 + sg)[:, None]
    u, inv = np.unique(key, return_inverse=True)
    vi, a = u // 6, u % 6
    axis, s = a // 2, np.where(a % 2, -1.0, 1.0)
    p = v[vi]
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    U = np.where(axis == 0, -z * s, np.where(axis == 1, x, x * s))
    W = np.where(axis == 1, -z * s, y)
    tint = np.asarray(tint, float)
    tt = np.broadcast_to(tint, (len(v), 4))[vi] if tint.ndim == 1 else tint[vi]
    P.D.update({len(P.F) + i: (('+x', '-x'), ('top', 'bottom'), ('+z', '-z'))[a][int(b)] for i, (a, b) in enumerate(zip(ax, sg))})
    P.add(p, inv.reshape(-1, 3).tolist(), n[vi], np.stack([U / m + off[0], W / m + off[1]], 1), tt)


def put_rock(P, id, part, tris, pos, size, rot=0.0, m=2.0, tint=(1, 1, 1), moss=0.7, sink=0.1, seed=0, squash=None):
    """Scanned stone: pos = ground point, size = longest side or (x, y, z) extents before turning, moss = how much covers its upper faces"""
    v, t, _ = scan_rock(id, part, tris)
    rng = np.random.default_rng(seed * 97 + part)
    if np.isscalar(size):
        v = v * size
    else:
        e = np.ptp(v, axis=0)
        v = v * (np.asarray(size, float) / e)
    v = yaw(v, rot)
    v = v + np.asarray(pos, float) - [0, sink * np.ptp(v[:, 1]), 0]
    if squash is not None:                                       # keep inside a box (lo, hi)
        lo, hi = np.asarray(squash[0], float), np.asarray(squash[1], float)
        v = np.minimum(np.maximum(v, lo), hi)
    n = vnormals(v, t)
    c = np.clip((n[:, 1] - 0.15) * 1.4 + noise2(v[:, 0] * 1.0 + v[:, 1], v[:, 2] + v[:, 1] * 0.7, 0.35, seed + 5) * 0.55, 0, 1) * moss
    g = 1 + noise2(v[:, 0] + v[:, 1], v[:, 2], 0.5, seed + 9) * 0.16
    base = np.clip((v[:, 1] - v[:, 1].min()) / 0.18, 0, 1) * 0.35 + 0.65
    T = np.concatenate([np.asarray(tint)[None] * (g * base)[:, None], c[:, None]], 1)
    add_mesh(P, v, t, m, T, tuple(rng.random(2)), n)
    return v


# ------------------------------------------------------------------ tiled cap along a curved ridge

def frames(path):
    """tangent and upward normal of a polyline (n, 2) of (x, y) in the wall plane, x increasing"""
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return t, np.stack([-t[:, 1], t[:, 0]], 1)


def resample(path, step):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    n = max(2, int(round(s[-1] / step)) + 1)
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, path[:, i]) for i in range(path.shape[1])], 1), u
