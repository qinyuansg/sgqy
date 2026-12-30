"""Bellmouth: short blunderbuss whose barrel is a cast bell, and its pellet."""
import math
import numpy as np
from ff_arms1 import *
import ff_arms1 as F
import ff_arms1_orn as O
from ff_arms1_paint import sm, gold_paint, fringe, blur, c3, tile
from ff import img, ph

AX = 0.158                       # height of the barrel axis
RM = 0.100                       # radius used for the drawing coordinates of the bell wall
E = 0.0340                       # the rear end stands this much behind the grip, with the knot beside it
KC = V(-0.0575, 0.1500, 0.0780)  # centre of the big knot
RD = 0.0500                      # the rod that carries the opened plug runs this far below the barrel axis
PI = math.pi
Z0, Z1 = -0.4330, -0.3050        # plain part of the bell wall


def lobes(a):
    """Eight-lobed mouth: 0 in the middle of a lobe, 1 at the notch"""
    t = np.abs(((a / (PI / 4) + 0.5) % 1) - 0.5) * 2
    return t ** 2.3


def wall(z):
    """radius of the bell wall"""
    t = (z - Z0) / (Z1 - Z0)
    return 0.1080 - 0.0145 * t - 0.0030 * np.sin(np.clip(t, 0, 1) * PI)


def half(prof, n, paint, d=1.0, me=0.0, mk=0.0, er=0.0009, sm_=38, sw=None, seed=0, inner=False, rm=None, one=False):
    """Left half of a turned piece, angle 0 = bottom, PI = top. prof = [(z, r, lobe depth[, paint, metal])]. Chart: x along the profile, y around."""
    a = np.linspace(0, PI, n + 1)
    pr = [(q[0], q[1], q[2] if len(q) > 2 else 0.0) for q in prof]
    pts, mes, cp, cm = [], [], paint, me
    for q in prof:
        if len(q) > 3 and q[3]:
            cp = q[3]
        if len(q) > 4:
            cm = q[4]
        pts.append(cp)
        mes.append(cm)
    R = np.array([[(-r * (1 - k * l) * math.sin(x), AX - r * (1 - k * l) * math.cos(x), z) for x, l in zip(a, lobes(a))] for z, r, k in pr])
    p2 = np.array([(z, r) for z, r, _ in pr])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p2, axis=0), axis=1))])
    dr = unit(np.diff(p2, axis=0))
    rm = rm or p2[:, 1].mean()
    c = chart(d)
    g = newsg()
    T, U, S, PT, ME = [], [], [], [], []
    for i in range(len(pr) - 1):
        if i and math.degrees(math.acos(max(-1, min(1, float(dr[i] @ dr[i - 1]))))) > sm_:
            g = newsg()
        for j in range(n):
            q = [R[i, j], R[i + 1, j], R[i + 1, j + 1], R[i, j + 1]]
            u = [(L[i], a[j] * rm), (L[i + 1], a[j] * rm), (L[i + 1], a[j + 1] * rm), (L[i], a[j + 1] * rm)]
            T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            U += [[u[0], u[1], u[2]], [u[0], u[2], u[3]]]
            S += [g, g]
            PT += [mt(pts[i])] * 2
            ME += [mes[i]] * 2
    s = tris(T, U, c, 0, S, 0, 0, 0, er)
    s.mt[:] = PT
    s.me[:] = np.array(ME, float)[:, None]
    s.mk[:] = np.where(np.array(ME) > 0.6, 0, mk)[:, None]
    s = s.clean()
    m = s.p.mean(1) - [0, AX, 0]
    m[:, 2] = 0
    # which way is out: compare with the direction to the left of travel (radius up while walking to the back)
    f = s.fn()
    i = np.argmax(np.abs((unit(f) * unit(m)).sum(1)))
    if ((f[i] * m[i]).sum() > 0) == inner:
        s.flip()
    if sw:
        s = onto(s, sw, seed)
    return s if one else join(s, mir(s))


# ------------------------------------------------------------------ drawings on the bell wall: x = z axis (front is -), y = way up around the wall

def petal(c, a, l, w, n=4, e=1.6):
    """Rounded petal from its base c in direction a. e > 1: widest near the end, < 1: pointed leaf"""
    t = np.linspace(0, 1, n + 2)[1:-1]
    if e > 1:
        t = 1 - (1 - t) ** 1.5
    x = np.concatenate([[0], t, [1.0], t[::-1]]) * l
    y = np.concatenate([[0], np.sin(t ** e * PI) ** 0.75, [0], -np.sin(t[::-1] ** e * PI) ** 0.75]) * w / 2
    d, e = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
    return np.asarray(c, float) + np.outer(x, d) + np.outer(y, e)


def wisteria(seed=3):
    """Blossom, hanging racemes, leaves and the twig they grow on: (solid outlines, fine outlines, strokes)"""
    rng = np.random.default_rng(seed)
    top = PI / 2 * RM + 0.0190
    big, small, st = [], [], []
    tw = spline([(-0.4315, top + 0.0800), (-0.4080, top + 0.0735), (-0.3860, top + 0.0720), (-0.3600, top + 0.0640), (-0.3330, top + 0.0660), (-0.3065, top + 0.0560)], 6)
    st.append((tw, np.interp(np.linspace(0, 1, len(tw)), [0, 0.4, 1], [0.0016, 0.0036, 0.0014])))
    st.append((spline([(-0.3700, top + 0.0665), (-0.3560, top + 0.0560), (-0.3420, top + 0.0420), (-0.3340, top + 0.0260)], 5), np.linspace(0.0024, 0.0010, 16)))
    # large blossom
    c = np.array([-0.3860, top + 0.0360])
    for i in range(5):
        a = math.radians(98 + 72 * i + rng.uniform(-7, 7))
        big.append(petal(c + 0.0018 * np.array([math.cos(a), math.sin(a)]), a, 0.0185 * rng.uniform(0.92, 1.10), 0.0165, 3))
    # second one, half behind the raceme
    c2 = np.array([-0.3445, top + 0.0300])
    for a in (165, 95, 30):
        a = math.radians(a)
        big.append(petal(c2 + 0.0012 * np.array([math.cos(a), math.sin(a)]), a, 0.0145, 0.0132, 3))
    # racemes: pairs of petals that get smaller
    for (x, y), n, l0, dl, lean in (((-0.3690, top + 0.0170), 6, 0.0142, 0.0092, 0.0012), ((-0.3405, top + 0.0200), 8, 0.0150, 0.0100, -0.0010)):
        ax = [(x, y + 0.012)]
        for i in range(n):
            k = 1 - 0.62 * i / n
            q = np.array([x + lean * i, y - dl * (1 - 0.28 * i / n) * i])
            ax.append(q)
            for s in (-1, 1):
                a = math.radians(-90 + s * rng.uniform(38, 58))
                p = petal(q + [s * 0.0008, 0], a, l0 * k * rng.uniform(0.9, 1.1), l0 * 0.70 * k, 3)
                (big if i < (2 if n < 6 else 4) else small).append(p)
        q = np.array([x + lean * n, y - dl * 0.74 * n])
        small.append(petal(q, math.radians(-90), 0.0080, 0.0040, 3, 0.8))
        st.append((np.array(ax), np.full(len(ax), 0.0010)))
    # leaves
    for (x, y), a, l in (((-0.3600, top + 0.063), -26, 0.036), ((-0.3400, top + 0.066), -40, 0.030), ((-0.3250, top + 0.064), -58, 0.024), ((-0.4050, top + 0.066), 205, 0.024), ((-0.3990, top + 0.060), 236, 0.020)):
        (big if l > 0.028 else small).append(petal((x, y), math.radians(a), l, l * 0.25, 3, 0.8))
    # bushy cluster near the front band
    for i in range(9):
        a = math.radians(20 + 37 * i + rng.uniform(-9, 9))
        small.append(petal((-0.4140, top + 0.0540), a, rng.uniform(0.0075, 0.0145), 0.0046, 3, 0.9))
    for i in range(18):
        x = rng.uniform(-0.43, -0.312)
        small.append(petal((x, top + 0.066 + rng.uniform(-0.005, 0.005)), rng.uniform(0, 6.28), rng.uniform(0.004, 0.010), 0.0026, 3, 0.8))
    return big, small, st


