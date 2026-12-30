"""Sculpting helpers: fold pictures (planes with crisp creases, like folded paper and heavy brocade), surfaces from functions, cloth with thickness,
rounded edges for hard pieces, light versions of detailed meshes.

Everything is numpy. A Mesh keeps, next to its triangles, per corner coordinates m on the flat piece (metres), a chart number and a material key per face.
"""
import math
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import Delaunay, cKDTree
from . import native, tailor

TAU = 2 * math.pi


def ss(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# ------------------------------------------------------------------ meshes

class Mesh:
    """V (n, 3), F (k, 3), m (k, 3, 2) flat coordinates per corner, chart (k,), mat (k,) material names, a = {name: values per vertex}, W = weights per vertex"""

    def __init__(self, V, F, m=None, chart=0, mat='', a=None, W=None):
        self.V, self.F = np.asarray(V, float), np.asarray(F, int).reshape(-1, 3)
        k = len(self.F)
        self.m = np.zeros((k, 3, 2)) if m is None else np.asarray(m, float)
        if self.m.ndim == 2:
            self.m = self.m[self.F]
        self.chart = np.broadcast_to(np.asarray(chart), (k,)).copy()
        self.mat = np.broadcast_to(np.asarray(mat, dtype=object), (k,)).copy()
        self.a = dict(a or {})
        self.W = W

    def copy(self):
        return Mesh(self.V.copy(), self.F.copy(), self.m.copy(), self.chart, self.mat, {k: v.copy() for k, v in self.a.items()}, None if self.W is None else self.W.copy())

    def flip(self):
        self.F = self.F[:, ::-1]
        self.m = self.m[:, ::-1]
        return self

    def mirror(self):
        """The same piece on the other side of the body"""
        r = self.copy()
        r.V = r.V * (-1, 1, 1)
        if hasattr(self, 'light'):
            r.light = self.light.mirror()
        return r.flip()

    def normals(self):
        return tailor.normals(self.V, self.F)


def join(ms):
    """One mesh from several; charts are renumbered, missing attributes become 0"""
    ks = sorted({k for m in ms for k in m.a})
    n, c = 0, 0
    V, F, M, C, T, W = [], [], [], [], [], []
    A = {k: [] for k in ks}
    for m in ms:
        V.append(m.V)
        F.append(m.F + n)
        M.append(m.m)
        C.append(m.chart + c)
        T.append(m.mat)
        for k in ks:
            d = m.a.get(k)
            if d is None:
                ref = next(x.a[k] for x in ms if k in x.a)
                d = np.zeros((len(m.V),) + ref.shape[1:])
            A[k].append(d)
        W.append(m.W)
        n += len(m.V)
        c += int(m.chart.max()) + 1 if len(m.chart) else 0
    r = Mesh(np.concatenate(V), np.concatenate(F), np.concatenate(M), np.concatenate(C), np.concatenate(T), {k: np.concatenate(v) for k, v in A.items()})
    if all(w is not None for w in W):
        r.W = np.concatenate(W)
    return r


# ------------------------------------------------------------------ fold pictures

class Relief:
    """Heights (m) over a flat rectangle x 0..w, y 0..h. wrap = the picture closes in x."""

    def __init__(self, w, h, px=0.0025, wrap=False):
        self.w, self.h, self.wrap = float(w), float(h), wrap
        self.nx, self.ny = max(8, int(round(w / px))), max(8, int(round(h / px)))
        self.px, self.py = self.w / self.nx, self.h / self.ny
        self.H = np.zeros((self.ny, self.nx))
        self.up, self.dn = np.zeros_like(self.H), np.zeros_like(self.H)
        self.X, self.Y = np.meshgrid((np.arange(self.nx) + .5) * self.px, (np.arange(self.ny) + .5) * self.py)

    def net(self, P, z, k=1.0):
        """Paper folded along the edges between the nodes P (n, 2) with heights z"""
        P, z = np.asarray(P, float), np.asarray(z, float)
        if self.wrap:
            P = np.concatenate([P, P - (self.w, 0), P + (self.w, 0)])
            z = np.concatenate([z] * 3)
        q = np.stack([self.X.ravel(), self.Y.ravel()], 1)
        D = Delaunay(P)
        s = D.find_simplex(q)
        T = D.transform[s]
        b = np.einsum('nij,nj->ni', T[:, :2], q - T[:, 2])
        b = np.concatenate([b, 1 - b.sum(1, keepdims=True)], 1)
        v = (b * z[D.simplices[s]]).sum(1)
        self.H += k * np.where(s >= 0, v, 0).reshape(self.H.shape)
        return self

    def crumple(self, rows, cols, amp, seed=0, jitter=0.33, slant=0.0, rim=0.0, bias=0.0):
        """A net of large planes: nodes in staggered rows, ridges and valleys in turn. slant = sideways drift of the folds per metre of height."""
        rng = np.random.default_rng(seed)
        P, z = [], []
        for r in range(rows + 1):
            y = self.h * r / rows
            k = cols
            for c in range(k + (0 if self.wrap else 1)):
                x = self.w * (c + 0.5 * (r % 2)) / k
                e = 0 < r < rows
                P.append((x + rng.normal(0, jitter * self.w / k * .6) + slant * y, np.clip(y + (rng.normal(0, jitter * self.h / rows * .6) if e else 0), 0, self.h)))
                z.append(amp * ((1 if (c + r) % 2 else -1) * rng.uniform(.35, 1.1) + bias) * (1 if e else rim))
        P = np.array(P)
        if self.wrap:
            P[:, 0] %= self.w
        else:
            c = np.array([(-.05 * self.w, -.05 * self.h), (1.05 * self.w, -.05 * self.h), (-.05 * self.w, 1.05 * self.h), (1.05 * self.w, 1.05 * self.h)])
            P, z = np.concatenate([P, c]), np.concatenate([z, [0] * 4])
        return self.net(P, z)

    def ridge(self, line, wid, hgt, ends=(0.35, 0.35), p=1.0, side=0.0):
        """Fold along a polyline: triangular section of half width wid and height hgt (negative = valley), fading at the ends.
        side (-1..1) makes one flank steeper."""
        L = np.asarray(line, float)
        best = np.full(self.H.shape, 1e9)
        T, Sg = np.zeros_like(best), np.zeros_like(best)
        seg = np.linalg.norm(np.diff(L, axis=0), axis=1)
        cum = np.concatenate([[0], np.cumsum(seg)])
        for off in ((-self.w, 0, self.w) if self.wrap else (0,)):
            for i in range(len(L) - 1):
                a, d = L[i] + (off, 0), L[i + 1] - L[i]
                if max(a[0], a[0] + d[0]) + 1.2 * wid < 0 or min(a[0], a[0] + d[0]) - 1.2 * wid > self.w:
                    continue
                t = np.clip(((self.X - a[0]) * d[0] + (self.Y - a[1]) * d[1]) / max(seg[i] ** 2, 1e-12), 0, 1)
                ex, ey = self.X - a[0] - t * d[0], self.Y - a[1] - t * d[1]
                q = np.hypot(ex, ey)
                m = q < best
                best[m] = q[m]
                T[m] = ((cum[i] + t * seg[i]) / cum[-1])[m]
                Sg[m] = np.sign(ex * d[1] - ey * d[0])[m]
        wd = wid * (1 + side * Sg)
        f = np.clip(1 - best / np.maximum(wd, 1e-6), 0, 1) ** p
        f = f * np.where(T < ends[0], ss(0, max(ends[0], 1e-6), T), 1) * np.where(T > 1 - ends[1], ss(0, max(ends[1], 1e-6), 1 - T), 1)
        if hgt >= 0:
            self.up = np.maximum(self.up, f * hgt)
        else:
            self.dn = np.minimum(self.dn, f * hgt)
        return self

    def add(self, fn):
        self.H += fn(self.X, self.Y)
        return self

    def done(self, r=0.003):
        """Round the creases a little (r in metres)"""
        H = self.H + self.up + self.dn
        self.H = gaussian_filter(H, (r / self.py, r / self.px), mode=('nearest', 'wrap' if self.wrap else 'nearest'))
        self.up = self.dn = np.zeros_like(H)
        return self

    def at(self, x, y):
        i = np.asarray(x, float) / self.px - .5
        j = np.clip(np.asarray(y, float) / self.py - .5, 0, self.ny - 1)
        if self.wrap:
            return map_coordinates(np.pad(self.H, ((0, 0), (2, 2)), mode='wrap'), [j, i % self.nx + 2], order=1, mode='nearest')
        return map_coordinates(self.H, [j, np.clip(i, 0, self.nx - 1)], order=1, mode='nearest')


# ------------------------------------------------------------------ surfaces from functions

def gridfaces(nu, nv, wrap=False):
    """Triangles over nv rows of nu points; the diagonal changes from cell to cell"""
    i, j = np.meshgrid(np.arange(nu if wrap else nu - 1), np.arange(nv - 1))
    i, j = i.ravel(), j.ravel()
    a, b = j * nu + i, j * nu + (i + 1) % nu
    c, d = (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i
    e = (i + j) % 2 == 0
    t1 = np.where(e[:, None], np.stack([a, b, c], 1), np.stack([a, b, d], 1))
    t2 = np.where(e[:, None], np.stack([a, c, d], 1), np.stack([b, c, d], 1))
    return np.concatenate([t1, t2])


def sheet(fn, nu, nv, wrap=False, mat='', attrs=None, center=0.5, u=None, v=None):
    """Mesh from P = fn(u, v) (arrays 0..1). Flat coordinates come from the lengths on the surface: x along the rows measured from the column `center`,
    y = mean length along the columns. wrap: u = 0 and u = 1 are the same line (the flat piece is cut there). Faces look towards cross(du, dv)."""
    u = np.linspace(0, 1, nu + 1 if wrap else nu) if u is None else np.asarray(u, float)
    v = np.linspace(0, 1, nv) if v is None else np.asarray(v, float)
    U, Vv = np.meshgrid(u, v)
    P = np.asarray(fn(U.ravel(), Vv.ravel()), float).reshape(len(v), len(u), 3)
    n = len(u)
    dx = np.concatenate([np.zeros((len(v), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1)
    c0 = np.array([np.interp(center, u, r) for r in dx])
    X = dx - c0[:, None]
    dy = np.linalg.norm(np.diff(P, axis=0), axis=2)
    Y = np.concatenate([[0], np.cumsum(np.median(dy, 1))])
    M = np.stack([X, np.broadcast_to(Y[:, None], X.shape)], -1)
    F = gridfaces(n, len(v))
    a = {'uv': np.stack([U.ravel(), Vv.ravel()], 1)}
    for k, f in (attrs or {}).items():
        a[k] = np.asarray(f(U.ravel(), Vv.ravel()), float)
    r = Mesh(P.reshape(-1, 3), F, M.reshape(-1, 2), 0, mat, a)
    if wrap:
        r = weld(r, lab=(np.arange(len(v))[:, None] * n + np.arange(n) % (n - 1)).ravel())
    return r


def weld(m, tol=1e-6, lab=None):
    """Join vertices (equal positions, or equal labels)"""
    if lab is None:
        _, first, inv = np.unique(np.round(m.V / tol).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    else:
        _, first, inv = np.unique(lab, return_index=True, return_inverse=True)
    inv = inv.ravel()
    F = inv[m.F]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    return Mesh(m.V[first], F[ok], m.m[ok], m.chart[ok], m.mat[ok], {k: v[first] for k, v in m.a.items()}, None if m.W is None else m.W[first])


def push(m, h, mask=None, N=None):
    """Move along the normals by h (scalar or per vertex)"""
    N = m.normals() if N is None else N
    m.V = m.V + N * np.broadcast_to(np.asarray(h, float), (len(m.V),))[:, None]
    return m


def solid(m, thick=0.003, inner=None, hem=None, grow=0.0):
    """Give a sheet thickness: outer face (as it is), lining (material inner) and a rim in the material of the outer face whose flat coordinates run on
    beyond the edge. The lining lies thick below the outer face."""
    N = m.normals()
    n = len(m.V)
    Vi = m.V - N * (np.broadcast_to(np.asarray(thick, float), (n,))[:, None])
    c = int(m.chart.max()) + 1
    F = [m.F, m.F[:, ::-1] + n]
    M = [m.m, m.m[:, ::-1]]
    C = [m.chart, m.chart[::1] + c]
    T = [m.mat, np.full(len(m.F), inner if inner is not None else '', object) if inner is not None else m.mat]
    # rim
    e = np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]])
    em = np.concatenate([m.m[:, [0, 1]], m.m[:, [1, 2]], m.m[:, [2, 0]]])
    ec, et = np.tile(m.chart, 3), np.tile(m.mat, 3)
    s = np.sort(e, 1)
    key = s[:, 0].astype(np.int64) * n + s[:, 1]
    _, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
    b = cnt[inv.ravel()] == 1
    e, em, ec, et = e[b], em[b], ec[b], et[b]
    d = unit(em[:, 1] - em[:, 0])
    out = np.stack([d[:, 1], -d[:, 0]], 1) * (thick if np.isscalar(thick) else float(np.mean(thick)))
    a, q = e[:, 0], e[:, 1]
    F += [np.stack([q, a, a + n], 1), np.stack([q, a + n, q + n], 1)]
    M += [np.stack([em[:, 1], em[:, 0], em[:, 0] + out], 1), np.stack([em[:, 1], em[:, 0] + out, em[:, 1] + out], 1)]
    C += [ec, ec]
    hm = et if hem is None else np.full(len(et), hem, object)
    T += [hm, hm]
    at = {k: np.concatenate([v, v]) for k, v in m.a.items()}
    at['in'] = np.concatenate([np.zeros(n), np.ones(n)])
    return Mesh(np.concatenate([m.V, Vi]), np.concatenate(F), np.concatenate(M), np.concatenate(C), np.concatenate(T), at, None if m.W is None else np.concatenate([m.W, m.W]))


def hem(m, name='hem'):
    """Distance (m, on the flat piece) of every vertex to the open edge of its sheet -> attribute"""
    e = tailor.border(m.F)
    P = m.V
    # points along the border, dense
    A, B = P[e[:, 0]], P[e[:, 1]]
    q = np.concatenate([A + (B - A) * t for t in (0, .25, .5, .75)])
    d, _ = cKDTree(q).query(P)
    m.a[name] = d
    return m


# ------------------------------------------------------------------ hard pieces

def split_edges(V, F, L, m=None, attrs=None):
    """Subdivide triangles (plain, no smoothing) until no edge is longer than L. m per corner."""
    V, F = np.asarray(V, float), np.asarray(F, int)
    m = np.zeros((len(F), 3, 2)) if m is None else np.asarray(m, float)
    par = np.arange(len(F))
    at = {k: np.asarray(v, float) for k, v in (attrs or {}).items()}
    for _ in range(12):
        n = len(V)
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        s = np.sort(E, 1)
        key = s[:, 0].astype(np.int64) * n + s[:, 1]
        u, first, inv = np.unique(key, return_index=True, return_inverse=True)
        inv = inv.ravel()
        ed = s[first]
        lg = np.linalg.norm(V[ed[:, 0]] - V[ed[:, 1]], axis=1) > L
        if not lg.any():
            break
        idx = np.full(len(ed), -1)
        idx[lg] = n + np.arange(lg.sum())
        V = np.concatenate([V, (V[ed[lg, 0]] + V[ed[lg, 1]]) / 2])
        for k in at:
            at[k] = np.concatenate([at[k], (at[k][ed[lg, 0]] + at[k][ed[lg, 1]]) / 2])
        f = len(F)
        q = np.stack([idx[inv[:f]], idx[inv[f:2 * f]], idx[inv[2 * f:]]], 1)          # midpoints on edges 01, 12, 20
        mm = np.stack([(m[:, 0] + m[:, 1]) / 2, (m[:, 1] + m[:, 2]) / 2, (m[:, 2] + m[:, 0]) / 2], 1)
        c = (q >= 0).sum(1)
        OF, OM, OP = [F[c == 0]], [m[c == 0]], [par[c == 0]]
        k = c == 3
        a, b, d = F[k, 0], F[k, 1], F[k, 2]
        x, y, z = q[k, 0], q[k, 1], q[k, 2]
        for t, w in (((a, x, z), (m[k, 0], mm[k, 0], mm[k, 2])), ((x, b, y), (mm[k, 0], m[k, 1], mm[k, 1])), ((z, y, d), (mm[k, 2], mm[k, 1], m[k, 2])), ((x, y, z), (mm[k, 0], mm[k, 1], mm[k, 2]))):
            OF.append(np.stack(t, 1))
            OM.append(np.stack(w, 1))
            OP.append(par[k])
        for r in range(3):
            i0, i1, i2 = r, (r + 1) % 3, (r + 2) % 3
            k = (c == 1) & (q[:, r] >= 0)                                             # one split edge
            OF += [np.stack([F[k, i0], q[k, r], F[k, i2]], 1), np.stack([q[k, r], F[k, i1], F[k, i2]], 1)]
            OM += [np.stack([m[k, i0], mm[k, r], m[k, i2]], 1), np.stack([mm[k, r], m[k, i1], m[k, i2]], 1)]
            OP += [par[k], par[k]]
            k = (c == 2) & (q[:, r] < 0)                                              # edges r+1 and r+2 split
            e1, e2 = q[k, i1], q[k, i2]
            OF += [np.stack([F[k, i0], F[k, i1], e1], 1), np.stack([F[k, i0], e1, e2], 1), np.stack([e2, e1, F[k, i2]], 1)]
            OM += [np.stack([m[k, i0], m[k, i1], mm[k, i1]], 1), np.stack([m[k, i0], mm[k, i1], mm[k, i2]], 1), np.stack([mm[k, i2], mm[k, i1], m[k, i2]], 1)]
            OP += [par[k]] * 3
        F, m, par = np.concatenate(OF), np.concatenate(OM), np.concatenate(OP)
    return V, F, m, par, at


def creases(V, F, deg=18):
    """Edges (k, 2) whose faces meet at more than deg, and open edges"""
    N = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]))
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    s = np.sort(E, 1)
    key = s[:, 0].astype(np.int64) * len(V) + s[:, 1]
    fi = np.tile(np.arange(len(F)), 3)
    o = np.argsort(key, kind='stable')
    k = key[o]
    st = np.nonzero(np.concatenate([[True], k[1:] != k[:-1]]))[0]
    cn = np.diff(np.concatenate([st, [len(k)]]))
    out = []
    for a, c in zip(st, cn):
        j = o[a:a + c]
        if c != 2 or (N[fi[j[0]]] * N[fi[j[1]]]).sum() < math.cos(math.radians(deg)):
            out.append(s[j[0]])
    return np.array(out).reshape(-1, 2)


