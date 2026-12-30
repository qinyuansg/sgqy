"""Tailoring: flat pattern pieces, sewing them onto the body, simulation, refinement.

A Cloth holds particles with positions x (m) and pattern coordinates m (metres on the flat piece: they give the rest lengths and later the
weave direction and the place of the embroidery). Pieces are added with add(), joined with sew(), held with pin(), and settle with run().
"""
import math
import numpy as np
from scipy.spatial import Delaunay, cKDTree
from . import native


# ------------------------------------------------------------------ flat pieces

def cross2(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def outline(pts, h, closed=True):
    """Resample a polyline so that every original corner stays and the spacing is about h. Returns (points, index of each original corner)."""
    p = np.asarray(pts, float)
    n = len(p)
    out, idx = [], []
    for i in range(n if closed else n - 1):
        a, b = p[i], p[(i + 1) % n]
        k = max(1, int(round(np.linalg.norm(b - a) / h)))
        idx.append(len(out))
        for j in range(k):
            out.append(a + (b - a) * j / k)
    if not closed:
        idx.append(len(out))
        out.append(p[-1])
    return np.array(out), idx


def inside(poly, q):
    """Even-odd test of points q in the closed polygon"""
    x, y = q[:, 0], q[:, 1]
    r = np.zeros(len(q), bool)
    a = poly
    b = np.roll(poly, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, b):
        c = (y0 > y) != (y1 > y)
        r ^= c & (x < (x1 - x0) * (y - y0) / (y1 - y0 if abs(y1 - y0) > 1e-12 else 1e-12) + x0)
    return r


def piece(pts, h, seed=0):
    """Triangulate a flat piece. pts = closed outline in metres. Returns (M (n, 2), F (k, 3), corner indices); the outline particles come first, in order."""
    bd, idx = outline(pts, h)
    lo, hi = bd.min(0), bd.max(0)
    ys = np.arange(lo[1] + h * 0.4, hi[1], h * math.sqrt(3) / 2)
    P = []
    for k, y in enumerate(ys):
        xs = np.arange(lo[0] + (k % 2) * h / 2, hi[0], h)
        P.append(np.stack([xs, np.full(len(xs), y)], 1))
    P = np.concatenate(P)
    P = P + np.random.default_rng(seed).normal(0, h * 0.03, P.shape)
    P = P[inside(bd, P)]
    d, _ = cKDTree(bd).query(P)
    P = P[d > 0.62 * h]
    M = np.concatenate([bd, P])
    F = Delaunay(M).simplices
    c = M[F].mean(1)
    F = F[inside(bd, c)]
    a = cross2(M[F[:, 1]] - M[F[:, 0]], M[F[:, 2]] - M[F[:, 0]])
    F = F[np.abs(a) > 1e-3 * h * h]
    a = cross2(M[F[:, 1]] - M[F[:, 0]], M[F[:, 2]] - M[F[:, 0]])
    F[a < 0] = F[a < 0][:, ::-1]
    return M, F, idx


# ------------------------------------------------------------------ mesh helpers

def edges(F):
    """unique edges (k, 2), and hinges (j, 4): shared edge a-b, opposite vertices c (left of a->b) and d"""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    o = np.concatenate([F[:, 2], F[:, 0], F[:, 1]])
    s = np.sort(e, 1)
    key = s[:, 0].astype(np.int64) * (F.max() + 1) + s[:, 1]
    u, first, inv, cnt = np.unique(key, return_index=True, return_inverse=True, return_counts=True)
    order = np.argsort(inv, kind='stable')
    start = np.concatenate([[0], np.cumsum(cnt)])[:-1]
    two = cnt == 2
    i, j = order[start[two]], order[start[two] + 1]
    ok = e[i, 0] == e[j, 1]                                     # consistent orientation
    i, j = i[ok], j[ok]
    return s[first], np.stack([e[i, 0], e[i, 1], o[i], o[j]], 1)


def border(F):
    """Directed boundary edges"""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    s = np.sort(e, 1)
    key = s[:, 0].astype(np.int64) * (F.max() + 1) + s[:, 1]
    _, inv, cnt = np.unique(key, return_inverse=True, return_counts=True)
    return e[cnt[inv.ravel()] == 1]


def loops(F):
    """Boundary loops as lists of vertex indices"""
    e = border(F)
    nx = {}
    for a, b in e:
        nx.setdefault(int(a), []).append(int(b))
    out = []
    while nx:
        a = next(iter(nx))
        l = [a]
        while True:
            b = nx[l[-1]].pop()
            if not nx[l[-1]]:
                del nx[l[-1]]
            if b == l[0] or b not in nx:
                break
            l.append(b)
        out.append(l)
    return out


def normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        np.add.at(N, F[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-20)


def ring(F, n):
    """Sparse vertex adjacency"""
    from scipy.sparse import coo_matrix
    e, _ = edges(F)
    i, j = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]])
    return coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()


