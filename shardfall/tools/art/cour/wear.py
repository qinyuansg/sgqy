"""Garment shapes that both couriers share, sculpted over the posed body."""
import math
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from scipy.spatial import cKDTree
from . import body, native, surf, tailor
from .surf import Mesh, Relief, TAU, sheet, spline, ss, unit

JN = body.JOINTS
ix = {n: i for i, n in enumerate(JN)}


def one(n, j):
    w = np.zeros((n, len(JN)), np.float32)
    w[:, ix[j]] = 1
    return w


def blend(n, **k):
    """Weights from named arrays (or numbers)"""
    w = np.zeros((n, len(JN)))
    for j, v in k.items():
        w[:, ix[j]] += v
    return (w / np.maximum(w.sum(1, keepdims=True), 1e-9)).astype(np.float32)


class Figure:
    """The posed body with everything the garments need to know about it"""

    def __init__(s):
        s.V, s.H, s.J, s.b = body.bind()
        s.Q = s.b.Q
        s.F = np.concatenate([s.Q[:, [0, 1, 2]], s.Q[:, [0, 2, 3]]])
        s.W = body.merged(s.b)
        w = s.W
        s.arm = sum(w[:, ix[j + q]] for j in ('arm', 'fore', 'hand') for q in 'LR')
        s.leg = sum(w[:, ix[j + q]] for j in ('thigh', 'shin', 'foot', 'toe') for q in 'LR')
        s.mesh = native.Mesh(s.V, s.F)
        # softened weights for cloth
        s.Ws = tailor.smooth(w, s.F, .5, 14)
        s.tree = cKDTree(s.V)
        k = (s.arm < .80)[s.F].all(1) & (s.V[:, 1] > .60)[s.F].all(1) & (s.V[:, 1] < 1.56)[s.F].all(1)
        s.torso = tailor.solid_sdf([(*compact(s.V, s.F[k]), 0.0)], cell=.009, band=.15)
        s.torso.g = gaussian_filter(s.torso.g, 1.8)
        s.whole = native.Mesh(s.V, s.F).sdf(.008, band=.06)
        s.j = {n: s.J[i] for n, i in ix.items()}

    def ready(s):
        s.mesh = native.Mesh(s.V, s.F)
        return s

    def limb(s, side):
        """(shoulder, elbow, wrist) of one arm"""
        return s.j['arm' + side], s.j['fore' + side], s.j['hand' + side]

    def weights(s, P, soft=True, k=6):
        d, i = s.tree.query(P, k=k)
        w = 1 / (d + .004) ** 2
        w /= w.sum(1, keepdims=True)
        A = s.Ws if soft else s.W
        return np.einsum('nk,nkj->nj', w, A[i]).astype(np.float32)

    def onto(s, P, off, sdf=None, it=12):
        """Move points to the offset surface of the softened torso"""
        g = sdf or s.torso
        P = np.asarray(P, float).copy()
        off = np.broadcast_to(np.asarray(off, float), (len(P),))
        for _ in range(it):
            d, n = g.at(P)
            n = unit(n)
            P -= n * np.clip(d - off, -.03, .03)[:, None]
        return P


def clear(m, sdf, d0=.008, it=4, soft=2, ease=None):
    """Push a garment out until it lies at least d0 off the body, then smooth the moved places a little"""
    V0 = m.V.copy()
    for _ in range(it):
        d, n = sdf.at(m.V)
        k = np.clip(d0 - d, 0, .02)
        if ease is not None:
            k = k * ease
        m.V = m.V + unit(n) * k[:, None]
    D = tailor.smooth(m.V - V0, m.F, .5, soft)
    m.V = V0 + D
    return m


def compact(V, F):
    u, i = np.unique(F, return_inverse=True)
    return V[u], i.reshape(-1, 3)


# ------------------------------------------------------------------ upper body

def hang(G, k=.9, zc=.012):
    """Cloth spans the hollows of the body: rings become convex, and below the chest the cloth hangs straight down to the belt"""
    from scipy.spatial import ConvexHull
    nv, n = G.shape[:2]
    X, Z = G[..., 0], G[..., 2] - zc
    r = np.hypot(X, Z)
    d = np.stack([X, Z], -1) / np.maximum(r, 1e-6)[..., None]
    v = np.linspace(0, 1, nv)
    win = (ss(.04, .14, v) * ss(.58, .42, v))[:, None]
    R = r.copy()
    for j in range(nv):
        if win[j] > 0:
            e = ConvexHull(np.stack([X[j, :-1], Z[j, :-1]], 1)).equations
            q = d[j] @ e[:, :2].T
            R[j] = np.min(np.where(q > 1e-6, -e[:, 2] / np.maximum(q, 1e-6), 9), 1)
    R = r + (R - r) * win * k
    y = G[..., 1]
    j0, j1 = int(.09 * nv), int(.60 * nv)
    for i in range(n):                                                                  # upper envelope of the profile
        h = []
        for j in range(j0, j1):
            p = (y[j, i], R[j, i])
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) >= (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]):
                h.pop()
            h.append(p)
        h = np.array(h)
        e = np.interp(y[j0:j1, i], h[:, 0], h[:, 1])
        R[j0:j1, i] += (np.maximum(e, R[j0:j1, i]) - R[j0:j1, i]) * k * win[j0:j1, 0]
    R = gaussian_filter(np.concatenate([R[:, -5:-1], R, R[:, 1:5]], 1), (1.5, 1.5))[:, 4:-4]
    R = np.maximum(R, r)
    o = G.copy()
    o[..., 0], o[..., 2] = d[..., 0] * R, d[..., 1] * R + zc
    return o


def taut(G, y0, y1, k=.85, zc=.012):
    """Cloth does not follow the hollows of the chest and the spine: rows of a ring grid G (rows, columns, 3) between two heights are pulled out to their convex outline"""
    from scipy.spatial import ConvexHull
    for r in G:
        w = k * ss(y0, y0 + .05, r[:, 1].mean()) * ss(y1, y1 - .06, r[:, 1].mean())
        if w <= 0:
            continue
        q = r[:, [0, 2]] - (0, zc)
        h = q[ConvexHull(q[:-1]).vertices]
        a = np.arctan2(h[:, 1], h[:, 0])
        i = np.argsort(a)
        h, a = h[i], a[i]
        t = np.arctan2(q[:, 1], q[:, 0])
        j = np.searchsorted(a, t, side='right') % len(a)
        A, B = h[j - 1], h[j]
        d = np.stack([np.cos(t), np.sin(t)], 1)
        cr = lambda u, v: u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        R = cr(A, B) / np.where(np.abs(cr(d, B - A)) < 1e-9, 1e-9, cr(d, B - A))
        q = q + d * (np.clip(R - np.linalg.norm(q, axis=1), 0, .05) * w)[:, None]
        r[:, 0], r[:, 2] = q[:, 0], q[:, 1] + zc
    return G


