"""Smaller geometry files and cleaner light maps: same formats, better order.

    import ff_whitebell_pack as pack
    lay = pack.layout(objs, size)               in place of bake.Layout
    res = pack.light(lay, sun, ...)             in place of bake.light
    pack.install(res, lay)                      before bake.export()
    pack.crowns(res, lay, sun)                  light of far crowns made of pictures (called by install)

Triangles stay in the order in which the kit made them (the four corners of a board follow each other), and every value is snapped to a
grid that is finer than anybody can see. Both help the deflate step a lot: 9 bytes per triangle instead of 16.

Large materials are cut into a few compact blocks at the middle of their longest side; small ones stay one draw call. What only shows its
upper side (snow, tiles) is left out of the picture in the wet floor. Triangles that turn their back on every point of the yard are dropped.
"""
import io, math, os, pickle

import bpy
import numpy as np

from ff import bake, geo, img, mat, rend, sfa

STEP = 1 / 512            # metres
UV = 1 / 1024             # of a picture
LUV = 1 / 8192            # of the light map
TINT = 8                  # of 255
COVER = 16                # of 255
COARSE = {'cliff': 8, 'rock': 2, 'bark': 2, 'snow': 2, 'pine': 4}     # times STEP


def weld(tri, attrs):
    """unique vertices, triangles in the given order"""
    n = len(attrs[0])
    keys = np.concatenate([np.ascontiguousarray(a).reshape(n, -1).view(np.uint8).reshape(n, -1) for a in attrs], 1)
    void = np.ascontiguousarray(keys).view(np.dtype((np.void, keys.shape[1]))).ravel()
    _, first, inv = np.unique(void, return_index=True, return_inverse=True)
    tri = inv.reshape(-1)[tri]
    bad = (tri[:, 0] == tri[:, 1]) | (tri[:, 1] == tri[:, 2]) | (tri[:, 0] == tri[:, 2])
    return tri[~bad], [a[first] for a in attrs]


