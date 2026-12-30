"""Ibis: folded paper mask, red scarf, lacquer feathers, charcoal robe with gold embroidery, ivory and red coat tails."""
import math
import numpy as np
from . import surf, tailor, wear, wide
from .hang import follow
from .surf import Mesh, Relief, TAU, sheet, spline, ss, tube, unit
from .wear import ix, one, blend


# ------------------------------------------------------------------ mask

def facets(P, F, mirror=True, mat='paper', flat=None):
    """Low facets from named points; F = strings of point names. Mirrored to the other side: a name on the middle line (x = 0) is shared."""
    names = list(P)
    V = [np.array(P[n], float) for n in names]
    I = {n: i for i, n in enumerate(names)}
    if mirror:
        for n in names:
            if abs(P[n][0]) > 1e-9:
                I[n + "'"] = len(V)
                V.append(np.array(P[n], float) * (-1, 1, 1))
            else:
                I[n + "'"] = I[n]
    T, K = [], []
    for f in F:
        mt = mat
        if isinstance(f, tuple):
            f, mt = f
        q = f.split()
        for i in range(1, len(q) - 1):
            t = (q[0], q[i], q[i + 1])
            T.append([I[n] for n in t])
            K.append(mt)
            if mirror:
                r = [I[n + "'"] for n in t][::-1]
                if sorted(r) != sorted(T[-1]):
                    T.append(r)
                    K.append(mt)
    return np.array(V), np.array(T), np.array(K, object)


def orient(V, T, center):
    """Turn every triangle away from the point (or curve of points) center"""
    c = V[T].mean(1)
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    s = (n * (c - np.asarray(center))).sum(1) < 0
    T[s] = T[s][:, ::-1]
    return T


def closed(V, T):
    """Same winding all over a closed piece, faces outwards"""
    T = T.copy()
    E = {}
    for i, t in enumerate(T):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            E.setdefault(tuple(sorted((t[a], t[b]))), []).append(i)
    seen, todo = {0}, [0]
    while todo:
        i = todo.pop()
        e = {(T[i][a], T[i][b]) for a, b in ((0, 1), (1, 2), (2, 0))}
        for a, b in e:
            for j in E[tuple(sorted((a, b)))]:
                if j not in seen:
                    if (a, b) in {(T[j][p], T[j][q]) for p, q in ((0, 1), (1, 2), (2, 0))}:
                        T[j] = T[j][::-1]
                    seen.add(j)
                    todo.append(j)
    vol = (V[T[:, 0]] * np.cross(V[T[:, 1]] - V.mean(0), V[T[:, 2]] - V.mean(0))).sum() - (V.mean(0) * np.cross(V[T[:, 1]] - V.mean(0), V[T[:, 2]] - V.mean(0))).sum()
    return T if vol > 0 else T[:, ::-1]


