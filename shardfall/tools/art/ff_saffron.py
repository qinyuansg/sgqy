"""Helpers for the Saffron Works court: solid noise, rock volumes, a fast mesh builder, cloth with a cache, culling.

Everything uses game coordinates (x right, y up, -z forward) in metres, like the ff library.
"""
import tempfile
import hashlib, math, os, time
import numpy as np
import bpy
from ff import bake, geo, img, mat, rend, sfa

TMP = os.environ.get('SAFFRON_TMP', os.path.join(tempfile.gettempdir(), 'saffron'))
CACHE = os.path.join(TMP, 'cache')


def log(*a):
    print('[saffron]', *a, flush=True)


# ------------------------------------------------------------------ solid noise

_rng = np.random.default_rng(90125)
_perm = np.concatenate([_rng.permutation(256)] * 3).astype(np.int32)
_g = _rng.normal(size=(256, 3)).astype(np.float32)
_g /= np.linalg.norm(_g, axis=1, keepdims=True)


def perlin(p, seed=0):
    """Gradient noise at points p (n, 3), roughly -1..1"""
    p = np.asarray(p, np.float32)
    q = np.floor(p)
    f = p - q
    i = q.astype(np.int64)
    x, y, z = ((i[:, 0] + seed * 57) & 255).astype(np.int32), ((i[:, 1] + seed * 131) & 255).astype(np.int32), ((i[:, 2] + seed * 23) & 255).astype(np.int32)
    u = f * f * f * (f * (f * 6 - 15) + 10)

    def c(a, b, d):
        h = _perm[_perm[_perm[(x + a) & 255] + ((y + b) & 255)] + ((z + d) & 255)]
        g = _g[h]
        return g[:, 0] * (f[:, 0] - a) + g[:, 1] * (f[:, 1] - b) + g[:, 2] * (f[:, 2] - d)
    ux, uy, uz = u[:, 0], u[:, 1], u[:, 2]
    x00 = c(0, 0, 0) * (1 - ux) + c(1, 0, 0) * ux
    x10 = c(0, 1, 0) * (1 - ux) + c(1, 1, 0) * ux
    x01 = c(0, 0, 1) * (1 - ux) + c(1, 0, 1) * ux
    x11 = c(0, 1, 1) * (1 - ux) + c(1, 1, 1) * ux
    return ((x00 * (1 - uy) + x10 * uy) * (1 - uz) + (x01 * (1 - uy) + x11 * uy) * uz) * 1.5


def fbm(p, freq=1.0, octaves=4, gain=0.5, seed=0, ridged=False):
    p = np.asarray(p, np.float32) * np.asarray(freq, np.float32)
    out, a, t = np.zeros(len(p), np.float32), 1.0, 0.0
    for o in range(octaves):
        n = perlin(p, seed + o * 7)
        out += a * ((1 - np.abs(n) * 2) if ridged else n)
        t += a
        a *= gain
        p = p * 2.03
    return out / t


def _hash2(ix, iz, k):
    h = (ix.astype(np.int64) * 73856093) ^ (iz.astype(np.int64) * 19349663) ^ (np.asarray(k, np.int64) * 83492791)
    h = (h ^ (h >> 13)) * 1274126177
    h = h ^ (h >> 16)
    return h


def _u(h, s):
    v = (h * (2 * s + 1) + s * 7919) & 0xFFFFFF
    v = (v ^ (v >> 11)) * 48271 & 0xFFFFFF
    return v.astype(np.float32) / 0xFFFFFF


def cells2(x, z, key=0):
    """Cell noise in a plane; key = integer (array) that changes the pattern. Returns distance to the nearest border (cell units) and two
    random numbers per cell."""
    ix, iz = np.floor(x).astype(np.int64), np.floor(z).astype(np.int64)
    d1 = np.full(x.shape, 9.0, np.float32)
    d2 = np.full(x.shape, 9.0, np.float32)
    r1, r2 = np.zeros(x.shape, np.float32), np.zeros(x.shape, np.float32)
    for a in range(-1, 2):
        for b in range(-1, 2):
            h = _hash2(ix + a, iz + b, key)
            px, pz = ix + a + 0.15 + 0.7 * _u(h, 1), iz + b + 0.15 + 0.7 * _u(h, 2)
            d = np.sqrt((x - px) ** 2 + (z - pz) ** 2).astype(np.float32)
            nw = d < d1
            d2 = np.where(nw, d1, np.minimum(d2, d))
            d1 = np.where(nw, d, d1)
            r1 = np.where(nw, _u(h, 3), r1)
            r2 = np.where(nw, _u(h, 4), r2)
    return (d2 - d1) * 0.5, r1, r2


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ rock volumes