def add_mesh(w, mat, tri, pos, nrm, tan=None, uv=None, luv=None, col=None, joints=None, weights=None, extra=None, name='', flags=0):
    """see ff.sfa.add_mesh (rigid meshes only)"""
    tri = np.asarray(tri, np.int64).reshape(-1, 3)
    pos = np.asarray(pos, float)
    V = len(pos)
    lo = np.floor(pos.min(0) * 64) / 64
    q, k = STEP / 4, 4 * next((v for n_, v in COARSE.items() if name.endswith(n_)), 1)
    while (pos.max(0) - lo).max() / q > 65000:
        q, k = q * 2, max(1, k // 2)
    qp = (np.round((pos - lo) / (q * k)) * k).astype(np.uint16)
    qn = sfa.oct_encode(nrm)
    qt = np.concatenate([sfa.oct_encode(tan[:, :3]), (tan[:, 3:4] < 0).astype(np.int8)], 1)
    uv = np.array(uv, float)
    uv[:, 1] = 1 - uv[:, 1]
    uo = np.floor((uv.min(0) + uv.max(0)) / 2)
    m = max(np.abs(uv - uo).max(), 1e-6)
    b = 13
    while m * 2 ** b > 32767:
        b -= 1
    s = max(1, int(round(UV * 2 ** b)))
    qu = (np.round((uv - uo) * 2 ** b / s) * s).clip(-32767, 32767).astype(np.int16)
    l = np.zeros((V, 2)) if luv is None else np.stack([luv[:, 0], 1 - luv[:, 1]], 1)
    s = LUV * 65536
    ql = (np.round(l * 65535 / s) * s).clip(0, 65535).astype(np.uint16)
    c = np.array(col, float) * 255
    c[:, :3] = np.round(c[:, :3] / TINT) * TINT
    c[:, 3] = np.round(c[:, 3] / COVER) * COVER
    qc = c.clip(0, 255).astype(np.uint8)
    qe = (np.round((np.zeros(V) if extra is None else np.asarray(extra)).clip(0, 1) * 255) * 257).astype(np.uint16).reshape(-1, 1)
    tri, attrs = weld(tri, [qp, qn, qt, qu, ql, qc, qe])
    out = []
    for t, a in sfa.split(tri, attrs):
        d = {'mat': mat, 'nv': int(len(a[0])), 'ni': int(t.size), 'fl': int(flags), 'q': [float(x) for x in lo] + [q],
             'us': 32767 / 2 ** b, 'uo': [float(uo[0]), float(uo[1])]}
        p = lo + a[0] * q
        d['bb'] = [round(float(x), 4) for x in list(p.min(0)) + list(p.max(0))]
        if name:
            d['name'] = name
        d['p'], d['nr'], d['tn'], d['uv'] = w.add(a[0], 'u16'), w.add(a[1], 'i8'), w.add(a[2], 'i8'), w.add(a[3], 'i16')
        if luv is not None:
            d['lu'] = w.add(a[4], 'u16')
        d['c'] = w.add(a[5], 'u8')
        if extra is not None:
            d['e'] = w.add(a[6], 'u16')
        d['i'] = w.add(t.reshape(-1).astype(np.uint16), 'u16')
        out.append(d)
    return out


PIECE = 5600              # triangles in one block, about
UPWARD = ('snow', 'roof')


def blocks(mid, idx, n):
    """cut the triangles idx into n compact blocks"""
    if n < 2:
        return [idx]
    q = mid[idx]
    a = int(np.argmax([np.percentile(q[:, 0], 96) - np.percentile(q[:, 0], 4), 0, np.percentile(q[:, 2], 96) - np.percentile(q[:, 2], 4)]))
    o = idx[np.argsort(q[:, a], kind='stable')]
    k = len(o) * (n // 2) // n
    return blocks(mid, np.sort(o[:k]), n // 2) + blocks(mid, np.sort(o[k:]), n - n // 2)


def add_parts(w, parts, mats, name='', pivot=(0, 0, 0), cells=1):
    """see ff.bake.add_parts"""
    groups, out = {}, []
    for p in parts:
        if p['mat'] not in mats:
            mats.append(p['mat'])
        fl = p['fl'] & ~2 if p['mat'] in UPWARD and cells > 1 else p['fl']
        groups.setdefault((p['mat'], fl, p['luv'] is not None), []).append(p)
    for (m, fl, has), ps in sorted(groups.items(), key=lambda k: (k[0][0], k[0][1])):
        gear = mat.REG[m]['gear']
        c = {k: np.concatenate([p[k] for p in ps]) for k in ('pos', 'nrm', 'uv', 'tint', 'wind')}
        luv = np.concatenate([p['luv'] for p in ps]) if has else None
        nt = len(c['pos']) // 3
        n = min(4, max(1, round(nt / PIECE))) if cells > 1 else 1
        for b in blocks(c['pos'].reshape(-1, 3, 3).mean(1), np.arange(nt), n):
            s = (b[:, None] * 3 + np.arange(3)).ravel()
            col = c['tint'][s].copy()
            if not gear:
                col[:, :3] = np.sqrt(np.clip(col[:, :3], 0, 1))
            out += sfa.add_mesh(w, mats.index(m), np.arange(len(s)).reshape(-1, 3), c['pos'][s] - pivot, c['nrm'][s], bake.tangents(c['pos'][s], c['nrm'][s], c['uv'][s]),
                                c['uv'][s], None if luv is None else luv[s], np.clip(col, 0, 1), extra=c['wind'][s] if c['wind'][s].any() else None, name=name + m, flags=fl)
    return out


# ------------------------------------------------------------------ light map

def layout(objs, size, pad=2):
    """bake.Layout, but rough stone (tag lmsoft) is unfolded by its rounded shape: a few large islands in place of one for every facet"""
    real = bake._faces

    def faces(o, dg):
        ps = real(o, dg)
        if ps and o.get('lmsoft'):
            pos = np.concatenate([p['pos'] for p in ps])
            _, inv = bake.weld(pos)
            f = pos.reshape(-1, 3, 3)
            n = np.repeat(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), 3, 0)
            m = np.stack([np.bincount(inv, n[:, i]) for i in range(3)], 1)
            m = (m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12))[inv]
            j = 0
            for p in ps:
                p['true'], p['nrm'] = p['nrm'], m[j:j + len(p['pos'])]
                j += len(p['pos'])
        return ps
    bake._faces = faces
    try:
        lay = bake.Layout(objs, size=size, pad=pad)
    finally:
        bake._faces = real
    for p in lay.parts:
        if 'true' in p:
            p['nrm'] = p.pop('true')
    return lay


def raster(tri, nrm, d, n):
    """n x n picture (row 0 = top) of the cosine between the rounded normal and the direction d; tri = (m, 3, 2) light map positions, nrm = (m, 3, 3), -9 where nothing lies"""
    out = np.full((n, n), -9, np.float32)
    P = np.stack([tri[..., 0] * n - .5, (1 - tri[..., 1]) * n - .5], -1)
    lo, hi = np.ceil(P.min(1) - 1e-3).astype(int).clip(0, n - 1), np.floor(P.max(1) + 1e-3).astype(int).clip(0, n - 1)
    a, e, f = P[:, 0], P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]
    det = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
    ok = (np.abs(det) > 1e-9) & (hi >= lo).all(1)
    D = nrm @ d
    G = np.stack([(nrm[:, i] * nrm[:, j]).sum(-1) for i, j in ((0, 1), (0, 2), (1, 2))], 1)
    for i in np.flatnonzero(ok):
        x, y = np.arange(lo[i, 0], hi[i, 0] + 1) - a[i, 0], np.arange(lo[i, 1], hi[i, 1] + 1)[:, None] - a[i, 1]
        u, v = (x * f[i, 1] - y * f[i, 0]) / det[i], (y * e[i, 0] - x * e[i, 1]) / det[i]
        k = (u >= -.02) & (v >= -.02) & (u + v <= 1.02)
        w = 1 - u - v
        c = w * D[i, 0] + u * D[i, 1] + v * D[i, 2]
        l = w * w + u * u + v * v + 2 * (w * u * G[i, 0] + w * v * G[i, 1] + u * v * G[i, 2])
        s = out[lo[i, 1]:hi[i, 1] + 1, lo[i, 0]:hi[i, 0] + 1]
        s[k] = (c / np.sqrt(np.maximum(l, 1e-4)))[k]
    return out


