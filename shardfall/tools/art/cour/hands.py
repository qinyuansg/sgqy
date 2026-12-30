"""First-person arms of both couriers: forearm from the elbow, gloved hand with fingers, cords, bangles or bracer, end of the sleeve.
Both arms are one skin; the right arm mirrors the left one and uses the same pictures."""
import math
import numpy as np
from scipy.ndimage import gaussian_filter
from . import body, native, surf, tailor, wear
from .surf import Mesh, Relief, TAU, sheet, spline, ss, tube, unit

PART = 'fore hand th1 th2 th3 in1 in2 in3 mi1 mi2 ri1 ri2 pi1 pi2'.split()
NAMES = [j + s for s in 'LR' for j in PART]
UP = dict(fore=None, hand='fore', th1='hand', th2='th1', th3='th2', in1='hand', in2='in1', in3='in2', mi1='hand', mi2='mi1', ri1='hand', ri2='ri1', pi1='hand', pi2='pi1')
PARENT = {j + s: (UP[j] + s if UP[j] else None) for j in PART for s in 'LR'}
WRIST = np.array([-.120, -.180, -.350])
CURL = dict(th=(10, 16, 14), **{'in': (24, 28, 18)}, mi=(28, 32, 20), ri=(32, 34, 22), pi=(34, 34, 22), spread=.6)
FINGER = ('th', 'in', 'mi', 'ri', 'pi')


class Arm:
    """The left arm in the first-person bind pose: forearm along -z, palm towards +x, thumb up"""

    def __init__(s):
        b = body.Body()
        V, H, R = body.arrange(b, (-.30, -.62, -.50), (0, 0, -1.0), (0, 0, -1.0), (1.0, 0, 0), CURL)
        o = WRIST - H['wrist.L']
        s.V = V + o
        s.H = {k: v + o for k, v in H.items()}
        s.F = np.concatenate([b.Q[:, [0, 1, 2]], b.Q[:, [0, 2, 3]]])
        s.E, s.w = s.H['lowerarm01.L'], s.H['wrist.L']
        ix = {n: i for i, n in enumerate(b.names)}
        tip = lambda n: R[n] @ (b.tail[n] - b.heads[ix[n]]) + s.H[n]
        s.chain = [np.array([s.H['finger%d-%d.L' % (k, q)] for q in (1, 2, 3)] + [tip('finger%d-3.L' % k)]) for k in range(1, 6)]
        W = np.zeros((len(s.V), len(NAMES)), np.float32)
        for i, n in enumerate(b.joints):
            if n[-1] == 'R':
                continue
            q = n[:-1] if n[-1] == 'L' else n
            q = {'mi3': 'mi2', 'ri3': 'ri2', 'pi3': 'pi2'}.get(q, q)
            W[:, NAMES.index((q if q in PART else 'fore') + 'L')] += b.Wj[:, i]
        s.W = W
        s.knuckles()
        s.flesh = (s.V[:, 0] < -.02) & (sum(b.Wj[:, i] for i, n in enumerate(b.joints) if n[-1] == 'L' and (n[:-1] in ('fore', 'hand') or n[2:3].isdigit())) > .5)
        s.pos = {}
        for sd, m in (('L', 1), ('R', -1)):
            f = np.array([m, 1, 1.0])
            s.pos['fore' + sd], s.pos['hand' + sd] = s.E * f, s.w * f
            for k, n in enumerate(FINGER):
                for q in range(3 if k < 2 else 2):
                    s.pos['%s%d%s' % (n, q + 1, sd)] = s.chain[k][q] * f
        # flexion axes: turning by a positive angle closes the finger
        s.axis = {}
        for k, n in enumerate(FINGER):
            c = s.chain[k]
            for q in range(3 if k < 2 else 2):
                a = c[q + 1] - c[q]
                p = c[q] - (c[q - 1] if q else (s.w if k else s.w + (.012, .0, -.012)))
                x = unit(np.cross(p, a))
                s.axis[n + str(q + 1)] = x
        s.mesh = native.Mesh(*wear.compact(s.V, s.F[s.flesh[s.F].all(1)]))

    def knuckles(s, back=(.015, .012, .013, .012), soft=.012):
        """The source has the first finger joints at the webs. The real joint lies in the knuckle, a good centimetre further back: moves the joints and hands
        the skin in front of them over to the fingers."""
        c = np.array([s.chain[k][0] for k in (1, 2, 3, 4)])
        e = unit(c[3] - c[0])
        at = (c - c[0]) @ e
        hand = NAMES.index('handL')
        q = np.clip((s.V - c[0]) @ e, at[0], at[3])
        free = s.W[:, hand].copy()
        for i, k in enumerate((1, 2, 3, 4)):
            m = unit(c[i] - s.w)
            new = c[i] - m * back[i]
            t = unit(m + unit(s.chain[k][1] - new))
            lo = at[i - 1] if i else at[0] - 1
            hi = at[i + 1] if i < 3 else at[3] + 1
            side = np.minimum(np.clip((q - lo) / (at[i] - lo), 0, 1), np.clip((hi - q) / (hi - at[i]), 0, 1)) if 0 < i < 3 else (np.clip((hi - q) / (hi - at[i]), 0, 1) if i == 0 else np.clip((q - lo) / (at[i] - lo), 0, 1))
            g = free * side * ss(-soft, soft, (s.V - new) @ t) * (s.V[:, 0] < -.02)
            s.W[:, NAMES.index(FINGER[k] + '1L')] += g
            s.W[:, hand] -= g
            s.chain[k] = np.concatenate([new[None], s.chain[k][1:]])

    def tube(s, t0, t1, off, nu=100, nv=60, mat='', relief=None, seam=(-.45, -.9), swell=None):
        """Cloth or leather round the forearm; t: 0 elbow, 1 wrist. off = distance to the arm (list along t or function of (u, v)). u = 0 at the seam (below, outside)"""
        d0 = unit(np.array([seam[0], seam[1], 0]))
        d1 = np.array([-d0[1], d0[0], 0])
        L = s.w - s.E

        def fn(u, v):
            t = t0 + (t1 - t0) * v
            c = s.E + L * t[:, None]
            a = u * TAU
            d = d0 * np.cos(a)[:, None] + d1 * np.sin(a)[:, None]
            h, k, _ = s.mesh.ray(c + d * .12, -d, .13)
            R = np.where(k >= 0, .12 - h, .03).reshape(nv, -1)
            R = np.minimum(R, .062)
            R = gaussian_filter(np.pad(R[:, :-1], ((3, 3), (0, 0)), mode='edge'), (3, 4), mode=('nearest', 'wrap'))[3:-3]
            R = np.concatenate([R, R[:, :1]], 1).ravel()
            o = off(u, v) if callable(off) else np.interp(v, np.linspace(0, 1, np.size(off)), np.atleast_1d(off))
            return c + d * (R + o)[:, None]
        m = sheet(fn, nu, nv, wrap=True, mat=mat, center=.5)
        t = t0 + (t1 - t0) * m.a['uv'][:, 1]
        if (m.normals() * (m.V - (s.E + L * t[:, None]))).sum() < 0:
            m.flip()
        m.a['t'] = t
        if relief is not None:
            surf.push(m, relief(m.a['uv'][:, 0], m.a['uv'][:, 1]))
        return m

    def weigh(s, P):
        """Weights of things on forearm and wrist"""
        w = np.zeros((len(P), len(NAMES)), np.float32)
        t = (P - s.w) @ unit(s.w - s.E)
        k = ss(-.030, .028, t)
        w[:, 0], w[:, 1] = 1 - k, k
        return w

    def near(s, P):
        """Weights of the skin below"""
        k = s.flesh
        from scipy.spatial import cKDTree
        d, i = cKDTree(s.V[k]).query(P, k=6)
        q = 1 / (d + .002) ** 2
        return np.einsum('nk,nkj->nj', q / q.sum(1, keepdims=True), s.W[k][i]).astype(np.float32)