def nets(fn, lo, hi, h, chunk=700000):
    """Surface of the volume fn(points) < 0 (naive surface nets). fn is only evaluated where a coarse pass finds the surface.
    Returns vertices (n, 3) and quads (m, 4), facing out of the rock."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.maximum(np.ceil((hi - lo) / h).astype(int) + 1, 2)
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]

    def ev(I):
        P = np.stack([ax[0][I[0]], ax[1][I[1]], ax[2][I[2]]], 1)
        return np.concatenate([fn(P[k:k + chunk]) for k in range(0, len(P), chunk)]).astype(np.float32) if len(P) else np.zeros(0, np.float32)
    K = 4                                                    # coarse pass on every 4th sample
    ci = [np.unique(np.append(np.arange(0, n[i], K), n[i] - 1)) for i in range(3)]
    gi = np.meshgrid(*ci, indexing='ij')
    C = ev([g.ravel() for g in gi]).reshape(gi[0].shape)
    F = np.empty(n, np.float32)
    up = [np.clip(np.searchsorted(ci[i], np.arange(n[i]), 'right') - 1, 0, len(ci[i]) - 2) for i in range(3)]
    band = h * K * 2.2
    near = np.abs(C) < band
    from scipy.ndimage import maximum_filter
    near = maximum_filter(near, 3)
    cellnear = near[:-1, :-1, :-1]
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                cellnear = cellnear | near[a:near.shape[0] - 1 + a, b:near.shape[1] - 1 + b, c:near.shape[2] - 1 + c]
    F[:] = C[np.ix_(up[0], up[1], up[2])]
    m = cellnear[np.ix_(up[0], up[1], up[2])]
    I = np.nonzero(m)
    F[I] = ev(I)
    s = F < 0
    c0 = s[:-1, :-1, :-1]
    act = np.zeros(c0.shape, bool)
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                act |= s[a:n[0] - 1 + a, b:n[1] - 1 + b, c:n[2] - 1 + c] != c0
    A = np.nonzero(act)
    idx = np.full(act.shape, -1, np.int64)
    idx[A] = np.arange(len(A[0]))
    S, W = np.zeros((len(A[0]), 3)), np.zeros(len(A[0]))
    co = np.array([[a, b, c] for a in (0, 1) for b in (0, 1) for c in (0, 1)])
    val = np.stack([F[A[0] + a, A[1] + b, A[2] + c] for a, b, c in co], 1)
    for i in range(8):
        for j in range(i + 1, 8):
            if np.abs(co[i] - co[j]).sum() != 1:
                continue
            k = (val[:, i] < 0) != (val[:, j] < 0)
            t = np.where(k, val[:, i] / np.where(k, val[:, i] - val[:, j], 1), 0)
            S += np.where(k[:, None], co[i] + (co[j] - co[i]) * t[:, None], 0)
            W += k
    V = lo + (np.stack(A, 1) + S / np.maximum(W, 1)[:, None]) * h
    Q = []
    for d in range(3):
        e, f = (d + 1) % 3, (d + 2) % 3
        sl = [slice(None)] * 3
        a, b = list(sl), list(sl)
        a[d], b[d] = slice(0, -1), slice(1, None)
        ch = s[tuple(a)] != s[tuple(b)]
        ins = s[tuple(a)]
        k = np.stack(np.nonzero(ch), 1)
        k = k[(k[:, e] > 0) & (k[:, f] > 0) & (k[:, e] < act.shape[e]) & (k[:, f] < act.shape[f])]
        fl = ins[tuple(k.T)]
        q = []
        for de, df in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            w = k.copy()
            w[:, e] += de
            w[:, f] += df
            q.append(idx[tuple(w.T)])
        q = np.stack(q, 1)
        q = np.where(fl[:, None], q, q[:, ::-1])
        Q.append(q[(q >= 0).all(1)])
    return V, np.concatenate(Q)


class Strata:
    """Layers of hard and soft sandstone: how far the rock face stands out at a height, and the colour of each bed."""

    def __init__(self, seed, y0=-3, y1=26, scale=1.0, relief=1.0):
        r = np.random.default_rng(seed)
        y, B, P, T, H = y0, [], [], [], []
        pal = [(1.0, 0.92, 0.88), (1.12, 1.02, 0.95), (0.86, 0.74, 0.72), (1.2, 1.18, 1.12), (0.95, 0.80, 0.74), (0.78, 0.62, 0.60)]
        while y < y1:
            hard = r.random() < 0.62
            t = (r.uniform(0.7, 2.6) if hard else r.uniform(0.12, 0.5)) * scale
            B.append(y)
            P.append((r.uniform(0.0, 0.55) if hard else r.uniform(-0.55, -0.15)) * relief)
            T.append(pal[r.integers(len(pal))] if hard else (0.74, 0.60, 0.58) if r.random() < 0.6 else (1.25, 1.2, 1.1))
            H.append(hard)
            y += t
        self.b, self.p, self.t, self.h = np.array(B + [y]), np.array(P, np.float32), np.array(T, np.float32), np.array(H)
        self.seed, self.relief = seed, relief

    def at(self, p):
        """bent height, layer index, position in the layer 0..1, thickness"""
        q = np.asarray(p, np.float32)
        w = q[:, 1] + 0.045 * q[:, 0] - 0.02 * q[:, 2] + 0.35 * fbm(q * [1, 0.15, 1], 0.09, 2, seed=self.seed + 3) + 0.07 * fbm(q, 0.8, 2, seed=self.seed + 5)
        i = np.clip(np.searchsorted(self.b, w, 'right') - 1, 0, len(self.p) - 1)
        th = self.b[i + 1] - self.b[i]
        return w, i, (w - self.b[i]) / th, th

    def out(self, p, blocks=1.0):
        """metres the face stands out at p"""
        w, i, t, th = self.at(p)
        k = self.relief
        d = np.minimum(t, 1 - t) * th                        # distance to the bed joint
        hard = self.h[i]
        s = self.p[i] - np.where(hard, 0.30 * np.exp(-d / 0.10) + 0.10 * np.exp(-d / 0.35), 0.05) * k
        # beds are cut into blocks by upright joints
        size = np.where(hard, np.clip(th * 1.25, 1.1, 3.4), 0.8)
        jx = p[:, 0] + 0.35 * fbm(p, 0.5, 2, seed=self.seed + 11)
        jz = p[:, 2] + 0.35 * fbm(p, 0.5, 2, seed=self.seed + 12)
        e, r1, r2 = cells2(jx / size, jz / size, i)
        e = e * size
        s = s + blocks * np.where(hard, (r1 - 0.5) * 0.55 - 0.24 * np.exp(-e / 0.07) - 0.10 * np.exp(-e / 0.25), 0) * k
        s = s + (r2 > 0.86) * hard * -0.35 * blocks * k      # here and there a block has fallen out
        return s.astype(np.float32)

    def tint(self, p):
        w, i, t, th = self.at(p)
        c = self.t[i] * (1 + 0.16 * fbm(p, [0.25, 1.6, 0.25], 3, seed=self.seed + 21)[:, None])
        fine = np.sin(w * 21 + 2.2 * fbm(p, 0.7, 2, seed=self.seed + 23)) * 0.05 + np.sin(w * 47 + 1.3) * 0.035
        return c * (1 + fine[:, None])


def reduce(o, tris, weight=None, factor=3.0):
    """Fewer triangles; weight(points) -> 0..1 marks where the small ones should stay"""
    n = geo.tris(o)
    if n <= tris:
        return
    md = o.modifiers.new('dec', 'DECIMATE')
    md.ratio = tris / n
    if weight is not None:
        g = o.vertex_groups.new(name='dense')
        w = 1 - 0.8 * weight(_points(o))                     # nothing is taken away where this is 0
        for q in np.unique(np.round(w, 1)):
            if q > 0:
                g.add(np.nonzero(np.round(w, 1) == q)[0].tolist(), float(q), 'REPLACE')
        md.vertex_group, md.vertex_group_factor = 'dense', factor
    geo.apply_mods(o)
    o.vertex_groups.clear()


def _points(o):
    """Vertex positions in the units of the game"""
    p = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', p)
    return p.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]


def rock_mesh(name, fn, lo, hi, h, tris, material, strata, m=2.6, tag=None, key='', cover=None, lms=0.35, keep=None, seed=0, smooth=62, dense=None):
    """Meshed, reduced, textured and tinted rock from a volume function. Cached by name + key. dense = where to keep small triangles."""
    def make():
        t = time.time()
        V, Q = nets(fn, lo, hi, h)
        if keep is not None:
            k = keep(V[Q].mean(1))
            Q = Q[k]
            u, inv = np.unique(Q, return_inverse=True)
            V, Q = V[u], inv.reshape(-1, 4)
        log('%s: %d tris, %.1f s' % (name, len(Q) * 2, time.time() - t))
        return mesh_arrays(name, V, Q, None)

    def less():
        o = cached('fine_' + name, repr((lo, hi, h, key)), make)
        reduce(o, tris, dense)
        return o
    o = cached(name, repr((lo, hi, h, tris, key)), less)
    o.data.materials.clear()
    o.data.materials.append(material)
    geo.shade(o, smooth)
    regions(o, m, np.random.default_rng(seed + 5).random(2))
    tint_rock(o, strata, seed)
    geo.cover(o, cover if cover is not None else (lambda p, n: ss(0.62, 0.95, n[:, 1]) * ss(-0.25, 0.35, fbm(p, 0.8, 3, seed=seed + 40)) * 0.95))
    geo.tag(o, lm='auto', lms=lms, fl=2)
    if tag:
        geo.tag(o, **tag)
    return o


def regions(o, m, off=(0, 0), stay=2.2, least=24):
    """Box projection in few large pieces: every face takes one of six directions, neighbours agree where they can. The same pieces
    are the light map charts, so texture seams and light seams fall together and the file stays small."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    me = o.data
    nf = len(me.polygons)
    n = np.empty(nf * 3, np.float32)
    me.polygons.foreach_get('normal', n)
    n = n.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]
    ls, lt = np.empty(nf, np.int32), np.empty(nf, np.int32)
    me.polygons.foreach_get('loop_start', ls)
    me.polygons.foreach_get('loop_total', lt)
    ei = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('edge_index', ei)
    f = np.repeat(np.arange(nf), lt)
    od = np.argsort(ei, kind='stable')
    a, b = od[:-1], od[1:]
    k = ei[a] == ei[b]
    A, C = f[a[k]], f[b[k]]
    ln = np.ones(len(A))
    S = np.concatenate([n, -n], 1)                           # +x +y +z -x -y -z
    L = S.argmax(1)
    for it in range(12):
        W = np.zeros((nf, 6))
        np.add.at(W, (A, L[C]), ln)
        np.add.at(W, (C, L[A]), ln)
        W /= np.maximum(W.sum(1, keepdims=True), 1)
        E = S + stay * W
        E[S < 0.30] = -9
        L = np.where(E.max(1) > -5, E.argmax(1), L)
    for it in range(6):                                      # tiny islands join a neighbour
        same = L[A] == L[C]
        _, cc = connected_components(coo_matrix((np.ones(same.sum()), (A[same], C[same])), (nf, nf)), directed=False)
        small = np.bincount(cc)[cc] < least
        W = np.zeros((nf, 6))
        np.add.at(W, (A, L[C]), 1.0 * (~small[C] | (it > 1)))
        np.add.at(W, (C, L[A]), 1.0 * (~small[A] | (it > 1)))
        E = W + S
        E[S < (0.05 if it < 2 else -0.75)] = -9
        L = np.where(small & (W.sum(1) > 0) & (E.max(1) > -5), E.argmax(1), L)
    same = L[A] == L[C]
    nc, cc = connected_components(coo_matrix((np.ones(same.sum()), (A[same], C[same])), (nf, nf)), directed=False)
    p = geo.corners(o)[0]
    ax, sg = (L % 3)[f], np.where(L < 3, 1, -1)[f]
    u = np.where(ax == 0, -p[:, 2] * sg, np.where(ax == 1, p[:, 0], p[:, 0] * sg))
    v = np.where(ax == 1, -p[:, 2] * sg, p[:, 1])
    fl = np.stack([u, v], 1)
    # the picture is laid on in slow waves, so that its repetition does not line up along a wall
    wave = np.stack([0.62 * fbm(p, 0.10, 2, seed=77), 0.30 * fbm(p, 0.13, 2, seed=78)], 1)
    # layers of rock lie level: the picture on a sloping ledge is turned until they do, its place in the light map stays
    ar = np.empty(nf, np.float32)
    me.polygons.foreach_get('area', ar)
    hx, hz, al = (np.bincount(cc, w * ar, nc) for w in (n[:, 0], n[:, 2], np.ones(nf)))
    tu, tv = level(hx / al, hz / al)
    tu, tv = np.where(L % 3 == 1, tu[cc], 1)[f], np.where(L % 3 == 1, tv[cc] * np.where(L < 3, 1, -1), 0)[f]
    pic = np.stack([fl[:, 0] * tu + fl[:, 1] * tv, fl[:, 1] * tu - fl[:, 0] * tv], 1)
    me.uv_layers['UV'].data.foreach_set('uv', (pic / m + off + wave).astype(np.float32).ravel())
    back = S[np.arange(nf), L] < 0.05                        # folded back over its neighbours: borrows their light
    chart(o, fl, np.where(back, -cc - 2, cc + 1))
    return nc


def tint_rock(o, strata, seed=0, k=1.0):
    def f(p, n):
        c = strata.tint(p)
        up = np.clip(1 - np.abs(n[:, 1]) * 1.3, 0, 1)
        streak = ss(0.12, 0.55, fbm(p * [1, 0.06, 1], 0.9, 4, seed=seed + 31)) * up            # dark desert varnish running down
        c = c * (1 - 0.42 * streak[:, None]) * (1 - streak[:, None] * np.array([0.0, 0.06, 0.02]))
        pale = ss(0.25, 0.6, fbm(p * [1, 0.1, 1], 1.7, 3, seed=seed + 33)) * up
        c = c * (1 + 0.16 * pale[:, None])
        c = c * (0.74 + 0.26 * ss(-0.1, 1.1, p[:, 1]))[:, None]                                 # damp, dusty foot
        return np.clip(c * k, 0.02, 1.6) / 1.6
    geo.settint(o, f)


# ------------------------------------------------------------------ mesh cache

def mesh_arrays(name, V, F, material, uv=None):
    """Object from arrays: V (n, 3) game coordinates, F (m, 3|4) indices or a list of such arrays."""
    F = F if isinstance(F, list) else [F]
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float64)
    me.vertices.add(len(V))
    me.vertices.foreach_set('co', np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).astype(np.float32).ravel())
    li = np.concatenate([np.asarray(f).ravel() for f in F]).astype(np.int32)
    tot = np.concatenate([np.full(len(f), np.asarray(f).shape[1], np.int32) for f in F])
    me.loops.add(len(li))
    me.loops.foreach_set('vertex_index', li)
    me.polygons.add(len(tot))
    me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32))
    me.polygons.foreach_set('loop_total', tot)
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    l = me.uv_layers.new(name='UV')
    if uv is not None:
        l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    geo._attr(o)
    return o


def cached(name, key, make):
    """Object from the cache folder, or made by make() and stored there."""
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, '%s_%s.npz' % (name, hashlib.md5(key.encode()).hexdigest()[:10]))
    if not os.path.exists(p):
        o = make()
        me = o.data
        v = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', v)
        li = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', li)
        tot = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('loop_total', tot)
        uv = np.zeros(len(li) * 2, np.float32)
        if me.uv_layers:
            me.uv_layers[0].data.foreach_get('uv', uv)
        for f in os.listdir(CACHE):
            if f.startswith(name + '_') and len(f) == len(name) + 15:
                os.remove(os.path.join(CACHE, f))
        np.savez(p, v=v.reshape(-1, 3), li=li, tot=tot, uv=uv.reshape(-1, 2))
        geo.remove(o)
    d = np.load(p)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(d['v']))
    me.vertices.foreach_set('co', d['v'].ravel())
    me.loops.add(len(d['li']))
    me.loops.foreach_set('vertex_index', d['li'])
    me.polygons.add(len(d['tot']))
    me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(d['tot'])[:-1]]).astype(np.int32))
    me.polygons.foreach_set('loop_total', d['tot'])
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.uv_layers.new(name='UV').data.foreach_set('uv', d['uv'].ravel())
    geo._attr(o)
    return o


