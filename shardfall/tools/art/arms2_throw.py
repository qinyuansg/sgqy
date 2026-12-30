"""Throwables and the tea gourd: Firecracker, SoulBell, TeaGourd, PaperEcho. All four share one picture."""
import math
import numpy as np
from ff import geo
import ff_motif as M
import ff_prop as W
from ff_prop import BRONZE, GOLD, copy_of, dome, loft, mirrored, obj, resample, ring, rope, rounded, spline, tube, turned
import arms2_fit as F
from arms2_bows import torus
from arms2_guns import VERDE, aim


def flipped(axis):
    """Copy of a piece mirrored through the plane axis = 0"""
    i = 'xyz'.index(axis)

    def f(q):
        s = np.ones(3)
        s[i] = -1
        g = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
        r = dict(q, first=False, pos=(q['pos'] * s)[g], nrm=(q['nrm'] * s)[g])
        if q.get('uv') is not None:
            r['uv'] = q['uv'][g]
        if q.get('tan') is not None:
            r['tan'] = (q['tan'] * np.append(s, -1))[g]
        return r
    return f


def throwables():
    k = W.Kit('Throwables', 512, pic='armb_throw')
    k.eye = (-0.10, 0.16, 0.34)
    F.cord_strip(k, 'hemp', 'saffron', 0.0016, 'twist', 2.6, turns=1)
    F.cord_strip(k, 'violet', 'violet', 0.0024, 'twist', 2.4, turns=1)
    F.cord_strip(k, 'red', 'red', 0.0022, 'twist', 2.4, turns=1)
    firecracker(k)
    soulbell(k)
    teagourd(k)
    paperecho(k)
    return k


# ================================================================== Firecracker

def firecracker(k):
    k.model('Firecracker')
    R, r, H = 0.0196, 0.0099, 0.0840                                               # ring of crackers, cracker radius, height
    y0 = -0.0390
    prn = W.draw('fk_print', 62, 84, lambda q: (M.fret(q, 0, 62, 70, 76, 7, 0.7), M.fret(q, 0, 62, 8, 14, 7, 0.7), M.cloud(q, (16, 42), 24, 1, 1.0), M.blossom(q, (46, 47), 8.0, 0.4), M.bud(q, (36, 32), 3.4, 1.0), M.bud(q, (56, 30), 3.0, 0.2)), 9,
                 lambda a: M.speckle(a, 12, 0.25))
    pap = W.paper('fk_paper', base=(0.36, 0.027, 0.019), art=[lambda t: t.around(prn, 0, y0, (0, -R), 'y')], fleck=0.45, stain=0.75, rough=0.60, seed=21, crease=2.4)
    clay = W.plain('fk_clay', (0.16, 0.105, 0.068), 0.92)
    gb = W.gold('fk_band', (0.72, 0.46, 0.16), tarnish=0.45, polish=0.32, dents=0.0008, scale=1.4, seed=22)
    bam = W.bamboo('fk_bamboo', (0.36, 0.235, 0.105), nodes=(-0.0560, 0.0480), axis='y', smoke=0.55, seed=6)

    def roll():
        """End of a rolled tube: the layers show as a spiral"""
        t = W.T('fk_roll')
        a = t.x.atan2(t.z + R)
        q = (t.x * t.x + (t.z + R) * (t.z + R)).sqrt()
        l = ((q * 8200.0 + a) + (t.noise(t.p, 300, 3, 0.6, 0, 1) - 0.5) * 2.6).sin() * 0.5 + 0.5
        c = t.mix((0.44, 0.27, 0.17), (0.17, 0.032, 0.022), l.smooth(0.35, 0.75))
        return t.done(c * (0.70 + t.noise(t.p, 900, 3, 0.6, 0, 2) * 0.6), 0.85, 0.0, l * 0.00022)
    rol = roll()

    def tubef(hi):
        c = (0, y0, -R)
        if not hi:
            return turned('ck', [(0.0, H - 0.0022), (r - 0.0016, H - 0.0010), (r, H - 0.0022), (r, 0.0016), (r - 0.0016, 0.0), (0.0, 0.0010)][::-1], None, 9, 'y', c, smooth=50)
        o = [turned('ck', [(r - 0.0020, 0.0006), (r - 0.0006, 0.0), (r, 0.0008), (r, 0.004), (r * 1.004, H * 0.5), (r, H - 0.004), (r, H - 0.0008), (r - 0.0006, H), (r - 0.0020, H - 0.0006)], pap, 60, 'y', c, smooth=60,
                    wob=lambda a, q, h: q * (1 + 0.010 * np.sin(a * 2 + h * 60) + 0.006 * np.sin(a * 5 - h * 130)) + 0.00022 * (np.mod(a / (2 * np.pi) + 0.1, 1) > 0.55))]
        for y, s in ((0.0008, -1), (H - 0.0008, 1)):
            e = turned('end', [(r - 0.0014, y), (r - 0.0044, y - s * 0.0007)][::s], rol, 48, 'y', c, smooth=60)
            geo.fix_outside(e)
            o += [e, turned('plug', ([(0.0, y + s * 0.0002), (0.0035, y - s * 0.0002), (r - 0.0042, y - s * 0.0012)][::-s]), clay, 40, 'y', c, smooth=60, wob=lambda a, q, h: q * (1 + 0.04 * np.sin(a * 7)))]
        for y in (0.0150, H - 0.0180):
            o.append(turned('band', [(r + 0.0002, y), (r + 0.00055, y + 0.0002), (r + 0.00055, y + 0.0032), (r + 0.0002, y + 0.0034)], gb, 56, 'y', c, smooth=30))
        return o
    dy = (0, 0.0022, -0.0016, 0.0009, -0.0024, 0.0016)
    k.part('cracker', tubef, dens=1.6, cage=0.0014, copies=[lambda q, i=i: copy_of(axis='y', deg=60.0 * i, d=(0, dy[i], 0))(copy_of(axis='y', deg=(0, 140, 65, 200, 110, 170)[i], at=(0, 0, -R))(q)) for i in range(1, 6)])

    def core(hi):
        p = [(0.0, -0.0762), (0.0070, -0.0760), (0.0086, -0.0750), (0.0090, -0.0735), (0.0090, -0.0590), (0.0099, -0.0572), (0.0094, -0.0556), (0.0099, -0.0540), (0.0092, -0.0520), (0.0090, -0.0300), (0.0090, 0.0450), (0.0100, 0.0470), (0.0094, 0.0490), (0.0100, 0.0508), (0.0090, 0.0530),
             (0.0088, 0.0590), (0.0070, 0.0596), (0.0064, 0.0560), (0.0, 0.0555)]
        q = [p[0], p[3], p[4], p[5], p[9], p[10], p[13], p[15], p[16], p[17], p[18]]
        return turned('core', p, bam, 48, 'y', smooth=50) if hi else turned('core', q, None, 5, 'y', smooth=50, arc=(-90, 90))
    k.part('core', core, dens=0.85, cage=0.0016, fold=True)

    # two bindings of three turns each
    c30, D = math.radians(30), R * math.cos(math.radians(30)) + r
    ph0 = math.atan2(r * math.sin(c30), R + r * math.cos(c30))

    def hull(a):
        """Outline of the bundle in direction a"""
        f = np.abs((a + c30) % (2 * c30) - c30)
        return np.where(f < ph0, R * np.cos(f) + np.sqrt(np.maximum(r * r - (R * np.sin(f)) ** 2, 0)), D / np.cos(c30 - f))
    for y in (y0 + 0.0250, y0 + 0.0560):
        a = np.linspace(0.3, 0.3 + 2 * np.pi * 3, 3 * 48 + 1)
        d = np.stack([np.sin(a), 0 * a, -np.cos(a)], 1)
        p = d * (hull(a) + 0.0013)[:, None]
        p[:, 1] = y + (a - a[0]) / (2 * np.pi) * 0.0031 - 0.0045 + 0.0004 * np.sin(a * 1.7 + y * 300)
        F.outer_cord(k, 'bind%.3f' % y, p, d, 'hemp', None, 0.0016, 1, seg=2)
    # fuses: six thin ones gather at the top and twist into one
    k.node('Fuse', (0, 0.0560, 0))
    top = y0 + H
    for i in range(6):
        a = math.radians(60 * i)
        s, c = math.sin(a), -math.cos(a)
        k.cord('fuse%d' % i, [(s * R, top + dy[i] - 0.001, c * R), (s * R * 0.95, top + 0.0055, c * R * 0.95), (s * R * 0.50, 0.0600 + 0.0015 * (i % 3), c * R * 0.50), (s * 0.0016, 0.0660, c * 0.0016)], 'hemp', None, 0.00095, 4, 1)
    k.cord('mainfuse', [(0, 0.0640, 0), (0.0010, 0.0720, 0.0004), (0.0040, 0.0790, 0.0030), (0.0095, 0.0835, 0.0060), (0.0150, 0.0820, 0.0075)], 'hemp', 'Fuse', 0.0017, 5, 2)
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, -0.0640, 0))
    k.socket('Sight', (0, 0.0860, 0))
    k.socket('Mag', (0, 0, 0))
    k.socket('Flame', (0.0155, 0.0818, 0.0077), 'Fuse')
    k.clip('Idle', 2.6, [('Fuse', 'r', [0, 0.6, 1.3, 2.0, 2.6], W.rot((1, 0, 0.6), [0, 3.5, -2.5, 2, 0]))])
    k.clip('Fire', 0.60, [('Fuse', 'r', [0, 0.10, 0.22, 0.34, 0.48, 0.60], W.rot((1, 0, 0.3), [0, 14, -20, 10, -4, 0]))])


