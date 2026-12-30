"""Hand weapons and throwables: Papercut (paper knife), Toll (bell striker), Firecracker, SoulBell, TeaGourd, PaperEcho."""
import math
import numpy as np
from ff import geo, img
import ff_motif as M
import ff_prop as W
from ff_prop import (BLACK, BRASS, BRONZE, GOLD, along, circle, copy_of, d_poly, dome, fillet, grid2, loft, lower, mirrored, move, obj, rbox, resample, ring, rmax, rope, rot, rounded, sdf, shape, skin, smin,
                     spline, tube, turn, turned)
import arms2_fit as F
from arms2_bows import fillet_loop, torus, turned_side
from arms2_guns import IRON, VERDE, aim


def papercut():
    k = W.Kit('Papercut', 512, pic='armb_papercut')
    ze, zt = -0.0540, -0.2980                                                      # guard, tip
    # drawings
    plum = W.draw('pc_plum', 240, 24, lambda q: (M.branch(q, [(6, 8), (60, 13), (120, 9), (186, 13)], 1.3, 0.35, 5, 7, 9, 3.4, twig_len=0.12, spread=0.55), M.seal(q, (17, 16.5), 7)), 12, lambda a: M.speckle(a, 2, 0.15))
    fr = W.draw('pc_fret', 200, 5, lambda q: M.fret(q, 0, 200, 0.5, 4.5, 34, 0.5), 12, lambda a: M.relief(a, 0.25, 12))
    clo = W.draw('pc_cloud', 44, 34, lambda q: (M.cloud(q, (22, 24), 22, 1, 1.0), M.cloud(q, (22, 10), 22, -1, 1.0)), 14, lambda a: M.relief(a, 0.5, 14))
    # blade surfaces: folded steel with drifting layers, polished edge, gold drawing on the flat
    def damascus():
        t = W.T('pc_damascus')
        p = t.p
        w = t.noise3(p, 26, 4, 1) * 0.020 + t.noise3(p, 95, 3, 2) * 0.0045
        q = p + w
        qx, qy, qz = q.xyz()
        s = (qy * 2350.0 + (qz * 42.0).sin() * 2.2 + t.noise(q * (1.0, 1.0, 0.25), 70, 3, 0.6, 0, 3) * 9.0).sin()
        lay = s.smooth(-0.35, 0.45)
        fine, mid = t.noise(t.vec(t.x * 600, t.y * 2600, t.z * 90), 1.0, 3, 0.6, 0, 4), t.noise(p, 60, 5, 0.62, 0.4, 5)
        col = t.mix((0.115, 0.112, 0.112), (0.36, 0.355, 0.345), lay)
        col = t.mix(col, (0.17, 0.125, 0.085), (mid - 0.52).smooth(0.0, 0.2) * 0.35)
        edge = t.y.smooth(-0.0052, -0.0062)
        habu = (t.y + 0.0040 + (t.noise(p, 130, 4, 0.6, 0.6, 6) - 0.5) * 0.0042).smooth(0.0006, -0.0006)
        col = t.mix(col, (0.47, 0.465, 0.45), habu * 0.55)
        col = t.mix(col, (0.60, 0.595, 0.58), edge * 0.85)
        rough = 0.34 - lay * 0.09 - edge * 0.12 + (fine - 0.5) * 0.10 + (mid - 0.5) * 0.10
        h = lay * 0.000035 + (fine - 0.5) * 0.00002
        g = t.side(plum, -0.296, -0.0062) * t.nx.abs().smooth(0.75, 0.9)
        col = t.mix(col, (0.95, 0.61, 0.205), g)
        rough = t.mix(rough, 0.30, g)
        a = t.ao(0.004)
        col = t.mix(col, (0.035, 0.025, 0.020), (1.0 - a).smooth(0.3, 1.0) * 0.8)
        return t.done(col, rough, 1.0, h + g * 0.00008)
    dam = damascus()
    bz = W.gold('pc_bronze', (0.56, 0.35, 0.15), tarnish=0.48, relief=lambda t: t.decal(fr, -t.z * 1.0, t.x, (0.075, -0.0025)) * t.ny.smooth(0.6, 0.9), depth=0.0005, seed=51)
    br, gi = F.brass(15), F.gilt(16)
    bg = W.gold('pc_guard', (0.52, 0.32, 0.14), tarnish=0.5, relief=lambda t: t.decal(clo, t.x, t.y, (-0.022, -0.0175)), depth=0.0008, patina=VERDE, patina_amt=-0.15, seed=52)

    def rayskin():
        """Polished ray skin: pale nodules of uneven size with brown glue in the gaps"""
        t = W.T('pc_ray')
        p = t.p
        q = p + t.noise3(p, 260, 2, 3) * 0.0008
        n1, n2 = t.vor(q, 640, 'F1').smooth(0.58, 0.20), t.vor(q, 300, 'F1').smooth(0.46, 0.18)
        n = n1.max(n2 * 1.15)
        big, mid = t.noise(p, 45, 4, 0.6, 0.4, 4), t.noise(p, 900, 3, 0.6, 0, 5)
        col = t.mix((0.215, 0.130, 0.068), (0.62, 0.53, 0.385), n.smooth(0.15, 0.75))
        col = t.mix(col, (0.36, 0.245, 0.130), (big - 0.45).smooth(0.0, 0.25) * 0.45) * (0.88 + mid * 0.24)
        a = t.ao(0.004)
        col = t.mix(col, (0.060, 0.034, 0.018), (1.0 - a).smooth(0.3, 1.0) * 0.8)
        return t.done(col, 0.46 - n * 0.14 + (mid - 0.5) * 0.10, 0.0, n * 0.00022)
    ray = rayskin()
    cs = W.draw('pc_charmseal', 18, 18, lambda q: M.seal(q, (9, 9), 6.5), 24)
    iv = W.paper('pc_charm', (0.66, 0.58, 0.45), fleck=0.25, rough=0.70, trim=1.0, seed=6, ink=[(lambda t: t.decal(cs, t.z, t.y, (0.0700, -0.0405)), (0.27, 0.018, 0.014))])
    F.cord_strip(k, 'cord', 'red', 0.0021)
    k.trim('trim', br, 0.005, 0.030)
    RG = np.array([0, 0.0010, 0.0790])                                             # pommel ring
    k.node('Charm', tuple(RG + [0, -0.0055, 0]))
    k.node('CharmTail', tuple(RG + [0, -0.0560, 0]), 'Charm')

    # ---------------------------------------------------------------- blade
    def blade(hi, u=None):
        u = np.linspace(0, 1, 90) if hi else np.array(u)
        R = []
        for q in u:
            z = ze - 0.002 + (zt - ze) * q
            top = 0.0098 - 0.0016 * q - 0.0175 * max(0.0, (q - 0.80) / 0.20) ** 2.1
            bot = -0.0104 + 0.0010 * q
            top = max(top, bot + 0.0004)
            t = 0.0016 * (1 - 0.35 * q) * min(1.0, (top - bot) / 0.012 + 0.10)
            rid = bot + (top - bot) * 0.60
            R.append([(0, top, z), (-t * 0.80, top, z), (-t, rid, z), (-t * 0.42, bot + (top - bot) * 0.16, z), (-0.00005, bot, z), (0.00005, bot, z), (t * 0.42, bot + (top - bot) * 0.16, z), (t, rid, z), (t * 0.80, top, z)])
        return loft('blade', R, dam if hi else None, True, (False, bool(u[-1] == 1.0)), 18)
    steel_ = [blade(True)]                                                         # one detailed blade, two pieces in the picture: twice the detail along the steel
    k.part('blade', lambda hi: steel_ if hi else blade(False, [0, 0.20, 0.42]), metal=1, mirror=1, dens=1.12, cage=0.0010)
    k.part('blade2', lambda hi: steel_ if hi else blade(False, [0.42, 0.62, 0.76, 0.84, 0.89, 0.93, 0.96, 0.98, 1.0]), metal=1, mirror=1, dens=1.12, cage=0.0010)

    def spine(hi):
        n = 60 if hi else 7
        R = []
        for q in np.linspace(0, 1, n):
            z = -0.0560 - 0.1560 * q
            u = (-(z) - 0.0520) / 0.2440
            y = 0.0098 - 0.0016 * u
            w = 0.0024 * (1 - 0.25 * q)
            e = min(1.0, (1 - q) * 12 + 0.25)
            d = 0.0038 - 0.0010 * q
            R.append([(0, y + 0.0016 * e, z), (-w * 0.72, y + 0.0016 * e, z), (-w, y + 0.0006 * e, z), (-w, y - d * e, z), (-0.0009, y - (d + 0.0006) * e, z), (0.0009, y - (d + 0.0006) * e, z), (w, y - d * e, z), (w, y + 0.0006 * e, z), (w * 0.72, y + 0.0016 * e, z)])
        o = loft('spine', R, bz if hi else None, True, (True, True), 35)
        if hi:
            rounded(o, 0.0003, 2, 30)
            return [o] + [turned_side('pin', [(0.0013, -0.0005), (0.0013, 0.0003), (0.0, 0.0008)], gi, 16, (-0.0022 + 0.0004 * i / 5, 0.0078 - 0.0009 * i / 5, -0.0720 - i * 0.0260)) for i in range(5)]
        return o
    k.part('spine', spine, metal=1, mirror=1, dens=1.05, cage=0.0009)

    def habaki(hi):
        z = [ze + 0.0010, ze - 0.0005, ze - 0.0140, ze - 0.0170, ze - 0.0185] if hi else [ze + 0.0010, ze - 0.0160, ze - 0.0185]
        q = [1.0, 1.0, 1.0, 0.96, 0.86] if hi else [1.0, 0.99, 0.86]
        R = []
        for a, b in zip(z, q):
            s = rbox(0.0030 * b, 0.0116 * (0.5 + 0.5 * b), 0.0010, 3 if hi else 1)
            R.append(np.concatenate([s + [0, -0.0002], np.full((len(s), 1), a)], 1))
        o = [loft('hab', R, gi if hi else None, True, (True, True), 35)]
        if hi:
            o += [loft('hl', [np.concatenate([rbox(0.0032, 0.0118, 0.0010, 3) + [0, -0.0002], np.full((len(rbox(0.0032, 0.0118, 0.0010, 3)), 1), a)], 1) for a in (ze - c, ze - c - 0.0010)], gi, True, (True, True), 35) for c in (0.0030, 0.0110)]
        return o
    k.part('habaki', habaki, metal=1, mirror=1, dens=1.1, cage=0.0010)

    # guard: small bronze cloud
    gl = spline([(0.0, 0.0175), (-0.0070, 0.0160), (-0.0100, 0.0105), (-0.0085, 0.0050), (-0.0105, 0.0), (-0.0085, -0.0055), (-0.0100, -0.0115), (-0.0070, -0.0165), (0.0, -0.0180), (0.0070, -0.0165), (0.0100, -0.0115), (0.0085, -0.0055), (0.0105, 0.0), (0.0085, 0.0050), (0.0100, 0.0105), (0.0070, 0.0160)], 6)
    k.sheet('guard', [gl[::4]], [gl], 0.0050, bg, 'trim', 'z', (0, 0, -0.0510), front=1, back=1, dens=1.1, bev=0.0012, seg=3, cage=0.0014)

    # ---------------------------------------------------------------- handle: rayskin-like paper core under a crossed silk wrap
    hz = [-0.0480, -0.0440, -0.0200, 0.0100, 0.0400, 0.0560, 0.0600]
    hw = [0.0084, 0.0090, 0.0084, 0.0088, 0.0092, 0.0094, 0.0090]
    hh = [0.0122, 0.0132, 0.0120, 0.0122, 0.0132, 0.0138, 0.0132]

    def core(x, y, z):
        w, h = np.interp(z, hz, hw), np.interp(z, hz, hh)
        return (np.sqrt((x / w) ** 2 + (y / h) ** 2) - 1) * np.minimum(w, h)

    def handle(hi):
        if not hi:
            zz = [-0.0480, -0.0330, -0.0120, 0.0100, 0.0320, 0.0500, 0.0600]
            return loft('han', [np.concatenate([ring(np.interp(z, hz, hw) + 0.0002, np.interp(z, hz, hh) + 0.0002, 2.0, 16), np.full((16, 1), z)], 1) for z in zz], None, True, (False, False), 60)
        r = [loft('core', [np.concatenate([ring(np.interp(z, hz, hw), np.interp(z, hz, hh), 2.0, 48), np.full((48, 1), z)], 1) for z in np.linspace(-0.0480, 0.0600, 60)], ray, True, (True, True), 60)]
        for s_ in (-1, 1):                                                          # gold blossoms peek out of the windows
            for z in (-0.0135, 0.0265):
                r.append(aim(turned('men', [(0.0034, 0), (0.0030, 0.0009), (0.0012, 0.0010), (0.0010, 0.0016), (0.0, 0.0018)], gi, 30, 'y', wob=lambda a_, q, h: q * (1 - 0.16 * (1 - np.abs(np.cos(a_ * 2.5))))), (s_, 0, 0), (s_ * (np.interp(z, hz, hw) - 0.0002), 0, z)))
        return r
    k.part('handle', handle, mirror=1, dens=0.72, cage=0.0022)
    for d in (-1, 1):
        for s_ in range(2):
            p, dd = F.wrap_path(core, (0, 0, -0.0462), (0, 0, 0.0580), (0, d * 1.0, 0), 4.5, 0.0021, n=96, a0=s_ * math.pi + math.pi / 2, sink=0.10)
            a = np.linspace(0, 4.5, len(p))
            F.outer_cord(k, 'cross%d%d' % (d, s_), p + dd * (0.0011 * (np.cos(a * 4 * math.pi + (0 if d > 0 else math.pi)) * 0.5 + 0.5))[:, None], dd, 'cord', None, 0.0021, 4)

    def ferrule(hi):
        r = []
        for z0, z1 in ((-0.0490, -0.0440),):
            s = [(z0, 1.12), (z0 - 0.0 + 0.0004, 1.20), (z1 - 0.0004, 1.20), (z1, 1.12)] if hi else [(z0, 1.19), (z1, 1.19)]
            r.append(loft('fe', [np.concatenate([ring(0.0088 * q, 0.0128 * q, 2.0, 40 if hi else 12), np.full((40 if hi else 12, 1), z)], 1) for z, q in s], gi if hi else None, True, (True, True), 40))
        return r
    k.part('ferrule', ferrule, metal=1, mirror=1, dens=0.9, cage=0.0010)

    def pommel(hi):
        s = [(0.0570, 1.10), (0.0576, 1.20), (0.0600, 1.20), (0.0606, 1.10), (0.0625, 1.10), (0.0631, 1.18), (0.0665, 1.16), (0.0695, 0.92), (0.0712, 0.60), (0.0718, 0.30)] if hi else [(0.0572, 1.18), (0.0660, 1.17), (0.0700, 0.86), (0.0718, 0.30)]
        n = 44 if hi else 12
        return loft('pom', [np.concatenate([ring(0.0094 * q, 0.0138 * q, 2.0, n), np.full((n, 1), z)], 1) for z, q in s], br if hi else None, True, (True, True), 45)
    k.part('pommel', pommel, metal=1, mirror=1, dens=1.1, cage=0.0014)
    k.part('ring', lambda hi: torus('ring', tuple(RG), 0.0064, 0.0016, 48 if hi else 12, 14 if hi else 5, br if hi else None, 'x'), metal=1, dens=0.9, cage=0.0010)

    # ---------------------------------------------------------------- folded paper charm on a cord
    c0 = RG + np.array([0, -0.0060, 0])
    k.cord('ccord', [c0 + [0, 0.0010, 0.0016], c0 + [0.0006, -0.0060, 0.0004], c0 + [-0.0004, -0.0140, -0.0002], c0 + [0, -0.0210, 0]], 'cord', 'Charm', 0.0014, 4, 2)
    k.cord('ccord2', [c0 + [0, 0.0010, -0.0016], c0 + [-0.0006, -0.0060, -0.0004], c0 + [0.0004, -0.0130, 0.0002], c0 + [0, -0.0200, 0]], 'cord', 'Charm', 0.0014, 4, 2)

    end = F.shide(k, 'charm', c0 + [0, -0.0150, 0], 'Charm', iv, 0.0100, 0.0100, 4, 1.0)
    tt = end + np.array([0, -0.0075, 0])
    k.nodes[-1]['pivot'] = tuple(float(x) for x in end + [0, -0.0040, 0])
    k.cord('tcord', [end + [0, -0.0030, 0], tt + [0, -0.0006, 0]], 'cord', 'CharmTail', 0.0014, 4, 2)
    F.add_tassel(k, 'tassel', tuple(tt), 0.036, 0.0046, 'red', 'CharmTail', 0.85)

    k.socket('Muzzle', (0, -0.0080, zt))
    k.socket('Sight', (0, 0.0200, -0.0500))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0, 0.0450))
    k.socket('Mag', (0, 0, 0))
    sway = lambda t, a, ax, lag=0.6: [('Charm', 'r', t, [W.quat(ax, x) for x in a]), ('CharmTail', 'r', t, [W.quat(ax, x * lag) for x in [0] + a[:-2] + [0]])]
    k.clip('Slash', 0.36, sway([0, 0.06, 0.12, 0.18, 0.25, 0.31, 0.36], [0, -46, 72, 38, -26, 9, 0], (0.75, 0, 0.66)))
    k.clip('Heavy', 0.62, sway([0, 0.10, 0.22, 0.30, 0.40, 0.52, 0.62], [0, 34, -78, 64, 26, -14, 0], (0.95, 0, 0.3)))
    k.clip('Fire', 0.36, sway([0, 0.06, 0.12, 0.18, 0.25, 0.31, 0.36], [0, -46, 72, 38, -26, 9, 0], (0.75, 0, 0.66)))
    k.clip('Reload', 0.60, sway([0, 0.12, 0.26, 0.40, 0.52, 0.60], [0, 22, -16, 9, -3, 0], (0.4, 0, 0.9)))
    k.clip('Idle', 3.2, sway([0, 0.6, 1.3, 2.0, 2.7, 3.2], [0, 6, -5, 4, -3, 0], (0.7, 0, 0.7)))
    k.fittings('blade blade2')
    k.paint('cross-10 cross-11 cross10 cross11')
    return k