def seg_dist(P, A, B, near=None):
    """Distance of points to the nearest of the segments A-B"""
    best = np.full(len(P), 1e9)
    for a, b in zip(A, B):
        d = b - a
        t = np.clip(((P - a) @ d) / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(P - a - t[:, None] * d, axis=1))
    return best


def rounded(m, L=0.004, it=3, k=0.5, deg=18, edge=True):
    """Detailed version of a hard piece: fine triangles, slightly rounded edges, attribute 'ed' = distance to the nearest crease (for gilded or worn edges)"""
    V, F, mc, par, at = split_edges(m.V, m.F, L, m.m, m.a)
    if edge:
        c = creases(m.V, m.F, deg)
        at['ed'] = seg_dist(V, m.V[c[:, 0]], m.V[c[:, 1]]) if len(c) else np.full(len(V), 1.0)
    V2 = tailor.smooth(V, F, k=k, it=it)
    return Mesh(V2, F, mc, m.chart[par], m.mat[par], at, None)


def light(m, tris, keep=None, weight=None):
    """Light version by edge collapse (Blender's decimate). Flat coordinates, charts and materials survive. weight per vertex 0..1 = protect detail."""
    import bpy
    me = bpy.data.meshes.new('light')
    me.from_pydata(m.V.tolist(), [], m.F.tolist())
    uv = me.uv_layers.new(name='UV')
    uv.data.foreach_set('uv', m.m.reshape(-1, 2).astype(np.float32).ravel())
    key = {}
    tag = np.array([key.setdefault((int(c), t), len(key)) for c, t in zip(m.chart, m.mat)], np.int32)
    for i in range(len(key)):
        me.materials.append(None)
    me.polygons.foreach_set('material_index', tag)
    o = bpy.data.objects.new('light', me)
    bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = min(1.0, tris / len(m.F))
    d.use_collapse_triangulate = True
    if weight is not None:
        g = o.vertex_groups.new(name='w')
        for i, w in enumerate(np.asarray(weight, float)):
            g.add([i], float(w), 'REPLACE')
        d.vertex_group = 'w'
        d.vertex_group_factor = 1.0
        d.invert_vertex_group = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    r = ev.to_mesh()
    r.calc_loop_triangles()
    n = len(r.vertices)
    V = np.empty(n * 3, np.float32)
    r.vertices.foreach_get('co', V)
    k = len(r.loop_triangles)
    li, vi, mi = np.empty(k * 3, np.int32), np.empty(k * 3, np.int32), np.empty(k, np.int32)
    r.loop_triangles.foreach_get('loops', li)
    r.loop_triangles.foreach_get('vertices', vi)
    r.loop_triangles.foreach_get('material_index', mi)
    u = np.empty(len(r.loops) * 2, np.float32)
    r.uv_layers['UV'].data.foreach_get('uv', u)
    inv = {v: c for c, v in key.items()}
    out = Mesh(V.reshape(-1, 3), vi.reshape(-1, 3), u.reshape(-1, 2)[li].reshape(-1, 3, 2), np.array([inv[i][0] for i in mi]), np.array([inv[i][1] for i in mi], object))
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    a, b, c = (out.V[out.F[:, i]] for i in range(3))
    ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-9
    out.F, out.m, out.chart, out.mat = out.F[ok], out.m[ok], out.chart[ok], out.mat[ok]
    return out