def dome(fig, off, y0=1.02, top=1.512, nu=170, nv=110, neck=(.074, .070), center=.5, relief=None, mat='robe', seam=0.0, bulge=None, flat=None):
    """Shell of the upper body from the waist to the base of the neck. u runs from the middle of the back over the left side (0.25), the front (0.5) and the right side.
    off = distance to the body (number or function of (u, v)). relief(u, v, mx, my) -> height."""
    u, v = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv)
    U, Vv = np.meshgrid(u, v)
    a = U * TAU
    d = np.stack([-np.sin(a), 0 * a, np.cos(a)], -1)                                       # back, left, front, right
    t = Vv * math.pi / 2
    rx, rz = neck[0] + (.215 - neck[0]) * np.cos(t) ** .55, neck[1] + (.150 - neck[1]) * np.cos(t) ** .7
    y = y0 + (top - y0) * np.sin(t) ** 1.05
    P = np.stack([d[..., 0] * rx, y, d[..., 2] * rz + .012 + .012 * (1 - Vv)], -1).reshape(-1, 3)
    of = off(U.ravel(), Vv.ravel()) if callable(off) else off
    lo, hi = Vv.ravel() < 1e-9, Vv.ravel() > 1 - 1e-9
    F = surf.gridfaces(nu + 1, nv)
    for k in range(5):
        P = fig.onto(P, of, it=8 if k == 0 else 4)
        G = P.reshape(nv, nu + 1, 3)
        G[:, -1] = G[:, 0]
        H = np.concatenate([G[:, -3:-1], G, G[:, 1:3]], 1)
        L = (H[:, 1:-3] + H[:, 3:-1]) / 2
        K = G.copy()
        K[1:-1] = (G[2:] + G[:-2]) / 2
        Q = G + .5 * ((L + K) / 2 - G)
        Q[0], Q[-1] = G[0], G[-1]
        Q[0, :, 1], Q[-1, :, 1] = y0, G[-1, :, 1]
        if k < 4:
            P = Q.reshape(-1, 3)
    G = hang(P.reshape(nv, nu + 1, 3))
    if flat:
        G = taut(G, *flat)
        for _ in range(3):
            G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4
    P = G.reshape(-1, 3)
    m = sheet(lambda uu, vv: P, 0, 0, u=u, v=v, wrap=False, mat=mat, center=center)
    m = surf.weld(m, lab=(np.arange(nv)[:, None] * (nu + 1) + np.arange(nu + 1) % nu).ravel())
    if (m.normals() * (m.V - (0, 0, .01)) * (1, 0, 1)).sum() < 0:
        m.flip()
    if relief is not None:
        uv = m.a['uv']
        surf.push(m, relief(uv[:, 0], uv[:, 1]))
    return m


def ribbon(fig, path, width, off, thick=.004, mat='collar', lining=None, step=.008, nw=7, lift=None, bulge=.002, tilt=None, sdf=None, roll=0.0):
    """Band of cloth or leather that lies on the body along a path (points near the surface). width number or per knot; off = distance to the body."""
    P = spline(path, step=step)
    n = len(P)
    t = np.linspace(0, 1, n)
    wd = np.interp(t, np.linspace(0, 1, np.size(width)), np.atleast_1d(width))
    of = np.interp(t, np.linspace(0, 1, np.size(off)), np.atleast_1d(off))
    P = fig.onto(P, of, sdf)
    for _ in range(3):
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        P = fig.onto(P, of, sdf, 4)
    T = unit(np.gradient(P, axis=0))
    _, N = (sdf or fig.torso).at(P)
    N = unit(N)
    S = unit(np.cross(T, N))
    q = np.linspace(-1, 1, nw)
    X = P[:, None] + S[:, None] * (q[None, :, None] * wd[:, None, None] / 2)
    X = fig.onto(X.reshape(-1, 3), np.repeat(of, nw), sdf, 6).reshape(n, nw, 3)
    if n > 12:                                                                          # a stiff band spans the small folds of the cloth below it
        X = gaussian_filter(X, (.016 / step, .7, 0), mode='nearest')
        d, g = (sdf or fig.torso).at(X.reshape(-1, 3))
        up = np.clip(np.repeat(of, nw) - .0015 - d, 0, .02).reshape(n, nw)
        X = X + N[:, None] * gaussian_filter(np.maximum(up, maximum_filter(up, (5, 3))), (2.0, .8), mode='nearest')[:, :, None]
    X = X + N[:, None] * (bulge * (1 - q ** 2) + roll * q)[None, :, None]
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    M = np.stack([np.broadcast_to(q[None] * wd[:, None] / 2, (n, nw)), np.broadcast_to(s[:, None], (n, nw))], -1)
    m = Mesh(X.reshape(-1, 3), surf.gridfaces(nw, n), M.reshape(-1, 2), 0, mat, {'t': np.repeat(t, nw), 'q': np.tile(q, n)})
    if (m.normals() * np.repeat(N, nw, 0)).sum() < 0:
        m.flip()
    surf.hem(m)
    return surf.solid(m, thick, lining) if thick else m


def band(fig, y0, y1, off, nu=120, nv=14, mat='obi', relief=None, sdf=None, closed=True, tilt=0.0, bulge=0.0, thick=None, zc=.012):
    """Ring around the waist between two heights; tilt = how much lower the front is"""
    def fn(u, v):
        a = u * TAU
        y = y0 + (y1 - y0) * v + tilt * np.cos(a)
        P = np.stack([-np.sin(a) * .19, y, np.cos(a) * .15 + zc], 1)
        o = np.interp(v, np.linspace(0, 1, np.size(off)), np.atleast_1d(off)) + bulge * np.sin(np.pi * v)
        g = sdf or fig.torso
        for _ in range(10):                                                           # only horizontal moves
            d, n = g.at(P)
            n = n * (1, 0, 1)
            P = P - unit(n) * np.clip(d - o, -.03, .03)[:, None]
        return P
    m = sheet(fn, nu, nv, wrap=True, mat=mat)
    if (m.normals() * (m.V - (0, 0, zc)) * (1, 0, 1)).sum() < 0:
        m.flip()
    if relief is not None:
        surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1]))
    surf.hem(m)
    return surf.solid(m, thick) if thick else m


