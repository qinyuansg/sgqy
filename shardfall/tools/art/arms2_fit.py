"""Fittings shared by the arsenal: cords, tassels, rivets, trigger guards, grips. Units metres, game coordinates."""
import math
import numpy as np
import bpy
from ff import geo, rend
import ff_motif as M
import ff_prop as W
from ff_prop import (GOLD, BRASS, BRONZE, along, circle, copy_of, dome, fillet, frames, loft, lower, move, obj, rbox, resample, ring, rmax, rope, rounded, sdf, shape, smin, spline, tassel, tube,
                     turn, turned)

_m = {}


def mt(name, fn):
    """One Blender material per name"""
    try:
        old = _m[name].name in bpy.data.materials
    except (KeyError, ReferenceError):                                              # the scene was emptied in between
        old = False
    if not old:
        _m[name] = fn()
    return _m[name]


CORDS = {'red': (0.260, 0.020, 0.019), 'violet': (0.125, 0.044, 0.128), 'black': (0.030, 0.025, 0.027), 'indigo': (0.030, 0.042, 0.095), 'ivory': (0.50, 0.42, 0.30), 'saffron': (0.52, 0.24, 0.035), 'green': (0.030, 0.085, 0.050)}


def silk(col='red'):
    return mt('cord_' + col, lambda: W.cord('cord_' + col, CORDS[col]))


def brass(seed=0, **k):
    return mt('brass%s%s' % (seed, sorted(k.items(), key=str)), lambda: W.gold('brass', BRASS, tarnish=0.55, seed=seed, **k))


def gilt(seed=0, **k):
    return mt('gilt%s%s' % (seed, sorted(k.items(), key=str)), lambda: W.gold('gilt', GOLD, tarnish=0.42, seed=seed, **k))


def shide(k, name, at, node, mat, w=0.0105, h=0.0125, n=4, dens=1.0):
    """Folded paper streamer: n panels that step sideways in a zigzag, each turned a little against the last. at = upper middle; it hangs in the yz plane."""
    at = np.asarray(at, float)
    P = []
    x, y, z = 0.0, 0.0, 0.0
    for i in range(n):
        s = 1 if i % 2 else -1
        a = math.radians(16) * s
        e, f = np.array([math.sin(a), 0, math.cos(a)]), np.array([0.10 * s, -1.0, 0])                  # across, down
        o = np.array([x, y, z])
        P.append([o - e * w * 0.5, o + e * w * 0.5, o + e * w * 0.5 + f * h - np.array([0, 0.0022, 0]), o - e * w * 0.5 + f * h + np.array([0, 0.0022, 0])])
        q = o + f * h
        x, y, z = q[0], q[1] + 0.0012, q[2] + 0.0042 * (1 if i % 2 == 0 else -1) * (1.0 if i else 0.8)
    P = np.array(P) + at

    def fn(hi):
        r = []
        for i, q in enumerate(P):
            o = obj('sh', q, [[0, 1, 2, 3]], mat if hi else None, [(i * 0.03 + a * w, b * h) for a, b in ((0, 1), (1, 1), (1, 0), (0, 0))], 20, False)
            if o.data.polygons[0].normal.x > 0:
                o.data.flip_normals()
            geo.shade(o, 20)
            r.append(rounded(W.thick(o, 0.0004), 0.0001, 2, 30) if hi else o)
        return r

    def back(q):
        g = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
        r = dict(q, first=False, pos=(q['pos'] - q['nrm'] * 0.00006)[g], nrm=-q['nrm'][g])
        for a in ('uv', 'tan'):
            if q.get(a) is not None:
                r[a] = q[a][g] * (1 if a == 'uv' else np.array([1, 1, 1, -1]))
        return r
    k.part(name, fn, node, dens=dens, cage=0.0007, own=True, copies=[back])
    return P[-1].mean(0)


def cord_strip(k, name='cord', col='red', r=0.0022, kind='braid', dens=3.4, turns=None):
    """Reference cord for k.cord(): one braid repeat"""
    P = r * (9.0 if kind == 'braid' else 7.5)
    P = P * (turns or 1)
    k.strip(name, lambda z0, z1: rope('strip_' + name, [(0, 0, z0), (0, 0, (z0 + z1) / 2), (0, 0, z1)], r, silk(col), kind, seg=9, step=r * 0.25), r, P, dens)