def flatten(V, F, mat, scale=1.0):
    """Unfold hard facets with xatlas: flat coordinates in metres"""
    import xatlas
    at = xatlas.Atlas()
    at.add_mesh(V.astype(np.float32), F.astype(np.uint32))
    c, p = xatlas.ChartOptions(), xatlas.PackOptions()
    c.max_iterations = 4
    c.normal_deviation_weight = .8
    c.max_cost = 4.0
    p.resolution, p.padding = 2048, 4
    at.generate(c, p)
    vm, ix_, uv = at.get_mesh(0)
    uv = uv * [at.width, at.height]
    q = uv[ix_]
    A3 = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum()
    d1, d2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
    A2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
    q = q * math.sqrt(A3 / A2)
    # charts = connected pieces of the flat mesh
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(vm)
    e = np.concatenate([ix_[:, [0, 1]], ix_[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    return Mesh(V, F, q, lab[ix_[:, 0]], mat)


MASK = dict(  # right half of the folded mask; proportions measured in the line-up painting
    # middle line: fold above the beak, forehead, crown
    A=(0, 1.698, -.193), B=(0, 1.762, -.166), T0=(0, 1.799, -.138), D=(0, 1.832, -.038), D2=(0, 1.806, .054),
    # forehead, crown, brow
    T1=(.027, 1.815, -.106), K1=(.060, 1.775, -.146), br1=(.053, 1.701, -.168), br2=(.099, 1.746, -.094), TP=(.105, 1.772, -.048),
    # eye and cheek band
    s0=(.046, 1.664, -.174), e3=(.088, 1.686, -.120), c1=(.105, 1.699, -.082), c2=(.101, 1.664, -.089), l0=(.044, 1.622, -.158), l2=(.077, 1.636, -.118),
    # jaw plate
    J1=(.102, 1.703, .010), J2=(.091, 1.643, .000), Jb=(.079, 1.608, -.034), J3=(.052, 1.540, -.100),
    # beak
    b1=(0, 1.563, -.2935), s1=(.0225, 1.5425, -.271), l1=(.0190, 1.529, -.254), t=(0, 1.414, -.374), u0=(0, 1.630, -.146), u1=(0, 1.534, -.250),
    # root of the ear and of the crest
    a1=(.058, 1.800, -.092), a2=(.106, 1.757, -.028), a3=(.089, 1.822, .054), a4=(.028, 1.838, .008))
EAR = dict(a1=(.056, 1.792, -.095), a2=(.106, 1.752, -.029), a3=(.090, 1.816, .057), a4=(.027, 1.832, .010), a5=(.104, 2.004, -.112), a6=(.046, 1.880, -.050))
CREST = dict(w1=(.104, 1.753, -.026), wf=(.101, 1.790, .024), w2=(.092, 1.822, .054), w3=(.120, 1.672, .046), w4=(.153, 1.899, .132), n1=(.118, 1.876, .112), n2=(.148, 1.946, .183), wt=(.139, 1.914, .160),
             w7=(.186, 1.927, .300), wi=(.082, 1.782, .070))


def mask():
    """Right half of the mask (x >= 0): (V, T, materials). Fox and ibis in one sheet: faceted forehead, narrow slanting eye, cheek band, jaw plate, long bent beak, tall ear, crest like the neck of a crane"""
    P = dict(MASK)
    inn = lambda n, d: np.array(P[n]) + np.array(d)
    # the eye lies in a pocket
    P.update(i0=inn('s0', (.004, .004, .013)), i1=inn('br1', (-.002, -.006, .015)), i2=inn('br2', (-.012, -.006, .006)), i3=inn('e3', (-.011, .002, .009)))
    F = ['A B K1', 'B T0 K1', 'A K1 br1', 'A br1 s0', 'T0 T1 K1', 'T1 a1 K1', 'K1 a1 TP', 'K1 TP br2', 'K1 br2 br1', 'T0 D T1', 'T1 D a4', 'T1 a4 a1', 'D D2 a4', 'D2 a3 a4', 'a2 a3 J1', 'TP a2 J1', 'a1 a2 TP',
         ('i0 i1 i2 i3', 'eye'), ('s0 br1 i1 i0', 'paperin'), ('br1 br2 i2 i1', 'paperin'), ('br2 e3 i3 i2', 'paperin'), ('e3 s0 i0 i3', 'paperin'),
         'e3 br2 TP', 'e3 TP c1', 'e3 c1 c2', 's0 e3 c2', 's0 c2 l2', 's0 l2 l0', 'TP J1 J2', 'TP J2 Jb', 'TP Jb c1', 'c1 Jb c2', 'c2 Jb J3', 'c2 J3 l2',
         'A s0 s1 b1', 'b1 s1 t', 's0 l0 l1 s1', 's1 l1 t', 'l0 u0 u1 l1', 'l1 u1 t']
    V, T, K = facets(P, F, False)
    names = list(P)
    I = {n: i for i, n in enumerate(names)}
    g = V[T].mean(1)
    c = np.stack([0 * g[:, 0], np.clip(g[:, 1], 1.62, 1.76), np.full(len(T), -.05)], 1)
    q = np.isin(T, [I[n] for n in ('b1', 's1', 'l1', 't', 'u1')]).any(1)                     # beak: away from its axis
    ax = spline(np.array([(0, 1.658, -.150), (0, 1.546, -.274), (0, 1.414, -.374)]), 60)
    c[q] = ax[np.linalg.norm(g[q][:, None] * (0, 1, 1) - ax[None], axis=2).argmin(1)]
    T = orient(V, T, c)
    w = np.array([K[i] == 'paperin' for i in range(len(K))])                              # walls of the eye pocket look at its middle
    m = V[[I[n] for n in ('s0', 'br1', 'br2', 'e3', 'i0', 'i1', 'i2', 'i3')]].mean(0)
    T[w] = orient(V, T[w].copy(), m)[:, ::-1]
    # the ear: a folded spike
    V2, T2, K2 = facets(EAR, ['a1 a2 a5', 'a2 a3 a5', 'a3 a4 a5', 'a4 a6 a5', 'a4 a1 a6', 'a1 a5 a6'], False)
    # the crest: outer side with folds, inner side almost flat, thin bent tip
    V3, T3, K3 = facets(CREST, ['w1 wf w3', 'wf w2 w3', 'w2 w4 w3', 'w2 n1 w4', 'n1 n2 w4', 'n2 w7 w4', 'w4 w7 wt', 'wt w7 n2',
                                'wi wf w1', 'wi w2 wf', 'wi n1 w2', 'wi n2 n1', 'wi wt n2', 'wi w4 wt', 'wi w3 w4', 'wi w1 w3'], False)
    T3 = closed(V3, T3)
    ec = np.array([.070, 1.85, -.02])
    T2 = orient(V2, T2, ec)
    # inside of the shell where one can look into it
    m = Mesh(V, T, None, 0, K)
    n = m.normals()
    low = np.isin(T, [I[n_] for n_ in ('l2', 'J3', 'Jb', 'J2', 'J1', 'c1', 'c2')])
    q = (low.any(1) & ~np.isin(T, [I[n_] for n_ in ('i0', 'i1', 'i2', 'i3', 'l1')]).any(1)) | np.isin(T, [I['D2']]).any(1)
    q &= K != 'eye'
    Vi = V - n * .0045
    Vi[np.abs(V[:, 0]) < 1e-9, 0] = 0
    Ti = T[q][:, ::-1] + len(V)
    Ki = np.full(q.sum(), 'paperin', object)
    e = tailor.border(T)
    e = e[~((np.abs(V[e[:, 0], 0]) < 1e-9) & (np.abs(V[e[:, 1], 0]) < 1e-9))]
    used = np.unique(T[q])
    e = e[np.isin(e, used).all(1)]
    R = np.concatenate([np.stack([e[:, 1], e[:, 0], e[:, 0] + len(V)], 1), np.stack([e[:, 1], e[:, 0] + len(V), e[:, 1] + len(V)], 1)])
    V, T, K = np.concatenate([V, Vi]), np.concatenate([T, Ti, R]), np.concatenate([K, Ki, np.full(len(R), 'paper', object)])
    V, T, K = np.concatenate([V, V2, V3]), np.concatenate([T, T2 + len(V), T3 + len(V) + len(V2)]), np.concatenate([K, K2, K3])
    u, i = np.unique(T, return_inverse=True)
    return V[u], i.reshape(-1, 3), K


# ------------------------------------------------------------------ shoulder feathers

BLADE = [(0, .20), (.34, .80), (.66, 1.0), (.85, .60), (1.0, 0)]                      # outline of a plate: share of the length, share of half the width


def feather(L, W, bend=.10, mat='lacquer', ridge=.010, chart=0, under=True):
    """Lacquer plate folded along the middle: light triangles; x = across, y = along the plate, z = up. Returns a Mesh with flat coordinates (upper and lower chart)."""
    o = BLADE
    V = []
    for t, w in o:
        z = -bend * L * t * t
        V.append((0, t * L, z + ridge * (1 - t) ** .5 * (.45 + .55 * min(1, w * 1.2))))
    for sg in (-1, 1):
        for t, w in o[:-1]:
            z = -bend * L * t * t
            V.append((sg * w * W / 2, t * L, z - ridge * .35 * w))
    V = np.array(V)
    n = len(o)
    F = []
    for s0, fl in ((n, 0), (2 * n - 1, 1)):
        for i in range(n - 1):
            a, b = i, i + 1
            c = s0 + i
            d = s0 + i + 1 if i < n - 2 else None
            t = [(a, b, c)] if d is None else [(a, d, c), (a, b, d)]
            F += [q if fl else q[::-1] for q in t]
    F = np.array(F)
    N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    F[N[:, 2] < 0] = F[N[:, 2] < 0][:, ::-1]
    # underside: a flat fan between the edges
    r = [n + i for i in range(n - 1)] + [n - 1] + [2 * n - 1 + i for i in range(n - 1)][::-1]
    B = np.zeros((0, 3), int)
    if under:
        B = np.array([(r[0], r[8], r[7]), (r[0], r[7], r[1]), (r[1], r[7], r[6]), (r[1], r[6], r[2]), (r[2], r[6], r[5]), (r[2], r[5], r[3]), (r[3], r[5], r[4])])
        nb = np.cross(V[B[:, 1]] - V[B[:, 0]], V[B[:, 2]] - V[B[:, 0]])
        B[nb[:, 2] > 0] = B[nb[:, 2] > 0][:, ::-1]
    M = V[:, :2]
    FF = np.concatenate([F, B])
    MF = np.concatenate([M[F], M[B] * .45])                                               # the underside needs little of the picture
    out = np.array([(w * W / 2, t * L) for t, w in o] + [(-w * W / 2, t * L) for t, w in o[::-1]])
    m = Mesh(V, FF, MF, np.repeat([0, 1], [len(F), len(B)]) + chart, mat)
    m.a['fl'] = V[:, 1] / L
    return m, out


def place(m, P, y, z):
    """Local axes: y = along, z = up (made perpendicular)"""
    y = unit(y)
    z = unit(np.asarray(z, float) - y * (np.asarray(z, float) @ y))
    x = np.cross(y, z)
    r = m.copy()
    r.V = np.asarray(P) + m.V[:, :1] * x + m.V[:, 1:2] * y + m.V[:, 2:3] * z
    return r


# The plates fan out from a small rosette in front of the shoulder; directions measured in the line-up painting and turned back into the bind pose.
# azimuth (0 = outwards, 90 = forwards), droop, start on the ray from the rosette, length, width, lift over the rosette, twist (+ = face to the front), share of the upper arm, picture
FEATHERS = [
    (12, 24, 0.146, 0.302, 0.101, 0.000, 26, 0.80, 'A'), (20, 39, 0.103, 0.244, 0.103, 0.006, 34, 0.75, 'B'), (-22, 33, 0.155, 0.281, 0.090, -0.012, -16, 0.80, 'A'), (-17, 0, 0.090, 0.290, 0.090, 0.008, 18, 0.65, 'A'), (-30, 13, 0.103, 0.277, 0.086, -0.002, -20, 0.70, 'A'),
    (-48, 25, 0.069, 0.252, 0.092, -0.008, -34, 0.55, 'A'), (-66, 37, 0.052, 0.210, 0.092, -0.006, -40, 0.40, 'B'),
    (24, 16, 0.069, 0.227, 0.086, 0.014, 36, 0.55, 'B'), (34, 44, 0.045, 0.193, 0.097, 0.014, 34, 0.40, 'C'), (-20, -11, 0.053, 0.206, 0.071, 0.016, 20, 0.30, 'D'), (-44, -1, 0.052, 0.206, 0.078, 0.010, -14, 0.40, 'D'), (-60, 13, 0.039, 0.181, 0.084, 0.006, -30, 0.30, 'C'),
    (98, 62, .024, .198, .082, .014, 4, .20, 'E'), (56, 48, .020, .144, .066, .022, 22, .15, 'F'), (24, 1, .020, .172, .062, .024, 38, .20, 'F'), (-24, -40, .014, .170, .056, .016, 14, .10, 'D'), (-52, -26, .016, .165, .054, .012, 0, .10, 'D'),
    (-82, 28, .028, .158, .066, .010, -20, .10, 'F'), (142, 44, .014, .114, .052, .022, -8, .0, 'F'), (-20, -14, .008, .080, .034, .028, 20, .0, 'F'), (62, 4, .003, .050, .034, .033, 20, .0, 'F'), (-64, -20, .005, .068, .034, .024, 0, .0, 'F')]
ROSETTE = np.array([-.140, 1.500, -.052])


def feathers(fig, cloth):
    """Left shoulder: list of placed plates (each a Mesh). cloth = distance field of the robe they must stay out of"""
    P0 = fig.onto(ROSETTE[None], .014, cloth, 20)[0]
    out = []
    for az, dr, r0, L, W, lift, tw, arm, pic in FEATHERS:
        a, d = math.radians(az), math.radians(dr)
        h = np.array([-math.cos(a), 0, -math.sin(a)])
        t = math.radians(tw)
        m, _ = feather(L, W, bend=.05 + .05 * (L < .2), under=pic in 'ABCD', ridge=.008 + .007 * (W - .05) / .04)
        for i in range(40):                                                             # never dig into the robe: raise the plate, then its tip, until all of it is free
            y = h * math.cos(d) + np.array([0, -math.sin(d), 0])
            up = h * math.sin(d) + np.array([0, math.cos(d), 0])
            fw = np.cross(y, up)
            fw = fw if fw[2] < 0 else -fw
            z = up * math.cos(t) + fw * math.sin(t)
            q = place(m, P0 + y * r0 + up * lift, y, z)
            dd, _ = cloth.at(q.V)
            if dd.min() > .0015:
                break
            if i % 3 and lift < .030:
                lift += .0025
            else:
                d -= math.radians(1.5)
        out.append(q)
    return out


# ------------------------------------------------------------------ scarf round the neck

def loop(C, wid, thk, tilt, folds, seed, nu=84, nv=190, mat='scarf', amp=.0075):
    """Closed loop of folded cloth: C = control points round the neck, wid / thk = flat section, tilt = lean of the section outwards (deg)"""
    P = spline(np.array(C, float), nv, closed=True)
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0))
    o = unit((P - P.mean(0)) * (1, 0, 1))
    wd = np.interp(np.linspace(0, 1, nv), np.linspace(0, 1, len(wid)), wid)
    th = np.interp(np.linspace(0, 1, nv), np.linspace(0, 1, len(thk)), thk)
    tl = np.radians(np.interp(np.linspace(0, 1, nv), np.linspace(0, 1, len(tilt)), tilt))
    up = np.array([0, 1.0, 0])
    A = up * np.cos(tl)[:, None] + o * np.sin(tl)[:, None]                              # along the width
    A = unit(A - T * (A * T).sum(1, keepdims=True))
    B = np.cross(T, A)
    B = np.where(((B * o).sum(1) < 0)[:, None], -B, B)
    R = Relief(1.0, 1.0, .004, wrap=True)
    rng = np.random.default_rng(seed)
    for k in range(folds):                                                              # folds that run along the loop and wander
        x = (k + .5) / folds + rng.normal(0, .02)
        dr = rng.uniform(-.16, .16)
        y0 = rng.uniform(-.1, .2)
        y1 = y0 + rng.uniform(.6, .95)
        n = 7
        L = [(x + dr * t + .025 * math.sin(6 * t + k), y0 + (y1 - y0) * t) for t in np.linspace(0, 1, n)]
        R.ridge(L, rng.uniform(.045, .075), amp * rng.uniform(.7, 1.3) * (1 if k % 2 else -1), ends=(.2, .2), side=rng.uniform(-.5, .5))
    R.crumple(9, 7, amp * .35, seed + 3, slant=.2)
    R.done(.006)

    def fn(u, v):
        i = np.round(v * nv).astype(int) % nv
        a = u * TAU
        c, s = np.cos(a), np.sin(a)
        p = 2.6
        e = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p)
        return P[i] + A[i] * (c * e * wd[i] / 2)[:, None] + B[i] * (s * e * th[i] / 2)[:, None]
    m = sheet(fn, nu, nv + 1, wrap=True, mat=mat, center=.25)
    ni = np.round(m.a['uv'][:, 1] * nv).astype(int) % nv
    if (m.normals() * (m.V - P[ni])).sum() < 0:
        m.flip()
    r = R.at(m.a['uv'][:, 0], m.a['uv'][:, 1])
    f = ss(0, .04, m.a['uv'][:, 1]) * ss(1, .96, m.a['uv'][:, 1])
    surf.push(m, r * (.25 + .75 * f))
    m = surf.weld(m, lab=np.where(m.a['uv'][:, 1] > 1 - 1e-6, np.round(m.a['uv'][:, 0] * nu).astype(int) % nu, np.arange(len(m.V)) + nu))
    return m


