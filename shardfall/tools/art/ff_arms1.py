"""Workbench for the hero arms.

Shapes are "soups": independent triangles that carry position, chart coordinates in METRES, a paint name, a smoothing group,
metal / finish mask / glow per corner and an edge radius. All coordinates are GAME coordinates (x right, y up, -z forward).

    s = plate(outline, ...) + lathe(profile, ...)          build
    at = Atlas([parts...], 1024)                           lay the charts out in one picture
    at.albedo, at.rough, at.height ...                     paint in texture space (see ff_arms1_paint.py)

Rounded edges are not modelled: every sharp edge knows the normal of its neighbour, and the atlas turns that into a rounded
edge of the given radius in the normal picture. Ornaments that are real metal are cut into the light mesh (inlay=...).
"""
import math, os, time
import numpy as np
import bpy
from mathutils import Vector, geometry as mg
from scipy import ndimage as ndi

CH = {}                 # chart id -> {'d': density, 'wrap': bool, 'size': (w, h) for tiles}
MT = []                 # paint names
_n = [0]


def mt(name):
    if name not in MT:
        MT.append(name)
    return MT.index(name)


def chart(d=1.0, **k):
    _n[0] += 1
    CH[_n[0]] = dict(d=d, **k)
    return _n[0]


def V(*a):
    return np.array(a, float)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# ------------------------------------------------------------------ the soup

class Soup:
    F = dict(p=((3, 3), float), uv=((3, 2), float), ch=((), int), mt=((), int), sg=((), int), me=((3,), float), mk=((3,), float), em=((3,), float),
             er=((), float), inst=((), int), ghost=((), int))

    def __init__(self, n=0, **a):
        for k, (sh, ty) in self.F.items():
            setattr(self, k, np.zeros((n,) + sh, ty))
        for k, v in a.items():
            getattr(self, k)[...] = v

    def __len__(self):
        return len(self.p)

    def __add__(self, o):
        if o == 0 or o is None:
            return self
        r = Soup()
        for k in self.F:
            setattr(r, k, np.concatenate([getattr(self, k), getattr(o, k)]))
        return r
    __radd__ = __add__

    def pick(self, m):
        r = Soup()
        for k in self.F:
            setattr(r, k, getattr(self, k)[m])
        return r

    def copy(self, inst=True):
        """A copy shares the charts of the original (same place in the picture)."""
        r = self.pick(slice(None))
        for k in self.F:
            setattr(r, k, getattr(r, k).copy())
        if inst:
            r.inst[:] = 1
        g = r.sg >= 0
        if g.any():
            lo = int(r.sg[g].min())
            r.sg = np.where(g, r.sg - lo + newsg(int(r.sg.max()) - lo + 1), r.sg)
        return r

    def set(self, **k):
        for a, b in k.items():
            if a == 'mt':
                b = mt(b) if isinstance(b, str) else b
            getattr(self, a)[...] = b
        return self

    # transforms return self (in place)
    def move(self, *t):
        self.p = self.p + np.asarray(t[0] if len(t) == 1 else t, float)
        return self

    def rot(self, axis, deg, c=(0, 0, 0)):
        R = rotm(axis, deg)
        c = np.asarray(c, float)
        self.p = (self.p - c) @ R.T + c
        return self

    def scale(self, s, c=(0, 0, 0)):
        c = np.asarray(c, float)
        s = np.broadcast_to(np.asarray(s, float), (3,))
        self.p = (self.p - c) * s + c
        if np.prod(s) < 0:
            self.flip()
        return self

    def frame(self, o, ex, ey, ez):
        """local (x, y, z) -> o + x ex + y ey + z ez"""
        M = np.stack([np.asarray(ex, float), np.asarray(ey, float), np.asarray(ez, float)])
        self.p = self.p @ M + np.asarray(o, float)
        if np.linalg.det(M) < 0:
            self.flip()
        return self

    def warp(self, fn):
        """fn(points (n, 3)) -> points"""
        self.p = np.asarray(fn(self.p.reshape(-1, 3)), float).reshape(-1, 3, 3)
        return self

    def flip(self):
        for k in ('p', 'uv', 'me', 'mk', 'em'):
            setattr(self, k, getattr(self, k)[:, ::-1].copy())
        return self

    def mirror(self, axis=0):
        s = [1, 1, 1]
        s[axis] = -1
        return self.scale(s)

    def bb(self):
        return self.p.reshape(-1, 3).min(0), self.p.reshape(-1, 3).max(0)

    def fn(self):
        n = np.cross(self.p[:, 1] - self.p[:, 0], self.p[:, 2] - self.p[:, 0])
        return n

    def normals(self):
        """Corner normals: averaged over faces that share the position and the smoothing group (sg -1 = flat)."""
        n = self.fn()
        q = self.p
        ang = np.empty((len(q), 3))
        for i in range(3):
            a, b = unit(q[:, (i + 1) % 3] - q[:, i]), unit(q[:, (i + 2) % 3] - q[:, i])
            ang[:, i] = np.arccos(np.clip((a * b).sum(1), -1, 1))
        fu = unit(n)
        key = np.concatenate([np.round(q.reshape(-1, 3) / 2e-6).astype(np.int64), np.repeat(self.sg, 3)[:, None]], 1)
        flat = np.repeat(self.sg, 3) < 0
        key[flat, 3] = -1 - np.arange(len(key))[flat]
        _, inv = np.unique(key, axis=0, return_inverse=True)
        inv = inv.ravel()
        acc = np.zeros((inv.max() + 1 if len(inv) else 0, 3))
        np.add.at(acc, inv, np.repeat(fu, 3, 0) * ang.reshape(-1, 1))
        return unit(acc[inv]).reshape(-1, 3, 3)

    def clean(self):
        return self.pick(np.linalg.norm(self.fn(), axis=1) > 1e-12)


_sg = [0]


def newsg(k=1):
    _sg[0] += k
    return _sg[0] - k + 1


def rotm(axis, deg):
    a = unit(np.asarray(axis, float))
    t = math.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K


def join(*s):
    r = Soup()
    l = [x for y in s for x in (y if isinstance(y, (list, tuple)) else [y]) if x is not None]
    for k in Soup.F:
        setattr(r, k, np.concatenate([getattr(x, k) for x in l]) if l else getattr(r, k))
    return r


def tris(p, uv, ch, paint, sg=-1, me=0.0, mk=0.0, em=0.0, er=0.0008):
    p = np.asarray(p, float).reshape(-1, 3, 3)
    s = Soup(len(p))
    s.p[:] = p
    s.uv[:] = np.asarray(uv, float).reshape(-1, 3, 2)
    s.ch[:], s.mt[:], s.sg[:], s.er[:] = ch, mt(paint) if isinstance(paint, str) else paint, sg, er
    s.me[:], s.mk[:], s.em[:] = me, mk, em
    return s


# ------------------------------------------------------------------ 2D helpers

def area2(p):
    p = np.asarray(p, float)
    return 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])


def ccw(p):
    p = np.asarray(p, float)
    return p if area2(p) > 0 else p[::-1]


def inset(p, w):
    """Move a CCW outline inwards by w (mitred corners)."""
    p = np.asarray(p, float)
    a, b = np.roll(p, 1, 0), np.roll(p, -1, 0)
    e0, e1 = unit(p - a), unit(b - p)
    n0, n1 = np.stack([-e0[:, 1], e0[:, 0]], 1), np.stack([-e1[:, 1], e1[:, 0]], 1)
    m = unit(n0 + n1)
    k = np.maximum((m * n0).sum(1), 0.35)
    return p + m * (w / k)[:, None]


def spline(p, n, closed=False):
    """Catmull-Rom through the points, n samples per span."""
    p = np.asarray(p, float)
    N = len(p)
    out = []
    for i in range(N if closed else N - 1):
        if closed:
            a, b, c, d = p[(i - 1) % N], p[i], p[(i + 1) % N], p[(i + 2) % N]
        else:
            b, c = p[i], p[i + 1]
            a = p[i - 1] if i > 0 else 2 * b - c
            d = p[i + 2] if i + 2 < N else 2 * c - b
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


def resample(p, n):
    """n points evenly spaced along a polyline (any dimension)"""
    p = np.asarray(p, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, d[-1], n)
    return np.stack([np.interp(t, d, p[:, k]) for k in range(p.shape[1])], 1)


def circle(r, n, c=(0, 0), a0=0.0):
    a = a0 + np.arange(n) / n * 2 * math.pi
    return np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], 1)


def rrect(w, h, r, n=4):
    """Rounded rectangle, CCW, centred"""
    out = []
    for (x, y), a in (((w / 2 - r, h / 2 - r), 0), ((-w / 2 + r, h / 2 - r), 90), ((-w / 2 + r, -h / 2 + r), 180), ((w / 2 - r, -h / 2 + r), 270)):
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n)
            out.append((x + r * math.cos(t), y + r * math.sin(t)))
    return np.array(out)