def level(hx, hz):
    """Direction (x, -z) of the level line on a ledge whose mean normal leans by (hx, hz); the x axis where it hardly leans"""
    h = np.hypot(hx, hz)
    k = h > 0.2
    tu, tv = np.where(k, hz / np.maximum(h, 1e-9), 1), np.where(k, hx / np.maximum(h, 1e-9), 0)
    s = np.where(tu < 0, -1, 1)
    return tu * s, tv * s


def chart(o, flat, ids):
    """Unrolled place of every corner in metres (light map) and the chart number of every face (negative: -n - 1, borrows light only)"""
    me = o.data
    l = me.uv_layers.get('FLAT') or me.uv_layers.new(name='FLAT', do_init=False)
    l.data.foreach_set('uv', np.asarray(flat, np.float32).ravel())
    a = me.attributes.get('CID') or me.attributes.new('CID', 'INT', 'FACE')
    a.data.foreach_set('value', np.asarray(ids, np.int32))
    return o


def chart_uv(o, su, sv):
    """One chart from the texture coordinates; su, sv = metres per unit of u and v"""
    u = np.empty(len(o.data.loops) * 2, np.float32)
    o.data.uv_layers['UV'].data.foreach_get('uv', u)
    return chart(o, u.reshape(-1, 2) * [su, sv], np.ones(len(o.data.polygons), int))


# ------------------------------------------------------------------ mesh builder

MORTAR, MORTAR_TINT = 100000, np.array([0.50, 0.42, 0.36])       # chart numbers below -MORTAR: joints, lit like the stones around them


