"""Quick look at gear with the formulas of the game's shader, in numpy: no path tracer, a picture takes a few seconds.

    L = Light('snow_field_puresky', yaw=30, amb=0.5, sun=((x, y, z), (r, g, b)))
    im = shoot(items, L, eye, look, fov, w, h, exposure)       display values 0..1

items = [dict(pos, nrm, tan, uv, col (n, 4), mat dict(a, n pictures as arrays, rough, metal, trans, two), M optional 4x4)] with three corners per triangle.
"""
import math, os
import numpy as np
from scipy import ndimage as ndi
from ff import img, ph

LEV = [0.0, 0.1, 0.2, 0.3, 0.42, 0.56, 0.75, 1.0]


def hdr(path):
    """Radiance RGBE picture -> float32 (H, W, 3)"""
    b = open(path, 'rb').read()
    i = b.index(b'\n\n') + 2
    j = b.index(b'\n', i)
    t = b[i:j].split()
    h, w = int(t[1]), int(t[3])
    d = np.frombuffer(b, np.uint8, offset=j + 1)
    out = np.empty((h, 4, w), np.uint8)
    p = 0
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            row = out[y, c]
            while x < w:
                n = int(d[p])
                if n > 128:
                    row[x:x + n - 128] = d[p + 1]
                    x += n - 128
                    p += 2
                else:
                    row[x:x + n] = d[p + 1:p + 1 + n]
                    x += n
                    p += 1 + n
    m = out.transpose(0, 2, 1).astype(np.float32)
    return m[..., :3] * np.ldexp(1.0, out[:, 3].astype(int) - 136)[..., None].astype(np.float32)


def bil(a, x, y, wrapx=True, wrapy=False):
    """bilinear lookup at pixel coordinates (centres at .5)"""
    h, w = a.shape[:2]
    x, y = x - 0.5, y - 0.5
    x0, y0 = np.floor(x), np.floor(y)
    fx, fy = (x - x0).astype(np.float32)[..., None], (y - y0).astype(np.float32)[..., None]
    x0, y0 = x0.astype(int), y0.astype(int)
    x1, y1 = x0 + 1, y0 + 1
    x0, x1 = (x0 % w, x1 % w) if wrapx else (np.clip(x0, 0, w - 1), np.clip(x1, 0, w - 1))
    y0, y1 = (y0 % h, y1 % h) if wrapy else (np.clip(y0, 0, h - 1), np.clip(y1, 0, h - 1))
    return (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y1, x0] * (1 - fx) + a[y1, x1] * fx) * fy


def envdir(d, h, w):
    u = np.arctan2(d[..., 0], -d[..., 2]) / (2 * math.pi) + 0.5
    v = np.arccos(np.clip(d[..., 1], -1, 1)) / math.pi
    return u * w, v * h


def grid(h, w):
    v, u = (np.arange(h) + 0.5) / h * math.pi, ((np.arange(w) + 0.5) / w - 0.5) * 2 * math.pi
    s = np.sin(v)[:, None]
    return np.stack([s * np.sin(u)[None], np.cos(v)[:, None] * np.ones((1, w)), -s * np.cos(u)[None]], -1), np.sin(v)[:, None] * (math.pi / h) * (2 * math.pi / w)


