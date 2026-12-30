"""Everything that is built for the Saffron Works court (game coordinates, metres). saffron.py puts it together.

Inside x +-14, z +-16 and below 2.6 m the shapes follow the frozen blueprint tools/art/levels/foundry.json; the canyon,
the buildings, the canopies and everything above head height are free.
"""
import math
import numpy as np
import bpy
from ff import geo, img, mat, ph, rend
import ff_saffron as fs
from ff_saffron import Build, catenary, fbm, spline, ss

B = 'sub/foundry/'
SAFFRON, CRIMSON, INDIGO, CREAM = (0.82, 0.335, 0.022), (0.31, 0.015, 0.014), (0.026, 0.034, 0.12), (0.86, 0.70, 0.52)
RECT = [-14, -16, 14, 16]
VATS = [(-5.87, 6.05, 0), (-3.44, 6.44, 1), (4.23, 4.14, 2), (5.4, -5.8, 0), (3.76, -9.74, 1), (-3.72, -9.99, 2), (-10.52, 10.44, 0)]
DYE = [(0.030, 0.034, 0.13), (0.34, 0.016, 0.016), (0.62, 0.24, 0.012)]
WHEEL = np.array([-9.62, 4.02, -4.63])
M = {}


def V(*a):
    return np.array(a, float)


def materials():
    macro = (B + 'macro.jpg', RECT)
    sand = (B + 'sand', 1.0, 1.0)
    k = (1.25,) * 3
    mk = mat.make
    M.update(
        floor=mk('floor', B + 'flag', (1.02, 1.28, 1.53), wet=1, macro=macro, top=sand),
        stone=mk('stone', B + 'flag', (1.12, 1.26, 1.38), top=sand),
        wetstone=mk('wetstone', B + 'flag', (1.12, 1.26, 1.38), rough=(0.42, -0.04)),
        wall=mk('wall', B + 'flag', (1.34, 1.84, 2.06), top=sand),
        cliff=mk('cliff', B + 'cliff', (1.46, 1.62, 2.00), top=sand),
        plaster=mk('plaster', B + 'plaster', (1.22, 1.25, 1.28), top=sand),
        timber=mk('timber', B + 'timber', (1.45, 1.38, 1.30)),
        wetwood=mk('wetwood', B + 'timber', (0.92, 0.86, 0.80), rough=(0.62, -0.06)),
        sand=mk('sand', B + 'sand', (1.0, 1.0, 1.0)),
        linen=mk('linen', B + 'linen', (1.5, 1.5, 1.5), sh='cloth', two=1, trans=0.45, wind=0.05),
        print=mk('print', B + 'print', (1.0, 1.0, 1.0), sh='cloth', two=1, trans=0.42, wind=0.06),
        dye=mk('dye', B + 'dye', (1.0, 1.0, 1.0)),
        craft=mk('craft', B + 'craft', k),
        brass=mk('brass', B + 'brass', (1.62, 1.36, 0.98), rough=(0.80, -0.06), metal=0.62),
        iron=mk('iron', None, (0.13, 0.108, 0.096), rough=(0, 0.5), metal=0.5),
        gold=mk('gold', None, (1.0, 0.60, 0.17), rough=(0, 0.33), metal=0.72),
        paper=mk('paper', None, (0.80, 0.66, 0.44), rough=(0, 0.7), sh='cloth', two=1, trans=0.5, em=(0.30, 0.15, 0.05)),
        pane=mk('pane', None, (0.62, 0.44, 0.24), rough=(0, 0.8), em=(0.60, 0.28, 0.085)),
        water=mk('water', None, (0.095, 0.205, 0.185), rough=(0, 0.05), sh='water'),
        fall=mk('fall', B + 'fall', (3.6, 3.4, 3.15), rough=(0, 0.2), sh='leaf', two=1, trans=0.6, cut=0.42, em=(0.02, 0.022, 0.022)),
        plants=mk('plants', B + 'plants', (2.1, 1.85, 1.55), rough=(0, 0.75), sh='leaf', two=1, trans=0.35, wind=0.035, cut=0.4),
        decal=mk('decal', B + 'decal', (1.0, 1.0, 1.0), rough=(0, 0.5), sh='leaf', two=0, trans=0.0, cut=0.5))
    mat.REG['fall']['flow'] = 1.4                            # falling water: its picture (2 m high) moves down that often per second
    return M


# ------------------------------------------------------------------ small vocabulary

def beam(b, a, c, w, h, **k):
    L = float(np.linalg.norm(np.asarray(c, float) - np.asarray(a, float)))
    k.setdefault('segs', max(1, min(4, int(L / 1.6))))
    k.setdefault('ch', 0.016)
    k.setdefault('wob', 0.045)
    k.setdefault('m', 1.25)
    b.bar(a, c, w, h, **k)


def rough(b, a, c, w, h, **k):
    """beam for the distance: no chamfer, one piece"""
    b.bar(a, c, w, h, ch=0, segs=1, wob=k.pop('wob', 0.05), m=k.pop('m', 1.25), **k)


def deck(b, x0, x1, z0, z1, y, along='x', w=0.30, th=0.05, over=0.06, fine=True, tint=None):
    r = b.rng
    a0, a1, c0, c1 = (x0, x1, z0, z1) if along == 'x' else (z0, z1, x0, x1)
    c = c0
    while c < c1 - 0.05:
        q = min(w * r.uniform(0.75, 1.25), c1 - c)
        s, e = a0 - r.uniform(0, over), a1 + r.uniform(0, over)
        yy = y - th / 2 + r.normal(0, 0.004)
        p0, p1 = (V(s, yy, c + q / 2), V(e, yy, c + q / 2)) if along == 'x' else (V(c + q / 2, yy, s), V(c + q / 2, yy, e))
        (beam if fine else rough)(b, p0, p1, q - 0.014, th, tint=tint, var=0.28)
        c += q


def railing(b, pts, h=0.95, step=1.5, fine=True, rope=None, low=True, k=1.0, tint=None):
    """Rough posts with two rails along points. k = how much stouter than life: rails thinner than a pixel break up into dots, so what
    stands far off (nobody comes nearer than the yard) gets timbers of about 1/220 of its distance."""
    p = spline(pts, max(2, int(sum(np.linalg.norm(np.diff(np.asarray(pts, float), axis=0), axis=1)) / step) + 1)) if len(pts) > 2 else np.asarray(pts, float)
    if len(pts) == 2:
        n = max(1, int(round(np.linalg.norm(p[1] - p[0]) / step)))
        p = p[0] + (p[1] - p[0]) * np.linspace(0, 1, n + 1)[:, None]
    r = b.rng
    top = []
    for q in p:
        t = q + V(r.normal(0, 0.03), h * r.uniform(0.96, 1.08), r.normal(0, 0.03))
        (beam if fine else rough)(b, q - V(0, 0.1, 0), t + V(0, 0.08 * k, 0), 0.10 * k, 0.10 * k, tint=tint, **({'segs': 1} if fine else {}))
        top.append(t)
    for i in range(len(p) - 1):
        a, c = top[i], top[i + 1]
        if rope is not None:
            rope.tube(catenary(a, c, 0.10, 5), 0.022, 4, uvrow=(0.25, 0.5, 0.7), caps=False)
        else:
            rough(b, a, c, 0.07 * k ** 1.2, 0.07 * k ** 1.2, tint=tint)
        if low:
            rough(b, a - V(0, h * 0.5, 0), c - V(0, h * 0.5, 0), 0.055 * k ** 1.2, 0.055 * k ** 1.2, tint=tint)
    return top


def rope(b, pts, r=0.028, seg=5, caps=False):
    b.tube(pts, r, seg, uvrow=(0.25, 0.5, r / 0.028 * 0.9), caps=caps)


def loops(b, a, c, r_post, r=0.03, turns=3, axis=1):
    """Rope wound round a post between two points: one low band per turn"""
    a, c = np.asarray(a, float), np.asarray(c, float)
    d = (c - a) / np.linalg.norm(c - a)
    for i in range(turns):
        q = a + (c - a) * ((i + 0.5) / turns)
        s = b.rng.uniform(0.9, 1.1)
        b.tube([q - d * r * 0.95, q, q + d * r * 0.95], [r_post, r_post + r * 1.5 * s, r_post], 8, uvrow=(0.25, 0.5, r / 0.028 * 0.9), caps=False)


def lotus(bp, bt, c, s=1.0, seed=0, tint=(1, 1, 1)):
    """Folded paper lotus lamp: petals with a crease, open towards the sky. c = foot of the flower."""
    r = np.random.default_rng(seed)
    c = np.asarray(c, float)
    for ring, (n, r0, r1, r2, h1, h2, w) in enumerate(((8, 0.05, 0.215, 0.31, 0.055, 0.20, 0.088), (7, 0.045, 0.150, 0.185, 0.13, 0.315, 0.075), (5, 0.03, 0.075, 0.055, 0.16, 0.36, 0.052))):
        for i in range(n):
            a = (i + 0.5 * (ring % 2)) / n * 2 * np.pi + r.normal(0, 0.05)
            d, t = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a))
            j = r.normal(0, 0.008, 3)
            p0 = c + d * r0 * s
            m0 = c + (d * (r1 - 0.022) + V(0, h1, 0) + j) * s
            ml, mr = c + (d * r1 + V(0, h1 + 0.02, 0) + t * w + j) * s, c + (d * r1 + V(0, h1 + 0.02, 0) - t * w + j) * s
            tip = c + (d * r2 + V(0, h2, 0) + j) * s
            k = r.uniform(0.86, 1.0)
            for q in ((p0, m0, ml), (m0, tip, ml), (p0, mr, m0), (m0, mr, tip)):
                nrm = np.cross(q[1] - q[0], q[2] - q[0])
                bp.add(np.array(q), None, None, np.tile(nrm, (3, 1)), (tint[0] * k, tint[1] * k, tint[2] * k, 0), [[0, 1, 2]], [[(0, 0), (1, 0), (0, 1)]])
    bt.lathe([(0.0, -0.05 * s), (0.055 * s, -0.045 * s), (0.075 * s, 0.0), (0.05 * s, 0.03 * s)], c, 6, tint=(0.6, 0.5, 0.4))


def lamp_pole(bt, bp, br, p, h=3.6, s=1.15, seed=0):
    p = np.asarray(p, float)
    r = np.random.default_rng(seed)
    t = p + V(r.normal(0, 0.03), h, r.normal(0, 0.03))
    beam(bt, p, t, 0.13, 0.13, taper=0.72, segs=2)
    bt.bar(t - V(0.24, 0.10, 0), t + V(0.24, -0.10, 0), 0.06, 0.06, ch=0.008)
    bt.bar(t - V(0, 0.10, 0.24), t + V(0, -0.10, 0.24), 0.06, 0.06, ch=0.008)
    loops(br, t - V(0, 0.55, 0), t - V(0, 0.38, 0), 0.055, 0.016, 3)
    lotus(bp, bt, t + V(0, 0.05, 0), s, seed)


def cell(i, pad=0.003):
    """Length i of the printed cloth atlas as (u0, u1, v0, v1)"""
    return i % 4 / 4 + pad, (i % 4 + 1) / 4 - pad, 0.5 - i // 4 * 0.5 + pad, 1 - i // 4 * 0.5 - pad


def length(name, a, c, drop, which, part=(0.0, 1.0), folds=3.0, amp=0.05, nu=8, nv=14, tris=110, seed=0, wind=(0, 0, 0.25), weight=None, gather=0.90, low=0.0, turned=False, **tags):
    """A length of printed cloth hanging from a to c (its upper edge), drop metres long. which = column of the print atlas.
    Its print reads right for somebody who has a on his left; turned = for somebody on the other side."""
    a, c = np.asarray(a, float), np.asarray(c, float)
    r = np.random.default_rng(seed + 100)
    d = c - a
    L = np.linalg.norm(d)
    d /= L
    n = np.cross(d, V(0, 1, 0))
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    f0, f1 = r.uniform(0, 6.3, 2)
    fold = np.sin(u * folds * 2 * np.pi + f0) * (0.45 + 0.55 * v) + 0.4 * np.sin(u * folds * 3.7 * np.pi + f1 + v * 2)
    P = a + d * ((0.5 + (u - 0.5) * gather) * L)[..., None] + V(0, -1, 0) * (v * drop * (1 - 0.02 * np.cos(u * 9 + f1)))[..., None] + n * (fold * amp * 0.6)[..., None]
    pin = np.zeros(u.shape, bool)
    pin[0] = True
    u0, u1, v0, v1 = cell(which)
    v0, v1 = v1 + (v0 - v1) * part[1], v1 + (v0 - v1) * part[0]
    uv = np.stack([u0 + (u1 - u0) * u, v1 + (v0 - v1) * v], -1)
    o = fs.cloth(name, P, uv, pin, M['print'], frames=30, wind=wind, stiff=10, bend=0.6, seed=seed, tris=tris)
    top, bot = P[..., 1].max(), P[..., 1].min()
    geo.wind(o, lambda p, q: np.clip((top - p[:, 1]) / (top - bot), 0, 1) ** 1.3)
    geo.settint(o, (1, 1, 1, 0))
    fs.chart_uv(o, L / (u1 - u0), drop / (v1 - v0))
    if turned:
        turn_print(o, which)
    geo.tag(o, **dict(dict(lm='auto', lms=0.3, fl=2, free=1), **tags))
    return o


def turn_print(o, which):
    """Mirrors the print on a length of cloth, its place in the light map stays"""
    u0, u1 = cell(which)[:2]
    l = o.data.uv_layers['UV']
    t = np.empty(len(o.data.loops) * 2, np.float32)
    l.data.foreach_get('uv', t)
    t[::2] = u0 + u1 - t[::2]
    l.data.foreach_set('uv', t)


def drape(name, E, path, which, width, wet=0.0, amp=0.022, seed=0, nu=8, tris=120, v0=0.02, **tags):
    """Cloth laid over an edge. E(u) -> (point, outward direction) along the edge for u in 0..1, path = [(out, height), ...] from its
    inner end over the edge down to its hem, wet = share of the length that is soaked and darker."""
    r = np.random.default_rng(seed + 500)
    q = np.asarray(path, float)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    s = np.unique(np.concatenate([L, np.linspace(0, L[-1], 9)]).round(3))
    o_, y_ = np.interp(s, L, q[:, 0]), np.interp(s, L, q[:, 1])
    down = np.clip((q[:, 1].max() - y_) / 0.5, 0, 1) * (s > L[q[:, 1].argmax()])
    u = np.linspace(0, 1, nu + 1)
    f0, f1 = r.uniform(0, 6.3, 2)
    fold = 0.5 + 0.5 * np.sin(u * 2.3 * 2 * np.pi + f0) + 0.35 * np.sin(u * 4.1 * 2 * np.pi + f1)
    P = np.empty((len(s), nu + 1, 3))
    for j in range(len(s)):
        uu = 0.5 + (u - 0.5) * (1 - 0.10 * down[j]) + 0.02 * np.sin(s[j] * 5 + f1) * down[j]
        for i in range(nu + 1):
            p, n = E(uu[i])
            P[j, i] = np.asarray(p) + np.asarray(n) * (o_[j] + amp * fold[i] * (0.15 + down[j])) + V(0, y_[j] + 0.004 * r.normal() - 0.02 * (j == len(s) - 1) * fold[i], 0)
    c = cell(which)
    k = 2.05 * width / 0.95                                  # length of cloth in one picture
    v = np.clip(v0 + s / k, 0, 1)
    U = np.stack([np.broadcast_to(c[0] + (c[1] - c[0]) * u, P.shape[:2]), np.broadcast_to((c[3] + (c[2] - c[3]) * v)[:, None], P.shape[:2])], -1)
    i = np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])
    Q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    o = fs.mesh_arrays(name, P.reshape(-1, 3), Q, M['print'], U.reshape(-1, 2)[Q].reshape(-1, 2))
    y0 = q[:, 1].max()
    geo.settint(o, (1, 1, 1, 0))
    if wet:
        lim = L[-1] * wet
        kk = np.repeat(np.repeat((s[1:] + s[:-1])[:, None] / 2 < lim, nu, 1).ravel(), 4)
        geo.settint(o, lambda p, n: np.where(kk[:, None], 0.42, 1.0) * np.ones((1, 3)))
    if tris and geo.tris(o) > tris:
        geo.decimate(o, tris)
    geo.shade(o, 180)
    geo.wind(o, lambda p, n: 0.35 * np.clip((y0 - 0.25 - p[:, 1]) / 0.8, 0, 1))
    fs.chart_uv(o, width / (c[1] - c[0]), k / (c[3] - c[2]))
    geo.tag(o, **dict(dict(lm='auto', lms=0.6, fl=2, free=1), **tags))
    return o


def fall(b, top, bot, w, side=(1, 0, 0), bow=0.3, n=5, seed=0, width2=None):
    """A dense jet from top to bot that leaves level and bends down. side = direction of its width."""
    top, bot, side = np.asarray(top, float), np.asarray(bot, float), np.asarray(side, float)
    r = np.random.default_rng(seed)
    t = np.linspace(0, 1, n + 1)
    h = np.stack([top[0] + (bot[0] - top[0]) * np.sqrt(t), top[1] + (bot[1] - top[1]) * t, top[2] + (bot[2] - top[2]) * np.sqrt(t)], 1) if bow else top + (bot - top) * t[:, None]
    ww = w * (1 - 0.07 * np.sin(t * np.pi)) if width2 is None else w + (width2 - w) * t
    u = np.linspace(-0.5, 0.5, 5)
    nrm = np.cross(side, bot - top)
    nrm /= max(np.linalg.norm(nrm), 1e-9)
    P = h[:, None] + (u[None, :, None] * ww[:, None, None]) * side + nrm * (r.normal(0, 0.03, (n + 1, 5)) + 0.16 * w * np.cos(u * np.pi)[None])[..., None]
    L = np.linalg.norm(bot - top)
    q = (u + 0.5) * (1 if r.random() < 0.5 else -1) % 1.0001
    U = np.stack([np.broadcast_to(0.005 + 0.24 * q, (n + 1, 5)), np.broadcast_to((r.uniform(0, 1) - t * L / 2)[:, None], (n + 1, 5))], -1)
    b.sheet(P[::-1], U[::-1], tint=(1, 1, 1, 0))


def curtain(b, x0, y0, y1, za, zb, seed=0, back=0.34, v=0.6, strands=3, cling=0.10, spill=0.10):
    """Water that slides over a stone lip and falls towards +x. The outer face of the stone is at x0, the water stands at y0 above and at y1 below.
    A clear sheet clings to the stone (cling = how far it stands off at the foot); loose strands leap out in front of it with speed v."""
    r = np.random.default_rng(seed + 500)
    h = y0 - y1

    def hang(path, z0, z1, u0, u1, nu, amp, tint, seed_):
        """path = (x, y) from the pool to the foot"""
        path = np.asarray(path, float)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        z = np.linspace(z0, z1, nu + 1)
        t = np.clip((y0 - path[:, 1]) / h, 0, 1)
        q = np.stack([np.broadcast_to(z, (len(s), nu + 1)), np.broadcast_to(s[:, None] * 0.35 + seed_ * 7.3, (len(s), nu + 1)), np.zeros((len(s), nu + 1))], -1).reshape(-1, 3)
        n0, n1 = (fbm(q + [0, k, 0], 2.1, 2, seed=77).reshape(len(s), nu + 1) for k in (0.0, 41.0))
        g = (0.15 + 0.85 * t)[:, None]
        P = np.stack([path[:, :1] + amp * n0 * g, path[:, 1:] + 0.008 * n1 * (1 - t[:, None]), z[None] * (1 - 0.05 * t[:, None]) + (z0 + z1) / 2 * 0.05 * t[:, None] + 0.05 * n1 * g], -1)
        U = np.stack([np.broadcast_to(np.linspace(u0, u1, nu + 1), (len(s), nu + 1)), np.broadcast_to((r.random() - s / 2)[:, None], (len(s), nu + 1))], -1)
        i = np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])
        Q = np.stack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]], -1).reshape(-1, 4)
        N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)).reshape(-1, 3)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        N = np.where((N[:, :1] + 0.5 * N[:, 1:2]) < 0, -N, N)
        N = N + V(0, 0.55, 0) + 0.35 * np.stack([0 * n0, n1, n0], -1).reshape(-1, 3)      # its waves look up: they mirror the sky
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        k = (tint[0] + (1 - tint[0]) * ss(0.0, 1.0, t))[:, None, None] * (1 + 0.10 * n0[..., None]) * np.array([1 - 0.10 * (1 - t), np.ones(len(t)), 1 + 0 * t]).T[:, None, :]
        flat = np.stack([np.broadcast_to(z, (len(s), nu + 1)), np.broadcast_to(s[:, None], (len(s), nu + 1))], -1).reshape(-1, 2)
        b.add(P.reshape(-1, 3), Q, U.reshape(-1, 2)[Q], N, np.concatenate([np.clip(k, 0, 1).reshape(-1, 3), np.zeros((len(N), 1))], 1), flat=flat)
    n = max(1, int(round((zb - za) / 1.12)))
    w = (zb - za) / n
    rows = np.linspace(0, 1, max(2, int(math.ceil(h / 0.42))) + 1)[1:]
    for i in range(n):
        z0, z1 = za + i * w - 0.07, za + (i + 1) * w + 0.07
        o = 0.006 * (i % 2)
        path = [(x0 - back, y0 - 0.004), (x0 - 0.13, y0 + 0.004 + o), (x0 + 0.005, y0 - 0.006 + o), (x0 + 0.065 + o, y0 - 0.055)] + [(x0 + 0.075 + o + cling * k ** 1.5, y0 - 0.055 - (h - 0.03) * k) for k in rows]
        hang(path, z0, z1, *((0.503, 0.997) if r.random() < 0.5 else (0.997, 0.503)), 5, 0.035, (0.62,), i + seed * 3)
    for i in range(strands):
        ww = r.uniform(0.42, 0.72)
        zc = za + (zb - za) * (i + r.uniform(0.25, 0.75)) / strands
        zc = min(max(zc, za + ww / 2), zb - ww / 2)
        q = v * r.uniform(0.7, 1.25)
        T = math.sqrt(2 * (h + 0.05) / 9.81)
        tt = np.linspace(0, T, max(3, int(math.ceil(h / 0.40))) + 1)
        path = [(x0 - spill - 0.10, y0 + 0.006), (x0 - 0.02, y0 + 0.016)] + [(x0 + 0.05 + q * a, y0 + 0.012 - 4.905 * a * a) for a in tt]
        hang(path, zc - ww / 2, zc + ww / 2, *((0.255, 0.495) if r.random() < 0.5 else (0.495, 0.255)), 3, 0.05, (0.80,), 50 + i + seed * 3)


def froth(b, x, y, z, rx, rz, seed=0, h=0.07):
    """Boiling water where a fall strikes: a low heap that runs out into the foam"""
    r = np.random.default_rng(seed + 40)
    a = r.uniform(0, 2 * np.pi)
    c, s = math.cos(a), math.sin(a)
    j, i = np.meshgrid(np.linspace(-1, 1, 5), np.linspace(-1, 1, 5), indexing='ij')
    d = np.clip(1 - (i * i + j * j) * 0.8, 0, 1)
    P = np.stack([x + rx * i, y + 0.006 + 0.002 * (seed % 3) + h * d * (0.75 + 0.9 * r.random(i.shape)), z + rz * j], -1)
    U = np.stack([0.75 + 0.17 * (i * c - j * s), 0.25 + 0.17 * (i * s + j * c)], -1)
    k = r.uniform(0.90, 1.0)
    b.sheet(P, U, (k, k, k, 0), flip=np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0])[1] < 0)