# ================================================================== SoulBell

def soulbell(k):
    k.model('SoulBell')
    yt, yb = -0.0200, -0.0900
    pet = W.draw('sb_petal', 226, 26, lambda q: M.petals(q, 0, 226, 1, 25, 12, 2, 0.9), 9, lambda a: M.relief(a, 0.8, 9))
    clo = W.draw('sb_cloud', 226, 24, lambda q: ([M.cloud(q, (18.8 + i * 37.67, 12), 31, 1 if i % 2 else -1, 1.4) for i in range(6)], q.stroke([(0, 1.0), (226, 1.0)], 0.8, raw=True), q.stroke([(0, 23), (226, 23)], 0.8, raw=True)), 9, lambda a: M.relief(a, 0.8, 9))
    lip = W.draw('sb_lip', 226, 10, lambda q: (M.fret(q, 0, 226, 2, 8, 24, 0.9), q.stroke([(0, 0.6), (226, 0.6)], 0.6, raw=True), q.stroke([(0, 9.4), (226, 9.4)], 0.6, raw=True)), 9, lambda a: M.relief(a, 0.5, 9))
    bz = W.gold('sb_bronze', (0.50, 0.315, 0.135), tarnish=0.55, relief=lambda t: t.around(pet, 0, -0.0500, axis='y').max(t.around(clo, 1 / 12, -0.0760, axis='y')).max(t.around(lip, 0, -0.0880, axis='y')), depth=0.0011, patina=VERDE, patina_amt=0.10, seed=71)
    inn = W.gold('sb_inner', (0.70, 0.46, 0.18), tarnish=0.55, dents=0.0007, scale=1.3, seed=72)
    gi = F.gilt(19)
    ebo = W.wood('sb_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, grain='y', seed=6)
    out = [(0.0, yt + 0.0030), (0.0085, yt + 0.0030), (0.0150, yt + 0.0012), (0.0215, yt - 0.0030), (0.0255, yt - 0.0090), (0.0272, yt - 0.0160), (0.0276, yt - 0.0290), (0.0282, yt - 0.0305), (0.0288, yt - 0.0290 - 0.0030), (0.0288, yt - 0.0345), (0.0296, yt - 0.0360), (0.0310, yt - 0.0480), (0.0335, yt - 0.0570),
           (0.0362, yt - 0.0640), (0.0374, yt - 0.0685), (0.0370, yb)]
    out = [(a, b) for a, b in out]

    def wav(a, q, h):
        e = np.clip((yt - 0.040 - h) / 0.030, 0, 1) ** 2
        return q * (1 + 0.040 * e * np.cos(a * 8))

    def bell(hi):
        if hi:
            return turned('bell', out[::-1], bz, 144, 'y', wob=wav, smooth=60)
        return turned('bell', [out[i] for i in (15, 14, 12, 11, 8, 5, 3, 2, 0)], None, 20, 'y', wob=wav, smooth=60, arc=(-90, 90), gores=2)
    k.part('bell', bell, metal=1, dens=0.95, cage=0.0030, fold=True, skip='sknot tcord stassel_cap stassel')

    def inside(hi):
        p = [(0.0370, yb), (0.0350, yb - 0.0004), (0.0338, yb + 0.0020), (0.0300, yb + 0.0150), (0.0258, yb + 0.0400), (0.0205, yb + 0.0560), (0.0, yb + 0.0610)]
        p = p if hi else [p[0], p[2], p[3], p[5], p[6]]
        o = turned('ins', p, inn, 96, 'y', wob=wav, smooth=60) if hi else turned('ins', p, None, 20, 'y', wob=wav, smooth=60, arc=(-90, 90), gores=2)
        me = o.data
        if sum(f.normal.z * f.area for f in me.polygons) > 0:                       # seen from below
            me.flip_normals()
        geo.shade(o, 60)
        return o
    k.part('inside', inside, metal=1, dens=0.62, cage=0.0030, fold=True)

    def handle(hi):
        p = [(0.0, 0.0300), (0.0050, 0.0298), (0.0078, 0.0280), (0.0084, 0.0258), (0.0062, 0.0238), (0.0068, 0.0222), (0.0080, 0.0205), (0.0092, 0.0120), (0.0094, 0.0040), (0.0082, -0.0060), (0.0066, -0.0098), (0.0072, -0.0115), (0.0108, -0.0135), (0.0112, -0.0158), (0.0092, -0.0172), (0.0104, -0.0182), (0.0104, -0.0196)]
        q = [p[0], p[2], p[4], p[7], p[8], p[10], p[12], p[13], p[16]]
        return (turned('hdl', p[::-1], None, 56, 'y', smooth=50) if hi else turned('hdl', q[::-1], None, 5, 'y', smooth=50, arc=(-90, 90))), p
    def handlef(hi):
        o, p = handle(hi)
        if not hi:
            return o
        o.data.materials.append(ebo)
        o.data.materials.append(gi)
        for f in o.data.polygons:                                                   # brass caps on both ends of the ebony
            y = f.center.z
            f.material_index = 1 if y > 0.0212 or y < -0.0104 else 0
        return [o]
    k.part('handle', handlef, metal=lambda p, n: ((p[:, 1] > 0.0212) | (p[:, 1] < -0.0104)).astype(np.float32), dens=1.0, cage=0.0016, fold=True)
    for i, y in enumerate((0.0128, 0.0010)):
        a = np.linspace(0, 2 * np.pi * 2.5, 73)
        rr = np.interp(y, [-0.0060, 0.0040, 0.0120, 0.0205], [0.0082, 0.0094, 0.0092, 0.0080])
        d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        p = d * (rr + 0.0011)
        p[:, 1] = y + a / (2 * np.pi) * 0.0027
        F.outer_cord(k, 'wrap%d' % i, p, d, 'violet', None, 0.00145, 2, seg=2)

    # clapper: gold ball on a cord, as in the bell cannon
    k.node('Clapper', (0, yt - 0.0110, 0))
    k.cord('ccord', [(0, yt - 0.0070, 0), (0.0003, yt - 0.0300, 0), (0, yt - 0.0480, 0)], 'red', 'Clapper', 0.0014, 4, 1)

    def ball(hi):
        y = yt - 0.0540
        p = [(0.0, y + 0.0088), (0.0024, y + 0.0086), (0.0030, y + 0.0070), (0.0052, y + 0.0056), (0.0074, y + 0.0014), (0.0080, y + 0.0006), (0.0080, y - 0.0006), (0.0074, y - 0.0014), (0.0050, y - 0.0058), (0.0024, y - 0.0074), (0.0, y - 0.0078)]
        q = [p[0], p[2], p[3], p[5], p[8], p[10]]
        return turned('ball', p[::-1], inn, 40, 'y', smooth=60) if hi else turned('ball', q[::-1], None, 5, 'y', smooth=60, arc=(-90, 90))
    k.part('ball', ball, 'Clapper', metal=1, dens=0.75, cage=0.0014, fold=True)
    # silk loop and tassel
    k.node('Loop', (0, 0.0290, 0))
    k.cord('loop', [(0.0020, 0.0280, 0), (0.0110, 0.0390, 0.0010), (0.0120, 0.0500, 0.0010), (0.0, 0.0560, 0), (-0.0120, 0.0500, -0.0010), (-0.0110, 0.0390, -0.0010), (-0.0020, 0.0280, 0)], 'violet', 'Loop', 0.0024, 4, 3)
    F.flower_knot(k, 'sknot', (0, 0.0345, 0.0052), 0.0105, 'violet', 'Loop', 'z', 1, 0.0014, dens=1.7, kind='twist', blunt=True)
    k.node('Tassel', (-0.0100, 0.0335, 0.0050), 'Loop')
    k.cord('tcord', [(-0.0040, 0.0350, 0.0052), (-0.0130, 0.0350, 0.0068), (-0.0170, 0.0270, 0.0085), (-0.0172, 0.0205, 0.0090)], 'violet', 'Tassel', 0.0014, 4, 2)
    F.add_tassel(k, 'stassel', (-0.0172, 0.0210, 0.0090), 0.034, 0.0045, 'violet', 'Tassel', 1.0, n=80)
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0450, 0))
    k.socket('Sight', (0, 0.0560, 0))
    k.socket('Mag', (0, 0, 0))
    k.socket('Muzzle', (0, yb, 0))
    q = W.quat
    k.clip('Idle', 3.0, [('Clapper', 'r', [0, 0.5, 1.1, 1.8, 2.4, 3.0], [q((1, 0, 0.5), a) for a in (0, 6, -5, 4, -3, 0)]), ('Tassel', 'r', [0, 0.7, 1.5, 2.3, 3.0], [q((0.5, 0, 1), a) for a in (0, 5, -4, 3, 0)])])
    k.clip('Fire', 1.2, [('Clapper', 'r', [0, 0.08, 0.20, 0.32, 0.46, 0.62, 0.80, 1.0, 1.2], [q((1, 0, 0.25), a) for a in (0, 21, -21, 20, -19, 14, -9, 4, 0)]), ('Tassel', 'r', [0, 0.10, 0.28, 0.50, 0.80, 1.2], [q((1, 0, 0.4), a) for a in (0, 40, -44, 24, -10, 0)]),
                          ('Loop', 'r', [0, 0.12, 0.30, 0.55, 1.2], [q('x', a) for a in (0, 9, -9, 4, 0)])])


