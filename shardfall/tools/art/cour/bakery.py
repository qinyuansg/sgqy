"""From detailed pieces to a light skinned model with its own pictures.

A Part has a light mesh (low) and usually a detailed one (hi). The flat coordinates of the light mesh (metres) become the texture layout: charts are packed,
every texel looks for the detailed surface along its normal, and the material functions paint it in the coordinates of the flat cloth piece.
The tangent frame is the one of the game's shader: N, T from the vertices, B = sign * cross(N, T).
"""
import json, math, os, sys, time
import numpy as np
from scipy.ndimage import binary_dilation
from ff import img, sfa
from . import native, surf, tailor
from .surf import unit


def log(*a):
    print('[couriers]', *a)
    sys.stdout.flush()


class Part:
    def __init__(self, name, low, hi=None, den=1.0, smooth=180, cage=0.008, mask=0.0, metal=None, share=None, em=0.0, ao=1.0, base=0.0, dm=None, flat='hi'):
        """den = texel density relative to the rest, smooth = angle up to which edges are shaded round, mask = dye value (number or {material: value}),
        metal = {material: value}, share = name of the part whose picture it uses (same triangles, e.g. the mirrored boot)
        or (name, triangle): plain lining, every triangle shows this one,
        ao = strength of the occlusion, base = push the ray start further out (m), dm = {material: factor on den} for linings and other quiet places,
        flat = 'low': the materials use the flat coordinates of the light mesh"""
        self.name, self.low, self.hi, self.den, self.smooth, self.cage = name, low, hi, den, smooth, cage
        self.mask, self.metal, self.share, self.em, self.ao, self.base = mask, metal or {}, share, em, ao, base
        self.uv, self.turned, self.dm, self.flat = None, False, dm or {}, flat

    def mirrored(self, name=None, W=None):
        """The same part on the right side, using the same picture"""
        p = Part(name or self.name + '_r', self.low.mirror(), None if self.hi is None else self.hi.mirror(), self.den, self.smooth, self.cage, self.mask, self.metal, self.share or self.name, self.em, self.ao)
        p.turned = not self.turned
        for m in (p.low, p.hi):
            if m is not None and m.W is not None:
                m.W = swap_sides(m.W)
        return p


SIDES = None


def swap_sides(W):
    """Weights of the left side become weights of the right side (column order SIDES = joint names)"""
    names = SIDES
    o = []
    for n in names:
        q = n
        if n.startswith('sk'):
            q = {'skL': 'skR', 'skR': 'skL', 'skL2': 'skR2', 'skR2': 'skL2'}.get(n, n)
        elif n[-1] in 'LR':
            q = n[:-1] + ('R' if n[-1] == 'L' else 'L')
        o.append(names.index(q))
    return W[:, o]


# ------------------------------------------------------------------ normals and tangents of the light mesh

def corner_normals(V, F, deg=180):
    """Normals per corner (k, 3, 3); faces that differ by more than deg are not mixed"""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    G = np.cross(b - a, c - a)
    Nf = unit(G)
    e = [unit(b - a), unit(c - b), unit(a - c)]
    ang = np.stack([np.arccos(np.clip(-(e[2] * e[0]).sum(1), -1, 1)), np.arccos(np.clip(-(e[0] * e[1]).sum(1), -1, 1)), np.arccos(np.clip(-(e[1] * e[2]).sum(1), -1, 1))], 1)
    k = len(F)
    ci, cf = F.ravel(), np.repeat(np.arange(k), 3)
    wt = ang.ravel() * np.sqrt(np.linalg.norm(G, axis=1))[cf]
    o = np.argsort(ci, kind='stable')
    ci, cf, wt, cr = ci[o], cf[o], wt[o], o
    st = np.searchsorted(ci, np.arange(len(V) + 1))
    out = np.zeros((k * 3, 3))
    cn = np.diff(st)
    # pairs (corner i, corner j) around the same vertex
    i = np.repeat(np.arange(len(ci)), cn[ci])
    base = np.repeat(st[ci], cn[ci])
    j = base + (np.arange(len(i)) - np.repeat(np.concatenate([[0], np.cumsum(cn[ci])])[:-1], cn[ci]))
    d = (Nf[cf[i]] * Nf[cf[j]]).sum(1)
    w = wt[j] * (d > math.cos(math.radians(deg)) - 1e-6)
    s = np.stack([np.bincount(i, w * Nf[cf[j], q], len(ci)) for q in range(3)], 1)
    out[cr] = s
    L = np.linalg.norm(out, axis=1)
    bad = L < 1e-9
    out[bad] = Nf[np.repeat(np.arange(k), 3)][bad]
    return unit(out).reshape(k, 3, 3)