def foam(b, x, y, z, rx, rz, seed=0):
    """Froth on the water where a jet strikes"""
    r = np.random.default_rng(seed)
    a = r.uniform(0, 2 * np.pi)
    c, s = math.cos(a), math.sin(a)
    P = [(x + rx * i, y + 0.008 + 0.002 * (seed % 3), z + rz * j) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    uv = [(0.75 + 0.17 * (i * c - j * s), 0.25 + 0.17 * (i * s + j * c)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    k = r.uniform(0.85, 1.0)
    b.add(P, [[0, 1, 2, 3]], [uv], np.tile([0, 1.0, 0], (4, 1)), (k, k, k, 0))


# ------------------------------------------------------------------ floor

def _clip(poly, x0, z0, x1, z1):
    """Sutherland-Hodgman against a rectangle"""
    for ax, lim, sg in ((0, x0, 1), (0, x1, -1), (1, z0, 1), (1, z1, -1)):
        out = []
        for i in range(len(poly)):
            a, b = poly[i], poly[(i + 1) % len(poly)]
            ia, ib = (a[ax] - lim) * sg >= 0, (b[ax] - lim) * sg >= 0
            if ia:
                out.append(a)
            if ia != ib:
                t = (lim - a[ax]) / (b[ax] - a[ax])
                out.append(a + (b - a) * t)
        poly = out
        if len(poly) < 3:
            return None
    return np.array(poly)


def paving(b, rect, y, seed, row=(0.8, 1.35), lng=(0.9, 2.0), bend=0.010, wobble=0.16, gap=(0.010, 0.028), th=0.035, skip=None, tone=None, m=2.0, cover=0.0, chips=0.12, out=None):
    """Irregular flags in gently curved rows; out = list that receives their outlines"""
    r = np.random.default_rng(seed)
    x0, z0, x1, z1 = rect
    cx = (x0 + x1) / 2

    def warp(p):
        p = np.asarray(p, float)
        q = np.stack([p[:, 0], np.full(len(p), seed * 3.7), p[:, 1]], 1)
        dx, dz = fbm(q, 0.55, 2, seed=seed) * wobble + fbm(q, 0.13, 1, seed=seed + 1) * 0.8, fbm(q, 0.55, 2, seed=seed + 2) * wobble + fbm(q, 0.11, 1, seed=seed + 3) * 1.1
        return np.stack([p[:, 0] + dx, p[:, 1] + dz + bend * (p[:, 0] - cx - 5) ** 2 - bend * 60], 1)
    t = z0 - 6.0
    n = 0
    while t < z1 + 6:
        d = r.uniform(*row)
        s = x0 - 3 - r.uniform(0, 1.5)
        while s < x1 + 3:
            l = r.uniform(*lng)
            pts = [(s, t)]
            if l > 1.25:
                pts.append((s + l * r.uniform(0.35, 0.65), t))
            pts += [(s + l, t), (s + l, t + d)]
            if l > 1.25:
                pts.append((s + l * r.uniform(0.35, 0.65), t + d))
            pts.append((s, t + d))
            s += l
            q = warp(pts)
            if r.random() < chips:                           # a broken corner
                i = r.integers(len(q))
                a, c, e = q[i - 1], q[i], q[(i + 1) % len(q)]
                k = r.uniform(0.18, 0.4)
                q = np.concatenate([q[:i], [c + (a - c) * k, c + (e - c) * k * r.uniform(0.5, 1.2)], q[i + 1:]])
            q = _clip([np.array(w) for w in q], x0, z0, x1, z1)
            if q is None:
                continue
            keep = [0]
            for i in range(1, len(q)):
                if np.linalg.norm(q[i] - q[keep[-1]]) > 0.06:
                    keep.append(i)
            if len(keep) > 2 and np.linalg.norm(q[keep[-1]] - q[0]) < 0.06:
                keep.pop()
            q = q[keep]
            if len(q) < 3:
                continue
            c = q.mean(0)
            ar = 0.5 * abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]))
            if ar < 0.05 or (skip and skip(c, q)):
                continue
            g = r.uniform(*gap)
            e = np.roll(q, -1, 0) - q
            nr = np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-6)
            if (nr * (q + e / 2 - c)).sum(1).mean() < 0:
                nr = -nr
            mt = nr + np.roll(nr, 1, 0)
            mt /= np.maximum((mt ** 2).sum(1, keepdims=True) / 2, 0.35)
            q = q - mt * g
            tn = np.array([0.80, 0.80, 0.80]) * (1 + r.normal(0, 0.05, 3) * [1, 0.7, 0.7]) * (tone(c) if tone else 1)
            if r.random() < 0.10:
                tn = tn * [0.86, 0.77, 0.74]
            elif r.random() < 0.14:
                tn = tn * [1.06, 1.10, 1.11]
            if out is not None:
                out.append(q)
            b.slab(q, y + r.normal(0, 0.0035), th, r.uniform(0.010, 0.020), m, tuple(r.normal(0, 0.0022, 2)), tn, 0.16, cover, r.choice([0, 0, 1, 2, 3]) * np.pi / 2 + r.normal(0, 0.1))
            n += 1
        t += d
    return n


def _hole(c, q):
    x, z = c
    if 7.98 < x < 13.25 and (-14.98 < z < -4.62 or 3.66 < z < 14.02):
        return True
    if x < -5.3 and -6.25 < z < -3.0:
        return True
    for vx, vz, _ in VATS:
        if np.hypot(q[:, 0] - vx, q[:, 1] - vz).max() < 1.08:
            return True
    return False


def _tone(c):
    """Large soft patches: warm, grey, trodden pale along the ways between the two gates"""
    p = V(c[0], 0, c[1])[None]
    a = float(fbm(p, 0.16, 3, seed=71)[0])
    w = float(ss(3.8, 1.0, abs(c[0] - 1.2 * math.sin(c[1] * 0.22))))
    return np.array([1 + 0.16 * a, 1 + 0.10 * a, 1 + 0.05 * a]) * (1 + 0.10 * w)