# ------------------------------------------------------------------ hand

def hand(arm, cover=(1.35, 1.42, 1.42, 1.42, 1.42), back=.050, thick=.0014, soft=3):
    """Glove and fingers as one detailed mesh. Attributes: glove 0..1, tip (redder skin), nail, seam (distance to the sewn edge along the fingers), dors (+ back of the hand, - palm), fin (finger, position)"""
    keep = arm.flesh & (arm.V[:, 2] < arm.w[2] + back)
    V, F = arm.V, arm.F[keep[arm.F].all(1)]
    u, F = np.unique(F, return_inverse=True)
    V, F, W = V[u], F.reshape(-1, 3), arm.W[u]
    V, F, W = tailor.subdivide(V, F, W)
    V, F, W = tailor.subdivide(V, F, W)
    n = len(V)
    # finger, position along it, height above the middle plane
    fw = np.stack([W[:, NAMES.index(f + '1L')] + W[:, NAMES.index(f + '2L')] + (W[:, NAMES.index(f + '3L')] if f in ('th', 'in') else 0) for f in FINGER], 1)
    fin = np.argmax(fw, 1)
    on = fw.max(1)
    pos, dor, side, rad = np.zeros(n), np.zeros(n), np.zeros(n), np.zeros(n)
    Jx = []                                                                              # (finger, joint, distance along, dorsal value) for the creases
    for k in range(5):
        c = arm.chain[k]
        i = np.nonzero((fin == k) & (on > .02))[0]
        P = V[i]
        best = np.full(len(i), 1e9)
        for q in range(3):
            a, b = c[q], c[q + 1]
            L = np.linalg.norm(b - a)
            t = (b - a) / L
            x = (P - a) @ t
            y = P - a - np.clip(x, 0 if q else -.05, L)[:, None] * t
            d = np.linalg.norm(y, axis=1)
            ax = arm.axis['%s%d' % (FINGER[k], min(q + 1, 3 if k < 2 else 2))]
            nn = unit(np.cross(t, ax))                                                   # away from the palm
            m = d < best
            best = np.where(m, d, best)
            pos[i[m]] = q + np.clip(x[m] / L, -.4 if q == 0 else 0, 1.2)
            dor[i[m]], side[i[m]], rad[i[m]] = (y[m] @ nn), (y[m] @ ax), d[m]
    palm = np.array([-1.0, 0, 0])                                                        # back of the hand
    mid = np.interp(V[:, 2], [-.47, -.42, -.36, -.30], [-.118, -.118, -.120, -.120])
    dh = -(V[:, 0] - mid)
    f = ss(.15, .60, on)
    D = dor * f + dh * (1 - f)
    # leather bridges the small hollows
    cv = np.asarray(cover)[fin]
    g = np.where(on > .3, ss(cv + .06, cv - .04, pos), 1.0)
    g = tailor.smooth(g[:, None], F, .5, 2)[:, 0]
    S = tailor.smooth(V, F, .5, soft)
    N = tailor.normals(V, F)
    lift = np.maximum(((S - V) * N).sum(1), 0)
    V = V + N * (lift * .8 * g)[:, None]
    a = dict(glove=g, on=on, pos=pos, fin=fin.astype(float), dors=D, side=side)
    # finer mesh, then the sculpted details
    V, F, W, *q = tailor.subdivide(V, F, W, *[a[k] for k in a])
    a = dict(zip(a, q))
    N = tailor.normals(V, F)
    fin = np.round(a['fin']).astype(int)
    pos, on, D, g = a['pos'], a['on'], a['dors'], a['glove']
    h = thick * g
    rng = np.random.default_rng(3)
    for k in range(5):
        c = arm.chain[k]
        for q in range(3):
            if k == 0 and q == 0:
                continue
            j = c[q]
            t = unit(unit(c[q + 1] - c[q]) + unit(c[q] - (c[q - 1] if q else arm.w)))
            d = V - j
            x = d @ t
            i = (np.linalg.norm(d, axis=1) < .030) & ((fin == k) | (on < .3))
            top, bot = ss(.0005, .0050, D), ss(-.0005, -.0045, D)
            lat = d - x[:, None] * t
            wob = .0012 * np.sin(np.linalg.norm(lat, axis=1) * 420 + k + q * 2)
            amp = np.where(g > .5, 1.0, .55)
            if q:                                                                        # middle and end joints: fine folds outside, deep creases inside
                for x0, w0, a0 in ((-.0052, .0011, .0006), (-.0018, .0013, .0009), (.0018, .0012, .0008), (.0055, .0011, .0005)):
                    h = h - i * top * amp * a0 * np.exp(-((x + wob - x0) / w0) ** 2)
                for x0, w0, a0 in ((-.0020, .0015, .0014), (.0024, .0013, .0010), (.0066, .0012, .0006)):
                    h = h - i * bot * amp * a0 * np.exp(-((x + wob - x0) / w0) ** 2)
            else:                                                                        # knuckles
                h = h + i * top * .0016 * np.exp(-(np.linalg.norm(lat + 0 * x[:, None], axis=1) / .010) ** 2 - ((x - .002) / .0085) ** 2) * g
                h = h - i * bot * .0013 * np.exp(-((x + wob - .010) / .0016) ** 2)
    # sewn edges along the fingers
    e = np.where(on > .35, np.abs(D), 1.0)
    a['seam'] = e
    h = h + g * .0007 * np.exp(-(e / .0011) ** 2) * ss(.2, .5, pos)
    # three darts on the back of the hand
    dart, fade = np.full(len(V), 1.0), np.zeros(len(V))
    for k in (1, 2, 3):
        p0 = (arm.chain[k][0] + arm.chain[k + 1][0]) / 2 + (-.006, 0, .006)
        p1 = p0 + (arm.w + (0, (2 - k) * .010, 0) - p0) * .52
        q = surf.seg_dist(V, np.array([p0]), np.array([p1]))
        t = (V - p0) @ (p1 - p0) / ((p1 - p0) @ (p1 - p0))
        fade = np.where(q < dart, ss(.0, .28, t) * ss(1.0, .55, t), fade)
        dart = np.minimum(dart, q)
    fade = np.where(D > .004, fade, 0)
    a['dart'], a['fade'] = dart, fade
    h = h + fade * (.0009 * np.exp(-(dart / .0014) ** 2) - .0005 * np.exp(-((dart - .0032) / .0012) ** 2))
    # drag folds: web of the thumb, heel of the hand, wrist
    web = (arm.chain[0][1] + arm.chain[1][0]) / 2
    d = V - web
    ang = np.arctan2(d[:, 1], d[:, 2])
    h = h + .0011 * g * np.sin(ang * 9 + 1) * np.exp(-((np.linalg.norm(d, axis=1) - .020) / .012) ** 2)
    x = V[:, 2] - arm.w[2]
    y = V[:, 1] - arm.w[1]
    for x0, a0 in ((-.018, .0012), (-.008, .0016), (.003, .0014), (.014, .0012)):
        h = h - g * a0 * np.exp(-((x - x0 + .003 * np.sin(y * 170 + x0 * 900)) / .0028) ** 2)
    # rolled edge of the open fingers
    q = pos - np.asarray(cover)[np.clip(fin, 0, 4)]
    L = np.array([np.linalg.norm(np.diff(c, axis=0), axis=1).mean() for c in arm.chain])[np.clip(fin, 0, 4)]
    edge = np.where(on > .3, q * L, -1.0)
    a['edge'] = edge
    h = h + .0010 * np.exp(-((edge + .0030) / .0017) ** 2)
    a['nail'] = np.zeros(len(V))
    a['tip'] = np.where(on > .3, ss(2.2, 2.9, pos), 0)
    for k in range(5):
        c = arm.chain[k]
        t = unit(c[3] - c[2])
        L3 = np.linalg.norm(c[3] - c[2])
        i = (fin == k) & (on > .3) & (pos > 2)
        ax = arm.axis['%s%d' % (FINGER[k], 3 if k < 2 else 2)]
        d = V - c[2]
        x, s_ = d @ t / L3, d @ ax
        wd = .0062 if k else .0075
        nq = ss(1.08, .92, np.sqrt((s_ / wd) ** 4 + ((x - .74) / .30) ** 4) ** .5) * ss(.0010, .0025, D)
        rim = np.exp(-((np.sqrt((s_ / wd) ** 4 + ((x - .74) / .30) ** 4) ** .5 - 1.02) / .09) ** 2) * ss(.0010, .0025, D)
        a['nail'] = np.where(i, nq, a['nail'])
        h = h - i * .0005 * rim * (1 - g)
    m = Mesh(V, F, None, 0, 'hand', a, W)
    surf.push(m, h)
    return m