def smooth(V, F, k=0.5, it=3, fixed=None, tau=None):
    """Laplacian smoothing; with tau (negative) a Taubin pass that keeps the volume. V may hold any vertex values."""
    A = ring(F, len(V))
    d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    X = np.asarray(V, float).copy()
    sh = (-1,) + (1,) * (X.ndim - 1)
    for _ in range(it):
        for q in ((k,) if tau is None else (k, tau)):
            Y = X + q * ((A @ X.reshape(len(X), -1)).reshape(X.shape) / d.reshape(sh) - X)
            if fixed is not None:
                Y[fixed] = X[fixed]
            X = Y
    return X


def subdivide(V, F, *attrs, crease=None):
    """Loop subdivision of positions (smooth) and of further vertex attributes (linear). Boundaries follow the boundary curve rule.
    Returns (V, F, attrs...)"""
    n = len(V)
    f = F
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
    key = e[:, 0].astype(np.int64) * n + e[:, 1]
    u, first, inv, cnt = np.unique(key, return_index=True, return_inverse=True, return_counts=True)
    inv = inv.ravel()
    E = e[first]
    m = len(E)
    nf = len(f)
    opp = np.concatenate([f[:, 2], f[:, 0], f[:, 1]])
    So = np.zeros((m, 3))
    np.add.at(So, inv, V[opp])
    mid = (V[E[:, 0]] + V[E[:, 1]]) / 2
    inner = cnt == 2
    Ve = mid.copy()
    Ve[inner] = 0.375 * (V[E[inner, 0]] + V[E[inner, 1]]) + 0.125 * So[inner]
    # old vertices
    val = np.zeros(n)
    S = np.zeros((n, 3))
    np.add.at(val, E[:, 0], 1)
    np.add.at(val, E[:, 1], 1)
    np.add.at(S, E[:, 0], V[E[:, 1]])
    np.add.at(S, E[:, 1], V[E[:, 0]])
    val = np.maximum(val, 1)
    beta = np.where(val == 3, 3 / 16, 3 / (8 * val))
    Vv = V * (1 - val * beta)[:, None] + S * beta[:, None]
    b = cnt == 1
    if b.any():
        bs, bn = np.zeros((n, 3)), np.zeros(n)
        np.add.at(bs, E[b, 0], V[E[b, 1]])
        np.add.at(bs, E[b, 1], V[E[b, 0]])
        np.add.at(bn, E[b, 0], 1)
        np.add.at(bn, E[b, 1], 1)
        k = bn == 2
        Vv[k] = 0.75 * V[k] + 0.125 * bs[k]
        k = (bn > 0) & (bn != 2)
        Vv[k] = V[k]
    if crease is not None:
        Vv[crease] = V[crease]
    i0, i1, i2 = inv[:nf] + n, inv[nf:2 * nf] + n, inv[2 * nf:] + n
    F2 = np.concatenate([np.stack([f[:, 0], i0, i2], 1), np.stack([f[:, 1], i1, i0], 1), np.stack([f[:, 2], i2, i1], 1), np.stack([i0, i1, i2], 1)])
    out = [np.concatenate([Vv, Ve]), F2]
    for a in attrs:
        a = np.asarray(a)
        out.append(np.concatenate([a, (a[E[:, 0]] + a[E[:, 1]]) / 2]))
    return out


# ------------------------------------------------------------------ the cloth