def simplify(p, tol):
    """Douglas-Peucker on a closed outline"""
    p = np.asarray(p, float)
    if len(p) < 5:
        return p
    i0 = int(np.argmax(np.linalg.norm(p - p.mean(0), axis=1)))
    p = np.roll(p, -i0, 0)
    j = int(np.argmax(np.linalg.norm(p - p[0], axis=1)))

    def dp(q):
        if len(q) < 3:
            return [q[0]]
        a, b = q[0], q[-1]
        d = b - a
        L = np.linalg.norm(d)
        e = np.abs(d[0] * (q[:, 1] - a[1]) - d[1] * (q[:, 0] - a[0])) / L if L > 1e-12 else np.linalg.norm(q - a, axis=1)
        k = int(np.argmax(e))
        if e[k] < tol:
            return [a]
        return dp(q[:k + 1]) + dp(q[k:])
    return np.array(dp(p[:j + 1]) + dp(np.vstack([p[j:], p[:1]])))


def fill2d(out, holes=(), inlay=(), lines=()):
    """Triangulate an outline with holes and inlaid outlines. Returns (points, triangles CCW, index of the inlay or -1 per triangle)."""
    P, E, Fc, k = [], [], [], 0
    for q in [ccw(out)] + [ccw(h) for h in holes] + [ccw(i) for i in inlay]:
        P += [Vector(x) for x in np.asarray(q, float).tolist()]
        Fc.append(list(range(k, k + len(q))))
        k += len(q)
    for q in lines:                                    # extra edges (fold lines of curved panels)
        P += [Vector(x) for x in np.asarray(q, float).tolist()]
        E += [(k + i, k + i + 1) for i in range(len(q) - 1)]
        k += len(q)
    v, e, f, ov, oe, of = mg.delaunay_2d_cdt(P, E, Fc, 1, 1e-7, True)
    v = np.array([(a.x, a.y) for a in v])
    T, I = [], []
    nh = len(holes)
    for t, o in zip(f, of):
        if 0 not in o or any(1 <= x <= nh for x in o):
            continue
        w = [x - 1 - nh for x in o if x > nh]
        for a in range(1, len(t) - 1):
            q = (t[0], t[a], t[a + 1])
            A = area2(v[list(q)])
            if abs(A) < 1e-13:
                continue
            T.append(q if A > 0 else q[::-1])
            I.append(w[-1] if w else -1)
    return v, np.array(T, int).reshape(-1, 3), np.array(I, int)


# ------------------------------------------------------------------ swatches: small shared patches for pieces without unique detail

SW = {}
SWP = {}


def swatch(name, w, h, paint, d=1.0, wrap=False, **k):
    """A rectangle of plain material in the atlas; many small pieces can use it at once. Returns a ghost soup to put in the atlas."""
    c = chart(d, wrap=wrap, size=(w, h))
    SW[name] = (c, w, h)
    SWP[name] = mt(paint)
    g = tris([[(0, 0, 0), (w, 0, 0), (w, h, 0)], [(0, 0, 0), (w, h, 0), (0, h, 0)]], [[(0, 0), (w, 0), (w, h)], [(0, 0), (w, h), (0, h)]], c, paint, **k)
    g.ghost[:] = 1
    return g


def onto(s, name, seed=0, rot=False):
    """Map a finished soup onto a swatch: every chart lands at a random place inside it (scaled down if it is too large)."""
    c, w, h = SW[name]
    rng = np.random.default_rng(seed + 77)
    for u in np.unique(s.ch):
        m = s.ch == u
        q = s.uv[m]
        lo, hi = q.reshape(-1, 2).min(0), q.reshape(-1, 2).max(0)
        e = hi - lo
        if (e[0] > e[1]) != (w > h) or rot:
            q = np.stack([-q[..., 1], q[..., 0]], -1)
            lo, hi = q.reshape(-1, 2).min(0), q.reshape(-1, 2).max(0)
            e = hi - lo
        k = min(1.0, w * 0.98 / max(e[0], 1e-9), h * 0.98 / max(e[1], 1e-9))
        o = rng.random(2) * (np.array([w, h]) - e * k)
        s.uv[m] = (q - lo) * k + o
    s.ch[:] = c
    s.inst[:] = 1
    s.er[:] = 0
    return s


def strips(base, paint=None, w=0.11, wide=0.014, thin=0.0048, d=1.0, er=0.0011):
    """Two long swatches (for broad and for narrow faces) whose long borders are worn, rounded edges. Bars, straps and hoops mapped with strip=base
    show the light rubbed edge that a cast or forged piece has."""
    r = []
    for tag, h, e in (('_b', wide, er), ('_n', thin, er * 0.62)):
        r.append(swatch(base + tag, w, h, paint or base, d=d))
        CH[SW[base + tag][0]]['strip'] = e
    return r


def onto_strip(s, base, seed=0, lim=0.0072):
    """Map lengthwise pieces (chart x across, y along) onto the strip swatches so that their borders meet the painted edges."""
    rng = np.random.default_rng(seed + 991)
    for u in np.unique(s.ch):
        m = s.ch == u
        q = s.uv[m]
        across = np.abs(q[..., 0]).mean() * 2
        c, w, h = SW[base + ('_b' if across > lim else '_n')]
        y = q[..., 1] - q[..., 1].min()
        k = min(1.0, w * 0.98 / max(y.max(), 1e-9))
        o = rng.random() * (w - y.max() * k)
        s.uv[m] = np.stack([y * k + o, h * (0.5 + 0.5 * np.sign(np.round(q[..., 0], 7)))], -1)
        s.ch[m] = c
    s.inst[:] = 1
    s.er[:] = 0
    return s


# ------------------------------------------------------------------ builders

def panel(out, paint, to3d=None, inlay=(), inlay_paint=None, holes=(), rim=0.0, rim_paint=None, rim_me=1.0, d=1.0, sg=None, me=0.0, mk=0.0, er=0.0008, lines=(),
          simplify_to=0.00018, inlay_me=1.0):
    """Flat piece in the plane (x, y) facing +z, or bent with to3d(points2d) -> points3d. inlay outlines become real metal, rim = width of a metal border."""
    out = ccw(out)
    c = chart(d)
    r = []
    inner = out
    if rim:
        inner = inset(out, rim)
        n = len(out)
        for i in range(n):
            j = (i + 1) % n
            q = np.array([out[i], out[j], inner[j], inner[i]])
            r.append((q[[0, 1, 2]], rim_paint or paint, rim_me))
            r.append((q[[0, 2, 3]], rim_paint or paint, rim_me))
        for h in holes:
            h = ccw(h)
            g = inset(h, -rim)
            for i in range(len(h)):
                j = (i + 1) % len(h)
                q = np.array([g[i], g[j], h[j], h[i]])
                r.append((q[[0, 1, 2]], rim_paint or paint, rim_me))
                r.append((q[[0, 2, 3]], rim_paint or paint, rim_me))
        holes = [inset(ccw(h), -rim) for h in holes]
    inl = [simplify(ccw(i), simplify_to) for i in inlay]
    v, t, w = fill2d(inner, holes, inl, lines)
    P = [np.concatenate([q for q, _, _ in r]).reshape(-1, 3, 2)] if r else []
    P.append(v[t])
    uv = np.concatenate(P)
    N = len(uv)
    met = np.concatenate([np.array([x[2] for x in r]), np.where(w >= 0, inlay_me, me)]) if r else np.where(w >= 0, inlay_me, me).astype(float)
    pt = np.array([mt(x[1]) for x in r] + [mt(inlay_paint or paint) if k >= 0 else mt(paint) for k in w], int)
    s = Soup(N)
    s.uv[:] = uv
    s.p[:, :, :2] = uv
    s.ch[:], s.mt[:], s.er[:] = c, pt, er
    s.sg[:] = newsg() if sg is None else sg
    s.me[:] = met[:, None]
    s.mk[:] = np.where(met > 0, 0, mk)[:, None]
    if to3d is not None:
        s.p = np.asarray(to3d(uv.reshape(-1, 2)), float).reshape(-1, 3, 3)
    return s


def walls(out, z0, z1, paint, closed=True, inward=False, d=1.0, me=0.0, mk=0.0, er=0.0008, sm=25, sw=None, seed=0, z1f=None):
    """Side faces of an extruded CCW outline between heights z0 < z1 (local +z). sw = name of a swatch to use instead of a chart of its own."""
    p = np.asarray(out, float)
    n = len(p)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([p, p[:1]]), axis=0), axis=1))])
    c = chart(d)
    T, U, S = [], [], []
    g = newsg()
    m = n if closed else n - 1
    dirs = unit(np.roll(p, -1, 0) - p)
    for i in range(m):
        j = (i + 1) % n
        if i and math.degrees(math.acos(max(-1, min(1, float(dirs[i] @ dirs[i - 1]))))) > sm:
            g = newsg()
        a, b = p[i], p[j]
        za, zb = (z1, z1) if z1f is None else (z1f(a), z1f(b))
        q = [(*a, z0), (*b, z0), (*b, zb), (*a, za)]
        u = [(L[i], z0), (L[i + 1], z0), (L[i + 1], zb), (L[i], za)]
        T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        U += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
        S += [g, g]
    s = tris(T, U, c, paint, S, me, mk, 0, er)
    if inward:
        s.flip()
    return onto(s, sw, seed) if sw else s