def wrap_path(f, c0, c1, v, turns, r, n=48, a0=0.0, sink=0.12, wob=0.0, seed=0, lead=0.0):
    """Cord wound tightly around a body given by its distance function f(x, y, z). c0 -> c1 = axis, v = second direction across (the first is x)."""
    rng = np.random.default_rng(seed)
    c0, c1, v = (np.asarray(q, float) for q in (c0, c1, v))
    ax = c1 - c0
    N = int(turns * n) + 1
    t = np.linspace(0, 1, N)
    a = a0 + t * turns * 2 * np.pi
    c = c0 + ax * t[:, None]
    d = np.cos(a)[:, None] * np.array([1.0, 0, 0]) + np.sin(a)[:, None] * v
    lo, hi = np.zeros(N), np.full(N, 0.07)
    for _ in range(26):
        m = (lo + hi) / 2
        q = c + d * m[:, None]
        ins = f(q[:, 0], q[:, 1], q[:, 2]) < 0
        lo, hi = np.where(ins, m, lo), np.where(ins, hi, m)
    w = np.interp(np.arange(N), np.linspace(0, N - 1, max(4, int(turns * 7))), rng.normal(0, 1, max(4, int(turns * 7)))) * wob * r
    p = c + d * (lo + r * (1 - sink))[:, None] + ax / np.linalg.norm(ax) * w[:, None]
    return p, d


def outer_cord(k, name, p, d, strip, node=None, r=None, per=2, arc=226, seg=3, mask=0.0):
    """Light cord lying on a surface: only its outer side is modelled. d = outward directions along p"""
    s = k.strips[strip]
    r = r or s['r']
    kk = r / s['r']
    L = W.length(p)
    n = max(2, int(round(L / (s['P'] * kk / per))) + 1)
    c = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, c[-1], n)
    q = np.stack([np.interp(t, c, p[:, i]) for i in range(3)], 1)
    o = np.stack([np.interp(t, c, d[:, i]) for i in range(3)], 1)
    tg = np.gradient(q, axis=0)
    tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    o = o - tg * (o * tg).sum(1, keepdims=True)
    o /= np.linalg.norm(o, axis=1, keepdims=True)
    b = np.cross(tg, o)
    a = np.radians(np.linspace(-arc / 2, arc / 2, seg + 1))
    g = r / math.cos(math.radians(arc / seg / 2)) * 0.98
    V = [q[i] + g * (np.cos(a)[:, None] * o[i] + np.sin(a)[:, None] * b[i]) for i in range(n)]
    F, U = [], []
    m = seg + 1
    for i in range(n - 1):
        v0 = (i % per) / per
        for j in range(seg):
            F.append([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1])
            u0, u1 = 0.5 + a[j] / 2 / math.pi, 0.5 + a[j + 1] / 2 / math.pi
            U += [(u0, v0), (u0, v0 + 1 / per), (u1, v0 + 1 / per), (u1, v0)]
    ob = obj(name, np.concatenate(V), F, None, U, 70, False)
    # outside must point along d
    me = ob.data
    pl = me.polygons[0]
    nn = np.array([pl.normal[0], pl.normal[2], -pl.normal[1]])
    if nn @ (o[0] + 0) < 0 and nn @ (V[0][1] - q[0]) < 0:
        me.flip_normals()
    k.parts.append(dict(name=name, node=k.full(node), lo=[ob], hi=[], metal=0.0, mask=mask, em=0, mirror=0, copies=[], cage=0, dens=0, own=True, two=0, cost=6, ao=1.0, base=1, use=strip))


def add_wrap(k, name, f, c0, c1, v, turns, r, strip, node=None, seed=0, per=2, mask=0.0, a0=0.6):
    p, d = wrap_path(f, c0, c1, v, turns, r, seed=seed, wob=0.10, a0=a0)
    outer_cord(k, name, p, d, strip, node, r, per, mask=mask)