def unwrap(m, lab):
    """Flat coordinates (metres) with Blender's angle based unwrapping; seams run where the labels of neighbouring triangles differ"""
    import bpy
    me = bpy.data.meshes.new('unwrap')
    me.from_pydata(m.V.tolist(), [], m.F.tolist())
    o = bpy.data.objects.new('unwrap', me)
    bpy.context.scene.collection.objects.link(o)
    k = len(m.F)
    e = np.sort(np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]), 1)
    f = np.tile(np.arange(k), 3)
    key = {}
    for (a, b), t in zip(e.tolist(), f.tolist()):
        key.setdefault((a, b), []).append(t)
    for x in me.edges:
        t = key.get(tuple(sorted(x.vertices)), [])
        x.use_seam = bool(len(t) == 2 and lab[t[0]] != lab[t[1]])
    me.uv_layers.new(name='UV')
    for q in bpy.context.view_layer.objects:
        q.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.001)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers['UV'].data.foreach_get('uv', uv)
    uv = uv.reshape(k, 3, 2).astype(float)
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    # pieces and their true size
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    i, j = [], []
    for t in key.values():
        if len(t) == 2 and lab[t[0]] == lab[t[1]]:
            i.append(t[0])
            j.append(t[1])
    _, c = connected_components(coo_matrix((np.ones(len(i)), (i, j)), (k, k)), directed=False)
    A3 = np.linalg.norm(np.cross(m.V[m.F[:, 1]] - m.V[m.F[:, 0]], m.V[m.F[:, 2]] - m.V[m.F[:, 0]]), axis=1)
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    A2 = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    for q in np.unique(c):
        z = c == q
        f = math.sqrt(A3[z].sum() / max(np.abs(A2[z]).sum(), 1e-12))
        uv[z] *= f
        if A2[z].sum() < 0:
            uv[z, :, 0] *= -1
    m.m, m.chart = uv, c
    return m