def scarf(fig):
    lower = loop([(0, 1.512, .092), (-.080, 1.500, .066), (-.118, 1.472, .004), (-.094, 1.456, -.078), (-.020, 1.444, -.128), (.062, 1.448, -.106), (.112, 1.472, -.030), (.086, 1.498, .060)],
                 (.085, .086, .086, .088, .088, .088, .086, .085), (.036, .036, .038, .046, .050, .046, .038, .036), (20, 24, 34, 40, 36, 34, 30, 22), 9, 3)
    upper = loop([(0, 1.560, .088), (-.070, 1.548, .070), (-.098, 1.522, .010), (-.074, 1.488, -.066), (-.004, 1.470, -.108), (.066, 1.496, -.076), (.094, 1.536, .004), (.066, 1.558, .068)],
                 (.066, .066, .070, .080, .084, .078, .070, .066), (.032, .032, .034, .040, .042, .038, .034, .032), (6, 8, 14, 22, 24, 18, 10, 6), 8, 8)
    return lower, upper


# ------------------------------------------------------------------ hair

ROBE = ('b1', 'b1_r', 't1', 't2'), .24                                                  # the pieces that hang behind, height of the lowest hem
SCARF = ((-.045, 1.492, .112), (.050, 1.486, .110))                                   # where the two free tails start


def lock(P, r, seg=8, flat=.45, up=(0, 1, 0), n=26, mat='hair'):
    C = spline(np.array(P, float), n)
    t = np.linspace(0, 1, n)
    return tube(C, r * (np.sin(np.pi * np.clip(t * .80 + .20, 0, 1)) ** .7) * (1 - .35 * t) + .0004, seg, mat, up=up, flat=flat)


def hair(fig, seed=4):
    """Back of the head with combed hair, and the tuft above it"""
    k = (fig.V[:, 1] > 1.555) & (fig.V[:, 2] > -.075) & (np.abs(fig.V[:, 0]) < .12) & (fig.arm < .01)
    f = k[fig.F].all(1)
    V, F = wear.compact(fig.V, fig.F[f])
    cen = np.array([0, 1.690, -.030])

    def fn(u, v):                                                                       # u: ear to ear over the back, v: nape to crown
        a = (u - .5) * math.radians(232)
        b = -1.05 + v * 2.30
        d = np.stack([-np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)], 1)
        h, t, _ = fig.mesh.ray(cen + d * .22, -d, .22)
        r = np.where(t >= 0, .22 - h, .09)
        return cen + d * (r + .012 + .006 * ss(.3, .8, v))[:, None]
    m = sheet(fn, 90, 90, mat='hair', center=.5)
    m.V = tailor.smooth(m.V, m.F, .5, 12)
    x = np.abs(m.V[:, 0])                                                               # stays inside the shell of the mask
    m.V[:, 0] = np.sign(m.V[:, 0]) * np.minimum(x, np.interp(m.V[:, 2], [-.03, .015, .045], [.078, .086, .125]))
    if (m.normals() * (m.V - cen)).sum() < 0:
        m.flip()
    rng = np.random.default_rng(seed)
    R = Relief(1, 1, .004)
    for k in range(26):
        x = rng.uniform(0, 1)
        R.ridge([(x, 0), (x + (.5 - x) * .25, .5), (x + (.5 - x) * .65, 1)], rng.uniform(.02, .05), rng.uniform(-.004, .005), ends=(.1, .2))
    R.done(.004)
    surf.push(m, R.at(m.a['uv'][:, 0], m.a['uv'][:, 1]))
    B = np.array([0, 1.800, .076])                                                      # root of the tuft
    L = []
    for i in range(13):
        g = i / 12
        q = np.array([math.cos(i * 2.4), math.sin(i * 2.4)]) * math.sqrt((i + .5) / 13)
        ln = rng.uniform(.17, .27) * (1.08 - .3 * abs(q[0]))
        d = unit(np.array([q[0] * .30, .34 + q[1] * .24, .90 - q[1] * .16]))
        side = np.array([1.0, 0, 0]) * q[0]
        w = rng.uniform(.8, 1.2)
        C = [B - d * .035 + np.array([q[0], q[1], 0]) * .010, B + np.array([q[0], q[1] * .8, 0]) * .015, B + d * ln * .38 + side * .022 + np.array([0, .016, 0]) * w,
             B + d * ln * .70 + side * .032 + np.array([0, -.004 * w, .004]), B + d * ln * .92 + side * .038 + np.array([rng.normal(0, .012), -.076 * w, .010])]
        r = rng.uniform(.018, .025)
        L.append([lock(C, r, up=(q[0] * .6, 1, .1), flat=.36), lock(C, r * 1.15, seg=3, n=5, up=(q[0] * .6, 1, .1), flat=.36)])
    return m, L, B


# ------------------------------------------------------------------ robe

COLLAR = np.array([(0, 1.528, .080), (-.044, 1.526, .062), (-.084, 1.506, .008), (-.092, 1.462, -.055), (-.080, 1.398, -.106), (-.048, 1.328, -.134), (-.008, 1.264, -.135), (.024, 1.218, -.130)])
UNDER = np.array([(0, 1.536, .072), (-.040, 1.534, .056), (-.069, 1.514, .004), (-.068, 1.474, -.056), (-.057, 1.416, -.104), (-.030, 1.350, -.132), (-.004, 1.296, -.135)])


def robe(fig):
    """Shell of the upper body with folds, two collars and the ivory under collars"""
    rl = Relief(1.0, 1.0, .004, wrap=True)
    rng = np.random.default_rng(5)
    rl.crumple(6, 9, .0045, 21, slant=.1)
    for sg in (1, -1):
        c = .5
        for x0, y0, x1, y1, w, h in ((.10, .13, .20, .62, .035, .0085), (.155, .12, .225, .50, .032, -.0075), (.06, .12, .135, .58, .030, -.006), (.205, .12, .235, .42, .030, .0085),
                                     (.255, .12, .25, .40, .028, -.007), (.225, .58, .10, .40, .035, -.0065), (.21, .66, .07, .55, .032, .006),
                                     (.31, .12, .285, .45, .030, .008), (.37, .12, .33, .55, .034, -.007), (.43, .12, .38, .62, .034, .008), (.485, .12, .45, .6, .03, -.006)):
            rl.ridge([(c + sg * x0, y0), (c + sg * (x0 + x1) / 2 + rng.normal(0, .008), (y0 + y1) / 2), (c + sg * x1, y1)], w, h, ends=(.12, .5), side=rng.uniform(-.4, .4))
    rl.done(.007)
    m = wear.dome(fig, lambda u, v: np.interp(v, [0, .06, .115, .175, .26, .40, .60, .80, 1], [-.022, -.020, -.012, .004, .010, .010, .011, .013, .013]) - .004 * ss(.40, .52, v) * ss(.13, .07, np.abs(u - .5)), y0=1.19, flat=(1.20, 1.44, .92))
    near = tailor.solid_sdf([(m.V, m.F, 0)], cell=.008, band=.09)
    u, v = m.a['uv'].T
    surf.push(m, rl.at(u, v) * ss(.06, .16, v) * ss(1, .85, v) * (1 - .85 * np.exp(-((v - .100) / .035) ** 2)))
    flip = (-1, 1, 1)
    wd, wu = (.046, .050, .056, .058, .058, .058), (.040, .042, .050, .054, .040)
    c = [wear.ribbon(fig, COLLAR, wd, (.0125, .0135, .0135, .0135, .0145, .0140, .0085, .0040), .005, 'collar', 'collar', sdf=near),
         wear.ribbon(fig, COLLAR * flip, wd, (.0075, .0080, .0080, .0080, .0085, .0080, .0045, .0010), .005, 'collar', 'collar', sdf=near),
         wear.ribbon(fig, UNDER, wu, .0060, .003, 'under', 'under', sdf=near), wear.ribbon(fig, UNDER * flip, wu, .0028, .003, 'under', 'under', sdf=near)]
    return m, c


def waist(fig):
    """Sash in three wraps, belt, plaited rope"""
    r = Relief(1, 1, .004, wrap=True)
    for y, h in ((.26, -.0050), (.52, -.0055), (.76, -.0045)):
        r.ridge([(0, y), (.25, y + .05), (.5, y - .04), (.75, y + .05), (1.0, y)], .085, h, ends=(0, 0), side=.7)
    r.crumple(4, 13, .0020, 6)
    r.done(.0035)
    sash = wear.band(fig, 1.068, 1.238, (.025, .012, -.001, -.009, -.014, -.018), nu=190, nv=46, mat='sash', relief=lambda u, v: r.at(u, v))
    belt = wear.band(fig, 1.214, 1.259, (-.0050, -.0100, -.0130, -.0150), nu=150, nv=14, mat='belt', tilt=.004, thick=.0045)
    rope = wear.band(fig, 1.139, 1.164, (.0010, -.0005), nu=330, nv=16, mat='rope', tilt=.004, bulge=.0085, relief=lambda u, v: plait(u * ROPE[0], v)[0] * .0042)
    return sash, belt, rope


ROPE = (42, )                                                                         # crossings of the plait once round the waist


def plait(x, v):
    """Flat plait: x = number of crossings along it, v = 0..1 across. Returns (height 0..1, place inside the strand -1..1)"""
    out, pos = np.zeros(np.shape(x)), np.zeros(np.shape(x))
    y = np.asarray(v) * 2 - 1
    for sg, o in ((1, 0.0), (-1, .5)):                                                 # two rows of leaning lobes that reach over the middle line
        t = x + o + sg * y * .55
        f = (t % 1) * 2 - 1
        q = (y * sg - .42) / .66
        h = np.sqrt(np.clip(1 - f * f, 0, 1)) * np.sqrt(np.clip(1 - q * q, 0, 1))
        k = h > out
        out, pos = np.where(k, h, out), np.where(k, f, pos)
    return out, pos


def front(m, y, x=0.0, off=.0):
    """Point in front of a mesh of the waist"""
    k = (np.abs(m.V[:, 0] - x) < .008) & (np.abs(m.V[:, 1] - y) < .010)
    return np.array([x, y, m.V[k][:, 2].min() - off])


