"""Fire weapons of the arsenal: ThreeEye (three-barrelled hand cannon), Gavel (breech-loading hand cannon), Cicada (clockwork needle pistol), Firecrow (rocket cradle)."""
import math
import numpy as np
from ff import geo
import ff_motif as M
import ff_prop as W
from ff_prop import (BLACK, BRASS, BRONZE, GOLD, along, circle, copy_of, d_poly, dome, fillet, grid2, loft, mirrored, move, obj, rbox, resample, ring, rmax, rot, rounded, sdf, shape, skin, smin, spline,
                     tube, turn, turned)
import arms2_fit as F
from arms2_bows import fillet_loop, torus, turned_side

IRON = (0.185, 0.172, 0.160)
VERDE = (0.100, 0.150, 0.110)


def trefoil(d, r, n, p=9.0, off=0.0, a0=0.0):
    """Outline (n, 2) around three circles of radius r whose centres lie d from the axis, first one on top; angles run from the top over the left side"""
    a = a0 + np.arange(n) / n * 2 * np.pi
    q = 0
    for k in range(3):
        t = a - k * 2 * np.pi / 3
        s = r * r - (d * np.sin(t)) ** 2
        v = np.where((s > 0) & (np.cos(t) > 0), d * np.cos(t) + np.sqrt(np.maximum(s, 0)), 0.35 * r)
        q = q + v ** p
    q = q ** (1 / p) + off
    return np.stack([-np.sin(a) * q, np.cos(a) * q], 1)


def threeeye():
    k = W.Kit('ThreeEye', 512, pic='armb_threeeye')
    AY, D = 0.0785, 0.0188                                                         # height of the bundle axis, distance of the bores from it
    zb = -0.052                                                                    # breech face
    top = (0.0, AY + D)
    # ---------------------------------------------------------------- drawings
    # outline of stock and pistol grip in the vertical plane
    pr = [(-0.0590, 0.0460, 0), (-0.0040, 0.0460, 0)] + spline([(-0.0040, 0.0460), (0.0060, 0.0510), (0.0300, 0.0610), (0.0700, 0.0650), (0.1150, 0.0590), (0.1600, 0.0470), (0.2000, 0.0420), (0.2450, 0.0485)], 8, False) + \
        spline([(0.2450, 0.0485), (0.2460, 0.0200), (0.2460, -0.0150), (0.2450, -0.0560)], 6, False) + \
        spline([(0.2450, -0.0560), (0.2260, -0.0480), (0.2060, -0.0350), (0.1800, -0.0080), (0.1480, 0.0130), (0.1120, 0.0265), (0.0780, 0.0330), (0.0520, 0.0300), (0.0415, 0.0180), (0.0410, 0.0000), (0.0480, -0.0300), (0.0590, -0.0680)], 8, False) + \
        spline([(0.0095, -0.0790), (-0.0035, -0.0400), (-0.0115, -0.0080), (-0.0160, 0.0130), (-0.0300, 0.0255), (-0.0590, 0.0290)], 8, False)
    pr = [p[:2] for p in pr]
    clo = W.draw('te_cloud', 256, 155, lambda q: ([M.cloud(q, c, s, f, w) for c, s, f, w in (((106, 129), 17, 1, 0.9), ((151, 118), 21, -1, 1.1), ((184, 104), 27, 1, 1.3), ((219, 93), 37, -1, 1.6), ((236, 63), 24, 1, 1.1), ((41, 84), 24, 1, 1.2), ((58, 22), 22, -1, 1.1))],
                 [M.blossom(q, c, r, a) for c, r, a in (((169, 117), 2.6, 0.3), ((129, 124), 2.4, 1.1), ((204, 112), 2.6, 0.8), ((214, 75), 3.4, 0.2), ((35, 99), 2.4, 0.5), ((90, 129), 1.9, 0.4), ((228, 76), 2.4, 0.9))]), 8,
                 lambda a: W.border(M.speckle(a, 2), pr, -0.020, -0.080, 155, 8, ((4.6, 0.8), (6.5, 0.32)), lambda z, y: (z > 0.004) | (y < 0.018)))
    band = W.draw('te_band', 101, 60, lambda q: (M.fret(q, 0, 101, 1.0, 9.0, 10, 0.9), M.vine(q, 0, 101, 32, 16, 4, 0.9), M.petals(q, 0, 101, 48, 60, 12, 1, 0.8), q.stroke([(0, 12), (101, 12)], 0.7, raw=True), q.stroke([(0, 46), (101, 46)], 0.7, raw=True)), 10, lambda a: M.relief(a, 0.5, 10))
    house = W.draw('te_house', 236, 40, lambda q: (M.fret(q, 0, 236, 1.5, 8.5, 26, 0.8), M.cloud(q, (30, 23), 30, 1, 1.4), M.cloud(q, (89, 23), 30, -1, 1.4), M.cloud(q, (148, 23), 30, 1, 1.4), M.cloud(q, (207, 23), 30, -1, 1.4)), 10, lambda a: M.relief(a, 0.7, 10))
    fore = W.draw('te_fore', 160, 60, lambda q: (M.branch(q, [(4, 12), (44, 26), (92, 22), (152, 40)], 2.0, 0.5, 6, 8, 9, 4.0)), 9, lambda a: M.speckle(a, 4))
    ck = W.draw_array('te_ck', M.cracks(256, 155, 5, 31, 15, 0.58), 256, 155)
    # ---------------------------------------------------------------- materials
    bz = W.gold('te_bronze', (0.50, 0.30, 0.135), tarnish=0.50, relief=lambda t: t.around(band, 0, 0.330, top).max(t.around(band, 0, 0.058, top)), depth=0.0007, patina=VERDE, patina_amt=0.02, seed=1)
    bh = W.gold('te_house', (0.56, 0.345, 0.15), tarnish=0.48, relief=lambda t: t.around(house, 0, 0.013, (0, AY)), depth=0.0008, patina=VERDE, patina_amt=-0.20, seed=2)
    iron = W.gold('te_iron', IRON, (0.030, 0.021, 0.016), tarnish=0.62, polish=0.34, seed=3)
    inlay = W.gold('te_inlay', GOLD, tarnish=0.3, seed=4)
    br, gi = F.brass(5), F.gilt(6)
    blk = W.lacquer('te_black', base=(0.0235, 0.0180, 0.0170), dark=(0.066, 0.021, 0.012), under=(0.14, 0.020, 0.010), art=[lambda t: t.side(clo, -0.020, -0.080)], veins=lambda t: t.side(ck, -0.02, -0.08), seed=5, trim=0.0026, trim_amt=0.86, polish=0.17)
    red = W.lacquer('te_red', art=[lambda t: t.side(fore, -0.257, 0.024)], seed=6)
    pap = W.paper('te_paper', (0.40, 0.055, 0.035), fleck=0.5, seed=4)
    F.cord_strip(k, 'cord', 'red', 0.0023)
    k.trim('trim', br, 0.005, 0.030)
    k.node('Barrels', (0, 0.0440, -0.0560))
    k.node('Shells', (0, AY, zb - 0.02), 'Barrels')
    k.node('Disc', (0, AY, -0.0060))
    k.node('Serpent', (-0.0270, 0.0500, 0.0150))
    k.node('Trigger', (0, 0.0330, -0.0290))
    k.node('Tassel', (0, 0.0480, -0.3965), 'Barrels')
    r3 = lambda node=None, a=120: copy_of(node, 'z', a, (0, AY, 0))

    # ---------------------------------------------------------------- barrels: one picture for all three
    P = [(0.0158, 0.0), (0.0158, 0.010), (0.0163, 0.0115), (0.0163, 0.0150), (0.0156, 0.0165), (0.0150, 0.050), (0.0142, 0.110), (0.0139, 0.166), (0.0152, 0.1675), (0.0156, 0.1700), (0.0152, 0.1725), (0.0141, 0.1735), (0.0141, 0.1765), (0.0152, 0.1775),
         (0.0156, 0.1800), (0.0152, 0.1825), (0.0138, 0.184), (0.0133, 0.250), (0.0130, 0.318), (0.0134, 0.340), (0.0145, 0.356), (0.0160, 0.366), (0.0168, 0.3700), (0.0168, 0.3790), (0.0160, 0.3805), (0.0088, 0.3805), (0.0076, 0.3790), (0.0074, 0.340), (0.0, 0.338)]
    L = [(0.0158, 0.0), (0.0162, 0.0150), (0.0142, 0.110), (0.0139, 0.166), (0.0156, 0.1750), (0.0138, 0.184), (0.0130, 0.318), (0.0142, 0.353), (0.0168, 0.3690), (0.0167, 0.3800), (0.0080, 0.3802), (0.0072, 0.352)]
    k.part('barrel', lambda hi: turned('bar', P if hi else L, bz if hi else None, 72 if hi else 11, 'z', (0, top[1], zb), r=0.0005 if hi else None, smooth=50), 'Barrels', metal=1, dens=1.0, cage=0.0020, copies=[r3(), r3(a=240)],
           zones=lambda c: 1 if c[2] < zb - 0.3795 else 0, zdens=[1.0, 0.8])

    # ---------------------------------------------------------------- iron bands with gold inlay, shared by three places
    def bandf(hi):
        n, zc, w = (96, -0.0880, 0.0072) if hi else (18, -0.0880, 0.0072)
        if hi:
            s = [(-w, -0.0008), (-w + 0.0004, 0.0004), (-w + 0.0016, 0.0008), (-w + 0.0026, 0.0), (w - 0.0026, 0.0), (w - 0.0016, 0.0008), (w - 0.0004, 0.0004), (w, -0.0008)]
        else:
            s = [(-w, 0.0004), (w, 0.0004)]
        R = [np.concatenate([trefoil(D, 0.0186, n, off=o) + [0, AY], np.full((n, 1), zc - z)], 1) for z, o in s]
        r = [loft('band', R, iron if hi else None, True, (True, True), 40)]
        if hi:
            for z in (-0.0030, 0.0030):
                q = np.concatenate([trefoil(D, 0.0186, 160, off=0.0001) + [0, AY], np.full((160, 1), zc - z)], 1)
                r.append(tube('in', np.concatenate([q, q[:1]]), 0.0006, inlay, 6, False))
            for i in range(3):
                for s_ in (-1, 1):
                    a = math.radians(i * 120 + s_ * 26)
                    c = np.array([-math.sin(i * 2.0944) * D - math.sin(a) * 0.0186, AY + math.cos(i * 2.0944) * D + math.cos(a) * 0.0186, zc])
                    o = turned('riv', [(0.0026, -0.0004), (0.0026, 0.0006), (0.0018, 0.0014), (0.0, 0.0018)], inlay, 20, 'y', smooth=60)
                    turn(o, 'z', math.degrees(a))
                    r.append(move(o, c))
        return r
    zs = [-0.0880, -0.2640, -0.3965]
    k.part('band', bandf, 'Barrels', metal=1, dens=1.05, cage=0.0022, copies=[copy_of(d=(0, 0, z - zs[0])) for z in zs[1:]])

    # sights on the first and last band
    def sight(hi):
        m = br if hi else None
        y = AY + D + 0.0190
        r = [turned('sp', [(0.0040, -0.0010), (0.0040, 0.0010), (0.0020, 0.0024), (0.0016, 0.0050)], m, 24 if hi else 6, 'y', (0, y, zs[0]))]
        r.append(torus('sr', (0, y + 0.0105, zs[0]), 0.0060, 0.0012, 36 if hi else 12, 12 if hi else 4, m))
        r.append(turned('sf', [(0.0036, -0.0010), (0.0036, 0.0010), (0.0014, 0.0026), (0.0011, 0.0085), (0.0019, 0.0098), (0.0018, 0.0112), (0.0, 0.0121)], m, 24 if hi else 6, 'y', (0, y, zs[2])))
        return r
    k.part('sights', sight, 'Barrels', metal=1, dens=1.0, cage=0.0009)

    # ---------------------------------------------------------------- fore-end: vermilion, hugging the lower barrels
    U = np.array([(0.0, 0.0290), (-0.0150, 0.0312), (-0.0270, 0.0400), (-0.0345, 0.0530), (-0.0370, 0.0660), (-0.0352, 0.0745)])

    def foref(hi):
        n = 28 if hi else 6
        half_ = np.array(spline(U.tolist(), 6, False))[:: 1 if hi else 6]
        half_ = np.concatenate([half_, half_[-1:] * [0.93, 1.0]])
        sec = np.concatenate([half_, half_[1:][::-1] * [-1, 1]])
        st = [(-0.0960, 0.90), (-0.0975, 1.0), (-0.1400, 1.0), (-0.2100, 0.97), (-0.2380, 0.93), (-0.2520, 0.84), (-0.2555, 0.70)]
        if hi:
            z = np.concatenate([[-0.0960, -0.0966], np.linspace(-0.0985, -0.2540, 40), [-0.2555]])
        else:
            z = np.array([-0.0960, -0.0975, -0.2100, -0.2430, -0.2555])
        q = np.interp(-z, [-a for a, _ in st], [b for _, b in st])
        R = [np.concatenate([(sec - [0, 0.0745]) * [1, b] * [0.5 + 0.5 * b, 1] + [0, 0.0745], np.full((len(sec), 1), a)], 1) for a, b in zip(z, q)]
        return loft('fore', R, red if hi else None, True, (True, True), 50 if hi else 60)
    k.part('fore', foref, 'Barrels', mask=1, mirror=1, dens=1.0, cage=0.0030)

    # ---------------------------------------------------------------- breech housing and revolving pan disc
    H = [(0.0, 0.0545), (0.0330, 0.0545), (0.0362, 0.0520), (0.0372, 0.0480), (0.0362, 0.0455), (0.0362, 0.0190), (0.0380, 0.0165), (0.0388, 0.0140), (0.0380, 0.0115), (0.0, 0.0115)]
    Hl = [(0.0, 0.0545), (0.0330, 0.0545), (0.0362, 0.0520), (0.0368, 0.0190), (0.0386, 0.0140), (0.0372, 0.0115), (0.0, 0.0115)]
    k.part('housing', lambda hi: turned('hou', H if hi else Hl[::-1], bh if hi else None, 96 if hi else 20, 'z', (0, AY, 0), r=0.0006 if hi else None, smooth=45), metal=1, mirror=1, dens=1.0, cage=0.0022)

    def disc(hi):
        if not hi:
            o = [turned('disc', [(0.0, 0.0006), (0.0075, 0.0004), (0.0345, 0.0010), (0.0368, 0.0032), (0.0368, 0.0120)][::-1], None, 21, 'z', (0, AY, 0), smooth=40)]
            o[0].data.flip_normals()
            geo.fix_outside(o[0])
            geo.shade(o[0], 40)
            return o
        r = [turned('disc', [(0.0, 0.0016), (0.0320, 0.0016), (0.0335, 0.0008), (0.0355, 0.0010), (0.0368, 0.0026), (0.0368, 0.0100), (0.0, 0.0100)], bh2, 144, 'z', (0, AY, 0), smooth=40)]
        for i in range(3):
            a = math.radians(120 * i)
            c = np.array([-math.sin(a) * D, AY + math.cos(a) * D, 0.0])
            r.append(torus('pan', c + [0, 0, -0.0012], 0.0082, 0.0013, 48, 12, gi))
            r.append(turned('cup', [(0.0078, 0.0), (0.0055, 0.0036), (0.0, 0.0048)], W.plain('soot', (0.018, 0.014, 0.012), 0.85, 0.3), 40, 'z', c + [0, 0, -0.0012], smooth=70))
            b = math.radians(120 * i + 60)
            r += [torus('fl', np.array([-math.sin(b) * 0.0215, AY + math.cos(b) * 0.0215, -0.0014]) + 0.0040 * np.array([math.cos(t), math.sin(t), 0]), 0.0030, 0.0006, 24, 8, gi) for t in np.radians([30, 150, 270])]
        r.append(turned('bos', [(0.0088, 0.0020), (0.0088, 0.0), (0.0074, -0.0012), (0.0050, -0.0014), (0.0044, -0.0040), (0.0, -0.0048)], gi, 48, 'z', (0, AY, 0), r=0.0003, smooth=45))
        geo.fix_outside(r[-1])
        return r
    bh2 = W.gold('te_disc', (0.62, 0.40, 0.16), tarnish=0.52, dents=0.0, seed=7)
    k.part('disc', disc, 'Disc', metal=1, dens=1.15, cage=0.0060)

    # ---------------------------------------------------------------- stock with pistol grip: black lacquer, gold clouds
    g = grid2(d_poly(pr), (-0.08, -0.10), (0.27, 0.09), 0.0009)

    def body(x, y, z):
        a = np.clip((z - 0.030) / 0.040, 0, 1)
        b = np.clip((z - 0.150) / 0.075, 0, 1)
        u = np.clip((0.030 - y) / 0.030, 0, 1) * np.clip((0.075 - z) / 0.02, 0, 1)
        w = 0.0195 - 0.0060 * a * a * (3 - 2 * a) + 0.0045 * b * b * (3 - 2 * b) - 0.0030 * u
        r = 0.0045 + 0.0055 * a + u * 0.0085
        return np.maximum(rmax(g(z, y), np.abs(x) - w, np.minimum(r, w - 0.001)), z - 0.2285 - 0.0060 * (y / 0.048) ** 2)   # cut to the curve of the butt plate, which covers the end
    full = sdf('stock', body, (-0.021, -0.081, -0.060), (0.021, 0.067, 0.240), 0.0011, blk)
    bar = np.array([(0, 0.0380, -0.056), (0, 0.0380, -0.030), (0, 0.0420, 0.000), (0, 0.0450, 0.024), (0, 0.0485, 0.050), (0, 0.0490, 0.080), (0, 0.0430, 0.115), (0, 0.0300, 0.150), (0, 0.0160, 0.180), (0, 0.0040, 0.205), (0, -0.0010, 0.2265)])
    bd = np.gradient(bar, axis=0)
    bd /= np.linalg.norm(bd, axis=1, keepdims=True)
    bup = np.stack([0 * bd[:, 0], bd[:, 2], -bd[:, 1]], 1)
    bup[-3:] = [(0, 0.95, 0.31), (0, 0.985, 0.17), (0, 1, 0.02)]
    bup /= np.linalg.norm(bup, axis=1, keepdims=True)

    def stockl():
        R = skin(body, bar, bup, (-1.0, 0, 0), 8, [0.012, 0.012, 0.014, 0.018, 0.022, 0.03, 0.04, 0.05, 0.06, 0.07, 0.07], 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        R[-1, :, 2] = 0.2275 + 0.0060 * (R[-1, :, 1] / 0.048) ** 2
        return W.face_out(loft('stock', R, None, False, (True, True), 60), resample(bar, n=60))
    k.part('stock', lambda hi: [full] if hi else stockl(), mask=1, mirror=1, dens=1.05, cage=0.0045)
    ga, gb = np.array([0, 0.0300, 0.0130]), np.array([0, -0.0665, 0.0320])
    gd = (gb - ga) / np.linalg.norm(gb - ga)
    gf = np.array([0, gd[2], -gd[1]])
    gf = gf if gf[2] < 0 else -gf

    def grip():
        t = np.array([0, 0.09, 0.20, 0.34, 0.50, 0.68, 0.84, 1.0])
        R = skin(body, ga + (gb - ga) * t[:, None], gf, (-1.0, 0, 0), 8, 0.045, 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        R[-1] = R[-1].mean(0) * [0, 1, 1] + (R[-1] - R[-1].mean(0) * [0, 1, 1]) * 0.95 + gd * 0.0040       # the end lies inside the brass cap
        return loft('grip', np.concatenate([R[:1] + [0, 0.018, 0], R]), None, False, (False, False), 60)
    k.part('grip', lambda hi: [full] if hi else grip(), mask=1, mirror=1, dens=1.05, cage=0.0045)
    F.add_wrap(k, 'wrap', body, (0, -0.0225, 0.0230), (0, -0.0505, 0.0300), (0, -0.30, 1.0), 5.0, 0.0023, 'cord', seed=3)
    F.add_wrap(k, 'match', body, (0, 0.0485, 0.0620), (0, 0.0455, 0.0960), (0, 1.0, 0.16), 6.5, 0.0023, 'cord', seed=5)
    F.butt_cap(k, 'cap', gb + gd * 0.0005, gd, 0.0178, 0.0282, br)

    def buttplate(hi):
        z = [0.2262, 0.2268, 0.2305, 0.2330, 0.2345] if hi else [0.2268, 0.2264, 0.2310, 0.2345]
        o = [0.0012, 0.0022, 0.0022, 0.0012, -0.0020] if hi else [-0.0060, 0.0020, 0.0020, -0.0016]
        n = 40 if hi else 14
        R = []
        for zz, q in zip(z, o):
            s = ring(0.0178 + q, 0.0478 + q, 3.2, n)
            y = s[:, 1]
            R.append(np.stack([s[:, 0], y - 0.0008, zz + 0.0030 - 0.0060 * (y / 0.048) ** 2 * -1 - 0.0040], 1))
        r = [loft('bp', R, br if hi else None, True, (False, True), 45)]
        if hi:
            r += [turned('scr', [(0.0040, -0.002), (0.0040, 0.0006), (0.0030, 0.0014), (0.0, 0.0018)], gi, 28, 'z', (0, y, 0.2345)) for y in (0.028, -0.030)]
            for q in r[1:]:
                q.data.transform(W.Matrix.Translation((0, -0.469, 0)) @ W.Matrix.Scale(-1, 4, (0, 1, 0)))
                q.data.flip_normals()
        return r
    k.part('buttplate', buttplate, metal=1, mirror=1, dens=0.95, cage=0.0030)

    # ---------------------------------------------------------------- serpentine with the slow match
    sp = [(-0.0265, 0.0500, 0.0150), (-0.0285, 0.0640, 0.0245), (-0.0290, 0.0820, 0.0270), (-0.0255, 0.1010, 0.0230), (-0.0180, 0.1165, 0.0190), (-0.0070, 0.1230, 0.0165), (0.0, 0.1200, 0.0130)]

    def serp(hi):
        m = br if hi else None
        r = [tube('ser', resample(sp, n=60 if hi else 9), np.interp(np.linspace(0, 1, 60 if hi else 9), [0, 0.15, 0.5, 0.85, 1], [0.0042, 0.0034, 0.0029, 0.0026, 0.0034]), m, 20 if hi else 6)]
        r.append(turned_side('spv', [(0.0, -0.0050), (0.0072, -0.0050), (0.0072, 0.0010), (0.0060, 0.0022), (0.0034, 0.0028), (0.0028, 0.0046), (0.0, 0.0052)] if hi else [(0.0, -0.0050), (0.0072, -0.0050), (0.0066, 0.0018), (0.0, 0.0050)], m, 40 if hi else 9, (-0.0270, 0.0500, 0.0150)))
        d = np.array([0, -0.52, -0.85])
        r.append(tube('jaw', [np.array([0, 0.1200, 0.0130]) + d * t for t in ((-0.004, -0.002, 0.004, 0.0095, 0.0105) if hi else (-0.003, 0.0100))], [0.0040, 0.0050, 0.0050, 0.0046, 0.0038] if hi else 0.0048, m, 28 if hi else 7))
        if hi:
            r.append(turned('js', [(0.0024, 0.0), (0.0024, 0.0028), (0.0040, 0.0034), (0.0040, 0.0052), (0.0, 0.0056)], gi, 6, 'y', (0, 0.1218, 0.0100)))
        return r
    k.part('serpent', serp, 'Serpent', metal=1, dens=1.1, cage=0.0014)
    d = np.array([0, -0.52, -0.85])
    tip = np.array([0, 0.1200, 0.0130]) + d * 0.0185
    k.cord('fuse', [tip - d * 0.0002, tip - d * 0.0110, (0.0008, 0.1230, 0.0180), (0.0100, 0.1230, 0.0330), (0.0205, 0.1010, 0.0430), (0.0215, 0.0760, 0.0480), (0.0160, 0.0620, 0.0560)], 'cord', 'Serpent', 0.0023, 5, 2)
    k.part('ember', lambda hi: tube('em', [tip - d * 0.0016, tip + d * 0.0018, tip + d * 0.0034], [0.0024, 0.0023, 0.0008], W.plain('ember', (0.34, 0.12, 0.06), 0.9) if hi else None, 16 if hi else 6), 'Serpent', em=0.55, dens=0.5, cage=0.0006)

    F.strap(k, 'guard', [(-0.0560, 0.0300), (-0.0625, 0.0180), (-0.0590, 0.0030), (-0.0450, -0.0075), (-0.0270, -0.0085), (-0.0110, -0.0010)], 0.0050, 0.0017, None, br, 10, 0.8)
    F.strap(k, 'trigger', [(-0.0290, 0.0320), (-0.0315, 0.0220), (-0.0310, 0.0120), (-0.0340, 0.0040), (-0.0390, 0.0000)], 0.0036, 0.0016, 'Trigger', br, 5, 0.7, taper=[1, 1, 0.9, 0.7])
    F.rivets(k, 'bolts', [((-0.0196, 0.0378, -0.0420), 'x', -1), ((0.0196, 0.0378, -0.0420), 'x', 1)], 0.0040, 0.0026, dens=1.2, seg=8)

    # paper cartridges, inside the barrels unless reloading
    def shells(hi):
        p = [(0.0, 0.0), (0.0062, 0.0), (0.0066, 0.0008), (0.0066, 0.0040), (0.0060, 0.0044), (0.0060, 0.0400), (0.0040, 0.0440), (0.0, 0.0450)]
        return turned('sh', p if hi else [p[0], p[2], p[5], p[7]], pap if hi else None, 28 if hi else 7, 'z', (0, top[1], zb - 0.001), smooth=40)
    k.part('shells', shells, 'Shells', dens=0.6, cage=0.0010, copies=[r3(), r3(a=240)])
    F.add_tassel(k, 'tassel', (0, 0.0330, zs[2]), 0.055, 0.0070, 'red', 'Tassel', 0.75)
    k.cord('tcord', [(0, 0.0500, zs[2]), (0.0004, 0.0410, zs[2]), (0, 0.0328, zs[2])], 'cord', 'Tassel', 0.0016, 4, 2)

    k.socket('Muzzle', (0, AY, zb - 0.385))
    k.socket('Sight', (0, AY + D + 0.0295, zs[0]), 'Barrels')
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0320, -0.1850), 'Barrels')
    k.socket('Mag', (0, AY, zb))

    T = 60 / 900.0
    k.clip('Fire', T, [('Disc', 'r', [0, T * 0.35, T * 0.70, T], rot('z', [0, 15, 128, 120])), ('Serpent', 'r', [0, T * 0.12, T * 0.30, T * 0.75, T], rot('x', [-20, -21, 0, -14, -20])),
                       ('Trigger', 'r', [0, T * 0.2, T * 0.8, T], rot('x', [9, 12, 12, 9])), ('Barrels', 'r', [0, T * 0.15, T * 0.5, T], rot('x', [0, 0.7, -0.25, 0]))])
    k.clip('Reload', 2.0, [
        ('Serpent', 'r', [0, 0.12, 0.22, 1.72, 1.84, 2.0], rot('x', [0, 24, 20, 20, -4, 0])),
        ('Barrels', 'r', [0, 0.18, 0.40, 0.48, 0.54, 1.38, 1.52, 1.57, 1.63, 2.0], rot('x', [0, 0, -33, -29, -31, -31, 1.5, -1.0, 0, 0])),
        # from the left into the gap between barrels and breech: three short charges, they are full length again inside the barrels
        ('Shells', 't', [0, 0.40, 0.41, 0.70, 0.92, 1.06, 1.16, 1.22, 2.0], [(0, 0, 0), (0, 0, 0), (-0.19, -0.10, 0.07), (-0.125, -0.012, 0.020), (-0.045, 0.002, 0.0125), (0, 0, 0.0105), (0, 0, 0.002), (0, 0, 0), (0, 0, 0)]),
        ('Shells', 's', [0, 0.30, 0.31, 0.40, 0.41, 1.14, 1.24, 2.0], [(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 0), (1, 1, 0.42), (1, 1, 0.42), (1, 1, 1), (1, 1, 1)]),
        ('Disc', 'r', [0, 1.52, 1.60, 1.90, 2.0], rot('z', [0, 0, 20, 246, 240])),
        ('Tassel', 'r', [0, 0.30, 0.52, 0.95, 1.40, 1.65, 2.0], rot('x', [0, 10, 36, 28, 32, -10, 0]))])
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)]), ('Serpent', 'r', [0, 1.5, 3.0, 4.0], rot('x', [0, 0.8, -0.4, 0]))])
    k.fittings('barrel band')
    return k


