"""Sunspindle: repeating crossbow with crane wings, and its dart."""
import math
import numpy as np
from scipy import ndimage as ndi
from ff_arms1 import *
import ff_arms1 as F
import ff_arms1_orn as O
from ff_arms1_paint import sm, c3, tile, sw_mask, gold_paint, img_noise, blur as ndi_blur

AX = 0.161                       # height of the dart axis
ZN = -0.100                      # nut (string holder) when drawn
GL = np.array([-0.066, 0.100, -0.105])          # big wheel, left
MOD = 0.0032
ZDR, YDR = -0.232, 0.066         # magazine drum
RW = np.array([0.030, 0.113, -0.422])           # right wing root (centre line)
SEG = [(0.0, 8), (0.030, 25), (0.135, 42), (0.250, 57)]     # wing: start of each plate along the limb, sweep angle
WL = 0.352                       # limb length


def wing_curve(s):
    """plan view position (x, z), sweep angle at distance s along the right limb"""
    x, z = RW[0], RW[2]
    s = float(s)
    for i, (s0, a) in enumerate(SEG):
        s1 = SEG[i + 1][0] if i + 1 < len(SEG) else 9
        d = min(s, s1) - s0
        if d <= 0:
            break
        x, z = x + d * math.cos(math.radians(a)), z + d * math.sin(math.radians(a))
        ang = a
    if s <= 0:
        x, z, ang = x + s * math.cos(math.radians(SEG[0][1])), z + s * math.sin(math.radians(SEG[0][1])), SEG[0][1]
    return x, z, ang


def fold(s):
    """height of the fold along the middle of the plates, above the limb's root less the bend of the limb"""
    return 0.004 - 0.02 * s


def wing_map(plate, lift=0.0):
    """(s, t, depth) of plate i -> right wing in space: flat plate of its own, folded along the middle. The limb bends from plate to plate, never within one:
    otherwise the long triangles along the fold would lie across the bend and turn over"""
    s0, a = SEG[plate]
    x0, z0, _ = wing_curve(s0)
    c, n = math.cos(math.radians(a)), math.sin(math.radians(a))
    bend = lambda s: 0.012 * s - 0.224 * max(s - 0.10, 0) ** 1.5
    s1 = SEG[plate + 1][0] if plate + 1 < len(SEG) else WL
    b0, b1 = bend(s0), (bend(s1) - bend(s0)) / (s1 - s0)

    def f(p):
        s, t, d = p[:, 0] - s0, p[:, 1], p[:, 2]
        d = d + 0.17 * np.abs(t - fold(p[:, 0])) + lift
        y = RW[1] + t + b0 + b1 * s
        return np.stack([x0 + s * c - d * n, y, z0 + s * n + d * c], 1)
    return f


TOP = spline([(-0.004, 0.049), (0.05, 0.0535), (0.12, 0.0515), (0.20, 0.041), (0.28, 0.0255), (0.345, 0.0115)], 6)
BOT = spline([(-0.004, -0.030), (0.034, -0.060), (0.10, -0.0555), (0.18, -0.045), (0.27, -0.0285), (0.345, -0.0125)], 6)


def wt(s):
    return float(np.interp(s, TOP[:, 0], TOP[:, 1]))


def wb(s):
    return float(np.interp(s, BOT[:, 0], BOT[:, 1]))


def wing_plate(a0, a1, slant0, slant1, n=5):
    """Outline of one feather plate between limb positions; its ends lean like a feather tip."""
    st = np.linspace(a0 + slant0, a1 + slant1, n)
    sb = np.linspace(a0 - slant0, a1 - slant1, n)
    top = [(s, wt(s)) for s in st]
    bot = [(s, wb(s)) for s in sb]
    m1 = (a1 + 0.010, fold(a1 + 0.010))                     # the outer end comes to a shallow point on the fold
    m0 = (a0 + 0.006, fold(a0 + 0.006))
    return np.array(bot + [m1] + top[::-1] + [m0]), np.array([m0, m1])