# ------------------------------------------------------------------ sleeves

def tuck(m, robe, v0=.16, deep=.006):
    """Start of a sleeve: pulled below the surface of the robe, hidden triangles removed"""
    g = tailor.solid_sdf([(robe.V, robe.F, 0)], cell=.008, band=.10)
    v = m.a['uv'][:, 1]
    for _ in range(6):
        d, n = g.at(m.V)
        m.V = m.V - unit(n) * (np.clip(d + deep, 0, .05) * ss(v0, v0 * .45, v))[:, None]
    d, _ = g.at(m.V)
    k = (d[m.F] > -.012).any(1)
    return keep(m, k)


def keep(m, k):
    """Only the triangles k"""
    u, F = np.unique(m.F[k], return_inverse=True)
    return Mesh(m.V[u], F.reshape(-1, 3), m.m[k], m.chart[k], m.mat[k], {q: w[u] for q, w in m.a.items()}, None if m.W is None else m.W[u])


def tight_sleeve(fig, t0, t1, off, mat='robe', nu=96, nv=90, relief=None, rows=None):
    """Tube around the left arm; t: 0 shoulder, 1 elbow, 2 wrist. off = distance to the limb: number, or list along the tube, or function of (u, v)"""
    A, E, Wr = fig.limb('L')
    C = spline(np.array([2 * A - E, A, E, Wr, 2 * Wr - E]))
    T0 = np.array([np.argmin(np.linalg.norm(C - q, axis=1)) for q in (A, E, Wr)])
    k = np.interp(np.linspace(t0, t1, nv), [-1, 0, 1, 2, 3], [0, *T0, len(C) - 1])
    P = np.stack([np.interp(k, np.arange(len(C)), C[:, q]) for q in range(3)], 1)
    T, N, B = surf.frames(P, up=(0, 1, 0))
    ray = native.Mesh(fig.V, fig.F)

    def fn(u, v):
        i = np.round(v * (nv - 1)).astype(int)
        a = u * TAU
        d = N[i] * np.cos(a)[:, None] + B[i] * np.sin(a)[:, None]
        # radius of the limb: shoot from outside
        R = np.full(len(u), .0)
        h, tr, _ = ray.ray(P[i] + d * .11, -d, .12)
        R = np.where(tr >= 0, .11 - h, .04)
        R = R.reshape(nv, -1)
        R = gaussian_filter(np.pad(R[:, :-1], ((3, 3), (0, 0)), mode='edge'), (3, 5), mode=('nearest', 'wrap'))[3:-3]
        R = np.concatenate([R, R[:, :1]], 1).ravel()
        o = off(u, v) if callable(off) else np.interp(v, np.linspace(0, 1, np.size(off)), np.atleast_1d(off))
        return P[i] + d * (R + o)[:, None]
    m = sheet(fn, nu, nv, wrap=True, mat=mat, center=.5)
    c = P[np.round(m.a['uv'][:, 1] * (nv - 1)).astype(int)]
    if (m.normals() * (m.V - c)).sum() < 0:
        m.flip()
    if relief is not None:
        surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1]))
    return m


def sleeve_weights(fig, m, bend=.22):
    """Weights of a sleeve along the arm. bend = how far the bend of the elbow reaches, in lengths of the forearm"""
    A, E, Wr = fig.limb('L')
    P = m.V
    ax, L = unit(E - A), np.linalg.norm(E - A)
    a2, L2 = unit(Wr - E), np.linalg.norm(Wr - E)
    t = (P - A) @ ax / L
    t2 = (P - E) @ a2 / L2
    sh = 1 - ss(-.28, .16, t)                                                             # shoulder
    fo = ss(-bend, bend, t2) * ss(1.02 - bend, 1.0, t)
    return blend(len(P), armL=np.clip(1 - sh - fo, 0, 1), clavL=sh * .62, chest=sh * .38, foreL=fo)


# ------------------------------------------------------------------ legs