def cloud_relief():
    """Raised cloud with gilded edges low on the side: (raised outlines, gold strokes)"""
    y0 = 0.0590
    f = lambda pts: np.array([(-0.4300 + x * 0.1235, y0 + y * 0.132) for x, y in pts])
    a = spline(f([(0.02, 0.20), (0.10, 0.30), (0.20, 0.42), (0.34, 0.50), (0.47, 0.47), (0.58, 0.38), (0.70, 0.36), (0.80, 0.44), (0.90, 0.52), (0.99, 0.52), (0.96, 0.42), (0.84, 0.37),
                  (0.72, 0.26), (0.56, 0.20), (0.46, 0.17), (0.38, 0.24), (0.34, 0.33), (0.25, 0.27), (0.14, 0.19)]), 3, True)
    b = spline(f([(0.00, -0.12), (0.14, -0.05), (0.26, 0.06), (0.36, 0.10), (0.50, 0.08), (0.64, 0.12), (0.80, 0.24), (0.97, 0.30), (0.98, 0.20), (0.82, 0.10), (0.66, 0.00), (0.52, -0.03), (0.40, 0.00), (0.28, -0.08), (0.14, -0.15)]), 3, True)
    st = []
    for q in (a, b):
        q = np.vstack([q, q[:1]])
        st.append((q, 0.0033 + 0.0014 * np.sin(np.linspace(0, 14, len(q)))))
    curl = lambda c, r, a0, s: np.stack([c[0] + np.cos(a0 + s * np.linspace(0, 5.6, 22)) * r * np.linspace(1, 0.22, 22), c[1] + np.sin(a0 + s * np.linspace(0, 5.6, 22)) * r * np.linspace(1, 0.22, 22)], 1)
    for c, r, a0, s in (((0.27, 0.36), 0.0100, 2.6, 1), ((0.45, 0.36), 0.0085, 0.6, -1), ((0.50, 0.05), 0.0060, 2.2, 1)):
        q = curl(f([c])[0], r, a0, s)
        st.append((q, np.linspace(0.0040, 0.0018, len(q))))
    for pts, w in (([(0.02, 0.02), (0.12, 0.07), (0.22, 0.13)], 0.0016), ([(0.50, 0.30), (0.62, 0.30), (0.74, 0.36), (0.86, 0.48)], 0.0012), ([(0.40, 0.03), (0.56, 0.04), (0.72, 0.12), (0.90, 0.22)], 0.0011),
                   ([(0.30, -0.12), (0.48, -0.08), (0.70, -0.04), (0.92, 0.10)], 0.0014), ([(0.55, -0.16), (0.74, -0.12), (0.95, -0.02)], 0.0011)):
        q = spline(f(pts), 6)
        st.append((q, np.sin(np.linspace(0.25, 2.9, len(q))) * w * 1.7 + 0.0004))
    return [a, b], st


def side_clouds():
    return O.cloud((-0.0660, 0.1330), 0.0225, 6, 1, 0.10) + O.cloud((-0.0040, 0.1290), 0.0150, 4, -1, 0.15)[:3]


