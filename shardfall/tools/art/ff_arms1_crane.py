"""PaperCrane, the Golden Crane: a crane folded from one sheet of washi covered with gold leaf, 0.55 m from wing tip to wing tip."""
import math
import numpy as np
from ff_arms1 import *
import ff_arms1 as F
import ff_arms1_orn as O
from ff_arms1_paint import sm, blur, c3, tile
from ff import img

PI = math.pi
SF, SR = V(-0.0205, 0.0210, -0.0460), V(-0.0205, 0.0210, 0.0460)              # front and rear end of the left wing root
TIP = V(-0.2750, 0.0330, 0.0160)
HU = 0.44                                                                      # where the wing bends (share of its length)
KF, KR = V(0, -0.0300, -0.0500), V(0, -0.0300, 0.0500)                         # ends of the keel
NECK = V(0, 0.1080, -0.1330)
BEAK = V(0, 0.0800, -0.1800)
TAIL = V(0, 0.1230, 0.1580)
LEAF = 0.036                                                                   # side of one sheet of gold leaf


def sheet(G, uv, c, paint='leafp', sg=None, me=0.45, er=0.0012, up=None):
    """Grid of points (m, n, 3) with chart positions (m, n, 2) -> soup; sg = smoothing group per column of cells"""
    m, n, _ = G.shape
    T, U, S = [], [], []
    g = newsg(1)
    for i in range(m - 1):
        for j in range(n - 1):
            q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            k = (i + j) % 2
            for t in (((0, 1, 2), (0, 2, 3)) if k else ((0, 1, 3), (1, 2, 3))):
                T.append([G[q[a]] for a in t])
                U.append([uv[q[a]] for a in t])
                S.append((sg(i, j) if sg else 0))
    S = np.array(S)
    base = newsg(int(S.max()) + 2)
    s = tris(T, U, c, paint, 0, me, 0.0, 1.0, er)
    s.sg[:] = np.where(S < 0, -1, S + base)
    s = s.clean()
    if up is not None and (s.fn() @ np.asarray(up, float)).sum() < 0:
        s.flip()
    return s


def wing_pt(u, v, low=0.0):
    """left wing: u root -> tip, v front -> rear edge; low = 1 for the lower of the two sheets"""
    P = (SF + (SR - SF) * v) * (1 - u) + TIP * u
    P[1] += 0.0300 * math.sin(PI * u ** 0.85) - 0.0100 * u * u                # sheet springs up from the body and sinks to the tip
    k = 1 - abs(2 * v - 1)
    P[1] += (0.0052 * math.sin(PI * u / HU) if u < HU else 0.0040 * math.sin(PI * (u - HU) / (1 - HU))) * k ** 1.2                # fold down the middle
    P[1] += 0.0030 * math.sin(2 * PI * (1.35 * u + 0.15)) * v * v * math.sin(PI * u)
    P[2] += 0.0040 * math.sin(PI * u) * (2 * v - 1)
    if low:
        w = math.sin(PI * min(1.0, 0.08 + u * 0.95)) ** 0.6
        P[1] -= (0.0004 + 0.0034 * v ** 1.4) * w
        P[2] += 0.0016 * v * v * w
    return P


def spike(path, wid, dep, c, back, n=2, sgk=0, me=0.45, ex=(0.75, 0.75)):
    """Long folded point: V section whose fold runs along the path; wid = half opening, dep = depth of the V, back = direction from the fold to the open side,
    ex = how the sides open at the start and further on (1 = straight, less = round)"""
    G, uv = [], []
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    for p, w, d, l, b in zip(path, wid, dep, L, back):
        r, q = [], []
        e = np.interp(l / L[-1], [0, 0.45], ex)
        for x in np.linspace(-1, 1, 2 * n + 1):
            t = abs(x)
            r.append(p + b * d * t + V(math.copysign(1, x) * w * t ** e, 0, 0))
            q.append((l, x * math.hypot(w, d)))
        G.append(r)
        uv.append(q)
    return sheet(np.array(G), np.array(uv), c, sg=lambda i, j: 0 if j < n else 1, me=me, up=None)


