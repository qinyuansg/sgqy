"""Inkneedle: long gun whose barrel ends in a golden pen nib, with scope, ink jar, silk-wrapped grip and a stock with gold ginkgo leaves; and its dart."""
import math
import numpy as np
from ff_arms1 import *
import ff_arms1 as F
import ff_arms1_orn as O
from ff_arms1_paint import sm, gold_paint, fringe, blur, c3, tile
from ff_arms1_bell import petal
from ff import img, ph

PI = math.pi
AX = 0.0850                      # height of the barrel axis
RX = AX + 0.0150                 # axis of the receiver tube
SX = 0.2000                      # axis of the scope
RM = 0.0455                      # radius used for the drawing coordinates of the barrel
ZB0, ZB1 = -0.7160, -0.2900      # lacquered part of the barrel
JAR = V(-0.0760, 0, -0.4150)     # axis of the ink jar
MZ = -1.0500                     # tip of the nib
NR = -0.8340                     # root of the nib
TURN = 56                        # the slit of the nib looks up and a little to the left


def turn(prof, paint, y=AX, seg=18, x=0.0, **k):
    """Turned piece round the barrel or scope axis; prof = [(radius, z[, paint[, metal]])] from front to back"""
    k.setdefault('d', 1.0)
    return lathe(prof, paint, (x, y, 0), (0, 0, 1), seg, me=k.pop('me', 1.0), **k)


def on_barrel(q, n=12):
    """drawing coordinates (z, way up around the left side; 0 = bottom, PI RM = top) -> points on the facets of the barrel"""
    a = q[:, 1] / RM
    r = rad(q[:, 0])
    w = PI / n
    k = np.floor(a / w + 1e-6)
    f = a / w - k
    x0, y0, x1, y1 = np.sin(k * w), np.cos(k * w), np.sin((k + 1) * w), np.cos((k + 1) * w)
    return np.stack([-r * (x0 * (1 - f) + x1 * f), AX - r * (y0 * (1 - f) + y1 * f), q[:, 0]], 1)


def rad(z):
    t = np.clip((z - ZB0) / (ZB1 - ZB0), 0, 1)
    return 0.0415 + 0.0080 * t + 0.0012 * np.sin(t * PI)


def plum():
    """Gold branch along the barrel: (outlines that become metal, further drawing)"""
    mid = PI / 2 * RM
    main = [(-0.7120, mid - 0.0420), (-0.6750, mid - 0.0300), (-0.6350, mid - 0.0230), (-0.5950, mid - 0.0085), (-0.5530, mid + 0.0030), (-0.5200, mid - 0.0010), (-0.4850, mid - 0.0065), (-0.4450, mid - 0.0045), (-0.4120, mid - 0.0085)]
    a = O.branch(main, 0.0066, seed=61, twigs=9, bloom=(0.0070, 0.0095), nbloom=0, buds=0.8, tl=(0.012, 0.030))
    up = O.branch([(-0.5560, mid + 0.0040), (-0.5250, mid + 0.0180), (-0.4900, mid + 0.0310), (-0.4500, mid + 0.0370), (-0.4180, mid + 0.0480)], 0.0036, seed=62, twigs=6, bloom=(0.0055, 0.0075), nbloom=1, tl=(0.010, 0.026))
    low = O.branch([(-0.6420, mid - 0.0250), (-0.6000, mid - 0.0330), (-0.5550, mid - 0.0370), (-0.5000, mid - 0.0480)], 0.0030, seed=63, twigs=7, bloom=(0.0050, 0.0070), nbloom=0, buds=0.3, tl=(0.012, 0.030))
    big = [((-0.5400, mid + 0.0070), 0.0200, 0.25), ((-0.6800, mid + 0.0160), 0.0120, 1.0), ((-0.6270, mid + 0.0230), 0.0115, 2.0), ((-0.6620, mid - 0.0040), 0.0075, 0.4), ((-0.4560, mid - 0.0170), 0.0095, 0.8), ((-0.3650, mid + 0.0260), 0.0105, 1.5),
           ((-0.3300, mid - 0.0230), 0.0130, 0.3)]
    return a, up, low, big