def trousers(fig, mat='trousers', yb=.445, yt=1.105, yc=.875, seed=11, h=.0054, amp=1.55, r=None, pleats=13, net=.0095, cuff=.0565, half=False):
    """Baggy trousers gathered below the knee: both legs and the seat in one closed surface, folds as planes with creases"""
    r = r or ([yb, yb + .007, yb + .017, .478, .498, .520, .545, .60, .66, .74, .80, .875, .97], [cuff, cuff + .003, cuff + .016, .098, .1185, .1285, .1300, .1255, .1210, .1165, .1135, .1085, .1050])
    out = []
    ny = int((yt - yb) * 1.12 / h)
    ys = np.concatenate([np.linspace(yb, yb + .06, int(.09 / h)), np.linspace(yb + .06, yc, int((yc - yb - .06) / h))[1:], np.linspace(yc, yt, int((yt - yc) / h))[1:]])
    nu = int(.74 / h)
    for sx, sd in ((-1, seed), (1, seed + 16))[:1 if half else 2]:
        rng = np.random.default_rng(sd)
        F = Relief(1.0, 1.0, .004, wrap=True)                                             # x = angle / turn, y = (y - yb) / (yt - yb)
        Y = lambda y: (y - yb) / (yt - yb)
        F.crumple(6, 6, net * amp, sd, jitter=.42, slant=.22 * sx * -1)
        # long folds: from the inner thigh down and outwards across the front, and round the back
        for a0, a1, y0, y1, hg in ((.06, .30, .86, .56, .010), (.16, .42, .90, .60, -.009), (.30, .52, .92, .55, .011), (.55, .66, .92, .58, -.008), (.66, .80, .90, .54, .010),
                                   (.92, .74, .86, .60, -.009), (.40, .30, .72, .50, .009), (.88, .96, .80, .53, .008)):
            a0, a1 = a0 + rng.normal(0, .02), a1 + rng.normal(0, .02)
            m = ((a0 + a1) / 2 + rng.normal(0, .02), Y((y0 + y1) / 2 + rng.normal(0, .015)))
            F.ridge([(a0, Y(y0)), m, (a1, Y(y1))], rng.uniform(.044, .066), hg * amp * rng.uniform(1.0, 1.40), ends=(.40, .35), side=rng.choice((-1, 1)) * rng.uniform(.25, .50))
        # breaks behind the knee
        for y0 in (.60, .565, .635):
            F.ridge([(.60, Y(y0 + .02)), (.75, Y(y0 - .012)), (.90, Y(y0 + .015))], .030, -.007 * amp, ends=(.4, .4))
        for k in range(9):                                                                # short folds that run up from the gathers
            a0 = (k + rng.uniform(-.25, .25)) / 9
            F.ridge([(a0, Y(.485)), (a0 + rng.normal(0, .03), Y(.53)), (a0 + rng.normal(0, .06), Y(rng.uniform(.57, .64)))], rng.uniform(.030, .042), rng.choice((-1, 1)) * .0056 * amp * rng.uniform(.8, 1.3), ends=(.1, .6), side=rng.uniform(-.5, .5))
        F.done(.0046)
        G = Relief(1.0, .16, .002, wrap=True)                                             # pleats let out of the cuff
        x = 0.0
        while x < 1 - .5 / pleats:
            wd = rng.uniform(.75, 1.3) / pleats
            G.ridge([(x, 0), (x + rng.normal(0, .010), .05), (x + rng.normal(0, .03), rng.uniform(.07, .15))], wd * .5, -.0125 * amp * rng.uniform(.7, 1.2), ends=(0, .75), side=rng.uniform(-.4, .4))
            x += wd
        G.done(.002)

        def fn(u, v, sx=sx, F=F, G=G):
            y = np.interp(v, np.linspace(0, 1, len(ys)), ys)
            a = u * TAU
            q = np.interp(y, r[0], r[1])
            cx = np.interp(y, [.44, .527, .62, .95], [.112, .127, .129, .114])
            cz = np.interp(y, [.44, .50, .56, .66, .95], [.014, .000, -.010, -.004, .004])
            q = q + F.at(u, (y - yb) / (yt - yb)) * ss(yb + .02, yb + .09, y) + G.at(u, y - yb) * ss(yb + .001, yb + .02, y)
            med = np.where(np.cos(a) > 0, np.minimum(1, (cx - .003) / q), 1)
            lo = np.stack([sx * (cx - q * np.cos(a) * med), y, cz - q * np.sin(a)], 1)
            b = np.pi * u
            Rx, Rz = np.interp(y, [.85, .97, 1.05, 1.105], [.213, .177, .155, .146]), np.interp(y, [.85, .97, 1.05, 1.105], [.147, .137, .118, .106])
            f = F.at(u, (y - yb) / (yt - yb)) * ss(yt, yt - .08, y)
            hi = np.stack([sx * (Rx + f) * np.sin(b), y, -(Rz + f) * np.cos(b) + .010], 1)
            k = ss(yc - .07, yc + .07, y)[:, None]
            return lo * (1 - k) + hi * k
        m = sheet(fn, nu + 1, len(ys), mat=mat, center=.5)
        if (m.normals() * (m.V - np.stack([np.full(len(m.V), sx * .11), m.V[:, 1], 0 * m.V[:, 1]], 1)))[:, [0, 2]].sum() < 0:
            m.flip()
        out.append(m)
    m = surf.join(out)
    y = m.V[:, 1]
    if half:                                                                            # only the left leg up to the middle seam
        k = nu + 1
        lab = np.arange(len(m.V))
        low = np.nonzero(ys < yc - .069)[0]
        lab[low * k + nu] = low * k
        m = clear(surf.weld(m, lab=lab), fig.whole, .009)
        m.V[:, 0] = np.minimum(m.V[:, 0], 0)
        return m
    # join the inseam of each leg and the middle seam of the seat
    n = len(ys)
    k = nu + 1
    lab = np.arange(len(m.V))
    for s in (0, 1):
        o = s * n * k
        low = np.nonzero(ys < yc - .069)[0]
        lab[o + low * k + nu] = o + low * k
    top = np.nonzero(ys > yc + .069)[0]
    lab[n * k + top * k] = top * k
    lab[n * k + top * k + nu] = top * k + nu
    return clear(surf.weld(m, lab=lab), fig.whole, .009)


def leg_weights(fig, m, pelvis=(.86, 1.02), knee=.10, ank=.06):
    """Thigh, shin, foot by height, sides by x, waist to the hips"""
    P = m.V
    n = len(P)
    y = P[:, 1]
    l = np.where(np.abs(P[:, 0]) < .03, .5 - P[:, 0] / .06, (P[:, 0] < 0) * 1.0)
    l = np.where(y > .80, l, (P[:, 0] < 0) * 1.0)
    hip = ss(pelvis[0], pelvis[1], y)
    ky, ay = fig.j['shinL'][1], fig.j['footL'][1]
    th = ss(ky - knee, ky + knee, y)
    sh = ss(ay - ank * .4, ay + ank, y)
    t = (1 - hip) * th
    return blend(n, hips=hip, thighL=t * l, thighR=t * (1 - l), shinL=(1 - th) * sh * l, shinR=(1 - th) * sh * (1 - l), footL=(1 - sh) * l, footR=(1 - sh) * (1 - l))


def shin(fig, y0=.09, y1=.47, off=.006, mat='legging', nu=72, nv=90, relief=None):
    """Tube around the left lower leg"""
    C = lambda y: np.stack([np.interp(y, [fig.j['footL'][1], fig.j['shinL'][1]], [fig.j['footL'][0], fig.j['shinL'][0]]), y, np.interp(y, [.09, .30, .527], [.030, .022, .004])], 1)
    ray = fig.mesh

    def fn(u, v):
        y = y0 + (y1 - y0) * v
        a = u * TAU
        c = C(y)
        d = np.stack([-np.cos(a), 0 * a, -np.sin(a)], 1)                               # 0 outside, .25 front, .5 inside, .75 back
        h, t, _ = ray.ray(c + d * .09, -d, .095)
        R = np.where(t >= 0, .09 - h, .04).reshape(nv, -1)
        R = gaussian_filter(np.pad(R[:, :-1], ((3, 3), (0, 0)), mode='edge'), (3, 4), mode=('nearest', 'wrap'))[3:-3]
        R = np.concatenate([R, R[:, :1]], 1).ravel()
        o = off(u, v) if callable(off) else off
        return c + d * (R + o)[:, None]
    m = sheet(fn, nu, nv, wrap=True, mat=mat, center=.4)
    if (m.normals() * (m.V - C(m.V[:, 1]))).sum() < 0:
        m.flip()
    if relief is not None:
        surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1]))
    return m


# ------------------------------------------------------------------ panels of the skirt