def sunmask(res, lay, sun):
    """what the bake measured is the open share of the sun times the softening that the renderer applies where light grazes a rounded surface; this divides
    the second out. Surfaces that turn away from the sun are unknown: whatever lies there never shows"""
    P, N = [], []
    for p in lay.parts:
        if p['luv'] is None or p['lm'] == 'point':
            continue
        q, l, n = (p[k].reshape(-1, 3, c) for k, c in (('pos', 3), ('luv', 2), ('nrm', 3)))
        if p['lm'] in bake.PLANES:
            a, b, c, g = bake.PLANES[p['lm']]
            f = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            k = f[:, c] * g > .35 * np.linalg.norm(f, axis=1)
            l, n = l[k], n[k]
        P.append(l)
        N.append(n)
    if lay.cards is not None:                                                             # leaf cards were measured lying nearly flat
        cen, nor, org, ex, ey = lay.cards
        up = nor * .35 + np.array([0, 1.0, 0])
        up = np.repeat((up / np.linalg.norm(up, axis=1, keepdims=True))[:, None], 3, 1)
        for t in ((org, org + ex, org + ex + ey), (org, org + ex + ey, org + ey)):
            P.append(np.stack(t, 1))
            N.append(up)
    d = np.asarray(sun[0], float)
    c = raster(np.concatenate(P), np.concatenate(N).astype(float), d / np.linalg.norm(d), res['S'].shape[0])
    t2 = 1 / np.clip(c, .03, 1) ** 2 - 1
    k = 2 / (1 + np.sqrt(1 + np.clip(.125 * t2, 0, 1) * t2))
    return np.where(c > .03, np.clip(res['S'] / k, 0, 1), 0).astype(np.float32), c > -.25