def seams(flags, top, seed=5):
    """Cracks across the yard that were mended with brass: they follow the joints of the paving where they can and break through the stones
    where they must, in the wide arcs of the painting. flags = outlines, top(x, z) = height of the stones there."""
    from PIL import Image, ImageDraw
    from scipy.ndimage import uniform_filter
    import heapq
    r = np.random.default_rng(seed)
    h = 0.04                                                 # raster: how much of a cell is stone
    nx, nz = int(28 / h), int(32 / h)
    im = Image.new('L', (nx * 4, nz * 4), 0)
    d = ImageDraw.Draw(im)
    for q in flags:
        d.polygon([((x + 14) / h * 4, (z + 16) / h * 4) for x, z in q], fill=255)
    stone = np.asarray(im.resize((nx, nz), Image.BOX), np.float32) / 255
    full = uniform_filter(stone, 11)
    x, z = np.meshgrid((np.arange(nx) + 0.5) * h - 14, (np.arange(nz) + 0.5) * h - 16)
    grain = fbm(np.stack([x, 0 * x, z], -1).reshape(-1, 3), 2.6, 3, seed=19).reshape(x.shape)
    cost = 1 + stone ** 1.5 * (1.15 + 2.6 * np.clip(grain, -0.3, 0.6)) + 60 * (full < 0.62)
    cell = lambda p: (int((p[1] + 16) / h), int((p[0] + 14) / h))

    def way(a, c):
        """Cheapest path between two points, from raster cell to raster cell"""
        a, c = cell(a), cell(c)
        lo, hi = np.maximum(np.minimum(a, c) - 22, 1), np.minimum(np.maximum(a, c) + 22, [nz - 2, nx - 2])
        best, back, todo = {a: 0.0}, {}, [(0.0, a)]
        while todo:
            k, p = heapq.heappop(todo)
            if p == c:
                break
            if k > best[p]:
                continue
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    q = (p[0] + i, p[1] + j)
                    if (i or j) and lo[0] <= q[0] <= hi[0] and lo[1] <= q[1] <= hi[1]:
                        w = k + math.hypot(i, j) * (cost[p] + cost[q]) / 2
                        if w < best.get(q, 1e9):
                            best[q], back[q] = w, p
                            heapq.heappush(todo, (w, q))
        out = [c]
        while out[-1] != a:
            out.append(back[out[-1]])
        P = (np.array(out[::-1], float)[:, ::-1] + 0.5) * h - [14, 16]
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        return P

    g = Build('inlay', M['gold'], 12, lmg='floor', fl=0, ride=1)
    total = [0.0, 0]

    def pour(P, thick, t0, t1):
        """Brass along a path; t0 / t1: it thins out at this end"""
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        if s[-1] < 0.25:
            return
        n = max(3, int(s[-1] / 0.115) + 1)
        x = np.linspace(0, s[-1], n)
        P = np.stack([np.interp(x, s, P[:, k]) for k in (0, 1)], 1)
        T = np.gradient(P, axis=0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6)
        S = np.stack([-T[:, 1], T[:, 0]], 1)
        E = np.linspace(-0.065, 0.065, 27)
        A, B, Y, open_ = np.zeros(n), np.zeros(n), np.zeros(n), np.zeros(n)
        nz_ = fbm(np.stack([P[:, 0], np.zeros(n), P[:, 1]], 1), 2.3, 3, seed=9)
        for i in range(n):
            H = np.array([top(*(P[i] + S[i] * e)) for e in E])
            hi = np.median(H[H > -0.012]) if (H > -0.012).any() else 0.0
            void = H < hi - 0.011
            j = [k for k in range(9, 18) if void[k]]
            if j:                                            # in a joint: from stone to stone, a hair below their faces
                k0 = k1 = min(j, key=lambda k: abs(k - 13))
                while k0 > 0 and void[k0 - 1]:
                    k0 -= 1
                while k1 < 26 and void[k1 + 1]:
                    k1 += 1
                A[i], Y[i] = max(E[k0] - 0.004, -0.034), hi - 0.0035
                B[i] = min(E[k1] + 0.004, A[i] + 0.027 * (1 + 0.5 * nz_[i]))
                open_[i] = E[k1] + 0.004 - B[i] > 0.004
            else:                                            # a crack in a stone
                w = thick * (1 + 0.9 * nz_[i])
                A[i], B[i], Y[i] = -w, w, H[11:16].max() + 0.0012
        k = np.ones(n)
        if t0:
            k = np.minimum(k, 0.18 + 0.82 * np.clip(x / 0.30, 0, 1))
        if t1:
            k = np.minimum(k, 0.18 + 0.82 * np.clip((s[-1] - x) / 0.30, 0, 1))
        m = (A + B) / 2
        A, B = m + (A - m) * k, m + (B - m) * k
        Y = np.maximum(Y, np.maximum(np.append(Y[1:], -1), np.append(-1, Y[:-1])) - 0.010)
        rows = [np.stack([P[:, 0] + S[:, 0] * e, Y + y, P[:, 1] + S[:, 1] * e], 1) for e, y in ((A, -0.0015), (m, 0.0022 + 0.0015 * k), (B, -0.0015 - 0.016 * open_))]
        W = np.stack(rows)
        q = np.clip(0.86 + 0.34 * nz_, 0.45, 1.0)
        c = np.broadcast_to(np.stack([q, q * (0.97 - 0.06 * (1 - q)), q * (0.92 - 0.2 * (1 - q)), 0 * q], 1), (3, n, 4))
        g.sheet(W, np.zeros((3, n, 2)), c, flip=np.cross(W[0, 1] - W[0, 0], W[1, 0] - W[0, 0])[1] < 0, flat=W[..., [0, 2]], cid=0)
        total[0] += s[-1]
        total[1] += (n - 1) * 4

    def free(p):
        return abs(p[0]) < 13.4 and abs(p[1]) < 15.5 and full[cell(p)] > 0.75
    for R in (12.2, 17.6, 23.6):
        a, on = 1.55, False
        while a < 4.75:
            w = r.uniform(1.5, 3.4) / R
            p, q = (np.array([17.8 + (R + r.normal(0, 0.18)) * math.cos(t), -1.5 + (R + r.normal(0, 0.18)) * math.sin(t)]) for t in (a, a + w))
            mid = np.array([17.8 + R * math.cos(a + w / 2), -1.5 + R * math.sin(a + w / 2)])
            if free(p) and free(q) and free(mid) and r.random() < 0.72:
                P = way(p, q)
                if all(free(c) for c in P[::6]):
                    pour(P, r.uniform(0.0065, 0.0095), True, True)
                    for _ in range(r.integers(0, 3)):        # side cracks
                        c = P[r.integers(len(P) // 5, max(len(P) * 4 // 5, len(P) // 5 + 1))]
                        t = r.uniform(0, 2 * np.pi)
                        e = c + np.array([math.cos(t), math.sin(t)]) * r.uniform(0.35, 0.95)
                        if free(e):
                            pour(way(c, e), 0.0055, False, True)
            a += w + r.uniform(0.0, 0.9) / R
    fs.log('mended cracks: %.1f m, %d tris' % tuple(total))
    return g.done()


def bedding(d, xs, zs, y, k=1.0):
    """Sand under flags. It borrows their light (object with ride=1 in their group): inside the outline of the flags the place in the light map
    is exact, what lies beyond takes the light of the rim and must be a quad of its own, or the light of the whole bed is stretched."""
    for x0, x1 in zip(xs[:-1], xs[1:]):
        for z0, z1 in zip(zs[:-1], zs[1:]):
            p = np.array([(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], float)
            d.add(p, [[0, 1, 2, 3]], [p[:, [0, 2]] / [2, -2]], np.tile([0, 1.0, 0], (4, 1)), (0.36 * k, 0.30 * k, 0.26 * k, 0), flat=p[:, [0, 2]], cid=0)


def floor():
    O = []
    b = Build('floor', M['floor'], 11, lmg='floor', fl=6)
    flags = []
    n = paving(b, RECT, 0.0, 3, skip=_hole, tone=_tone, out=flags)
    O.append(b.done())
    # bedding sand that shows in the joints; it borrows the light of the flags around it
    d = Build('bed', M['sand'], 13, lmg='floor', fl=0, ride=1)
    bedding(d, (-14.3, -13.985, 13.985, 14.3), (-16.25, -15.995, 15.995, 16.25), -0.026)
    bedding(d, (-14.6, -13.985, 13.985, 14.6), (16.0, 23.5), -0.03, 0.6)
    O.append(d.done())
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    T = fs._tris(O[0])[0]
    tree = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist())

    def top(x, z):
        h = tree.ray_cast(Vector((x, 0.3, z)), Vector((0, -1, 0)), 0.32)[0]
        return h.y if h is not None else -0.05
    O.append(seams(flags, top))
    fs.log('paving: %d flags' % n)
    return O


def macro_picture(path):
    """Floor masks: R standing water, G drifted sand, B dirt"""
    n = 1024
    x, z = np.meshgrid((np.arange(n) + 0.5) / n * 28 - 14, (np.arange(n) + 0.5) / n * 32 - 16)
    a, b, c = (img.noise(n, k, s, 5) for k, s in ((7, 21), (15, 22), (28, 23)))

    wx, wz = (0.95 * img.noise(n, 9, s, 3) + 0.35 * img.noise(n, 26, s + 1, 3) for s in (31, 33))

    def blob(cx, cz, rx, rz, soft=0.30, k=0.55):
        return img.smooth(soft, -soft, np.hypot((x + wx - cx) / rx, (z + wz - cz) / rz) - 0.85 + k * a + 0.40 * b)
    wet = np.zeros((n, n), np.float32)
    for q in ((-7.4, -2.1, 2.6, 0.75), (-4.4, -4.0, 0.95, 1.8), (-10.8, -2.2, 1.8, 0.6), (-1.6, 4.6, 1.6, 0.8), (0.4, 8.6, 1.9, 0.75), (-8.0, -7.2, 2.4, 0.7), (2.6, -3.9, 1.1, 0.7), (-1.3, -6.5, 1.3, 0.6), (5.2, 1.0, 1.0, 0.6),
              (-2.2, -12.2, 1.2, 0.6), (3.0, 11.4, 1.0, 0.55), (-7.2, 2.4, 1.0, 0.6)):
        wet = np.maximum(wet, blob(*q))
    damp = np.zeros((n, n), np.float32)
    dirt = img.smooth(-0.1, 0.7, a * 0.6 + b * 0.5) * 0.22
    for vx, vz, _ in VATS:
        d = np.hypot(x - vx, z - vz)
        damp = np.maximum(damp, img.smooth(2.15, 1.25, d + 0.55 * b + 0.4 * a) * 0.36)
        wet = np.maximum(wet, img.smooth(1.75, 1.40, d + 0.75 * a + 0.35 * b) * 0.9)
        dirt = np.maximum(dirt, img.smooth(2.3, 1.1, d + 0.4 * b) * 0.45)
    bx = np.maximum(np.maximum(-14 - x, x + 5.18), np.maximum(-6.385 - z, z + 2.875))
    damp = np.maximum(damp, img.smooth(2.0, 0.2, bx + 0.9 * a + 0.5 * b) * 0.45)
    # sand gathers along walls, steps and in the lee of things (wind from the south-east)
    e = np.minimum(np.minimum(14 - np.abs(x), 1e3), 16 - np.abs(z))
    dz = np.maximum(np.maximum(7.905 - x, x - 13.315), np.maximum(np.minimum(np.abs(z + 9.8) - 5.27, 9e3), 0))
    ds = np.maximum(7.905 - x, x - 13.315)
    dA = np.maximum(ds, np.abs(z + 9.8) - 5.27)
    dB = np.maximum(ds, np.abs(z - 8.84) - 5.27)
    sand = np.maximum(img.smooth(1.5, 0.1, e + 1.5 * a + 0.8 * b), img.smooth(0.85, 0.0, np.minimum(dA, dB) + 0.9 * a + 0.5 * b) * 0.95)
    sand = np.maximum(sand, img.smooth(0.7, 0.0, np.maximum(np.abs(x + 10.9) - 1.1, np.abs(z - 3.6) - 0.65) + 0.7 * b) * 0.9)
    sand = np.maximum(sand, img.smooth(0.26, 0.60, a + 0.45 * b + 0.2 * c) * 0.62)          # thin veils elsewhere
    walk = img.smooth(2.4, 0.9, np.abs(x - 1.2 * np.sin(z * 0.22))) * 0.6
    sand = np.clip(sand - walk * 0.8, 0, 1) * (1 - np.clip(wet * 1.4 + damp, 0, 1))
    wet = np.maximum(wet, damp) * (1 - 0.0 * sand)
    dirt = np.clip(np.maximum(dirt, img.smooth(0.9, 0.0, e + 0.6 * b) * 0.4), 0, 0.5)
    k = img.save_jpg(path, np.stack([wet, sand, dirt], -1), 72, 2)
    fs.log('macro %d KB: water %.3f sand %.3f' % (k // 1024, wet.mean(), sand.mean()))
    return np.stack([wet, sand, dirt], -1)


def platforms():
    """The two raised platforms with their flights of steps"""
    b = Build('steps', M['stone'], 21, lms=0.9)
    t = Build('platforms', M['stone'], 22, lms=0.9)
    s = Build('plat_sides', M['stone'], 23, lms=0.6)
    d = Build('plat_bed', M['sand'], 24, lms=0.9, lmg='platforms', fl=0, ride=1)       # sand between the flags
    r = b.rng
    X0, X1 = 7.905, 13.315
    for z0, z1, flights in ((-12.065, -7.535, ((-15.066, 1), (-4.534, -1))), (6.575, 11.105, ((3.574, 1), (14.107, -1)))):
        paving(t, (X0 + 0.02, z0 + 0.02, X1 - 0.02, z1 - 0.02), 1.108, int(abs(z0) * 10), row=(0.95, 1.35), lng=(1.0, 1.9), bend=0.0, wobble=0.10, tone=_tone, chips=0.08, cover=0.12)
        bedding(d, (X0 + 0.04, X1 - 0.04), (z0 + 0.04, z1 - 0.04), 1.082, 0.7)
        for zs, sg in flights:
            for i in range(6):
                a, c = zs + sg * 0.5025 * i, zs + sg * (0.5025 * (i + 1) + 0.03)
                x = X0
                h = 0.185 * (i + 1)
                while x < X1 - 0.02:
                    w = r.uniform(0.95, 1.9)
                    w = X1 - x if X1 - x - w < 0.6 else w
                    lo, hi = V(x + 0.006, h - 0.21, min(a, c)), V(x + w - 0.006, h - r.uniform(0, 0.006), max(a, c))
                    b.block(lo, hi, 0.022 * r.uniform(0.7, 1.4), 0.004, 2.0, skip='b' + ('s' if sg > 0 else 'n'), tint=np.array([0.8, 0.8, 0.8]) * _tone((x, zs)), var=0.16, cover=0.25)
                    x += w
        for x, n in ((X0, -1), (X1, 1)):                     # sides
            def F(q, y, d, x=x, n=n):
                return np.stack([np.full_like(q, x + n * 0) + n * (d - 0.012), y, q * -n if n > 0 else q], 1)
            zz0, zz1 = (z0, z1) if n < 0 else (-z1, -z0)
            s.masonry(F, zz0, zz1, 0.0, 1.075, 0.37, 1.0, bev=0.022, relief=0.006, m=2.0)
            for zs, sg in flights:                           # cheeks under the steps
                a, c = sorted((zs + sg * 0.5, zs + sg * 3.015))
                a, c = (a, c) if n < 0 else (-c, -a)
                def G(q, y, d, F=F, n=n, zs=zs, sg=sg):      # never higher than the step beside it
                    i = np.floor(np.clip(((q if n < 0 else -q) - zs) * sg / 0.5025, 0, 5.99))
                    return F(q, np.minimum(y, 0.185 * (i + 1) - 0.01), d - 0.022)
                cid = s.masonry(G, a, c, 0.0, lambda q, zs=zs, n=n: max(0.185 * abs((q if n < 0 else -q) - zs) / 0.5025 - 0.08, 0.0), 0.37, 1.0, bev=0.012, relief=0.003, m=2.0)
                for i in range(1, 6):                        # and stone behind the wedge between the two
                    q = sorted(-n * (zs + sg * 0.5025 * (i + k)) for k in (-0.12, 1.06))
                    s.joint(F, np.array([q, q]), np.array([[0.185 * i - 0.14] * 2, [0.185 * i - 0.012] * 2]), -0.045, cid, 2.0)
    return [b.done(), t.done(), s.done(), d.done()]


# ------------------------------------------------------------------ basin, channel, pools

def _stain(p, y0, y1):
    return ss(y1, y0, p[:, 1])


def basin():
    b = Build('basin', M['stone'], 31, lms=0.9)
    r = b.rng

    def run(x0, x1, z0, z1, ax):
        a, c = (x0, x1) if ax == 0 else (z0, z1)
        s = a
        while s < c - 0.02:
            w = r.uniform(0.7, 1.45)
            w = c - s if c - s - w < 0.5 else w
            e, f = s + 0.008, s + w - 0.008
            lo = V(e, -0.05, z0) if ax == 0 else V(x0, -0.05, e)
            hi = V(f, 0.58 + r.uniform(-0.012, 0.012), z1) if ax == 0 else V(x1, 0.58 + r.uniform(-0.012, 0.012), f)
            j = r.uniform(-0.012, 0.012)
            lo[2 - 2 * (ax == 1)] += j
            hi[2 - 2 * (ax == 1)] += j
            b.block(lo, hi, r.uniform(0.028, 0.05), 0.009, 2.0, skip='b', tint=(0.60, 0.54, 0.52), var=0.2)
            s += w
    run(-14.0, -5.18, -6.385, -6.045, 0)
    run(-14.0, -5.18, -3.215, -2.875, 0)
    run(-5.52, -5.18, -6.045, -3.215, 1)
    o = b.done()

    def wet(p, n):                                           # dark below the water line and where it slops over
        inner = (p[:, 0] < -5.3) & (p[:, 2] > -6.15) & (p[:, 2] < -3.1)
        k = 1 - 0.52 * ss(0.50, 0.40, p[:, 1]) * inner
        k *= 1 - 0.20 * ss(0.2, 0.0, p[:, 1])
        return np.stack([k, k * (1 + 0.06 * inner), k * (1 - 0.05 * inner)], 1)
    mul(o, wet)
    # bed of the pool: pale rounded slabs under turquoise water
    q = Build('poolbed', M['stone'], 32, lms=0.5, fl=0)
    paving(q, (-14.1, -6.05, -5.5, -3.2), 0.0, 9, row=(0.5, 0.8), lng=(0.6, 1.2), bend=0, wobble=0.1, gap=(0.01, 0.02))
    w = geo.mesh('water_basin', [(-14.35, 0.42, -6.06), (-5.50, 0.42, -6.06), (-5.50, 0.42, -3.20), (-14.35, 0.42, -3.20)], [[3, 2, 1, 0]], M['water'], lm='none', fl=4, free=1)
    return [o, q.done(), w]


def mul(o, f):
    """Multiply the vertex tint by f(pos, normal) -> (n, 3)"""
    a = geo._attr(o)
    c = np.empty(len(o.data.loops) * 4, np.float32)
    a.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    k = np.asarray(f(*geo.corners(o)))
    c[:, :3] = np.clip(c[:, :3] * (k if k.ndim == 2 else k[:, None]), 0, 1)
    a.data.foreach_set('color', c.ravel())
    return o


def pools():
    """Worn stone steps west of the wheel: water runs down the back wall of the cave over a ledge, from pool to pool and into the basin"""
    b = Build('pools', M['wetstone'], 33, lms=0.4)
    r = b.rng
    O = []
    wet = dict(tint=(0.46, 0.40, 0.38), var=0.25, cover=0.0)

    def ring(x0, x1, z0, z1, y, h, sills, t=0.42):
        """Three walls of a pool. sills = (width, how much lower) of the stones on the eastern side from north to south: water runs out
        where they lie 15 cm lower. Returns these openings."""
        out = []
        for (a0, a1, c0, c1, ax) in ((x0, x1, z1 - t, z1, 0), (x0, x1, z0, z0 + t, 0), (x1 - t, x1, z0 + t, z1 - t, 1)):
            a, c = (a0, a1) if ax == 0 else (c0, c1)
            s, i = a, 0
            while s < c - 0.02:
                w, lip = (r.uniform(0.75, 1.5), 0.0) if ax == 0 or i >= len(sills) else sills[i]
                w = c - s if c - s - w < (0.5 if ax == 0 else 0.2) else w
                i += 1
                if lip > 0.1:
                    out.append((s + 0.02, s + w - 0.02))
                yb = y - h
                while yb < y - 0.06:
                    hh = min(r.uniform(0.42, 0.62), y - yb)
                    hh = y - yb if y - yb - hh < 0.25 else hh
                    topc = yb + hh >= y - 0.01
                    lo = V(s + 0.008, yb, c0) if ax == 0 else V(a0, yb, s + 0.008)
                    hi = V(s + w - 0.008, yb + hh - 0.008 - (lip if topc else 0), c1) if ax == 0 else V(a1, yb + hh - 0.008 - (lip if topc else 0), s + w - 0.008)
                    k = r.uniform(-0.05, 0.05)
                    lo[2 - 2 * (ax == 1)] += k
                    hi[2 - 2 * (ax == 1)] += k
                    b.block(lo, hi, r.uniform(0.04, 0.075), 0.02, 2.0, skip='b', **wet)
                    yb += hh
                s += w
        return out
    g1 = ring(-16.6, -14.07, -7.4, -2.5, 1.02, 1.1, ((0.96, 0), (1.26, 0.15), (0.46, 0.02), (1.03, 0.15), (0.35, 0)))
    g2 = ring(-18.6, -16.3, -8.2, -2.2, 2.05, 1.3, ((1.18, 0.03), (0.92, 0.15), (0.60, -0.05), (1.62, 0.15), (0.84, 0)))
    g3 = ring(-20.4, -18.3, -8.6, -3.0, 3.20, 1.4, ((1.15, 0), (1.78, 0.15), (0.44, 0.04), (0.72, 0.15), (0.67, -0.04)))
    g4 = [(-6.78, -5.52), (-5.24, -4.66)]
    g5 = [(-6.28, -4.86)]
    # ledges in the back wall of the cave
    for x, y, z, sx, sy, sz in ((-21.55, 6.16, -5.95, 0.40, 0.17, 0.62), (-21.50, 6.10, -4.95, 0.36, 0.15, 0.48), (-21.45, 6.42, -6.75, 0.40, 0.30, 0.35), (-21.25, 6.36, -4.25, 0.36, 0.28, 0.30),
                                (-21.35, 4.58, -6.35, 0.74, 0.19, 0.60), (-21.35, 4.54, -5.20, 0.72, 0.21, 0.62), (-21.20, 4.80, -7.25, 0.55, 0.34, 0.40), (-21.05, 4.74, -4.20, 0.55, 0.32, 0.46), (-20.95, 4.10, -5.9, 0.40, 0.30, 0.55)):
        b.block(V(x - sx, y - sy, z - sz), V(x + sx, y + sy, z + sz), 0.08, 0.05, 2.0, yaw=float(r.uniform(-5, 5)), tilt=tuple(r.uniform(-3, 3, 2)), **wet)
    # stones in the foam; those in the basin sit at the foot of its wall and stay out of the yard
    for x, y, z, q in ((-15.85, 0.90, -5.42, 0.27), (-15.55, 0.88, -3.15, 0.22), (-15.90, 0.90, -7.0, 0.20), (-17.75, 1.95, -5.0, 0.27), (-17.7, 1.93, -7.2, 0.24), (-19.9, 3.08, -7.2, 0.30), (-19.8, 3.08, -4.0, 0.26),
                       (-13.9, 0.40, -6.12, 0.20), (-13.9, 0.44, -4.60, 0.24), (-13.9, 0.33, -5.30, 0.15), (-13.9, 0.33, -3.70, 0.16)):
        h = V(q, q * 0.72, q * 0.86) * r.uniform(0.85, 1.12, 3)
        x = -14.01 - h[0] if x > -14 else x
        b.block(V(x, y, z) - h, V(x, y, z) + h, q * 0.42, q * 0.16, 1.4, yaw=float(r.uniform(0, 90)), tilt=tuple(r.uniform(-9, 9, 2)), tint=(0.40, 0.36, 0.35), var=0.2, skip='b')
    O.append(b.done())
    for i, (x0, x1, z0, z1, y) in enumerate(((-16.5, -14.3, -7.1, -2.8, 0.90), (-18.5, -16.6, -7.9, -2.5, 1.93), (-20.6, -18.6, -8.3, -3.3, 3.08))):
        O.append(geo.mesh('water_p%d' % i, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [[3, 2, 1, 0]], M['water'], lm='none', fl=0))
    f = Build('falls', M['fall'], 34, lm='auto', lms=0.5, fl=0, free=1)
    falls = ((-14.07, 0.90, 0.42, g1, 0.55, 0.10), (-16.30, 1.93, 0.90, g2, 0.65, 0.10), (-18.30, 3.08, 1.93, g3, 0.65, 0.10), (-20.61, 4.76, 3.08, g4, 0.60, 0.20), (-21.13, 6.32, 4.74, g5, 0.35, 0.05))
    for k, (x, y0, y1, g, v, cl) in enumerate(falls):
        for i, (za, zb) in enumerate(g):
            curtain(f, x, y0, y1, za, zb, seed=k * 5 + i + 1, strands=2 if zb - za > 1 else 1, v=v, cling=cl)
    O.append(f.done())
    w = Build('foam', M['decal'], 35, lms=0.3, fl=0, free=1)
    q = w.rng
    for k, (x, _, y, g, _, cl) in enumerate(falls):
        for j, (za, zb) in enumerate(g):
            n = max(1, int(round((zb - za) / (0.52 if k < 2 else 0.8))))
            for i in range(n):
                z, a, e = za + (i + 0.5) * (zb - za) / n, (0.30, 0.33, 0.34, 0.38, 0.22)[k] * q.uniform(0.85, 1.2), k * 14 + j * 5 + i
                froth(w, x + 0.14 + cl + q.uniform(-0.03, 0.08), y + (0.02 if k == 4 else 0), z + q.uniform(-0.08, 0.08), a, 0.62 * (zb - za) / n + 0.05, e, 0.05 + 0.05 * q.random())
                if k < 2 and i % 2 == 0:
                    z = float(np.clip(z + q.uniform(-0.2, 0.2), (-6.05, -6.98)[k] + a * 1.5, (-3.21, -2.92)[k] - a * 1.5))
                    foam(w, x + q.uniform(0.45, 0.65), y, z, a * 1.5, a * 1.5, 60 + e)
    for i, (x, z, a) in enumerate(((-10.62, -3.55, 0.62), (-10.35, -3.50, 0.50), (-13.0, -4.6, 0.60), (-12.4, -4.8, 0.45), (-11.2, -4.55, 0.42))):
        foam(w, x, 0.42, z, a, a * 0.8, 10 + i)
    O.append(w.done())
    return O


# ------------------------------------------------------------------ the wheel

def _pol(r, a, z):
    return WHEEL + np.stack([np.broadcast_to(r, np.shape(a)) * np.cos(a), np.broadcast_to(r, np.shape(a)) * np.sin(a), np.broadcast_to(z, np.shape(a))], -1)


def wheel():
    R = 3.655
    kw = dict(kind='dyn:wheel', fl=3)
    br, wd, ir = Build('wheel_brass', M['brass'], 41, **kw), Build('wheel_wood', M['wetwood'], 42, **kw), Build('wheel_iron', M['iron'], 43, **kw)
    r = wd.rng
    for sg in (1, -1):
        z = sg * 0.425
        for k in range(12):                                  # embossed brass plates, 30 degrees each
            a0, a1 = np.radians(k * 30 + 0.22), np.radians((k + 1) * 30 - 0.22)
            t = np.linspace(a0, a1, 6)
            dz, tilt = r.normal(0, 0.003), r.normal(0, 0.004)
            rows = [(R - 0.52, -0.016, 0.0), (R - 0.508, 0.0, 0.012), (R - 0.012, tilt, 0.988), (R, -0.014, 1.0)]
            Pt = np.stack([_pol(rr, t, z + sg * (dz + q)) for rr, q, _ in rows])
            u = np.linspace(0.004, 0.996, 6) if k % 2 else np.linspace(0.996, 0.004, 6)
            U = np.stack([np.stack([u, np.full(6, v)], 1) for _, _, v in rows])
            kk = r.uniform(0.80, 1.0)
            br.sheet(Pt, U, (kk, kk * r.uniform(0.95, 1.0), kk * r.uniform(0.86, 1.0), 0), flip=sg > 0)
            # strip round the outer edge
            t2 = np.linspace(a0, a1, 6)
            Pt = np.stack([_pol(R + 0.004, t2, z + sg * 0.004), _pol(R + 0.004, t2, z - sg * 0.055)])
            U = np.stack([np.stack([np.linspace(0, 1, 6), np.full(6, v)], 1) for v in (0.03, 0.10)])
            br.sheet(Pt, U, (kk * 0.8, kk * 0.76, kk * 0.7, 0), flip=sg < 0)
        t = np.linspace(0, 2 * np.pi, 49)
        # timber felloes behind the brass: inner face, inner edge, outer edge
        zi, zo = sg * 0.315, sg * 0.422
        for (ra, za, rb, zb), fl in ((((R - 0.50), zi, R - 0.015, zi), sg < 0), ((R - 0.50, zo, R - 0.50, zi), sg < 0), ((R - 0.012, zi, R - 0.012, zo), sg < 0)):
            for k in range(12):
                q = np.linspace(np.radians(k * 30 + 15.2), np.radians(k * 30 + 44.8), 5)
                Pt = np.stack([_pol(ra, q, za), _pol(rb, q, zb)])
                L = max(abs(rb - ra), abs(zb - za))
                o = r.random()
                U = np.stack([np.stack([np.full(5, o), q * 3.4 / 1.25], 1), np.stack([np.full(5, o + L / 1.25), q * 3.4 / 1.25], 1)])
                wd.sheet(Pt, U, wd._tint(None, 0.2), flip=fl)
        for k in range(12):                                  # spokes with pegs and iron straps
            a = np.radians(k * 30 + 7 + r.normal(0, 0.25))
            zc = sg * 0.352
            wd.bar(_pol(0.36, a, zc), _pol(R - 0.47, a, zc), 0.17, 0.115, ch=0.014, up=(0, 0, 1), segs=1, taper=0.86, wob=0.02, m=1.25, caps=(0, 0), var=0.22)
            for rr, s in ((R - 0.56, 0.036), (R - 0.70, 0.030)):
                p = _pol(rr, a, sg * 0.41)
                wd.bar(p, p + V(0, 0, sg * 0.045), s, s, ch=0.006, tint=(1, 0.9, 0.75), caps=(0, 1), m=0.3)
            e = _pol(0.80, a, sg * 0.412)
            d = _pol(0.98, a, sg * 0.412) - e
            ir.bar(e, e + d, 0.19, 0.012, ch=0.004, up=(0, 0, 1), caps=(1, 1))
        for k in range(12):                                  # ring of braces between the spokes
            a, c = np.radians(k * 30 + 7), np.radians(k * 30 + 37)
            rr = 2.08 + 0.05 * (k % 2)
            zc = sg * 0.352
            wd.bar(_pol(rr, a + 0.04, zc), _pol(rr, c - 0.04, zc), 0.115, 0.075, ch=0.01, up=(0, 0, 1), wob=0.02, m=1.25, caps=(0, 0), var=0.22)
    for k in range(24):                                      # buckets: floor board and raised lip
        a = np.radians(k * 15 + 3)
        for (r0, a0, r1, a1, tt) in ((R - 0.52, 0.0, R - 0.26, -1.0, 0.036), (R - 0.27, -1.0, R - 0.01, -9.0, 0.040)):
            p, q = _pol(r0, a + math.radians(a0), 0.0), _pol(r1, a + math.radians(a1), 0.0)
            w = np.linalg.norm(q - p)
            c = (p + q) / 2
            n = np.cross(q - p, V(0, 0, 1))
            wd.bar(c - V(0, 0, 0.318), c + V(0, 0, 0.318), w, tt, ch=0.008, up=n, m=1.25, caps=(0, 0), var=0.25, wob=0.03)
        p = _pol(R - 0.53, a + math.radians(7.5), 0.0)       # sole boards
        wd.bar(p - V(0, 0, 0.318), p + V(0, 0, 0.318), 0.815, 0.035, ch=0.006, up=_pol(1, a + math.radians(7.5), 0) - WHEEL, m=1.25, caps=(0, 0), var=0.25, wob=0.02)
    # hub: drum, iron hoops, brass rosettes, axle
    w0 = Build('wheel_hub', M['wetwood'], 44, **kw)
    w0.lathe([(0.0, -0.45), (0.40, -0.45), (0.43, -0.40), (0.455, 0.0), (0.43, 0.40), (0.40, 0.45), (0.0, 0.45)], WHEEL, 16, m=1.25, tilt=(90, 0))
    w0.lathe([(0.0, -0.97), (0.155, -0.965), (0.165, -0.95), (0.165, 0.95), (0.155, 0.965), (0.0, 0.97)], WHEEL, 12, m=1.25, tilt=(90, 0))
    for z in (-0.27, 0.27, -0.41, 0.41):
        ir.lathe([(0.44, -0.035), (0.462, -0.033), (0.462, 0.033), (0.44, 0.035)], WHEEL + V(0, 0, z), 16, tilt=(90, 0))
    for sg in (1, -1):
        ir.lathe([(0.0, 0.0), (0.10, 0.0), (0.12, -0.02), (0.18, -0.03), (0.18, -0.09)][::-1], WHEEL + V(0, 0, sg * 0.985), 12, tilt=(90 if sg > 0 else -90, 0))
    O = [x.done() for x in (br, wd, ir, w0)]
    for o in O:
        if o.name.startswith('wheel_wood') or o.name.startswith('wheel_hub'):
            def f(p, n):
                q = p - WHEEL
                rr = np.hypot(q[:, 0], q[:, 1])
                g = fbm(q, 1.4, 3, seed=6)
                moss = ss(0.05, 0.45, g) * ss(2.2, 3.4, rr) * 0.55
                k = 1 - 0.22 * ss(-0.1, 0.5, fbm(q, [0.7, 0.7, 2.0], 3, seed=8))
                return k[:, None] * (1 - moss[:, None] * np.array([0.45, 0.20, 0.55]))
            mul(o, f)
    return O


def supports():
    """Trestles, bearings, the two flumes, and the hoist beam with rope and tassels"""
    b = Build('trestle', M['wetwood'], 51, lms=0.6)
    i = Build('trestle_iron', M['iron'], 52, lms=0.4)
    t = Build('flumes', M['timber'], 53, lms=0.6)
    rp = Build('flume_ropes', M['craft'], 54, lms=0.4)
    f = Build('wheelwater', M['fall'], 55, lms=0.3, fl=0, free=1)
    x, y, z = WHEEL
    for sg in (1, -1):
        zc = z + sg * 0.555
        beam(b, (x, -0.05, zc), (x, y + 0.42, zc), 0.36, 0.165, up=(0, 0, 1), ch=0.022, segs=3)
        for s in (1, -1):
            beam(b, (x + s * 1.80, -0.05, zc), (x + s * 0.16, y - 0.42, zc), 0.25, 0.15, up=(0, 0, 1), ch=0.02, segs=3)
        beam(b, (x - 1.55, 1.52, zc + sg * 0.012), (x + 1.55, 1.52, zc + sg * 0.012), 0.20, 0.15, up=(0, 0, 1), ch=0.018)
        for s in (-1.18, 0, 1.18):
            i.bar((x + s, 1.52, zc + sg * 0.085), (x + s, 1.52, zc + sg * 0.115), 0.075, 0.075, ch=0.012, caps=(0, 1))
        # bearing: split block, straps, bolts
        zb = z + sg * 0.70
        b.block((x - 0.36, y - 0.34, zb - 0.16), (x + 0.36, y - 0.01, zb + 0.16), 0.03, 0.004, 1.25)
        b.block((x - 0.33, y + 0.01, zb - 0.15), (x + 0.33, y + 0.31, zb + 0.15), 0.05, 0.004, 1.25)
        for s in (-0.25, 0.25):
            i.bar((x + s, y - 0.40, zb), (x + s, y + 0.35, zb), 0.07, 0.345, ch=0.01, up=(0, 0, 1))
            i.bar((x + s, y + 0.33, zb), (x + s, y + 0.42, zb), 0.085, 0.085, ch=0.02, up=(0, 0, 1))
    # upper flume: from the rock to the top of the wheel
    flume(t, i, rp, (-17.2, 8.08, z), (-10.55, 7.88, z), 0.80, 0.44)
    for zz in (z - 0.62, z + 0.62):                          # cantilever beams and raking struts out of the rock
        beam(t, (-16.5, 7.62, zz), (-11.6, 7.52, zz), 0.24, 0.30, ch=0.02)
        beam(t, (-15.3, 5.15, zz), (-12.5, 7.42, zz), 0.20, 0.22, ch=0.02)
    for xx in (-14.6, -13.2, -11.9):
        beam(t, (xx, 7.74, z - 1.05), (xx, 7.72, z + 1.05), 0.18, 0.18, ch=0.016)
    fall(f, (-10.5, 8.16, z), (-10.05, 7.45, z), 0.62, (0, 0, 1), seed=1, n=3)
    # what the buckets lose on the way down
    for k, (xx, ya, yb, zz, w) in enumerate(((-12.55, 6.7, 3.2, z + 0.12, 0.34), (-13.05, 5.4, 0.42, z - 0.10, 0.42), (-13.12, 4.6, 0.42, z + 0.24, 0.26), (-12.75, 3.3, 0.42, z + 0.02, 0.50), (-12.2, 2.4, 0.42, z - 0.12, 0.40), (-11.2, 1.5, 0.42, z + 0.10, 0.42))):
        fall(f, (xx, ya, zz), (xx - 0.06, yb, zz), w, (0.25, 0, 0.97) if k % 2 else (0.75, 0, 0.66), bow=0, seed=10 + k, n=4)
    # lower flume in front of the wheel, hung from the hoist beam
    zf = -3.55
    flume(t, i, rp, (-16.2, 2.99, zf), (-11.55, 2.88, zf), 0.60, 0.40, rib=0.62)
    beam(t, (-16.4, 5.60, zf - 0.02), (-11.05, 5.42, zf), 0.30, 0.34, ch=0.03, segs=3)
    beam(t, (-15.0, 3.75, zf), (-13.15, 5.30, zf), 0.20, 0.22, ch=0.02)
    for xx in (-13.6, -11.9):
        for s in (-1, 1):
            rope(rp, catenary((xx, 5.30, zf + s * 0.10), (xx, 3.24, zf + s * 0.36), 0.0, 3), 0.026)
        loops(rp, (xx - 0.07, 5.48, zf), (xx + 0.07, 5.48, zf), 0.225, 0.026, 3, axis=0)
    fall(f, (-11.52, 3.04, zf), (-10.55, 0.42, zf), 0.46, (0, 0, 1), seed=31, n=7, width2=0.62)
    fall(f, (-11.50, 2.97, zf + 0.03), (-10.78, 0.42, zf + 0.02), 0.42, (0, 0, 1), seed=32, n=6, width2=0.5)
    fall(f, (-11.52, 3.02, zf + 0.22), (-10.62, 0.42, zf + 0.26), 0.20, (1, 0, 0.2), seed=33, n=6, width2=0.34)
    # tassels on the hoist beam: knot, cream and crimson threads, a folded paper crane
    c = Build('tassels', M['linen'], 56, lms=0.4, free=1)
    tassel(c, rp, V(-11.42, 5.25, zf + 0.02), 0.80, 0.92, CREAM, 3)
    tassel(c, rp, V(-11.22, 5.26, zf - 0.03), 1.15, 1.05, CRIMSON, 4)
    pc = Build('crane', M['paper'], 57, lms=0.4, free=1)
    crane(pc, V(-11.30, 4.42, zf + 0.12), 0.34)
    return [q.done() for q in (b, i, t, rp, f, c, pc)]


def flume(t, i, rp, a, c, w, h, rib=0.70):
    """Open plank trough from a to c (centre of the upper face of its floor), w x h inside, with U-frames"""
    a, c = np.asarray(a, float), np.asarray(c, float)
    d = (c - a) / np.linalg.norm(c - a)
    s = np.cross(d, V(0, 1, 0))
    s /= np.linalg.norm(s)
    u = np.cross(s, d)
    r = t.rng
    L = np.linalg.norm(c - a)
    for k in (-1, 0, 1):                                     # floor
        beam(t, a + s * k * w / 3 - u * 0.025, c + s * k * w / 3 - u * 0.025 + d * r.uniform(-0.05, 0.04), w / 3 - 0.006, 0.05, up=u, segs=3, tint=(0.66, 0.60, 0.55))
    for k in (-1, 1):                                        # two boards per side
        for j in (0, 1):
            hh = h / 2
            q = s * k * (w / 2 + 0.024) + u * (hh * (j + 0.5))
            beam(t, a + q, c + q + d * r.uniform(-0.06, 0.03), 0.048, hh - 0.008, up=u, segs=3, var=0.25, tint=(0.8, 0.78, 0.76) if j else (0.62, 0.56, 0.52))
    n = int(L / rib)
    for k in range(n + 1):
        p = a + d * (L - 0.10 - k * rib)
        if (p - a) @ d < 0.05:
            break
        z = r.normal(0, 0.012)
        t.bar(p - s * (w / 2 + 0.17) - u * (0.115 + z), p + s * (w / 2 + 0.17) - u * (0.115 - z), 0.10, 0.12, ch=0.012, up=u, wob=0.04, m=1.25, var=0.25)
        for e in (-1, 1):
            q = p + s * e * (w / 2 + 0.09)
            t.bar(q - u * 0.10, q + u * (h + 0.07 + r.uniform(-0.02, 0.03)), 0.10, 0.075, ch=0.012, up=d, wob=0.04, m=1.25, var=0.25)
        if k % 2 == 0:
            t.bar(p - s * (w / 2 + 0.15) + u * (h + 0.02), p + s * (w / 2 + 0.15) + u * (h + 0.02), 0.075, 0.06, ch=0.01, up=u, wob=0.04, m=1.25, var=0.25)
    return d, s, u


def tassel(c, rp, top, l1, l2, col, seed):
    """Cord of length l1 with a knot, then a skirt of threads l2 long"""
    r = np.random.default_rng(seed)
    p = top - V(0, l1, 0)
    rope(rp, np.stack([top, (top + p) / 2 + V(0.01, 0, 0.012), p]), 0.026)
    n = 9
    k = 0.42 * l2
    a = np.arange(n + 1) / n * 2 * np.pi
    for (y0, y1, r0, r1) in ((0.02, -0.06, 0.03, 0.062), (-0.06, -0.12, 0.062, 0.045), (-0.12, -0.17, 0.052, 0.050)):
        P = np.stack([np.stack([p[0] + rr * np.cos(a), np.full(n + 1, p[1] + yy), p[2] + rr * np.sin(a)], 1) for yy, rr in ((y1, r1), (y0, r0))])
        c.sheet(P, np.stack([np.stack([a, np.full(n + 1, v)], 1) for v in (0, 0.2)]), tuple(np.array(col) * 0.8) + (0,), wind=0.1, flip=True)
    rows = 5
    P, U, W = [], [], []
    for j in range(rows):
        v = j / (rows - 1)
        rr = 0.050 + 0.055 * math.sin(min(v * 1.25, 1) * math.pi / 2) + 0.004 * r.normal(0, 1, n + 1)
        rr[-1] = rr[0]
        rr = rr * (1 + 0.16 * (np.arange(n + 1) % 2) * v)
        P.append(np.stack([p[0] + rr * np.cos(a), np.full(n + 1, p[1] - 0.16 - v * k * 1.0) + (r.normal(0, 0.012, n + 1) if j == rows - 1 else 0), p[2] + rr * np.sin(a)], 1))
        U.append(np.stack([np.arange(n + 1) * 0.35, np.full(n + 1, v * 0.4)], 1))
        W.append(np.full(n + 1, 0.15 + 0.6 * v))
    c.sheet(np.array(P), np.array(U), tuple(col) + (0,), wind=np.array(W))


def crane(b, c, s):
    """Folded paper bird"""
    q = lambda *v: c + V(*v) * s
    body, tail, neck, beak = q(0, 0, 0), q(-0.62, 0.42, 0), q(0.55, 0.46, 0), q(0.72, 0.34, 0)
    keel, wl, wr = q(0.02, -0.20, 0), q(-0.12, 0.22, 0.78), q(-0.12, 0.22, -0.78)
    for t in ((body, wl, q(0.25, -0.02, 0.05)), (body, q(-0.25, -0.02, 0.05), wl), (body, q(0.25, -0.02, -0.05), wr), (body, wr, q(-0.25, -0.02, -0.05)), (keel, neck, q(0.2, 0.02, 0.05)), (keel, q(0.2, 0.02, -0.05), neck),
              (keel, q(-0.2, 0.02, 0.05), tail), (keel, tail, q(-0.2, 0.02, -0.05)), (neck, beak, q(0.5, 0.36, 0.0))):
        n = np.cross(t[1] - t[0], t[2] - t[0])
        k = b.rng.uniform(0.85, 1)
        b.add(np.array(t), None, None, np.tile(n, (3, 1)), (k, k, k, 0), [[0, 1, 2]], [[(0, 0), (1, 0), (0, 1)]])


# ------------------------------------------------------------------ vats

def _runs(col, seed):
    """Dye that ran over the rim: darkens and colours the stone"""
    r = np.random.default_rng(seed)
    a0, w0, l0 = r.uniform(0, 2 * np.pi, 11), r.uniform(0.05, 0.22, 11), r.uniform(0.2, 0.95, 11)

    def f(a, y, rr):
        k = np.zeros(len(a))
        for q, w, l in zip(a0, w0, l0):
            d = np.abs((a - q + np.pi) % (2 * np.pi) - np.pi)
            k = np.maximum(k, ss(w, w * 0.3, d) * ss(1.3 - l * 1.3, 1.3 - l * 0.7, y))
        return k * 0.85
    return f


def _dry(col):
    """Colour of a dye that has dried on stone"""
    c = np.array(col)
    return c * (2.2 if c.max() < 0.2 else 1.25) + 0.02


def arcs(b, c, R, y0, y1, n, prof, runs, col, seed, bev=0.024, seg=2, inner=None, base=0.52, gap=0.012):
    """Ring of dressed stones. prof = list of (radius offset, height 0..1) from the bottom to the top of the outer face."""
    r = np.random.default_rng(seed)
    w = r.uniform(0.7, 1.45, n)
    cid = b.new()
    e = np.concatenate([[0], np.cumsum(w / w.sum())]) * 2 * np.pi + r.uniform(0, 6.28)
    for i in range(n):
        a0, a1 = e[i] + gap / R, e[i + 1] - gap / R
        d = bev / R
        m = max(seg, int(math.ceil((a1 - a0) / (0.30 if seg > 1 else 0.7))))
        a = np.concatenate([[a0, a0 + d], np.linspace(a0 + d, a1 - d, m + 1)[1:-1], [a1 - d, a1]])
        j, jy = r.normal(0, 0.008), r.normal(0, 0.004)
        P = np.empty((len(prof), len(a), 3))
        for k, (dr, h) in enumerate(prof):
            rr = np.full(len(a), R + dr + j)
            rr[[0, -1]] -= bev * 0.9 if dr > -0.5 else 0
            yy = np.full(len(a), y0 + (y1 - y0) * h + jy * (h > 0.5))
            if h > 0.93:
                yy[[0, -1]] -= bev * 0.6
            P[k] = np.stack([c[0] + rr * np.sin(a), yy, c[2] + rr * np.cos(a)], -1)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, 1], axis=0), axis=1))])
        o = r.random(2)
        U = np.stack([np.broadcast_to(a * R / 1.6 + o[0], (len(prof), len(a))), np.broadcast_to((L / 1.6 + o[1])[:, None], (len(prof), len(a)))], -1)
        k = base * r.uniform(0.82, 1.18) * np.array([1, r.uniform(0.95, 1.03), r.uniform(0.92, 1.04)])
        T = np.ones((len(prof), len(a), 4))
        s = runs(np.broadcast_to(a, T.shape[:2]).ravel(), P[..., 1].ravel(), None).reshape(T.shape[:2])
        if inner is not None:                                # the inside is soaked with colour
            s = np.maximum(s, inner[:, None] * r.uniform(0.75, 1.0))
        cc = _dry(col)
        T[..., :3] = k * (1 - s[..., None]) + cc * s[..., None]
        T[..., 3] = 0
        b.sheet(P, U, np.clip(T, 0, 1), flat=np.stack(np.broadcast_arrays((a - e[0]) * R, L[:, None]), -1), cid=cid)
    q = np.array([(dr, y0 + (y1 - y0) * h) for dr, h in prof if h >= 0])
    g = np.gradient(q, axis=0)                               # joints: the same outline, drawn in by 4 cm
    g = np.stack([-g[:, 1], g[:, 0]], 1) / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9) * 0.040
    q = q + g
    q[0, 1] = y0 - 0.03                                      # reaches behind the rings below and above
    if prof[-1][1] > 0.9:
        q[-1, 1] = y1 + 0.02
    a = np.linspace(e[0], e[0] + 2 * np.pi, 13 if seg == 1 else 21)
    P = np.stack([np.stack([c[0] + (R + dr) * np.sin(a), np.full(len(a), yy), c[2] + (R + dr) * np.cos(a)], -1) for dr, yy in q])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, 0], axis=0), axis=1))])
    s = runs(np.broadcast_to(a, P.shape[:2]).ravel(), P[..., 1].ravel(), None).reshape(P.shape[:2])
    if inner is not None:
        s = np.maximum(s, inner[:len(q), None])
    T = np.zeros(P.shape[:2] + (4,))
    T[..., :3] = (base * fs.MORTAR_TINT * (1 - s[..., None]) + _dry(col) * 0.55 * s[..., None])
    b.sheet(P, np.stack(np.broadcast_arrays(a * R / 1.6, L[:, None] / 1.6), -1), np.clip(T, 0, 1), flat=np.stack(np.broadcast_arrays((a - e[0]) * R, L[:, None]), -1), cid=-cid - 1 - fs.MORTAR)