def free(P, sdf, r):
    """Path in front of the cloth: every point at least r away from it, moved forward"""
    P = np.array(P, float)
    for _ in range(30):
        d, _ = sdf.at(P)
        P[:, 2] -= np.clip(r - d, 0, .01) * .7
    return P


def knot(rope, block):
    """Rope knot in front with rosette loops and two thick cords that end in tassels; returns (cords, tassels)"""
    c = front(rope, 1.150, -.016, .004)
    R = .0088
    P = lambda *q: c + np.array(q)
    m = []
    ring = lambda L, n, r: m.append(tube(spline([P(*q) for q in L], n, closed=True), r, 10, 'cord', up=(0, 0, 1), closed=True))
    ring([(-.024, .004, -.004), (-.014, .024, -.007), (.010, .026, -.009), (.024, .008, -.008), (.016, -.014, -.009), (-.010, -.018, -.008)], 40, R)
    ring([(-.012, -.010, -.012), (.006, .010, -.016), (.022, -.004, -.011), (.010, -.024, -.009)], 32, R * .95)
    ring([(-.004, .010, -.014), (-.022, -.004, -.013), (-.016, -.024, -.009), (.004, -.010, -.015)], 32, R * .95)
    ring([(.004, -.012, -.010), (.036, -.040, -.008), (.050, -.082, -.005), (.034, -.092, -.004), (.018, -.052, -.007)], 40, R * .62)
    long = free([P(.004, -.012, -.008), P(.018, -.060, -.012), P(.030, -.130, -.016), P(.038, -.215, -.018), P(.042, -.292, -.018)], block, .016)
    short = free([P(-.004, -.012, -.008), P(-.010, -.046, -.012), P(-.013, -.090, -.014), P(-.014, -.128, -.014)], block, .017)
    m.append(tube(spline(long, 80), R, 10, 'cord', up=(0, 0, 1)))
    m.append(tube(spline(short, 40), R, 10, 'cord', up=(0, 0, 1)))
    t = [wear.tassel(long[-1], .185, .034, head=.0195), wear.tassel(short[-1], .160, .032, head=.0190)]
    return m, t


def tab(fig, block, x=.034, y=1.082, wd=.024, L=.082):
    """Small stiff tongue that hangs under the sash; x, y = middle of its upper edge"""
    def fn(u, v):
        w = wd * (1 - .06 * v) * np.sqrt(np.clip(1 - np.clip((v - .50) / .50, 0, 1) ** 2.2, 0, 1)) + .0005
        P = np.stack([x + (u * 2 - 1) * w, y - L * v, np.full(len(u), -.20)], 1)
        for _ in range(30):
            d, _ = block.at(P)
            P[:, 2] += np.clip(d - .011, -.01, .01)
        P[:, 2] = np.minimum(P[:, 2], P[:, 2].min() + .006)
        return P
    m = sheet(fn, 20, 34, mat='tab', center=.5)
    if m.normals()[:, 2].sum() > 0:
        m.flip()
    return surf.solid(surf.hem(m), .0045)


def panels(fig, block):
    """Skirt: long charcoal panels over the thighs, a narrow one and an ivory strip in front of the right leg, ivory plate on the left hip, back panels, ivory and red coat tails.
    block = distance field the cloth must stay out of"""
    P = [(block, .007)]
    hl = lambda a, b, p=0.0: (lambda u: a + (b - a) * u - p * np.sin(np.pi * u))
    y, k = 1.084, dict(rx=.160, rz=.122)
    f1 = wear.panel((29, 126), y, .610, .440, flare=11.5, fold=((.26, 20), (.60, -48)), hemline=lambda u: np.interp(u, [0, .35, .62, .86, 1], [.755, .860, .955, 1.13, 1.04]), push=P, mat='panel', lining='lining', nu=64, nv=88, curve=.024, light=((0, .26, .44, .60, .80, 1), 5), **k)
    f0 = wear.panel((-33, -9), y, .355, .120, flare=6.5, fold=((.55, 16),), hemline=hl(1.0, .95), push=P, mat='panel0', lining='lining', nu=28, nv=54, curve=.016, light=((0, .55, 1), 4), **k)
    i0 = wear.panel((-48, -30), y, .455, .082, flare=8.5, fold=((.45, -20),), hemline=hl(1.0, .84), push=P, mat='ivory', lining='ivory', nu=26, nv=66, curve=.020, thick=.0045, on=[f0, f1.mirror()], gap=.004, light=((0, .45, 1), 5), **k)
    b1 = wear.panel((122, 165), y, .520, .205, flare=9, fold=((.40, 20), (.72, -24)), hemline=hl(1.0, .92), push=P, on=[f1], mat='panelb', lining='lining', nu=48, nv=74, light=((0, .40, .72, 1), 4), **k)
    hip = wear.panel((42, 70), y + .002, .165, .094, flare=13, fold=((.55, 20),), hemline=hl(.78, 1.0), rx=.166, rz=.128, on=[f1], gap=.004, mat='ivory', lining='ivory', nu=28, nv=34, thick=.005, light=((0, .55, 1), 2))
    t1 = wear.panel((150, 193), y, .865, .270, flare=7.0, fold=((.35, 24), (.70, -30)), hemline=hl(.70, 1.0, .02), push=P, on=[b1, b1.mirror()], gap=.012, mat='tail', lining='tail', nu=44, nv=106, sway=.02, light=((0, .35, .70, 1), 7), **k)
    t2 = wear.panel((180, 220), y, .780, .200, flare=7.5, fold=((.45, -26),), hemline=hl(1.0, .72, .02), push=P, on=[b1, b1.mirror(), t1], gap=.012, mat='tailred', lining='tailred', nu=36, nv=96, sway=.015, light=((0, .45, 1), 7), **k)
    return dict(f1=f1, f0=f0, i0=i0, hip=hip, b1=b1, t1=t1, t2=t2)


# ------------------------------------------------------------------ legs

def laces(fig, sh):
    """Red cord crossed over the front of the shin (left leg). sh = the legging"""
    g = tailor.solid_sdf([(sh.V, sh.F, 0)], cell=.004, band=.05)
    c = lambda y: np.array([np.interp(y, [.09, .527], [-.112, -.113]), y, np.interp(y, [.09, .30, .527], [.030, .022, .004])])
    out = []
    ys = (.408, .352, .296, .246)
    for s0 in (1, -1):
        P = []
        for k in range(len(ys) - 1):
            for t in np.linspace(0, 1, 9)[:-1]:
                y = ys[k] + (ys[k + 1] - ys[k]) * t
                a = (1 if k % 2 else -1) * s0 * math.cos(math.pi * t) * math.radians(104)
                P.append(c(y) + .075 * np.array([math.sin(a), 0, -math.cos(a)]))
        P = fig.onto(np.array(P), .0032 if s0 > 0 else .0058, g, 25)
        out.append(tube(spline(P, 120), .0036, 8, 'lace', up=(0, 1, 0)))
    for y in (.412, .240):
        a = np.linspace(0, TAU, 40, endpoint=False)
        P = c(y) + .07 * np.stack([np.sin(a), 0 * a + .10 * np.cos(2 * a), -np.cos(a)], 1)
        P = fig.onto(P, .0034, g, 25)
        out.append(tube(P, .0036, 8, 'lace', up=(0, 1, 0), closed=True))
    return out


# ------------------------------------------------------------------ the whole courier

def hand(fig, cut=.055, glove=.0016, cover=1.45, side='L'):
    """Left hand: skin with a fingerless glove (attribute 'glove' 0..1, 'tip' 0..1). Detailed mesh"""
    u, F = wear.hand_part(fig, cut)
    V = fig.V[u]
    W = fig.W[u]
    b = fig.b
    seg = np.zeros(len(fig.V))                                                          # position along the finger: 0 palm, 1, 2, 3 at the joints
    for k in range(1, 6):
        for q in (1, 2, 3):
            nm = 'finger%d-%d.L' % (k, q)
            j = b.names.index(nm)
            seg += np.asarray(b.W[:, j]).ravel() * (q if k > 1 else q - .3)
    m = Mesh(V, F, None, 0, 'hand', {'seg': seg[u]}, W)
    v, f, sg, w = tailor.subdivide(m.V, m.F, m.a['seg'], m.W)
    m = Mesh(v, f, None, 0, 'hand', {'seg': sg}, w)
    g = ss(cover + .10, cover - .06, m.a['seg'])
    m.a['glove'], m.a['tip'] = g, ss(2.4, 3.0, m.a['seg'])
    surf.push(m, glove * g)
    return m


def backing(parts, fig):
    """Padding between the back edge of the mask and the hair; hair on the nape, where the face cloth ends, down into the scarf"""
    from .bakery import Part
    P = {p.name: p for p in parts}
    hr = P['hair'].low
    both = surf.join([P['mask'].low, P['mask_r'].low])
    share = ('hair', wear.plain(hr))
    m = wear.padding(both, hr, [(.091, 1.643, -.010), (.102, 1.703, .000), (.089, 1.822, .044), (0, 1.806, .044)])
    parts.append(Part('padding', m, None, 1.0, smooth=60, share=share))
    a = np.radians(np.linspace(-78, 78, 5))
    V = []
    for y, off in ((1.500, .003), (1.612, .004)):
        o = np.stack([0 * a, np.full(5, y), np.full(5, np.interp(y, [1.45, 1.54, 1.62, 1.70], [.000, .000, -.030, -.040]))], 1)
        d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        h = fig.mesh.ray(o + d * .20, -d, .20)[0]
        V.append(o + d * (np.where(h >= 0, .20 - h, .055) + off)[:, None])
    k = np.arange(4)
    m = Mesh(np.concatenate(V), np.concatenate([np.stack([k, k + 1, k + 5], 1), np.stack([k + 1, k + 6, k + 5], 1)]), mat='lining')
    if m.normals()[:, 2].mean() < 0:
        m.flip()
    m.W = fig.weights(m.V)
    parts.append(Part('nape', m, None, 1.0, smooth=80, share=share))


