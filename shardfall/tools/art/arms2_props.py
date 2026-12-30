"""Small things that fly, break off or lie about: bolts, needles, torn paper, splinters, chips, shards, snow, petals. One picture for all; at most 80 triangles each.
Long things point to -z with their centre at the origin; flat things lie in the xz plane and show their face to +y."""
import math
import numpy as np
from ff import geo
import ff_motif as M
import ff_prop as W
from ff_prop import dome, loft, obj, resample, ring, rounded, spline, thick, tube, turned
import arms2_fit as F
from arms2_throw import flipped


def props():
    k = W.Kit('Props', 512, pic='prop_set')
    k.eye = (-0.20, 0.35, 0.35)
    st = W.gold('pr_steel', (0.34, 0.335, 0.325), (0.035, 0.028, 0.024), tarnish=0.6, seed=8)
    br, gi = F.brass(31), F.gilt(32)
    sh = W.bamboo('pr_shaft', (0.44, 0.285, 0.130), nodes=(0.030, -0.040), smoke=0.30, seed=4)
    shaft_end = lambda t: 0
    iv = W.paper('pr_vane', (0.66, 0.58, 0.44), fleck=0.2, rough=0.70, trim=1.0, seed=33)
    red = W.paper('pr_vanered', (0.42, 0.040, 0.026), fleck=0.3, rough=0.66, trim=1.0, seed=34)
    ebo = W.wood('pr_ebony', mean=(0.063, 0.0435, 0.0350), con=2.2, sat=1.15, seed=6)

    def fibres(name, col, dark, bright, axis='z', lac=None, seed=0):
        """Freshly broken wood: long torn fibres, pale; lac = (function(T) -> mask, colour) for a face that still wears its lacquer"""
        t = W.T(name)
        p = t.p
        v = dict(z=(1900, 1900, 60), x=(60, 1900, 1900), y=(1900, 60, 1900))[axis]
        w = t.noise3(p, 90, 3, seed) * 0.0016
        q = p + w
        x, y, z = q.xyz()
        f = t.noise(t.vec(x * v[0], y * v[1], z * v[2]), 1.0, 4, 0.62, 0.3, seed + 1)
        g = t.noise(t.vec(x * v[0] * 0.3, y * v[1] * 0.3, z * v[2] * 0.5), 1.0, 4, 0.62, 0.3, seed + 2)
        mid = t.noise(p, 150, 5, 0.65, 0.2, seed + 3)
        c = t.mix(dark, col, (f * 0.6 + g * 0.5).smooth(0.36, 0.60))
        c = t.mix(c, bright, (f - 0.56).smooth(0.0, 0.10) * 0.7)
        h = (f - 0.5) * 0.00042 + (g - 0.5) * 0.0009
        r = 0.74 + (mid - 0.5) * 0.2
        if lac:
            m = (lac[0](t) + (t.noise(p, 210, 4, 0.65, 0.5, seed + 4) - 0.5) * 0.9).smooth(0.42, 0.52)
            lc = np.array(lac[1])
            c = t.mix(c, t.mix(tuple(lc * 1.2), tuple(lc * 0.45), mid.smooth(0.35, 0.65)), m)
            r = t.mix(r, 0.22 + (mid - 0.5) * 0.2, m)
            h = t.mix(h, 0.0005 + (mid - 0.5) * 0.0001, m)
        a = t.ao(0.004)
        c = t.mix(c, tuple(np.array(dark) * 0.35), (1.0 - a).smooth(0.25, 1.0) * 0.8)
        return t.done(c, r, 0.0, h)

    def stone(name, col, dark, seed, moss=0.0):
        t = W.T(name)
        p = t.p
        big, mid, fine = t.noise(p, 60, 5, 0.6, 0.6, seed), t.noise(p, 260, 5, 0.68, 0.3, seed + 1), t.noise(p, 1500, 4, 0.7, 0, seed + 2)
        cr = t.vor(p, 900, 'F1').smooth(0.12, 0.30)
        c = t.mix(dark, col, (big * 0.45 + mid * 0.55).smooth(0.36, 0.62))
        c = c * (0.72 + fine * 0.56)
        c = t.mix(c, tuple(np.array(col) * 1.55), (fine - 0.62).smooth(0.0, 0.08) * 0.6)
        e = t.convex(0.0015)
        c = t.mix(c, tuple(np.array(col) * 1.45), (e + (mid - 0.5) - 0.35).smooth(0.0, 0.4) * 0.5)
        a = t.ao(0.005)
        c = t.mix(c, tuple(np.array(dark) * 0.4), (1.0 - a).smooth(0.2, 1.0) * 0.7)
        return t.done(c, 0.86 + (mid - 0.5) * 0.15, 0.0, (mid - 0.5) * 0.0012 + (fine - 0.5) * 0.0005 - (1.0 - cr) * 0.0003)

    # ================================================================ bolts
    def bolt(name, L, r, head, vane_n, vane_h, vane_l, mat_v, dens=1.0, sd=1.5):
        k.model(name)
        z0, z1 = L / 2, -L / 2                                                     # nock, tip

        def shaft(hi):
            p = [(0.0, -z0 - 0.0005), (r * 0.8, -z0), (r * 1.12, -z0 + 0.0008), (r * 1.12, -z0 + 0.0060), (r, -z0 + 0.0066), (r, -z1 - head * 0.80), (r * 0.8, -z1 - head * 0.78)] if hi else [(0.0, -z0), (r * 1.08, -z0 + 0.0004), (r, -z1 - head * 0.85)]
            o = turned('sh', p, None, 32 if hi else 5, 'z', smooth=70)
            if hi:
                o.data.materials.append(sh)
                o.data.materials.append(ebo)
                for f in o.data.polygons:
                    f.material_index = 1 if -f.center.y > z0 - 0.0062 else 0
                r_ = [o]
                for z in (z0 - 0.0075, z0 - 0.0092 - vane_l, z1 + head * 0.98):
                    r_ += [turned('bd', [(r * 1.0, -z - 0.0012), (r * 1.14, -z - 0.0009), (r * 1.14, -z + 0.0009), (r * 1.0, -z + 0.0012)], F.silk('red'), 32, 'z', smooth=70)]
                return r_
            return o
        k.part(name + '_shaft', shaft, dens=sd, cage=r * 0.35)

        def point(hi):
            n = 4
            z = z1
            sec = [(r * 1.15, z + head), (r * 1.20, z + head * 0.86), (r * 0.95, z + head * 0.74), (r * 1.75, z + head * 0.52), (r * 0.9, z + head * 0.20), (0.0001, z)]
            lo = [sec[0], sec[2], sec[3], sec[5]]
            R = []
            for q, zz in (sec if hi else lo):
                a = np.arange(8 if hi else 4) / (8 if hi else 4) * 2 * np.pi
                w = q * (1.0 if not hi else np.where(np.arange(8) % 2 == 0, 1.0, 0.76))
                R.append(np.stack([np.sin(a) * w, np.cos(a) * w, np.full(len(a), zz)], 1))
            o = loft('pt', R, st if hi else None, True, (True, False), 25)
            return rounded(o, 0.00015, 2, 20) if hi else o
        k.part(name + '_point', point, metal=1, dens=1.3 * dens, cage=r * 0.35)
        # folded paper vanes: one picture for all
        zv = z0 - 0.0085
        out = [(zv, r * 0.8), (zv + 0.0010, r + vane_h), (zv - vane_l * 0.35, r + vane_h * 0.96), (zv - vane_l * 0.80, r + vane_h * 0.42), (zv - vane_l, r * 0.8)]

        def vn(hi):
            P = np.array([(0, y, z) for z, y in out])
            t = 0.0004 if hi else 0.0001
            F_ = [[0, 1, 2], [0, 2, 3], [0, 3, 4]]
            if not hi:
                return obj('vn', P - [t, 0, 0], F_, None, [(P[v][2], P[v][1]) for f in F_ for v in f], 30, False)
            o = obj('vn', P - [t, 0, 0], F_, mat_v, None, 30, False)
            o2 = obj('vn2', P + [t, 0, 0], [f[::-1] for f in F_], mat_v, None, 30, False)
            # one raised fold along the vane
            q = tube('rib', [(-t, r + vane_h * 0.10, zv - vane_l * 0.05), (-t, r + vane_h * 0.62, zv - vane_l * 0.52)], 0.00022, gi, 8)
            return [o, o2, q]
        turns = [W.copy_of(axis='z', deg=360.0 / vane_n * i) for i in range(vane_n)]
        back = flipped('x')
        cs = []
        for i in range(vane_n):
            if i:
                cs.append(turns[i])
            cs.append(lambda q, i=i: turns[i](back(q)))

        def face(hi):
            o = vn(hi)
            if not hi and o.data.polygons[0].normal.x > 0:
                o.data.flip_normals()
                geo.shade(o, 30)
            return o
        k.part(name + '_vane', face, dens=2.0 * dens, cage=0.0006, own=True, copies=cs)
        k.socket('Tip', (0, 0, z1))
        k.socket('Tail', (0, 0, z0))
    bolt('BoltShort', 0.160, 0.0024, 0.0150, 3, 0.0092, 0.0330, iv, 1.1, 1.0)
    bolt('BoltLong', 0.300, 0.0032, 0.0220, 3, 0.0130, 0.0520, red, 1.0, 0.62)

    k.model('Needle')

    def needle(hi):
        p = [(0.0, -0.0350), (0.0011, -0.0349), (0.0017, -0.0338), (0.0017, -0.0320), (0.0011, -0.0305), (0.0014, -0.0290), (0.0014, -0.0180), (0.0010, -0.0170), (0.00085, -0.0100), (0.0007, 0.0250), (0.0, 0.0350)]
        q = [p[0], p[2], p[4], p[6], p[8], p[10]]
        o = turned('nd', p if hi else q, None, 24 if hi else 5, 'z', smooth=60)
        if hi:
            o.data.materials.append(st)
            o.data.materials.append(gi)
            for f in o.data.polygons:
                f.material_index = 1 if -f.center.y > 0.0175 else 0
        return o
    k.part('needle', needle, metal=1, dens=1.6, cage=0.0005)
    k.socket('Tip', (0, 0, -0.0350))
    k.socket('Tail', (0, 0, 0.0350))

    # broken bolts: the halves reuse the pictures of the short bolt, only the torn ends are new
    def torn(z, s, r, seed):
        """Splintered end of a shaft: a crown of uneven spikes; s = +1 opens towards +z"""
        rng = np.random.default_rng(seed)
        n = 6
        a = np.arange(n) / n * 2 * np.pi
        L = np.array([0.0030, 0.0125, 0.0050, 0.0150, 0.0065, 0.0100])[rng.permutation(6)]

        def f(hi):
            R = [np.stack([np.sin(a) * r * 1.02, np.cos(a) * r * 1.02, np.full(n, z)], 1), np.stack([np.sin(a) * r * 0.80, np.cos(a) * r * 0.80, z + s * L], 1), np.stack([np.sin(a) * r * 0.10, np.cos(a) * r * 0.10, np.full(n, z + s * 0.0030)], 1)]
            o = loft('torn', R, fib if hi else None, True, (False, False), 20)
            geo.fix_outside(o)
            geo.shade(o, 20)
            return o
        return f
    fib = fibres('pr_fibre', (0.46, 0.305, 0.150), (0.17, 0.090, 0.038), (0.66, 0.50, 0.30), seed=2)
    r = 0.0026
    k.model('BoltHead')

    def stub(z0, z1, m):
        def f(hi):
            p = [(r, -z0), (r, -z1)]
            return turned('stub', p, m if hi else None, 32 if hi else 6, 'z', smooth=70)
        return f
    k.part('stub1', stub(0.0200, -0.0220, sh), dens=1.3, cage=0.0010)
    k.part('torn1', torn(0.0200, 1, r, 1), dens=1.5, cage=0.0010)

    def pt2(hi):
        z, h = -0.0360, 0.0150
        q = [(r * 1.2, z + h), (r * 0.95, z + h * 0.74), (r * 1.75, z + h * 0.52), (0.0001, z)]
        R = [np.array([(0, w, zz), (-w, 0, zz), (0, -w, zz), (w, 0, zz)]) for w, zz in q]
        o = loft('pt', R, st if hi else None, True, (True, False), 25)
        return rounded(o, 0.00015, 2, 20) if hi else o
    k.part('point1', pt2, metal=1, dens=1.2, cage=0.0010)
    k.model('BoltTail')
    k.part('stub2', stub(0.0300, -0.0140, sh), dens=1.3, cage=0.0010)
    k.part('torn2', torn(-0.0140, -1, r, 2), dens=1.5, cage=0.0010)
    k.part('nock2', lambda hi: turned('nk', [(0.0, -0.0310), (r * 1.1, -0.0306), (r * 1.1, -0.0240), (r, -0.0236)], ebo if hi else None, 24 if hi else 5, 'z', smooth=50), dens=1.0, cage=0.0008)

    def bent(hi, i=0):
        """Vanes that got crumpled on impact"""
        P = np.array([(0, r * 0.8, 0.0230), (0.0020, r + 0.0085, 0.0250), (-0.0016, r + 0.0070, 0.0130), (0.0010, r + 0.0030, 0.0010), (0, r * 0.8, -0.0060)])
        F_ = [[0, 1, 2], [0, 2, 3], [0, 3, 4]]
        o = obj('bv', P, F_, iv if hi else None, [(P[v][2], P[v][1]) for f in F_ for v in f], 12, False)
        if sum(f.normal.x * f.area for f in o.data.polygons) > 0:
            o.data.flip_normals()
            geo.shade(o, 12)
        return thick(o, 0.0004) if hi else o
    b = [W.copy_of(axis='z', deg=d) for d in (0, 128, 251)]

    def behind(q):
        """Reverse side of a thin sheet"""
        g = np.arange(len(q['pos'])).reshape(-1, 3)[:, ::-1].ravel()
        q2 = dict(q, first=False, pos=(q['pos'] - q['nrm'] * 0.00006)[g], nrm=-q['nrm'][g])
        for key in ('uv', 'tan'):
            if q.get(key) is not None:
                q2[key] = q[key][g] * (1 if key == 'uv' else np.array([1, 1, 1, -1]))
        return q2
    k.part('bvane', bent, dens=1.2, cage=0.0007, own=True, copies=[behind, b[1], lambda q: b[1](behind(q)), b[2], lambda q: b[2](behind(q))])

    # ================================================================ torn paper: plum in ink with red blossoms, gold branch, ink clouds
    def scrap(name, pts, bend, art, size, seed, base=(0.64, 0.555, 0.41), ink=()):
        """Torn piece: outline pts (mm), the edge shows long pale fibres"""
        k.model(name)
        P = np.array(pts, float) * 0.001
        c = P.mean(0)
        P = P - c
        rng = np.random.default_rng(seed)
        cl = np.concatenate([P, P[:1]])
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))])

        def y_(x, z):
            return bend[0] * np.sin(x * bend[1] + z * bend[2] + bend[3]) + bend[4] * x * z * 8

        def fine(n):
            u = np.linspace(0, s[-1], n, endpoint=False)
            q = np.stack([np.interp(u, s, cl[:, i]) for i in (0, 1)], 1)
            e = np.interp(u, np.linspace(0, s[-1], 60), rng.normal(0, 0.0007, 60)) + rng.normal(0, 0.00022, n)
            d = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
            return q + d * e[:, None]
        t = 0.00028
        m = W.paper('pr_' + name, base, art=[(lambda T_, a=a: T_.decal(a, T_.x, T_.z, (-size / 2, -size / 2))) for a in art], fleck=0.5, stain=0.7, rough=0.74, trim=0, seed=seed, crease=3.0,
                    ink=[((lambda T_, d=d: T_.decal(d, T_.x, T_.z, (-size / 2, -size / 2))), col) for d, col in ink])

        def f(hi):
            n = 260 if hi else len(P)
            o = fine(n) if hi else P * 1.01
            rings = (1.0, 0.985, 0.90, 0.6, 0.3) if hi else (1.0, 0.45)
            V, F_ = [], []
            for q in rings:
                for x, z in o * q:
                    V.append((x, y_(x, z) + (t if q < 0.99 else -0.0001) + (0.0003 * math.sin(x * 900) * math.sin(z * 700) if hi else 0), z))
            V.append((0, y_(0, 0) + t, 0))
            for r_ in range(len(rings) - 1):
                for i in range(n):
                    j = (i + 1) % n
                    F_.append([r_ * n + i, r_ * n + j, (r_ + 1) * n + j, (r_ + 1) * n + i])
            r_ = len(rings) - 1
            F_ += [[r_ * n + i, r_ * n + (i + 1) % n, len(V) - 1] for i in range(n)]
            ob = obj('scrap', V, F_, m if hi else None, [(V[v][0], V[v][2]) for q in F_ for v in q], 80, False)
            if sum(p.normal.z * p.area for p in ob.data.polygons) < 0:
                ob.data.flip_normals()
                geo.shade(ob, 80)
            return ob
        k.part(name, f, dens=1.15, cage=0.0010, own=True, copies=[behind])
    wood = W.draw('pr_wood', 80, 80, lambda q: M.branch(q, [(4, 24), (20, 30), (36, 29), (52, 41), (74, 50)], 3.4, 1.1, 5, 5, 0, buds=0), 8)
    flow = W.draw('pr_flow', 80, 80, lambda q: [M.blossom(q, (x, y), s, x) for x, y, s in ((27, 36, 7.0), (41, 24, 5.5), (45, 47, 6.5), (59, 38, 5.0), (15, 22, 4.0))], 8)
    gbr = W.draw('pr_gbr', 80, 80, lambda q: M.branch(q, [(8, 14), (34, 30), (52, 48), (74, 58)], 2.0, 0.5, 6, 6, 7, 4.6), 8, lambda a: M.speckle(a, 6))
    clo = W.draw('pr_ink', 80, 80, lambda q: (M.cloud(q, (34, 46), 52, 1, 1.6), M.cloud(q, (52, 24), 44, -1, 1.4)), 8)
    scrap('PaperScrap1', [(-34, -12), (-20, -27), (-2, -22), (12, -30), (31, -14), (27, 4), (36, 17), (14, 22), (2, 31), (-14, 20), (-31, 14)], (0.0050, 62, 24, 0.4, 0.05), [], 0.080, 5,
          ink=[(wood, (0.030, 0.026, 0.030)), (flow, (0.40, 0.030, 0.022))])
    scrap('PaperScrap2', [(-26, -20), (-6, -16), (10, -24), (28, -8), (18, 6), (22, 22), (2, 16), (-12, 25), (-24, 8)], (0.0060, 80, -46, 1.2, -0.05), [gbr], 0.080, 6, base=(0.42, 0.040, 0.026))
    scrap('PaperScrap3', [(-14, -24), (2, -17), (15, -22), (11, -4), (18, 10), (5, 13), (-3, 26), (-12, 8), (-19, -6)], (0.0045, 100, 60, 2.0, 0.08), [], 0.080, 7, ink=[(clo, (0.055, 0.050, 0.075))])

    # ================================================================ splinters
    def splinter(name, L, w, h, m, seed, bow):
        k.model(name)
        rng = np.random.default_rng(seed)

        def f(hi):
            n, c = (60, 20) if hi else (4, 5)
            R = []
            z = np.linspace(-0.5, 0.5, n + 1)
            pr = np.array([0.02, 0.55, 0.95, 1.0, 0.70, 0.36, 0.06])
            for i, q in enumerate(z):
                e = np.interp(q, np.linspace(-0.5, 0.5, 7), pr)
                a = np.arange(c) / c * 2 * np.pi + 0.3
                g = np.array([1.0, 0.62, 0.85, 0.5, 0.75])
                rr = np.interp(a, np.arange(6) / 5 * 2 * np.pi + 0.3, np.append(g, g[0]))
                x = np.sin(a) * w * e * rr
                y = np.cos(a) * h * e * rr
                if hi:
                    j = np.interp(a, np.linspace(0, 6.9, 24), rng.normal(0, 0.10, 24)) + 0.10 * np.sin(q * 60 + a * 5)
                    x, y = x * (1 + j), y * (1 + j)
                R.append(np.stack([x, y + bow * (q * q - 0.08) * L, np.full(c, q * L)], 1))
            return loft('spl', R, m if hi else None, True, (True, True), 35)
        k.part(name, f, dens=1.15, cage=0.0016)
    splinter('Splinter1', 0.120, 0.0085, 0.0050, fibres('pr_split', (0.40, 0.245, 0.115), (0.13, 0.062, 0.026), (0.60, 0.43, 0.24), seed=12, lac=(lambda t: t.ny.smooth(0.35, 0.75), (0.30, 0.028, 0.018))), 11, 0.10)
    splinter('Splinter2', 0.075, 0.0060, 0.0042, fibres('pr_split2', (0.30, 0.165, 0.075), (0.080, 0.040, 0.020), (0.50, 0.34, 0.18), seed=15), 12, -0.12)

    # ================================================================ chips and shards
    def chip(name, size, m, seed, flat=0.55):
        """Splinter of stone: a body cut by random planes. The light model has exactly these faces, the detailed one worn edges and rough breaks."""
        from scipy.spatial import ConvexHull, HalfspaceIntersection
        k.model(name)
        rng = np.random.default_rng(seed)
        N = rng.normal(0, 1, (12, 3))
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        N = np.concatenate([N, np.eye(3), -np.eye(3)])
        dd = np.concatenate([rng.uniform(0.60, 0.95, 12), np.full(6, 0.98)])
        s = np.array([1.0, flat, 0.78]) * size
        V = HalfspaceIntersection(np.c_[N, -dd], np.zeros(3)).intersections
        keep = []
        for v in V:                                                                 # corners that nearly coincide become one
            if all(np.linalg.norm(v - q) > 0.09 for q in keep):
                keep.append(v)
        V = np.array(keep) * s
        H = ConvexHull(V)
        F_ = [list(t) if np.dot(np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]]), e[:3]) > 0 else list(t)[::-1] for t, e in zip(H.simplices, H.equations)]

        def f(hi):
            o = obj('chip', V, F_, m if hi else None, None, 1, False)
            if hi:
                rounded(o, size * 0.045, 3, 14)
            o['uvok'] = False
            return o
        k.part(name, f, dens=1.05, cage=0.0030)
    chip('StoneChip1', 0.021, stone('pr_stone', (0.33, 0.315, 0.29), (0.135, 0.128, 0.118), 5), 21)
    chip('StoneChip2', 0.013, stone('pr_stone2', (0.255, 0.235, 0.21), (0.10, 0.092, 0.084), 9), 27, 0.7)

    def ceramic(name, glaze, dark, clay, seed, crackle=0.0, gold_rim=0.0):
        t = W.T(name)
        p = t.p
        big, mid, fine = t.noise(p, 50, 5, 0.6, 0.6, seed), t.noise(p, 240, 5, 0.65, 0.2, seed + 1), t.noise(p, 1500, 3, 0.6, 0, seed + 2)
        g = t.mix(dark, glaze, (big * 0.6 + mid * 0.4).smooth(0.36, 0.60))
        rough = 0.16 + (mid - 0.5) * 0.14
        h = (big - 0.5) * 0.0002
        if crackle:
            c = t.vor(p + t.noise3(p, 200, 2, seed) * 0.002, 210, 'DISTANCE_TO_EDGE').smooth(0.030, 0.008)
            g = t.mix(g, (0.20, 0.13, 0.07), c * crackle)
        b = t.mix(tuple(np.array(clay) * 1.15), tuple(np.array(clay) * 0.62), mid.smooth(0.36, 0.64)) * (0.75 + fine * 0.5)
        side = (t.nz.abs().max(t.nx.abs()) + (mid - 0.5) * 0.12).smooth(0.62, 0.72)     # broken edges are raw clay
        e = (t.convex(0.0012) + (mid - 0.5) * 1.0 - 0.40).smooth(0.0, 0.25)
        m = side.max(e)
        col = t.mix(g, b, m)
        if gold_rim:
            col = col
        a = t.ao(0.004)
        col = t.mix(col, tuple(np.array(clay) * 0.18), (1.0 - a).smooth(0.25, 1.0) * 0.6)
        return t.done(col, t.mix(rough, 0.88, m), 0.0, h + m * (mid - 0.5) * 0.0008)

    def shard(name, pts, R_, th, m, seed):
        k.model(name)
        P = np.array(pts, float) * 0.001
        P = P - P.mean(0)
        rng = np.random.default_rng(seed)

        def f(hi):
            n = len(P) * (16 if hi else 1)
            q = P
            if hi:                                                                  # straight sides with sharp corners, chipped a little
                q = np.concatenate([P[i] + (P[(i + 1) % len(P)] - P[i]) * (np.arange(16) / 16)[:, None] for i in range(len(P))])
            e = q / np.linalg.norm(q, axis=1, keepdims=True)
            Y = lambda p: R_ - np.sqrt(np.maximum(R_ * R_ - p[:, 0] ** 2, 1e-9)) * 1.0
            jag = lambda a, w: np.interp(np.arange(n), np.linspace(0, n, w), np.append(rng.normal(0, a, w - 1), 0))[:, None] * e if hi else 0
            rows = [(0.0, 0, 0), (0.5, 0, 0), (0.85, 0, 0), (1.0, -0.0007, 0)] if hi else [(0.0, 0, 0), (0.5, 0, 0), (1.0, 0, 0)]
            rows += [(1.0, -0.0001, 0.0006), (1.0, 0.0002, 0.30 * th), (1.0, 0.0003, 0.55 * th), (1.0, 0.0001, 0.80 * th), (0.99, 0, th - 0.0005)] if hi else []
            rows += [(0.99, -0.0006, th), (0.85, 0, th), (0.5, 0, th), (0.0, 0, th)] if hi else [(0.99, 0, th), (0.5, 0, th), (0.0, 0, th)]
            rings = []
            for w, out, dn in rows:
                x = q * w + (e * out + jag(0.00022, 60) if w > 0.9 else 0)
                rings.append(np.stack([x[:, 0], -Y(x) - dn, x[:, 1]], 1))
            o = loft('shard', rings, m if hi else None, True, (False, False), 40)
            geo.edit(o, lambda bm: __import__('bmesh').ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-7))
            geo.fix_outside(o)
            geo.shade(o, 30 if hi else 40)
            o['uvok'] = False
            return o
        k.part(name, f, dens=1.0, cage=0.0020)
    shard('CeramicShard1', [(-24, -14), (-4, -20), (21, -11), (26, 6), (7, 18), (-19, 13)], 0.050, 0.0075, ceramic('pr_tile', (0.060, 0.074, 0.080), (0.020, 0.026, 0.030), (0.205, 0.180, 0.155), 3), 31)
    shard('CeramicShard2', [(-15, -9), (4, -16), (17, -2), (6, 14), (-12, 9)], 0.034, 0.0036, ceramic('pr_celadon', (0.335, 0.420, 0.330), (0.215, 0.300, 0.230), (0.50, 0.44, 0.35), 6, crackle=0.75), 32)

    # ================================================================ snow, petal
    k.model('SnowClump')

    def snow():
        t = W.T('pr_snow')
        p = t.p
        mid, fine = t.noise(p, 190, 5, 0.65, 0.2, 1), t.noise(p, 1100, 3, 0.6, 0, 2)
        c = t.mix((0.80, 0.83, 0.88), (0.66, 0.72, 0.81), (mid * 0.75 + fine * 0.25).smooth(0.40, 0.62))
        a = t.ao(0.008)
        c = t.mix(c, (0.42, 0.50, 0.64), (1.0 - a).smooth(0.15, 1.0) * 0.6)
        return t.done(c, 0.92, 0.0, (mid - 0.5) * 0.0011 + (fine - 0.5) * 0.00030)
    sn = snow()

    def clump(hi):
        """Lumps that melted together, seen from their middle: even triangles in all directions"""
        import bmesh
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=7 if hi else 2, radius=1)
        u = np.array([v.co[:] for v in b.verts])
        F_ = [[v.index for v in f.verts] for f in b.faces]
        b.free()
        rng = np.random.default_rng(8)
        C = rng.normal(0, 1, (9, 3)) * [0.010, 0.0055, 0.010]
        rr = rng.uniform(0.008, 0.015, 9)
        lo, up = np.zeros(len(u)), np.full(len(u), 0.05)
        for _ in range(24):
            m = (lo + up) / 2
            d = np.linalg.norm((u * m[:, None])[:, None] - C[None], axis=2) - rr
            s_ = -0.0065 * np.log(np.exp(-d / 0.0065).sum(1))
            lo, up = np.where(s_ < 0, m, lo), np.where(s_ < 0, up, m)
        if hi:
            lo = lo + 0.0006 * np.sin(u[:, 0] * 11 + u[:, 1] * 7) * np.sin(u[:, 2] * 13 - u[:, 1] * 9)
        o = obj('snow', u * lo[:, None], F_, sn if hi else None, None, 80, False)
        o['uvok'] = False
        return o
    k.part('clump', clump, dens=0.80, cage=0.0050)

    k.model('PetalSingle')

    def petal_mat():
        t = W.T('pr_petal')
        p = t.p
        x, z = t.x, t.z
        u = z * -1.0 / 0.0135 + 0.5                                                 # 0 at the base, 1 at the notch
        a = (x / (u + 0.35).max(0.2)) * 520.0
        v = ((a + (t.noise(p, 300, 3, 0.5, 0, 1) - 0.5) * 1.4).sin().abs()).smooth(0.24, 0.05) * u.smooth(0.0, 0.3)
        mid = t.noise(p, 420, 4, 0.6, 0.2, 2)
        c = t.mix((0.62, 0.180, 0.235), (0.84, 0.600, 0.625), (u + (mid - 0.5) * 0.35).smooth(0.05, 0.55))
        c = t.mix(c, (0.90, 0.760, 0.760), (u + (mid - 0.5) * 0.25).smooth(0.70, 1.05) * 0.7)
        c = t.mix(c, (0.66, 0.300, 0.350), v * 0.42)
        return t.done(c, 0.52 + (mid - 0.5) * 0.12, 0.0, v * 0.00005 + (mid - 0.5) * 0.00005)
    pm = petal_mat()

    def petal(hi):
        nu, nv = (40, 30) if hi else (4, 5)
        V, F_, U = [], [], []
        for j in range(nv + 1):
            v = j / nv
            w = 0.0066 * (math.sin(min(v * 1.12, 1.0) * math.pi * 0.62) ** 0.8) * (1 - 0.35 * max(0, (v - 0.75) / 0.25) ** 2) + 0.0007
            for i in range(nu + 1):
                s = i / nu * 2 - 1
                notch = 0.0016 * math.exp(-(s / 0.22) ** 2) * max(0, (v - 0.8) / 0.2) - 0.0013 * max(0, (v - 0.7) / 0.3) * s * s
                z = 0.0070 - v * 0.0140 + notch
                y = 0.0030 * (s * s) * (0.35 + 0.65 * v) + 0.0022 * (v - 0.4) ** 2 * 4 * (0.6 - v) - (0.0004 * math.sin(s * 9) * v if hi else 0)
                V.append((s * w, y, z))
        m = nu + 1
        for j in range(nv):
            for i in range(nu):
                F_.append([j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i])
        o = obj('petal', V, F_, pm if hi else None, [(V[q][0], V[q][2]) for f in F_ for q in f], 80, False)
        if sum(p.normal.z * p.area for p in o.data.polygons) < 0:
            o.data.flip_normals()
            geo.shade(o, 80)
        return o
    k.part('petal', petal, dens=2.6, cage=0.0010, own=True, copies=[behind])
    return k