def build():
    P = {}
    for n, w, h, p in (('gold_sw', 0.07, 0.020, 'gold'), ('band_sw', 0.09, 0.024, 'band'), ('dark_sw', 0.09, 0.024, 'dark'), ('lip_sw', 0.05, 0.016, 'lip'), ('hole_sw', 0.02, 0.02, 'hole')):
        P[n] = swatch(n, w, h, p, d=0.8)
    for b_ in ('band', 'gold'):
        P[b_ + '_b'], P[b_ + '_n'] = strips(b_)
    P['vb'] = swatch('vb', 0.026, 0.0520, 'vb', d=1.9, wrap=True)
    P['vt'] = swatch('vt', 0.0145, 0.0435, 'vt', d=1.1, wrap=True)
    P['fr'] = swatch('fr', 0.030, 0.085, 'fringe', d=1.7)
    m = Model('Bellmouth')
    orn = []
    body = []

    # ---------------------------------------------------------------- the bell: lip, flare, double band, wall, rear band, flange
    A = 0.082
    body.append(half([(-0.4990, 0.1135, A * 1.10), (-0.5010, 0.1165, A * 1.06), (-0.5003, 0.1228, A), (-0.4932, 0.1261, A), (-0.4835, 0.1232, A * 0.95, 'patina', 0.4),
                      (-0.4660, 0.1160, A * 0.45), (-0.4490, 0.1108, A * 0.10)], 24, 'lip', me=1.0, mk=1.0, d=1.0, sm_=75, er=0.0016))
    body.append(half([(-0.4495, 0.1090, 0), (-0.4490, 0.1138, 0), (-0.4440, 0.1138, 0), (-0.4425, 0.1112, 0, 'patina', 0.4), (-0.4392, 0.1126, 0, 'band', 1.0), (-0.4355, 0.1126, 0), (-0.4345, 0.1070, 0)],
                     16, 'band', me=1.0, d=1.0, er=0.0012))
    # wall with the inlaid blossoms
    big, small, st = wisteria()
    N = 16
    out = [(Z0 - 0.0016, 0), (Z1 + 0.0010, 0)] + [(Z1 + 0.0010, PI * RM * j / N) for j in range(1, N)] + [(Z1 + 0.0010, PI * RM), (Z0 - 0.0016, PI * RM)] + [(Z0 - 0.0016, PI * RM * j / N) for j in range(N - 1, 0, -1)]
    lines = [np.array([(Z0 - 0.0016, PI * RM * j / N), (Z1 + 0.0010, PI * RM * j / N)]) for j in range(1, N)]

    def on_wall(q):
        a = q[:, 1] / RM
        r = wall(q[:, 0])
        # points inside a facet lie on the facet, only corners of the net lie on the circle
        w = PI / N
        k = np.floor(a / w + 1e-6)
        f = a / w - k
        x0, y0, x1, y1 = np.sin(k * w), np.cos(k * w), np.sin((k + 1) * w), np.cos((k + 1) * w)
        return np.stack([-r * (x0 * (1 - f) + x1 * f), AX - r * (y0 * (1 - f) + y1 * f), q[:, 0]], 1)
    w = panel(out, 'patina', on_wall, inlay=big, inlay_paint='maki', d=1.0, me=0.4, mk=1.0, lines=lines, er=0.0009, simplify_to=0.0005)
    # smooth normals of the round wall for everything on it
    if (w.fn()[:, 0]).sum() > 0:
        w.flip()
    P['wall'] = w.ch[0]
    P['wis'] = (big, small, st)
    P['cloud'] = cloud_relief()
    body += [w, mir(w)]
    body.append(half([(Z1, 0.0925, 0), (-0.3042, 0.0962, 0), (-0.2990, 0.0962, 0), (-0.2978, 0.0928, 0, 'patina', 0.4), (-0.2862, 0.0922, 0, 'dark', 1.0), (-0.2856, 0.1035, 0, 'band', 1.0),
                      (-0.2835, 0.1066, 0), (-0.2745, 0.1066, 0), (-0.2720, 0.1040, 0, 'dark', 1.0), (-0.2715, 0.0790, 0)], 16, 'band', me=1.0, mk=1.0, d=0.9, er=0.0012))
    for i in range(6):                                              # rivets on the flange, front
        a = PI * (i + 0.5) / 6
        r = dome(0.0036, 0.0022, 'band', (-0.0987 * math.sin(a), AX - 0.0987 * math.cos(a), -0.2856), (0, 0, -1), 6, 1, sw='band_sw', seed=i, me=1.0)
        body += [r, mir(r)]
    # inside
    body.append(half([(-0.4990, 0.1135, A * 1.10), (-0.4930, 0.1108, A * 1.05, 'inner'), (-0.4560, 0.1036, A * 0.20)], 24, 'lip', me=1.0, d=0.62, sm_=60, inner=True, rm=0.1))
    body.append(half([(-0.4580, 0.1062, 0), (-0.4200, 0.0968, 0), (-0.3080, 0.0800, 0), (-0.2880, 0.0660, 0), (-0.2790, 0.0400, 0)], 16, 'inner', me=1.0, d=0.62, sm_=60, inner=True, rm=0.1))
    body.append(half([(-0.2790, 0.0400, 0), (-0.2796, 0.0330, 0, 'hole', 0.0), (-0.2400, 0.0320, 0), (-0.2398, 0.0, 0)], 10, 'lip', me=1.0, d=0.4, inner=True))

    # ---------------------------------------------------------------- barrel behind the flange, straps, receiver
    body.append(half([(-0.2716, 0.0800, 0, 'band'), (-0.2560, 0.0795, 0), (-0.2545, 0.0700, 0, 'dark'), (-0.2380, 0.0680, 0), (-0.2060, 0.0560, 0), (-0.1720, 0.0498, 0), (0.0640 + E, 0.0388, 0)], 14, 'dark', me=1.0, d=0.95, sm_=50))
    P['barrel'] = body[-1].ch[0]
    for z, r, w_ in ((-0.2430, 0.0700, 0.0085), (0.0520 + E, 0.0414, 0.0100)):
        b = half([(z - w_, r - 0.0030, 0), (z - w_ + 0.0004, r + 0.0036, 0), (z + w_ - 0.0010, r + 0.0036 - 0.0008, 0), (z + w_, r - 0.0045, 0)], 14 if z < 0 else 18, 'band', me=1.0, d=0.8, er=0.0010)
        body.append(b)
        for a in (0.60, 0.34, 0.80) if z < -0.1 else (0.56,):
            q = PI * a
            rr = r + 0.0032
            n = V(-math.sin(q), -math.cos(q), 0)
            rv = dome(0.0052, 0.0034, 'gold', V(0, AX, z) + n * (rr - 0.0004), n, 6, 1, sw='gold_sw', seed=int(a * 100), me=1.0)
            body += [rv, mir(rv)]
    # rear face with the breech hole
    body.append(half([(0.0640 + E, 0.0388, 0), (0.0646 + E, 0.0292, 0), (0.0624 + E, 0.0264, 0, 'hole', 0.0), (0.0300 + E, 0.0260, 0), (0.0298 + E, 0.0, 0)], 7, 'band', me=1.0, d=0.5, inner=True))
    # receiver box under the barrel
    rg = []
    for z, hw, yb in ((-0.2320, 0.0480, 0.1010), (-0.2080, 0.0470, 0.0920), (-0.1650, 0.0440, 0.0885), (-0.0900, 0.0425, 0.0890), (0.0480, 0.0380, 0.0925), (0.0950, 0.0345, 0.0990)):
        rg.append([(-hw, AX, z), (-hw, yb + 0.012, z), (-hw * 0.72, yb, z), (hw * 0.72, yb, z), (hw, yb + 0.012, z), (hw, AX, z)])
    bx = loft(rg, 'dark', hard=range(6), closed=False, me=1.0, d=0.8, cuts=(0, 3), caps=(False, False), sm_len=60)
    if (bx.fn() * (bx.p.mean(1) - V(0, AX, -0.09))).sum() < 0:
        bx.flip()
    body.append(bx)
    for z, i in ((-0.2320, 0), (0.0950, -1)):
        c = cap(np.array(rg[i])[::-1 if i == 0 else 1], 'dark', me=1.0, d=0.5)
        if (c.fn()[0, 2] > 0) == (i == 0):
            c.flip()
        body.append(c)
    # side panel: frame bars and the sunk field with the cloud
    pl = np.array([(-0.1120, 0.1100), (-0.1000, 0.1045), (0.0560, 0.1090), (0.0560, 0.1490), (-0.1120, 0.1540)])
    x_of = lambda z: np.interp(z, [-0.165, -0.09, 0.048, 0.095], [0.0440, 0.0425, 0.0380, 0.0345])
    pn = plate(pl, 0.0030, 'panel', rim=0.0032, rim_paint='band', side='band_sw', back=False, d=1.05, me=1.0, er=0.0010)
    P['panel'] = pn.ch[len(pl) * 2 + 1]
    pn.warp(lambda p: np.stack([-(x_of(p[:, 0]) + p[:, 2] + 0.0010), p[:, 1], p[:, 0]], 1))
    if pn.pick(pn.ch == P['panel']).fn()[:, 0].sum() > 0:
        pn.flip()
    body += [pn, mir(pn)]
    # raised bars above and below the panel
    for y0, y1, z0, z1, h, th in ((0.1575, 0.1530, -0.1650, 0.0840, 0.0036, 0.0060), (0.1010, 0.1060, -0.1400, 0.0900, 0.0030, 0.0052)):
        q = [(z0, y0, 0.3), (z0 + 0.008, y0, 1), (z1 - 0.006, y1, 1), (z1, y1, 0.3)]
        b = outward(loft([[(-(x_of(z) - 0.002), y - h, z), (-(x_of(z) + th * k), y - h * 0.55, z), (-(x_of(z) + th * k), y + h * 0.55, z), (-(x_of(z) - 0.002), y + h, z)] for z, y, k in q], 'band', me=1.0, strip='band', caps=(True, True), seed=int(y0 * 1e4)))
        body += [b, mir(b)]
    # rosette medallion
    mc = V(-0.0455, 0.1370, -0.1520)
    md = lathe([(0.0268, -0.0060, 'band', 1.0), (0.0268, 0.0030, 'gold', 1.0), (0.0252, 0.0052, 'gold', 1.0), (0.0222, 0.0052, 'gold', 1.0), (0.0205, 0.0030, 'rose', 1.0), (0.0, 0.0030)], 'gold', mc, (-1, 0, 0), 16, me=1.0, d=1.2, er=0.0009)
    P['rose'] = md.ch[-1]
    body += [md, mir(md)]
    bs = dome(0.0050, 0.0040, 'gold', mc + V(-0.0030, 0, 0), (-1, 0, 0), 8, 2, sw='gold_sw', seed=3, me=1.0)
    body += [bs, mir(bs)]

    # ---------------------------------------------------------------- guard, trigger, grip
    pth = spline([(0.0900, -0.1160), (0.0700, -0.1190), (0.0480, -0.1130), (0.0340, -0.0960), (0.0330, -0.0740), (0.0460, -0.0560), (0.0650, -0.0480), (0.0900, -0.0470)], 2)
    t = unit(np.gradient(pth, axis=0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    n = n * np.sign(((pth - pth.mean(0)) * n).sum(1).mean())
    hh = np.interp(np.linspace(0, 1, len(pth)), [0, 0.2, 0.55, 0.8, 1], [0.0046, 0.0038, 0.0030, 0.0036, 0.0048])                                         # stout forged bow
    rg = [[(sx * 0.0072, p[0] + k[0] * h * e, p[1] + k[1] * h * e) for sx, e in ((-1, -0.5), (1, -0.5), (1, 1.4), (-1, 1.4))] for p, k, h in zip(pth, n, hh)]
    body.append(outward(loft(rg, 'band', me=1.0, strip='band', caps=(False, False), seed=2)))
    pth = spline([(0.0920, -0.0800), (0.0760, -0.0790), (0.0610, -0.0810), (0.0500, -0.0880)], 2)
    t = unit(np.gradient(pth, axis=0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    hh = np.linspace(0.0040, 0.0017, len(pth))
    trg = outward(loft([[(sx * 0.0036, p[0] + k[0] * h * e, p[1] + k[1] * h * e) for sx, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p, k, h in zip(pth, n, hh)], 'gold', me=1.0, strip='gold', caps=(False, True), seed=4))
    gy = [0.100, 0.082, 0.062, 0.038, 0.013, -0.011, -0.034, -0.056, -0.073, -0.082]
    zc = [-0.002, -0.0030, -0.0010, 0.0030, 0.0090, 0.0160, 0.0235, 0.0315, 0.0380, 0.0415]
    dz = [0.056, 0.048, 0.0405, 0.0355, 0.0330, 0.0325, 0.0335, 0.0355, 0.0378, 0.0390]
    dx = [0.0300, 0.0275, 0.0245, 0.0222, 0.0212, 0.0212, 0.0220, 0.0232, 0.0242, 0.0246]
    g, cp, wrap = grip(gy, zc, np.array(dz) * 0.94, dx, 'wood', 'cap', d=0.8, cap=((1.0, 0.0), (1.13, 0.0016), (1.17, -0.0050), (1.16, -0.0180), (1.05, -0.0225), (0.6, -0.0245)))
    P['grip'] = g.ch[0]
    body += [g, cp, wrap(0.047, 0.0112, 7.0, 0.0061, 'vb', N=8, seg=3, slant=0.36, spread=100)]
    # cord round the rear of the barrel, to the knot
    pts = []
    for i in range(int(18 * 2.2) + 1):
        a = 2 * PI * i / 18 - 0.9
        c, s = math.cos(a), math.sin(a)
        # it lies on the round barrel above and on the box with its bevelled corners below
        k = s * 0.0155 + math.sqrt((s * 0.0155) ** 2 - 0.0155 ** 2 + 0.0415 ** 2)
        b_ = min(0.0385 / max(abs(c), 1e-6), (0.0530 if s < 0 else 0.0155) / max(abs(s), 1e-6), 0.0557 / (abs(c) * 0.743 + abs(s) * 0.669) if s < 0 else 9)
        k = max(k, b_) + 0.0014
        pts.append((c * k, 0.1455 + s * k, 0.0430 + 0.0104 * i / 18))
    body.append(wrapcord(pts, lambda p: np.stack([p[:, 0], p[:, 1] - 0.1455, 0 * p[:, 2]], 1), 0.0050, 'vb', seg=2, spread=92))

    # ---------------------------------------------------------------- knot: five loops round a woven middle
    kn = []
    KS = 1.30
    loc = lambda q: KC + np.stack([-q[:, 2], q[:, 1], q[:, 0]], 1)
    for i, (a, L, W) in enumerate(((97, 0.0540, 0.0205), (24, 0.0480, 0.0188), (-42, 0.0465, 0.0182), (-108, 0.0500, 0.0196), (184, 0.0530, 0.0204))):
        a = math.radians(a)
        e, f = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        L, W = L * KS, W * KS
        pr = np.array([(0.10, -0.62, -0.0035), (0.42, -0.92, 0.0000), (0.76, -0.78, 0.0012), (0.99, 0.0, 0.0016), (0.76, 0.78, 0.0022), (0.42, 0.92, 0.0040), (0.10, 0.62, 0.0070)])
        q = np.array([np.append(e * u * L + f * v * W, d) for u, v, d in pr])
        kn.append(cord(loc(resample(spline(q, 4), 14)), 0.0076, 'vb', 6, phase=0.21 * i, up=(-1, 0, 0)))
    ph_ = np.linspace(0, 4 * PI, 35)[:-1]
    q = np.stack([KS * (0.0148 + 0.0074 * np.cos(2.5 * ph_)) * np.cos(ph_ + 0.35), KS * (0.0148 + 0.0074 * np.cos(2.5 * ph_)) * np.sin(ph_ + 0.35), 0.0085 + 0.0040 * np.sin(2.5 * ph_)], 1)
    kn.append(cord(loc(q), 0.0070, 'vb', 6, closed=True, up=(-1, 0, 0)))
    kn.append(cord(loc(spline(np.array([(-0.0075, 0.0045, 0.0060), (-0.0010, 0.0015, 0.0125), (0.0075, -0.0040, 0.0060)]) * [1.15, 1.15, 1.1], 2)), 0.0056, 'vb', 5, up=(-1, 0, 0)))
    body.append(join(kn))

    # ---------------------------------------------------------------- tassels
    def tassel(top, seed, lean):
        rng = np.random.default_rng(seed)
        lean = np.asarray(lean, float)
        s = [cord(spline([top + V(0.004, 0.012, -0.002), top, top + V(-0.001, -0.014, 0.001), top + V(0, -0.030, 0)], 2), 0.0052, 'vb', 6, phase=0.3 * seed)]
        o = top + V(0, -0.026, 0)
        s.append(lathe([(0.0070, 0.0), (0.0098, 0.0020), (0.0094, 0.0052), (0.0116, 0.0080), (0.0119, 0.0185), (0.0134, 0.0210), (0.0134, 0.0245), (0.0112, 0.0280)], 'gold', o, (0, -1, 0), 9, me=1.0, d=1.0, sm=45))
        c, w, h = F.SW['fr']
        th = []
        y0 = o[1] - 0.0262
        at_ = lambda t: V(o[0], y0, o[2]) + lean * t ** 1.4
        k = lathe([(0.0112, 0.0), (0.0140, 0.014), (0.0186, 0.050), (0.0226, 0.093), (0.0, 0.094)], 'fringe', V(o[0], y0, o[2]), (0, -1, 0), 10, sw='fr', seed=seed, sm=80)
        k.warp(lambda q: q + lean * (np.clip((y0 - q[:, 1:2]) / 0.10, 0, 1.2) ** 1.4))
        s.append(k)
        K = 17
        for i in range(K):
            a = 2 * PI * (i + rng.uniform(-0.2, 0.2)) / K
            l = rng.uniform(0.098, 0.107)
            sp = rng.uniform(0.0, 0.0070)
            u, v = V(math.cos(a), 0, math.sin(a)), V(-math.sin(a), 0, math.cos(a))
            wv = rng.normal(0, 0.0034)
            pth = [at_(t * l / 0.10) + V(0, -l * t, 0) + u * r + v * d for t, r, d in ((0.02, 0.0120, 0), (0.42, 0.0180, wv * 0.4), (0.80, 0.0232 + sp * 0.5, wv), (1.0, 0.0248 + sp, -wv * 0.4))]
            x0 = rng.uniform(0, w - 0.0112)
            th.append(ribbon3(pth, [0.0062, 0.0106, 0.0108, 0.0086], v, (x0, x0 + 0.0110, h, h * 0.02), c, 'fringe'))
        th = join(th)
        th.inst[:] = 1
        return join(s), th
    tl, tr = KC + V(-0.0060, -0.0340, -0.0080), KC + V(0.0030, -0.0320, 0.0300)
    sl, thl = tassel(tl, 1, (-0.006, 0, -0.010))
    sr, thr = tassel(tr, 2, (-0.002, 0, 0.022))

    # ---------------------------------------------------------------- breech plug with the pull ring, shell
    br = [half([(0.0645, 0.0380, 0), (0.0655, 0.0402, 0), (0.0735, 0.0392, 0), (0.0770, 0.0350, 0, 'dark'), (0.0792, 0.0110, 0, 'gold'), (0.0850, 0.0100, 0), (0.0860, 0.0, 0)], 16, 'band', me=1.0, d=0.8)]
    br.append(half([(0.0645, 0.0380, 0), (0.0645, 0.0240, 0), (0.0260, 0.0240, 0), (0.0255, 0.0, 0)], 8, 'dark', me=1.0, d=0.4, sw='dark_sw', inner=True))
    br[-1] = br[-1] if br[-1].pick(br[-1].p[..., 2].mean(1) < 0.0256).fn()[:, 2].sum() < 0 else br[-1].flip()
    rc = V(0, 0.1820, 0.1010)
    br.append(torus(0.0232, 0.0052, 'ring', rc, (1, 0, 0), 20, 6, me=1.0, d=0.9))
    lug = loft([[(sx * 0.0062, y, z) for sx, y in ((-1, 0.1500), (1, 0.1500), (1, y1), (-1, y1))] for z, y1 in ((0.0780, 0.1700), (0.0900, 0.1670))], 'band', me=1.0, strip='band', caps=(True, True), seed=8)
    br.append(outward(lug))
    br = join(br).move(0, 0, E)
    # its carrier: the plug turns in a claw, the claw slides back on a rod out of the receiver and swings aside around it
    rg = []
    for a, r1 in ((-58, 0.0436), (-30, 0.0480), (-9, 0.0548), (9, 0.0548), (30, 0.0480), (58, 0.0436)):
        sx, sy = math.sin(math.radians(a)), -math.cos(math.radians(a))
        rg.append([(r * sx, AX + r * sy, z + E) for r, z in ((0.0394, 0.0650), (r1, 0.0650), (r1, 0.0726), (0.0394, 0.0726))])
    ca = [outward(loft(rg, 'band', hard=range(4), me=1.0, strip='band', caps=(True, True), seed=9))]
    ca.append(lathe([(0.0034, 0.0), (0.0034, 0.0975)], 'band', (0, AX - RD, 0.0100), (0, 0, 1), 6, me=1.0, sw='band_sw', seed=10))
    ca.append(lathe([(0.0054, 0.0), (0.0054, 0.0026), (0.0, 0.0040)], 'band', (0, AX - RD, 0.0724 + E), (0, 0, 1), 6, me=1.0, sw='band_sw', seed=11))
    sh = lathe([(0.0, 0.0), (0.0215, 0.0004, 'gold', 1.0), (0.0228, 0.0018, 'gold', 1.0), (0.0228, 0.0070, 'gold', 1.0), (0.0216, 0.0076, 'vpaper', 0.0), (0.0216, 0.0480, 'gold', 1.0), (0.0190, 0.0520, 'gold', 1.0), (0.0, 0.0525)], 'gold', (0, AX, 0.0620), (0, 0, -1), 10, me=1.0, d=0.55)

    # ---------------------------------------------------------------- clapper
    cp_ = V(0, AX + 0.0915, -0.4480)
    ck = [cord([cp_ + V(0, 0.006, 0), cp_ + V(0, -0.020, 0.0004), cp_ + V(0, -0.048, 0)], 0.0034, 'vt', 5)]
    ck[0].set(mt='vt')
    ck.append(lathe([(0.0040, 0.0), (0.0062, 0.0016), (0.0062, 0.0056), (0.0041, 0.0086), (0.0068, 0.0136), (0.0060, 0.0156)], 'band', cp_ + V(0, -0.0450, 0), (0, -1, 0), 8, me=1.0, sw='band_sw', seed=5))
    bl = lathe([(max(0.0230 * math.sin(PI * i / 7), 0), 0.0230 - 0.0230 * math.cos(PI * i / 7)) for i in range(8)], 'ball', cp_ + V(0, -0.0585, 0), (0, -1, 0), 14, me=1.0, d=0.8, sm=100)
    ck.append(bl)

    m.node('Bellmouth')
    m.node('Yoke', 'Bellmouth', std=join(body))
    m.node('Trigger', 'Yoke', (0, 0.0900, -0.0800), std=trg)
    m.node('Clapper', 'Yoke', cp_, std=join(ck))
    m.node('Carrier', 'Yoke', (0, AX - RD, 0.0660 + E), std=join(ca))
    m.node('Breech', 'Yoke', (0, AX, 0.0660 + E), std=br)
    m.node('Shell', 'Yoke', (0, AX, 0.0360 + E), std=sh.move(0, 0, E))
    m.node('CordL', 'Yoke', tl + V(0, 0.004, 0), std=sl, thin=thl)
    m.node('CordR', 'Yoke', tr + V(0, 0.004, 0), std=sr, thin=thr)
    m.socket('Muzzle', 'Yoke', (0, AX, -0.538))
    m.socket('Sight', 'Yoke', (0, 0.2840, -0.0600))
    m.socket('Support', 'Yoke', (0, 0.058, -0.234))
    m.socket('GripR', 'Yoke', (0, 0, 0))
    m.socket('GripL', 'Yoke', (0, 0.0560, -0.3300))
    m.socket('Mag', 'Yoke', (0, AX, 0.0660 + E))
    clips(m)
    return m, P


def clips(m):
    X, Z = (1, 0, 0), (0, 0, 1)
    rx = lambda *d: [qrot(X, a) for a in d]
    xz = lambda *d: [qmul(qrot(X, a), qrot(Z, b)) for a, b in d]
    m.clip('Toll', 0.58,
           ('Yoke', 't', [0, 0.045, 0.080, 0.20, 0.36, 0.58], [(0, 0, 0), (0, 0.0090, 0.0700), (0, 0.0130, 0.0890), (0, 0.0040, 0.0330), (0, -0.0005, -0.0030), (0, 0, 0)]),
           ('Yoke', 'r', [0, 0.050, 0.100, 0.22, 0.34, 0.45, 0.58], rx(0, 7.5, 10.9, 4.6, -1.5, 0.3, 0)),
           ('Clapper', 'r', [0, 0.045, 0.095, 0.16, 0.235, 0.31, 0.385, 0.46, 0.52, 0.58], xz((0, 0), (-22, 6), (-34, 14), (12, -6), (27, -20), (-8, -8), (-19, 14), (6, 9), (9, -7), (0, 0))),
           ('Trigger', 'r', [0, 0.030, 0.140, 0.200, 0.58], rx(0, -14, -14, 0, 0)),
           ('CordL', 'r', [0, 0.09, 0.21, 0.40, 0.50, 0.58], xz((0, 0), (-26, 1), (38, -8), (-14, -1), (5, -2), (0, 0))),      # the two tassels push each other apart
           ('CordR', 'r', [0, 0.10, 0.23, 0.42, 0.51, 0.58], xz((0, 0), (-24, 5), (34, -3), (-12, 6), (4, 1), (0, 0))),
           ('Shell', 's', [0, 0.58], [(0.001,) * 3] * 2))
    # turned loose in its claw, the plug slides back and falls to the right around the rod; the palm lifts it, pushes it home and turns it shut
    kz = ([0, 0.36, 0.40, 0.54, 0.58, 1.33, 1.44, 1.46, 2.30], [0, 0, 0.006, 0.070, 0.078, 0.078, 0.004, 0, 0])
    ka = ([0, 0.52, 0.56, 0.60, 0.64, 0.67, 0.71, 0.75, 1.16, 1.22, 1.28, 1.32, 1.35, 2.30], [0, 0, -14, -42, -78, -104, -97, -100, -100, -78, -44, -16, 0, 0])
    ts = sorted(set(kz[0] + ka[0]))
    sz, sa = np.interp(ts, *kz), np.interp(ts, *ka)
    m.clip('Reload', 2.30,
           ('Yoke', 'r', [0, 0.18, 0.36, 0.60, 1.05, 1.26, 1.44, 1.56, 1.70, 1.92, 2.08, 2.30],
            [qmul(qrot(Z, b), qrot(X, a)) for a, b in ((0, 0), (15, -6), (24, -13), (26, -15), (23, -14), (27, -15), (22, -13), (26, -12), (18, -7), (-3.0, 1.0), (1.2, 0), (0, 0))]),
           ('Yoke', 't', [0, 0.30, 0.60, 1.26, 1.44, 1.70, 1.95, 2.30], [(0, 0, 0), (0.010, 0.020, 0.012), (0.012, 0.024, 0.018), (0.012, 0.026, 0.020), (0.012, 0.022, 0.004), (0.006, 0.012, 0.006), (0, -0.002, 0), (0, 0, 0)]),
           ('Breech', 'r', [0, 0.22, 0.36, 1.46, 1.58, 2.30], [qrot(Z, a) for a in (0, 0, 62, 62, 0, 0)]),
           ('Breech', 't', ts, [(-RD * math.sin(math.radians(a)), RD * (math.cos(math.radians(a)) - 1), z) for a, z in zip(sa, sz)]),
           ('Carrier', 't', ts, [(0, 0, z) for z in sz]), ('Carrier', 'r', ts, [qrot(Z, a) for a in sa]),
           ('Shell', 's', [0, 0.62, 0.64, 1.28, 1.30, 2.30], [(0.001,) * 3, (0.001,) * 3, (1,) * 3, (1,) * 3, (0.001,) * 3, (0.001,) * 3]),
           # the cartridge comes up behind the cord, over the lowered plug, and drops into the gap before the barrel
           ('Shell', 't', [0, 0.62, 0.80, 0.90, 1.00, 1.06, 1.10, 1.24, 2.30], [(-0.10, -0.30, 0.10), (-0.10, -0.30, 0.10), (-0.092, -0.050, 0.118), (-0.070, 0.030, 0.112), (-0.012, 0.022, 0.092), (-0.001, 0.005, 0.066), (0, 0, 0.060), (0, 0, 0), (0, 0, 0)]),
           ('Shell', 'r', [0, 0.62, 0.80, 0.92, 1.00, 2.30], [qmul(qrot(X, a), qrot(Z, b)) for a, b in ((-60, -30), (-60, -30), (-20, -10), (-4, 0), (0, 0), (0, 0))]),
           ('Clapper', 'r', [0, 0.20, 0.42, 0.66, 0.95, 1.26, 1.46, 1.62, 1.80, 1.96, 2.12, 2.30], xz((0, 0), (10, 4), (-24, 13), (-20, 15), (-25, 14), (-20, 15), (-34, 9), (-16, 14), (-4, -6), (17, -8), (-9, 4), (0, 0))),
           ('CordL', 'r', [0, 0.20, 0.45, 0.80, 1.20, 1.46, 1.62, 1.85, 2.05, 2.30], xz((0, 0), (12, 1), (-31, 10), (-23, 13), (-26, 12), (-36, 10), (-12, 8), (16, -5), (-7, -1), (0, 0))),
           ('CordR', 'r', [0, 0.22, 0.48, 0.82, 1.20, 1.48, 1.64, 1.88, 2.08, 2.30], xz((0, 0), (10, 6), (-29, 16), (-24, 17), (-26, 16), (-34, 15), (-13, 14), (14, -1), (-6, 3), (0, 0))))
    t = np.linspace(0, 2.4, 9)
    w = 2 * PI / 2.4
    m.clip('Idle', 2.4,
           ('Clapper', 'r', t, xz(*[(1.8 * math.sin(w * x + 0.4), 2.6 * math.sin(w * x)) for x in t])),
           ('CordL', 'r', t, xz(*[(2.2 * math.sin(w * x), 2.6 * math.sin(w * x + 1.1)) for x in t])),
           ('CordR', 'r', t, xz(*[(2.4 * math.sin(w * x - 0.5), 2.2 * math.sin(w * x + 0.6)) for x in t])),
           ('Shell', 's', [0, 2.4], [(0.001,) * 3] * 2))


def bellshot():
    """Projectile: cast bronze pellet shaped like a tiny closed bell"""
    m = Model('BellShot')
    r = 0.0085
    pr = []
    for i in range(8):
        a = PI * i / 7
        pr.append((max(r * math.sin(a), 0), -r * math.cos(a)))
    s = [lathe(pr, 'shot', (0, 0, 0), (0, 0, -1), 10, me=1.0, sm=100, d=0.9)]
    s.append(lathe([(r * 0.95, -0.0012), (r * 1.13, -0.0009), (r * 1.13, 0.0009), (r * 0.95, 0.0012)], 'band', (0, 0, 0), (0, 0, -1), 12, me=1.0, sw='band_sw', seed=1, sm=30))
    m.node('BellShot')
    m.node('Shot', 'BellShot', std=join(s))
    m.socket('Tip', 'BellShot', (0, 0, -r))
    m.socket('Trail', 'BellShot', (0, 0, r))
    m.clip('Flight', 0.4, ('Shot', 'r', [0, 0.1, 0.2, 0.3, 0.4], [qrot((0, 0, 1), a) for a in (0, 90, 180, 270, 360)]))
    return m


# ------------------------------------------------------------------ painting

BRZ, BRZD, BRZB = (0.40, 0.238, 0.098), (0.052, 0.034, 0.020), (0.76, 0.49, 0.195)
VIO, VIOD = (0.082, 0.0265, 0.086), (0.0090, 0.0038, 0.0110)


def patina(p, m):
    """Cast bronze after a hundred winters: grey-green skin, brown bare patches with crisp borders, pale crust along them and in the corners"""
    at = p.at
    n1, n2, n4 = p.n3(0.050, 201, 4, m=m), p.n3(0.013, 202, 4, m=m), p.n3(0.0036, 203, 3, m=m)
    st = p.n3(0.0055, 205, 3, stretch=(1, 0.16, 1), m=m)
    # shape of the patches: rust and paint of a photographed steel sheet
    res = int(0.24 * at.k)
    a, _, _, h = img.scan(ph.tex('rusty_metal_04', '1k'), res, 1.0, 0.5)
    lu = img.lum(a)
    rust = sm(0.27, 0.13, lu + 0.0)
    fleck = np.clip((a[..., 2] - a[..., 0]) * 9, 0, 1)
    b1, b2 = p.pic(rust, 0.24, off=(0.1, 0.0), mask=m), p.pic(rust, 0.155, True, off=(0.45, 0.2), mask=m)
    hh = p.pic(h, 0.24, off=(0.1, 0.0), mask=m)
    fl = np.maximum(p.pic(fleck, 0.24, off=(0.1, 0.0), mask=m), p.pic(fleck, 0.155, True, off=(0.45, 0.2), mask=m))
    cav = np.clip(1 - at.edge / 0.0060, 0, 1) * (at.cvx < 0)
    occ = 1 - p.ao
    br = np.clip(b1 * (0.40 + 0.95 * n1) + b2 * (0.22 - 0.95 * n1), 0, 1)
    br = np.clip(br - 0.8 * cav, 0, 1)
    g = c3(0.052, 0.081, 0.056) * (1 + 0.26 * n2 + 0.24 * n4 + 0.20 * st)[..., None]
    g = g + (c3(0.029, 0.045, 0.034) - g) * (sm(0.35, 0.75, 0.40 + 0.5 * n1 + 0.22 * n2 + 0.3 * occ) * 0.72)[..., None]
    b = c3(0.088, 0.0560, 0.0340) * (1 + 0.30 * n4 + 0.35 * n2)[..., None]
    b = b + (c3(0.030, 0.0230, 0.0165) - b) * (sm(0.40, 0.75, 0.42 + 0.45 * n2 - 0.4 * n1) * 0.75)[..., None]
    c = g + (b - g) * (br * 0.92)[..., None]
    bord = np.clip(4 * br * (1 - br), 0, 1)
    l = np.clip(sm(0.62, 1.05, 0.36 + 0.26 * n4 + 0.38 * n2 + 0.22 * n1 + 0.75 * cav + 0.22 * st) * (1 - 0.8 * br) + 0.28 * bord * sm(0.0, 0.5, n4) + 0.25 * fl, 0, 1)
    c = c + (c3(0.098, 0.160, 0.118) * (1 + 0.2 * n4)[..., None] - c) * (l * 0.60)[..., None]
    pit = p.pic(tile('speck'), 0.075, mask=m)
    p.lay(m.astype(np.float32), c, 0.54 + 0.14 * l + 0.06 * n4 - 0.10 * br, 0.00006 * n2 + 0.00004 * n4 + 0.00006 * l - 0.00009 * br - 0.00006 * pit + 0.00010 * (hh - 0.5))
    p.var(m * pit, 0.40)
    # rubbed through to warm metal along the edges and in long wipes
    e = np.clip(1.35 - at.edge / (0.0015 * np.maximum(1 + 0.8 * n2, 0.05)), 0, 1) * (at.cvx > 0) * m
    p.lay(e, (0.60, 0.40, 0.175), 0.34, k=0.85)
    wipe = sm(0.45, 0.8, p.n3(0.040, 208, 2, stretch=(1, 0.5, 1), m=m) + 0.25 * n4) * m * 0.35
    p.lay(wipe * (1 - l), (0.24, 0.165, 0.080), 0.40, k=0.6)


def paint(p, B):
    at, P = p.at, B['P']
    pa = p.is_('patina')
    maki = p.is_('maki')
    patina(p, pa | maki)
    ba = p.is_('band', 'band_sw')
    p.metal(ba, BRZ, BRZD, 0.33, seed=21, grime=1.25, bright=BRZB)
    n = p.n3(0.020, 210, 3, m=ba)
    p.lay(ba * sm(0.35, 0.75, 0.15 + 0.4 * n + 0.8 * np.clip(1 - at.edge / 0.0022, 0, 1) * (at.cvx < 0)), (0.120, 0.215, 0.170), 0.62, k=0.55)
    dk = p.is_('dark', 'panel')
    p.metal(dk, (0.190, 0.126, 0.074), (0.029, 0.022, 0.016), 0.35, seed=22, grime=1.2, bright=(0.60, 0.385, 0.165))
    n, n2 = p.n3(0.035, 211, 4, m=dk), p.n3(0.0030, 212, 2, m=dk)
    p.lay(dk * sm(0.30, 0.72, 0.28 + 0.5 * n + 0.25 * n2), (0.072, 0.096, 0.074), 0.52, 0.00004, 0.62)                  # verdigris
    n, n2 = p.n3(0.014, 222, 4, m=dk), p.n3(0.0022, 223, 2, m=dk)
    p.lay(dk * sm(0.40, 0.70, 0.12 + 0.6 * n + 0.2 * n2), (0.082, 0.036, 0.020), 0.55, -0.00003, 0.55)                  # and red-brown spots under it
    li = p.is_('lip')
    p.metal(li, (0.64, 0.435, 0.195), (0.150, 0.092, 0.042), 0.24, seed=23, grime=0.8, dents=2.2, bright=(0.90, 0.66, 0.33))
    n = p.n3(0.011, 213, 4, m=li)
    p.lay(li * sm(0.38, 0.70, n * 0.8 + 0.12), (0.200, 0.120, 0.055), 0.40, -0.00006, 0.62)
    # inside: turned and scratched, dark towards the throat
    inn = p.is_('inner')
    p.metal(inn, (0.42, 0.275, 0.115), (0.085, 0.052, 0.025), 0.33, seed=24, grime=1.0, dents=1.6)
    deep = sm(-0.485, -0.300, at.P[..., 2]) * inn
    s = np.maximum(p.pic(tile('scratch'), 0.30, mask=inn), p.pic(tile('scratch'), 0.40, True, off=(0.4, 0.3), mask=inn))
    f = np.maximum(p.pic(tile('scratch'), 0.26, True, off=(0.1, 0.77), mask=inn), p.pic(tile('scratch'), 0.34, off=(0.6, 0.12), mask=inn))
    n = p.n3(0.030, 214, 4, m=inn)
    t1 = img.noise((8, 4096), (1, 900), 77, 3)[4]
    x = (at.UV[..., 0] + 0.0010 * n + 0.0004 * p.n3(0.010, 220, 2, m=inn)) / 0.00026
    i = np.floor(x).astype(int)
    spun = inn * (t1[i % 4096] * (1 - (x - i)) + t1[(i + 1) % 4096] * (x - i)) * np.clip(0.75 + 0.8 * p.n3(0.022, 221, 3, stretch=(1, 1, 2.5), m=inn), 0, 1.4)
    p.a *= (1 + 0.85 * np.clip(spun, -0.9, 1.2))[..., None]
    p.h += 0.000022 * spun
    p.lay(inn * np.clip(f * 2.2, 0, 1), (0.060, 0.036, 0.018), 0.48, -0.00004, 0.90)
    p.lay(inn * np.clip(s * 1.9, 0, 1) * (1 - 0.6 * deep), (0.80, 0.56, 0.255), 0.24, -0.00003, 0.85)
    p.var(np.clip(deep * 0.70 + 0.40 * sm(0.05, 0.6, n) * inn + 0.55 * inn * sm(-0.2, 0.9, (at.P[..., 1] - AX) / 0.1), 0, 0.92), 0.16)
    p.lay(deep, None, 0.46, k=0.6)
    bl = p.is_('ball')
    p.metal(bl, (0.62, 0.415, 0.180), (0.130, 0.078, 0.036), 0.25, seed=25, dents=3.0, bright=(0.88, 0.63, 0.30))
    n = p.n3(0.010, 215, 4, m=bl)
    p.lay(bl * sm(0.2, 0.7, n), (0.230, 0.135, 0.060), 0.38, k=0.6)
    go = p.is_('gold', 'rose')
    p.metal(go, (0.80, 0.535, 0.220), (0.170, 0.094, 0.036), 0.28, seed=26, grime=1.35, bright=(0.96, 0.70, 0.34))
    p.metal(p.is_('cap'), (0.40, 0.255, 0.120), BRZD, 0.33, seed=27, grime=1.2, bright=BRZB)
    rg = p.is_('ring')
    p.metal(rg, (0.33, 0.205, 0.105), (0.060, 0.040, 0.026), 0.32, seed=28, dents=2.0, bright=(0.62, 0.42, 0.20))
    n = p.n3(0.012, 216, 3, m=rg)
    p.lay(rg * sm(0.25, 0.7, n), (0.52, 0.345, 0.155), 0.27, k=0.6)
    sh = p.is_('shot')
    p.metal(sh, (0.52, 0.335, 0.150), (0.100, 0.062, 0.030), 0.30, seed=29, dents=2.0, bright=(0.78, 0.54, 0.25))
    p.lay(p.is_('hole'), (0.010, 0.008, 0.007), 0.8)
    # grip wood
    w = p.is_('wood')
    a, r, h = p.scan('black_walnut_veneer_02', (0.26, 0.13), (0.040, 0.0225, 0.0200), w, 1.45, rot=True)
    n = p.n3(0.03, 91, 3, m=w)
    p.lay(w, a * (1 + 0.25 * n)[..., None], 0.40 + 0.25 * (r - 0.5) + 0.05 * n, 0.00012 * (h - 0.5))
    p.paper(p.is_('vpaper'), (0.125, 0.045, 0.185), seed=3, rough=0.75)
    # silk
    p.tube('vb', 'chevron', VIO, VIOD, 0.0015, 4, 12, 0.68, slant=0.62)
    p.tube('vt', 'laid', (0.33, 0.205, 0.095), (0.055, 0.032, 0.016), 0.0010, 3, 3, 0.68)
    fringe(p, p.is_('fringe'), (0.066, 0.0220, 0.063), size=(0.013, 0.30))

    # -------------------------------------------------------- drawings
    big, small, st = P['wis']
    cv = O.Canvas(at, P['wall'], 3)
    for q in small:
        cv.poly('gold', q)
    for q, w_ in st:
        cv.stroke('gold', q, w_, minpx=0.8)
    for q in big:
        cv.poly('gold', q)
    rng = np.random.default_rng(8)
    for q in big + small:                                           # veins of the petals, dark line round each
        b0, e = q[0], q[np.argmax(np.linalg.norm(q - q[0], axis=1))]
        L = np.linalg.norm(e - b0)
        if L > 0.0085:
            u = (e - b0) / L
            v = np.array([-u[1], u[0]])
            for k in (-0.20, -0.07, 0.07, 0.20):
                cv.stroke('dark', np.array([b0 + u * L * 0.16 + v * L * k * 0.35, b0 + u * L * 0.55 + v * L * k, b0 + u * L * rng.uniform(0.72, 0.86) + v * L * k * 1.15]), [0.00022, 0.00026, 0.0001], v=170, minpx=0.35)
        cv.stroke('line', np.vstack([q, q[:1]]), 0.00050, v=200, minpx=0.5)
    cl, cs = P['cloud']
    for q in cl:
        cv.poly('raise', q)
    for q, w_ in cs:
        cv.stroke('edge', q, np.asarray(w_) * 1.45, minpx=0.9)
    g, dkl, ln, ra, ed = (cv.get(k) for k in ('gold', 'dark', 'line', 'raise', 'edge'))
    halo = np.clip(blur(g, 0.0011 * at.k) * 1.6 - g, 0, 1)
    p.var(halo * pa, 0.55)
    gold_paint(p, g, dkl, maki, 1.8, col=(0.70, 0.480, 0.190))
    p.lay(ln * g, (0.150, 0.082, 0.034), 0.5, -0.00008, 0.70)
    p.h += 0.0018 * blur(ra, 0.0012 * at.k) + 0.0005 * blur(ed, 0.0005 * at.k)
    p.var(np.clip(blur(np.maximum(ra, ed), 0.0018 * at.k) * 1.3 - np.maximum(ra, ed), 0, 1) * pa, 0.32)
    p.var(ra * (1 - ed) * pa, 0.80)
    gold_paint(p, ed, ed * 0, maki & False, 2.6, col=(0.62, 0.410, 0.155))
    # rosette: eight petals in relief
    cv = O.Canvas(at, P['rose'], 4)
    for i in range(7):
        a = 2 * PI * i / 7 + 0.2
        cv.poly('p', petal((0.0036 * math.cos(a), 0.0036 * math.sin(a)), a, 0.0158, 0.0122, 8, 1.7))
        cv.stroke('v', np.array([(0.0060 * math.cos(a), 0.0060 * math.sin(a)), (0.0155 * math.cos(a), 0.0155 * math.sin(a))]), [0.0004, 0.0002], minpx=0.4)
    q = cv.get('p')
    ro = p.is_('rose')
    p.lay(ro * (1 - q), (0.075, 0.046, 0.022), 0.5, k=0.88)
    p.h += 0.0016 * blur(q, 0.0011 * at.k)
    p.lay(cv.get('v'), (0.20, 0.11, 0.045), 0.42, -0.00025, 0.7)
    # side panel: the cloud stands out of a dark ground
    cv = O.Canvas(at, P['panel'], 3)
    for s in side_clouds():
        cv.stroke('c', s[0], np.asarray(s[1]) * 2.2 + 0.0016)
        cv.stroke('v', s[0], np.asarray(s[1]) * 0.30 + 0.0003, minpx=0.4)
    for x, y, a in ((0.012, 0.139, 0.3), (0.022, 0.121, -0.4), (-0.100, 0.115, 2.8), (-0.098, 0.146, 2.2), (0.004, 0.115, -0.2)):
        for k in range(2):
            for s in O.crack((x, y + 0.004 * k), a + 0.4 * k, 0.018, int(1000 * x + 500 + k), 0.0007):
                cv.stroke('s', *s, minpx=0.6)
    c = cv.get('c')
    pn = p.is_('panel')
    p.var(pn * np.clip(1 - blur(c, 0.002 * at.k), 0, 1), 0.70)
    p.metal(c > 0.5, (0.78, 0.515, 0.205), (0.20, 0.11, 0.042), 0.30, seed=31, grime=1.1, bright=(0.95, 0.69, 0.33))
    p.h += 0.0019 * blur(c, 0.0009 * at.k)
    p.lay(cv.get('v') * c, (0.26, 0.145, 0.058), 0.42, -0.00015, 0.6)
    p.lay(cv.get('s') * pn, (0.60, 0.385, 0.150), 0.36, 0.00006, 0.8)
    # worn gold ornament on the barrel
    cb = P['barrel']
    m = (at.ch == cb)
    v1 = at.UV[..., 1][m].max()
    cv = O.Canvas(at, cb, 3)
    for y0, y1 in ((0.66, 0.92),):
        a0, a1 = v1 * y0, v1 * y1
        for s in O.scroll(0.128, 0.262, (a0 + a1) / 2, (a1 - a0) * 0.62, 12, k=5):
            cv.stroke('g', s[0], np.asarray(s[1]) * 1.6 + 0.0004, minpx=0.8)
        for y in (a0, a1):
            cv.stroke('g', np.array([(0.118, y), (0.272, y)]), 0.0016, minpx=0.8)
            cv.stroke('g', np.array([(0.122, y + 0.0022), (0.268, y + 0.0022)]), 0.0005, minpx=0.6)
        for x in (0.118, 0.272):
            cv.stroke('g', np.array([(x, a0), (x, a1)]), 0.0011, minpx=0.8)
    n = p.n3(0.010, 219, 3, m=m)
    g = cv.get('g')
    p.lay(np.clip(blur(g, 0.0012 * at.k) - g, 0, 1), (0.03, 0.022, 0.017), 0.5, k=0.6)
    p.lay(g * np.clip(0.95 - sm(0.10, 0.55, n), 0.08, 1), (0.64, 0.415, 0.165), 0.34, 0.00016, 0.92)
    v = at.UV[..., 1]
    for c in np.unique(at.ch[p.is_('dark')]):
        m = (at.ch == c)
        z = at.P[..., 2]
        fl = m & (np.abs(z + 0.27175) < 0.0004) & (at.N[..., 2] > 0.8)           # flange, side towards the shooter
        if fl.sum() > 400:
            u0, u1 = at.UV[..., 0][fl].min(), at.UV[..., 0][fl].max()
            cv = O.Canvas(at, c, 3)
            vm = v[fl].max()
            for s in O.scroll(0, vm, 0, 0.0165, 15, k=12):
                cv.stroke('g', np.stack([(u0 + u1) / 2 + s[0][:, 1], s[0][:, 0]], 1), s[1] * 0.85, minpx=0.7)
            for x in (u0 + 0.0018, u1 - 0.0022):
                cv.stroke('g', np.array([(x, 0), (x, vm)]), 0.0006, minpx=0.7)
            g = cv.get('g') * fl
            p.lay(np.clip(blur(g, 0.0010 * at.k) - g, 0, 1), (0.03, 0.022, 0.017), 0.5, k=0.6)
            p.lay(g * np.clip(1.0 - 0.8 * sm(0.15, 0.6, n), 0, 1), (0.56, 0.365, 0.150), 0.34, 0.00016, 0.9)
        cp = m & (z > 0.0768) & (at.N[..., 2] > 0.8)                               # breech cap
        if cp.sum() > 400:
            r = np.hypot(at.P[..., 0], at.P[..., 1] - AX)
            a = np.arctan2(at.P[..., 0], at.P[..., 1] - AX)
            k = 14
            f = np.abs(((a / (2 * PI) * k) % 1) - 0.5) * 2                         # chrysanthemum: long round petals round the lug
            lim = 0.0305 - 0.0050 * (1 - np.sqrt(np.clip(1 - (1 - f) ** 2 * 0.0 - (1 - f) ** 2, 0, 1))) * 0
            tip = 0.0300 - 0.0042 * (1 - f) ** 2.2
            pet = cp * sm(0.0000, 0.0009, tip - r) * sm(0.0128, 0.0140, r)
            gap = np.clip((1 - f) * r * PI / k / 0.00075, 0, 1)
            p.h += 0.0010 * pet * np.sqrt(np.clip(1 - (1 - f) ** 2 * 0.0 - (1 - np.clip(gap, 0, 1)) ** 2, 0, 1)) * (0.55 + 0.45 * f)
            p.metal((pet * gap > 0.5), (0.66, 0.435, 0.180), (0.17, 0.10, 0.042), 0.30, seed=33, grime=1.0, bright=(0.92, 0.66, 0.32))
            p.lay(cp * (1 - np.clip(pet * gap, 0, 1)) * (r > 0.0125), (0.050, 0.034, 0.022), 0.5, k=0.8)
            p.lay(cp * np.clip(1.5 - np.abs(r - 0.0325) / 0.0006, 0, 1), (0.60, 0.39, 0.16), 0.32, 0.0001, 0.9)
    cv = O.Canvas(at, P['grip'], 3)
    us, vs = at.UV[..., 0][at.ch == P['grip']], at.UV[..., 1][at.ch == P['grip']]
    for uc in (us.min() * 0.75 + us.max() * 0.25, us.min() * 0.25 + us.max() * 0.75):
        for y, sd in ((0.030, 41), (0.176, 43)):
            for k in range(4):
                for s in O.crack((uc + 0.004 * k - 0.006, y - 0.010 + 0.004 * (k % 3)), 1.2 + 0.25 * k, 0.030, sd + k, 0.0012):
                    cv.stroke('g', *s, minpx=0.6)
    p.lay(cv.get('g'), (0.58, 0.370, 0.130), 0.40, 0.00008, 0.85)
    # long scratches down to bright metal on barrel and straps
    s = p.pic(tile('scratch'), 0.24, mask=dk | ba)
    p.lay((dk | ba) * np.clip(s - 0.45, 0, 1), (0.60, 0.40, 0.18), 0.30, k=1.0)
    # chased borders on cap, tassel sleeves
    for c in np.unique(at.ch[p.is_('cap')]):
        m = (at.ch == c) & p.is_('cap')
        us, vs = at.UV[..., 0][m], at.UV[..., 1][m]
        if us.max() - us.min() < 0.1:
            continue
        cv = O.Canvas(at, c, 3)
        for s in O.scroll(us.min(), us.max(), vs.min() + (vs.max() - vs.min()) * 0.52, 0.0085, 9, k=14):
            cv.stroke('e', s[0], s[1] * 0.7, minpx=0.5)
        e = cv.get('e') * m
        p.lay(e, (0.110, 0.070, 0.036), 0.5, -0.00018, 0.85)
    for c in np.unique(at.ch[go]):                                  # leaf-shaped flutes on the tassel sleeves
        m = (at.ch == c) & p.is_('gold')
        if not m.any():
            continue
        us, vs = at.UV[..., 0][m], at.UV[..., 1][m]
        W, H = us.max() - us.min(), vs.max() - vs.min()
        if not (0.05 < W < 0.08 and 0.018 < H < 0.04):
            continue
        cv = O.Canvas(at, c, 4)
        for i in range(8):
            x = us.min() + W * (i + 0.5) / 8
            y = vs.min() + H * 0.42
            cv.stroke('e', np.array([(x - W / 17, y), (x, y + H * 0.20), (x + W / 17, y)]), 0.0005, minpx=0.6)
            cv.stroke('e', np.array([(x, y - H * 0.02), (x, y + H * 0.12)]), 0.0004, minpx=0.5)
        p.lay(cv.get('e') * m, (0.19, 0.105, 0.042), 0.45, -0.00020, 0.85)
    # pellet: slit like a jingle bell
    sl = sh * np.clip(1.5 - np.abs(at.P[..., 0] - 5.0) / 0.0007, 0, 1) * (at.P[..., 2] < 0.001)
    p.lay(np.clip(sl, 0, 1), (0.02, 0.014, 0.01), 0.6, -0.0004)

    met = p.is_('band', 'dark', 'panel', 'lip', 'ball', 'gold', 'rose', 'cap', 'ring', 'shot')
    p.hand(met, 0.8, 0.8, 0.9, 0.8, (0.20, 0.17, 0.12))
    p.hand(pa | w, 0.8, 1.0, 0.7, 0.6, (0.24, 0.27, 0.22))


AO_DIST = 0.30
CAMS = {'ball': ((-0.040, 0.022, -0.036), (0, 0, 0), 32), 'art': ((-1.907, 0.984, -1.336), (0.0, 0.085, -0.190), 14), 'fpz': ((-0.14, 0.29, 0.33), (0.00, 0.16, -0.25), 40), 'knot': ((-0.40, 0.25, 0.09), (-0.02, 0.105, 0.045), 40),
        'mouth': ((-0.30, 0.20, -0.95), (0, 0.15, -0.42), 30), 'wis': ((-0.55, 0.24, -0.42), (0, 0.15, -0.34), 32)}
SIZE = (1024, 1024)
MATS = {'std': dict(), 'thin': dict(sh='cloth', two=1, trans=0.12)}


def make():
    m, P = build()
    return dict(models=[m, bellshot()], sw=[v for v in P.values() if isinstance(v, Soup)], P=P, key='bell')
