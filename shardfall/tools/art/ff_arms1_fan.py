"""GaleFan: war fan with lacquered bamboo ribs, two painted paper leaves, plum-branch guards and a silk tassel.

Both leaves show a plum branch in ink with small red blossoms on ivory paper, the back (seen by the opponent, -z) over two sweeping red strokes as in the kit's painting of the orchard.
The kit's other design, a red sun, is left out on purpose: with the folds radiating from the pivot it reads as a war flag in China. No disc and no red rays on any fan.
Every pleat is a node that is modelled upright and turned to its place; closing turns all pleats together and flattens their folds."""
import math
import numpy as np
from ff_arms1 import *
import ff_arms1 as F
import ff_arms1_orn as O
from ff_arms1_paint import sm, gold_paint, fringe, blur, c3, tile
from ff import img

PI = math.pi
PV = V(0, -0.053, 0)             # pivot of the fan (the hand holds just above it)
R0, R1, RR, RT = 0.122, 0.3165, 0.3138, -0.044     # leaf from .. to, inner edge of its gold rim, end of the rib tails
A = 4.70                         # half width of a pleat, degrees
N = 16
DZ = 0.00145                     # distance between neighbouring ribs on the pin
TH = [65.8 + A / 2] + [65.8 - A - 2 * A * i for i in range(14)] + [-65.8 - A / 2]       # rest angles, counter-clockwise from upright (holder's view)
H = math.tan(math.radians(2.3))  # rise of a fold per metre of radius