def vat(b, d, c, kind, seed, far=False, lid=False, H=1.3, R=1.12, level=0.10):
    """Round dye vat of dressed sandstone with a thick, stained rim. c = centre on the ground."""
    c = np.asarray(c, float)
    col = DYE[kind]
    runs = _runs(col, seed)
    k = (H - 0.24) / 1.06
    seg = 1 if far else 2
    y = c[1]
    if far:
        arcs(b, c, R - 0.01, y - 0.02, y + 1.06 * k, 7, [(0.0, 0.0), (0.0, 0.95), (-0.03, 1.0)], runs, col, seed + 1, seg=seg)
    else:                                                    # courses of unequal height, here and there one tall course
        pr = [(-0.034, 0.0), (0.0, 0.07), (0.003, 0.93), (-0.034, 1.0)]
        q = np.random.default_rng(seed + 9).choice([0.40, 0.52, 0.66])
        arcs(b, c, R - 0.005, y - 0.02, y + q * k, int(4.4 / q), pr, runs, col, seed + 1, seg=seg, bev=0.030)
        arcs(b, c, R - 0.015, y + (q + 0.006) * k, y + 1.06 * k, int(4.8 / (1.06 - q)), pr, runs, col, seed + 2, seg=seg, bev=0.030)
    # coping: overhanging, hollowed by use, coloured inside
    hh = H - 1.06 * k
    pr = [(-0.03, 0.0), (0.030, 0.12), (0.034, 0.74), (0.0, 0.985), (-0.13, 1.0), (-0.185, 0.86), (-0.20, -0.5)]
    si = np.array([0, 0, 0.04, 0.16, 0.50, 0.85, 1.0])
    if far:
        pr, si = [pr[i] for i in (1, 2, 4, 6)], si[[1, 2, 4, 6]]
    arcs(b, c, R, y + 1.06 * k, y + H, 10 if not far else 7, pr, runs, col, seed + 3, seg=seg, inner=si, base=0.58)
    if lid:
        return
    q = {0: (0, 0), 1: (0, 1), 2: (1, 0), 3: (1, 1)}[kind]
    n = 18
    a = np.arange(n) / n * 2 * np.pi + seed
    rr = R - 0.185
    p = np.concatenate([[c + V(0, H - level, 0)], c + np.stack([rr * np.sin(a), np.full(n, H - level), rr * np.cos(a)], 1)])
    uc, vc = (q[1] + 0.5) / 2, 1 - (q[0] + 0.5) / 2
    uv = np.concatenate([[(uc, vc)], np.stack([uc + 0.243 * np.sin(a), vc - 0.243 * np.cos(a)], 1)])
    T = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    d.add(p, None, None, np.tile([0, 1.0, 0], (n + 1, 1)), (1, 1, 1, 0), T, uv[np.array(T)])


def vats():
    b = Build('vats', M['stone'], 61, lms=0.9)
    d = Build('dyes', M['dye'], 62, lms=0.6, fl=2)
    w = Build('vat_cover', M['craft'], 63, lms=0.7)
    for i, (x, z, k) in enumerate(VATS):
        vat(b, d, (x, 0, z), k, 200 + i * 10, lid=i == 6)
    # woven bamboo cover on the last vat, tied down with rope
    x, z, _ = VATS[6]
    n = 24
    a = np.arange(n + 1) / n * 2 * np.pi
    rad = [1.115, 1.10, 0.92, 0.735, 0.55, 0.365, 0.18, 0.0]
    P = np.array([[(x + q * math.sin(t), 1.302 + (0.0 if j == 0 else 0.004 + 0.024 * math.cos(q / 1.1 * math.pi / 2)), z + q * math.cos(t)) for t in a] for j, q in enumerate(rad)])
    v = [0.52, 0.5, 1.0, 0.5, 1.0, 0.5, 1.0, 0.5]
    U = np.array([[(t / (2 * np.pi) * 18, vv) for t in a] for vv in v])
    w.sheet(P, U, (0.86, 0.8, 0.74, 0))
    t = np.linspace(0, 2 * np.pi, 33)
    rope(w, np.stack([x + 1.10 * np.cos(t), np.full(33, 1.312), z + 1.10 * np.sin(t)], 1), 0.026, 6)
    for g in (0.3, 0.3 + math.pi / 2, 1.1):
        s = np.linspace(-1.12, 1.12, 13)
        rope(w, np.stack([x + s * math.cos(g), 1.310 + 0.028 * np.cos(s / 1.13 * np.pi / 2), z + s * math.sin(g)], 1), 0.018, 5)
    return [b.done(), d.done(), w.done()]


# ------------------------------------------------------------------ crates, frames, poles