def build():
    m, P = Model('PaperCrane'), {}
    inner, outer = [], []
    us = np.concatenate([np.linspace(0, HU, 6), np.linspace(HU, 1, 7)[1:]])
    vs = np.linspace(0, 1, 7)
    cw = chart(1.0)
    P['wingL'] = cw
    for low in (0, 1):
        G = np.array([[wing_pt(u, v, low) for v in vs] for u in us])
        uv = np.array([[((SF[0] - G[i, j, 0]), G[i, j, 2] + (0.0 if not low else -0.0016 * vs[j] ** 2)) for j in range(len(vs))] for i in range(len(us))])
        c = cw if not low else chart(0.55)
        for a, b, l in ((0, 6, inner), (5, len(us), outer)):
            s = sheet(G[a:b], uv[a:b], c, sg=lambda i, j: 0 if j < 3 else 1, up=(0, 1, 0) if not low else (0, -1, 0))
            l.append(s)
        if low:
            P['lowL'] = c

    def right(l, key):
        out = []
        for s in l:
            q = s.pick(slice(None))
            q = q.scale((-1, 1, 1))
            q.uv = q.uv * [-1, 1]
            k = 'wingR' if s.ch[0] == P['wingL'] else 'lowR'
            if k not in P:
                P[k] = chart(CH[s.ch[0]]['d'])
            q.ch[:] = P[k]
            q.sg = q.sg + 50000
            out.append(q)
        return join(out)
    inL, outL = join(inner), join(outer)
    inR, outR = right(inner, 0), right(outer, 1)

    # ---- body: two side panels with a little belly, the pyramid of the back between the wings
    body = []
    for sx in (-1, 1):
        G, uv = [], []
        for a in np.linspace(0, 1, 5):                                          # keel -> wing root
            r, q = [], []
            for b in np.linspace(0, 1, 7):
                p = (KF + (KR - KF) * b) * (1 - a) + (SF + (SR - SF) * b) * a
                bel = 0.0085 * math.sin(PI * a) * math.sin(PI * b) ** 0.8
                r.append(V(p[0] - bel, p[1], p[2]) * V(-sx if sx > 0 else 1, 1, 1) if sx > 0 else V(p[0] - bel, p[1], p[2]))
                q.append((p[2], a * 0.0560))
            G.append(r)
            uv.append(q)
        c = chart(0.9)
        body.append(sheet(np.array(G), np.array(uv), c, sg=lambda i, j: 0, up=(sx, 0, 0)))
        P['side%d' % sx] = c
    A = V(0, 0.0540, 0.0)
    cor = [SF, SF * V(-1, 1, 1), SR * V(-1, 1, 1), SR]
    c = chart(1.0)
    P['hump'] = c
    for i in range(4):
        a, b = cor[i], cor[(i + 1) % 4]
        G = np.array([[a + (b - a) * y + (A - (a + (b - a) * y)) * x + unit(np.cross(b - a, A - a)) * 0.0018 * math.sin(PI * x) * math.sin(PI * y) for y in np.linspace(0, 1, 4)] for x in (0, 0.34, 0.68, 1)])
        s = sheet(G, G[..., [0, 2]], c, sg=lambda i_, j_, k=i: k, up=(0, 1, 0))
        body.append(s)

    # ---- neck, head and tail
    n = 8
    t = np.linspace(0, 1, n)
    end = NECK + V(0, -0.0046, 0.0050)                                       # tucked into the fold of the head
    pth = np.array([KF * (1 - x) + end * x + V(0, -0.0060, -0.0140) * math.sin(PI * x) for x in t])
    d = unit(np.gradient(pth, axis=0))
    back = np.array([unit(np.cross(q, (1, 0, 0))) for q in d])
    back = np.where((back[:, 1:2] - back[:, 2:3] * -1) < 0, -back, back)
    back = np.array([b if b[2] > 0 else -b for b in back])
    c = chart(0.95)
    P['neck'] = c
    neck = spike(pth, 0.0090 - 0.0066 * t + 0.0014 * np.sin(PI * t), 0.0345 - 0.0255 * t, c, back, ex=(1.25, 0.75))
    o = V(0, 0.0052, 0.0088)
    pth = np.array([NECK + o + (BEAK - NECK - o) * x + V(0, 0.0035, 0) * math.sin(PI * x) for x in np.linspace(0, 1, 5)])
    q = np.linspace(0, 1, 5)
    c = chart(1.1)
    P['head'] = c
    head = spike(pth, 0.0060 * (1 - q) + 0.0003, 0.0170 * (1 - q) ** 0.9 + 0.0004, c, np.array([unit(V(0, -0.62, 0.72))] * 5))
    pth = np.array([KR * (1 - x) + TAIL * x + V(0, -0.0050, 0.0120) * math.sin(PI * x) for x in t])
    d = unit(np.gradient(pth, axis=0))
    back = np.array([unit(np.cross(q, (1, 0, 0))) for q in d])
    back = np.array([b if b[2] < 0 else -b for b in back])
    c = chart(0.95)
    P['tail'] = c
    tail = spike(pth, 0.0090 * (1 - t) + 0.0004 + 0.0014 * np.sin(PI * t), 0.0350 * (1 - t) ** 0.92 + 0.0005, c, back, ex=(1.25, 0.75))

    h = HU
    hinge = (SF + SR) / 2 * (1 - h) + TIP * h + V(0, 0.0300 * math.sin(PI * h ** 0.85) - 0.0100 * h * h, 0)
    m.node('PaperCrane')
    m.node('Core', 'PaperCrane', (0, 0, 0), thin=join(body))
    m.node('Wing.L', 'Core', (SF[0], SF[1], 0), thin=inL)
    m.node('WingTip.L', 'Wing.L', hinge, thin=outL)
    m.node('Wing.R', 'Core', (-SF[0], SF[1], 0), thin=inR)
    m.node('WingTip.R', 'Wing.R', hinge * V(-1, 1, 1), thin=outR)
    m.node('Neck', 'Core', KF, thin=neck)
    m.node('Head', 'Neck', NECK, thin=head)
    m.node('Tail', 'Core', KR, thin=tail)
    m.socket('Wake', 'Core', (0, 0, 0.0660))
    m.socket('Target', 'Core', (0, 0, 0))
    m.socket('RibbonStart', 'Tail', TAIL)
    clips(m)
    return m, P