# ================================================================== Toll

def toll():
    k = W.Kit('Toll', 512, pic='armb_toll')
    k.eye = (-0.17, 0.185, 0.34)
    HZ, HR, HL = -0.8650, 0.0850, 0.1500                                           # head: position, radius, half length
    zb = 0.3600
    clo = W.draw('to_cloud', 534, 52, lambda q: ([M.cloud(q, (33 + i * 66.75, 26), 54, 1 if i % 2 else -1, 2.3) for i in range(8)], q.stroke([(0, 3), (534, 3)], 1.4, raw=True), q.stroke([(0, 49), (534, 49)], 1.4, raw=True)), 7, lambda a: M.relief(a, 1.3, 7))
    pet = W.draw('to_petal', 534, 24, lambda q: M.petals(q, 0, 534, 2, 22, 30, 1, 1.2), 7, lambda a: M.relief(a, 0.9, 7))
    ax = (0.0, HZ)
    bz = W.gold('to_bronze', (0.47, 0.29, 0.13), tarnish=0.55, relief=lambda t: t.around(clo, 0, -0.026, ax, 'y').max(t.around(pet, 0, 0.113, ax, 'y')).max(t.around(pet, 0, -0.137, ax, 'y')), depth=0.0014, patina=VERDE, patina_amt=0.06, seed=61)
    br, gi = F.brass(17), F.gilt(18)
    iron = W.gold('to_iron', IRON, (0.030, 0.021, 0.016), tarnish=0.6, seed=62)

    def hardwood():
        """Old zelkova log: grain along y, long drying cracks, end grain with rings, crushed striking faces"""
        f = W.recolored('rough_wood', W.ph.tex('rough_wood', '1k'), (0.150, 0.082, 0.044), 1.35, 0.9)
        t = W.T('to_wood')
        p = t.p
        col = t.boxtex(f, 0.42, 'y', False, (0.1, 0.3))
        r = (t.x * t.x + (t.z - HZ) * (t.z - HZ)).sqrt()
        a = t.x.atan2(t.z - HZ)
        big, mid, fine = t.noise(p, 14, 5, 0.6, 0.5, 1), t.noise(p, 90, 5, 0.65, 0.3, 2), t.noise(p, 700, 3, 0.6, 0, 3)
        end = t.ny.abs().smooth(0.55, 0.80)
        pz = t.z - HZ - 0.0110                                                      # the pith lies off the middle, wide years follow narrow ones, late wood is a thin dark line
        rw = (t.x * t.x + pz * pz).sqrt() + (t.noise(p, 11, 3, 0.5, 0, 4) - 0.5) * 0.022 + (mid - 0.5) * 0.0022
        rings = (rw * 1080.0 + (rw * 223.0 + 0.7).sin() * 2.5 + (rw * 91.0 + 2.0).sin() * 1.7).sin() * 0.5 + 0.5
        rings = rings.smooth(0.35, 0.97) * (0.35 + t.noise(p, 34, 3, 0.6, 0.4, 14).smooth(0.36, 0.62) * 0.65)
        ec = t.mix((0.190, 0.108, 0.058), (0.078, 0.040, 0.021), rings * 0.80)
        ec = ec * (0.62 + mid * 0.76)
        crk = (((a * 4.5 + (t.noise(p, 26, 4, 0.6, 0.4, 5) - 0.5) * 3.2).sin().abs())).smooth(0.050, 0.012) * (t.noise(p, 9, 2, 0.5, 0, 6) + r * 2.0).smooth(0.52, 0.62)
        crush = (t.noise(p, 55, 5, 0.7, 1.0, 7) * 0.7 + r * 5.5).smooth(0.70, 0.95) * end
        ec = t.mix(ec, (0.30, 0.205, 0.125), crush * 0.6)
        ec = t.mix(ec, (0.020, 0.012, 0.008), crk * 0.95)
        lc = (((a * 13.0 + (t.noise(p * (1.0, 0.22, 1.0), 40, 4, 0.6, 0.3, 8) - 0.5) * 4.6).sin().abs()).smooth(0.060, 0.012)) * t.noise(p * (1.0, 0.35, 1.0), 16, 3, 0.5, 0, 9).smooth(0.52, 0.60)
        sc = t.mix(col * (0.66 + mid * 0.68), (0.030, 0.018, 0.012), lc * 0.92)
        sc = t.mix(sc, sc * 0.45, (big - 0.45).smooth(0.0, 0.25) * 0.6)
        c = t.mix(sc, ec, end)
        e = t.convex(0.0060)
        c = t.mix(c, (0.33, 0.225, 0.135), (e + (mid - 0.5) * 1.2 - 0.45).smooth(0.0, 0.5) * 0.55)
        o = t.ao(0.010)
        c = t.mix(c, (0.022, 0.014, 0.010), (1.0 - o).smooth(0.25, 1.0) * 0.8)
        h = (mid - 0.5) * 0.0007 - (lc * (1.0 - end) + crk * end) * 0.0022 + (crush * (mid - 0.5)) * 0.0030 + rings * end * 0.00025 + (fine - 0.5) * 0.0001
        return t.done(c, 0.58 + (mid - 0.5) * 0.25 + crush * 0.12, 0.0, h)
    hwd = hardwood()

    bnd = W.draw('to_band', 104, 44, lambda q: (M.fret(q, 0, 104, 16.6, 27.4, 10, 1.0), [q.stroke([(0, y), (104, y)], w, raw=True) for y, w in ((2.6, 1.9), (6.2, 0.6), (13.8, 0.6), (30.2, 0.6), (37.8, 0.6), (41.4, 1.9))]), 9, lambda a: M.speckle(a, 6, 0.2))

    def ash():
        """Ash pole darkened by hands, with a vermilion lacquer band and gilt key pattern (the picture repeats every 0.3 m)"""
        f = W.recolored('ash_veneer', W.ph.tex('ash_veneer', '1k'), (0.335, 0.205, 0.105), 1.45, 1.0)
        t = W.T('to_ash')
        p = t.p
        col = t.boxtex(f, 0.36, 'z', False, (0.2, 0.1))
        big, mid = t.noise(p, 12, 5, 0.6, 0.5, 11), t.noise(p, 110, 5, 0.65, 0.3, 12)
        g = t.noise(t.vec(t.x * 1300, t.y * 1300, t.z * 26), 1.0, 3, 0.6, 0, 13)
        col = col * (0.62 + g * 0.74)
        e = (t.z - (zb - 0.3)).smooth(0.0, 0.040) * (zb - t.z).smooth(0.0, 0.040)       # the hand marks fade to one tone at both ends, so the lengths join without a step
        col = t.mix(col, (0.135, 0.070, 0.034), t.mix(0.22, (big * 0.6 + mid * 0.4).smooth(0.48, 0.72), e) * 0.72)
        d = t.noise(p, 210, 4, 0.7, 0.6, 14).smooth(0.66, 0.74) * e
        col = t.mix(col, (0.055, 0.030, 0.018), d * 0.7)
        o = t.ao(0.008)
        col = t.mix(col, (0.030, 0.018, 0.011), (1.0 - o).smooth(0.25, 1.0) * 0.8)
        rough = 0.38 + (mid - 0.5) * 0.22 + d * 0.15
        h = (g - 0.5) * 0.00018 - d * 0.0003 + (big - 0.5) * 0.0006
        m = (t.z - 0.2005).smooth(-0.0002, 0.0002) * (0.2435 - t.z).smooth(-0.0002, 0.0002)
        nick = t.noise(p, 190, 5, 0.7, 0.6, 15).smooth(0.60, 0.66)
        lac = t.mix(t.mix(tuple(np.array(W.RED) * 1.1), W.REDDK, (mid * 0.6 + big * 0.4).smooth(0.48, 0.70) * 0.7), (0.026, 0.016, 0.011), nick * 0.85)
        col = t.mix(col, lac, m)
        rough = t.mix(rough, 0.22 + (mid - 0.5) * 0.16 + nick * 0.25, m)
        h = t.mix(h, nick * -0.00012 + 0.00035, m)
        col, rough, h, _ = W.gild(t, col, rough, h, t.around(bnd, 0, -0.2440), 61, wear=0.50)
        return t.done(col, rough, 0.0, h)
    asm = ash()
    F.cord_strip(k, 'cord', 'indigo', 0.0032)
    F.cord_strip(k, 'thick', 'indigo', 0.0055, 'twist', 2.6, turns=1)
    k.trim('trim', br, 0.005, 0.030)
    k.node('Tassel', (0, -0.0150, zb + 0.0080))
    k.node('Knot', (0, -0.0170, HZ + HR + 0.0230))

    # ---------------------------------------------------------------- shaft: four equal lengths share one picture, each turned a little
    SR, SL = 0.0165, 0.3000

    def shaft(hi):
        z = np.linspace(zb, zb - SL, 90) if hi else [zb, zb - SL * 0.5, zb - SL]
        n = 48 if hi else 10
        a = np.arange(n) / n * 2 * np.pi
        R = []
        for i, q in enumerate(z):
            r = np.full(n, SR + (0.0002 if not hi else 0.0))
            if hi:                                                                   # hand-planed facets
                r = r * (1 - 0.018 * (1 - np.abs(np.cos(a * 5 + 0.2 * math.sin(q * 21)))) - 0.006 * np.sin(q * 41 + a))
            R.append(np.stack([-np.sin(a) * r, np.cos(a) * r, np.full(n, q)], 1))
        return loft('shaft', R, asm if hi else None, True, (False, False), 60)
    k.part('shaft', shaft, dens=0.92, cage=0.0022, alone=True, copies=[lambda q, i=i: copy_of(d=(0, 0, -SL * i))(copy_of(axis='z', deg=137.0 * i)(q)) for i in (1, 2, 3)])

    # cord grips: wound sleeve, baked once and repeated
    GL = 0.0560

    def wrapf(hi):
        z0 = 0.1240
        if not hi:
            return turned('sl', [(SR + 0.0052, -z0), (SR + 0.0052, -z0 + GL)], None, 12, 'z', smooth=70)
        n = int(round(GL / 0.0062))
        r = []
        t = np.linspace(-1.5, n + 1.5, (n + 3) * 40)
        p = np.stack([-np.sin(t * 2 * np.pi) * (SR + 0.0026), np.cos(t * 2 * np.pi) * (SR + 0.0026), z0 - t * GL / n], 1)
        r.append(rope('gw', p, 0.0032, F.silk('indigo'), 'braid', seg=8, step=0.0012))
        r.append(turned('gc', [(SR + 0.0012, -z0 - 0.02), (SR + 0.0012, -z0 + GL + 0.02)], F.silk('black'), 40, 'z'))
        return r
    k.part('sleeve', wrapf, dens=1.0, cage=0.0022, copies=[copy_of(d=(0, 0, -GL)), copy_of(d=(0, 0, -GL * 2)), copy_of(d=(0, 0, -0.3300)), copy_of(d=(0, 0, -0.3300 - GL)), copy_of(d=(0, 0, -0.3300 - GL * 2))])

    def collar(hi):
        z0 = 0.1240 + 0.0040
        p = [(SR, 0.0), (SR + 0.0058, 0.0004), (SR + 0.0070, 0.0016), (SR + 0.0070, 0.0050), (SR + 0.0058, 0.0062), (SR + 0.0050, 0.0072), (SR, 0.0076)]
        return turned('col', [(a, b - z0) for a, b in (p if hi else [p[0], p[2], p[3], p[6]])], br if hi else None, 64 if hi else 12, 'z', smooth=45)
    k.part('collar', collar, metal=1, dens=0.85, cage=0.0014, copies=[copy_of(d=(0, 0, q)) for q in (-GL * 3 - 0.0045, -0.3300, -0.3300 - GL * 3 - 0.0045)])

    def buttc(hi):
        p = [(0.0, zb + 0.0110), (0.0060, zb + 0.0105), (0.0160, zb + 0.0080), (0.0196, zb + 0.0040), (0.0200, zb + 0.0), (0.0190, zb - 0.0030), (0.0190, zb - 0.0220), (0.0202, zb - 0.0240), (0.0202, zb - 0.0290), (0.0186, zb - 0.0310), (SR, zb - 0.0312)]
        q = [p[0], p[2], p[4], p[6], p[8], p[10]]
        return turned('butt', [(a, -b) for a, b in (p if hi else q)], br if hi else None, 64 if hi else 12, 'z', r=0.0006 if hi else None, smooth=45)
    k.part('butt', buttc, metal=1, mirror=1, dens=0.95, cage=0.0018)
    k.part('eyering', lambda hi: torus('er', (0, -0.0110, zb + 0.0120), 0.0078, 0.0019, 48 if hi else 11, 14 if hi else 5, br if hi else None, 'x'), metal=1, dens=0.8, cage=0.0010)
    F.add_tassel(k, 'tassel', (0, -0.0330, zb + 0.0140), 0.085, 0.0095, 'red', 'Tassel', 0.62)
    k.cord('tcord', [(0, -0.0165, zb + 0.0120), (0.001, -0.0250, zb + 0.0140), (0, -0.0328, zb + 0.0140)], 'cord', 'Tassel', 0.0024, 4, 2)

    # ---------------------------------------------------------------- head: a quarter is modelled, mirrored twice
    def flipy(q):
        r = dict(q, first=False)
        g = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
        s = np.array([1, -1.0, 1])
        r['pos'], r['nrm'] = (q['pos'] * s)[g], (q['nrm'] * s)[g]
        r['uv'] = q['uv'][g] if q.get('uv') is not None else None
        if q.get('tan') is not None:
            r['tan'] = (q['tan'] * np.append(s, -1))[g]
        return r

    def barrel_r(y):
        u = np.abs(y) / HL
        return HR * (1.0 + 0.035 * (1 - u ** 2)) + 0.0030 * np.clip((u - 0.955) / 0.045, 0, 1) ** 2

    def head(hi):
        if hi:
            y = np.concatenate([np.linspace(-0.030, 0.1435, 90), 0.1435 + 0.0065 * np.sin(np.linspace(0, math.pi / 2, 10))[1:]])
            rr = barrel_r(y)
            k_ = y > 0.1435
            rr[k_] = barrel_r(0.1435) - 0.0065 * (1 - np.cos(np.linspace(0, math.pi / 2, 10)[1:]))
            rng = np.random.default_rng(3)
            ph_ = rng.uniform(0, 6.28, 9)

            def wob(a, q, h):
                e = np.clip((h - 0.125) / 0.025, 0, 1)
                s = sum(math.sin(ph_[i]) * np.sin(a * (3 + 2 * i) + ph_[i]) for i in range(9))
                return q * (1 + 0.004 * np.sin(a * 7 + 1) + 0.010 * e * s / 2)
            p = list(zip(rr, y)) + [(q, 0.1500 - 0.0016 * (1 - (q / HR) ** 2)) for q in (0.070, 0.050, 0.030, 0.012, 0.0)]
            return turned('head', p, hwd, 120, 'y', (0, 0, HZ), wob=wob, smooth=50)
        a = np.radians(np.linspace(0, 180, 14))
        R = []
        for y, r in ((0.0, barrel_r(0.0)), (0.085, barrel_r(0.085)), (0.140, barrel_r(0.140)), (0.1482, barrel_r(0.148) - 0.0045), (0.1500, HR - 0.0105), (0.1490, 0.0)):
            R.append(np.stack([-np.sin(a) * r, np.full(len(a), y), HZ - np.cos(a) * r], 1))
        o = loft('head', R, None, False, (False, False), 40)
        return o
    k.part('head', head, dens=0.62, cage=0.0060, copies=[mirrored, flipy, lambda q: flipy(mirrored(q))])

    def hoop(hi, y0, h):
        rr = float(barrel_r(y0)) + 0.0004
        if hi:
            p = [(rr - 0.001, y0 - h), (rr + 0.0034, y0 - h), (rr + 0.0046, y0 - h + 0.0012), (rr + 0.0046, y0 - h + 0.0040), (rr + 0.0036, y0 - h + 0.0050), (rr + 0.0036, y0 + h - 0.0050), (rr + 0.0046, y0 + h - 0.0040), (rr + 0.0046, y0 + h - 0.0012), (rr + 0.0034, y0 + h), (rr - 0.001, y0 + h)]
            return [turned('hoop', p, bz, 160, 'y', (0, 0, HZ), r=0.0006, smooth=45)]
        a = np.radians(np.linspace(0, 180, 14))
        R = [np.stack([-np.sin(a) * r_, np.full(len(a), y), HZ - np.cos(a) * r_], 1) for y, r_ in ((y0 - h, rr - 0.0012), (y0 - h, rr + 0.0042), (y0 + h, rr + 0.0042), (y0 + h, rr - 0.0012))]
        return loft('hoop', R, None, False, (False, False), 40)
    k.part('hoop0', lambda hi: hoop(hi, 0.0, 0.0265), metal=1, dens=0.62, cage=0.0060, copies=[mirrored])
    k.part('hoop1', lambda hi: hoop(hi, 0.1230, 0.0135), metal=1, dens=0.62, cage=0.0060, copies=[mirrored, flipy, lambda q: flipy(mirrored(q))])

    # domed studs, one picture for all
    def studs():
        for y0, h, rv in ((0.0, 0.0265, 8), (0.1230, 0.0135, 12), (-0.1230, 0.0135, 12)):
            for i in range(rv):
                t = (i + 0.5) / rv * 2 * math.pi
                for yy in ((y0,) if h < 0.02 else (y0 - h + 0.0085, y0 + h - 0.0085)):
                    yield math.degrees(t), yy, float(barrel_r(y0)) + 0.0036
    st = list(studs())
    d0 = np.array([math.sin(math.radians(st[0][0])), 0, math.cos(math.radians(st[0][0]))])
    SP = [(0.0054, -0.0012), (0.0054, 0.0008), (0.0041, 0.0030), (0.0020, 0.0043), (0.0, 0.0046)]
    k.part('stud', lambda hi: aim(turned('riv', SP if hi else [SP[0], SP[1], SP[2], SP[4]], gi if hi else None, 28 if hi else 7, 'y', smooth=70), d0, d0 * st[0][2] + [0, st[0][1], HZ]), metal=1, dens=1.3, cage=0.0012,
           copies=[lambda q, a=a, y=y, r=r: copy_of(axis='y', deg=a - st[0][0], at=(0, 0, HZ))(copy_of(d=d0 * (r - st[0][2]) + [0, y - st[0][1], 0])(q)) for a, y, r in st[1:]])

    # shaft end in front of the head with wedge and cap; socket sleeve behind it, thick cord lashing
    def sleeve(hi):
        z = HZ + HR
        p = [(0.0310, z - 0.0060), (0.0318, z - 0.0020), (0.0318, z + 0.0050), (0.0290, z + 0.0070), (0.0262, z + 0.0085), (0.0246, z + 0.0360), (0.0262, z + 0.0380), (0.0262, z + 0.0440), (0.0244, z + 0.0460), (SR, z + 0.0465)]
        q = [p[0], p[2], p[4], p[5], p[7], p[9]]
        return turned('sls', [(a, -b) for a, b in (p if hi else q)][::-1], bz if hi else None, 72 if hi else 14, 'z', r=0.0006 if hi else None, smooth=45)
    k.part('socketring', sleeve, metal=1, mirror=1, dens=0.75, cage=0.0020)

    def nose(hi):
        z = HZ - HR - 0.0030
        p = [(0.0260, z + 0.0090), (0.0262, z + 0.0020), (0.0240, z - 0.0010), (0.0205, z - 0.0020), (0.0200, z - 0.0120), (0.0180, z - 0.0150), (0.0100, z - 0.0170), (0.0, z - 0.0174)]
        q = [p[0], p[1], p[3], p[4], p[6], p[7]]
        return turned('nose', [(a, -b) for a, b in (p if hi else q)], br if hi else None, 64 if hi else 12, 'z', r=0.0006 if hi else None, smooth=45)
    k.part('nose', nose, metal=1, mirror=1, dens=0.6, cage=0.0018)
    # lashing: two rings around the head, each of a left and a right strand
    for i, s in enumerate((-1, 1)):
        for j, o in enumerate((-1, 1)):
            a = np.linspace(-0.02, math.pi + 0.02, 33)                             # left and right strand meet above and below nose and sleeve
            y = o * (0.0400 - 0.0270 * np.sin(a))
            fr = barrel_r(y) + 0.0046 + 0.0046 * (1 - np.clip((np.abs(y) - 0.0245) / 0.006, 0, 1))
            p = np.stack([s * np.sin(a) * fr, y, HZ + np.cos(a) * fr], 1)
            d = np.stack([s * np.sin(a), 0 * a, np.cos(a)], 1)
            F.outer_cord(k, 'lash%d%d' % (i, j), p, d, 'thick', None, 0.0055, 1, seg=3)
    F.flower_knot(k, 'knot', (0, -0.0350, HZ + HR + 0.0225), 0.0230, 'indigo', 'Knot', 'z', 1, 0.0026, dens=0.8)
    F.add_tassel(k, 'tassel2', (0, -0.0580, HZ + HR + 0.0245), 0.075, 0.0085, 'indigo', 'Knot', 0.55)

    k.socket('Muzzle', (0, 0, HZ))
    k.socket('Sight', (0, 0.0600, -0.2000))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0, -0.2900))
    k.socket('Mag', (0, 0, HZ))
    k.socket('Strike', (0, -0.1500, HZ))
    sw = lambda t, a, b, ax: [('Tassel', 'r', t, [W.quat(ax, x) for x in a]), ('Knot', 'r', t, [W.quat(ax, x) for x in b])]
    k.clip('Slash', 1.1, sw([0, 0.14, 0.28, 0.40, 0.56, 0.80, 1.1], [0, 30, -64, 36, -18, 8, 0], [0, 5, -78, 6, -34, 5, 0], (1, 0, 0.35)))      # the tassel at the head bounces off it
    k.clip('Heavy', 1.4, sw([0, 0.30, 0.46, 0.60, 0.80, 1.10, 1.4], [0, 44, -84, 46, -22, 9, 0], [0, 6, -94, 7, -42, 6, 0], (1, 0, 0.15)))
    k.clip('Fire', 1.1, sw([0, 0.14, 0.28, 0.40, 0.56, 0.80, 1.1], [0, 30, -64, 36, -18, 8, 0], [0, 5, -78, 6, -34, 5, 0], (1, 0, 0.35)))
    k.clip('Reload', 0.8, sw([0, 0.16, 0.36, 0.56, 0.70, 0.8], [0, 14, -10, 6, -2, 0], [0, 5, -16, 5, -6, 0], (0.8, 0, 0.6)))
    k.clip('Idle', 4.0, sw([0, 0.8, 1.7, 2.6, 3.4, 4.0], [0, 5, -3, 4, -4, 0], [0, 4, -3, 3, -3, 0], (1, 0, 0.4)))
    k.fittings()
    k.paint('head', lambda p, n: (np.abs(n[:, 1]) < 0.7) * 1.0)                             # lacquer on the sides, the struck ends stay bare wood
    return k