def build(fig, quick=False):
    """All parts of Ibis: list of bakery.Part"""
    from .bakery import Part, log
    from . import bakery
    bakery.SIDES = wear.JN
    parts = []

    def add(name, hi, tris, W, den=1.0, mirror=False, low=None, **k):
        lo = surf.light(hi, tris) if low is None else low
        lo.W = W(lo) if callable(W) else W
        if hi is not None and hi is not lo:
            bakery.cavity(hi)
        p = Part(name, lo, hi, den, **k)
        parts.append(p)
        if mirror:
            parts.append(p.mirrored())
        return p
    head = lambda m: one(len(m.V), 'head')
    soft = lambda m: fig.weights(m.V)
    # mask
    V, T, K = mask()
    lo = flatten(V, T, K)
    lo.mat = K
    hi = surf.rounded(lo, .0035, 2, deg=9)
    e = surf.creases(lo.V, lo.F, 48)                                                  # only sharp edges are gilded
    hi.a['gd'] = surf.seg_dist(hi.V, lo.V[e[:, 0]], lo.V[e[:, 1]])
    parts.append(Part('mask', lo, hi, 1.35, smooth=14, cage=.006, dm={'paperin': .5, 'eye': .5}))
    lo.W = head(lo)
    bakery.cavity(hi)
    parts.append(parts[-1].mirrored())
    D, cols = robe(fig)
    SL, plain = [wear.tuck(wide.sleeve(fig, amp=a), D) for a in (.0065, 0)]                # with folds, and only the large shape for the light mesh
    cl = tailor.solid_sdf([(D.V, D.F, 0), (SL.V, SL.F, 0)], cell=.010, band=.12)
    add('robe', D, 700, soft, .9, cage=.02, mask=1.0)
    for n, c, t in zip(('collar_l', 'collar_r', 'under_l', 'under_r'), cols, (140, 140, 80, 70)):
        add(n, c, t, soft, 1.0, mask=.5)
    SL = surf.solid(surf.hem(SL), .003, 'sleeve_in')
    add('sleeve', SL, 0, follow(plain), .95, True, low=wide.light(plain, 350), cage=.012, mask={'sleeve': 1.0, 'robe': 1.0, 'sleeve_in': .5}, dm={'sleeve_in': .5})
    fe = feathers(fig, cl)
    # one plate of every kind (the first in the list) carries the picture for all others of its kind
    first = {}
    for i, q in enumerate(FEATHERS):
        first.setdefault(q[-1], i)
    for i in sorted(range(len(fe)), key=lambda i: i != first[FEATHERS[i][-1]]):
        arm, pic = FEATHERS[i][-2:]
        lo = fe[i]
        lo.W = blend(len(lo.V), clavL=(1 - arm) * .86, armL=arm, chest=(1 - arm) * .14)
        if i == first[pic]:
            hi = surf.rounded(lo, .004, 2, deg=30, edge=True)
            bakery.cavity(hi)
            p = Part('feather' + pic, lo, hi, 1.5, smooth=25, cage=.006, ao=.6)
        else:
            p = Part('fe%d' % i, lo, None, 1.0, smooth=25, share='feather' + pic)
        parts += [p, p.mirrored()]
    # scarf round the neck
    s1, s2 = scarf(fig)
    nk = lambda m: blend(len(m.V), chest=ss(1.52, 1.40, m.V[:, 1]) * .9 + .1, neck=ss(1.40, 1.50, m.V[:, 1]) * .8, head=ss(1.50, 1.58, m.V[:, 1]) * .30)
    add('scarf_low', s1, 360, nk, .95, cage=.014)
    add('scarf_top', s2, 280, nk, .95, cage=.014)
    # face cloth
    add('veil', veil(fig), 90, lambda m: fig.weights(m.V), .35, cage=.02)
    # hair
    h, locks, B = hair(fig)
    add('hair', h, 150, head, .8, cage=.02)
    for i, (l, lo) in enumerate(locks):
        if i < 3:
            add('lock%d' % i, l, 0, head, .7, cage=.012, low=lo)
        else:
            lo.W = head(lo)
            parts.append(Part('lk%d' % i, lo, None, 1.0, share='lock%d' % (i % 3)))
    for n, c, t in headcords(fig, B):
        add(n, c, t, head, 1.0, cage=.006, metal={'gold': 1.0})
    # waist
    sash, belt, rope = waist(fig)
    add('sash', sash, 270, soft, .9, cage=.012, mask=.5)
    add('belt', belt, 120, soft, 1.1, cage=.006)
    add('rope', rope, 160, soft, 1.1, cage=.010)
    # legs first: cords and panels hang in front of them
    TR = wear.trousers(fig, half=True)
    both = surf.join([TR, TR.mirror()])
    bl = tailor.solid_sdf([(both.V, both.F, 0), (sash.V, sash.F, 0)], cell=.010, band=.10)
    pn = panels(fig, bl)
    over0 = tailor.solid_sdf([(both.V, both.F, 0), (sash.V, sash.F, 0), (pn['f0'].V, pn['f0'].F, 0)], cell=.008, band=.10)
    cords, tass = knot(rope, over0)
    top = lambda m: np.repeat(fig.weights(front(rope, 1.150, -.016, -.02)[None]), len(m.V), 0)
    hang = lambda m: top(m) * ss(.96, 1.10, m.V[:, 1])[:, None] + blend(len(m.V), hips=.15, skF=.85) * (1 - ss(.96, 1.10, m.V[:, 1]))[:, None]
    add('knot', surf.join(cords), 360, hang, 1.0, cage=.005)
    for i, t in enumerate(tass):
        add('tassel%d' % i, t, 84, hang, 1.1, cage=.008, metal={'gold': 1.0}, low=None)
    add('tab', tab(fig, over0), 44, lambda m: hang(m), 1.5, cage=.004)
    q = front(belt, 1.2365, -.024, .0035)
    bk = wear.buckle(q, (1, 0, 0), (0, 0, -1), .034, .040, .0034)
    add('buckle', bk, 72, lambda m: np.repeat(fig.weights(q[None] + (0, 0, .02)), len(m.V), 0), 1.0, cage=.004, metal=1.0)
    p = add('trousers', TR, 520, lambda m: wear.leg_weights(fig, m), .95, cage=.022, mask=1.0)
    mid = p.low.V[:, 0] > -.004
    p.low.V[mid & (p.low.V[:, 1] > .81), 0] = 0
    p.low.W = wear.leg_weights(fig, p.low)
    parts.append(p.mirrored())
    # what lies on the thighs folds with the trousers at the hip and follows them more than the robe joints (checked in all test poses with the cloth of the game)
    rule = dict(f0=dict(front=(50, 105), leg=.7, fig=fig), i0=dict(front=(25, 60), leg=.6, fig=fig), f1=dict(front=(28, 66), leg=.7, fig=fig), hip=dict(front=(50, 105), leg=.5, fig=fig), b1=dict(back=(84, 128)))
    for n, d, mir in (('f1', 1.0, True), ('b1', .9, True), ('hip', 1.0, False), ('i0', .9, False), ('f0', 1.0, False), ('t1', .9, False), ('t2', .85, False)):
        m = pn[n]
        add(n, m, 0, lambda q, n=n: wear.skirt_weights(q, **rule.get(n, {})), d, mir, low=m.light, cage=.012 if n in ('t1', 't2', 'i0', 'hip') else .008, base=.0, dm={'lining': .6}, mask={'panel': 1.0, 'panel0': 1.0, 'panelb': 1.0, 'tail': .5, 'lining': .5, '*': 0.0})
    wear.layers(parts, [('t1', ('t2',), .010, 0), ('b1', ('t1', 't2'), .005, 0), ('b1_r', ('t1', 't2'), .005, 0), ('f0', ('i0',), .005, 0), ('f1', ('b1', 'hip'), .005, 0), ('f1_r', ('b1_r', 'i0'), .005, 0),
                        ('trousers', ('f1', 'b1'), .012, 1), ('trousers_r', ('f1_r', 'b1_r'), .012, 1), ('trousers_r', ('f0', 'i0'), .008, 1)],
                poses=wide.stored(fig.J, ('hip', 'aim', 'aimup', 'aimdown', 'strafe', 'reload', 'lobby')))
    sh = wear.shin(fig, y0=.10, relief=lambda u, v: wraps(u, v))
    lg = lambda m: wear.leg_weights(fig, m)
    add('shin', sh, 140, lg, .75, True, cage=.012)
    add('laces', surf.join(laces(fig, sh)), 168, lg, .8, True, cage=.004)
    for n, m, t, d, k in boots(fig):
        add(n, m, t, lambda q: foot_weights(fig, q), d, True, **k)
    # arms
    fa = wear.tight_sleeve(fig, .70, 1.80, lambda u, v: np.interp(.70 + 1.10 * v, [1.06, 1.24], [-.013, 0]), mat='skin')      # the elbow stays well inside the sleeve
    add('forearm', fa, 90, lambda m: wear.sleeve_weights(fig, m), .6, True, cage=.012)
    ha = hand(fig)
    lo = surf.light(ha, 430)
    surf.carry(ha, lo, ['glove'])
    ha2 = finehand(ha)
    hm = flatten(ha2.V, ha2.F, 'hand')
    ha2.m, ha2.chart = hm.m, hm.chart
    lw = flatten(lo.V, lo.F, 'hand')
    lw.W, lw.a = lo.W, lo.a
    bakery.cavity(ha2)
    p = Part('hand', lw, ha2, 1.15, smooth=70, cage=.006)
    parts += [p, p.mirrored()]
    for n, m, t, d, k in wrist(fig):
        add(n, m, t, lambda q: blend(len(q.V), foreL=.75, handL=.25), d, True, **k)
    backing(parts, fig)
    return parts