class Cloth:
    def __init__(self, h, dens=0.32, bend=3e-5, stretch=2e-8, squeeze=None):
        """h = particle spacing (m), dens = weight (kg/m2), bend = flexural rigidity (N m): silk 0.5e-5, wool 2e-5, lined brocade 1e-4"""
        self.h, self.dens, self.bend, self.stretch = h, dens, bend, stretch
        self.squeeze = stretch * 4 if squeeze is None else squeeze
        self.x, self.m, self.F, self.part = np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int), np.zeros(0, int)
        self.w = np.zeros(0)
        self.tk = np.zeros(0)
        self.pieces = []
        self.sewn, self.sewL = np.zeros((0, 2), int), np.zeros(0)
        self.pins = {}
        self.teth, self.tethL = np.zeros((0, 2), int), np.zeros(0)
        self.extra, self.extraL, self.extraC = np.zeros((0, 2), int), np.zeros(0), np.zeros((0, 2))
        self.bk = np.zeros(0)
        self.rest, self.surplus, self.memory = None, 1.0, 0.5
        self.v = None

    def add(self, M, F, X, stiff=1.0, tk=0.0):
        """Add a piece (pattern M, faces F) at the start positions X; stiff multiplies the bending rigidity. Returns its particle range."""
        s = len(self.x)
        self.x = np.concatenate([self.x, X])
        self.m = np.concatenate([self.m, M])
        self.F = np.concatenate([self.F, np.asarray(F) + s])
        self.part = np.concatenate([self.part, np.full(len(X), len(self.pieces))])
        self.w = np.concatenate([self.w, np.ones(len(X))])
        self.tk = np.concatenate([self.tk, np.full(len(X), float(tk))])
        self.bk = np.concatenate([self.bk, np.broadcast_to(np.asarray(stiff, float), (len(X),))])
        self.pieces.append((s, len(self.x)))
        self.v = None
        return np.arange(s, len(self.x))

    def sew(self, a, b, L=0.0):
        """Join particles pairwise. If the lists differ in length the longer one is gathered evenly."""
        a, b = np.asarray(a), np.asarray(b)
        n = max(len(a), len(b))
        i = np.round(np.linspace(0, len(a) - 1, n)).astype(int)
        j = np.round(np.linspace(0, len(b) - 1, n)).astype(int)
        self.sewn = np.concatenate([self.sewn, np.stack([a[i], b[j]], 1)])
        self.sewL = np.concatenate([self.sewL, np.full(n, float(L))])

    def link(self, a, b, L, stretch=0.0, squeeze=0.0):
        """Free springs between particles"""
        a = np.asarray(a)
        self.extra = np.concatenate([self.extra, np.stack([a, np.asarray(b)], 1)])
        self.extraL = np.concatenate([self.extraL, np.broadcast_to(np.asarray(L, float), (len(a),))])
        self.extraC = np.concatenate([self.extraC, np.tile([[stretch, squeeze]], (len(a), 1))])

    def pin(self, idx, target=None, comp=0.0):
        """Hold particles at target (default: where they are). comp = softness."""
        idx = np.asarray(idx)
        T = self.x[idx] if target is None else np.broadcast_to(np.asarray(target, float), (len(idx), 3))
        for i, t in zip(idx, T):
            self.pins[int(i)] = (np.array(t, float), float(comp))

    def unpin(self, idx=None):
        if idx is None:
            self.pins = {}
        else:
            for i in idx:
                self.pins.pop(int(i), None)

    def tether(self, idx, anchors, slack=1.03):
        """Nobody gets farther from its anchor than the pattern allows (keeps heavy long cloth from stretching)"""
        idx, anchors = np.asarray(idx), np.asarray(anchors)
        d, j = cKDTree(self.m[anchors]).query(self.m[idx])
        self.teth = np.concatenate([self.teth, np.stack([idx, anchors[j]], 1)])
        self.tethL = np.concatenate([self.tethL, d * slack])

    def run(self, sdfs=(), frames=60, sub=16, rest_angle=None, seam=1.0, **k):
        """Simulate. seam = factor on the current sewing distance (use a few short runs with falling values to close seams gently)."""
        e, hg = edges(self.F)
        same = self.part[e[:, 0]] == self.part[e[:, 1]]
        L = np.linalg.norm(self.m[e[:, 0]] - self.m[e[:, 1]], axis=1)
        assert same.all()
        if self.rest is not None:                                # a sculpted shape the cloth remembers
            L = np.linalg.norm(self.rest[e[:, 0]] - self.rest[e[:, 1]], axis=1) * self.surplus
        ec = np.tile([[self.stretch, self.squeeze]], (len(e), 1))
        if len(self.sewn):
            d = np.linalg.norm(self.x[self.sewn[:, 0]] - self.x[self.sewn[:, 1]], axis=1)
            e = np.concatenate([e, self.sewn])
            L = np.concatenate([L, np.maximum(d * (1 - seam), self.sewL)])
            ec = np.concatenate([ec, np.zeros((len(self.sewn), 2))])
        if len(self.extra):
            e, L, ec = np.concatenate([e, self.extra]), np.concatenate([L, self.extraL]), np.concatenate([ec, self.extraC])
        al = 0.5 * self.dens * self.h * self.h / self.bend
        bc = al / np.maximum((self.bk[hg[:, 0]] + self.bk[hg[:, 1]]) / 2, 1e-6)
        ra = np.zeros(len(hg)) if rest_angle is None else rest_angle(self, hg)
        if self.rest is not None and rest_angle is None:
            ra = angles(self.rest, hg) * self.memory
        rng = np.random.default_rng(1)
        o = rng.permutation(len(e))
        pin = np.array(sorted(self.pins), int)
        p1 = np.array([self.pins[i][0] for i in pin]).reshape(-1, 3)
        pc = np.array([self.pins[i][1] for i in pin])
        w = self.w.copy()
        w[pin[pc <= 0]] = 0
        v = np.zeros_like(self.x) if self.v is None else self.v
        # particles of different pieces must not count as rest-state neighbours: shift every piece far away
        rx = np.stack([self.m[:, 0], self.m[:, 1], self.part * 10.0], 1)
        x, v = native.cloth(self.x, v, w, e[o], L[o], ec[o], hg, ra, bc, self.teth, self.tethL, pin, self.x[pin], p1, pc, list(sdfs), self.tk, rx, self.F,
                            frames=frames, sub=sub, **k)
        self.x, self.v = x.astype(float), v
        return self

    def close(self, sdfs=(), steps=6, frames=5, **k):
        """Draw the seams together over several short runs"""
        for i in range(steps):
            self.run(sdfs, frames=frames, seam=1.0 / (steps - i), **k)
        return self

    def refine(self):
        """Half the spacing: every triangle becomes four. Seams, pins and tethers follow. Returns the map (old edges) for custom data."""
        n = len(self.x)
        F = self.F
        e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
        u, first = np.unique(e[:, 0].astype(np.int64) * n + e[:, 1], return_index=True)
        E = e[first]
        lookup = {(int(a), int(b)): n + i for i, (a, b) in enumerate(E)}
        x, F2, m, bk, tk = subdivide(self.x, F, self.m, self.bk, self.tk)
        if self.rest is not None:
            self.rest = subdivide(self.rest, F)[0]
        part = np.concatenate([self.part, self.part[E[:, 0]]])
        # seams: consecutive pairs along the seam give a new pair on the edge between them
        s, L = [tuple(p) for p in self.sewn], list(self.sewL)
        add, addL = [], []
        for (a0, b0), (a1, b1), l in zip(s[:-1], s[1:], L[1:]):
            i = lookup.get((min(a0, a1), max(a0, a1)), a0 if a0 == a1 else None)
            j = lookup.get((min(b0, b1), max(b0, b1)), b0 if b0 == b1 else None)
            if i is not None and j is not None and (i, j) != (a0, b0):
                add.append((i, j))
                addL.append(l)
        # keep the seam order for the next refinement
        out, outL = [], []
        k = 0
        have = {}
        for q, l in zip(add, addL):
            have[q] = l
        for idx in range(len(s)):
            out.append(s[idx])
            outL.append(L[idx])
            if idx + 1 < len(s):
                a0, b0 = s[idx]
                a1, b1 = s[idx + 1]
                i = lookup.get((min(a0, a1), max(a0, a1)), a0 if a0 == a1 else None)
                j = lookup.get((min(b0, b1), max(b0, b1)), b0 if b0 == b1 else None)
                if i is not None and j is not None and (i, j) != (a0, b0):
                    out.append((i, j))
                    outL.append(L[idx])
        self.sewn, self.sewL = np.array(out, int).reshape(-1, 2), np.array(outL, float)
        pins = dict(self.pins)
        for (a, b), i in lookup.items():
            if a in self.pins and b in self.pins:
                (p, c), (q, d) = self.pins[a], self.pins[b]
                pins[i] = ((p + q) / 2, (c + d) / 2)
        self.pins = pins
        if len(self.teth):
            t = dict(((int(a)), (int(b), l)) for (a, b), l in zip(self.teth, self.tethL))
            nt, nl = list(map(tuple, self.teth)), list(self.tethL)
            for (a, b), i in lookup.items():
                if a in t and b in t:
                    anc = t[a][0]
                    nt.append((i, anc))
                    nl.append(np.linalg.norm(m[i] - m[anc]) * 1.03 if part[i] == part[anc] else (t[a][1] + t[b][1]) / 2)
            self.teth, self.tethL = np.array(nt, int), np.array(nl)
        if len(self.extra):
            raise RuntimeError('refine before adding free springs')
        self.x, self.m, self.F, self.bk, self.tk, self.part = x, m, F2, bk, tk, part
        self.w = np.ones(len(x))
        self.h /= 2
        self.v = None
        # ranges are no longer contiguous
        self.pieces = [np.nonzero(part == i)[0] for i in range(len(self.pieces))]
        return lookup

    def welded(self):
        """Mesh with the seams closed: (V, F, m per corner (k, 3, 2), old -> new index)"""
        n = len(self.x)
        lab = np.arange(n)
        if len(self.sewn):
            from scipy.sparse import coo_matrix
            from scipy.sparse.csgraph import connected_components
            _, lab = connected_components(coo_matrix((np.ones(len(self.sewn)), (self.sewn[:, 0], self.sewn[:, 1])), (n, n)), directed=False)
        k = lab.max() + 1
        V = np.zeros((k, 3))
        c = np.bincount(lab, minlength=k)
        np.add.at(V, lab, self.x)
        V /= c[:, None]
        F = lab[self.F]
        ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
        return V, F[ok], self.m[self.F[ok]], lab, ok