def add_tassel(k, name, at, L=0.062, r=0.0075, col='red', node=None, dens=0.9, seed=0, cap=True, metal=None, seg=9, n=230):
    """Silk tassel hanging from `at` (top of its metal cap): cap, neck ball and fringe of n threads (fewer = thicker, for coarse pictures)"""
    at = np.asarray(at, float)
    s = r / 0.0085
    prof = [(0, 0.0), (0.0040, 0.0), (0.0060, -0.0024), (0.0054, -0.0040), (0.0086, -0.0070), (0.0094, -0.0135), (0.0089, -0.0148), (0.0097, -0.0162), (0.0097, -0.0185), (0.0088, -0.0200)]
    prof = [(a * s, b * s) for a, b in prof]
    y1 = prof[-1][1]

    def fcap(hi):
        if hi:
            o = turned('cap', prof[::-1] + [], gilt(3), 40, 'y', at, r=0.0004 * s)
            return o
        return turned('cap', [(a, b) for a, b in [prof[0], prof[2], prof[4], prof[5], prof[8], prof[9]]][::-1], None, 8, 'y', at, smooth=70)
    if cap:
        k.part(name + '_cap', fcap, node, metal=1.0, dens=dens * 1.2, cage=0.0016)

    def ffr(hi):
        if hi:
            return tassel('fringe', at + [0, y1 + 0.001, 0], L, r * 0.98, silk(col), seed, n, thread=math.sqrt(230 / n))
        rng = np.random.default_rng(seed + 5)
        a = np.arange(seg) / seg * 2 * np.pi
        R = []
        for t, q in ((0, 0.86), (0.18, 1.18), (0.55, 1.36), (1.0, 1.52)):
            j = rng.normal(0, 0.05, seg) * t
            y = -L * t * (1 + (rng.uniform(-0.05, 0.045, seg) if t == 1 else 0))
            R.append(np.stack([np.cos(a) * r * (q + j), np.full(seg, y1 + 0.001) + y, np.sin(a) * r * (q + j)], 1) + at)
        R.append(np.stack([np.cos(a) * r * 0.30, np.full(seg, y1 - L * 0.955), np.sin(a) * r * 0.30], 1) + at)
        return loft('fringe', R, None, True, (False, True), 75)
    k.part(name, ffr, node, dens=dens, cage=0.0035)


def fstar(hi, a, b):
    return a if hi else b


def rivets(k, name, places, r=0.0030, h=0.0016, node=None, washer=True, mat=None, metal=1.0, dens=1.1, seg=7):
    """Dome-headed rivets on washers: places = [(at, axis, side)], all sharing one picture"""
    m = mat or gilt(5)
    base, ax0, sd0 = places[0]

    def one(hi):
        if hi:
            o = [dome('riv', base, r, h, m, ax0, sd0, 28, 6, 0.0004)]
            if washer:
                o.append(dome('wsh', base, r * 1.62, h * 0.30, m, ax0, sd0, 32, 3, 0.0004))
            return o
        return dome('riv', base, r * (1.5 if washer else 1.02), h * 0.98, None, ax0, sd0, seg, 2, 0.0002)
    cps = []
    for at, ax, sd in places[1:]:
        cps.append(_carry(base, ax0, sd0, at, ax, sd))
    k.part(name, one, node, metal=metal, dens=dens, cage=0.0012, copies=cps)


def _carry(a0, ax0, s0, a1, ax1, s1):
    """Copy that brings a head from one spot and direction to another"""
    e = {'x': np.array([1.0, 0, 0]), 'y': np.array([0, 1.0, 0]), 'z': np.array([0, 0, 1.0])}
    u = e[ax0] * s0 if ax0 != 'z' else e['z'] * s0
    v = e[ax1] * s1 if ax1 != 'z' else e['z'] * s1
    u, v = u.astype(float), v.astype(float)
    c = float(u @ v)
    if c > 0.999:
        M = np.eye(3)
    elif c < -0.999:
        w = np.array([0, 1.0, 0]) if abs(u[1]) < 0.5 else np.array([0, 0, 1.0])
        M = 2 * np.outer(w, w) - np.eye(3)
    else:
        w = np.cross(u, v)
        K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]])
        M = np.eye(3) + K + K @ K / (1 + c)

    def f(q):
        r = dict(q, first=False)
        r['pos'] = (q['pos'] - np.asarray(a0)) @ M.T + np.asarray(a1)
        r['nrm'] = q['nrm'] @ M.T
        if q.get('tan') is not None:
            r['tan'] = np.concatenate([q['tan'][:, :3] @ M.T, q['tan'][:, 3:]], 1)
        return r
    return f