def plate(out, th, paint, rim=0.0016, rim_paint='gold', side='gold_sw', back=True, back_paint=None, inlay=(), inlay_paint=None, holes=(), d=1.0, db=0.5, mk=0.0, me=0.0,
          er=0.0007, seed=0, back_inlay=False, rim_back=None, lines=(), front=True):
    """Sheet with thickness: front at z = +th/2, back at -th/2, metal border and metal edges."""
    a = panel(out, paint, None, inlay, inlay_paint, holes, rim, rim_paint, d=d, mk=mk, me=me, er=er, lines=lines).move(0, 0, th / 2) if front else None
    s = [a]
    for k, o in enumerate([ccw(out)]):
        s.append(walls(o, -th / 2, th / 2, rim_paint, me=1.0, sw=side, seed=seed + k) if side else walls(o, -th / 2, th / 2, paint, me=me, mk=mk, er=er))
    for k, o in enumerate(holes):
        s.append(walls(ccw(o), -th / 2, th / 2, rim_paint, me=1.0, sw=side, seed=seed + 5 + k, inward=True) if side else walls(ccw(o), -th / 2, th / 2, paint, me=me, mk=mk, er=er, inward=True))
    if back:
        o2 = ccw(out) * [-1, 1]
        b = panel(o2, back_paint or paint, None, [np.asarray(i) * [-1, 1] for i in inlay] if back_inlay else (), inlay_paint, [np.asarray(h) * [-1, 1] for h in holes],
                  rim if rim_back is None else rim_back, rim_paint, d=db, mk=mk, me=me, er=er, lines=[np.asarray(l) * [-1, 1] for l in lines])
        b.p = b.p * [-1, 1, -1]
        b.p[..., 2] -= th / 2
        s.append(b)
    return join(s)


def loft(rings, paint, hard=(), closed=True, caps=(True, True), cap_paint=None, d=1.0, dc=None, me=0.0, mk=0.0, er=0.001, cuts=(0,), sw=None, seed=0, sm_len=180, vscale=1.0,
         paint_of=None, me_of=None, cap_me=None, strip=None):
    """Skin over a list of rings (each (k, 3), counter-clockwise seen from the END towards the START... i.e. outside = right-hand rule along the path).
    hard = ring corner indices with a sharp lengthwise edge; cuts = corners where the chart is cut open. paint_of(i, j) / me_of(i, j) per span and side."""
    R = np.asarray(rings, float)
    m, k, _ = R.shape
    K = k if closed else k - 1
    if strip:
        hard = cuts = range(k)
    nx = np.roll(R, -1, 1)
    seg = np.linalg.norm(nx - R, axis=2)                       # (m, k)
    U = np.concatenate([np.zeros((m, 1)), np.cumsum(seg, 1)], 1)
    dl = np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1)
    W = np.concatenate([[0], np.cumsum(dl)]) * vscale
    um = U.mean(0)
    # sideways groups between hard corners
    hard = sorted(set(h % k for h in hard))
    sgs = {}
    g = newsg()
    for j in range(K):
        if j in hard and j:
            g = newsg()
        sgs[j] = g
    if closed and 0 not in hard:
        g0, gl = sgs[0], sgs[K - 1]
        for j in range(K - 1, -1, -1):
            if sgs[j] != gl:
                break
            sgs[j] = g0
    # chart pieces
    cuts = sorted(set(c % k for c in cuts)) or [0]
    if not closed:
        cuts = sorted(set([0] + list(cuts)))
    T, UV, C, S, PT, ME = [], [], [], [], [], []
    ang = unit(np.diff(R, axis=0).mean(1))
    sgi = [0] * (m - 1)
    for i in range(1, m - 1):
        a = math.degrees(math.acos(max(-1, min(1, float(ang[i] @ ang[i - 1])))))
        sgi[i] = sgi[i - 1] + (1 if a > sm_len else 0)
    lo_ = min(sgs.values())
    sgs = {j: v - lo_ for j, v in sgs.items()}
    offs = [newsg(max(sgs.values()) + 1) for _ in range(max(sgi) + 1)] if m > 1 else [0]
    cen = 0.5 * (um[0] + um[K])
    for ci, c0 in enumerate(cuts):
        c1 = cuts[(ci + 1) % len(cuts)] if len(cuts) > 1 else (c0 + K if closed else K)
        if closed and c1 <= c0:
            c1 += K
        if not closed and ci == len(cuts) - 1:
            c1 = K
        ch = chart(d)
        base = um[c0]
        # centre every ring on the middle of the strip so tapered pieces stay undistorted
        for i in range(m - 1):
            for j in range(c0, c1):
                a, b = j % k, (j + 1) % k

                def uvat(r, jj):
                    w = U[r, jj % k] + (U[r, k] if jj >= k else 0) if closed else U[r, jj]
                    w0 = U[r, c0]
                    w1 = U[r, c1 % k] + (U[r, k] if c1 >= k else 0) if closed else U[r, c1]
                    return (w - 0.5 * (w0 + w1), W[r])
                q = [R[i, a], R[i, b], R[i + 1, b], R[i + 1, a]]
                u = [uvat(i, j), uvat(i, j + 1), uvat(i + 1, j + 1), uvat(i + 1, j)]
                T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                UV += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
                C += [ch, ch]
                S += [sgs[a] + offs[sgi[i]]] * 2
                PT += [mt(paint_of(i, a)) if paint_of else mt(paint)] * 2
                ME += [me_of(i, a) if me_of else me] * 2
    s = tris(T, UV, C, 0, S, 0, 0, 0, er)
    s.mt[:] = PT
    s.me[:] = np.array(ME, float)[:, None]
    s.mk[:] = np.where(np.array(ME) > 0, 0, mk)[:, None]
    out = [s.clean()]
    if strip:
        onto_strip(out[0], strip, seed)
    for e, r in ((0, R[0]), (1, R[-1])):
        if closed and caps[e]:
            out.append(cap(r[::-1] if e == 0 else r, cap_paint or paint, d=dc or d, me=me if cap_me is None else cap_me, mk=mk, er=er))
            if strip:
                onto(out[-1], strip + '_b', seed + e)
    s = join(out)
    return onto(s, sw, seed) if sw else s


def cap(ring, paint, d=1.0, me=0.0, mk=0.0, er=0.001, inlay=(), inlay_paint=None, rim=0.0, rim_paint=None):
    """Planar polygon in space, outside = right-hand rule"""
    r = np.asarray(ring, float)
    c = r.mean(0)
    n = unit(np.cross(r - c, np.roll(r, -1, 0) - c).sum(0))
    up = V(0, 1, 0) if abs(n[1]) < 0.8 else V(0, 0, -1)
    ex = unit(np.cross(up, n))
    ey = np.cross(n, ex)
    q = np.stack([(r - c) @ ex, (r - c) @ ey], 1)
    return panel(q, paint, None, inlay, inlay_paint, (), rim, rim_paint, d=d, me=me, mk=mk, er=er).frame(c, ex, ey, n)


def ring_on(c, t, r, n, a0=0.0, up=(0, 1, 0), sx=1.0, sy=1.0):
    """Circle of n points around c in the plane across direction t, right-handed around t."""
    t = unit(np.asarray(t, float))
    u = np.asarray(up, float)
    if abs(t @ unit(u)) > 0.95:
        u = V(0, 0, -1) if abs(t[2]) < 0.9 else V(1, 0, 0)
    x = unit(np.cross(u, t))
    y = np.cross(t, x)
    a = a0 + np.arange(n) / n * 2 * math.pi
    return np.asarray(c, float) + (np.cos(a) * r * sx)[:, None] * x + (np.sin(a) * r * sy)[:, None] * y