# ================================================================== Gavel

def gavel():
    k = W.Kit('Gavel', 512, pic='armb_gavel')
    AY, zb = 0.0700, -0.0560
    c0 = (0.0, AY)
    # drawings: cloud relief for the barrel (half of it is used, the other half mirrored), fret rings, panels of the grip
    clo = W.draw('gv_cloud', 150, 150, lambda q: ([M.cloud(q, c, s, f, w) for c, s, f, w in (((38, 38), 42, 1, 2.3), ((112, 38), 42, -1, 2.3), ((34, 84), 40, -1, 2.2), ((116, 84), 40, 1, 2.2), ((42, 124), 34, 1, 2.0), ((108, 124), 34, -1, 2.0), ((75, 62), 26, 1, 1.8), ((75, 106), 24, 1, 1.7))]), 9, lambda a: M.relief(a, 1.4, 9))
    fr = W.draw('gv_fret', 160, 12, lambda q: (M.fret(q, 0, 160, 1.6, 10.4, 12, 1.2), q.stroke([(0, 0.5), (160, 0.5)], 0.8, raw=True), q.stroke([(0, 11.5), (160, 11.5)], 0.8, raw=True)), 10, lambda a: M.relief(a, 0.6, 10))
    pan = W.draw('gv_panel', 40, 84, lambda q: (
        q.stroke([(4, 4), (36, 4), (36, 80), (4, 80), (4, 4)], 0.9, raw=True), q.stroke([(6.5, 6.5), (33.5, 6.5), (33.5, 77.5), (6.5, 77.5), (6.5, 6.5)], 0.35, raw=True), M.cloud(q, (20, 60), 22, 1, 1.0), M.cloud(q, (20, 24), 22, -1, 1.0), M.blossom(q, (20, 42), 5.0, 0.3)), 10, lambda a: M.speckle(a, 3))
    blo = W.draw('gv_block', 60, 34, lambda q: (q.stroke([(3, 3), (57, 3), (57, 31), (3, 31), (3, 3)], 0.8, raw=True), M.cloud(q, (30, 17), 34, 1, 1.2)), 10, lambda a: M.speckle(a, 4))
    bz = W.gold('gv_bronze', (0.52, 0.315, 0.14), tarnish=0.46, relief=lambda t: t.around(clo, 0, -(zb - 0.018), c0).max(t.around(fr, 0, -(zb - 0.186), c0)).max(t.around(fr, 0, -(zb - 0.002), c0)), depth=0.0013, patina=VERDE, patina_amt=0.0, seed=11)
    b2 = W.gold('gv_bronze2', (0.46, 0.285, 0.13), tarnish=0.55, patina=VERDE, patina_amt=-0.12, seed=12)
    br, gi = F.brass(7), F.gilt(8)
    iron = W.gold('gv_iron', IRON, (0.030, 0.021, 0.016), tarnish=0.6, seed=13)
    ax0, ax1 = np.array([0, 0.0300, 0.0120]), np.array([0, -0.0700, 0.0340])
    ad = (ax1 - ax0) / np.linalg.norm(ax1 - ax0)
    ta = math.atan2(ad[2], -ad[1])                                                 # tilt of the grip
    rose = W.wood('gv_rose', 'rosewood_veneer1', (0.115, 0.036, 0.019), 1.7, 1.15, 0.7, 'y', 0.27, art=[lambda t: t.decal(pan, (t.z - 0.0125) * math.cos(ta) + (t.y - 0.03) * math.sin(ta), (t.y - 0.03) * math.cos(ta) - (t.z - 0.0125) * math.sin(ta), (-0.020, -0.0985)) * t.nx.abs().smooth(0.6, 0.9)],
                  trim=0.95, worn=(0.20, 0.075, 0.035), seed=3)
    ros2 = W.wood('gv_block', 'rosewood_veneer1', (0.095, 0.028, 0.016), 1.8, 1.15, 0.55, 'x', 0.24, art=[lambda t: t.decal(blo, t.x, (t.y - 0.0700) * 0.5 + (t.z - 0.077) * 0.9, (-0.030, -0.017))], trim=1.05, worn=(0.20, 0.075, 0.035), seed=5)
    F.cord_strip(k, 'cord', 'violet', 0.0023)
    k.trim('trim', br, 0.005, 0.030)
    k.node('Chamber', (0, AY + 0.012, -0.0150))
    k.node('Wedge', (0, 0.0660, 0.0260))
    k.node('Hammer', (0, 0.0460, 0.0480))
    k.node('Trigger', (0, 0.0300, -0.0290))
    k.node('Tassel', (0, -0.0760, 0.0560))

    # ---------------------------------------------------------------- barrel
    P = [(0.0, 0.0), (0.0262, 0.0), (0.0270, 0.0012), (0.0270, 0.0145), (0.0258, 0.0160), (0.0248, 0.0175), (0.0238, 0.080), (0.0224, 0.150), (0.0216, 0.1700), (0.0224, 0.1720), (0.0240, 0.1745), (0.0240, 0.1775), (0.0226, 0.1800), (0.0222, 0.1840),
         (0.0228, 0.1850), (0.0230, 0.1990), (0.0240, 0.2010), (0.0268, 0.2090), (0.0278, 0.2130), (0.0278, 0.2220), (0.0262, 0.2245), (0.0165, 0.2245), (0.0138, 0.2215), (0.0132, 0.2150), (0.0130, 0.1800), (0.0, 0.1790)]
    L = [(0.0, 0.0), (0.0262, 0.0), (0.0270, 0.0145), (0.0244, 0.0180), (0.0222, 0.150), (0.0216, 0.1690), (0.0240, 0.1760), (0.0224, 0.1830), (0.0234, 0.2000), (0.0276, 0.2125), (0.0274, 0.2235), (0.0160, 0.2246), (0.0132, 0.2160), (0.0130, 0.1900), (0.0, 0.1898)]
    k.part('barrel', lambda hi: turned('bar', P if hi else L, bz if hi else None, 120 if hi else 32, 'z', (0, AY, zb), r=0.0006 if hi else None, smooth=50), metal=1, mirror=1, dens=1.12, cage=0.0024,
           zones=lambda c: 1 if c[2] < zb - 0.2232 or (c[1] - AY) ** 2 + c[0] ** 2 < 0.0155 ** 2 else 0, zdens=[1, 0.8])

    # breech trough: open at the top, holds the loose chamber
    def trough(hi):
        n = 60 if hi else 16
        a = np.radians(np.linspace(62, 180, n))
        z = [zb + 0.0005, -0.0400, -0.0200, 0.0, 0.0180, 0.0330, 0.0345] if hi else [zb + 0.0005, 0.0330]
        R = []
        for i, zz in enumerate(z):
            o = 0.0262 if zz < 0.034 else 0.0252
            p = [(-math.sin(t) * o, AY + math.cos(t) * o) for t in a]
            q = [(-math.sin(t) * 0.0192, AY + math.cos(t) * 0.0192) for t in a[::-1]]
            h = p + q
            R.append([(x, y, zz) for x, y in h])
        o = loft('tr', R, bz3 if hi else None, True, (True, True), 45)
        if hi:
            m = geo.copy(o)
            m.data.transform(W.Matrix.Scale(-1, 4, (1, 0, 0)))
            m.data.flip_normals()
            return [rounded(q, 0.0007, 3, 40) for q in (o, m)]
        return o
    tr = W.draw('gv_trough', 160, 90, lambda q: (M.cloud(q, (52, 42), 40, 1, 2.0), M.cloud(q, (108, 42), 40, -1, 2.0), q.stroke([(0, 86), (160, 86)], 1.0, raw=True), q.stroke([(0, 4), (160, 4)], 1.0, raw=True)), 9, lambda a: M.relief(a, 1.1, 9))
    bz3 = W.gold('gv_bronze3', (0.50, 0.305, 0.135), tarnish=0.50, relief=lambda t: t.around(tr, 0, -0.034, c0), depth=0.0010, patina=VERDE, patina_amt=0.02, seed=14)
    k.part('trough', trough, metal=1, dens=1.05, cage=0.0016, copies=[mirrored])

    # chamber with bail handle
    C = [(0.0, -0.0205), (0.0085, -0.0205), (0.0100, -0.0190), (0.0100, -0.0165), (0.0165, -0.0150), (0.0178, -0.0130), (0.0178, -0.0085), (0.0168, -0.0070), (0.0168, 0.0300), (0.0178, 0.0315), (0.0178, 0.0350), (0.0168, 0.0365), (0.0168, 0.0500), (0.0150, 0.0540), (0.0, 0.0545)]
    Cl = [(0.0, -0.0205), (0.0094, -0.0200), (0.0100, -0.0160), (0.0174, -0.0140), (0.0174, 0.0400), (0.0166, 0.0530), (0.0, 0.0545)]

    def chamber(hi):
        r = [turned('ch', C if hi else Cl, b2 if hi else None, 80 if hi else 26, 'z', (0, AY, 0), r=0.0005 if hi else None, smooth=50)]
        if hi:
            r.append(torus('touch', (0, AY + 0.0168, -0.0320), 0.0030, 0.0009, 28, 8, gi, 'y'))
            r.append(turned('hole', [(0.0022, 0.0), (0.0, 0.0002)], W.plain('soot2', (0.015, 0.012, 0.010), 0.9), 20, 'y', (0, AY + 0.0170, -0.0320)))
            r += [torus('gr', (0, AY, z), 0.0171, 0.0007, 90, 8, gi) for z in (0.0050, -0.0250)]
        return r
    k.part('chamber', chamber, 'Chamber', metal=1, mirror=1, dens=1.15, cage=0.0018)
    hp = [(-0.0095, AY + 0.0140, -0.0120), (-0.0110, AY + 0.0215, -0.0100), (-0.0098, AY + 0.0290, -0.0070), (0.0, AY + 0.0318, -0.0055), (0.0098, AY + 0.0290, -0.0070), (0.0110, AY + 0.0215, -0.0100), (0.0095, AY + 0.0140, -0.0120)]
    k.part('bail', lambda hi: tube('bail', resample(hp, n=60 if hi else 11), 0.0023 if hi else 0.0024, br if hi else None, 20 if hi else 6), 'Chamber', metal=1, dens=0.95, cage=0.0010)

    # wedge across the trough
    def wedge(hi):
        b = loft('we', [[(x, 0.0660 + y, 0.0262 + z) for y, z in ((h, 0.0032), (h, -0.0032), (-h, -0.0032), (-h, 0.0032))] for x, h in ((-0.0345, 0.0066), (-0.0335, 0.0070), (0.0320, 0.0050), (0.0330, 0.0046))], iron if hi else None, True, (True, True), 20)
        return rounded(b, 0.0008, 3) if hi else b
    k.part('wedge', wedge, 'Wedge', metal=1, dens=0.9, cage=0.0012)
    k.cord('wcord', [(-0.0330, 0.0610, 0.0262), (-0.0350, 0.0480, 0.0290), (-0.0290, 0.0400, 0.0360), (-0.0190, 0.0440, 0.0420)], 'cord', None, 0.0014, 4, 2)

    # ---------------------------------------------------------------- hardwood body: bed and block-like grip
    f_ = np.array([0, math.sin(ta), -math.cos(ta)])                                # forwards, across the grip
    a0, a1 = ax0 + ad * -0.004, ax0 + ad * 0.0965
    fa, ba = 0.0225, 0.0215
    pr = [(-0.0820, 0.0580, 0), (0.0580, 0.0580, 0), (0.0620, 0.0500, 0), (0.0600, 0.0380, 0)] + spline([(0.0540, 0.0310), (0.0430, 0.0270), tuple((ax0 + ad * 0.0120 - f_ * ba)[[2, 1]])], 6, False) + \
         [tuple((a1 - f_ * (ba + 0.0020))[[2, 1]]), tuple((a1 + f_ * (fa + 0.0015))[[2, 1]])] + spline([tuple((ax0 + ad * 0.0260 + f_ * fa)[[2, 1]]), tuple((ax0 + ad * 0.0140 + f_ * (fa + 0.0010))[[2, 1]]), (-0.0220, 0.0250), (-0.0340, 0.0275)], 6, False) + \
         [(-0.0700, 0.0300, 0), (-0.0860, 0.0420, 0)]
    g = grid2(d_poly([p[:2] for p in pr]), (-0.10, -0.11), (0.08, 0.08), 0.0008)

    def body(x, y, z):
        u = np.clip((0.034 - y) / 0.020, 0, 1)
        w = 0.0215 - 0.0055 * u * u * (3 - 2 * u)
        return np.maximum(rmax(g(z, y), np.abs(x) - w, 0.0034), 0.0190 ** 2 / 0.05 - (x * x + (y - AY) ** 2) / 0.05)
    full = sdf('gbody', body, (-0.0225, -0.0720, -0.0870), (0.0225, 0.0590, 0.0640), 0.0009, rose)

    def bodyl(hi):
        if hi:
            return [full]
        q, r = 0.0030, []
        for z, yb, w, yt in ((-0.0850, 0.0420, 0.0200, 0.056), (-0.0700, 0.0302, 0.0215, 0.056), (-0.0360, 0.0278, 0.0215, 0.056), (0.0420, 0.0278, 0.0215, 0.056), (0.0590, 0.0378, 0.0215, 0.056), (0.0616, 0.0500, 0.0200, 0.056)):
            r.append([(0, yt, z), (-w + q, yt, z), (-w, yt - q, z), (-w, yb + q, z), (-w + q, yb, z), (0, yb, z)])
        return loft('bed', r, None, False, (True, True), 30)
    k.part('bed', bodyl, mirror=1, dens=1.0, cage=0.0040)

    def gripl():
        r = []
        for t, w in ((-0.012, 0.0195), (0.0065, 0.0172), (0.0150, 0.0161), (0.0550, 0.0160), (0.0965, 0.0160)):
            c = ax0 + ad * t
            f, b, q = fa + 0.0008, ba + 0.0010, 0.0032
            if t < 0.02:
                f, b = f + (0.02 - t) * 0.35, b + (0.02 - t) * 0.45
            r.append([c + f_ * a + np.array([x, 0, 0]) for a, x in ((f, 0.0), (f, -w + q), (f - q, -w), (-b + q, -w), (-b, -w + q), (-b, 0.0))])
        return loft('grip', r, None, False, (False, False), 30)
    k.part('grip', lambda hi: [full] if hi else gripl(), mirror=1, dens=1.12, cage=0.0040)

    def cap(hi):
        T_ = [(0.0, 0.0), (0.0006, 0.0012), (0.0060, 0.0012), (0.0068, 0.0002), (0.0084, 0.0002), (0.0092, 0.0016), (0.0140, 0.0016), (0.0165, -0.0010)] if hi else [(0.0006, -0.0022), (0.0, 0.0010), (0.0140, 0.0014), (0.0165, -0.0010)]
        r = []
        for t, o in T_:
            c, s = a1 - ad * 0.0010 + ad * t, rbox(0.0162 + o, 0.0236 + o, 0.0040, 4 if hi else 1)
            r.append(c + s[:, :1] * np.array([1.0, 0, 0]) + s[:, 1:] * f_ + f_ * 0.0004)
        return loft('cap', r, br if hi else None, True, (True, True), 35)
    k.part('cap', cap, metal=1, mirror=1, dens=0.95, cage=0.0018)

    # side plates with a rosette over the hammer axle
    sp = spline([(0.0130, 0.0430), (0.0260, 0.0380), (0.0420, 0.0360), (0.0560, 0.0410), (0.0590, 0.0490), (0.0520, 0.0545), (0.0360, 0.0560), (0.0220, 0.0530)], 6)
    k.sheet('side', [sp[::3]], [sp], 0.0024, br, 'trim', 'x', (-0.0220, 0, 0), dens=1.1, bev=0.0006, copies=[mirrored], extra=lambda: [move(turn(turned('ro', [(0.0062, 0), (0.0062, 0.0012), (0.0050, 0.0020), (0.0036, 0.0022), (0.0030, 0.0036), (0.0, 0.0042)], gi, 36, 'x', r=0.0003), 'y', 180), (-0.0232, 0.0460, 0.0480))] + [
        dome('r', (-0.0230, y, z), 0.0016, 0.0010, gi, 'x', -1, 18, 5) for z, y in ((0.0190, 0.0450), (0.0340, 0.0520))])

    # ---------------------------------------------------------------- hammer: a judge's block on a bronze arm, cocked at rest
    ang = 40.0
    hc, hd = np.array([0, 0.0460, 0.0480]), np.array([0, math.cos(math.radians(ang)), math.sin(math.radians(ang))])
    hn = np.array([0, -hd[2], hd[1]]) * -1                                         # towards the breech
    hx = np.array([1.0, 0, 0])

    def block(hi):
        s = rbox(0.0125, 0.0108, 0.0024, 1)
        x = [-0.0275, -0.0252, 0.0252, 0.0275]
        m = hc + hd * 0.0370
        r = [[m + hx * a + hd * (p * q) + hn * (b * q) for p, b in s] for a, q in zip(x, (0.82, 1, 1, 0.82))]
        b = loft('blk', r, ros2 if hi else None, True, (True, True), 25)
        return rounded(b, 0.0007, 3) if hi else b
    k.part('block', block, 'Hammer', mask=0, dens=1.30, cage=0.0018)

    def arm(hi):
        s = rbox(0.0070, 0.0042, 0.0016, 3 if hi else 1)
        r = [loft('arm', [[hc + hd * t + hx * a * q + hn * b * q for a, b in s] for t, q in ((-0.0040, 0.9), (0.0, 1.15), (0.0120, 0.9), (0.0250, 1.0))], br if hi else None, True, (True, False), 40)]
        s2 = rbox(0.0060, 0.0122, 0.0018, 3 if hi else 1)
        r.append(loft('strap', [[hc + hd * 0.0370 + hx * a + hd * p * q + hn * b * q for p, b in rbox(0.0135, 0.0118, 0.0026, 3 if hi else 1)] for a, q in ((-0.0062, 1.0), (0.0062, 1.0))], br if hi else None, True, (True, True), 35))
        if hi:
            rounded(r[-1], 0.0004, 2)
        return r
    k.part('arm', arm, 'Hammer', metal=1, dens=1.0, cage=0.0012)

    # ---------------------------------------------------------------- lashing, trigger, tassel, sights
    F.add_wrap(k, 'lash', lambda x, y, z: np.hypot(x, y - AY) - 0.0242, (0, AY, -0.1010), (0, AY, -0.1250), (0, 1, 0), 5.5, 0.0023, 'cord', seed=2)
    F.strap(k, 'guard', [(-0.0560, 0.0290), (-0.0610, 0.0180), (-0.0600, 0.0010), (-0.0520, -0.0080), (-0.0300, -0.0095), (-0.0085, -0.0060)], 0.0058, 0.0020, None, br, 10, 0.8)
    F.strap(k, 'trigger', [(-0.0290, 0.0300), (-0.0320, 0.0205), (-0.0315, 0.0110), (-0.0345, 0.0030), (-0.0400, -0.0010)], 0.0040, 0.0018, 'Trigger', br, 5, 0.7, taper=[1, 1, 0.9, 0.7])

    def sight(hi):
        m = gi if hi else None
        y = AY + 0.0270
        r = [turned('sf', [(0.0040, -0.0012), (0.0040, 0.0006), (0.0017, 0.0024), (0.0014, 0.0080), (0.0022, 0.0096), (0.0020, 0.0112), (0.0, 0.0122)], m, 24 if hi else 6, 'y', (0, y - 0.0002, zb - 0.2170))]
        r.append(torus('sr', (0, y + 0.0095, zb - 0.0080), 0.0056, 0.0013, 36 if hi else 12, 12 if hi else 4, m))
        r.append(turned('sp', [(0.0044, -0.0010), (0.0044, 0.0008), (0.0022, 0.0022), (0.0018, 0.0044)], m, 24 if hi else 6, 'y', (0, y, zb - 0.0080)))
        return r
    k.part('sights', sight, metal=1, dens=1.0, cage=0.0009)
    e = a1 + ad * 0.0150
    k.cord('loop', [e, e + ad * 0.012 + np.array([0.004, 0, 0.004]), e + np.array([0.006, -0.030, 0.012]), e + np.array([0.0, -0.036, 0.013])], 'cord', 'Tassel', 0.0018, 5, 2)
    F.add_tassel(k, 'tassel', e + np.array([0.0, -0.0340, 0.013]), 0.050, 0.0070, 'violet', 'Tassel', 0.75)

    k.socket('Muzzle', (0, AY, zb - 0.2280))
    k.socket('Sight', (0, AY + 0.0365, zb - 0.0080))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0380, -0.0900))
    k.socket('Mag', (0, AY + 0.012, -0.0150))
    T = 60 / 115.0
    k.clip('Fire', T, [('Hammer', 'r', [0, 0.018, 0.030, 0.045, 0.060, 0.24, 0.40, 0.46, T], rot('x', [0, -58, -52, -58, -57, -57, 6, -1, 0])), ('Trigger', 'r', [0, 0.02, 0.18, 0.28, T], rot('x', [0, 14, 12, 0, 0])),
                       ('Chamber', 't', [0, 0.02, 0.05, 0.10, T], [(0, 0, 0), (0, 0.0006, 0.0014), (0, 0, 0.0004), (0, 0, 0), (0, 0, 0)]), ('Tassel', 'r', [0, 0.08, 0.20, 0.34, T], rot('x', [0, 24, -14, 6, 0]))])
    k.clip('Reload', 2.2, [
        ('Hammer', 'r', [0, 0.12, 0.20, 1.86, 2.02, 2.08, 2.2], rot('x', [0, 14, 12, 12, -3, 1, 0])),
        ('Wedge', 't', [0, 0.16, 0.32, 0.40, 1.44, 1.52, 1.62, 1.66, 2.2], [(0, 0, 0), (0, 0, 0), (-0.045, 0, 0), (-0.052, -0.006, 0.004), (-0.052, -0.006, 0.004), (-0.045, 0, 0), (0.001, 0, 0), (0, 0, 0), (0, 0, 0)]),
        ('Chamber', 't', [0, 0.40, 0.56, 0.76, 0.77, 0.90, 1.16, 1.32, 1.38, 2.2], [(0, 0, 0), (0, 0, 0), (0, 0.045, 0.008), (-0.12, 0.10, 0.20), (-0.14, -0.02, 0.24), (-0.10, 0.09, 0.18), (0, 0.050, 0.008), (0, 0.002, 0), (0, 0, 0), (0, 0, 0)]),
        ('Chamber', 'r', [0, 0.40, 0.56, 0.76, 0.90, 1.16, 1.32, 2.2], [W.quat('x', 0), W.quat('x', 0), W.quat('x', 14), W.quat((0.5, 0, 0.8), 40), W.quat((0.5, 0, 0.8), 34), W.quat('x', 10), W.quat('x', 0), W.quat('x', 0)]),
        ('Tassel', 'r', [0, 0.3, 0.7, 1.2, 1.7, 2.2], rot((0.8, 0, 0.6), [0, 12, -14, 10, -6, 0]))])
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)])])
    k.fittings('barrel trough chamber wedge')
    k.paint('bed grip block')
    return k