# ================================================================== TeaGourd

GP = np.array([(0.0, -0.0700), (0.0100, -0.0700), (0.0165, -0.0688), (0.0300, -0.0638), (0.0405, -0.0540), (0.0452, -0.0420), (0.0455, -0.0320), (0.0418, -0.0190), (0.0330, -0.0070), (0.0232, 0.0010), (0.0172, 0.0060), (0.0156, 0.0100), (0.0172, 0.0145),
               (0.0228, 0.0205), (0.0268, 0.0290), (0.0272, 0.0365), (0.0240, 0.0455), (0.0170, 0.0530), (0.0108, 0.0585), (0.0088, 0.0640), (0.0085, 0.0690)])


def teagourd(k):
    k.model('TeaGourd')
    k.scale['TeaGourd'] = 1.2                                                     # drawn at 0.167 m, finished 0.2 m high
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(GP, axis=0), axis=1))])
    from scipy.interpolate import CubicSpline
    cs = CubicSpline(s, GP)
    fine = cs(np.linspace(0, s[-1], 90))
    fine[0, 0] = 0
    rad = lambda y: np.interp(y, fine[4:, 1], fine[4:, 0])
    crk = W.draw_array('tg_cracks', M.cracks(200, 90, 8, 5, 5, 0.9), 200, 90)
    leaf = W.draw('tg_clouds', 168, 26, lambda q: ([M.cloud(q, (21 + i * 42.0, 12.5), 25, 1 if i % 2 else -1, 1.7) for i in range(4)], [q.stroke([(0, y), (168, y)], 1.0, raw=True) for y in (1.0, 25.0)]), 9, lambda a: M.speckle(a, 3, 0.30))
    gou = W.lacquer('tg_gourd', base=(0.335, 0.140, 0.040), dark=(0.120, 0.038, 0.013), under=(0.050, 0.022, 0.010), veins=lambda t: t.around(crk, 0.5, -0.0700, axis='y'), art=[lambda t: t.around(leaf, 0.125, 0.0190, axis='y')], trim_amt=0, polish=0.24, seed=81, wear=0.40)
    lab = W.draw('tg_label', 46, 46, lambda q: M.cha(q, (23, 24), 24), 16)
    fra = W.draw('tg_frame', 46, 46, lambda q: [q.stroke([(23, 23 + h), (23 + h, 23), (23, 23 - h), (23 - h, 23), (23, 23 + h)], w, raw=True) for h, w in ((21.2, 0.9), (19.0, 0.4))], 16)
    sl = W.draw('tg_seal', 46, 46, lambda q: M.seal(q, (34.5, 21.0), 5.0), 16)
    L0 = np.array([-0.30, 0.0, 1.0]) / math.hypot(0.30, 1.0)                        # the label looks at the player
    LR = np.array([1.0, 0, 0.30]) / math.hypot(0.30, 1.0)
    yl = -0.0355
    lx = lambda t: t.x * float(LR[0]) + t.z * float(LR[2])
    pap = W.paper('tg_paper', (0.62, 0.52, 0.36), fleck=0.5, stain=0.8, rough=0.72, seed=82, ink=[(lambda t: t.decal(fra, lx(t), t.y, (-0.023, yl - 0.023)), (0.30, 0.020, 0.015)), (lambda t: t.decal(lab, lx(t), t.y, (-0.023, yl - 0.023)), (0.022, 0.017, 0.016)),
                                                                                               (lambda t: t.decal(sl, lx(t), t.y, (-0.023, yl - 0.023)), (0.34, 0.022, 0.016))])
    br, gi = F.brass(21), F.gilt(22)
    ebo = W.wood('tg_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, grain='y', seed=9)

    def gourd(hi):
        if not hi:
            q = GP[[0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]]
            return turned('gd', [tuple(x) for x in q], None, 12, 'y', smooth=80, arc=(-90, 90), gores=3)
        return turned('gd', [tuple(x) for x in fine], gou, 110, 'y', smooth=80, wob=lambda a, q, h: q * (1 + 0.007 * np.cos(a * 2 + 0.6 + h * 9) + 0.004 * np.cos(a * 4 - h * 14)))
    k.part('gourd', gourd, dens=0.78, cage=0.0032, fold=True, skip='label gknot gtc gtassel_cap gtassel')

    def label(hi):
        """Paper label pasted on the belly, standing on its corner"""
        n = 30 if hi else 4
        V, F_, U = [], [], []
        for i in range(n + 1):
            for j in range(n + 1):
                a, b = i / n * 2 - 1, j / n * 2 - 1
                u, v = (a - b) / 2 * 0.0218, (a + b) / 2 * 0.0218
                y = yl + v * 0.93
                R_ = float(rad(y)) * 1.004 + (0.0007 if hi else 0.0008)
                an = u / R_
                d = L0 * math.cos(an) + LR * math.sin(an)
                w = 0.00016 * math.sin(a * 9 + b * 3) + 0.0001 * math.sin(b * 14 - a * 4) if hi else 0
                V.append(d * (R_ + w) + [0, y, 0])
                U.append((a * 0.0154, b * 0.0154))
        m = n + 1
        for i in range(n):
            for j in range(n):
                F_.append([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1])
        o = obj('lb', V, F_, pap if hi else None, [U[v] for f in F_ for v in f], 60, False)
        me = o.data
        if sum((np.array([p.normal[0], p.normal[2], -p.normal[1]]) @ L0) * p.area for p in me.polygons) < 0:
            me.flip_normals()
        geo.shade(o, 60)
        o['uvok'] = True
        return W.thick(o, 0.0005) if hi else o
    k.part('label', label, dens=1.45, cage=0.0012, own=True)

    def neck(hi):
        p = [(0.0104, 0.0578), (0.0116, 0.0584), (0.0118, 0.0600), (0.0106, 0.0612), (0.0104, 0.0650), (0.0106, 0.0672), (0.0122, 0.0680), (0.0124, 0.0698), (0.0112, 0.0708), (0.0082, 0.0708), (0.0076, 0.0690), (0.0, 0.0680)]
        q = [p[0], p[2], p[4], p[7], p[8], p[9], p[11]]
        return turned('nk', p, br, 60, 'y', smooth=45) if hi else turned('nk', q, None, 7, 'y', smooth=45, arc=(-90, 90))
    k.part('neck', neck, metal=1, dens=1.0, cage=0.0014, fold=True)
    k.node('Stopper', (0, 0.0700, 0))

    def stop(hi):
        p = [(0.0, 0.0600), (0.0066, 0.0602), (0.0072, 0.0712), (0.0118, 0.0722), (0.0126, 0.0742), (0.0112, 0.0772), (0.0072, 0.0800), (0.0052, 0.0830), (0.0056, 0.0846), (0.0074, 0.0866), (0.0084, 0.0894), (0.0072, 0.0924), (0.0036, 0.0946), (0.0, 0.0950)]
        q = [p[0], p[1], p[2], p[4], p[6], p[7], p[10], p[12], p[13]]
        o = turned('st', p, None, 56, 'y', smooth=55) if hi else turned('st', q, None, 6, 'y', smooth=55, arc=(-90, 90))
        if hi:
            o.data.materials.append(ebo)
            o.data.materials.append(gi)
            for f in o.data.polygons:
                f.material_index = 1 if f.center.z > 0.0826 else 0
        return o
    k.part('stopper', stop, 'Stopper', metal=lambda p, n: (p[:, 1] > 0.0826).astype(np.float32), dens=0.95, cage=0.0016, fold=True)
    # cord round the waist, knot, tassel, strap to the stopper
    a = np.linspace(0, 2 * np.pi * 3, 109)
    d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    p = d * (0.0156 + 0.0019)
    p[:, 1] = 0.0062 + a / (2 * np.pi) * 0.0037 - 0.0018
    p = d * (np.interp(p[:, 1], fine[4:, 1], fine[4:, 0]) + 0.0017)[:, None] + np.stack([0 * a, p[:, 1], 0 * a], 1)
    F.outer_cord(k, 'waist', p, d, 'red', None, 0.0022, 2, seg=2)
    kz = np.array([0.45, 0, 0.90])
    kz = kz / np.linalg.norm(kz)
    k.node('Tassel', tuple(kz * 0.0215 + [0, 0.0075, 0]))
    F.flower_knot(k, 'gknot', (kz[0] * 0.0205, 0.0080, kz[2] * 0.0205), 0.0125, 'red', None, 'z', 1, 0.0016, dens=1.7, kind='twist', blunt=True)
    t0 = kz * 0.0480 + np.array([0, -0.0150, 0])
    k.cord('gtc', [kz * 0.0215 + [0, 0.0050, 0], kz * 0.0350 + [0, 0.0010, 0], kz * 0.0445 + [0, -0.0070, 0], t0 + [0, 0.0005, 0]], 'red', 'Tassel', 0.0015, 4, 2)
    F.add_tassel(k, 'gtassel', tuple(t0), 0.044, 0.0056, 'red', 'Tassel', 1.0, n=80)
    sd = np.array([-1.0, 0, 0])                                                   # in the seam of the two halves, so that its shadow falls on both alike
    k.node('Strap', tuple(sd * 0.0185 + [0, 0.0085, 0]))
    k.cord('strap', [sd * 0.0185 + [0, 0.0085, 0], sd * 0.0330 + [0, 0.0250, 0], sd * 0.0345 + [0, 0.0420, 0], sd * 0.0230 + [0, 0.0640, 0], sd * 0.0085 + [0, 0.0815, 0], sd * 0.0050 + [0, 0.0822, 0]], 'red', 'Strap', 0.0014, 4, 2)
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, -0.0350, 0))
    k.socket('Sight', (0, 0.0950, 0))
    k.socket('Muzzle', (0, 0.0700, 0))
    k.socket('Mag', (0, 0, 0))
    q = W.quat
    # the stopper is drawn, hangs beside the neck on its cord and goes back in
    T = [0, 0.10, 0.30, 0.46, 1.70, 1.86, 2.02, 2.2]
    st = np.array([(0, 0, 0), (0, 0, 0), (-0.004, 0.028, 0.004), (-0.036, 0.006, 0.020), (-0.036, 0.006, 0.020), (-0.004, 0.028, 0.004), (0, 0, 0), (0, 0, 0)])
    sa = [0, 0, 10, 96, 96, 10, 0, 0]
    pull = [('Stopper', 't', T, [tuple(x) for x in st]), ('Stopper', 'r', T, [q((0.3, 0, 1), b) for b in sa])]
    # its cord turns about the waist and stretches a little, so that the end stays on the knob
    foot, piv, knob = sd * 0.0185 + [0, 0.0085, 0], np.array([0, 0.0700, 0]), sd * 0.0050 + [0, 0.0822, 0]
    ts = sorted(set(T + [0.17, 0.235, 0.34, 0.38, 0.42, 1.74, 1.78, 1.82, 1.915, 1.97]))
    ax = np.array([0.3, 0, 1]) / math.hypot(0.3, 1)
    a, tr, ts_ = knob - foot, [], []
    for t in ts:
        g = math.radians(np.interp(t, T, sa))
        v = knob - piv
        v = v * math.cos(g) + np.cross(ax, v) * math.sin(g) + ax * (ax @ v) * (1 - math.cos(g))
        b = piv + [np.interp(t, T, st[:, i]) for i in range(3)] + v - foot
        n = np.cross(a, b)
        w = math.degrees(math.atan2(np.linalg.norm(n), a @ b))
        tr.append(q(tuple(n / np.linalg.norm(n)) if np.linalg.norm(n) > 1e-9 else 'z', w))
        ts_.append((np.linalg.norm(b) / np.linalg.norm(a),) * 3)
    pull += [('Strap', 'r', ts, tr), ('Strap', 's', ts, ts_)]
    k.clip('Use', 2.2, pull + [('Tassel', 'r', [0, 0.3, 0.7, 1.1, 1.6, 2.2], [q((1, 0, 0.3), b) for b in (0, 1, -16, 1, -9, 0)])])
    k.clip('Fire', 2.2, pull)
    k.clip('Idle', 3.4, [('Tassel', 'r', [0, 0.7, 1.5, 2.4, 3.4], [q((1, 0, 0.4), b) for b in (0, 1, -4, 0.5, 0)])])