def lathe(prof, paint, o=(0, 0, 0), axis=(0, 0, -1), seg=16, a0=0.0, d=1.0, me=0.0, mk=0.0, er=0.0008, sm=38, sw=None, seed=0, lobes=None, cut=0, up=(0, 1, 0), strip=None):
    """Turned piece. prof = [(radius, position along the axis[, paint[, metal]])...]; paint / metal of an entry hold for the span that starts there.
    Outside is on the left when walking along the axis (radius up). lobes(angle array, index) -> radius factor."""
    ax = unit(np.asarray(axis, float))
    rings, pts, mes = [], [], []
    cp, cm = paint, me
    for i, q in enumerate(prof):
        if len(q) > 2 and q[2] is not None:
            cp = q[2]
        if len(q) > 3 and q[3] is not None:
            cm = q[3]
        pts.append(cp)
        mes.append(cm)
        a = a0 + np.arange(seg) / seg * 2 * math.pi
        k = lobes(a, i) if lobes else np.ones(seg)
        c = np.asarray(o, float) + ax * q[1]
        rg = ring_on(c, ax, 1.0, seg, a0, up)
        rings.append(c + (rg - c) * (q[0] * k)[:, None])
    R = np.array(rings)
    pr = np.array([(q[0], q[1]) for q in prof], float)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
    dr = unit(np.diff(pr, axis=0))
    rm = pr[:, 0].max()
    c = chart(d)
    T, U, S, PT, ME, CC = [], [], [], [], [], []
    g = newsg()
    start = 0
    for i in range(len(prof) - 1):
        if i and math.degrees(math.acos(max(-1, min(1, float(dr[i] @ dr[i - 1]))))) > sm:
            g = newsg()
        flat = not strip and abs(dr[i][0]) > 0.94 and max(pr[i, 0], pr[i + 1, 0]) > 0.004          # face of a disc: own round chart
        if flat:
            cf = chart(d)
        elif i and abs(dr[i - 1][0]) > 0.94 and max(pr[i - 1, 0], pr[i, 0]) > 0.004:
            c = chart(d)
            start = i
        rr = max(pr[i, 0], pr[i + 1, 0])
        for j in range(seg):
            j1 = (j + 1) % seg
            q = [R[i, j], R[i, j1], R[i + 1, j1], R[i + 1, j]]
            if flat:
                s_ = 1 if dr[i][0] < 0 else -1

                def fl(r, jj):
                    a = 2 * math.pi * jj / seg
                    return (s_ * r * math.cos(a), r * math.sin(a))
                u = [fl(pr[i, 0], j), fl(pr[i, 0], j + 1), fl(pr[i + 1, 0], j + 1), fl(pr[i + 1, 0], j)]
            elif strip:
                w, y = 2 * math.pi * rm / seg, L[i + 1] - L[i]
                u = [(-y, j * w), (-y, (j + 1) * w), (y, (j + 1) * w), (y, j * w)]
            else:
                jc = (j - cut) % seg
                w = 2 * math.pi * rm / seg
                u = [(jc * w, L[i] - L[start]), ((jc + 1) * w, L[i] - L[start]), ((jc + 1) * w, L[i + 1] - L[start]), (jc * w, L[i + 1] - L[start])]
            T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            U += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
            S += [g, g]
            PT += [mt(pts[i])] * 2
            ME += [mes[i]] * 2
            CC += [cf if flat else c] * 2
    s = tris(T, U, CC, 0, S, 0, 0, 0, er)
    s.mt[:] = PT
    s.me[:] = np.array(ME, float)[:, None]
    s.mk[:] = np.where(np.array(ME) > 0, 0, mk)[:, None]
    if strip:
        n_ = np.repeat(np.arange(len(prof) - 1), 2 * seg)
        for i in range(len(prof) - 1):
            s.ch[n_ == i] = chart(d)
        return onto_strip(s.clean(), strip, seed)
    s = s.clean()
    return onto(s, sw, seed) if sw else s


def path_frames(p, up=(0, 1, 0), closed=False):
    """Rotation-minimising frames along a polyline: tangents, side, up"""
    p = np.asarray(p, float)
    n = len(p)
    if closed:
        t = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
    else:
        t = unit(np.gradient(p, axis=0))
    u = np.asarray(up, float)
    if abs(t[0] @ unit(u)) > 0.95:
        u = V(1, 0, 0) if abs(t[0][0]) < 0.9 else V(0, 0, 1)
    s = unit(np.cross(u, t[0]))
    S = []
    for i in range(n):
        s = unit(s - t[i] * (s @ t[i]))
        S.append(s)
    S = np.array(S)
    return t, S, np.cross(t, S)


def cord(path, r, tile, seg=6, step=None, closed=False, caps=False, squash=1.0, me=0.0, mk=0.0, phase=0.0, up=(0, 1, 0), sm=True):
    """Braided or twisted cord along a path, using the repeating picture of a swatch made with wrap=True (width = around, height = one repeat).
    r = radius (number or one per point)."""
    c, w, h = SW[tile]
    p = np.asarray(path, float)
    if step:
        L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
        p = resample(p, max(2, int(round(L / step)) + 1))
    n = len(p)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    if closed:
        p = p[:-1] if np.allclose(p[0], p[-1]) else p
        n = len(p)
        r = r[:n]
    t, S, N = path_frames(p, up, closed)
    a = np.arange(seg) / seg * 2 * math.pi
    R = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * S[:, None] + np.sin(a)[None, :, None] * N[:, None] * squash)
    rep = h * 2 * math.pi * r.mean() / w                       # metres of cord per picture height
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([p, p[:1]]) if closed else p, axis=0), axis=1))])
    if closed:
        k = max(1, round(d[-1] / rep))
        rep = d[-1] / k
    vv = d / rep + phase
    T, U = [], []
    g = newsg()
    M = n if closed else n - 1
    for i in range(M):
        i1 = (i + 1) % n
        v0, v1 = vv[i], vv[i + 1]
        # cut the span where the picture starts again
        cutsv = [v0] + [float(x) for x in range(int(math.floor(v0 + 1e-6)) + 1, int(math.ceil(v1 - 1e-6)))] + [v1]
        for q0, q1 in zip(cutsv[:-1], cutsv[1:]):
            f0, f1 = (q0 - v0) / (v1 - v0), (q1 - v0) / (v1 - v0)
            A, B = R[i] * (1 - f0) + R[i1] * f0, R[i] * (1 - f1) + R[i1] * f1
            b = math.floor(q0 + 1e-6)
            y0, y1 = (q0 - b) * h, (q1 - b) * h
            for j in range(seg):
                j1 = (j + 1) % seg
                x0, x1 = j / seg * w, (j + 1) / seg * w
                T += [[A[j], A[j1], B[j1]], [A[j], B[j1], B[j]]]
                U += [[(x0, y0), (x1, y0), (x1, y1)], [(x0, y0), (x1, y1), (x0, y1)]]
    s = tris(T, U, c, SWP[tile], g if sm else -1, me, mk, 0, 0)
    s.inst[:] = 1
    if caps and not closed:
        for rg, e in ((R[0][::-1], 0), (R[-1], 1)):
            k = cap(rg, SWP[tile], me=me, mk=mk, er=0)
            k.uv = np.clip((k.uv - k.uv.reshape(-1, 2).min(0)) * 0.7, 0, [w * 0.98, h * 0.98])
            k.ch[:] = c
            k.inst[:] = 1
            s = s + k
    return s


def wrapcord(path, out, r, tile, seg=3, spread=100, phase=0.0, me=0.0, mk=0.0, sink=0.25):
    """Cord lying on a surface: only the visible outer half is built. out = direction away from the surface per point (or a function of the points)."""
    c, w, h = SW[tile]
    p = np.asarray(path, float)
    n = len(p)
    o = np.asarray(out(p) if callable(out) else out, float)
    t = unit(np.gradient(p, axis=0))
    o = unit(o - t * (o * t).sum(1, keepdims=True))
    s = np.cross(t, o)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    a = np.radians(np.linspace(-spread, spread, seg + 1))
    R = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * o[:, None] + np.sin(a)[None, :, None] * s[:, None])
    rep = h * 2 * math.pi * r.mean() / w
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]) / rep + phase
    T, U = [], []
    x = (a / (2 * math.pi) + 0.5) * w
    for i in range(n - 1):
        v0, v1 = d[i], d[i + 1]
        cv = [v0] + [float(q) for q in range(int(math.floor(v0 + 1e-6)) + 1, int(math.ceil(v1 - 1e-6)))] + [v1]
        for q0, q1 in zip(cv[:-1], cv[1:]):
            f0, f1 = (q0 - v0) / (v1 - v0), (q1 - v0) / (v1 - v0)
            A, B = R[i] * (1 - f0) + R[i + 1] * f0, R[i] * (1 - f1) + R[i + 1] * f1
            b = math.floor(q0 + 1e-6)
            y0, y1 = (q0 - b) * h, (q1 - b) * h
            for j in range(seg):
                T += [[A[j], A[j + 1], B[j + 1]], [A[j], B[j + 1], B[j]]]
                U += [[(x[j], y0), (x[j + 1], y0), (x[j + 1], y1)], [(x[j], y0), (x[j + 1], y1), (x[j], y1)]]
    s_ = tris(T, U, c, SWP[tile], newsg(), me, mk, 0, 0)
    m = (s_.fn() * np.repeat(np.repeat(o[:1], 1, 0), len(s_), 0)).sum()
    f = s_.fn()
    k = np.argmin(np.linalg.norm(s_.p.mean(1)[:, None] - p[None], axis=2), axis=1)
    if (f * o[k]).sum() < 0:
        s_.flip()
    s_.inst[:] = 1
    return s_