def clips(m):
    X, Z = (1, 0, 0), (0, 0, 1)
    rz = lambda *a: [qrot(Z, x) for x in a]
    rx = lambda *a: [qrot(X, x) for x in a]

    def wings(ts, a, b):
        """a = lift of the inner wing, b = bend of the outer wing (degrees, up positive)"""
        return (('Wing.L', 'r', ts, rz(*[-x for x in a])), ('Wing.R', 'r', ts, rz(*a)), ('WingTip.L', 'r', ts, rz(*[-x for x in b])), ('WingTip.R', 'r', ts, rz(*b)))
    # the wing beat of the kit (0.96 s): slow down stroke, quick recovery; the tips follow late
    w = 2 * PI / 0.96
    ts = np.linspace(0, 0.96, 17)
    ph = w * ts - 0.45 * np.sin(w * ts)
    a = 6 + 30 * np.cos(ph)
    b = -4 + 21 * np.cos(ph - 1.05)
    m.clip('Flap', 0.96, *wings(ts, a, b), ('Core', 't', ts, [(0, -0.0170 * math.cos(p - 0.55), 0) for p in ph]), ('Core', 'r', ts, rx(*(2.2 * np.sin(ph)))),
           ('Neck', 'r', ts, rx(*(-3.0 * np.sin(ph - 0.3)))), ('Tail', 'r', ts, rx(*(4.0 * np.sin(ph - 0.7)))))
    # hanging in the air: gliding with small corrections
    w = 2 * PI / 3.2
    ts = np.linspace(0, 3.2, 17)
    m.clip('Idle', 3.2, *wings(ts, 5 + 5.5 * np.sin(w * ts), 2 + 5.0 * np.sin(w * ts - 0.9)), ('Core', 't', ts, [(0, 0.0100 * math.sin(w * x - 0.4), 0) for x in ts]),
           ('Core', 'r', ts, [qmul(qrot(Z, 2.2 * math.sin(w * x + 1.1)), qrot(X, 1.4 * math.sin(2 * w * x))) for x in ts]), ('Head', 'r', ts, rx(*(2.5 * np.sin(w * ts + 2.0)))), ('Tail', 'r', ts, rx(*(2.0 * np.sin(w * ts - 1.4)))))
    # landing: wings flare, two short beats, touch down, the paper settles; ends in the rest pose
    ts = [0, 0.14, 0.28, 0.42, 0.56, 0.68, 0.80, 0.94, 1.10, 1.30]
    a = [8, 40, 2, 34, -8, -13, 5, -4, 2, 0]
    b = [2, 8, 22, -6, 14, -9, 7, -4, 1.5, 0]
    m.clip('Land', 1.30, *wings(ts, a, b), ('Core', 't', [0, 0.28, 0.42, 0.62, 0.70, 0.80, 0.94, 1.30], [(0, y, 0) for y in (0.140, 0.082, 0.058, 0.0, -0.006, 0.003, 0, 0)]),
           ('Core', 'r', [0, 0.28, 0.50, 0.64, 0.78, 0.96, 1.30], rx(4, 11, 9, -3, 2.5, -0.8, 0)), ('Neck', 'r', [0, 0.40, 0.66, 0.82, 1.0, 1.30], rx(0, -7, 8, -3, 1, 0)), ('Tail', 'r', [0, 0.40, 0.68, 0.86, 1.06, 1.30], rx(0, 9, -9, 4, -1.5, 0)))
    # hit: a jolt, wings thrown up, one quick turn of the body (the kit's Score clip)
    ts = [0, 0.07, 0.19, 0.33, 0.46, 0.58]
    m.clip('Score', 0.58, *wings(ts, [0, 46, 24, -10, 4, 0], [0, -14, 26, 10, -4, 0]), ('Core', 't', ts, [(0, y, 0) for y in (0, 0.012, 0.050, 0.030, 0.006, 0)]),
           ('Core', 's', ts, [(s,) * 3 for s in (1, 0.90, 1.12, 1.05, 0.99, 1)]), ('Core', 'r', ts, [qmul(qrot((0, 1, 0), y), qrot(X, x)) for y, x in ((0, 0), (10, -8), (-14, 6), (8, -3), (-2, 1), (0, 0))]))