def needles(lay, m='snow', limit=18):
    """Reducing a mesh leaves needles behind: triangles as thin as a hair with a corner of almost 180 degrees, which then rules the smooth normal of its point, and a flat
    patch of snow is lit like a steep wall. Such points listen to their other faces. Returns the triangles around them with the weight of the healed corners"""
    out, c = [], 0
    for p in lay.parts:
        if p['mat'] != m or p['kind'] != 'static' or p['luv'] is None:
            continue
        P, N = p['pos'].reshape(-1, 3, 3).astype(float), p['nrm'].reshape(-1, 3, 3).astype(float)
        v = np.unique(np.concatenate([np.round(P.reshape(-1, 3) * 2000), np.round(N.reshape(-1, 3) * 50)], 1).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1, 3)
        f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        f /= np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]
        a, b = P[:, [1, 2, 0]] - P, P[:, [2, 0, 1]] - P
        w = np.degrees(np.arccos(np.clip((a * b).sum(-1) / np.maximum(np.linalg.norm(a, axis=-1) * np.linalg.norm(b, axis=-1), 1e-12), -1, 1)))
        flat = w > 150
        n = v.max() + 1
        bad, old = np.zeros(n, bool), np.zeros((n, 3))
        bad[v[flat]] = True
        old[v.reshape(-1)] = N.reshape(-1, 3)
        new = np.stack([np.bincount(v.reshape(-1), (np.where(flat, 0, w) * f[:, None, i]).reshape(-1), n) for i in range(3)], 1)
        l = np.linalg.norm(new, axis=1)
        new /= np.maximum(l, 1e-9)[:, None]
        bad &= (l > 1) & ((old * new).sum(1) < math.cos(math.radians(limit)))
        k = bad[v]
        N[k] = new[v[k]]
        p['nrm'] = N.reshape(-1, 3).astype(p['nrm'].dtype)
        t = k.any(1)
        out.append((P[t], N[t], p['luv'].reshape(-1, 3, 2)[t].astype(float), k[t].astype(float)))
        c += int(bad.sum())
    bake.log('%d points of the snow freed from needles' % c)
    return out