def carry(src, dst, names=None, weights=True):
    """Copy vertex attributes and skin weights from the detailed mesh to the nearest places of the light one"""
    d, t, uv = native.Mesh(src.V, src.F).near(dst.V, 0.2)
    b = np.stack([1 - uv.sum(1), uv[:, 0], uv[:, 1]], 1)
    f = src.F[t]
    for k, v in src.a.items():
        if names is None or k in names:
            dst.a[k] = np.einsum('ni,ni...->n...', b, v[f])
    if weights and src.W is not None:
        dst.W = np.einsum('ni,nij->nj', b, src.W[f])
    return dst


# ------------------------------------------------------------------ curves

def spline(P, n=None, step=None, closed=False):
    """Catmull-Rom curve through the points; n points or spacing step"""
    P = np.asarray(P, float)
    k = len(P)
    Q = np.concatenate([P[-1:], P, P[:2]]) if closed else np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    out = []
    for i in range(k if closed else k - 1):
        a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.concatenate(out + ([] if closed else [P[-1:]]))
    if closed:
        out = np.concatenate([out, out[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
    if step:
        n = max(2, int(round(s[-1] / step)) + 1)
    if n is None:
        return out[:-1] if closed else out
    q = np.linspace(0, s[-1], n + 1 if closed else n)
    r = np.stack([np.interp(q, s, out[:, j]) for j in range(P.shape[1])], 1)
    return r[:-1] if closed else r


def frames(P, up=(0, 1, 0), closed=False):
    """Tangent, normal, binormal along a curve without sudden twists"""
    P = np.asarray(P, float)
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0))
    n = np.asarray(up, float) - T[0] * (T[0] @ np.asarray(up, float))
    if np.linalg.norm(n) < 1e-3:
        n = np.cross(T[0], (1, 0, 0.3))
    n = unit(n)
    N = [n]
    for i in range(1, len(P)):
        a = np.cross(T[i - 1], T[i])
        l = np.linalg.norm(a)
        if l > 1e-9:
            a /= l
            w = math.atan2(l, float(T[i - 1] @ T[i]))
            n = n * math.cos(w) + np.cross(a, n) * math.sin(w) + a * (a @ n) * (1 - math.cos(w))
        n = unit(n - T[i] * (T[i] @ n))
        N.append(n)
    N = np.array(N)
    if closed:                                                          # spread the remaining twist
        a = np.cross(N[-1], N[0]) @ T[0]
        w = math.atan2(a, N[-1] @ N[0])
        q = np.linspace(0, w, len(P))[:, None]
        N = N * np.cos(q) + np.cross(T, N) * np.sin(q)
    return T, N, np.cross(T, N)


def tube(P, r, seg=6, mat='', up=(0, 1, 0), closed=False, caps=True, flat=1.0, phase=0.0, chart=0):
    """Tube along a curve. r = radius (number or per point), flat = second radius / first. Flat coordinates: x around, y along."""
    P = np.asarray(P, float)
    n = len(P)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    T, N, B = frames(P, up, closed)
    a = phase + np.arange(seg + 1) / seg * TAU
    pts = P[:, None] + r[:, None, None] * (N[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None] * flat)
    if closed:
        pts = np.concatenate([pts, pts[:1]])
    k = len(pts)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([P, P[:1]]) if closed else P, axis=0), axis=1))])
    M = np.stack([np.broadcast_to((np.arange(seg + 1) / seg - .5)[None] * TAU, (k, seg + 1)) * np.concatenate([r, r[:1]] if closed else [r])[:, None] * (1 + flat) / 2,
                  np.broadcast_to(s[:, None], (k, seg + 1))], -1)
    F = gridfaces(seg + 1, k)
    lab = (np.arange(k)[:, None] % n * (seg + 1) + np.arange(seg + 1) % seg).ravel()
    m = weld(Mesh(pts.reshape(-1, 3), F, M.reshape(-1, 2), chart, mat, {'t': np.repeat(s / max(s[-1], 1e-9), seg + 1)}), lab=lab)
    if caps and not closed:
        V, FF, MM = [m.V], [m.F], [m.m]
        nv = len(m.V)
        for end in (0, 1):
            ring = np.arange(seg) + (0 if end == 0 else nv - seg)
            c = P[0] if end == 0 else P[-1]
            V.append(c[None])
            tri = np.stack([np.full(seg, nv + end), ring, np.roll(ring, -1)], 1)
            y0 = s[0] - r[0] if end == 0 else s[-1] + r[-1]
            rr = r[0] if end == 0 else r[-1]
            x = (np.arange(seg) / seg - .5) * TAU * rr
            mm = np.stack([np.stack([x + math.pi * rr / seg, np.full(seg, y0)], 1), np.stack([x, np.full(seg, s[0] if end == 0 else s[-1])], 1),
                           np.stack([x + TAU * rr / seg, np.full(seg, s[0] if end == 0 else s[-1])], 1)], 1)
            if end == 0:
                tri, mm = tri[:, ::-1], mm[:, ::-1]
            FF.append(tri)
            MM.append(mm)
        t = np.concatenate([m.a['t'], [0, 1]])
        m = Mesh(np.concatenate(V), np.concatenate(FF), np.concatenate(MM), chart, mat, {'t': t})
    # outward?
    c = m.V[m.F].mean(1)
    g = np.cross(m.V[m.F[:, 1]] - m.V[m.F[:, 0]], m.V[m.F[:, 2]] - m.V[m.F[:, 0]])
    j = cKDTree(P).query(c)[1]
    if (g * (c - P[j])).sum() < 0:
        m.flip()
    return m