def angles(V, hg):
    """Signed fold angle of every hinge"""
    a, b, c, d = (V[hg[:, k]] for k in range(4))
    n1, n2 = np.cross(c - a, c - b), np.cross(d - b, d - a)
    co = (n1 * n2).sum(1) / np.maximum(np.linalg.norm(n1, axis=1) * np.linalg.norm(n2, axis=1), 1e-20)
    return np.arccos(np.clip(co, -1, 1)) * np.sign((np.cross(n1, n2) * (b - a)).sum(1))


def solid_sdf(meshes, cell=0.007, band=0.05, cap=True):
    """Distance field of several closed (or capped) surfaces taken together. meshes = [(V, F, grow)]"""
    lo = np.min([np.asarray(m[0]).min(0) for m in meshes], 0) - max(band, .05)
    hi = np.max([np.asarray(m[0]).max(0) for m in meshes], 0) + max(band, .05)
    out = None
    for V, F, grow in meshes:
        V, F = np.asarray(V, float), np.asarray(F, int)
        if cap:
            add = []
            n = len(V)
            W = [V]
            for l in loops(F):
                W.append(V[l].mean(0)[None])
                add += [[l[(i + 1) % len(l)], l[i], n] for i in range(len(l))]
                n += 1
            if add:
                V, F = np.concatenate(W), np.concatenate([F, np.array(add)])
        s = native.Mesh(V, F).sdf(cell, lo=lo, hi=hi, band=band)
        s.g -= grow
        out = s if out is None else out
        if out is not s:
            out.g = np.minimum(out.g, s.g)
    return out