def coarse(m, us, vs):
    """Light version of an open sheet: only the columns and rows of its grid nearest to us and vs"""
    uv = np.round(m.a['uv'], 6)
    U, Vv = np.unique(uv[:, 0]), np.unique(uv[:, 1])
    i, j = [np.unique(np.abs(q[:, None] - np.asarray(w, float)[None]).argmin(0)) for q, w in ((U, us), (Vv, vs))]
    k = (j[:, None] * len(U) + i).ravel()
    M = np.empty((len(m.V), 2))
    M[m.F.ravel()] = m.m.reshape(-1, 2)
    r = Mesh(m.V[k], surf.gridfaces(len(i), len(j)), M[k], 0, m.mat[0], {q: w[k] for q, w in m.a.items()})
    return r.flip() if (r.normals() * m.normals()[k]).sum() < 0 else r


def ringlight(m, nu, vs, thick, lift=.0006, turn=0.0):
    """Light version of a closed ring (band): nu flat pieces, rows vs, outer face and rims only"""
    uv = np.round(m.a['uv'], 6)
    U, Vv = np.unique(uv[:, 0]), np.unique(uv[:, 1])
    G = np.empty((len(Vv), len(U), 3))
    G[np.searchsorted(Vv, uv[:, 1]), np.searchsorted(U, uv[:, 0])] = m.V + m.normals() * lift

    def fn(u, v):
        i = np.abs(U[None] - (u % 1.0)[:, None])
        return G[np.abs(Vv[None] - v[:, None]).argmin(1), np.minimum(i, 1 - i).argmin(1)]
    r = sheet(fn, 0, 0, wrap=True, u=np.linspace(0, 1, nu + 1), v=vs, mat=m.mat[0])
    c = m.V.mean(0)
    if ((r.normals() * (r.V - c)).sum() < 0) != ((m.normals() * (m.V - c)).sum() < 0):
        r.flip()
    n = len(r.F)
    q = surf.solid(r, thick)
    keep = np.r_[0:n, 2 * n:len(q.F)]
    return Mesh(q.V, q.F[keep], q.m[keep], q.chart[keep], q.mat[keep])


def panel(th, y0, length, w1, rx=.185, rz=.142, zc=.010, flare=14, fold=(), hemline=None, nu=40, nv=70, mat='robe', lining='lining', thick=.0035, sway=0.0, curve=.02, push=None, relief=None, lean=0.0, on=(), gap=.005, light=None):
    """Stiff lined panel that hangs from the waist. th = (from, to) in degrees around the body (0 = front, 90 = left side, 180 = back); w1 = width at the hem;
    flare = angle from the vertical (deg); fold = [(u, angle deg)] creases that run down; hemline(u) = share of the length; sway = sideways drift (m);
    on = detailed meshes it must lie on (seen from outside). light = (columns, number of rows) of the light version, returned as attribute .light"""
    a0, a1 = np.radians(th[0]), np.radians(th[1])
    fl = math.radians(flare)

    def fn(u, v):
        a = a0 + (a1 - a0) * u
        top = np.stack([-np.sin(a) * rx, np.full(len(a), y0), -np.cos(a) * rz + zc], 1)
        am = (a0 + a1) / 2
        n = unit(np.array([-math.sin(am) / rx, 0, -math.cos(am) / rz]))                 # outwards
        s = np.array([-math.cos(am) * rx, 0, math.sin(am) * rz])
        s = unit(s - n * (s @ n))
        L = length * (hemline(u) if hemline else 1.0)
        d = v * L
        mid = np.array([-math.sin(am) * rx, y0, -math.cos(am) * rz + zc])
        # the flat hem line, folded
        x = (u - .5) * w1
        z = np.zeros(len(u))
        for uf, ang in fold:
            z += np.where(u > uf, (u - uf) * w1 * math.tan(math.radians(ang)), 0)
        z -= z.mean() if len(fold) else 0
        k = ss(-.15, .75, v)[:, None]
        base = top * (1 - k) + (mid + s * x[:, None] + n * z[:, None]) * k
        base[:, 1] = y0
        P = base + np.array([0, -1.0, 0]) * (d * math.cos(fl))[:, None] + n * (d * math.sin(fl) + curve * np.sin(np.pi * np.clip(v, 0, 1)))[:, None] + s * (sway * v ** 1.3)[:, None]
        if lean:
            P = P + n * (lean * v * (u - .5))[:, None]
        return P
    m = sheet(fn, nu, nv, mat=mat, center=.5)
    am = (a0 + a1) / 2
    if (m.normals() * np.array([-math.sin(am), 0, -math.cos(am)])).sum() < 0:
        m.flip()
    if relief is not None:
        surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1]))
    if push is not None:                                                                # stiff cloth: the whole piece gives way in one smooth sweep, it does not copy every fold below it
        n0 = np.array([-math.sin(am), 0, -math.cos(am)])
        uv = m.a['uv']
        ui, vi = np.unique(uv[:, 0].round(6), return_inverse=True)[1], np.unique(uv[:, 1].round(6), return_inverse=True)[1]
        for g, d0 in push:
            t = np.zeros(len(m.V))
            for _ in range(14):
                d, _n = g.at(m.V + n0 * t[:, None])
                t += np.clip(d0 - d, 0, .02)
            G = np.zeros((vi.max() + 1, ui.max() + 1))
            np.maximum.at(G, (vi, ui), t)
            K = G.copy()
            for _ in range(10):
                K = np.maximum(G, gaussian_filter(K, (G.shape[0] * .10, G.shape[1] * .22), mode='nearest'))
            K = gaussian_filter(K, (G.shape[0] * .05, G.shape[1] * .10), mode='nearest') * ss(0, .06, np.linspace(0, 1, G.shape[0]))[:, None]
            m.V = m.V + n0 * K[vi, ui][:, None]
    if len(on):
        over(m, on, gap + thick)
    surf.hem(m)
    r = surf.solid(m, thick, lining)
    if light:
        L = coarse(m, light[0], np.linspace(0, 1, light[1] + 1))
        if len(on):
            settle(L, [getattr(q, 'light', q) for q in on], thick + .0028)
        r.light = surf.solid(L, thick, lining)
    return r