def leaf_squares(p, m, seed=0):
    """Squares of gold leaf laid edge over edge: (tone per square, overlap lines, holes and tears at the borders)"""
    u, v = p.at.UV[..., 0], p.at.UV[..., 1]
    ch = np.maximum(p.at.ch, 0)
    a = 0.16 + 0.35 * np.sin(ch * 12.9)
    x = (u * np.cos(a) + v * np.sin(a)) / LEAF + ch * 0.37
    y = (-u * np.sin(a) + v * np.cos(a)) / LEAF + ch * 0.61
    n = p.n3(0.0060, seed + 5, 3, m=m)
    x, y = x + 0.020 * n, y + 0.020 * p.n3(0.0060, seed + 6, 3, m=m)
    i, j = np.floor(x), np.floor(y)
    tone = np.modf(np.abs(np.sin(i * 127.1 + j * 311.7 + ch * 7.7)) * 43758.5)[0]
    d = np.minimum(np.minimum(x - i, i + 1 - x), np.minimum(y - j, j + 1 - y)) * LEAF
    return tone, d


def wrinkles(n=512, seed=17):
    """Tile with the creases of crumpled foil: long straight strokes that break and fork"""
    from PIL import Image, ImageDraw
    from scipy import ndimage as ndi
    rng = np.random.default_rng(seed)
    im = Image.new('L', (n * 2, n * 2), 0)
    d = ImageDraw.Draw(im)
    for _ in range(64):
        q, a, v = rng.uniform(0, 2 * n, 2), rng.uniform(0, 2 * PI), int(rng.uniform(70, 255))
        for _ in range(int(rng.integers(1, 5))):
            a += rng.normal(0, 0.55)
            e = q + rng.uniform(0.05, 0.22) * 2 * n * np.array([math.cos(a), math.sin(a)])
            for ox in (-2 * n, 0, 2 * n):
                for oy in (-2 * n, 0, 2 * n):
                    d.line([(q[0] + ox, q[1] + oy), (e[0] + ox, e[1] + oy)], fill=v, width=int(rng.integers(2, 5)))
            q = e
    x = ndi.gaussian_filter(np.asarray(im, np.float32) / 255, 1.1, mode='wrap')
    return x.reshape(n, 2, n, 2).mean((1, 3))