# ================================================================== Cicada

def cicada():
    k = W.Kit('Cicada', 512, pic='armb_cicada')
    by = 0.0620                                                                    # height of the body axis
    JADE = (0.062, 0.135, 0.092)
    # drawings: wing veins, thorax ornament
    def wing(q):
        # u = 0 at the shoulder, 160 mm to the tip; v = 0 inner (ridge) edge, 46 mm outer edge; everything beyond the marginal veins is a gilt rim
        for c, y in (([(0, 22), (30, 38), (75, 43.5), (120, 40), (158, 24)], 47), ([(0, 20), (40, 6), (90, 2.5), (130, 6), (158, 22)], -1)):
            p = [tuple(a) for a in M.curve(np.array(c, float), 80)]
            q.poly([(-1, p[0][1])] + p + [(161, p[-1][1]), (161, y), (-1, y)], 1.0)
            o = [(a, b + (-1.5 if y > 0 else 1.5)) for a, b in p]
            q.stroke(o, 0.45, 0.3, 1.0, raw=True)
        fans = [[(2, 22), (30, 31), (72, 36), (118, 33), (152, 25)], [(2, 21), (34, 24), (78, 28), (120, 26), (150, 23)], [(2, 21), (36, 18), (80, 20), (122, 19), (148, 21)], [(2, 20), (40, 12), (84, 11), (124, 13), (146, 19)]]
        for f in fans:
            q.stroke(f, 0.9, 0.4)
        rng = np.random.default_rng(4)
        L = [[(0, 22), (30, 38), (75, 43.5), (120, 40), (158, 24)]] + fans + [[(0, 20), (40, 6), (90, 2.5), (130, 6), (158, 22)]]
        L = [M.curve(np.array(c, float), 160) for c in L]
        for a, b in zip(L[:-1], L[1:]):
            u = 26 + rng.uniform(0, 6)
            while u < 146:
                i, j = np.argmin(abs(a[:, 0] - u)), np.argmin(abs(b[:, 0] - u - rng.uniform(2, 6)))
                q.stroke([tuple(a[i]), tuple((a[i] + b[j]) / 2 + rng.normal(0, 0.8, 2)), tuple(b[j])], 0.42, 0.42)
                u += rng.uniform(9, 17) * (1.15 - u / 320)
    wg = W.draw('ci_wing', 160, 46, wing, 9)
    tho = W.draw('ci_thorax', 60, 80, lambda q: (
        [M.scroll(q, (30 + s * 13, 46), 8.5, 1.2 if s > 0 else 1.94, 1.5, s, 1.3) for s in (-1, 1)], [M.scroll(q, (30 + s * 12, 20), 7.5, -1.0 if s > 0 else 4.1, 1.4, -s, 1.2) for s in (-1, 1)],
        M.blossom(q, (30, 33), 5.0, 0.3), q.stroke([(30, 4), (30, 26)], 1.2, 0.5), q.stroke([(30, 42), (30, 74)], 1.2, 0.5), [q.stroke([(30 + s * 3, 70), (30 + s * 16, 66), (30 + s * 27, 56)], 1.2, 0.5) for s in (-1, 1)]), 10, lambda a: M.relief(a, 0.7, 10))
    sgr = W.draw('ci_grip', 50, 60, lambda q: M.bamboo_spray(q, [(30, 1), (24, 18), (17, 36), (13, 58)], 12.5, 4, 6, 0.85), 10, lambda a: M.speckle(a, 3))
    # materials
    br = W.gold('ci_brass', (0.66, 0.43, 0.165), tarnish=0.50, relief=lambda t: t.top(tho, -0.030, -0.006), depth=0.0008, patina=JADE, patina_amt=-0.16, seed=21)
    b2, gi = F.brass(9), F.gilt(10)
    ebo = W.wood('ci_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, grain='y', art=[lambda t: t.side(sgr, -0.010, -0.062)], trim=0.9, seed=4)
    steel = W.gold('ci_steel', (0.34, 0.33, 0.32), (0.04, 0.032, 0.026), tarnish=0.5, seed=8)

    def horn():
        t = W.T('ci_horn')
        big, mid, fine = t.noise(t.p, 34, 5, 0.6, 0.8, 2), t.noise(t.vec(t.x * 60, t.y * 60, t.z * 12), 1.0, 4, 0.6, 0.8, 3), t.noise(t.p, 700, 3, 0.6, 0, 4)
        v = t.image(wg.path, t.u, t.w, True, 'CLIP').lum()
        # wheels and the drum shine through the thin horn as soft dark shapes
        r1 = ((t.z - 0.004) * (t.z - 0.004) + (t.y - 0.066) * (t.y - 0.066)).sqrt()
        r2 = ((t.z - 0.036) * (t.z - 0.036) + (t.y - 0.063) * (t.y - 0.063)).sqrt()
        a1, a2 = (t.y - 0.066).atan2(t.z - 0.004), (t.y - 0.063).atan2(t.z - 0.036)
        g1 = (r1 - (a1 * 20.0).sin() * 0.0012).smooth(0.0190, 0.0160) * (1.0 - r1.smooth(0.0118, 0.0100) * r1.smooth(0.0040, 0.0060) * (a1 * 5.0).sin().smooth(-0.2, 0.35))
        g2 = (r2 - (a2 * 14.0).sin() * 0.0011).smooth(0.0125, 0.0100) * (1.0 - r2.smooth(0.0074, 0.0062) * r2.smooth(0.0026, 0.0040) * (a2 * 4.0).sin().smooth(-0.2, 0.35))
        deep = g1.max(g2)
        col = t.mix((0.42, 0.212, 0.060), (0.190, 0.064, 0.015), (big * 0.55 + mid * 0.45).smooth(0.32, 0.60))
        col = t.mix(col, (0.52, 0.32, 0.12), t.w.smooth(0.62, 0.95) * 0.4)
        col = t.mix(col, (0.135, 0.052, 0.016), deep * 0.62)
        spot = (t.noise(t.vec(t.x * 46, t.y * 46, t.z * 22), 1.0, 5, 0.62, 1.4, 9) + (t.u - 0.55).abs() * 0.16).smooth(0.56, 0.68)      # tortoise-like clouds
        col = t.mix(col, (0.058, 0.022, 0.009), spot * 0.82)
        near = t.image(wg.path, t.u + 0.004, t.w, True, 'CLIP').lum().max(t.image(wg.path, t.u, t.w + 0.02, True, 'CLIP').lum())
        col = t.mix(col, (0.10, 0.037, 0.012), near * 0.60)
        gv = t.mix((0.68, 0.42, 0.135), (0.34, 0.185, 0.058), t.noise(t.p, 260, 4, 0.6, 0, 11).smooth(0.36, 0.64))
        col = t.mix(col, gv, v * t.noise(t.p, 150, 5, 0.65, 0.4, 12).smooth(0.22, 0.40))
        a = t.ao(0.004)
        col = t.mix(col, (0.05, 0.022, 0.010), (1.0 - a).smooth(0.3, 1.0) * 0.7)
        return t.done(col, 0.20 + (mid - 0.5) * 0.18 + v * 0.14 + (fine - 0.5) * 0.05, 0.0, v * 0.00030 + (mid - 0.5) * 0.00012)
    hrn = horn()

    def eye():
        t = W.T('ci_eye')
        c = t.vor(t.p, 1500, 'F1')
        n = t.noise(t.p, 120, 4, 0.6, 0.5, 1)
        return t.done(t.mix((0.21, 0.012, 0.010), (0.055, 0.004, 0.006), n.smooth(0.35, 0.65)) * (0.75 + c * 0.6), 0.10, 0.0, c * -0.00003)
    eym = eye()
    F.cord_strip(k, 'cord', 'green', 0.0020)
    k.trim('trim', b2, 0.005, 0.030)
    k.node('Drum', (0, 0.0365, -0.0480))
    k.node('WingL', (-0.0045, by + 0.0215, -0.0520))
    k.node('WingR', (0.0045, by + 0.0215, -0.0520))
    k.node('Key', (-0.0190, 0.0570, 0.0520))
    k.node('GearA', (-0.0235, 0.0370, 0.0060))
    k.node('GearB', (-0.0235, 0.0345, -0.0170))
    k.node('Trigger', (0, 0.0220, -0.0250))
    k.node('Tassel', (0, -0.0800, 0.0420))
    W.MIRROR['WingL'] = 'WingR'

    # ---------------------------------------------------------------- body: head, thorax, ringed abdomen
    def ell(x, y, z, c, r):
        q = np.sqrt((x / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
        return (q - 1) * min(r)

    def body(x, y, z, fine=True):
        tho_ = ell(x, y, z, (0, by, -0.0440), (0.0265, 0.0205, 0.0370))
        hd = ell(x, y, z, (0, by - 0.0010, -0.0860), (0.0235, 0.0140, 0.0135))
        s = np.clip((z + 0.012) / 0.097, 0, 1)
        saw = np.where((z > -0.012) & (z < 0.085), (((z + 0.012) / 0.0128) % 1.0) * 0.0013, 0) if fine else 0.0006
        rad = 0.0212 * np.sqrt(np.clip(1 - s ** 2.6, 0, 1)) + saw
        ab = np.maximum(np.sqrt(x * x + ((y - by + 0.0015) * 1.12) ** 2) - rad, np.maximum(-0.014 - z, z - 0.0852)) * 0.8
        d = smin(tho_, hd, 0.0035)
        d = np.minimum(d, ab) if fine else smin(d, ab, 0.002)
        if fine:                                                                   # neck groove, belly keel
            d = np.maximum(d, 0.0012 - np.abs(np.sqrt(((z + 0.0775) * 1.0) ** 2 + 0) - 0) * 1.0 - np.maximum(0, 0) + (np.abs(np.hypot(x, y - by) - 0.0215) > 0.004) * -0.01)
        return d
    full = sdf('cbody', body, (-0.0275, 0.0400, -0.1005), (0.0275, 0.0835, 0.0862), 0.00075, br)

    def bodyl():
        z = [-0.0990, -0.0960, -0.0900, -0.0790, -0.0660, -0.0440, -0.0200, -0.0080, 0.0150, 0.0400, 0.0600, 0.0750, 0.0840]
        C = np.array([(0, by - 0.001, q) for q in z])
        R = skin(lambda x, y, z_: body(x, y, z_, False), C, (0, 1.0, 0), (-1.0, 0, 0), 9, 0.04, 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        return loft('body', R, None, False, (False, True), 60, cut=[(5, 8, 0.6)])
    k.part('body', lambda hi: [full] if hi else bodyl(), metal=1, mirror=1, dens=1.05, cage=0.0042)

    def eyes(hi):
        c = np.array([-0.0205, by + 0.0035, -0.0895])
        a = np.array([-0.80, 0.42, -0.42])
        a /= np.linalg.norm(a)
        o = turned('eye', [(0.0080, -0.0030), (0.0080, 0.0)] + [(0.0080 * math.cos(t), 0.0072 * math.sin(t)) for t in np.linspace(0.05, math.pi / 2, 9 if hi else 3)][:-1] + [(0.0, 0.0072)], eym if hi else None, 40 if hi else 9, 'y', smooth=70)
        q = aim(o, a, c)
        return [q]
    k.part('eye', eyes, metal=0, dens=1.1, cage=0.0012, copies=[mirrored])

    def rim(hi):
        c = np.array([-0.0205, by + 0.0035, -0.0895])
        a = np.array([-0.80, 0.42, -0.42])
        a /= np.linalg.norm(a)
        return [aim(torus('rim', (0, 0, 0), 0.0082, 0.0012, 48 if hi else 10, 12 if hi else 4, gi if hi else None, 'y'), a, c)]
    k.part('eyerim', rim, metal=1, dens=0.9, cage=0.0008, copies=[mirrored])

    # ---------------------------------------------------------------- proboscis: the needle barrel
    P = [(0.0, 0.0), (0.0086, 0.0), (0.0090, 0.0010), (0.0090, 0.0060), (0.0078, 0.0075), (0.0070, 0.0100), (0.0064, 0.0290), (0.0076, 0.0302), (0.0080, 0.0320), (0.0076, 0.0338), (0.0062, 0.0350), (0.0056, 0.0620), (0.0068, 0.0632), (0.0070, 0.0648), (0.0066, 0.0662),
         (0.0052, 0.0672), (0.0046, 0.0880), (0.0054, 0.0890), (0.0055, 0.0925), (0.0044, 0.0940), (0.0026, 0.0940), (0.0024, 0.0900), (0.0, 0.0895)]
    L = [(0.0, 0.0009), (0.0090, 0.0010), (0.0088, 0.0062), (0.0068, 0.0110), (0.0063, 0.0290), (0.0079, 0.0320), (0.0060, 0.0355), (0.0055, 0.0620), (0.0070, 0.0648), (0.0050, 0.0680), (0.0046, 0.0880), (0.0055, 0.0910), (0.0044, 0.0941), (0.0024, 0.0941), (0.0022, 0.0900)]
    k.part('needle', lambda hi: turned('nd', P if hi else L, b2 if hi else None, 56 if hi else 10, 'z', (0, 0.0545, -0.0980), r=0.0004 if hi else None, smooth=50), metal=1, mirror=1, dens=0.95, cage=0.0014)
    k.part('rod', lambda hi: turned('rd', [(0.0, 0.0), (0.0028, 0.0), (0.0028, 0.0600), (0.0036, 0.0610), (0.0036, 0.0650), (0.0, 0.0680)] if hi else [(0.0028, 0.0), (0.0028, 0.0600), (0.0036, 0.0630), (0.0, 0.0680)], steel if hi else None, 28 if hi else 6, 'z', (0, 0.0405, -0.0830)), metal=1, dens=0.7, cage=0.0010)

    # ---------------------------------------------------------------- wings
    def wing_pt(u, v, side=-1, lift=0.0):
        """u along (0 shoulder .. 1 tip), v across (0 inner edge .. 1 outer edge)"""
        w = np.sin(np.clip(u * 0.93 + 0.07, 0, 1) ** 0.72 * math.pi) ** 0.62
        w = np.where(u > 0.97, w * np.sqrt(np.clip((1.0 - u) / 0.03, 0, 1)), w)
        z = -0.0585 + u * 0.1660
        inner = 0.0032 + 0.0075 * (u - 0.35).clip(0) ** 1.5
        width = 0.0415 * w
        s = v * width
        cv = s - 0.0  # roof: falls away from the ridge, steeper to the outside
        x = inner + s * (0.86 - 0.16 * v)
        y = by + 0.0238 - 0.0085 * u ** 2 - 0.0040 * (1 - np.minimum(u * 6, 1)) - s * (0.36 + 0.58 * v)
        return side * x, y + lift, z

    def wings(hi):
        nu, nv = (90, 26) if hi else (9, 3)
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
        if not hi:
            u = u ** 1.0
        th = 0.0011
        x, y, z = wing_pt(u, v)
        T_ = np.stack([x, y, z], -1).reshape(-1, 3)
        x, y, z = wing_pt(u, v, lift=-th)
        B = np.stack([x + 0.0004, y, z], -1).reshape(-1, 3)
        w = nv + 1
        F_, U = [], []
        # metres for the light model, the drawing's 0..1 for the detailed one
        px = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(T_.reshape(nu + 1, w, 3)[:, w // 2], axis=0), axis=1))])
        wv = np.concatenate([np.zeros((nu + 1, 1)), np.cumsum(np.linalg.norm(np.diff(T_.reshape(nu + 1, w, 3), axis=1), axis=2), 1)], 1)
        mid = 0.0

        def uv(i, j, k_):
            if hi:
                s = float(wv[i, j]) / 0.046 + (0.5 - float(wv[i, -1]) / 0.092) * 1.0
                return (u[i, j], 0.98 - s * 0.96)
            return (px[i] * (1 if k_ == 0 else 0.55) + (0 if k_ == 0 else 3), (wv[i, j] - wv[i, -1] / 2) * (1 if k_ == 0 else 0.55))
        for k_, off in ((0, 0), (1, len(T_))):
            for i in range(nu):
                for j in range(nv):
                    q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    F_.append([off + a * w + b for a, b in q])
                    U += [uv(a, b, k_) for a, b in q]
        n = len(T_)
        edge = [(i, 0) for i in range(nu + 1)] + [(nu, j) for j in range(1, nv + 1)] + [(i, nv) for i in range(nu - 1, -1, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]
        for a, b in zip(edge, edge[1:] + edge[:1]):
            p, r = a[0] * w + a[1], b[0] * w + b[1]
            F_.append([p, r, r + n, p + n])
            e0 = uv(a[0], a[1], 0)
            e1 = uv(b[0], b[1], 0)
            U += [e0, e1, e1, e0]
        o = obj('wing', np.concatenate([T_, B]), F_, hrn if hi else None, U, 50, True)
        if hi:
            return [o]
        return [o]
    k.part('wing', wings, 'WingL', mask=0, dens=1.25, cage=0.0016, copies=[mirrored], cost=8, own=True, rim=2)
    # brass shoulder cap with a hinge over the wing roots
    def hinge(hi):
        C_ = [(0.0, by + 0.0225, -0.0640), (0.0, by + 0.0262, -0.0570), (0.0, by + 0.0268, -0.0500), (0.0, by + 0.0245, -0.0400)]
        s = [rbox(0.0125 * q, 0.0024, 0.0016, 3 if hi else 1) for q in (0.55, 1.0, 1.0, 0.35)]
        b = loft('hin', along([a + [0, -0.0022 * 0] for a in s], C_), gi if hi else None, True, (True, True), 40)
        return [b] + ([dome('hr', (q * 0.0080, by + 0.0288, -0.0535), 0.0022, 0.0014, b2, 'y', 1, 24, 5, 0.001) for q in (-1, 1)] if hi else [])
    k.part('hinge', hinge, metal=1, mirror=1, dens=1.1, cage=0.0016)

    # ---------------------------------------------------------------- needle drum
    def drum(hi):
        r = []
        c = (0, 0.0365, 0)
        if hi:
            n = 180
            a = np.arange(n) / n * 2 * np.pi
            fl = lambda A, q, h: np.where((h > 0.0305) & (h < 0.0660) & (q > 0.012), q - 0.0011 * (0.5 + 0.5 * np.cos(12 * A)) ** 2, q)
            r.append(turned('dr', [(0.0, 0.0290), (0.0140, 0.0290), (0.0152, 0.0296), (0.0152, 0.0320), (0.0146, 0.0326), (0.0146, 0.0400), (0.0146, 0.0640), (0.0152, 0.0646), (0.0152, 0.0672), (0.0140, 0.0678), (0.0, 0.0678)], b2, n, 'z', c, wob=fl, smooth=45))
            for i in range(12):
                t = (i + 0.5) * math.pi / 6
                p = np.array([-math.sin(t) * 0.0112, c[1] + math.cos(t) * 0.0112, 0])
                r.append(turned('hole', [(0.0019, 0.0679), (0.0, 0.0680)], W.plain('soot3', (0.015, 0.012, 0.010), 0.9), 16, 'z', p))
                r.append(turned('ndl', [(0.0010, 0.0670), (0.0007, 0.0710), (0.0, 0.0730)], steel, 10, 'z', p))
        else:
            r.append(turned('dr', [(0.0, 0.0290), (0.0140, 0.0290), (0.0149, 0.0310), (0.0149, 0.0660), (0.0140, 0.0678), (0.0, 0.0678)], None, 14, 'z', c, smooth=45))
        return r
    k.part('drum', drum, 'Drum', metal=1, dens=0.95, cage=0.0030)

    # frame under the body that carries drum, grip and trigger: ebony grip, brass saddle
    pr = [(-0.0880, 0.0250, 0), (-0.0880, 0.0190, 0), (-0.0300, 0.0175)] + spline([(-0.0300, 0.0175), (-0.0190, 0.0130), (-0.0130, 0.0010), (-0.0085, -0.0270), (0.0020, -0.0740)], 8, False) + \
        spline([(0.0480, -0.0660), (0.0400, -0.0320), (0.0310, -0.0040), (0.0270, 0.0160), (0.0350, 0.0320), (0.0520, 0.0430)], 8, False) + [(0.0520, 0.0520, 0), (-0.0170, 0.0500, 0), (-0.0190, 0.0250, 0)]
    g = grid2(d_poly([p[:2] for p in pr]), (-0.10, -0.09), (0.07, 0.07), 0.0007)

    def gbody(x, y, z):
        u = np.clip((0.024 - y) / 0.020, 0, 1)
        w = 0.0125 + 0.0028 * u
        return rmax(g(z, y), np.abs(x) - w, 0.0035 + 0.0085 * u)
    gfull = sdf('cgrip', gbody, (-0.0160, -0.0760, -0.0890), (0.0160, 0.0530, 0.0530), 0.0008, ebo)
    ga, gb = np.array([0, 0.0480, 0.0190]), np.array([0, -0.0600, 0.0222])
    ga2 = np.array([0, 0.0150, 0.0070])
    gd = (gb - ga2) / np.linalg.norm(gb - ga2)
    gf = np.array([0, gd[2], -gd[1]])
    gf = gf if gf[2] < 0 else -gf

    def gripl():
        C_ = np.array([(0, 0.0500, 0.0180), (0, 0.0330, 0.0080), (0, 0.0170, 0.0060), (0, 0.0060, 0.0080), (0, -0.0100, 0.0110), (0, -0.0280, 0.0150), (0, -0.0460, 0.0195), (0, -0.0600, 0.0230)])
        R = skin(gbody, C_, gf, (-1.0, 0, 0), 7, [0.034, 0.03, 0.03, 0.03, 0.04, 0.04, 0.04, 0.04], 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        R[-1] = R[-1].mean(0) * [0, 1, 1] + (R[-1] - R[-1].mean(0) * [0, 1, 1]) * 0.90 + gd * 0.0040       # the end lies inside the brass cap
        return loft('grip', R, None, False, (False, False), 60)
    k.part('grip', lambda hi: [gfull] if hi else gripl(), mirror=1, dens=1.1, cage=0.0040)

    def rail(hi):
        s = rbox(0.0125, 0.0032, 0.0014, 3 if hi else 1)
        z = [-0.0140, -0.0600, -0.0850, -0.0885] if not hi else np.concatenate([np.linspace(-0.0140, -0.0850, 20), [-0.0880, -0.0885]])
        r = [loft('rail', [np.concatenate([s * ([1, 1] if q > -0.086 else [0.8, 0.8]) + [0, 0.0202], np.full((len(s), 1), q)], 1) for q in z], b2 if hi else None, True, (True, True), 40)]
        # front bracket that rises to the head
        s2 = rbox(0.0070, 0.0030, 0.0012, 3 if hi else 1)
        p = resample([(0, 0.0205, -0.0830), (0, 0.0280, -0.0880), (0, 0.0400, -0.0880), (0, 0.0520, -0.0850)], n=24 if hi else 5)
        r.append(loft('br', along(s2, p, (0, 0, 1)), b2 if hi else None, True, (False, False), 50))
        return r
    k.part('rail', rail, metal=1, mirror=1, dens=0.75, cage=0.0014)

    # legs clasp the frame
    leg = [[(-0.0200, 0.0520, -0.0660), (-0.0300, 0.0420, -0.0720), (-0.0290, 0.0300, -0.0760), (-0.0140, 0.0200, -0.0740)], [(-0.0220, 0.0480, -0.0180), (-0.0310, 0.0400, -0.0220), (-0.0280, 0.0260, -0.0280), (-0.0130, 0.0195, -0.0300)]]
    k.part('legs', lambda hi: [tube('leg', resample(q, n=40 if hi else 6), np.interp(np.linspace(0, 1, 40 if hi else 6), [0, 0.30, 0.36, 0.62, 0.68, 1], [0.0034, 0.0026, 0.0032, 0.0021, 0.0027, 0.0016]), b2 if hi else None, 18 if hi else 5, True) for q in leg], metal=1, dens=0.8, cage=0.0012,
           copies=[mirrored])

    # ---------------------------------------------------------------- wheels and winding key on the left
    def on(c, loops):
        return [[(z + c[2], y + c[1]) for z, y in q] for q in loops]

    def boss(prof, c, seg, m, r=0.0003):
        return move(turn(turned('boss', prof, m, seg, 'x', r=r), 'y', 180), c)
    A, B_ = (-0.0205, 0.0370, 0.0060), (-0.0205, 0.0345, -0.0172)
    k.sheet('gearA', on(A, [W.gear_outline(0.0145, 18, 0.0030)] + W.spoke_holes(0.0044, 0.0094, 3, 0.0032, 3)), on(A, [W.gear_outline(0.0145, 18, 0.0030)] + W.spoke_holes(0.0044, 0.0094, 3, 0.0032)), 0.0040, b2, 'trim', 'x', (A[0], 0, 0), node='GearA', bev=0.0004,
            back=on(A, [W.circle(0.0116, 10)])[0])
    k.sheet('gearB', on(B_, [W.gear_outline(0.0108, 13, 0.0030, a0=0.5)]), on(B_, [W.gear_outline(0.0108, 13, 0.0030, a0=0.5)]), 0.0040, b2, 'trim', 'x', (B_[0], 0, 0), node='GearB', bev=0.0004, back=on(B_, [W.circle(0.0080, 8)])[0],
            extra=lambda: [move(turn(torus('ri', (0, 0, 0), 0.0052, 0.0007, 40, 8, b2, 'x'), 'y', 0), (B_[0] - 0.0020, B_[1], B_[2]))])
    k.part('gearpin', lambda hi: boss([(0.0044, 0.0010), (0.0044, 0.0026), (0.0030, 0.0032), (0.0024, 0.0050), (0.0, 0.0054)] if hi else [(0.0044, 0.0022), (0.0026, 0.0036), (0.0, 0.0054)], A, 32 if hi else 7, gi if hi else None, 0.0003 if hi else None), 'GearA', metal=1, dens=0.9, cage=0.0008,
           copies=[copy_of('GearB', d=tuple(np.array(B_) - np.array(A)))])
    kc = np.array([-0.0190, 0.0570, 0.0520])

    def key(hi):
        m = gi if hi else None
        r = [boss([(0.0040, -0.0040), (0.0040, 0.0060), (0.0052, 0.0070), (0.0052, 0.0100), (0.0034, 0.0112), (0.0030, 0.0210), (0.0, 0.0215)] if hi else [(0.0040, -0.0020), (0.0052, 0.0080), (0.0032, 0.0115), (0.0, 0.0215)], kc, 28 if hi else 6, m)]
        w = spline([(0.0, 0.0030), (0.0080, 0.0095), (0.0180, 0.0100), (0.0225, 0.0020), (0.0190, -0.0065), (0.0100, -0.0070), (0.0, -0.0030)], 6)
        h = spline([(0.0100, 0.0030), (0.0150, 0.0052), (0.0178, 0.0010), (0.0150, -0.0030), (0.0105, -0.0020)], 4)
        for s in (-1, 1):
            o = shape('kw', [[(s * a, b) for a, b in (w if hi else w[::4])], [(s * a, b) for a, b in (h if hi else h[::4])]], 0.0028, m, 'x', (0, 0, 0), 0.0007 if hi else 0)
            turn(o, 'x', 24)
            r.append(move(o, kc + [-0.0165, 0, 0]))
        return r
    k.part('key', key, 'Key', metal=1, dens=0.95, cage=0.0010, cost=10)

    F.butt_cap(k, 'cap', np.array([0, -0.0600, 0.0228]) + gd * 0.0010, gd, 0.0162, 0.0225, b2)
    F.add_wrap(k, 'wrap', gbody, (0, -0.0140, 0.0118), (0, -0.0400, 0.0180), (0, -0.28, 1.0), 6.0, 0.0020, 'cord', seed=4)
    F.strap(k, 'guard', [(-0.0560, 0.0180), (-0.0610, 0.0070), (-0.0560, -0.0060), (-0.0420, -0.0140), (-0.0250, -0.0150), (-0.0060, -0.0100)], 0.0042, 0.0015, None, b2, 10, 0.8)
    F.strap(k, 'trigger', [(-0.0260, 0.0190), (-0.0290, 0.0110), (-0.0290, 0.0030), (-0.0320, -0.0050), (-0.0370, -0.0090)], 0.0032, 0.0015, 'Trigger', b2, 5, 0.7, taper=[1, 1, 0.9, 0.7])

    def sight(hi):
        m = gi if hi else None
        return [torus('sr', (0, by + 0.0350, -0.0520), 0.0052, 0.0011, 32 if hi else 11, 10 if hi else 4, m), turned('sp', [(0.0032, 0.0), (0.0018, 0.0014), (0.0014, 0.0040)], m, 20 if hi else 5, 'y', (0, by + 0.0262, -0.0520)),
                turned('sf', [(0.0026, 0.0), (0.0014, 0.0012), (0.0009, 0.0190), (0.0016, 0.0205), (0.0014, 0.0225), (0.0, 0.0232)], m, 20 if hi else 5, 'y', (0, by + 0.0125, -0.0905))]
    k.part('sights', sight, metal=1, dens=0.9, cage=0.0008)
    e = np.array([0, -0.0790, 0.0285])
    k.cord('loop', [e, e + [0.003, -0.010, 0.006], e + [0.001, -0.020, 0.010]], 'cord', 'Tassel', 0.0016, 4, 2)
    F.add_tassel(k, 'tassel', e + np.array([0.001, -0.0195, 0.010]), 0.044, 0.0060, 'green', 'Tassel', 0.7)

    k.socket('Muzzle', (0, 0.0545, -0.1940))
    k.socket('Sight', (0, by + 0.0350, -0.0520))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0100, -0.0700))
    k.socket('Mag', (0, 0.0365, -0.0480))
    T = 60 / 1050.0
    t = np.linspace(0, T, 5)
    k.clip('Fire', T, [('Drum', 'r', t, rot('z', [0, 12, 24, 30, 30])), ('WingL', 'r', t, rot((0.15, 0.1, 1), [0, -7, 0, -5, 0])), ('WingR', 'r', t, rot((0.15, -0.1, -1), [0, -7, 0, -5, 0])),
                       ('GearA', 'r', t, rot('x', [0, 10, 20, 20, 20])), ('GearB', 'r', t, rot('x', [0, -13.85, -27.7, -27.7, -27.7])), ('Key', 'r', t, rot('x', [0, -5, -8, -4, 0])), ('Trigger', 'r', [0, T], rot('x', [10, 10]))])
    open_ = [0, 0.05, 0.20, 0.27, 0.92, 1.04, 1.08, 1.12, 1.35]
    deg = [0, -4, -66, -58, -60, -4, 3, 0, 0]
    k.clip('Reload', 1.35, [
        ('WingL', 'r', open_, rot((0.25, 0.35, 1), deg)), ('WingR', 'r', open_, rot((0.25, -0.35, -1), deg)),
        ('Drum', 't', [0, 0.22, 0.34, 0.46, 0.47, 0.60, 0.78, 0.84, 1.35], [(0, 0, 0), (0, 0, 0), (-0.045, -0.004, 0), (-0.10, -0.12, 0.05), (-0.09, -0.10, 0.10), (-0.055, -0.012, -0.004), (0.001, 0, 0), (0, 0, 0), (0, 0, 0)]),
        ('Drum', 'r', [0, 0.22, 0.46, 0.60, 0.78, 0.98, 1.35], rot('z', [0, 0, 60, -40, 0, 120, 120])),
        ('Key', 'r', [0, 0.84, 0.94, 1.04, 1.14, 1.24, 1.35], rot('x', [0, 0, 90, 178, 268, 352, 360])), ('GearA', 'r', [0, 0.84, 0.99, 1.14, 1.28, 1.35], rot('x', [0, 0, -90, -180, -240, -240])),
        ('GearB', 'r', [0, 0.84, 0.94, 1.04, 1.14, 1.28, 1.35], rot('x', [0, 0, 100, 200, 300, 332.3, 332.3])),
        ('Tassel', 'r', [0, 0.2, 0.5, 0.8, 1.1, 1.35], rot((0.8, 0, 0.6), [0, 14, -12, 9, -5, 0]))])
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)]),
                         ('WingL', 'r', [0, 2.4, 2.46, 2.52, 2.58, 2.64, 2.72, 4.0], rot((0.15, 0.1, 1), [0, 0, -5, 0, -5, 0, 0, 0])), ('WingR', 'r', [0, 2.4, 2.46, 2.52, 2.58, 2.64, 2.72, 4.0], rot((0.15, -0.1, -1), [0, 0, -5, 0, -5, 0, 0, 0]))])
    k.fittings('rod')
    k.paint('grip')
    return k


def aim(o, d, at):
    """Turn a piece built along +y so that it points along d, then move it"""
    q = W.qaim((0, 1, 0), d)
    R_ = W.qmat(q)
    me = o.data
    v = np.array([p.co[:] for p in me.vertices])
    g = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) @ R_.T + np.asarray(at, float)
    me.vertices.foreach_set('co', np.stack([g[:, 0], -g[:, 2], g[:, 1]], 1).astype(np.float32).ravel())
    me.update()
    return o