def rz(deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def build():
    P = {}
    rng = np.random.default_rng(4)
    for n, w, h, p in (('gold_sw', 0.08, 0.016, 'gold'), ('gsw', 0.05, 0.018, 'guard')):
        P[n] = swatch(n, w, h, p, d=0.9)
    P['rb'] = swatch('rb', 0.0200, 0.0500, 'rb', d=1.5, wrap=True)
    P['fr'] = swatch('fr', 0.028, 0.120, 'fringe', d=1.0)
    m = Model('GaleFan')
    m.node('GaleFan')
    m.node('Pivot', 'GaleFan', (0, 0, 0))
    lev = lambda k: (k - (N - 1) / 2) * DZ                         # depth of rib k; Pleat01 lies foremost (-z)
    cf, cb = chart(1.0), chart(1.0)                                # one chart per side of the leaf, coordinates = open fan
    P['front'], P['back'] = cf, cb
    m.sheets = cf, cb
    gap = lambda r: 0.0038 - 0.0030 * min(1, max(0, (r - R0) / 0.075))
    jr = rng.normal(0, 0.0007, 2 * N + 2)                         # the folds are not quite even
    jh = 1 + rng.normal(0, 0.07, N)
    m.jh = jh

    def leaf(k, pts, angles, z_of):
        """two layers of paper between neighbouring fold lines; angles in degrees from the middle of the pleat (counter-clockwise)"""
        th, std = [], []
        rad = [R0, 0.170, 0.245, RR, R1]
        Q = rz(TH[k])

        def pt(r, j, side):
            a = math.radians(angles[j])
            rr = r + (jr[pts[j]] if r > 0.3 else 0)
            return V(-rr * math.sin(a), rr * math.cos(a), z_of(r, j) + side * gap(r) / 2)

        def uv(p, side):
            w = Q @ p
            return (w[0] if side > 0 else -w[0], w[1])
        for j in range(len(angles) - 1):
            for side in (1, -1):
                for i in range(len(rad) - 1):
                    q = [pt(rad[i], j + 1, side), pt(rad[i], j, side), pt(rad[i + 1], j, side), pt(rad[i + 1], j + 1, side)]        # j + 1 is further right
                    u = [uv(x, side) for x in q]
                    if side < 0:
                        q, u = q[::-1], u[::-1]
                    rim = i == len(rad) - 2
                    s = tris([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], [[u[0], u[1], u[2]], [u[0], u[2], u[3]]], cf if side > 0 else cb, 'edge' if rim else ('front' if side > 0 else 'back'), newsg(), 1.0 if rim else 0.0, 0, 0, 0.0006)
                    if s.fn()[0, 2] * side < 0:
                        s.flip()
                    (std if rim else th).append(s)
            q = [pt(R1, j + 1, -1), pt(R1, j, -1), pt(R1, j, 1), pt(R1, j + 1, 1)]                                # thin gold edge that closes the rim
            u0 = 0.0027 * j + 0.002 * (k % 5)
            e = tris([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], [[(u0, 0.004), (u0 + 0.026, 0.004), (u0 + 0.026, 0.005)], [(u0, 0.004), (u0 + 0.026, 0.005), (u0, 0.005)]], F.SW['gold_sw'][0], 'gold', newsg(), 1.0, er=0)
            e.inst[:] = 1
            if (e.fn()[0] * (q[0] + q[1])).sum() < 0:
                e.flip()
            std.append(e)
        for s in th + std:                                       # model space
            s.p = s.p + PV
        return th, std

    # ---------------------------------------------------------------- rib: lacquered bamboo with two nodes
    def rib_():
        ys = [RT, RT + 0.004, -0.012, 0.0, 0.030, 0.0455, 0.0475, 0.0495, 0.0900, 0.0925, 0.0945, 0.1230]
        ws = [0.0072, 0.0112, 0.0100, 0.0094, 0.0084, 0.0086, 0.0096, 0.0086, 0.0094, 0.0104, 0.0094, 0.0100]
        ts = [0.0010, 0.0014, 0.0014, 0.0013, 0.0013, 0.0014, 0.0018, 0.0014, 0.0014, 0.0018, 0.0014, 0.0013]
        rg = [[(-w / 2, y, 0), (-w / 2 + 0.0012, y, t / 2), (w / 2 - 0.0012, y, t / 2), (w / 2, y, 0), (w / 2 - 0.0012, y, -t / 2), (-w / 2 + 0.0012, y, -t / 2)] for y, w, t in zip(ys, ws, ts)]
        s = outward(loft(rg, 'rib', hard=(0, 1, 2, 3, 4, 5), cuts=(0,), d=1.15, mk=1.0, er=0.0005, caps=(True, False), sm_len=60))
        s.warp(lambda p: np.stack([p[:, 0], p[:, 1], p[:, 2] - H * np.maximum(p[:, 1], 0)], 1) + PV)
        return s
    rib = rib_()

    # ---------------------------------------------------------------- guard: heavy outer stick, gold plum at its end
    def guard():
        prof = [(RT - 0.004, 0.0050), (RT - 0.0025, 0.0066), (RT + 0.010, 0.0070), (0.0, 0.0074), (0.060, 0.0070), (0.1170, 0.0076), (0.1185, 0.0092), (0.1255, 0.0094), (0.1270, 0.0084), (0.200, 0.0104), (R1 - 0.004, 0.0136), (R1 + 0.0020, 0.0126)]
        out = [(w, y) for y, w in prof] + [(-w, y) for y, w in prof[::-1]]
        ga = np.array([(0.0088, 0.2060), (0.0118, R1 - 0.0052), (-0.0118, R1 - 0.0052), (-0.0084, 0.1920), (-0.0045, 0.1985), (-0.0020, 0.1935), (0.0030, 0.2030), (0.0060, 0.1990)])
        g = plate(np.array(out), 0.0044, 'guard', rim=0.0012, side='gold_sw', back=True, inlay=[ga], inlay_paint='gleaf', d=1.15, db=0.45, mk=1.0, er=0.0008, seed=3)
        P['guard'] = g.ch[len(out) * 2 + 1]
        # collar where the stick widens
        c = outward(loft([[(sx * w, y, z) for sx, z in ((-1, -0.0029), (1, -0.0029), (1, 0.0029), (-1, 0.0029))] for y, w in ((0.1186, 0.0096), (0.1200, 0.0104), (0.1240, 0.0104), (0.1254, 0.0098))], 'gold', hard=range(4), me=1.0, sw='gold_sw', caps=(True, True), seed=9))
        return join(g, c)
    gd = guard()                                                   # outer face at +z

    # ---------------------------------------------------------------- pleats
    for k in range(N):
        z0 = lev(k)
        if k in (0, N - 1):
            s = 1 if k == 0 else -1
            ang = [A / 2, -A / 2]
            # the last strip of paper is glued to the inside of the guard
            th, st = leaf(k, [2 * k, 2 * k + 1] if k else [0, 1], ang, lambda r, j, s=s: 0.0)
            g = gd.copy(k > 0) if k == 0 else gd.copy()
            if k == 0:
                g.rot((0, 1, 0), 180)
                g.move(0, 0, -0.0040)
            else:
                g.move(0, 0, 0.0040)
            g.p = g.p + PV
            std = st + [g]
        else:
            th, st = leaf(k, [2 * k - 1, 2 * k, 2 * k + 1], [A, 0, -A], lambda r, j, k=k: (-H * jh[k] * r if j == 1 else (0.0)) + (1 - j) * -DZ / 2)
            std = st + [rib.copy(k > 1)]
        std, th = join(std), join(th)
        for s in (std, th):
            s.p[..., 2] += z0
        m.node('Pleat%02d' % (k + 1), 'Pivot', PV + V(0, 0, z0), std=std, thin=th, rest=qrot((0, 0, 1), TH[k]))

    # ---------------------------------------------------------------- pin with a blossom on both ends (belongs to the pivot)
    zf = -lev(0) + 0.0066
    pet = O.petals((0, 0), 0.0178, PI / 2, False, 5, 0.76, seed=9)
    n = len(pet)
    rgs = [np.c_[pet, np.zeros(n)], np.c_[pet * 0.97, np.full(n, 0.0016)], np.c_[pet * 0.62, np.full(n, 0.0044)], np.c_[pet * 0.26, np.full(n, 0.0032)]]
    fl = outward(loft(rgs, 'gold', caps=(True, True), me=1.0, d=1.5, er=0.0006, sm_len=60, hard=(3, 7, 11, 15, 19)))
    fl.inst[np.abs(fl.p[..., 2]).max(1) < 1e-9] = 1                 # the back, seen past the ribs, borrows the picture of the front
    # one flat chart, seen from the front
    c = chart(1.6)
    fl.uv[:] = fl.p[..., :2]
    fl.ch[:] = c
    P['flower'] = c
    fl.set(mt='rose')
    fl = join(fl, dome(0.0046, 0.0036, 'gold', (0, 0, 0.0030), (0, 0, 1), 8, 2, sw='gold_sw', seed=2, me=1.0))
    pin = [fl.copy(False).move(0, 0, zf) + 0, fl.copy().rot((0, 1, 0), 180).move(0, 0, -zf)]
    pin.append(lathe([(0.0042, -zf), (0.0042, zf)], 'gold', (0, 0, 0), (0, 0, 1), 8, me=1.0, sw='gold_sw'))
    pin = join(pin)
    pin.p = pin.p + PV
    m.nodes[1]['std'] = pin

    # ---------------------------------------------------------------- cord, knot, bead, tassel
    o = PV + V(0, -0.0330, 0)
    t = []
    loop = spline([o + V(0.0010, -0.0560, 0.0010), o + V(-0.0060, -0.0380, 0.0110), o + V(-0.0090, -0.0180, 0.0180), o + V(-0.0030, -0.0020, 0.0165), o + V(0, 0.0010, 0.0), o + V(0.0030, -0.0020, -0.0165), o + V(0.0090, -0.0180, -0.0180),
                   o + V(0.0060, -0.0380, -0.0110), o + V(-0.0010, -0.0560, -0.0010)], 3)
    t.append(cord(loop, 0.0032, 'rb', 6))
    ph = np.linspace(0, 4 * PI, 27)[:-1]
    kc = o + V(0, -0.0620, 0)
    q = np.stack([(0.0084 + 0.0044 * np.cos(2.5 * ph)) * np.cos(ph + 0.35), (0.0084 + 0.0044 * np.cos(2.5 * ph)) * np.sin(ph + 0.35), 0.0032 * np.sin(2.5 * ph)], 1)
    t.append(cord(kc + q, 0.0034, 'rb', 6, closed=True, up=(0, 0, 1)))
    t.append(cord(kc + np.array([(0.004, -0.002, 0.003), (0, 0.001, 0.0045), (-0.004, 0.002, 0.003)]) * [1.2, 1, 1.4], 0.0032, 'rb', 5, up=(0, 0, 1)))
    t.append(cord([kc + V(0, -0.006, 0), kc + V(0.0006, -0.016, 0), kc + V(0, -0.026, 0)], 0.0033, 'rb', 6))
    b = kc + V(0, -0.0350, 0)
    t.append(ball(0.0118, 'bead', b, 12, 8, mk=1.0, d=1.0, axis=(0, 1, 0)))
    t.append(lathe([(0.0080, 0.0), (0.0106, 0.0014), (0.0110, 0.0034), (0.0103, 0.0046), (0.0103, 0.0104), (0.0110, 0.0118), (0.0106, 0.0142), (0.0090, 0.0152)], 'gold', b + V(0, -0.0098, 0), (0, -1, 0), 14, me=1.0, d=1.1, sm=40))
    y0 = b[1] - 0.0236
    c, w, h = F.SW['fr']
    t.append(lathe([(0.0092, 0.0), (0.0128, 0.018), (0.0168, 0.056), (0.0186, 0.100), (0.0, 0.103)], 'fringe', V(b[0], y0, b[2]), (0, -1, 0), 10, sw='fr', seed=5, sm=80))
    rng = np.random.default_rng(21)
    th = []
    K = 46
    for i in range(K):
        a = 2 * PI * (i + rng.uniform(-0.3, 0.3)) / K
        l = rng.uniform(0.112, 0.136)
        sp = rng.uniform(0, 0.007) if i % 3 else rng.uniform(0.004, 0.013)
        u = V(math.cos(a), 0, math.sin(a))
        bend = rng.uniform(-0.004, 0.004)
        side = V(-math.sin(a), 0, math.cos(a))
        pth = [V(b[0], y0 - l * q_, b[2]) + u * r + side * bend * q_ ** 2 for q_, r in ((0.01, 0.0098), (0.34, 0.0158), (0.72, 0.0204 + sp * 0.45), (1.0, 0.0218 + sp))]
        x0 = rng.uniform(0, w - 0.0044)
        rb = ribbon3(pth, [0.0030, 0.0040, 0.0036, 0.0012], side, (x0, x0 + 0.0042, h, h * 0.02), c, 'fringe')
        if (rb.fn() * np.array([u])).sum() < 0:
            rb.flip()
        th += [rb, rb.copy().flip()]
    th = join(th)
    th.inst[:] = 1
    t = join(join(t), th)
    m.node('Tassel', 'Pivot', o, std=t)
    m.socket('GuardCentre', 'Pivot', PV + V(0, 0.2200, -0.0200))
    m.socket('Muzzle', 'Pivot', PV + V(0, 0.2200, -0.0200))
    m.socket('GripR', 'Pivot', (0, 0, 0))
    m.socket('GripL', 'Pivot', (0, -0.0480, 0.0060))
    m.socket('Sight', 'Pivot', (0, 0.3300, 0))
    clips(m, lev)
    return m, P


def seal(models, w=0.0003):
    """Neighbouring leaves are parts of their own that meet in one line, and rounding leaves hairs of daylight between them. After the painting every leaf therefore grows by w across
    its two outer folds, in its own plane, so that neighbours cross instead of touching"""
    m = models[0]
    sheet = [MT.index(q) for q in ('front', 'back', 'edge', 'gold') if q in MT]
    for k in range(N):
        n = [q for q in m.nodes if q['name'] == 'Pleat%02d' % (k + 1)][0]
        half = A if 0 < k < N - 1 else A / 2
        for s in (n['std'], n['thin']):
            q = s.p - n['pivot']
            r = np.hypot(q[..., 0], q[..., 1])
            ang = np.degrees(np.arctan2(-q[..., 0], q[..., 1]))
            for sg in (1, -1):
                hit = (np.abs(ang - sg * half) < 0.004) & (r > R0 - 0.001) & np.isin(s.mt, sheet)[:, None]
                rise = (H * m.jh[k] * 0.24 - sg * DZ / 2) / (0.24 * math.sin(math.radians(A))) if half == A else 0.0       # the facet climbs from the middle fold to this one
                d = unit(np.array([-sg * math.cos(math.radians(half)), -math.sin(math.radians(half)), rise])) * w
                u = rz(TH[k]) @ d
                s.p[hit] += d
                f = np.isin(s.ch, [m.sheets[0]])[:, None] & hit
                g = np.isin(s.ch, [m.sheets[1]])[:, None] & hit
                s.uv[f] += u[:2]
                s.uv[g] += [-u[0], u[1]]


def clips(m, lev):
    Z, X, Y = (0, 0, 1), (1, 0, 0), (0, 1, 0)

    def pleats(times, spread):
        """spread = per time (share of the open angle, cross width of a pleat, height of its folds)"""
        out = []
        for k in range(N):
            nm = 'Pleat%02d' % (k + 1)
            out.append((nm, 'r', times, [qrot(Z, TH[k] * f + (k - 7.5) * -0.10 * (1 - f)) for f, _, _ in spread]))
            if 0 < k < N - 1:
                out.append((nm, 's', times, [(w, 1, d) for _, w, d in spread]))
        return out
    full, shut = (1, 1, 1), (0.0, 0.54, 0.12)
    m.clip('Open', 0.45, *pleats([0, 0.06, 0.14, 0.24, 0.34, 0.45], [shut, (0.05, 0.46, 1.0), (0.42, 0.52, 1.9), (0.90, 0.93, 1.25), (1.035, 1.03, 0.86), full]),
           ('Pivot', 'r', [0, 0.10, 0.26, 0.45], [qrot(Z, a) for a in (-26, -30, 6, 0)]),
           ('Tassel', 'r', [0, 0.10, 0.22, 0.34, 0.45], [qrot(Z, a) for a in (10, 34, -28, 12, 0)]))
    m.clip('Close', 0.40, *pleats([0, 0.05, 0.16, 0.27, 0.34, 0.40], [full, (1.02, 1.02, 0.9), (0.66, 0.70, 1.75), (0.16, 0.44, 1.5), (0.0, 0.52, 0.3), shut]),
           ('Pivot', 'r', [0, 0.10, 0.28, 0.40], [qrot(Z, a) for a in (0, 6, -31, -26)]),
           ('Tassel', 'r', [0, 0.12, 0.24, 0.33, 0.40], [qrot(Z, a) for a in (0, -20, 30, -4, 10)]))
    m.clip('Closed', 1.0, *pleats([0, 1.0], [shut, shut]), ('Pivot', 'r', [0, 1.0], [qrot(Z, -26)] * 2), ('Tassel', 'r', [0, 0.25, 0.5, 0.75, 1.0], [qrot(Z, 26 + a) for a in (0, 1.5, 0, -1.5, 0)]))
    m.clip('Deflect', 0.33, *pleats([0, 0.05, 0.12, 0.20, 0.33], [full, (0.985, 0.985, 1.12), (1.03, 1.03, 0.80), (0.995, 0.995, 1.05), full]),
           ('Pivot', 'r', [0, 0.042, 0.14, 0.33], [qrot(Y, a) for a in (0, -10.3, 29.8, 0)]),
           ('Pivot', 't', [0, 0.12, 0.33], [(0, 0, 0), (0, 0.040, -0.080), (0, 0, 0)]),
           ('GaleFan', 'r', [0, 0.09, 0.17, 0.33], [qrot(Z, a) for a in (0, -14.9, 11.5, 0)]),
           ('Tassel', 'r', [0, 0.08, 0.17, 0.26, 0.33], [qmul(qrot(X, a), qrot(Z, b)) for a, b in ((0, 0), (-24, 14), (32, -16), (-12, 6), (0, 0))]))
    m.clip('Slash', 0.62, *pleats([0, 0.10, 0.17, 0.25, 0.38, 0.62], [full, (0.97, 0.97, 1.15), (0.94, 0.94, 1.30), (1.03, 1.03, 0.75), (0.99, 0.99, 1.05), full]),
           ('GaleFan', 'r', [0, 0.12, 0.20, 0.28, 0.42, 0.62], [qrot(Z, 0), qmul(qrot(Y, -38), qrot(Z, -26)), qmul(qrot(Y, 10), qrot(Z, 18)), qmul(qrot(Y, 52), qrot(Z, 44)), qmul(qrot(Y, 30), qrot(Z, 22)), qrot(Z, 0)]),
           ('GaleFan', 't', [0, 0.12, 0.21, 0.30, 0.62], [(0, 0, 0), (0.070, 0.020, 0.050), (-0.010, 0.010, -0.110), (-0.110, -0.030, -0.050), (0, 0, 0)]),
           ('Tassel', 'r', [0, 0.12, 0.20, 0.29, 0.40, 0.51, 0.62], [qmul(qrot(X, a), qrot(Z, b)) for a, b in ((0, 0), (18, 30), (-10, 42), (-34, -36), (16, 24), (-6, -9), (0, 0))]))
    w = 2 * PI / 2.8
    ts = np.linspace(0, 2.8, 9)
    m.clip('Idle', 2.8, ('Tassel', 'r', ts, [qmul(qrot(X, 1.6 * math.sin(w * x + 1)), qrot(Z, 2.6 * math.sin(w * x))) for x in ts]), ('Pivot', 'r', ts, [qrot(Z, 0.7 * math.sin(w * x - 0.6)) for x in ts]))


# ------------------------------------------------------------------ painting

def pol(r, a):
    """fan coordinates: r in metres, a in degrees from the right hand side"""
    return np.array([r * math.cos(math.radians(a)), r * math.sin(math.radians(a))])


def along(X, Y, path, width):
    """for every point: place along a stroke 0..1, across it -1..1, distance in metres"""
    p = resample(path, 48)
    w = np.interp(np.linspace(0, 1, 48), np.linspace(0, 1, len(width)), width)
    best = np.full(X.shape, 9.0, np.float32)
    S, T = np.zeros_like(best), np.zeros_like(best)
    for i in range(47):
        a, b = p[i], p[i + 1]
        e = b - a
        L = np.linalg.norm(e)
        t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1]) / (L * L), 0, 1)
        dx, dy = X - a[0] - t * e[0], Y - a[1] - t * e[1]
        d = np.hypot(dx, dy)
        k = d < best
        sg = np.sign(dx * -e[1] + dy * e[0])
        ww = w[i] * (1 - t) + w[i + 1] * t
        best = np.where(k, d, best)
        S = np.where(k, (i + t) / 47, S)
        T = np.where(k, sg * d / np.maximum(ww / 2, 1e-6), T)
    return S, T, best


