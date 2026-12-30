"""Building kit for Whitebell Pass: timber frames, curved tiled roofs, railings, stone work, snow, ropes, cliffs, pines.

Kit collects triangles with explicit normals in GAME coordinates, grouped by part and material, and turns them into
objects at the end. Wood and metal pieces are mapped onto the trim sheets of ff_whitebell_tex (grain along u), so worn
edges, gilding and carvings cost no geometry. Only faces a player can see are made.
"""
import math, os
import numpy as np
import bpy
from ff import geo, mat
from ff_whitebell_tex import LAC, DECO, MET, ROWS, cell

UP = np.array([0, 1.0, 0])


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


# ------------------------------------------------------------------ noise in space

def _hash(x, y, z, seed):
    with np.errstate(over='ignore'):
        h = x.astype(np.uint32) * np.uint32(374761393) + y.astype(np.uint32) * np.uint32(668265263) + z.astype(np.uint32) * np.uint32(2246822519) + np.uint32((seed * 3266489917) & 0xffffffff)
        h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
        h = (h ^ (h >> np.uint32(16))) * np.uint32(2654435761)
        h ^= h >> np.uint32(15)
    return h.astype(np.float64) / 4294967296.0


def vnoise(p, f=1.0, seed=0):
    """smooth value noise -1..1"""
    q = np.asarray(p, float) * f + 1000.0
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * t * (t * (t * 6 - 15) + 10)
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2])
                r = r + w * _hash(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, seed)
    return r * 2 - 1


def fbm(p, f=1.0, oc=4, seed=0, gain=.5):
    r, a, tot = 0, 1.0, 0
    for o in range(oc):
        r = r + a * vnoise(p, f * 2.03 ** o, seed + o * 17)
        tot += a
        a *= gain
    return r / tot


def ridged(p, f=1.0, oc=4, seed=0, gain=.5):
    r, a, tot = 0, 1.0, 0
    for o in range(oc):
        r = r + a * (1 - np.abs(vnoise(p, f * 2.07 ** o, seed + o * 13)) * 1.6)
        tot += a
        a *= gain
    return r / tot


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ collector

MOSS = np.array([.95, 1.0, .82])
TOSUN = None                                  # direction of the sun, set by the scene


def rim(n, share, most=.95):
    """tint of a worn edge so that it looks `share` as bright as the slab beside it, whichever way it turns: no glittering lines, no black ones"""
    e = .35 + 1.3 * np.clip(np.asarray(n, float) @ unit(TOSUN), 0, 1)
    return np.clip(share / e, .10, most)