# ------------------------------------------------------------------ the crisp, paper-like planes of heavy lined cloth

def facet(V, F, it=6, sr=0.35, ss=None, vit=10, fixed=None, keep=0.0):
    """Bilateral filtering of the face normals: small bumps vanish, folds become planes with clear creases (heavy lined brocade, folded paper).
    sr = how different normals may be and still blend (0.2 keeps much, 0.6 smooths much), ss = reach (default 1.6 edge lengths)."""
    from scipy.sparse import coo_matrix
    V = np.asarray(V, float).copy()
    n, m = len(V), len(F)
    inc = coo_matrix((np.ones(m * 3), (np.repeat(np.arange(m), 3), F.ravel())), (m, n)).tocsr()
    adj = (inc @ inc.T).tocoo()
    i, j = adj.row, adj.col
    e = np.linalg.norm(V[F[:, 0]] - V[F[:, 1]], axis=1).mean()
    ss = 1.6 * e if ss is None else ss
    deg = np.maximum(np.asarray(inc.sum(0)).ravel(), 1)
    V0 = V.copy()

    def geo_(V):
        a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        N = np.cross(b - a, c - a)
        A = np.linalg.norm(N, axis=1)
        return N / np.maximum(A, 1e-20)[:, None], A, (a + b + c) / 3
    for _ in range(it):
        N, A, C = geo_(V)
        ws = A[j] * np.exp(-((C[i] - C[j]) ** 2).sum(1) / (2 * ss * ss))
        for _ in range(3):
            w = ws * np.exp(-((N[i] - N[j]) ** 2).sum(1) / (2 * sr * sr))
            N = np.stack([np.bincount(i, w * N[j, k], m) for k in range(3)], 1)
            N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-20)
        for _ in range(vit):
            C = (V[F[:, 0]] + V[F[:, 1]] + V[F[:, 2]]) / 3
            D = np.zeros_like(V)
            for k in range(3):
                q = ((C - V[F[:, k]]) * N).sum(1)[:, None] * N
                for a in range(3):
                    D[:, a] += np.bincount(F[:, k], q[:, a], n)
            V += D / deg[:, None]
            if fixed is not None:
                V[fixed] = V0[fixed]
    return V * (1 - keep) + V0 * keep