class Build:
    """Collects many small pieces in one mesh. Every piece brings vertices, faces, uv per corner, normals per vertex, a tint."""

    def __init__(self, name, material, seed=1, **tags):
        self.name, self.mat, self.tags = name, material, tags
        self.V, self.Q, self.T, self.UQ, self.UT, self.N, self.C, self.W, self.n = [], [], [], [], [], [], [], [], 0
        self.FQ, self.FT, self.IQ, self.IT, self.cid = [], [], [], [], 0
        self.rng = np.random.default_rng(seed)

    def new(self):
        """Number of a fresh light map chart"""
        self.cid += 1
        return self.cid

    def add(self, v, quads, uvq, n, tint=(1, 1, 1, 0), tris=None, uvt=None, wind=0.0, flat=None, fq=None, ft=None, cid=None, dark=None):
        """uvq (len(quads), 4, 2), uvt (len(tris), 3, 2). Light map: flat (n, 2) = place of every vertex on the unrolled surface in metres
        (or fq / ft per corner), cid = chart number (own chart if None), dark = (quads, tris) bool: faces that only borrow light."""
        v = np.asarray(v, float)
        cid = self.new() if cid is None else cid
        if flat is None and fq is None and ft is None:       # one flat piece: seen along its mean normal
            m = np.asarray(n, float).reshape(-1, 3).mean(0)
            m = m / max(np.linalg.norm(m), 1e-9) if np.linalg.norm(m) > 1e-6 else np.array([0, 1.0, 0])
            e = np.cross(m, [0, 1.0, 0] if abs(m[1]) < 0.9 else [1.0, 0, 0])
            e /= np.linalg.norm(e)
            flat = np.stack([v @ e, v @ np.cross(m, e)], 1)
        self.V.append(v)
        n = np.asarray(n, float)
        self.N.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9))
        t = np.asarray(tint, float)
        t = np.append(t, 0) if t.ndim == 1 and len(t) == 3 else t
        t = np.concatenate([t, np.zeros((len(t), 1))], 1) if t.ndim == 2 and t.shape[1] == 3 else t
        self.C.append(np.broadcast_to(t, (len(v), 4)))
        self.W.append(np.broadcast_to(np.asarray(wind, float), (len(v),)))
        N = self.N[-1]
        for f, w, k, A, B, g_, FL, ID, dk in ((quads, uvq, 4, self.Q, self.UQ, fq, self.FQ, self.IQ, 0), (tris, uvt, 3, self.T, self.UT, ft, self.FT, self.IT, 1)):
            if f is None or not len(f):
                continue
            f, w = np.array(f, int), np.array(w, float).reshape(-1, k, 2)
            l = np.array(g_, float).reshape(-1, k, 2) if g_ is not None else np.asarray(flat, float)[f]
            i = np.full(len(f), cid, int)
            if dark is not None and dark[dk] is not None:
                i[np.asarray(dark[dk], bool)] = -cid - 1
            g = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]) if k == 4 else np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            bad = (g * N[f].sum(1)).sum(1) < 0               # the given normals decide which side is outside
            f[bad], w[bad], l[bad] = f[bad][:, ::-1], w[bad][:, ::-1], l[bad][:, ::-1]
            A.append(f + self.n)
            B.append(w)
            FL.append(l)
            ID.append(i)
        self.n += len(v)

    def bar(self, a, b, w, h, ch=0.012, up=(0, 1, 0), segs=1, taper=1.0, wob=0.0, m=1.0, tint=None, var=0.18, cover=0.0, caps=(1, 1), roll=0.0, skew=0.0, bow=0.0):
        """Chamfered bar from a to b: w across, h along up. wob = irregularity (share of the width), bow = sag in metres."""
        r = self.rng
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = b - a
        L = np.linalg.norm(d)
        d /= max(L, 1e-9)
        u = np.asarray(up, float)
        if abs(u @ d) > 0.98:
            u = np.array([1.0, 0, 0]) if abs(d[0]) < 0.9 else np.array([0, 0, 1.0])
        s = np.cross(d, u)
        s /= np.linalg.norm(s)
        u = np.cross(s, d)
        if roll:
            c_, s_ = math.cos(roll), math.sin(roll)
            s, u = s * c_ + u * s_, u * c_ - s * s_
        ch = min(ch, 0.45 * min(w, h))
        x, y = w / 2, h / 2
        if ch > 0:
            sec = np.array([(-x + ch, -y), (x - ch, -y), (x, -y + ch), (x, y - ch), (x - ch, y), (-x + ch, y), (-x, y - ch), (-x, -y + ch)])
            sn = np.array([(0, -1), (0, -1), (1, 0), (1, 0), (0, 1), (0, 1), (-1, 0), (-1, 0)], float)
        else:
            sec = np.array([(-x, -y), (x, -y), (x, -y), (x, y), (x, y), (-x, y), (-x, y), (-x, -y)])
            sn = np.array([(0, -1), (0, -1), (1, 0), (1, 0), (0, 1), (0, 1), (-1, 0), (-1, 0)], float)
        k = 8
        T = np.linspace(0, 1, segs + 1)
        per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([sec, sec[:1]]), axis=0), axis=1))])
        off = r.random(2)
        V, N = [], []
        for t in T:
            j = r.normal(0, wob * min(w, h), 2) if wob else np.zeros(2)
            q = sec * (1 + (taper - 1) * t)
            if wob:
                q = q + r.normal(0, wob * 0.35 * min(w, h), (4, 2))[[0, 1, 1, 2, 2, 3, 3, 0]]
            sk = q[:, :1] * skew * (1 if t == 0 else -1 if t == 1 else 0)
            V.append(a + d * (L * t) + d * sk + s * (q[:, :1] + j[0]) + u * (q[:, 1:] + j[1] - bow * 4 * t * (1 - t)))
            N.append(sn[:, :1] * s + sn[:, 1:] * u)
        Q, U, FQ, DK = [], [], [], []
        faces = [i for i in range(k) if per[i + 1] - per[i] > 1e-6]
        for i in range(segs):
            for j in faces:
                jj = (j + 1) % k
                Q.append([i * k + j, i * k + jj, (i + 1) * k + jj, (i + 1) * k + j])
                FQ.append([(T[i] * L, per[j]), (T[i] * L, per[j + 1]), (T[i + 1] * L, per[j + 1]), (T[i + 1] * L, per[j])])
                DK.append(False)
                v0, v1 = L * T[i] / m + off[1], L * T[i + 1] / m + off[1]
                U.append([(per[j] / m + off[0], v0), (per[j + 1] / m + off[0], v0), (per[j + 1] / m + off[0], v1), (per[j] / m + off[0], v1)])
        # caps have their own vertices
        nv = (segs + 1) * k
        for e, on in ((0, caps[0]), (segs, caps[1])):
            if not on:
                continue
            base = V[e]
            V.append(base.copy())
            N.append(np.tile(-d if e == 0 else d, (k, 1)))
            ids = np.arange(k) + nv
            uvc = sec / m + off
            quads = [(0, 1, 2, 7), (7, 2, 3, 6), (6, 3, 4, 5)] if ch > 0 else [(7, 2, 3, 6)]
            for q in quads:
                q = q[::-1] if e == 0 else q
                Q.append([ids[i] for i in q])
                U.append([uvc[i] for i in q])
                FQ.append([(T[e] * L, per[i]) for i in q])
                DK.append(True)
            nv += k
        self.add(np.concatenate(V), Q, U, np.concatenate(N), self._tint(tint, var, cover), fq=FQ, dark=(DK, None))

    def _tint(self, tint, var, cover=0.0):
        r = self.rng
        t = np.asarray((0.8, 0.8, 0.8) if tint is None else tint, float)      # materials carry 1.25 so that pieces can also be lighter
        k = 1 + r.uniform(-var, var)
        return np.append(np.clip(t * k * (1 + r.normal(0, var * 0.12, 3)), 0, 1), cover)

    def block(self, lo, hi, ch=0.02, jit=0.0, m=1.0, yaw=0.0, tilt=(0, 0), tint=None, var=0.15, cover=0.0, skip='', segs=1):
        """Stone block: chamfered box with slightly irregular corners. skip = faces left out, letters of 'btnswe' (bottom, top, north -z, south +z, west -x, east +x)."""
        r = self.rng
        lo, hi = np.asarray(lo, float), np.asarray(hi, float)
        c, e = (lo + hi) / 2, (hi - lo) / 2
        ch = min(ch, 0.4 * e.min() * 2)
        J = r.normal(0, jit, (2, 2, 2, 3)) if jit else np.zeros((2, 2, 2, 3))
        R = _rot(yaw, *tilt)
        off = r.random(2)
        V, N, vid = [], [], {}
        for ax in range(3):
            for sg in (0, 1):
                nn = np.zeros(3)
                nn[ax] = sg * 2 - 1
                for i in (0, 1):
                    for j in (0, 1):
                        o1, o2 = [q for q in range(3) if q != ax]
                        k = [0, 0, 0]
                        k[ax], k[o1], k[o2] = sg, i, j
                        p = np.array([(2 * k[q] - 1) * e[q] for q in range(3)])
                        p[o1] -= (2 * i - 1) * ch
                        p[o2] -= (2 * j - 1) * ch
                        p += J[k[0], k[1], k[2]]
                        vid[(ax, sg, i, j)] = len(V)
                        V.append(p)
                        N.append(nn)
        V, N = np.array(V), np.array(N)
        P = V + c

        FL = np.empty((24, 2))
        for (ax, sg, i, j), q in vid.items():
            x, y, z = V[q]
            t = e[1] - y
            FL[q] = (x + (np.sign(x) * t * (1 if ax == 0 else 0.9) if ax != 1 else 0), z + (np.sign(z) * t * (1 if ax == 2 else 0.9) if ax != 1 else 0))
            if ax == 1 and sg == 0:
                FL[q] = (np.sign(x) * (e[0] + 2 * e[1]), np.sign(z) * (e[2] + 2 * e[1]))
        DQ, DT = [], []

        def uv(ax, q):                                      # box projection
            x, y, z = P[q]
            return ((-z if ax == 0 else x) / m + off[0], (-z if ax == 1 else y) / m + off[1])
        Q, U, T, UT = [], [], [], []
        sk = {'w': (0, 0), 'e': (0, 1), 'b': (1, 0), 't': (1, 1), 'n': (2, 0), 's': (2, 1)}
        sk = {sk[a] for a in skip}

        under = {q for (ax, sg, i, j), q in vid.items() if ax == 1 and sg == 0}

        def face(q, ax, tri=False):
            a, b, d = V[q[0]], V[q[1]], V[q[2]]
            nm = np.cross(b - a, d - a)
            if nm @ (V[q].mean(0)) < 0:
                q = q[::-1]
            (T if tri else Q).append(q)
            (UT if tri else U).append([uv(ax, i) for i in q])
            (DT if tri else DQ).append(any(i in under for i in q))
        for ax in range(3):
            for sg in (0, 1):
                if (ax, sg) in sk:
                    continue
                g = lambda i, j: vid[(ax, sg, i, j)]
                face([g(0, 0), g(1, 0), g(1, 1), g(0, 1)], ax)
        if ch > 0:
            for ax in range(3):                              # edges parallel to ax
                o1, o2 = [q for q in range(3) if q != ax]
                for i in (0, 1):
                    for j in (0, 1):
                        if (o1, i) in sk or (o2, j) in sk:
                            continue

                        def at(face_ax, sg, end, other):
                            ks = [q for q in range(3) if q != face_ax]
                            val = {ax: end, (o2 if face_ax == o1 else o1): other}
                            return vid[(face_ax, sg, val[ks[0]], val[ks[1]])]
                        face([at(o1, i, 0, j), at(o1, i, 1, j), at(o2, j, 1, i), at(o2, j, 0, i)], o1 if o1 != 1 else o2)
            for a in (0, 1):
                for b in (0, 1):
                    for d in (0, 1):
                        if (0, a) in sk or (1, b) in sk or (2, d) in sk:
                            continue
                        face([vid[(0, a, b, d)], vid[(1, b, a, d)], vid[(2, d, a, b)]], 0, True)
        self.add(V @ R.T + c, Q, U, N @ R.T, self._tint(tint, var, cover), T, UT, flat=FL, dark=(DQ, DT))

    def slab(self, poly, y, th=0.02, bev=0.012, m=1.6, tilt=(0, 0), tint=None, var=0.18, cover=0.0, rot=0.0):
        """Flat stone from a convex outline (n, 2) in x, z: top face plus a worn edge that goes down th. All slabs share chart 0 (plan view)."""
        P = np.asarray(poly, float)
        ar = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
        if ar > 0:                                           # seen from above (+y) the outline must run clockwise in (x, z)
            P = P[::-1]
        c = P.mean(0)
        n = len(P)
        e = np.roll(P, -1, 0) - P
        L = np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-6)
        nr = np.stack([e[:, 1], -e[:, 0]], 1) / L            # outwards?
        if ((nr * (P + e / 2 - c)).sum(1)).mean() < 0:
            nr = -nr
        mt = nr + np.roll(nr, 1, 0)
        mt /= np.maximum((mt ** 2).sum(1, keepdims=True) / 2, 0.35)
        I = P - mt * bev
        h = lambda q: y + (q[:, 0] - c[0]) * math.tan(tilt[0]) + (q[:, 1] - c[1]) * math.tan(tilt[1])
        top = np.stack([I[:, 0], h(I), I[:, 1]], 1)
        low = np.stack([P[:, 0], h(P) - th, P[:, 1]], 1)
        nt = np.tile([0, 1.0, 0], (n, 1))
        ns = np.stack([mt[:, 0], np.full(n, 0.55), mt[:, 1]], 1)
        off, cs, sn = self.rng.random(2), math.cos(rot), math.sin(rot)

        def uv(q):
            x, z = q[:, 0] - c[0], q[:, 1] - c[1]
            return np.stack([(x * cs - z * sn) / m + off[0], (-(x * sn + z * cs)) / m + off[1]], 1)
        ut, ul = uv(I), uv(P + mt * th)                      # the picture runs on over the edge
        Q = [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)]
        UQ = [[ut[i], ut[(i + 1) % n], ul[(i + 1) % n], ul[i]] for i in range(n)]
        a, b, d = top[0], top[1], low[1]
        if (np.cross(b - a, d - a) @ np.append(np.insert(nr[0], 1, 0.3), [])) < 0:
            Q, UQ = [q[::-1] for q in Q], [q[::-1] for q in UQ]
        T = [[0, i, i + 1] for i in range(1, n - 1)]
        a, b, d = top[0], top[1], top[2]
        if np.cross(b - a, d - a)[1] < 0:
            T = [t[::-1] for t in T]
        UT = [[ut[i] for i in t] for t in T]
        q = np.concatenate([top, low])
        self.add(q, Q, UQ, np.concatenate([nt, ns]), self._tint(tint, var, cover), T, UT, flat=q[:, [0, 2]], cid=0, dark=(np.ones(len(Q), bool), None))

    def tube(self, pts, r, seg=6, m=1.0, tint=None, var=0.12, caps=True, cover=0.0, uvrow=None, wind=0.0):
        """Round bar along points; uvrow = (v0, v1, metres per u) puts the length on u inside a strip of an atlas."""
        p = np.asarray(pts, float)
        n = len(p)
        r = np.broadcast_to(np.asarray(r, float), (n,))
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        ref = np.array([0, 1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0])
        s = np.cross(t[0], ref)
        s /= np.linalg.norm(s)
        a = np.arange(seg + 1) / seg * 2 * np.pi
        V, N = [], []
        for i in range(n):
            s = s - t[i] * (s @ t[i])
            s /= max(np.linalg.norm(s), 1e-9)
            b = np.cross(t[i], s)
            q = np.cos(a)[:, None] * s + np.sin(a)[:, None] * b
            V.append(p[i] + r[i] * q)
            N.append(q)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        off = self.rng.random(2)
        k = seg + 1
        Q, U, FQ, FT = [], [], [], []
        per = 2 * np.pi * r.max()
        for i in range(n - 1):
            for j in range(seg):
                Q.append([i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j])
                FQ.append([(d[i], per * j / seg), (d[i], per * (j + 1) / seg), (d[i + 1], per * (j + 1) / seg), (d[i + 1], per * j / seg)])
                if uvrow:
                    v = lambda x: uvrow[0] + (uvrow[1] - uvrow[0]) * x / seg
                    U.append([(d[i] / uvrow[2], v(j)), (d[i] / uvrow[2], v(j + 1)), (d[i + 1] / uvrow[2], v(j + 1)), (d[i + 1] / uvrow[2], v(j))])
                else:
                    g = lambda x: x / seg * per / m + off[0]
                    U.append([(g(j), d[i] / m + off[1]), (g(j + 1), d[i] / m + off[1]), (g(j + 1), d[i + 1] / m + off[1]), (g(j), d[i + 1] / m + off[1])])
        T, UT = [], []
        nv = n * k
        if caps:
            for e in (0, n - 1):
                c = p[e]
                V.append(np.concatenate([[c], c + r[e] * (np.cos(a[:-1])[:, None] * 0 + (V[e][:-1] - c) / max(r[e], 1e-9))]))
                N.append(np.tile(-t[e] if e == 0 else t[e], (seg + 1, 1)))
                for j in range(seg):
                    q = [nv, nv + 1 + (j + 1) % seg, nv + 1 + j]
                    q = q if e == 0 else q[::-1]
                    T.append(q)
                    FT.append([(d[e], per * j / seg)] * 3)
                    if uvrow:
                        UT.append([(0.5, (uvrow[0] + uvrow[1]) / 2)] * 3)
                    else:
                        z = [(0.5, 0.5) if i == nv else (0.5 + math.cos(a[i - nv - 1]) * r[e] / m, 0.5 + math.sin(a[i - nv - 1]) * r[e] / m) for i in q]
                        UT.append(z)
                nv += seg + 1
        self.add(np.concatenate(V), Q, U, np.concatenate(N), self._tint(tint, var, cover), T, UT, wind, fq=FQ, ft=FT if T else None, dark=(None, np.ones(len(T), bool)) if T else None)

    def lathe(self, profile, center=(0, 0, 0), seg=16, m=1.0, tint=None, var=0.1, cover=0.0, uvrow=None, smooth=True, yaw=0.0, tilt=(0, 0), arc=None, tfn=None):
        """Turned shape, profile [(radius, y)...] from bottom to top with the outside on the right. arc = (from, to) in degrees for part of a turn.
        tfn(angle, y, r) -> (n, 3|4) tint per vertex."""
        pr = np.asarray(profile, float)
        n = len(pr)
        a0, a1 = (0, 2 * np.pi) if arc is None else np.radians(arc)
        a = np.linspace(a0, a1, seg + 1)
        d = np.gradient(pr, axis=0)
        nr = np.stack([d[:, 1], -d[:, 0]], 1)
        nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
        k = seg + 1
        x = np.stack([pr[:, None, 0] * np.sin(a), np.repeat(pr[:, 1:2], k, 1), pr[:, None, 0] * np.cos(a)], -1).reshape(-1, 3)
        N = np.stack([nr[:, None, 0] * np.sin(a), np.repeat(nr[:, 1:2], k, 1), nr[:, None, 0] * np.cos(a)], -1).reshape(-1, 3)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        rep = max(1, round((a1 - a0) * pr[:, 0].max() / m)) if uvrow is None else 1
        off = self.rng.random(2) if uvrow is None else (0, 0)
        Q, U, T, UT, FL = [], [], [], [], [(a[j] * pr[:, 0].max(), s[i]) for i in range(n) for j in range(k)]

        def uv(i, j):
            if uvrow:
                return ((a[j] - a0) * pr[:, 0].max() / uvrow[2], uvrow[0] + (uvrow[1] - uvrow[0]) * s[i] / s[-1])
            return (j / seg * rep + off[0], s[i] / m + off[1])
        for i in range(n - 1):
            for j in range(seg):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                if pr[i, 0] < 1e-6:
                    q = [q[0], q[2], q[3]]
                elif pr[i + 1, 0] < 1e-6:
                    q = q[:3]
                ids, w = [e * k + f for e, f in q], [uv(*e) for e in q]
                if len(ids) == 4:
                    Q.append(ids); U.append(w)
                else:
                    T.append(ids); UT.append(w)
        t = self._tint(tint, var, cover)
        if tfn is not None:
            ang, yy, rr = np.tile(a, n), np.repeat(pr[:, 1], k), np.repeat(pr[:, 0], k)
            c = np.asarray(tfn(ang, yy, rr), float)
            t = np.tile(t, (len(x), 1))
            t[:, :3] *= c[:, :3]
            if c.shape[1] > 3:
                t[:, 3] = c[:, 3]
        R = _rot(yaw, *tilt)
        self.add(x @ R.T + np.asarray(center, float), Q, U, N @ R.T, t, T, UT, flat=FL)

    def quad(self, p, uv=((0, 0), (1, 0), (1, 1), (0, 1)), tint=(1, 1, 1, 0), wind=0.0):
        p = np.asarray(p, float)
        n = np.cross(p[1] - p[0], p[3] - p[0])
        self.add(p, [[0, 1, 2, 3]], [uv], np.tile(n, (4, 1)), tint, wind=wind)

    def sheet(self, P, uv, tint=(1, 1, 1, 0), wind=0.0, flip=False, flat=None, cid=None):
        """Regular grid of points P (nv, nu, 3) with uv (nv, nu, 2); faces look along du x dv."""
        P = np.asarray(P, float)
        if flat is None:
            u_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0))])
            v_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))])
            flat = np.stack(np.meshgrid(u_, v_), -1)
        nv, nu = P.shape[:2]
        i = np.arange(nv * nu).reshape(nv, nu)
        Q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
        N = np.cross(du, dv).reshape(-1, 3)
        if flip:
            Q, N = Q[:, ::-1], -N
        U = np.asarray(uv, float).reshape(-1, 2)
        self.add(P.reshape(-1, 3), Q, U[Q], N, np.asarray(tint, float).reshape(-1, np.shape(tint)[-1]) if np.ndim(tint) == 3 else tint,
                 wind=np.asarray(wind, float).ravel() if np.ndim(wind) else wind, flat=np.asarray(flat, float).reshape(-1, 2), cid=cid)

    def pillow(self, P, n, bev=0.03, m=1.6, tint=None, var=0.18, cover=0.0, sink=1.0, flat=None, cid=None):
        """Front of one dressed stone: outline P (k, 3) counter-clockwise from outside, normal n; the rim falls back by sink * bev."""
        P, n = np.asarray(P, float), np.asarray(n, float)
        n = np.broadcast_to(n / np.linalg.norm(n, axis=-1, keepdims=True), P.shape) if n.ndim == 1 else n / np.linalg.norm(n, axis=1, keepdims=True)
        k = len(P)
        e = np.roll(P, -1, 0) - P
        e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
        nr = np.cross(e, n)                                  # points out of the outline
        mt = nr + np.roll(nr, 1, 0)
        mt /= np.maximum((mt ** 2).sum(1, keepdims=True) / 2, 0.35)
        c = P.mean(0)
        r = self.rng
        I = P - mt * bev * r.uniform(0.7, 1.5, (k, 1))
        O = P - n * bev * sink
        off, a = r.random(2), np.abs(n.mean(0)).argmax()
        q = np.concatenate([I, O])
        x, y, z = q.T
        uv = np.stack([-z if a == 0 else x, -z if a == 1 else y], 1) / m + off
        Q = [[i, (i + 1) % k, (i + 1) % k + k, i + k] for i in range(k)]
        T = [[0, i, i + 1] for i in range(1, k - 1)] if k != 4 else []
        Q = Q + ([[0, 1, 2, 3]] if k == 4 else [])
        if flat is None:
            f = None
        else:                                                # carry the inset over to the plan of the wall
            f = np.asarray(flat, float)
            E = np.stack([P[1] - P[0], P[-1] - P[0]], 1)
            w = np.linalg.lstsq(E, (I - P).T, rcond=None)[0]
            f = np.concatenate([f + w.T @ np.stack([f[1] - f[0], f[-1] - f[0]]), f])
        self.add(q, Q, uv[np.array(Q)], np.concatenate([n, n * 0.7 + mt]), self._tint(tint, var, cover), T, uv[np.array(T)] if T else None, flat=f, cid=cid)

    def masonry(self, F, s0, s1, y0, top, hb=0.5, lb=1.1, holes=(), bev=0.03, m=1.8, relief=0.02, tint=None, var=0.18, cover=0.0, foot=0.0, joint=-0.055):
        """Coursed wall of dressed blocks. F(s, y, d) -> points (n, 3): s along the wall, y up, d out of the wall. top = height or function(s).
        holes = functions y -> (from, to) along s or None. The faces turn along +s x +y."""
        r = self.rng
        cid = self.new()
        tp = top if callable(top) else (lambda s: top)
        ymax = max(tp(s) for s in np.linspace(s0, s1, 40))
        y = y0
        while y < ymax - 0.06:
            h = hb * r.uniform(0.82, 1.22)
            if ymax - y - h < hb * 0.45:
                h = ymax - y
            s = s0 - r.uniform(0, lb * 0.6)
            while s < s1 - 1e-3:
                l = lb * r.uniform(0.6, 1.5)
                a, b = max(s, s0), min(s + l, s1)
                s += l
                if b - a < 0.10:
                    continue
                parts = [(a, b, b, a)]                       # foot from, foot to, head to, head from
                for H in holes:                              # stones next to an arch are cut along its curve
                    g0, g1 = H(y + 0.01), H(y + h - 0.01)
                    if not (g0 or g1):
                        continue
                    mid = sum(g0 or g1) / 2
                    g0, g1 = g0 or (mid, mid), g1 or (mid, mid)
                    parts = [q for p in parts for q in ((p[0], min(p[1], g0[0]), min(p[2], g1[0]), p[3]), (max(p[0], g0[1]), p[1], p[2], max(p[3], g1[1]))) if max(q[1] - q[0], q[2] - q[3]) > 0.10]
                for a_, b_, e_, f_ in parts:
                    if e_ - f_ < 0.05:                       # a wedge
                        S, Y = [a_, b_, f_], [y, y, y + h]
                    elif b_ - a_ < 0.05:
                        S, Y = [a_, e_, f_], [y, y + h, y + h]
                    else:
                        S, Y = [a_, b_, e_, f_], [y, y, y + h, y + h]
                    Y = [min(q, tp(p)) for p, q in zip(S, Y)]
                    if len(S) == 4:
                        if min(Y[2], Y[3]) - y < 0.05:
                            if max(Y[2], Y[3]) - y < 0.12:
                                continue
                            S, Y = (S[:3], Y[:3]) if Y[2] > Y[3] else (S[:2] + S[3:], Y[:2] + Y[3:])
                    elif max(Y) - min(Y) < 0.05:
                        continue
                    d = max(r.normal(0, relief), joint * 0.5) + foot * max(0, 1 - (y - y0) / 0.5)       # never behind the mortar
                    S, Y = np.array(S), np.array(Y)
                    P = F(S, Y, np.full(len(S), d) + r.normal(0, relief * 0.35, len(S)))
                    n = np.cross(P[1] - P[0], P[-1] - P[0])
                    self.pillow(P, n, bev * r.uniform(0.7, 1.3), m, tint, var, cover, flat=np.stack([S, Y], 1), cid=cid)
            # mortar behind the joints: takes its light from the stones around it
            G = [H(y + 0.01) and H(y + h - 0.01) or H(y + 0.01) or H(y + h - 0.01) for H in holes]
            parts = [(s0, s1, s1, s0)]
            for H, g in zip(holes, G):
                if not g:
                    continue
                g0, g1 = H(y + 0.01) or (sum(g) / 2,) * 2, H(y + h - 0.01) or (sum(g) / 2,) * 2
                parts = [q for p in parts for q in ((p[0], min(p[1], g0[0]), min(p[2], g1[0]), p[3]), (max(p[0], g0[1]), p[1], p[2], max(p[3], g1[1]))) if max(q[1] - q[0], q[2] - q[3]) > 0.05]
            for a, b, e, f in parts:
                k = max(1, int(math.ceil(max(b - a, e - f) / 1.4))) + 1
                S = np.stack([np.linspace(a, b, k), np.linspace(f, e, k)])
                Y = np.minimum(np.stack([np.full(k, y - 0.004), np.full(k, y + h + 0.004)]), np.vectorize(tp)(S) - 0.03)
                if (Y[1] - Y[0]).max() > 0.02:
                    self.joint(F, S, np.maximum(Y, y - 0.004), joint, cid, m, tint)
            y += h
        return cid

    def joint(self, F, S, Y, d, cid, m=1.8, tint=None):
        """Strip of mortar, d behind the wall F, over the plan points S, Y (2, k)"""
        P = F(S.ravel(), Y.ravel(), np.full(S.size, d)).reshape(S.shape + (3,))
        n = np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0])
        o = F(S[0, :1], Y[0, :1], np.array([d + 1.0]))[0] - P[0, 0]
        self.sheet(P, np.stack([S, Y], -1) / m, tuple(np.array(tint or (1, 1, 1)) * MORTAR_TINT) + (0,), flip=n @ o < 0, flat=np.stack([S, Y], -1), cid=-cid - 1 - MORTAR)

    def done(self, **tags):
        if not self.n:
            return None
        V, N, C, W = np.concatenate(self.V), np.concatenate(self.N), np.concatenate(self.C), np.concatenate(self.W)
        F, U = [], []
        if self.Q:
            F.append(np.concatenate(self.Q)); U.append(np.concatenate(self.UQ).reshape(-1, 2))
        if self.T:
            F.append(np.concatenate(self.T)); U.append(np.concatenate(self.UT).reshape(-1, 2))
        o = mesh_arrays(self.name, V, F, self.mat, np.concatenate(U))
        me = o.data
        li = np.concatenate([f.ravel() for f in F])
        a = geo._attr(o)
        a.data.foreach_set('color', C[li].astype(np.float32).ravel())
        if W.any():
            geo.wind(o, W[li])
        chart(o, np.concatenate([np.concatenate(x).reshape(-1, 2) for x in (self.FQ, self.FT) if x]), np.concatenate([np.concatenate(x) for x in (self.IQ, self.IT) if x]))
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        nb = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1)
        me.normals_split_custom_set(nb[li].tolist())
        geo.tag(o, **dict(self.tags, **tags))
        return o