def veil(fig):
    """Dark cloth over the lower face and the neck"""
    def fn(u, v):
        a = (u - .5) * math.radians(250)
        y = 1.455 + v * .225
        c = np.stack([0 * a, y, np.interp(y, [1.45, 1.54, 1.62, 1.70], [.000, .000, -.030, -.040])], 1)
        d = np.stack([-np.sin(a), 0 * a, -np.cos(a)], 1)
        h, t, _ = fig.mesh.ray(c + d * .18, -d, .18)
        return c + d * (np.where(t >= 0, .18 - h, .055) + .005)[:, None]
    m = sheet(fn, 60, 48, mat='veil', center=.5)
    m.V = tailor.smooth(m.V, m.F, .5, 10)
    if m.normals()[len(m.V) // 2 + 30][2] > 0:
        m.flip()
    return m


def headcords(fig, B):
    """Red cords from the mask round the head to the tuft, a bead and a tassel"""
    skull = tailor.solid_sdf([(*wear.compact(fig.V, fig.F[(fig.V[:, 1] > 1.53)[fig.F].all(1)]), .013)], cell=.007, band=.08)
    a = np.array([(-.104, 1.690, .004), (-.095, 1.704, .050), (-.060, 1.730, .110), (-.024, 1.772, .118), (-.006, 1.798, .100)])
    b = np.array([(-.100, 1.640, -.006), (-.094, 1.638, .050), (-.066, 1.660, .100), (-.034, 1.725, .125), (-.012, 1.785, .110)])
    out = []
    ms = []
    for P in (a, b, a * (-1, 1, 1), b * (-1, 1, 1)):
        q = fig.onto(spline(P, 40), .004, skull, 20)
        q[:3], q[-3:] = spline(P, 40)[:3], spline(P, 40)[-3:]
        ms.append(tube(spline(tailor.smooth(q, np.stack([np.arange(38), np.arange(1, 39), np.arange(2, 40)], 1), .4, 2), 50), .0042, 8, 'headcord', up=(0, 1, 0)))
    d = unit(np.array([0, .62, .72]))
    for k in range(3):
        c = B + d * (.004 + .0085 * k)
        x = np.array([1.0, 0, 0])
        y = np.cross(d, x)
        t = np.linspace(0, TAU, 30, endpoint=False)
        ms.append(tube(c + (x * np.cos(t)[:, None] + y * np.sin(t)[:, None]) * (.0235 + .001 * k) + d * (.003 * np.sin(t))[:, None], .0046, 8, 'headcord', up=d, closed=True))
    out.append(('headcords', surf.join(ms), 300))
    p0 = B + np.array([-.018, .000, .020])
    tail = spline([p0, p0 + (-.020, -.010, .034), p0 + (-.034, -.050, .056), p0 + (-.040, -.100, .058)], 40)
    out.append(('tailcord', tube(tail, .0040, 8, 'headcord', up=(1, 0, 0)), 34))
    bead = wear.lathe([(.004, -.003), (.0095, 0), (.0115, .007), (.0095, .014), (.004, .017)], tail[-1] + (0, .004, 0), (0, -1, 0), 20, 'gold')
    out.append(('headbead', bead, 36))
    out.append(('headtassel', wear.tassel(tail[-1] + (0, -.012, 0), .085, .015, head=.010), 64))
    return out


def wraps(u, v):
    """Bandage steps of the leggings"""
    q = (v * 7.0 + .55 * np.sin(u * TAU)) % 1.0
    return .0032 * q ** 1.2 * ss(1.0, .90, q) + .0010 * np.sin(u * TAU * 5 + v * 30)


def foot_weights(fig, m):
    O, f, sd = wear.foot_frame(fig)
    x = (m.V - O) @ f
    w = wear.leg_weights(fig, m)
    t = ss(.105, .165, x)[:, None]
    toe = one(len(m.V), 'toeL')
    return (w * (1 - t) + toe * t).astype(np.float32)


FOOT = [(.062, .156, -.062, .132, .0490), (.076, .137, -.070, .086, .0480), (.096, .124, -.076, .048, .0485), (.116, .112, -.062, .034, .0495), (.138, .100, .000, .031, .0525), (.160, .088, .070, .031, .0555),
        (.181, .078, .122, .031, .0555), (.201, .068, .162, .032, .0510), (.2165, .058, .194, .034, .0400), (.2235, .048, .214, .038, .0205), (.2245, .043, .2235, .042, .0015)]
CHUNKY = [(.060, .262, -.064, .258, .0560), (.057, .225, -.062, .220, .0545), (.056, .185, -.060, .178, .0515)] + FOOT
TALL = [(.055, .318, -.060, .318, .0510), (.052, .285, -.057, .285, .0490), (.051, .240, -.056, .240, .0480), (.053, .195, -.057, .190, .0485)] + FOOT
STEPS = (.092, .128, .166)                                                             # where the plates over the instep end


def boots(fig, style='ibis'):
    """Left boot: upper with lapped plates over the instep, shin plate with a thick rim, straps, buckle, tabs, stout sole that climbs over the toes"""
    O, f, sd = wear.foot_frame(fig)
    up = np.array([0, 1.0, 0])

    def rl(u, v, P):
        x, l, y = (P - O) @ f, (P - O) @ sd, P[:, 1]
        h = 0.0
        for y0, a in ((.165, .0035), (.146, .0045)):                                   # creases over the ankle
            h = h - a * np.exp(-((y - y0 - .25 * (x - .03)) / .0065) ** 2) * ss(.015, .05, x)
        s_ = x + .50 * (y - .10) - 7.0 * l * l
        for q in STEPS:                                                                # lapped plates
            h = h + .0034 * ss(q + .0012, q - .0012, s_) * ss(q - .045, q - .004, s_) * ss(.035, .06, y)
        h = h + .0026 * ss(.004, -.006, x + .45 * (y - .05)) * ss(.17, .15, y)         # heel counter
        h = h + .0022 * np.sin(y * 210 + 1.6 * np.sin(l * 60 + x * 20)) * ss(.19, .24, y)   # soft shaft
        return h
    m = wear.boot(fig, relief=rl, rings=CHUNKY if style == 'ibis' else TALL)
    skin_ = tailor.solid_sdf([(m.V, m.F, 0)], cell=.004, band=.05)
    out = [('boot', m, 320 if style == 'ibis' else 340, 1.0, dict(cage=.012))]

    def plate(w, y0, y1, fwd, bend, mat, th, nu=26, nv=60):
        def tg(u, v):
            x = (u - .5) * np.interp(v, np.linspace(0, 1, len(w)), w)
            z = np.interp(v, np.linspace(0, 1, len(fwd)), fwd) - bend * x * x
            return O + f * z[:, None] + sd * x[:, None] + up * (y0 + v * (y1 - y0) - 22 * x * x * ss(.5, 0, v))[:, None]
        t = sheet(tg, nu, nv, mat=mat)
        if (t.normals() * f).sum() < 0:
            t.flip()
        return surf.solid(surf.hem(t), th)
    if style == 'ibis':
        out.append(('tongue', plate((.050, .060, .066, .070), .160, .306, (.0735, .0655, .0675, .0745), 8.5, 'tongue', .0095), 60, 1.0, dict(cage=.004)))
    else:
        out.append(('tongue', plate((.056, .072, .078, .060), .172, .262, (.0700, .0640, .0650, .0690), 9.0, 'tongue', .0070), 48, 1.0, dict(cage=.004)))

    def ring(y0, slope_, w, off, th, mat, n=150):
        a = np.linspace(0, TAU, n + 1)
        c = O + up * y0
        dirs = f * np.cos(a)[:, None] + sd * np.sin(a)[:, None]
        rows = []
        for q in np.linspace(-1, 1, 7):
            P = c + dirs * .085 + up * (slope_ * np.cos(a) + q * w / 2)[:, None]
            for _ in range(20):
                d, n_ = skin_.at(P)
                P = P - unit(n_ * (1, .15, 1)) * np.clip(d - off, -.02, .02)[:, None]
                P[:, 1] = y0 + slope_ * np.cos(a) + q * w / 2
            rows.append(P)
        G = np.array(rows)
        r = sheet(lambda u, v: G.reshape(-1, 3), 0, 0, u=np.linspace(0, 1, n + 1), v=np.linspace(0, 1, 7), mat=mat)
        r = surf.weld(r, lab=(np.arange(7)[:, None] * (n + 1) + np.arange(n + 1) % n).ravel())
        if (r.normals() * (r.V - c) * (1, 0, 1)).sum() < 0:
            r.flip()
        k = np.round(np.linspace(0, n, 16)).astype(int)                                # light version: 15 flat pieces, outer face and rims only
        g = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G[3][k], axis=0), axis=1))])
        lo = Mesh(G[[0, 6]][:, k].reshape(-1, 3), surf.gridfaces(16, 2), np.stack([np.tile(g - g.mean(), 2), np.repeat([0, w], 16)], 1), 0, mat)
        lo = surf.weld(lo, lab=(np.arange(2)[:, None] * 16 + np.arange(16) % 15).ravel())
        if (lo.normals() * (lo.V - c) * (1, 0, 1)).sum() < 0:
            lo.flip()
        lo.V = lo.V + unit((lo.V - c) * (1, 0, 1)) * .0006
        q = len(lo.F)
        lo = surf.solid(lo, th)
        keep = np.r_[0:q, 2 * q:len(lo.F)]
        r = surf.solid(surf.hem(r), th)
        r.light = Mesh(lo.V, lo.F[keep], lo.m[keep], lo.chart[keep], lo.mat[keep])
        return r

    def at(x, l, y, off):
        e = O + f * x + sd * l + up * y
        for _ in range(12):
            d, n_ = skin_.at(e[None])
            e = e - unit(n_[0]) * (d[0] - off)
        return e
    if style == 'ibis':
        r = ring(.178, -.008, .0265, .0125, .0050, 'strap')
        out.append(('strap', r, 0, 1.0, dict(cage=.004, low=r.light)))
        e = at(.064, .030, .172, .0195)
        for i, sg in enumerate((1, -1)):                                               # cream tabs beside the shin plate
            t = sheet(lambda u, v: O + f * (.004 + (u - .5) * (.036 - .006 * v) - .010 * v)[:, None] + sd * (sg * (.0575 + .013 * v * v + .004 * np.cos((u - .5) * 3)))[:, None] + up * (.158 + .084 * v)[:, None], 14, 24, mat='strap')
            if (t.normals() * sd * sg).sum() < 0:
                t.flip()
            out.append(('tab%d' % i, surf.solid(surf.hem(t), .005), 14, .9, dict(cage=.004)))
    else:
        r, r2 = ring(.297, .006, .029, .0070, .0050, 'strap'), ring(.128, .040, .024, .0135, .0050, 'strap')
        out.append(('strap', r, 0, 1.0, dict(cage=.004, low=r.light)))
        out.append(('strap2', r2, 0, 1.0, dict(cage=.004, low=r2.light)))
        e = at(.050, .032, .301, .0125)
    out.append(('bootbuckle', wear.buckle(e, sd - f * .55, f + sd * .55, .036, .037, .0036, pin=False), 48, 1.0, dict(cage=.004, metal=1.0)))
    # straps from the ankle to the sole, both sides
    for i, (P, w) in enumerate((((( -.002, .050, .170), (.012, .050, .118), (.034, .052, .075), (.046, .056, .044)), .021), (((-.002, -.050, .170), (.012, -.047, .118), (.034, -.046, .075), (.044, -.048, .044)), .021))):
        q = O + np.array(P)[:, :1] * f + np.array(P)[:, 1:2] * sd + np.array(P)[:, 2:] * up
        if style != 'ibis' and i:
            break
        r = wear.ribbon(fig, q, w, .0062, .0045, 'strap', sdf=skin_, nw=5, step=.004, bulge=.0008)
        out.append(('side%d' % i, r, 20, .9, dict(cage=.004)))
    out.append(('sole', wear.sole(fig), 0, .95, dict(cage=.013, low=wear.sole(fig, light=True))))
    return out