def settle(m, others, gap, reach=.25, n=6, it=16):
    """Move the few vertices of a light sheet outwards until its flat triangles lie at least gap above those of the light pieces below it"""
    o = surf.join([Mesh(q.V, q.F) for q in others])
    w = native.Mesh(o.V, o.F)
    b = np.array([(i, j, n - i - j) for i in range(n + 1) for j in range(n + 1 - i)], float) / n
    N = unit((m.V - (0, 0, .012)) * (1, 0, 1))
    for _ in range(it):
        P = np.einsum('kc,fcx->fkx', b, m.V[m.F])
        d = unit((P - (0, 0, .012)) * (1, 0, 1))
        h, t, _k = w.ray((P + d * reach).reshape(-1, 3), -d.reshape(-1, 3), reach + .05)
        v = np.clip(np.where(t >= 0, reach - h, -1) + gap, 0, .03).reshape(len(m.F), len(b))
        if v.max() < 1e-4:
            break
        q = v[:, :, None] * b[None] / (b ** 2).sum(1)[None, :, None]                    # every corner pays for what it carries
        r = np.zeros(len(m.V))
        np.maximum.at(r, m.F.ravel(), q.max(1).ravel())
        m.V = m.V + N * np.minimum(r * .8, .02)[:, None]
    return m


def over(m, others, gap=.006, reach=.25, rows=True):
    """Lift a sheet off the pieces that lie under it: horizontal rays from outside towards the axis of the body"""
    o = surf.join([Mesh(q.V, q.F) for q in others])
    w = native.Mesh(o.V, o.F)
    n = unit((m.V - (0, 0, .012)) * (1, 0, 1))
    h, t, _ = w.ray(m.V + n * reach, -n, reach + .05)
    need = np.clip(np.where(t >= 0, reach - h, -1) + gap, 0, .12)
    if not rows:
        m.V = m.V + n * need[:, None]
        return m
    v = m.a['uv'][:, 1]                                                                 # every row moves as a whole, so folds stay straight
    q, i = np.unique(np.round(v, 5), return_inverse=True)
    r = np.zeros(len(q))
    np.maximum.at(r, i, need)
    r *= ss(0, .05, q)
    k = r.copy()
    for _ in range(12):
        k = np.maximum(r, gaussian_filter(k, len(q) * .05, mode='nearest'))
    mean = unit(n.mean(0) * (1, 0, 1))
    m.V = m.V + (n * .4 + mean * .6) * (k[i] * 1.06)[:, None]
    return m


def plain(m):
    """Triangle with the largest flat share among the well shaped ones: a patch of quiet cloth for linings"""
    e = np.linalg.norm(m.m - np.roll(m.m, 1, 1), axis=2)
    d1, d2 = m.m[:, 1] - m.m[:, 0], m.m[:, 2] - m.m[:, 0]
    a = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2
    return int(np.argmax(a * (a / np.maximum((e ** 2).sum(1), 1e-12) > .09)))


def padding(mask, under, rim, c=1.70):
    """Lining between the back edge of a mask and the head: without it one looks from behind through the shell. mask, under = light meshes, rim = points on the
    edge, one side from below to the middle on top (x >= 0), put a little inside. Returns the light mesh, seen from behind"""
    P = np.asarray(rim, float)
    P = np.concatenate([P, (P * (-1, 1, 1))[P[:, 0] > 1e-6][::-1]])
    o = P * (0, 0, 1) + (0, c, 0)
    d = unit(P - o)
    out = native.Mesh(under.V, under.F).ray(o + d * .25, -d, .25)[0]
    out = np.where(out >= 0, .25 - out, .06)
    t = native.Mesh(mask.V, mask.F).ray(o + d * out[:, None], d, .2)[0]
    A = np.where((t >= 0)[:, None], o + d * (out + t + .0015)[:, None], P)
    B = o + d * (out - .005)[:, None] - (0, 0, .004)
    n, i = len(P), np.arange(len(P) - 1)
    m = Mesh(np.concatenate([A, B]), np.concatenate([np.stack([i, i + 1, i + n], 1), np.stack([i + 1, i + n + 1, i + n], 1)]), mat='lining')
    if m.normals()[:, 2].mean() < 0:
        m.flip()
    m.W = np.concatenate([np.repeat(mask.W[:1], n, 0), under.W[cKDTree(under.V).query(B)[1]]])
    return m


def layers(parts, order, poses=(), reach=.022, top=1.0, rounds=16, most=.018):
    """The light meshes are coarse: an inner layer can come through the one that lies over it although the detailed ones are in order. Its corners are moved in there.
    order = [(inner, (outer, ...), gap at rest, in the poses as well?), ...] from outside to inside; only below the height `top` (above it the sash covers all).
    poses = joint matrices (joints, 3, 4), gap there 3 mm; most = the farthest that a corner may go"""
    P = {p.name: p.low for p in parts}
    b = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)]) / 6

    def outside(V, F):
        """Faces that look away from the axis of the body at rest"""
        n = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]))
        return F[(n * unit(V[F].mean(1) * (1, 0, 1))).sum(1) > .2]

    def posed(M, m, V):
        """Corners in the pose and the turn of each"""
        if M is None:
            return V, np.repeat(np.eye(3)[None], len(V), 0)
        A = np.einsum('nj,jab->nab', np.asarray(m.W, float), M)
        return np.einsum('nab,nb->na', A[:, :, :3], V) + A[:, :, 3], A[:, :, :3]
    for inner, outer, gap, moving in order:
        rest = [None] + (list(poses) if moving else [])
        m = P[inner]
        V = np.asarray(m.V, float).copy()
        V0 = V.copy()
        on = []
        for M in rest:
            U, G, k = [], [], 0
            for o in outer:
                v = np.asarray(P[o].V, float)
                U.append(posed(M, P[o], v)[0])
                G.append(outside(v, P[o].F) + k)
                k += len(v)
            on.append(native.Mesh(np.concatenate(U), np.concatenate(G)))
        F = outside(V, m.F)
        u = np.unique(F)
        r, j = cKDTree(V[u]).query(V)                                                    # the lining goes along with its outer face
        for _ in range(rounds):
            way, push = np.zeros_like(V), np.zeros(len(V))
            for i, M in enumerate(rest):
                X, A = posed(M, m, V)
                room, deep = (gap, reach) if M is None else (.003, .030)
                n, N = unit(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])), np.zeros_like(X)
                for c in range(3):
                    np.add.at(N, F[:, c], n)
                N = unit(N)
                Q, d = np.einsum('kc,fcx->fkx', b, X[F]), unit(np.einsum('kc,fcx->fkx', b, N[F]))
                t = on[i].ray((Q - d * deep).reshape(-1, 3), d.reshape(-1, 3), deep + room)[0].reshape(Q.shape[:2])
                t = np.where((t >= 0) & (V[F].mean(1)[:, None, 1] < top), deep + room - t, 0)
                s = np.zeros(len(V))
                for c in range(3):
                    np.maximum.at(s, F[:, c], (t * (b[:, c] > .16)).max(1))
                k = s > push
                way[k], push[k] = -unit(np.einsum('nba,nb->na', A[k], N[k])) * s[k, None], s[k]
            if push.max() < .0005:
                break
            V += np.where(r < .012, .6, 0)[:, None] * way[u][j]
            d = V - V0
            V = V0 + d * np.minimum(1, most / np.maximum(np.linalg.norm(d, axis=1), 1e-9))[:, None]
        m.V = V


