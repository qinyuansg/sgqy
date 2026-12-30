"""Bows of the arsenal: Swallowtail (repeating crossbow with a stroking magazine) and Sparrow (hand crossbow with folding fan limbs)."""
import math
import numpy as np
from ff import geo
import ff_motif as M
import ff_prop as W
from ff_prop import (BLACK, BRASS, BRONZE, GOLD, along, circle, copy_of, d_poly, dome, fillet, grid2, loft, lower, mirrored, move, obj, qaim, rbox, resample, ring, rmax, rope, rot, rounded, sdf, shape, skin,
                     smin, spline, tube, turn, turned)
import arms2_fit as F


def blade(name, C, front, rear, rise, th, m, hi=False, tip=1.0, under=0.45, crease=None):
    """Folded lacquer feather: C = centre line (x, y, z), chord to the front and to the rear of it (metres), rise = height of the fold, th = thickness"""
    C = np.asarray(C, float)
    n = len(C)
    if hi:
        q = resample(C, n=max(24, n * 5))
        t0 = np.linspace(0, 1, n)
        t = np.linspace(0, 1, len(q))
        front, rear, rise = (np.interp(t, t0, np.broadcast_to(v, (n,))) for v in (front, rear, rise))
        C = q
        n = len(C)
    front, rear, rise = (np.broadcast_to(v, (n,)) for v in (front, rear, rise))
    d = np.gradient(C, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    f = np.stack([d[:, 2], 0 * d[:, 0], -d[:, 0]], 1)                              # across, towards the front for a left limb
    f = np.where(f[:, 2:3] > 0, -f, f)
    f /= np.linalg.norm(f, axis=1, keepdims=True)
    up = np.array([0, 1.0, 0])
    R = []
    for i in range(n):
        a, b, c = C[i] + f[i] * front[i], C[i] + up * rise[i], C[i] - f[i] * rear[i]
        R.append([a + up * th * 0.35, b, c + up * th * 0.35, c - up * th * 0.35, C[i] - up * (th * 0.5 + rise[i] * under), a - up * th * 0.35])
    return loft(name, R, m, True, (True, True), 25, cut=[(2, 6, 0.55)])


def swallowtail():
    k = W.Kit('Swallowtail', 512, pic='armb_swallowtail')
    TOP = 0.080                                                                    # top of the tiller
    ST = 0.024                                                                     # stroke of the magazine
    # outline of tiller and grip in the vertical plane
    pr = [(-0.402, 0.0795, 0), (-0.402, 0.052, 0)] + spline([(-0.402, 0.052), (-0.34, 0.0470), (-0.25, 0.0462), (-0.17, 0.0372), (-0.120, 0.0352), (-0.060, 0.0365), (-0.030, 0.0335), (-0.0165, 0.018), (-0.0125, -0.008),
                                                       (-0.0045, -0.040), (0.0085, -0.080)], 8, False) + spline([(0.0085, -0.080), (0.0600, -0.0680), (0.0495, -0.030), (0.0385, 0.000), (0.0335, 0.022), (0.0400, 0.0385), (0.062, 0.0470),
                                                       (0.095, 0.0535), (0.118, 0.0580)], 8, False) + [(0.118, 0.0795, 0)]
    pr = [p[:2] for p in pr]
    # ---------------------------------------------------------------- drawings
    box = M_ = W.draw('sw_box', 186, 62, lambda q: (
        [M.willow(q, x, 63, L, i, leaf=4.2, lean=0.10 if i % 2 else -0.08) for i, (x, L) in enumerate(((9, 34), (17, 22), (28, 40), (41, 18), (112, 20), (124, 38), (137, 26), (149, 44), (160, 24), (171, 36), (180, 18)))],
        M.swallow(q, (70, 36), 50, 0.30, 1), M.swallow(q, (112, 18), 30, -0.05, 1), M.swallow(q, (146, 12), 17, 0.25, 1),
        [q.stroke([(x, 2.0 + (i % 3)), (x + 9, 2.8 + (i % 3)), (x + 21, 1.9 + (i % 3))], 0.3, 0.1) for i, x in enumerate((8, 34, 58, 93, 128, 156))]), 9, lambda a: M.speckle(a, 3))
    # lid and end faces are mirrored in the picture, so their ornaments are symmetrical
    lid = W.draw('sw_lid', 40, 186, lambda q: (
        M.swallow_top(q, (20, 100), 15.5), [M.cloud(q, (12.4, y), 11.5, f, 1.05) for y, f in ((26, 1), (50, 1), (144, 1), (166, 1))],
        [q.stroke([(d, d), (d, 186 - d), (40 - d, 186 - d), (40 - d, d), (d, d)], w, raw=True) for d, w in ((2.9, 0.85), (4.5, 0.4))]), 8, lambda a: M.speckle(a, 5))
    endf = W.draw('sw_end', 40, 64, lambda q: (
        M.blossom(q, (20, 36), 9.0, math.pi / 2), [q.stroke([(20 + math.sin(a) * 13.2, 36 + math.cos(a) * 13.2) for a in np.linspace(0, 2 * np.pi, 60)], 1.0, raw=True)],
        M.cloud(q, (12.6, 13.0), 11.5, 1, 1.05), M.cloud(q, (27.4, 13.0), 11.5, -1, 1.05), M.scroll(q, (11.5, 55), 3.4, 1.2, 1.3, -1, 0.9), M.scroll(q, (28.5, 55), 3.4, 1.94, 1.3, 1, 0.9),
        [q.stroke([(d, d), (d, 64 - d), (40 - d, 64 - d), (40 - d, d), (d, d)], w, raw=True) for d, w in ((3.0, 0.9), (4.7, 0.4))]), 9, lambda a: M.speckle(a, 8))
    veins = W.draw_array('sw_veins', M.cracks(190, 64, 7, 21, 12, 0.62), 190, 64)
    y0 = 0.0660                                                                    # centre lines of the two folded feathers of a limb
    CA = [(-0.016, y0, -0.3700), (-0.060, y0 + 0.0020, -0.3745), (-0.105, y0 + 0.0052, -0.3665), (-0.150, y0 + 0.0095, -0.3455), (-0.190, y0 + 0.0145, -0.3170), (-0.2260, y0 + 0.0200, -0.2830)]
    CB = [(-0.016, y0 - 0.0030, -0.3600), (-0.055, y0 - 0.0022, -0.3555), (-0.090, y0 + 0.0006, -0.3350), (-0.118, y0 + 0.0040, -0.3060), (-0.1395, y0 + 0.0072, -0.2725)]
    mm = lambda C: [((x + 0.262) * 1e3, (-z - 0.260) * 1e3) for x, y, z in C]
    fea = W.draw('sw_feather', 260, 140, lambda q: (
        M.quill(q, mm(CB), [11.5, 13.0, 11.8, 7.0, 0], [10, 13.0, 12.2, 8.0, 0], 23, 1, 0.62, 0.95, 1.6),
        M.quill(q, mm(CA), [11.5, 13.0, 13.2, 10.8, 7.2, 3.6], [18, 20.0, 16.2, 11.2, 7.0, 3.4], 36, 1, 0.66, 0.95, 1.9)), 7, lambda a: M.speckle(a, 7))
    plum = W.draw('sw_grip', 60, 70, lambda q: M.branch(q, [(20, 0), (27, 20), (23, 40), (31, 66)], 1.5, 0.35, 8, 6, 7, 3.3), 10, lambda a: M.speckle(a, 9))
    til = W.draw('sw_tiller', 524, 166, lambda q: (M.branch(q, [(62, 136), (98, 150), (138, 143), (196, 155)], 2.7, 0.9, 5, 5, 6, 5.0), M.cloud(q, (463, 149), 25, 1, 1.2), M.blossom(q, (440, 143), 2.4, 0.4), M.blossom(q, (487, 142), 2.0, 1.0)), 5,
                 lambda a: W.border(M.speckle(a, 6), pr, -0.404, -0.083, 166, 5, ((4.0, 0.8), (5.7, 0.36))))
    frt = W.draw('sw_fret', 200, 8, lambda q: M.fret(q, 0, 200, 0.8, 7.2, 22, 0.8), 10, lambda a: M.relief(a, 0.35, 10))
    clo = W.draw('sw_cloud', 190, 40, lambda q: (M.cloud(q, (40, 20), 32, 1, 1.5), M.cloud(q, (106, 19), 27, -1, 1.3), M.cloud(q, (160, 21), 25, 1, 1.2)), 10, lambda a: M.relief(a, 0.8, 10))
    # ---------------------------------------------------------------- materials
    red = W.lacquer('sw_red', art=[lambda t: t.side(box, -0.211, 0.088) * t.nx.abs().smooth(0.6, 0.8), lambda t: t.decal(endf, t.x, t.y, (-0.020, 0.0843)) * t.nz.abs().smooth(0.6, 0.8)], veins=lambda t: t.side(veins, -0.212, 0.087) * t.nx.abs().smooth(0.6, 0.8), seed=1)
    redl = W.lacquer('sw_redlid', art=[lambda t: t.top(lid, -0.020, -0.025) * t.ny.smooth(0.6, 0.8)], seed=2)
    redp = W.lacquer('sw_redplain', veins=lambda t: t.top(veins, -0.10, 0.17), seed=3)
    blk = W.lacquer('sw_black', base=(0.0205, 0.0210, 0.0310), dark=(0.055, 0.018, 0.014), under=(0.13, 0.018, 0.010), art=[lambda t: t.top(fea, -0.262, -0.260)], seed=4, trim=0.0022, trim_amt=1.12, polish=0.17)
    ebo = W.wood('sw_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, art=[lambda t: t.side(plum, -0.017, -0.052) * t.y.smooth(0.040, 0.030), lambda t: t.side(til, -0.404, -0.083)], trim=0.80, seed=1)
    bone = W.paper('sw_bone', (0.60, 0.50, 0.35), fleck=0, rough=0.42, stain=0.6, seed=2)
    iv = W.paper('sw_ivory', (0.64, 0.565, 0.435), fleck=0.15, rough=0.66, trim=0.95, seed=3)
    br, br2, gi = F.brass(1), F.brass(4, dents=0.0), F.gilt(2)
    bz = W.gold('sw_bronze', (0.52, 0.31, 0.135), tarnish=0.40, relief=lambda t: t.side(clo, -0.170, 0.034).max(t.around(frt, 0, 0.402, (0, 0.062))), depth=0.0006, seed=6)
    st = W.gold('sw_steel', (0.30, 0.295, 0.29), (0.035, 0.028, 0.024), tarnish=0.65, seed=8)
    F.cord_strip(k, 'cord', 'red', 0.0021)
    k.trim('trim', br2, 0.005, 0.030, dens=1.0)
    k.node('Mag', (0, 0.095, -0.118))
    k.node('Lid', (0, 0.1505, -0.026), 'Mag')
    k.node('Load', (0, 0.118, -0.118), 'Mag')
    k.node('Lever', (0, 0.044, -0.070))
    k.node('Wheel', (-0.0285, 0.0575, -0.158))
    k.node('Pinion', (-0.0285, 0.0605, -0.1125))
    k.node('Trigger', (0, 0.036, -0.030))
    k.node('LimbL', (-0.018, 0.064, -0.368))
    k.node('LimbR', (0.018, 0.064, -0.368))
    W.MIRROR.update({'LimbL': 'LimbR', 'StringL': 'StringR'})
    k.node('Bolt', (0, TOP + 0.0022, -0.30))
    k.node('Tassel', (0, 0.0505, -0.4105))

    # ---------------------------------------------------------------- tiller and grip: one carved piece of ebony
    g = grid2(d_poly(pr), (-0.43, -0.10), (0.15, 0.11), 0.0008)

    def body(x, y, z):
        u = np.clip((0.046 - y) / 0.040, 0, 1)
        u = u * u * (3 - 2 * u)                                                    # 0 = tiller, 1 = grip
        w = 0.0178 - 0.0022 * np.clip((-z - 0.12) / 0.26, 0, 1) - u * (0.0008 + 0.0026 * np.exp(-((y - 0.020) / 0.018) ** 2)) + u * 0.0012 * np.exp(-((y + 0.022) / 0.022) ** 2)
        r = 0.0034 + u * 0.0106
        d = rmax(g(z, y), np.abs(x) - w, r)
        return np.maximum(d, -np.maximum(np.abs(x) - 0.0046, TOP - 0.0050 - y))    # bolt groove

    full = sdf('body', body, (-0.0195, -0.083, -0.404), (0.0195, 0.082, 0.120), 0.0010, ebo)
    rail = [loft('rail', along(rbox(0.0018, 0.0010, 0.0006, 3), [(q * 0.0128, TOP - 0.0002, z) for z in (0.112, 0.0, -0.10, -0.2, -0.3, -0.398)]), br) for q in (-1, 1)] + \
        [loft('bone', along(rbox(0.0040, 0.0006, 0.0003, 2), [(q * 0.0077, TOP + 0.0002, z) for z in (0.02, -0.1, -0.2, -0.3, -0.395)]), bone) for q in (-1, 1)]
    under = np.array(spline([(-0.402, 0.052), (-0.34, 0.0470), (-0.25, 0.0462), (-0.17, 0.0372), (-0.120, 0.0352), (-0.060, 0.0365), (-0.030, 0.0345), (0.0, 0.0345), (0.040, 0.0385), (0.062, 0.0470), (0.095, 0.0535), (0.118, 0.0580)], 8, False))

    def tiller():
        R = []
        for z in (0.095, 0.062, 0.040, 0.012, -0.030, -0.060, -0.115, -0.170, -0.210, -0.250, -0.300, -0.345):
            yb = np.interp(z, under[:, 0], under[:, 1])
            w = 0.0178 - 0.0022 * np.clip((-z - 0.12) / 0.26, 0, 1)
            q = 0.0028
            R.append([(0, TOP - 0.0050, z), (-0.0046, TOP - 0.0050, z), (-0.0046, TOP, z), (-w + q, TOP, z), (-w, TOP - q, z), (-w, yb + q, z), (-w + q, yb, z), (0, yb, z)])
        return loft('tiller', R, None, False, (False, False), 35, cut=[(5, 7, 0.7)])
    k.part('tiller', lambda hi: [full] + rail if hi else tiller(), mirror=1, dens=1.12, cage=0.0040, zones=lambda c: 0 if c[2] > -0.030 else 1 if c[2] > -0.210 else 2, zdens=[1.15, 0.62, 1.0])
    ga, gb = np.array([0, 0.0310, 0.0130]), np.array([0, -0.0665, 0.0303])
    gd = (gb - ga) / np.linalg.norm(gb - ga)
    gf = np.array([0, gd[2], -gd[1]]) * -1                                         # forwards, across the grip
    gf = gf if gf[2] < 0 else -gf

    def grip():
        t = np.array([0, 0.09, 0.20, 0.34, 0.50, 0.68, 0.84, 1.0])
        R = skin(body, ga + (gb - ga) * t[:, None], gf, (-1.0, 0, 0), 8, 0.046, 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        return loft('grip', np.concatenate([R[:1] + [0, 0.008, 0], R]), None, False, (False, False), 60)
    k.part('grip', lambda hi: [full] if hi else grip(), mirror=1, dens=1.20, cage=0.0045)
    F.add_wrap(k, 'wrap', body, (0, -0.0225, 0.0185), (0, -0.0505, 0.0262), (0, -0.30, 1.0), 6.0, 0.0021, 'cord', seed=3)
    # brass cap of the grip
    ax0, ax1 = np.array([0, -0.0640, 0.0296]), np.array([0, -0.0835, 0.0350])
    ad = (ax1 - ax0) / np.linalg.norm(ax1 - ax0)

    def cap(hi):
        T_ = [(0.0, 0.975), (0.0008, 1.03), (0.0050, 1.035), (0.0058, 1.0), (0.0075, 1.0), (0.0085, 1.045), (0.0150, 1.07), (0.0180, 1.00), (0.0202, 0.86)] if hi else [(0.0, 1.03), (0.0060, 1.03), (0.0148, 1.07), (0.0202, 0.88)]
        R = []
        for t, q in T_:
            c = ax0 + ad * t
            s = ring(0.0163 * q, 0.0270 * q, 2.6, 56 if hi else 14)
            f = np.cross([1.0, 0, 0], ad)
            R.append(c + s[:, :1] * np.array([1.0, 0, 0]) + s[:, 1:] * f)
        return loft('cap', R, br if hi else None, True, (True, True), 40)
    k.part('cap', cap, metal=1, mirror=1, dens=0.95, cage=0.0018)

    # ---------------------------------------------------------------- rear end: bronze strap and a small forked tail in vermilion
    def strapb(hi):
        s = rbox(0.0212, 0.0165, 0.0040, 4) if hi else rbox(0.0212, 0.0165, 0.0034, 1)
        z = [0.0900, 0.0905, 0.0935, 0.0945, 0.1035, 0.1045, 0.1075, 0.1080]
        q = [0.94, 1.0, 1.0, 0.955, 0.955, 1.0, 1.0, 0.94]
        if not hi:
            z, q = [0.0900, 0.0912, 0.1068, 0.1080], [0.94, 1.0, 1.0, 0.94]
        R = [np.concatenate([s * [a, a], np.full((len(s), 1), 0)], 1) * [1, 1, 0] + [0, 0.0660, b] for a, b in zip(q, z)]
        r = [loft('strap', R, br if hi else None, True, (True, True), 35)]
        return r
    k.part('strap', strapb, metal=1, mirror=1, dens=1.35, cage=0.0016)
    F.rivets(k, 'strapbolt', [((-0.0206, 0.066, 0.0990), 'x', -1), ((0.0206, 0.066, 0.0990), 'x', 1)], 0.0044, 0.0030, dens=1.3, seg=9)

    def tail2(hi):
        C = [(-0.0100, 0.0660, 0.104), (-0.0122, 0.0676, 0.120), (-0.0164, 0.0708, 0.138), (-0.0232, 0.0757, 0.156), (-0.0335, 0.0830, 0.176)]
        w1, w2, ri = [0.0110, 0.0142, 0.0136, 0.0082, 0.0004], [0.0100, 0.0121, 0.0118, 0.0076, 0.0004], [0.0060, 0.0062, 0.0052, 0.0034, 0.0008]
        b = blade_z('tail', C, w1, w2, ri, 0.0060, redp if hi else None, hi)
        return rounded(b, 0.0005, 2, 20) if hi else b
    k.part('tail', tail2, mask=1, dens=1.35, copies=[mirrored], cage=0.0022)

    # ---------------------------------------------------------------- magazine box: vermilion lacquer, brass corners, slot with bolt ends
    z0, z1, yb, yt = -0.0255, -0.2105, 0.0845, 0.1480

    def boxf(hi):
        h, c = (yt - yb) / 2, (yt + yb) / 2
        s = rbox(0.0195, h, 0.0022, 1)
        zz = [z0, z0 - 0.0022, -0.07, -0.12, -0.17, z1 + 0.0022, z1] if hi else [z0, z0 - 0.0022, z1 + 0.0022, z1]
        R = [np.concatenate([s * ((0.90, 0.965) if i in (0, len(zz) - 1) else (1, 1)) + [0, c], np.full((len(s), 1), z)], 1) for i, z in enumerate(zz)]
        b = loft('box', R, red if hi else None, True, (True, True), 30)
        if not hi:
            return b
        r = [rounded(b, 0.0007, 3)]
        # slot: dark opening with the ends of stacked bolts, brass frame
        fr = [[(-0.186, 0.0965), (-0.186, 0.1040), (-0.0975, 0.1040), (-0.0975, 0.0965)]]
        return r
    k.part('box', boxf, 'Mag', mask=1, mirror=1, dens=1.18, cage=0.0025)

    # brass corner fittings: one L on the flank serves all eight corners
    cl = [(z1 - 0.0008 + p, yb - 0.0006 + q) for p, q in ((0, 0), (0.0165, 0), (0.0150, 0.0030), (0.0085, 0.0038), (0.0050, 0.0062), (0.0038, 0.0095), (0.0030, 0.0165), (0, 0.0180))]

    def flipz(q, z=(z0 + z1) / 2):
        r = dict(q, first=False)
        f = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
        r['pos'], r['nrm'] = (q['pos'] * [1, 1, -1.0] + [0, 0, 2 * z])[f], (q['nrm'] * [1, 1, -1.0])[f]
        r['uv'] = q['uv'][f] if q.get('uv') is not None else None
        if q.get('tan') is not None:
            r['tan'] = (q['tan'] * [1, 1, -1.0, -1])[f]
        return r
    k.sheet('corners', [[cl[i] for i in (0, 1, 2, 4, 6, 7)]], [cl], 0.0014, br2, 'trim', 'x', (-0.0198, 0, 0), node='Mag', dens=1.25, bev=0.0003, copies=[mirrored, flipz, lambda q: mirrored(flipz(q))],
            extra=lambda: [dome('n', (-0.0203, yb + 0.0032 + b, z1 + 0.0032 + a_), 0.0011, 0.0008, br2, 'x', -1, 16, 4) for a_, b in ((0.0078, -0.0004), (-0.0002, 0.0078))])
    so = [(-0.1765, 0.0935), (-0.1765, 0.1010), (-0.0600, 0.1010), (-0.0600, 0.0935)]
    si = fillet_loop([(-0.1740, 0.0955), (-0.1740, 0.0990), (-0.0625, 0.0990), (-0.0625, 0.0955)], 0.0012, 4)
    k.sheet('slot', [fillet_loop(so, 0.0030, 1)], [fillet_loop(so, 0.0030, 4), si], 0.0014, br2, 'trim', 'x', (-0.0198, 0, 0), node='Mag', metal=0.8, bev=0.0004, copies=[mirrored], extra=lambda: [
        geo.box('dark', (-0.0194, 0.095, -0.1745), (-0.0190, 0.0995, -0.062), W.plain('dark', (0.012, 0.008, 0.006), 0.9), 0)] + [
        tube('bs', [(-0.0192, 0.0973 + 0.0006 * (-1) ** i, -0.066 - i * 0.0355), (-0.0192, 0.0973, -0.066 - i * 0.0355 - 0.0335)], 0.0021, iv, 10) for i in range(3)])

    # lid with a gilt border, knob and ring sight
    def lidf(hi):
        y = [0.1480, 0.1486, 0.1518, 0.1530]
        ins = [0.0004, -0.0016, -0.0016, 0.0010]
        s = [rbox(0.0195 - i, (z0 - z1) / 2 - i, 0.0024, 1) for i in ins]
        c = (z0 + z1) / 2
        R = [np.stack([q[:, 0], np.full(len(q), h), c - q[:, 1]], 1) for q, h in zip(s, y)]
        b = loft('lid', R, redl if hi else None, True, (True, True), 30)
        if hi:
            r = [rounded(b, 0.0006, 3)]
            r.append(tube('hp', [(-0.0165, 0.1500, z0 + 0.0010), (0.0165, 0.1500, z0 + 0.0010)], 0.0021, br2, 20))
            return r
        return b
    k.part('lid', lidf, 'Lid', mask=1, mirror=1, dens=1.35, cage=0.0022)

    def sight(hi):
        n, m_ = (40, 14) if hi else (12, 4)
        r = [torus('rs', (0, 0.1690, -0.0360), 0.0068, 0.0013, n, m_, br2 if hi else None)]
        r.append(turned('rp', [(0.0046, 0.1522), (0.0046, 0.1536), (0.0021, 0.1552), (0.0017, 0.1600), (0.0024, 0.1622), (0.0012, 0.1630)], br2 if hi else None, 24 if hi else 6, 'y', (0, 0, -0.0360)))
        r.append(turned('fp', [(0.0042, 0.1522), (0.0042, 0.1534), (0.0015, 0.1552), (0.0012, 0.1650), (0.0023, 0.1668), (0.0024, 0.1686), (0.0016, 0.1702), (0.0, 0.1707)], br2 if hi else None, 24 if hi else 6, 'y', (0, 0, -0.1985)))
        return r
    k.part('sights', sight, 'Lid', metal=1, dens=1.0, cage=0.0009)

    # ---------------------------------------------------------------- gear train on the left, spring barrel with a boss on the right
    wc, pc = (-0.0285, 0.0575, -0.158), (-0.0285, 0.0605, -0.1125)

    def on(c, loops):
        return [[(z + c[2], y + c[1]) for z, y in q] for q in loops]

    def ringboss(prof, c, seg, m_=br, r=0.0004):
        return move(turn(turned('boss', prof, m_, seg, 'x', r=r), 'y', 180), c)
    k.sheet('wheel', on(wc, [W.gear_outline(0.0315, 30, 0.0040)] + W.spoke_holes(0.0098, 0.0222, 4, 0.0062, 4, a0=0.4)), on(wc, [W.gear_outline(0.0315, 30, 0.0040)] + W.spoke_holes(0.0098, 0.0222, 4, 0.0062, a0=0.4)),
            0.0058, br, 'trim', 'x', (wc[0], 0, 0), node='Wheel', bev=0.0006, back=on(wc, [W.circle(0.0277, 14)])[0], extra=lambda: [ringboss([(0.0225, 0.0), (0.0225, 0.0036), (0.0236, 0.0042), (0.0264, 0.0042), (0.0275, 0.0036), (0.0275, 0.0)][::-1], wc, 72)])
    k.part('wheel_hub', lambda hi: ringboss([(0.0096, 0.0024), (0.0096, 0.0032), (0.0082, 0.0042), (0.0072, 0.0042), (0.0072, 0.0054), (0.0050, 0.0062), (0.0046, 0.0062), (0.0040, 0.0088), (0.0, 0.0094)], wc, 48) if hi else
           ringboss([(0.0096, 0.0026), (0.0076, 0.0046), (0.0046, 0.0062), (0.0, 0.0094)], wc, 10, None, None), 'Wheel', metal=1, dens=0.95, cage=0.0010)
    k.sheet('pinion', on(pc, [W.gear_outline(0.0170, 16, 0.0036)]), on(pc, [W.gear_outline(0.0170, 16, 0.0036)] + W.spoke_holes(0.0058, 0.0110, 4, 0.0040, a0=0.2)), 0.0052, br, 'trim', 'x', (pc[0], 0, 0), node='Pinion', bev=0.0005, back=on(pc, [W.circle(0.0136, 10)])[0],
            extra=lambda: [geo.box('dk', (pc[0] + 0.001, pc[1] - 0.0115, pc[2] - 0.0115), (pc[0] + 0.002, pc[1] + 0.0115, pc[2] + 0.0115), W.plain('dark2', (0.02, 0.012, 0.008), 0.9), 0)])
    k.part('pinion_hub', lambda hi: ringboss([(0.0062, 0.0022), (0.0062, 0.0032), (0.0048, 0.0042), (0.0030, 0.0046), (0.0026, 0.0068), (0.0, 0.0072)], pc, 36) if hi else
           ringboss([(0.0060, 0.0026), (0.0028, 0.0046), (0.0, 0.0072)], pc, 8, None, None), 'Pinion', metal=1, dens=0.95, cage=0.0010)

    # engraved bronze plate behind the wheels, riveted to the tiller (both flanks)
    PL = spline([(-0.198, 0.0600, 0), (-0.186, 0.0700), (-0.172, 0.0725), (-0.110, 0.0735), (-0.070, 0.0725), (-0.020, 0.0735), (0.012, 0.0705), (0.030, 0.0610, 0), (0.012, 0.0530), (-0.020, 0.0480), (-0.060, 0.0440), (-0.105, 0.0420),
                 (-0.150, 0.0430), (-0.180, 0.0500)], 7)

    k.sheet('plate', [PL[::4]], [PL], 0.0020, bz, 'trim', 'x', (-0.0182, 0, 0), dens=1.02, cage=0.0014, copies=[mirrored],
            extra=lambda: [dome('r', (-0.0190, y, z), 0.0019, 0.0012, gi, 'x', -1, 20, 5) for z, y in ((-0.186, 0.0600), (-0.060, 0.0680), (-0.060, 0.0490), (0.017, 0.0610))])

    # spring barrel on the right flank
    def barrel(hi):
        p = [(0.0, 0.0165), (0.0065, 0.0165), (0.0080, 0.0150), (0.0165, 0.0135), (0.0195, 0.0120), (0.0205, 0.0100), (0.0195, 0.0085), (0.0205, 0.0070), (0.0205, 0.0010)]
        if not hi:
            p = [(0.0, 0.0165), (0.0078, 0.0155), (0.0200, 0.0118), (0.0205, 0.0010)]
        b = turned('bar', p[::-1], br if hi else None, 56 if hi else 14, 'x', (0.0185, 0.0575, -0.150), r=0.0005 if hi else None)
        return b
    k.part('barrel', barrel, metal=1, dens=0.55, cage=0.0014)

    # ---------------------------------------------------------------- lever yoke: two leaf-shaped arms, pins on the box, cross handle
    A0, Am, Ah = (-0.070, 0.044), (-0.0705, 0.1165), (0.0040, 0.1395)
    arm = spline([(-0.0770, 0.0420), (-0.0785, 0.0480), (-0.0755, 0.0650), (-0.0770, 0.0900), (-0.0785, 0.1160), (-0.0735, 0.1245), (-0.0520, 0.1290), (-0.0240, 0.1335), (0.0020, 0.1440), (0.0085, 0.1410), (0.0070, 0.1350), (-0.0180, 0.1255),
                  (-0.0420, 0.1195), (-0.0600, 0.1130), (-0.0640, 0.0980), (-0.0655, 0.0700), (-0.0625, 0.0470), (-0.0640, 0.0400), (-0.0700, 0.0375)], 6)

    k.sheet('arm', [arm[::4]], [arm], 0.0040, br2, 'trim', 'x', (-0.0245, 0, 0), node='Lever', bev=0.0010, seg=3, copies=[mirrored], back=1)
    k.part('arm_pin', lambda hi: turned_side('pv', [(0.0072, 0.0), (0.0072, 0.0030), (0.0058, 0.0040), (0.0034, 0.0046), (0.0030, 0.0066), (0.0, 0.0070)], br2, 40, (-0.0262, A0[1], A0[0])) if hi else
           turned_side('pv', [(0.0070, 0.0), (0.0052, 0.0042), (0.0, 0.0070)], None, 7, (-0.0262, A0[1], A0[0])), 'Lever', metal=1, cage=0.0010,
           copies=[copy_of(d=(0, Am[1] - A0[1], Am[0] - A0[0])), mirrored, lambda q: mirrored(copy_of(d=(0, Am[1] - A0[1], Am[0] - A0[0]))(q))])

    def handle(hi):
        p = [(0.0036, -0.0270), (0.0062, -0.0262), (0.0066, -0.0238), (0.0050, -0.0225), (0.0060, -0.0205), (0.0076, -0.0120), (0.0080, 0.0), (0.0076, 0.0120), (0.0060, 0.0205), (0.0050, 0.0225), (0.0066, 0.0238), (0.0062, 0.0262), (0.0036, 0.0270)]
        if hi:
            return turned('han', [(0, -0.027)] + p + [(0, 0.027)], ebo_x, 40, 'x', (0, 0.1398, 0.0030), r=0.0005)
        return turned('han', [(0.0052, -0.0255), (0.0060, -0.0205), (0.0080, 0.0), (0.0060, 0.0205), (0.0052, 0.0255)], None, 8, 'x', (0, 0.1398, 0.0030))
    ebo_x = W.wood('sw_ebx', grain='x', trim=0.7, seed=5)
    k.part('handle', handle, 'Lever', dens=1.2, cage=0.0016)

    # ---------------------------------------------------------------- front: bronze yoke with the limb sockets, cord lashing, swallow head below the groove
    def yoke(hi):
        s = rbox(0.0225, 0.0178, 0.0050, 4) if hi else rbox(0.0225, 0.0178, 0.0042, 2)
        z = [-0.3440, -0.3444, -0.3480, -0.3492, -0.3860, -0.3872, -0.3905, -0.3910] if hi else [-0.3440, -0.3910]
        q = [0.95, 1.0, 1.0, 0.955, 0.955, 1.0, 1.0, 0.95] if hi else [1.0, 1.0]
        R = [np.concatenate([s * a + [0, 0.0632], np.full((len(s), 1), b)], 1) for a, b in zip(q, z)]
        r = [loft('yoke', R, bz2 if hi else None, True, (True, True), 35)]
        return r
    clo2 = W.draw('sw_cloud2', 142, 42, lambda q: (M.cloud(q, (22, 21), 30, 1, 1.4), M.cloud(q, (71, 21), 30, -1, 1.4), M.cloud(q, (120, 21), 30, 1, 1.4)), 10, lambda a: M.relief(a, 0.8, 10))
    bz2 = W.gold('sw_bronze2', BRONZE, tarnish=0.55, relief=lambda t: t.around(clo2, 0.5, 0.3475, (0, 0.0632)), depth=0.0006, seed=7)
    k.part('yoke', yoke, metal=1, mirror=1, dens=0.95, cage=0.0018)

    # limbs: two folded feathers each, the long one carries the nock
    def feaA(hi):
        b = blade('limbA', CA, [0.0215, 0.0235, 0.0195, 0.0145, 0.0098, 0.0060], [0.0150, 0.0165, 0.0165, 0.0140, 0.0100, 0.0060], [0.0070, 0.0068, 0.0058, 0.0046, 0.0034, 0.0024], 0.0042, blk if hi else None, hi)
        return rounded(b, 0.0005, 2, 18) if hi else b

    def feaB(hi):
        b = blade('limbB', CB, [0.0130, 0.0165, 0.0155, 0.0110, 0.0008], [0.0150, 0.0165, 0.0150, 0.0100, 0.0008], [0.0050, 0.0056, 0.0050, 0.0036, 0.0010], 0.0036, blk if hi else None, hi)
        return rounded(b, 0.0005, 2, 18) if hi else b
    k.part('limbA', feaA, 'LimbL', mask=1, dens=1.0, cage=0.0022, copies=[mirrored])
    k.part('limbB', feaB, 'LimbL', mask=1, dens=0.95, cage=0.0022, copies=[mirrored])

    # vermilion shoulder: folded paper-like plate over the roots
    def shoulder(hi):
        C = [(-0.0205, y0 + 0.0085, -0.3675), (-0.0420, y0 + 0.0100, -0.3680), (-0.0640, y0 + 0.0098, -0.3655), (-0.0880, y0 + 0.0082, -0.3590)]
        b = blade('sho', C, [0.0200, 0.0205, 0.0165, 0.0008], [0.0195, 0.0205, 0.0170, 0.0008], [0.0042, 0.0044, 0.0036, 0.0008], 0.0030, redp if hi else None, hi)
        return rounded(b, 0.0004, 2, 18) if hi else b
    k.part('shoulder', shoulder, 'LimbL', mask=1, dens=1.05, cage=0.0020, copies=[mirrored])

    nk = np.array([-0.2300, y0 + 0.0206, -0.2790])
    dn = np.array([-0.0360, 0.0055, 0.0340])
    dn /= np.linalg.norm(dn)

    def nock(hi):
        L = [(-0.0085, 0.80), (-0.0080, 0.95), (-0.0040, 1.0), (0.0050, 1.0), (0.0085, 0.80), (0.0100, 0.45)]
        s = rbox(0.0074, 0.0052, 0.0020, 3) if hi else rbox(0.0074, 0.0052, 0.0020, 1)
        L = L if hi else [L[1], L[3], L[5]]
        return loft('nock', along([s * q for _, q in L], [nk + dn * t for t, _ in L]), br2 if hi else None, True, (True, True), 35)
    k.part('nock', nock, 'LimbL', metal=1, dens=0.95, cage=0.0012, copies=[mirrored])

    # string: two halves, each a node that can turn and stretch along its length
    apex = np.array([0, TOP + 0.0055, -0.2075])
    tip = nk + np.array([0.0030, 0.0030, 0.0040])
    d = apex - tip
    q = qaim((0, 0, -1), d)
    k.node('StringL', tuple(tip), 'LimbL', q)
    k.node('StringR', tuple(tip * [-1, 1, 1]), 'LimbR', qaim((0, 0, -1), d * [-1, 1, 1]))
    pts = [tip, tip * 0.5 + apex * 0.5, apex]
    k.cord('strL', pts, 'cord', 'StringL', 0.0021, 5, 2)
    k.cord('strR', [p * [-1, 1, 1] for p in pts], 'cord', 'StringR', 0.0021, 5, 2)
    # knots at the nocks and lashing over the yoke
    kn = [nk + dn * 0.001 + np.array([math.cos(a) * 0.0070, 0.0004 + math.sin(a) * 0.0068, math.cos(a) * 0.0062]) for a in np.linspace(-0.4, 2 * math.pi + 0.5, 9)]
    k.cord('knL', kn, 'cord', 'LimbL', 0.0019, 4, 2)
    k.cord('knR', [p * [-1, 1, 1] for p in kn][::-1], 'cord', 'LimbR', 0.0019, 4, 2)
    sec = lambda x, y, z: np.maximum(np.abs(x) - 0.0232, np.abs(y - 0.0632) - 0.0184)
    for i, (za, zb) in enumerate(((-0.3520, -0.3650), (-0.3700, -0.3830))):
        F.add_wrap(k, 'lash%d' % i, lambda x, y, z: rmax(np.abs(x) - 0.0232, np.abs(y - 0.0632) - 0.0184, 0.005), (0, 0.0632, za), (0, 0.0632, zb), (0, 1, 0), 3, 0.0020, 'cord', seed=i)

    # swallow head under the muzzle: black crown, vermilion throat, brass beak
    def head(hi):
        P = [(0.0, 0.0480, 0.0165), (0.0, 0.0735, 0.0170), (0.0, 0.0760, 0.0140)]
        S_ = [(-0.3900, 0.0625, 0.0170, 0.0125), (-0.4040, 0.0632, 0.0165, 0.0135), (-0.4180, 0.0615, 0.0130, 0.0115), (-0.4290, 0.0585, 0.0072, 0.0070)]
        R = []
        for z, y, w, h in S_:
            R.append([(0, y + h, z), (-w * 0.62, y + h * 0.80, z), (-w, y + h * 0.05, z), (-w * 0.55, y - h * 0.80, z), (0, y - h, z), (w * 0.55, y - h * 0.80, z), (w, y + h * 0.05, z), (w * 0.62, y + h * 0.80, z)])
        b = loft('head', R, headm if hi else None, True, (True, True), 12)
        if hi:
            rounded(b, 0.0006, 2, 12)
            return [b] + [dome('eye', (s * 0.0128, 0.0668, -0.4135), 0.0024, 0.0014, gi, 'x', s, 24, 5, 0.002) for s in (-1, 1)]
        return b
    headm = W.lacquer('sw_head', base=(0.0205, 0.0210, 0.0310), dark=(0.055, 0.018, 0.014), under=(0.13, 0.018, 0.010), art=[], seed=9, trim_amt=1.05, polish=0.17)
    k.part('head', head, mask=1, mirror=1, dens=0.95, cage=0.0022)

    def beak(hi):
        R = []
        for z, y, w in ((-0.4265, 0.0590, 0.0066), (-0.4330, 0.0578, 0.0046), (-0.4420, 0.0555, 0.0022), (-0.4500, 0.0528, 0.0004)):
            R.append([(0, y + w * 1.0, z), (-w, y + w * 0.1, z), (-w * 0.6, y - w * 0.75, z), (w * 0.6, y - w * 0.75, z), (w, y + w * 0.1, z)])
        b = loft('beak', R, br2 if hi else None, True, (True, True), 30)
        return rounded(b, 0.0004, 2, 20) if hi else b
    k.part('beak', beak, metal=1, dens=0.9, cage=0.0012)

    # ---------------------------------------------------------------- trigger, guard, bolts
    F.strap(k, 'guard', [(-0.058, 0.0370), (-0.0640, 0.0240), (-0.0600, 0.0080), (-0.0450, -0.0030), (-0.0270, -0.0040), (-0.0120, 0.0030)], 0.0050, 0.0017, None, br, 10, 0.8)
    F.strap(k, 'trigger', [(-0.0300, 0.0370), (-0.0325, 0.0260), (-0.0320, 0.0160), (-0.0350, 0.0080), (-0.0400, 0.0040)], 0.0036, 0.0016, 'Trigger', br2, 5, 0.7, taper=[1, 1, 0.9, 0.7])
    bolt_model(k, 'bolt', 'Bolt', TOP + 0.0030, -0.2350, -0.4180, iv, st, br2)
    load_model(k, 'load', 'Load', iv, redp, br2)
    F.add_tassel(k, 'tassel', (0, 0.0365, -0.4105), 0.050, 0.0066, 'red', 'Tassel', 0.75)
    k.cord('tcord', [(0, 0.0510, -0.4105), (0.0004, 0.0440, -0.4100), (0, 0.0362, -0.4105)], 'cord', 'Tassel', 0.0015, 4, 2)

    # ---------------------------------------------------------------- sockets and clips
    k.socket('Muzzle', (0, TOP + 0.003, -0.4300))
    k.socket('Sight', (0, 0.1690, -0.0360))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0440, -0.2650))
    k.sock.append('Mag')
    k.info = dict(stroke=ST, apex=apex, tip=tip, lev=(A0, Am))
    swallow_clips(k, ST, apex, tip, A0, Am)
    k.fittings('bolt_point')
    return k


def fillet_loop(P, r, seg):
    """Rounded corners on a closed polygon"""
    n = len(P)
    out = []
    for i in range(n):
        a, b, c = np.array(P[i - 1], float), np.array(P[i], float), np.array(P[(i + 1) % n], float)
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        for t in np.linspace(0, 1, seg + 1):
            e, f = b + u * r, b + v * r
            out.append(tuple(e * (1 - t) ** 2 + b * 2 * t * (1 - t) + f * t * t))
    return out


def turned_side(name, prof, m, seg, at, side=-1):
    """Turned boss on a flank pointing left (side -1) or right"""
    o = turned(name, prof, m, seg, 'x')
    if side < 0:
        turn(o, 'y', 180)
    return move(o, at)


def torus(name, at, R, r, n, k, m, axis='z'):
    a = np.arange(n) / n * 2 * np.pi
    b = np.arange(k) / k * 2 * np.pi
    P = []
    for t in a:
        u = np.array([math.cos(t), math.sin(t), 0]) if axis == 'z' else np.array([math.cos(t), 0, math.sin(t)]) if axis == 'y' else np.array([0, math.cos(t), math.sin(t)])
        w = {'z': np.array([0, 0, 1.0]), 'y': np.array([0, 1.0, 0]), 'x': np.array([1.0, 0, 0])}[axis]
        P.append(np.asarray(at) + u * R + (np.cos(b)[:, None] * u + np.sin(b)[:, None] * w) * r)
    P.append(P[0])
    return loft(name, P, m, True, (False, False), 80)


def blade_z(name, C, left, right, rise, th, m, hi=False):
    """Folded blade that runs backwards (tail feathers): chords to the left and right of the centre line"""
    C = np.asarray(C, float)
    n = len(C)
    if hi:
        q = resample(C, n=max(24, n * 6))
        t0, t = np.linspace(0, 1, n), np.linspace(0, 1, max(24, n * 6))
        left, right, rise = (np.interp(t, t0, v) for v in (left, right, rise))
        C = q
    up, x = np.array([0, 1.0, 0]), np.array([1.0, 0, 0])
    R = []
    for i in range(len(C)):
        a, b, c = C[i] - x * left[i], C[i] + up * rise[i], C[i] + x * right[i]
        R.append([a + up * th * 0.3, b, c + up * th * 0.3, c - up * th * 0.3, C[i] - up * (th * 0.5 + rise[i] * 0.3), a - up * th * 0.3])
    return loft(name, R, m, True, (True, True), 25, cut=[(2, 6, 0.6)])


def bolt_model(k, name, node, y, zr, zf, shaft, steel, brass, r=0.0026, fl=0.0125, dens=0.9):
    """Bolt in the groove: paper-wrapped shaft, steel point, folded paper vanes. zr = rear end, zf = point"""
    L = zr - zf

    def f(hi):
        s = turned(name, [(0, 0), (r, 0.0004), (r, L - 0.022), (r * 1.05, L - 0.0215)] if hi else [(r, 0), (r, L - 0.021)], shaft if hi else None, 24 if hi else 6, 'z', (0, y, zr))
        return s
    k.part(name + '_shaft', f, node, dens=dens, cage=0.0010)

    def p(hi):
        a = [(r * 1.25, L - 0.0235), (r * 1.38, L - 0.0215), (r * 1.15, L - 0.0190), (r * 1.45, L - 0.0130), (r * 0.9, L - 0.0050), (0.0, L)]
        return turned(name + 'p', a if hi else [a[0], a[3], a[5]], steel if hi else None, 24 if hi else 6, 'z', (0, y, zr), smooth=60)
    k.part(name + '_point', p, node, metal=1, dens=dens, cage=0.0010)

    def v(hi):
        out = []
        for a in (0, 120, 240):
            q = [(r * 0.6, 0.004), (fl * 0.92, 0.000), (fl, 0.0040), (fl * 0.82, 0.0200), (r * 0.7, 0.0400)]
            V = [(0.0003 * s, y0_, z_) for s in (-1, 1) for y0_, z_ in q]
            n = len(q)
            o = W.obj(name + 'v', V, [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], shaft if hi else None, None, 30, True)
            for vv in o.data.vertices:
                pass
            turn(o, 'x', 0)
            move(o, (0, 0, 0))
            o.data.transform(W.Matrix.Scale(-1, 4, (0, 1, 0)))
            o.data.flip_normals()
            geo.fix_outside(o)
            turn(o, 'z', a)
            move(o, (0, y, zr - 0.002))
            geo.shade(o, 30)
            o['uvok'] = False
            out.append(o)
        return out
    k.part(name + '_vane', v, node, dens=dens, cage=0.0006)


def load_model(k, name, node, paper, red, brass):
    """Fresh stack of bolts tied with a paper band (rests inside the box, seen while reloading)"""
    rng = np.random.default_rng(4)

    def f(hi):
        if hi:
            out = []
            for j in range(4):
                for i in range(3):
                    x, y = (i - 1) * 0.0100 + rng.normal(0, 0.0004), 0.1000 + j * 0.0105 + rng.normal(0, 0.0004)
                    out.append(turned('b', [(0, 0), (0.0027, 0.0004), (0.0027, 0.142), (0.0036, 0.1425), (0.0036, 0.150), (0.0, 0.166)], paper, 16, 'z', (x, y, -0.036)))
                    for a in (0, 120, 240):
                        out.append(geo.box('v', (-0.0002, 0.002, -0.034), (0.0002, 0.0048, -0.004), paper, 0))
                        turn(out[-1], 'z', a)
                        move(out[-1], (x, y, -0.036))
            return out
        s = rbox(0.0140, 0.0205, 0.003, 1)
        R = [np.concatenate([s * q + [0, 0.1158], np.full((len(s), 1), z)], 1) for z, q in ((-0.036, 0.94), (-0.040, 1), (-0.178, 1), (-0.198, 0.80))]
        return loft('ld', R, None, True, (True, True), 30)
    k.part(name, f, node, dens=0.42, cage=0.0060)

    def band(hi):
        s = rbox(0.0152, 0.0218, 0.004, 5) if hi else rbox(0.0152, 0.0218, 0.003, 1)
        R = [np.concatenate([s * q + [0, 0.1158], np.full((len(s), 1), z)], 1) for z, q in (((-0.092, 0.985), (-0.0921, 1), (-0.1159, 1), (-0.116, 0.985)) if hi else ((-0.092, 1), (-0.116, 1)))]
        return loft('band', R, red if hi else None, True, (False, False), 30)
    k.part(name + '_band', band, node, dens=0.42, cage=0.0020)


def swallow_clips(k, ST, apex, tip, A0, Am):
    """Mechanism in step: wheel turns once per shot, the lever rocks, box and string follow"""
    lev = np.array([0, A0[1], A0[0]])

    def lever(dz):                                                                # lever angle (degrees about x) that carries the pin on the box by dz
        r = Am[1] - A0[1]
        return math.degrees(math.atan2(-dz, r)) * -1

    def stretch(dz, flex=0.0, side=-1):
        """String half for an apex shift dz (towards the muzzle = negative); returns quaternion offset and length factor"""
        t = tip * [1 if side < 0 else -1, 1, 1]
        d0, d1 = apex - t, apex + np.array([0, 0, dz]) - t
        return W.qaim(d0, d1), np.linalg.norm(d1) / np.linalg.norm(d0)
    n = 13
    T = 60 / 900.0
    t = np.linspace(0, T, n)
    box = np.array([-ST * (0.5 - 0.5 * math.cos(2 * math.pi * i / (n - 1))) for i in range(n)])
    # the string snaps free, waits for the claw and comes back with the box
    free = np.array([0, -0.052, -0.046, -0.049, -0.047, -0.034] + [None] * 7, dtype=object)
    strg = np.array([free[i] if free[i] is not None else box[i] for i in range(n)], float)
    flex = -strg / 0.052 * 3.4                                                    # limbs open when the string is released

    def mech(t, box, strg, flex, turns):
        tr = [('Mag', 't', t, [(0, 0, z) for z in box]), ('Lever', 'r', t, rot('x', [lever(z) for z in box])),
              ('Wheel', 'r', t, rot('x', [-360 * a for a in turns])), ('Pinion', 'r', t, rot('x', [360 * a * 30 / 16 for a in turns])),
              ('LimbL', 'r', t, rot('y', [-a for a in flex])), ('LimbR', 'r', t, rot('y', flex))]
        for s, nn in ((-1, 'StringL'), (1, 'StringR')):
            q = [stretch(z, 0, s) for z in strg]
            tr += [(nn, 'r', t, [W.qmul(a[0], W.quat('y', f * -s)) for a, f in zip(q, flex)]), (nn, 's', t, [(1, 1, a[1]) for a in q])]
        return tr
    tw = np.linspace(0, 1, n)
    fire = mech(t, box, strg, flex, tw)
    fire.append(('Bolt', 't', [0, T * 0.10, T * 0.2, T * 0.21, T * 0.60, T * 0.98, T], [(0, 0, 0), (0, 0, -0.34), (0, 0, -0.60), (0, 0.004, 0.13), (0, 0.004, 0.13), (0, 0, 0), (0, 0, 0)]))
    fire.append(('Bolt', 's', [0, T * 0.10, T * 0.11, T * 0.55, T * 0.56, T], [(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 0), (1, 1, 1), (1, 1, 1)]))
    fire.append(('Trigger', 'r', [0, T * 0.2, T * 0.8, T], rot('x', [9, 11, 11, 9])))
    k.clip('Fire', T, fire)
    # reload: lid up, fresh stack in, lid down, one slow stroke of the lever
    m = 11
    ts = np.linspace(1.14, 1.56, m)
    b2 = np.array([-ST * math.sin(math.pi * i / (m - 1)) ** 1.0 for i in range(m)])
    tt = np.concatenate([[0], ts, [1.7]])
    z = np.concatenate([[0], b2, [0]])
    rel = mech(tt, z, np.concatenate([[0], np.minimum(b2, 0), [0]]), np.concatenate([[0], b2 / -0.052 * 3.4, [0]]), np.concatenate([[0], np.linspace(0, 1, m), [1]]))
    rel += [('Lid', 'r', [0, 0.06, 0.26, 0.32, 0.88, 1.00, 1.05, 1.10, 1.7], rot('x', [0, 6, 118, 112, 112, 4, 0, 1.5, 0][:9])),
            ('Load', 't', [0, 0.30, 0.31, 0.62, 0.82, 0.90, 1.7], [(0, 0, 0), (0, 0, 0), (-0.05, 0.150, 0.05), (0, 0.075, 0), (0, 0.004, 0), (0, 0, 0), (0, 0, 0)]),
            ('Load', 'r', [0, 0.30, 0.31, 0.62, 0.82, 1.7], [W.quat('x', 0), W.quat('x', 0), W.quat((0.8, 0, -0.6), 34), W.quat('x', 5), W.quat('x', 0), W.quat('x', 0)]),
            ('Tassel', 'r', [0, 0.2, 0.5, 0.9, 1.3, 1.7], rot((0.7, 0, 0.7), [0, -14, 10, -7, 6, 0]))]
    k.clip('Reload', 1.7, rel)
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)]), ('Lid', 'r', [0, 4.0], rot('x', [0, 0]))])