def _rot(yaw=0.0, tx=0.0, tz=0.0):
    """Turn (degrees): tilt around x, tilt around z, then yaw to the left around y"""
    y, a, b = np.radians([yaw, tx, tz])
    Y = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Z = np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]])
    return Y @ Z @ X


def catenary(a, b, sag, n=12):
    """Points of a hanging rope between a and b with the given sag in the middle"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.linspace(0, 1, n)[:, None]
    p = a + (b - a) * t
    p[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]
    return p


def spline(P, n=40):
    """Smooth path through points (Catmull-Rom), evenly spaced"""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]
        a, b, c, d = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    p = np.vstack(out + [P[-1:]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    x = np.linspace(0, s[-1], n)
    return np.stack([np.interp(x, s, p[:, i]) for i in range(p.shape[1])], 1)


# ------------------------------------------------------------------ cloth

def cloth(name, P, uv, pin, material, frames=60, wind=(0, 0, 0), stiff=12.0, bend=0.4, mass=0.22, target=None, colliders=(), seed=0, tris=None, key=''):
    """Simulated sheet. P (nv, nu, 3) start shape, uv (nv, nu, 2), pin (nv, nu) bool. target = shape the pinned points move to (P if None).
    The result is cached."""
    P = np.asarray(P, float)
    k = repr((P.round(4).tobytes(), np.asarray(uv).round(4).tobytes(), np.asarray(pin).tobytes(), frames, wind, stiff, bend, mass, seed, tris, key, None if target is None else np.asarray(target).round(4).tobytes()))

    def make():
        t = time.time()
        nv, nu = P.shape[:2]
        i = np.arange(nv * nu).reshape(nv, nu)
        Q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        U = np.asarray(uv, float).reshape(-1, 2)
        o = mesh_arrays(name, P.reshape(-1, 3), Q, None, U[Q].reshape(-1, 2))
        me = o.data
        g = o.vertex_groups.new(name='pin')
        g.add([int(q) for q in np.nonzero(np.asarray(pin).ravel())[0]], 1.0, 'REPLACE')
        if target is not None:                               # animated pins: a shape key pulls them into place
            o.shape_key_add(name='a')
            sk = o.shape_key_add(name='b')
            Tg = np.asarray(target, float).reshape(-1, 3)
            sk.data.foreach_set('co', np.stack([Tg[:, 0], -Tg[:, 2], Tg[:, 1]], 1).astype(np.float32).ravel())
            sk.value = 0
            sk.keyframe_insert('value', frame=1)
            sk.value = 1
            sk.keyframe_insert('value', frame=max(2, int(frames * 0.45)))
        sc = bpy.context.scene
        md = o.modifiers.new('cloth', 'CLOTH')
        s = md.settings
        s.quality = 7
        s.mass = mass
        s.tension_stiffness = s.compression_stiffness = stiff
        s.shear_stiffness = stiff * 0.5
        s.bending_stiffness = bend
        s.air_damping = 1.2
        s.vertex_group_mass = 'pin'
        md.collision_settings.use_collision = bool(colliders)
        md.collision_settings.distance_min = 0.012
        md.collision_settings.use_self_collision = False
        md.point_cache.frame_end = frames + 1
        for c in colliders:
            c.modifiers.new('col', 'COLLISION')
            c.collision.thickness_outer = 0.012
        f = None
        if any(wind):
            bpy.ops.object.effector_add(type='WIND')
            f = bpy.context.object
            w = rend.G(wind)
            f.rotation_mode = 'QUATERNION'
            f.rotation_quaternion = w.to_track_quat('Z', 'Y')
            f.field.strength = w.length * 60
            f.field.noise = 1.5
            f.field.seed = seed + 1
        sc.frame_start, sc.frame_end = 1, frames + 1
        for q in range(1, frames + 1):
            sc.frame_set(q)
        geo.apply_mods(o)
        sc.frame_set(1)
        if f:
            bpy.data.objects.remove(f)
        for c in colliders:
            for x in [x for x in c.modifiers if x.type == 'COLLISION']:
                c.modifiers.remove(x)
        if tris:
            geo.decimate(o, tris)
        log('cloth %s: %d tris, %.1f s' % (name, geo.tris(o), time.time() - t))
        return o
    o = cached(name, k, make)
    o.data.materials.clear()
    if material:
        o.data.materials.append(material)
    geo.shade(o, 180)
    return o


def smooth_normals(o, it=2):
    """Average vertex normals with their neighbours: cloth after reduction keeps soft shading."""
    me = o.data
    n = len(me.vertices)
    e = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    v = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('normal', v)
    v = v.reshape(-1, 3).astype(float)
    for _ in range(it):
        s = v.copy()
        np.add.at(s, e[:, 0], v[e[:, 1]] * 0.5)
        np.add.at(s, e[:, 1], v[e[:, 0]] * 0.5)
        v = s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9)
    me.normals_split_custom_set_from_vertices(v.tolist())
    return o


# ------------------------------------------------------------------ occlusion for moving pieces, culling

def ao_tint(o, others=(), rays=48, dist=0.9, floor=0.35, seed=0):
    """Darken the tint of a moving piece by the ambient occlusion of its own shape."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    V, F, k = [], [], 0
    dg = bpy.context.evaluated_depsgraph_get()
    for q in [o] + list(others):
        for p in bake._faces(q, dg):
            V.append(p['pos'])
            F.append(np.arange(len(p['pos'])).reshape(-1, 3) + k)
            k += len(p['pos'])
    t = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist())
    p, n = geo.corners(o)
    key = np.round(np.concatenate([p, n * 0.2], 1), 3)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    r = np.random.default_rng(seed)
    d = r.normal(size=(rays, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.empty(len(first))
    for i, q in enumerate(first):
        w = d + n[q] * 1.02
        w /= np.linalg.norm(w, axis=1, keepdims=True)
        org = Vector(p[q] + n[q] * 0.004)
        h = 0.0
        for x in w:
            l = t.ray_cast(org, Vector(x), dist)[3]
            if l is not None:
                h += 1 - (l / dist) ** 1.5
        a[i] = 1 - h / rays
    a = np.clip(a, floor, 1)[inv.ravel()]
    at = geo._attr(o)
    c = np.empty(len(o.data.loops) * 4, np.float32)
    at.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    c[:, :3] *= a[:, None]
    at.data.foreach_set('color', c.ravel())
    return o


def _tris(o):
    """(positions (t, 3, 3), polygon index (t,)) of all loop triangles, game coordinates"""
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    v, p = np.empty(n * 3, np.int32), np.empty(n, np.int32)
    me.loop_triangles.foreach_get('vertices', v)
    me.loop_triangles.foreach_get('polygon_index', p)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    mw = np.array(o.matrix_world)
    co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)[v].reshape(-1, 3, 3), p


def visible(objs, eyes, blockers=None, seed=0):
    """For every object: which triangles can be seen from any of the eye positions. Rays from points on every triangle to the eyes in
    front of it (both sides for cloth and leaves)."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    t0 = time.time()
    T = [_tris(o)[0] for o in objs]
    B = np.concatenate([_tris(o)[0] for o in (blockers or objs)])
    tree = BVHTree.FromPolygons(B.reshape(-1, 3).tolist(), np.arange(len(B) * 3).reshape(-1, 3).tolist())
    cast = tree.ray_cast
    r = np.random.default_rng(seed)
    E = np.asarray(eyes, float)[r.permutation(len(eyes))]
    W = np.array([[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8]], float)
    W /= W.sum(1, keepdims=True)
    out, rays = {}, 0
    for o, tri in zip(objs, T):
        m = o.data.materials[0].name.split('.')[0] if o.data.materials else ''
        two = mat.REG.get(m, {}).get('two', 0)
        n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        ar = np.linalg.norm(n, axis=1)
        n = n / np.maximum(ar[:, None], 1e-12)
        P = np.einsum('kc,tcd->tkd', W, tri)
        side = np.einsum('td,ed->te', n, E) - (n * P[:, 0]).sum(1)[:, None]
        v = np.zeros(len(tri), bool)
        last = 0
        for i in range(len(tri)):
            if ar[i] < 1e-10:
                continue
            c = np.nonzero(np.abs(side[i]) > 0.01 if two else side[i] > 0.01)[0]
            if not len(c):
                continue
            c = c.tolist()
            if last in c:                                    # neighbours are mostly seen from the same place
                c.insert(0, last)
            pts = P[i, :1] if ar[i] < 0.002 else P[i]
            for q in pts:
                for e in c:
                    d = E[e] - q
                    l = math.sqrt(d @ d)
                    d /= l
                    rays += 1
                    if cast(Vector(q + n[i] * (0.004 if side[i, e] > 0 else -0.004)), Vector(d), l - 0.05)[0] is None:
                        v[i] = True
                        last = e
                        break
                if v[i]:
                    break
        out[o.name] = v
    log('visibility: %d eyes, %.1f M rays, %.1f s' % (len(E), rays / 1e6, time.time() - t0))
    return out


def glance(eyes, blockers, vis, n=5000, seed=1):
    """Look round from every eye position in n random directions: whatever is hit there can be seen, however small the gap in front of it.
    vis = {object name: visible (triangles)} is completed in place."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    t0 = time.time()
    T = [_tris(o)[0] for o in blockers]
    first = np.cumsum([0] + [len(t) for t in T])
    B = np.concatenate(T)
    cast = BVHTree.FromPolygons(B.reshape(-1, 3).tolist(), np.arange(len(B) * 3).reshape(-1, 3).tolist()).ray_cast
    r, found = np.random.default_rng(seed), 0
    for e in eyes:
        D = r.normal(size=(n, 3)) * [1, 0.6, 1]                # more towards the horizon
        p = Vector(e)
        hit = {h[2] for h in (cast(p, Vector(d), 250) for d in D.tolist()) if h[0] is not None}
        for j in hit:
            i = int(np.searchsorted(first, j, 'right')) - 1
            v = vis.get(blockers[i].name)
            if v is not None and not v[j - first[i]]:
                v[j - first[i]] = True
                found += 1
    log('%d more triangles seen through gaps, %.1f M rays, %.1f s' % (found, len(eyes) * n / 1e6, time.time() - t0))
    return found


def drop(ob, sel):
    """Deletes the faces sel (bool per polygon) without bending the shading of what stays"""
    import bmesh
    m = ob.data
    nr = np.empty(len(m.loops) * 3, np.float32)
    m.corner_normals.foreach_get('vector', nr)
    tot = np.empty(len(m.polygons), np.int32)
    m.polygons.foreach_get('loop_total', tot)
    nr = nr.reshape(-1, 3)[np.repeat(~sel, tot)]
    bm = bmesh.new()
    bm.from_mesh(m)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(sel)[0]], context='FACES')
    bm.to_mesh(m)
    bm.free()
    m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    m.normals_split_custom_set(nr.tolist())