class Light:
    """HDRI split into a soft part (cube reflections, ambient light) and a sun. amb = light a white surface facing up reflects from the sky."""

    def __init__(self, id, yaw=0.0, amb=None, sun=None, res='1k', clamp=6.0, ground=None, cache=None):
        f = ph.hdri(id, res)
        c = os.path.join(cache or os.path.dirname(f), 'view_%s_%g_%s.npz' % (id, clamp, 'n' if ground is None else '-'.join('%g' % x for x in ground)))
        if os.path.exists(c):
            z = np.load(c)
            self.lev, self.irr, self.sky = [z['l%d' % i] for i in range(len(LEV))], z['irr'], z['sky']
        else:
            a = hdr(f)
            m = np.median(img.lum(a)[:a.shape[0] // 2])
            a = a * np.minimum(1, clamp * m / np.maximum(a.max(-1, keepdims=True), 1e-6)) / m
            if ground is not None:                                        # pure skies get a plain ground of the given brightness
                d, _ = grid(*a.shape[:2])
                k = img.smooth(0.02, -0.05, d[..., 1])[..., None]
                a = a * (1 - k) + np.asarray(ground, np.float32) * k
            self.sky = img.resize(a, (256, 512))
            self.lev = []
            for i, r in enumerate(LEV):
                self.lev.append(self.sky if i == 0 else self._filter(r, (96, 192) if r < 0.35 else (48, 96)))
            d, w = grid(32, 64)
            s, sw = grid(64, 128)
            e = img.resize(self.sky, (64, 128)) * sw[..., None]
            self.irr = (np.maximum(d.reshape(-1, 3) @ s.reshape(-1, 3).T, 0) @ e.reshape(-1, 3) / math.pi).reshape(32, 64, 3).astype(np.float32)
            np.savez(c, irr=self.irr, sky=self.sky, **{'l%d' % i: x.astype(np.float32) for i, x in enumerate(self.lev)})
        self.yaw = math.radians(yaw)
        self.k = 1.0
        if amb:
            self.k = amb / float(img.lum(self.ambient(np.array([[0, 1.0, 0]])))[0])
        self.sun = None if sun is None else (np.asarray(sun[0], float) / np.linalg.norm(sun[0]), np.asarray(sun[1], np.float32))

    def _filter(self, rough, size, n=256):
        d, _ = grid(*size)
        d = d.reshape(-1, 3)
        up = np.where(np.abs(d[:, 1:2]) < 0.99, [[0, 1.0, 0]], [[1.0, 0, 0]])
        x = np.cross(up, d)
        x /= np.linalg.norm(x, axis=1, keepdims=True)
        y = np.cross(d, x)
        al = rough * rough
        i = np.arange(n)
        u1, u2 = (i + 0.5) / n, (i * 0.6180339887) % 1
        ct = np.sqrt((1 - u1) / (1 + (al * al - 1) * u1))
        st = np.sqrt(1 - ct * ct)
        src = ndi.gaussian_filter(self.sky, (max(0.6, rough * 5), max(0.6, rough * 5), 0), mode=('nearest', 'wrap', 'nearest'))
        acc, tot = np.zeros((len(d), 3)), np.zeros((len(d), 1))
        for k in range(n):
            h = d * ct[k] + x * (st[k] * math.cos(2 * math.pi * u2[k])) + y * (st[k] * math.sin(2 * math.pi * u2[k]))
            l = 2 * (h * d).sum(1, keepdims=True) * h - d
            w = np.maximum((l * d).sum(1, keepdims=True), 0)
            acc += bil(src, *envdir(l, *src.shape[:2])) * w
            tot += w
        return (acc / np.maximum(tot, 1e-6)).reshape(*size, 3).astype(np.float32)

    def _turn(self, d):
        c, s = math.cos(self.yaw), math.sin(self.yaw)
        return np.stack([d[..., 0] * c - d[..., 2] * s, d[..., 1], d[..., 0] * s + d[..., 2] * c], -1)

    def ambient(self, n):
        return bil(self.irr, *envdir(self._turn(n), *self.irr.shape[:2])) * self.k

    def env(self, r, rough):
        r = self._turn(r)
        out = np.zeros(r.shape, np.float32)
        j = np.clip(np.searchsorted(LEV, rough, side='right') - 1, 0, len(LEV) - 2)
        t = (rough - np.array(LEV)[j]) / (np.array(LEV)[j + 1] - np.array(LEV)[j])
        for i in range(len(LEV)):
            w = np.where(j == i, 1 - t, np.where(j + 1 == i, t, 0))
            m = w > 0
            if m.any():
                out[m] += bil(self.lev[i], *envdir(r[m], *self.lev[i].shape[:2])) * w[m][:, None]
        return out * self.k


def raster(P, W, H):
    """P (n, 3, 3): screen x, y (pixels, y down), 1 / depth. Returns triangle index and barycentrics per pixel."""
    ids = np.full(H * W, -1, np.int64)
    zb = np.zeros(H * W)
    x0 = np.clip(np.floor(P[:, :, 0].min(1)), 0, W).astype(int)
    x1 = np.clip(np.ceil(P[:, :, 0].max(1)), 0, W).astype(int)
    y0 = np.clip(np.floor(P[:, :, 1].min(1)), 0, H).astype(int)
    y1 = np.clip(np.ceil(P[:, :, 1].max(1)), 0, H).astype(int)
    a, b, c = P[:, 0], P[:, 1], P[:, 2]
    det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
    n = np.maximum(x1 - x0, 0) * np.maximum(y1 - y0, 0)
    use = np.flatnonzero((n > 0) & (np.abs(det) > 1e-9))
    use = use[np.argsort(n[use])]
    i = 0
    while i < len(use):
        j, tot = i, 0
        while j < len(use) and (tot + n[use[j]] <= 3000000 or j == i):
            tot += n[use[j]]
            j += 1
        t = use[i:j]
        i = j
        cnt = n[t]
        rep = np.repeat(np.arange(len(t)), cnt)
        off = np.arange(cnt.sum()) - np.repeat(np.cumsum(cnt) - cnt, cnt)
        w = (x1 - x0)[t][rep]
        px, py = x0[t][rep] + off % w, y0[t][rep] + off // w
        A, B, C, D = a[t][rep], b[t][rep], c[t][rep], det[t][rep]
        X, Y = px + 0.5 - A[:, 0], py + 0.5 - A[:, 1]
        w1 = (X * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * Y) / D
        w2 = ((B[:, 0] - A[:, 0]) * Y - X * (B[:, 1] - A[:, 1])) / D
        m = (w1 >= 0) & (w2 >= 0) & (w1 + w2 <= 1)
        z = A[m, 2] * (1 - w1[m] - w2[m]) + B[m, 2] * w1[m] + C[m, 2] * w2[m]
        k = py[m] * W + px[m]
        o = np.argsort(z, kind='stable')
        k, z, r = k[o], z[o], t[rep[m]][o]
        g = z > zb[k]
        k, z, r = k[g], z[g], r[g]
        zb[k] = z
        ids[k] = r
    q = np.flatnonzero(ids >= 0)
    t = ids[q]
    A, B, C, D = a[t], b[t], c[t], det[t]
    X, Y = q % W + 0.5 - A[:, 0], q // W + 0.5 - A[:, 1]
    w1 = (X * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * Y) / D
    w2 = ((B[:, 0] - A[:, 0]) * Y - X * (B[:, 1] - A[:, 1])) / D
    return q, t, np.stack([1 - w1 - w2, w1, w2], 1), zb


def look_at(eye, at, up=(0, 1, 0)):
    f = np.asarray(at, float) - np.asarray(eye, float)
    f /= np.linalg.norm(f)
    r = np.cross(f, up)
    r /= np.linalg.norm(r)
    return np.stack([r, np.cross(r, f), -f])


def ggx(n, v, l, a):
    h = v + l
    h = h / np.linalg.norm(h, axis=1, keepdims=True)
    nh, lh, a2 = np.maximum((n * h).sum(1), 0), np.maximum((l * h).sum(1), 0), a * a
    d = nh * nh * (a2 - 1) + 1.00001
    return np.minimum(a2 / (d * d * np.maximum(0.1, lh * lh) * (a * 4 + 2)), 40)


def envF(f0, rough, nv):
    r = [rough * p + q for p, q in ((-1, 1), (-0.0275, 0.0425), (-0.572, 1.04), (0.022, -0.04))]
    a = np.minimum(r[0] * r[0], np.exp2(-9.28 * nv)) * r[0] + r[1]
    return f0 * (-1.04 * a + r[2])[:, None] + (1.04 * a + r[3])[:, None]


def shoot(items, L, eye, look, fov=56, w=960, h=540, exposure=1.0, ss=2, back=None, up=(0, 1, 0), floor=None, tint=None, mtint=None, mode=None, shadow=True, sky=True, shift=(0, 0)):
    """back = plain backdrop colour (linear) instead of the sky; mode 'albedo' | 'normal' | 'rough' | 'ao' shows one channel. shift moves the picture (share of the height)."""
    W, H = w * ss, h * ss
    R = look_at(eye, look, up)
    eye = np.asarray(eye, float)
    f = H / 2 / math.tan(math.radians(fov) / 2)
    cat = {k: [] for k in ('pos', 'nrm', 'tan', 'uv', 'col')}
    mi = []
    for i, it in enumerate(items):
        p, n, t = it['pos'], it['nrm'], it['tan']
        M = it.get('M')
        if M is not None:
            M = np.asarray(M, float)
            p = p @ M[:3, :3].T + M[:3, 3]
            n = n @ np.linalg.inv(M[:3, :3])
            n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            t = np.concatenate([t[:, :3] @ M[:3, :3].T, t[:, 3:]], 1)
        for k, x in zip(cat, (p, n, t, it['uv'], it['col'])):
            cat[k].append(x)
        mi.append(np.full(len(p) // 3, i))
    c = {k: np.concatenate(v) for k, v in cat.items()}
    mi = np.concatenate(mi)
    T = c['pos'].reshape(-1, 3, 3)
    cs = (T - eye) @ R.T
    z = -cs[..., 2]
    ok = (z > 0.02).all(1)
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    face = ((eye - T[:, 0]) * fn).sum(1) > 0
    two = np.array([bool(it['mat'].get('two')) for it in items])[mi]
    ok &= face | two
    S = np.zeros((len(T), 3, 3))
    zz = np.maximum(z, 1e-3)
    S[..., 0] = W / 2 + cs[..., 0] / zz * f + shift[0] * H
    S[..., 1] = H / 2 - cs[..., 1] / zz * f + shift[1] * H
    S[..., 2] = 1 / zz
    sel = np.flatnonzero(ok)
    q, t, b, zb = raster(S[sel], W, H)
    t = sel[t]
    iz = S[t][:, :, 2]
    b = b * iz
    b /= b.sum(1, keepdims=True)
    bf = b.astype(np.float32)

    def at(a):
        a = a.reshape(len(T), 3, -1)[t]
        return (a * bf[..., None]).sum(1)
    P, N, TA, UV, C = at(c['pos']), at(c['nrm']), at(c['tan']), at(c['uv']), at(c['col'])
    V = eye - P
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    m = mi[t]
    fl = two[t] & ((N * V).sum(1) < 0)
    N[fl] *= -1
    alb, rough, metal, trans = np.zeros((len(q), 3), np.float32), np.zeros(len(q), np.float32), np.zeros(len(q), np.float32), np.zeros(len(q), np.float32)
    nx = np.zeros((len(q), 2), np.float32)
    # texture minification like mipmaps: sample a reduced picture where many texels fall on one pixel
    for i, it in enumerate(items):
        k = np.flatnonzero(m == i)
        if not len(k):
            continue
        mt = it['mat']
        ta, tn = mt.get('a'), mt.get('n')
        if ta is None:
            alb[k] = np.asarray(it.get('flat', (0.5, 0.5, 0.5)), np.float32) if 'vcol' not in it else (it['vcol'].reshape(-1, 3, 3)[t[k] - np.flatnonzero(mi == i)[0]] * bf[k][..., None]).sum(1)
            rough[k] = mt.get('r0', 0.5)
        else:
            foot = 1 / np.maximum(iz[k].mean(1) * f, 1e-6)                          # metres per pixel
            tr = np.flatnonzero(mi == i)
            uvt = c['uv'].reshape(-1, 3, 2)[tr]
            pt = T[tr]
            ka = np.sqrt(np.abs(np.cross(np.c_[uvt[:, 1] - uvt[:, 0], np.zeros(len(tr))], np.c_[uvt[:, 2] - uvt[:, 0], np.zeros(len(tr))])[:, 2])
                         / np.maximum(np.linalg.norm(np.cross(pt[:, 1] - pt[:, 0], pt[:, 2] - pt[:, 0]), axis=1), 1e-12))
            for tex, dst in ((ta, 'a'), (tn, 'n')):
                if tex is None:
                    continue
                lod = np.log2(np.maximum(foot * ka[t[k] - tr[0]] * tex.shape[1], 1e-3))
                mips = mt.setdefault('_m' + dst, [tex])
                while len(mips) < 5:
                    mips.append(img.resize(mips[-1], (mips[-1].shape[0] // 2, mips[-1].shape[1] // 2)))
                lv = np.clip(np.round(lod), 0, 4).astype(int)
                res = np.zeros((len(k), 3), np.float32)
                for j in range(5):
                    s = lv == j
                    if s.any():
                        g = mips[j]
                        res[s] = bil(g, UV[k[s], 0] * g.shape[1], (1 - UV[k[s], 1]) * g.shape[0], True, True)
                if dst == 'a':
                    alb[k] = res * np.asarray(mt.get('tint', (1, 1, 1)), np.float32)
                else:
                    nx[k] = res[:, :2] * 2 - 1
                    rs = mt.get('rough', (1, 0))
                    rough[k] = res[:, 2] * rs[0] + rs[1]
        metal[k] = mt.get('metal', 1.0) * C[k, 1]
        trans[k] = mt.get('trans', 0.0)
    ao = C[:, 0]
    if tint is not None:
        lb = img.lum(alb)
        k = (C[:, 2] * tint[1] * (1 - metal))[:, None]
        alb = alb * (1 - k) + np.asarray(tint[0], np.float32) * np.clip(lb * 3.5 + 0.45, 0.35, 1.25)[:, None] * k
    if mtint is not None:
        k = (C[:, 2] * mtint[1] * metal)[:, None]
        alb = alb * (1 - k) + np.asarray(mtint[0], np.float32) * np.clip(img.lum(alb) * 1.1 + 0.45, 0.35, 1.3)[:, None] * k
    B = np.cross(N, TA[:, :3]) * TA[:, 3:4]
    N2 = TA[:, :3] * nx[:, :1] + B * nx[:, 1:2] + N * np.sqrt(np.maximum(1 - (nx ** 2).sum(1), 0.06))[:, None]
    N2 /= np.maximum(np.linalg.norm(N2, axis=1, keepdims=True), 1e-9)
    out = np.zeros((H * W, 3), np.float32)
    if back is not None:
        out[:] = back
    elif sky:
        yy, xx = np.divmod(np.arange(H * W), W)
        d = np.stack([(xx + 0.5 - W / 2 - shift[0] * H) / f, -(yy + 0.5 - H / 2 - shift[1] * H) / f, -np.ones(H * W)], -1) @ R
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        out[:] = L.env(d, np.full(len(d), 0.12))
    if mode:
        v = {'albedo': img.to_srgb(alb), 'normal': N2 * 0.5 + 0.5, 'rough': np.repeat(rough[:, None], 3, 1), 'ao': np.repeat(ao[:, None], 3, 1),
             'metal': np.repeat(metal[:, None], 3, 1), 'mask': np.repeat(C[:, 2:3], 3, 1), 'uv': np.c_[UV % 1, np.zeros(len(UV))]}[mode]
        out[:] = 0.5
        out[q] = v
        return img.resize(out.reshape(H, W, 3), (h, w))
    amb = L.ambient(N2) * ao[:, None]
    nv = np.clip(np.abs((N2 * V).sum(1)), 0.02, 1)
    rough = np.clip(rough, 0.045, 1)
    f0 = 0.04 * (1 - metal)[:, None] + alb * metal[:, None]
    df = amb
    sp = 0
    base = alb * (1 - metal)[:, None]
    if L.sun is not None:
        sd, sc = L.sun
        sv = np.ones(len(q), np.float32)
        if shadow:
            c = np.clip(np.abs(N @ sd), 0.05, 1)                         # faces that the light only grazes need a wider margin
            side = np.where((trans > 0) & (N @ sd < 0), -0.0012, 0.0012)[:, None]                  # a thin sheet lit from behind does not shade itself
            sv = _shadow(T, sd, P + N * side, 0.0014 + 0.0006 * np.sqrt(1 - c * c) / c + 0.0020 * (trans > 0))
        nl = (N2 @ sd)
        su = sc[None] * sv[:, None]
        df = df + su * (np.maximum(nl, 0) * (1 - trans))[:, None]
        if (trans > 0).any():
            thr = 0.5 + 0.5 * np.sqrt(alb / (img.lum(alb)[:, None] + 0.02))
            df = df + su * (np.maximum(-nl, 0) * trans * (0.85 + 1.1 * np.maximum(-(V @ sd), 0) ** 4))[:, None] * thr
        sp = f0 * su * (np.maximum(nl, 0) * ggx(N2, V, sd[None], np.maximum(rough * rough, 0.0035)))[:, None]
    Rf = 2 * (N2 * V).sum(1, keepdims=True) * N2 - V
    env = L.env(Rf, rough) * (ao * 0.75 + 0.25)[:, None]
    col = base * df + sp + env * envF(f0, rough, nv) + np.sqrt(base) * df * ((1 - nv) ** 4 * 0.22 * (trans > 0))[:, None]
    out[q] = col
    if floor is not None:                                                  # soft contact shadow on a plain ground for studio pictures
        pass
    r = img.display(out.reshape(H, W, 3), exposure)
    return img.resize(r, (h, w)) if ss > 1 else r


def _shadow(T, sd, P, bias, size=1400):
    R = look_at(np.zeros(3), -np.asarray(sd), (0, 1, 0) if abs(sd[1]) < 0.95 else (0, 0, -1))
    a = T.reshape(-1, 3) @ R.T
    lo, hi = a.min(0), a.max(0)
    k = (size - 8) / max(hi[0] - lo[0], hi[1] - lo[1])
    S = np.stack([(a[:, 0] - lo[0]) * k + 4, (a[:, 1] - lo[1]) * k + 4, (a[:, 2] - lo[2]) + 1.0], -1).reshape(-1, 3, 3)
    zb = raster(S, size, size)[3].reshape(size, size)
    p = P @ R.T
    x, y, z = (p[:, 0] - lo[0]) * k + 4, (p[:, 1] - lo[1]) * k + 4, p[:, 2] - lo[2] + 1.0
    r = np.zeros(len(P), np.float32)
    n = 0
    for dx in (-1.2, 0, 1.2):
        for dy in (-1.2, 0, 1.2):
            i, j = np.clip((x + dx).astype(int), 0, size - 1), np.clip((y + dy).astype(int), 0, size - 1)
            r += z > zb[j, i] - bias
            n += 1
    return r / n