# ================================================================== Sparrow

def sparrow():
    k = W.Kit('Sparrow', 512, pic='armb_sparrow')
    TOP = 0.0560
    # outline of body and grip in the vertical plane
    pr = [(-0.2050, 0.0555, 0), (-0.2050, 0.0400, 0)] + spline([(-0.2050, 0.0400), (-0.1700, 0.0330), (-0.1200, 0.0290), (-0.0700, 0.0230), (-0.0320, 0.0200), (-0.0170, 0.0110), (-0.0120, -0.0060), (-0.0050, -0.0340), (0.0060, -0.0740)], 8, False) + \
        spline([(0.0520, -0.0640), (0.0430, -0.0300), (0.0330, -0.0030), (0.0290, 0.0150), (0.0360, 0.0290), (0.0520, 0.0400), (0.0600, 0.0490)], 8, False) + [(0.0560, 0.0555, 0)]
    pr = [p[:2] for p in pr]
    # drawings: bars of the tail slats, plum twig for the grip, bamboo for the magazine
    slat = W.draw('sp_slat', 150, 26, lambda q: ([q.stroke([(x, 1), (x + 3, 13), (x, 25)], 1.5 + 0.02 * x, 1.5 + 0.02 * x, 1.0) for x in range(24, 128, 13)], q.stroke([(8, 13), (143, 13)], 0.8, 0.5, 1.0), q.stroke([(4, 2.0), (146, 2.0)], 0.7, raw=True), q.stroke([(4, 24.0), (146, 24.0)], 0.7, raw=True)), 10, lambda a: M.speckle(a, 2, 0.2))
    plum = W.draw('sp_grip', 60, 70, lambda q: M.bamboo_spray(q, [(14, 4), (20, 24), (25, 44), (36, 68)], 13.5, 7, 6, 0.9), 10, lambda a: M.speckle(a, 9))
    gin = W.draw('sp_body', 262, 45, lambda q: ([M.ginkgo(q, c, r, a, 1.0, i) for i, (c, r, a) in enumerate((((32, 28), 8.5, 0.6), ((64, 23), 7, 2.3), ((98, 31), 8, -0.5), ((132, 25), 6.5, 1.4), ((156, 32), 5.5, 0.2), ((186, 27), 8.5, -0.5), ((213, 31), 7.5, 2.4), ((236, 35), 5.0, 0.7)))],
                                               q.stroke([(24, 24), (58, 30), (94, 26), (128, 32), (158, 27), (188, 31), (214, 27), (242, 36)], 0.6, 0.3)), 10, lambda a: W.border(M.speckle(a, 4), pr, -0.202, 0.013, 45, 10, ((3.0, 0.6), (4.3, 0.26)), lambda z, y: y > 0.0185))
    magd = W.draw('sp_mag', 84, 30, lambda q: (M.branch(q, [(4, 6), (30, 14), (56, 11), (80, 22)], 1.4, 0.4, 4, 6, 6, 3.0)), 11, lambda a: M.speckle(a, 5))
    # materials: chestnut lacquer, bone, brass
    chest = W.lacquer('sp_chest', base=(0.150, 0.047, 0.018), dark=(0.060, 0.017, 0.008), under=(0.018, 0.012, 0.009), art=[lambda t: t.side(gin, -0.202, 0.013)], seed=41, trim=0.0022, polish=0.19)
    rose = W.wood('sp_rose', 'rosewood_veneer1', (0.105, 0.036, 0.018), 1.6, 1.1, 0.7, 'y', 0.27, art=[lambda t: t.side(plum, -0.012, -0.054)], trim=0.85, worn=(0.20, 0.075, 0.035), seed=7)
    sl = W.lacquer('sp_slats', base=(0.185, 0.064, 0.024), dark=(0.075, 0.020, 0.009), under=(0.020, 0.013, 0.010), art=[lambda t: t.image(slat.path, t.u, t.w, True, 'CLIP').lum()], seed=42, trim=0.0016, trim_amt=0.95, polish=0.24)
    boneM = W.paper('sp_bone', (0.60, 0.505, 0.365), art=[], ink=[(lambda t: t.side(magd, -0.137, 0.062), (0.055, 0.030, 0.018))], fleck=0, rough=0.36, stain=0.75, seed=8, trim=0, crease=0.3)
    iv = W.paper('sp_ivory', (0.64, 0.565, 0.435), fleck=0.15, rough=0.66, trim=0.95, seed=9)
    blk = W.lacquer('sp_black', base=(0.0235, 0.0180, 0.0170), dark=(0.066, 0.021, 0.012), under=(0.14, 0.020, 0.010), seed=43, trim=0.0020, trim_amt=1.05, polish=0.17)
    cream = W.lacquer('sp_cream', base=(0.52, 0.42, 0.28), dark=(0.36, 0.25, 0.14), under=(0.10, 0.05, 0.03), seed=44, trim=0.0020, trim_amt=1.0, polish=0.24)
    br, gi = F.brass(13), F.gilt(14)
    st = W.gold('sp_steel', (0.30, 0.295, 0.29), (0.035, 0.028, 0.024), tarnish=0.65, seed=8)
    F.cord_strip(k, 'cord', 'indigo', 0.0018)
    k.trim('trim', br, 0.005, 0.030)
    P0 = np.array([-0.0125, 0.0465, -0.1650])                                      # rivet of the left fan
    k.node('Slide', (0, TOP, -0.0300))
    k.node('Lever', (0, 0.0190, -0.0520))
    k.node('Trigger', (0, 0.0220, -0.0270))
    k.node('LimbL', tuple(P0))
    k.node('LimbR', tuple(P0 * [-1, 1, 1]))
    k.node('FanL', tuple(P0))
    k.node('FanR', tuple(P0 * [-1, 1, 1]))
    W.MIRROR.update({'LimbL': 'LimbR', 'FanL': 'FanR', 'StringL': 'StringR'})
    k.node('Bolt', (0, TOP + 0.0018, -0.1600))
    k.node('Tassel', (0, -0.0780, 0.0420))

    # ---------------------------------------------------------------- body and grip in one piece
    g = grid2(d_poly(pr), (-0.23, -0.10), (0.08, 0.08), 0.0007)

    def body(x, y, z):
        u = np.clip((0.024 - y) / 0.026, 0, 1)
        u = u * u * (3 - 2 * u)
        w = 0.0132 + 0.0028 * np.exp(-((z + 0.060) / 0.045) ** 2) * (1 - u) + 0.0018 * u
        d = rmax(g(z, y), np.abs(x) - w, 0.0036 + 0.0085 * u)
        return np.maximum(d, -np.maximum(np.abs(x) - 0.0034, TOP - 0.0040 - y))
    both = [sdf('spbody', lambda x, y, z: np.maximum(body(x, y, z), 0.0150 - y), (-0.0170, 0.0130, -0.2065), (0.0170, 0.0565, 0.0610), 0.0008, chest),
            sdf('spgrip', lambda x, y, z: np.maximum(body(x, y, z), y - 0.0142), (-0.0165, -0.0750, -0.0180), (0.0165, 0.0160, 0.0530), 0.0008, rose)]
    ln = [loft('ln', along(rbox(0.0010, 0.0010, 0.0005, 2), resample([(q * 0.0152, 0.0146, -0.0260), (q * 0.0158, 0.0146, -0.0050), (q * 0.0156, 0.0146, 0.0180), (q * 0.0140, 0.0146, 0.0290)], n=20)), gi) for q in (-1, 1)]
    under = np.array(spline([(-0.2050, 0.0400), (-0.1700, 0.0330), (-0.1200, 0.0290), (-0.0700, 0.0230), (-0.0320, 0.0205), (0.0, 0.0205), (0.0360, 0.0290), (0.0520, 0.0400), (0.0600, 0.0490)], 8, False))

    def tiller():
        R = []
        for z in (0.0560, 0.0500, 0.0360, 0.0100, -0.0320, -0.0600, -0.0900, -0.1250, -0.1700, -0.2045):
            yb = np.interp(z, under[:, 0], under[:, 1])
            w = 0.0132 + 0.0028 * math.exp(-((z + 0.060) / 0.045) ** 2)
            q = 0.0028
            yb = min(yb, TOP - 0.0070)
            R.append([(0, TOP - 0.0045, z), (-0.0034, TOP - 0.0045, z), (-0.0034, TOP - 0.0004, z), (-w + q, TOP - 0.0004, z), (-w, TOP - q, z), (-w, yb + q, z), (-w + q, yb, z), (0, yb, z)])
        return loft('tiller', R, None, False, (True, True), 35, cut=[(6, 7, 0.7)])
    k.part('tiller', lambda hi: both if hi else tiller(), mask=1, mirror=1, dens=1.05, cage=0.0040)
    ga, gb = np.array([0, 0.0170, 0.0100]), np.array([0, -0.0600, 0.0262])
    gd = (gb - ga) / np.linalg.norm(gb - ga)
    gf = np.array([0, gd[2], -gd[1]])
    gf = gf if gf[2] < 0 else -gf

    def grip():
        t = np.array([0, 0.12, 0.26, 0.42, 0.60, 0.80, 1.0])
        R = skin(body, ga + (gb - ga) * t[:, None], gf, (-1.0, 0, 0), 8, 0.040, 0, 180)
        R[:, 0, 0] = R[:, -1, 0] = 0
        R[-1] = R[-1].mean(0) * [0, 1, 1] + (R[-1] - R[-1].mean(0) * [0, 1, 1]) * 0.95 + gd * 0.0040       # the end lies inside the brass cap
        return W.face_out(loft('grip', np.concatenate([R[:1] + [0, 0.014, -0.002], R]), None, False, (False, False), 60), ga + (gb - ga) * np.linspace(0, 1, 30)[:, None])
    k.part('grip', lambda hi: both + ln if hi else grip(), mirror=1, dens=1.10, cage=0.0045)
    F.butt_cap(k, 'cap', gb + gd * 0.0005, gd, 0.0158, 0.0238, br)
    F.add_wrap(k, 'wrap', body, (0, -0.0180, 0.0170), (0, -0.0430, 0.0225), (0, -0.30, 1.0), 6.5, 0.0018, 'cord', seed=3)

    # ---------------------------------------------------------------- sparrow head: chestnut crown, cream cheeks, black throat, open brass beak with the bolt as tongue
    def head(hi):
        R = []
        for z, y, w, h in ((-0.1990, 0.0490, 0.0150, 0.0110), (-0.2120, 0.0505, 0.0162, 0.0132), (-0.2240, 0.0495, 0.0142, 0.0122), (-0.2320, 0.0480, 0.0098, 0.0090)):
            R.append([(0, y + h, z), (-w * 0.58, y + h * 0.80, z), (-w * 0.96, y + h * 0.18, z), (-w, y - h * 0.30, z), (-w * 0.58, y - h * 0.86, z), (0, y - h, z), (w * 0.58, y - h * 0.86, z), (w, y - h * 0.30, z), (w * 0.96, y + h * 0.18, z), (w * 0.58, y + h * 0.80, z)])
        return loft('head', R, None, True, (True, True), 14)

    def headhi():
        r = []
        b = head(True)
        for i, (m, f) in enumerate(((chest, lambda y: y > 0.0530), (cream, lambda y: 0.0445 < y <= 0.0530), (blk, lambda y: y <= 0.0445))):
            pass
        t = W.T('sp_head')
        big, mid = t.noise(t.p, 60, 5, 0.6, 0.4, 1), t.noise(t.p, 260, 4, 0.6, 0.2, 2)
        y = t.y + (mid - 0.5) * 0.0010
        crown = y.smooth(0.0528, 0.0536)
        thro = y.smooth(0.0450, 0.0442).max((t.z + (mid - 0.5) * 0.0010).smooth(-0.2262, -0.2272))
        spot = (((t.z + 0.2110) * (t.z + 0.2110) + (t.y - 0.0478) * (t.y - 0.0478)).sqrt() + (mid - 0.5) * 0.0006).smooth(0.0030, 0.0024)
        col = t.mix(t.mix((0.52, 0.42, 0.28), (0.38, 0.27, 0.15), big.smooth(0.4, 0.65)), t.mix((0.19, 0.060, 0.022), (0.08, 0.022, 0.010), big.smooth(0.35, 0.65)), crown)
        col = t.mix(col, (0.0145, 0.0120, 0.0125), thro.max(spot))
        e = t.convex(0.0020)
        a = t.ao(0.004)
        rough = 0.20 + (mid - 0.5) * 0.14
        h = (mid - 0.5) * 0.0001
        g_ = (((t.y - 0.0532).abs() + (mid - 0.5) * 0.0006).smooth(0.0007, 0.0003)).max(((t.y - 0.0446).abs() + (mid - 0.5) * 0.0006).smooth(0.0007, 0.0003))
        g_ = g_.max((e + (big - 0.5) * 0.9 - 0.15).smooth(0.06, 0.26))
        col, rough, h, _ = W.gild(t, col, rough, h, g_, 3, wear=0.42)
        col = t.mix(col, (0.020, 0.012, 0.008), (1.0 - a).smooth(0.3, 1.0) * 0.8)
        b.data.materials.append(t.done(col, rough, 0.0, h))
        rounded(b, 0.0008, 2, 12)
        return [b] + [q for s in (-1, 1) for q in (torus('er', (s * 0.0146, 0.0545, -0.2150), 0.0030, 0.0007, 32, 8, gi, 'x'), dome('eye', (s * 0.0140, 0.0545, -0.2150), 0.0026, 0.0018, W.plain('sp_eye', (0.010, 0.007, 0.006), 0.10), 'x', s, 24, 6, 0.002))]
    k.part('head', lambda hi: headhi() if hi else head(False), mask=1, mirror=1, dens=1.05, cage=0.0026)

    def beak(hi):
        r = []
        for sg, rows in ((1, ((-0.2300, 0.0520, 0.0086, 0.0058), (-0.2420, 0.0535, 0.0062, 0.0048), (-0.2540, 0.0528, 0.0032, 0.0030), (-0.2620, 0.0500, 0.0007, 0.0008))), (-1, ((-0.2300, 0.0430, 0.0080, 0.0045), (-0.2410, 0.0410, 0.0056, 0.0036), (-0.2520, 0.0400, 0.0026, 0.0022), (-0.2580, 0.0402, 0.0006, 0.0006)))):
            R = [[(0, y + h * sg, z), (-w * 0.62, y + h * 0.62 * sg, z), (-w, y - h * 0.2 * sg, z), (-w * 0.5, y - h * 0.5 * sg, z), (0, y - h * 0.4 * sg, z), (w * 0.5, y - h * 0.5 * sg, z), (w, y - h * 0.2 * sg, z), (w * 0.62, y + h * 0.62 * sg, z)] for z, y, w, h in rows]
            b = loft('beak', R, br if hi else None, True, (True, True), 30)
            r.append(rounded(b, 0.0004, 2, 20) if hi else b)
        return r
    k.part('beak', beak, metal=1, mirror=1, dens=0.9, cage=0.0014)

    # ---------------------------------------------------------------- limbs: four lacquered slats that open like a tail
    def slatf(L, w0, w1, seed=0):
        def f(hi, ang=0.0, dy=0.0):
            nu, nv = (60, 14) if hi else (6, 2)
            u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(-1, 1, nv + 1), indexing='ij')
            w = (w0 + (w1 - w0) * u) * np.where(u > 0.88, np.sqrt(np.clip(1 - ((u - 0.88) / 0.125) ** 2, 0.02, 1)), 1) * np.where(u < 0.06, 0.75 + u * 4.17, 1)
            x = -(u * L - 0.010)
            z = v * w
            crown = 0.0011 * (1 - v ** 2)
            y = 0.0100 * u ** 1.7 + dy + crown
            th = 0.0024 - 0.0010 * u
            T_ = np.stack([x, y, z], -1).reshape(-1, 3)
            B = np.stack([x, y - th - crown * 0.5, z], -1).reshape(-1, 3)
            m = nv + 1
            n = len(T_)
            F_, U = [], []

            def uv(i, j, b):
                return ((u[i, j] * L + 0.002) / 0.150 if hi else u[i, j] * L * (0.55 if b else 1) + (4 if b else 0), (z[i, j] / 0.026 + 0.5) if hi else z[i, j] * (0.55 if b else 1))
            for b, off in ((0, 0), (1, n)):
                for i in range(nu):
                    for j in range(nv):
                        q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                        F_.append([off + a * m + c for a, c in q])
                        U += [uv(a, c, b) for a, c in q]
            ed = [(i, 0) for i in range(nu + 1)] + [(nu, j) for j in range(1, nv + 1)] + [(i, nv) for i in range(nu - 1, -1, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]
            for a, c in zip(ed, ed[1:] + ed[:1]):
                p, r = a[0] * m + a[1], c[0] * m + c[1]
                F_.append([p, r, r + n, p + n])
                U += [uv(*a, 0), uv(*c, 0), uv(*c, 0), uv(*a, 0)]
            o = obj('slat', np.concatenate([T_, B]), F_, sl if hi else None, U, 50, True)
            turn(o, 'y', ang)
            return move(o, P0)
        return f
    A = [(-22, 0.0024, 0.158, 0.0085, 0.0112), (4, 0.0, 0.140, 0.0085, 0.0116), (29, -0.0026, 0.122, 0.0085, 0.0118), (53, -0.0052, 0.104, 0.0085, 0.0118)]
    ss = slatf(*A[0][2:])
    k.part('slat', lambda hi: ss(hi, A[0][0], A[0][1]), 'LimbL', mask=1, dens=1.1, cage=0.0016, copies=[mirrored], own=True, rim=2)
    for i in (1, 2, 3):
        # shorter slats show the same drawing
        a, dy, L, w0, w1 = A[i]
        f = _slat_copy(P0, A[0], A[i], 'FanL')
        k.parts[-1]['copies'] += [f, lambda q, f=f: mirrored(f(q))]
    k.part('pivot', lambda hi: turned('pv', [(0.0088, -0.0075), (0.0088, 0.0040), (0.0074, 0.0052), (0.0048, 0.0058), (0.0040, 0.0078), (0.0, 0.0084)] if hi else [(0.0088, -0.0070), (0.0082, 0.0046), (0.0042, 0.0064), (0.0, 0.0084)], gi if hi else None, 40 if hi else 9, 'y', tuple(P0), r=0.0003 if hi else None), metal=1, dens=0.95, cage=0.0010,
           copies=[mirrored])

    # nock ferrule at the end of the long slat
    a = math.radians(-22)
    tipd = np.array([-math.cos(a), 0, math.sin(a)])
    nk = P0 + tipd * 0.1385 + np.array([0, 0.0110, 0])

    def nock(hi):
        s = rbox(0.0052, 0.0034, 0.0016, 3 if hi else 1)
        L_ = [(-0.0060, 0.9), (-0.0055, 1.0), (0.0050, 1.0), (0.0075, 0.55)] if hi else [(-0.0060, 1.0), (0.0050, 1.0), (0.0075, 0.55)]
        return loft('nock', along([s * [2.1, 1] * q for _, q in L_], [nk + tipd * t for t, _ in L_]), br if hi else None, True, (True, True), 35)
    k.part('nock', nock, 'LimbL', metal=1, dens=0.85, cage=0.0012, copies=[mirrored])

    # ---------------------------------------------------------------- string, slide with claw
    apex = np.array([0, TOP + 0.0036, -0.0870])
    tip = nk + np.array([0.0045, 0.0030, 0.0052])
    q = qaim((0, 0, -1), apex - tip)
    k.node('StringL', tuple(tip), 'LimbL', q)
    k.node('StringR', tuple(tip * [-1, 1, 1]), 'LimbR', qaim((0, 0, -1), (apex - tip) * [-1, 1, 1]))
    pts = [tip, tip * 0.5 + apex * 0.5, apex]
    k.cord('strL', pts, 'cord', 'StringL', 0.0017, 4, 2)
    k.cord('strR', [p * [-1, 1, 1] for p in pts], 'cord', 'StringR', 0.0017, 4, 2)
    kn = [nk + tipd * 0.0002 + np.array([math.sin(t) * 0.0046 * math.sin(a) * -1, 0.0002 + math.cos(t) * 0.0046, math.sin(t) * 0.0105]) for t in np.linspace(0, 2 * math.pi, 8)]
    k.cord('knL', kn, 'cord', 'LimbL', 0.0015, 4, 2)
    k.cord('knR', [p * [-1, 1, 1] for p in kn][::-1], 'cord', 'LimbR', 0.0015, 4, 2)

    def slide(hi):
        s = rbox(0.0090, 0.0036, 0.0014, 3 if hi else 1)
        z = [-0.0850, -0.0846, -0.0790, -0.0560, -0.0220, -0.0130, -0.0126] if hi else [-0.0850, -0.0560, -0.0126]
        w = [0.7, 0.8, 1.0, 0.72, 0.72, 1.0, 0.9] if hi else [0.95, 0.75, 1.0]
        r = [loft('slide', [np.concatenate([s * [a_, 1] + [0, TOP + 0.0032], np.full((len(s), 1), b)], 1) for a_, b in zip(w, z)], br if hi else None, True, (True, True), 40)]
        r.append(turned('sk', [(0.0040, 0.0060), (0.0040, 0.0072), (0.0024, 0.0082), (0.0022, 0.0110), (0.0042, 0.0130), (0.0046, 0.0150), (0.0036, 0.0170), (0.0, 0.0176)] if hi else [(0.0036, 0.0060), (0.0022, 0.0100), (0.0046, 0.0145), (0.0, 0.0176)], br if hi else None, 28 if hi else 7, 'y', (0, TOP, -0.0180)))
        return r
    k.part('slide', slide, 'Slide', metal=1, mirror=1, dens=1.1, cage=0.0014)

    # ---------------------------------------------------------------- magazine: bone box in a brass frame
    z0, z1, yb, yt = -0.0520, -0.1370, TOP + 0.0040, TOP + 0.0340

    def mag(hi):
        s = rbox(0.0104, (yt - yb) / 2, 0.0016, 1)
        zz = [z0, z0 - 0.0016, z1 + 0.0016, z1]
        R = [np.concatenate([s * ((0.86, 0.95) if i in (0, 3) else (1, 1)) + [0, (yb + yt) / 2], np.full((len(s), 1), z)], 1) for i, z in enumerate(zz)]
        b = loft('mag', R, boneM if hi else None, True, (True, True), 30)
        if not hi:
            return b
        r = [rounded(b, 0.0006, 3)]
        for zc in (-0.0760, -0.0945, -0.1130):
            for s_ in (-1, 1):
                r += [torus('win', (s_ * 0.0104, (yb + yt) / 2 + 0.0035, zc), 0.0046, 0.0008, 40, 10, br, 'x'), dome('wd', (s_ * 0.0100, (yb + yt) / 2 + 0.0035, zc), 0.0044, 0.0006, W.plain('sp_dark', (0.02, 0.012, 0.008), 0.8), 'x', s_, 30, 3, 0.0004),
                      dome('wb', (s_ * 0.0103, (yb + yt) / 2 + 0.0035, zc), 0.0024, 0.0010, iv, 'x', s_, 24, 4, 0.0004)]
        return r
    k.part('mag', mag, mirror=1, dens=1.2, cage=0.0020)

    def frame(hi):
        r = []
        for z in ((z0 - 0.0035), (z1 + 0.0035)):
            s = rbox(0.0114, (yt - yb) / 2 + 0.0010, 0.0022, 3 if hi else 1)
            c = (yb + yt) / 2
            w = 0.0032
            R = [np.concatenate([s * q + [0, c], np.full((len(s), 1), z + dz)], 1) for dz, q in ((w, 0.78), (w, 1.0), (-w, 1.0), (-w, 0.78))]
            b = loft('frm', R, br if hi else None, True, (False, False), 30)
            r.append(rounded(b, 0.0004, 2) if hi else b)
        return r
    k.part('frame', frame, metal=1, mirror=1, dens=1.05, cage=0.0014)

    def sight(hi):
        m = gi if hi else None
        return [torus('sr', (0, yt + 0.0105, z0 - 0.0035), 0.0050, 0.0011, 32 if hi else 11, 10 if hi else 4, m), turned('sp', [(0.0036, 0.0), (0.0036, 0.0014), (0.0017, 0.0026), (0.0014, 0.0060)], m, 20 if hi else 6, 'y', (0, yt, z0 - 0.0035)),
                turned('sf', [(0.0030, 0.0), (0.0030, 0.0014), (0.0012, 0.0026), (0.0010, 0.0090), (0.0018, 0.0104), (0.0016, 0.0118), (0.0, 0.0126)], m, 20 if hi else 6, 'y', (0, yt, z1 + 0.0035))]
    k.part('sights', sight, metal=1, dens=0.95, cage=0.0008)

    # ---------------------------------------------------------------- lever guard: strokes to draw the bow
    F.strap(k, 'lever', [(-0.0520, 0.0215), (-0.0590, 0.0110), (-0.0590, -0.0030), (-0.0500, -0.0140), (-0.0340, -0.0180), (-0.0200, -0.0150), (-0.0130, -0.0230), (-0.0100, -0.0360)], 0.0046, 0.0017, 'Lever', br, 13, 0.85, taper=[1, 1, 1, 1, 0.9, 0.75])
    k.part('leverpin', lambda hi: turned_side('pv', [(0.0060, -0.0030), (0.0060, 0.0010), (0.0050, 0.0020), (0.0030, 0.0026), (0.0024, 0.0042), (0.0, 0.0046)] if hi else [(0.0060, -0.0020), (0.0050, 0.0020), (0.0, 0.0046)], gi if hi else None, 32 if hi else 8, (-0.0158, 0.0300, -0.0520)), metal=1, dens=0.9, cage=0.0010, copies=[mirrored])
    F.strap(k, 'trigger', [(-0.0270, 0.0230), (-0.0300, 0.0140), (-0.0295, 0.0060), (-0.0325, -0.0020), (-0.0380, -0.0060)], 0.0032, 0.0015, 'Trigger', br, 5, 0.7, taper=[1, 1, 0.9, 0.7])
    bolt_model(k, 'bolt', 'Bolt', TOP + 0.0022, -0.0890, -0.2560, iv, st, br, 0.0022, 0.0090)
    e = gb + gd * 0.0190
    k.cord('loop', [e, e + [0.003, -0.010, 0.005], e + [0.001, -0.020, 0.009]], 'cord', 'Tassel', 0.0015, 4, 2)
    F.add_tassel(k, 'tassel', e + np.array([0.001, -0.0195, 0.009]), 0.042, 0.0058, 'indigo', 'Tassel', 0.7)

    k.socket('Muzzle', (0, TOP + 0.002, -0.2650))
    k.socket('Sight', (0, yt + 0.0105, z0 - 0.0035))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0150, -0.1000))
    k.socket('Mag', (0, yt, (z0 + z1) / 2))
    # ---------------------------------------------------------------- clips
    D = 0.050                                                                      # draw length

    def string_keys(dz, fold):
        """dz = shift of the apex, fold = degrees the long slats turn"""
        r = {}
        for s, nn, ln_ in ((1, 'StringL', 'LimbL'), (-1, 'StringR', 'LimbR')):
            q_, sc = [], []
            for z, f in zip(dz, fold):
                p, t0, ap = P0 * [s, 1, 1], tip * [s, 1, 1], apex
                Mx = W.rot3('y', f * s)
                t1 = Mx @ (t0 - p) + p
                d0, d1 = ap - t0, ap + np.array([0, 0, z]) - t1
                loc = Mx.T @ d1                                                    # seen from the turned limb
                q_.append(W.qaim(d0, loc))
                sc.append((1, 1, np.linalg.norm(d1) / np.linalg.norm(d0)))
            r[nn] = (q_, sc)
        return r
    def bowtr(t, dz, fold):
        r = string_keys(dz, fold)
        out = [('LimbL', 'r', t, rot('y', fold)), ('LimbR', 'r', t, rot('y', [-f for f in fold]))]
        for nn in ('StringL', 'StringR'):
            out += [(nn, 'r', t, r[nn][0]), (nn, 's', t, r[nn][1])]
        return out
    T = 60 / 330.0
    tf = np.array([0, 0.012, 0.024, 0.040, 0.060, 0.085, 0.110, 0.130, 0.150, 0.170, T])
    dz = np.array([0, -D, -D * 0.92, -D, -D * 0.98, -D * 0.98, -D * 0.70, -D * 0.35, -0.004, 0.0, 0.0])
    fl = np.array([0, 5.0, 3.6, 4.6, 4.2, 4.2, 3.0, 1.6, 0.2, 0, 0])
    sl_ = [0, 0, 0, -0.010, -0.040, -D * 0.98, -D * 0.70, -D * 0.35, -0.004, 0, 0]
    k.clip('Fire', T, bowtr(tf, dz, fl) + [
        ('Slide', 't', tf, [(0, 0, z) for z in sl_]), ('Lever', 'r', [0, 0.03, 0.085, 0.150, T], rot('x', [0, 0, 26, 2, 0])), ('Trigger', 'r', [0, 0.02, 0.10, 0.15, T], rot('x', [0, 13, 10, 0, 0])),
        ('Bolt', 't', [0, 0.012, 0.024, 0.025, 0.120, 0.165, T], [(0, 0, 0), (0, 0, -0.16), (0, 0, -0.55), (0, 0.010, 0.012), (0, 0.010, 0.012), (0, 0, 0), (0, 0, 0)]), ('Bolt', 's', [0, 0.023, 0.024, 0.118, 0.119, T], [(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 0), (1, 1, 1), (1, 1, 1)]),
        ('Tassel', 'r', [0, 0.04, 0.10, T], rot('x', [0, 12, -7, 0]))])
    # reload: the tail folds shut, a new stack drops in, the fan opens again and draws
    tr = np.array([0, 0.08, 0.16, 0.30, 0.42, 0.78, 0.92, 1.00, 1.06, 1.12, 1.30])
    fd = np.array([0, 0, 20, 58, 62, 62, 22, -2, 1.0, 0, 0], float)
    ap = np.array([0, 0, -0.012, 0.004, 0.006, 0.006, -0.012, -0.004, 0, 0, 0])
    fan = [('FanL', 'r', tr, rot('y', [f * 0.45 for f in fd])), ('FanR', 'r', tr, rot('y', [-f * 0.45 for f in fd]))]
    k.clip('Reload', 1.3, bowtr(tr, ap, fd) + fan + [
        ('Lever', 'r', [0, 0.10, 0.30, 0.42, 0.90, 1.04, 1.10, 1.3], rot('x', [0, 6, 38, 36, 36, -2, 0, 0])), ('Slide', 't', [0, 0.10, 0.32, 0.90, 1.04, 1.3], [(0, 0, 0), (0, 0, 0), (0, 0, -0.030), (0, 0, -0.030), (0, 0, 0.001), (0, 0, 0)]),
        ('Bolt', 's', [0, 0.10, 0.11, 0.86, 0.87, 1.3], [(1, 1, 1), (1, 1, 1), (0, 0, 0), (0, 0, 0), (1, 1, 1), (1, 1, 1)]), ('Bolt', 't', [0, 0.86, 0.98, 1.3], [(0, 0.012, 0), (0, 0.012, 0), (0, 0, 0), (0, 0, 0)]),
        ('Tassel', 'r', [0, 0.2, 0.5, 0.8, 1.05, 1.3], rot((0.8, 0, 0.6), [0, 14, -12, 9, -5, 0]))])
    k.clip('Idle', 4.0, [('Tassel', 'r', [0, 0.8, 1.7, 2.6, 3.4, 4.0], [W.quat((1, 0, 0.4), a) for a in (0, 5, -3, 4, -4, 0)]), ('FanL', 'r', [0, 2.0, 4.0], rot('y', [0, 0.7, 0])), ('FanR', 'r', [0, 2.0, 4.0], rot('y', [0, -0.7, 0]))])
    k.fittings('bolt_point')
    k.paint('grip')
    return k


def _slat_copy(P0, a, b, node):
    """Slat b as a shortened, turned copy of slat a"""
    Ra, Rb = W.rot3('y', a[0]), W.rot3('y', b[0])
    s = np.array([(b[2] - 0.010) / (a[2] - 0.010), 1.0, b[4] / a[4]])

    def f(q):
        r = dict(q, first=False)
        p = (q['pos'] - P0) @ Ra                                                   # back to the flat slat
        p = (p - [0, a[1], 0]) * s + [0, b[1], 0]
        r['pos'] = p @ Rb.T + P0
        n = (q['nrm'] @ Ra) / s
        r['nrm'] = (n / np.linalg.norm(n, axis=1, keepdims=True)) @ Rb.T
        if q.get('tan') is not None:
            t = (q['tan'][:, :3] @ Ra) * s
            r['tan'] = np.concatenate([(t / np.linalg.norm(t, axis=1, keepdims=True)) @ Rb.T, q['tan'][:, 3:]], 1)
        r['node'] = node
        return r
    return f