def cull(objs, eyes, skip=lambda o: False, more=(), **k):
    """Split off triangles no player can ever see. They stay in the scene as light blockers. more = further eye positions to look round from.
    Returns the visible objects."""
    todo = [o for o in objs if o.type == 'MESH' and o.get('kind', 'static') == 'static' and not skip(o)]
    see = [o for o in objs if o.type == 'MESH' and mat.REG.get(o.data.materials[0].name.split('.')[0] if o.data.materials else '', {}).get('sh') not in ('leaf', 'water', 'glow') and not o.get('kind', '').startswith('dyn')]
    vis = visible(todo, eyes, see, **k)
    glance(more or eyes, see, vis)
    a = b = 0
    for o in todo:
        me = o.data
        tp = _tris(o)[1]
        s = vis[o.name]
        keep = np.zeros(len(me.polygons), bool)
        keep[tp[s]] = True
        if 'CID' in me.attributes:                            # joints: narrow slits escape the test rays
            c = np.empty(len(me.polygons), np.int32)
            me.attributes['CID'].data.foreach_get('value', c)
            keep |= c <= -MORTAR
        a += len(tp)
        b += int(s.sum())
        if keep.all():
            continue
        c = geo.copy(o, o.name + '_hid')
        c['kind'] = 'occluder'
        drop(c, keep)
        drop(o, ~keep)
    log('culled %d of %d triangles' % (a - b, a))
    return [o for o in objs if o.type != 'MESH' or len(o.data.polygons)]