# ================================================================== Firecrow and its rocket

def firecrow():
    k = W.Kit('Firecrow', 512, pic='armb_firecrow')
    RC = np.array([0.0, 0.1070, -0.2350])                                          # centre of the rocket in the cradle
    BX, BY = 0.0330, 0.0420                                                        # bamboo culms
    k.eye = (-0.17, 0.185, 0.34)
    # ---------------------------------------------------------------- drawings (rocket coordinates are relative to its centre)
    def crowwing(q):
        """Crow feathers in ink on amber paper: 186 mm from shoulder to tip, 120 mm chord; thin lines stay free between the feathers"""
        q.poly([(0, 78), (40, 84), (84, 82), (128, 72), (160, 58), (192, 66), (194, -8), (0, -8)], 1.0)
        n = 13
        E = []
        for i in range(n + 1):
            t = i / n
            e = (4 + 182 * t / 0.62, -2.0) if t < 0.62 else (190, -2.0 + 64 * (t - 0.62) / 0.38)
            E.append(((6 + 132 * t ** 0.9, 92 - 26 * t ** 2), e))
        for a, b in E:                                                             # gaps between the feathers
            m = (a[0] * 0.55 + b[0] * 0.45 - 4, a[1] * 0.45 + b[1] * 0.55)
            q.stroke(M.curve([a, m, b], 24), 0.6, 1.8, 0.0, raw=True)
        for (a, b), (c, d) in zip(E[:-1], E[1:]):                                   # quills and a few split barbs
            r, e = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), ((b[0] + d[0]) / 2, (b[1] + d[1]) / 2)
            m = (r[0] * 0.55 + e[0] * 0.45 - 4, r[1] * 0.45 + e[1] * 0.55)
            q.stroke(M.curve([r, m, e], 24), 0.9, 0.35, 0.30, raw=True)
            for t in (0.35, 0.55, 0.75, 0.9):
                x, y = r[0] + (e[0] - r[0]) * t, r[1] + (e[1] - r[1]) * t
                q.stroke([(x, y), (x + 3.6, y - 5.0)], 0.35, 0.2, 0.55, raw=True)
        for row, (y0, s) in enumerate(((100, 9.0), (90, 10.0))):                    # coverts
            for i in range(17):
                x = 4 + i * 10.4 + row * 5
                y = y0 - 0.0017 * max(0, x - 40) ** 2
                q.poly([(x - s * 0.60 * math.cos(u), y - s * (1.0 * math.sin(u) - 0.35)) for u in np.linspace(0, math.pi, 13)], 0.0)
                q.poly([(x - s * 0.52 * math.cos(u), y - s * (0.90 * math.sin(u) - 0.35)) for u in np.linspace(0, math.pi, 13)], 0.95)
        q.stroke([(0, 122), (60, 120), (120, 106), (190, 60)], 5.0, 3.0, 1.0)
    ink = W.draw('fc_wing', 190, 130, crowwing, 6)
    fea = W.draw('fc_scale', 252, 300, lambda q: [q.poly([(x - 7.6, y + 5), (x - 7.0, y - 3), (x - 4.0, y - 8.5), (x, y - 10.5), (x + 4.0, y - 8.5), (x + 7.0, y - 3), (x + 7.6, y + 5)], 1.0) for r in range(26) for x in [(i + 0.5 * (r % 2)) * 15.75 for i in range(17)] for y in [r * 12.0 + 6]] and [q.stroke([(x, y + 4), (x, y - 9)], 0.8, 0.3, 0.0, raw=True) for r in range(26) for x in [(i + 0.5 * (r % 2)) * 15.75 for i in range(17)] for y in [r * 12.0 + 6]], 5)
    hexl = W.draw('fc_hex', 252, 210, lambda q: M.lattice(q, 0, 252, 0, 210, 10.5, 1.0, 1.5, 'hex'), 6, lambda a: M.relief(a, 0.8, 6))
    clo = W.draw('fc_cloud', 120, 40, lambda q: (M.cloud(q, (34, 20), 34, 1, 1.4), M.cloud(q, (86, 20), 34, -1, 1.4)), 10, lambda a: M.speckle(a, 2))
    tub = W.draw('fc_tube', 60, 110, lambda q: (M.fret(q, 0, 60, 88, 96, 6, 0.8), M.fret(q, 0, 60, 14, 22, 6, 0.8), M.cloud(q, (30, 55), 34, 1, 1.3), q.stroke([(0, 99), (60, 99)], 0.9, raw=True), q.stroke([(0, 11), (60, 11)], 0.9, raw=True)), 9, lambda a: M.speckle(a, 3))
    def tailfan(q):
        """Five long tail feathers in ink, seen from above; root in the middle of the lower edge"""
        for i in range(5):
            a = math.radians(-34 + 68 * (i + 0.5) / 5)
            L_ = 103 - 30 * abs(a) ** 1.4 + 8
            w = math.radians(6.8)
            e = [(math.sin(a + w * s) * r, math.cos(a + w * s) * r) for s, r in ((-0.55, 9), (-0.80, 30), (-0.86, 62), (-0.86, L_ * 0.84), (-0.66, L_ * 0.95), (0, L_ + 1), (0.66, L_ * 0.95), (0.86, L_ * 0.84), (0.86, 62), (0.80, 30), (0.55, 9))]
            q.poly(M.curve([(x + 70, y) for x, y in e], 160), 1.0)
            c = lambda r, s=0.0: (math.sin(a + w * s) * r + 70, math.cos(a + w * s) * r)
            q.stroke([c(10), c(55), c(L_ - 4)], 1.5, 0.5, 0.12, raw=True)
            for r in np.arange(18, L_ - 14, 4.2):
                for s in (-1, 1):
                    f = 0.76 * min(1.0, ((L_ + 1 - r - 8) / (L_ * 0.20)) ** 0.5)
                    q.stroke([c(r), c(r + 4.6, 0.45 * f * s), c(r + 8, f * s)], 0.42, 0.18, 0.45)
    tail_ = W.draw('fc_tail', 140, 125, tailfan, 6)

    def fanart(q):
        """Engraving of the blast fan: ribs on the folds, fret border, clouds between them; centre 95, 0"""
        P = lambda a, r: (95 + math.sin(math.radians(a)) * r * 1.10, math.cos(math.radians(a)) * r)
        for i in range(12):
            a = -68 + 136 * i / 11
            q.stroke([P(a, 33), P(a, 66)], 1.0, 0.8, raw=True)
        for r, w in ((67.0, 0.9), (78.5, 0.9), (36.0, 0.7)):
            q.stroke([P(a, r) for a in np.linspace(-68, 68, 90)], w, raw=True)
        for i in range(33):
            a, b = -68 + 136 * i / 33, 136 / 33.0
            q.stroke([P(a + b * u, 67 + 11.5 * v) for u, v in ((0.12, 0.22), (0.12, 0.80), (0.84, 0.80), (0.84, 0.40), (0.42, 0.40), (0.42, 0.62))], 0.75, raw=True)
        for i in range(11):
            x, y = P(-68 + 136 * (i + 0.5) / 11, 53)
            M.blossom(q, (x, y), 4.6 if i % 2 else 3.4, i * 0.7) if i % 2 else M.scroll(q, (x, y), 4.8, i * 0.9, 1.4, 1 if i % 4 else -1, 1.1)
    fart = W.draw('fc_fan', 190, 95, fanart, 9, lambda a: M.relief(a, 0.5, 9))
    # ---------------------------------------------------------------- materials
    nd = [0.245, 0.120, -0.010, -0.150, -0.292]
    bam = W.bamboo('fc_bamboo', nodes=nd, smoke=0.60, seed=1)
    blk = W.lacquer('fc_black', base=(0.0235, 0.0180, 0.0170), dark=(0.066, 0.021, 0.012), under=(0.14, 0.020, 0.010), art=[lambda t: t.decal(clo, t.x, t.y, (-0.060, 0.030))], seed=31, trim=0.0026, trim_amt=1.08, polish=0.17)
    ebo = W.wood('fc_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, trim=0.85, seed=6)
    br, gi = F.brass(11), F.gilt(12)
    ham = W.gold('fc_hammered', (0.60, 0.375, 0.150), tarnish=0.52, dents=0.0005, scale=1.15, seed=33, relief=lambda t: t.mix(0.74, t.decal(fart, t.x, t.y - 0.0260, (-0.095, 0.0)), t.nz.smooth(0.0, 0.25)), depth=0.0007)      # engraved on the player's side only
    red = W.lacquer('fc_tubes', base=(0.31, 0.030, 0.018), art=[], seed=34, polish=0.42, trim_amt=0)
    clay = W.plain('fc_clay', (0.085, 0.050, 0.034), 0.92)

    def oiled(name, dark=False, art=None, lat=None, seed=0):
        """Oiled paper over bamboo strips: amber, darker where the oil pooled, black ink for the feathers"""
        t = W.T(name)
        p = t.p
        w = t.noise3(p, 60, 3, seed) * 0.010
        fib = t.noise((p + w) * (420.0, 60.0, 120.0), 1.0, 3, 0.55, 0, seed + 1).smooth(0.58, 0.72).max(t.noise((p + w) * (80.0, 200.0, 420.0), 1.0, 3, 0.55, 0, seed + 2).smooth(0.58, 0.72))
        big, mid = t.noise(p, 22, 5, 0.62, 0.7, seed + 3), t.noise(p, 130, 5, 0.65, 0.2, seed + 4)
        col = t.mix((0.50, 0.285, 0.105), (0.27, 0.115, 0.034), (big * 0.6 + mid * 0.4).smooth(0.36, 0.66))
        col = t.mix(col, (0.62, 0.42, 0.20), fib * 0.30)
        h = fib * 0.00005 + (mid - 0.5) * 0.00022
        r = 0.40 + (mid - 0.5) * 0.22
        if lat is not None:
            m = lat(t)
            col = t.mix(col, (0.155, 0.072, 0.024), m.smooth(0.05, 0.5) * 0.62)
            h = h + m * 0.0010
        if art is not None:
            a = (art(t) * (0.72 + (mid - 0.5) * 1.3) + (big - 0.5) * 0.10).clamp()
            col = t.mix(col, (0.0155, 0.0145, 0.0175), a.smooth(0.10, 0.75))
            r = t.mix(r, 0.52, a)
        if dark:
            a = (0.86 + (mid - 0.5) * 0.9 + (big - 0.5) * 0.5).clamp()
            col = t.mix(col, (0.0155, 0.0145, 0.0175), a)
        c = t.ao(0.008)
        col = t.mix(col, (0.045, 0.022, 0.010), (1.0 - c).smooth(0.25, 1.0) * 0.75)
        e = t.edge(0.0008) * 3.0
        col = t.mix(col, (0.62, 0.42, 0.20), (e - 0.25).smooth(0.0, 0.5) * 0.35)
        return t.done(col, r, 0.0, h)
    F.cord_strip(k, 'cord', 'indigo', 0.0023)
    F.cord_strip(k, 'hemp', 'saffron', 0.0016, 'twist', 2.4, turns=1)
    k.trim('trim', br, 0.005, 0.030)
    k.node('Rocket', tuple(RC))
    k.node('Lever', (-0.0250, 0.0480, -0.0250))
    k.node('Trigger', (0, 0.0240, -0.0290))
    k.node('Latch', (0, 0.0560, -0.4420))
    k.node('Tassel', (0.0, 0.0250, -0.4660))

    # ---------------------------------------------------------------- the two culms, one picture
    zr, zf = 0.3000, -0.4800

    def culm(hi):
        c = (-BX, BY, 0)
        p = []
        for i, z in enumerate(np.linspace(zr, zf, 160) if hi else [zr, zr - 0.0015, 0.249, 0.120, -0.010, -0.150, -0.292, zf + 0.0015, zf]):
            r = 0.0132 - 0.0008 * (zr - z) / 0.78
            if hi:
                for q in nd:
                    r += 0.0013 * math.exp(-((z - q) / 0.0022) ** 2) + 0.0007 * math.exp(-((z - q - 0.0060) / 0.0020) ** 2) - 0.0006 * math.exp(-((z - q - 0.0030) / 0.0012) ** 2)
            else:
                r += 0.0003
            if i == 0 or z == zf:
                r *= 0.90
            p.append((r, -z))
        p = p + [(0.0092, -zf), (0.0088, -zf - 0.010), (0.0, -zf - 0.011)]
        return turned('culm', p, bam if hi else None, 40 if hi else 9, 'z', c, smooth=60)
    k.part('culm', culm, dens=0.95, cage=0.0022, copies=[mirrored], zones=lambda c: 0 if c[2] > -0.02 else 1, zdens=[1.15, 0.85])
    # brass rear caps with a red silk plug
    k.part('culmcap', lambda hi: [turned('cc', [(0.0152, -zr + 0.0140), (0.0156, -zr + 0.0130), (0.0156, -zr + 0.0010), (0.0144, -zr - 0.0010), (0.0085, -zr - 0.0010), (0.0070, -zr - 0.0030), (0.0, -zr - 0.0036)][::-1] if hi else [(0.0156, -zr + 0.0135), (0.0152, -zr - 0.0002), (0.0, -zr - 0.0030)][::-1],
                                         br if hi else None, 40 if hi else 9, 'z', (-BX, BY, 0), smooth=45)], metal=1, dens=0.8, cage=0.0014, copies=[mirrored])

    # ---------------------------------------------------------------- lacquered yokes that carry the rocket
    def yoke_loops(n=8, w=0.0565):
        o = [(-0.0165, 0.0225), (-0.0350, 0.0215), (-0.0520, 0.0290), (-w, 0.0440), (-0.0535, 0.0640), (-0.0562, 0.0890), (-0.0610, 0.1105), (-0.0555, 0.1165), (-0.0478, 0.1085)]
        top_ = [(-0.0405, 0.0985), (-0.0240, 0.0930), (0.0, 0.0915)]
        half_ = spline([(0.0, 0.0250)] + o + top_, n, False)
        return half_ + [(-x, y) for x, y in half_[1:-1]][::-1]
    zy = [-0.1050, -0.3650]
    k.trim('ytrim', blk, 0.0150, 0.040, 0.0022, metal=0.0)
    k.sheet('yoke', [yoke_loops(2)], [yoke_loops(8)], 0.0150, blk, 'ytrim', 'z', (0, 0, zy[0]), front=1, back=1, metal=0, mask=1, dens=1.0, bev=0.0022, seg=3, cage=0.0016, copies=[copy_of(d=(0, 0, z - zy[0])) for z in zy[1:]])
    # gold rosettes on the yokes, cord lashings over the culms
    k.part('rosette', lambda hi: _rosette(hi, (0, 0.0480, zy[0] + 0.0078), gi), metal=1, dens=1.1, cage=0.0010, copies=[copy_of(d=(0, 0, z - zy[0])) for z in zy[1:]])
    for i, z in enumerate(zy):
        for s in (-1, 1):
            f = lambda x, y, z_, c=s * BX: np.hypot(x - c, y - BY) - 0.0131
            for j, dz in enumerate((0.0085, -0.0085 - 0.0100)):
                p, d_ = F.wrap_path(f, (s * BX, BY, z + dz + 0.0100), (s * BX, BY, z + dz), (0, 1, 0), 2.2, 0.0023, seed=i * 7 + j, wob=0.1)
                F.outer_cord(k, 'lash%d%d%d' % (i, s, j), p, d_, 'cord', None, 0.0023, 1, seg=2)

    # ---------------------------------------------------------------- grip block, front handle
    pr = [(-0.0720, 0.0560, 0), (0.0560, 0.0560, 0), (0.0560, 0.0350, 0)] + spline([(0.0560, 0.0350), (0.0420, 0.0270), (0.0370, 0.0120), (0.0400, -0.0040), (0.0480, -0.0320), (0.0590, -0.0700)], 8, False) + \
        spline([(0.0095, -0.0810), (-0.0035, -0.0420), (-0.0110, -0.0100), (-0.0150, 0.0110), (-0.0300, 0.0210), (-0.0720, 0.0260)], 8, False)
    g = grid2(d_poly([p[:2] for p in pr]), (-0.09, -0.10), (0.08, 0.08), 0.0008)

    def body(x, y, z):
        u = np.clip((0.028 - y) / 0.022, 0, 1)
        w = 0.0215 - 0.0050 * u * u * (3 - 2 * u)
        return rmax(g(z, y), np.abs(x) - w, 0.0030 + 0.0105 * u)
    full = sdf('fgrip', body, (-0.0225, -0.0830, -0.0730), (0.0225, 0.0570, 0.0600), 0.0010, ebo)

    def bed(hi):
        if hi:
            return [full]
        q, r = 0.0026, []
        for z, yb, w, yt in ((-0.0715, 0.0275, 0.0205, 0.0545), (-0.0690, 0.0258, 0.0215, 0.0560), (-0.0280, 0.0212, 0.0215, 0.0560), (0.0400, 0.0262, 0.0215, 0.0560), (0.0535, 0.0342, 0.0215, 0.0560), (0.0558, 0.0360, 0.0205, 0.0545)):
            r.append([(0, yt, z), (-w + q, yt, z), (-w, yt - q, z), (-w, yb + q, z), (-w + q, yb, z), (0, yb, z)])
        return loft('bed', r, None, False, (True, True), 30)
    k.part('bed', bed, mirror=1, dens=0.95, cage=0.0040)
    ga, gb = np.array([0, 0.0220, 0.0150]), np.array([0, -0.0680, 0.0325])
    gd = (gb - ga) / np.linalg.norm(gb - ga)
    gf = np.array([0, gd[2], -gd[1]])
    gf = gf if gf[2] < 0 else -gf

    def grip():
        t = np.array([0, 0.09, 0.20, 0.34, 0.50, 0.68, 0.84, 1.0])
        R = skin(body, ga + (gb - ga) * t[:, None], gf, (-1.0, 0, 0), 8, 0.045, 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        R[-1] = R[-1].mean(0) * [0, 1, 1] + (R[-1] - R[-1].mean(0) * [0, 1, 1]) * 0.95 + gd * 0.0040       # the end lies inside the brass cap
        return loft('grip', np.concatenate([R[:1] + [0, 0.008, 0], R]), None, False, (False, False), 60)
    k.part('grip', lambda hi: [full] if hi else grip(), mirror=1, dens=1.12, cage=0.0045)
    F.butt_cap(k, 'cap', gb + gd * 0.0005, gd, 0.0172, 0.0278, br)
    F.add_wrap(k, 'wrap', body, (0, -0.0240, 0.0240), (0, -0.0520, 0.0310), (0, -0.30, 1.0), 6.0, 0.0023, 'cord', seed=3)
    # front handle: bamboo with cord, brass foot
    h0, h1 = np.array([0, 0.0360, -0.2700]), np.array([0, -0.0700, -0.2560])
    hd = (h1 - h0) / np.linalg.norm(h1 - h0)
    HP = [(0.0125, 0.0), (0.0135, 0.004), (0.0135, 0.010), (0.0125, 0.013), (0.0128, 0.030), (0.0142, 0.058), (0.0134, 0.086), (0.0125, 0.098), (0.0140, 0.101), (0.0145, 0.107), (0.0110, 0.1105), (0.0, 0.1110)]
    k.part('handle', lambda hi: aim(turned('fh', HP if hi else [HP[0], HP[3], HP[5], HP[7], HP[9], HP[11]], ebo if hi else None, 48 if hi else 10, 'y', r=0.0006 if hi else None, smooth=50), hd, h0), dens=0.85, cage=0.0020)
    fh = lambda x, y, z: np.sqrt(np.maximum((x - h0[0]) ** 2 + (y - h0[1]) ** 2 + (z - h0[2]) ** 2 - ((x - h0[0]) * hd[0] + (y - h0[1]) * hd[1] + (z - h0[2]) * hd[2]) ** 2, 0)) - np.interp((x - h0[0]) * hd[0] + (y - h0[1]) * hd[1] + (z - h0[2]) * hd[2], [q[1] for q in HP], [q[0] for q in HP])
    F.add_wrap(k, 'wrap2', fh, h0 + hd * 0.030, h0 + hd * 0.080, (0, 0.13, 1.0), 9.0, 0.0023, 'cord', seed=5, per=2)
    def cross(hi):
        s = rbox(0.0120, 0.0070, 0.0022, 3 if hi else 1)
        r = [[(x, 0.0420 + b * q, -0.2700 + a * q) for a, b in s] for x, q in ((-0.0470, 0.75), (-0.0460, 1), (0.0460, 1), (0.0470, 0.75))]
        return loft('cross', r, br if hi else None, True, (True, True), 35)
    k.part('cross', cross, metal=1, mirror=1, dens=0.8, cage=0.0012)

    # ---------------------------------------------------------------- hammered brass fan that keeps the blast away from the face
    def fan(hi):
        n = 11
        c = np.array([0, 0.0260, 0.0880])
        nu, nv = (110, 40) if hi else (20, 2)
        a = np.linspace(-68, 68, nu + 1)
        R = []
        for v in np.linspace(0, 1, nv + 1):
            r = 0.030 + (0.084 - 0.030) * v
            q = []
            for t in np.radians(a):
                fold = 0.0022 * math.cos(math.degrees(t) / 136 * 2 * math.pi * n) * (0.3 + 0.7 * v) if hi else 0
                lip = 0.0 if v < 0.97 else 0.0010
                scal = 1 + (0.030 * abs(math.cos(math.degrees(t) / 136 * math.pi * n)) * v if hi else 0.018 * v)
                q.append(c + np.array([math.sin(t) * r * scal * -1.10, math.cos(t) * r * scal, 0.0045 + fold + lip + 0.018 * v ** 2]))
            R.append(q)
        R = np.array(R)
        return W.plate('fan', R, R - np.array([0, 0, 0.0018]), ham if hi else None, lambda p: p[:, :2], (0, 0, 1), 50)
    k.part('fan', fan, metal=1, dens=1.35, cage=0.0040)

    def fanrim(hi):
        c = np.array([0, 0.0260, 0.0880])
        a = np.radians(np.linspace(-68, 68, 120 if hi else 25))
        p = [c + np.array([-math.sin(t) * 0.0855 * 1.10, math.cos(t) * 0.0855, 0.0220]) for t in a]
        return tube('fr', p, 0.0021 if hi else 0.0022, br if hi else None, 14 if hi else 5)
    k.part('fanrim', fanrim, metal=1, dens=0.8, cage=0.0014)
    k.part('fanboss', lambda hi: _rosette(hi, (0, 0.0540, 0.0960), gi, 1.5), metal=1, dens=1.05, cage=0.0014,
           copies=[W.plain_back([(math.sin(t) * 0.0138, 0.0540 + math.cos(t) * 0.0138, 0.0960) for t in np.arange(10) / 10 * 2 * math.pi], (0, 0, 1))])

    # ---------------------------------------------------------------- slow-match lever on the left
    lv = [(-0.0250, 0.0480, -0.0250), (-0.0310, 0.0620, -0.0210), (-0.0400, 0.0780, -0.0120), (-0.0460, 0.0900, 0.0020), (-0.0420, 0.1010, 0.0140), (-0.0320, 0.1040, 0.0160)]
    k.part('lever', lambda hi: [tube('lv', resample(lv, n=60 if hi else 8), np.interp(np.linspace(0, 1, 60 if hi else 8), [0, 0.2, 0.8, 1], [0.0044, 0.0032, 0.0027, 0.0036]), br if hi else None, 18 if hi else 6)] +
           [turned_side('lp', [(0.0070, -0.0040), (0.0070, 0.0010), (0.0056, 0.0022), (0.0032, 0.0028), (0.0026, 0.0046), (0.0, 0.0050)] if hi else [(0.0070, -0.0040), (0.0060, 0.0020), (0.0, 0.0050)], br if hi else None, 36 if hi else 8, (-0.0250, 0.0480, -0.0250))], 'Lever', metal=1, dens=0.95, cage=0.0014)
    m0 = np.array([-0.0320, 0.1040, 0.0160])
    k.cord('match', [m0 + [0.0190, -0.0090, -0.0040], m0 + [0.006, -0.002, 0], m0 + [-0.014, 0.004, 0.012], m0 + [-0.030, -0.010, 0.030], m0 + [-0.028, -0.040, 0.034], m0 + [-0.016, -0.062, 0.022]], 'cord', 'Lever', 0.0023, 5, 2)
    e0 = m0 + np.array([0.0190, -0.0090, -0.0040])
    k.part('ember', lambda hi: tube('em', [e0 + [-0.0016, 0.0007, 0.0002], e0 + [0.0018, -0.0008, -0.0004], e0 + [0.0034, -0.0016, -0.0007]], [0.0024, 0.0023, 0.0008], W.plain('ember', (0.34, 0.12, 0.06), 0.9) if hi else None, 16 if hi else 6), 'Lever', em=0.55, dens=0.5, cage=0.0006)
    F.strap(k, 'guard', [(-0.0560, 0.0250), (-0.0620, 0.0130), (-0.0585, -0.0020), (-0.0450, -0.0115), (-0.0270, -0.0120), (-0.0105, -0.0050)], 0.0050, 0.0017, None, br, 9, 0.75)
    F.strap(k, 'trigger', [(-0.0290, 0.0250), (-0.0315, 0.0150), (-0.0310, 0.0060), (-0.0340, -0.0020), (-0.0390, -0.0050)], 0.0036, 0.0016, 'Trigger', br, 5, 0.65, taper=[1, 1, 0.9, 0.7])
    # front stop with a brass latch, sight on the middle yoke
    k.sheet('latch', [[(-0.0110, 0.0560), (-0.0090, 0.0780), (0.0, 0.0860), (0.0090, 0.0780), (0.0110, 0.0560)]], [spline([(-0.0110, 0.0560, 0), (-0.0095, 0.0690), (-0.0100, 0.0780), (-0.0040, 0.0810), (0.0, 0.0870), (0.0040, 0.0810), (0.0100, 0.0780), (0.0095, 0.0690), (0.0110, 0.0560, 0)], 6)],
            0.0030, br, 'trim', 'z', (0, 0, -0.4420), front=1, back=1, node='Latch', dens=0.7, bev=0.0007)

    def front(hi):
        s = rbox(0.0105, 0.0085, 0.0026, 3 if hi else 1)
        r = [[(x, 0.0440 + b * q, -0.4420 + a * q) for a, b in s] for x, q in ((-0.0480, 0.75), (-0.0470, 1), (0.0470, 1), (0.0480, 0.75))]
        return loft('front', r, blk if hi else None, True, (True, True), 35)
    k.part('front', front, mask=1, mirror=1, dens=0.9, cage=0.0014, copies=[copy_of(d=(0, 0, 0.7000))])

    def sight(hi):
        m = gi if hi else None
        x, z, y = -0.0558, zy[0], 0.1165
        r = [torus('sr', (x, y + 0.0270, z), 0.0068, 0.0013, 36 if hi else 12, 12 if hi else 4, m),
             turned('sp', [(0.0050, y - 0.0025), (0.0050, y + 0.0005), (0.0024, y + 0.0030), (0.0018, y + 0.0080), (0.0026, y + 0.0110), (0.0016, y + 0.0190), (0.0016, y + 0.0205)], m, 24 if hi else 6, 'y', (x, 0, z))]
        return r + [turned('sf', [(0.0045, y - 0.0025), (0.0045, y + 0.0005), (0.0018, y + 0.0030), (0.0013, y + 0.0230), (0.0023, y + 0.0248), (0.0022, y + 0.0272), (0.0, y + 0.0282)], m, 24 if hi else 6, 'y', (x, 0, zy[1]))]
    k.part('sights', sight, metal=1, dens=0.8, cage=0.0010)
    F.add_tassel(k, 'tassel', (0, 0.0220, -0.4660), 0.058, 0.0074, 'indigo', 'Tassel', 0.65)
    k.cord('tcord', [(0, 0.0420, -0.4530), (0.0004, 0.0340, -0.4640), (0, 0.0218, -0.4660)], 'cord', 'Tassel', 0.0018, 4, 2)

    # ================================================================ the rocket, built around RC (node Rocket)
    # body: crow of oiled paper over woven bamboo; outline of the back and belly along z
    oz = np.array([-0.200, -0.180, -0.150, -0.110, -0.060, 0.000, 0.060, 0.110, 0.150, 0.180])
    oy = np.array([0.0170, 0.0150, 0.0100, 0.0040, 0.0, 0.0, 0.0, 0.0015, 0.0045, 0.0085])
    ow = np.array([0.0130, 0.0165, 0.0230, 0.0310, 0.0375, 0.0385, 0.0330, 0.0240, 0.0160, 0.0110])
    oh = np.array([0.0140, 0.0175, 0.0230, 0.0290, 0.0330, 0.0325, 0.0270, 0.0200, 0.0145, 0.0090])
    lat = lambda t: t.around(hexl, 0, -(RC[2] + 0.115), (0, RC[1]))
    pb = oiled('fc_body', lat=lat, art=lambda t: (t.z - RC[2] + 0.172).smooth(0.030, -0.030).max((t.z - RC[2] - 0.110 + (t.noise(t.p, 60, 3, 0.6, 0, 4) - 0.5) * 0.10).smooth(0.0, 0.060) * 0.9).max(t.around(fea, 0, -(RC[2] + 0.150), (0, RC[1])) * t.ny.smooth(-0.15, 0.55) * 0.88), seed=1)
    pw = oiled('fc_wing', art=lambda t: t.decal(ink, t.x.abs() - 0.024, -(t.z - RC[2]) - 0.0, (0.0, -0.060)), seed=2)
    pk = oiled('fc_dark', dark=True, seed=3)
    pt = oiled('fc_tail', art=lambda t: t.decal(tail_, t.x, t.z - RC[2] - 0.1600, (-0.070, 0.0)), seed=4)

    def rbody(hi):
        from scipy.interpolate import PchipInterpolator as I_
        z = np.linspace(-0.200, 0.180, 70) if hi else np.array([-0.200, -0.165, -0.110, -0.050, 0.010, 0.070, 0.120, 0.180])
        R = []
        for q in z:
            y, w, h = I_(oz, oy)(q), I_(oz, ow)(q), I_(oz, oh)(q)
            s = ring(w, h, 2.15, 48 if hi else 12)
            if hi:
                a = np.arange(48) / 48 * 2 * np.pi
                s = s * (1 + 0.016 * np.abs(np.cos(a * 6))[:, None])
            R.append(np.concatenate([s + [RC[0], RC[1] + y], np.full((len(s), 1), RC[2] + q)], 1))
        return loft('rbody', R, pb if hi else None, True, (True, True), 60)
    k.part('rbody', rbody, 'Rocket', mirror=1, dens=0.95, cage=0.0032)

    def rhead(hi):
        # neck and head of folded paper, looking down the flight path
        S_ = [(-0.186, 0.0160, 0.0165, 0.0175), (-0.206, 0.0230, 0.0150, 0.0165), (-0.222, 0.0290, 0.0158, 0.0160), (-0.238, 0.0290, 0.0130, 0.0128), (-0.250, 0.0262, 0.0078, 0.0082)]
        R = []
        for z, y, w, h in S_:
            c = np.array([0, RC[1] + y, RC[2] + z])
            R.append([c + np.array(p) for p in ((0, h, 0), (-w * 0.60, h * 0.74, 0), (-w, h * 0.08, 0), (-w * 0.55, -h * 0.80, 0), (0, -h, 0), (w * 0.55, -h * 0.80, 0), (w, h * 0.08, 0), (w * 0.60, h * 0.74, 0))])
        b = loft('rhead', R, hd if hi else None, True, (True, True), 14)
        if hi:
            rounded(b, 0.0009, 3, 12)
            r = [b]
            for s in (-1, 1):
                r += [torus('eye', (s * 0.0142, RC[1] + 0.0330, RC[2] - 0.2260), 0.0044, 0.0010, 32, 8, inl, 'x'), dome('pup', (s * 0.0135, RC[1] + 0.0330, RC[2] - 0.2260), 0.0032, 0.0018, W.plain('pupil', (0.01, 0.008, 0.008), 0.15), 'x', s, 24, 5, 0.002)]
            return r
        return b
    hd = W.lacquer('fc_head', base=(0.034, 0.026, 0.023), dark=(0.066, 0.021, 0.012), under=(0.14, 0.020, 0.010), seed=36, trim=0.0026, trim_amt=1.10, polish=0.34)      # folded black paper with gilt creases
    inl = W.lacquer('fc_goldink', base=W.MAKIE, dark=(0.30, 0.16, 0.05), trim_amt=0, polish=0.36)
    k.part('rhead', rhead, 'Rocket', mirror=1, dens=0.95, cage=0.0032)

    def rbeak(hi):
        R = []
        for z, y, w, h in ((-0.246, 0.0268, 0.0078, 0.0080), (-0.258, 0.0245, 0.0056, 0.0064), (-0.272, 0.0205, 0.0030, 0.0040), (-0.286, 0.0140, 0.0006, 0.0008)):
            c = np.array([0, RC[1] + y, RC[2] + z])
            R.append([c + np.array(p) for p in ((0, h, 0), (-w, h * 0.05, 0), (-w * 0.55, -h * 0.8, 0), (w * 0.55, -h * 0.8, 0), (w, h * 0.05, 0))])
        b = loft('rbeak', R, br if hi else None, True, (True, True), 30)
        return rounded(b, 0.0005, 2, 20) if hi else b
    k.part('rbeak', rbeak, 'Rocket', metal=1, dens=0.8, cage=0.0012)

    def rwing(hi):
        # shoulder line and trailing edge in x (outwards), z; ribs raise the paper
        nu, nv = (80, 48) if hi else (7, 4)
        R, B2 = [], []
        for i in range(nu + 1):
            u = i / nu
            x = 0.0240 + 0.1860 * u
            zl = -0.0560 + 0.0100 * math.sin(u * math.pi) * -1 + 0.0560 * u ** 1.6
            zt = 0.0560 + 0.0180 * math.sin(u * 2.4) - 0.0100 * u + (0.0060 * abs(math.sin(u * math.pi * 6)) if hi else 0.003)
            y0 = 0.0130 + 0.0380 * u - 0.0120 * u * u
            r, b = [], []
            for j in range(nv + 1):
                v = j / nv
                rib = abs(math.sin(u * math.pi * 6))
                y = y0 + 0.0065 * math.sin(v * math.pi) * (1 - 0.4 * u) - (0.0035 * (1 - (1 - rib) ** 2) if hi else 0.0022) * v + (0.0010 * (rib < 0.10) if hi else 0.0)
                p = RC + np.array([-x, y, zl + (zt - zl) * v])
                r.append(p)
                b.append(p - np.array([0, 0.0010, 0]))
            R.append(r)
            B2.append(b)
        return W.plate('rw', R, B2, pw if hi else None, lambda p: p[:, [0, 2]], (0, 1, 0), 60)
    k.part('rwing', rwing, 'Rocket', dens=1.0, cage=0.0042, copies=[mirrored])

    # bamboo spars along the leading edge
    def spar(hi):
        p = []
        for u in np.linspace(-0.05, 1.03, 40 if hi else 7):
            x = 0.0240 + 0.1860 * u
            p.append(RC + np.array([-x, 0.0130 + 0.0380 * u - 0.0120 * u * u + 0.0004, -0.0560 - 0.0100 * math.sin(max(u, 0) * math.pi) + 0.0560 * max(u, 0) ** 1.6]))
        return tube('spar', p, 0.0022, bam2 if hi else None, 14 if hi else 5)
    bam2 = W.bamboo('fc_split', mean=(0.36, 0.215, 0.090), axis='x', smoke=0.5, seed=5)
    k.part('spar', spar, 'Rocket', dens=0.7, cage=0.0016, copies=[mirrored])

    # tail: five overlapping paper feathers in one fan
    def rtail(hi):
        n = 5
        nu, nv = (100, 26) if hi else (10, 1)
        R, B2 = [], []
        for i in range(nu + 1):
            a = math.radians(-34 + 68 * i / nu)
            s = (i / nu * n) % 1.0
            L_ = 0.105 - 0.030 * abs(a) ** 1.4 + (0.010 * math.sin(s * math.pi) if hi else 0.006)
            r, b = [], []
            for j in range(nv + 1):
                v = j / nv
                q = 0.010 + v * L_
                y = 0.0095 + 0.0060 * v + (0.0030 * (s - 0.5) + 0.0016 * math.sin(s * math.pi) if hi else 0)
                p = RC + np.array([math.sin(a) * q, y, 0.1600 + math.cos(a) * q])
                r.append(p)
                b.append(p - np.array([0, 0.0012, 0]))
            R.append(r)
            B2.append(b)
        return W.plate('rt', R, B2, pt if hi else None, lambda p: p[:, [0, 2]], (0, 1, 0), 40)
    k.part('rtail', rtail, 'Rocket', dens=0.9, cage=0.0045)

    # four rocket tubes under the belly, one picture
    TP = [(0.0, -0.0010), (0.0080, -0.0010), (0.0112, 0.0), (0.0118, 0.0015), (0.0118, 0.1080), (0.0105, 0.1100), (0.0, 0.1110)]
    red2 = W.lacquer('fc_tube', base=(0.31, 0.030, 0.018), art=[lambda t: t.around(tub, 0, -(RC[2] + 0.105), (-0.0150, RC[1] - 0.0400))], seed=35, polish=0.40, trim_amt=0, under=(0.45, 0.33, 0.2), wear=0.52)

    def rtube(hi):
        c = (-0.0150, RC[1] - 0.0400, RC[2] + 0.105)
        r = [turned('tb', TP if hi else [(0.0, 0.0), (0.0116, 0.0004), (0.0118, 0.1085), (0.0, 0.1110)], red2 if hi else None, 44 if hi else 9, 'z', c, smooth=45)]
        if hi:
            r.append(turned('noz', [(0.0076, 0.0002), (0.0070, -0.0016), (0.0040, -0.0016), (0.0030, 0.0020), (0.0, 0.0022)], clay, 32, 'z', c, smooth=50))
            geo.fix_outside(r[-1])
            r += [turned('tw', [(0.0118, h - 0.0011), (0.0126, h - 0.0007), (0.0129, h), (0.0126, h + 0.0007), (0.0118, h + 0.0011)], F.silk('saffron'), 44, 'z', c, smooth=70) for h in (0.0300, 0.0322, 0.0344, 0.0780, 0.0802, 0.0824)]
        return r
    k.part('rtube', rtube, 'Rocket', dens=0.95, cage=0.0016, copies=[mirrored, copy_of(d=(-0.0225, 0.0130, -0.0060)), lambda q: mirrored(copy_of(d=(-0.0225, 0.0130, -0.0060))(q))])
    # fuse: links the tubes and trails behind
    q = RC + np.array([0, -0.0400, 0.1070])
    k.cord('rfuse', [q + [-0.0375, 0.0130, -0.0060], q + [-0.0260, 0.0010, 0.0060], q + [-0.0150, 0, 0.0010], q + [0, -0.0060, 0.0130], q + [0.0150, 0, 0.0010], q + [0.0260, 0.0010, 0.0060], q + [0.0375, 0.0130, -0.0060]], 'hemp', 'Rocket', 0.0016, 4, 2)
    k.cord('rfuse2', [q + [0, -0.0060, 0.0130], q + [-0.008, 0.004, 0.026], q + [-0.020, 0.020, 0.034], q + [-0.024, 0.030, 0.050]], 'hemp', 'Rocket', 0.0016, 4, 2)
    # belly straps
    k.part('rstrap', lambda hi: [loft('rs', [np.concatenate([ring(0.0385 * a, 0.0345 * a, 2.15, 60 if hi else 12) + [0, RC[1] - 0.0010], np.full((60 if hi else 12, 1), RC[2] + z)], 1) for z, a in (((0.0195, 1.0), (0.0190, 1.022), (0.0110, 1.022), (0.0105, 1.0)) if hi else ((0.0195, 1.022), (0.0105, 1.022)))],
           red if hi else None, True, (False, False), 40)], 'Rocket', mirror=1, dens=0.7, cage=0.0024)

    k.socket('Muzzle', (0, RC[1], -0.5400))
    k.socket('Sight', (-0.0558, 0.1435, zy[0]))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, -0.0160, -0.2630))
    k.socket('Mag', tuple(RC))
    T = 60 / 55.0
    k.clip('Fire', T, [
        ('Lever', 'r', [0, 0.05, 0.12, 0.35, 0.60, T], rot((0.5, 0, -0.8), [0, 30, 26, 24, 0, 0])),
        ('Rocket', 't', [0, 0.03, 0.05, 0.07, 0.12, 0.18, 0.44, 0.45, 0.66, 0.80, 0.88, 0.93, 0.97, 1.00, T], [(0, 0, 0), (0, 0.005, -0.010), (0, 0.015, -0.055), (0, 0.020, -0.12), (0, 0.036, -0.60), (0, 0.06, -1.8), (0, 0.06, -1.8), (-0.36, -0.20, 0.42), (-0.09, 0.13, 0.26), (0, 0.070, 0.090), (0, 0.030, 0.012), (0, 0.003, 0.0), (0, -0.0015, 0), (0, 0, 0), (0, 0, 0)]),
        ('Rocket', 'r', [0, 0.44, 0.45, 0.66, 0.80, 0.93, T], [W.quat('x', 0), W.quat('x', 0), W.quat((0.6, 0.2, 0.8), 38), W.quat((0.8, 0.3, 0.5), 20), W.quat('x', 11), W.quat('x', 0), W.quat('x', 0)]),
        ('Rocket', 's', [0, 0.17, 0.18, 0.44, 0.45, T], [(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 0), (1, 1, 1), (1, 1, 1)]),
        ('Latch', 'r', [0, 0.04, 0.92, 1.00, 1.03, T], rot('x', [0, -80, -80, 6, 0, 0])), ('Trigger', 'r', [0, 0.03, 0.25, 0.35, T], rot('x', [0, 14, 12, 0, 0])), ('Tassel', 'r', [0, 0.10, 0.28, 0.55, 0.85, T], rot('x', [0, 38, -20, 12, -5, 0]))])
    k.clip('Reload', 2.8, [
        ('Rocket', 's', [0, 0.30, 0.31, 2.8], [(0, 0, 0), (0, 0, 0), (1, 1, 1), (1, 1, 1)]),
        ('Rocket', 't', [0, 0.30, 0.31, 0.95, 1.30, 1.49, 1.62, 1.72, 1.80, 2.8], [(0, 0, 0), (0, 0, 0), (-0.42, -0.10, 0.46), (-0.10, 0.17, 0.30), (0, 0.090, 0.110), (0, 0.040, 0.016), (0, 0.004, 0.0), (0, -0.0015, 0), (0, 0, 0), (0, 0, 0)]),
        ('Rocket', 'r', [0, 0.31, 0.95, 1.30, 1.49, 1.62, 1.80, 2.8], [W.quat('x', 0), W.quat((0.6, 0.2, 0.8), 38), W.quat((0.8, 0.3, 0.5), 20), W.quat('x', 12), W.quat('x', 2), W.quat('x', 0), W.quat('x', 0), W.quat('x', 0)]),
        ('Latch', 'r', [0, 0.10, 0.25, 1.82, 1.95, 2.0, 2.8], rot('x', [0, 0, -80, -80, 6, 0, 0])), ('Lever', 'r', [0, 0.15, 0.40, 2.10, 2.40, 2.46, 2.8], rot((0.5, 0, -0.8), [0, 0, -34, -34, 3, 0, 0])),
        ('Tassel', 'r', [0, 0.5, 1.0, 1.6, 2.2, 2.8], rot((0.8, 0, 0.6), [0, 12, -10, 14, -7, 0]))])
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)]), ('Rocket', 'r', [0, 1.3, 2.7, 4.0], rot('z', [0, 0.5, -0.4, 0]))])
    k.alias = dict(name='FirecrowRocket', node='Rocket', sock={'Muzzle': (0, 0.0140, -0.2860), 'Flame': (0, -0.0360, 0.1080), 'Fuse': (-0.024, -0.010, 0.157)})
    k.fittings('rbeak')
    k.paint('bed grip handle')
    return k