# ================================================================== PaperEcho

def paperecho(k):
    """Folded paper courier with a bird mask: every piece is a creased sheet; front and back show the same picture"""
    k.model('PaperEcho')
    mm = 0.001
    # crease lines, robe pattern, mask slit; drawing covers x -46..56, y -58..76 mm
    ox, oy, DW, DH = -46.0, -58.0, 104, 136

    def D(p):
        return [(x - ox, y - oy) for x, y in p]
    # pieces: outline points (x, y, half height z) and the folds between them, in millimetres
    body = dict(p=[(0, 35, 2.4), (-5.5, 35.5, 0.5), (-19, 28, 0.5), (-13, 14, 0.5), (-9.5, 4, 0.5), (-14, -12, 0.5), (-23, -31, 0.5), (-8, -27, 1.0), (0, -30, 2.6), (0, 20, 5.4), (0, 4, 3.6), (-9, 25, 3.4)],
                f=[(0, 1, 11), (1, 2, 11), (2, 3, 11), (3, 9, 11), (0, 11, 9), (3, 4, 10), (3, 10, 9), (4, 5, 10), (5, 7, 10), (5, 6, 7), (7, 8, 10)])
    sleeve = dict(p=[(-15.5, 29.5, 1.2), (-31, 19, 1.0), (-45, 9, 0.5), (-36, -9, 0.5), (-22, 5, 0.6), (-12.5, 14, 1.2), (-27, 12, 4.2)], f=[(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)])
    hand = dict(p=[(-41, 2, 0.5), (-49, -6, 0.4), (-45, -12, 0.4), (-37, -6, 0.5), (-42, -3, 1.8)], f=[(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
    leg = dict(p=[(-3.5, -26, 0.6), (-15.5, -28, 0.6), (-13, -42, 0.5), (-14.5, -56, 0.4), (-7, -52, 0.4), (-5, -40, 0.5), (-9, -40, 3.0)], f=[(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)])
    head = dict(p=[(8, 40, 0.8), (2, 35, 0.8), (-9, 37.5, 0.8), (-24, 28.5, 0.4), (-11, 45.5, 0.9), (-3, 53, 1.0), (7, 54, 1.0), (11, 47, 0.8), (-1, 45, 5.6), (-9, 41.5, 3.0)],
                f=[(0, 1, 8), (1, 2, 9), (1, 9, 8), (2, 3, 9), (3, 4, 9), (4, 8, 9), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 0, 8)])
    crest1 = dict(p=[(-2.5, 51.5, 0.6), (5, 73, 0.4), (6, 52, 0.6), (3, 57, 2.4)], f=[(0, 1, 3), (1, 2, 3), (2, 0, 3)])
    crest2 = dict(p=[(4, 53, 0.6), (18, 70, 0.4), (10.5, 49.5, 0.6), (10, 55.5, 2.2)], f=[(0, 1, 3), (1, 2, 3), (2, 0, 3)])
    crest3 = dict(p=[(8, 50, 0.6), (26, 60, 0.4), (11, 44.5, 0.6), (13, 50, 2.0)], f=[(0, 1, 3), (1, 2, 3), (2, 0, 3)])
    scarf = dict(p=[(4, 39, 0.6), (12, 42, 1.0), (20, 43, 2.0), (27, 39.5, 1.2), (33, 37, 0.8), (39, 39.5, 1.5), (45, 41, 1.2), (57, 36, 0.4), (52, 30, 0.4), (55, 24.5, 0.4), (42, 31, 1.6), (36.5, 28.5, 1.0), (31, 27, 0.8), (24.5, 30, 1.7), (18, 33, 1.4), (11, 33.5, 1.2), (4, 32, 0.6)],
                 f=[(0, 16, 15), (0, 15, 1), (1, 15, 14), (1, 14, 2), (2, 14, 13), (2, 13, 3), (3, 13, 12), (3, 12, 4), (4, 12, 11), (4, 11, 5), (5, 11, 10), (5, 10, 6), (6, 10, 8), (6, 8, 7), (10, 9, 8)])
    lapel = dict(p=[(-7.0, 35.4, 1.5), (-3.4, 36.0, 2.7), (0, 21.5, 6.1), (0, 13.5, 5.9), (-3.0, 15.5, 5.3), (-7.4, 28.5, 4.4)], f=[(0, 1, 5), (1, 2, 5), (2, 4, 5), (2, 3, 4)])
    apron = dict(p=[(0, 0.6, 4.9), (-9.0, 0.7, 2.4), (-12.0, -19.5, 2.0), (-8.0, -22.5, 3.3), (-4.2, -19.0, 2.9), (0, -25.0, 4.5)], f=[(0, 4, 5), (0, 3, 4), (0, 1, 3), (1, 2, 3)])
    cuff = dict(p=[(-43.0, 8.4, 0.35), (-47.6, 5.2, 0.25), (-43.8, -4.0, 0.9), (-39.2, -12.4, 0.25), (-34.6, -8.6, 0.35)], f=[(0, 1, 2), (0, 2, 4), (2, 3, 4)])
    fea = [dict(p=[(-7 - i * 3.6, 33 - i * 1.7, 0.8), (-12 - i * 5.0, 26 - i * 2.6, 0.7), (-15.5 - i * 5.2, 14.5 - i * 2.0, 0.35), (-6.5 - i * 4.2, 22 - i * 1.8, 0.7), (-10 - i * 4.4, 25 - i * 2.2, 2.0)], f=[(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]) for i in range(3)]

    def gold_(q):
        for pc, w in ((body, 0.85), (sleeve, 0.75), (hand, 0.45), (leg, 0.6), (head, 0.70), (crest1, 0.5), (crest2, 0.5), (crest3, 0.5), (lapel, 0.7), (apron, 0.7)):
            P, seen = [(a, b) for a, b, _ in pc['p']], set()
            cnt = {}
            for f in pc['f']:
                for a, b in zip(f, f[1:] + f[:1]):
                    e = (min(a, b), max(a, b))
                    cnt[e] = cnt.get(e, 0) + 1
            for (a, b), c in cnt.items():
                q.stroke(D([P[a], P[b]]), w * (1.0 if c == 1 else 0.50), None, 1.0, raw=True)
        for i in range(3):                                                          # collar and hem of the robe
            q.stroke(D([(-4.5 + i * 1.8, 35 - i), (0.0 + i * 0.4, 22 - i * 4.5), (3.4, 12 - i * 6)]), 0.55, None, 0.9, raw=True)
        q.stroke(D([(-20.6, -26), (-8, -22.6), (0, -25.4)]), 0.55, None, 0.9, raw=True)
        for c, s in (((-8, -11), 9), ((-31, 6), 9)):
            M.cloud(q, D([c])[0], s, 1, 0.45)
        M.blossom(q, D([(-13.5, -21)])[0], 3.3, 0.3)

    def dark_(q):
        q.stroke(D([(-10.8, 42.4), (-6.0, 43.8), (-2.6, 46.8)]), 1.1, 0.4, 1.0)      # eye slit of the mask
        q.stroke(D([(-22, 30.3), (-10, 40.0)]), 0.30, None, 0.7, raw=True)
        M.fret(q, D([(-9.8, 0)])[0][0], D([(0, 0)])[0][0], D([(0, 1.0)])[0][1], D([(0, 6.2)])[0][1], 4, 0.4)
    gd = W.draw('pe_gold', DW, DH, gold_, 10, lambda a: M.speckle(a, 21, 0.10))
    dk = W.draw('pe_ink', DW, DH, dark_, 10)
    at = lambda d: (lambda t: t.decal(d, t.x.abs() * 0 + t.x, t.y, (ox * mm, oy * mm)))
    iv = W.paper('pe_ivory', (0.70, 0.60, 0.43), art=[at(gd)], ink=[(at(dk), (0.035, 0.022, 0.018))], fleck=0.35, rough=0.70, stain=0.45, trim=1.0, seed=91)
    red = W.paper('pe_red', (0.42, 0.040, 0.026), art=[], fleck=0.35, rough=0.66, stain=0.5, trim=1.05, seed=92)
    belt = W.paper('pe_belt', (0.045, 0.030, 0.040), fleck=0.2, rough=0.6, trim=1.0, seed=93)

    def solid(pc, m, hi, dz=0.0, zs=1.0):
        P = np.array(pc['p'], float) * mm
        P[:, 2] = P[:, 2] * zs + dz * mm
        F_ = []
        for f in pc['f']:
            a, b, c = P[list(f)]
            F_.append(list(f) if np.cross(b - a, c - a)[2] > 0 else list(f)[::-1])
        if not hi:
            V = np.concatenate([P, P * [1, 1, 0]])                                    # the edge reaches down to the middle plane
            n = len(P)
            cnt = {}
            for f in F_:
                for a, b in zip(f, f[1:] + f[:1]):
                    cnt[(a, b)] = 1
            rim = [(a, b) for (a, b) in cnt if (b, a) not in cnt]
            U = [(P[v][0], P[v][1]) for f in F_ for v in f]
            G = [[b, a, a + n, b + n] for a, b in rim]
            for a, b in rim:
                L = np.linalg.norm(P[a] - P[b])
                e = np.array([P[a][1] - P[b][1], P[b][0] - P[a][0]])
                e = e / max(np.linalg.norm(e), 1e-9) * -0.0008                       # narrow border right next to the front
                U += [(P[b][0], P[b][1]), (P[a][0], P[a][1]), (P[a][0] + e[0], P[a][1] + e[1]), (P[b][0] + e[0], P[b][1] + e[1])]
            o = obj('pc', V, F_ + G, None, U, 16, False)
            o['uvok'] = True
            return o
        # detailed: sheet with thickness, folds rounded a little, front only
        o = obj('pc', P, F_, m, None, 16, False)
        W.thick(o, 0.0009)
        rounded(o, 0.00022, 2, 8)
        return o
    both = [flipped('z')]
    lr = [flipped('z'), mirrored, lambda q: mirrored(flipped('z')(q))]
    k.node('Head', (0, 0.0350, 0))
    k.node('Scarf', (0.0040, 0.0355, 0))
    k.node('ArmL', (-0.0150, 0.0240, 0))
    k.node('ArmR', (0.0150, 0.0240, 0))
    k.node('LegL', (-0.0080, -0.0260, 0))
    k.node('LegR', (0.0080, -0.0260, 0))
    W.MIRROR.update({'PaperEcho/ArmL': 'PaperEcho/ArmR', 'PaperEcho/LegL': 'PaperEcho/LegR'})
    glow = 0.050                                                                   # faint light from within; more would wash out the paper
    kw = dict(dens=1.6, cage=0.0010, em=glow, own=True)
    k.part('robe', lambda hi: solid(body, iv, hi), copies=lr, **kw)
    k.part('sleeve', lambda hi: solid(sleeve, iv, hi), 'ArmL', copies=lr, **kw)
    k.part('lapel', lambda hi: solid(lapel, iv, hi), copies=lr, **kw)
    k.part('apron', lambda hi: solid(apron, iv, hi), copies=lr, **kw)
    k.part('cuff', lambda hi: solid(cuff, red, hi), 'ArmL', copies=lr, **dict(kw, em=0.03))
    k.part('hand', lambda hi: solid(hand, iv, hi, 0, 0.8), 'ArmL', copies=lr, **kw)
    k.part('leg', lambda hi: solid(leg, iv, hi), 'LegL', copies=lr, **kw)
    k.part('mask', lambda hi: solid(head, iv, hi, 1.0), 'Head', copies=both, **dict(kw, dens=1.9))
    for i, c in enumerate((crest1, crest2, crest3)):
        k.part('crest%d' % i, lambda hi, c=c: solid(c, iv, hi, 0.2), 'Head', copies=both, **kw)
    for i, c in enumerate(fea):
        k.part('feather%d' % i, lambda hi, c=c, i=i: solid(c, red, hi, 4.2 - i * 1.0), 'ArmL' if i else None, copies=lr, **dict(kw, em=0.03))
    k.part('scarf', lambda hi: solid(scarf, red, hi, 0.4), 'Scarf', copies=both, **dict(kw, em=0.03))
    k.part('belt', lambda hi: solid(dict(p=[(-9.9, 6.4, 1.0), (-9.7, 0.6, 1.0), (0, 0.2, 4.6), (0, 6.6, 4.9)], f=[(0, 1, 2), (0, 2, 3)]), belt, hi, 0.4), copies=lr, **dict(kw, em=0.0))
    k.socket('GripR', (0, 0, 0))
    k.socket('GripL', (0, 0.0280, 0))
    k.socket('Sight', (0, 0.0740, 0))
    k.socket('Mag', (0, 0, 0))
    q = W.quat
    k.clip('Idle', 2.4, [('Head', 'r', [0, 0.6, 1.2, 1.8, 2.4], [q('z', a) for a in (0, 3, 0, -3, 0)]), ('Scarf', 'r', [0, 0.4, 0.9, 1.5, 2.0, 2.4], [q((0, 1, 0.5), a) for a in (0, 10, -7, 9, -5, 0)]),
                          ('ArmL', 'r', [0, 0.8, 1.6, 2.4], [q('z', a) for a in (0, 4, -2, 0)]), ('ArmR', 'r', [0, 0.8, 1.6, 2.4], [q('z', a) for a in (0, -4, 2, 0)])])
    k.clip('Fire', 0.6, [('ArmL', 'r', [0, 0.15, 0.35, 0.6], [q('z', a) for a in (0, 26, -20, 0)]), ('ArmR', 'r', [0, 0.15, 0.35, 0.6], [q('z', a) for a in (0, -26, 20, 0)]), ('LegL', 'r', [0, 0.2, 0.4, 0.6], [q('z', a) for a in (0, -16, 10, 0)]),
                          ('LegR', 'r', [0, 0.2, 0.4, 0.6], [q('z', a) for a in (0, 16, -10, 0)]), ('Scarf', 'r', [0, 0.15, 0.35, 0.6], [q((0, 1, 0.5), a) for a in (0, 24, -18, 0)])])