# ------------------------------------------------------------------ light map layout with unrolled charts

class Lay(bake.Layout):
    """Light map places for everything that is built from known shapes: every piece is unrolled into one rectangle without seams.
    Rock (no FLAT coordinates) is cut into charts automatically, leaf cards get one block each."""

    def __init__(self, objs, size=1024, sun_mult=2, density=None, max_tpm=40, pad=1):
        import xatlas
        from scipy.ndimage import maximum_filter1d
        t0 = time.time()
        dg = bpy.context.evaluated_depsgraph_get()
        self.size, self.sun_mult, self.parts, self.cards = size, sun_mult, [], None
        auto, points, table, lo, hi, sc, own = {}, [], {}, [], [], [], []
        for o in objs:
            if o.type != 'MESH' or bake.kind(o) in ('skip', 'occluder') or not len(o.data.polygons):
                continue
            ps = bake._faces(o, dg)
            fc = self._flat(o, dg) if 'FLAT' in o.data.uv_layers else None
            for k, p in enumerate(ps):
                m = o.get('lm', 'auto') if bake.kind(o) == 'static' else 'none'
                p.update(s=float(o.get('lms', 1.0)), kind=bake.kind(o), fl=int(o.get('fl', 2)), luv=None, bake=None, ok=None, lm=m if m in ('none', 'point') else 'own' if fc else 'auto')
                self.parts.append(p)
                if p['lm'] == 'auto':
                    auto.setdefault(o.name, []).append(p)
                elif p['lm'] == 'point':
                    points.append(p)
                elif p['lm'] == 'own':
                    f, c = fc[k]
                    p['ok'] = (c >= 0) & (not o.get('ride'))
                    c = np.where(c < 0, (-c - 1) % MORTAR, c)
                    u, inv = np.unique(c, return_inverse=True)
                    g = o.get('lmg', '') or o.name
                    ids = []
                    for q in u:
                        if (g, q) not in table:
                            table[(g, q)] = len(lo)
                            lo.append([1e9, 1e9]); hi.append([-1e9, -1e9]); sc.append(p['s']); own.append(g)
                        ids.append(table[(g, q)])
                    ci = np.repeat(np.array(ids)[inv.ravel()], 3)
                    p['ci'], p['fl2'] = ci, f
                    if not o.get('ride'):
                        a, b = np.array(lo), np.array(hi)
                        np.minimum.at(a, ci, f)
                        np.maximum.at(b, ci, f)
                        lo, hi = a.tolist(), b.tolist()
        lo, hi, sc = np.array(lo).reshape(-1, 2), np.array(hi).reshape(-1, 2), np.array(sc)
        nown = len(lo)
        if auto:                                             # rock: cut once, every chart then counts as one more rectangle
            at, am, TP = xatlas.Atlas(), [], 8.0
            for ps in auto.values():
                pos = np.concatenate([p['pos'] for p in ps])
                first, inv = bake.weld(pos)
                nr = np.zeros((len(first), 3))
                np.add.at(nr, inv, np.concatenate([p['nrm'] for p in ps]))
                at.add_mesh((pos[first] * ps[0]['s']).astype(np.float32), inv.reshape(-1, 3).astype(np.uint32), (nr / np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)).astype(np.float32))
                am.append(ps)
            co, pk = xatlas.ChartOptions(), xatlas.PackOptions()
            co.max_iterations, co.normal_seam_weight, co.normal_deviation_weight, co.max_cost = 2, 0.0, 1.2, 5.0
            pk.resolution, pk.texels_per_unit, pk.padding, pk.rotate_charts, pk.rotate_charts_to_axis = 4096, TP, 1, True, True
            at.generate(co, pk)
            for i, ps in enumerate(am):
                vm, ix, uv = at.get_mesh(i)
                f = (uv * np.array([at.width, at.height]) / TP)[ix.ravel()].astype(float)
                lab = bake._loose(ix.reshape(-1, 3))
                k = lab.max() + 1
                a, b = np.full((k, 2), 1e9), np.full((k, 2), -1e9)
                ci = np.repeat(lab, 3)
                np.minimum.at(a, ci, f)
                np.maximum.at(b, ci, f)
                j, base = 0, len(lo)
                for p in ps:
                    m = len(p['pos'])
                    p['ci'], p['fl2'], p['ok'] = ci[j:j + m] + base, f[j:j + m], np.ones(m // 3, bool)
                    j += m
                lo, hi, sc = np.concatenate([lo, a]), np.concatenate([hi, b]), np.concatenate([sc, np.ones(k)])
                own += [ps[0]['obj'].name] * k
        hi = np.maximum(hi, lo + 1e-3)
        dim = (hi - lo) * sc[:, None]
        area = {}
        for g, a in zip(own, dim.prod(1)):
            area[g] = area.get(g, 0) + a
        log('light map area (m2 * lms^2): ' + ', '.join('%s %.0f' % (k, v) for k, v in sorted(area.items(), key=lambda q: -q[1])[:24]) + '; all %.0f' % sum(area.values()))
        npt = 0
        for p in points:
            _, inv = bake.weld(p['pos'])
            p['part'] = bake._loose(inv.reshape(-1, 3))
            npt += p['part'].max() + 1
        PT = 3
        pcols = int(min(size // PT, math.ceil(math.sqrt(max(npt, 1) * 3))))
        prow = int(math.ceil(npt / pcols)) if npt else 0
        tpm = density or min(max_tpm, math.sqrt(size * size * 0.95 / max(dim.prod(1).sum(), 1e-6)))
        for it in range(60):
            top = np.zeros(size, int)
            n = np.maximum(np.round(dim * tpm), 1).astype(int)
            n = np.where(dim * tpm > 40, np.ceil(dim * tpm).astype(int), n)
            n = np.minimum(n, size)
            if npt:
                n = np.concatenate([n, [[pcols * PT, prow * PT]]])
            rot = n[:, 0] < n[:, 1]
            if npt:
                rot[-1] = False
            w = np.where(rot, n[:, 1], n[:, 0]) + pad
            h = np.where(rot, n[:, 0], n[:, 1]) + pad
            xy = np.zeros((len(n), 2), int)
            fits = True
            for i in np.lexsort((-w, -h)):
                wi = min(w[i], size)
                m = maximum_filter1d(top, wi, origin=-(wi // 2))[:size - wi + 1] if wi > 1 else top
                x = int(m.argmin())
                y = int(m[x])
                if y + h[i] > size + pad:
                    fits = False
                    break
                xy[i] = x, y
                top[x:x + wi] = y + h[i]
            if fits:
                break
            tpm *= 0.975
        else:
            raise RuntimeError('light map layout does not fit')
        self.tpm = tpm
        n = n.astype(float)
        used = n.prod(1).sum() / size / size

        def place(ci, f, exact):
            t = np.clip((f - lo[ci]) / (hi[ci] - lo[ci]), 0, 1)
            m = n[ci]
            if exact:
                q = 0.5 + t * (m - 1)
            else:
                q = np.where(m > 3, 0.5 + t * (m - 1), t * m)
            q = np.where(rot[ci][:, None], q[:, ::-1], q)
            return (xy[ci] + q) / size
        for p in self.parts:
            if p['lm'] in ('own', 'auto'):
                p['luv'], p['bake'] = place(p['ci'], p['fl2'], True), place(p['ci'], p['fl2'], False)
        if npt:
            i = len(n) - 1
            ex, ey = np.array([PT / size, 0]), np.array([0, PT / size])
            cen, nor = [], []
            for p in points:
                k = p['part'].max() + 1
                cnt = np.bincount(p['part'], minlength=k) * 3
                pt = np.repeat(p['part'], 3)
                cen.append(np.stack([np.bincount(pt, p['pos'][:, a], k) for a in range(3)], 1) / cnt[:, None])
                m = np.stack([np.bincount(pt, p['nrm'][:, a], k) for a in range(3)], 1)
                nor.append(m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6))
            cen, nor = np.concatenate(cen), np.concatenate(nor)
            slot = np.empty(npt, int)
            slot[np.argsort(bake._morton(cen))] = np.arange(npt)
            org = xy[i] / size + (slot % pcols)[:, None] * ex + (slot // pcols)[:, None] * ey
            self.cards = (cen, nor, org, ex, ey)
            j = 0
            for p in points:
                k = p['part'].max() + 1
                p['luv'] = (org[j:j + k] + 0.5 * ex + 0.5 * ey)[np.repeat(p['part'], 3)]
                j += k
        log('layout: %d parts, %d tris, %d unrolled charts, %d rock charts, %d leaf cards, %.1f texels/m, use %.0f %%, %.1f s' % (
            len(self.parts), sum(len(p['pos']) // 3 for p in self.parts), nown, len(lo) - nown, npt, tpm, 100 * used, time.time() - t0))

    @staticmethod
    def _flat(o, dg):
        """(corner coordinates, chart number per triangle) per material, in the order of bake._faces"""
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        li, mi, pi = np.empty(nt * 3, np.int32), np.empty(nt, np.int32), np.empty(nt, np.int32)
        me.loop_triangles.foreach_get('loops', li)
        me.loop_triangles.foreach_get('material_index', mi)
        me.loop_triangles.foreach_get('polygon_index', pi)
        f = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers['FLAT'].data.foreach_get('uv', f)
        f = f.reshape(-1, 2).astype(float)
        c = np.empty(len(me.polygons), np.int32)
        me.attributes['CID'].data.foreach_get('value', c)
        vi = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        mw = np.array(o.matrix_world)
        p = (co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3])[vi]
        out = []
        li = li.reshape(-1, 3)
        for k in np.unique(mi):
            s = li[mi == k]
            q = pi[mi == k]
            keep = np.linalg.norm(np.cross(p[s[:, 1]] - p[s[:, 0]], p[s[:, 2]] - p[s[:, 0]]), axis=1) > 1e-10
            if keep.any():
                out.append((f[s[keep].ravel()], c[q[keep]]))
        ev.to_mesh_clear()
        return out

    def gain(self, L, table):
        """Light map times a factor (or one per colour) per object (name -> factor, '' = all others); the texels between charts follow the nearest chart"""
        from PIL import Image, ImageDraw
        from scipy.ndimage import distance_transform_edt
        n = L.shape[0]
        names = sorted(k for k in table if k)
        im = Image.new('L', (n, n), 255)
        d = ImageDraw.Draw(im)
        for p in self.parts:
            if p['luv'] is None:
                continue
            k = p['obj'].name.split('.')[0]
            k = names.index(k) + 1 if k in names else 0
            for t in (p['luv'].reshape(-1, 3, 2) * [1, -1] + [0, 1]) * n - 0.5:
                d.polygon([tuple(q) for q in t.tolist()], fill=k, outline=k)
        a = np.asarray(im)
        _, (iy, ix) = distance_transform_edt(a == 255, return_indices=True)
        g = np.array([np.broadcast_to(table[k], 3) for k in [''] + names], np.float32)[a[iy, ix]]
        return L * g

    def light(self, steps=None, **k):
        """bake.light on the faces that measure light; the others borrow it. steps = file name start: keep every step of the bake there"""
        keep, one, test = self.parts, bake._bake, bake.inside

        def buried(p, solids, shrink=None):
            """Our stones may lie up to 6 cm inside their collision shape; open frames (the wheel) bury nothing"""
            if shrink is None:
                return test(p, [q for q in solids if q.get('role') != 'wheel'], 0.095)
            return test(p, solids, shrink)
        bake.inside = buried
        self.parts = [dict(pos=p['pos'][m], nrm=p['nrm'][m], luv=p['bake'][m], lm='own') for p, m in ((p, np.repeat(p['ok'], 3)) for p in keep if p['bake'] is not None and p['ok'].any())]
        if steps:
            bake._bake = Steps(steps, one)
        try:
            return bake.light(self, **k)
        finally:
            self.parts, bake._bake, bake.inside = keep, one, test


class Steps:
    """A long bake in short steps. What was gathered is kept on disk: an interrupted bake goes on, a later one with more samples adds to it."""
    def __init__(self, start, one, size=16):
        self.start, self.one, self.size, self.i = start, one, size, 0

    def __call__(self, objs, images, kind, passes, spp):
        f = '%s_%d.npz' % (self.start, self.i)
        self.i += 1
        have, out = 0, None
        if os.path.exists(f):
            with np.load(f) as z:
                have, out = int(z['n']), [z['a%d' % k].astype(np.float32) for k in range(len(images))]
        size = self.size if images[0].size[0] <= 1024 else max(self.size // 4, 2)
        while have < spp:
            n = min(size, spp - have)
            bpy.context.scene.cycles.seed = 1 + 97 * self.i + have
            r = self.one(objs, images, kind, passes, n)
            out = r if out is None else [(a * have + b * n) / (have + n) for a, b in zip(out, r)]
            have += n
            np.savez(f + '.part.npz', n=have, **{'a%d' % k: a.astype(np.float16) for k, a in enumerate(out)})
            os.replace(f + '.part.npz', f)
        return out


# ------------------------------------------------------------------ small files

def _walk(tri, cen):
    """Order triangles so that neighbours follow each other, turned so that the new corner comes last"""
    n = len(tri)
    t = tri.tolist()
    edge = {}
    for i, (a, b, c) in enumerate(t):
        for e in ((a, b), (b, c), (c, a)):
            edge[e] = i
    done = np.zeros(n, bool).tolist()
    out = []
    for s in np.argsort(bake._morton(cen), kind='stable').tolist():
        i, w = s, None
        while i is not None and not done[i]:
            done[i] = True
            w = t[i] if w is None else w
            out.append(w)
            a, b, c = w
            i = None
            for x, y in ((b, c), (c, a), (a, b)):            # the neighbour has this edge the other way round
                j = edge.get((y, x))
                if j is not None and not done[j]:
                    p = t[j]
                    k = p.index(y)
                    i, w = j, [y, x, p[(k + 2) % 3]]
                    break
    return np.array(out, np.int64)


def pack_mesh(w, mat_, tri, pos, nrm, tan=None, uv=None, luv=None, col=None, joints=None, weights=None, extra=None, name='', flags=0):
    """sfa.add_mesh with steps as coarse as the eye allows: places on a grid of 2 mm (8 mm for rock and far things), uv 1/1024,
    light map 1/4 texel, directions about 2 degrees, tints 1/64. Same format, about a third smaller."""
    tri, pos = np.asarray(tri, np.int64).reshape(-1, 3), np.asarray(pos, np.float64)
    V = len(pos)
    far = np.maximum(np.maximum(np.abs(pos[:, 0]) - 17.5, np.abs(pos[:, 2]) - 19.5), pos[:, 1] - 6.0) > 0
    rock = name.endswith('cliff') or name.endswith('sand')
    grid = np.where(far | rock, 1 / 128, 1 / 512)[:, None]
    pos = np.round(pos / grid) * grid
    st = 1 / 128 if rock else 1 / 512
    lo = np.floor(pos.min(0) / st) * st
    qp = np.round((pos - lo) / st).astype(np.uint16)

    def oct_(v, k):
        q = np.round(sfa.oct_encode(v).astype(float) / k) * k
        return np.clip(q, -127, 127).astype(np.int8)
    qn = oct_(nrm, 4)
    qt = np.concatenate([oct_(tan[:, :3], 16), (np.asarray(tan)[:, 3:4] < 0).astype(np.int8)], 1)
    fine = 2048 if name.endswith(('print', 'props', 'plants', 'brass', 'dye', 'decal')) else 1024
    uv = np.array(uv, np.float64)
    uv[:, 1] = 1 - uv[:, 1]
    uo = np.floor((uv.min(0) + uv.max(0)) / 2)
    while np.abs(uv - uo).max() * fine > 32767:
        fine //= 2
    qu = np.round((uv - uo) * fine).astype(np.int16)
    attrs = [qp, qn, qt, qu]
    if luv is not None:
        l = np.array(luv, np.float64)
        l[:, 1] = 1 - l[:, 1]
        attrs.append(np.clip(np.round(l * 4096) * 16, 0, 65535).astype(np.uint16))
    c = np.clip(np.asarray(col), 0, 1) * 255
    attrs.append(np.clip(np.concatenate([np.round(c[:, :3] / 4) * 4, np.round(c[:, 3:] / 32) * 32], 1), 0, 255).astype(np.uint8))
    if extra is not None:
        attrs.append(np.clip(np.round(np.asarray(extra) * 16) * 4096, 0, 65535).astype(np.uint16).reshape(-1, 1))
    keys = np.concatenate([np.ascontiguousarray(a).reshape(V, -1).view(np.uint8).reshape(V, -1) for a in attrs], 1)
    _, first, inv = np.unique(np.ascontiguousarray(keys).view(np.dtype((np.void, keys.shape[1]))).ravel(), return_index=True, return_inverse=True)
    tri = inv.reshape(-1)[tri]
    attrs = [a[first] for a in attrs]
    q = attrs[0].astype(np.int64)[tri]
    a = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    tri = tri[(a != 0).any(1)]
    if not len(tri):
        return []
    tri = _walk(tri, attrs[0].astype(float)[tri].mean(1))
    out = []
    for t, a in sfa.split(tri, attrs):
        d = {'mat': mat_, 'nv': int(len(a[0])), 'ni': int(t.size), 'fl': int(flags), 'q': [float(x) for x in lo] + [st], 'us': 32767 / fine, 'uo': [float(uo[0]), float(uo[1])]}
        pp = lo + a[0] * st
        d['bb'] = [round(float(x), 3) for x in list(pp.min(0)) + list(pp.max(0))]
        if name:
            d['name'] = name
        i = 4
        d['p'], d['nr'], d['tn'], d['uv'] = w.add(a[0], 'u16'), w.add(a[1], 'i8'), w.add(a[2], 'i8'), w.add(a[3], 'i16')
        if luv is not None:
            d['lu'] = w.add(a[i], 'u16')
            i += 1
        d['c'] = w.add(a[i], 'u8')
        if extra is not None:
            d['e'] = w.add(a[i + 1], 'u16')
        d['i'] = w.add(t.reshape(-1).astype(np.uint16), 'u16')
        out.append(d)
    return out


sfa.add_mesh = pack_mesh                                     # bake.export and bake.add_parts of this court use it