def split(m, arm):
    """Label per triangle: back of the hand or palm side"""
    d = m.a['dors'][m.F].mean(1)
    lab = (d > 0).astype(int)
    e = np.sort(np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]), 1)
    f = np.tile(np.arange(len(m.F)), 3)
    o = np.lexsort((e[:, 1], e[:, 0]))
    e, f = e[o], f[o]
    s = (e[1:] == e[:-1]).all(1)
    a, b = f[:-1][s], f[1:][s]
    for _ in range(4):                                                                   # majority of the neighbours: no saw teeth
        c = np.zeros(len(m.F))
        n = np.zeros(len(m.F))
        for i, j in ((a, b), (b, a)):
            np.add.at(c, i, lab[j])
            np.add.at(n, i, 1)
        lab = np.where(c / np.maximum(n, 1) > .6, 1, np.where(c / np.maximum(n, 1) < .4, 0, lab))
    return lab


# ------------------------------------------------------------------ cords

def cords(arm, field, r=.0050, turns=3, t0=.990, dt=.050, loop=True, mat='cord', seg=5, step=.0190, knot=(.74, .67)):
    """Cord wound round the wrist, then once round the hand between thumb and index finger. Returns (detailed mesh, light mesh)"""
    L = arm.w - arm.E
    P = []
    k = 26
    for i in range(int(turns * k) + 1):
        a = i / k * TAU + 3.6
        t = t0 - dt * i / k + .0024 * math.sin(a * 2.0 + 1) + .0012 * math.sin(a * 3.3)
        P.append(arm.E + L * t + .045 * np.array([math.sin(a), math.cos(a), 0]))
    q = [np.array(P)]
    if loop:
        i1, i2, th = arm.chain[1][0], arm.chain[4][0], arm.chain[0][1]
        web = (th + i1) / 2
        p1, p3 = arm.w + (-.024, .028, -.016), web + (-.022, .028, .012)
        ring = np.array([arm.w + (.012, .034, .006), p1, (p1 + p3) / 2 + (-.018, .002, .002), p3, web + (.002, .020, .004), web + (.028, .004, .014),
                         (arm.w + web) / 2 + (.045, -.018, .006), arm.w + (.030, -.022, -.010), arm.w + (.010, -.036, .004)])
        q.append(spline(ring, 90))
    hi, lo = [], []
    for j, p in enumerate(q):
        off = r * .86 if j == 0 else r * .80
        for _ in range(14 if j == 0 else 40):
            d, n = field.at(p)
            p = p - unit(n) * np.clip(d - off, -.02, .02)[:, None]
            p[1:-1] = (p[:-2] + (4 if j == 0 else 1) * p[1:-1] + p[2:]) / (6 if j == 0 else 3)
        n_ = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
        hi.append(tube(spline(p, int(n_ / .0022)), r, 12, mat, up=(0, 0, 1)))
        lo.append(tube(spline(p, max(6, int(n_ / (step if j == 0 else step * .78)))), r * 1.08, seg if j == 0 else 4, mat, up=(0, 0, 1)))
    lo[0].chart = np.minimum((lo[0].a['t'][lo[0].F].mean(1) * 3).astype(int), 2) + 10       # shorter strips fill the picture better
    # knot on the inner upper side of the wrist, two short ends
    d = np.array([*knot, 0.0])
    K = arm.w + np.array([0, 0, .012]) + d * .045
    for _ in range(12):
        q_, n = field.at(K[None])
        K = K - unit(n)[0] * np.clip(q_[0] - r * 2.6, -.02, .02)
    n = unit(field.at(K[None])[1])[0]
    a = unit(arm.w - arm.E)
    a = unit(a - n * (a @ n))
    b = np.cross(n, a)
    s = np.linspace(0, TAU, 72, endpoint=False)
    T3 = np.stack([np.sin(s) + 2 * np.sin(2 * s), np.cos(s) - 2 * np.cos(2 * s), -np.sin(3 * s)], 1) * r * .62
    T3 = K + T3[:, :1] * a * .92 + T3[:, 1:2] * b + T3[:, 2:] * n * 1.1
    hi.append(tube(T3, r * .92, 10, mat, up=n, closed=True))
    lo.append(tube(T3[::4], r * 1.02, 4, mat, up=n, closed=True))
    for e, (x, y, L1) in enumerate(((.9, -1.0, .050), (-.4, -1.0, .040))):
        p = K + np.outer(np.linspace(.004, L1, 24), unit(a * x * .5 + np.array([.10, y, .15 * x])))
        for _ in range(10):
            q_, m_ = field.at(p)
            p = p + unit(m_) * np.clip(r * .9 - q_, -.004, .02)[:, None]
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        hi.append(tube(p, np.interp(np.arange(24), [0, 19, 23], [r * .92, r * .92, r * 1.5]), 10, mat, up=(0, 0, 1)))
        lo.append(tube(p[[0, 8, 16, 23]], np.array([1, 1, 1, 1.35]) * r, 4, mat, up=(0, 0, 1)))
    return surf.join(hi), surf.join(lo)