def crate(b, lo, hi, n=4, lid=True):
    """Slatted wooden box: boards between corner posts"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    r = b.rng
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    p = 0.075
    b.block(lo + 0.03, hi - V(0.03, 0.03, 0.03), 0, 0, 1.25, tint=(0.35, 0.32, 0.30), skip='b')
    for x in (x0 + p / 2, x1 - p / 2):
        for z in (z0 + p / 2, z1 - p / 2):
            b.bar((x, y0, z), (x, y1, z), p, p, ch=0.008, m=1.25, wob=0.03, caps=(0, 1))
    h = (y1 - y0) / n
    for j in range(n):
        y = y0 + h * (j + 0.5)
        for z, s in ((z0 + 0.014, -1), (z1 - 0.014, 1)):
            b.bar((x0 + p, y, z), (x1 - p, y, z), 0.024, h - 0.014, ch=0.005, m=1.25, wob=0.03, caps=(0, 0), var=0.3)
        for x in (x0 + 0.014, x1 - 0.014):
            b.bar((x, y, z0 + p), (x, y, z1 - p), 0.024, h - 0.014, ch=0.005, m=1.25, wob=0.03, caps=(0, 0), var=0.3)
    if lid:
        k = max(3, int((x1 - x0) / 0.2))
        for i in range(k):
            x = x0 + (x1 - x0) * (i + 0.5) / k
            b.bar((x, y1 - 0.012, z0), (x, y1 - 0.012, z1), (x1 - x0) / k - 0.008, 0.026, ch=0.005, m=1.25, var=0.3, wob=0.02)


def heap(b, c, r_, h, col, seed):
    """Little hill of pigment powder"""
    r = np.random.default_rng(seed)
    n = 10
    a = np.arange(n + 1) / n * 2 * np.pi
    P = []
    for q, y in ((1.0, 0.0), (0.72, 0.42), (0.38, 0.82), (0.0, 1.0)):
        w = r_ * q * (1 + r.normal(0, 0.05, n + 1))
        w[-1] = w[0]
        P.append(np.stack([c[0] + w * np.cos(a), np.full(n + 1, c[1] + h * y), c[2] + w * np.sin(a)], 1))
    b.sheet(np.array(P), np.zeros((4, n + 1, 2)) + 0.3, tuple(col) + (0,), flip=True)


def goods():
    """The stack beside the west wall: crates, a tub, sacks of madder and saffron, bowls of pigment"""
    b = Build('crates', M['timber'], 71, lms=0.9)
    crate(b, (-11.98, 0.0, 2.97), (-11.10, 1.09, 4.22), 5)
    crate(b, (-11.07, 0.0, 2.96), (-10.42, 0.56, 4.20), 3)
    crate(b, (-11.05, 0.57, 3.0), (-10.40, 1.08, 4.18), 3)
    c = Build('sacks', M['linen'], 72, lms=0.9)
    s = Build('powders', M['sand'], 73, lms=0.8, free=1)
    w = Build('baskets', M['craft'], 74, lms=0.9)
    # two baskets on a low pallet fill the rest of the footprint
    for x, z, h in ((-10.10, 3.27, 1.08), (-10.10, 3.90, 1.02)):
        n = 14
        a = np.arange(n + 1) / n * 2 * np.pi
        pr = [(0.255, 0.0, 0.5), (0.30, 0.25, 1.0), (0.315, 0.60, 0.5), (0.31, 0.92, 1.0), (0.325, 1.0, 0.98), (0.29, 1.0, 0.95), (0.28, 0.90, 0.8), (0.0, 0.88, 0.5)]
        P = np.array([[(x + q * math.cos(t), h * y, z + q * math.sin(t)) for t in a] for q, y, _ in pr])
        U = np.array([[(t / (2 * np.pi) * 5, v) for t in a] for _, _, v in pr])
        w.sheet(P, U, (0.52, 0.41, 0.33, 0), flip=True)
        t = np.linspace(0, 2 * np.pi, 17)
        rope(w, np.stack([x + 0.322 * np.cos(t), np.full(17, h - 0.02), z + 0.322 * np.sin(t)], 1), 0.026, 5)
        heap(s, (x, h * 0.88, z), 0.27, 0.13, DYE[2] if z < 3.5 else (0.55, 0.05, 0.03), int(z * 10))
    for i, (x, z, col) in enumerate(((-11.75, 3.25, DYE[2]), (-11.42, 3.55, (0.60, 0.03, 0.02)), (-11.72, 3.92, DYE[0]), (-10.80, 3.45, (0.75, 0.42, 0.05)), (-10.68, 3.90, (0.50, 0.04, 0.02)))):
        w.lathe([(0.0, 0.004), (0.085, 0.006), (0.135, 0.062), (0.14, 0.068), (0.128, 0.064), (0.10, 0.036)], (x, 1.094, z), 12, uvrow=(0.02, 0.10, 1.0), tint=(0.5, 0.38, 0.3), tfn=None)
        heap(s, (x, 1.12, z), 0.112, 0.055, col, 40 + i)
    O = [q.done() for q in (b, c, s, w)]
    for o in O:
        if o and o.name.startswith('basket'):
            geo.tag(o, free=1)
    return [o for o in O if o]


def frames():
    """Two drying frames with lengths of cloth, three pairs of tall poles with banners"""
    O = []
    b = Build('frames', M['timber'], 81, lms=0.7)
    s = Build('sockets', M['stone'], 82, lms=0.6, free=1)
    rp = Build('frame_ropes', M['craft'], 83, lms=0.4, free=1)
    for x0, x1, z in ((-2.7, 0.5, 1.4), (-0.5, 2.7, -1.2)):
        for x in (x0, x1):
            b.bar((x, 0, z), (x, 3.0, z), 0.112, 0.112, ch=0.026, segs=3, wob=0.05, taper=0.9, m=1.25)
            s.lathe([(0.155, 0.0), (0.15, 0.055), (0.115, 0.085), (0.05, 0.088)], (x, 0, z), 9, tint=(0.7, 0.68, 0.66))
            loops(rp, (x, 2.80, z), (x, 2.92, z), 0.058, 0.014, 3)
        b.bar((x0 - 0.22, 2.88, z), (x1 + 0.22, 2.87, z), 0.075, 0.075, ch=0.018, segs=3, wob=0.06, m=1.25)
    # indigo lengths on the first, saffron and crimson on the second
    for i, (x0, w, l, c) in enumerate(((-2.60, 0.70, 2.12, 5), (-1.86, 0.74, 2.25, 4), (-1.06, 0.70, 1.92, 6), (-0.32, 0.70, 2.22, 5))):
        O.append(length('cloth0_%d' % i, (x0, 2.915, 1.40), (x0 + w, 2.915, 1.40), l, c, folds=2.2, amp=0.055, seed=i + 1, wind=(0.1, 0, 0.35), lms=0.7))
    for i, (x0, w, l, c) in enumerate(((-0.38, 0.72, 2.20, 0), (0.38, 0.72, 2.28, 3), (1.14, 0.70, 2.05, 2), (1.88, 0.70, 2.25, 1))):
        O.append(length('cloth1_%d' % i, (x0, 2.905, -1.20), (x0 + w, 2.905, -1.20), l, c, folds=2.2, amp=0.055, seed=i + 11, wind=(-0.1, 0, -0.35), lms=0.7))
    for k, (x0, x1, z, cs) in enumerate(((5.1, 8.9, -6.0, (0, 1, 0)), (5.1, 8.9, 6.0, (1, 0, 1)), (-13.9, -10.1, 10.0, (0, 1, 2)))):
        for x in (x0, x1):
            b.bar((x, 0, z), (x, 5.4, z), 0.20, 0.20, ch=0.05, segs=4, wob=0.03, taper=0.80, m=1.25)
            s.lathe([(0.20, 0.0), (0.19, 0.07), (0.155, 0.105), (0.08, 0.11)], (x, 0, z), 10, tint=(0.7, 0.68, 0.66))
            for y in (2.75, 4.95):
                loops(rp, (x, y, z), (x, y + 0.13, z), 0.085, 0.018, 3)
        b.bar((x0 - 0.45, 5.06, z + 0.13), (x1 + 0.45, 5.03, z + 0.13), 0.12, 0.12, ch=0.02, segs=3, wob=0.05, m=1.25)
        n = 3
        for i in range(n):
            xc = x0 + (x1 - x0) * (i + 0.5) / n
            O.append(length('banner%d_%d' % (k, i), (xc - 0.44, 4.98, z + 0.15), (xc + 0.44, 4.98, z + 0.15), 2.25, cs[i], folds=1.2, amp=0.035, nu=6, nv=12, tris=80, seed=30 + k * 5 + i, wind=(0.15, 0, 0.5), gather=0.97))
            b.bar((xc - 0.47, 4.97, z + 0.15), (xc + 0.47, 4.97, z + 0.15), 0.035, 0.035, ch=0.006, m=1.25)
    # freshly dyed lengths over the rims of vats, others laid out over the edge of the platforms
    for i, (v, a, w, c, l) in enumerate(((0, 0.75, 0.80, 5, 0.72), (3, -2.35, 0.84, 4, 0.66), (2, -0.55, 0.74, 0, 0.60), (4, -2.2, 0.80, 1, 0.70))):
        x, z, _ = VATS[v]

        def E(u, x=x, z=z, a=a, w=w):
            t = a + (u - 0.5) * w / 1.16
            n = V(math.sin(t), 0, math.cos(t))
            return V(x, 0, z) + n * 1.12, n
        O.append(drape('rimcloth%d' % i, E, [(-0.215, 1.14), (-0.195, 1.27), (-0.13, 1.312), (0.0, 1.313), (0.050, 1.27), (0.070, 1.27 - l)], c, w, wet=0.12, seed=i))
    for i, (x, z, w, c, l, up) in enumerate(((7.905, -8.65, 0.95, 1, 0.82, 0.75), (7.905, -9.85, 0.95, 0, 0.90, 0.60), (7.905, 7.9, 0.95, 0, 0.86, 0.7), (7.905, 9.75, 0.95, 5, 0.78, 0.9))):
        def E(u, x=x, z=z, w=w):
            return V(x, 0, z + (u - 0.5) * w), V(-1.0, 0, 0)
        O.append(drape('edgecloth%d' % i, E, [(-up, 1.124), (-0.05, 1.126), (0.004, 1.12), (0.018, 1.08), (0.022, 1.12 - l)], c, w, seed=10 + i, amp=0.024))
    return [b.done(), s.done(), rp.done()] + O


# ------------------------------------------------------------------ canyon

ST = fs.Strata(7, y0=-5, y1=40, scale=1.10)


def _ell(p, c, r):
    return np.sqrt((((p - np.asarray(c, np.float32)) / np.asarray(r, np.float32)) ** 2).sum(1)) - 1


def _smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


LEDGE_W, LEDGE_E, ARCH = 9.6, 8.9, 17.2                       # heights of the tent street, the eastern lookout, the footbridge


def west_x(p):
    x, y, z = p.T
    w = -15.35 - 0.07 * np.maximum(y - 1, 0) + 0.75 * fbm(p * [0, 0.35, 1], 0.11, 2, seed=31)
    w = w + 9.2 * ss(-19.5, -33, z) + 9.0 * ss(20.5, 28, z)
    w = w - 2.9 * ss(LEDGE_W - 0.5, LEDGE_W, y) * ss(-9.0, -13.0, z)                # ledge with the tent houses
    w = w - 1.9 * ss(4.4, 4.8, y) * ss(-1.0, 1.5, z) * ss(14.0, 11.0, z)            # drying gallery above the crates
    w = w - 1.7 * ss(13.0, 13.6, y)
    return w


def east_x(p):
    x, y, z = p.T
    w = 21.6 + 0.08 * y + 0.9 * fbm(p * [0, 0.3, 1], 0.10, 2, seed=33)
    w = w - 9.6 * ss(-19.5, -33, z) - 8.0 * ss(20.5, 28, z)
    w = w + 2.4 * ss(LEDGE_E - 0.5, LEDGE_E, y) * ss(-17, -14, z) * ss(8, 5, z)
    return w


def rock(p):
    """Volume of the canyon: negative inside"""
    p = np.asarray(p, np.float32)
    x, y, z = p.T
    dW, dE = x - west_x(p), east_x(p) - x
    # wall across the north with the natural arch
    dN = np.abs(z + 34.6) - (2.7 + 0.09 * np.maximum(12 - y, 0) + 0.8 * fbm(p * [1, 0.4, 0], 0.14, 2, seed=35))
    hx, hy = np.abs(x - 2.4) / 8.3, np.abs(y + 0.6) / 14.2
    hole = ((hx ** 2.3 + hy ** 2.3) ** (1 / 2.3) - 1) * 8.3 + 0.75 * fbm(p, 0.33, 4, seed=36)
    dN = np.maximum(dN, -hole)
    dS = 23.6 + 0.12 * y + 0.8 * fbm(p * [1, 0.35, 0], 0.12, 2, seed=37) - z
    d = _smin(np.minimum(dW, dE), np.minimum(dN, dS), 1.6)
    # cave behind the stepped pools, alcoves
    cave = np.minimum(_ell(p, (-17.0, 1.6, -5.3), (4.2, 5.2, 3.6)) * 3.2, _ell(p, (-19.4, 5.0, -5.6), (2.2, 4.6, 2.4)) * 2.2)
    for c, r in (((-16.6, 6.2, 6.8), (2.2, 1.5, 3.2)), ((-16.4, 10.6, 9.5), (2.0, 1.3, 2.6)), ((-17.5, 12.4, -3.5), (2.0, 1.4, 3.4)), ((23.0, 6.6, -9.5), (2.4, 1.6, 2.8)), ((23.2, 6.4, 5.5), (2.4, 1.5, 3.4)),
                 ((12.4, 7.4, -31.4), (2.0, 1.5, 1.9)), ((-7.6, 12.6, -31.6), (1.9, 1.3, 1.6)), ((13.6, 12.6, -30.8), (1.8, 1.2, 1.7))):
        cave = np.minimum(cave, _ell(p, c, r) * min(r))
    s = np.zeros(len(p), np.float32)
    k = np.abs(d) < 3.2
    s[k] = ST.out(p[k]) + 0.12 * fbm(p[k], 1.4, 4, seed=38) + 0.9 * fbm(p[k], 0.17, 2, seed=39)
    d = np.maximum(d - s, -(cave + 0.15 * s))
    # heights: a high western wall with a notch towards the north, the arch, towers in the north-east, low towards the sun
    n = 1.5 * fbm(p * [1, 0, 1], 0.13, 3, seed=40) + 0.7 * fbm(p * [1, 0, 1], 0.6, 2, seed=42)
    top = np.where(x < 0, 19.0 - 4.4 * ss(6, 15, z), 13.0 + 6.5 * ss(-12, -20, z))
    top = np.where(z > 20.5, 14.2, top)
    arch = ARCH - 0.25 + 0.022 * np.clip(-4 - x, 0, 9) ** 2 + 0.03 * np.clip(x - 10, 0, 9) ** 2
    top = top + (arch - top) * ss(-25.5, -29.0, z)
    d = np.maximum(d, y - top - n * np.where(z < -29, 0.35, 1.0))
    # nothing of the rock may reach into the court below head height
    court = np.maximum(np.maximum(np.abs(x) - 14.10, np.abs(z) - 16.2), y - 2.75)
    return np.maximum(d, -court).astype(np.float32)


def rock_top(x0, x1, z0, z1):
    """Highest rock over a piece of ground"""
    x, y, z = np.meshgrid(np.linspace(x0, x1, 9), np.arange(8, 24, 0.1), np.linspace(z0, z1, 7), indexing='ij')
    f = rock(np.stack([x, y, z], -1).reshape(-1, 3)).reshape(x.shape)
    return float(np.percentile(np.where(f < 0, y, 0).max(1), 85))


def canyon(q=1.0):
    """Rock walls in pieces, near ones finer"""
    O = []
    def rim(p):                                              # edge of the opening, seen against the light
        h = ((np.abs(p[:, 0] - 2.4) / 8.3) ** 2.3 + (np.abs(p[:, 1] + 0.6) / 14.2) ** 2.3) ** (1 / 2.3) - 1
        return ss(1.9, 0.9, np.abs(h * 8.3 - 0.2)) * ss(-34.5, -33.5, p[:, 2])
    sandy = lambda s: (lambda p, n: ss(0.60, 0.92, n[:, 1]) * ss(-0.35, 0.25, fbm(p, 0.7, 3, seed=s)) * 0.95)
    for name, lo, hi, h, tr, lms in (
            ('rock_w1', (-24.0, -0.4, -13.4), (-13.4, 21.6, 6.4), 0.18, 4200, 0.36),
            ('rock_w2', (-21.5, -0.4, 5.6), (-13.4, 20.6, 21.5), 0.20, 1900, 0.32),
            ('rock_nw', (-25.0, -0.4, -31.0), (-6.4, 22.0, -12.5), 0.22, 2900, 0.28),
            ('rock_arch', (-17.0, -0.4, -40.0), (17.0, 20.2, -29.2), 0.23, 5400, 0.28),
            ('rock_ne', (10.0, -0.4, -31.0), (27.5, 22.4, -12.5), 0.24, 1900, 0.26),
            ('rock_e', (18.2, 3.6, -13.5), (26.4, 16.6, 21.0), 0.23, 1700, 0.26),
            ('rock_s', (-18.0, -0.4, 20.5), (24.0, 17.0, 28.0), 0.28, 1200, 0.20)):
        k = sum(map(ord, name))
        o = fs.rock_mesh(name, rock, lo, hi, h, int(tr * q), M['cliff'], ST, m=2.5, key={'rock_nw': 'v8', 'rock_arch': 'v8', 'rock_ne': 'v7'}.get(name, 'v5'), seed=k, lms=lms, cover=sandy(k), dense=rim if name == 'rock_arch' else None)
        O.append(o)
    return O


# ------------------------------------------------------------------ masonry and timber architecture

def arch_ring(b, F, sc, half, y0, spring, depth, n=11, w=0.42, soffit=True, m=1.8, bev=0.03, cid=None, tint=(0.84, 0.82, 0.80)):
    """Voussoirs of a round arch and the vault behind them. F(s, y, d) as in masonry; sc = middle, half = half span."""
    a = np.linspace(0, np.pi, n + 1)
    rise = half
    for i in range(n):
        t = np.array([a[i] + 0.012, a[i + 1] - 0.012])
        s = np.array([sc + (half + w) * math.cos(t[0]), sc + (half + w) * math.cos(t[1]), sc + half * math.cos(t[1]), sc + half * math.cos(t[0])])
        y = np.array([spring + (rise + w) * math.sin(t[0]), spring + (rise + w) * math.sin(t[1]), spring + rise * math.sin(t[1]), spring + rise * math.sin(t[0])])
        P = F(s, y, np.full(4, 0.035 + b.rng.normal(0, 0.012)))
        nm = np.cross(P[1] - P[0], P[3] - P[0])
        out = F(np.array([sc]), np.array([spring]), np.array([1.0]))[0] - F(np.array([sc]), np.array([spring]), np.array([0.0]))[0]
        if nm @ out < 0:
            P, nm, s, y = P[::-1], -nm, s[::-1], y[::-1]
        b.pillow(P, nm, bev, m, tint, flat=np.stack([s, y], 1), cid=cid)
        t = a[i:i + 2]
        b.joint(F, sc + np.array([half + w, half + 0.01])[:, None] * np.cos(t), spring + np.array([half + w, half + 0.01])[:, None] * np.sin(t), -0.012, cid, m, tint)
    for sg in (-1, 1):                                       # behind the cut stones under the springers
        s = sc + sg * np.array([half + 0.005, half + w])
        b.joint(F, np.stack([s, s]), np.array([[max(spring - 0.7, y0)] * 2, [spring + 0.03] * 2]), -0.034, cid, m, (1.6, 1.85, 2.1))
    if soffit:
        t = np.linspace(0, np.pi, n + 1)
        s = np.concatenate([[sc + half], sc + half * np.cos(t), [sc - half]])
        y = np.concatenate([[y0], spring + rise * np.sin(t), [y0]])
        ds = np.linspace(0.016, -depth, max(2, int(depth / 1.2) + 1))   # starts a little in front, no gap at the worn edges of the cut stones
        P = np.stack([F(s, y, np.full(len(s), d)) for d in ds])
        L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(s), np.diff(y)))])
        U = np.stack([np.stack([L / m, np.full(len(s), d / m)], 1) for d in ds])
        c = F(np.array([sc]), np.array([spring * 0.6]), np.array([-depth / 2]))[0]
        nrm = np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0])
        b.sheet(P, U, (0.62, 0.60, 0.58, 0), flip=nrm @ (c - P[0, 0]) < 0)


def hole_fn(sc, half, spring, w=0.42):
    def H(y):
        if y > spring + half + w * 0.8:
            return None
        k = half + w * 0.75
        if y <= spring:
            return sc - half - 0.02, sc + half + 0.02
        q = math.sqrt(max(k * k - (y - spring) ** 2, 0))
        return sc - q, sc + q
    return H


WARES = {'arcade': (('tub', 15.6, 0, -9.7, 0, 0.35), ('jar', 15.3, 0, -11.45, 0, 0.27), ('jar', 15.0, 0, -9.25, 0, 0.19), ('basket', 14.75, 0, -11.75, 0, 0.23),
                    ('tub', 15.3, 0, 0.75, 70, 0.33), ('pail', 14.8, 0, 0.9, 10, 0.165), ('basket', 15.2, 0, -1.75, 0, 0.25),
                    ('jar', 15.1, 0, 8.5, 0, 0.25), ('pail', 14.72, 0, 9.0, 0, 0.165), ('basket', 14.9, 0, 10.75, 0, 0.23), ('basket', 15.42, 0, 10.6, 0, 0.19)),
         'house_stone': (('tub', -9.8, 0.165, 17.9, 0, 0.35), ('pail', -9.1, 0.165, 17.5, 30, 0.165), ('jar', -3.6, 0.165, 18.3, 0, 0.27), ('jar', -2.95, 0.165, 18.4, 0, 0.21),
                         ('basket', 2.4, 0.165, 18.2, 0, 0.25), ('basket', 2.95, 0.165, 17.85, 0, 0.20), ('basket', 6.8, 0.165, 18.2, 0, 0.24), ('tub', 9.9, 0.165, 17.6, 0, 0.335)),
         'ground_w': (('basket', -14.56, -0.01, 7.45, 0, 0.23), ('basket', -14.66, -0.01, 8.05, 0, 0.19), ('basket', -14.46, -0.01, 0.6, 0, 0.22), ('jar', -14.42, -0.02, 13.2, 0, 0.23)),
         'plaza': (('tub', -3.2, 0.06, -20.6, 0, 0.36), ('pail', -6.2, 0.06, -21.9, 0, 0.18), ('tub', 5.0, 0.06, -22.2, 30, 0.36), ('basket', 7.9, 0.06, -22.0, 0, 0.26))}       # kind, x, y, z, turn, radius


def coop(b, c, r, turn, pail):
    """Coopered tub or pail: straight staves, two iron hoops, a pail with a wooden grip between two long staves"""
    n, h, taper, wall = (10, 1.75 * r, 0.82, 0.018) if pail else (14, 1.12 * r, 0.88, 0.024)
    a = math.radians(turn) + (np.arange(n + 1) + np.append(0, np.append(b.rng.uniform(-0.12, 0.12, n - 1), 0))) / n * 2 * np.pi

    def ring(y, d=0.0):
        q = r * (taper + (1 - taper) * y / h) + d
        return c + np.stack([q * np.sin(a), np.full(n + 1, float(y)), q * np.cos(a)], 1)
    full, up = 0.62 * h, V(0, 1.0, 0)
    low, top, lip, inside = ring(-0.02), ring(h), ring(h, -wall), ring(full, -wall)
    bands = [(ring(e, 0.006), ring(e + 0.10 * r, 0.006)) for e in (0.13 * h, 0.72 * h)]
    for j in range(n):
        m, k = (a[j] + a[j + 1]) / 2, j + 1
        o = V(math.sin(m), 0.0, math.cos(m))
        t, g = b._tint((0.92, 0.86, 0.80), 0.20), b.rng.random(2)
        w = r * (a[k] - a[j]) / 1.1
        for p, nn, l, f in (((low[j], low[k], top[k], top[j]), o, h / 1.1, (0.62, 1.0)), ((top[j], top[k], lip[k], lip[j]), up, 0.03, (1.0, 0.9)), ((lip[k], lip[j], inside[j], inside[k]), -o, 0.2, (0.6, 0.3))):
            q = np.tile(t, (4, 1))
            q[:2, :3] *= f[0]
            q[2:, :3] *= f[1]
            b.add(np.array(p), [[0, 1, 2, 3]], [np.array([(0, 0), (w, 0), (w, l), (0, l)]) + g], np.tile(nn, (4, 1)), q)
        b.add(np.array([c + V(0, full, 0), inside[j], inside[k]]), None, None, np.tile(up, (3, 1)), (0.20, 0.17, 0.16, 0), [[0, 1, 2]], [np.array([(0, 0), (0.1, 0), (0, 0.1)]) + g])
        for u0, u1 in bands:
            b.add(np.array([u0[j], u0[k], u1[k], u1[j]]), [[0, 1, 2, 3]], [np.array([(0, 0), (0.05, 0), (0.05, 0.02), (0, 0.02)]) + g], np.tile(o, (4, 1)), (0.36, 0.35, 0.36, 0))
    if pail:
        e = V(math.sin(a[0]), 0, math.cos(a[0]))
        for q in (-1, 1):
            b.bar(c + e * q * (r - 0.012) + V(0, 0.5 * h, 0), c + e * q * (r - 0.006) + V(0, 1.62 * h, 0), 0.055, 0.020, ch=0, up=e, tint=(0.92, 0.86, 0.80))
        b.bar(c - e * (r + 0.02) + V(0, 1.50 * h, 0), c + e * (r + 0.02) + V(0, 1.50 * h, 0), 0.030, 0.034, ch=0, tint=(1.0, 0.94, 0.86))


def weave(b, c, r):
    """Small basket of the same weave as the two big ones, with a rope rim"""
    n, h = 10, r * b.rng.uniform(1.15, 1.45)
    a = np.arange(n + 1) / n * 2 * np.pi
    t = 0.92 + 0.08 * b.rng.random()
    for pr, k, turns in ((((0.80, -0.03, 0.52), (0.95, 0.40, 0.76), (1.0, 0.95, 0.98)), 1.0, max(3, round(r * 13))),
                         (((0.98, 0.93, 0.27), (1.08, 0.99, 0.34), (1.0, 1.06, 0.41), (0.91, 0.99, 0.48)), 0.95, max(2, round(r * 11))),
                         (((0.92, 0.98, 0.95), (0.82, 0.30, 0.60), (0.0, 0.26, 0.52)), 0.5, max(3, round(r * 13)))):       # outside, rim, inside
        P = np.array([[c + V(q * r * math.cos(z), h * y, q * r * math.sin(z)) for z in a] for q, y, _ in pr])
        U = np.array([[(z / (2 * np.pi) * turns, v) for z in a] for _, _, v in pr])
        b.sheet(P, U, (0.52 * k * t, 0.41 * k * t, 0.33 * k * t, 0), flip=True)


def wares(owner, place=lambda x, z: np.stack([x, z], 1), cid=0, seed=0):
    """Tubs, pails, baskets and jars standing about. They take their light from the ground they stand on, chart cid of `owner` (tag ride=1):
    place(x, z) -> where on it, a hand's breadth beside the piece."""
    O = []
    for m, kinds, name in (('timber', ('tub', 'pail'), '_tubs'), ('craft', ('basket',), '_baskets'), ('plaster', ('jar',), '_jars')):
        b, made = Build(owner + name, M[m], 195 + seed, lmg=owner, fl=0, ride=1), []
        for kind, x, y, z, turn, r in WARES[owner]:
            if kind not in kinds:
                continue
            c, first = V(x, y, z), b.n
            if kind == 'basket':
                weave(b, c, r)
            elif kind == 'jar':                              # burnt clay, dark inside
                pr = np.array([(0.60, -0.02), (0.90, 0.36), (1.0, 0.82), (0.92, 1.24), (0.61, 1.56), (0.66, 1.68), (0.54, 1.68), (0.0, 1.45)]) * r
                b.lathe(pr, c, 11, 0.9, (0.74, 0.60, 0.50), 0.12, yaw=turn, tfn=lambda a, y_, q: np.stack([np.where((y_ < 1.6 * r) & (q < 0.55 * r), 0.25, 0.75 + 0.25 * ss(0, 0.6 * r, y_))] * 3, 1))
            else:
                coop(b, c, r, turn, kind == 'pail')
            made.append((first, b.n, c, r, 1.3 * r))
        if not made:
            continue
        P = np.concatenate(b.V)
        F = np.empty((len(P), 2))
        for i0, i1, c, r, h in made:
            q = P[i0:i1] - c
            d = np.hypot(q[:, 0], q[:, 2])
            e = np.where(d[:, None] > 0.02, q[:, [0, 2]] / np.maximum(d, 1e-6)[:, None], [1.0, 0.0])
            F[i0:i1] = place(*(c[[0, 2]] + e * (r + 0.08 + 0.25 * np.clip(q[:, 1:2] / h, 0, 1))).T)
        b.FQ, b.FT = [F[q] for q in b.Q], [F[t] for t in b.T]
        b.IQ, b.IT = [np.full(len(q), cid) for q in b.Q], [np.full(len(t), cid) for t in b.T]
        O.append(b.done())
    return O


def arcade():
    """East side: a retaining wall with three arches, the terrace on top of it"""
    b = Build('arcade', M['wall'], 91, lms=0.5)
    W, T = 14.12, 4.45

    def F(s, y, d):                                          # seen from the court: s runs towards +z ... faces -x
        return np.stack([W - d - 0.018 * y * 0 + 0.035 * np.maximum(y, 0), y, s], 1)
    arches = ((-10.4, 1.75), (-0.4, 1.9), (9.6, 1.75))
    cid = b.masonry(F, -16.4, 16.4, -0.05, T, 0.52, 1.15, [hole_fn(c, h, 1.35) for c, h in arches], 0.030, 2.0, 0.022, foot=0.05)
    for c, h in arches:
        arch_ring(b, F, c, h, 0.0, 1.35, 3.0, 11, cid=cid)
        paving(b, (13.98, c - h, W + 3.05, c + h), 0.0, 40 + int(c), row=(0.7, 1.0), lng=(0.8, 1.4), bend=0, wobble=0.10, cover=0.5, chips=0)
        x = W + 2.95                                         # back wall of the niche, reaches behind the vault
        b.masonry(lambda s, y, d: np.stack([x - d, y, s], 1), c - h - 0.07, c + h + 0.07, 0, 1.35 + h + 0.07, 0.6, 1.2, bev=0.03, relief=0.02, tint=(0.62, 0.60, 0.58))
    d = Build('arcade_bed', M['sand'], 94, lms=0.5, lmg='arcade', fl=0, ride=1)
    for c, h in arches:
        bedding(d, (13.9, 14.0, W + 3.03, W + 3.4), (c - h - 0.5, c - h - 0.02, c + h + 0.02, c + h + 0.5), -0.03, 0.7)      # reaches under the walls
    k = Build('arcade_back', M['wall'], 93, lms=0.05, keep=1)
    xb, edge = W + 0.46, -17.0
    for c, h in arches:
        t = np.linspace(0, np.pi, 13)
        q = np.concatenate([[(c - h - 0.01, 0.0)], np.stack([c - (h + 0.01) * np.cos(t), 1.35 + (h + 0.01) * np.sin(t)], 1), [(c + h + 0.01, 0.0)]])
        m = np.stack([np.linspace(c - h - 0.6, c + h + 0.6, len(q)), np.full(len(q), T)], 1)
        m[0], m[-1] = (c - h - 0.6, 0.0), (c + h + 0.6, 0.0)
        for i in range(len(q) - 1):
            k.quad([(xb, q[i][1], q[i][0]), (xb, q[i + 1][1], q[i + 1][0]), (xb, m[i + 1][1], m[i + 1][0]), (xb, m[i][1], m[i][0])], tint=(0.3, 0.28, 0.26, 0))
        k.quad([(xb, -0.1, edge), (xb, -0.1, c - h - 0.6), (xb, T, c - h - 0.6), (xb, T, edge)], tint=(0.3, 0.28, 0.26, 0))
        edge = c + h + 0.6
    k.quad([(xb, -0.1, edge), (xb, -0.1, 17.0), (xb, T, 17.0), (xb, T, edge)], tint=(0.3, 0.28, 0.26, 0))
    # coping stones
    s = -16.4
    while s < 16.4:
        w = b.rng.uniform(0.9, 1.7)
        b.block((W - 0.12, T - 0.02, s + 0.01), (W + 0.62, T + 0.20 + b.rng.normal(0, 0.008), s + w - 0.01), 0.035, 0.010, 2.0, skip='e', cover=0.3)
        s += w
    for z0, z1 in ((-17.15, -16.30), (16.30, 17.64)):
        y, i = -0.05, 0
        while y < T + 0.1:
            h = min(b.rng.uniform(0.48, 0.66), T + 0.32 - y)
            e = 0.05 * (i % 2)
            b.block((W - 0.05 - 0.035 * y - e, y + 0.006, z0 - e), (W + 0.72, y + h - 0.006, z1 + e), 0.035, 0.012, 2.0, skip='', cover=0.0)
            y, i = y + h, i + 1
        b.block((W - 0.26, y, z0 - 0.12), (W + 0.86, y + 0.17, z1 + 0.12), 0.04, 0.010, 2.0, skip='b', cover=0.4)
    t = Build('terrace', M['stone'], 92, lms=0.30)
    paving(t, (W + 0.5, -17.0, 21.8, 17.0), T + 0.02, 17, row=(1.3, 2.0), lng=(1.4, 2.8), bend=0, wobble=0.2, cover=0.55, chips=0)
    return [b.done(), d.done(), k.done(), t.done()] + wares('arcade')