class Kit:
    def __init__(s, seed=7):
        s.parts, s.tags, s.part, s.R, s.t, s.k = {}, {}, 'misc', None, None, 1.0
        s.rng = np.random.default_rng(seed)
        s.tint = np.ones(3)
        s.cov = 0.0

    def on(s, part, **tags):
        s.part = part
        s.tags.setdefault(part, {}).update(tags)
        return s

    def frame(s, pos=(0, 0, 0), yaw=0.0, k=1.0, tilt=(0, 0)):
        """local frame for the following pieces: x right, z towards the viewer after a turn of yaw degrees (left positive)"""
        a, b, c = math.radians(yaw), math.radians(tilt[0]), math.radians(tilt[1])
        Ry = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
        Rz = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
        s.R, s.t, s.k = Ry @ Rx @ Rz, np.asarray(pos, float), k
        return s

    def world(s):
        s.R = s.t = None
        s.k = 1.0
        return s

    def add(s, m, P, N, U, C=None, W=None):
        """P, N (n, 3), U (n, 2): triangle corners, counter-clockwise from outside. C = tint rgb + cover, W = wind"""
        P, N, U = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3), np.asarray(U, float).reshape(-1, 2)
        n = len(P)
        N = np.broadcast_to(N, (n, 3))
        assert len(U) == n and n % 3 == 0, (n, len(U))
        if s.R is not None:
            P, N = P * s.k @ s.R.T + s.t, N @ s.R.T
        c = np.empty((n, 4))
        c[:, :3], c[:, 3] = s.tint, s.cov
        if C is not None:
            C = np.asarray(C, float)
            C = np.broadcast_to(C, (n, C.shape[-1])) if C.ndim == 1 else C.reshape(n, -1)
            if C.shape[1] == 1:
                c[:, 3] = C[:, 0]
            else:
                c[:, :3] = c[:, :3] * C[:, :3]
                if C.shape[1] == 4:
                    c[:, 3] = C[:, 3]
        s.parts.setdefault((s.part, m), []).append((P, N, U, c, np.zeros(n) if W is None else np.broadcast_to(np.asarray(W, float).ravel(), (n,))))
        return s

    def quads(s, m, P, N, U, C=None, W=None):
        """(k, 4, 3) corners"""
        i = [0, 1, 2, 0, 2, 3]
        P, U = np.asarray(P, float).reshape(-1, 4, 3), np.asarray(U, float).reshape(-1, 4, 2)
        N = np.asarray(N, float)
        N = np.broadcast_to(N, P.shape) if N.ndim == 1 else (np.repeat(N[:, None], 4, 1) if N.shape == (len(P), 3) else N.reshape(-1, 4, 3))
        f = lambda a, d: None if a is None else (np.asarray(a, float) if np.ndim(a) < 2 else np.asarray(a, float).reshape(-1, 4, d)[:, i])
        return s.add(m, P[:, i], N[:, i], U[:, i], f(C, np.shape(C)[-1] if C is not None else 0), None if W is None else np.asarray(W, float).reshape(-1, 4)[:, i])

    def surf(s, m, P, U, N=None, C=None, W=None, flip=False, wrap=False):
        """grid of points (a, b, 3); front side = d/da x d/db (flip turns it). wrap closes the first axis for the normals"""
        P = np.asarray(P, float)
        if N is None:
            Q = np.concatenate([P[-2:-1], P, P[1:2]], 0) if wrap else P
            da = np.gradient(Q, axis=0)[1:-1] if wrap else np.gradient(P, axis=0)
            N = unit(np.cross(da, np.gradient(P, axis=1)))
            if flip:
                N = -N
        U = np.asarray(U, float)

        def g(a):
            if a is None or np.ndim(a) < 2:
                return a
            a = np.asarray(a, float)
            a = a[..., None] if a.ndim == 2 else a
            q = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], 2)
            if flip:
                q = q[:, :, ::-1]
            return q.reshape(-1, 4, a.shape[-1])
        return s.quads(m, g(P), g(N), g(U), g(C), None if W is None else g(W)[..., 0])

    # ---- sub-assemblies

    def record(s, fn):
        old = (s.parts, s.R, s.t, s.k, s.tint, s.cov, s.part)
        s.parts, s.R, s.t, s.k, s.tint, s.cov, s.part = {}, None, None, 1.0, np.ones(3), 0.0, 'rec'
        fn()
        r = [(m, *[np.concatenate([q[i] for q in l]) for i in range(5)]) for (_, m), l in s.parts.items()]
        s.parts, s.R, s.t, s.k, s.tint, s.cov, s.part = old
        return r

    def put(s, rec, pos=(0, 0, 0), yaw=0.0, k=1.0, tint=None, shift=True, tilt=(0, 0), scale=None):
        """instance of a recorded assembly; shift slides the wood grain so copies differ"""
        old = (s.R, s.t, s.k)
        s.frame(pos, yaw, k, tilt)
        du = s.rng.random() if shift else 0
        for m, P, N, U, C, W in rec:
            u = U + [du, 0] if m.startswith('lac') else U
            c = C.copy()
            if tint is not None:
                c[:, :3] *= tint
            t0 = s.tint
            s.add(m, P if scale is None else P * scale, N if scale is None else unit(N / np.asarray(scale)), u, c, W)
            s.tint = t0
        s.R, s.t, s.k = old
        return s

    # ---- output

    def objects(s, mats):
        out = []
        for (part, m), l in s.parts.items():
            P, N, U, C, W = (np.concatenate([q[i] for q in l]) for i in range(5))
            a, b, c = P[0::3], P[1::3], P[2::3]
            fn = np.cross(b - a, c - a)
            keep = np.linalg.norm(fn, axis=1) > 1e-9
            # winding follows the given normals
            sm = N[0::3] + N[1::3] + N[2::3]
            bad = (fn * sm).sum(1) < 0
            ix = np.arange(len(P)).reshape(-1, 3)
            ix[bad] = ix[bad][:, ::-1]
            ix = ix[keep].ravel()
            if len(ix):
                out.append(soup('%s_%s' % (part, m), P[ix], N[ix], U[ix], C[ix], W[ix], mats[m], s.tags.get(part, {})))
        return out

    def count(s):
        r = {}
        for (part, m), l in s.parts.items():
            r[part] = r.get(part, 0) + sum(len(q[0]) for q in l) // 3
        return r

    # ------------------------------------------------------------ timber

    def beam(s, a, b, w, h, strip='beam', m='lac', skip='', ends='', up=(0, 1, 0), tint=None, u0=None, cov=None):
        """bar from a to b, w wide, h high, grain along it. skip: any of l r t b (sides), ends: any of s e (end faces, gilded medal when upper case)"""
        a, b = np.asarray(a, float), np.asarray(b, float)
        L = np.linalg.norm(b - a)
        t = (b - a) / L
        r = unit(np.cross(t, np.asarray(up, float)))
        q = np.cross(r, t)
        c = cell(LAC, strip) if m == 'lac' else cell(DECO if m == 'deco' else MET, strip)
        u0 = s.rng.random() if u0 is None else u0
        R, Q = r * w / 2, q * h / 2
        P, N, U = [], [], []
        full = m == 'lac' or strip in ('rope', 'silk')
        uu = (u0, u0 + L / 2.0) if full else (c[0], c[2])
        for k, n, A, B in (('r', r, R, Q), ('l', -r, -R, Q), ('t', q, Q, -R), ('b', -q, -Q, R)):
            if k in skip:
                continue
            lo, hi = A - B, A + B
            P.append([a + lo, b + lo, b + hi, a + hi])
            N.append(n)
            U.append([(uu[0], c[1]), (uu[1], c[1]), (uu[1], c[3]), (uu[0], c[3])])
        C = None
        if tint is not None or cov is not None:
            C = np.array([*(np.ones(3) if tint is None else np.broadcast_to(tint, 3)), s.cov if cov is None else cov])
        if P:
            s.quads(m, P, np.array(N), U, C)
        for k, p, n in (('s', a, -t), ('e', b, t)):
            if k in ends or k.upper() in ends:
                g = k.upper() in ends
                sg = 1 if k == 'e' else -1
                e = [p - R * sg - Q, p + R * sg - Q, p + R * sg + Q, p - R * sg + Q]
                d = cell(MET, 'medal') if g else cell(LAC, 'field')
                if not g:
                    d = (u0, d[1] + .1, u0 + w / 2, d[1] + .1 + h / 2)
                s.quads('met' if g else 'lac', [e], n, [[(d[0], d[1]), (d[2], d[1]), (d[2], d[3]), (d[0], d[3])]], None if g else C)
        return s

    def post(s, x, z, y0, y1, w, d=None, strip='beam', skip='', **k):
        return s.beam((x, y0, z), (x, y1, z), w, d or w, strip, skip=skip, up=(0, 0, 1), **k)

    def sleeve(s, a, t, w, h, L, th=.012, end=True, up=(0, 1, 0), skip=''):
        """gilded cap around the end of a bar: a = end point, t = direction of the bar towards that end"""
        a, t = np.asarray(a, float), unit(t)
        c = cell(MET, 'plate')
        i = s.rng.integers(5)
        du = (c[2] - c[0]) / 5
        c = (c[0] + du * i, c[1], c[0] + du * (i + 1), c[3])
        b = a - t * L
        e = a + t * th
        r = unit(np.cross(t, np.asarray(up, float)))
        q = np.cross(r, t)
        R, Q = r * (w / 2 + th), q * (h / 2 + th)
        P, N, U = [], [], []
        for k, n, A, B in (('r', r, R, Q), ('l', -r, -R, Q), ('t', q, Q, -R), ('b', -q, -Q, R)):
            if k in skip:
                continue
            P.append([b + A - B, e + A - B, e + A + B, b + A + B])
            N.append(n)
            U.append([(c[0], c[1]), (c[2], c[1]), (c[2], c[3]), (c[0], c[3])])
        s.quads('met', P, np.array(N), U)
        if end:
            d = cell(MET, 'medal')
            s.quads('met', [[e - R - Q, e + R - Q, e + R + Q, e - R + Q]], t, [[(d[0], d[1]), (d[2], d[1]), (d[2], d[3]), (d[0], d[3])]])
        return s

    def lathe(s, m, prof, c=(0, 0, 0), seg=16, uv=None, tile=None, angle=40, tint=None, cov=None, rep=1, mirror=False, a0=0.0, a1=360.0, turn=0.0):
        """turned piece, profile from bottom to top [(r, y)...]. uv = cell (u around rep times, v along the profile) or tile = metres per tile"""
        pr = np.asarray(prof, float)
        n = len(pr)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        g = unit(np.diff(pr, axis=0))
        fn = np.stack([g[:, 1], -g[:, 0]], 1)                                           # outward normal of each profile piece
        lo, hi = fn.copy(), fn.copy()                                                  # normals at the lower and upper end of each piece
        for i in range(n - 2):
            if (fn[i] * fn[i + 1]).sum() > math.cos(math.radians(angle)):
                lo[i + 1] = hi[i] = unit(fn[i] + fn[i + 1])
        th = np.radians(np.linspace(a0, a1, seg + 1) + turn)
        S, K = np.sin(th), np.cos(th)
        f = np.linspace(0, 1, seg + 1)
        if tile:
            U = f * max(1, round(2 * math.pi * pr[:, 0].max() / tile)) if a1 - a0 > 359 else f * 2 * math.pi * pr[:, 0].max() / tile * (a1 - a0) / 360
            V = d / tile
        else:
            q = (f * rep) % 1.0000001 if not mirror else 1 - np.abs(((f * rep) % 1.0000001) * 2 - 1)
            full = uv[2] - uv[0] > .98
            U = f * rep if full and not mirror else uv[0] + (uv[2] - uv[0]) * q
            V = uv[1] + (uv[3] - uv[1]) * d / d[-1]
        P, N, T = [], [], []
        c = np.asarray(c, float)
        for i in range(n - 1):
            A = np.stack([pr[i, 0] * S, np.full_like(S, pr[i, 1]), pr[i, 0] * K], 1) + c
            B = np.stack([pr[i + 1, 0] * S, np.full_like(S, pr[i + 1, 1]), pr[i + 1, 0] * K], 1) + c
            nA = np.stack([lo[i, 0] * S, np.full_like(S, lo[i, 1]), lo[i, 0] * K], 1)
            nB = np.stack([hi[i, 0] * S, np.full_like(S, hi[i, 1]), hi[i, 0] * K], 1)
            uA, uB = np.stack([U, np.full_like(U, V[i])], 1), np.stack([U, np.full_like(U, V[i + 1])], 1)
            P.append(np.stack([A[:-1], A[1:], B[1:], B[:-1]], 1))
            N.append(np.stack([nA[:-1], nA[1:], nB[1:], nB[:-1]], 1))
            T.append(np.stack([uA[:-1], uA[1:], uB[1:], uB[:-1]], 1))
        C = None if tint is None and cov is None else np.array([*(np.ones(3) if tint is None else np.broadcast_to(tint, 3)), s.cov if cov is None else cov])
        return s.quads(m, np.concatenate(P), np.concatenate(N), np.concatenate(T), C)

    def join(s, y, seg, halves, w, r):
        """where along the grain the shaft of a column goes over into its foot without a visible seam: offsets for shaft and foot"""
        f = os.path.join(mat.OUT, 'sub/court/lac_a.jpg')
        if not hasattr(s, 'lac') and os.path.exists(f):
            from PIL import Image
            s.lac = np.asarray(Image.open(f).convert('RGB').resize((256, 1024), Image.BOX), np.float32) / 255
        o, n = s.rng.random(), max(1, round(2 * np.pi * r / 2))
        if not hasattr(s, 'lac'):
            return o, o
        t = np.linspace(0, 1, 97)
        v = np.interp(t, np.linspace(0, 1, seg + 1), w)
        c, k = cell(LAC, 'field'), cell(LAC, 'skirt')
        at = lambda u, v: s.lac[np.clip(((1 - v) * 1024).astype(int), 0, 1023), ((u % 1) * 256).astype(int) % 256]
        a = np.stack([at(np.full(97, i / 128), c[1] + (c[3] - c[1]) * v) for i in range(128)])      # rings of the shaft
        b = np.stack([at(t * n + i / 64, np.full(97, k[3] - .004)) for i in range(64)])             # rings of the foot
        e = np.abs(a[:, None] - b[None]).mean((2, 3)) + .8 * np.maximum(a.max(-1) - .30, 0).mean(1)[:, None]
        i, j = np.unravel_index(s.rng.choice(np.argsort(e, None)[:10]), e.shape)
        return i / 128 - y / 2, j / 64

    def column(s, x, z, y0, y1, r, seg=20, rings=3, skirt=.46, top=True, taper=.94, tint=None, halves=4):
        """round lacquered column: gold remains at the foot, gilded band under the beams"""
        c = cell(LAC, 'field')
        th = np.linspace(0, 2 * np.pi, seg + 1)
        S, K = np.sin(th), np.cos(th)
        w = 1 - np.abs(((np.linspace(0, 1, seg + 1) * halves / 2) % 1.0000001) * 2 - 1)      # mirrored around, closes without a seam
        off, foot = s.join(y0 + skirt, seg, halves, w, r)
        ys = np.concatenate([[y0 + skirt], np.linspace(y0 + skirt, y1, rings + 1)[1:]])
        rr = lambda y: r * (1 - (1 - taper) * ((y - y0) / (y1 - y0)) ** 1.5)
        n = np.stack([S, np.zeros_like(S), K], 1)
        C = None if tint is None else np.array([*np.broadcast_to(tint, 3), 0])
        P = np.stack([np.stack([x + rr(y) * S, np.full_like(S, y), z + rr(y) * K], 1) for y in ys], 0)
        U = np.stack([np.stack([np.full_like(w, off + y / 2), c[1] + (c[3] - c[1]) * w], 1) for y in ys], 0)
        s.surf('lac', P, U, np.broadcast_to(n, P.shape), C, flip=True)
        k = cell(LAC, 'skirt')
        P = np.stack([np.stack([x + rr(y) * S, np.full_like(S, y), z + rr(y) * K], 1) for y in (y0, y0 + skirt)], 0)
        a = np.linspace(0, max(1, round(2 * np.pi * r / 2)), seg + 1) + foot
        U = np.stack([np.stack([a, np.full_like(a, v)], 1) for v in (k[1], k[3])], 0)
        s.surf('lac', P, U, np.broadcast_to(n, P.shape), C, flip=True)
        return s

    # ------------------------------------------------------------ stone

    def stone(s, lo, hi, m='slate', tile=2.0, bev=.018, skip='y', tint=None, cov=0.0, off=None, jit=0.0, rot=0):
        """dressed block with rounded arrises. skip = hidden faces among x X y Y z Z (lower case = negative side)"""
        a, b = np.minimum(lo, hi).astype(float), np.maximum(lo, hi).astype(float)
        if jit:
            a, b = a + s.rng.uniform(0, jit, 3), b - s.rng.uniform(0, jit, 3)
        e = min(bev, .4 * (b - a).min())
        free = off is None
        off = s.rng.random(2) if off is None else np.asarray(off, float)
        ax = {'x': (0, -1), 'X': (0, 1), 'y': (1, -1), 'Y': (1, 1), 'z': (2, -1), 'Z': (2, 1)}
        faces = [f for f in ax if f not in skip]
        pj = {0: lambda p, sg: np.stack([-p[..., 2] * sg, p[..., 1]], -1), 1: lambda p, sg: np.stack([p[..., 0], -p[..., 2] * sg], -1), 2: lambda p, sg: np.stack([p[..., 0] * sg, p[..., 1]], -1)}
        P, N, U = [], [], []

        maps = {}
        if m == 'ashlar' and free:
            box = np.array([(x, y, z) for x in (a[0], b[0]) for y in (a[1], b[1]) for z in (a[2], b[2])])
            for f in faces:
                q = pj[ax[f][0]](box, ax[f][1])
                maps[f] = one_block(s.rng, q.min(0), q.max(0), tile)

        def uvof(f, p):
            if f in maps:
                return maps[f](pj[ax[f][0]](p, ax[f][1]))
            u = pj[ax[f][0]](p, ax[f][1]) / tile
            if rot % 2:
                u = u[..., ::-1] * [1, -1]
            return u + off
        ins = {}
        for f in faces:                                                                 # flat faces, set back from the free edges
            i, sg = ax[f]
            j, k = [q for q in range(3) if q != i]
            L = {}
            for q in (j, k):
                nm = 'xyz'[q]
                L[q] = (a[q] + (e if nm in faces else 0), b[q] - (e if nm.upper() in faces else 0))
            c = np.zeros((4, 3))
            c[:, i] = b[i] if sg > 0 else a[i]
            c[:, j] = [L[j][0], L[j][1], L[j][1], L[j][0]]
            c[:, k] = [L[k][0], L[k][0], L[k][1], L[k][1]]
            nr = np.zeros(3)
            nr[i] = sg
            ins[f] = c
            P.append(c); N.append(np.tile(nr, (4, 1))); U.append(uvof(f, c))
        for x in range(len(faces)):                                                    # edges between two visible faces
            for y in range(x + 1, len(faces)):
                f, g = faces[x], faces[y]
                (i, si), (j, sj) = ax[f], ax[g]
                if i == j:
                    continue
                k = 3 - i - j
                nm = 'xyz'[k]
                l0, l1 = a[k] + (e if nm in faces else 0), b[k] - (e if nm.upper() in faces else 0)
                p = np.zeros((4, 3))
                p[:, k] = [l0, l1, l1, l0]
                p[:2, i], p[2:, i] = (b[i] if si > 0 else a[i]), (b[i] - e if si > 0 else a[i] + e)
                p[:2, j], p[2:, j] = (b[j] - e if sj > 0 else a[j] + e), (b[j] if sj > 0 else a[j])
                n = np.zeros((4, 3))
                n[:2, i], n[2:, j] = si, sj
                P.append(p); N.append(n); U.append(uvof(f, p))
        T = np.ones(3) if tint is None else np.broadcast_to(np.asarray(tint, float), 3)
        P, N, U = np.array(P), np.array(N), np.array(U)
        C = np.empty(P.shape[:2] + (4,))
        C[..., :3], C[..., 3] = T, cov
        s.quads(m, P, N, U, C)
        cs = [(x, y, z) for x in 'xX' for y in 'yY' for z in 'zZ' if x in faces and y in faces and z in faces]
        for t in cs:                                                                    # corners
            q, n = np.zeros((3, 3)), np.zeros((3, 3))
            for r, f in enumerate(t):
                for i, g in enumerate(t):
                    v = b[i] if ax[g][1] > 0 else a[i]
                    q[r, i] = v if g == f else v - ax[g][1] * e
                n[r, ax[f][0]] = ax[f][1]
            s.add(m, q, n, uvof(t[0], q), np.array([*T, cov]))
        return s

    def wall(s, a, b, y0, y1, m='ashlar', tile=3.0, nx=1, ny=1, tint=None, cov=0.0, batter=0.0, off=None):
        """flat masonry between two points on the ground (front side on the left when walking from a to b is hidden: front = right hand)"""
        a, b = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float)
        L = np.linalg.norm(b - a)
        t = (b - a) / L
        n = np.cross(t, UP)
        off = s.rng.random(2) if off is None else off
        g = np.linspace(0, 1, nx + 1)
        h = np.linspace(0, 1, ny + 1)
        P = np.array([[a + t * L * u + UP * (y0 + (y1 - y0) * v) - n * batter * v * (y1 - y0) for v in h] for u in g])
        U = np.array([[(L * u / tile + off[0], (y0 + (y1 - y0) * v) / tile + off[1]) for v in h] for u in g])
        c = np.array([*(np.ones(3) if tint is None else np.broadcast_to(tint, 3)), cov])
        nn = unit(n + UP * batter)
        return s.surf(m, P, U, np.broadcast_to(nn, P.shape), np.broadcast_to(c, P.shape[:2] + (4,)))

    def panel(s, O, U, V, poly, e=.016, m='slate', tile=2.0, off=None, tint=None, joint=(.30, .33, .24), slope=(0, 0), out=0.0, cov=0.0, rot=0, drop=1.0, chip=0.0, sides=None, crease=False):
        """One stone of a pavement or wall: convex outline poly (n, 2) in the plane O + u U + v V (front = U x V), worn round towards the joints.
        sides = which edges get their worn rim (all when None), joint = tint at the bottom of the joint, slope = tilt of the face, out = stands proud by so many metres, chip = chance of a broken corner,
        crease = rims of paving that shine like the slab, so that thin joints far away do not break up into dashes, and lie level under a puddle; joint = how bright the upper and the lower rim look beside the slab"""
        O, U, V = (np.asarray(x, float) for x in (O, U, V))
        N = np.cross(U, V)
        p = np.asarray(poly, float)
        lip, joint = joint, (.26, .28, .22) if crease else joint
        if chip and s.rng.random() < chip:                                              # break a corner off
            i = s.rng.integers(len(p))
            a, b = p[i - 1] - p[i], p[(i + 1) % len(p)] - p[i]
            la, lb = np.linalg.norm(a), np.linalg.norm(b)
            q1, q2 = p[i] + a / la * min(s.rng.uniform(.03, .13), la * .3), p[i] + b / lb * min(s.rng.uniform(.03, .13), lb * .3)
            p = np.concatenate([p[:i], [q1, q2], p[i + 1:]])
            k = np.array([q1, poly[i], q2], float)
            s.add(m, O + k[:, :1] * U + k[:, 1:] * V + N * (out - e * 1.4), N, k / tile, [*joint, 0])
        n = len(p)
        d = unit(np.roll(p, -1, 0) - p)
        nn = np.stack([-d[:, 1], d[:, 0]], 1)                                           # inward normals of the edges
        n0 = np.roll(nn, 1, 0)
        q = p + e * (nn + n0) / np.maximum(1 + (nn * n0).sum(1, keepdims=True), .3)
        c = p.mean(0)
        h = lambda x: out + (x - c) @ np.asarray(slope, float)
        T = np.ones(3) if tint is None else np.broadcast_to(np.asarray(tint, float), 3)
        whole = one_block(s.rng, p.min(0), p.max(0), tile) if m == 'ashlar' and off is None else None
        off = s.rng.random(2) if off is None else np.asarray(off, float)

        def uv(x):
            if whole is not None:
                return whole(x)
            u = x / tile
            if rot % 2:
                u = u[..., ::-1] * [1, -1]
            if rot > 1:
                u = -u
            return u + off
        W = lambda x, y: O + x[..., :1] * U + x[..., 1:] * V + np.asarray(y)[..., None] * N
        top = unit(N - U * slope[0] - V * slope[1])
        ix = [j for i in range(1, n - 1) for j in (0, i, i + 1)]
        P = W(q, h(q))
        s.add(m, P[ix], top, uv(q)[ix], [*T, cov])
        r, r2 = np.roll(p, -1, 0), np.roll(q, -1, 0)
        o3 = -(nn[:, :1] * U + nn[:, 1:] * V)
        nl = unit(o3 * .09 + top) if crease else unit(o3 * .85 + N * .55)
        low = np.full(n, (0 if crease else out) - e * drop)                               # neighbours in a pavement meet in one line, whatever their height
        Q = np.stack([W(p, low), W(r, low), W(r2, h(r2)), P], 1)
        nu = np.broadcast_to(top, nl.shape)
        Nn = np.stack([nl, nl, nu, nu], 1)
        J = T * np.asarray(joint, float)
        C = np.empty((n, 4, 4))
        C[:, :2, :3], C[:, 2:, :3], C[..., 3] = J, T, cov
        if crease:
            C[:, :2, :3], C[:, 2:, :3] = (T * MOSS * rim(nl, lip[1])[:, None])[:, None], (T * rim(nu, lip[0])[:, None])[:, None]
        k = slice(None) if sides is None or len(p) != len(poly) else list(sides)
        s.quads(m, Q[k], Nn[k], uv(np.stack([p, r, r2, q], 1))[k], C[k])
        return s

    def backing(s, quads, N, tint=.12):
        """dark mortar behind single stones, so that no daylight comes through a joint"""
        old = s.part
        s.on('back', lm='none', fl=0)
        q = np.asarray(quads, float).reshape(-1, 4, 3)
        s.quads('ashlar', q, np.asarray(N, float), np.tile(np.array([(.3, .3), (.32, .3), (.32, .32), (.3, .32)]), (len(q), 1, 1)), [tint, tint, tint * .92, 0])
        s.on(old)
        return s

    def arch_backing(s, z, sg, x0, x1, y0, top, arches, d=.045, n=44):
        """backing of a wall in the plane z with round openings (cx, cy, r); sg = side it is seen from, top = height or function of x"""
        xs = np.linspace(x0, x1, n + 1)
        for cx, cy, r in arches:
            xs = np.concatenate([xs, cx + r * np.cos(np.linspace(0, np.pi, 13))])
        xs = np.unique(np.round(xs, 3))
        z = z - sg * d
        f = (lambda x: top) if not callable(top) else top
        Q = []
        for a, b in zip(xs[:-1], xs[1:]):
            lo = [y0, y0]
            for cx, cy, r in arches:
                if abs((a + b) / 2 - cx) < r:
                    lo = [cy + math.sqrt(max(r * r - (x - cx) ** 2, 0)) for x in (a, b)]
            q = [(a, lo[0], z), (b, lo[1], z), (b, float(f(b)), z), (a, float(f(a)), z)]
            Q.append(q if sg > 0 else [q[1], q[0], q[3], q[2]])
        return s.backing(Q, (0, 0, sg), .5)

    def courses(s, a, b, y0, y1, h=.36, lo=.55, hi=1.1, m='ashlar', tile=3.0, e=.016, tint=(.72, 1.1), back=False, batter=0.0, rough=.012, cov=0.0, foot=.55):
        """wall of single dressed stones between two points on the ground, seen from the right hand side going from a to b; darker and mossier at the foot"""
        A, B = np.array([a[0], 0, a[1]], float), np.array([b[0], 0, b[1]], float)
        L = np.linalg.norm(B - A)
        U = (B - A) / L
        N = np.cross(U, UP)
        O, U = A, U
        if np.cross(U, UP) @ N > 0:                                                     # front = U x V must look along N
            pass
        s.backing([A - N * (e * 1.1 + rough) + UP * y0, B - N * (e * 1.1 + rough) + UP * y0, B - N * (e * 1.1 + rough + batter * (y1 - y0)) + UP * y1, A - N * (e * 1.1 + rough + batter * (y1 - y0)) + UP * y1], N)
        n = max(1, int(round((y1 - y0) / h)))
        ys = np.linspace(y0, y1, n + 1)
        ys[1:-1] += s.rng.uniform(-.05, .05, n - 1) * h
        for i in range(n):
            x = -s.rng.uniform(0, lo * .8)
            while x < L - 1e-6:
                w = s.rng.uniform(lo, hi)
                u0, u1 = max(x, 0.0), min(x + w, L)
                if L - u1 < lo * .35:
                    u1 = L
                x = u1 if u1 == L else x + w
                if u1 - u0 < .04:
                    continue
                k = s.rng.uniform(*tint)
                g = 1 - (1 - foot) * math.exp(-max(0, ys[i] + (ys[i + 1] - ys[i]) / 2 - y0) / .35)
                t = np.array([k * g, k * g * s.rng.uniform(.98, 1.03), k * g * s.rng.uniform(.93, 1.0)])
                inn = N * (-batter * (ys[i] - y0))
                s.panel(O + inn, U, unit(UP - N * batter), [(u0, ys[i]), (u1, ys[i]), (u1, ys[i + 1]), (u0, ys[i + 1])], e, m, tile, None, t, out=s.rng.uniform(-rough, rough), cov=cov)
        return s

    def cutout(s, O, U, V, poly, th, m='lac', strip='field', rim='gold', tile=2.0, back=True, tint=None, hide=()):
        """flat carved board: outline poly in the plane O + u U + v V, thickness th along U x V, gilded rim"""
        from mathutils.geometry import tessellate_polygon
        from mathutils import Vector
        O, U, V = (np.asarray(x, float) for x in (O, U, V))
        N = np.cross(U, V)
        p = np.asarray(poly, float)
        if ((np.roll(p[:, 0], -1) - p[:, 0]) * (np.roll(p[:, 1], -1) + p[:, 1])).sum() > 0:
            p = p[::-1]
        tr = np.array(tessellate_polygon([[Vector((q[0], q[1], 0)) for q in p]])).ravel()
        W = O + p[:, :1] * U + p[:, 1:] * V
        c = cell(LAC if m == 'lac' else MET, strip)
        lo, hi = p.min(0), p.max(0)
        if m == 'lac':
            uv = np.stack([p[:, 0] / tile + s.rng.random(), c[1] + .02 + (p[:, 1] - lo[1]) / tile % (c[3] - c[1] - .02)], 1) if hi[1] - lo[1] < .7 else np.stack([p[:, 0] / tile, c[1] + (p[:, 1] - lo[1]) / (hi[1] - lo[1]) * (c[3] - c[1])], 1)
        else:
            uv = (p - lo) / (hi - lo) * [c[2] - c[0], c[3] - c[1]] + [c[0], c[1]]
        C = [*(np.ones(3) if tint is None else np.broadcast_to(tint, 3)), 0]
        for sg in ((1, -1) if back else (1,)):
            s.add(m, (W + N * th / 2 * sg)[tr], N * sg, uv[tr], C)
        g = cell(MET, rim) if rim else c
        q, r = W, np.roll(W, -1, 0)
        d = unit(r - q)
        nn = np.cross(d, N)
        u = np.linspace(g[0], g[2], len(p) + 1)
        T = np.stack([np.stack([u[:-1], np.full(len(p), g[1])], 1), np.stack([u[1:], np.full(len(p), g[1])], 1), np.stack([u[1:], np.full(len(p), g[1] + .03)], 1), np.stack([u[:-1], np.full(len(p), g[1] + .03)], 1)], 1)
        # hide = edges that touch something, as pairs of outline points
        k = np.array([not any({tuple(np.round(p[i], 4)), tuple(np.round(p[(i + 1) % len(p)], 4))} == {tuple(np.round(a, 4)), tuple(np.round(b, 4))} for a, b in hide) for i in range(len(p))])
        s.quads('met' if rim else m, np.stack([q - N * th / 2, r - N * th / 2, r + N * th / 2, q + N * th / 2], 1)[k], nn[k], T[k])
        return s

    def blob(s, c, rx, rz, h, seed=0, seg=9, rings=3, m='snow', yaw=0.0, slope=(0, 0), flat=.35):
        """cushion of snow with a lobed outline, lying on whatever is below c"""
        th = np.linspace(0, 2 * np.pi, seg + 1)
        ph_ = seed * 1.7
        lob = 1 + .16 * np.sin(3 * th + ph_) + .10 * np.sin(5 * th + 2.3 * ph_) + .05 * np.sin(8 * th + ph_ * 3)
        q = [(1.0, -.32), (.98, .10), (.72, .72), (.38, .98), (0, 1.0)] if rings >= 4 else ([(1.0, -.30), (.93, .28), (.55, .88), (0, 1.0)] if rings == 3 else [(1.0, -.15), (.70, .70), (0, 1.0)])
        a = math.radians(yaw)
        P = []
        for r, y in q:
            k = 1 + (lob - 1) * r
            x, z = rx * r * k * np.sin(th), rz * r * k * np.cos(th)
            yy = h * y * (1 + .18 * np.sin(2 * th + ph_) * r) + slope[0] * x + slope[1] * z
            P.append(np.stack([c[0] + x * math.cos(a) + z * math.sin(a), c[1] + yy, c[2] - x * math.sin(a) + z * math.cos(a)], 1))
        P = np.array(P)
        U = np.stack([P[..., 0] / 2, -P[..., 2] / 2], -1) + s.rng.random(2)
        N = unit(np.cross(np.gradient(np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1), axis=1)[:, 1:-1], np.gradient(P, axis=0)))
        N[-1] = UP
        cc = P.mean((0, 1)) - UP * h
        N = np.where(((P - cc) * N).sum(-1, keepdims=True) < 0, -N, N)
        return s.surf(m, P, U, N)

    def tread(s, x0, x1, y0, y1, zf, zb, m='step', tile=2.0, tint=None, ends=(False, False), cov=0.0, e=.018):
        """one stone of a step: zf = front edge, zb = back edge (z), riser from y0 to y1; ends = show the left / right (x0 / x1) side"""
        d = 1.0 if zf > zb else -1.0
        T = np.ones(3) if tint is None else np.broadcast_to(np.asarray(tint, float), 3)
        p = np.array([(x0, -zf), (x1, -zf), (x1, -zb), (x0, -zb)]) if d > 0 else np.array([(x0, -zb), (x1, -zb), (x1, -zf), (x0, -zf)])
        off = s.rng.random(2)
        s.panel((0, y1, 0), (1, 0, 0), (0, 0, -1), p, e, m, tile, off, T, joint=(.42, .42, .36), rot=0, cov=cov)
        a, b = (x0, x1) if d > 0 else (x1, x0)
        u0, u1 = off[0], off[0] + (x1 - x0) / tile
        s.quads(m, [[(a, y0, zf), (b, y0, zf), (b, y1 - e, zf), (a, y1 - e, zf)]], (0, 0, d), [[(u0, off[1]), (u1, off[1]), (u1, off[1] + (y1 - y0) / tile), (u0, off[1] + (y1 - y0) / tile)]],
                [[[*(T * .62), 0], [*(T * .62), 0], [*(T * .9), 0], [*(T * .9), 0]]])
        for on, x, sg in ((ends[0], x0, -1), (ends[1], x1, 1)):
            if on:
                q = [(x, y0, zf), (x, y0, zb), (x, y1 - e, zb), (x, y1 - e, zf)]
                s.quads(m, [q], (sg, 0, 0), [[(v[2] / tile, v[1] / tile) for v in q]], [*(T * .8), 0])
        return s

    # ------------------------------------------------------------ ropes, cloth

    def tube(s, m, pts, r, seg=6, uv=None, per=1.0, tint=None, tile=None, W=None, cap=False):
        """round bar along a line; uv = strip cell with u along the length (per metres per tile), v around and back"""
        p = np.asarray(pts, float)
        n = len(p)
        r = np.broadcast_to(np.asarray(r, float), (n,))
        t = unit(np.gradient(p, axis=0))
        ref = UP if abs(t[0][1]) < .9 else np.array([1.0, 0, 0])
        q = unit(np.cross(t[0], ref))
        P, N = [], []
        a = np.linspace(0, 2 * np.pi, seg + 1)
        for i in range(n):
            q = unit(q - t[i] * (q @ t[i]))
            b = np.cross(t[i], q)
            d = np.cos(a)[:, None] * q + np.sin(a)[:, None] * b
            N.append(d)
            P.append(p[i] + d * r[i])
        P, N = np.array(P), np.array(N)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        f = np.linspace(0, 1, seg + 1)
        if tile:
            U = np.stack([np.broadcast_to(f * max(1, round(2 * np.pi * r.max() / tile)), (n, seg + 1)), np.repeat(d[:, None] / tile, seg + 1, 1)], -1)
        else:
            v = uv[1] + (uv[3] - uv[1]) * (1 - np.abs(f * 2 - 1))
            u = d / per + s.rng.random()
            U = np.stack([np.repeat(u[:, None], seg + 1, 1), np.broadcast_to(v, (n, seg + 1))], -1)
        C = None if tint is None else np.broadcast_to(np.array([*np.broadcast_to(tint, 3), 0]), P.shape[:2] + (4,))
        return s.surf(m, P, U, N, C, None if W is None else np.repeat(np.asarray(W, float)[:, None], seg + 1, 1), flip=False)

    def cloth(s, m, P, c, C=None, W=None):
        """double sided sheet from a grid of points (across, down, 3); c = sheet cell"""
        P = np.asarray(P, float)
        a, b = P.shape[:2]
        U = np.stack(np.meshgrid(np.linspace(c[0], c[2], a), np.linspace(c[3], c[1], b), indexing='ij'), -1)
        return s.surf(m, P, U, None, C, W, flip=True)

    # ------------------------------------------------------------ snow

    def snowcap(s, lo, hi, y, h, nx=None, nz=None, seed=None, over=.02, drop=.03, rag=.25, m='snow', gap=None, stand=False):
        """snow lying on a flat rectangle lo..hi (x, z): soft shoulders, uneven rim hanging a little over the edge.
        stand = both ends in x rise steeply outside that edge: a slope that meets it exactly breaks up into dots; the long sides end behind a board"""
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        d = hi - lo
        nx, nz = nx or max(3, int(d[0] / .22)), nz or max(3, int(d[1] / .22))
        seed = s.rng.integers(1e6) if seed is None else seed
        g = lambda n: (1 - np.cos(np.linspace(0, np.pi, n + 1))) / 2 if n < 7 else np.concatenate([[0, .35 / n], np.linspace(1 / n, 1 - 1 / n, n - 1), [1 - .35 / n, 1]])
        ga = g(nx)
        if stand:
            ga[1] = .35 * over / (d[0] + 2 * over)
            ga[-2] = 1 - ga[1]
        A, B = np.meshgrid(ga, g(nz), indexing='ij')
        oz = 0 if stand else over
        x, z = lo[0] - over + A * (d[0] + 2 * over), lo[1] - oz + B * (d[1] + 2 * oz)
        q = np.stack([x, np.full_like(x, y), z], -1)
        w = lambda t, L: np.clip(np.minimum(t, 1 - t) * (L + 2 * over) / max(h * 1.1, .03), 0, 1)
        e = 1 - (1 - w(A, d[0])) ** 2.4
        e = np.minimum(e, 1 - (1 - w(B, d[1])) ** 2.4)
        t = h * e * (1 + .45 * vnoise(q, 1.7, seed) + .22 * vnoise(q, 5.0, seed + 1))
        if gap is not None:
            t = t - h * 2.0 * smooth(gap, gap + .25, vnoise(q, .9, seed + 5))
        rim = (e < 1e-6)
        r = rag * over * 6 * vnoise(q, 4.0, seed + 3) + rag * .06 * vnoise(q, 9.0, seed + 4)
        cx, cz = (lo + hi) / 2
        k = np.where(rim, 1, .5)
        x = x + np.clip(r, -over * .2 if stand else -over * 2.5 - .02, over * .6) * np.sign(x - cx) * k * (np.abs(A - .5) > .45)
        if stand:
            t[[1, -2]] = np.maximum(t[[1, -2]], .48 * h * (B[[1, -2]] > 0) * (B[[1, -2]] < 1))
        z = z + np.clip(r, -.02 if stand else -over * 2.5 - .02, oz * .6) * np.sign(z - cz) * k * (np.abs(B - .5) > .45)
        P = np.stack([x, y + np.where(rim, -drop, t), z], -1)
        U = np.stack([x / 2, -z / 2], -1) + s.rng.random(2)
        return s.surf(m, P, U, flip=True)

    def snowcrest(s, pts, w, h, m='snow'):
        """narrow cap of snow on an edge: follows the line, thins out to nothing at both ends"""
        p = np.asarray(pts, float)
        n = len(p)
        r = unit(np.cross(unit(np.gradient(p, axis=0)), UP))
        k = np.sin(np.linspace(0, np.pi, n)) ** .6
        P = np.stack([p + r * (w * a * (.7 + .3 * k))[:, None] + UP * (h * b * k - .010)[:, None] for a, b in ((-.60, -.30), (-.42, .92), (.42, 1.0), (.60, -.30))], 1)     # shoulders as wide as the board below
        U = np.stack([np.repeat(np.linspace(0, .3, n)[:, None], 4, 1), np.broadcast_to(np.linspace(0, w / 1.6, 4), (n, 4))], -1) + s.rng.random(2)
        N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
        return s.surf(m, P, U, np.where(N[..., 1:2] < 0, -N, N))

    def snowline(s, pts, w, h, y=0.0, seg=.75, seed=None, gap=.42, m='snow', up=UP, edge=None):
        """snow strip on a rail or ledge along a line; leaves gaps. edge = half width of the rail: the strip either covers its edges or stays inside them"""
        p = np.asarray(pts, float)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        n = max(2, int(round(d[-1] / seg)))
        t = np.linspace(0, d[-1], n + 1)
        c = np.stack([np.interp(t, d, p[:, i]) for i in range(3)], 1) + UP * y
        seed = s.rng.integers(1e6) if seed is None else seed
        tg = unit(np.gradient(c, axis=0))
        r = unit(np.cross(tg, UP))
        k = 1 + .5 * vnoise(c, 1.9, seed) + .3 * vnoise(c, 5.1, seed + 1)
        on = 1 - smooth(gap, gap + .22, vnoise(c, .8, seed + 2))
        on[0] = on[-1] = 0
        q = [c + r * (w * a * (.55 + .45 * on))[:, None] + UP * (h * b * k * on - .012 * (1 - on))[:, None] for a, b in ((-.52, -.30), (-.30, .90), (.30, .92), (.52, -.30))]      # the rim hangs over the edge: nobody looks under it
        if edge:
            wide = (on > .45)[:, None]
            sh, ri = np.where(wide, edge + .002, edge * .45), np.where(wide, edge + .014, edge * .80)
            q = [c + r * x + UP * z_[:, None] for x, z_ in zip((-ri, -sh, sh, ri), [(v - c) @ UP for v in q])]
        P = np.stack(q, 1)
        U = np.stack([np.repeat(t[:, None] / 2, 4, 1), np.broadcast_to(np.linspace(0, w / 1.6, 4), (n + 1, 4))], -1) + s.rng.random(2)
        N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
        N = np.where(N[..., 1:2] < 0, -N, N)
        f = np.repeat((on[:-1] + on[1:]) > .10, 3)
        if f.any():
            g = lambda a: np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], 2).reshape(-1, 4, a.shape[-1])[f]
            s.quads(m, g(P), g(N), g(U))
        return s