def _rosette(hi, at, m, s=1.0):
    """Five-petal boss on a face that looks backwards (+z)"""
    at = np.asarray(at, float)
    if not hi:
        o = turned('ros', [(0.0092 * s, 0.0), (0.0074 * s, -0.0024 * s), (0.0, -0.0042 * s)], None, 10, 'z', (0, 0, 0), smooth=60)
        geo.fix_outside(o)
        geo.shade(o, 60)
        return move(o, at)
    a = np.arange(120) / 120 * 2 * np.pi
    R = []
    for t, h in ((1.0, 0.0), (0.985, 0.0010), (0.90, 0.0019), (0.70, 0.0017), (0.40, 0.0009), (0.34, 0.0009), (0.30, 0.0026), (0.20, 0.0036), (0.0, 0.0040)):
        w = 0.0092 * s * t * (1 - 0.13 * (1 - np.abs(np.cos(a * 2.5))) * (t > 0.36))
        R.append(np.stack([np.sin(a) * w, np.cos(a) * w, np.full(120, h * s) - (0.0005 * s * (np.abs(np.cos(a * 2.5)) < 0.12) * (0.4 < t < 0.95))], 1) + at)
    o = loft('ros', R, m, True, (False, False), 50)
    geo.fix_outside(o)
    geo.shade(o, 50)
    return o