def dome(r, h, paint, o=(0, 0, 0), axis=(0, 0, -1), seg=8, rings=2, sw=None, seed=0, me=0.0, mk=0.0, d=1.0, skirt=0.0):
    """Rivet head"""
    pr = [(r, -skirt)] if skirt else []
    for i in range(rings + 1):
        a = math.pi / 2 * i / rings
        pr.append((max(r * math.cos(a), 0), h * math.sin(a)))
    return lathe(pr, paint, o, axis, seg, me=me, mk=mk, d=d, sm=70, sw=sw, seed=seed)


def ball(r, paint, o=(0, 0, 0), seg=12, rings=8, me=0.0, mk=0.0, d=1.0, axis=(0, 1, 0), sw=None, seed=0):
    pr = [(max(r * math.sin(math.pi * i / rings), 0), -r * math.cos(math.pi * i / rings)) for i in range(rings + 1)]
    return lathe(pr, paint, o, axis, seg, me=me, mk=mk, d=d, sm=100, sw=sw, seed=seed)


def torus(R, r, paint, o=(0, 0, 0), axis=(0, 0, 1), seg=20, sec=8, me=0.0, mk=0.0, d=1.0, sw=None, seed=0, rf=None):
    """Ring. rf(angle) -> thickness factor"""
    a = np.arange(seg) / seg * 2 * math.pi
    ax = unit(np.asarray(axis, float))
    c0 = ring_on(o, ax, R, seg)
    rings = []
    for i in range(seg + 1):
        c = c0[i % seg]
        out = unit(c - np.asarray(o, float))
        b = np.arange(sec) / sec * 2 * math.pi
        k = rf(a[i % seg]) if rf else 1.0
        rings.append(c + r * k * (np.cos(b)[:, None] * out + np.sin(b)[:, None] * -ax))
    return loft(rings, paint, caps=(False, False), me=me, mk=mk, d=d, sw=sw, seed=seed, er=0.0)


def poly3(verts, faces, paint, d=1.0, me=0.0, mk=0.0, er=0.0009, sg=None, net=True, rim=0.0, rim_paint='gold', faces_mt=None):
    """Folded sheet from explicit points and faces (outside CCW). net=True unfolds connected faces into common charts, so folds run through
    the middle of the picture. rim = width of real metal along fold edges."""
    P = np.asarray(verts, float)
    F = [list(f) for f in faces]
    # local 2D frames, unfolded face by face over shared edges
    done, order, uv, chs = {}, [], {}, {}

    def flat(f, a, b, ua, ub):
        """place face f in 2D with corner a at ua and b at ub"""
        q = P[f]
        e = unit(P[b] - P[a])
        n = unit(np.cross(q - q.mean(0), np.roll(q, -1, 0) - q.mean(0)).sum(0))
        y = np.cross(n, e)
        E = unit(np.asarray(ub) - np.asarray(ua))
        Y = np.array([-E[1], E[0]])
        return {k: np.asarray(ua) + ((P[k] - P[a]) @ e) * E + ((P[k] - P[a]) @ y) * Y for k in f}

    def overlap(polys, q):
        """rough test: does polygon q overlap one of polys"""
        for o in polys:
            for s0, s1 in ((o, q), (q, o)):
                pass
            sep = False
            for A, B in ((o, q), (q, o)):
                for i in range(len(A)):
                    e = A[(i + 1) % len(A)] - A[i]
                    nn = np.array([e[1], -e[0]])
                    if (B @ nn).min() >= (A @ nn).max() - 1e-7:
                        sep = True
                        break
                if sep:
                    break
            if not sep:
                return True
        return False
    left = list(range(len(F)))
    placed = {}
    while left:
        i0 = left.pop(0)
        c = chart(d)
        f = F[i0]
        L = np.linalg.norm(P[f[1]] - P[f[0]])
        uv[i0] = flat(f, f[0], f[1], (0, 0), (L, 0))
        chs[i0] = c
        polys = [np.array([uv[i0][k] for k in f])]
        front = [i0]
        while net and front:
            i = front.pop(0)
            fi = F[i]
            for a in range(len(fi)):
                u, v = fi[a], fi[(a + 1) % len(fi)]
                for j in list(left):
                    fj = F[j]
                    if u in fj and v in fj and fj[(fj.index(v) + 1) % len(fj)] == u:
                        q = flat(fj, u, v, uv[i][u], uv[i][v])
                        pq = np.array([q[k] for k in fj])
                        if overlap(polys, pq):
                            continue
                        uv[j], chs[j] = q, c
                        polys.append(pq)
                        left.remove(j)
                        front.append(j)
    out = []
    for i, f in enumerate(F):
        q = P[f]
        w = np.array([uv[i][k] for k in f])
        g = -1 if sg is None else (sg[i] if hasattr(sg, '__len__') else sg)
        pt = faces_mt[i] if faces_mt else paint
        if rim:
            inn = inset(w, rim) if area2(w) > 0 else inset(w[::-1], rim)[::-1]
            c0, n = q.mean(0), len(f)
            A = np.linalg.lstsq(np.concatenate([w, np.ones((n, 1))], 1), q, rcond=None)[0]
            q2 = np.concatenate([inn, np.ones((n, 1))], 1) @ A
            for a in range(n):
                b = (a + 1) % n
                out.append(tris([[q[a], q[b], q2[b]], [q[a], q2[b], q2[a]]], [[w[a], w[b], inn[b]], [w[a], inn[b], inn[a]]], chs[i], rim_paint, g, 1.0, 0, 0, er))
            q, w = q2, inn
        T = [(0, a, a + 1) for a in range(1, len(f) - 1)]
        out.append(tris([[q[x] for x in t] for t in T], [[w[x] for x in t] for t in T], chs[i], pt, g, me, mk, 0, er))
    return join(out)


def gearwheel(N, m, th, paint, spokes=5, hub=0.3, rim=0.72, web=0.55, phase=0.0, d=1.0, sw='brass_sw', seed=0, back=False, crown=0.0):
    """Spur gear with real teeth, axis +z, front at z = th / 2. N teeth, module m (m). hub / rim = radii as shares of the root radius."""
    rp = N * m / 2
    ra, rf = rp + m, rp - 1.2 * m
    tp = 2 * math.pi / N
    out = []
    for i in range(N):
        a = phase + i * tp
        for da, r in ((-0.265, rf), (-0.125, ra), (0.125, ra), (0.265, rf)):
            out.append((r * math.cos(a + da * tp), r * math.sin(a + da * tp)))
    out = np.array(out)
    holes = []
    r0, r1 = rf * hub, rf * rim
    if spokes:
        w = 0.17 * rf                                          # spoke width
        for k in range(spokes):
            a0, a1 = 2 * math.pi * k / spokes, 2 * math.pi * (k + 1) / spokes
            hA = [(r1 * math.cos(t), r1 * math.sin(t)) for t in np.linspace(a0 + 0.62 * w / r1, a1 - 0.62 * w / r1, 5 if N > 24 else 4)]
            hB = [(r0 * 1.12 * math.cos(t), r0 * 1.12 * math.sin(t)) for t in np.linspace(a1 - 0.75 * w / r0, a0 + 0.75 * w / r0, 2)]
            holes.append(np.array(hA + hB))
    f = panel(out, paint, None, holes=holes, d=d, me=1.0, er=0.0007).move(0, 0, th / 2)
    s = [f, walls(out, -th / 2, th / 2, paint, me=1.0, sw=sw, seed=seed, sm=20)]
    for k, h in enumerate(holes):
        s.append(walls(ccw(h), -th / 2, th / 2, paint, me=1.0, sw=sw, seed=seed + 1 + k, inward=True, sm=50))
    if back:
        b = f.copy()
        b.p = b.p * [1, 1, -1]
        s.append(b.flip())
    return join(s)


# ------------------------------------------------------------------ atlas

def _segraster(shape, a, b):
    """Integer pixels along a segment"""
    n = int(max(abs(b - a).max(), 1) * 2) + 1
    t = np.linspace(0, 1, n)[:, None]
    q = np.round(a + (b - a) * t).astype(int)
    q = q[(q[:, 0] >= 0) & (q[:, 1] >= 0) & (q[:, 0] < shape[1]) & (q[:, 1] < shape[0])]
    return q