def guard(k, name, pts, w=0.0055, th=0.0018, node=None, mat=None, n=11, dens=1.0, caps=True):
    """Trigger guard or bracket: flat strap along a path of (z, y) points; w = half width, th = half thickness"""
    m = mat or brass(2)
    P = resample([(0, y, z) for z, y in pts], n=60)
    Q = resample([(0, y, z) for z, y in pts], n=n)

    def f(hi):
        if hi:
            return loft(name, along(rbox(w, th, th * 0.85, 4), P, (0, 1, 0.001) if abs(P[-1][1] - P[0][1]) < 1 else (0, 1, 0)), m, True, (caps, caps), 50)
        return loft(name, along(np.array([(-w, th), (-w, -th), (w, -th), (w, th)]), Q, (0, 1, 0.001)), None, True, (caps, caps), 50)
    k.part(name, f, node, metal=1.0, dens=dens, cage=0.0015)


def strap_rings(P, w, th, n=4, hi=False):
    """Rings of a flat strap bent in the y-z plane: the section's thickness stays in that plane"""
    P = np.asarray(P, float)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    x = np.array([1.0, 0, 0])
    R = []
    s = rbox(w, th, th * 0.85, 4) if hi else np.array([(-w, th), (-w, -th), (w, -th), (w, th)])
    for i in range(len(P)):
        nrm = np.cross(x, t[i])
        R.append(P[i] + s[:, :1] * x + s[:, 1:] * nrm)
    return np.array(R)


def strap(k, name, pts, w=0.0055, th=0.0018, node=None, mat=None, n=11, dens=1.0, smooth_path=True, taper=None, cage=0.0015):
    """Bent strap in the plane x = 0 (trigger guards, hoops)"""
    m = mat or brass(2)
    pp = [(0, y, z) for z, y in pts]
    P, Q = resample(pp, n=70), resample(pp, n=n)

    def f(hi):
        R = strap_rings(P if hi else Q, w, th, hi=hi)
        if taper:
            c = (P if hi else Q)
            s = np.interp(np.linspace(0, 1, len(R)), np.linspace(0, 1, len(taper)), taper)
            R[:, :, 0] *= s[:, None]
        return loft(name, R, m if hi else None, True, (True, True), 50)
    k.part(name, f, node, metal=1.0, dens=dens, cage=cage)


def butt_cap(k, name, at, d, w, h, mat=None, node=None, p=2.6, dens=0.95, L=0.0205):
    """Brass cap that closes a pistol grip: at = where it starts, d = direction of the grip axis (down), w and h = half sizes across and fore-and-aft"""
    at, d = np.asarray(at, float), np.asarray(d, float)
    f = np.cross([1.0, 0, 0], d)
    m = mat or brass(1)
    q = L / 0.0202

    def fn(hi):
        T = [(0.0, 0.975), (0.0008, 1.03), (0.0050, 1.035), (0.0058, 1.0), (0.0075, 1.0), (0.0085, 1.045), (0.0150, 1.07), (0.0180, 1.00), (0.0202, 0.86)] if hi else [(0.0006, 0.90), (0.0, 1.03), (0.0060, 1.03), (0.0148, 1.07), (0.0202, 0.88)]
        R = []
        for t, s in T:
            r = ring(w * s, h * s, p, 56 if hi else 14)
            R.append(at + d * t * q + r[:, :1] * np.array([1.0, 0, 0]) + r[:, 1:] * f)
        return loft(name, R, m if hi else None, True, (True, True), 40)
    k.part(name, fn, node, metal=1, mirror=1, dens=dens, cage=0.0018)