def tent(c, w, p, size, y0, y1, seed=0, sag=0.13, tint=CREAM, n=5, rows=5, poles=True):
    """Cream tent roof: a mast, four corner poles, cloth hanging in curves between them"""
    p = np.asarray(p, float)
    r = np.random.default_rng(seed)
    hx, hz = size[0] / 2, size[1] / 2
    cor = [V(hx, 0, hz), V(-hx, 0, hz), V(-hx, 0, -hz), V(hx, 0, -hz)]
    cor = [q * r.uniform(0.94, 1.08) for q in cor]
    e = []
    for i in range(4):
        a, q = cor[i], cor[(i + 1) % 4]
        for j in range(n):
            f = j / n
            k = math.sin(f * math.pi)
            e.append((a + (q - a) * f) * (1 - sag * k) + V(0, y0 + 0.10 * k * (y1 - y0), 0))
    e.append(e[0])
    e = np.array(e)
    v = np.linspace(0, 1, rows + 1)
    P = np.empty((rows + 1, len(e), 3))
    for j, t in enumerate(v):
        P[j] = e * [t, 0, t]
        P[j][:, 1] = e[:, 1] + (y1 - e[:, 1]) * (1 - t) ** 2.0 * (1.0) + 0.03 * np.sin(np.arange(len(e)) * 2.1 + j) * t
    P[0, :, [0, 2]] = 0.02 * e[:, [0, 2]].T
    U = np.stack([np.broadcast_to(np.arange(len(e)) * 0.9, (rows + 1, len(e))), np.broadcast_to(v[:, None] * max(size) * 1.3, (rows + 1, len(e)))], -1)
    k = np.array(tint)
    T = np.concatenate([np.broadcast_to(k, (rows + 1, len(e), 3)) * (0.9 + 0.1 * np.cos(np.arange(len(e)) * 1.7))[None, :, None], np.zeros((rows + 1, len(e), 1))], -1)
    c.sheet(P + p, U, np.clip(T, 0, 1), wind=np.broadcast_to((v[:, None] * 0.35), (rows + 1, len(e))), flip=True)
    if poles:
        w.bar(p, p + V(0, y1 + 0.55, 0), 0.13, 0.13, ch=0.02, wob=0.03, m=1.25)
        for q in cor:
            w.bar(p + q, p + q + V(0, y0 + 0.35, 0), 0.10, 0.10, ch=0.015, wob=0.04, m=1.25)


def frame_house(w, x0, x1, z0, z1, y0, y1, bays, fine=False, rails=True, joists=True, back=None, skirt=True):
    """Timber frame: posts, plates, rails, deck; the vocabulary of all scaffolds"""
    r = w.rng
    f = beam if fine else rough
    xs = np.linspace(x0, x1, bays[0] + 1)
    zs = np.linspace(z0, z1, bays[1] + 1)
    for x in xs:
        for z in zs:
            if 0 < np.searchsorted(xs, x) < bays[0] and 0 < np.searchsorted(zs, z) < bays[1]:
                continue
            f(w, (x + r.normal(0, 0.03), y0, z + r.normal(0, 0.03)), (x + r.normal(0, 0.04), y1 + r.uniform(0.05, 0.25), z + r.normal(0, 0.04)), 0.17, 0.17)
    for z in zs:
        f(w, (x0 - 0.3, y1 - 0.02, z), (x1 + 0.3, y1, z), 0.15, 0.20)
    for x in (xs if joists else xs[[0, -1]]):
        f(w, (x, y1 - 0.14, z0 - 0.3), (x, y1 - 0.14, z1 + 0.3), 0.13, 0.16)


def stairs(w, a, c, width, side, n=None, rail=True, fine=False, k=1.0):
    """Timber stairs from a up to c; side = unit vector across; k = how much stouter than life the rail is, see railing()"""
    a, c, side = np.asarray(a, float), np.asarray(c, float), np.asarray(side, float)
    n = n or max(3, int(round((c[1] - a[1]) / 0.24)))
    h = (c - a) * [1, 0, 1]
    d = h / np.linalg.norm(h)
    f = beam if fine else rough
    for s in (-1, 1):
        q = side * s * width / 2
        f(w, a + q + V(0, -0.02, 0), c + q + V(0, -0.02, 0), 0.07, 0.26)
        if rail:
            m = max(2, int(np.linalg.norm(c - a) / 1.6))
            pts = [a + (c - a) * i / m + q for i in range(m + 1)]
            for p in pts:
                f(w, p, p + V(0, 0.95, 0), 0.07 * k, 0.07 * k)
            f(w, pts[0] + V(0, 0.9, 0), pts[-1] + V(0, 0.9, 0), 0.06 * k, 0.06 * k)
    for i in range(n):
        p = a + (c - a) * ((i + 0.6) / n)
        w.bar(p - side * width / 2, p + side * width / 2, np.linalg.norm(h) / n * 1.05, 0.045, ch=0, up=(0, 1, 0), m=1.25, caps=(0, 0), var=0.3)


def ledges():
    """Scaffolds, decks, tents and stairs on the canyon walls"""
    w = Build('scaffold', M['timber'], 101, lms=0.18)
    c = Build('tents', M['linen'], 102, lms=0.34, free=1)
    p = Build('lotus', M['paper'], 103, lms=0.4, free=1)
    rp = Build('far_ropes', M['craft'], 104, lms=0.2, free=1)
    r = w.rng
    # north-west ledge: a street of tents on a deck that juts out over the ramp
    y = LEDGE_W + 0.15
    deck(w, -18.6, -12.6, -29.5, -13.4, y, 'x', 0.55, 0.06, fine=False)
    for z in np.arange(-29.0, -13.0, 2.6):
        rough(w, (-18.5, y - 0.18, z), (-12.3, y - 0.18, z), 0.22, 0.26)
        rough(w, (-15.6, y - 3.2, z), (-13.0, y - 0.3, z), 0.18, 0.18)
        rough(w, (-12.9, y - 0.3, z), (-12.9, y - 1.5, z), 0.15, 0.15)
    rough(w, (-12.75, y - 0.38, -29.6), (-12.75, y - 0.38, -13.3), 0.20, 0.24)
    railing(w, [(-12.62, y, -29.4), (-12.62, y, -13.5)], 1.0, 2.0, fine=False, k=1.6)
    for i, (x, z, s, h0, h1) in enumerate(((-15.6, -16.6, (5.4, 5.6), 2.2, 4.0), (-15.4, -22.4, (5.6, 5.4), 2.3, 4.5), (-14.8, -27.6, (5.2, 4.2), 2.1, 3.7))):
        tent(c, w, (x, y, z), s, h0, h1, i + 1)
    # drying gallery on the west wall above the crates
    y = 4.72
    deck(w, -16.6, -13.7, 0.8, 11.6, y, 'x', 0.42, 0.06, fine=False)
    for z in np.arange(1.0, 11.8, 2.1):
        beam(w, (-16.4, y - 0.16, z), (-13.45, y - 0.16, z), 0.18, 0.22)
        beam(w, (-14.9, y - 1.55, z), (-13.75, y - 0.28, z), 0.14, 0.15)
        beam(w, (-13.75, y, z), (-13.75, y + 2.35, z), 0.13, 0.13)
    beam(w, (-13.75, y + 2.30, 0.5), (-13.75, y + 2.28, 12.0), 0.13, 0.14)
    railing(w, [(-13.72, y, 0.9), (-13.72, y, 11.5)], 0.92, 2.1)
    # east: stairs and an upper lookout
    y = 4.65
    stairs(w, (20.0, y, -6.0), (20.4, LEDGE_E + 0.05, -13.4), 1.3, (1, 0, 0))
    deck(w, 19.2, 24.0, -16.2, -5.4 + 1.4, 8.95, 'x', 0.55, 0.06, fine=False)
    railing(w, [(19.35, 8.95, -13.6), (19.35, 8.95, -4.1)], 1.0, 1.9, fine=False, k=1.4)
    for z in np.arange(-13.2, -4.0, 2.9):
        rough(w, (19.5, y, z), (19.5, 8.9, z), 0.18, 0.18)
        rough(w, (19.3, 8.80, z), (24, 8.80, z), 0.18, 0.22)
    tent(c, w, (21.6, 8.95, -11.2), (4.6, 4.8), 2.1, 3.7, 11)
    tent(c, w, (21.6, 8.95, -6.4), (4.4, 4.2), 2.2, 3.9, 12, tint=(0.80, 0.62, 0.38))
    # terrace houses against the east cliff
    for z0, z1 in ((-1.6, 5.4), (6.6, 14.6)):
        frame_house(w, 17.6, 20.9, z0, z1, y, y + 2.7, (1, 3), fine=False)
        deck(w, 17.2, 21.2, z0 - 0.3, z1 + 0.3, y + 2.82, 'z', 0.6, 0.07, fine=False)
        railing(w, [(17.3, y + 2.82, z0 - 0.2), (17.3, y + 2.82, z1 + 0.2)], 0.9, 2.2, fine=False, k=1.3)
    tent(c, w, (19.4, y + 2.82, 1.8), (3.8, 5.4), 1.9, 3.3, 14)
    # along the terrace edge: posts with lanterns
    railing(w, [(14.42, 4.62, -16.2), (14.42, 4.62, 16.2)], 0.92, 2.7, rope=None)
    for i, z in enumerate((-14.6, -5.4, 4.6, 14.4)):
        lamp_pole(w, p, rp, (14.55, 4.6, z), 2.9, 1.5, i + 3)
    return [q.done() for q in (w, c, p, rp)]


def ramp(P, width, seed, arch, sgn, name):
    """Curved ramp on masonry with an arch under it. P = centre line (falls to the ground), sgn = which side is seen from the court."""
    b = Build(name, M['stone'], seed, lms=0.42)
    w = Build(name + '_rail', M['timber'], seed + 1, lms=0.3)
    n = 40
    c = spline(P, n)
    t = np.gradient(c, axis=0) * [1, 0, 1]
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    q = np.stack([-t[:, 2], np.zeros(n), t[:, 0]], 1) * sgn    # towards the viewer
    e = c + q * width / 2
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(e * [1, 0, 1], axis=0), axis=1))])

    def F(a, y, d):
        a = np.asarray(a, float)
        x, z = np.interp(a, s, e[:, 0]), np.interp(a, s, e[:, 2])
        nx, nz = np.interp(a, s, q[:, 0]), np.interp(a, s, q[:, 2])
        k = np.asarray(d) + 0.05 * np.maximum(3 - np.asarray(y), 0) * 0.4
        return np.stack([x + nx * k, y, z + nz * k], 1)
    # the wall must turn its face outwards: check the winding once
    a = F(np.array([s[5], s[6], s[5]]), np.array([0.0, 0.0, 1.0]), np.zeros(3))
    G = F
    if np.cross(a[1] - a[0], a[2] - a[0]) @ q[5] < 0:
        S1 = s[-1]
        F = lambda a, y, d: G(S1 - np.asarray(a, float), y, d)
        top = lambda v: float(np.interp(S1 - v, s, e[:, 1])) + 0.12
        ar = [(S1 - m, h, sp) for m, h, sp in arch]
    else:
        top = lambda v: float(np.interp(v, s, e[:, 1])) + 0.12
        ar = arch
    cid = b.masonry(F, 0, s[-1], -0.1, top, 0.50, 1.10, [hole_fn(m, h, sp) for m, h, sp in ar], 0.035, 2.0, 0.03, tint=(0.75, 0.62, 0.55))
    for m, h, sp in ar:
        arch_ring(b, F, m, h, 0.0, sp, width * 0.95, 11, 0.40, cid=cid, tint=(0.80, 0.69, 0.62))
    u = np.linspace(-0.5, 0.5, 4)                            # deck
    D = c[:, None] + q[:, None] * (u[None, :, None] * width) + V(0, 0.02, 0)
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    U = np.stack([np.broadcast_to(u * width / 2.0, (n, 4)), np.broadcast_to(L[:, None] / 2.0, (n, 4))], -1)
    dn = np.cross(D[0, 1] - D[0, 0], D[1, 0] - D[0, 0])[1]
    b.sheet(D, U, (0.86, 0.86, 0.86, 0.35), flip=dn < 0)
    for sd in (-0.5, 0.5):                                   # timber kerb and posts
        for i in range(0, n - 3, 3):
            p0, p1 = c[i] + q[i] * width * sd, c[i + 3] + q[i + 3] * width * sd
            rough(w, p0 + V(0, 0.16, 0), p1 + V(0, 0.16, 0), 0.20, 0.17)
        if sd > 0:
            pts = [c[i] + q[i] * width * sd * 0.98 + V(0, 0.1, 0) for i in range(0, n, 5)]
            for a_, b_ in zip(pts[:-1], pts[1:]):
                rough(w, a_, a_ + V(0, 0.82, 0), 0.14, 0.14)
                rough(w, a_ + V(0, 0.76, 0), b_ + V(0, 0.76, 0), 0.125, 0.125)
    return [b.done(), w.done()], F, ar


def north():
    """Beyond the north gate: parapet, turquoise canal with a stone bridge, plaza, ramps, footbridge over the natural arch"""
    O = []
    b = Build('parapet', M['stone'], 111, lms=0.5)
    r = b.rng
    # parapet with piers; the middle opening is barred by a timber gate
    for x0, x1 in ((-14.6, -1.75), (1.75, 14.6)):
        x = x0
        while x < x1 - 0.02:
            w = r.uniform(0.9, 1.6)
            w = x1 - x if x1 - x - w < 0.6 else w
            b.block((x + 0.008, -0.05, -16.46), (x + w - 0.008, 0.46 + r.normal(0, 0.008), -16.10), 0.03, 0.008, 2.0, skip='b', tint=(0.76, 0.76, 0.76))
            b.block((x + 0.004, 0.465, -16.52), (x + w - 0.004, 0.62 + r.normal(0, 0.006), -16.05), 0.035, 0.008, 2.0, skip='b', cover=0.35)
            x += w
    for x in (-14.3, -9.6, -5.4, -1.72, 1.72, 5.6, 10.2, 14.3):
        for k, (h0, h1) in enumerate(((-0.05, 0.45), (0.455, 0.92))):
            b.block((x - 0.27, h0, -16.56), (x + 0.27, h1, -16.07), 0.035, 0.008, 2.0, skip='b')
        b.block((x - 0.32, 0.925, -16.61), (x + 0.32, 1.06, -16.03), 0.04, 0.006, 2.0, cover=0.3)
    O.append(b.done())
    w = Build('gate', M['timber'], 112, lms=0.6)
    for y in (0.42, 0.90):
        beam(w, (-1.62, y, -16.28), (1.62, y + 0.01, -16.28), 0.10, 0.12)
    for x in (-1.0, 0, 1.0):
        beam(w, (x, 0.02, -16.28), (x, 1.02, -16.28), 0.09, 0.09)
    p = Build('lotus_n', M['paper'], 113, lms=0.5, free=1)
    rp = Build('ropes_n', M['craft'], 114, lms=0.4, free=1)
    for i, x in enumerate((-9.6, -1.72, 5.6)):
        lamp_pole(w, p, rp, (x, 1.05, -16.3), 2.1, 1.35, 20 + i)
    # canal
    c = Build('canal', M['stone'], 115, lms=0.25)
    x = -17.0
    while x < 18.5:
        q = r.uniform(1.0, 1.9)
        c.block((x + 0.01, -1.1, -19.75), (x + q - 0.01, 0.10 + r.normal(0, 0.03), -19.15), 0.05, 0.02, 2.0, skip='bn', tint=(0.74, 0.74, 0.74), cover=0.2)
        x += q
    c.block((-18, -1.3, -19.3), (20, -1.05, -16.4), 0, 0, 2.0, tint=(0.66, 0.70, 0.66), skip='bnswe')
    # bridge slab
    for i in range(6):
        z = -19.55 + i * 0.52
        c.block((-1.55, -0.16, z), (1.55, 0.10 + 0.10 * math.sin((i + 0.5) / 6 * math.pi), z + 0.51), 0.03, 0.006, 2.0, cover=0.2)
    O += [w.done(), p.done(), rp.done(), c.done()]
    O.append(geo.mesh('water_canal', [(-18, -0.30, -19.2), (19, -0.30, -19.2), (19, -0.30, -16.35), (-18, -0.30, -16.35)], [[3, 2, 1, 0]], M['water'], lm='none', fl=0))
    # plaza
    g = Build('plaza', M['stone'], 116, lms=0.42)
    paving(g, (-9.0, -31.0, 11.5, -19.7), 0.06, 23, row=(1.2, 1.9), lng=(1.4, 2.9), bend=0.012, wobble=0.25, cover=0.35, chips=0.05,
           skip=lambda c, q: False)
    d = Build('plaza_bed', M['sand'], 118, lms=0.42, lmg='plaza', fl=0, ride=1)
    bedding(d, (-9.1, -8.99, 11.49, 11.6), (-31.1, -30.99, -19.71, -19.6), 0.032, 0.9)
    O += [g.done(), d.done()] + wares('plaza', seed=3)
    # ramps
    a, F, ar = ramp([(-19.0, 5.0, -13.6), (-16.4, 4.6, -18.2), (-12.6, 3.3, -22.6), (-7.6, 1.5, -25.4), (-2.8, 0.08, -26.6)], 3.0, 121, [(8.4, 1.9, 1.05)], 1, 'ramp_w')
    O += a
    a, F, ar = ramp([(19.4, 4.7, -14.0), (17.4, 4.2, -18.8), (14.2, 2.9, -23.0), (11.2, 1.3, -26.2), (9.2, 0.08, -29.6)], 3.0, 131, [(8.2, 1.7, 0.95)], -1, 'ramp_e')
    O += a
    # vats, frames, poles on the plaza
    v = Build('vats_n', M['stone'], 141, lms=0.5)
    d = Build('dyes_n', M['dye'], 142, lms=0.4)
    for i, (x, z, k, h) in enumerate(((-4.6, -21.6, 0, 0.75), (-1.4, -24.3, 1, 0.75), (6.6, -21.4, 2, 0.75), (8.6, -23.6, 0, 0.8), (0.9, -28.4, 0, 0.7))):
        vat(v, d, (x, 0.05, z), k, 300 + i * 7, far=True, H=h, R=1.3)
    O += [v.done(), d.done()]
    t = Build('timber_n', M['timber'], 143, lms=0.16)
    p = Build('lotus_f', M['paper'], 144, lms=0.4, free=1)
    rp = Build('ropes_f', M['craft'], 145, lms=0.25, free=1)
    for i, (x, z, h) in enumerate(((-6.4, -20.6, 3.6), (4.0, -20.4, 3.4), (-2.6, -28.8, 3.8), (7.6, -27.0, 3.6))):
        lamp_pole(t, p, rp, (x, 0.05, z), h, 1.6, 50 + i)
    for i, (x, z, cs) in enumerate(((-3.0, -20.9, (0, 1)), (9.4, -20.6, (1, 0)), (3.9, -25.4, (0,)), (-6.8, -27.6, (1, 0)))):
        for j, q in enumerate(cs):
            xx = x + j * 1.5
            rough(t, (xx - 0.55, 0.05, z), (xx - 0.55, 3.7, z), 0.10, 0.10)
            rough(t, (xx - 0.65, 3.45, z), (xx + 0.50, 3.45, z), 0.06, 0.06)
            O.append(length('nb%d%d' % (i, j), (xx - 0.45, 3.42, z), (xx + 0.42, 3.42, z), 2.3, q, folds=1.0, amp=0.04, nu=5, nv=9, tris=44, seed=60 + i * 3 + j, wind=(0.2, 0, 0.5), gather=0.97, lms=0.4))
    # frame with indigo lengths
    for x in (5.4, 8.6):
        rough(t, (x, 0.05, -19.95), (x, 2.7, -19.95), 0.11, 0.11)
    rough(t, (5.2, 2.55, -19.95), (8.8, 2.55, -19.95), 0.08, 0.08)
    for j, q in enumerate((4, 5, 4, 5)):
        O.append(length('ni%d' % j, (5.5 + j * 0.78, 2.55, -19.93), (6.18 + j * 0.78, 2.55, -19.93), 1.8, q, folds=1.6, amp=0.045, nu=5, nv=8, tris=40, seed=80 + j, lms=0.4))
    # footbridge on the arch, stairs up to it
    y = ARCH + 0.35
    deck(t, -8.5, 12.6, -35.4, -33.4, y, 'z', 0.6, 0.07, fine=False)
    for x in np.arange(-8.3, 12.6, 2.6):
        rough(t, (x, y - 1.2, -33.5), (x, y, -33.5), 0.18, 0.18)
    railing(t, [(-8.5, y, -33.35), (12.6, y, -33.35)], 1.10, 2.35, fine=False, k=2.4, tint=(0.95, 0.92, 0.90))
    stairs(t, (15.8, 4.9, -20.4), (14.4, 8.8, -26.4), 1.3, (0.97, 0, 0.2), k=1.8)
    deck(t, 11.6, 15.6, -29.6, -26.2, 8.85, 'x', 0.5, 0.06, fine=False)
    railing(t, [(11.7, 8.85, -26.3), (13.6, 8.85, -26.3)], 0.95, 1.2, fine=False, k=1.8)
    stairs(t, (14.6, 8.9, -29.0), (10.2, 13.4, -30.6), 1.3, (0.35, 0, 0.94), k=2.2)
    deck(t, 7.6, 10.8, -31.8, -29.9, 13.45, 'x', 0.5, 0.06, fine=False)
    stairs(t, (8.0, 13.5, -30.8), (12.4, y, -33.6), 1.2, (0.5, 0, 0.87), k=2.4)
    # tent halls on the western shoulder of the arch, high over the court
    c = Build('tents_n', M['linen'], 147, lms=0.4, free=1)
    for i, (x0, x1, y, h0, h1) in enumerate(((-15.4, -9.5, rock_top(-15, -9.6, -36, -31.6) + 0.22, 2.45, 5.0), (-9.2, -2.6, rock_top(-9, -2.8, -36, -31.6) + 0.22, 2.45, 4.9))):
        z0, z1, m = -36.4, -30.7, (x0 + x1) / 2
        deck(t, x0, x1, z0, z1, y, 'z', 0.60, 0.07, fine=False)
        for x in np.linspace(x0 + 0.25, x1 - 0.25, 5):
            rough(t, (x, y - 0.22, z0), (x, y - 0.20, z1 + 0.35), 0.20, 0.26)
            rough(t, (x, y - 0.3, z1 + 0.15), (x + 0.1, y - 3.0, -32.3), 0.17, 0.17)
            rough(t, (x, y - 0.1, z1 + 0.05), (x, y + h0 - 0.1, z1 + 0.05), 0.14, 0.14)
        rough(t, (x0 - 0.3, y - 0.42, z1 + 0.05), (x1 + 0.3, y - 0.40, z1 + 0.05), 0.22, 0.24)
        rough(t, (x0 - 0.4, y + h0 - 0.12, z1 + 0.05), (x1 + 0.4, y + h0 - 0.05, z1 + 0.05), 0.15, 0.17)
        railing(t, [(x0, y, z1 + 0.1), (x1, y, z1 + 0.1)], 1.0, 1.95, fine=False, k=2.1)
        tent(c, t, (m, y, -33.2), (x1 - x0 + 2.0, 7.6), h0 - 0.1, h1 + 0.4, 31 + i, sag=0.17, n=6, rows=6)
        for j, a in enumerate((0.30, 0.72) if i else (0.5,)):
            xx = x0 + (x1 - x0) * a
            O.append(length('nt%d%d' % (i, j), (xx - 0.5, y - 0.35, z1 + 0.28), (xx + 0.5, y - 0.35, z1 + 0.28), 3.0, (i + j) % 2, folds=1.0, amp=0.05, nu=5, nv=9, tris=44, seed=160 + i * 3 + j, wind=(0.3, 0, 0.5), gather=0.97, lms=0.4))
    y = rock_top(-9, -2.8, -36, -31.6) - 2.6                  # gallery below the second hall
    deck(t, -9.0, -2.8, -32.6, -30.3, y, 'z', 0.60, 0.06, fine=False)
    for x in np.linspace(-8.8, -3.0, 5):
        rough(t, (x, y - 0.2, -32.8), (x, y - 0.18, -30.0), 0.18, 0.22)
        rough(t, (x, y - 0.3, -30.5), (x, y - 1.9, -32.0), 0.15, 0.15)
        rough(t, (x, y, -30.4), (x, y + 2.75, -30.4), 0.14, 0.14)
    railing(t, [(-9.0, y, -30.35), (-2.8, y, -30.35)], 1.0, 2.05, fine=False, k=2.1)
    O.append(c.done())
    # landing stages at the foot of the walls
    frame_house(t, -13.4, -9.2, -29.6, -26.4, 0.0, 2.6, (2, 1))
    deck(t, -13.6, -8.8, -29.9, -26.1, 2.75, 'x', 0.55, 0.06, fine=False)
    railing(t, [(-13.4, 2.75, -26.2), (-8.9, 2.75, -26.2)], 0.9, 1.6, fine=False, k=1.6)
    O += [t.done(), p.done(), rp.done()]
    return O