def skirt_weights(m, y0=.985, top=1.02, leg=.30, front=(34, 82), back=(104, 150), fig=None, lies=(88, 128)):
    """Panel joints by angle around the body and by height; the legs carry a share (leg) of what lies on them.
    front, back = angles (0 front .. 180 back) between which the cloth changes over to the joint at the side. With fig the cloth takes the weights of the trousers
    below it where the sk joints do not lead it (in front of the angles lies); so it folds with them at the hip"""
    P = m.V
    n = len(P)
    a = np.degrees(np.arctan2(np.abs(P[:, 0]), -(P[:, 2] - .01)))
    y = P[:, 1]
    dn = ss(top, y0 - .14, y)                                                           # how far it has left the belt
    k2 = ss(.66, .40, y)
    f = {'F': ss(front[1], front[0], a), 'B': ss(back[0], back[1], a)}
    s = 1 - f['F'] - f['B']
    f['L'], f['R'] = s * (P[:, 0] < 0), s * (P[:, 0] >= 0)
    hang = {}
    for k, v in f.items():
        hang['sk' + k], hang['sk' + k + '2'] = v * (1 - k2), v * k2
    hang = blend(n, **hang)
    if fig is not None:
        on = ss(lies[1], lies[0], a)
        T = leg_weights(fig, m) * on[:, None] + blend(n, hips=1.0) * (1 - on)[:, None]
        mid = np.exp(-(P[:, 0] / .035) ** 2) * .8                                       # nothing in the middle, between the legs
        s = dn * (1 - leg * (1 - k2 * .75) * on * (1 - mid))
        return (T * (1 - s)[:, None] + hang * s[:, None]).astype(np.float32)
    w = {'hips': 1 - dn}
    for k, v in f.items():
        v = v * dn
        th = leg * ss(.05, .5, dn) * (1 - k2 * .75)
        if k in 'LR':
            th = th * ss(120, 80, a)
            w['thigh' + k] = w.get('thigh' + k, 0) + v * th
            v = v * (1 - th)
        elif k == 'F':
            q = v * th
            l = ss(.055, -.055, P[:, 0])
            q = q * (1 - .8 * np.exp(-(P[:, 0] / .035) ** 2))
            w['thighL'] = w.get('thighL', 0) + q * l
            w['thighR'] = w.get('thighR', 0) + q * (1 - l)
            v = v - q
        w['sk' + k] = v * (1 - k2)
        w['sk' + k + '2'] = v * k2
    return blend(n, **w)


# ------------------------------------------------------------------ hands

def hand_part(fig, cut=.10):
    """The left hand with a piece of the forearm from the body mesh: detailed (subdivided) and light triangles, attributes: finger (0 thumb .. 4), along the finger, dorsal"""
    A, E, Wr = fig.limb('L')
    a = unit(Wr - E)
    w = fig.W[:, ix['handL']] + fig.W[:, ix['foreL']]
    t = (fig.V - Wr) @ a
    k = (w > .5) & (t > -cut) & (fig.V[:, 0] < -.35)
    f = k[fig.F].all(1)
    u, F = np.unique(fig.F[f], return_inverse=True)
    return u, F.reshape(-1, 3)


# ------------------------------------------------------------------ boots

def boot(fig, rings=None, nu=88, step=.0035, mat='boot', grow=0.0, relief=None):
    """Left boot: rings along a spine that bends from the shaft into the foot. Each ring = front/top point, back/bottom point (forward, height), half width."""
    R = np.array(rings or [
        (.050, .300, -.056, .306, .053), (.047, .250, -.054, .255, .050), (.045, .200, -.051, .200, .0455), (.048, .150, -.052, .140, .0415),
        (.060, .122, -.060, .085, .0395), (.078, .108, -.064, .040, .0395), (.098, .097, -.050, .016, .0410), (.120, .084, .005, .013, .0440),
        (.142, .071, .070, .013, .0475), (.164, .060, .118, .013, .0480), (.185, .050, .156, .014, .0440), (.201, .040, .186, .016, .0340), (.2085, .030, .204, .020, .0170), (.2095, .025, .2090, .023, .0015)])
    C = spline(R[:, :4] * 1.0, step=step)
    k = np.linspace(0, len(R) - 1, len(C))
    wd = np.interp(np.linspace(0, 1, len(C)), np.linspace(0, 1, len(R)), R[:, 4])
    # match the widths to the resampled ring positions
    s0 = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R[:, :4], axis=0), axis=1))])
    s1 = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    wd = np.interp(s1 / s1[-1], s0 / s0[-1], R[:, 4])
    O, f, sd = foot_frame(fig)

    def fn(u, v):
        i = np.round(v * (len(C) - 1)).astype(int)
        a = u * TAU                                                                     # 0 back/bottom, .25 outside, .5 front/top, .75 inside
        c, s = np.cos(a), np.sin(a)
        A, B = C[i, :2], C[i, 2:]
        M, H = (A + B) / 2, (B - A) / 2
        p = 2.35
        e = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p)
        q = M + H * (c * e)[:, None]
        x = wd[i] * s * e
        x = x * (1 + .10 * ss(.3, .7, v) * np.sin(np.clip(v, 0, 1) * np.pi))
        return O + f * q[:, :1] + np.array([0, 1.0, 0]) * q[:, 1:2] + sd * (x - .006 * ss(.55, .85, v) * np.sin(np.pi * ss(.5, 1, v)))[:, None]
    m = sheet(fn, nu, len(C), wrap=True, mat=mat, center=.5)
    ctr = O + f * ((C[:, 0] + C[:, 2]) / 2)[:, None] + np.array([0, 1.0, 0]) * ((C[:, 1] + C[:, 3]) / 2)[:, None]
    if (m.normals() * (m.V - ctr[np.round(m.a['uv'][:, 1] * (len(C) - 1)).astype(int)])).sum() < 0:
        m.flip()
    N = m.normals()
    if grow:
        m.V += N * grow
    if relief is not None:
        surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1], m.V))
    return m


def foot_frame(fig):
    """(origin on the ground below the ankle, forward direction, outward direction) of the left foot"""
    a, t = fig.j['footL'], fig.j['toeL']
    f = unit((t - a) * (1, 0, 1))
    f = unit(f + (.0, 0, -.0))
    return a * (1, 0, 1), f, np.array([-abs(f[2]), 0, f[0] * (1 if f[2] > 0 else -1)]) * 1.0