def build():
    P = {}
    red, blk = dict(mk=1.0), dict(mk=1.0)
    for n, w, h, p in (('gold_sw', 0.09, 0.022, 'gold'), ('brass_sw', 0.09, 0.022, 'brass'), ('bronze_sw', 0.07, 0.020, 'bronze'), ('red_sw', 0.06, 0.018, 'red'), ('blk_sw', 0.06, 0.018, 'black')):
        P[n] = swatch(n, w, h, p, d=0.8)
    for b_ in ('brass', 'bronze'):
        P[b_ + '_b'], P[b_ + '_n'] = strips(b_)
    P['fold_sw'] = swatch('fold_sw', 0.030, 0.014, 'redpaper', d=1.0)
    P['vane_sw'] = swatch('vane_sw', 0.102, 0.0225, 'redpaper', d=1.7)                      # one wing of the red paper dart
    P['twist'] = swatch('twist', 0.0145, 0.0435, 'twist', d=1.5, wrap=True)
    P['braid'] = swatch('braid', 0.022, 0.0660, 'braid', d=1.35, wrap=True)
    orn = []
    m = Model('Sunspindle')

    # ---------------------------------------------------------------- body
    body = []
    side = np.array([(0.034, 0.1215), (0.034, 0.086), (0.012, 0.064), (-0.030, 0.0575), (-0.095, 0.060), (-0.165, 0.067), (-0.177, 0.080), (-0.181, 0.106), (-0.283, 0.106),
                     (-0.287, 0.080), (-0.300, 0.069), (-0.415, 0.077), (-0.440, 0.092), (-0.440, 0.1215)])
    x0 = 0.0215
    L = panel(side, 'body', d=0.85, rim=0.0014, rim_paint='gold', mk=1.0, er=0.0012).frame((-x0, 0, 0), (0, 0, 1), (0, 1, 0), (-1, 0, 0))
    orn.append(dict(k='body', c=L.ch[-1]))
    body += [L, mir(L)]
    w = walls(ccw(side), -x0, x0, 'body', d=0.45, mk=1.0, er=0.0012, sm=50).frame((0, 0, 0), (0, 0, 1), (0, 1, 0), (-1, 0, 0))
    up = w.fn()[:, 1] / np.maximum(np.linalg.norm(w.fn(), axis=1), 1e-12)
    body.append(w.pick(~((up > 0.5) & (w.p[..., 1].min(1) > 0.12))))
    # brass band along the lower edge, left and right
    for z0, y0, z1, y1 in ((-0.160, 0.0705, 0.006, 0.0665),):
        a = np.array([[z0, y0], [-0.100, 0.0645], [-0.035, 0.0620], [z1, y1]])
        rg = [[(-x0 - 0.0002, y - 0.0028, z), (-x0 - 0.0002, y + 0.0028, z), (-x0 - 0.0026, y + 0.0018, z), (-x0 - 0.0026, y - 0.0018, z)] for z, y in a]
        b = outward(loft(rg, 'brass', me=1.0, strip='brass', caps=(True, True), seed=3))
        body += [b, mir(b)]

    # rails: outer side red, bevels gold, top dark red; the rear ends are chased gold
    zs = [0.010, -0.004, -0.044, -0.200, -0.400, -0.458, -0.476]
    rail = []
    sec = [(0.0085, 0.121), (0.0235, 0.121), (0.0235, 0.1575), (0.0208, 0.1605), (0.0112, 0.1605), (0.0085, 0.1582)]
    dyt = [-0.016, 0, 0, 0, 0, -0.002, -0.016]
    rg = [[(x + (0.0012 if y > 0.15 and i in (0, 6) else 0) * (-1 if x > 0.016 else 1), y + (dyt[i] if y > 0.15 else 0), z) for x, y in sec] for i, z in enumerate(zs)]
    rl = loft(rg, 'rail', hard=range(6), cuts=(1, 5), mk=1.0, er=0.0009, caps=(True, True), cap_paint='gold', cap_me=1.0, d=1.0, sm_len=15,
              paint_of=lambda i, j: 'gold' if j in (2, 4) else ('chase' if i < 2 else ('red' if j == 1 else 'rail')), me_of=lambda i, j: 1.0 if j in (2, 4) or i < 2 else 0.0)
    rl = outward(rl)
    keep = np.abs(rl.fn()[:, 1] / np.linalg.norm(rl.fn(), axis=1) + 1) > 0.05
    rl = rl.pick(keep)
    body += [rl, mir(rl)]
    # channel under the dart
    ch = panel([(-0.0085, -0.004), (0.0085, -0.004), (0.0085, 0.470), (-0.0085, 0.470)], 'channel', d=0.8, me=0.0, er=0).frame((0, 0.1535, 0), (1, 0, 0), (0, 0, -1), (0, 1, 0))
    body.append(ch)
    # front rest of the dart
    for x in (-1, 1):
        body.append(lathe([(0.0022, 0), (0.0022, 0.0105), (0.0033, 0.0120), (0.0028, 0.0155), (0, 0.0168)], 'brass', (x * 0.0095, 0.1575, -0.402), (-x * 0.25, 1, 0), 5, me=1.0, sw='brass_sw', seed=5, sm=80))

    # ---------------------------------------------------------------- red flank plates, flared over the magazine
    out = np.array([(-0.1235, 0.1535), (-0.436, 0.1565), (-0.441, 0.120), (-0.424, 0.079), (-0.330, 0.0735), (-0.226, 0.0745)])
    crease = np.array([(-0.441, 0.120), (-0.1235, 0.1535)])
    o1 = O.branch([(-0.402, 0.078), (-0.362, 0.098), (-0.318, 0.107), (-0.262, 0.118), (-0.214, 0.133), (-0.165, 0.147)], 0.0032, seed=4, twigs=9, bloom=(0.0066, 0.0088), nbloom=5)
    lf = plate(out, 0.004, 'red', rim=0.0016, back=False, inlay=o1.solids(0.0020), inlay_paint='maki', d=1.0, mk=1.0, lines=[crease])
    orn.append(dict(k='orn', c=lf.ch[len(out) * 2 + 1], o=o1))

    def flank(p):
        z, y, d = p.T
        yc = 0.120 + (z + 0.441) / 0.3175 * 0.0335               # height of the crease
        k = np.where(y > yc, (0.157 - y) * 0.16, (0.157 - yc) * 0.16 + (yc - y) * 0.36)
        x = 0.0262 + k + d - 0.012 * np.clip((z + 0.20) / 0.08, 0, 1) * 0
        x = x - 0.010 * np.clip((-0.40 - z) / 0.04, 0, 1) * np.clip((yc - y) / 0.04, 0, 1)
        return np.stack([-x, y, z], 1)
    lf.warp(flank)
    lb = onto(panel(out * [-1, 1], 'black', lines=[crease * [-1, 1]]), 'blk_sw', 3)                    # dark inside, seen from below past the magazine
    lb.p = lb.p * [-1, 1, -1] - [0, 0, 0.0020]
    lb.warp(flank)
    body += [lf, mir(lf), lb, mir(lb)]

    # ---------------------------------------------------------------- crane breast at the front
    K1, K2, K3 = (0, 0.1575, -0.474), (0, 0.098, -0.507), (0, 0.047, -0.494)
    S1, S2, S3 = (-0.026, 0.1590, -0.437), (-0.040, 0.080, -0.424), (-0.035, 0.121, -0.438)
    B = (0, 0.058, -0.420)
    br = poly3([K1, K2, K3, S1, S2, S3, B], [(0, 3, 5, 1), (1, 5, 4), (1, 4, 2), (2, 4, 6)], 'red', mk=1.0, rim=0.0015, d=0.9)
    if br.fn()[0, 0] > 0:
        br.flip()
    body += [br, mir(br)]

    # ---------------------------------------------------------------- necks, heads, beaks
    def neck(path, wid, dep, side_, seed):
        """Folded neck: three-sided strip with a ridge in front, open fold behind. path = points of the ridge."""
        path = np.asarray(path, float)
        t = unit(np.gradient(path, axis=0))
        rings = []
        for p, tt, w, d in zip(path, t, wid, dep):
            f = V(0, 0, -1)
            bk = unit(np.cross(np.cross(tt, f), tt))
            sd = unit(np.cross(tt, bk))
            rings.append([p, p - bk * d + sd * w, p - bk * d * 0.62, p - bk * d - sd * w])
        return rings

    heads = []
    for sd, path, wid, dep, tip_ in ((1, [(0.020, 0.062, -0.487), (0.026, 0.150, -0.492), (0.029, 0.232, -0.499)], (0.0255, 0.0180, 0.0090), (0.044, 0.032, 0.018), 1),
                                     (-1, [(-0.016, 0.056, -0.492), (-0.028, 0.100, -0.520), (-0.036, 0.142, -0.541)], (0.0250, 0.0170, 0.0090), (0.042, 0.030, 0.018), 2)):
        rg = neck(path, wid, dep, sd, 0)
        n = len(rg)
        vs = [q for r in rg for q in r]
        fs = [[4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a] for i in range(n - 1) for a in range(4)]
        nk = outward(poly3(vs, fs, 'red', mk=1.0, rim=0.0011, d=0.8))
        # head: folded lozenge with a crest, looking forward and slightly down
        o = np.array(path[-1])
        pit = 16 if sd > 0 else 24
        hv = np.array([(0, 0.004, 0.022), (0, 0.021, 0.006), (0, 0.0155, -0.017), (0, 0.004, -0.032), (0, -0.007, -0.021), (0, -0.008, 0.004),
                       (0.0088, 0.0085, 0.006), (0.0078, 0.0045, -0.017), (-0.0088, 0.0085, 0.006), (-0.0078, 0.0045, -0.017)], float)
        hf = [(0, 1, 6), (1, 2, 7, 6), (2, 3, 7), (3, 4, 7), (4, 5, 6, 7), (5, 0, 6), (1, 0, 8), (2, 1, 8, 9), (3, 2, 9), (4, 3, 9), (5, 4, 9, 8), (0, 5, 8)]
        hd = outward(poly3(hv, hf, 'red', mk=1.0, rim=0.0008, d=1.0))
        bk = lathe([(0.0072, 0.0), (0.0078, 0.0025), (0.0068, 0.0042), (0.0054, 0.021), (0.0030, 0.045), (0.0010, 0.0625), (0, 0.0640)], 'brass', (0, 0.0040, -0.0235), (0, -0.05, -1), 9, me=1.0, d=0.8, sm=60)
        bk.warp(lambda p: np.stack([p[:, 0] * 0.84, p[:, 1] - 2.0 * np.maximum(-p[:, 2] - 0.045, 0) ** 2, p[:, 2]], 1))
        eye = [lathe([(0.0040, -0.0006, 'brass', 1.0), (0.0037, 0.0010, 'brass', 1.0), (0.0029, 0.0008, 'bead', 0.0), (0.0020, 0.0020, 'bead', 0.0), (0, 0.0025)], 'brass', (s * 0.0084, 0.0066, -0.0060), (s, 0.15, 0.05), 6, sm=70, d=0.8) for s in (1, -1)]
        ring = []
        h = join(hd, bk, eye, ring)
        h.rot((1, 0, 0), -pit).move(o + V(0, 0.003, 0.004))
        heads.append(join(nk, h))
    body += heads

    # ---------------------------------------------------------------- tail: beam, cord wrap, brass bracket, end lugs
    sec = [(-0.0195, 0.1235), (-0.0135, 0.1165), (0.0135, 0.1165), (0.0195, 0.1235), (0.0195, 0.1485), (0.0125, 0.1555), (-0.0125, 0.1555), (-0.0195, 0.1485)]
    rg = [[(x * k, 0.136 + (y - 0.136) * k + dy, z) for x, y in sec] for z, k, dy in ((-0.008, 1.0, 0), (0.040, 1.0, 0.0), (0.066, 0.95, 0.001), (0.112, 0.92, 0.002))]
    body.append(outward(loft(rg, 'red', hard=range(8), cuts=(2,), mk=1.0, d=0.9, caps=(False, True), paint_of=lambda i, j: 'red' if j % 2 else 'black')))
    # crossing cords and three turns
    def round_beam(z0, z1, turns, r, k0=1.0, n=14, tilt=0.0):
        pts = []
        N = int(n * turns)
        for i in range(N + 1):
            a = 2 * math.pi * i / n
            z = z0 + (z1 - z0) * i / N + tilt * math.sin(a)
            c, s = math.cos(a), math.sin(a)
            q = (abs(c) ** 5 + abs(s) ** 5) ** (-1 / 5.0)
            pts.append((c * q * 0.0208 * k0, 0.136 + s * q * 0.0212 * k0, z))
        return np.array(pts)
    away = lambda p: np.stack([p[:, 0], p[:, 1] - 0.136, 0 * p[:, 2]], 1)
    body.append(wrapcord(round_beam(0.034, 0.056, 3.4, 0.0028, 1.0, 11), away, 0.0034, 'braid'))
    body.append(wrapcord(round_beam(0.012, 0.076, 1.0, 0.0028, 1.05, 12, 0.010), away, 0.0030, 'braid', seg=2, spread=88, phase=0.3))
    body.append(wrapcord(round_beam(0.078, 0.014, 1.0, 0.0028, 1.06, 12, -0.008), away, 0.0030, 'braid', seg=2, spread=88, phase=0.6))
    kn = [cord(spline([(-0.0235, 0.140, 0.040), (-0.030, 0.150, 0.046), (-0.033, 0.141, 0.054), (-0.027, 0.132, 0.050), (-0.029, 0.141, 0.041), (-0.034, 0.150, 0.050), (-0.030, 0.139, 0.058), (-0.0235, 0.131, 0.048)], 2), 0.0032, 'braid', 4, phase=0.1)]
    body += kn
    # bracket: strap round the beam, pin with nut
    def strap(z0, z1, k, th, paint='brass', sw='brass_sw', seed=0):
        a = [(x * k, 0.138 + (y - 0.136) * k) for x, y in sec]
        b = [(x * k + math.copysign(th, x), 0.138 + (y - 0.136) * k + math.copysign(th, y - 0.136)) for x, y in sec]
        r = [[(x, y, z0) for x, y in a], [(x, y, z0) for x, y in b], [(x, y, z1) for x, y in b], [(x, y, z1) for x, y in a]]
        return loft(r, paint, hard=range(8), caps=(False, False), me=1.0, d=0.8, sm_len=30, sw=sw, seed=seed, er=0.0007)
    st = strap(0.0745, 0.0935, 0.94, 0.0030, 'strap', None)
    body.append(st if (st.fn() * (st.p.mean(1) - V(0, 0.138, 0.084))).sum() > 0 else st.flip())
    lug = np.array([(0.090, 0.1190)] + [(0.1125 + 0.0212 * math.cos(math.radians(q)), 0.1398 + 0.0224 * math.sin(math.radians(q))) for q in np.linspace(-84, 98, 9)] + [(0.090, 0.1605)])
    lg = plate(lug, 0.0055, 'red', rim=0.0013, side='bronze_sw', d=0.9, db=0.35, mk=1.0).frame((-0.0190, 0, 0), (0, 0, 1), (0, 1, 0), (-1, 0, 0))
    body += [lg, mir(lg)]
    body.append(lathe([(0.0, -0.0292), (0.0044, -0.0286), (0.0050, -0.0250), (0.0088, -0.0244), (0.0086, -0.0220)], 'brass', (0, 0.1385, 0.112), (1, 0, 0), 7, me=1.0, sw='brass_sw', seed=7))
    body.append(mir(body[-1]))
    body.append(lathe([(0.0105, -0.0165), (0.0105, 0.0165)], 'bronze', (0, 0.1385, 0.112), (1, 0, 0), 12, me=1.0, sw='bronze_sw', seed=1))

    # ---------------------------------------------------------------- grip
    gy = np.array([0.094, 0.074, 0.056, 0.036, 0.008, -0.020, -0.048, -0.077, -0.103, -0.119])
    zc = np.array([-0.006, -0.010, -0.0075, -0.002, 0.0080, 0.0185, 0.0298, 0.0422, 0.0540, 0.0612])
    dz = np.array([0.050, 0.044, 0.0372, 0.0326, 0.0302, 0.0300, 0.0313, 0.0336, 0.0358, 0.0369])
    dx = np.array([0.0212, 0.0214, 0.0208, 0.0198, 0.0190, 0.0192, 0.0200, 0.0210, 0.0218, 0.0222])

    gr, cp, wrap = grip(gy, zc, dz * 0.93, dx, 'wood', 'cap')
    orn.append(dict(k='grip', c=gr.ch[0]))
    body += [gr, cp, wrap(-0.034, 0.0086, 5.2, 0.0046, 'braid')]      # five leaning turns of cord

    # ---------------------------------------------------------------- trigger and guard
    pth = spline([(0.0565, -0.0915), (0.0440, -0.0900), (0.0240, -0.0865), (0.0085, -0.0740), (0.0035, -0.0560), (0.0100, -0.0380), (0.0250, -0.0290), (0.0420, -0.0275)], 2)
    t = unit(np.gradient(pth, axis=0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    rg = [[(sx * 0.0042, p[0] + k[0] * h, p[1] + k[1] * h) for sx, h in ((-1, -0.0014), (1, -0.0014), (1, 0.0014), (-1, 0.0014))] for p, k in zip(pth, n)]
    body.append(outward(loft(rg, 'bronze', me=1.0, strip='bronze', caps=(False, False), seed=2)))
    pth = spline([(0.0590, -0.0585), (0.0470, -0.0565), (0.0330, -0.0590), (0.0215, -0.0665)], 2)
    t = unit(np.gradient(pth, axis=0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    hh = np.linspace(0.0036, 0.0016, len(pth))
    trg = outward(loft([[(sx * 0.0034, p[0] + k[0] * h * e, p[1] + k[1] * h * e) for sx, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p, k, h in zip(pth, n, hh)], 'brass', me=1.0, strip='brass', caps=(False, True), seed=4))

    # ---------------------------------------------------------------- wheels
    def wheel(N, th, hub, seed, phase=0.0, spokes=5):
        g = gearwheel(N, MOD, th, 'gear', spokes=spokes, hub=0.30, rim=0.74, phase=phase, d=1.0 if N > 20 else 1.0, seed=seed)
        rf = N * MOD / 2
        k = rf / 0.0540
        k = k ** 0.5
        hb = lathe([(0.0155 * k, 0.0), (0.0155 * k, 0.0022), (0.0122 * k, 0.0030), (0.0118 * k, 0.0054), (0.0072 * k, 0.0058), (0.0068 * k, 0.0090), (0.0040 * k, 0.0096), (0.0036 * k, 0.0116), (0, 0.0122)],
                   'gear', (0, 0, th / 2), (0, 0, 1), 13 if N > 20 else 11, me=1.0, d=0.9)
        return join(g, hb)
    big = wheel(36, 0.0070, 0, 11)
    # left wheel: big gear with the string reel on its shaft
    reel = lathe([(0.0360, 0.0265, 'gear'), (0.0360, 0.0295, 'gear'), (0.0300, 0.0300, 'reel'), (0.0300, 0.0625, 'gear'), (0.0498, 0.0626, 'gear')], 'reel', (0, 0, 0), (-1, 0, 0), 20, me=1.0, d=1.05, sm=30)
    wl = join(big.copy(False).rot((0, 1, 0), -90).move(-0.066, 0, 0), reel.copy(False)).move(0, GL[1], GL[2])
    shaft = lathe([(0.009, 0.020), (0.009, 0.030)], 'brass', (0, GL[1], GL[2]), (-1, 0, 0), 10, me=1.0, sw='brass_sw')
    wr = join(big.copy().rot((0, 1, 0), 90).move(0.0300, GL[1], GL[2]), lathe([(0.0360, 0.0264), (0.0496, 0.0264)], 'gear', (0, GL[1], GL[2]), (1, 0, 0), 10, me=1.0, sw='brass_sw', seed=3))
    # pinion on the left, on its own post
    r12 = (36 + 18) * MOD / 2
    an = math.radians(21)
    pc = V(-0.066, GL[1] + r12 * math.sin(an), GL[2] + r12 * math.cos(an))
    small = wheel(18, 0.0064, 0, 21, phase=0.0, spokes=5)
    # turn the pinion so that its gap meets the tooth of the big wheel
    sp = small.copy(False).rot((0, 1, 0), -90)
    a_big = (math.degrees(math.atan2(pc[1] - GL[1], pc[2] - GL[2]))) % 10.0                 # local tooth phase of the big wheel in the contact direction
    turn = -(a_big * 2) + 10.0
    sp.rot((1, 0, 0), -turn + 0.0).move(*pc)
    pin = sp
    body.append(shaft)
    body.append(lathe([(0.0135, 0.0215), (0.0135, 0.0245), (0.0062, 0.0255), (0.0062, 0.0630)], 'bronze', (0, pc[1], pc[2]), (-1, 0, 0), 10, me=1.0, sw='bronze_sw', seed=9))

    # ---------------------------------------------------------------- nut (string holder) with the spindle
    ck = np.array([(-0.0175, 0.1615), (0.0185, 0.1615), (0.0200, 0.1660), (0.0160, 0.1740), (0.0125, 0.1870), (0.0040, 0.1925), (-0.0080, 0.1905), (-0.0150, 0.1820), (-0.0190, 0.1700)])
    cp = plate(ck, 0.0030, 'cheek', rim=0.0011, rim_paint='gold', side='brass_sw', me=1.0, d=1.2, db=0.5).frame((-0.0118, 0, ZN), (0, 0, 1), (0, 1, 0), (-1, 0, 0))
    nut = [cp, mir(cp)]
    nut.append(lathe([(0.0088, -0.0105), (0.0100, -0.0075), (0.0082, -0.0060), (0.0082, 0.0060), (0.0100, 0.0075), (0.0088, 0.0105)], 'reel', (0, 0.1785, ZN - 0.002), (1, 0, 0), 10, me=1.0, d=1.0))
    kn = lathe([(0.0128, 0.0134, 'knurl'), (0.0135, 0.0186, 'gear'), (0.0122, 0.0198, 'gear'), (0.0066, 0.0200), (0.0060, 0.0214), (0.0042, 0.0218), (0.0036, 0.0240), (0.0, 0.0246)], 'gear', (0, 0.1770, ZN - 0.002), (-1, 0, 0), 12, me=1.0, d=1.1)
    nut += [kn, mir(kn)]
    sl = [(x, y, z) for x, y, z in ((-0.0235, 0.1607, -0.020), (0.0235, 0.1607, -0.020), (0.0235, 0.1607, 0.021), (-0.0235, 0.1607, 0.021))]
    bx = loft([[(x, y, z + ZN) for x, y, z in sl], [(x * 0.96, y + 0.0028, z * 0.96 + ZN) for x, y, z in sl]], 'brass', hard=range(4), me=1.0, caps=(False, False), sw='brass_sw', seed=8)
    nut.append(outward(bx))
    for sx in (-1, 1):                                              # sled top either side of the dart
        q = [(sx * 0.0066, -0.0192), (sx * 0.0226, -0.0192), (sx * 0.0226, 0.0202), (sx * 0.0066, 0.0202)]
        nut.append(panel([(a, -b) for a, b in q], 'brass', me=1.0, d=0.8).frame((0, 0.1635, ZN), (1, 0, 0), (0, 0, -1), (0, 1, 0)))
    # hook and red binding where both strings meet
    nut.append(torus(0.0050, 0.0016, 'brass', (0, 0.1880, ZN + 0.0150), (1, 0, 0), 9, 4, me=1.0, sw='brass_sw', seed=2))
    nut.append(cord([(0.0065 * math.cos(a), 0.1815 + 0.0008 * a, ZN + 0.0165 + 0.0048 * math.sin(a)) for a in np.linspace(0, 4 * math.pi, 13)], 0.0024, 'twist', 4))
    nut = join(nut)

    # ---------------------------------------------------------------- wings (right one built, left one mirrored)
    w = []
    w1 = O.branch([(0.040, -0.056), (0.060, -0.041), (0.090, -0.027), (0.128, -0.018), (0.172, -0.017), (0.222, -0.014), (0.272, -0.009), (0.318, -0.003)], 0.0044, seed=11, twigs=12, bloom=(0.0075, 0.0125), nbloom=7, tl=(0.012, 0.038))
    w1b = O.branch([(0.050, -0.050), (0.056, -0.026), (0.066, -0.002), (0.070, 0.018)], 0.0024, seed=31, twigs=5, bloom=(0.0060, 0.0080), nbloom=2)
    w1.strokes += w1b.strokes
    w1.blooms += w1b.blooms
    w1.buds += w1b.buds
    w2 = O.branch([(0.148, -0.046), (0.172, -0.028), (0.205, -0.014), (0.240, -0.008), (0.280, -0.004), (0.318, -0.002)], 0.0038, seed=44, twigs=11, bloom=(0.0070, 0.0110), nbloom=6, tl=(0.012, 0.034))
    w2b = O.branch([(0.036, 0.040), (0.052, 0.022), (0.074, 0.012), (0.100, 0.010)], 0.0026, seed=52, twigs=6, bloom=(0.0065, 0.0085), nbloom=2)
    w2.strokes += w2b.strokes
    w2.blooms += w2b.blooms
    w2.buds += w2b.buds
    # the plates lie on each other like feathers; an inner end that reached further back would come out through the front of the plate before it, because the limb bends there
    for i, (a0, a1, s0, s1, lift) in enumerate(((0.026, 0.140, 0.000, 0.006, -0.0034), (0.1270, 0.252, 0.0020, 0.006, 0.0), (0.2402, 0.345, 0.0018, 0.0, 0.0034))):
        out, cre = wing_plate(a0, a1, s0, s1)
        if i == 2:
            out = np.array([p for p in out if p[0] < 0.3451 + 0.001])
            cre[1] = (0.345, fold(0.345))
        pl = plate(out, 0.0028, 'red', rim=0.0016, inlay=w2.solids(0.0021, out, 0.0024), inlay_paint='maki', d=1.0, db=0.85, mk=1.0, lines=[cre], er=0.0008)
        cf = pl.ch[0]
        # the front face (local -z) gets its own drawing
        cb = pl.ch[-1]
        orn.append(dict(k='orn', c=cf, o=w2))
        orn.append(dict(k='orn', c=cb, o=w1, flip=True))
        pl.warp(wing_map(min(i + 1, 3), lift))
        w.append(pl)
    # root: gusset between breast and first plate, and the limb core that carries the plates
    f0 = wing_map(0)
    g = np.array([(-0.012, 0.046), (0.036, wt(0.036) - 0.001), (0.038, -0.050), (-0.012, -0.030)])
    gs = plate(g[::-1], 0.0060, 'red', rim=0.0016, d=0.7, db=0.7, mk=1.0).warp(f0)
    w.append(gs)
    for s, k in ((0.133, 2), (0.246, 3)):                           # brass clips over the seams, front and back
        f = wing_map(k)
        for y0, y1 in ((wt(s) - 0.013, wt(s) + 0.0012), (wb(s) - 0.0012, wb(s) + 0.012)):
            q = np.array([(s - 0.0035, y0), (s + 0.0035, y0), (s + 0.0035, y1), (s - 0.0035, y1)])
            for z, sg in ((0.0048, 1),):
                pp = f(np.array([(x, y, z) for x, y in q]))
                c = chart(0.9)
                w.append(onto(tris([[pp[0], pp[1], pp[2]], [pp[0], pp[2], pp[3]]] if sg > 0 else [[pp[2], pp[1], pp[0]], [pp[3], pp[2], pp[0]]], [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sg > 0 else [[q[2], q[1], q[0]], [q[3], q[2], q[0]]], c, 'brass', me=1.0), 'brass_sw', seed=int(s * 1000) + sg))
    # end clamp: brass collar, red cap, eye for the string
    f = wing_map(3)
    tc = fold(0.35)
    box = lambda s, h, d, z=0.004: f(np.array([(s, tc - h, z - d), (s, tc - h * 1.0, z + d), (s, tc - h * 0.45, z + d * 1.5), (s, tc + h * 0.45, z + d * 1.5), (s, tc + h, z + d), (s, tc + h, z - d), (s, tc + h * 0.45, z - d * 1.5), (s, tc - h * 0.45, z - d * 1.5)]) - V(0, 0, 0))
    cl = loft([box(0.336, 0.0125, 0.0062), box(0.336, 0.0150, 0.0078), box(0.350, 0.0150, 0.0078), box(0.350, 0.0125, 0.0062)], 'brass', hard=range(8), me=1.0, caps=(False, False), sm_len=30, d=0.9)
    ctr = f(np.array([(0.343, tc, 0.004)]))[0]
    w.append(cl if (cl.fn() * (cl.p.mean(1) - ctr)).sum() > 0 else cl.flip())
    cc = outward(loft([box(0.3495, 0.0125, 0.0062), box(0.3585, 0.0112, 0.0056), box(0.3635, 0.0058, 0.0030)], 'red', hard=range(8), mk=1.0, caps=(False, True), sm_len=20, d=0.8))
    w.append(cc)
    tip = f(np.array([(0.347, tc + 0.004, 0.018)]))[0]
    for k in range(1):                                              # string bound round the collar
        q = box(0.3410 + 0.0046 * k, 0.0156, 0.0086)
        q = np.vstack([q, q[:1]])
        w.append(wrapcord(q, q - f(np.array([(0.3410 + 0.0046 * k, tc, 0.004)])), 0.0027, 'twist', seg=2, spread=85, phase=0.31 * k))
    wing_r = join(w)
    wing_l = mir(wing_r)

    # ---------------------------------------------------------------- strings, magazine, dart, knot
    hook = V(0.0035, 0.1865, ZN + 0.0165)
    tr = tip
    d = hook - tr
    spts = [tr + d * u for u in np.linspace(0, 1, 5)]               # drawn tight: straight, just clear of the big wheel's teeth
    str_r = cord(spts, 0.0025, 'twist', 5)
    str_l = str_r.copy().mirror(0)
    P['stringdata'] = (tr, hook)

    drum = []
    R0 = 0.0385
    drum.append(lathe([(0.0150, -0.0530, 'drumface'), (R0 - 0.004, -0.0530, 'brass'), (R0 - 0.0012, -0.0530, 'brass'), (R0, -0.0515, 'brass'), (R0, -0.0440, 'drum', 0.0),
                       (R0, 0.0440, 'brass', 1.0), (R0, 0.0515, 'brass', 1.0), (R0 - 0.0012, 0.0530, 'drumface', 1.0), (0.0150, 0.0530)], 'drumface', (0, YDR, ZDR), (0, 0, -1), 20, me=1.0, mk=1.0, d=0.7))
    drum.append(lathe([(0.0, -0.0670), (0.0062, -0.0665), (0.0070, -0.0612), (0.0135, -0.0600), (0.0150, -0.0530)], 'brass', (0, YDR, ZDR), (0, 0, -1), 12, me=1.0, sw='brass_sw', seed=6))
    drum.append(lathe([(0.0150, 0.0530), (0.0110, 0.0580), (0.0, 0.0585)], 'brass', (0, YDR, ZDR), (0, 0, -1), 12, me=1.0, sw='brass_sw', seed=7))
    thin = []
    for i in range(10):
        a = 2 * math.pi * (i + 0.5) / 10
        c = V(math.cos(a) * 0.0265, YDR + math.sin(a) * 0.0265, ZDR + 0.0530)
        for k in (0, 1):
            b = a + math.radians(45 + 90 * k)
            u = V(math.cos(b), math.sin(b), 0) * 0.0062
            q = [c - u, c + u, c + u + V(0, 0, 0.0105), c - u + V(0, 0, 0.0105)]
            thin.append(onto(tris([[q[0], q[1], q[2]], [q[0], q[2], q[3]]], [[(0, 0), (0.0124, 0), (0.0124, 0.0105)], [(0, 0), (0.0124, 0.0105), (0, 0.0105)]], chart(1.0), 'redpaper', er=0), 'fold_sw', seed=i * 2 + k) if 'fold_sw' in F.SW else None)
    drum = join(drum)

    dart_std, dart_thin = dart()
    tas = tassel()

    # ---------------------------------------------------------------- nodes
    m.node('Sunspindle')
    m.node('Cradle', 'Sunspindle', std=join(body))
    m.node('Trigger', 'Cradle', (0, 0.0590, -0.0585), std=trg)
    for nm, at, g, face in (('WheelL', V(0, GL[1], GL[2]), wl, big), ('WheelR', V(0, GL[1], GL[2]), wr, big), ('PinionL', pc, pin, small)):
        q = g.ch == face.ch[0]                                      # their fronts are drawn from both sides: past the frame one looks at the teeth from behind
        m.node(nm, 'Cradle', at, std=g.pick(~q), thin=g.pick(q))
    m.node('WingL', 'Cradle', (-RW[0], RW[1], RW[2]), std=wing_l)
    m.node('WingR', 'Cradle', tuple(RW), std=wing_r)
    m.node('Nut', 'Cradle', (0, AX, ZN), std=nut)
    m.node('StringL', 'Cradle', tr * V(-1, 1, 1), std=str_l)
    m.node('StringR', 'Cradle', tr, std=str_r)
    m.node('Drum', 'Cradle', (0, YDR, ZDR), std=drum, thin=join(thin) if thin and thin[0] is not None else None)
    m.node('PaperDart', 'Cradle', (0, AX, 0.0), std=dart_std, thin=dart_thin)
    m.node('Knot', 'Cradle', (-0.0310, 0.1330, 0.0520), std=tas)
    m.socket('Muzzle', 'Cradle', (0, AX, -0.640))
    m.socket('Sight', 'Cradle', (0, 0.1980, -0.060))
    m.socket('Support', 'Cradle', (0, 0.065, -0.234))
    m.socket('GripR', 'Cradle', (0, 0, 0))
    m.socket('GripL', 'Cradle', (0, 0.066, -0.335))
    m.socket('Mag', 'Drum', (0, YDR, ZDR))
    clips(m, tr, hook)
    P['orn'] = orn
    P['tip'], P['hook'] = tr, hook
    return m, P


def clips(m, tip, hook):
    """Unfold, Release (one shot; at 600 rounds a minute the clip is restarted after 0.1 s, everything has come home by then), Reload, Idle"""
    pv = {'R': RW, 'L': RW * V(-1, 1, 1)}

    def strings(times, wing, nut):
        """Tracks for wings, nut and both string halves. wing = per time (turn about y forwards, turn about z up) in degrees; nut = offset along z"""
        out = []
        for side, sx in (('R', 1.0), ('L', -1.0)):
            t0, h0, p0 = tip * V(sx, 1, 1), hook * V(sx, 1, 1), pv[side]
            rw, T, R, S = [], [], [], []
            for (ay, az), dz in zip(wing, nut):
                q = qmul(qrot((0, 1, 0), sx * ay), qrot((0, 0, 1), sx * az))
                rw.append(q)
                t1 = p0 + qmat(q) @ (t0 - p0)
                h1 = h0 + V(0, 0, dz)
                T.append(t1 - t0)
                R.append(qbetween(h0 - t0, h1 - t1))
                S.append(np.full(3, np.linalg.norm(h1 - t1) / np.linalg.norm(h0 - t0)))
            out += [('Wing' + side, 'r', times, rw), ('String' + side, 't', times, T), ('String' + side, 'r', times, R), ('String' + side, 's', times, S)]
        out.append(('Nut', 't', times, [(0, 0, z) for z in nut]))
        return out
    spin = lambda ax, times, degs: [qrot(ax, d) for d in degs]
    X = (1, 0, 0)
    # -- one shot
    ts = [0, 0.018, 0.030, 0.045, 0.086, 0.100, 0.150, 0.340]
    tr = strings(ts, [(0, 0), (7.5, 2.0), (6.0, -2.6), (6.8, 0.8), (0, -0.9), (0, 0.5), (0, 0), (0, 0)], [0, -0.128, -0.120, -0.128, 0.002, 0, 0, 0])
    m.clip('Release', 0.34, *tr,
           ('Cradle', 't', [0, 0.032, 0.095, 0.20, 0.34], [(0, 0, 0), (0, 0.0045, 0.0170), (0, 0.0008, 0.0030), (0, 0, 0), (0, 0, 0)]),
           ('Cradle', 'r', [0, 0.040, 0.120, 0.34], [qrot(X, 0), qrot(X, 0.9), qrot(X, 0.0), qrot(X, 0)]),
           ('WheelL', 'r', [0, 0.022, 0.055, 0.088, 0.34], spin(X, 0, [0, -6, 34, 72, 72])), ('WheelR', 'r', [0, 0.022, 0.055, 0.088, 0.34], spin(X, 0, [0, -6, 34, 72, 72])),
           ('PinionL', 'r', [0, 0.022, 0.040, 0.064, 0.088, 0.34], spin(X, 0, [0, 12, -40, -92, -144, -144])),
           ('Drum', 'r', [0, 0.030, 0.082, 0.34], spin((0, 0, 1), 0, [0, 0, 36, 36])),
           ('Trigger', 'r', [0, 0.020, 0.070, 0.100, 0.34], spin(X, 0, [0, -13, -13, 0, 0])),
           ('PaperDart', 't', [0, 0.017, 0.018, 0.055, 0.084, 0.34], [(0, 0, 0), (0, 0, -0.300), (0, -0.030, 0.012), (0, -0.030, 0.012), (0, 0, 0), (0, 0, 0)]),
           ('PaperDart', 's', [0, 0.017, 0.018, 0.054, 0.074, 0.34], [(1, 1, 1), (1, 1, 1), (0.001,) * 3, (0.001,) * 3, (1, 1, 1), (1, 1, 1)]),
           ('Knot', 'r', [0, 0.05, 0.14, 0.24, 0.34], spin(X, 0, [0, 14, -9, 4, 0])))
    # -- wings open when the weapon is drawn
    ts = [0, 0.10, 0.20, 0.27, 0.35, 0.44]
    tr = strings(ts, [(-14, 62), (-9, 40), (3, 4), (6, -6), (3, 1.5), (0, 0)], [-0.150, -0.145, -0.128, -0.125, -0.050, 0])
    m.clip('Unfold', 0.44, *tr,
           ('WheelL', 'r', [0, 0.26, 0.42, 0.44], spin(X, 0, [0, 0, 72, 72])), ('WheelR', 'r', [0, 0.26, 0.42, 0.44], spin(X, 0, [0, 0, 72, 72])),
           ('PinionL', 'r', [0, 0.26, 0.34, 0.42, 0.44], spin(X, 0, [0, 0, -72, -144, -144])),
           ('PaperDart', 't', [0, 0.30, 0.40, 0.44], [(0, -0.030, 0.012), (0, -0.030, 0.012), (0, 0.001, 0), (0, 0, 0)]),
           ('PaperDart', 's', [0, 0.29, 0.36, 0.44], [(0.001,) * 3, (0.001,) * 3, (1, 1, 1), (1, 1, 1)]),
           ('Knot', 'r', [0, 0.12, 0.23, 0.34, 0.44], spin(X, 0, [10, 22, -26, 8, 0])))
    # -- the drum comes out to the lower left, a full one goes in, the wheels wind the string back
    ts = [0, 0.05, 0.10, 1.30, 1.42, 1.54, 1.66, 1.78, 1.90]
    tr = strings(ts, [(0, 0), (7.5, 1.5), (7, 0), (7, 0), (5.2, 0), (3.4, 0), (1.6, 0), (0, -0.4), (0, 0)], [0, -0.128, -0.125, -0.125, -0.094, -0.062, -0.030, 0, 0])
    turn = [0, 72, 144, 216, 288, 288]
    tw = [1.30, 1.42, 1.54, 1.66, 1.78, 1.90]
    m.clip('Reload', 1.90, *tr,
           ('Cradle', 'r', [0, 0.22, 0.60, 1.08, 1.20, 1.27, 1.45, 1.90], [qrot((0, 0, 1), 0), qmul(qrot((0, 0, 1), -16), qrot(X, 7)), qmul(qrot((0, 0, 1), -19), qrot(X, 9)), qmul(qrot((0, 0, 1), -17), qrot(X, 8)),
                                                                                 qmul(qrot((0, 0, 1), -14), qrot(X, 10)), qmul(qrot((0, 0, 1), -15), qrot(X, 6)), qmul(qrot((0, 0, 1), -6), qrot(X, 2)), qrot((0, 0, 1), 0)]),
           ('Drum', 't', [0, 0.20, 0.30, 0.42, 0.62, 0.63, 0.80, 1.02, 1.14, 1.20, 1.90], [(0, 0, 0), (0, 0, 0), (-0.004, -0.020, 0.004), (-0.030, -0.085, 0.020), (-0.090, -0.300, 0.080), (-0.100, -0.320, 0.120), (-0.100, -0.320, 0.120),
                                                                                            (-0.022, -0.090, 0.014), (-0.002, -0.016, 0.002), (0, 0, 0), (0, 0, 0)]),
           ('Drum', 'r', [0, 0.10, 0.22, 0.42, 0.62, 0.80, 1.02, 1.14, 1.20, 1.28, 1.90], [qrot((0, 0, 1), 0), qrot((0, 0, 1), 0), qrot((0, 0, 1), 24), qmul(qrot((0, 0, 1), 40), qrot(X, -12)), qmul(qrot((0, 0, 1), 60), qrot(X, -40)), qmul(qrot((0, 0, 1), -40), qrot(X, -34)),
                                                                                            qmul(qrot((0, 0, 1), -28), qrot(X, -10)), qrot((0, 0, 1), -24), qrot((0, 0, 1), -20), qrot((0, 0, 1), 0), qrot((0, 0, 1), 0)]),
           ('WheelL', 'r', [0, 0.05] + tw, spin(X, 0, [0, -20] + [q - 20 if q < 288 else q for q in turn])), ('WheelR', 'r', [0, 0.05] + tw, spin(X, 0, [0, -20] + [q - 20 if q < 288 else q for q in turn])),
           ('PinionL', 'r', [0, 1.30] + [1.30 + 0.06 * i for i in range(1, 9)] + [1.90], spin(X, 0, [0, 0] + [-72 * i for i in range(1, 9)] + [-576])),
           ('PaperDart', 't', [0, 0.05, 0.06, 1.62, 1.76, 1.90], [(0, 0, 0), (0, -0.030, 0.012), (0, -0.030, 0.012), (0, -0.030, 0.012), (0, 0, 0), (0, 0, 0)]),
           ('PaperDart', 's', [0, 0.02, 0.05, 1.61, 1.70, 1.90], [(1, 1, 1), (1, 1, 1), (0.001,) * 3, (0.001,) * 3, (1, 1, 1), (1, 1, 1)]),
           ('Knot', 'r', [0, 0.25, 0.5, 0.8, 1.1, 1.25, 1.4, 1.6, 1.9], [qrot((0, 0, 1), a) for a in (0, 18, 12, 18, 13, 22, 4, -4, 0)]))
    # -- breathing
    ts = [0, 0.8, 1.6, 2.4, 3.2]
    tr = strings(ts, [(0, 0), (0.25, 0.35), (0, 0), (-0.2, -0.3), (0, 0)], [0] * 5)
    m.clip('Idle', 3.2, *tr, ('Knot', 'r', [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4, 2.8, 3.2], [qmul(qrot(X, a), qrot((0, 0, 1), b)) for a, b in ((0, 1.5), (2.4, 0.5), (3.0, -1.4), (1.6, -2.2), (-0.6, -1.2), (-2.6, 0.6), (-3.1, 1.8), (-1.8, 2.3), (0, 1.5))]))


def fin(root0, root1, tip0, tip1, up, bend, paint, seg=2):
    """One folded paper wing of the dart: thin sheet with a crease from the front of its root to its trailing corner."""
    a, b, c, d = (np.asarray(x, float) for x in (root0, root1, tip1, tip0))
    m = (a * 0.25 + d * 0.75)
    e = (b + c) / 2 + np.asarray(up, float) * bend
    v = [a, b, e, c, d]
    return poly3(v, [(0, 1, 2), (0, 2, 3, 4)], paint, d=0.9, er=0)


def dart():
    """The dart on the rail: ivory shaft, steel point, folded paper tail"""
    z0 = -0.452
    sh = lathe([(0.0, z0 - 0.0005), (0.0016, z0 + 0.004), (0.0046, z0 + 0.0235, 'steel', 1.0), (0.0053, z0 + 0.026, 'steel', 1.0), (0.0053, z0 + 0.0285, 'ivory', 0.0), (0.0056, z0 + 0.030, 'ivory', 0.0), (0.0056, -0.090, 'thread', 0.0), (0.0062, -0.0885, 'thread', 0.0), (0.0062, -0.0775, 'thread', 0.0), (0.0054, -0.076, 'ivory', 0.0), (0.0050, 0.004), (0.0, 0.006)],
               'steel', (0, AX, 0), (0, 0, 1), 10, me=1.0, d=0.75, sm=50)
    std = [sh]
    thin = []
    for a, sp, l in ((-9, 0.054, 1.0), (189, 0.054, 1.0), (62, 0.046, 0.92), (118, 0.046, 0.92)):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        r = lambda q, z: V(c * q, AX + s * q, z)
        u = V(-s, c, 0)
        f = fin(r(0.0040, -0.0755), r(0.0040, 0.012), r(sp * 0.86, -0.004 * l), r(sp, 0.030 * l), u, 0.0045 if c > 0 else -0.0045, 'paper')
        thin.append(f)
    return join(std), join(thin)


def tassel():
    """Small red knot with two cord ends that hangs from the wrap"""
    o = V(-0.0310, 0.1330, 0.0520)
    s = [cord([o, o + V(-0.0015, -0.010, 0.001), o + V(-0.001, -0.022, 0.0)], 0.0019, 'twist', 5)]
    s.append(ball(0.0058, 'braid', o + V(-0.001, -0.0265, 0), 7, 4, sw='braid'))
    s.append(lathe([(0.0030, 0.0), (0.0042, 0.0022), (0.0042, 0.0070), (0.0050, 0.0085), (0.0050, 0.0100), (0.0036, 0.0105)], 'brass', o + V(-0.001, -0.0315, 0), (0, -1, 0), 8, me=1.0, sw='brass_sw', seed=3))
    s.append(lathe([(0.0036, 0.0), (0.0052, 0.010), (0.0060, 0.030), (0.0066, 0.046), (0.0, 0.044)], 'fringe', o + V(-0.001, -0.0415, 0), (0, -1, 0), 8, d=0.9, sm=80))
    return join(s)


def sundart():
    """Projectile: folded red paper dart with a bronze needle tip, 14 cm. Points to -z, centre of mass at the origin."""
    m = Model('SunDart')
    z0 = -0.070
    s = [lathe([(0.0, z0), (0.0011, z0 + 0.006), (0.0024, z0 + 0.026), (0.0034, z0 + 0.030, 'gold', 1.0), (0.0034, z0 + 0.0335, 'red', 0.0), (0.0030, z0 + 0.0345, 'red', 0.0), (0.0024, 0.046), (0, 0.047)], 'brass', (0, 0, 0), (0, 0, 1), 8, me=1.0, sm=50, d=0.55)]
    th = []
    for a in (-8, 188, 62, 118):
        c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
        r = lambda k, z: V(c * k, q * k, z)
        f = fin(r(0.0018, -0.030), r(0.0018, 0.052), r(0.0195, 0.040), r(0.0215, 0.070), V(-q, c, 0), 0.0022 if c > 0 else -0.0022, 'redpaper')
        f.uv[...] = np.stack([f.p[..., 2] + 0.0310, np.hypot(f.p[..., 0], f.p[..., 1])], -1)
        f.ch[:], f.inst[:], f.er[:] = F.SW['vane_sw'][0], 1, 0
        th.append(f)
    m.node('SunDart')
    m.node('Shaft', 'SunDart', std=join(s), thin=join(th))
    m.socket('Tip', 'SunDart', (0, 0, z0))
    m.socket('Trail', 'SunDart', (0, 0, 0.066))
    q = [qrot((0, 0, 1), a) for a in (0, 90, 180, 270, 360)]
    m.clip('Flight', 0.64, ('Shaft', 'r', [0, 0.16, 0.32, 0.48, 0.64], q))
    return m


# ------------------------------------------------------------------ painting

RED, REDD = (0.238, 0.0138, 0.0072), (0.088, 0.0050, 0.0038)
GOLD, GOLDD = (0.84, 0.515, 0.170), (0.20, 0.090, 0.028)
BRASS, BRASSD = (0.60, 0.345, 0.100), (0.100, 0.050, 0.017)
BRONZE, BRONZED = (0.33, 0.205, 0.100), (0.055, 0.034, 0.020)


def glaze(p, m, w=0.0085, k=0.42):
    """Old lacquer is darker where it pooled and was never rubbed: beside the folds and rims, unevenly"""
    n = p.n3(0.026, 71, 3, m=m)
    e = np.clip(1 - p.at.edge / (w * np.maximum(1 + 0.6 * n, 0.1)), 0, 1) ** 1.6
    p.var(m * np.clip(e * (0.75 + 0.7 * n) + 0.30 * sm(0.15, 0.8, 0.25 + 0.6 * n), 0, 1), 1 - k)


def crown(p, m, slope=0.13, small=0.003):
    """Boards that a hand has rubbed down are never dead flat: they fall off towards their borders, so light wanders over them instead of flashing on a whole board at once.
    Every piece of m between sharp edges gets the shape of a skin blown up from behind (its slope is `slope` at the borders); narrow pieces get less"""
    import scipy.sparse as sp
    from scipy.sparse.linalg import spsolve
    at = p.at
    inside = m & at.ok & (at.edge > 0.8 / at.tpm)
    lab, n = ndi.label(inside)
    wide = ndi.distance_transform_edt(inside) / at.tpm                                         # half the width of the piece here, in metres
    ids = np.arange(1, n + 1)
    half = ndi.maximum(wide, lab, ids)
    # a border that is only a cut in a smooth skin must not become a ridge: there the piece reaches the end of its chart without a sharp edge
    rim = inside & ~ndi.binary_erosion(inside)
    cut = ndi.sum(rim & ndi.binary_dilation(~at.ok), lab, ids) / np.maximum(ndi.sum(rim, lab, ids), 1)
    good = np.concatenate([[False], (half > small) & (cut < 0.04)])
    inside &= good[lab]
    u, S = None, 8
    for S in (4, 2, 1):                                                                        # laplace(u) = -1: solved outright on the coarse picture, smoothed on the finer ones
        q = inside[S // 2::S, S // 2::S]
        if u is None:
            k = -np.ones(q.shape, int)
            k[q] = np.arange(q.sum())
            rows, cols = [np.arange(q.sum())], [np.arange(q.sum())]
            for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
                w = np.roll(k, d, ax)[q]
                rows.append(np.nonzero(w >= 0)[0])
                cols.append(w[w >= 0])
            A = sp.csr_matrix((np.concatenate([np.full(len(rows[0]), 4.0)] + [np.full(len(r), -1.0) for r in rows[1:]]), (np.concatenate(rows), np.concatenate(cols))))
            u = np.zeros(q.shape)
            u[q] = spsolve(A.tocsc(), np.full(len(rows[0]), float(S * S)))
            continue
        u = ndi.zoom(u, 2, order=1, grid_mode=True, mode='nearest') * q
        for _ in range(90):
            u = 0.25 * (np.roll(u, 1, 0) + np.roll(u, -1, 0) + np.roll(u, 1, 1) + np.roll(u, -1, 1) + S * S) * q
    top = np.concatenate([[1.0], np.maximum(ndi.maximum(u, lab, ids), 1e-9)])
    k = np.concatenate([[0.0], slope * np.clip(half / 0.012, 0.35, 1)])
    p.h += (k[lab] * u / np.sqrt(2 * top[lab]) / at.tpm).astype(np.float32)
    print('  crown: %d pieces, half width %s mm' % (good.sum(), np.round(np.sort(half[good[1:]])[::-1][:12] * 1000, 1).tolist()), flush=True)


def paint(p, B):
    at = p.at
    P = B['P']
    red, rail, black, body = p.is_('red'), p.is_('rail'), p.is_('black'), p.is_('body')
    p.lacquer(red, RED, REDD, 0.24, wave=1.3, seed=1, streak=0.55, worn=(0.44, 0.105, 0.052), rv=0.20)
    glaze(p, red)
    crown(p, p.is_('red', 'maki'))
    p.lacquer(rail, (0.150, 0.0150, 0.0105), (0.036, 0.0070, 0.0056), 0.24, seed=7, worn=(0.30, 0.055, 0.028))
    p.lacquer(black, (0.026, 0.0175, 0.0150), (0.0085, 0.0065, 0.0060), 0.25, seed=9, worn=(0.13, 0.040, 0.022))
    p.lacquer(body, (0.036, 0.0235, 0.0180), (0.0110, 0.0078, 0.0068), 0.33, seed=13, worn=(0.16, 0.070, 0.034), ground=(0.09, 0.045, 0.022))
    p.lacquer(p.is_('drum'), (0.030, 0.0185, 0.0150), (0.0095, 0.0070, 0.0064), 0.18, seed=17, worn=(0.14, 0.045, 0.024))
    # wood of the grip
    w = p.is_('wood')
    a, r, h = p.scan('black_walnut_veneer_01', (0.16, 0.30), (0.050, 0.0285, 0.0190), w, 1.25)
    n = p.n3(0.03, 91, 3)
    p.lay(w, a * (1 + 0.25 * n)[..., None], 0.40 + 0.25 * (r - 0.5) + 0.05 * n, 0.00010 * (h - 0.5))
    # metals
    g = p.is_('gold', 'gold_sw')
    p.metal(g, GOLD, GOLDD, 0.30, seed=2, bright=(0.97, 0.67, 0.27))
    n, n2 = p.n3(0.030, 61, 3), p.n3(0.0060, 62, 3)
    rubbed = sm(0.40, 0.72, n * 0.85 + n2 * 0.40) * p.is_('gold') * (at.UV[..., 0] * 0 + 1) * ~sw_mask(p, 'gold_sw')                    # rims worn through to the dark ground
    p.lay(rubbed, (0.105, 0.030, 0.018), 0.52, k=0.85)
    ge = p.is_('gear')
    p.metal(ge, BRASS, BRASSD, 0.27, seed=3, grime=1.35, brushed=p.rings(ge, seed=1), bright=(0.95, 0.64, 0.23))
    n = p.n3(0.017, 63, 4, m=ge)
    p.lay(ge * sm(0.34, 0.74, 0.14 + 0.62 * n), (0.205, 0.105, 0.036), 0.40, k=0.62)        # clouds of old polish and oil
    for c in np.unique(at.ch[ge]):
        m = (at.ch == c) & ge
        us, vs = at.UV[..., 0][m], at.UV[..., 1][m]
        R = us.max()
        if abs(us.max() + us.min()) > 0.1 * R or R < 0.02 or abs(vs.max() + vs.min()) > 0.1 * R:
            continue
        r = np.zeros_like(p.r)
        r[m] = np.hypot(us, vs) / R
        web = m * sm(0.735, 0.715, r) * sm(0.30, 0.33, r)                                       # spokes lie lower than the rim
        p.h -= web * 0.0011
        ring = m * (np.clip(1.5 - np.abs(r - 0.865) / 0.0075, 0, 1) + 0.6 * np.clip(1.5 - np.abs(r - 0.775) / 0.005, 0, 1))
        p.lay(np.clip(ring, 0, 1), (0.16, 0.090, 0.036), 0.5, -0.00025, 0.75)
        p.var(web, 0.80)
        cv = O.Canvas(at, c, 3)
        for i in range(20):
            a = 2 * math.pi * (i + 0.5) / 20
            for q in (0.80, 0.835):
                cv.stroke('t', np.array([(R * q * math.cos(a - 0.045), R * q * math.sin(a - 0.045)), (R * q * math.cos(a + 0.045), R * q * math.sin(a + 0.045))]), 0.00045, minpx=0.6)
        for i in range(5):
            a = 2 * math.pi * i / 5
            cv.dot('d', (R * 0.60 * math.cos(a), R * 0.60 * math.sin(a)), R * 0.036)
        e, d = cv.get('t'), cv.get('d')
        p.lay(e, (0.12, 0.066, 0.028), 0.5, -0.00016, 0.8)
        p.emboss(d, 0.0005)
        p.var(np.clip(ndi_blur(d, 1.6) - d, 0, 1), 0.5)
    p.metal(p.is_('brass'), (0.560, 0.325, 0.092), (0.085, 0.044, 0.016), 0.27, seed=4, grime=1.25, bright=(0.96, 0.66, 0.25))
    p.metal(p.is_('cap', 'strap', 'cheek', 'chase'), (0.520, 0.300, 0.088), (0.080, 0.042, 0.016), 0.30, seed=5, grime=1.3, bright=(0.92, 0.60, 0.215))
    q = p.is_('cap', 'strap', 'cheek', 'chase', 'brass')
    n = p.n3(0.015, 64, 4, m=q)
    p.lay(q * sm(0.34, 0.74, 0.12 + 0.62 * n), (0.185, 0.095, 0.034), 0.42, k=0.60)
    p.metal(p.is_('bronze', 'channel'), (0.225, 0.130, 0.055), (0.042, 0.026, 0.014), 0.33, seed=6, grime=1.2, bright=(0.82, 0.52, 0.20))
    ch = p.is_('channel')
    p.lay(ch, (0.040, 0.027, 0.019), 0.42, k=0.75)
    u = at.UV[..., 0]
    p.lay(ch * np.clip(1 - np.abs(np.abs(u) - 0.0052) / 0.0013, 0, 1), (0.34, 0.21, 0.09), 0.30, k=0.7)
    rl = p.is_('reel')
    p.metal(rl, (0.72, 0.435, 0.128), (0.120, 0.060, 0.020), 0.27, seed=8, grime=1.3, bright=(0.96, 0.66, 0.26))
    st = p.is_('steel')
    p.metal(st, (0.42, 0.41, 0.40), (0.10, 0.095, 0.09), 0.33, seed=9, brushed=p.rings(st, seed=4), bright=(0.62, 0.61, 0.59))
    df = p.is_('drumface')
    p.metal(df, (0.34, 0.195, 0.075), (0.050, 0.030, 0.016), 0.34, seed=10, grime=1.2, brushed=p.rings(df, seed=6))
    kn = p.is_('knurl')
    p.metal(kn, BRASS, BRASSD, 0.30, seed=11, grime=1.0)
    k = np.clip(np.abs(((u / 0.0030) % 1) - 0.5) * 6 - 0.9, 0, 1)
    p.lay(kn * (1 - k), (0.09, 0.05, 0.022), 0.5, -0.00035, 0.9)
    # paper, thread, small things
    iv = p.is_('ivory', 'paper')
    p.paper(iv, (0.66, 0.595, 0.475), seed=1, rough=0.80)
    p.paper(p.is_('redpaper'), (0.285, 0.0175, 0.0115), seed=2, fibre=1.6, rough=0.74)
    c = F.SW['vane_sw'][0]
    cv, m = O.Canvas(at, c, 3), at.ch == c
    A = [np.array(q) for q in ((0.0010, 0.0018), (0.0830, 0.0018), (0.1010, 0.0215), (0.0710, 0.0195))]             # corners of the wing: front, rear, tip, front of the tip
    cv.stroke('fold', np.array([A[0], (0.0920, 0.01165)]), 0.00045, minpx=0.7)
    cv.stroke('fold', np.array([A[0] + [0.030, 0.0050], (0.0800, 0.0060)]), 0.0003, minpx=0.6, v=130)
    for a, b, k in ((A[0], A[3], 1), (A[3], A[2], 1), (A[2], A[1], 0.8)):
        cv.stroke('hem', np.array([a, b]), 0.0021 * k, minpx=1.0)
    O.flakes(cv, np.linspace([0.0600, 0.0135], [0.0900, 0.0165], 12), 0.0042, 46, 5, 'hem', (0.0002, 0.0011))
    for q, w_ in ([(0.0560, 0.0085), (0.0680, 0.0108), (0.0790, 0.0128), (0.0880, 0.0150)], 0.0006), ([(0.0680, 0.0108), (0.0750, 0.0155)], 0.0004), ([(0.0790, 0.0128), (0.0850, 0.0110)], 0.0004):
        cv.stroke('hem', np.array(q), w_, minpx=0.8)
    for x, y in ((0.0750, 0.0157), (0.0856, 0.0108), (0.0886, 0.0154)):
        for i in range(5):
            cv.dot('hem', (x + 0.0010 * math.cos(1.257 * i + x * 900), y + 0.0010 * math.sin(1.257 * i + x * 900)), 0.00085)
    n, n2 = p.n3(0.0060, 66, 3, m=m), p.n3(0.0010, 67, 2, m=m)
    f = p.pic(tile('fibre'), 0.030, mask=m)
    p.lay(m * np.clip(0.5 * f, 0, 1), (0.42, 0.075, 0.050), None, k=0.40)
    p.var(m * np.clip(1.0 - (at.UV[..., 1] - 0.0018) / 0.0060, 0, 1), 0.62)                                      # darker towards the shaft
    p.lay(cv.get('fold') * m, (0.46, 0.105, 0.070), 0.80, -0.00006, 0.75)
    p.lay(cv.get('hem') * m * np.clip(1.1 - 0.8 * sm(0.30, 0.75, n + 0.4 * n2), 0, 1), c3(0.60, 0.315, 0.088) * (1 + 0.22 * n2)[..., None], 0.42, 0.00003, 0.95)
    if 'segs' in P:
        for segs, m, light, dark in P['segs']:
            mk = p.is_(*m)
            c = p.lines3(mk, segs, 0.00055)
            p.lay(c, light, 0.7, k=0.7)
            p.h += 0.00010 * c
    e = np.clip(1.2 - at.edge / 0.0012, 0, 1)
    th = p.is_('thread')
    v = at.UV[..., 1]
    s = 0.5 + 0.5 * np.cos(v / 0.00115 * 2 * math.pi)
    p.lay(th, np.array([0.30, 0.018, 0.014], np.float32) * (0.35 + 0.75 * s)[..., None], 0.6, 0.00025 * s)
    fr = p.is_('fringe')
    if fr.any():
        n = p.pic(img_noise(), (0.030, 0.30))
        p.lay(fr, np.array([0.30, 0.018, 0.015], np.float32) * np.clip(0.65 + 0.9 * n, 0.12, 1.5)[..., None], 0.55, 0.00030 * n)
    p.lay(p.is_('bead'), (0.010, 0.007, 0.006), 0.07)
    p.tube('braid', 'chevron', (0.178, 0.0100, 0.0110), (0.028, 0.0028, 0.0033), 0.00130, 4, 17, 0.66, slant=0.62)
    p.tube('twist', 'laid', (0.190, 0.0105, 0.0115), (0.028, 0.0028, 0.0033), 0.00110, 3, 3, 0.64)

    # drawings on single charts
    gold, dark = np.zeros_like(p.r), np.zeros_like(p.r)
    crack = np.zeros_like(p.r)
    for o in P['orn']:
        cv = O.Canvas(at, o['c'], 3)
        if o['k'] == 'orn':
            if o.get('flip'):
                cv.fx = -1
            O.draw_branch(cv, o['o'])
            st = o['o'].strokes[0][0]
            O.flakes(cv, st[:len(st) // 4] + [0.0, -0.002], 0.0042, 90, 3)
            rs = np.random.default_rng(31)
            for q in (np.asarray(s_[0], float) for s_ in o['o'].strokes):                     # gold dust that fell beside the drawing
                for i in range(int(2 + 150 * np.linalg.norm(np.diff(q, axis=0), axis=1).sum())):
                    cv.dot('gold', q[rs.integers(len(q))] + rs.normal(0, 0.0045, 2), rs.uniform(0.00012, 0.00032), rs.uniform(70, 200))
            gold, dark = np.maximum(gold, cv.get('gold')), np.maximum(dark, cv.get('dark'))
        elif o['k'] == 'grip':
            u = at.UV[..., 0][at.ch == o['c']]
            v = at.UV[..., 1][at.ch == o['c']]
            for uc, seed in ((u.min() * 0.52 + u.max() * 0.48 - 0.030, 5), (u.max() * 0.62 + u.min() * 0.38 + 0.0, 8)):
                b = O.branch([(uc + 0.012, 0.118), (uc + 0.004, 0.100), (uc + 0.001, 0.086), (uc - 0.005, 0.068), (uc - 0.003, 0.050)], 0.0020, seed=seed, twigs=8, bloom=(0.0052, 0.0072), nbloom=3, tl=(0.008, 0.022))
                O.draw_branch(cv, b)
                b = O.branch([(uc - 0.012, 0.222), (uc - 0.002, 0.206), (uc + 0.004, 0.190), (uc + 0.004, 0.176)], 0.0019, seed=seed + 2, twigs=7, bloom=(0.0052, 0.0070), nbloom=2, tl=(0.007, 0.018))
                O.draw_branch(cv, b)
            gold, dark = np.maximum(gold, cv.get('gold')), np.maximum(dark, cv.get('dark'))
        elif o['k'] == 'body':
            for s in O.scroll(-0.158, 0.028, 0.0880, 0.0165, 3, k=9) + O.scroll(-0.410, -0.300, 0.0930, 0.0150, 5, k=6):
                cv.stroke('gold', s[0], s[1] * 0.72, minpx=0.6)
            for y in (0.0985, 0.0775):
                cv.stroke('gold', np.array([(-0.158, y), (0.030, y)]), 0.00045, minpx=0.6)
            for y in (0.1175,):
                cv.stroke('gold', np.array([(-0.43, y), (0.030, y)]), 0.0005, minpx=0.7)
            gold = np.maximum(gold, cv.get('gold') * 0.92)
    # gold-filled hairline cracks on the big red plates
    rng = np.random.default_rng(12)
    nz = p.n3(0.030, 68, 3, m=red)
    area = {}
    for c in np.unique(at.ch[red]):
        area[c] = (at.ch == c).sum() / at.scale_of(c) ** 2
    for c, a in area.items():
        if a < 0.0011:
            continue
        cv = O.Canvas(at, c, 3)
        m = (at.ch == c) & red
        us, vs = at.UV[..., 0][m], at.UV[..., 1][m]
        for i in range(int(2 + a / 0.0013)):
            j = rng.integers(0, len(us))
            for s in O.crack((us[j], vs[j]), rng.uniform(0, 6.28), rng.uniform(0.02, 0.09), int(rng.integers(1 << 30)), 0.00030):
                cv.stroke('gold' if i % 4 == 1 else 'dark', *s, minpx=0.55, v=rng.uniform(120, 215))
        k = int(3 + a / 0.00034)                                                              # scuffs and nicks from years of carrying, in patches
        js = rng.integers(0, len(us), k * 6)
        base = rng.uniform(0, 3.1)
        for j in js[nz[m][js] > 0.10][:k]:
            q, b = base + rng.normal(0, 0.8), float(np.clip(rng.lognormal(-6.3, 0.7), 0.0005, 0.0110))
            e = q + rng.normal(0, 0.25)
            z = np.array([(0, 0), (b * 0.5 * math.cos(q), b * 0.5 * math.sin(q)), (b * 0.5 * (math.cos(q) + math.cos(e)), b * 0.5 * (math.sin(q) + math.sin(e)))]) + (us[j], vs[j])
            cv.stroke('pale', z, np.array([0.3, 1, 0.2]) * rng.uniform(0.00012, 0.00030), minpx=0.42, v=rng.uniform(40, 150))
        crack = np.maximum(crack, cv.get('gold') * m)
        p.lay(cv.get('dark') * m, (0.028, 0.0045, 0.0040), 0.5, -0.00005, 0.85)
        p.lay(cv.get('pale') * m, (0.44, 0.120, 0.064), 0.50, -0.00003, 0.65)
    maki = p.is_('maki')
    p.lacquer(maki, RED, REDD, 0.24, wave=1.3, seed=1, wear=0, streak=0.55, rv=0.45)
    gold = gold * (red | maki | body | w | rail)
    gold_paint(p, gold, dark, maki, col=(0.64, 0.335, 0.093), grain=0.55)
    p.lay(crack * (1 - np.clip(gold * 3, 0, 1)), (0.58, 0.300, 0.082), 0.42, 0.00004, 0.85)

    # chasing: sunk scrolls with old dirt in them
    eng = np.zeros_like(p.r)
    for c in np.unique(at.ch[p.is_('chase')]):
        cv = O.Canvas(at, c, 3)
        m = (at.ch == c) & p.is_('chase')
        us, vs = at.UV[..., 0][m], at.UV[..., 1][m]
        if us.max() - us.min() < 0.02:
            continue
        us2 = at.UV[..., 0][at.ch == c]
        lo = us2.min()
        for s in O.scroll(0.004, 0.092, 0, 0.021, 7):
            q = s[0]
            cv.stroke('e', np.stack([lo + 0.0205 + q[:, 1], q[:, 0]], 1), s[1] * 0.9, minpx=0.8)
        for x in (0.0065, 0.0345):
            cv.stroke('e', np.array([(lo + x, 0.003), (lo + x, 0.094)]), 0.0005, minpx=0.7)
        eng = np.maximum(eng, cv.get('e'))
    chase = p.is_('chase')
    p.emboss(eng * chase, -0.00022)
    p.lay(eng * chase, (0.075, 0.032, 0.016), 0.55, k=0.88)
    out = eng * (red | rail) * np.clip(1.3 - (at.UV[..., 1] - 0.045) / 0.040, 0, 1)
    gold_paint(p, out, out * 0, maki & False)
    # reel: scrolls between rope grooves
    for c in np.unique(at.ch[rl]):
        m = (at.ch == c) & rl
        us, vs = at.UV[..., 0], at.UV[..., 1]
        u0, u1, v0, v1 = us[m].min(), us[m].max(), vs[m].min(), vs[m].max()
        if u1 - u0 < 0.12:
            continue
        cv = O.Canvas(at, c, 3)
        for s in O.scroll(u0, u1, (v0 + v1) / 2, 0.0155, 4, k=10):
            cv.stroke('e', s[0], s[1] * 0.95, minpx=0.8)
        e = cv.get('e')
        p.emboss(e, -0.00030)
        p.lay(e, (0.120, 0.060, 0.022), 0.5, k=0.85)
        t = np.minimum(vs - v0, v1 - vs) / 0.0080
        ro = np.where(m & (t < 1), 1, 0)
        s = 0.5 + 0.5 * np.cos((vs - v0) / 0.00200 * 2 * math.pi + us / 0.030 * 0.35)
        p.h += ro * 0.00055 * s
        p.var(ro.astype(np.float32), 0.30 + 0.85 * s)
        p.lay(m * np.clip(1 - np.abs(t - 1.02) / 0.09, 0, 1), (0.10, 0.055, 0.022), 0.5, -0.0003, 0.8)
    # drum: chambers at the back plate, flutes and gold lines along the wall
    for c in np.unique(at.ch[df]):
        cv = O.Canvas(at, c, 3)
        for i in range(10):
            a = 2 * math.pi * (i + 0.5) / 10
            q = (0.0265 * math.cos(a), 0.0265 * math.sin(a))
            cv.dot('ring', q, 0.0082)
            cv.dot('hole', q, 0.0066)
        ho, ri = cv.get('hole'), cv.get('ring')
        p.lay(np.clip(ri - ho, 0, 1), (0.62, 0.40, 0.155), 0.30, 0.00025, 0.85)
        p.lay(ho, (0.012, 0.008, 0.007), 0.6, -0.0006, 0.96)
    dr = p.is_('drum')
    if dr.any():
        us, vs = at.UV[..., 0], at.UV[..., 1]
        per = 2 * math.pi * 0.0385 / 10
        t = np.abs(((us / per) % 1) - 0.5) * per
        ends = np.minimum(vs - vs[dr].min(), vs[dr].max() - vs)
        fl = dr * np.clip((0.0042 - t) / 0.0012, 0, 1) * np.clip((ends - 0.012 + 0.0042 - np.maximum(0, 0.0)) / 0.002, 0, 1)
        p.h -= 0.0010 * ndi_blur(fl, 0.0010 * at.k)
        ln = dr * np.clip(1.4 - np.abs(t - 0.0048) / 0.00030, 0, 1) * np.clip((ends - 0.0085) / 0.0012, 0, 1)
        ln = np.maximum(ln, dr * np.clip(1.4 - np.abs(ends - 0.0050) / 0.00035, 0, 1))
        p.lay(ln, (0.62, 0.395, 0.135), 0.38, 0.00006, 0.85)
    # butt cap, strap and cheeks: chased border
    for nm in ('cap', 'strap', 'cheek'):
        m0 = p.is_(nm)
        for c in np.unique(at.ch[m0]):
            m = (at.ch == c) & m0
            us, vs = at.UV[..., 0], at.UV[..., 1]
            u0, u1, v0, v1 = us[m].min(), us[m].max(), vs[m].min(), vs[m].max()
            if min(u1 - u0, v1 - v0) < 0.012:
                continue
            cv = O.Canvas(at, c, 3)
            if nm == 'cap' and u1 - u0 > 0.1:
                for s in O.scroll(u0, u1, v0 + (v1 - v0) * 0.52, 0.0085, 9, k=16):
                    cv.stroke('e', s[0], s[1] * 0.7, minpx=0.5)
                for y in (0.36, 0.69):
                    cv.stroke('e', np.array([(u0, v0 + (v1 - v0) * y), (u1, v0 + (v1 - v0) * y)]), 0.0005, minpx=0.7)
            elif nm == 'strap':
                hor = u1 - u0 > v1 - v0
                a0, a1, b = (u0, u1, (v0 + v1) / 2) if hor else (v0, v1, (u0 + u1) / 2)
                for s in O.scroll(a0, a1, 0, 0.0085, 6):
                    q = s[0]
                    q = np.stack([q[:, 0], b + q[:, 1]], 1) if hor else np.stack([b + q[:, 1], q[:, 0]], 1)
                    cv.stroke('e', q, s[1] * 0.62, minpx=0.5)
            elif nm == 'cheek':
                for s in O.cloud(((u0 + u1) / 2 + 0.001, v0 + 0.0088), 0.0042, 3, 1, 0.3):
                    cv.stroke('e', s[0], s[1], minpx=0.6)
            e = cv.get('e') * m
            p.emboss(e, -0.00016)
            p.lay(e, (0.200, 0.110, 0.042), 0.50, k=0.80)

    p.seam(p.is_('gold'), red | rail | black | body | p.is_('maki', 'drum'))
    lac = red | rail | black | body | p.is_('drum', 'maki') | w
    met = p.is_('gold', 'gear', 'brass', 'cap', 'strap', 'cheek', 'chase', 'bronze', 'channel', 'reel', 'steel', 'drumface', 'knurl')
    p.hand(lac, 1.0, 1.0, 1.0, 1.0)
    p.hand(met, 0.7, 0.8, 0.8, 0.8, (0.22, 0.17, 0.11))


SIZE = (1024, 1024)
MATS = {'std': dict(), 'thin': dict(sh='cloth', two=1, trans=0.32)}
FINE = (((0.029, 0.240, -0.500), 0.034), ((-0.036, 0.150, -0.542), 0.034))        # crane heads: small facets between sharp folds, stored with finer steps


def make():
    m, P = build()
    d = sundart()
    P['segs'] = []
    return dict(models=[m, d], sw=[v for v in P.values() if isinstance(v, Soup)], P=P, key='sun')

CAMS = {'dart': ((-0.150, 0.075, -0.125), (0, 0, 0), 32), 'art': ((-2.044, 1.197, -0.920), (-0.040, 0.070, -0.230), 14), 'gears': ((-0.42, 0.20, -0.18), (0, 0.10, -0.06), 34), 'wing': ((-0.62, 0.34, -0.62), (-0.10, 0.12, -0.38), 34),
        'fpz': ((-0.14, 0.29, 0.33), (-0.005, 0.17, -0.25), 34)}