def build():
    P = {}
    for n, w, h, p, d in (('gold_sw', 0.07, 0.020, 'gold', 0.8), ('brass_sw', 0.09, 0.024, 'brass', 0.8), ('bronze_sw', 0.09, 0.028, 'bronze', 0.8), ('hole_sw', 0.02, 0.02, 'hole', 0.5)):
        P[n] = swatch(n, w, h, p, d=d)
    for b_ in ('brass', 'bronze'):
        for i_, q_ in enumerate(strips(b_)):
            P['%s_strip%d' % (b_, i_)] = q_
    P['vb'] = swatch('vb', 0.0220, 0.0440, 'vb', d=1.8, wrap=True)
    P['fr'] = swatch('fr', 0.026, 0.085, 'fringe', d=1.9)
    m = Model('Inkneedle')
    body, thin = [], []

    # ---------------------------------------------------------------- collar and ferrules in front of the barrel
    fer = turn([(0.0262, NR + 0.030, 'hole', 0.0), (0.0280, NR - 0.0040, 'brass', 1.0), (0.0326, NR - 0.0092), (0.0368, NR - 0.0060), (0.0370, NR + 0.0015), (0.0340, NR + 0.0050, 'ferrule', 1.0), (0.0346, -0.7830, 'brass', 1.0),
                (0.0366, -0.7810), (0.0366, -0.7770), (0.0348, -0.7750, 'blued', 1.0), (0.0354, -0.7610, 'brass', 1.0), (0.0394, -0.7590), (0.0394, -0.7530), (0.0384, -0.7515, 'band', 1.0), (0.0392, -0.7270, 'brass', 1.0), (0.0426, -0.7245), (0.0428, -0.7180), (0.0400, -0.7150)],
               'brass', seg=18, sm=36, er=0.0009)
    body.append(fer)
    P['fer'] = fer
    # ---------------------------------------------------------------- barrel with the gold branch as inlay
    n = 12
    top = PI * RM
    a, up, low, big = plum()
    inl = [O.ribbon(p_[i], np.asarray(w_)[i]) for p_, w_, main in a.strokes[:1] for i in [np.unique(np.linspace(0, int(len(p_) * 0.86), max(4, len(p_) // 6)).round().astype(int))]]
    inl += [O.petals(c, r * 0.985, an) for c, r, an in big if r > 0.0110]
    out = [(ZB0, 0), (ZB1, 0)] + [(ZB1, top * j / n) for j in range(1, n)] + [(ZB1, top), (ZB0, top)] + [(ZB0, top * j / n) for j in range(n - 1, 0, -1)]
    lines = [np.array([(ZB0, top * j / n), (ZB1, top * j / n)]) for j in range(1, n)] + [np.array([(z, 0), (z, top)]) for z in (-0.505,)]
    w = panel(out, 'lacq', on_barrel, inlay=inl, inlay_paint='maki', d=1.0, mk=1.0, lines=lines, er=0.0007, simplify_to=0.0007)
    if w.fn()[:, 0].sum() > 0:
        w.flip()
    P['barrel'], P['plum'] = w.ch[0], (a, up, low, big)
    body += [w, mir(w)]
    # engraved ring
    body.append(turn([(0.0480, ZB1 - 0.0010), (0.0556, ZB1 + 0.0006), (0.0564, ZB1 + 0.0076), (0.0538, ZB1 + 0.0094, 'band', 1.0), (0.0538, -0.2540, 'brass', 1.0), (0.0564, -0.2522), (0.0556, -0.2452), (0.0440, -0.2436)],
                     'brass', seg=26, sm=36, er=0.0011))

    # ---------------------------------------------------------------- receiver: bronze tube over the wooden fore-end
    tube = turn([(0.0385, -0.2450, 'bronze', 1.0), (0.0385, -0.1000, 'brass', 1.0), (0.0416, -0.0988), (0.0416, -0.0792), (0.0380, -0.0780, 'bronze', 1.0), (0.0372, -0.0680), (0.0345, -0.0665), (0.0268, -0.0665, 'hole', 0.0), (0.0268, -0.0900)],
                'bronze', RX, 20, sm=36)
    body.append(tube)
    P['tube'] = tube.ch[0]
    rail = [[(sx * 0.0130, y, z) for sx, y in ((-1, 0.1350), (1, 0.1350), (1, 0.1480), (-1, 0.1480))] for z in (-0.3100, -0.1060)]
    rl = outward(loft(rail, 'bronze', hard=range(4), me=1.0, d=0.9, er=0.0012, cuts=(0,)))
    P['rail'] = rl.ch[0]
    body.append(rl)
    f = outward(loft([[(sx * 0.0150, y, z) for sx, y in ((-1, 0.1300), (1, 0.1300), (1, 0.1405), (-1, 0.1405))] for z in (-0.2440, -0.1010)], 'bronze', me=1.0, strip='bronze', seed=3))
    body.append(f)

    # ---------------------------------------------------------------- stock: fore-end, silk-wrapped grip, butt
    def sect(z, yt, yb, w_, e=2.6, k=14, lean=0.0):
        a_ = np.arange(k) / k * 2 * PI
        c, s = np.cos(a_), np.sin(a_)
        q = (np.abs(c) ** e + np.abs(s) ** e) ** (-1 / e)
        y = (yt + yb) / 2 + s * q * (yt - yb) / 2
        return np.stack([c * q * w_, y, z + (y - (yt + yb) / 2) * lean], 1)
    fe = [(-0.2460, 0.1020, 0.0330, 0.0405), (-0.2050, 0.1020, 0.0340, 0.0405), (-0.1300, 0.1020, 0.0345, 0.0398), (-0.0850, 0.1010, 0.0330, 0.0385), (-0.0560, 0.0990, 0.0270, 0.0345), (-0.0250, 0.0920, 0.0150, 0.0290)]
    s = outward(loft([sect(z, yt, yb, w_, 3.4, 12) for z, yt, yb, w_ in fe], 'wood', d=0.95, er=0.0, cuts=(3,), caps=(True, False), mk=0.6))
    P['fore'] = s.ch[0]
    P['fside'] = {k_: F.Side(s, k_) for k_ in (-1, 1)}
    body.append(s)
    bt = [(-0.0330, 0.0905, 0.0230, 0.0262), (0.0000, 0.0838, 0.0040, 0.0232), (0.0200, 0.0770, -0.0100, 0.0215), (0.0450, 0.0690, -0.0200, 0.0212), (0.0640, 0.0720, -0.0255, 0.0215), (0.0850, 0.0880, -0.0300, 0.0225), (0.1050, 0.1040, -0.0370, 0.0238), (0.1350, 0.1150, -0.0505, 0.0250), (0.1750, 0.1220, -0.0690, 0.0258), (0.2250, 0.1275, -0.0890, 0.0258), (0.2600, 0.1295, -0.0995, 0.0250)]
    s = outward(loft([sect(z, yt, yb, w_, 2.35, 16) for z, yt, yb, w_ in bt], 'wood', d=0.95, er=0.0, cuts=(4,), caps=(False, False), mk=0.6))
    P['butt'] = s.ch[0]
    body.append(s)
    P['side'] = {k_: F.Side(s, k_) for k_ in (-1, 1)}                # finds points on the wood under a drawing
    lo_ = lambda q: [(z, 0.0700 - (0.0700 - y) * 1.13) for z, y in q]                         # the drawing fills the height of the butt
    leaves = [((0.2360, 0.0700), 0.0415, 0.18), (lo_([(0.1920, 0.0300)])[0], 0.0480, 0.22), (lo_([(0.2300, 0.0030)])[0], 0.0445, 0.05)]
    P['leaves'] = leaves
    P['stems'] = [spline([(0.2360, 0.0700), (0.2405, 0.0520), (0.2420, 0.0300), (0.2400, 0.0050), (0.2395, -0.0220), (0.2450, -0.0480), (0.2490, -0.0570)], 5), spline([(0.1920, 0.0300), (0.1985, 0.0060), (0.2100, -0.0150), (0.2260, -0.0330), (0.2420, -0.0480)], 5),
                  spline([(0.2300, 0.0030), (0.2310, -0.0090), (0.2345, -0.0230), (0.2400, -0.0360)], 5)]
    P['stems'] = [np.array(lo_(q)) for q in P['stems']]
    P['bud'] = tuple(lo_([(0.2390, -0.0440), (0.2480, -0.0080)]))                # the folded young leaf beside the main stem
    lv = []
    for i, (c, r, an) in enumerate(leaves):
        o = simplify(O.ginkgo(c, r, an, i)[0], 0.00050)
        sd = P['side'][-1]
        g = panel(o, 'leafgold', sd.to3d(0.0004), d=1.15, me=1.0, er=0.0005, lines=sd.edges(o.min(0), o.max(0)))
        if g.fn()[:, 0].sum() > 0:
            g.flip()
        P['leaf%d' % i] = g.ch[0]
        lv += [g, mir(g)]
    body += lv
    # brass butt plate
    z, yt, yb, w_ = bt[-1]
    pl = [sect(z - 0.0010, yt, yb, w_, 2.35, 16)] + [sect(z + dz, yt + g, yb - g, w_ + g, 2.35, 16) for dz, g in ((-0.0005, 0.0032), (0.0135, 0.0034), (0.0195, 0.0006), (0.0212, -0.0070))]
    body.append(outward(loft(pl, 'butt', me=1.0, d=0.8, cuts=(4,), caps=(False, True), sm_len=50, er=0.0014)))
    # grip lobe: bands of silk wound steeply down and round it, the front edge of each lies on the one before
    fr = np.array([(0.0290, -0.0630), (0.0205, -0.0520), (0.0110, -0.0420), (-0.0010, -0.0325), (-0.0155, -0.0225), (-0.0305, -0.0140), (-0.0440, -0.0065), (-0.0560, 0.0060)])        # front of the lobe: y, z
    bk = np.array([(0.0965, -0.0330), (0.0880, 0.0010), (0.0720, 0.0290), (0.0480, 0.0480), (0.0200, 0.0590), (-0.0080, 0.0630), (-0.0330, 0.0620), (-0.0510, 0.0530)])                 # and its back
    wid = np.array([0.0340, 0.0312, 0.0276, 0.0264, 0.0262, 0.0256, 0.0245, 0.0218])
    NB, PB = 6, 4                                                   # bands, points across a band
    jit = np.random.default_rng(12)
    cut_ = np.cumsum(np.r_[0, 1 + jit.uniform(-0.16, 0.16, NB)])
    cut_ = cut_ / cut_[-1] * 2 * PI
    hgt = jit.uniform(0.0030, 0.0046, NB)
    rg = []
    for t_ in (0.0, 0.4, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0):
        i_ = np.arange(len(fr))
        f_, b_ = (np.array([np.interp(t_, i_, q_[:, k_]) for k_ in (0, 1)]) for q_ in (fr, bk))
        ln = np.linalg.norm(b_ - f_)
        d_, c = (b_ - f_) / ln, (b_ + f_) / 2
        ex = float(np.interp(t_, [0, 1, 2.6], [3.4, 3.0, 2.25]))
        ring = []
        for j_ in range(NB):
            for x_ in np.linspace(0.03, 0.965, PB):
                th_ = math.radians(102 + 15 * t_) + cut_[j_] + x_ * (cut_[j_ + 1] - cut_[j_]) + 0.05 * math.sin(1.9 * t_ + 2.1 * j_)
                g = 0.0004 + hgt[j_] * x_ ** 0.8 * (1 + 0.18 * math.sin(2.3 * t_ + j_ * 1.7)) if t_ else -0.0042
                c_, s_ = math.cos(th_), math.sin(th_)
                q = (abs(c_) ** ex + abs(s_) ** ex) ** (-1 / ex)
                r_ = s_ * q * (ln / 2 + g)
                ring.append((c_ * q * (np.interp(t_, i_, wid) + g), c[0] + r_ * d_[0], c[1] + r_ * d_[1]))
        rg.append(np.array(ring))
    e = rg[-1].mean(0)
    rg += [(rg[-1] - e) * [0.80, 0.86, 0.82] + e + V(0, -0.0064, 0.0016), (rg[-1] - e) * [0.42, 0.50, 0.46] + e + V(0, -0.0100, 0.0026)]
    R_ = np.array(rg)
    P['silkv'] = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R_, axis=0), axis=2).mean(1))])
    cu = np.concatenate([np.zeros((len(R_), 1)), np.cumsum(np.linalg.norm(np.roll(R_, -1, 1) - R_, axis=2), 1)], 1)
    P['silku'] = cu - cu[:, -1:] / 2                                # where every point of a ring lies in the picture
    P['turns'] = (NB, PB)
    s = loft(rg, 'silk', d=1.0, er=0.0010, cuts=(0,), hard=[k_ for j_ in range(NB) for k_ in (j_ * PB, j_ * PB + PB - 1)], caps=(False, True), sm_len=60)
    if (s.fn() * (s.p.mean(1) - V(0, 0.02, 0.008))).sum() < 0:
        s.flip()
    P['silk'] = s.ch[0]
    body.append(s)

    # ---------------------------------------------------------------- trigger guard and trigger
    pth = spline([(0.0360, -0.1840), (0.0120, -0.1850), (-0.0100, -0.1720), (-0.0230, -0.1450), (-0.0235, -0.1150), (-0.0120, -0.0880), (0.0080, -0.0740), (0.0330, -0.0680)], 2)
    t = unit(np.gradient(pth, axis=0))
    nn = np.stack([t[:, 1], -t[:, 0]], 1)
    hh = np.interp(np.linspace(0, 1, len(pth)), [0, 0.22, 0.55, 0.80, 1], [0.0048, 0.0040, 0.0033, 0.0038, 0.0050])                                      # a stout forged bow, thicker where it meets the stock
    nn = nn * np.sign(((pth - pth.mean(0)) * nn).sum(1).mean())
    s = outward(loft([[(sx * 0.0080, p_[0] + k_[0] * h * e, p_[1] + k_[1] * h * e) for sx, e in ((-1, -0.55), (1, -0.55), (1, 1.35), (-1, 1.35))] for p_, k_, h in zip(pth, nn, hh)], 'bronze', me=1.0, strip='bronze', caps=(False, False), seed=2))
    body.append(s)
    pth = spline([(0.0420, -0.1160), (0.0230, -0.1120), (0.0060, -0.1150), (-0.0080, -0.1260)], 2)
    t = unit(np.gradient(pth, axis=0))
    nn = np.stack([t[:, 1], -t[:, 0]], 1)
    hh = np.linspace(0.0050, 0.0021, len(pth))
    trg = outward(loft([[(sx * 0.0042, p_[0] + k_[0] * h * e, p_[1] + k_[1] * h * e) for sx, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p_, k_, h in zip(pth, nn, hh)], 'brass', me=1.0, strip='brass', caps=(False, True), seed=4))

    # ---------------------------------------------------------------- scope
    sc = [turn([(0.0425, -0.3700, 'hole', 0.0), (0.0425, -0.3860, 'bronze', 1.0), (0.0445, -0.3980, 'brass', 1.0), (0.0476, -0.4015), (0.0506, -0.3985), (0.0500, -0.3930), (0.0482, -0.3910, 'band', 1.0), (0.0482, -0.3560, 'brass', 1.0), (0.0500, -0.3545), (0.0500, -0.3490),
                (0.0454, -0.3470, 'tubew', 0.0), (0.0438, -0.3240), (0.0326, -0.2690), (0.0290, -0.2460), (0.0286, -0.2340)], 'brass', SX, 22, sm=36, er=0.0009, mk=0.7),
          turn([(0.0286, -0.2360, 'tubew', 0.0), (0.0286, -0.1300), (0.0312, -0.0980, 'brass', 1.0), (0.0338, -0.0966), (0.0338, -0.0930), (0.0326, -0.0915, 'band', 1.0), (0.0326, -0.0660, 'brass', 1.0), (0.0344, -0.0645), (0.0342, -0.0580), (0.0292, -0.0565, 'hole', 0.0), (0.0276, -0.0680)], 'tubew', SX, 18, sm=36, er=0.0009, mk=0.7)]
    P['scope'] = [int(c) for s in sc for c in np.unique(s.ch)]
    # lenses: slightly domed discs
    ln = turn([(0.0, -0.3800), (0.0215, -0.3780), (0.0428, -0.3705)], 'lens', SX, 20, me=0.0, d=1.2, sm=100)
    P['lens'] = ln.ch[0]
    oc = lathe([(0.0280, 0.0), (0.0150, 0.0030), (0.0, 0.0040)], 'ocular', (0, SX, -0.0690), (0, 0, 1), 18, me=0.0, d=1.2, sm=100)
    P['ocular'] = oc.ch[0]
    sc += [ln, oc]
    # clamps: ring, post, foot with a bolt
    for z in (-0.2350, -0.1500):
        sc.append(turn([(0.0282, z - 0.0085), (0.0322, z - 0.0080), (0.0322, z + 0.0080), (0.0282, z + 0.0085)], 'bronze', SX, 16, strip='bronze', seed=int(-z * 1e3), sm=40))
        for sx in (-1, 1):
            post = [[(sx * x0, y, z - w2), (sx * x1, y, z - w2), (sx * x1, y, z + w2), (sx * x0, y, z + w2)] for y, x0, x1, w2 in ((0.1390, 0.0100, 0.0215, 0.0090), (0.1500, 0.0100, 0.0215, 0.0090), (0.1540, 0.0080, 0.0185, 0.0080), (0.1760, 0.0080, 0.0185, 0.0080))]
            sc.append(outward(loft(post, 'bronze', me=1.0, strip='bronze', caps=(True, False), seed=int(-z * 1e3) + sx)))
            sc.append(lathe([(0.0062, 0.0), (0.0058, 0.0026), (0.0, 0.0036)], 'brass', (sx * 0.0212, 0.1448, z), (sx, 0, 0), 7, me=1.0, sw='brass_sw', seed=5, sm=40))
            sc.append(outward(loft([[(sx * (0.0318 + g), SX + y, z - w2), (sx * (0.0318 + g), SX + y, z + w2)] + [(sx * 0.0300, SX + y, z + w2), (sx * 0.0300, SX + y, z - w2)] for y, g, w2 in ((-0.0070, 0.0036, 0.0062), (0.0070, 0.0036, 0.0062))], 'brass', me=1.0, strip='brass', caps=(True, True), seed=6)))
    # turret on top, blossom medallion on the side
    sc.append(lathe([(0.0165, 0.0, 'bronze', 1.0), (0.0165, 0.0100, 'brass', 1.0), (0.0192, 0.0112), (0.0196, 0.0130, 'knurl', 1.0), (0.0196, 0.0210, 'brass', 1.0), (0.0182, 0.0230), (0.0135, 0.0222), (0.0, 0.0222)], 'brass', (0, SX + 0.0240, -0.1925), (0, 1, 0), 14, me=1.0, d=1.0, sm=35))
    for sx in (-1, 1):
        r_ = lathe([(0.0178, 0.0, 'brass', 1.0), (0.0170, 0.0056, 'rose', 1.0), (0.0, 0.0060)], 'brass', (sx * 0.0262, SX - 0.0010, -0.1925), (sx, 0, 0), 14, me=1.0, d=1.2, sm=40)
        P['rose%d' % sx] = r_.ch[-1]
        sc.append(r_)
        sc.append(dome(0.0038, 0.0030, 'gold', (sx * 0.0320, SX - 0.0010, -0.1925), (sx, 0, 0), 7, 1, sw='gold_sw', seed=4, me=1.0))
    body += sc

    # ---------------------------------------------------------------- ink jar on the left side
    j = lambda prof, paint, seg, **k: lathe(prof, paint, JAR, (0, -1, 0), seg, **dict(dict(me=1.0, d=1.0, sm=34), **k))
    jar = [j([(0.0, -0.0920, 'brass', 1.0), (0.0236, -0.0912), (0.0245, -0.0790), (0.0192, -0.0745, 'bronze', 1.0), (0.0192, -0.0560, 'brass', 1.0), (0.0330, -0.0505, 'lid', 1.0), (0.0405, -0.0430, 'brass', 1.0), (0.0446, -0.0408), (0.0440, -0.0352, 'lid', 1.0), (0.0524, -0.0245, 'brass', 1.0),
              (0.0588, -0.0205), (0.0588, -0.0092), (0.0530, -0.0070)], 'brass', 20, er=0.0011, sm=40)]
    gl = j([(0.0500, -0.0085), (0.0546, -0.0030), (0.0558, 0.0050), (0.0558, 0.0610), (0.0490, 0.0730)], 'glass', 20, me=0.55, sm=100)
    P['glass'] = gl.ch[0]
    jar.append(gl)
    ink = j([(0.05615, 0.0280), (0.05615, 0.0610), (0.0546, 0.0690), (0.0480, 0.0735)], 'ink', 20, me=0.0, sm=100)
    P['ink'] = ink.ch[0]
    # lotus: a cup of pointed petals and a second row between them
    lot = lambda n_, dep_: (lambda a_, i: 1.0)
    N = 9
    for row, (r0, r1, y0, y1, tip, ph0) in enumerate(((0.0655, 0.0395, 0.0530, 0.0885, 0.0150, 0.0), (0.0628, 0.0395, 0.0510, 0.0885, 0.0140, PI / N))):
        rings = []
        k = N * 4
        a_ = ph0 + np.arange(k) / k * 2 * PI
        c_ = np.abs(((a_ - ph0) * N / (2 * PI) + 0.5) % 1 - 0.5) * 2                 # 0 middle of a petal, 1 between two
        for t_ in ((0.0, 0.32, 0.68, 1.0) if not row else (0.35, 1.0)):
            y = y1 + (y0 + tip * c_ ** 1.6 - tip * 0.35 - y1) * t_
            r = r1 + (r0 - r1) * np.sin(min(t_, 1) * PI / 2) ** 0.75 + 0.0030 * (1 - c_ ** 2) * math.sin(PI * min(1, t_ * 0.8 + 0.1)) + 0.0014 * t_ ** 3
            r = r - (0.0014 if row else 0.0)
            rings.append(np.stack([JAR[0] + np.sin(a_) * r, JAR[1] - y, JAR[2] + np.cos(a_) * r], 1))
        q = loft(rings, 'lotus', me=1.0, d=1.0 if not row else 0.7, caps=(False, False), er=0.0008)
        if (q.fn() * (q.p.mean(1) - JAR) * [1, 0, 1]).sum() < 0:
            q.flip()
        P['lotus%d' % row] = q.ch[0]
        jar.append(q)
        q = loft([rings[1 - row], rings[-1]], 'bronze', me=1.0, sw='bronze_sw', caps=(False, False), seed=5)          # inside of the petals, seen from above
        q.p = q.p - unit((q.p - JAR) * [1, 0, 1]) * 0.0004
        jar.append(q.flip() if (q.fn() * (q.p.mean(1) - JAR) * [1, 0, 1]).sum() > 0 else q)
    jar.append(j([(0.0400, 0.0870, 'brass', 1.0), (0.0345, 0.0905), (0.0350, 0.0945), (0.0388, 0.0970), (0.0372, 0.1020), (0.0, 0.1025)], 'brass', 16, d=0.7))
    # straps from the lid to the lotus
    for i, an in enumerate((205, 325, 85)):
        an = math.radians(an)
        u, v = V(math.sin(an), 0, math.cos(an)), V(math.cos(an), 0, -math.sin(an))
        prof = [(0.0480, 0.0280), (0.0572, 0.0250), (0.0622, 0.0160), (0.0616, 0.0030), (0.0590, -0.0080), (0.0584, -0.0640)]
        t = unit(np.gradient(np.array(prof), axis=0))
        rg = []
        for (r, y), tt in zip(prof, t):
            nr = np.array([-tt[1], tt[0]]) * (1 if i >= 0 else 1)
            o_, i_ = np.array([r, y]) - nr * -0.0014, np.array([r, y]) - nr * 0.0014
            w2 = 0.0056
            rg.append([JAR + u * o_[0] + V(0, o_[1], 0) - v * w2, JAR + u * o_[0] + V(0, o_[1], 0) + v * w2, JAR + u * i_[0] + V(0, i_[1], 0) + v * w2, JAR + u * i_[0] + V(0, i_[1], 0) - v * w2])
        jar.append(outward(loft(rg, 'bronze', me=1.0, strip='bronze', caps=(True, True), seed=i)))
    # arm from the lid to the ring
    arm = [[(JAR[0] + dx, 0.0850 + s_ * h, z) for dx, s_ in ((-0.0045, -1), (0.0045, -1), (0.0045, 1), (-0.0045, 1))] for z, h in ((JAR[2] - 0.004, 0.0060), (-0.3500, 0.0062))]
    arm.append([(x, 0.0850 + s_ * 0.0062, z) for x, s_, z in ((-0.0610, -1, -0.2900), (-0.0520, -1, -0.2900), (-0.0520, 1, -0.2900), (-0.0610, 1, -0.2900))])
    body.append(outward(loft(arm, 'bronze', me=1.0, strip='bronze', caps=(True, True), seed=8)))
    ear = np.array([(0.0230 * math.cos(a_), 0.0170 * math.sin(a_)) for a_ in np.linspace(0, PI, 11)])
    e_ = plate(np.vstack([ear, [(-0.0230, -0.0040), (0.0230, -0.0040)]]), 0.0060, 'brass', rim=0.0, side='brass_sw', d=0.9, me=1.0, er=0.0010)
    body.append(e_.frame((JAR[0] - 0.0100, 0.0935, JAR[2]), (0, 0, 1), (0, 1, 0), (-1, 0, 0)))
    body.append(dome(0.0046, 0.0030, 'gold', (JAR[0] - 0.0130, 0.1020, JAR[2]), (-1, 0, 0), 8, 2, sw='gold_sw', seed=3, me=1.0))

    # ---------------------------------------------------------------- tassel on a rail under the barrel
    rz = -0.5050
    body.append(outward(loft([[(sx * 0.0070, y, z) for sx, y in ((-1, y0), (1, y0), (1, 0.0470), (-1, 0.0470))] for z, y0 in ((-0.5900, 0.0430), (-0.5800, 0.0340), (-0.4750, 0.0310), (-0.4650, 0.0400))], 'bronze', me=1.0, strip='bronze', caps=(True, True), seed=9)))
    body.append(torus(0.0072, 0.0019, 'brass', (0, 0.0275, rz), (1, 0, 0), 10, 5, me=1.0, sw='brass_sw', seed=2))
    o = V(0, 0.0215, rz)
    ts = [cord(spline([o + V(0.0050, 0.0010, 0), o + V(0.0015, -0.0080, 0), o + V(0, -0.0280, 0)], 2), 0.0042, 'vb', 5), cord(np.array([o + V(-0.0050, 0.0010, 0), o + V(-0.0015, -0.0080, 0), o + V(0, -0.0200, 0)]), 0.0036, 'vb', 5)]
    b = o + V(0, -0.0250, 0)
    ts.append(lathe([(0.0060, 0.0), (0.0105, 0.0020), (0.0118, 0.0060), (0.0108, 0.0170), (0.0118, 0.0190), (0.0120, 0.0230), (0.0108, 0.0250)], 'gold', b, (0, -1, 0), 10, me=1.0, d=1.1, sm=45))
    P['cuff'] = ts[-1].ch[0]
    c, w_, h = F.SW['fr']
    y0 = b[1] - 0.0235
    ts.append(lathe([(0.0100, 0.0), (0.0135, 0.020), (0.0180, 0.060), (0.0220, 0.100), (0.0, 0.101)], 'fringe', V(0, y0, rz), (0, -1, 0), 10, sw='fr', seed=5, sm=80))
    rng = np.random.default_rng(12)
    th = []
    for i in range(24):
        a_ = 2 * PI * (i + rng.uniform(-0.25, 0.25)) / 24
        l, sp = rng.uniform(0.104, 0.113), rng.uniform(0, 0.007)
        u, v_ = V(math.cos(a_), 0, math.sin(a_)), V(-math.sin(a_), 0, math.cos(a_))
        sw_ = rng.normal(0, 0.0035)
        pth = [V(0, y0 - l * q_, rz) + u * r + v_ * k_ + V(0, 0, -0.0060 * q_ ** 2) for q_, r, k_ in ((0.02, 0.0108, 0), (0.42, 0.0172, sw_ * 0.4), (0.80, 0.0226 + sp * 0.5, sw_), (1.0, 0.0246 + sp, -sw_ * 0.4))]
        x0 = rng.uniform(0, w_ - 0.0085)
        th.append(ribbon3(pth, [0.0052, 0.0082, 0.0084, 0.0066], v_, (x0, x0 + 0.0080, h, h * 0.02), c, 'fringe'))
    th = join(th)
    th.inst[:] = 1

    # ---------------------------------------------------------------- violet silk band round the receiver, blossom clasp, cord to the jar
    zb = -0.2120
    pts = []
    for i in range(17):
        a_ = 2 * PI * i / 16 - PI / 2
        c_, s_ = math.cos(a_), math.sin(a_)
        q = (abs(c_) ** 2.6 + abs(s_) ** 2.6) ** (-1 / 2.6)
        pts.append((c_ * q * 0.0412, 0.0858 + s_ * q * 0.0535))
    pts = np.array(pts)
    for dz, r in ((-0.0115, 0.0072), (0.0, 0.0078), (0.0115, 0.0072)):
        path = np.array([(x, y, zb + dz + 0.0012 * math.sin(5 * i + 90 * dz)) for i, (x, y) in enumerate(pts)])
        body.append(wrapcord(path, lambda p_: np.stack([p_[:, 0], p_[:, 1] - 0.0858, 0 * p_[:, 2]], 1), r, 'vb', seg=2, spread=84, phase=dz * 40))
    cl = lathe([(0.0166, 0.0, 'gold', 1.0), (0.0158, 0.0050, 'rose', 1.0), (0.0, 0.0056)], 'gold', (-0.0472, 0.0820, zb), (-1, 0, 0), 16, me=1.0, d=1.2, sm=40)
    P['clasp'] = cl.ch[-1]
    body += [cl, dome(0.0044, 0.0034, 'gold', (-0.0525, 0.0820, zb), (-1, 0, 0), 7, 2, sw='gold_sw', seed=8, me=1.0)]
    cd = spline([(-0.0300, 0.0330, zb + 0.004), (-0.0330, 0.0100, zb - 0.004), (-0.0360, -0.0140, zb - 0.030), (-0.0420, -0.0330, zb - 0.080), (-0.0560, -0.0420, zb - 0.128), (-0.0660, -0.0440, zb - 0.142)], 3)
    cd = resample(cd, 21)
    t_ = unit(np.gradient(cd, axis=0))
    s_ = unit(np.cross(t_, (0, 1, 0)))
    v_ = np.cross(s_, t_)
    ph = np.linspace(0, 5.0 * PI, 21)
    for o_ in (0, PI):
        q = cd + (s_ * np.cos(ph + o_)[:, None] + v_ * np.sin(ph + o_)[:, None]) * (0.0040 + 0.0008 * np.cos(2 * ph))[:, None]
        body.append(cord(q, 0.0040, 'vb', 4, phase=o_ * 0.01))
    # lever on the left side of the fore-end
    x = -0.0400
    lev = [[(x - 0.0010, y - h, z), (x - 0.0052, y - h * 0.6, z), (x - 0.0052, y + h * 0.6, z), (x - 0.0010, y + h, z)] for z, y, h in ((-0.1950, 0.0790, 0.0030), (-0.1500, 0.0780, 0.0036), (-0.1180, 0.0785, 0.0048), (-0.1060, 0.0790, 0.0074), (-0.0960, 0.0790, 0.0070), (-0.0900, 0.0790, 0.0020))]
    body.append(outward(loft(lev, 'brass', me=1.0, strip='brass', caps=(True, True), seed=11)))
    body.append(lathe([(0.0066, 0.0), (0.0066, 0.0040), (0.0050, 0.0056), (0.0, 0.0060)], 'gold', (x - 0.0040, 0.0790, -0.1010), (-1, 0, 0), 9, me=1.0, sw='gold_sw', seed=12, sm=40))

    # ---------------------------------------------------------------- nib with its feed (own node; the slit is turned towards the shooter's side)
    U = np.array([0.0, 0.12, 0.25, 0.35, 0.42, 0.475, 0.53, 0.60, 0.69, 0.79, 0.89, 0.975])                                  # root -> tip
    HW = np.array([0.0258, 0.0261, 0.0280, 0.0315, 0.0347, 0.0361, 0.0344, 0.0288, 0.0206, 0.0130, 0.0073, 0.0032])       # half width seen from above
    ARC = np.interp(U, [0, 0.20, 0.47, 0.70, 1], [84, 78, 60, 46, 32])                                                                    # half angle of the bent sheet
    P['nib_hw'] = (U, HW / np.sin(np.radians(ARC)) * np.radians(ARC))
    K = 10

    def sheet(g):
        rg = []
        for u, hw, ar in zip(U, HW, ARC):
            a_ = np.radians(np.linspace(-ar, ar, K + 1))
            R = hw / math.sin(math.radians(ar))
            y = R * np.cos(a_) - R * math.cos(math.radians(ar))
            yb_ = float(np.interp(u, [0, 0.20, 0.47, 0.70, 1.0], [0.0020, 0.0035, 0.0020, 0.0010, 0.0000]))
            rg.append(np.stack([R * np.sin(a_) * (1 + g / R), AX + yb_ + y + g * np.cos(a_) + 0.0, np.full(K + 1, NR + 0.012 + (MZ - NR - 0.012) * u)], 1))
        return rg
    o1, i1 = sheet(0.0), sheet(-0.0014)
    nb = loft(o1, 'nib', closed=False, me=1.0, d=1.25, er=0.0008)
    if nb.fn()[:, 1].sum() < 0:
        nb.flip()
    P['nib'] = nb.ch[0]
    inn = loft([r[::5] for r in i1], 'nibin', closed=False, me=1.0, d=0.5, er=0.0005)
    if inn.fn()[:, 1].sum() > 0:
        inn.flip()
    ed = []
    for side in (0, -1):
        q = loft([[a_[side], b_[side]] for a_, b_ in zip(o1, i1)], 'gold', closed=False, me=1.0, sw='gold_sw', seed=1 - side)
        if (q.fn()[:, 0].sum() > 0) != (side == -1):
            q.flip()
        ed.append(q)
    tipz = NR + 0.012 + (MZ - NR - 0.012) * U[-1]
    yt = o1[-1][K // 2][1]
    pt = lathe([(0.0, 0.0), (0.0024, -0.0008), (0.0031, -0.0030), (0.0026, -0.0056), (0.0012, -0.0080)], 'gold', (0, yt - 0.0014, MZ), (0, 0, -1), 8, me=1.0, sw='gold_sw', seed=2, sm=100)
    if (pt.fn() * (pt.p.mean(1) - V(0, yt - 0.0014, MZ + 0.004))).sum() < 0:
        pt.flip()
    fd = []
    for u, r in ((0.0, 0.0205), (0.34, 0.0205), (0.48, 0.0185), (0.64, 0.0112), (0.80, 0.0052), (0.88, 0.0020)):
        z = NR + 0.030 + (MZ - NR - 0.030) * u
        a_ = np.linspace(PI, 2 * PI, 8)
        yy = AX + 0.0040
        fd.append(np.stack([np.cos(a_) * r, yy + np.sin(a_) * r * 0.92, np.full(8, z)], 1))
    fd = loft(fd, 'feed', closed=False, d=0.7, er=0.0006)
    if fd.fn()[:, 1].sum() > 0:
        fd.flip()
    cone = turn([(0.0, NR - 0.0022), (0.0250, NR - 0.0012), (0.0262, NR + 0.0300)], 'feed', seg=14, me=0.0, d=0.6)
    nib = join(nb, inn, ed, pt, fd, cone)
    nib = nib.rot((0, 0, 1), TURN, (0, AX, 0))

    # ---------------------------------------------------------------- bolt: rear plug with knob (own node)
    bz = -0.0665
    bo = [turn([(0.0200, -0.1700, 'steel', 1.0), (0.0262, -0.1690), (0.0262, bz, 'brass', 1.0), (0.0335, bz + 0.0004), (0.0345, bz + 0.0130), (0.0322, bz + 0.0160, 'bronze', 1.0), (0.0270, bz + 0.0270), (0.0110, bz + 0.0330, 'gold', 1.0), (0.0098, bz + 0.0372), (0.0, bz + 0.0378)], 'brass', RX, 16, sm=34, d=0.9)]
    h0, h1 = V(0.0280, RX + 0.0030, bz + 0.0090), V(0.0560, RX + 0.0140, bz + 0.0330)
    bo.append(lathe([(0.0062, 0.0), (0.0048, 0.0100), (0.0046, 0.0330)], 'brass', h0, h1 - h0, 8, me=1.0, sw='brass_sw', seed=3))
    bo.append(ball(0.0128, 'brass', h1 + unit(h1 - h0) * 0.0060, 11, 7, me=1.0, d=1.0, axis=h1 - h0))
    P['knob'] = bo[-1].ch[0]

    m.node('Inkneedle')
    m.node('Stock', 'Inkneedle', std=join(body))
    m.node('Trigger', 'Stock', (0, 0.0420, -0.1160), std=trg)
    m.node('Nib', 'Stock', (0, AX, NR), std=nib)
    m.node('Bolt', 'Stock', (0, RX, bz), std=join(bo))
    m.node('Jar', 'Stock', JAR + V(0, 0.0850, 0), std=join(jar))
    m.node('Ink', 'Jar', JAR + V(0, -0.0735, 0), std=ink)
    m.node('Tassel', 'Stock', (0, 0.0255, rz), std=join(ts), thin=th)
    m.socket('Muzzle', 'Nib', (0, AX, MZ))
    m.socket('Sight', 'Stock', (0, SX, 0.0300))
    m.socket('Support', 'Stock', (0, 0.0330, -0.2650))
    m.socket('GripR', 'Stock', (0, 0, 0))
    m.socket('GripL', 'Stock', (0, 0.0300, -0.2650))
    m.socket('Mag', 'Jar', JAR)
    clips(m)
    return m, P


def clips(m):
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    xz = lambda *d: [qmul(qrot(X, a), qrot(Z, b)) for a, b in d]
    m.clip('Trace', 0.39,
           ('Stock', 't', [0, 0.045, 0.16, 0.27, 0.39], [(0, 0, 0), (0, 0.0090, 0.0400), (0, 0.0090, 0.0072), (0, 0.0015, -0.0020), (0, 0, 0)]),
           ('Stock', 'r', [0, 0.050, 0.14, 0.26, 0.39], [qrot(X, a) for a in (0, 3.4, 1.6, -0.4, 0)]),
           ('Nib', 'r', [0, 0.06, 0.23, 0.39], [qrot(Z, a) for a in (0, 25.8, -5.2, 0)]),
           ('Nib', 't', [0, 0.018, 0.10, 0.39], [(0, 0, 0), (0, 0, 0.0180), (0, 0, 0.0020), (0, 0, 0)]),
           ('Trigger', 'r', [0, 0.030, 0.150, 0.220, 0.39], [qrot(X, a) for a in (0, 13, 13, 0, 0)]),
           ('Tassel', 'r', [0, 0.07, 0.16, 0.27, 0.39], xz((0, 0), (-30, 4), (26, -5), (-10, 2), (0, 0))))
    m.clip('Bolt', 0.74,
           ('Bolt', 'r', [0, 0.05, 0.13, 0.56, 0.66, 0.74], [qrot(Z, a) for a in (0, 0, 62, 62, 0, 0)]),
           ('Bolt', 't', [0, 0.13, 0.27, 0.36, 0.52, 0.56, 0.74], [(0, 0, 0), (0, 0, 0), (0, 0, 0.0780), (0, 0, 0.0780), (0, 0, 0.0010), (0, 0, 0), (0, 0, 0)]),
           ('Stock', 'r', [0, 0.13, 0.27, 0.40, 0.54, 0.62, 0.74], [qmul(qrot(X, a), qrot(Z, b)) for a, b in ((0, 0), (1.5, -4.0), (4.0, -7.0), (3.4, -6.4), (-0.8, -3.0), (0.6, 0.8), (0, 0))]),
           ('Stock', 't', [0, 0.27, 0.40, 0.54, 0.74], [(0, 0, 0), (0.002, -0.004, 0.012), (0.002, -0.004, 0.010), (0, 0.001, -0.006), (0, 0, 0)]),
           ('Tassel', 'r', [0, 0.16, 0.32, 0.50, 0.62, 0.74], xz((0, 0), (-10, 6), (14, 8), (-16, 3), (8, -2), (0, 0))))
    m.clip('Dip', 0.95,
           ('Stock', 'r', [0, 0.10, 0.25, 0.44, 0.66, 0.80, 0.88, 0.95], [qmul(qrot(X, a), qrot(Z, b)) for a, b in ((0, 0), (2, -18), (7, -47.8), (8, -46), (6, -47.8), (1, -14), (0, 2), (0, 0))]),
           ('Stock', 't', [0, 0.25, 0.44, 0.66, 0.95], [(0, 0, 0), (0.010, 0.030, 0.020), (0.010, 0.026, 0.024), (0.010, 0.030, 0.018), (0, 0, 0)]),
           ('Nib', 't', [0, 0.14, 0.24, 0.62, 0.74, 0.82, 0.95], [(0, 0, 0), (0, 0, 0), (0, 0, 0.0580), (0, 0, 0.0580), (0, 0, -0.0040), (0, 0, 0), (0, 0, 0)]),
           ('Ink', 's', [0, 0.24, 0.62, 0.95], [(1, 0.30, 1), (1, 0.30, 1), (1, 1, 1), (1, 1, 1)]),
           ('Tassel', 'r', [0, 0.14, 0.30, 0.48, 0.66, 0.82, 0.95], xz((0, 0), (6, 26), (-8, 50), (6, 44), (-4, 50), (4, 6), (0, 0))))
    w = 2 * PI / 3.0
    ts = np.linspace(0, 3.0, 9)
    m.clip('Idle', 3.0, ('Tassel', 'r', ts, xz(*[(2.4 * math.sin(w * x + 0.8), 2.2 * math.sin(w * x)) for x in ts])), ('Ink', 's', ts, [(1, 1 + 0.012 * math.sin(2 * w * x), 1) for x in ts]))


def inkdart():
    """Projectile: slim black needle with a violet silk band and small vanes, 12 cm"""
    m = Model('InkDart')
    s = [lathe([(0.0, -0.0600), (0.0011, -0.0520, 'steel', 1.0), (0.0021, -0.0380, 'dart', 0.0), (0.0032, -0.0160), (0.0034, 0.0020), (0.0042, 0.0030, 'vband', 0.0), (0.0043, 0.0160, 'gold', 1.0), (0.0040, 0.0172), (0.0040, 0.0190, 'dart', 0.0), (0.0030, 0.0200), (0.0024, 0.0500, 'gold', 1.0), (0.0030, 0.0510), (0.0030, 0.0560), (0.0, 0.0580)],
               'steel', (0, 0, 0), (0, 0, 1), 8, me=1.0, d=1.0, sm=40)]
    for i in range(3):
        a = 2 * PI * i / 3 + PI / 2
        v = plate(np.array([(0.0018, 0.0260), (0.0098, 0.0420), (0.0104, 0.0590), (0.0064, 0.0560), (0.0018, 0.0500)]), 0.0005, 'dart', rim=0.0, side=None, d=0.7, er=0.0004)
        v.frame((0, 0, 0), (math.cos(a), math.sin(a), 0), (0, 0, 1), (math.sin(a), -math.cos(a), 0))
        s.append(v)
    m.node('InkDart')
    m.node('Shaft', 'InkDart', std=join(s))
    m.socket('Tip', 'InkDart', (0, 0, -0.0600))
    m.socket('Trail', 'InkDart', (0, 0, 0.0580))
    m.clip('Flight', 0.30, ('Shaft', 'r', [0, 0.075, 0.15, 0.225, 0.30], [qrot((0, 0, 1), a) for a in (0, 90, 180, 270, 360)]))
    return m


CAMS = {'dart': ((-0.120, 0.060, -0.100), (0, 0, 0), 32), 'art': ((-3.05, 0.62, -2.52), (-0.045, 0.045, -0.375), 16), 'mid': ((-0.86, 0.26, -0.98), (-0.02, 0.065, -0.26), 30), 'nib': ((-0.44, 0.24, -1.16), (0, 0.075, -0.90), 32), 'stock': ((-0.62, 0.16, -0.30), (0, 0.030, 0.115), 34),
        'fpz': ((-0.14, 0.29, 0.33), (0.0, 0.14, -0.25), 46), 'lens': ((-0.10, 0.24, -0.75), (0, 0.20, -0.36), 22), 'jar': ((-0.42, 0.10, -0.62), (-0.07, 0.0, -0.41), 30), 'ocu': ((-0.03, 0.245, 0.24), (0, 0.17, -0.10), 34)}
SIZE = (1024, 1024)
MATS = {'std': dict(), 'thin': dict(sh='cloth', two=1, trans=0.12)}


def around(p, c, name=None):
    """extent of the texels of a turned piece: (mask, u0, u1, v0, v1)"""
    m = p.at.ch == c
    if name:
        m &= p.is_(name)
    u, v = p.at.UV[..., 0][m], p.at.UV[..., 1][m]
    return m, u.min(), u.max(), v.min(), v.max()


def engrave(p, name, seed=3, ground=(0.075, 0.047, 0.024), gold=(0.80, 0.535, 0.220), depth=0.00042, fill=0.80):
    """Chased band: a sunk dark ground between two rims, with a vine scroll standing in polished relief"""
    at = p.at
    n2, n4 = p.n3(0.0060, seed + 440, 3, m=p.is_(name)), p.n3(0.0016, seed + 441, 2, m=p.is_(name))
    for c in np.unique(at.ch[p.is_(name)]):
        m, u0, u1, v0, v1 = around(p, c, name)
        W, H = u1 - u0, v1 - v0
        if H < 0.003 or W < 0.02:
            continue
        cv = O.Canvas(at, c, 3)
        ym, k = (v0 + v1) / 2, max(4, int(round(W / (H * 1.10))))
        for s in O.scroll(u0, u1, ym, H * fill, seed, k=k):
            cv.stroke('e', s[0], np.maximum(s[1] * 1.75, 0.0007), minpx=0.9)
        rng = np.random.default_rng(seed)
        d = (u1 - u0) / k
        for i in range(k):                                           # leaves and beads in the corners between the scrolls
            sg = 1 if i % 2 == 0 else -1
            for dx, dy, r in ((0.02, 0.36, 0.055), (0.16, 0.38, 0.040), (0.86, 0.37, 0.045)):
                cv.dot('e', (u0 + (i + dx) * d, ym + sg * dy * H * fill), r * H * rng.uniform(0.8, 1.2))
        e = cv.get('e') * m
        rim = np.clip(1.5 - np.minimum(W_of(at) - v0, v1 - W_of(at)) / (H * 0.045), 0, 1) * m
        e = np.maximum(e, rim)
        f = blur(e, 0.00022 * at.k)
        p.lay(m * (1 - e), np.array(ground, np.float32) * (1 + 0.45 * n2 + 0.25 * n4)[..., None], 0.50 + 0.08 * n2, k=0.94)
        rub = np.clip(0.92 + 0.35 * n2, 0.35, 1)
        p.lay(e, np.array(gold, np.float32) * (0.92 + 0.14 * n4)[..., None], 0.27 + 0.06 * n2, k=0.90 * rub)
        p.h += m * depth * f


def W_of(at):
    return at.UV[..., 1]


def paint(p, B):
    at, P = p.at, B['P']
    X, Y, Zz = at.P[..., 0], at.P[..., 1], at.P[..., 2]
    U, W = at.UV[..., 0], at.UV[..., 1]
    maki = p.is_('maki')
    # ---- metals
    br = p.is_('brass', 'brass_sw', 'ferrule', 'band', 'knurl')
    p.metal(br, (0.560, 0.325, 0.108), (0.085, 0.044, 0.018), 0.27, seed=21, grime=1.35, dents=1.2, bright=(0.97, 0.67, 0.28))
    n = p.n3(0.016, 401, 4, m=br)
    p.lay(br * sm(0.36, 0.76, 0.12 + 0.62 * n), (0.205, 0.108, 0.040), 0.40, k=0.66)
    bz = p.is_('bronze', 'bronze_sw', 'lid')
    p.metal(bz, (0.180, 0.108, 0.050), (0.030, 0.020, 0.013), 0.32, seed=22, grime=1.15, bright=(0.82, 0.53, 0.21))
    n1, n4 = p.n3(0.030, 402, 4, m=bz), p.n3(0.0034, 403, 3, m=bz)
    p.lay(bz * sm(0.45, 0.80, 0.25 + 0.5 * n1 + 0.25 * n4), (0.310, 0.180, 0.072), 0.30, k=0.50)
    p.lay(p.is_('lid').astype(np.float32), (0.310, 0.182, 0.070), None, k=0.45)
    go = p.is_('gold', 'gold_sw', 'rose')
    p.metal(go, (0.80, 0.535, 0.220), (0.170, 0.094, 0.036), 0.27, seed=23, grime=1.35, bright=(0.96, 0.70, 0.34))
    bt = p.is_('butt')
    p.metal(bt, (0.500, 0.290, 0.100), (0.075, 0.042, 0.019), 0.30, seed=24, grime=1.1, dents=2.0, bright=(0.90, 0.62, 0.27))
    n = p.n3(0.018, 404, 4, m=bt)
    p.lay(bt * sm(0.30, 0.70, 0.18 + 0.6 * n), (0.170, 0.104, 0.050), 0.42, k=0.7)
    bl = p.is_('blued')
    p.metal(bl, (0.060, 0.072, 0.105), (0.016, 0.018, 0.026), 0.22, seed=25, bright=(0.42, 0.40, 0.38))
    p.metal(p.is_('steel'), (0.44, 0.425, 0.40), (0.10, 0.09, 0.08), 0.27, seed=26)
    p.h += p.is_('steel') * 0.000012 * p.rings(p.is_('steel'), 0.0006)
    turned = p.is_('brass', 'bronze', 'blued', 'lid') & ~p.is_('brass_sw', 'bronze_sw')
    rg = p.rings(turned, 0.00055)
    p.h += turned * 0.000010 * rg
    p.r += turned * 0.035 * rg
    p.lay(p.is_('hole'), (0.010, 0.009, 0.009), 0.7)

    # ---- barrel: indigo lacquer with the gold plum branch
    la = p.is_('lacq')
    p.lacquer(la, (0.0270, 0.0250, 0.0560), (0.0070, 0.0064, 0.0150), 0.17, seed=30, streak=0.45, worn=(0.090, 0.078, 0.140), ground=(0.055, 0.024, 0.016), wear=1.1)
    nn = p.n3(0.040, 405, 3, m=la)
    p.lay(la * sm(0.35, 0.8, 0.2 + 0.6 * nn), (0.034, 0.022, 0.034), None, k=0.45)
    p.lay(maki.astype(np.float32), (0.026, 0.022, 0.048), 0.2)
    a, up, low, big = P['plum']
    cv = O.Canvas(at, P['barrel'], 3)
    a.blooms = [(np.array(c), r, an) for c, r, an in big]
    for o in (low, up, a):
        O.draw_branch(cv, o)
    rng = np.random.default_rng(77)
    top = PI * RM
    for _ in range(46):                                              # dry gold strokes: needles, grass, rain
        z, y = rng.uniform(-0.700, -0.300), rng.uniform(0.012, top - 0.004)
        if rng.random() < 0.45:
            z, y = rng.uniform(-0.62, -0.50), PI / 2 * RM - rng.uniform(0.028, 0.052)
        an = rng.choice([0.30, 0.42, 0.55, 0.20]) + rng.normal(0, 0.08)
        for k in range(int(rng.integers(2, 6))):
            q0 = np.array([z, y]) + rng.normal(0, 1, 2) * [0.004, 0.0026]
            l = rng.uniform(0.006, 0.026)
            e = O.V2(an + rng.normal(0, 0.06)) * l
            cv.stroke('fine', np.array([q0, q0 + e * 0.5 + [0, 0.0006], q0 + e]), [0.0002, rng.uniform(0.0004, 0.0011), 0.0001], v=rng.uniform(110, 240), minpx=0.5)
    O.flakes(cv, np.array([(z, PI / 2 * RM + 0.024 * math.sin(9 * z)) for z in np.linspace(-0.70, -0.30, 20)]), 0.022, 60, 4, 'fine', (0.0004, 0.0017))
    g, dk, fi = cv.get('gold'), cv.get('dark'), cv.get('fine')
    n2 = p.n3(0.0012, 406, 2, m=la | maki)
    p.lay(fi * np.clip(0.75 + 0.7 * n2, 0, 1) * la, (0.560, 0.345, 0.105), 0.42, 0.00004, 0.80)
    p.var(np.clip(blur(g, 0.0011 * at.k) * 1.5 - g, 0, 1) * la, 0.60)
    gold_paint(p, g, dk, maki, 2.6, col=(0.68, 0.440, 0.150))

    # ---- engraved bands
    engrave(p, 'ferrule', 5)
    engrave(p, 'band', 7)
    for c in np.unique(at.ch[p.is_('knurl')]):
        m, u0, u1, v0, v1 = around(p, c, 'knurl')
        q = np.abs(((U - u0) / (u1 - u0) * 34) % 1 - 0.5) * 2
        p.h += m * 0.00055 * np.sqrt(np.clip(1 - q ** 2, 0, 1))
        p.lay(m * sm(0.72, 1.0, q), (0.10, 0.06, 0.028), 0.5, k=0.8)
    # receiver and rail: gold brush marks on dark bronze
    for c, w0 in ((P['tube'], 0.0385), (P['rail'], 0.02)):
        m, u0, u1, v0, v1 = around(p, c, 'bronze')
        cv = O.Canvas(at, c, 3)
        rng = np.random.default_rng(c)
        for _ in range(34 if c == P['tube'] else 10):
            q0 = np.array([rng.uniform(u0, u1), rng.uniform(v0, v1)])
            an = PI / 2 + rng.choice([0.0, 0.0, 0.45, -0.5, 1.1]) + rng.normal(0, 0.10)
            l = rng.uniform(0.010, 0.050)
            e = O.V2(an) * l
            b = O.V2(an + PI / 2) * l * rng.uniform(-0.16, 0.16)
            cv.stroke('s', spline([q0, q0 + e * 0.5 + b, q0 + e], 5), np.sin(np.linspace(0.2, 2.9, 11)) * rng.uniform(0.0005, 0.0019), minpx=0.5, v=rng.uniform(130, 255))
        if c == P['tube']:
            for y in np.linspace(u0, u1, 9)[:-1]:                   # long framing lines
                cv.stroke('s', np.array([(y, v0 + 0.006), (y + 0.0004, v1 - 0.006)]), 0.0008, minpx=0.6, v=190)
        s = cv.get('s') * m
        p.var(np.clip(blur(s, 0.0009 * at.k) - s, 0, 1), 0.55)
        p.lay(s * np.clip(0.95 - 0.75 * sm(0.2, 0.7, p.n3(0.008, 407, 3, m=m)), 0.1, 1), (0.640, 0.420, 0.170), 0.30, 0.00012, 0.9)

    # ---- wood of the stock: oiled, nearly black, reddish streaks along the grain
    w = p.is_('wood')
    col, r, h = p.scan('black_walnut_veneer_02', (0.30, 0.20), (0.0215, 0.0125, 0.0098), w, 1.6, rot=True)
    lu = img.lum(col)
    n = p.n3(0.040, 410, 3, stretch=(1, 1, 0.35), m=w)
    st = p.pic(tile('grain'), (0.045, 0.34), mask=w)
    streak = w * sm(0.70, 0.96, st + 0.18 * n)
    p.lay(w, col * (1 + 0.28 * n)[..., None], 0.42 + 0.24 * (r - 0.5) + 0.05 * n, 0.00010 * (h - 0.5))
    p.lay(streak, (0.125, 0.045, 0.0150), 0.36, k=0.60)
    p.lay(w * sm(0.40, 0.12, st - 0.12 * n), (0.0070, 0.0050, 0.0046), 0.30, k=0.55)
    tb = p.is_('tubew')
    col, r, h = p.scan('smoked_walnut_veneer', (0.22, 0.16), (0.0215, 0.0140, 0.0108), tb, 1.4, rot=True)
    st = p.pic(tile('grain'), (0.035, 0.26), off=(0.3, 0.6), mask=tb)
    n = p.n3(0.030, 411, 3, m=tb)
    p.lay(tb, col * (1 + 0.25 * n)[..., None], 0.40 + 0.22 * (r - 0.5) + 0.04 * n, 0.00008 * (h - 0.5))
    p.lay(tb * sm(0.80, 1.02, st + 0.18 * n), (0.105, 0.037, 0.0160), 0.32, k=0.60)
    p.edgewear(w | tb, 1.0, (0.150, 0.085, 0.045), (0.020, 0.012, 0.009), 31)

    # ---- ginkgo leaves of gold sheet, their stems painted on the wood
    lg = p.is_('leafgold')
    p.metal(lg, (0.820, 0.535, 0.215), (0.300, 0.165, 0.060), 0.31, seed=32, grime=0.55, dents=1.5, bright=(0.98, 0.74, 0.38))
    for i, (c, r_, an) in enumerate(P['leaves']):
        cv = O.Canvas(at, P['leaf%d' % i], 3)
        o, veins, _ = O.ginkgo(c, r_, an, i)
        rng = np.random.default_rng(i)
        c = np.asarray(c, float)
        for k, v in enumerate(veins):
            v = spline(v, 5)
            cv.stroke('v', v, np.linspace(0.00055, 0.00030, len(v)), v=235 if k % 2 == 0 else 130, minpx=0.45)
        R = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
        for x in np.linspace(-1.05, 1.05, 44):                      # hair lines between the veins
            s0 = rng.uniform(0.35, 0.75)
            q = np.array([(math.sin(x) * r_ * s0, math.cos(x) * r_ * s0), (math.sin(x) * r_ * 0.95, math.cos(x) * r_ * 0.95)]) @ R + c
            cv.stroke('v', q, 0.00020, v=rng.uniform(40, 95), minpx=0.4)
        v = cv.get('v') * lg
        p.lay(v, (0.175, 0.092, 0.034), 0.45, -0.00014, 0.80)
        d = np.hypot(U - c[0], W - c[1]) / r_
        p.var((at.ch == P['leaf%d' % i]) * sm(0.45, 0.0, d), 0.72)
    bc = P['butt']
    cv = O.Canvas(at, bc, 3)
    for sd in (-1, 1):
        S = P['side'][sd]
        for s in P['stems']:
            _, uv, _ = S.hit(s)
            cv.stroke('g', uv, np.linspace(0.0014, 0.0030, len(uv)), minpx=0.8)
        for c, r_, an in P['leaves']:
            _, uv, _ = S.hit(O.ginkgo(c, r_ * 1.045, an, 0)[0])
            cv.poly('sh', uv)
        (z0, y0), (z1, y1) = P['bud']
        q = np.linspace(0, 1, 13)
        c = np.stack([z0 + (z1 - z0) * q + 0.0030 * np.sin(q * PI), y0 + (y1 - y0) * q], 1)
        _, uv, _ = S.hit(c)
        cv.stroke('g', uv, np.sin(np.linspace(0.15, 2.95, 13)) ** 0.8 * 0.0078)
        for k in (-0.0018, 0.0, 0.0018):
            _, uv, _ = S.hit(c[1:-1] + [k, 0])
            cv.stroke('gd', uv, 0.0004, minpx=0.5)
    p.var(cv.get('sh') * w, 0.45)
    gold_paint(p, cv.get('g') * w, cv.get('gd') * w, maki & False, 2.6, col=(0.70, 0.450, 0.165))
    # gold outline and writing on the lock plate behind the lever
    cv = O.Canvas(at, P['fore'], 3)
    for sd in (-1, 1):
        S = P['fside'][sd]
        q = spline([(-0.1960, 0.0745), (-0.1700, 0.0700), (-0.1350, 0.0655), (-0.1050, 0.0610), (-0.0880, 0.0660), (-0.0830, 0.0790), (-0.0900, 0.0910), (-0.1080, 0.0940), (-0.1300, 0.0890), (-0.1650, 0.0850), (-0.1960, 0.0835)], 5)
        _, uv, _ = S.hit(q)
        cv.poly('pl', uv)
        cv.stroke('g', np.vstack([uv, uv[:1]]), 0.0011, minpx=0.8)
        rng = np.random.default_rng(5)
        for i in range(9):                                            # a line of writing
            z, y = -0.1400 + i * 0.0045, 0.0690 - i * 0.0003
            q = np.array([(z, y)]) + np.cumsum(np.vstack([[0, 0], rng.normal(0, 0.0016, (4, 2))]), 0)
            _, uv, _ = S.hit(spline(q, 4))
            cv.stroke('g', uv, 0.0006, v=210, minpx=0.6)
    pl = cv.get('pl') * (at.ch == P['fore'])
    p.lay(pl, (0.0125, 0.0095, 0.0080), 0.30, 0.00018, 0.75)
    gold_paint(p, cv.get('g') * w, cv.get('g') * 0, maki & False, 2.0, col=(0.66, 0.425, 0.150))

    # ---- silk round the grip: bands that run down the lobe, a woven border with gold and orange stitches along the upper edge of each
    s = p.is_('silk')
    col, r, h = p.scan('crepe_georgette', 0.050, (0.0225, 0.0170, 0.0360), s, 1.2)
    n1, n2 = p.n3(0.020, 420, 3, m=s), p.n3(0.0050, 421, 3, m=s)
    ms = at.ch == P['silk']
    (NB, PB), kv, ku = P['turns'], P['silkv'], P['silku']
    uv_, wv = U[ms], W[ms]
    lo = np.stack([np.interp(wv, kv, ku[:, PB * j]) for j in range(NB + 1)], 1)
    top = np.stack([np.interp(wv, kv, ku[:, PB * j + PB - 1]) for j in range(NB)], 1)
    bi = np.clip((uv_[:, None] >= lo[:, 1:-1]).sum(1), 0, NB - 1)
    k_ = np.arange(len(uv_))
    f, d, band = np.zeros_like(W), np.full(W.shape, 0.02, np.float32), np.zeros(W.shape, int)
    f[ms], d[ms], band[ms] = uv_ - lo[k_, bi], top[k_, bi] - uv_, bi                       # metres from the lower edge of the band and from its upper edge
    wn = img.noise((512, 512), (30, 5), 88, 4)
    wr = np.zeros_like(W)
    q = (uv_ - 0.30 * wv + 0.043 * bi) / 0.24
    wr[ms] = wn[(q % 1 * 511).astype(int), ((wv / 0.16 + 0.37 * bi) % 1 * 511).astype(int)]     # folds that run along the band, a little aslant
    k = np.clip(0.52 + 0.62 * wr + 0.20 * n2, 0.05, 1.5)
    blue = (band % 3 == 1)[..., None]
    col = np.where(blue, col * [0.95, 1.45, 1.70], col)
    p.lay(s, col * (0.30 + 1.30 * k)[..., None], 0.60 - 0.12 * k + 0.05 * n2, 0.00050 * wr + 0.00006 * n2 + 0.00005 * (h - 0.5))
    p.lay(s * sm(0.2, 0.9, 0.35 + 0.7 * n1), (0.030, 0.017, 0.020), None, k=0.35)
    hem = ms * sm(0.0054, 0.0046, d + 0.0009 * n2) * sm(0.0001, 0.0005, d)
    q = 0.5 + 0.5 * np.sin(U / 0.0015 * 2 * PI) * np.sin(W / 0.0017 * 2 * PI)
    p.lay(hem, c3(0.040, 0.043, 0.112) * (0.50 + 0.85 * q)[..., None], 0.52, 0.00022 * q, 0.75)                       # woven border, bluer than the cloth
    n3 = p.n3(0.012, 423, 3, m=s)
    for x, wd, per, k_, seed in ((0.0016, 0.00075, 0.0021, 0.85, 0.0), (0.0036, 0.00050, 0.0044, 0.75, 1.7), (0.0052, 0.00040, 0.0017, 0.55, 0.6)):
        l = np.clip(1.4 - np.abs(d - x - 0.0006 * n2) / wd, 0, 1) * ms
        q = 0.5 + 0.5 * np.sin(W / per * 2 * PI + 2.6 * n2 + seed + 2.0 * band)                                        # stitches, some of them gone
        worn = np.clip(1.05 - 1.10 * sm(0.02, 0.50, n3 + 0.30 * n2 + 0.12 * np.sin(seed + band)), 0, 1)
        p.lay(l * sm(0.18, 0.55, q) * worn, c3(0.54, 0.270, 0.066) if seed != 1.7 else c3(0.42, 0.125, 0.034), 0.42, 0.00028, k_)
    p.lay(ms * np.clip(1.2 - np.abs(d) / 0.0007, 0, 1), (0.085, 0.080, 0.165), 0.6, k=0.55)                              # light threads right on the edge
    p.var(ms * np.clip(1 - f / 0.0050, 0, 1) ** 1.3, 0.22)                                                              # shadow under the band before
    p.var(ms * sm(0.0, -0.0010, d), 0.35)

    # ---- lotus cup
    lo = p.is_('lotus')
    p.metal(lo, (0.540, 0.325, 0.118), (0.085, 0.050, 0.022), 0.28, seed=33, grime=1.2, dents=1.6, bright=(0.92, 0.65, 0.29))
    an = np.arctan2(X - JAR[0], Zz - JAR[2])
    yv = -(Y - JAR[1])
    for row in (0, 1):
        m = lo & (at.ch == P['lotus%d' % row])
        ph0 = PI / 9 if row else 0.0
        q = (((an - ph0) * 9 / (2 * PI) + 0.5) % 1 - 0.5) * 2
        c_ = np.abs(q)
        t = np.clip((0.0885 - yv) / 0.036, 0, 1)
        p.h += m * (0.0012 * (1 - c_ ** 3) + 0.00025 * np.cos(q * 7 * PI) * sm(0.1, 0.5, t) * (1 - c_))
        p.lay(m * sm(0.86, 1.0, c_), (0.050, 0.030, 0.015), 0.5, k=0.85)
        p.lay(m * sm(0.35, 0.0, t) * 0.8, (0.110, 0.066, 0.030), 0.42, k=0.8)
        p.lay(m * sm(0.75, 1.0, np.cos(q * 7 * PI)) * sm(0.15, 0.6, t) * (c_ < 0.9), (0.26, 0.155, 0.060), None, k=0.55)

    # ---- glass jar: pale thick glass above, ink below; both are smooth and mirror their surroundings
    gl, ik = p.is_('glass'), p.is_('ink')
    ag = np.arctan2(-(Zz - JAR[2]), -(X - JAR[0]))                  # 0 = left side, PI/2 = front
    n1, n2 = p.n3(0.018, 430, 3, m=gl | ik), p.n3(0.0060, 431, 3, m=gl | ik)
    v = yv + 0.0085                                                   # depth below the lid
    base = c3(0.235, 0.172, 0.225) * (1 + 0.16 * n1 + 0.08 * n2)[..., None]
    p.lay(gl, base, 0.055, 0.00005 * n1)
    p.lay(gl * sm(0.012, 0.0, v), (0.080, 0.066, 0.078), None, k=0.75)                 # shade of the lid
    p.lay(gl * np.clip(1 - np.abs(v - 0.0125) / 0.0016, 0, 1), (0.66, 0.63, 0.66), None, k=0.55)      # shoulder of the glass
    for c, wd, k_ in ((-0.62, 0.060, 0.85), (-0.44, 0.022, 0.55), (0.55, 0.085, 0.60), (0.95, 0.030, 0.45), (1.75, 0.050, 0.60), (2.55, 0.040, 0.45), (-1.7, 0.070, 0.6), (-2.6, 0.035, 0.5)):
        d = np.abs(((ag - c - 0.03 * np.sin(v * 130)) + PI) % (2 * PI) - PI)
        p.lay(gl * np.clip(1.6 - d / wd * 1.6, 0, 1) * sm(0.010, 0.018, v) * (0.75 + 0.35 * n1), (0.700, 0.630, 0.690), None, k=k_)
    for c in (0.05, -1.05, 1.35, 2.15, -2.15):                       # darker back wall seen through the glass
        d = np.abs(((ag - c) + PI) % (2 * PI) - PI)
        p.lay(gl * np.clip(1.3 - d / 0.13, 0, 1) * sm(0.010, 0.022, v), (0.095, 0.072, 0.095), None, k=0.62)
    sp = sm(0.25, 0.75, n2 * 0.6 + 0.5 * n1 + (v - 0.028) * 22)
    p.lay(gl * sp, (0.105, 0.045, 0.150), None, k=0.72)               # ink that has run down inside
    vi = yv - 0.0280                                                  # depth below the ink line
    deep = c3(0.0170, 0.0055, 0.0240)
    p.lay(ik, deep * (1 + 0.5 * n1)[..., None], 0.050, 0.00004 * n1)
    d = 0.5 + 0.5 * np.cos(ag * 1.0)
    p.lay(ik * sm(0.0105, 0.0015, vi - 0.0010 * n1), (0.0980, 0.0400, 0.1420), None, k=0.75)         # surface of the ink through the glass
    p.lay(ik * np.clip(1.5 - np.abs(vi - 0.0009) / 0.0007, 0, 1), (0.330, 0.205, 0.420), None, k=0.80)
    p.lay(ik * np.clip(1.2 - np.abs(vi - 0.0108) / 0.0006, 0, 1), (0.170, 0.080, 0.230), None, k=0.35)
    sw = np.abs(p.n3(0.013, 432, 4, m=ik))
    p.lay(ik * sm(0.09, 0.0, sw) * sm(0.012, 0.022, vi), (0.115, 0.042, 0.165), None, k=0.55)        # clouds of pigment
    p.lay(ik * sm(0.0400, 0.0470, vi), (0.240, 0.185, 0.270), None, k=0.55)                          # thick bottom
    for c, wd, k_ in ((-0.62, 0.045, 0.50), (0.55, 0.055, 0.32), (1.75, 0.040, 0.35), (-1.7, 0.045, 0.35)):
        d = np.abs(((ag - c) + PI) % (2 * PI) - PI)
        p.lay(ik * np.clip(1.5 - d / wd * 1.5, 0, 1) * sm(0.002, 0.012, vi), (0.300, 0.215, 0.360), None, k=k_)

    # ---- lenses
    le = p.is_('lens')
    x, y = X / 0.0428, (Y - SX) / 0.0428
    r_ = np.hypot(x, y)
    n = img.noise((512, 512), (6, 6), 91, 5)
    q = n[np.clip((y * 0.5 + 0.5) * 511, 0, 511).astype(int), np.clip((x * 0.5 + 0.5) * 511, 0, 511).astype(int)]
    prof = img.noise((8, 512), (1, 7), 92, 5)[4]
    pr2 = img.noise((8, 512), (1, 9), 95, 5)[4]
    ix = np.clip((x * 0.5 + 0.5) * 511, 0, 511).astype(int)
    c = c3(0.360, 0.420, 0.520) + (c3(0.660, 0.700, 0.760) - c3(0.360, 0.420, 0.520)) * sm(0.9, -0.1, y + 0.35 * q)[..., None]
    p.lay(le, c, 0.045)
    for (pr, h0, am, col, sn) in ((prof, 0.24, 0.34, (0.185, 0.225, 0.300), 0.5), (pr2, 0.02, 0.26, (0.070, 0.092, 0.140), 0.3)):
        hh = h0 + am * pr[ix]
        m = le * np.clip((hh - y) * 40, 0, 1)
        shade = np.clip(0.55 + 0.9 * q + 0.8 * (y - hh + 0.12), 0, 1)
        p.lay(m, c3(*col) * (0.75 + 0.6 * shade)[..., None], None, k=0.95)
        p.lay(m * sm(-0.16, 0.0, y - hh) * sm(0.1, 0.5, q + 0.2), (0.62, 0.66, 0.72), None, k=sn)
        p.lay(m * sm(hh.min() - 0.02, -0.62, y - 0.1 * q), (0.420, 0.475, 0.560), None, k=0.75)      # mist in the valley
    p.lay(le * sm(-0.35, -0.95, y), (0.105, 0.135, 0.200), None, k=0.80)
    p.lay(le * sm(0.62, 0.86, r_), (0.040, 0.034, 0.062), None, k=0.92)
    p.lay(le * np.clip(1.4 - np.abs(r_ - 0.80) / 0.018, 0, 1), (0.120, 0.090, 0.200), None, k=0.6)
    d = np.hypot(x + 0.30, y - 0.42)
    p.lay(le * sm(0.24, 0.05, d) * 0.8, (0.860, 0.890, 0.930), None, k=0.85)
    oc = p.is_('ocular')
    x, y = X / 0.0280, (Y - SX) / 0.0280
    r_ = np.hypot(x, y)
    p.lay(oc, (0.0105, 0.0115, 0.0180), 0.045)
    p.lay(oc * sm(0.62, 0.20, np.hypot(x * 1.0, y + 0.06)), (0.075, 0.088, 0.120), None, k=0.75)
    p.lay(oc * sm(0.34, 0.20, np.hypot(x, y + 0.06)), (0.210, 0.235, 0.285), None, k=0.75)
    p.lay(oc * np.clip(1.3 - np.abs(r_ - 0.86) / 0.03, 0, 1), (0.070, 0.036, 0.110), None, k=0.8)
    p.lay(oc * sm(0.16, 0.04, np.hypot(x + 0.42, y - 0.40)), (0.50, 0.52, 0.58), None, k=0.6)

    # ---- medallions
    for key, R in (('rose-1', 0.0170), ('rose1', 0.0170), ('clasp', 0.0158)):
        cv = O.Canvas(at, P[key], 4)
        k = 8 if key == 'clasp' else 7
        for i in range(k):
            an = 2 * PI * i / k + 0.2
            cv.poly('p', petal((0.0036 * math.cos(an), 0.0036 * math.sin(an)), an, R - 0.0046, (R - 0.0036) * 2 * PI / k * 0.80, 8, 1.7))
            cv.stroke('v', np.array([(0.0058 * math.cos(an), 0.0058 * math.sin(an)), ((R - 0.0030) * math.cos(an), (R - 0.0030) * math.sin(an))]), [0.0005, 0.0002], minpx=0.4)
        q = cv.get('p')
        m = at.ch == P[key]
        p.lay(m * (1 - q), (0.075, 0.046, 0.022), 0.5, k=0.88)
        p.h += 0.0016 * blur(q, 0.0010 * at.k)
        p.lay(cv.get('v'), (0.20, 0.11, 0.045), 0.42, -0.00025, 0.7)

    cap = p.is_('bronze') & (Zz > -0.0665 + 0.0155)
    rr, th = np.hypot(X, Y - RX), np.arctan2(X, Y - RX)
    q = np.abs((th * 14 / (2 * PI) + 0.5) % 1 - 0.5) * 2
    t = np.clip((rr - 0.0118) / (0.0300 - 0.0118), 0, 1)
    pe = np.sqrt(np.clip(1 - q ** 2, 0, 1)) * sm(0.0, 0.10, t) * sm(1.0, 0.86, t + 0.16 * q ** 2)
    p.h += cap * 0.00085 * pe
    p.lay(cap * (1 - sm(0.0, 0.35, pe)), (0.036, 0.025, 0.017), 0.5, k=0.85)
    p.lay(cap * sm(0.55, 0.95, pe) * sm(0.25, 0.9, t + 0.25 * p.n3(0.006, 433, 3, m=cap)), (0.560, 0.360, 0.150), 0.27, k=0.75)

    # ---- nib: polished gold, slit, breather hole, engraving
    nb = p.is_('nib')
    p.metal(nb, (0.900, 0.610, 0.270), (0.260, 0.145, 0.055), 0.17, seed=34, grime=0.5, dents=1.6, bright=(0.98, 0.74, 0.38))
    n = p.n3(0.022, 440, 4, m=nb)
    p.lay(nb * sm(0.42, 0.9, 0.2 + 0.6 * n), (0.600, 0.375, 0.145), 0.24, k=0.5)
    m, u0, u1, v0, v1 = around(p, P['nib'])
    cv = O.Canvas(at, P['nib'], 3)
    L = v1 - v0
    vh = v0 + 0.36 * L
    cv.stroke('slit', np.array([(0, vh), (0, v1 + 0.002)]), 0.0013, minpx=1.1)
    th = np.linspace(0, 2 * PI, 40)
    hole = np.stack([0.0052 * np.cos(th) * (1 + 0.16 * np.cos(2 * th)), vh + 0.0050 * np.sin(th) + 0.0014 * np.cos(th * 2)], 1)
    cv.poly('hole', hole)
    cv.stroke('rim', np.vstack([hole, hole[:1]]) * [1.18, 1] + [0, 0], 0.0007, minpx=0.6)
    hw = lambda q: np.interp(q, *P['nib_hw'])
    for sx in (-1, 1):
        for ins, wd, vv, dash in ((0.0042, 0.0007, 230, False), (0.0060, 0.0005, 190, True)):
            q = np.linspace(0.05, 0.90, 60)
            pts = np.stack([sx * np.maximum(hw(q) - ins, 0.0016), v0 + q * L], 1)
            if dash:
                for i in range(0, 58, 2):
                    cv.dot('e', pts[i], 0.00042, vv)
            else:
                cv.stroke('e', pts, wd, v=vv, minpx=0.6)
        for s_ in O.branch([(sx * 0.0270, v0 + 0.020), (sx * 0.0210, v0 + 0.036), (sx * 0.0130, v0 + 0.046), (sx * 0.0100, v0 + 0.062)], 0.0016, seed=8 + sx, twigs=7, bloom=(0.0045, 0.0060), nbloom=2, tl=(0.006, 0.014)).strokes:
            cv.stroke('e', s_[0], np.maximum(np.asarray(s_[1]) * 0.7, 0.0004), minpx=0.55, v=220)
        for c_, r0 in (((sx * 0.0125, v0 + 0.046), 0.0062), ((sx * 0.0245, v0 + 0.033), 0.0050), ((sx * 0.0225, v0 + 0.0660), 0.0044)):
            q = O.petals(c_, r0, 0.4 * sx, True)
            cv.stroke('e', np.vstack([q, q[:1]]), 0.00045, minpx=0.55, v=230)
            cv.dot('e', c_, r0 * 0.14)
    for s_ in O.scroll(-0.030, 0.030, v0 + 0.0105, 0.0085, 4, k=6):
        cv.stroke('e', s_[0], np.maximum(s_[1] * 0.8, 0.0003), minpx=0.5, v=220)
    e = cv.get('e') * nb
    p.lay(e, (0.215, 0.110, 0.038), 0.40, -0.00016, 0.80)
    p.lay(cv.get('rim') * nb, (0.96, 0.70, 0.34), 0.2, 0.0002, 0.7)
    p.var(np.clip(blur(cv.get('hole') + cv.get('slit'), 0.0012 * at.k), 0, 1) * nb, 0.55)
    p.lay(np.maximum(cv.get('hole'), cv.get('slit')) * nb, (0.0060, 0.0045, 0.0045), 0.55, -0.0005)
    ni = p.is_('nibin')
    p.metal(ni, (0.42, 0.27, 0.11), (0.06, 0.038, 0.02), 0.34, seed=35)
    fd = p.is_('feed')
    p.lay(fd, (0.0130, 0.0120, 0.0135), 0.30)
    q = np.abs((Zz / 0.0022) % 1 - 0.5) * 2
    p.h += fd * 0.00035 * sm(0.3, 0.6, q) * (at.N[..., 1] < 0.3)

    # ---- projectile
    da, vb = p.is_('dart'), p.is_('vband')
    p.lacquer(da, (0.020, 0.018, 0.024), (0.0065, 0.0060, 0.0085), 0.18, seed=36, wear=0.6, worn=(0.045, 0.038, 0.050))
    q = p.pic(np.tile(np.sin(np.linspace(0, 8 * PI, 128, endpoint=False))[:, None] * 0.5 + 0.5, (1, 8)).astype(np.float32), (0.01, 0.0048), mask=vb)
    p.lay(vb, c3(0.105, 0.034, 0.135) * (0.45 + 0.8 * q)[..., None], 0.62, 0.00020 * q)

    # ---- silk cords and threads
    p.tube('vb', 'chevron', (0.054, 0.0180, 0.057), (0.0070, 0.0030, 0.0085), 0.0013, 4, 12, 0.66, slant=0.62)
    fringe(p, p.is_('fringe'), (0.070, 0.0235, 0.065), size=(0.013, 0.30))
    met = br | bz | go | bt | bl | lo | lg
    p.hand(met, 0.8, 0.7, 0.9, 0.8, (0.20, 0.17, 0.12))
    p.hand(la | w | tb | maki, 0.9, 0.9, 1.0, 1.0, (0.24, 0.22, 0.20))
    p.hand(nb, 0.5, 0.3, 0.5, 0.9, (0.24, 0.20, 0.14))
    p.hand(le | oc | gl | ik, 0.0, 0.25, 0.10, 0.5, (0.30, 0.29, 0.29))


def make():
    m, P = build()
    return dict(models=[m, inkdart()], sw=[v for v in P.values() if isinstance(v, Soup) and v.ghost.any()], P=P, key='ink')