class Atlas:
    """Common picture for a list of soups. size = final picture (w, h); everything is painted at ss times that size."""

    def __init__(self, soups, size=(1024, 1024), pad=3, ss=2, cache=None, verbose=True):
        t0 = time.time()
        s = join(soups)
        self.w, self.h = size
        self.ss = ss
        self.W, self.H = size[0] * ss, size[1] * ss
        self.pad = pad * ss
        used = s.inst == 0
        self.used = np.unique(s.ch[used])
        self.place = self._pack(s.pick(used), cache)
        self.soup = s
        self._raster(s.pick(used))
        if verbose:
            cov = (self.tri >= 0).mean()
            print('[atlas] %d charts, %.2f texels/mm, %.0f %% used, %d tris, %.1f s' % (len(self.used), self.k / self.ss / 1000, cov * 100, len(s.pick(s.ghost == 0)), time.time() - t0), flush=True)

    # -- layout
    def _pack(self, s, cache):
        from scipy.signal import fftconvolve
        import hashlib
        items = []
        for c in self.used:
            m = s.ch == c
            q = s.uv[m] * CH[c]['d']
            lo = q.reshape(-1, 2).min(0)
            e = q.reshape(-1, 2).max(0) - lo
            items.append((c, q - lo, e))
        key = hashlib.md5(b''.join(np.round(q * 1e5).astype(np.int64).tobytes() for _, q, _ in items) + repr((self.W, self.H, self.pad)).encode()).hexdigest()
        order = sorted(range(len(items)), key=lambda i: -(max(items[i][2]) * 0.65 + 0.35 * math.sqrt(items[i][2][0] * items[i][2][1] + 1e-12)))
        if cache and os.path.exists(cache):
            z = np.load(cache, allow_pickle=True)
            if str(z['key']) == key:
                self.k = float(z['k'])
                return self._apply(items, order, z['pl'].tolist())
        ar = sum(0.5 * np.abs(np.cross(np.c_[q[:, 1] - q[:, 0], np.zeros(len(q))], np.c_[q[:, 2] - q[:, 0], np.zeros(len(q))])[:, 2]).sum() for _, q, _ in items)
        k = math.sqrt(self.W * self.H * 0.88 / ar)
        cell = 4 * self.ss // 2
        while True:
            pl = self._try(items, order, k, cell, fftconvolve)
            if pl:
                break
            k *= 0.965
        self.k = k
        if cache:
            np.savez(cache, key=key, k=k, pl=np.array(pl, dtype=object))
        return self._apply(items, order, pl)

    def _try(self, items, order, k, cell, conv):
        gw, gh = self.W // cell, self.H // cell
        occ = np.zeros((gh, gw), np.float32)
        out = [None] * len(items)
        for i in order:
            c, q, e = items[i]
            best = None
            for rot in (0, 1):
                w, h = (e if not rot else e[::-1]) * k
                mw, mh = int(math.ceil((w + self.pad) / cell)) + 1, int(math.ceil((h + self.pad) / cell)) + 1
                if mw > gw or mh > gh:
                    continue
                p = q if not rot else np.stack([q[..., 1], e[0] - q[..., 0]], -1)
                box = len(q) <= 2 or np.prod(e) * k * k < 900
                M = np.ones((mh, mw), np.float32) if box else self._mask(p * k, mw, mh, cell)
                if occ.any():
                    r = conv(occ, M[::-1, ::-1], mode='valid')
                    ok = r < 0.5
                else:
                    ok = np.ones((gh - mh + 1, gw - mw + 1), bool)
                if not ok.any():
                    continue
                ys = np.argmax(ok.any(1))
                xs = np.argmax(ok[ys])
                sc = (ys + mh) * 1.0 + xs * 0.001 + (0.3 if rot else 0)
                if best is None or sc < best[0]:
                    best = (sc, xs, ys, rot, M)
            if best is None:
                return None
            _, x, y, rot, M = best
            occ[y:y + M.shape[0], x:x + M.shape[1]] = np.maximum(occ[y:y + M.shape[0], x:x + M.shape[1]], M)
            out[i] = (x * cell + self.pad // 2 + 1, y * cell + self.pad // 2 + 1, rot)
        return out

    def _mask(self, p, mw, mh, cell):
        from PIL import Image, ImageDraw
        S = 2
        im = Image.new('L', (mw * S, mh * S))
        d = ImageDraw.Draw(im)
        o = (self.pad // 2 + 1) / cell * S
        for t in p:
            d.polygon([(float(x) / cell * S + o, float(y) / cell * S + o) for x, y in t], fill=255, outline=255)
        a = np.asarray(im) > 0
        a = ndi.binary_dilation(a, iterations=max(1, int(math.ceil(self.pad / 2 / cell * S)) + 1))
        return a.reshape(mh, S, mw, S).any((1, 3)).astype(np.float32)

    def _apply(self, items, order, pl):
        """chart -> function from metres to master pixels (x right, y DOWN)"""
        P = {}
        for (c, q, e), (x, y, rot) in zip(items, pl):
            m = CH[c]
            P[c] = (float(x), float(y), int(rot), e.copy(), None)
        lo = {}
        self.lo = lo
        return P

    def px(self, c, uv):
        """chart coordinates (m) -> master pixel coordinates (x right, y down from the top)"""
        x, y, rot, e, _ = self.place[c]
        d = CH[c]['d']
        q = np.asarray(uv, float) * d - self.lo[c]
        if rot:
            q = np.stack([q[..., 1], e[0] - q[..., 0]], -1)
        r = q * self.k + [x, y]
        return np.stack([r[..., 0], self.H - r[..., 1]], -1)

    def uv(self, soup):
        """final texture coordinates of a soup, 0..1, v up"""
        out = np.zeros((len(soup), 3, 2))
        for c in np.unique(soup.ch):
            m = soup.ch == c
            q = self.px(c, soup.uv[m])
            out[m] = np.stack([q[..., 0] / self.W, 1 - q[..., 1] / self.H], -1)
        return out

    def scale_of(self, c):
        """master pixels per metre in a chart"""
        return self.k * CH[c]['d']

    # -- per-texel data
    def _raster(self, s):
        W, H = self.W, self.H
        for c in self.used:
            self.lo[c] = (s.uv[s.ch == c] * CH[c]['d']).reshape(-1, 2).min(0)
        q = np.zeros((len(s), 3, 2))
        for c in self.used:
            m = s.ch == c
            q[m] = self.px(c, s.uv[m])
        self.tri = np.full((H, W), -1, np.int32)
        self.bary = np.zeros((H, W, 3), np.float32)
        for i in range(len(s)):
            a, b, c = q[i]
            det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(det) < 1e-9:
                continue
            x0, x1 = int(max(math.floor(min(a[0], b[0], c[0])) - 1, 0)), int(min(math.ceil(max(a[0], b[0], c[0])) + 1, W))
            y0, y1 = int(max(math.floor(min(a[1], b[1], c[1])) - 1, 0)), int(min(math.ceil(max(a[1], b[1], c[1])) + 1, H))
            X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det
            w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det
            w0 = 1 - w1 - w2
            e = 0.6 / max(math.sqrt(abs(det)), 0.5)
            m = (w0 > -e) & (w1 > -e) & (w2 > -e)
            sub = self.tri[y0:y1, x0:x1]
            strict = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            m &= strict | (sub < 0)
            sub[m] = i
            self.bary[y0:y1, x0:x1][m] = np.stack([w0[m], w1[m], w2[m]], 1)
        self.src = s
        self.q = q
        ok = self.tri >= 0
        self.ok = ok
        ii = np.maximum(self.tri, 0)
        self.mt = np.where(ok, s.mt[ii], -1)
        self.ch = np.where(ok, s.ch[ii], -1)
        self.nrm_c = s.normals()
        self.P = self.lerp(s.p)
        self.N = unit(self.lerp(self.nrm_c)).astype(np.float32)
        self.UV = self.lerp(s.uv)
        dens = np.zeros(max(CH) + 2, np.float32)
        for c in self.used:
            dens[c] = self.scale_of(c)
        self.tpm = np.where(ok, dens[self.ch], self.k).astype(np.float32)          # master texels per metre
        self._edges(s)

    def lerp(self, a):
        """per-corner data (n, 3, k) -> picture"""
        ii = np.maximum(self.tri, 0)
        a = np.asarray(a, np.float32)
        r = (a[ii] * self.bary[..., None]).sum(2) if a.ndim == 3 else (a[ii] * self.bary).sum(2)
        return r

    def _edges(self, s):
        """Find sharp edges, remember for the nearest one: distance (m), normal across it, +1 convex / -1 concave"""
        fu = unit(s.fn())
        key = np.round(s.p.reshape(-1, 3) / 4e-6).astype(np.int64)
        _, inv = np.unique(key, axis=0, return_inverse=True)
        vi = inv.reshape(-1, 3)
        E = {}
        for i in range(len(s)):
            if s.ghost[i]:
                continue
            for a in range(3):
                u, v = int(vi[i, a]), int(vi[i, (a + 1) % 3])
                E.setdefault((min(u, v), max(u, v)), []).append((i, a))
        H, W = self.H, self.W
        idx = np.full((H, W), -1, np.int32)
        nb, cv, rad, bord = [], [], [], []
        n0 = self.nrm_c
        for k, l in E.items():
            if len(l) != 2:
                continue
            (i, a), (j, b) = l
            c = float(fu[i] @ fu[j])
            if c > math.cos(math.radians(9)) or (s.sg[i] == s.sg[j] and s.sg[i] >= 0 and c > math.cos(math.radians(75))):
                continue
            conv = 1 if (s.p[j].mean(0) - s.p[i].mean(0)) @ fu[i] < 0 else -1
            for (x, e), o in (((i, a), j), ((j, b), i)):
                if s.er[x] <= 0:
                    continue
                g = _segraster((H, W), self.q[x][e] - 0.5, self.q[x][(e + 1) % 3] - 0.5)
                idx[g[:, 1], g[:, 0]] = len(nb)
                nb.append(fu[o])
                cv.append(conv)
                rad.append(max(s.er[x], 1e-5))
        self.edge = np.full((H, W), 1.0, np.float32)
        self.cvx = np.zeros((H, W), np.float32)
        self.Ne = self.N.copy()
        if nb:
            d, (iy, ix) = ndi.distance_transform_edt(idx < 0, return_indices=True)
            f = idx[iy, ix]
            same = (self.ch == self.ch[iy, ix]) & self.ok
            dm = np.where(same, (d / self.tpm).astype(np.float32), 1.0)
            self.edge = dm
            self.cvx = np.where(same, np.array(cv, np.float32)[f], 0)
            nbn = np.array(nb, np.float32)[f]
            r = np.array(rad, np.float32)[f]
            t = np.clip(0.5 * (1 - dm / r), 0, 0.5)
            t = np.where(same, t * t * (3 - 2 * t) * 1.0, 0)[..., None]
            self.Ne = unit(self.N * (1 - t) + nbn * t).astype(np.float32)
        for c in self.used:                                             # strip swatches: their long borders are edges
            if 'strip' not in CH[c]:
                continue
            m = self.ch == c
            y = self.UV[..., 1][m]
            hh = CH[c]['size'][1]
            d = np.clip(np.minimum(y, hh - y), 0, None)
            self.edge[m], self.cvx[m] = d, 1
            t = np.clip(0.5 * (1 - d / CH[c]['strip']), 0, 0.5)
            t = (t * t * (3 - 2 * t) * 1.5)[..., None]
            nb = np.stack([0 * y, np.where(y < hh / 2, -1.0, 1.0), 0 * y], -1)
            self.Ne[m] = unit(self.N[m] * (1 - t) + nb * t)

    def lines(self, width, mats=None):
        """1 inside a band of the given width (m) along sharp convex edges, soft border"""
        return np.clip(1.5 - self.edge / width, 0, 1) * (self.cvx > 0)

    def fill(self, a):
        """spread colours from the charts into the gaps"""
        if not hasattr(self, '_fi'):
            _, self._fi = ndi.distance_transform_edt(~self.ok, return_indices=True)
        r = a[self._fi[0], self._fi[1]]
        for c in self.used:
            if CH[c].get('wrap'):
                self._wrap(r, a, c)
        return r

    def _wrap(self, r, a, c):
        """gaps around a repeating tile continue the picture from its other side"""
        ys, xs = np.nonzero(self.ch == c)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        t = a[y0:y1, x0:x1]
        p = self.pad
        Y, X = np.arange(max(0, y0 - p), min(self.H, y1 + p)), np.arange(max(0, x0 - p), min(self.W, x1 + p))
        big = t[(Y - y0) % t.shape[0]][:, (X - x0) % t.shape[1]]
        free = ~self.ok[Y[0]:Y[-1] + 1, X[0]:X[-1] + 1]
        r[Y[0]:Y[-1] + 1, X[0]:X[-1] + 1][free] = big[free]


# ------------------------------------------------------------------ to Blender

def grip(gy, zc, dz, dx, paint, cap_paint, d=0.66, n=14, tilt=(0.0, 0.30), cap=((1.0, 0.0), (1.12, 0.0015), (1.14, -0.0045), (1.13, -0.0135), (1.02, -0.0175), (0.6, -0.0195)), dcap=0.8, e=2.5):
    """Pistol grip from sections: heights gy (falling), centre zc, half depth dz, half width dx. The sections tilt until they stand square to
    the leaning grip (tilt = rise towards the back at the top and at the end). Returns (grip, cap, wrap function)."""
    gy, zc, dz, dx = (np.asarray(x, float) for x in (gy, zc, dz, dx))
    f_ = np.clip((gy[0] - gy) / (gy[0] - gy[-1]) * 1.7, 0, 1)
    tl = tilt[0] + (tilt[1] - tilt[0]) * f_ * f_ * (3 - 2 * f_)

    def ring(i, k=1.0):
        a = np.arange(n) / n * 2 * math.pi
        c, s = np.cos(a), np.sin(a)
        q = (np.abs(c) ** e + np.abs(s) ** e) ** (-1 / e)
        return np.stack([c * q * dx[i] * k, gy[i] + s * q * dz[i] * k * tl[i], zc[i] + s * q * dz[i] * k], 1)
    g = outward(loft([ring(i) for i in range(len(gy))], paint, cuts=(4,), d=d, er=0.0, caps=(False, False)))
    if (g.fn() * (g.p.mean(1) - V(0, gy.mean(), zc.mean()))).sum() < 0:
        g.flip()
    c = loft([ring(len(gy) - 1, k) + V(0, dy, -dy * 0.4) for k, dy in cap], cap_paint, me=1.0, d=dcap, caps=(False, True), cuts=(4,), sm_len=60)
    if (c.fn() * (c.p.mean(1) - V(0, gy[-1] - 0.006, zc[-1]))).sum() < 0:
        c.flip()

    def wrap(y0, pitch, turns, r, tile, N=9, seg=3, out=0.0018, slant=0.30, spread=100):
        """Cord wound round the grip"""
        pts, ou = [], []
        at = lambda v, y: float(np.interp(-y, -gy, v))
        for i in range(int(N * turns) + 1):
            a = 2 * math.pi * i / N
            c_, s_ = math.cos(a), math.sin(a)
            q = (abs(c_) ** e + abs(s_) ** e) ** (-1 / e)
            y = y0 - pitch * i / N
            Y, g_ = y + s_ * q * at(dz, y) * slant, y
            for _ in range(4):                                        # the section that passes through this point
                g_ = Y - s_ * q * at(dz, g_) * at(tl, g_)
            rx, rz = at(dx, g_), at(dz, g_)
            pts.append((c_ * q * (rx + out), Y, at(zc, g_) + s_ * q * (rz + out)))
            ou.append((c_ * abs(c_) ** 0.5 / rx, 0, s_ * abs(s_) ** 0.5 / rz))
        return wrapcord(pts, ou, r, tile, seg, spread)
    return g, c, wrap


def ribbon3(path, w, normal, tile_uv, ch, paint, sg=None, me=0.0, mk=0.0):
    """Flat strip in space: path points, width per point, direction of the width. tile_uv = (u0, u1, v0, v1) in the chart ch."""
    p = np.asarray(path, float)
    w = np.broadcast_to(np.asarray(w, float), (len(p),))
    s = unit(np.asarray(normal, float))
    a, b = p - s * w[:, None] / 2, p + s * w[:, None] / 2
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    v = tile_uv[2] + d / d[-1] * (tile_uv[3] - tile_uv[2])
    T, U = [], []
    for i in range(len(p) - 1):
        q = [a[i], b[i], b[i + 1], a[i + 1]]
        u = [(tile_uv[0], v[i]), (tile_uv[1], v[i]), (tile_uv[1], v[i + 1]), (tile_uv[0], v[i + 1])]
        T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        U += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
    return tris(T, U, ch, paint, newsg() if sg is None else sg, me, mk, er=0)


class Side:
    """One side of a finished piece seen along the x axis: finds the surface point and the chart position under a drawing in (z, y)."""

    def __init__(self, s, side=-1):
        f = s.fn()
        s = s.pick(unit(f)[:, 0] * side > 0.12)
        self.s, self.side = s, side
        self.q = s.p[..., [2, 1]]

    def hit(self, pts):
        """(x, chart position, chart number) per point; points beside the piece take the nearest triangle"""
        X, U, C = [], [], []
        for p in np.asarray(pts, float).reshape(-1, 2):
            a, b, c = self.q[:, 0], self.q[:, 1], self.q[:, 2]
            d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
            d = np.where(np.abs(d) < 1e-14, 1e-14, d)
            v = ((p[0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (p[1] - a[:, 1])) / d
            w = ((b[:, 0] - a[:, 0]) * (p[1] - a[:, 1]) - (p[0] - a[:, 0]) * (b[:, 1] - a[:, 1])) / d
            u = 1 - v - w
            m = np.minimum(np.minimum(u, v), w)
            ok = m > -1e-6
            x = (np.stack([u, v, w], 1) * self.s.p[..., 0]).sum(1)
            i = np.flatnonzero(ok)[np.argmax(x[ok] * self.side)] if ok.any() else int(np.argmax(m))
            k = np.array([u[i], v[i], w[i]])
            if not ok.any():
                k = np.clip(k, 0, 1)
                k /= k.sum()
            X.append(k @ self.s.p[i, :, 0])
            U.append(k @ self.s.uv[i])
            C.append(int(self.s.ch[i]))
        return np.array(X), np.array(U), np.array(C)

    def to3d(self, lift):
        def f(q):
            x, _, _ = self.hit(q)
            return np.stack([x + self.side * lift, q[:, 1], q[:, 0]], 1)
        return f

    def edges(self, lo, hi):
        """edges of the triangles inside a box, as cutting lines for a piece that lies on the surface"""
        e = {}
        for t in np.round(self.q, 7):
            for i in range(3):
                a, b = tuple(t[i]), tuple(t[(i + 1) % 3])
                if max(a[0], b[0]) > lo[0] and min(a[0], b[0]) < hi[0] and max(a[1], b[1]) > lo[1] and min(a[1], b[1]) < hi[1]:
                    e[(min(a, b), max(a, b))] = 1
        return [np.array(k) for k in e]


def obj(name, s, uv, material=None, extra=None):
    """Blender mesh (game coordinates in, Blender coordinates inside) with custom normals, UV map 'UV' and the gear data in 'tint'"""
    n = len(s)
    me = bpy.data.meshes.new(name)
    p = s.p.reshape(-1, 3)
    me.vertices.add(n * 3)
    me.vertices.foreach_set('co', np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(n * 3)
    me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype=np.int32))
    me.polygons.add(n)
    me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(n, 3, np.int32))
    me.update(calc_edges=True)
    l = me.uv_layers.new(name='UV')
    l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    a = me.attributes.new('tint', 'FLOAT_COLOR', 'CORNER')
    ao = extra if extra is not None else np.ones((n, 3))
    a.data.foreach_set('color', np.stack([ao.ravel(), s.me.ravel(), s.mk.ravel(), s.em.ravel()], 1).astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    nr = s.normals().reshape(-1, 3)
    me.normals_split_custom_set(np.stack([nr[:, 0], -nr[:, 2], nr[:, 1]], 1).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    return o


# ------------------------------------------------------------------ models

def outward(s):
    """Turn a solid the right way round; an end may be open, so the volume is taken around its middle"""
    q = s.p - s.p.reshape(-1, 3).mean(0)
    v = np.einsum('ij,ij->i', q[:, 0], np.cross(q[:, 1], q[:, 2])).sum()
    return s.flip() if v < 0 else s


def mir(s, axis=0):
    """Mirrored copy that uses the same place in the picture"""
    return s.copy().mirror(axis)


def qrot(axis, deg):
    a = unit(np.asarray(axis, float)) * math.sin(math.radians(deg) / 2)
    return [float(a[0]), float(a[1]), float(a[2]), math.cos(math.radians(deg) / 2)]


def qmat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def qbetween(a, b):
    """Shortest rotation that takes direction a to direction b"""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float))
    q = np.append(np.cross(a, b), 1 + a @ b)
    return (q / np.linalg.norm(q)).tolist()


def qmul(a, b):
    x, y, z, w = a
    X, Y, Z, W = b
    return [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]


class Model:
    """Nodes with soups in model space, clips and sockets. Track values: 't' = offset from rest (m), 'r' = quaternion about the pivot, 's' = scale.
    rest = rotation of the node when no clip runs; its soup is then given as if this rotation were none, and 'r' tracks replace it."""

    def __init__(self, name):
        self.name, self.nodes, self.clips, self.sock = name, [], {}, []

    def node(self, name, parent=None, pivot=(0, 0, 0), std=None, thin=None, sock=False, rest=None):
        self.nodes.append(dict(name=name, parent=parent, pivot=np.asarray(pivot, float), std=std, thin=thin, rest=list(rest) if rest else [0, 0, 0, 1]))
        if sock:
            self.sock.append(name)
        return self

    def socket(self, name, parent, pivot):
        return self.node(name, parent, pivot, sock=True)

    def clip(self, name, dur, *tr):
        self.clips[name] = dict(dur=dur, tr=[(n, k, list(t), [list(np.atleast_1d(x)) for x in v]) for n, k, t, v in tr])
        return self

    def soups(self):
        """all pieces in the rest pose"""
        out = []
        for n, M in zip(self.nodes, self.pose()):
            for s in (n['std'], n['thin']):
                if s is not None:
                    if not np.allclose(M, np.eye(4)):
                        s = s.pick(slice(None))
                        s.p = s.p @ M[:3, :3].T + M[:3, 3]
                    out.append(s)
        return out

    def idx(self, name):
        return [n['name'] for n in self.nodes].index(name)

    def tris(self):
        return sum(len(s) for s in self.soups())

    def pose(self, clip=None, t=0.0):
        """4 x 4 matrix per node that moves rest-pose model space to the posed model space"""
        out = []
        for n in self.nodes:
            T, R, S = np.zeros(3), n['rest'], np.ones(3)
            for (nn, k, tt, v) in (self.clips[clip]['tr'] if clip else []):
                if nn != n['name']:
                    continue
                v = np.array(v, float)
                if k == 'r':
                    for i in range(1, len(v)):
                        if v[i] @ v[i - 1] < 0:
                            v[i] = -v[i]
                x = np.array([np.interp(t, tt, v[:, j]) for j in range(v.shape[1])])
                if k == 't':
                    T = x
                elif k == 'r':
                    R = x / np.linalg.norm(x)
                else:
                    S = np.broadcast_to(x, (3,))
            M = np.eye(4)
            A = qmat(R) * S
            M[:3, :3] = A
            M[:3, 3] = n['pivot'] + T - A @ n['pivot']
            if n['parent']:
                M = out[self.idx(n['parent'])] @ M
            out.append(M)
        return out


def tangents(s, uv, nrm):
    """Per corner (tangent, sign) from the picture coordinates, averaged where corners share position, normal and picture place"""
    e1, e2 = s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0]
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    sg = np.where(det < 0, -1.0, 1.0)
    T = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * sg[:, None]
    T = unit(T)
    bad = np.linalg.norm(T, axis=1) < 0.5
    T[bad] = [1, 0, 0]
    key = np.concatenate([np.round(s.p.reshape(-1, 3) / 2e-6), np.round(nrm.reshape(-1, 3) * 500), np.round(uv.reshape(-1, 2) * 20000), np.repeat(sg, 3)[:, None]], 1).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    acc = np.zeros((inv.max() + 1, 3))
    np.add.at(acc, inv, np.repeat(T, 3, 0))
    t = acc[inv]
    n = nrm.reshape(-1, 3)
    t = unit(t - n * (t * n).sum(1, keepdims=True))
    return np.concatenate([t, np.repeat(sg, 3)[:, None]], 1).reshape(-1, 3, 4)


def occlusion(P, N, soup, dist=0.12, rays=48, seed=1):
    """Share of the sky a point sees, 0..1, against all triangles of a soup (fades out at dist)"""
    from mathutils.bvhtree import BVHTree
    v = soup.p.reshape(-1, 3)
    bvh = BVHTree.FromPolygons([Vector(x) for x in v.tolist()], np.arange(len(v)).reshape(-1, 3).tolist())
    key = np.round(np.concatenate([P * 20000, N * 50], 1)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    i = np.arange(rays) + 0.5
    r, ph = np.sqrt(i / rays), i * 2.399963
    lx, ly, lz = r * np.cos(ph), r * np.sin(ph), np.sqrt(np.maximum(1 - i / rays, 0))
    out = np.ones(len(first))
    rc = bvh.ray_cast
    for a, j in enumerate(first):
        n = N[j]
        x = np.cross([0, 1.0, 0] if abs(n[1]) < 0.9 else [1.0, 0, 0], n)
        x /= np.linalg.norm(x) + 1e-12
        y = np.cross(n, x)
        d = lx[:, None] * x + ly[:, None] * y + lz[:, None] * n
        o = Vector(P[j] + n * 0.0009)
        s = 0.0
        for q in d.tolist():
            h = rc(o, Vector(q), dist)
            if h[3] is not None:
                s += 1 - (h[3] / dist) ** 1.0
        out[a] = 1 - s / rays
    return out[inv.ravel()]


def arrays(s, at=None, ao=None):
    """Draw data of a soup: three corners per triangle"""
    n = s.normals()
    uv = at.uv(s) if at else s.uv
    t = tangents(s, uv, n)
    c = np.stack([np.ones((len(s), 3)) if ao is None else ao.reshape(-1, 3), s.me, s.mk, s.em], -1)
    return dict(pos=s.p.reshape(-1, 3), nrm=n.reshape(-1, 3), tan=t.reshape(-1, 4), uv=uv.reshape(-1, 2), col=c.reshape(-1, 4))