def slivers(res, lay, sun, healed=()):
    """Edges narrower than a texel of the sun mask slipped through the bake and took the mean of whatever lies near them in the picture: dots of sunlight along a ledge
    in the shade. Each of them sends its own rays to the sun, and so does the snow that needles() has healed"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    S, cov = res['S'], res['cover']
    n = S.shape[0]
    f = n // len(res['ok'])
    known = cov & np.repeat(np.repeat(res['ok'], f, 0), f, 1)
    d = np.asarray(sun[0], float)
    d = d / np.linalg.norm(d)
    O, J, W = [], [], []
    for p in lay.parts:
        if p['luv'] is None or p['lm'] == 'point' or p['kind'] != 'static' or p.get('late'):
            continue
        P, N, l = (p[k].reshape(-1, 3, c).astype(float) for k, c in (('pos', 3), ('nrm', 3), ('luv', 2)))
        q = np.stack([l[..., 0] * n, (1 - l[..., 1]) * n], -1)
        e = np.stack([np.linalg.norm(q[:, (i + 1) % 3] - q[:, i], axis=1) for i in range(3)], 1)
        i, r, m = e.argmax(1), np.arange(len(q)), np.maximum(e.max(1), 1e-9)
        o = np.stack([i, (i + 1) % 3, (i + 2) % 3], 1)                                      # the longest side first, then the corner across from it
        a, b, c = (q[r, o[:, k]] for k in range(3))
        w = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) / m
        t = w < 1.5
        if p['lm'] in bake.PLANES:                                                          # a wall that stands on one line of texels keeps the light of its edge
            u = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
            j = bake.PLANES[p['lm']][2]
            t &= (np.abs(u[:, j]) > .35 * np.linalg.norm(u, axis=1)) | (np.ptp(P[..., j], axis=1) < .3)
        t = np.nonzero(t)[0]
        if not len(t):
            continue
        k = np.ceil(2 * m[t]).astype(int) + 1                                               # points half a texel apart along the middle of the strip
        T = np.repeat(t, k)
        s = (np.arange(len(T)) - np.repeat(np.cumsum(k) - k, k) + .5) / np.repeat(k, k)
        g = np.clip(((c - a) * (b - a)).sum(1) / m ** 2, 1e-4, 1 - 1e-4)[T]
        w = np.where((s <= g)[:, None], np.stack([2 - s - s / g, s, s / g], 1), np.stack([1 - s, s + (s - g) / (1 - g), 1 - (s - g) / (1 - g)], 1)) / 2
        at = lambda v: (v[T[:, None], o[T]] * w[..., None]).sum(1)
        u = np.clip(at(q).astype(int), 0, n - 1)
        y = at(N)
        y /= np.maximum(np.linalg.norm(y, axis=1, keepdims=True), 1e-9)
        z = y @ d
        k = ~known[u[:, 1], u[:, 0]] & (z > .03)
        O.append((at(P) + y * .003)[k])
        J.append((u[:, 1] * n + u[:, 0])[k])
        W.append(z[k])
    for P, N, l, h in healed:
        for P_, N_, l_, h_ in zip(P, N, l, h):
            q = np.stack([l_[:, 0] * n, (1 - l_[:, 1]) * n], 1)
            x, y = (g.reshape(-1) / 2 + .25 for g in np.meshgrid(*(np.arange(int(2 * q[:, i].min()), int(2 * q[:, i].max()) + 1) for i in (0, 1))))      # four points in every texel
            a, b = q[1] - q[0], q[2] - q[0]
            D = a[0] * b[1] - a[1] * b[0]
            if abs(D) < 1e-6:
                continue
            u, v = ((x - q[0, 0]) * b[1] - (y - q[0, 1]) * b[0]) / D, ((y - q[0, 1]) * a[0] - (x - q[0, 0]) * a[1]) / D
            w = np.stack([1 - u - v, u, v], 1)
            w = w[(w > -.02).all(1) & (w @ h_ > .12)]                                       # only where the healed corners had a say
            o, m_ = w @ P_, w @ N_
            z = (m_ / np.linalg.norm(m_, axis=1, keepdims=True)) @ d if len(w) else np.zeros(0)
            k = z > .03
            t = (w @ q).astype(int).clip(0, n - 1)[k]
            O.append(o[k] + N_.mean(0) * .003)
            J.append(t[:, 1] * n + t[:, 0])
            W.append(z[k])
            res['ok'][t[:, 1] // f, t[:, 0] // f] = False                                   # their sky light runs across from the healthy snow around them
    O, J, W = np.concatenate(O), np.concatenate(J), np.concatenate(W)
    st = [p for p in lay.parts if p['kind'] == 'static']
    leaf = np.concatenate([np.full(len(p['pos']) // 3, mat.REG[p['mat']].get('sh', 'std') == 'leaf') for p in st])
    T = np.concatenate([p['pos'].reshape(-1, 3, 3) for p in st]).astype(float)
    tree = BVHTree.FromPolygons([tuple(v) for v in T.reshape(-1, 3).tolist()], np.arange(len(T) * 3).reshape(-1, 3).tolist(), epsilon=0)
    v, open_ = Vector(d), np.zeros(len(O))
    for i, o in enumerate(O):
        o, x = Vector(o), 1.0
        for _ in range(12):
            h = tree.ray_cast(o, v, 200)
            if h[0] is None:
                break
            if not leaf[h[2]]:
                x = 0.0
                break
            x *= .72                                                                        # a needle card lets part of the light through
            o = h[0] + v * .004
        open_[i] = x
    k, j = np.unique(J, return_inverse=True)
    j = j.reshape(-1)
    S.reshape(-1)[k] = (np.bincount(j, W * open_) / np.bincount(j, W)).astype(np.float32)
    res['thin'] = np.zeros((n, n), bool)
    res['thin'].reshape(-1)[k] = True
    bake.log('%d texels of thin edges and healed snow measured with %d rays: %.0f %% of them in the sun' % (len(k), len(O), 100 * open_.mean()))


def light(lay, sun, spp, sun_spp, grid, solids, keep=None, only=()):
    """bake.light, but normals are measured in the space it expects (or every surface that lies inside a solid is thrown away). The sun mask stays as
    measured, see sunmask(). keep = start of file names under which every finished pass is kept, so that a job that was stopped goes on where it was.
    only = numbers of the passes to work on (1 indirect, 2 sky, 3 places, 4 normals, 5 sun); the result is then worth nothing, but the passes are kept"""
    real, work, count = bake.inside, bake._bake, [0]

    def one(objs, images, kind_, passes, n):
        count[0] += 1
        f = '%s_%d.pkl' % (keep, count[0])
        if keep and os.path.exists(f):
            bake.log('pass %d taken from %s' % (count[0], f))
            return pickle.load(open(f, 'rb'))
        if only and count[0] not in only:
            return [np.zeros((im.size[1], im.size[0], 4), np.float32) for im in images]
        out = work(objs, images, kind_, passes, n)
        if keep:
            pickle.dump(out, open(f + '.tmp', 'wb'), 4)
            os.replace(f + '.tmp', f)
        return out
    bake._bake = one

    def inside(pts, sol, shrink=None):
        """columns and walls may stay a hand's breadth behind their collision without counting as buried"""
        if shrink is not None:
            return real(pts, sol, shrink)
        thin = [dict(s, r=max(s['r'] - .06, .01)) if s['k'] != 'box' else dict(s, min=[s['min'][0] + .06, s['min'][1], s['min'][2] + .06], max=[s['max'][0] - .06, s['max'][1], s['max'][2] - .06]) for s in sol]
        return real(pts, thin)
    bake.inside = inside
    bpy.context.scene.render.bake.normal_space = 'OBJECT'
    try:
        res = bake.light(lay, sun, spp, sun_spp, grid, solids)
    finally:
        bake.inside, bake._bake = real, work
    res['raw'] = True
    return res