OUTLINE = [(-.070, 0), (-.064, .026), (-.040, .038), (0, .039), (.045, .040), (.090, .049), (.130, .053), (.165, .046), (.192, .030), (.206, .010),
           (.206, -.010), (.196, -.028), (.172, -.043), (.135, -.047), (.090, -.043), (.045, -.035), (0, -.035), (-.040, -.035), (-.064, -.024)]


def sole(fig, n=150, prof=None, mat='sole', notch=True, outline=OUTLINE, light=False):
    """Sole with a raised rim, tread blocks and a heel. light = the simple shape for the game"""
    if light:
        n, notch, prof = 22, False, np.array([(-.012, 0), (.0035, .006), (.0042, .030), (-.012, .0395)])
    O, f, sd = foot_frame(fig)
    C = spline(np.array(outline) * (1.075, 1.13), n, closed=True)
    T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0))
    Nn = np.stack([T[:, 1], -T[:, 0]], 1)
    if (Nn * (C - C.mean(0))).sum() < 0:
        Nn = -Nn
    prof = [(-.034, 0), (-.006, 0), (-.001, .004), (.003, .013), (.0045, .024), (.0030, .034), (-.0025, .040), (-.013, .041)] if prof is None else prof
    pr = prof if light else spline(np.array(prof), 26)
    rows = []
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([C, C[:1]]), axis=0), axis=1))])
    for o, y in pr:
        d = np.full(n, o)
        yy = np.full(n, y)
        if notch:
            wv = np.sin(s[:-1] / .0265 * TAU)
            k = ss(.021, .013, y) * ss(.25, .75, wv)                                   # tread blocks
            d = d - .008 * k
            arch = np.exp(-(np.abs(C[:, 0] - .022) / .030) ** 4) * ss(.028, .004, y)  # gap in front of the heel
            yy = yy + arch * .016 * (y < .016)
            d = d - arch * .008
        toe = ss(.105, .200, C[:, 0])                                                 # the sole climbs over the toes and a little up the heel
        yy = yy + ss(.165, .222, C[:, 0]) * .009 * ss(.030, .0, y) + toe * .015 * ss(.014, .041, y) + ss(-.02, -.074, C[:, 0]) * .013 * ss(.014, .041, y)
        d = d - toe * .010 * ss(.030, .041, y)
        q = C + Nn * d[:, None]
        rows.append(O + f * q[:, :1] + sd * q[:, 1:2] + np.array([0, 1.0, 0]) * yy[:, None])
    G = np.array(rows)
    G = np.concatenate([G, G[:, :1]], 1)
    u, v = np.linspace(0, 1, n + 1), np.linspace(0, 1, len(pr))
    m = sheet(lambda uu, vv: G.reshape(-1, 3), 0, 0, u=u, v=v, mat=mat, center=.5)
    m = surf.weld(m, lab=(np.arange(len(pr))[:, None] * (n + 1) + np.arange(n + 1) % n).ravel())
    c = O + f * .07 + np.array([0, .02, 0])
    if (m.normals() * (m.V - c)).sum() < 0:
        m.flip()
    # floor
    l = np.arange(n)
    q = Mesh(np.concatenate([G[0, :-1], (O + f * .07)[None]]), np.stack([np.roll(l, -1), l, np.full(n, n)], 1), None, 0, mat)
    b = (q.V - O) @ np.stack([f, sd], 1)
    q.m = b[q.F]
    if q.normals()[-1][1] > 0:
        q.flip()
    return surf.weld(surf.join([m, q]), 1e-5)


def buckle(P, T, N, w=.030, h=.026, r=.0028, mat='gold', seg=5, pin=True):
    """Rectangular frame lying on a surface: P centre, T along the strap, N outwards"""
    T, N = unit(T), unit(N)
    B = np.cross(N, T)
    c = [(-w / 2, -h * .38), (-w * .38, -h / 2), (w * .38, -h / 2), (w / 2, -h * .38), (w / 2, h * .38), (w * .38, h / 2), (-w * .38, h / 2), (-w / 2, h * .38)]
    q = np.array([P + T * a + B * b + N * r * 1.2 for a, b in c])
    m = [surf.tube(q, r, seg, mat, up=N, closed=True)]
    if pin:
        m.append(surf.tube(np.array([P - T * w * .5 + N * r * 1.4, P + N * r * 2.4, P + T * w * .56 + N * r * 1.4]), r * .8, 4, mat, up=B))
    return surf.join(m)


# ------------------------------------------------------------------ cords and tassels

def lathe(prof, axis_p, axis_d, seg=16, mat='gold', up=(1, 0, 0), chart=0):
    """Turned piece: prof = [(radius, position along the axis)]"""
    d = unit(axis_d)
    a0 = unit(np.cross(d, up if abs(d @ np.asarray(up, float)) < .9 else (0, 0, 1)))
    b0 = np.cross(d, a0)
    pr = np.array(prof, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])

    def fn(u, v):
        i = np.round(v * (len(pr) - 1)).astype(int)
        a = u * TAU
        return np.asarray(axis_p) + d * pr[i, 1:2] + (a0 * np.cos(a)[:, None] + b0 * np.sin(a)[:, None]) * pr[i, :1]
    m = sheet(fn, seg, len(pr), wrap=True, mat=mat)
    c = np.asarray(axis_p) + d * (((m.V - axis_p) @ d)[:, None])
    if (m.normals() * (m.V - c)).sum() < 0:
        m.flip()
    m.chart[:] = chart
    return m


def tassel(P, L=.105, r=.021, seg=28, d=(0, -1, 0), mats=('cord', 'gold', 'fringe'), head=.017):
    """Knob, gold ring, fringe; hangs from P"""
    k = head
    t = np.linspace(0, 1, 12)
    a = lathe([(.002, 0), (k * .62, .002), (k * .95, .010), (k * .95, .020), (k * .55, .029)], P, d, seg, mats[0])
    b = lathe([(k * .5, .026), (k * .80, .028), (k * .84, .032), (k * .80, .036), (k * .5, .038)], P, d, seg, mats[1])
    c = lathe([(k * .55 + (r - k * .55) * (1 - (1 - q) ** 2.2), .036 + (L - .036) * q) for q in t] + [(r * .72, L - .003), (.002, L - .008)], P, d, seg, mats[2])
    return surf.join([a, b, c])