def dyehouse():
    """South side: mud-brick dye house, timber gallery over a porch, carved screens, awnings"""
    O = []
    pl = Build('house', M['plaster'], 151, lms=0.42)
    co = Build('house_core', M['plaster'], 158, lms=0.12)
    w = Build('house_timber', M['timber'], 152, lms=0.34)
    s = Build('house_stone', M['stone'], 153, lms=0.55)
    d = Build('screens', M['decal'], 154, lms=0.4, free=1)
    p = Build('lotus_s', M['paper'], 155, lms=0.5, free=1)
    rp = Build('ropes_s', M['craft'], 156, lms=0.4, free=1)
    r = w.rng
    X0, X1, ZF, ZB, Y1, Y2 = -11.0, 11.0, 16.30, 18.9, 3.25, 6.35
    # porch floor and step
    x = X0 - 3.4
    while x < X1 + 3.4:
        q = r.uniform(1.0, 1.9)
        s.block((x + 0.006, -0.05, 16.04), (x + q - 0.006, 0.17 + r.normal(0, 0.004), 16.62), 0.025, 0.006, 2.0, skip='b', cover=0.3)
        x += q
    paving(s, (X0 - 3.4, 16.6, X1 + 3.4, ZB + 0.3), 0.165, 31, row=(0.7, 0.95), lng=(1.0, 1.8), bend=0, wobble=0.08, cover=0.2)
    bd = Build('house_stone_bed', M['sand'], 159, lms=0.55, lmg='house_stone', fl=0, ride=1)
    bedding(bd, (X0 - 3.6, X0 - 3.39, X1 + 3.39, X1 + 3.6), (16.28, 16.61, ZB + 0.29, ZB + 0.5), 0.128, 0.8)
    O += [bd.done()] + wares('house_stone', seed=1)
    # back wall in panels round the openings (x from, to, opening height)
    def wall(z, y0, y1, xs, openings, th=0.32, n=-1):
        """plaster wall facing -z with rectangular openings (x0, x1, y0, y1)"""
        xe = sorted(set([xs[0], xs[1]] + [q for o in openings for q in o[:2]]))
        ye = sorted(set([y0, y1] + [q for o in openings for q in o[2:]]))
        for i in range(len(xe) - 1):
            for j in range(len(ye) - 1):
                a0, a1, b0, b1 = xe[i], xe[i + 1], ye[j], ye[j + 1]
                if any(o[0] <= a0 + 1e-6 and o[1] >= a1 - 1e-6 and o[2] <= b0 + 1e-6 and o[3] >= b1 - 1e-6 for o in openings):
                    continue
                nx, ny = max(1, int((a1 - a0) / 1.3)), max(1, int((b1 - b0) / 1.3))
                gx, gy = np.meshgrid(np.linspace(a0, a1, nx + 1), np.linspace(b0, b1, ny + 1))
                q = np.stack([gx.ravel(), gy.ravel(), np.full(gx.size, z)], 1)
                rim = (np.abs(q[:, 1] - y0) < 1e-5) | (np.abs(q[:, 1] - y1) < 1e-5)
                for o in openings:
                    rim |= (q[:, :2] > V(o[0], o[2]) - 1e-5).all(1) & (q[:, :2] < V(o[1], o[3]) + 1e-5).all(1)
                q[:, 2] += np.where(rim, 0, 0.05 * fbm(q, 0.55, 3, seed=12) - 0.03 * ss(1.2, 0, q[:, 1] - y0))          # seams and openings stay in the plane, or light shines through
                k = 0.80 * (1 - 0.22 * ss(0.9, 0.0, q[:, 1] - y0)) * (1 + 0.10 * fbm(q, 0.5, 3, seed=13)) * (1 - 0.14 * ss(0.5, 0.0, y1 - q[:, 1]))
                t = np.stack([k, k * 0.985, k * 0.97, np.zeros(len(k))], 1).reshape(gx.shape + (4,))
                pl.sheet(q.reshape(gx.shape + (3,)), np.stack([-gx / 2.4, gy / 2.4], -1), np.clip(t, 0, 1), flip=True)
        for a0, a1, b0, b1 in openings:                      # reveals and timber frame
            for u, v in ((V(a0, b0, z), V(a0, b1, z)), (V(a1, b1, z), V(a1, b0, z)), (V(a0, b1, z), V(a1, b1, z))):
                pl.quad([u, v, v + V(0, 0, th), u + V(0, 0, th)], [(0, 0), (0, 1), (th / 2.4, 1), (th / 2.4, 0)], (0.6, 0.58, 0.56, 0))
            beam(w, (a0 - 0.32, b1 + 0.10, z - 0.02), (a1 + 0.32, b1 + 0.10, z - 0.02), 0.26, 0.22, ch=0.02)
            for xx in (a0 + 0.05, a1 - 0.05):
                beam(w, (xx, b0, z + 0.05), (xx, b1, z + 0.05), 0.12, 0.14)
            beam(w, (a0 - 0.12, b0 - 0.03, z - 0.03), (a1 + 0.12, b0 - 0.03, z - 0.03), 0.24, 0.10) if b0 > 0.4 else None
    wn = [(-9.6, -7.4, 1.0, 2.35), (-6.3, -4.1, 1.0, 2.35), (4.1, 6.3, 1.0, 2.35), (7.4, 9.6, 1.0, 2.35)]
    wall(ZB, 0.16, Y1, (X0, X1), wn + [(-1.35, 1.35, 0.16, 2.55)])
    up = [(-8.9, -7.5, Y1 + 0.05, Y1 + 2.1), (-4.2, -2.8, Y1 + 0.05, Y1 + 2.1), (2.8, 4.2, Y1 + 0.05, Y1 + 2.1), (7.5, 8.9, Y1 + 0.05, Y1 + 2.1), (-0.8, 0.8, Y1 + 0.9, Y1 + 2.0)]
    wall(ZB, Y1, Y2 + 0.75, (X0, X1), up)
    for a0, a1, b0, b1 in wn + [up[4]]:                      # carved lattice in the windows
        d.quad([(a1 - 0.08, b0, ZB + 0.10), (a0 + 0.08, b0, ZB + 0.10), (a0 + 0.08, b1, ZB + 0.10), (a1 - 0.08, b1, ZB + 0.10)], [(0.004, 0.004), (0.496, 0.004), (0.496, 0.496 * (b1 - b0) / (a1 - a0)), (0.004, 0.496 * (b1 - b0) / (a1 - a0))], (0.95, 0.95, 0.95, 0))
    co.block((X0 - 0.4, -0.1, ZB + 0.5), (X1 + 0.4, Y2 + 0.6, ZB + 3.6), 0.10, 0.02, 2.4, skip='bn', tint=(0.5, 0.46, 0.42))
    # paper behind the lattices, lit from inside
    g = Build('panes', M['pane'], 159, lms=0.1, free=1)
    for i, (a0, a1, b0, b1) in enumerate(wn + up):
        for k in range(2):
            xa, xb = a0 + (a1 - a0) * k / 2, a0 + (a1 - a0) * (k + 1) / 2
            q = r.uniform(0.62, 1.0)
            g.quad([(xb, b0, ZB + 0.17), (xa, b0, ZB + 0.17), (xa, b1, ZB + 0.17), (xb, b1, ZB + 0.17)], tint=(q, q * 0.95, q * 0.88, 0))
        if i >= 4:
            if i < 8:                                        # doors of the gallery
                d.quad([(a1, b0, ZB + 0.12), (a0, b0, ZB + 0.12), (a0, b1, ZB + 0.12), (a1, b1, ZB + 0.12)], [(0.004, 0.004), (0.336, 0.004), (0.336, 0.496), (0.004, 0.496)], (0.9, 0.9, 0.9, 0))
            beam(w, ((a0 + a1) / 2, b0, ZB + 0.10), ((a0 + a1) / 2, b1, ZB + 0.10), 0.07, 0.06, segs=1)
    # the workshop behind the door: back wall, sides, ceiling, floor, lengths on a pole
    a0, a1, z0, z1, yt = -3.0, 3.0, ZB + 0.30, ZB + 3.1, 3.05
    k = (0.62, 0.58, 0.54, 0)
    for q, uv in (([(a1, 0.16, z1), (a0, 0.16, z1), (a0, yt, z1), (a1, yt, z1)], (2.5, 1.2)), ([(a0, 0.16, z1), (a0, 0.16, z0), (a0, yt, z0), (a0, yt, z1)], (1.2, 1.2)), ([(a1, 0.16, z0), (a1, 0.16, z1), (a1, yt, z1), (a1, yt, z0)], (1.2, 1.2)),
                  ([(a0, yt, z1), (a0, yt, z0), (a1, yt, z0), (a1, yt, z1)], (1.2, 2.5)), ([(a0, 0.165, z0), (a0, 0.165, z1), (a1, 0.165, z1), (a1, 0.165, z0)], (1.2, 2.5))):
        pl.quad(q, [(0, 0), (uv[0], 0), (uv[0], uv[1]), (0, uv[1])], k)
    beam(w, (-2.6, 2.55, ZB + 1.9), (2.6, 2.55, ZB + 1.9), 0.09, 0.09, segs=1)
    for i, c in enumerate((1, 0, 4, 1, 0)):
        O.append(length('in%d' % i, (-2.3 + i * 0.95, 2.52, ZB + 1.9), (-2.3 + i * 0.95 + 0.82, 2.52, ZB + 1.9), 1.9 - 0.12 * (i % 3), c, folds=1.4, amp=0.05, nu=5, nv=7, tris=40, seed=250 + i, lms=0.35, wind=(0, 0, 0.05)))
    # short curtain over the door with the mark of the works
    beam(w, (-1.45, 2.44, ZB - 0.12), (1.45, 2.44, ZB - 0.12), 0.05, 0.05, segs=1)
    for i in range(3):
        x0 = -1.30 + i * 0.885
        O.append(length('noren%d' % i, (x0, 2.42, ZB - 0.12), (x0 + 0.84, 2.42, ZB - 0.12), 0.98, 2 if i == 1 else 0, (0.0, 0.52), folds=1.2, amp=0.03, nu=6, nv=7, tris=54, seed=260 + i, lms=0.6, gather=0.98, wind=(0, 0, 0.12), turned=i == 1))
    # side wings lower, plain
    for a, c in ((X0 - 3.6, X0), (X1, X1 + 3.4)):
        co.block((a, 0.1, 17.5), (c, 4.4 + r.uniform(0, 0.5), 21.5), 0.10, 0.03, 2.4, skip='b', cover=0.3)
    # columns, beams, gallery that juts out over the court
    cols = np.linspace(X0 + 0.4, X1 - 0.4, 8)
    for i, x in enumerate(cols):
        s.block((x - 0.22, 0.15, ZF - 0.02), (x + 0.22, 0.42, ZF + 0.40), 0.04, 0.008, 2.0)
        beam(w, (x, 0.40, ZF + 0.19), (x, Y1 - 0.42, ZF + 0.19), 0.23, 0.23, ch=0.03, segs=2)
        beam(w, (x - 0.55, Y1 - 0.34, ZF + 0.19), (x + 0.55, Y1 - 0.34, ZF + 0.19), 0.20, 0.17, ch=0.03)
        beam(w, (x, Y1 + 0.02, 15.32), (x, Y2 + 0.02, 15.34), 0.15, 0.15, ch=0.018)
    beam(w, (X0 - 0.5, Y1 - 0.16, ZF + 0.19), (X1 + 0.5, Y1 - 0.16, ZF + 0.19), 0.22, 0.20, ch=0.02, segs=4)
    for x in np.arange(X0 + 0.1, X1, 0.92):
        beam(w, (x, Y1 - 0.02, 15.10), (x, Y1 - 0.02, ZB + 0.1), 0.13, 0.15, segs=1)
    deck(w, X0 - 0.1, X1 + 0.1, 15.18, ZB, Y1 + 0.10, 'x', 0.36, 0.05, fine=False)
    beam(w, (X0 - 0.3, Y1 - 0.02, 15.16), (X1 + 0.3, Y1 - 0.02, 15.16), 0.08, 0.26, ch=0.012, segs=4)
    railing(w, [(X0 + 0.4, Y1 + 0.1, 15.30), (X1 - 0.4, Y1 + 0.1, 15.30)], 0.95, (X1 - X0 - 0.8) / 14)
    # roof: beams, reed mat, clay edge
    beam(w, (X0 - 0.6, Y2, 15.34), (X1 + 0.6, Y2, 15.34), 0.18, 0.22, ch=0.02, segs=4)
    for x in np.arange(X0 + 0.2, X1 + 0.1, 1.05):
        beam(w, (x, Y2 + 0.17, 14.70), (x, Y2 + 0.22, ZB + 0.2), 0.13, 0.14, segs=1)
    m = Build('reeds', M['craft'], 157, lms=0.5)
    k = 26
    for z0, z1, y0 in ((14.85, 16.1, Y2 + 0.27), (16.1, 17.4, Y2 + 0.30), (17.4, 18.95, Y2 + 0.33)):
        X = np.linspace(X0 - 0.5, X1 + 0.5, k)
        P = np.stack([np.stack([X, np.full(k, y0) + 0.02 * np.sin(X * 3), np.full(k, z)], 1) for z in (z0, z1)])
        U = np.stack([np.stack([X / 1.6, np.full(k, v)], 1) for v in (0.005, 0.245)])
        m.sheet(P, U, (0.8, 0.76, 0.7, 0), flip=False)
    x = X0 - 0.6
    while x < X1 + 0.5:
        q = r.uniform(1.4, 2.4)
        q = min(q, X1 + 0.6 - x)
        pl.block((x, Y2 + 0.30, 14.82 + r.uniform(0, 0.05)), (x + q, Y2 + 0.58 + r.normal(0, 0.03), ZB + 0.4), 0.09, 0.025, 2.4, skip='s', cover=0.6)
        x += q - 0.02
    # hanging lengths in the porch and the gallery
    for i, (x0, wd, l, c) in enumerate(((cols[0] + 0.35, 0.95, 2.35, 0), (cols[0] + 1.45, 0.95, 2.45, 1), (cols[2] + 0.4, 0.95, 2.4, 4), (cols[2] + 1.5, 0.95, 2.2, 5), (cols[4] + 0.35, 0.95, 2.35, 3), (cols[4] + 1.45, 0.95, 2.45, 0), (cols[6] + 0.4, 0.95, 2.4, 6), (cols[6] + 1.5, 0.95, 2.3, 7))):
        O.append(length('sh%d' % i, (x0, Y1 - 0.30, ZF + 0.36), (x0 + wd, Y1 - 0.30, ZF + 0.36), l, c, folds=1.8, amp=0.06, seed=110 + i, tris=70, lms=0.5))
    for i, (x0, c) in enumerate(((-9.6, 1), (-6.5, 0), (-1.0, 2), (2.3, 1), (5.4, 0), (8.6, 1))):
        O.append(length('sg%d' % i, (x0, Y2 - 0.14, 15.30), (x0 + 1.05, Y2 - 0.14, 15.30), 2.35, c, folds=1.3, amp=0.05, seed=130 + i, tris=60, lms=0.5, gather=0.96, wind=(0.2, 0, -0.5), turned=c == 2))
    for i, x in enumerate((cols[1], cols[3] + 0.0, cols[4], cols[6])):
        q = V(x, Y1 - 0.62, 16.14)
        rope(rp, [q + V(0, 0.55, 0), q], 0.014, 4)
        lotus(p, w, q - V(0, 0.42, 0), 1.15, 70 + i)
    return [q.done() for q in (pl, co, w, s, d, p, rp, m, g)] + O


# ------------------------------------------------------------------ canopies

def sail(name, A, D, w0, w1, col, seed, sag=0.9, folds=8, gather=1.16, wind=(0, 0, 0), stripes=0, nv=13, W=None):
    """Canopy hung by rings between two cables; more cloth than room, so it falls in long folds.
    A, D = functions t -> point of the cables; w0..w1 = the part of the cables it hangs on."""
    r = np.random.default_rng(seed)
    span = np.linalg.norm(A(w1) - A(w0))
    wide = span * gather                                     # cloth is sewn from widths of 1.2 m; seams and hems are double
    seams = [(q + s) / wide for q in np.arange(1.2 * r.uniform(0.4, 0.9), wide - 0.3, 1.2) for s in (-0.03, 0.03)]
    U = np.linspace(0, 1, folds * 4 + 1)
    U = np.array([q for q in U if min([abs(q - s) for s in seams]) > 0.012 or abs(q * folds - round(q * folds)) < 1e-6] + seams + [0.07 / wide, 1 - 0.07 / wide])
    U = np.unique(U.round(6))
    W_ = np.unique(np.r_[np.linspace(0, 1, nv + 1), 0.02, 0.98].round(6))
    nu, nv = len(U) - 1, len(W_) - 1
    u, v = np.meshgrid(U, W_)
    a = np.stack([A(w0 + (w1 - w0) * t) for t in U])
    d = np.stack([D(w0 + (w1 - w0) * t) for t in U])
    lam = span / folds
    amp = lam / np.pi * math.sqrt(max(gather - 1, 0.01)) * r.uniform(0.75, 1.25, folds + 1)
    am = np.interp(u, np.linspace(0, 1, folds + 1), amp)
    P = a[None] * (1 - v[..., None]) + d[None] * v[..., None]
    P[..., 1] -= sag * 4 * v * (1 - v) * (0.80 + 0.20 * np.sin(u * 5 + seed))
    P[..., 1] -= am * (1 - np.cos(u * folds * 2 * np.pi + 0.5 * np.sin(v * 3 + seed))) * (0.75 + 0.25 * np.cos(2 * np.pi * v))
    pin = np.zeros(u.shape, bool)
    k = np.array([i for i, q in enumerate(U) if abs(q * folds - round(q * folds)) < 1e-4])
    pin[0, k] = pin[-1, k] = True
    L = np.linalg.norm(d - a, axis=1).mean()
    m = 0.62                                                 # coarse weave
    uv = np.stack([u * span * gather / m, v * L / m], -1)
    o = fs.cloth(name, P, uv, pin, M['linen'], frames=40, wind=wind, stiff=8, bend=0.22, mass=0.24, seed=seed, tris=None)
    sun = V(0.66, 0.60, 0.46)

    mu, mv = (U[1:] + U[:-1]) / 2, (W_[1:] + W_[:-1]) / 2
    hem = np.isin(np.arange(nu), [i for i, q in enumerate(mu) if min(q, 1 - q) < 0.07 / wide or any(s0 < q < s1 for s0, s1 in zip(seams[::2], seams[1::2]))])
    pan = r.uniform(0.90, 1.08, len(seams) // 2 + 1)[np.searchsorted((np.array(seams[::2]) + np.array(seams[1::2])) / 2, mu)]
    pan = np.where(hem, 0.52, pan)[None] * np.where((mv < 0.02) | (mv > 0.98), 0.62, 1.0)[:, None]
    pan = np.repeat(np.maximum(pan, 0.45).ravel(), 4)        # one value per face, so that seams stay sharp

    def tint(p, n):
        th = np.abs(n @ sun)                                 # cloth that stands steeply in the light is thicker for the eye
        k = (0.40 + 0.66 * ss(0.10, 0.78, th)) * pan
        k = k * (1 + 0.10 * fbm(p, 0.45, 3, seed=seed))
        return np.clip(np.array(col)[None] * k[:, None] ** np.array([0.8, 1.25, 1.4])[None], 0, 1)
    geo.settint(o, tint)
    fs.chart_uv(o, m, m)
    e = np.stack([a, d]).reshape(-1, 3)[::3]
    geo.wind(o, lambda p, n: 0.55 * np.clip(np.linalg.norm(p[:, None] - e[None], axis=2).min(1) / (L / 2), 0, 1))
    geo.tag(o, lms=0.22, fl=2, free=1)
    return o, [P[0, i] for i in k], [P[-1, i] for i in k]


def canopies():
    O = []
    thin, dark = tuple(0.90 * q for q in SAFFRON), tuple(0.60 * q for q in CRIMSON)      # the sun behind it makes thin cloth glow
    rp = Build('cables', M['craft'], 161, lms=0.2, free=1)
    ir = Build('rings', M['iron'], 162, lms=0.1, free=1)
    w = Build('roof_racks', M['timber'], 163, lms=0.3)

    def cable(a, c, sag):
        a, c = np.asarray(a, float), np.asarray(c, float)
        rope(rp, catenary(a, c, sag, 18), 0.034, 5)
        return lambda t: a + (c - a) * t - V(0, sag * 4 * t * (1 - t), 0)
    C1 = cable((-15.8, 11.6, 7.8), (15.4, 8.2, 6.2), 0.8)
    C2 = cable((-16.0, 12.2, 0.2), (15.4, 8.9, -0.8), 0.9)
    C3 = cable((-16.0, 12.4, -7.4), (15.4, 9.1, -7.6), 0.9)
    x = lambda q: (q + 15.8) / 31.2
    for n, (A, D, x0, x1, col, sg, f) in enumerate(((C1, C2, 2.4, 7.3, thin, 1.25, 8), (C1, C2, 9.0, 13.6, dark, 1.35, 7), (C2, C3, 6.0, 8.8, thin, 1.1, 5), (C2, C3, 10.6, 13.6, dark, 1.2, 5),
                                                    (C1, C2, -11.6, -8.6, thin, 1.1, 5))):
        o, a, c = sail('sail%d' % n, A, D, x(x0), x(x1), col, 7 + n, sg, f)
        O.append(o)
        for q in a + c:                                      # rings
            for j in range(4):
                a0, a1 = j * np.pi / 2, (j + 1) * np.pi / 2
                p0, p1 = (q + V(0, 0.02 + 0.055 * math.cos(t), 0.055 * math.sin(t)) for t in (a0, a1))
                ir.quad([p0 - V(0.012, 0, 0), p0 + V(0.012, 0, 0), p1 + V(0.012, 0, 0), p1 - V(0.012, 0, 0)])
    # drying racks on the roof of the dye house: seen from the north they stand against the sun
    y0, y1 = 7.0, 10.2
    xs = np.array([-9.8, -6.2, -2.6, 2.4, 6.0, 9.6])
    for i, q in enumerate(xs):
        beam(w, (q, y0 - 0.3, 16.5), (q, y1 + 0.2, 16.5), 0.13, 0.13, segs=1)
        beam(w, (q, y0 + 0.1, 17.8), (q, y1 - 0.8, 16.55), 0.09, 0.09, segs=1)
    for a, c in ((0, 2), (3, 5)):
        beam(w, (xs[a] - 0.4, y1, 16.5), (xs[c] + 0.4, y1, 16.5), 0.10, 0.10, segs=3)
    k = 0
    for i in (0, 1, 3, 4):
        for j in range(3):
            q = xs[i] + 0.22 + j * 1.10
            c = (0, 1, 0, 3, 0, 1, 1, 2, 0, 0, 1, 3)[k]
            O.append(length('rr%d' % k, (q, y1 - 0.04, 16.5), (q + 0.98, y1 - 0.04, 16.5), 2.9 - 0.25 * (k % 3), c, folds=1.6, amp=0.06, nu=6, nv=9, tris=56, seed=210 + k, wind=(0.1, 0, -0.5), gather=0.95, turned=c == 2))
            k += 1
    # long drapes over the western cliff
    for i, (z, wd, l, c, y) in enumerate(((-9.6, 2.6, 5.4, dark, 13.4), (13.2, 2.2, 4.6, dark, 11.4))):
        u, v = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 12))
        P = np.stack([-15.3 + 0.55 * v + 0.10 * np.sin(u * 19 + v), y - v * l, z + (u - 0.5) * wd], -1)
        pin = np.zeros(u.shape, bool)
        pin[0] = True
        o = fs.cloth('drape%d' % i, P, np.stack([u * wd / 0.5, v * l / 0.5], -1), pin, M['linen'], frames=24, wind=(0.4, 0, 0.1), stiff=8, bend=0.5, seed=i, tris=150)
        geo.settint(o, c)
        geo.wind(o, lambda p, n, y=y, l=l: 0.5 * np.clip((y - p[:, 1]) / l, 0, 1))
        fs.chart_uv(o, 0.5, 0.5)
        geo.tag(o, lms=0.22, fl=2, free=1)
        O.append(o)
    # string of flags from the hoist to the north-east, and a long crimson swag
    a, c = V(-11.6, 8.9, -5.6), V(2.0, 7.0, -17.2)
    p = catenary(a, c, 1.3, 40)
    rope(rp, p, 0.026, 5)
    L = np.linspace(0, 1, 40)
    for i in range(9):
        t0 = 0.05 + i * 0.105
        q0, q1 = (np.array([np.interp(t, L, p[:, k]) for k in range(3)]) for t in (t0, t0 + 0.068))
        O.append(length('flag%d' % i, q0, q1, 1.25, (0, 1, 0, 0, 1, 1, 0, 2, 1)[i], folds=0.8, amp=0.05, nu=5, nv=6, tris=30, seed=150 + i, gather=0.98, wind=(0.3, 0, 0.6), lms=0.4))
    a, c = V(2.0, 7.0, -17.2), V(15.0, 8.2, -15.0)
    p = catenary(a, c, 1.0, 24)
    rope(rp, p, 0.026, 5)
    nu, nv = 28, 5
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
    base = np.stack([np.interp(u, np.linspace(0, 1, 24), p[:, k]) for k in range(3)], -1)
    P = base + V(0, -1, 0) * (v * 1.15)[..., None] + V(-0.1, 0, 1) * (0.12 * np.sin(u * 40) * v)[..., None]
    pin = np.zeros(u.shape, bool)
    pin[0, ::4] = True
    o = fs.cloth('swag', P, np.stack([u * 13 / 0.42, v * 1.15 / 0.42], -1), pin, M['linen'], frames=34, wind=(0.3, 0, 0.6), stiff=6, bend=0.4, seed=5, tris=260)
    geo.settint(o, dark)
    geo.wind(o, 0.4)
    fs.chart_uv(o, 0.42, 0.42)
    geo.tag(o, lms=0.22, fl=2, free=1)
    O.append(o)
    # a paper lantern in each niche of the east wall
    lp = Build('lotus_e', M['paper'], 164, lms=0.5, free=1)
    for i, c in enumerate((-10.4, -0.4, 9.6)):
        rope(rp, [V(15.05, 3.12, c), V(15.05, 2.62, c)], 0.012, 4)
        lotus(lp, w, V(15.05, 2.22, c), 1.0, 80 + i)
    O.append(lp.done())
    # lengths hung to dry behind them
    for i, (c, cs) in enumerate(((-10.4, (0, 1, 0)), (-0.4, (1, 0, 2)), (9.6, (0, 1)))):
        rough(w, (15.85, 2.62, c - 1.72), (15.85, 2.62, c + 1.72), 0.07, 0.07)
        for j, q in enumerate(cs):
            z = c + (j - (len(cs) - 1) / 2) * 1.02 - 0.44
            O.append(length('en%d%d' % (i, j), (15.85, 2.60, z), (15.85, 2.60, z + 0.90), 1.95, q, folds=1.4, amp=0.05, nu=6, nv=8, tris=48, seed=230 + i * 4 + j, wind=(0.2, 0, 0.05), gather=0.95, lms=0.5))
    # lengths over the rail of the west gallery
    for i, (z, c) in enumerate(((1.6, 0), (3.6, 5), (5.4, 1), (7.4, 4), (9.4, 0))):
        O.append(length('wg%d' % i, (-13.60, 6.95, z), (-13.60, 6.95, z + 1.0), 2.5, c, folds=1.4, amp=0.05, seed=170 + i, tris=60, lms=0.5, wind=(0.5, 0, 0.1)))
    return [rp.done(), ir.done(), w.done()] + O