def paint(p, B):
    at, P = p.at, B['P']
    m = p.is_('leafp')
    n1, n2, n4 = p.n3(0.050, 1, 3, m=m), p.n3(0.011, 2, 4, m=m), p.n3(0.0026, 3, 3, m=m)
    # washi: long fibres in warm ivory pulp
    p.paper(m, (0.690, 0.505, 0.280), seed=1, fibre=1.3, wave=1.6, rough=0.80)
    fib = p.pic(tile('fibre'), 0.085, mask=m)
    # leaf: every square a little different, bright where two overlap, torn and rubbed at random places
    tone, d = leaf_squares(p, m, 10)
    over = np.clip(1.4 - np.abs(d - 0.0008) / 0.0011, 0, 1)
    gap = sm(0.45, 0.62, 0.42 * n2 + 0.38 * n4 + 0.30 * n1 + 0.36 * np.clip(1 - d / 0.0045, 0, 1)) + sm(0.42, 0.62, 0.55 * n4 + 0.35 * n2 + 0.15) * 0.65
    leaf = m * np.clip(1 - gap, 0, 1)
    col = c3(0.930, 0.545, 0.160) * (0.86 + 0.24 * tone + 0.10 * n1 + 0.07 * n2)[..., None]
    col = col * (1 + (c3(1.03, 0.86, 0.66) - 1) * sm(0.1, 0.9, 0.35 + 0.6 * n1 + 0.2 * (tone - 0.5))[..., None])                # redder clouds
    p.lay(leaf, col, 0.33 + 0.07 * n2 + 0.05 * n4 - 0.04 * tone, None, 0.95)
    p.lay(leaf * over, (0.985, 0.690, 0.280), 0.28, None, 0.45)
    # crumpled leaf: straight broken wrinkles, light on one side and dark on the other
    w1, w2 = p.pic(wrinkles(), 0.105, off=(0.2, 0.7), mask=m), p.pic(wrinkles(), 0.170, True, off=(0.6, 0.1), mask=m)
    w = np.clip(np.maximum(w1 * 0.75, w2) * np.clip(0.75 + 0.9 * n2, 0.1, 1.3), 0, 1)
    p.h += m * (-0.00022 * w + 0.00016 * n2 + 0.00032 * n1 + 0.00003 * fib)
    p.lay(leaf * w, (0.985, 0.710, 0.320), 0.30, None, 0.45)
    p.var(leaf * np.clip(blur(w, 0.0008 * at.k) * 1.7 - w, 0, 1), 0.86)
    # folds of the crane and of the steps before it, white where the leaf has broken
    for key in ('wingL', 'wingR', 'lowL', 'lowR'):
        sg = 1 if key.endswith('L') else -1
        cv = O.Canvas(at, P[key], 3)
        L = SF[0] - TIP[0]
        q = lambda x, z: (sg * x * L, z)
        z0, z1, zt = SF[2], SR[2], TIP[2]
        e = lambda u, v: q(u, (z0 + (z1 - z0) * v) * (1 - u) + zt * u + 0.0040 * math.sin(PI * u) * (2 * v - 1))
        fold = [([e(u, 0.5) for u in np.linspace(0, 1, 14)], 0.0016, 255), ([e(HU, 0), e(HU, 1)], 0.0011, 225), ([e(0.0, 0.0), e(HU, 1.0)], 0.0008, 150), ([e(0.0, 1.0), e(HU, 0.0)], 0.0008, 150), ([e(0.16, 0.0), e(0.16, 1.0)], 0.0007, 130),
                ([e(HU, 0.5), e(0.70, 0.0)], 0.0007, 110), ([e(HU, 0.5), e(0.74, 1.0)], 0.0007, 110)]
        for pts, w, v in fold:
            cv.stroke('f', np.array(pts), w, v=v, minpx=0.8)
        for v in (0.0, 1.0):
            cv.stroke('e', np.array([e(u, v) for u in np.linspace(0, 1, 16)]), 0.0030, minpx=1.2)
        f, ed = cv.get('f'), cv.get('e')
        p.h -= 0.00055 * blur(f, 0.0006 * at.k)
        brk = np.clip(0.35 + 0.85 * sm(-0.2, 0.5, n4 + 0.5 * n2), 0, 1)
        p.lay(f * brk, (0.800, 0.660, 0.440), 0.72, None, 0.72)
        p.var(np.clip(blur(f, 0.0016 * at.k) * 1.6 - f, 0, 1), 0.82)
        p.lay(ed * brk, (0.840, 0.690, 0.450), 0.70, None, 0.80)
    e = np.clip(1.35 - at.edge / (0.0012 * np.maximum(1 + 0.8 * n4, 0.05)), 0, 1) * m                                             # sharp folds of the mesh
    p.lay(e * np.clip(0.5 + 0.9 * n2, 0.1, 1), (0.820, 0.670, 0.440), 0.70, None, 0.75)
    for key in ('neck', 'tail', 'head'):
        c = at.ch == P[key]
        u, v = at.UV[..., 0][c], at.UV[..., 1][c]
        w = np.zeros_like(p.r)
        bn = np.clip((u / u.max() * 24).astype(int), 0, 23)
        mx = np.array([np.abs(v[bn == i]).max() if (bn == i).any() else 0 for i in range(24)])
        w[c] = np.clip(1.5 - (np.interp(u / u.max() * 24 - 0.5, np.arange(24), mx) - np.abs(v)) / 0.0011, 0, 1)
        p.lay(w * np.clip(0.55 + 0.8 * n4, 0.1, 1), (0.840, 0.690, 0.450), 0.70, None, 0.80)
    # traces of the hands: slightly dull spots
    s = p.pic(tile('smudge'), 0.12, mask=m)
    p.r += m * 0.10 * sm(0.45, 0.9, s)


def make():
    m, P = build()
    return dict(models=[m], sw=[], P=P, key='crane')


CAMS = {'art': ((-0.42, 0.26, -0.52), (0, 0.035, 0.0), 40), 'back': ((0.36, 0.30, 0.58), (0, 0.035, 0.0), 40), 'low': ((-0.30, -0.26, -0.44), (0, 0.03, 0.0), 42), 'near': ((-0.22, 0.14, -0.30), (-0.03, 0.055, -0.05), 42), 'top': ((0.02, 0.72, -0.10), (0, 0, 0), 44)}
SIZE = (512, 512)
MATS = {'std': dict(), 'thin': dict(sh='cloth', two=1, trans=0.50)}