def finehand(m):
    """Detailed hand: one more subdivision, the step at the edge of the glove, stitched seams"""
    v, f, g, t, w = tailor.subdivide(m.V, m.F, m.a['glove'], m.a['tip'], m.W)
    return Mesh(v, f, None, 0, 'hand', {'glove': g, 'tip': t}, w)


def wrist(fig):
    """Cuff, bangle and red cord on the left forearm"""
    A, E, Wr = fig.limb('L')
    a = unit(Wr - E)
    L = np.linalg.norm(Wr - E)
    out = []
    cuff = wear.tight_sleeve(fig, 1.70, 1.965, (.0050, .0045, .0048), mat='cuff', nu=80, nv=26)
    out.append(('cuff', surf.solid(surf.hem(cuff), .003), 80, 1.1, dict(cage=.004)))
    for t, off, r in ((1.985, .0060, .0040), (1.665, .0052, .0036)):
        q = wear.tight_sleeve(fig, t - .012, t + .012, off, nu=60, nv=5)
        n = 60
        ring = np.array([q.V[(np.abs(q.a['uv'][:, 1] - .5) < .01) & (np.abs(q.a['uv'][:, 0] - k / n) < .002)][0] for k in range(n)])
        out.append(('bangle%d' % (r < .0039), tube(ring, r, 10, 'gold', up=a, closed=True, flat=.8), 60, .8, dict(cage=.003, metal=1.0)))
    P = []
    for k in np.linspace(0, 1, 90):
        P.append((k * 2.6 * TAU, 1.745 + .115 * k))
    q = wear.tight_sleeve(fig, 1.70, 1.965, .0095, nu=80, nv=60)
    uv = q.a['uv']
    G = q.V[np.lexsort((np.round(uv[:, 0] * 80), np.round(uv[:, 1] * 59)))]
    from scipy.spatial import cKDTree
    tr = cKDTree(uv * (1, 1))
    pts = []
    for an, t in P:
        d, i = tr.query([(an / TAU) % 1.0, (t - 1.70) / .265], k=3)
        w = 1 / (d + 1e-4)
        pts.append((q.V[i] * w[:, None]).sum(0) / w.sum())
    pts = np.array(pts)
    pts = tailor.smooth(pts, np.stack([np.arange(88), np.arange(1, 89), np.arange(2, 90)], 1), .5, 3)
    out.append(('wristcord', tube(spline(pts, 110), .0036, 8, 'headcord', up=a), 110, .8, dict(cage=.003)))
    return out


# ------------------------------------------------------------------ paint

def arts():
    """Gold drawings on the pieces, in their flat coordinates (y runs down the piece)"""
    from .paint import Art
    A = {}
    return A


def paints(fig, parts):
    from . import mats as M
    from .paint import BLACK, GOLD, IVORY, RED, SCARFRED
    O, f, sd = wear.foot_frame(fig)
    A = art_for(parts)
    by = lambda c: A.get(c.part)
    gl = (.40, .29, .15)

    def boot(c):
        r = M.leather((.031, .027, .028), tile='tool', rough=.64, amp=.0008, wear=.22)(c)
        P = c.P
        x, l, y = (P - O) @ f, (P - O) @ sd, P[:, 1]
        n2, n3 = M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        q = x + .50 * (y - .10) - 7.0 * l * l
        C, R, g = r['c'], r['r'], r['g']
        up_ = ss(.035, .06, y)
        for i, t in enumerate(STEPS):
            C = C * (1 - .55 * ss(.0040, .0006, q - t) * (q > t - .0006) * up_)[:, None]                                       # shadow below the edge of the plate
        k = np.max([ss(.0017, .0007, np.abs(q - t + .0022) + (n3 - .5) * .0012) for t in STEPS[1:]], 0) * up_ * ss(.36, .52, n2 * .6 + n3 * .4)
        k = np.maximum(k, ss(.0016, .0007, np.abs(x + .45 * (y - .05) + .001)) * ss(.16, .14, y) * ss(.40, .55, n2))
        lim = .030 + .042 * ss(.135, .212, x) + (n3 - .5) * .0022                                                                   # cream rand round the toes
        t = ss(.0007, -.0007, y - lim) * ss(.10, .13, x)
        cr = np.array((.44, .295, .205)) * (.62 + .72 * n2)[:, None]                                                                 # dull hide: rubbed on the bends, brown in the cracks
        cr = M.mix(cr, (.66, .50, .385), ss(.0002, .0016, c.get('cv')) * .6)
        cr = M.mix(cr, (.17, .105, .066), ss(.56, .74, n3 * .55 + n2 * .45) * .6)
        C = M.mix(C * (1 - .5 * ss(.0040, .0, y - lim) * (y > lim) * ss(.10, .13, x))[:, None], cr, t)
        R = R * (1 - t) + .80 * t
        k = np.maximum(k * (1 - t), ss(.0013, .0006, np.abs(y - lim)) * ss(.10, .13, x) * ss(.36, .5, n2 * .5 + n3 * .5))
        C, R, g = M.gild(c, k, None, C, R, g)
        return dict(c=C, r=R, g=g)

    def sole(c):
        x, y = (c.P - O) @ f, c.P[:, 1]
        n1, n2, n3 = M.T('n1').at(*c.m.T), M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        n = len(x)
        toe, heel = ss(.105, .200, x), ss(-.02, -.074, x)
        cream = M.mix(np.broadcast_to(np.array((.43, .280, .185)), (n, 3)) * (.60 + .75 * n2)[:, None], (.66, .49, .365), ss(.0003, .0018, c.get('cv')) * .7)
        dark = np.array((.030, .025, .026)) * (.7 + .9 * n2)[:, None]
        lim = .0060 + (n3 - .5) * .002
        k = ss(lim - .0010, lim + .0010, y)
        nt = np.max([ss(.0040, .0028, np.abs(x - q + .25 * y)) * ss(h + .001, h - .001, y) for q, h in ((.168, .016), (.137, .0145), (.106, .0135), (.076, .013), (-.030, .020), (-.058, .015))], 0)
        nt = np.maximum(nt, ss(-.014, -.010, x) * ss(.044, .040, x) * ss(.0155, .0135, y))                                      # gaps of the tread and the arch
        k = k * (1 - nt) * (1 - ss(.194, .202, x) * ss(.030, .026, y))                                                          # dark bumper in front of the toes
        C = M.mix(dark, cream, k)
        C = M.mix(C, (.13, .09, .06), ss(.55, .8, n2 * .5 + n3 * .5) * .55 * k)
        ed = np.maximum(ss(.0014, .0006, np.abs(y - lim)) * .3, ss(.0014, .0006, np.abs(y - (.0385 + .024 * toe + .012 * heel)))) * ss(.36, .52, n2 * .5 + n3 * .5)
        C, R, g = M.gild(c, ed, None, C, .84 - .06 * k + .2 * (n2 - .5), M.slope(M.T('n3').at, c.m, .001) * .0005 + M.slope(M.T('scratch').at, c.m) * .0002)
        return dict(c=C, r=R, g=g)

    def eye(c):                                                                          # dark hollow with a dim amber glint
        q = np.linalg.norm((np.abs(c.P) - (.0735, 1.7010, 0)) * (1, 1, 0) + (0, 0, 0), axis=1)
        C = np.broadcast_to(np.array((.0065, .0055, .0055)), (len(q), 3))
        C = M.mix(C, (.40, .155, .026), ss(.0090, .0028, q) * .9)
        return dict(c=C, r=np.full(len(q), .42), g=None)

    def veil_(c):                                                                        # dark cloth over the mouth, bare throat below it
        a, b = M.cloth((.014, .0125, .0135), relief='fine', amp=.0003, hem=0, wear=0, dirt=0)(c), M.skin()(c)
        k = ss(1.598, 1.592, c.P[:, 1] + .004 * np.sin(c.P[:, 0] * 60))
        return dict(c=M.mix(a['c'], b['c'] * .82, k), r=M.mix(a['r'], b['r'], k)[..., 0] if np.ndim(M.mix(a['r'], b['r'], k)) > 1 else a['r'] * (1 - k) + b['r'] * k, g=a['g'] * (1 - k)[:, None] + b['g'] * k[:, None])

    def hand(c):
        g = c.get('glove')
        a, b = M.leather((.031, .027, .029), tile='tool', rough=.54, amp=.0006, wear=.30)(c), M.skin()(c)
        k = ss(.42, .55, g)
        e = ss(.30, .40, g) * ss(.60, .48, g)
        n2 = M.T('n2').at(*c.m.T)
        C = M.mix(b['c'] * (1 - .45 * ss(.02, .4, g))[:, None], a['c'], k)
        return dict(c=C, r=b['r'] * (1 - k) + a['r'] * k, g=b['g'] * (1 - k)[:, None] + a['g'] * k[:, None])

    def inner(c):                                                                        # the shell: ivory between the collars, charcoal elsewhere
        r = robe(c)
        return r
    robe = M.cloth(BLACK, relief='maze', hem=0, art=by)
    cream = M.cloth((.31, .215, .165), top=(.43, .315, .250), worn=(.55, .43, .35), relief='maze', amp=.0010, hem=.0030, wear=.35, art=by, dirt=.35, contrast=.50, groove=.70, fold=.20)
    tan = dict(rough=.62, amp=.00042, wear=.6)
    return {
        'paper': M.paper(), 'eye': eye, 'paperin': M.paper((.34, .265, .185), line=0, relief=.0002, wear=.4), 'robe': robe, 'trousers': M.cloth(np.array(BLACK) * .95, relief='maze', hem=0, amp=.0010, wear=.16),
        'sleeve_in': M.cloth((.014, .0125, .0145), relief='maze', hem=.0026, amp=.0006), 'collar': M.cloth((.027, .0225, .0240), relief='fine', amp=.0006, hem=.0016, art=by, wear=.15, dirt=0),
        'under': M.cloth((.50, .385, .300), top=(.60, .485, .385), worn=(.7, .58, .47), relief='fine', amp=.0004, hem=.0026, art=by, dirt=0, wear=.2, contrast=.30, groove=.80, fold=.15), 'lacquer': M.lacquer(art=by),
        'scarf': M.cloth(SCARFRED[0], top=SCARFRED[1], worn=SCARFRED[2], relief='fine', scale=.95, amp=.0009, rough=.86, hem=0, wear=.55, dirt=0, contrast=.55),
        'veil': veil_, 'hair': M.hair(), 'headcord': M.cord(RED, .0041, .0105), 'gold': M.metal(),
        'sash': M.cloth((.019, .0175, .020), relief='linen', amp=.0007, hem=.0016, wear=.5), 'belt': M.leather((.180, .083, .045), (.34, .190, .112), hem=.0014, art=by, **dict(tan, wear=.35, rough=.68)),
        'rope': M.braid(RED, ROPE[0]), 'cord': M.cord(RED, .0088, .0215, kind='twist'), 'fringe': M.fringe(RED), 'tab': M.leather(hem=.0036, amp=.0006),
        'panel': M.cloth(BLACK, relief='maze', art=by), 'panel0': M.cloth(BLACK, relief='maze', art=by), 'panelb': M.cloth(BLACK, relief='maze', art=by),
        'lining': M.cloth((.30, .208, .160), top=(.42, .305, .240), worn=(.54, .42, .34), relief='maze', amp=.0009, hem=.0030, wear=.35, contrast=.50, groove=.70, fold=.20), 'ivory': cream, 'tail': cream,
        'tailred': M.cloth((.27, .021, .017), top=(.40, .044, .031), worn=(.55, .12, .08), relief='maze', amp=.0008, hem=.0026, wear=.5),
        'legging': M.cloth((.020, .0185, .0205), relief='weft', amp=.0008, hem=0, wear=.6), 'lace': M.cord(RED, .0044, .0115), 'boot': boot, 'tongue': M.leather((.036, .032, .034), hem=.0088, tone=(.52, .355, .245), rim=.74, rough=.66, amp=.0007),
        'strap': M.leather((.41, .262, .178), (.66, .49, .375), hem=.0021, **dict(tan, rough=.74)), 'sole': sole, 'skin': M.skin(), 'hand': hand,
        'cuff': M.leather(tile='scratch', hem=.0024, amp=.0006, art=by),
    }