def brush(X, Y, path, width, seed=0, dry=(0.35, 0.95), hairs=46, gaps=0.5):
    """Broad brush stroke that runs dry: hair-fine gaps along the path, frayed sides, long torn end"""
    s, t, d = along(X, Y, path, width)
    n = img.noise((512, 512), (hairs, 3), seed + 9, 4)                 # rows = across the stroke, columns = along it
    n2 = img.noise((512, 512), (hairs * 3, 7), seed + 10, 3)
    n3 = img.noise((512, 512), (9, 4), seed + 11, 3)
    v = np.clip((t * 0.44 + 0.5) * 511, 0, 511).astype(int)
    u = np.clip(s * 511, 0, 511).astype(int)
    b = 0.5 + 0.42 * n[v, u] + 0.20 * n2[v, u] + 0.16 * n3[v, u]
    th = np.interp(s, [0, dry[0], dry[1], 1.0], [0.02, 0.16, 0.62, 0.92]) + gaps * 0.30 * sm(0.45, 0.95, np.abs(t)) + gaps * 0.16 * sm(0.15, 0.5, n3[v, u])
    edge = np.clip((1 - np.abs(t) + 0.055 * n2[v, u] + 0.05 * n[v, u]) * 26, 0, 1)
    ends = np.clip(s / 0.006, 0, 1) * np.clip((1.0 - s) / 0.02 + (b - 0.5) * 2, 0, 1)
    return np.clip((b - th) * 9 + 0.4, 0, 1) * edge * ends