def corner_tangents(V, F, N, uv):
    """(k, 3, 4): tangent (direction of growing u) and sign of the bitangent (growing v, v up)"""
    p, w = V[F], uv
    e1, e2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    d1, d2 = w[:, 1] - w[:, 0], w[:, 2] - w[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    r = np.where(np.abs(det) > 1e-14, 1 / np.where(np.abs(det) > 1e-14, det, 1), 0)[:, None]
    T = unit((e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r)
    side = np.where(det >= 0, 1.0, -1.0)
    area = np.linalg.norm(np.cross(e1, e2), axis=1)
    k = len(F)
    key = np.concatenate([np.repeat(np.arange(k)[:, None], 3, 1).reshape(-1, 1) * 0 + F.reshape(-1, 1), np.round(N.reshape(-1, 3) * 100), np.round(uv.reshape(-1, 2) * 8192),
                          np.repeat(side, 3)[:, None]], 1).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    n = inv.max() + 1
    tt = np.repeat(T * area[:, None], 3, 0)
    Ts = np.stack([np.bincount(inv, tt[:, q], n) for q in range(3)], 1)[inv]
    Nr = N.reshape(-1, 3)
    Ts = Ts - Nr * (Ts * Nr).sum(1, keepdims=True)
    L = np.linalg.norm(Ts, axis=1, keepdims=True)
    alt = np.cross(Nr, np.where(np.abs(Nr[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]))
    Ts = np.where(L > 1e-9, Ts / np.maximum(L, 1e-12), unit(alt))
    return np.concatenate([Ts, np.repeat(side, 3)[:, None]], 1).reshape(k, 3, 4)


# ------------------------------------------------------------------ layout

def pack(parts, size=1024, cells=256, tries=9, pad=1, orders=14):
    """Place all charts of the parts without share into the unit square. Sets part.uv (k, 3, 2), v up. Returns texels per metre (density 1)."""
    from scipy.fft import irfft2, rfft2
    items = []
    for p in parts:
        if p.share:
            continue
        for c in np.unique(p.low.chart):
            k = np.nonzero(p.low.chart == c)[0]
            q = p.low.m[k] * p.den * p.dm.get(p.low.mat[k[0]], 1.0)
            # turn into the narrowest box
            z = q.reshape(-1, 2)
            best = None
            for a in np.radians(np.arange(0, 90, 7.5)):
                R = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
                b = np.ptp(z @ R.T, axis=0)
                if best is None or b[0] * b[1] < best[0] * .97:
                    best = (b[0] * b[1], R)
            q = q @ best[1].T
            q = q - q.reshape(-1, 2).min(0)
            d1, d2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
            items.append([p, k, q, np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum() / 2])
    area = sum(i[3] for i in items)
    rank = lambda i: max(np.ptp(i[2].reshape(-1, 2), axis=0)) + i[3] ** .5
    items.sort(key=lambda i: -rank(i))

    def attempt(s):                                                                # s = cells per metre
        occ = np.zeros((cells, cells), np.float32)
        fs = (2 * cells, 2 * cells)
        out = []
        for p, k, q, _ in items:
            bestpos = None
            fo = rfft2(occ, fs)
            for r in range(4):
                z = q * s
                if r == 1:
                    z = np.stack([-z[..., 1], z[..., 0]], -1)
                elif r == 2:
                    z = -z
                elif r == 3:
                    z = np.stack([z[..., 1], -z[..., 0]], -1)
                z = z - z.reshape(-1, 2).min(0)
                e = z.reshape(-1, 2).max(0)
                w, h = int(math.ceil(e[0])) + 2 * pad + 1, int(math.ceil(e[1])) + 2 * pad + 1
                if w > cells or h > cells:
                    continue
                t, _ = native.raster((z + pad) / (w, h), w * 3, h * 3)
                m = (t >= 0).reshape(h, 3, w, 3).any((1, 3))
                m = binary_dilation(m, iterations=pad)
                f = irfft2(fo * np.conj(rfft2(m.astype(np.float32), fs)), fs)[:cells - h + 1, :cells - w + 1]
                ok = f < .5
                if not ok.any():
                    continue
                y, x = np.unravel_index(np.argmin(np.where(ok, np.arange(f.shape[0])[:, None] * 1.0 + np.arange(f.shape[1])[None] * .004 + h * .6, 1e9)), f.shape)
                sc = y + h * .6 + x * .004
                if bestpos is None or sc < bestpos[0]:
                    bestpos = (sc, x, y, z, m)
            if bestpos is None:
                return None
            _, x, y, z, m = bestpos
            occ[y:y + m.shape[0], x:x + m.shape[1]] = np.maximum(occ[y:y + m.shape[0], x:x + m.shape[1]], m)
            out.append((p, k, z + (x + pad, y + pad)))
        return out
    lo, hi = 0.0, cells * math.sqrt(1.0 / area)
    s, best = hi * .82, None
    for _ in range(tries):
        r = attempt(s)
        if r is not None:
            best, lo = (s, r), s
        else:
            hi = s
        s = (lo + hi) / 2 if best else s * .9
    rng, first = np.random.default_rng(1), list(items)                              # other orders, each must beat the best one so far
    for k in range(orders):
        w = [rank(i) * math.exp(rng.normal(0, .12 + .02 * k)) for i in first]
        items = [first[i] for i in np.argsort(-np.array(w))]
        for _ in range(4):
            r = attempt(best[0] * 1.012)
            if r is None:
                break
            best = (best[0] * 1.012, r)
    items = first
    s, r = best
    for p in parts:
        if not p.share:
            p.uv = np.zeros((len(p.low.F), 3, 2))
    for p, k, z in r:
        u = z / cells
        p.uv[k] = np.stack([u[..., 0], 1 - u[..., 1]], -1)
    nm = {p.name: p for p in parts}
    for p in parts:
        if isinstance(p.share, tuple):
            u = nm[p.share[0]].uv[p.share[1]]
            u = u.mean(0) + (u - u.mean(0)) * .4                                          # its inside only: at the edges the neighbouring pictures shine in
            p.uv = np.repeat(u[None], len(p.low.F), 0)
        elif p.share:
            q = nm[p.share]
            assert len(q.low.F) == len(p.low.F), p.name
            p.uv = q.uv[:, ::-1].copy() if p.turned else q.uv.copy()
    log('layout %d charts, %.0f texels per metre, %.0f %% used' % (len(items), s * size / cells, 100 * area * s * s / cells ** 2))
    return s * size / cells


# ------------------------------------------------------------------ baking

class Ctx:
    """What a material function sees: m (n, 2) metres on the flat piece, P position, N normal, a[...] attributes, px = texel size (m)"""

    def __init__(s, **k):
        s.__dict__.update(k)

    def get(s, name, default=0.0):
        return s.a[name] if name in s.a else np.full(len(s.P), default)


def grads(V, F, m):
    """In-plane vectors (k, 3), (k, 3): direction and rate of growing flat x and y"""
    e1, e2 = V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]
    n = np.cross(e1, e2)
    A = np.maximum((n * n).sum(1), 1e-24)[:, None]
    g1, g2 = np.cross(e2, n) / A, np.cross(n, e1) / A                               # gradients of the barycentric weights 1 and 2
    d = m[:, 1:] - m[:, :1]
    return g1 * d[:, 0, 0:1] + g2 * d[:, 1, 0:1], g1 * d[:, 0, 1:2] + g2 * d[:, 1, 1:2]


def cavity(m, it=8):
    """Height over the smoothed surroundings (m): ridges +, creases -"""
    if 'cv' not in m.a:
        S = tailor.smooth(m.V, m.F, .6, it)
        m.a['cv'] = ((m.V - S) * m.normals()).sum(1)
    return m


def bake(parts, mats, size=1024, ss=2, ao_rays=28, ao_dist=0.09, extra=(), seed=0, zone=None):
    """Pictures of all parts without share. mats = {material: function(Ctx) -> dict(c = linear colour (n, 3), r = roughness (n,), g = slopes (n, 2) or None, n = extra
    normal offset or None)}. Returns dict(albedo, normal, rough, ao, mask)."""
    t0 = time.time()
    S = size * ss
    own = [p for p in parts if not p.share]
    occ = [(p.hi or p.low) for p in parts] + list(extra)
    OV = np.concatenate([o.V for o in occ])
    off = np.cumsum([0] + [len(o.V) for o in occ])
    world = native.Mesh(OV, np.concatenate([o.F + k for o, k in zip(occ, off)]))
    n = S * S
    col, rgh, nts, ao, ok = np.zeros((n, 3), np.float32), np.ones(n, np.float32), np.zeros((n, 3), np.float32), np.ones(n, np.float32), np.zeros(n, bool)
    miss = 0
    for p in own:
        lo, hi = p.low, p.hi or p.low
        uv = p.uv.copy()
        uv[..., 1] = 1 - uv[..., 1]
        t, b = native.raster(uv, S, S)
        t = t.ravel()
        ix = np.nonzero(t >= 0)[0]
        if not len(ix):
            continue
        t = t[ix]
        b = np.asarray(b).reshape(n, -1)[ix]
        if b.shape[1] == 2:
            b = np.concatenate([1 - b.sum(1, keepdims=True), b], 1)
        b = np.clip(b, 0, 1)
        b /= b.sum(1, keepdims=True)
        P = np.einsum('ni,nij->nj', b, lo.V[lo.F[t]])
        CN = corner_normals(lo.V, lo.F, p.smooth)
        CT = corner_tangents(lo.V, lo.F, CN, p.uv)
        N = unit(np.einsum('ni,nij->nj', b, CN[t]))
        T = np.einsum('ni,nij->nj', b, CT[t][..., :3])
        sg = CT[t][:, 0, 3:4]
        hm = native.Mesh(hi.V, hi.F)
        HN = corner_normals(hi.V, hi.F, 60)
        if p.hi is None:
            ht, hb = t, b
        else:
            cg = p.cage
            d, ht, q = hm.ray(P + N * cg, -N, 2.2 * cg + p.base)
            # hits seen from behind belong to the other side of a thin piece
            bad = (ht < 0) | ((hm.N[np.maximum(ht, 0)] * N).sum(1) < .05)
            miss += bad.sum()
            if bad.any():
                _, ht2, q2 = near_facing(hm, P[bad], N[bad], hi)
                ht = ht.copy()
                q = q.copy()
                ht[bad], q[bad] = ht2, q2
            hb = np.concatenate([1 - q.sum(1, keepdims=True), q], 1)
        f = hi.F[ht]
        HP = np.einsum('ni,nij->nj', hb, hi.V[f])
        Hn = unit(np.einsum('ni,nij->nj', hb, HN[ht]))
        Hm = np.einsum('ni,nij->nj', hb, hi.m[ht])
        G1, G2 = grads(hi.V, hi.F, hi.m)
        gt = ht
        if p.flat == 'low':
            Hm = np.einsum('ni,nij->nj', b, lo.m[t])
            G1, G2 = grads(lo.V, lo.F, lo.m)
            gt = t
        A = {k: np.einsum('ni,ni...->n...', hb, v[f]) for k, v in hi.a.items()}
        px = 1.0 / (np.sqrt(np.abs(np.linalg.det(p.uv[:, 1:] - p.uv[:, :1])) / np.maximum(np.linalg.norm(np.cross(lo.V[lo.F[:, 1]] - lo.V[lo.F[:, 0]], lo.V[lo.F[:, 2]] - lo.V[lo.F[:, 0]]), axis=1), 1e-12)) * size + 1e-9)
        # occlusion once per final texel
        lead = (ix // S) // ss * ss * S + (ix % S) // ss * ss
        pos = np.searchsorted(ix, lead)
        pos = np.where((pos < len(ix)) & (ix[np.minimum(pos, len(ix) - 1)] == lead), pos, np.arange(len(ix)))
        u = np.unique(pos)
        a = np.empty(len(ix), np.float32)
        for s in range(0, len(u), 300000):
            j = u[s:s + 300000]
            a[j] = world.ao(HP[j], Hn[j], ao_rays, ao_dist, .0012)
        a = a[pos]
        mk = hi.mat[ht]
        n2 = Hn.copy()
        for k in np.unique(mk.astype(str)):
            j = np.nonzero(mk == k)[0]
            c = Ctx(m=Hm[j], P=HP[j], N=Hn[j], a={q: v[j] for q, v in A.items()}, px=px[t[j]], ao=a[j], part=p.name, chart=(lo.chart[t[j]] if p.flat == 'low' else hi.chart[ht[j]]))
            r = mats[k](c)
            col[ix[j]], rgh[ix[j]] = r['c'], r['r']
            if r.get('g') is not None:
                n2[j] = n2[j] - G1[gt[j]] * r['g'][:, :1] - G2[gt[j]] * r['g'][:, 1:]
            if r.get('n') is not None:
                n2[j] = n2[j] + r['n']
        n2 = unit(n2)
        Tn = unit(T - N * (T * N).sum(1, keepdims=True))
        B = np.cross(N, Tn) * sg
        w = np.stack([(n2 * Tn).sum(1), (n2 * B).sum(1), np.maximum((n2 * N).sum(1), .12)], 1)
        nts[ix], ao[ix], ok[ix] = unit(w), a * p.ao + 1 - p.ao, True
    log('texels %.2f M in %.1f s, %.2f %% without a hit' % (ok.sum() / 1e6, time.time() - t0, 100 * miss / max(ok.sum(), 1)))
    from ff.bake import fill

    def down(a):
        a = a.reshape(S, S, -1)
        k = ok.reshape(S, S, 1).astype(np.float32)
        if ss > 1:
            a = (a * k).reshape(size, ss, size, ss, -1).sum((1, 3))
            k = k.reshape(size, ss, size, ss, 1).sum((1, 3))
            a = a / np.maximum(k, 1e-6)
        return fill(a.astype(np.float32), k[..., 0] > 0)
    nn = down(nts)
    return dict(albedo=down(col), normal=unit(nn).astype(np.float32), rough=down(rgh[:, None])[..., 0], ao=down(ao[:, None])[..., 0], mask=ok.reshape(S, S)[::ss, ::ss])


def near_facing(hm, P, N, hi):
    """Closest place of the detailed mesh, tried from a little outside so that the outer layer wins"""
    d, t, q = hm.near(P + N * .002, .08)
    t = np.where(t < 0, 0, t)
    return d, t, q


def steps(a, b, p=1.0):
    """Quantisation table whose step grows from a in calm areas to b in the finest detail"""
    f = np.hypot(*np.meshgrid(np.arange(8), np.arange(8))) / 7
    return (a + (b - a) * np.clip(f, 0, 1) ** p).ravel()


def jpeg(path, a, kb, table, sub):
    """Picture of at most kb * 1000 bytes; a = display values 0..1, sub = 0 full, 2 half resolution of the colours. With these tables the error at equal size is 10 % smaller
    than with the usual ones, in calm areas and for colours 30 %, so that the dark cloths keep their colour"""
    import io
    from PIL import Image
    im = Image.fromarray(np.clip(np.asarray(a) * 255 + .5, 0, 255).astype(np.uint8))
    lo, hi, best = .02, 8.0, None
    for _ in range(11):
        s = math.sqrt(lo * hi)
        b = io.BytesIO()
        q = [int(v) for v in np.clip(np.round(table * s), 1, 255)]
        im.save(b, 'JPEG', qtables=[q, q], subsampling=sub, optimize=True)
        if b.tell() > kb * 1000:
            lo = s
        else:
            hi, best = s, b.getvalue()
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(best)
    return len(best)


def picture_set(base, albedo, normal, rough, ka, kn):
    """<base>_a.jpg (colour) and <base>_n.jpg (R G = normal, B = roughness) of ka and kn thousand bytes"""
    n = np.stack([normal[..., 0] * .5 + .5, normal[..., 1] * .5 + .5, np.clip(rough, 0, 1)], -1)
    return jpeg(base + '_a.jpg', img.to_srgb(albedo), ka, steps(12, 60, 1.5), 2) + jpeg(base + '_n.jpg', n, kn, steps(10, 60), 0)


def finish(base, t, ka=150, kn=125, ao=0.7, floor=0.0):
    """Write <base>_a.jpg and _n.jpg below mat.OUT"""
    from ff import mat
    al = t['albedo'] * (1 - ao + ao * t['ao'])[..., None]
    r = np.clip(t['rough'], .12, 1)
    n = picture_set(os.path.join(mat.OUT, base), np.maximum(al, floor), t['normal'], r, ka, kn)
    log('%s %.0f KB' % (base, n / 1024))
    return n


# ------------------------------------------------------------------ occlusion of the vertices, export

def vertex_ao(parts, rays=96, dist=0.45, keep=0.25, soft=1):
    """Coarse occlusion for the vertices (the pictures carry the fine part)"""
    V = np.concatenate([p.low.V for p in parts])
    off = np.cumsum([0] + [len(p.low.V) for p in parts])
    w = native.Mesh(V, np.concatenate([p.low.F + k for p, k in zip(parts, off)]))
    for p in parts:
        n = p.low.normals()
        a = w.ao(p.low.V + n * .004, n, rays, dist, .002)
        a = tailor.smooth(a[:, None], p.low.F, .5, soft)[:, 0]
        p.low.a['ao'] = np.clip(keep + (1 - keep) * a, 0, 1) ** .9


def arrays(parts, nj):
    """Corner arrays of all parts for the exporter"""
    out = {k: [] for k in 'pos nrm tan uv col J K'.split()}
    for p in parts:
        lo = p.low
        F = lo.F
        N = corner_normals(lo.V, F, p.smooth)
        T = corner_tangents(lo.V, F, N, p.uv)
        ao = lo.a.get('ao', np.ones(len(lo.V)))[F]
        look = lambda d: np.array([d.get(k, d.get('*', 0.0)) for k in lo.mat], float) if isinstance(d, dict) else np.full(len(F), float(d))
        c = np.stack([ao, np.repeat(look(p.metal)[:, None], 3, 1), np.repeat(look(p.mask)[:, None], 3, 1), np.repeat(look(p.em)[:, None], 3, 1)], -1)
        W = lo.W
        assert W is not None and W.shape[1] == nj, p.name
        assert (W.sum(1) > 1e-3).all(), p.name + ': vertices without weights'
        J = np.argsort(-W, 1)[:, :4]
        K = np.take_along_axis(W, J, 1)
        K = np.where(K < .02 * K[:, :1], 0, K)
        K = K / K.sum(1, keepdims=True)
        for k, v in (('pos', lo.V[F]), ('nrm', N), ('tan', T), ('uv', p.uv), ('col', c), ('J', J[F]), ('K', K[F])):
            out[k].append(v.reshape(-1, v.shape[-1]))
    return {k: np.concatenate(v) for k, v in out.items()}


def export(path, parts, names, parent, pos, material, sock, extra=None, more=()):
    """material = (name, picture base, keywords of mat.make); more = names of further registered materials that the game finds by name"""
    from ff import bake as fb, mat
    name, base, kw = material
    if name not in mat.REG:
        mat.make(name, base, gear=1, **kw)
    a = arrays(parts, len(names))
    w = sfa.Writer()
    ms = sfa.add_mesh(w, 0, np.arange(len(a['pos'])).reshape(-1, 3), a['pos'], a['nrm'], a['tan'], a['uv'], None, np.clip(a['col'], 0, 1), joints=a['J'], weights=a['K'], name=name)
    tex, md = fb.tex_doc([name, *more])
    doc = {'v': 1, 'kind': 'skin', 'tex': tex, 'mats': md, 'skel': {'names': list(names), 'parent': [names.index(parent[n]) if parent[n] else -1 for n in names],
                                                                     'pos': [[round(float(x), 5) for x in p] for p in pos]}, 'meshes': ms, 'sock': sock}
    doc.update(extra or {})
    p = os.path.join(mat.OUT, path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    w.save(p, doc)
    log('%s %.0f KB, %d triangles, %d vertices' % (path, os.path.getsize(p) / 1024, sum(m['ni'] // 3 for m in ms), sum(m['nv'] for m in ms)))
    return doc