def art_for(parts):
    """Drawings that need to know the flat size of a piece"""
    from .paint import Art
    P = {p.name: p for p in parts}
    A = {}

    def box(n, chart=0, pad=.01):
        p = P[n]
        o = p.hi or p.low
        q = o.m[o.chart == chart].reshape(-1, 2)
        return (*(q.min(0) - pad), *(q.max(0) + pad))
    # long front panel: wave crests that rise from the lower corner, a small one half way up
    b = box('f1')
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    X, Y = lambda t: b[0] + w * t, lambda t: b[1] + h * t
    # (the front edge lies on the left, X = .02 at the hem; what one sees from the front ends at X = .45)
    a.fans(X(.385), Y(.990), .060, 4, .0034, 185, 350)
    a.fans(X(.215), Y(.990), .040, 3, .0032, 185, 350)
    a.plume(X(.290), Y(.800), .038, 188, .125, 4, .0082, .0036, 1, 3)
    a.plume(X(.415), Y(.715), .032, 176, .110, 4, .0078, .0035, 1, 8)
    a.plume(X(.130), Y(.870), .027, 8, .075, 3, .0076, .0033, -1, 5)
    a.plume(X(.215), Y(.480), .026, 172, .085, 3, .0074, .0032, 1, 13)
    a.plume(X(.310), Y(.430), .018, 10, .060, 3, .0068, .0030, -1, 14)
    a.fans(X(.90), Y(.990), .056, 4, .0034, 185, 350)
    a.fans(X(.66), Y(.990), .036, 3, .0032, 185, 350)
    a.plume(X(.775), Y(.815), .034, 188, .115, 4, .0080, .0035, 1, 23)
    a.plume(X(.915), Y(.730), .028, 176, .095, 3, .0076, .0033, 1, 28)
    A['f1'] = a.done()
    b = box('f0')
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    X, Y = lambda t: b[0] + w * t, lambda t: b[1] + h * t
    a.plume(X(.42), Y(.800), .024, 184, .080, 3, .0068, .0029, 1, 2)
    a.plume(X(.74), Y(.870), .018, 6, .050, 3, .0060, .0028, -1, 6)
    a.stroke([(X(.18), Y(.99)), (X(.40), Y(.90)), (X(.66), Y(.72))], .0008, .0026, .0008)
    A['f0'] = a.done()
    b = box('b1')
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    a.waves(b[0], b[2], b[3] - h * .10, b[3], .046, 4, .0032, 2)
    A['b1'] = a.done()
    # sleeve: wave crests with long flowing lines towards the opening and the hanging corner; heights are measured from the edge, which is cut back in the bend of the elbow
    b = box('sleeve')
    a = Art(*b)
    w = b[2] - b[0]
    m = P['sleeve'].hi
    k = m.m[m.chart == 0].reshape(-1, 2)
    xs = np.linspace(b[0] + .012, b[2] - .012, 45)
    edge = [k[np.abs(k[:, 0] - x) < .010, 1].max() for x in xs]
    for sg in (0, 1):                                                                    # front and back
        q = lambda t: b[0] + w * (t if not sg else 1 - t)
        s_ = 1 if not sg else -1
        an = lambda v: v if not sg else 180 - v
        put = lambda t, up: (q(t), np.interp(q(t), xs, edge) - up)
        a.fans(*put(.050, .001), .074, 5, .0044)
        a.fans(*put(.150, -.008), .054, 4, .0040)
        a.plume(*put(.205, .082), .052, an(190), .185, 5, .0098, .0045, s_, 21 + sg)
        a.plume(*put(.095, .145), .046, an(176), .200, 5, .0096, .0044, s_, 23 + sg)
        a.plume(*put(.300, .042), .042, an(196), .120, 4, .0094, .0042, s_, 27 + sg)
        a.fans(*put(.345, -.005), .046, 4, .0040)
        a.plume(*put(.385, .072), .030, an(188), .100, 3, .0088, .0040, s_, 31 + sg)
        a.plume(*put(.155, .240), .030, an(182), .120, 3, .0090, .0040, s_, 29 + sg)
        a.plume(*put(.255, .185), .026, an(184), .090, 3, .0086, .0038, s_, 33 + sg)
    A['sleeve'] = a.done()
    # shoulder plates: hair-fine gilt edge, scratches that branch from the tip
    for t, q in enumerate('ABCDEF'):
        p = P['feather' + q]
        k = p.low.m[p.low.chart == 0].reshape(-1, 2)
        L, W = k[:, 1].max(), np.ptp(k[:, 0])
        a = Art(-W / 2 - .01, -.01, W / 2 + .01, L + .01, .0005)
        _, o = feather(L, W)
        n = len(BLADE)
        a.stroke(np.concatenate([o, o[:1]]), .0028, .0028, .0028, smooth=False)
        for side in (o[2:n], o[n:-2][::-1]):                                            # broader towards the tip
            a.stroke(side, .0022, .0044, .0058, smooth=False)
        rng = np.random.default_rng(40 + t)
        hw = lambda v: np.interp(v, [z[0] for z in BLADE], [z[1] for z in BLADE]) * W / 2
        a.stroke([(0, L * .70), (0, L * .86), (0, L * .985)], .0005, .0013, .0034, smooth=False)
        for i in range(int(6 + 26 * L * W * 10)):
            v = 1 - .30 * rng.uniform(0, 1) ** 1.4
            x0 = hw(v) * rng.uniform(-.95, .95)
            l, an = L * rng.uniform(.03, .11), rng.normal(0, .42) - x0 / W * 1.2
            q0, q1 = np.array([x0, v * L]), np.array([x0 + math.sin(an) * l, v * L - math.cos(an) * l])
            if abs(q1[0]) < hw(q1[1] / L):
                a.stroke([q0, (q0 + q1) / 2 + rng.normal(0, .0008, 2), q1], .0007, rng.uniform(.0013, .0022), .0005, smooth=False)
        A['feather' + q] = a.done()
    # belt: engraved lines; cuff: a small leaf
    b = box('belt')
    a = Art(*b)
    rng = np.random.default_rng(2)
    x = b[0] + .02
    while x < b[2] - .02:
        ym, hh = (b[1] + b[3]) / 2, (b[3] - b[1]) * .30
        z = rng.uniform(.6, 1.0)
        a.stroke([(x, ym - hh * z), (x + .016, ym + hh * z), (x + .020, ym - hh * .3)], .0008, .0016, .0006, smooth=False)
        a.stroke([(x + .010, ym - hh * .9), (x + .034, ym - hh * .2 * z), (x + .050, ym + hh * .8)], .0006, .0013, .0005)
        x += rng.uniform(.055, .095)
    A['belt'] = a.done()
    b = box('cuff')
    a = Art(*b)
    a.leaf(b[0] + (b[2] - b[0]) * .52, b[1] + (b[3] - b[1]) * .72, -1.2, .026, .42, .0018, 2)
    a.leaf(b[0] + (b[2] - b[0]) * .47, b[1] + (b[3] - b[1]) * .66, -2.2, .018, .42, .0016, 2)
    A['cuff'] = a.done()
    for n, sd_ in (('under_l', 3), ('under_r', 5)):
        b = box(n)
        a = Art(*b)
        for k in range(int((b[3] - b[1]) / .05)):
            a.curl(0, b[1] + .03 + .05 * k, .011, 1 if k % 2 else -1, k * 1.3, .0019, tail=.9)
        A[n] = a.done()
    return A