ARMS = ((-14.45, 0, 0), (-5.9, 1, 1), (4.25, 0, 1), (13.75, 3, 0))         # z, print, lamp


def spread(name, c, yaw, w, l, which, seed):
    """A length spread out on the ground to dry"""
    r = np.random.default_rng(seed + 900)
    u, v = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 13))
    q = np.stack([(u - 0.5) * w * (1 - 0.05 * np.sin(v * 5 + seed)) + 0.03 * np.sin(v * 7 + seed), np.zeros(u.shape), (v - 0.5) * l + 0.02 * np.sin(u * 6 + seed)], -1)
    q[..., 1] = 0.020 + 0.016 * np.abs(fbm(q.reshape(-1, 3), 2.2, 2, seed=seed)).reshape(u.shape) + 0.014 * np.maximum(np.sin(v * 21 + u * 4 + seed), 0) ** 3
    a, b = math.cos(yaw), math.sin(yaw)
    P = np.stack([c[0] + q[..., 0] * a + q[..., 2] * b, c[1] + q[..., 1], c[2] - q[..., 0] * b + q[..., 2] * a], -1)
    k = cell(which)
    i = np.arange(u.size).reshape(u.shape)
    Q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    U = np.stack([k[0] + (k[1] - k[0]) * u, k[3] + (k[2] - k[3]) * v], -1)
    o = fs.mesh_arrays(name, P.reshape(-1, 3), Q, M['print'], U.reshape(-1, 2)[Q].reshape(-1, 2))
    t = r.uniform(0.86, 1.0)
    geo.settint(o, (t, t, t, 0))
    geo.shade(o, 180)
    fs.chart_uv(o, w / (k[1] - k[0]), l / (k[3] - k[2]))
    geo.tag(o, lm='auto', lms=0.6, fl=2, free=1)
    return o


def east():
    """Life on the shady side: timber arms with banners and paper lamps, lengths laid over the coping and on the platforms, ladder and poles"""
    w = Build('arms', M['timber'], 201, lms=0.34)
    rp = Build('ropes_e', M['craft'], 202, lms=0.3, free=1)
    lp = Build('lotus_w', M['paper'], 203, lms=0.5, free=1)
    b = Build('pebbles', M['stone'], 204, lms=0.4, free=1)
    O = []
    for i, (z, c, lamp) in enumerate(ARMS):
        beam(w, (14.17, 2.70, z), (14.24, 4.46, z), 0.18, 0.18, segs=1)
        beam(w, (14.32, 3.95, z), (12.42 if lamp else 12.75, 4.04, z), 0.13, 0.15, segs=2)
        beam(w, (14.18, 2.98, z), (13.22, 3.94, z), 0.10, 0.11, segs=1)
        loops(rp, V(13.90, 3.96, z), V(13.72, 3.97, z), 0.085, 0.017, 4, 0)
        O.append(length('wa%d' % i, (13.88, 3.90, z - 0.10), (12.96, 3.93, z - 0.10), 2.05, c, folds=1.3, amp=0.05, nu=6, nv=9, seed=300 + i, tris=60, lms=0.5, gather=0.96, wind=(0.1, 0, -0.45)))
        if lamp:
            rope(rp, [V(12.62, 4.0, z), V(12.62, 3.50, z)], 0.013, 4)
            lotus(lp, w, V(12.62, 3.08, z), 1.2, 90 + i)
    for i, (z, c, l) in enumerate(((-12.6, 1, 1.75), (-8.15, 0, 2.1), (-4.35, 5, 1.5), (-3.30, 1, 1.95), (1.95, 2, 2.0), (7.40, 4, 1.65), (11.9, 0, 1.9))):
        def E(u, z=z):
            return V(14.0, 0, z + (u - 0.5) * 0.95), V(-1.0, 0, 0)
        O.append(drape('coping%d' % i, E, [(-0.62, 4.67), (-0.06, 4.675), (0.004, 4.66), (0.026, 4.60), (0.030, 4.66 - l)], c, 0.95, seed=30 + i, amp=0.05, lms=0.5))
    for i, (x, z, a, c) in enumerate(((10.2, -10.95, 0.06, 1), (11.45, -10.8, -0.05, 0), (12.6, -8.75, 0.10, 5), (9.4, 9.75, -0.08, 0), (10.6, 9.6, 0.04, 4), (12.35, 8.1, -0.12, 1))):
        O.append(spread('spread%d' % i, (x, 1.11, z), a, 0.95, 2.05, c, i))
        for sx, sz in ((-0.42, -0.93), (0.41, -0.95), (0.42, 0.94), (-0.40, 0.92)):
            if b.rng.random() < 0.62:
                q, h = V(x + sx + sz * math.sin(a), 1.13, z + sz), b.rng.uniform(0.035, 0.055)
                b.block(q - V(h, 0.01, h * 0.8), q + V(h, h * 1.2, h * 0.8), h * 0.4, 0.008, 1.0, yaw=float(b.rng.uniform(0, 90)), skip='b')
    # ladder and spare poles against the mud walls in the southern corners
    a, c, s = V(12.75, 0.17, 16.74), V(12.82, 3.72, 17.38), V(0.23, 0, 0)
    for k in (-1, 1):
        beam(w, a + s * k, c + s * k * 0.86, 0.075, 0.06, segs=2)
    for i in range(11):
        t = (i + 0.7) / 11.4
        beam(w, a + (c - a) * t - s * 1.12, a + (c - a) * t + s * 1.12, 0.045, 0.045, segs=1)
    for x, q, h in ((13.55, 0.12, 3.9), (13.74, 0.02, 3.5), (13.98, -0.10, 4.1), (-13.7, 0.16, 3.8), (-13.42, 0.05, 4.2), (-13.9, 0.22, 3.4)):
        beam(w, (x, 0.17, 16.92), (x + q, h, 17.44), 0.075, 0.075, segs=2)
    return [w.done(), rp.done(), lp.done(), b.done()] + O


# ------------------------------------------------------------------ loose things outside the fighting ground

def open_sack(b, s, c, r_, h, col, seed):
    """Cloth sack with a rolled rim, full of pigment"""
    r = np.random.default_rng(seed)
    n = 9
    a = np.arange(n + 1) / n * 2 * np.pi
    f = r.uniform(0, 6.28, 3)
    P = []
    for q, y in ((0.84, 0.0), (1.0, 0.20), (0.97, 0.60), (0.86, 0.86), (1.03, 0.94), (0.96, 1.0), (0.80, 0.97)):
        w = r_ * q * (1 + 0.05 * np.sin(2 * a + f[0]) + 0.035 * np.sin(5 * a + f[1] + y * 4))
        P.append(np.stack([c[0] + w * np.cos(a), np.full(n + 1, c[1] + h * y) + 0.012 * np.sin(3 * a + f[2]) * (y > 0.7), c[2] + w * np.sin(a)], 1))
    U = np.stack([np.broadcast_to(a * r_ / 0.36, (7, n + 1)), np.broadcast_to(np.linspace(0, h * 1.3 / 0.36, 7)[:, None], (7, n + 1))], -1)
    up = np.array([0.55, 0.74, 0.95, 1.0, 1.0, 0.95, 0.8])[:, None, None]      # dusty at the foot, stained by the pigment at the rim
    q = np.clip(np.array([0, 0, 0.05, 0.25, 0.45, 0.6, 0.8])[:, None] * (0.7 + 0.6 * np.sin(2 * a + f[1])[None]), 0, 1)[..., None]
    T = np.array([0.47, 0.355, 0.225]) * up * (1 + 0.08 * np.sin(3 * a + f[0]))[None, :, None] * (1 - q) + np.array(col[:3]) * 0.55 * q
    b.sheet(np.array(P), U, np.concatenate([np.clip(T, 0, 1), np.zeros(T.shape[:2] + (1,))], -1), flip=True)
    heap(s, (c[0], c[1] + h * 0.93, c[2]), r_ * 0.84, r_ * 0.42, col, seed)


def rolls(b, c, yaw, rows, l, seed):
    """Pile of cloth bolts"""
    r = np.random.default_rng(seed)
    cols = [SAFFRON, CRIMSON, CREAM, (0.05, 0.065, 0.22), SAFFRON, CRIMSON]
    k = 0
    d = V(math.cos(yaw), 0, math.sin(yaw))
    e = V(-math.sin(yaw), 0, math.cos(yaw))
    for j, n in enumerate(rows):
        for i in range(n):
            q = 0.105
            p = np.asarray(c, float) + e * ((i - (n - 1) / 2) * q * 2.02) + V(0, q + j * q * 1.72, 0) + d * r.normal(0, 0.05)
            t = tuple(np.clip(np.array(cols[r.integers(6)]) * r.uniform(0.8, 1.05), 0, 1))
            b.tube([p - d * l / 2, p + d * l / 2], q, 9, m=0.5, tint=t, var=0.05)
            k += 1


def props():
    """Sacks of pigment, bolts of cloth: in the niches, on the porch, along the rock"""
    b, s = Build('sacks', M['linen'], 191, lms=0.45, free=1), Build('pigment', M['sand'], 192, lms=0.4, free=1)
    pig = [DYE[2], (0.55, 0.035, 0.022), (0.72, 0.42, 0.06), DYE[0], (0.60, 0.16, 0.02), DYE[2]]
    for i, (x, y, z, r_, h) in enumerate(((14.62, 0, -10.75, 0.27, 0.52), (14.75, 0, -10.1, 0.25, 0.46), (15.35, 0, -10.55, 0.29, 0.55), (14.66, 0, -0.35, 0.26, 0.50), (14.9, 0, -0.95, 0.28, 0.44), (15.4, 0, -0.35, 0.28, 0.55), (14.7, 0, 9.85, 0.27, 0.5),
                                          (-6.9, 0.165, 17.75, 0.28, 0.52), (-6.3, 0.165, 17.95, 0.26, 0.46), (-5.7, 0.165, 17.7, 0.27, 0.5), (4.9, 0.165, 17.8, 0.28, 0.5), (5.5, 0.165, 18.0, 0.26, 0.46), (-14.5, 0, 4.9, 0.26, 0.5), (-14.62, 0, 5.5, 0.24, 0.44))):
        open_sack(b, s, (x, y, z), r_, h, pig[i % 6], 400 + i)
    rolls(b, (15.7, 0, 9.2), 1.57, (4, 3, 2), 1.3, 3)
    rolls(b, (8.3, 0.165, 18.25), 0.0, (4, 3, 2), 1.25, 4)
    rolls(b, (-12.4, 0.165, 17.0), 0.0, (4, 3), 1.3, 5)
    return [b.done(), s.done()]


# ------------------------------------------------------------------ plants, stains, ground

def plants():
    """Dry sage and grass where nobody walks: along walls, steps, vats and rims; creepers on the masonry"""
    from ff import cards
    from saffron_tiles import CELLS as cells
    r = np.random.default_rng(9)
    it = []

    def shrub(x, z, y=0.0, s=1.0, kinds=(0, 1, 2, 7), n=None):
        n = n or int(r.integers(5, 8))
        for i in range(n):
            a = r.uniform(0, 2 * np.pi)
            q = r.uniform(0, 0.13) * s
            h = s * r.uniform(0.42, 0.66)
            k = cells[kinds[r.integers(len(kinds))]]
            d = V(math.cos(a) * 0.45, 1.0, math.sin(a) * 0.45) * [r.uniform(0.3, 1), 1, r.uniform(0.3, 1)]
            t = r.uniform(0.75, 1.15)
            it.append(dict(cell=k, w=h * 0.62, h=h, pos=(x + q * math.cos(a), y - 0.02, z + q * math.sin(a)), dir=d, face=(math.cos(a + r.normal(0, 0.8)), 0.1, math.sin(a + r.normal(0, 0.8))), bend=0.12, nx=1, ny=2, w0=0.0,
                           tint=(t, t * r.uniform(0.94, 1.02), t * r.uniform(0.85, 1.0))))
    spots = [(-4.55, 7.65, 1.0), (-2.2, 7.2, 0.8), (-6.95, 6.9, 0.9), (5.35, 5.0, 1.0), (3.1, 3.55, 0.7), (6.55, -5.1, 0.9), (4.3, -6.6, 0.7), (2.7, -10.6, 0.9), (4.85, -10.4, 0.8), (-4.75, -10.7, 0.9), (-2.7, -9.2, 0.7),
             (-9.45, 11.3, 1.0), (-11.6, 11.2, 0.9), (-13.6, 8.9, 1.1), (-13.7, 12.4, 1.2), (-13.6, 14.9, 1.3), (-12.4, 15.6, 1.0), (-13.7, 6.3, 1.0), (-13.5, 1.4, 1.1), (-13.6, -1.7, 1.0), (-12.3, 2.7, 0.8),
             (-13.6, -7.6, 1.1), (-13.7, -10.4, 1.2), (-13.4, -13.2, 1.2), (-12.6, -15.6, 1.1), (-8.0, -15.7, 0.9), (-4.2, -15.75, 0.8), (3.6, -15.7, 0.9), (7.3, -15.6, 1.0), (13.6, -15.6, 1.1),
             (7.62, -13.4, 0.8), (7.65, -8.0, 0.7), (13.66, -3.6, 1.0), (13.6, -1.2, 0.9), (13.62, 2.6, 1.1), (7.6, 8.9, 0.8), (7.62, 12.7, 0.9), (13.7, 14.9, 1.1), (6.6, 15.6, 0.9), (-6.9, 15.6, 0.9), (-5.0, -2.6, 0.7), (-4.9, -6.7, 0.7)]
    for x, z, s in ((-4.75, 7.75, 1.32), (-2.0, 7.35, 1.05), (-7.15, 6.7, 1.15), (5.55, 4.75, 1.15), (3.0, 3.1, 0.85), (4.35, 5.75, 1.0), (6.75, -5.4, 1.05), (3.9, -10.95, 1.1), (-4.95, -10.6, 1.15), (-2.45, -10.6, 0.95), (-9.3, 9.95, 1.1), (-13.2, 9.1, 1.4), (-13.3, -8.2, 1.4)):
        for q in range(4):                                   # several plants grown into one another
            shrub(x + r.normal(0, 0.17), z + r.normal(0, 0.17), 0.0, s * r.uniform(0.72, 1.05), (0, 1, 2, 2, 7), 4)
    for x, z, s in spots:
        shrub(x, z, 0.0, s * r.uniform(0.85, 1.15))
        if r.random() < 0.6:
            shrub(x + r.normal(0, 0.35), z + r.normal(0, 0.35), 0.0, s * 0.6, (3, 4), 3)
    for x, z in ((-12.0, -17.0), (-7.5, -20.2), (-9.4, -20.6), (11.4, -20.4), (12.5, -19.9), (-3.6, -26.8), (7.2, -29.4), (0.2, -20.3), (6.0, -27.4)):
        shrub(x, z, 0.05, 1.5)
    for x, z, y in ((14.45, -13.0, 4.62), (14.4, -7.6, 4.62), (14.5, 1.2, 4.62), (14.4, 7.4, 4.62), (14.4, 11.9, 4.62), (-14.0, -12.9, 9.7), (15.0, 15.6, 4.62)):
        shrub(x, z, y, 1.2)
    for x, y, z, n in ((14.0, 4.5, -7.2, (-1, 0, 0)), (14.0, 4.5, 2.9, (-1, 0, 0)), (14.0, 4.5, 6.3, (-1, 0, 0)), (14.0, 4.5, 13.2, (-1, 0, 0)), (14.0, 4.5, -13.8, (-1, 0, 0))):
        for i in range(4):
            h = r.uniform(1.0, 1.9)
            it.append(dict(cell=cells[6], w=h * 0.6, h=h, pos=V(x, y + 0.1, z + r.normal(0, 0.5)) - V(0.03 + 0.03 * i, h, 0), dir=(0, 1, 0), face=n, bend=0.04, nx=1, ny=2, tint=(1, 1, 1)))
    return [cards.place('shrubs', it, M['plants'], fl=0, free=1)]


def stains():
    """Thrown dye on the paving (borrows the light of the floor) and runs on the walls of the vats"""
    b = Build('stains', M['decal'], 171, lmg='floor', fl=0, ride=1, free=1)
    r = np.random.default_rng(14)
    spilt = [(0.69, 0.14, 0.0) if i == 1 else c for i, c in enumerate(DYE)]         # red dye on the ground would pass for blood: saffron orange instead

    def splash(x, z, s, col, a):
        k = r.uniform(0.8, 1.15)
        c_, s_ = math.cos(a) * s / 2, math.sin(a) * s / 2
        P = [(x + (-c_ - s_), 0.0055, z + (-s_ + c_)), (x + (c_ - s_), 0.0055, z + (s_ + c_)), (x + (c_ + s_), 0.0055, z + (s_ - c_)), (x + (-c_ + s_), 0.0055, z + (-s_ - c_))]
        b.add(P, [[0, 1, 2, 3]], [[(0.01, 0.51), (0.49, 0.51), (0.49, 0.99), (0.01, 0.99)]], np.tile([0, 1.0, 0], (4, 1)), tuple(np.clip((np.array(col) * 0.62 + np.array([0.085, 0.050, 0.036])) * k, 0, 1)) + (0,), flat=np.array(P)[:, [0, 2]], cid=0)
    for x, z, k in VATS:
        for i in range(5):
            a = r.uniform(0, 2 * np.pi)
            q = r.uniform(1.35, 2.2)
            splash(x + q * math.cos(a), z + q * math.sin(a), r.uniform(0.35, 1.25) * (1.2 if i < 2 else 0.7), spilt[k], r.uniform(0, 6.28))
    for x, z, k in ((-1.4, 1.9, 0), (0.1, 1.0, 0), (1.2, -0.7, 1), (0.2, -1.6, 2), (-9.2, 3.2, 1), (-9.3, 4.4, 2), (1.6, 6.8, 2), (-0.8, -8.6, 1), (-7.5, 8.6, 0)):
        splash(x, z, r.uniform(0.5, 1.0), spilt[k], r.uniform(0, 6.28))
    return [b.done()]


def ground():
    """Sand round the court: rises towards the cliffs, open where the canal runs"""
    from scipy.ndimage import maximum_filter
    O = []
    for name, x0, x1, z0, z1, nx, nz, lms in (('ground_n', -22, 24, -46, -19.3, 26, 18, 0.13), ('ground_w', -22, -13.9, -16.6, 24, 6, 24, 0.22), ('ground_s', -14.2, 24, 18.5, 28, 14, 5, 0.12)):
        x, z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1))
        q = np.stack([x.ravel(), np.zeros(x.size), z.ravel()], 1)
        y = 0.02 + 0.10 * fbm(q, 0.25, 3, seed=51)
        if name == 'ground_n':
            c = np.stack([np.clip(np.abs(q[:, 0] - 1.2) - 8.5, 0, 9), q[:, 2] * 0], 1)[:, 0]
            y = y + 0.10 * c + 0.02 * np.clip(-q[:, 2] - 32, 0, 20)
            y = np.where(q[:, 2] > -19.8, -0.05, y)
            high = maximum_filter(y.reshape(x.shape), 3).ravel()                                             # where flags hide it all round it stays out of the joints
            y = np.where((q[:, 0] > -7.2) & (q[:, 0] < 9.7) & (q[:, 2] > -29.5) & (q[:, 2] < -21.2) & (high < 0.055), np.minimum(y, 0.0), y)
        if name == 'ground_w':
            y = y + 0.10 * np.clip(-14.6 - q[:, 0], 0, 5) - 0.05
            y = np.where(q[:, 0] > -13.95, np.maximum(y, -0.012), y)                                         # meets the outermost flags just below their edge
        b = Build(name, M['sand'], 181, lms=lms, fl=0)
        P = np.stack([x, y.reshape(x.shape), z], -1)
        b.sheet(P, np.stack([x / 2.0, -z / 2.0], -1), (0.92, 0.88, 0.84, 0), flip=True)
        O.append(b.done())
        if name in WARES:
            u, v = (np.append(0, np.cumsum(np.linalg.norm(np.diff(P, axis=1 - i), axis=2).mean(i))) for i in (0, 1))         # as in sheet()
            O += wares(name, lambda a, c: np.stack([np.interp(a, x[0], u), np.interp(c, z[:, 0], v)], 1), 1, 2)
    return O