def flower_knot(k, name, at, R, col, node=None, axis='x', side=-1, r=0.0022, dens=1.1, rot=0.0, petals=5, copies=(), tail=0.0, kind='braid', blunt=False):
    """Tied cord blossom as on the bell cannon of the painting: the detailed one is real knotted cord, the light one a petal-shaped cushion that carries its picture.
    axis, side = direction it faces. blunt = petals of the light cushion end in an edge instead of a point."""
    at = np.asarray(at, float)
    ax = 'xyz'.index(axis)
    e = [np.array([0, 0, 1.0]), np.array([0, 1.0, 0])] if ax == 0 else [np.array([1.0, 0, 0]), np.array([0, 1.0, 0])] if ax == 2 else [np.array([1.0, 0, 0]), np.array([0, 0, -1.0])]
    n = np.eye(3)[ax] * side

    def P(x, y, h):
        c, s = math.cos(rot), math.sin(rot)
        return at + e[0] * (x * c - y * s) + e[1] * (x * s + y * c) + n * h

    def edge(t, q=1.03, h=0.2):
        w = (math.cos(petals * t) * 0.5 + 0.5) ** 0.75
        g = (R * (0.36 + 0.68 * w) + r * 1.1) * q
        return P(math.sin(t) * g, math.cos(t) * g, r * h)
    turns = [(i // 4 + (-0.15, 0.15, 0.38, 0.62)[i % 4]) / petals * 2 * math.pi if blunt else i / (petals * 4) * 2 * math.pi for i in range(petals * 4)]
    back = W.plain_back([edge(t) for t in turns], n)                               # the knot can be seen from behind where it stands off

    def fn(hi):
        if hi:
            out = []
            for d in (-1, 1):                                                      # two cords side by side
                p = []
                for i in range(petals * 24 + 1):
                    t = i / 24 / petals * 2 * math.pi
                    w = (math.cos(petals * t) * 0.5 + 0.5) ** 0.75
                    q = R * (0.30 + 0.62 * w) + d * r * 0.98 * (0.55 + 0.45 * w)
                    p.append(P(math.sin(t) * q, math.cos(t) * q, r * (1.0 + 0.9 * math.sin(petals * t) * (1 - w))))
                out.append(rope('kn', p, r, silk(col), kind, seg=7, step=r * 0.4))
            for a in range(3):                                                      # woven heart
                b = a * math.pi / 3 + 0.3
                for o in (-1, 1):
                    p = [P(math.cos(b) * s_ - math.sin(b) * o * r * 1.05, math.sin(b) * s_ + math.cos(b) * o * r * 1.05, r * (2.2 + 0.7 * math.cos(s_ / R * 9 + a * 2 + o)) if abs(s_) < R * 0.36 else r * 0.7) for s_ in np.linspace(-R * 0.44, R * 0.44, 22)]
                    out.append(rope('kh', p, r, silk(col), kind, seg=7, step=r * 0.4))
            return out
        m = petals * 4
        V = [P(0, 0, r * 3.1)]
        for q, h in ((0.42, 2.9), (1.0, 1.9), (1.03, 0.2)):
            for i in range(m):
                t = i / m * 2 * math.pi
                if blunt:
                    t = (i // 4 + (-0.15, 0.15, 0.38, 0.62)[i % 4]) / petals * 2 * math.pi
                w = (math.cos(petals * t) * 0.5 + 0.5) ** 0.75
                g = R * (0.36 + 0.68 * w) + r * 1.1 if q > 0.5 else R * 0.42
                V.append(P(math.sin(t) * g * (q if q > 0.5 else 1), math.cos(t) * g * (q if q > 0.5 else 1), r * h))
        F = [[0, 1 + i, 1 + (i + 1) % m] for i in range(m)]
        for a in range(2):
            F += [[1 + a * m + i, 1 + (a + 1) * m + i, 1 + (a + 1) * m + (i + 1) % m, 1 + a * m + (i + 1) % m] for i in range(m)]
        U = []
        V = np.array(V)
        for f in F:
            for v in f:
                d = V[v] - at
                s = 1.12 if v > 2 * m else 1.0
                U.append((float(d @ e[0]) * s, float(d @ e[1]) * s))
        o = obj(name, V, F, None, U, 60, False)
        me = o.data
        if sum((np.array([p.normal[0], p.normal[2], -p.normal[1]]) @ n) * p.area for p in me.polygons) < 0:
            me.flip_normals()
        geo.shade(o, 60)
        o['uvok'] = True
        return o
    k.part(name, fn, node, dens=dens, cage=0.0040, copies=[back] + list(copies) + [(lambda q, c=c: c(back(q))) for c in copies])