def soup(name, P, N, U, C, W, material, tags):
    """triangle corners -> object with custom normals, 'UV', 'tint', 'wind'"""
    n = len(P)
    me = bpy.data.meshes.new(name)
    me.vertices.add(n)
    me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.add(n // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(n // 3, 3, np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(n // 3, bool))
    me.update(calc_edges=True)
    N = unit(N)
    me.normals_split_custom_set(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    me.uv_layers.new(name='UV').data.foreach_set('uv', U.astype(np.float32).ravel())
    a = me.attributes.new('tint', 'FLOAT_COLOR', 'CORNER')
    a.data.foreach_set('color', np.clip(C, 0, 1).astype(np.float32).ravel())
    if W.any():
        geo.wind(o, np.clip(W, 0, 1))
    geo.tag(o, **tags)
    return o


# ------------------------------------------------------------------ roofs

# whole dressed stones in the scanned wall (pixels of 512, from the top left)
BLOCKS = np.array([(219, 107, 347, 194), (386, 107, 511, 194), (102, 108, 180, 194), (216, 264, 347, 352), (386, 264, 511, 352), (97, 264, 180, 352), (122, 204, 254, 254), (288, 204, 421, 254), (290, 360, 431, 411),
                   (122, 360, 259, 411), (386, 420, 511, 470), (216, 420, 347, 470), (97, 420, 180, 468), (288, 70, 422, 98), (123, 70, 254, 98)], float) / 512


def one_block(rng, lo, hi, tile):
    """lay a stone (lo..hi in metres of its own plane) onto one whole stone of the scanned wall, so that no foreign joint runs across it"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    w = np.maximum((hi - lo) / tile, 1e-4)
    b = np.stack([BLOCKS[:, 2] - BLOCKS[:, 0], BLOCKS[:, 3] - BLOCKS[:, 1]], 1)
    k = np.minimum(1, (b / w).min(1)) * .96
    p = k ** 5
    i = rng.choice(len(b), p=p / p.sum())
    c = np.array([(BLOCKS[i, 0] + BLOCKS[i, 2]) / 2, 1 - (BLOCKS[i, 1] + BLOCKS[i, 3]) / 2]) + rng.uniform(-.46, .46, 2) * np.maximum(b[i] - w * k[i], 0)
    m, f = (lo + hi) / 2, np.array([rng.choice((-1, 1)), 1.0])
    return lambda x: (np.asarray(x) - m) / tile * k[i] * f + c


class Roof:
    """Hipped roof with concave slopes and lifted corners. c = (x, z), E = half size at the eaves (x, z), ridge = half length of the ridge
    along `axis` ('x' or 'z', 0 = pyramid), y0 = eave level in the middle of a side, rise, lift and out = how far the corners go up and out."""

    def __init__(r, c, E, y0, rise, ridge=0.0, axis='x', lift=.7, out=.28, belly=.38):
        r.c, r.E, r.y0, r.rise, r.ridge, r.axis, r.lift, r.out, r.belly = np.array([c[0], 0, c[1]], float), E, y0, rise, ridge, axis, lift, out, belly
        # sides: outward direction, half length along the eave, depth, half ridge along, distance of the top from the centre
        r.sides = []
        for d, i in (((0, 0, 1), 2), ((1, 0, 0), 0), ((0, 0, -1), 2), ((-1, 0, 0), 0)):
            al, dp = (E[0], E[1]) if i == 2 else (E[1], E[0])
            par = (axis == 'x') == (i == 2)
            r.sides.append((np.array(d, float), al, dp, ridge if par else 0.0, 0.0 if par else ridge))

    def hw(r, k, v):
        _, A, D, ra, rd = r.sides[k]
        return A - (A - ra) * v

    def at(r, k, a, v, off=0.0):
        """point of side k at distance a along the eave direction and v = 0 (eave) .. 1 (ridge); off = height above the surface"""
        d, A, D, ra, rd = r.sides[k]
        t = np.cross(UP, d)                                                             # along the eave, to the right seen from outside
        a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float))
        h = A - (A - ra) * v
        c = np.clip(np.abs(a) / np.maximum(h, 1e-6), 0, 1.0)
        w = c ** 3.2 * (1 - v) ** 2.0
        y = r.y0 + r.rise * v * (1 - r.belly + r.belly * v) + r.lift * w + off
        dd = D - (D - rd) * v + r.out * w
        aa = a + np.sign(a) * r.out * w
        return r.c + t * aa[..., None] + d * dd[..., None] + UP * y[..., None]

    def normal(r, k, a, v, e=.01):
        p = r.at(k, a, v)
        n = np.cross(r.at(k, np.asarray(a) + e, v) - p, r.at(k, a, np.asarray(v) + e) - p)
        n = unit(n)
        return np.where(n[..., 1:2] < 0, -n, n)

    def hip(r, k, v, off=0.0):
        """line where side k meets the next side"""
        return r.at(k, r.hw(k, v), v, off)


def roof(K, r, wall, sp=.27, rt=.062, nv=7, nu=12, raft=.30, rw=.10, rh=.12, snow=.10, snowy=.15, seed=0, name='roof', gold=True, ends=True, lod=0, soff=True, hipk=1.0,
         tint=None, vm=1.0, only=(0, 1, 2, 3), span=None, hips=True, horn=True, lms=1.0, plain=(), lmb=None):
    """Everything of a tiled roof. wall = (x, z) half size of the frame below (rafters run from there to the eave).
    vm < 1 cuts the roof off below its ridge (skirt roofs), only = which sides (0 +z, 1 +x, 2 -z, 3 -x), span = {side: (a0, a1)} part of a side"""
    top, bot = name + '_top', name + '_bot'
    K.on(top, lm='top', lmg=top, lms=lms * .75)
    K.on(bot, lm='bottom', lmg=bot, lms=lmb or lms * .6)
    rng = np.random.default_rng(seed + 100)
    T = np.ones(3) if tint is None else np.asarray(tint, float)

    def thick(P, k, a, v):
        """snow depth over the tiles: holds in the hollow of the curve, slides off in patches near the eave and on the steep top"""
        q = P * [1, .6, 1]
        n = fbm(q, .55, 3, seed + 7)
        base = snow * (1.25 - .55 * np.abs(v - .42) / .58) + .07 * vnoise(q, 1.6, seed + 9)
        lee = .06 * (r.sides[k][0] @ np.array([-.92, 0, .25]))                          # wind and shade keep more snow on the west side
        return base + lee + (n + snowy) * .34 - .07
    q4 = lambda z: np.stack([z[:-1, :-1], z[:-1, 1:], z[1:, 1:], z[1:, :-1]], 2)
    for k in only:
        d, A, D, ra, rd = r.sides[k]
        t = np.cross(UP, d)
        s0, s1 = (span or {}).get(k, (-A, A))
        L = math.hypot(D - rd, r.rise)
        frac = (s1 - s0) / (2 * A)

        def al(Q, V):
            """0..1 across the used part -> distance along the eave, following the hips where the part reaches them"""
            h = r.hw(k, np.clip(V, 0, 1))
            lo = np.where(s0 <= -A + 1e-6, -h, np.maximum(s0, -h))
            hi = np.where(s1 >= A - 1e-6, h, np.minimum(s1, h))
            return lo + (hi - lo) * Q
        nuk = max(2, int(round(nu * frac)))
        nvk = max(2, int(round(nv * vm)))
        # bed of flat tiles
        V, Q = np.meshgrid(np.linspace(0, vm, nvk + 1), np.linspace(0, 1, nuk + 1), indexing='ij')
        a = al(Q, V)
        P = r.at(k, a, V)
        C = np.empty(P.shape[:2] + (4,)); C[..., :3], C[..., 3] = T * .85, 0
        K.on(top)
        K.surf('roof', P, np.stack([a / 2, V * L / 2], -1), r.normal(k, a, V), C)
        # snow blanket
        if snow > 0:
            # over the eave the snow ends in a round lip that hangs in front of the tile ends and higher than the round tiles, or it is gone: where the two
            # surfaces cross, the edge breaks up into dots
            sv, su = (nvk, int(nuk * 1.5)) if lod == 0 else (max(nvk - 2, 2), nuk)
            V, Q = np.meshgrid(np.concatenate([[-.02, -.01], [.02 / L], np.linspace(.22 / L, vm, sv + 1)]), np.linspace(0, 1, su + 1), indexing='ij')
            a = al(Q, V)
            P0 = r.at(k, a, np.clip(V, 0, 1))
            h = np.minimum(thick(P0, k, a, np.clip(V, 0, 1)), .30) * (.55 + .45 * np.clip(V / .06, 0, 1))
            keep = h > .035
            keep[:2] = keep[2]
            wob = np.maximum(vnoise(P0 * [1, 0, 1], 1.4, seed + 3), -.3)
            big = 2 * max(rt - .060, 0)                                                  # thicker tiles, thicker lip
            h = np.where(keep, np.maximum(h, .105 + big + .03 * wob - (.055 + big * .5) * np.clip(V * L / .6, 0, 1)), np.where(V * L < .25, -.05, h))
            fwd = np.zeros_like(h)
            for i, (up_, out_) in enumerate(((-.060, .040), (.050 + big, .085))):                # lower edge and nose of the lip
                h[i], fwd[i] = np.where(keep[2], up_ + (.035 if i == 0 else .02) * wob[2], -.05), np.where(keep[2], out_ + .02 * wob[2], -.03)
            P = P0 + UP * h[..., None] + d * fwd[..., None]
            n = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
            n = n * (1 if n[2:, :, 1].sum() > 0 else -1)
            f = q4(keep).any(-1).ravel()
            U = np.stack([a / 2, V * L / 2], -1)
            g = lambda z: q4(z).reshape(-1, 4, z.shape[-1])[f]
            if f.any():
                K.quads('snow', g(P), g(n), g(U))
        # the round tiles are in the picture; at the eave they get a real end with a stamped disc
        sp = 2 / ROWS
        e_, e2 = cell(DECO, 'end', 3), cell(DECO, 'drip', 2)
        for i in [] if k in plain else range(math.ceil(s0 / sp - .5 + .02), math.floor(s1 / sp - .5 - .02) + 1):
            a = (i + .5) * sp
            ve = min(vm, (A - abs(a)) / max(A - ra, 1e-6))
            if ve < .03:
                continue
            g = rng.uniform(.72, 1.22)
            c = r.at(k, np.full(2, a), np.array([0, min(ve, .55 / L)]), .010)
            if lod == 0:
                cs = np.array([(-1.0, 0.0), (0, 1.0), (1.0, 0.0)])
                h = np.array([[1.0], [.35]])
                P = np.stack([c + t * (rt * x) + UP * (rt * y * h) for x, y in cs], 1)
                Nn = np.stack([np.broadcast_to(unit(t * x + UP * (y + .35)), (2, 3)) for x, y in cs], 1)
                ou = rng.random()
                U = np.stack([np.broadcast_to((i + .5 + cs[:, 0] * .20) / ROWS, (2, 3)), np.repeat(np.array([[ou], [ou + .27]]), 3, 1)], -1)
                K.surf('roof', P, U, Nn, np.array([*(T * g), 0]))
            if ends:
                q = c[0] + d * .012 + UP * .004
                th = np.radians(np.arange(6) * 60 + 30)
                pp = q + t * (rt * 1.12 * np.cos(th))[:, None] + UP * (rt * 1.12 * np.sin(th))[:, None]
                uu = np.stack([(e_[0] + e_[2]) / 2 + (e_[2] - e_[0]) * .5 * np.cos(th), (e_[1] + e_[3]) / 2 + (e_[3] - e_[1]) * .5 * np.sin(th)], 1)
                ix = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]
                K.add('deco', pp[ix], d, uu[ix], [*(T * g * 1.1), 0])
                b = a + sp / 2
                if lod == 0 and b < s1 - .02 and abs(b) < A - .05:
                    q = r.at(k, b, 0.0, .004) + d * .010
                    w, h = sp / 2 - rt * .55, .085
                    K.quads('deco', [[q - t * w * .55 - UP * h, q + t * w * .55 - UP * h, q + t * w, q - t * w]], d, [[(e2[0] + .012, e2[1]), (e2[2] - .012, e2[1]), (e2[2], e2[3]), (e2[0], e2[3])]], [*(T * g), 0])
        # eave board, soffit, rafters
        dw = (wall[1] if k % 2 == 0 else wall[0]) - .15
        vw = min(vm, float(np.clip((D - dw) / max(D - rd, 1e-6), 0, 1)))
        K.on(bot)
        u = np.linspace(0, 1, nuk + 1)
        e0 = r.at(k, al(u, 0 * u), 0, -.015)
        c = cell(LAC, 'beam')
        x = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(e0, axis=0), axis=1))]) / 2 + rng.random()
        rows = 3 if 2 * r.rise * r.belly * vw ** 2 / 8 > .045 else 2                        # straight pieces enough to follow the hollow slope
        K.surf('lac', np.stack([e0 + d * .004 - UP * .085, e0 + d * .004 + UP * (0 if ends else .030)], 1), np.stack([np.stack([x, np.full_like(x, c[1])], 1), np.stack([x, np.full_like(x, c[3])], 1)], 1), np.broadcast_to(d, (nuk + 1, 2, 3)))
        if soff:
            V, Q = np.meshgrid(np.linspace(0, vw, rows), u, indexing='ij')
            a = al(Q, V)
            f = cell(LAC, 'field')
            K.surf('lac', r.at(k, a, V, -.085), np.stack([a / 2, f[1] + (f[3] - f[1]) * (V / max(vw, 1e-6))], -1), -r.normal(k, a, V), np.array([.62, .62, .62, 0]))
        nr = 0 if k in plain else max(2, int(round((s1 - s0 - .2) / raft)))
        md = cell(MET, 'medal')
        for i in range(nr):
            a = s0 + .1 + (i + .5) * (s1 - s0 - .2) / nr
            ve = min(vw, (A - abs(a)) / max(A - ra, 1e-6) - .02)
            if ve < .06:
                continue
            m = rows
            vv = np.linspace(-.012, ve, m)
            p = r.at(k, np.full(m, a), np.clip(vv, 0, 1), -.09) + d * np.where(vv < 0, .035, 0)[:, None]
            w, h = rw / 2, rh
            ln = np.linalg.norm(p[-1] - p[0]) / 2
            u0 = rng.random()
            U = np.stack([np.repeat((u0 + np.linspace(0, ln, m))[:, None], 4, 1), np.broadcast_to(np.linspace(c[1], c[3], 4), (m, 4))], -1)
            P = np.stack([p - t * w, p - t * w - UP * h, p + t * w - UP * h, p + t * w], 1)
            q = np.array([[-1, 0], [-.75, -.66], [.75, -.66], [1, 0]])
            Nn = np.broadcast_to(np.stack([t * x + UP * y for x, y in q]), P.shape)
            g = rng.uniform(.75, 1.15)
            K.surf('lac', P, U, Nn, np.broadcast_to(np.array([g, g, g, 0]), P.shape[:2] + (4,)))
            if gold:
                p = p[0] + d * .002
                K.quads('met', [[p - t * w - UP * h, p + t * w - UP * h, p + t * w, p - t * w]], d, [[(md[0], md[1]), (md[2], md[1]), (md[2], md[3]), (md[0], md[3])]])
        # hip ridge from the top to the corner (between this side and the next), with a gilded horn at the end
        if not hips or (k + 1) % 4 not in only or s1 < A - 1e-6:
            continue
        K.on(top)
        vv = np.linspace(vm, 0, max(3, int((7 if lod == 0 else 5) * vm + .5)))
        p = r.hip(k, vv, .05)
        e = unit(p[-1] - p[-2])
        side = unit(np.cross(unit(np.gradient(p, axis=0)), UP))
        wd, hh = np.full(len(p), .085 * hipk), np.full(len(p), .20 * hipk)
        sec = ((-1, -.2), (-.72, .96), (.72, .96), (1, -.2))
        foot = np.where(np.arange(len(p)) < len(p) - 1, -.60, 0) * hh                      # bedded in the tiles: no sky under the ridge
        P = np.stack([p + side * (wd * x)[:, None] + UP * (hh * y + (foot if y < 0 else 0))[:, None] for x, y in sec], 1)
        Nn = np.stack([unit(side * x + UP * y) for x, y in ((-1, .1), (-.45, .9), (.45, .9), (1, .1))], 1)
        s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        U = np.stack([np.broadcast_to((.5 + np.array([-.42, -.20, .20, .42])) / ROWS, (len(p), 4)), np.repeat(s_[:, None] / 2, 4, 1)], -1) + [0, rng.random()]
        K.surf('roof', P, U, Nn, np.broadcast_to(np.array([*(T * .9), 0]), P.shape[:2] + (4,)))
        if horn:
            z = [p[-1] + e * L_ + UP * h_ for L_, h_ in (((.16, .05), (.32, .17), (.42, .34)) if lod == 0 else ((.22, .10), (.38, .28)))]
            g = cell(MET, 'gold')
            q = np.array([p[-1] - e * .05, *z])
            s2 = unit(np.cross(unit(np.gradient(q, axis=0)), UP))
            rr = np.linspace(1.12, .16, len(q))
            P = np.stack([q + s2 * (.085 * hipk * rr * x)[:, None] + UP * (.20 * hipk * rr * y)[:, None] for x, y in ((-1, -.25), (-.8, .8), (.8, .8), (1, -.25), (0, -.55), (-1, -.25))], 1)
            ctr = q[:, None] + UP * (.05 * hipk)
            U = np.stack([np.broadcast_to(np.linspace(g[0], g[2], 6), (len(q), 6)), np.repeat(np.linspace(g[1], g[3], len(q))[:, None], 6, 1)], -1)
            K.surf('met', P, U, unit(P - ctr))
        if snow > 0 and len(p) > 4:
            K.snowline(p[1:-1], .16 * hipk, .07, .20 * hipk - .012, .5, seed + 20 + k, .30)
    if soff and span is None and len(only) > 2:                                           # dark boards over the frame: nobody looks up into the empty roof
        K.on(bot)
        w = np.array([wall[0] - .15, wall[1] - .15])
        y = min(float(r.at(k, 0.0, min(vm, float(np.clip((r.sides[k][2] - w[1 if k % 2 == 0 else 0]) / max(r.sides[k][2] - r.sides[k][4], 1e-6), 0, 1))), -.085)[1]) for k in only)
        q = [r.c + [x * (w[0] + .05), y, z * (w[1] + .05)] for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        f = cell(LAC, 'field')
        K.quads('lac', [q], (0, -1, 0), [[(0, f[1]), (w[0], f[1]), (w[0], f[3]), (0, f[3])]], [.34, .34, .34, 0])
    return K


def ridge(K, r, h=.42, w=.17, name='roof', chi=1.0, snow=True, seed=3):
    """main ridge with gilded ornaments at both ends"""
    K.on(name + '_top')
    ax = np.array([1.0, 0, 0]) if r.axis == 'x' else np.array([0, 0, 1.0])
    y = r.y0 + r.rise
    a, b = r.c + UP * y - ax * r.ridge, r.c + UP * y + ax * r.ridge
    n = np.cross(ax, UP)
    x = np.linspace(-1, 1, 4)
    p = np.stack([r.c + UP * (y + .06 * abs(t) ** 2.5) + ax * r.ridge * t for t in x])
    sec = ((-1.1, -.35), (-1.0, .12), (-.62, .16), (-.62, .80), (-.95, .84), (-.8, 1.0), (.8, 1.0), (.95, .84), (.62, .80), (.62, .16), (1.0, .12), (1.1, -.35))
    P = np.stack([p + n * (w * .62 * q) + UP * (h * v) for q, v in sec], 1)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(sec) * [w * .62, h], axis=0), axis=1))]) / 2
    for i in range(len(sec) - 1):
        e = np.array(sec[i + 1]) * [w * .62, h] - np.array(sec[i]) * [w * .62, h]
        nn = unit(n * (-e[1]) + UP * e[0])
        U = np.stack([np.broadcast_to((.42 + .04 * np.arange(2)) / ROWS, (4, 2)), np.repeat((x * r.ridge / 2)[:, None], 2, 1)], -1)
        K.surf('roof', P[:, i:i + 2], U, np.broadcast_to(nn, (4, 2, 3)), np.array([.95, .95, .95, 0]), flip=False)
    # end ornament: curled tail rising from a biting head
    sh = np.array([(-.30, -.16), (.10, -.16), (.16, .10), (.24, .22), (.20, .42), (.30, .62), (.46, .74), (.44, .92), (.26, 1.0), (.06, .92), (-.04, .74), (.06, .60), (-.06, .46), (-.22, .40), (-.40, .30), (-.44, .10)]) * chi * [.75, .85]
    g = cell(MET, 'gold')
    lo, hi = sh.min(0), sh.max(0)
    uv = (sh - lo) / (hi - lo) * [g[2] - g[0], g[3] - g[1]] + [g[0], g[1]]
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    tr = np.array(tessellate_polygon([[Vector((q[0], q[1], 0)) for q in sh]]))
    for e, sg in ((a, -1), (b, 1)):
        t = .075 * chi
        F = e + ax * sg * .02 + (ax * sg)[None] * sh[:, :1] * -1 + UP * sh[:, 1:2]
        F = e + ax * sg * .02 - (ax * sg)[None] * sh[:, :1] + UP * sh[:, 1:2]
        c = (F + 0).mean(0)
        rnd = unit(F - c)
        for q in (-1, 1):
            K.add('met', (F + n * t * q)[tr.ravel()], unit(n * q + rnd * .55)[tr.ravel()], uv[tr.ravel()])
        G = np.vstack([F, F[:1]])
        rr = np.vstack([rnd, rnd[:1]])
        uu = np.vstack([uv, uv[:1]])
        K.surf('met', np.stack([G - n * t, G + n * t], 1), np.stack([uu, uu + [.01, 0]], 1), np.stack([rr, rr], 1))
    if snow:
        K.snowline([a + ax * .35 * chi + UP * (h - .01), b - ax * .35 * chi + UP * (h - .01)], w * 1.05, .07, 0, .3, seed, .45)
    return K


def finial(K, x, y, z, k=1.0, name='roof', seg=9):
    """gilded gourd on a lotus foot"""
    K.on(name + '_fin', lms=.6)
    pr = [(.46, -.25), (.46, .02), (.31, .11), (.44, .22), (.40, .31), (.17, .37), (.17, .45), (.34, .62), (.31, .80), (.13, .95), (.21, 1.10), (.13, 1.24), (.035, 1.42), (0, 1.62)]
    return K.lathe('met', [(a * k, b * k) for a, b in pr], (x, y, z), seg, cell(MET, 'gold'), mirror=True, rep=2, angle=55)


def bracket_set(K, k=1.0, tiers=2, corner=False, light=False):
    """bracket cluster on a plate beam, facing +z; origin = top of the beam, returns the recorded assembly and its height"""
    H = [0]

    def f():
        y = 0.0
        b = lambda x, y, z, w, h, d, st='beam': K.beam((x - w / 2, y + h / 2, z), (x + w / 2, y + h / 2, z), d, h, st, ends='se')
        b(0, y, 0, .30 * k, .17 * k, .30 * k)
        y += .15 * k
        if light and tiers == 1:                                                         # far away: one wide arm, one long one, three blocks
            h = .17 * k
            b(0, y, 0, 1.15 * k, h, .13 * k)
            K.beam((0, y + h / 2, 0), (0, y + h / 2 + .03 * k, .78 * k), .13 * k, h, 'beam', ends='E', skip='t')
            for x, z in ((-.48 * k, 0), (.48 * k, 0), (0, .66 * k)):
                b(x, y + h, z, .19 * k, .13 * k, .19 * k, 'field')
            H[0] = y + .30 * k
            return
        for t in range(tiers):
            w = (.86 + .42 * t) * k
            o = (.46 + .40 * t) * k
            h = .15 * k
            b(0, y, 0, w, h, .12 * k)                                                    # arm along the wall
            K.beam((0, y + h / 2, -.25 * k), (0, y + h / 2 + .02 * k, o), .12 * k, h, 'beam', ends='E')
            if corner:
                q = o * 1.05 + .1 * k
                K.beam((-.1 * k, y + h / 2, -.1 * k), (q, y + h / 2 + .03 * k, q), .12 * k, h, 'beam', ends='E')
                K.beam((-.25 * k, y + h / 2, 0), (o, y + h / 2 + .02 * k, 0), .12 * k, h, 'beam', ends='E')
            y += h
            bb = [(-w / 2 + .08 * k, 0), (w / 2 - .08 * k, 0), (0, o - .08 * k)]
            if not light:
                bb += [(0, 0)]
            for x, z in bb:
                b(x, y, z, .17 * k, .10 * k, .17 * k, 'field')
            if t == tiers - 1 and not light:
                b(0, y + .10 * k, o - .08 * k, .95 * k, .13 * k, .11 * k)                # outer arm carrying the eave purlin
            y += .10 * k
        H[0] = y
    r = K.record(f)
    return r, H[0]


# ------------------------------------------------------------------ railings

def rail_post(K, h=1.18, w=.17, seg=8, ball=.082, strip='beam', back=True):
    """square post with a gilded ball on a collar; back = its far side is seen, too"""
    K.post(0, 0, 0, h, w, strip=strip, skip='' if back else 'b')
    g = cell(MET, 'plate')
    a = h - .24
    du = (g[2] - g[0]) / 5
    for n, t in (((0, 0, 1), (1, 0, 0)), ((1, 0, 0), (0, 0, -1)), ((-1, 0, 0), (0, 0, 1)), ((0, 0, -1), (-1, 0, 0)))[:4 if back else 3 if seg > 6 else 1]:
        n, t = np.array(n, float), np.array(t, float)
        q = n * (w / 2 + .006)
        e = w / 2 + .006
        K.quads('met', [[q - t * e + UP * a, q + t * e + UP * a, q + t * e + UP * (h + .004), q - t * e + UP * (h + .004)]], n, [[(g[0], g[1]), (g[0], g[3]), (g[0] + du, g[3]), (g[0] + du, g[1])]])
    b = ball
    pr = [(w * .50, h - .004), (w * .74, h), (w * .78, h + .022), (b * .55, h + .065), (b, h + .085 + b * .72), (b * .86, h + .085 + b * 1.45), (0, h + .085 + b * 2.1)]
    if seg <= 6:
        pr = [(w * .50, h - .004), (w * .76, h + .004), (b * .58, h + .07), (b * 1.0, h + .085 + b * .85), (0, h + .085 + b * 2.1)]
    K.lathe('met', pr, (0, 0, 0), seg, cell(MET, 'gold'), mirror=True, rep=2, angle=50)


def railing(K, a, b, name, bays=None, h=1.02, both=False, posts=True, simple=False, snow=True, seed=1, y=0.0, kerb=0.0, pan='panel', planar=None, lms=.6, y1=None, first=True, last=True):
    """vermilion railing between two points (x, z); its visible side is on the right hand going from a to b"""
    a, b = np.array([a[0], y, a[1]], float), np.array([b[0], y if y1 is None else y1, b[1]], float)
    L = np.linalg.norm((b - a) * [1, 0, 1])
    n = bays or max(1, round(L / 2.05))
    t = unit((b - a) * [1, 0, 1])
    sl = (b[1] - a[1])
    f = np.cross(t, UP)                                                                  # towards the viewer
    yaw = math.degrees(math.atan2(f[0], f[2]))
    tg = dict(lms=lms)
    if planar:
        tg.update(lm=planar, lmg=name)
    K.on(name, **tg)
    key = (round(h, 3), simple, 'post')
    pr = K.record(lambda: rail_post(K, h + .16, .15 if simple else .17, 6 if simple else 7, .070 if simple else .082, back=both))
    P = [a + (b - a) * i / n for i in range(n + 1)]
    sk = '' if both else 'l'
    for i in range(n + 1):
        if posts and (i > 0 or first) and (i < n or last):
            K.put(pr, P[i], yaw)
    g = .066 if posts else -.03                                                          # let into the posts, or into the columns to both sides
    for i in range(n):
        p, q = P[i] + t * g, P[i + 1] - t * g
        p, q = p + UP * (sl / n * g / (L / n)), q - UP * (sl / n * g / (L / n))
        w = .10
        K.beam(p + UP * h, q + UP * h, w, .095, 'beamg' if not simple else 'beam', skip=sk + ('b' if simple else ''))
        K.beam(p + UP * h * .70, q + UP * h * .70, .07, .075, 'beam', skip=sk + ('b' if simple else ''))
        K.beam(p + UP * .045, q + UP * .045, .09, .23, 'beam', skip=sk + 'b' + ('t' if simple else ''))      # ground sill, let into the stone or in front of the edge beam
        c = cell(LAC, pan)
        m = np.linalg.norm(q - p)
        u0 = K.rng.integers(2) * .5
        nr = max(1, round(m / 1.0))
        y0_, y1_ = .12, h * .70                                                          # reaches behind both rails; the part one sees keeps its pattern
        cv = np.interp([y0_, y1_], [.155, h * .70 - .035], [c[1], c[3]]) + np.array([-.035, .035]) * (c[3] - c[1]) / (h * .70 - .19)
        if pan == 'panel':
            uu = (u0 + .012, u0 + nr * .5 - .012)
        else:
            uu = (K.rng.random(), K.rng.random() + m / 2)
        for s_, on in ((1, True), (-1, both)):
            if on:
                e = [p + UP * y0_, q + UP * y0_, q + UP * y1_, p + UP * y1_]
                if s_ < 0:
                    e = [e[1], e[0], e[3], e[2]]
                K.quads('lac', [[v + f * .018 * s_ for v in e]], f * s_, [[(uu[0], cv[0]), (uu[1], cv[0]), (uu[1], cv[1]), (uu[0], cv[1])]])
        if not simple:                                                                   # small gilded struts between the rails
            for x in ((.5,) if m < 1.7 else (.33, .67)):
                e = p + (q - p) * x
                K.beam(e + UP * (h * .70 + .036), e + UP * (h - .046), .065, .065, 'plate', 'met', skip='' if both else 'b', up=f)
    if snow:
        K.on(name + '_snow', lm='top', lmg=name + '_snow', lms=.6)
        for i in range(n):
            K.snowline([P[i] + t * .10 + UP * (h + .044), P[i + 1] - t * .10 + UP * (h + .044)], .115, .055, 0, .3, seed * 91 + i, .22, edge=.05)
    return K


# ------------------------------------------------------------------ small gear

def rope(K, pts, r=.035, seg=5, W=None, tint=None):
    return K.tube('deco', pts, r, seg, cell(DECO, 'rope', 3), 2.0 * r / .047, tint, W=W)


def tassel(K, p, k=1.0, seg=7, tint=None, knot=True):
    """gold tassel hanging from p, with a bow above"""
    c = cell(DECO, 'tassel')
    pr = [(0, -.42), (.088, -.43), (.070, -.14), (.048, -.055), (.054, -.03), (0, .01)]
    q = [(a * k, b * k) for a, b in pr]
    K.lathe('deco', q[::1], p, seg, c, mirror=True, rep=4, angle=80, tint=tint)
    if knot:
        p = np.asarray(p, float) + UP * .05 * k
        for sg in (-1, 1):
            t = np.linspace(0, 1, 7)
            x = sg * k * (.17 * np.sin(np.pi * t) ** .8) * (1 + .1 * np.sin(2 * np.pi * t))
            y = k * (.10 * np.sin(2 * np.pi * t + .5) + .02)
            K.tube('deco', p + np.stack([x, y, .02 * k * np.cos(np.pi * t)], 1), .022 * k, 4, cell(DECO, 'rope', 3), .9 * k, tint)
        K.lathe('deco', [(0, -.055 * k), (.052 * k, -.01 * k), (.045 * k, .03 * k), (0, .055 * k)], p, 6, cell(DECO, 'rope', 3), rep=1, mirror=True, angle=90, tint=tint)


def lantern(K, k=1.0, seg=10, hexa=False):
    """silk lantern around the origin (hook at y = .34 k)"""
    old = K.tint, K.cov
    K.tint, K.cov = (1, 0, 0), 1.0                                                       # channels of a "gear" material: shade, metal, colour mask, glow
    c = cell(DECO, 'skin')
    pr = [(.115, -.235), (.200, -.185), (.248, -.06), (.248, .06), (.200, .185), (.115, .235)]
    K.lathe('skin', [(a * k, b * k) for a, b in pr], (0, 0, 0), seg, c, rep=2, angle=90, mirror=True)
    K.cov = .10
    K.lathe('skin', [(.036 * k, -.62 * k), (.028 * k, -.42 * k), (.008 * k, -.27 * k)], (0, 0, 0), 5, cell(DECO, 'tassel'), mirror=True, rep=2, angle=80)
    K.tube('skin', [(0, .32 * k, 0), (0, .64 * k, 0)], .009, 4, cell(DECO, 'cord'), .4)
    K.tint, K.cov = old
    g = cell(MET, 'gold')
    for pr in ([(0, -.275), (.125, -.270), (.125, -.225)], [(.125, .225), (.125, .262), (.05, .29), (0, .34)]):
        K.lathe('met', [(a * k, b * k) for a, b in pr], (0, 0, 0), seg, g, mirror=True, rep=2, angle=35)


# ------------------------------------------------------------------ surfaces shaped by noise

CACHE = None                                                                             # folder for decimated meshes, set by the scene script


def cached(key, make):
    """arrays from make() kept in CACHE under a hash of key (list of arrays and values)"""
    import hashlib, os
    if not CACHE:
        return make()
    h = hashlib.md5()
    for k in key:
        h.update(k.tobytes() if isinstance(k, np.ndarray) else repr(k).encode())
    f = os.path.join(CACHE, h.hexdigest() + '.npz')
    if os.path.exists(f):
        z = np.load(f)
        return [z['a%d' % i] for i in range(len(z.files))]
    r = make()
    os.makedirs(CACHE, exist_ok=True)
    np.savez_compressed(f, **{'a%d' % i: x for i, x in enumerate(r)})
    return r


def reduce_mesh(V, F, tris):
    """decimated copy (vertices, triangles)"""
    o = geo.mesh('tmp', V, F, None, uv=np.zeros((F.size, 2)))
    geo.decimate(o, tris)
    me = o.data
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    geo.remove(o)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1), t.reshape(-1, 3)


def relief(o, V, F, mix=.78, k=90, crease=.64):
    """vertex normals from the dense surface (V, F): the shading keeps the forms that the reduced mesh has lost. Every corner listens only to
    the dense surface that looks the same way as its own face, so real edges stay crisp; crease = cosine from which on two sides count as an edge"""
    from scipy.spatial import cKDTree
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    c = V[F].mean(1)
    a = np.linalg.norm(n, axis=1)
    ok = a > 1e-9
    n, c, a = n[ok] / a[ok][:, None], c[ok], a[ok]
    me = o.data
    p, _ = geo.corners(o)
    fn = np.empty(len(me.polygons) * 3, np.float32)
    me.polygons.foreach_get('normal', fn)
    fn = fn.reshape(-1, 3)
    fn = np.repeat(np.stack([fn[:, 0], fn[:, 2], -fn[:, 1]], 1), 3, 0)
    d, i = cKDTree(c).query(p, k=k)
    w = np.clip((n[i] * fn[:, None]).sum(-1) - .15, 0, 1) * a[i] / (d + d[:, -1:] * .35)
    g = (n[i] * w[..., None]).sum(1)
    e = np.linalg.norm(g, axis=1, keepdims=True)
    N = unit(fn * (1 - mix) + np.where(e > 1e-9, g / np.maximum(e, 1e-9), fn) * mix)
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    o_ = np.argsort(vi, kind='stable')
    for q in np.split(o_, np.nonzero(np.diff(vi[o_]))[0] + 1):                            # corners of one point that nearly agree share one normal
        q = list(q)
        while q:
            m = N[q[0]].copy()
            for _ in range(2):
                near = [j for j in q if N[j] @ m > crease]
                m = unit(N[near].sum(0)) if near else m
            near = near or [q[0]]
            N[near] = m
            q = [j for j in q if j not in near]
    me.normals_split_custom_set(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    return o


def seam(T, S, reach=.5):
    """A rolled-up sheet closes along a line; reducing the mesh moves its two edges apart and the sky shows between them. Points and triangles of a strip that joins them again.
    T = triangles (n, 3, 3), S = the line (k, 3) from bottom to top"""
    from scipy.spatial import cKDTree
    _, first, t = np.unique(np.round(T.reshape(-1, 3) * 2000).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    V = T.reshape(-1, 3)[first]
    E = {(p, q) for a, b, c in t.reshape(-1, 3).tolist() for p, q in ((a, b), (b, c), (c, a))}
    nx = {p: q for p, q in E if (q, p) not in E}                                          # open edges, in the sense of their faces
    d, at = cKDTree(S).query(V)
    up, down = [], []
    while nx:
        L = [next((p for p in nx if d[p] > reach), next(iter(nx)))]                       # start away from the line
        while L[-1] in nx:
            L.append(nx.pop(L[-1]))
        run = []
        for p in L + [None]:
            if p is not None and d[p] <= reach:
                run.append(p)
            elif run:
                if len(run) > 1 and abs(int(at[run[-1]]) - int(at[run[0]])) > .1 * len(S):
                    (up if at[run[-1]] > at[run[0]] else down).append(run)
                run = []
    if not up or not down:
        return V, np.zeros((0, 3), int)
    a, b = max(up, key=len), max(down, key=len)[::-1]
    F, i, j = [], 0, 0
    while i < len(a) - 1 or j < len(b) - 1:
        if j == len(b) - 1 or (i < len(a) - 1 and at[a[i + 1]] <= at[b[j + 1]]):
            F.append((a[i + 1], a[i], b[j]))
            i += 1
        else:
            F.append((b[j], b[j + 1], a[i]))
            j += 1
    F = np.array(F)
    F = F[np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-5]
    u, F = np.unique(F, return_inverse=True)
    return V[u], F.reshape(-1, 3)


SEAMS = []


def shaped(name, P, material, tris, tile=2.7, cover=None, tint=None, seed=0, keep=None, smooth_=40, rot=0, soft=0.0, closed=False, **tags):
    """dense grid of points (a, b, 3), front = d/da x d/db -> decimated mesh with box mapping; cover, tint = functions(pos, normal)"""
    a, b = P.shape[:2]
    i = np.arange(a * b).reshape(a, b)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    V = P.reshape(-1, 3)
    if keep is not None:
        q = q[keep.ravel()[q].any(1)]
        u, inv = np.unique(q, return_inverse=True)
        q, V = inv.reshape(-1, 4), V[u]
    V = V.astype(np.float32)
    F = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    V0, F0 = V, F
    V, F = cached([V, F.astype(np.int32), tris], lambda: reduce_mesh(V, F, tris))
    o = geo.mesh(name, V, F, material, uv=np.zeros((F.size, 2)))
    if soft:
        geo.shade(o, 180)
        relief(o, V0, F0, soft)
        smooth_ = 0
    if closed:
        v, f = seam(geo.corners(o)[0].reshape(-1, 3, 3), P[0])
        if len(f):
            z = geo.mesh(name + '_seam', v, f, material, uv=np.zeros((f.size, 2)))
            geo.shade(z, 180)
            relief(z, V0, F0, soft)
            SEAMS.append(dress(z, tile, cover, tint, seed, 0, rot, late=1, **tags))
    return dress(o, tile, cover, tint, seed, smooth_, rot, **tags)


def dress(o, tile, cover, tint, seed, smooth_, rot=0, **tags):
    if smooth_:
        geo.shade(o, smooth_)
    geo.uvbox(o, tile, rot, off=tuple(np.random.default_rng(seed).random(2)))
    geo.settint(o, (1, 1, 1, 0))
    if tint is not None:
        geo.settint(o, tint)
    if cover is not None:
        geo.cover(o, cover)
    geo.tag(o, **tags)
    return o


def ledge_snow(lo=.55, hi=.85, seed=0, amt=1.0, f=.6):
    """cover function: snow on everything that lies flat enough, frayed by noise"""
    def g(p, n):
        return np.clip(smooth(lo, hi, n[:, 1] + .22 * fbm(p, f, 3, seed) + .10 * vnoise(p, f * 6, seed + 3)) * amt, 0, 1)
    return g


def rocktint(seed=0, lo=.72, hi=1.12, warm=.06):
    def g(p, n):
        t = lo + (hi - lo) * (.5 + .5 * fbm(p, .35, 3, seed))
        t = t * (.80 + .20 * np.clip(n[:, 1] + .6, 0, 1))
        w = warm * vnoise(p, .22, seed + 4)
        return np.stack([t * (1 + w), t, t * (1 - w)], 1).clip(0, 1)
    return g


def mossy(tint, seed=0, top=.9, amt=1.0):
    """tint function with moss on the damp foot and on shoulders that face up"""
    def g(p, n):
        t = np.asarray(tint(p, n), float)
        k = smooth(-.05, .40, fbm(p, 1.9, 4, seed + 20) + .55 * smooth(top, .05, p[:, 1]) - .32 + .35 * np.clip(n[:, 1], 0, 1)) * amt
        return (t * (1 - k[:, None]) + t * np.array([.70, .86, .40]) * .92 * k[:, None]).clip(0, 1)
    return g


def terraces(p, period=2.6, depth=.8, seed=0):
    """outward push that makes a rock face climb in uneven steps: every step ends in a ledge on which snow can lie"""
    a = p * [1, 0, 1]
    u = p[..., 1] / period + 1.5 * fbm(a, .30, 3, seed + 90) + .35 * fbm(a, 1.1, 2, seed + 91)
    i = np.floor(u)
    f = u - i
    d = depth * (.45 + 1.1 * (.5 + .5 * vnoise(np.stack([a[..., 0] * .35, i * 5.1, a[..., 2] * .35], -1), 1.0, seed + 92)))
    return d * (f - smooth(.80, 1.0, f))


def cells3(p, size, seed=0):
    """irregular blocks filling space: (block number hashes (.., 5) 0..1, distance to the block border in units of the block, offset from its centre)"""
    q = np.asarray(p, float) / np.asarray(size, float) + 500.0
    i = np.floor(q).astype(np.int64)
    d1, d2 = np.full(q.shape[:-1], 9.0), np.full(q.shape[:-1], 9.0)
    C, O = np.zeros(q.shape[:-1] + (3,), np.int64), np.zeros(q.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                j = i + [a, b, c]
                o = q - j - np.stack([_hash(j[..., 0], j[..., 1], j[..., 2], seed + k) for k in (1, 2, 3)], -1)
                d = np.linalg.norm(o, axis=-1)
                n = d < d1
                d2 = np.where(n, d1, np.minimum(d2, d))
                C, O, d1 = np.where(n[..., None], j, C), np.where(n[..., None], o, O), np.where(n, d, d1)
    H = np.stack([_hash(C[..., 0], C[..., 1], C[..., 2], seed + 10 + k) for k in range(5)], -1)
    return H, d2 - d1, O


def crag(p, seed=0, size=(3.0, 5.0, 3.0), amp=1.0, levels=3):
    """displacement of rock faces: blocks split along steep joints, every block with its own offset and tilt, cracks between them"""
    w = np.stack([fbm(p, .22, 3, seed + 80 + k) for k in range(3)], -1)
    q = p + w * np.asarray(size) * .30
    q = q + (q[..., 1:2] * np.array([.18, 0, -.10]))                                     # joints lean a little
    r, a, s_ = 0, 1.0, np.asarray(size, float)
    for l in range(levels):
        H, e, o = cells3(q, s_, seed + l * 31)
        t = (o * (H[..., 1:4] - [.5, .85, .5]) * [2.0, 1.5, 2.0]).sum(-1)
        r = r + a * ((H[..., 0] - .5) * 1.5 + t * .9 - .55 * np.clip(1 - e / .16, 0, 1) ** 1.5)
        a *= .42
        s_ = s_ * .40
    return amp * (r + .16 * fbm(p, 1.6, 4, seed + 70))