def ring(arm, t, off, r, mat='goldrope', n=90, low=(16, 4)):
    """Closed ring round the forearm"""
    m = arm.tube(t - .02, t + .02, off, nu=n, nv=5)
    uv = m.a['uv']
    k = np.abs(uv[:, 1] - .5) < .01
    o = np.argsort(uv[k][:, 0])
    P = m.V[k][o][:n]
    a = unit(arm.w - arm.E)
    P = P + a * (.0016 * np.sin(np.arange(len(P)) / len(P) * TAU * 2 + t * 9))[:, None]
    return tube(P, r, 12, mat, up=a, closed=True), tube(P[::max(1, len(P) // low[0])], r * 1.05, low[1], mat, up=a, closed=True)


def sleeve(arm, t1, seed, mat, inner, base=(.030, .016, .016, .020, .023), amp=.0065, n=9, t0=-.30):
    """End of the wide sleeve over the elbow half of the forearm"""
    R = Relief(1.0, 1.0, .004, wrap=True)
    rng = np.random.default_rng(seed)
    R.crumple(7, 5, amp * .7, seed, slant=.25)
    for k in range(n):
        x = (k + rng.uniform(-.2, .2)) / n
        R.ridge([(x, rng.uniform(.0, .25)), (x + rng.uniform(-.05, .09), .6), (x + rng.uniform(-.02, .14), 1.02)], rng.uniform(.035, .055), amp * rng.uniform(.7, 1.3) * (1 if k % 2 else -1), ends=(.35, .03), side=rng.uniform(-.5, .5))
    R.done(.005)
    m = arm.tube(t0, t1, base, nu=130, nv=140, mat=mat, relief=lambda u, v: R.at(u, v) * (1 + .5 * ss(.45, .15, v)))
    L = unit(arm.w - arm.E)
    uv = m.a['uv']
    m.V = m.V + L * (.006 * np.sin(uv[:, 0] * TAU + 1.0) * ss(.6, 1, uv[:, 1]))[:, None]    # the opening is not a perfect circle
    v = m.a['uv'][:, 1]
    m = surf.solid(surf.hem(m), .0032 + .0045 * ss(.985, .86, v), inner)
    k = (m.a['in'][m.F].mean(1) < .5) | (m.a['uv'][m.F, 1].min(1) > .62)                  # lining only near the opening
    m.F, m.m, m.chart, m.mat = m.F[k], m.m[k], m.chart[k], m.mat[k]
    return m


# ------------------------------------------------------------------ both couriers

def build(who):
    from . import bakery
    from .bakery import Part
    bakery.SIDES = NAMES
    arm = Arm()
    parts = []

    def add(name, hi, low, W=None, den=1.0, **k):
        lo = surf.light(hi, low) if np.isscalar(low) else low
        lo.W = W(lo.V) if callable(W) else (lo.W if W is None else W)
        if hi is not None and 'cv' not in hi.a:
            bakery.cavity(hi, 10)
        p = Part(name, lo, hi, den, **k)
        parts.append(p)
        parts.append(p.mirrored())
        return p
    ibis = who == 'ibis'
    h = hand(arm, cover=(1.62, 1.50, 1.50, 1.50, 1.50) if ibis else (9,) * 5)

    lo = surf.light(h, 1130)
    surf.carry(h, lo, ['dors', 'on'])
    lo = unwrap(lo, split(lo, arm))
    lo.W = np.where(lo.W < .015, 0, lo.W)
    bakery.cavity(h, 14)
    p = Part('hand', lo, h, 1.0, smooth=80, cage=.005, flat='low')
    parts += [p, p.mirrored()]
    if ibis:
        rl = Relief(1.0, 1.0, .004, wrap=True)
        rl.crumple(8, 7, .0022, 5, slant=.2)
        for k, y in enumerate((.70, .77, .84, .90, .95)):
            rl.ridge([(0, y), (.3, y + .02), (.6, y - .015), (1.0, y)], .020, -.0020 if k % 2 else .0018, ends=(0, 0))
        rl.done(.003)
        f = arm.tube(.34, 1.03, (.0040, .0036, .0034, .0032, .0030, .0022), nu=130, nv=130, mat='fore', relief=lambda u, v: rl.at(u, v))
    else:
        f = arm.tube(.84, 1.03, (.0036, .0034, .0022), nu=110, nv=50, mat='fore', relief=lambda u, v: .0012 * np.sin(v * 26 + 2 * np.sin(u * TAU)))
    add('fore', f, 190 if ibis else 90, arm.weigh, .92, cage=.010)
    skin = tailor.solid_sdf([(h.V, h.F, 0), (f.V, f.F, 0)], cell=.004, band=.035)
    chi, clo = cords(arm, skin, turns=3 if ibis else 2.2, r=.0050 if ibis else .0043)
    add('cord', chi, clo, lambda P: np.where((P[:, 2] < arm.w[2] - .012)[:, None], arm.near(P), arm.weigh(P)), .95, cage=.004, smooth=100)
    if ibis:
        for i, (t, o) in enumerate(((.835, .0055), (.600, .0062))):
            a, b = ring(arm, t, o, .0034)
            add('bangle%d' % i, a, b, arm.weigh, 1.0, cage=.004, metal=1.0, smooth=100)
        s = sleeve(arm, .485, 4, 'sleeve', 'sleeve_in')
        add('sleeve', s, 236, arm.weigh, .72, cage=.012, mask={'sleeve': 1.0, 'sleeve_in': .5}, dm={'sleeve_in': .45})
    else:
        def rl(u, v):
            q = np.abs((u + .42 * v) % 1.0 - .5)
            b = .0024 * (ss(.075, .045, v) + ss(.925, .955, v)) + .0022 * ss(.075, .060, q) - .0010 * np.exp(-((q - .082) / .008) ** 2)
            for y in (.18, .50, .82):                                                    # rivets
                b = b + .0024 * np.sqrt(np.clip(1 - ((q - .035) / .010) ** 2 - ((v - y) / .020) ** 2, 0, 1))
            return b
        b = arm.tube(.36, .90, (.0105, .0085, .0075, .0070, .0078), nu=170, nv=120, mat='bracer', relief=rl)
        add('bracer', surf.solid(surf.hem(b), .0045), 190, arm.weigh, 1.0, cage=.006)
        for i, (t, o) in enumerate(((.905, .0100), (.350, .0130))):
            a, c = ring(arm, t, o, .0030)
            add('bangle%d' % i, a, c, arm.weigh, .9, cage=.004, metal=1.0, smooth=100)
        s = sleeve(arm, .375, 9, 'sleeve', 'sleeve_in', base=(.034, .020, .022, .026, .010), amp=.0085, n=11)
        add('sleeve', s, 236, arm.weigh, .72, cage=.012, mask={'sleeve': 1.0, 'sleeve_in': .5}, dm={'sleeve_in': .45})
    parts[0].arm = arm
    return parts, arm


def both(arm, d):
    """{joint of the left arm: vector} -> both sides; rotation axes mirror as (x, -y, -z)"""
    o = {}
    for k, v in d.items():
        o[k + 'L'] = [round(float(x), 5) for x in v]
        o[k + 'R'] = [round(float(x), 5) for x in np.asarray(v) * (1, -1, -1)]
    return o


def flexes(arm):
    """Axis of every finger joint in the bind frame: a positive angle closes the finger"""
    return both(arm, arm.axis)


def sockets(arm):
    """gripL, gripR: centre of the closed hand; -z = along the forearm, y = thumb side"""
    k = np.mean([c[0] for c in arm.chain[1:]], 0)
    P = arm.w + (k - arm.w) * .82 + np.array([1.0, 0, 0]) * .031
    o = {}
    for s, m in (('L', 1), ('R', -1)):
        o['grip' + s] = {'j': NAMES.index('hand' + s), 'p': [round(float(x), 5) for x in P * (m, 1, 1)], 'q': [0, 0, 0, 1]}
    return o


def rot(a, deg):
    from .pose import rot as r
    return r(a, deg)


def wrap(arm, C, A, R, most=((0, 0, 0), (82, 100, 70), (88, 105, 0), (88, 105, 0), (88, 105, 0)), rf=(.0095, .0082, .0082, .0078, .0070), less=None):
    """Angles that close index to little finger round a handle: axis through C in direction A, radius R. {joint: degrees}"""
    A = unit(np.asarray(A, float))
    out = {}

    def gap(p, q, r, t0):
        t = np.linspace(t0, 1, 12)[:, None]
        P = p + (q - p) * t
        d = P - C
        return (np.linalg.norm(d - (d @ A)[:, None] * A, axis=1)).min() - R - r
    for k in range(1, 5):
        c = arm.chain[k]
        M, o = np.eye(3), c[0]
        for q in range(3 if k < 2 else 2):
            ax = arm.axis['%s%d' % (FINGER[k], q + 1)]
            top = most[k][q] if less is None else less.get('%s%d' % (FINGER[k], q + 1), most[k][q])
            ends = [c[q + 1]] if q < 2 and k < 2 else ([c[1]] if q == 0 else [c[2], c[3]])   # middle, ring and little finger: the two outer bones are one joint
            best = 0
            for g in np.arange(-10, top + .1, 1.0):
                r = M @ rot(ax, g)
                P = [o] + [o + r @ (e - c[q]) for e in ends]
                if min(gap(P[i], P[i + 1], rf[k], .4 if q and not i else 0) for i in range(len(P) - 1)) < -.0008 and g > -10:
                    break
                best = g
            out['%s%d' % (FINGER[k], q + 1)] = float(best)
            M = M @ rot(ax, best)
            o = o + M @ (c[q + 1] - c[q])
    return out


def thumb(arm, C, A, R, turn=112.0, high=.050, bend=1.0, rf=.0092):
    """Local rotations of the three thumb joints that lay the thumb round a handle: turn = how far its tip goes round (deg, 0 = side of the wrist, 90 = side of the palm),
    high = height of the tip along the handle over C"""
    from scipy.optimize import least_squares
    from scipy.spatial.transform import Rotation as Q
    c = arm.chain[0]
    A = unit(np.asarray(A, float))
    d = [unit(c[i + 1] - c[i]) for i in range(3)]
    L = [np.linalg.norm(c[i + 1] - c[i]) for i in range(3)]
    f = arm.axis['th3']                                                                  # hinge of the two outer joints
    f2 = unit(f - d[1] * (f @ d[1]))
    pad = [None, np.cross(f2, d[1]), np.cross(f, d[2])]
    z = unit(np.array([0, 0, 1.0]) - A * A[2])
    x = np.cross(A, z)

    def chain(q):
        r1 = Q.from_rotvec(q[:3]).as_matrix()
        r2 = r1 @ Q.from_rotvec(f2 * q[3]).as_matrix()
        r3 = r2 @ Q.from_rotvec(f * q[4]).as_matrix()
        p1 = c[0] + r1 @ d[0] * L[0]
        p2 = p1 + r2 @ d[1] * L[1]
        return r1, r2, r3, p1, p2, p2 + r3 @ d[2] * L[2]

    def err(q):
        r1, r2, r3, p1, p2, p3 = chain(q)
        e = []
        for a_, b_, r, n, ts in ((p1, p2, r2, pad[1], (.45, 1.0)), (p2, p3, r3, pad[2], (.5, .9))):
            for t in ts:
                p = a_ + (b_ - a_) * t - C
                p = p - A * (p @ A)
                D = np.linalg.norm(p)
                e.append((D - R - rf) / .0015)
                e.append(1.6 * (1 + (r @ n) @ p / D))
        p = p1 - C
        e.append(min(0, np.linalg.norm(p - A * (p @ A)) - R - rf) / .002)
        p = p3 - C
        e.append((math.degrees(math.atan2(p @ x, p @ z)) - turn) / 14)
        e.append((p @ A - high) / .008)
        tw = q[:3] @ d[0]
        e += list(q[:3] * .9) + [tw * .5, (q[3] - .35 * bend) * .9, (q[4] - .45 * bend) * .9]
        e += [max(0, q[3] - .95) * 9, max(0, -.15 - q[3]) * 9, max(0, q[4] - 1.2) * 9, max(0, -.2 - q[4]) * 9]
        return e
    q = min((least_squares(err, g) for g in ([0, .3, 0, .3, .3], [-.5, .5, -.2, .3, .4], [-.8, .8, .3, .2, .3])), key=lambda r: r.cost).x
    r1, r2, r3 = chain(q)[:3]
    return r1, r1.T @ r2, r2.T @ r3


def grips(arm):
    """Ready hands {name: {joint: rotation x y z w}} for both sides (local rotations against the bind pose): thin, handle, thick = closed round a handle of 12, 17, 24 mm
    radius that runs through the socket grip along (0, .97, -.24); pistol = the same with the index finger on the trigger; support = under a fore-end; open"""
    from scipy.spatial.transform import Rotation as Q
    C = np.array(sockets(arm)['gripL']['p'])
    A = (.0, .97, -.24)
    o = {}

    def turns(deg):
        return {k: rot(arm.axis[k], v) for k, v in deg.items()}

    def put(n, deg, th=None):
        t = turns(deg)
        if th is not None:
            t.update(th1=th[0], th2=th[1], th3=th[2])
        o[n] = {}
        for k, r in t.items():
            q = Q.from_matrix(r).as_quat()
            q = q if q[3] > 0 else -q
            o[n][k + 'L'] = [round(float(v), 5) for v in q]
            o[n][k + 'R'] = [round(float(v), 5) for v in q * (1, -1, -1, 1)]
    for n, r in (('thin', .012), ('handle', .017), ('thick', .024)):
        put(n, wrap(arm, C, A, r), thumb(arm, C, A, r))
    d = dict(wrap(arm, C, A, .017), in1=6.0, in2=24.0, in3=12.0)
    put('pistol', d, thumb(arm, C, A, .017, 84.0, .062, .25))
    B = (.10, .50, -.86)
    C2 = C + (.006, .004, .006)
    put('support', wrap(arm, C2, B, .024), thumb(arm, C2, B, .024, 60.0, .045, .4))
    put('open', dict(in1=-18.0, in2=-14.0, in3=-8.0, mi1=-20.0, mi2=-18.0, ri1=-22.0, ri2=-20.0, pi1=-24.0, pi2=-20.0, th3=-8.0))
    return o


def flat_frame(m, P, d):
    """Where a point of the arm lies in the flat coordinates of the light mesh, and the flat direction that belongs to the direction d there: (point, unit vector, sense of the picture)"""
    _, t, uv = native.Mesh(m.V, m.F).near(np.asarray(P, float)[None], .1)
    t = t[0]
    b = np.array([1 - uv[0].sum(), *uv[0]])
    o = b @ m.m[t]
    e1, e2 = m.V[m.F[t, 1]] - m.V[m.F[t, 0]], m.V[m.F[t, 2]] - m.V[m.F[t, 0]]
    q = np.linalg.lstsq(np.stack([e1, e2], 1), np.asarray(d, float), rcond=None)[0]
    f = q[0] * (m.m[t, 1] - m.m[t, 0]) + q[1] * (m.m[t, 2] - m.m[t, 0])
    return o, f / np.linalg.norm(f)


def paints(who, arm, parts):
    from . import mats as M
    from .paint import Art, BLACK, GOLD, INDIGO, RED, VIOLET
    P = {p.name: p for p in parts}
    low = P['hand'].low
    ibis = who == 'ibis'
    A = {}
    # gold thread on the back of the hand
    q = low.m.reshape(-1, 2)
    a = Art(*(q.min(0) - .01), *(q.max(0) + .01), px=.0005)
    k = arm.chain
    o, f = flat_frame(low, (k[2][0] + arm.w * .9 + k[3][0] * .2) / 2.1 + (-.02, 0, 0), (0, 0, -1.0))
    an = math.atan2(f[1], f[0])
    if ibis:
        a.sprig(*(o - f * .022), an, .052, n=4, bend=.25, w=.0016, leaf=.017, seed=6)
    else:
        a.plum(*(o - f * .026), an, .042, seed=4, w=.0018, leaf=.015, depth=2)
    A['hand'] = a.done()

    def box(n, chart=0, pad=.01):
        q = P[n].hi.m[P[n].hi.chart == chart].reshape(-1, 2)
        return (*(q.min(0) - pad), *(q.max(0) + pad))
    if ibis:
        b = box('fore')
        a = Art(*b, px=.0005)
        h = b[3] - b[1] - .02
        y = lambda t: b[1] + .01 + h * (t - .34) / .69
        for x in np.linspace(b[0] + .03, b[2] - .03, 5):
            a.sprig(x, y(.625), 1.35 + .35 * math.sin(x * 70), .040, n=4, bend=.5, w=.0017, leaf=.017, seed=int(x * 1000) % 97)
        A['fore'] = a.done()
    b = box('sleeve')
    a = Art(*b, px=.0006)
    w, h = b[2] - b[0], b[3] - b[1]
    if ibis:
        for i in range(4):                                                               # wave crests that rise from the edge, as on the sleeves of the courier
            x, z = b[0] + w * (.09 + .25 * i), 1 if i % 2 else -1
            a.fans(x, b[3] - .008, .042 if i % 2 else .034, 4, .0026)
            a.plume(x + .040 * z, b[3] - .044, .025, 8 if z < 0 else 172, .080, 4, .0056, .0025, z, 21 + i)
            a.plume(x - .012 * z, b[3] - .078, .016, 176 if z < 0 else 4, .055, 3, .0050, .0022, -z, 31 + i)
    else:
        a.plum(b[0] + w * .50, b[3] - .02, -1.7, .060, seed=11, w=.0030, leaf=.030, depth=1)
    A['sleeve'] = a.done()
    if not ibis:
        b = box('bracer')
        a = Art(*b, px=.0005)
        w, h = b[2] - b[0], b[3] - b[1]
        X, Y = lambda t: b[0] + w * t, lambda t: b[1] + h * t
        rng = np.random.default_rng(5)
        for x0, y0, x1, y1 in ((.10, .10, .34, .52), (.34, .52, .22, .92), (.34, .52, .58, .44), (.58, .44, .66, .08), (.58, .44, .80, .72), (.80, .72, .74, .94), (.80, .72, .97, .60)):
            n = 5                                                                        # cracks mended with gold
            L = [(X(x0 + (x1 - x0) * t) + rng.normal(0, .0025), Y(y0 + (y1 - y0) * t) + rng.normal(0, .0025)) for t in np.linspace(0, 1, n)]
            a.stroke(L, .0022, .0030, .0020, smooth=False)
        A['bracer'] = a.done()
    by = lambda c: A.get(c.part)

    def gloved(c):
        r = M.leather(*(((.031, .027, .029), (.17, .125, .085)) if ibis else blue), tile='hatch', rough=.66, amp=.00036, art=by, wear=.7)(c)
        g = c.get('glove')
        s = M.skin()(c)
        k = ss(.42, .55, g)
        n2, n3 = M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        seam, dart, edge = c.get('seam', 1.0), c.get('dart', 1.0), c.get('edge', -1.0)
        line = np.minimum(seam + .02 * ss(.45, .30, c.get('pos')), 1)
        st = ss(-.1, .3, np.sin(c.P[:, 2] * 1900 + c.P[:, 1] * 900))                       # stitches
        z = ss(.0011, .0005, np.abs(line - .0016)) * st * .7
        C = M.mix(r['c'], (.10, .075, .055) if ibis else (.33, .22, .09), z)
        z = ss(.0012, .0006, np.abs(dart - .0002)) * (.35 + .65 * st) * ss(.1, .5, c.get('fade'))
        C = M.mix(C, (.30, .20, .085) if ibis else (.55, .34, .12), z * .8)
        z = ss(.0014, .0006, np.abs(edge + .0030))
        C = M.mix(C, (.42, .27, .11), z * ss(.2, .4, n2) * (1.0 if ibis else 0))
        # skin
        nail = c.get('nail')
        sc, sr = s['c'], s['r']
        sc = M.mix(sc, (.50, .20, .14), c.get('tip') * .55)
        sc = M.mix(sc, (.66, .42, .33), nail * .75)
        sr = sr * (1 - nail) + .32 * nail
        sc = sc * (1 - .5 * ss(.0045, .0, edge) * (1 - k))[:, None]
        if not ibis:                                                                     # tan leather on the finger ends
            t = ss(2.18, 2.26, c.get('pos') + .03 * (n3 - .5)) * ss(.3, .5, c.get('on'))
            tl = M.leather((.200, .108, .052), (.38, .235, .120), tile='scratch', rough=.70, amp=.0003)(c)
            C = M.mix(C, tl['c'], t)
            C = M.mix(C, (.52, .30, .135), ss(.05, .02, np.abs(c.get('pos') - 2.20)) * ss(.3, .5, c.get('on')) * ss(.2, .4, n2))
        gs = s['g'] * (1 - k)[:, None] + r['g'] * k[:, None]
        return dict(c=M.mix(sc, C, k), r=np.clip(sr * (1 - k) + r['r'] * k, .2, 1), g=gs)

    def forearm(c):
        a = M.leather((.029, .026, .028), (.17, .125, .085), tile='hatch', rough=.68, amp=.00050, wear=.9)(c)
        b = M.cloth(BLACK, relief='maze', amp=.0007, hem=0, art=by, dirt=0)(c)
        t = c.get('t')
        k = ss(.605, .615, t) * ss(.832, .822, t)
        n1 = M.T('n1').at(*c.m.T)
        red = ss(.52, .66, M.T('streak').at(c.m[:, 0] * 1.2, c.m[:, 1] * .5)) * .75
        B = M.mix(b['c'], np.array((.22, .018, .020)), red * (b['c'][:, 0] < .25))
        return dict(c=M.mix(a['c'], B, k), r=a['r'] * (1 - k) + b['r'] * k, g=a['g'] * (1 - k)[:, None] + b['g'] * k[:, None])

    def rope(c):
        m = M.metal(rough=.40)(c)
        x, y = c.m.T
        r = .0034
        q = lambda x, y: np.sqrt(np.clip(1 - (((y / .0085 + x / (TAU * r)) % 1) * 2 - 1) ** 2, 0, 1))
        z = q(x, y)
        m['c'] = M.mix(m['c'], (.10, .05, .02), (1 - z) * .75)
        m['g'] = M.slope(q, c.m, .0004) * .0011
        return m
    blue = (.031, .030, .050), (.145, .130, .170)                                         # cloth and leather as on the couriers themselves
    ind = dict(base=np.array(INDIGO) * 1.10, top=(.070, .067, .124), worn=(.150, .140, .186))
    cord = M.cord((.27, .021, .018), .0050, .0150, kind='braid', amp=.0021) if ibis else M.cord(np.array(VIOLET) * (.80, 1.15, .72), .0043, .0125, kind='braid', amp=.0018)
    return {'hand': gloved, 'fore': forearm if ibis else M.leather(*blue, tile='hatch', rough=.66, amp=.00050, wear=.9), 'cord': cord, 'goldrope': rope,
            'sleeve': M.cloth(BLACK, relief='maze', amp=.0008, hem=.0050, art=by, dirt=0) if ibis else M.cloth(relief='grain', amp=.0006, scale=1.1, hem=.0050, art=by, dirt=0, contrast=.40, groove=.78, wear=.45, **ind),
            'sleeve_in': M.cloth((.014, .0125, .0145) if ibis else (.017, .017, .034), relief='maze' if ibis else 'fine', amp=.0005, hem=.0036, dirt=0),
            'bracer': M.leather((.090, .066, .053), (.215, .158, .116), tile='tool', rough=.60, amp=.0006, art=by, hem=.0040, wear=.4)}