def pyramid(a, ok):
    """fill the texels without data from ever coarser means, without steps"""
    from scipy.ndimage import zoom
    a, w = a.astype(np.float32), ok.astype(np.float32)[..., None]
    lv = [(a * w, w)]
    while lv[-1][1].shape[0] > 1:
        c, v = lv[-1]
        n = c.shape[0] // 2
        lv.append((c.reshape(n, 2, n, 2, -1).sum((1, 3)), v.reshape(n, 2, n, 2, 1).sum((1, 3))))
    out = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)
    for c, v in lv[-2::-1]:
        up = zoom(out, (2, 2, 1), order=1, mode='nearest', grid_mode=True) if len(c) > 2 else np.repeat(np.repeat(out, 2, 0), 2, 1)
        t = np.clip(v, 0, 1)
        out = np.where(v > 0, c / np.maximum(v, 1e-6), 0) * t + up * (1 - t)
    return out


def jpg(path, a, q, sub):
    from PIL import Image
    b = io.BytesIO()
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(a[..., 0] if a.shape[-1] == 1 else a).save(b, 'JPEG', quality=q, subsampling=sub, optimize=True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'wb').write(b.getvalue())
    return len(b.getvalue())


def save_maps(res, lay, base, ql=78, qs=68):
    """lm.jpg and sun.jpg; see ff.bake.save_maps. What lies between the islands runs softly from one to the next, noise finer than a texel of the light map
    is smoothed inside each island, and the hair lines that paving joints leave in the sun mask are closed"""
    from scipy.ndimage import distance_transform_edt, gaussian_filter, grey_closing
    L, ok = res['L'], res['ok']
    rng = float(np.percentile(L[ok].max(-1), 99.7))
    near = distance_transform_edt(~ok) <= 1.5
    a = jpg(os.path.join(mat.OUT, base, 'lm.jpg'), pyramid(np.power(np.clip(L / rng, 0, 1), 1 / 2.2), near), ql, 2)
    S = res['S'].copy()
    n = S.shape[0]
    big = np.repeat(np.repeat(ok, n // len(ok), 0), n // len(ok), 1) & res.get('cover', np.ones_like(S, bool)) | res.get('thin', np.zeros_like(S, bool))
    fl = np.concatenate([p['luv'] for p in lay.parts if p['luv'] is not None and p['lm'] == 'top' and p['mat'] == 'slate'])
    lo, hi = np.floor(fl.min(0) * n).astype(int), np.ceil(fl.max(0) * n).astype(int)
    b = np.s_[n - hi[1]:n - lo[1], lo[0]:hi[0]]
    S[b] = grey_closing(S[b], 3)
    w = gaussian_filter(big.astype(np.float32), .8)
    S = np.where(big, gaussian_filter(np.where(big, S, 0), .8) / np.maximum(w, 1e-3), S)
    c = jpg(os.path.join(mat.OUT, base, 'sun.jpg'), pyramid(S[..., None], distance_transform_edt(~big) <= 1.5), qs, 0)
    bake.log('lm.jpg %.0f KB (range %.2f), sun.jpg %.0f KB' % (a / 1024, rng, c / 1024))
    return {'img': base + '/lm.jpg', 'range': round(rng, 4)}, {'img': base + '/sun.jpg'}


EYES = np.array([(x, y, z) for x in (-15, 15) for y in (-7, 7) for z in (-17, 17)], float)       # every place an eye or its mirror image can be, and more


def unseen(lay):
    """leave out what nobody in the yard can ever see from the front"""
    a = b = 0
    for p in lay.parts:
        if p['kind'] != 'static' or mat.REG[p['mat']].get('two'):
            continue
        q = p['pos'].reshape(-1, 3, 3).astype(float)
        n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        k = (n @ EYES.T - (n * q[:, 0]).sum(1)[:, None]).max(1) > 0
        a, b = a + len(k), b + (~k).sum()
        k = np.repeat(k, 3)
        for f in ('pos', 'nrm', 'uv', 'tint', 'wind', 'luv'):
            if p.get(f) is not None:
                p[f] = p[f][k]
    lay.parts = [p for p in lay.parts if len(p['pos'])]
    bake.log('%d of %d triangles can never be seen' % (b, a))


def crowns(res, lay, sun, m='pinef', dense=1.5):
    """Light of the far crowns. Each pad is three pictures stuck through one another and was measured at its middle, that is in the dark of its own needles.
    Here a pad is a flat cloud of needles instead: sun and sky reach its upper side through whatever solid things and other pads lie in the way.
    dense = weakening of light that crosses a pad through its middle"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    cen, wid, blk = [], [], []
    n = res['L'].shape[0]
    for p in lay.parts:
        if p['mat'] == m and p['luv'] is not None:
            key, inv = np.unique(np.round(p['luv'] * n * 8).astype(np.int64), axis=0, return_inverse=True)
            inv = inv.reshape(-1)
            for i in range(len(key)):
                q = p['pos'][inv == i]
                cen.append((q.min(0) + q.max(0)) / 2)
                wid.append(math.hypot(*(q.max(0) - q.min(0))[[0, 2]]))
                blk.append(p['luv'][inv == i][0])
    if not cen:
        return
    cen, wid = np.array(cen, float), np.array(wid)
    _, pad = np.unique(np.round(cen[:, [0, 2]] * 25), axis=0, return_inverse=True)          # the pictures of one pad share their axis
    pad = pad.reshape(-1)
    k = pad.max() + 1
    c = np.stack([np.bincount(pad, cen[:, i], k) for i in range(3)], 1) / np.bincount(pad, minlength=k)[:, None]
    r = np.bincount(pad, wid, k) / np.bincount(pad, minlength=k) * .42
    ax = np.stack([r, r * .42, r], 1)
    solid = np.concatenate([p['pos'].reshape(-1, 3, 3) for p in lay.parts if p['kind'] == 'static' and mat.REG[p['mat']].get('sh', 'std') == 'std' and p['mat'] != 'bark'])
    tree = BVHTree.FromPolygons([tuple(v) for v in solid.reshape(-1, 3).tolist()], np.arange(len(solid) * 3).reshape(-1, 3).tolist(), epsilon=0)

    def through(o, d, own):
        """share of light from direction d that reaches the point o"""
        if tree.ray_cast(Vector(o + d * .15), Vector(d), 200)[0] is not None:
            return 0.0
        a, b = d / ax, (o - c) / ax
        A, B, C = (a * a).sum(1), (a * b).sum(1), (b * b).sum(1) - 1
        q = np.sqrt(np.maximum(B * B - A * C, 0))
        s = np.maximum(-B + q, 0) - np.maximum(-B - q, 0)                                   # way through each pad, in metres
        s[own] *= .35                                                                       # its own needles count less: the picture is its outside
        return math.exp(-dense * (s / (2 * ax[:, 1])).sum())
    g = (np.arange(24) + .5) / 24                                                           # directions of the sky, evenly weighted for a level surface
    t = np.arange(24) * 2.39996
    sky = np.stack([np.sqrt(g) * np.cos(t), np.sqrt(1 - g), np.sqrt(g) * np.sin(t)], 1)
    d = np.asarray(sun[0], float)
    d = d / np.linalg.norm(d)
    h = np.stack([np.sqrt(1 - (1 - g[::2]) ** 2) * np.cos(t[::2] * 1.7), 1 - g[::2], np.sqrt(1 - (1 - g[::2]) ** 2) * np.sin(t[::2] * 1.7)], 1)     # points of the upper side
    S, A = np.zeros(k), np.zeros(k)
    for i in range(k):
        w = np.maximum(h @ d, 0) + .05
        S[i] = sum(w_ * through(c[i] + q * ax[i], d, i) for q, w_ in zip(h, w)) / w.sum()
        A[i] = np.mean([through(c[i] + h[j % len(h)] * ax[i], v, i) for j, v in enumerate(sky)])
    lit = np.concatenate([p['luv'] for p in lay.parts if p['mat'] == 'pine'])                # the near pines show how bright a free needle is
    i = np.clip(np.stack([(1 - lit[:, 1]) * n, lit[:, 0] * n], 1).astype(int), 0, n - 1)
    v = res['L'][i[:, 0], i[:, 1]]
    free = v[np.argsort(v.sum(1))[int(len(v) * .75):int(len(v) * .95)]].mean(0)
    f = res['S'].shape[0] // n
    cov = res.get('cover')
    for j, q in enumerate(blk):
        y, x = int((1 - q[1]) * n), int(q[0] * n)
        b, B = np.s_[max(y - 1, 0):y + 2, max(x - 1, 0):x + 2], np.s_[max(y - 1, 0) * f:(y + 2) * f, max(x - 1, 0) * f:(x + 2) * f]
        res['L'][b], res['ok'][b] = free * (.30 + .70 * A[pad[j]]), True
        res['S'][B] = S[pad[j]]
        if cov is not None:
            cov[B] = True
    bake.log('%d pads of far crowns: sun %.2f, sky %.2f' % (k, S.mean(), A.mean()))


def feet(lay, deep=.05, mats=('ashlar', 'deco')):
    """walls that end exactly on the floor run on below it, or the mirror in the wet paving shows a dotted line of sky along their foot"""
    c = 0
    for p in lay.parts:
        if p['kind'] != 'static' or p['mat'] not in mats:
            continue
        P, U = p['pos'].reshape(-1, 3, 3).astype(float), p['uv'].reshape(-1, 3, 2).astype(float)
        e, f, u, v = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0], U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
        n = np.cross(e, f)
        l = np.linalg.norm(n, axis=1)
        k = (np.abs(P[..., 1]) < .0015) & (np.abs(n[:, 1]) < .5 * l)[:, None] & (l > 1e-9)[:, None]
        if not k.any():
            continue
        ee, ef, ff, ey, fy = (e * e).sum(1), (e * f).sum(1), (f * f).sum(1), -e[:, 1] * deep, -f[:, 1] * deep       # the step down, measured in the plane of each triangle
        d = np.maximum(ee * ff - ef * ef, 1e-18)
        g = ((ff * ey - ef * fy) / d)[:, None] * u + ((ee * fy - ef * ey) / d)[:, None] * v
        P[k] -= [0, deep, 0]
        U += g[:, None] * k[..., None]
        p['pos'], p['uv'] = P.reshape(-1, 3).astype(p['pos'].dtype), U.reshape(-1, 2).astype(p['uv'].dtype)
        c += int(k.any(1).sum())
    bake.log('%d triangles of wall feet run on below the floor' % c)


def install(res=None, lay=None, sun=None):
    sfa.add_mesh, bake.add_parts = add_mesh, add_parts
    if lay is not None:
        feet(lay)
        if res.get('raw'):
            healed = needles(lay)
            res['S'], res['cover'] = sunmask(res, lay, sun)
            slivers(res, lay, sun, healed)
        crowns(res, lay, sun)
        unseen(lay)
        bake.save_maps = lambda r, base, *q: save_maps(r, lay, base)