def paint(p, B):
    at, P = p.at, B['P']
    X, Y = at.UV[..., 0], at.UV[..., 1]
    r = np.hypot(X, Y)
    a = np.degrees(np.arctan2(Y, X))
    fr, bk, ed = p.is_('front'), p.is_('back'), p.is_('edge')
    F_, B_ = at.ch == P['front'], at.ch == P['back']
    pp = F_ | B_
    p.paper(pp, (0.805, 0.625, 0.430), seed=5, rough=0.84, fibre=1.15)
    n1, n2, n4 = p.n3(0.050, 301, 4, m=pp), p.n3(0.011, 302, 4, m=pp), p.n3(0.0022, 303, 3, m=pp)
    p.lay(pp * sm(0.15, 0.8, n1), (0.560, 0.440, 0.285), None, k=0.55)                      # age
    fib = p.pic(tile('fibre'), 0.11, mask=pp)

    # ---- plum branches in ink with small red blossoms, the motif of both sides
    INK = c3(0.024, 0.021, 0.022)
    R = R1
    pl = lambda q: spline([pol(b * R, a_) for a_, b in q], 6)

    def plum(side, m, br, blooms, red=(0.430, 0.030, 0.026), st=1.0):
        """Paint branches with their blossoms (share of the outer radius, angle, size) on one leaf; m = its mask, st = weight of the stamens. Returns the ink"""
        cv = O.Canvas(at, P[side], 3)
        for rh, an, rr in blooms:
            br[0].blooms.append((pol(rh * R, an), rr, 0.37 * an))
        for o in br:
            for pts, w, main in o.strokes:
                cv.stroke('ink', pts, w, minpx=0.9, v=250)
            for c0, r0 in o.buds:
                cv.dot('flo', c0, r0 * 1.7)
            for c0, r0, a0 in o.blooms:
                cv.poly('flo', O.petals(c0, r0, a0, True, notch=0.42))
                for i in range(5):
                    b = a0 + 2 * PI * (i + 0.5) / 5
                    cv.stroke('lin', np.array([c0 + O.V2(b) * r0 * 0.12, c0 + O.V2(b) * r0 * 0.60]), [r0 * 0.10 * st, r0 * 0.05 * st], v=230, minpx=0.5)
                    e = a0 + 2 * PI * i / 5
                    for dd in (-0.42, -0.21, 0, 0.21, 0.42):
                        f1 = 0.60 - abs(dd) * 0.35
                        cv.stroke('sta', np.array([c0 + O.V2(e + dd) * r0 * 0.12, c0 + O.V2(e + dd) * r0 * f1]), r0 * 0.022 * st, v=210, minpx=0.4)
                        cv.dot('sta', c0 + O.V2(e + dd) * r0 * (f1 + 0.03), r0 * 0.048 * st)
                cv.dot('sta', c0, r0 * 0.12)
        ink, flo = cv.get('ink'), cv.get('flo')
        p.lay(ink * np.clip(0.98 - 0.5 * sm(0.55, 0.95, p.pic(tile('grain'), (0.03, 0.05), mask=m)), 0.3, 1), INK * (1 + 0.8 * np.clip(n2, 0, 1))[..., None], 0.64, k=0.96)
        p.lay(np.clip(blur(flo, 0.0006 * at.k) - flo, 0, 1) * m, (0.30, 0.030, 0.022), None, k=0.5)
        p.lay(flo, c3(*red) * (1 + 0.20 * n2 + 0.16 * n4)[..., None], 0.72, k=0.96)
        p.lay(cv.get('lin') * flo, (0.62, 0.42, 0.33), None, k=0.65)
        p.lay(cv.get('sta') * flo, (0.72, 0.52, 0.24), 0.5, 0.00003, 0.95)
        return ink

    # ---- front: an old plum tree reaches in from the right, on paper sprinkled with gold
    p.lay(F_ * sm(0.085, 0.0, RR - r + 0.014 * n1 + 0.004 * n2), (0.470, 0.290, 0.135), None, k=0.62)       # washed with tea towards the rim
    cv, rng = O.Canvas(at, P['front'], 3), np.random.default_rng(61)
    for i in range(420):
        c0, w = pol(R1 - 0.19 * rng.random() ** 1.6, rng.uniform(22, 158)), 0.0004 + 0.0018 * rng.random() ** 3
        k = rng.uniform(0, 6.28)
        cv.poly('g', np.array([c0 + O.V2(k + q * 1.57 + rng.uniform(-0.5, 0.5)) * w * rng.uniform(0.6, 1.3) for q in range(4)]))
    p.lay(cv.get('g'), (0.610, 0.370, 0.105), 0.38, 0.00003, 0.95)
    tree = pl(((18.5, 0.985), (24, 0.930), (30, 0.840), (36, 0.822), (42, 0.735), (48, 0.700), (54, 0.742), (61, 0.738), (68, 0.678), (74, 0.690)))
    for i in range(26):                                             # moss on the bark
        cv.dot('m', tree[rng.integers(2, len(tree) - 18)] + O.V2(rng.uniform(0, 6.28)) * rng.uniform(0.0035, 0.0085), rng.uniform(0.0006, 0.0017), 235)
    trunk = brush(X, Y, tree, np.array((0.0225, 0.0170, 0.0200, 0.0142, 0.0165, 0.0114, 0.0124, 0.0084, 0.0084, 0.0056, 0.0034)), 7, (0.0, 1.10), 9, 1.0) * F_
    trunk = np.maximum(trunk, cv.get('m'))
    p.lay(trunk, INK * (1 + 0.8 * np.clip(n2, 0, 1))[..., None], 0.66, k=0.96)
    ink = plum('front', F_,
               [O.branch([pol(0.744 * R, 56), pol(0.738 * R, 61), pol(0.678 * R, 68), pol(0.690 * R, 77), pol(0.650 * R, 85), pol(0.680 * R, 94), pol(0.655 * R, 103), pol(0.700 * R, 112)], 0.0068, seed=41, twigs=6, bloom=(0.0095, 0.0125), nbloom=1, tl=(0.018, 0.042)),
                O.branch([pol(0.720 * R, 52), pol(0.800 * R, 56), pol(0.850 * R, 63), pol(0.920 * R, 69), pol(0.935 * R, 78)], 0.0052, seed=43, twigs=5, bloom=(0.0095, 0.0125), nbloom=1, tl=(0.014, 0.034)),
                O.branch([pol(0.800 * R, 39), pol(0.690 * R, 36), pol(0.610 * R, 41), pol(0.560 * R, 50)], 0.0044, seed=47, twigs=4, bloom=(0.0090, 0.0115), nbloom=1, tl=(0.012, 0.028)),
                O.branch([pol(0.990 * R, 160), pol(0.900 * R, 152), pol(0.840 * R, 143), pol(0.760 * R, 136), pol(0.755 * R, 127)], 0.0058, seed=53, twigs=5, bloom=(0.0095, 0.0120), nbloom=1, tl=(0.014, 0.034))],
               ((0.775, 47.0, 0.0194), (0.690, 53.0, 0.0157), (0.862, 35.5, 0.0146), (0.895, 55.5, 0.0178), (0.720, 72.5, 0.0200), (0.610, 78.5, 0.0130), (0.694, 82.8, 0.0146), (0.610, 95.0, 0.0178), (0.682, 103.5, 0.0127),
                (0.925, 74.0, 0.0132), (0.560, 44.0, 0.0135), (0.905, 146.0, 0.0178), (0.770, 131.0, 0.0151), (0.722, 138.5, 0.0117)), (0.450, 0.022, 0.019), 0.65)
    ink = np.maximum(ink, trunk)

    # ---- back: two sweeping strokes and a plum branch
    for path, w, sd, dr, hr, gp in ((pl(((14.0, 0.700), (22, 0.655), (31, 0.575), (41, 0.500), (52, 0.445), (63, 0.415), (74, 0.392))), (0.134, 0.126, 0.098, 0.070, 0.046, 0.027, 0.008), 1, (0.60, 1.08), 30, 0.55),
                                    (pl(((15.0, 0.955), (24, 0.900), (33, 0.800), (42, 0.690), (52, 0.590))), (0.030, 0.038, 0.030, 0.016, 0.003), 2, (0.15, 0.85), 11, 0.9),
                                    (pl(((165.0, 0.640), (156, 0.620), (146, 0.555), (135, 0.495), (124, 0.445), (113, 0.410), (103, 0.392))), (0.112, 0.104, 0.084, 0.064, 0.042, 0.022, 0.006), 3, (0.50, 1.08), 26, 0.55),
                                    (pl(((166.0, 0.915), (156, 0.860), (146, 0.765), (136, 0.660))), (0.016, 0.028, 0.018, 0.003), 4, (0.10, 0.80), 8, 0.9)):
        b = brush(X, Y, path, np.array(w), sd, dr, hr, gp) * B_
        red = c3(0.335, 0.0195, 0.0165) * (1 + 0.16 * n2 + 0.18 * n4 - 0.14 * fib + 0.12 * n1)[..., None]
        p.lay(b, red, 0.72, 0.00001, 0.96)
    ink = np.maximum(ink, plum('back', B_,
                               [O.branch([pol(0.990 * R, 21), pol(0.930 * R, 29), pol(0.815 * R, 38), pol(0.735 * R, 43), pol(0.690 * R, 47), pol(0.615 * R, 51.5), pol(0.640 * R, 57), pol(0.625 * R, 62), pol(0.665 * R, 70), pol(0.725 * R, 80), pol(0.735 * R, 86)], 0.0082, seed=23, twigs=8, bloom=(0.0100, 0.0130), nbloom=2, tl=(0.020, 0.050)),
                                O.branch([pol(0.990 * R, 161), pol(0.930 * R, 152), pol(0.850 * R, 138), pol(0.765 * R, 129), pol(0.700 * R, 119), pol(0.660 * R, 111)], 0.0052, seed=29, twigs=6, bloom=(0.0095, 0.0120), nbloom=1, tl=(0.016, 0.038))],
                               ((0.875, 35.0, 0.0150), (0.800, 31.0, 0.0135), (0.820, 45.5, 0.0100), (0.700, 44.5, 0.0185), (0.655, 58.5, 0.0095), (0.745, 67.5, 0.0178), (0.650, 71.5, 0.0160), (0.770, 81.0, 0.0125), (0.835, 131.0, 0.0172), (0.700, 116.0, 0.0105), (0.880, 146.0, 0.0110))))

    # ---- both: gold leaf at the edges, gold-filled cracks, tired folds
    ang = np.abs(a - 90)
    e1 = np.minimum(RR - r, (68.15 + A / 2 - ang) * PI / 180 * r)
    lf = sm(0.0150, 0.0, e1 + 0.0135 * (n1 * 0.8 + 0.7 * n2) + 0.0030 * n4)
    lf = np.clip((lf - 0.42) * 7, 0, 1) * pp * (e1 > -0.01)
    inn = np.clip((0.0022 + 0.0011 * n2 - (r - R0)) / 0.0004, 0, 1) * pp
    lf = np.maximum(lf, inn)
    lf = np.maximum(lf, pp * np.clip((0.0034 + 0.0006 * n2 - e1) / 0.0004, 0, 1) * (e1 > -0.01))
    g = c3(0.640, 0.415, 0.140) * (1 + 0.22 * n4 + 0.18 * n2)[..., None]
    p.lay(np.clip(blur(lf, 0.0008 * at.k) - lf, 0, 1), (0.26, 0.15, 0.07), None, k=0.5)
    p.lay(lf, g, 0.38 + 0.10 * n4, 0.00006 + 0.00002 * n4, 0.96)
    rng = np.random.default_rng(31)
    for ch, cnt in ((P['front'], 62), (P['back'], 12)):
        cv = O.Canvas(at, ch, 3)
        for i in range(cnt):
            aa = rng.uniform(24, 156)
            c0 = pol(rng.uniform(R0 + 0.02, R1 - 0.01), aa)
            for s_ in O.crack(c0, rng.uniform(0, 6.28), rng.uniform(0.025, 0.085), int(rng.integers(1 << 30)), 0.00062, 0.0050):
                cv.stroke('g', *s_, minpx=0.6, v=rng.uniform(150, 255))
        g_ = cv.get('g') * (1 - 0.6 * np.clip(blur(ink, 1), 0, 1)) * np.where(F_, sm(0.050, 0.012, e1), 1)      # the front split at its rim only
        p.lay(g_, (0.660, 0.415, 0.135), 0.42, 0.00003, 0.92)
    fold = np.abs(((a - 90 + 65.8) / (A)) - np.round((a - 90 + 65.8) / A)) * A * PI / 180 * r            # metres to the next fold line
    f = np.clip(1.4 - fold / 0.00055, 0, 1) * pp * (np.abs(a - 90) < 66.4)
    p.lay(f * np.clip(0.55 + 0.5 * n2, 0, 1), (0.300, 0.195, 0.110), 0.8, k=0.50)
    p.lay(f * sm(0.10, 0.45, n2 + 0.2 * n4 + 0.25 * n1), (0.640, 0.410, 0.140), 0.45, k=0.85)
    p.lay(pp * p.pic(tile('speck'), 0.16, mask=pp), (0.25, 0.15, 0.08), None, k=0.16)

    # ---- metal
    p.metal(p.is_('gold', 'edge', 'rose'), (0.86, 0.575, 0.240), (0.22, 0.12, 0.046), 0.29, seed=41, grime=1.1, bright=(0.97, 0.71, 0.35))
    ro = p.is_('rose')
    cv = O.Canvas(at, P['flower'], 4)
    for i in range(5):
        b = PI / 2 + 2 * PI * (i + 0.5) / 5
        cv.stroke('d', np.array([O.V2(b) * 0.0036, O.V2(b) * 0.0098]), [0.0010, 0.0005], minpx=0.6)
        e = PI / 2 + 2 * PI * i / 5
        for dd in (-0.26, 0, 0.26):
            cv.stroke('d', np.array([O.V2(e + dd * 0.6) * 0.0056, O.V2(e + dd) * 0.0112]), [0.0005, 0.0002], minpx=0.4, v=170)
    p.lay(cv.get('d') * ro, (0.17, 0.092, 0.036), 0.45, -0.00028, 0.85)
    # ---- ribs and guards: black lacquer on bamboo, rubbed to red and gold
    rb = p.is_('rib')
    p.lacquer(rb, (0.030, 0.0175, 0.0135), (0.0095, 0.0070, 0.0062), 0.22, seed=43, worn=(0.105, 0.040, 0.019), ground=(0.160, 0.052, 0.022), wear=0.55)
    v = at.UV[..., 1]
    st = p.pic(tile('grain'), (0.016, 0.20), mask=rb) - 0.5
    p.h += rb * 0.00010 * st
    ch = rb * sm(0.84, 0.98, p.n3(0.0060, 311, 3, stretch=(1, 0.45, 1), m=rb) + 0.25 * st)
    p.lay(ch, (0.300, 0.105, 0.040), 0.45, -0.00004, 0.85)
    p.lay(rb * sm(0.88, 1.02, p.n3(0.0036, 312, 3, m=rb)), (0.62, 0.390, 0.140), 0.36, k=0.8)
    gu = p.is_('guard', 'gsw')
    p.lacquer(gu, (0.028, 0.0170, 0.0135), (0.0085, 0.0065, 0.0058), 0.17, seed=44, worn=(0.22, 0.075, 0.032), ground=(0.13, 0.04, 0.02))
    gl = p.is_('gleaf')
    p.metal(gl, (0.80, 0.530, 0.215), (0.24, 0.130, 0.050), 0.33, seed=45, grime=0.9, dents=2.5, bright=(0.96, 0.70, 0.34))
    cv = O.Canvas(at, P['guard'], 4)
    b1 = O.branch([(0.0040, 0.186), (0.0010, 0.205), (-0.0035, 0.224), (0.0000, 0.243), (0.0045, 0.262), (0.0010, 0.282), (-0.0040, 0.302)], 0.0030, seed=7, twigs=12, bloom=(0.0042, 0.0058), nbloom=6, tl=(0.007, 0.018))
    b2 = O.branch([(-0.0030, 0.150), (0.0010, 0.164), (-0.0010, 0.180), (0.0030, 0.196)], 0.0018, seed=9, twigs=6, bloom=(0.0032, 0.0042), nbloom=2, tl=(0.006, 0.014))
    O.draw_branch(cv, b1, 'b', 'n')
    O.draw_branch(cv, b2, 'g', 'n')
    for i in range(16):
        x, y = rng.uniform(-0.008, 0.008), rng.uniform(0.17, 0.215)
        cv.dot('g', (x, y), rng.uniform(0.0003, 0.0011))
    b, g_, nn = cv.get('b'), cv.get('g'), cv.get('n')
    b = np.maximum(b - nn * 0.8, 0)
    p.lay(b * gl, (0.022, 0.0130, 0.0100), 0.26, -0.00010, 0.95)
    gold_paint(p, np.maximum(b, g_) * gu, nn * 0, gl & False, 1.2)
    for y in (0.0475, 0.0925):                                      # bamboo nodes on the plain part of the stick
        k = gu * (at.ch == P['guard'])
        p.lay(k * np.clip(1.5 - np.abs(v - y) / 0.0006, 0, 1), (0.40, 0.235, 0.085), 0.36, 0.00020, 0.8)
    be = p.is_('bead')
    p.lacquer(be, (0.300, 0.0170, 0.0130), (0.085, 0.0060, 0.0055), 0.16, seed=46)
    p.tube('rb', 'chevron', (0.210, 0.0118, 0.0118), (0.030, 0.0030, 0.0036), 0.0012, 4, 14, 0.66, slant=0.62)
    fringe(p, p.is_('fringe'), (0.232, 0.0145, 0.0140), size=(0.012, 0.30))
    p.seam(p.is_('gold'), gu)
    p.hand(rb | gu | be, 0.8, 0.8, 1.0, 1.0)
    p.hand(p.is_('gold', 'edge', 'rose', 'gleaf'), 0.7, 0.6, 0.8, 0.8, (0.22, 0.17, 0.11))


def place(pos, *rots):
    """matrix that sets the fan in front of the camera"""
    M = np.eye(4)
    for ax, d in rots:
        M[:3, :3] = rotm(ax, d) @ M[:3, :3]
    M[:3, 3] = pos
    return M


HOLD = place((-0.02, 0.150, -0.10), ((0, 1, 0), 22), ((1, 0, 0), -16), ((0, 0, 1), 36))
CAMS = {'art': ((-0.05, 0.13, 1.75), (0.0, 0.085, 0), 17), 'back': ((0.05, 0.13, -1.75), (0, 0.085, 0), 17), 'fp': ((-0.14, 0.29, 0.40), (-0.14, 0.235, -1.2), 56, HOLD),
        'near': ((0.10, 0.06, -0.55), (0, 0.02, 0), 30), 'edge': ((-0.60, 0.55, 0.50), (0, 0.08, 0), 30), 'tassel': ((0.10, -0.12, -0.60), (0, -0.16, 0), 30)}
SIZE = (1024, 1024)
MATS = {'std': dict(), 'thin': dict(sh='cloth', two=0, trans=0.45)}


def make():
    m, P = build()
    return dict(models=[m], sw=[v for v in P.values() if isinstance(v, Soup)], P=P, key='fan')
