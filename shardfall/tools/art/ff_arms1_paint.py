"""Painting in texture space: every material is a stack of layers (ground, brush marks, relief, wear, dirt, handling) driven by masks that come from the
model itself: distance to sharp edges, occlusion, height in space, and small shared tiles of scratches and smudges.

    p = Paint(atlas, everything, cache)
    p.lacquer(p.is_('red'), RED) ... p.gold(...) ... ; p.save('sub/arms/arm_sun', ...)
"""
import hashlib, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from ff import img, ph, mat
from ff_arms1 import CH, MT, unit, occlusion, resample
import ff_arms1 as F

sm = img.smooth


def c3(*a):
    return np.array(a, np.float32)


# ------------------------------------------------------------------ shared tiles (0..1 grey pictures that repeat)

_T = {}


def tile(name, size=1024):
    """'scratch' hairlines, 'scuff' short dull marks, 'smudge' wiped prints, 'fibre' paper fibres, 'speck' dots, 'grain' streaks along y"""
    if name in _T:
        return _T[name]
    rng = np.random.default_rng(sum(map(ord, name)))
    S = 2
    n = size * S

    def lines(count, l0, l1, w0, w1, bend, main=None, spread=9.0, v0=60, v1=255):
        im = Image.new('L', (n, n), 0)
        d = ImageDraw.Draw(im)
        for _ in range(count):
            a = rng.uniform(0, math.pi) if main is None else main + rng.normal(0, spread)
            l = rng.uniform(l0, l1) ** 1.0 * n
            x, y = rng.uniform(0, n, 2)
            k = rng.normal(0, bend)
            m = 9
            t = np.linspace(-0.5, 0.5, m)
            q = np.stack([x + np.cos(a + k * t) * l * t, y + np.sin(a + k * t) * l * t], 1)
            v, w = int(rng.uniform(v0, v1)), max(1, int(round(rng.uniform(w0, w1) * S)))
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    r = q + [ox, oy]
                    if r.max() < 0 or r[:, 0].min() > n or r[:, 1].min() > n or r[:, 0].max() < 0 or r[:, 1].max() < 0:
                        continue
                    d.line([tuple(z) for z in r], fill=v, width=w)
        return np.asarray(im, np.float32).reshape(size, S, size, S).mean((1, 3)) / 255
    if name == 'scratch':
        a = np.maximum(lines(260, 0.05, 0.42, 0.4, 0.9, 0.5), 0.8 * lines(420, 0.02, 0.14, 0.4, 1.0, 1.2))
        a *= np.clip(img.noise(size, 5, 3, 3) * 1.6 + 0.62, 0.12, 1)
    elif name == 'scuff':
        a = lines(900, 0.006, 0.05, 1.2, 4.0, 0.3, 0.4, 0.5, 40, 190)
        a = img.blur(a, 1.3) * np.clip(img.noise(size, 4, 9, 4) * 2.6 + 0.10, 0, 1)
    elif name == 'smudge':
        a = np.zeros((size, size), np.float32)
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
        for _ in range(26):
            x, y, t = rng.uniform(0, size), rng.uniform(0, size), rng.uniform(0, math.pi)
            rx, ry = rng.uniform(26, 48), rng.uniform(44, 110)
            dx, dy = (xx - x + size / 2) % size - size / 2, (yy - y + size / 2) % size - size / 2
            u, v = dx * math.cos(t) + dy * math.sin(t), -dx * math.sin(t) + dy * math.cos(t)
            r = np.sqrt((u / rx) ** 2 + (v / ry) ** 2)
            a = np.maximum(a, sm(1.05, 0.72, r) * rng.uniform(0.35, 1.0) * (0.72 + 0.28 * np.sin(u * 1.25 + 2.2 * np.sin(v * 0.05))))
        a *= np.clip(0.75 + 0.6 * img.noise(size, 24, 5, 3), 0, 1)
    elif name == 'fibre':
        a = np.maximum(lines(1500, 0.015, 0.09, 0.4, 1.1, 1.6), 0.55 * lines(2600, 0.008, 0.04, 0.4, 0.8, 2.0))
    elif name == 'speck':
        im = Image.new('L', (n, n), 0)
        d = ImageDraw.Draw(im)
        for _ in range(1500):
            x, y = rng.uniform(4, n - 4, 2)
            r = rng.uniform(0.6, 3.2) * rng.uniform(0.4, 1)
            d.ellipse([x - r, y - r * rng.uniform(0.6, 1), x + r, y + r], fill=int(rng.uniform(70, 255)))
        a = np.asarray(im, np.float32).reshape(size, S, size, S).mean((1, 3)) / 255
    elif name == 'grain':
        a = img.noise((size, size), (5, 96), 2, 4) * 0.55 + img.noise((size, size), (3, 300), 8, 2) * 0.45
        a = np.clip(a * 0.9 + 0.5, 0, 1)
    _T[name] = a.astype(np.float32)
    return _T[name]


def braid(h, w, strands=4, repeats=2, pitch=1.0):
    """Round plait seen unrolled: two families of strands that cross over and under. Returns (height 0..1, strand id 0..1, along fibre)"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = (x + 0.5) / w * strands, (y + 0.5) / h * strands * repeats * pitch
    v = v * round(strands * repeats * pitch) / (strands * repeats * pitch)
    out, best = np.zeros((h, w), np.float32), np.full((h, w), -1.0, np.float32)
    ids, along = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    for s in (1, -1):
        a = u + s * v                                            # across the strands of this family
        k = np.floor(a)
        f = (a - k) * 2 - 1
        b = u - s * v                                            # along them
        top = np.cos((b + (k % 2) + (0 if s > 0 else 0.0)) * math.pi + (0 if s > 0 else math.pi) + math.pi / 2 * 0)
        z = np.sqrt(np.maximum(1 - (f * 0.98) ** 2, 0)) * 0.62 + 0.30 * top
        m = z > best
        best = np.where(m, z, best)
        ids = np.where(m, ((k * 7 + (3 if s > 0 else 0)) % 5) / 4, ids)
        along = np.where(m, f * 5 + s * b * 6, along)
    lo, hi = best.min(), best.max()
    return (best - lo) / (hi - lo), ids, along


def chevron(h, w, cols=6, repeats=8, slant=0.55):
    """Round plait with the stitches of neighbouring columns leaning towards each other, as on silk cord"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = (x + 0.5) / w * cols, (y + 0.5) / h * repeats
    k = np.floor(u)
    f = u - k - 0.5
    s = np.where(k % 2 == 0, 1.0, -1.0)
    t = v + s * f * slant * 2 + 0.25 * (k % 4 // 2)
    i = np.floor(t)
    q = (t - i) * 2 - 1
    z = np.sqrt(np.maximum(1 - (q * 0.96) ** 2, 0)) * (1 - 0.75 * np.abs(2 * f) ** 3.2)
    return np.clip(z, 0, 1), ((i * 7 + k * 3) % 5) / 4, q * 2.2 + f * 1.5


def laid(h, w, strands=3, repeats=3):
    """Twisted cord seen unrolled"""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a = (x + 0.5) / w * strands + (y + 0.5) / h * strands * repeats / 2 * 2
    k = np.floor(a)
    f = (a - k) * 2 - 1
    z = np.sqrt(np.maximum(1 - (f * 0.97) ** 2, 0))
    b = (x + 0.5) / w * strands - (y + 0.5) / h * strands * repeats
    return z, ((k * 7) % 5) / 4, f * 2.0 + b * 5


# ------------------------------------------------------------------ the painter

class Paint:
    def __init__(self, at, world, cache=None, seed=0, ao_step=6, ao_rays=40, ao_dist=0.05):
        self.at = at
        H, W = at.H, at.W
        self.a = np.full((H, W, 3), 0.18, np.float32)
        self.r = np.full((H, W), 0.5, np.float32)
        self.h = np.zeros((H, W), np.float32)
        self.seed = seed
        rng = np.random.default_rng(seed + 5)
        n = max(CH) + 2
        self.jit = rng.random((n, 2)).astype(np.float32)
        self.cr = rng.random(n).astype(np.float32)
        self.ao = self._occ(world, cache, ao_step, ao_rays, ao_dist)

    # -- masks
    def is_(self, *names):
        m = np.zeros((self.at.H, self.at.W), bool)
        for n in names:
            if n in MT:
                m |= self.at.mt == MT.index(n)
        return m

    def _occ(self, world, cache, step, rays, dist):
        at = self.at
        real = world.pick(world.ghost == 0)
        key = hashlib.md5(np.round(real.p * 1e5).astype(np.int64).tobytes() + repr((step, rays, dist, at.k)).encode() + np.round(at.q).astype(np.int64).tobytes()).hexdigest()
        if cache and os.path.exists(cache):
            z = np.load(cache)
            if str(z['key']) == key:
                return z['ao'].astype(np.float32) / 255
        g = at.src.ghost.astype(bool)
        ok = at.ok & ~g[np.maximum(at.tri, 0)]
        s = step
        so = ok[s // 2::s, s // 2::s]
        yy, xx = np.nonzero(so)
        yy, xx = yy * s + s // 2, xx * s + s // 2
        o = occlusion(at.P[yy, xx].astype(float), at.N[yy, xx].astype(float), real, dist, rays)
        a, w = np.zeros((at.H, at.W), np.float32), np.zeros((at.H, at.W), np.float32)
        a[yy, xx], w[yy, xx] = o, 1
        sg = s * 0.62
        na, nw = ndi.gaussian_filter(a, sg, truncate=2.6), ndi.gaussian_filter(w, sg, truncate=2.6)
        # texels without a near sample take the nearest one
        r = np.where(nw > 1e-4, na / np.maximum(nw, 1e-6), -1)
        miss = r < 0
        if miss.any():
            _, (iy, ix) = ndi.distance_transform_edt(miss, return_indices=True)
            r = r[iy, ix]
        r = np.where(at.ok & g[np.maximum(at.tri, 0)], 1.0, r).astype(np.float32)
        if cache:
            np.savez_compressed(cache, key=key, ao=np.clip(r * 255 + 0.5, 0, 255).astype(np.uint8))
        return r

    # -- fields
    def n3(self, cell, seed=0, octaves=3, gain=0.5, stretch=(1, 1, 1), m=None):
        """Noise in space (continuous across chart borders), about -1..1. cell in metres. m limits the work to a mask."""
        at = self.at
        st = 2 if cell * at.k > 24 and m is None else 1
        P = at.P[::st, ::st].reshape(-1, 3)
        ok = (at.ok if m is None else m & at.ok)[::st, ::st].ravel()
        q = P[ok] * (np.asarray(stretch, np.float32) / cell)
        acc = np.zeros(len(q), np.float32)
        amp, tot = 1.0, 0.0
        for o in range(octaves):
            rng = np.random.default_rng(seed * 131 + o + 17)
            L = rng.random((32, 32, 32)).astype(np.float32) * 2 - 1
            w = q * (2 ** o) + rng.random(3).astype(np.float32) * 32
            i = np.floor(w)
            f = w - i
            f = f * f * (3 - 2 * f)
            i = i.astype(np.int32) & 31
            j = (i + 1) & 31
            v = 0
            for dx in (0, 1):
                fx = f[:, 0] if dx else 1 - f[:, 0]
                for dy in (0, 1):
                    fy = fx * (f[:, 1] if dy else 1 - f[:, 1])
                    for dz in (0, 1):
                        v = v + L[(j if dx else i)[:, 0], (j if dy else i)[:, 1], (j if dz else i)[:, 2]] * fy * (f[:, 2] if dz else 1 - f[:, 2])
            acc += v * amp
            tot += amp * 0.62
            amp *= gain
        out = np.zeros(len(P), np.float32)
        out[ok] = acc / tot
        out = out.reshape(at.P[::st, ::st].shape[:2])
        return np.repeat(np.repeat(out, st, 0), st, 1)[:at.H, :at.W] if st > 1 else out

    def pic(self, a, size, rot=False, jitter=True, off=(0, 0), mask=None):
        """Sample a repeating picture that covers size metres with the chart coordinates (y up in the picture = chart v)"""
        at = self.at
        u, v = at.UV[..., 0], at.UV[..., 1]
        if rot:
            u, v = v, -u
        sx, sy = (size, size) if np.isscalar(size) else size
        c = np.maximum(at.ch, 0)
        j = self.jit[c] if jitter else np.zeros(at.ch.shape + (2,), np.float32)
        h, w = a.shape[:2]
        m = at.ok if mask is None else mask & at.ok
        x = ((u[m] / sx + j[m][:, 0] + off[0]) * w) - 0.5
        y = ((-v[m] / sy + j[m][:, 1] + off[1]) * h) - 0.5
        x0, y0 = np.floor(x), np.floor(y)
        fx, fy = x - x0, y - y0
        x0, y0 = x0.astype(np.int64) % w, y0.astype(np.int64) % h
        x1, y1 = (x0 + 1) % w, (y0 + 1) % h
        if a.ndim == 3:
            fx, fy = fx[:, None], fy[:, None]
        r = (a[y0, x0] * (1 - fx) + a[y0, x1] * fx) * (1 - fy) + (a[y1, x0] * (1 - fx) + a[y1, x1] * fx) * fy
        out = np.zeros(at.ch.shape + a.shape[2:], np.float32)
        out[m] = r
        return out

    def scan(self, id, size, mean, m, con=1.0, sat=None, rot=False, res=1024):
        """Colour, roughness and height detail of a downloaded scan, recoloured"""
        a, n, r, h = img.scan(ph.tex(id, '1k'), res, 1.0, 0.5)
        a = img.recolor(a, mean, sat, con)
        return self.pic(a, size, rot, mask=m), self.pic(r, size, rot, mask=m), self.pic(h, size, rot, mask=m)

    # -- layers
    def lay(self, m, col=None, rough=None, height=None, k=1.0):
        """Blend colour and roughness into mask m (0..1), add height (metres)"""
        m = m.astype(np.float32) * k
        if col is not None:
            col = np.asarray(col, np.float32)
            self.a += (col - self.a) * m[..., None]
        if rough is not None:
            self.r += (rough - self.r) * m
        if height is not None:
            self.h += height * m

    def var(self, m, k):
        """multiply the colour inside m by the picture k"""
        self.a *= (1 + (k - 1) * m)[..., None]

    def hand(self, m, wear=1.0, dust=1.0, scr=1.0, smu=1.0, dustcol=(0.30, 0.27, 0.22)):
        """Handling: scratches, scuffs, prints, a little dust in the corners and on top"""
        b = m & self.at.ok
        s = self.pic(tile('scratch'), 0.17, mask=b)
        s2 = self.pic(tile('scratch'), 0.31, True, off=(0.37, 0.61), mask=b)
        f = self.pic(tile('scuff'), 0.21, off=(0.11, 0.2), mask=b)
        g = self.pic(tile('smudge'), 0.27, mask=b)
        m = m.astype(np.float32)
        self.r += m * (0.26 * scr * np.maximum(s, 0.8 * s2) + 0.22 * wear * f + 0.10 * smu * g)
        self.h -= m * scr * (0.000016 * s + 0.000012 * s2)
        self.a += (np.minimum(self.a * 1.35 + 0.012, 1) - self.a) * (m * np.clip(scr * 0.5 * np.maximum(s, s2) + wear * 0.35 * f, 0, 1))[..., None]
        up = np.clip(self.at.N[..., 1], 0, 1)
        d = np.clip((1 - self.ao) * 1.4 - 0.42 + 0.30 * self.n3(0.012, 71, m=b), 0, 1) * 0.55 + up * np.clip(self.n3(0.03, 72, m=b) * 0.8 - 0.12, 0, 1) * 0.16
        sp = self.pic(tile('speck'), 0.12, mask=b)
        d = np.clip(d + 0.20 * sp * np.clip(up + 0.2, 0, 1), 0, 1) * dust
        self.a += (c3(*dustcol) - self.a) * (m * d * 0.24)[..., None]
        self.r += (0.78 - self.r) * m * d * 0.55

    def lacquer(self, m, col, dark, rough=0.20, wave=1.0, seed=0, wear=1.0, worn=None, ground=(0.030, 0.014, 0.010), streak=1.0, rv=1.0):
        """Hand-laid lacquer: cloudy depth, brush marks, rubbed and chipped edges; rv = how much the gloss changes from place to place"""
        at = self.at
        mf = m.astype(np.float32)
        n1, n2, n4 = self.n3(0.045, seed + 1, 4, m=m), self.n3(0.011, seed + 2, 4, m=m), self.n3(0.0035, seed + 3, 3, m=m)
        st = self.pic(tile('grain'), (0.05, 0.16), off=(0.2, 0.7), mask=m) - 0.5
        k = np.clip(0.42 + 0.42 * n1 + 0.26 * n2 + 0.55 * streak * st, 0, 1)
        c = c3(*dark) + (c3(*col) - c3(*dark)) * k[..., None]
        c *= (1 + 0.12 * n4 + 0.10 * (self.cr[np.maximum(at.ch, 0)] - 0.5))[..., None]
        self.lay(mf, c, np.clip(rough + rv * (0.05 * n1 + 0.035 * n2 + 0.05 * st), 0.06, 1), 0.000040 * wave * n1 + 0.0000085 * n2 * wave)
        self.edgewear(m, wear, worn if worn is not None else np.minimum(c3(*col) * 1.55 + 0.02, 0.9), ground, seed)

    def edgewear(self, m, wear, worn, ground, seed=0, w=0.0011):
        """Rubbed light along the edges, with chips down to the ground coat"""
        at = self.at
        n = self.n3(0.006, seed + 11, 3, m=m)
        nb = self.n3(0.022, seed + 12, 2, m=m)
        e = at.edge / w
        rub = np.clip(1.25 - e / np.maximum(0.85 + 0.9 * n + 0.7 * nb, 0.05), 0, 1) * (at.cvx > 0) * m * wear
        self.a += (c3(*worn) - self.a) * (rub * 0.75)[..., None]
        self.r += (0.42 - self.r) * rub * 0.6
        ch = (sm(0.30, 0.42, n * 0.6 + nb * 0.35 - e * 0.10) * (e < 3.2)) * (at.cvx > 0) * m * wear
        self.a += (c3(*ground) - self.a) * (ch * 0.9)[..., None]
        self.r += (0.62 - self.r) * ch
        self.h -= 0.00010 * ch

    def metal(self, m, col, dark, rough=0.30, seed=0, polish=1.0, grime=1.0, dents=1.0, brushed=None, bright=None):
        """Aged cast or chased metal: patina in the hollows and in clouds, polish on edges and high places"""
        at = self.at
        mf = m.astype(np.float32)
        n1, n2, n4 = self.n3(0.028, seed + 31, 4, m=m), self.n3(0.0065, seed + 32, 4, m=m), self.n3(0.0021, seed + 33, 3, m=m)
        occ = 1 - self.ao
        cav = np.clip(1 - at.edge / 0.0016, 0, 1) * (at.cvx < 0)
        p = np.clip(occ * 1.15 * grime + 0.75 * cav + 0.30 * n1 + 0.28 * n2 + 0.12 * n4 - 0.02, 0, 1)
        c = c3(*col) + (c3(*dark) - c3(*col)) * p[..., None]
        c *= (1 + 0.09 * n4 + 0.10 * (self.cr[np.maximum(at.ch, 0)] - 0.5))[..., None]
        r = rough + 0.20 * p + 0.05 * n2 + 0.05 * n4
        h = dents * (0.000030 * n2 + 0.0000075 * n4 + 0.00004 * n1)
        if brushed is not None:
            r = r + 0.05 * brushed
            h = h + 0.0000045 * brushed
        self.lay(mf, c, r, h)
        e = np.clip(1.3 - at.edge / (0.0008 * np.maximum(1 + 0.7 * n2, 0.05)), 0, 1) * (at.cvx > 0) * mf * polish
        br = c3(*(bright if bright is not None else np.minimum(np.asarray(col) * 1.18 + 0.05, 0.98)))
        self.a += (br - self.a) * (e * 0.8)[..., None]
        self.r += (rough * 0.75 - self.r) * e * 0.8

    def emboss(self, mask, depth, soft=0.00022):
        """Raise (or sink, depth < 0) the drawing in mask; soft = width of its flank in metres"""
        s = soft * self.at.k
        b = ndi.gaussian_filter(mask, s) if s > 0.35 else mask
        self.h += b * depth
        return b

    def tube(self, name, kind='braid', col=(0.3, 0.02, 0.02), dark=(0.07, 0.006, 0.006), depth=0.0011, strands=4, repeats=2, rough=0.62, gloss=0.0, slant=None):
        """Fill a wrap tile with plaited or twisted cord"""
        at = self.at
        c, w, h = F.SW[name]
        ys, xs = np.nonzero(at.ch == c)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rot = bool(at.place[c][2])
        H, W = y1 - y0, x1 - x0
        a, b = (W, H) if rot else (H, W)
        z, i, al = {'braid': braid, 'laid': laid, 'chevron': chevron}[kind](a, b, strands, repeats, *([slant] if slant else []))
        yy, xx = np.mgrid[0:a, 0:b].astype(np.float32)
        rng = np.random.default_rng(3)
        fib = 0.5 + 0.5 * np.sin(al * 2 * math.pi * 1.0)
        nz = img.noise((max(a, 8), max(b, 8)), (max(4, a // 10), max(4, b // 10)), 4, 3)[:a, :b]
        k = np.clip(0.18 + 0.95 * z ** 1.2, 0, 1) * (0.78 + 0.34 * fib * z) * (0.88 + 0.24 * i) * (1 + 0.22 * nz)
        col_ = c3(*dark) + (c3(*col) - c3(*dark)) * np.clip(k, 0, 1.25)[..., None]
        zz = z * depth + 0.00007 * fib * z + 0.00003 * nz
        rr = np.clip(rough - gloss * z + 0.10 * nz, 0.2, 0.95)
        if rot:                                                     # the chart lies on its side in the picture: x = v, y = down u reversed twice
            col_, zz, rr = (np.rot90(q, 1) for q in (col_, zz, rr))
        # height is measured in chart metres: the picture repeats, so take its slopes with wrap-around and keep them apart
        self.a[y0:y1, x0:x1], self.r[y0:y1, x0:x1] = col_, rr
        self.h[y0:y1, x0:x1] = zz
        self.wraps = getattr(self, 'wraps', []) + [(y0, y1, x0, x1)]

    def rings(self, m, cell=0.00045, seed=0):
        """Fine turning marks: circles on discs whose chart is centred on the axis, lines around on turned walls"""
        at = self.at
        out = np.zeros(at.ch.shape, np.float32)
        t = img.noise((8, 4096), (1, 1024), seed + 3, 3)[4]
        for c in np.unique(at.ch[m]):
            k = m & (at.ch == c)
            u, v = at.UV[..., 0][k], at.UV[..., 1][k]
            ex, ey = u.max() - u.min(), v.max() - v.min()
            disc = abs(u.max() + u.min()) < 0.12 * ex and abs(v.max() + v.min()) < 0.12 * ey
            r = np.hypot(u, v) if disc else v
            x = r / cell / 4 + self.cr[c] * 900
            i = np.floor(x).astype(int)
            out[k] = t[i % 4096] * (1 - (x - i)) + t[(i + 1) % 4096] * (x - i)
        return np.clip(out * 1.6, -1, 1)

    def seam(self, metal, other, col=(0.080, 0.032, 0.018), rough=0.60, w=1.0):
        """Line of old dirt on the metal side where a metal rim meets lacquer, w final texels wide: bright metal colour does not leak over the edge"""
        from scipy.ndimage import binary_dilation
        n = max(1, int(round(w * self.at.ss)))
        self.lay((metal & binary_dilation(other, np.ones((3, 3), bool), iterations=n)).astype(np.float32), col, rough, k=0.92)

    def paper(self, m, col, seed=0, fibre=1.0, wave=1.0, rough=0.82):
        """Handmade paper: clouds in the pulp, long fibres, slight waviness"""
        mf = m.astype(np.float32)
        n1, n2, n4 = self.n3(0.016, seed + 51, 3, m=m), self.n3(0.004, seed + 52, 3, m=m), self.n3(0.0011, seed + 53, 2, m=m)
        f = self.pic(tile('fibre'), 0.075, mask=m)
        g = self.pic(tile('fibre'), 0.11, True, off=(0.3, 0.45), mask=m)
        k = 1 + 0.055 * n1 + 0.05 * n2 + 0.04 * n4 + fibre * (0.10 * f - 0.13 * g)
        self.lay(mf, c3(*col) * np.clip(k, 0.4, 1.3)[..., None], rough + 0.05 * n2, wave * (0.00005 * n1 + 0.000012 * n2) + fibre * 0.000010 * (f + g))

    def lines3(self, m, segs, width, soft=0.6):
        """Mask of texels close to line segments in space (creases). segs = [(a, b), ...]"""
        P = self.at.P[m]
        d = np.full(len(P), 9.0, np.float32)
        for a, b in segs:
            a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
            e = b - a
            t = np.clip(((P - a) @ e) / (e @ e), 0, 1)
            d = np.minimum(d, np.linalg.norm(P - a - t[:, None] * e, axis=1))
        out = np.zeros(m.shape, np.float32)
        out[m] = np.clip(1 + soft - d / width, 0, 1)
        return out

    # -- result
    def finish(self, ao=0.55):
        """(albedo, tangent normal, roughness) at the final size"""
        at = self.at
        H, W = at.H, at.W
        S = at.ss
        h = at.fill(self.h)
        dx = np.zeros_like(h)
        dy = np.zeros_like(h)
        # slopes only between texels of one chart
        same = at.ch[:, 1:] == at.ch[:, :-1]
        gx = np.where(same, h[:, 1:] - h[:, :-1], 0)
        dx[:, 1:-1] = (gx[:, 1:] + gx[:, :-1]) * 0.5
        same = at.ch[1:] == at.ch[:-1]
        gy = np.where(same, h[1:] - h[:-1], 0)
        dy[1:-1] = (gy[1:] + gy[:-1]) * 0.5
        for y0, y1, x0, x1 in getattr(self, 'wraps', []):
            t = self.h[y0:y1, x0:x1]
            dx[y0:y1, x0:x1] = (np.roll(t, -1, 1) - np.roll(t, 1, 1)) * 0.5
            dy[y0:y1, x0:x1] = (np.roll(t, -1, 0) - np.roll(t, 1, 0)) * 0.5
        dx, dy = dx * at.tpm, dy * at.tpm                            # rise per metre; y counts down in the picture
        # rounded edges: normal of the edge treatment in the tangent frame of the light mesh
        T = self._tan()
        N = at.N
        B = np.cross(N, T[..., :3]) * T[..., 3:4]
        e = at.Ne
        nx, ny, nz = (e * T[..., :3]).sum(-1), (e * B).sum(-1), np.maximum((e * N).sum(-1), 0.25)
        n = np.stack([nx / nz - dx, ny / nz + dy, np.ones_like(nx)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        n = np.where(at.ok[..., None], n, [0, 0, 1]).astype(np.float32)
        a = self.a * (1 - ao + ao * self.ao)[..., None]
        a, n, r = at.fill(np.clip(a, 0, 1)), at.fill(n), at.fill(np.clip(self.r, 0.05, 1))
        if S > 1:
            h2, w2 = H // S, W // S
            box = lambda q: q.reshape(h2, S, w2, S, *q.shape[2:]).mean((1, 3))
            a, n, r = box(a), box(n), box(r * r)
            l = np.linalg.norm(n, axis=-1)
            r = np.sqrt(np.clip(r + (1 - l) * 0.9, 0, 1))
            n = n / np.maximum(l, 1e-6)[..., None]
        return a.astype(np.float32), n.astype(np.float32), r.astype(np.float32)

    def _tan(self):
        at = self.at
        s = at.src
        t = F.tangents(s, at.uv(s), at.nrm_c)
        T = at.lerp(t[..., :3])
        T = T - at.N * (T * at.N).sum(-1, keepdims=True)
        T /= np.maximum(np.linalg.norm(T, axis=-1, keepdims=True), 1e-9)
        return np.concatenate([T, np.where(at.ok, t[np.maximum(at.tri, 0), 0, 3], 1)[..., None]], -1).astype(np.float32)


# ------------------------------------------------------------------ helpers shared by the weapons

def blur(a, s):
    return ndi.gaussian_filter(a, s)


def img_noise():
    """streaks along y for threads"""
    return img.noise((512, 512), (4, 128), 6, 3)


def sw_mask(p, name):
    return p.at.ch == F.SW[name][0]


def gold_paint(p, cv_gold, cv_dark, maki, k=1.0, col=(0.66, 0.425, 0.140), grain=0.0):
    """Sprinkled gold on lacquer: slightly raised, worn thin in places, with dark lines. grain = how much of the ground shows between the grains"""
    n, n2 = p.n3(0.0075, 81, 3), p.n3(0.0009, 82, 2)
    g = np.clip(cv_gold, 0, 1)
    if grain:
        g = g * (1 - grain * sm(0.05, 0.75, -n2 + 0.45 * n) * (1 - 0.5 * maki))
    worn = np.clip(sm(0.50, 0.80, n + 0.22 * n2), 0, 1) * 0.75
    m = np.maximum(g * (1 - worn * 0.75), maki.astype(np.float32) * 0.96)
    n3 = p.n3(0.022, 83, 3)
    warm = np.array([0.62, 0.46, 0.30], np.float32)                  # thin places show the red ground coat
    c = np.array(col, np.float32) * (1 + 0.16 * n + 0.22 * n2)[..., None]
    c = c * (1 + (warm - 1) * sm(0.15, 0.75, 0.30 + 0.55 * n3 + 0.30 * n)[..., None])
    c = c * np.where(maki, 1.30, 1.0)[..., None]
    p.lay(m, c, 0.40 + 0.10 * n2 - 0.06 * n)
    b = p.emboss(np.maximum(g, maki.astype(np.float32)), 0.00013 * k)
    p.lay(cv_dark * np.maximum(g, maki), (0.085, 0.022, 0.012), 0.55, -0.00005)
    p.var(np.clip(b - g, 0, 1), 0.62)                                # dirt that stays along the raised edge


def fringe(p, m, col, seed=0, size=(0.030, 0.30), strand=0.0017):
    """Silk threads of a tassel: loose strands that wander a little, light on their backs, dark between them"""
    n = p.pic(img_noise(), size, mask=m)
    n2 = p.pic(img_noise(), (size[0] * 2.7, size[1]), off=(0.3, 0.1), mask=m)
    u, v = p.at.UV[..., 0], p.at.UV[..., 1]
    x = u / strand + 0.55 * np.sin(v * 41 + 2.2 * np.sin(u * 700)) + 0.35 * np.sin(v * 97 + u * 900)
    k = np.floor(x)
    f = (x - k) * 2 - 1
    tone = np.modf(np.abs(np.sin(k * 127.1 + 3.7)) * 437.5)[0]
    rnd = np.sqrt(np.clip(1 - f * f, 0, 1))
    grp = 0.5 + 0.5 * np.sin(u / (strand * 5.3) * 2 * np.pi + 1.6 * np.sin(v * 33) + 2.4 * n)                         # threads hang in bundles with dark gaps between them
    s = 1.24 * (0.10 + 1.05 * rnd ** 1.6) * (0.50 + 0.85 * tone) * (0.52 + 0.86 * grp)
    p.lay(m, c3(*col) * np.clip(s * (0.95 + 0.40 * n + 0.30 * n2), 0.05, 2.4)[..., None], 0.54 - 0.10 * rnd, 0.00045 * rnd + 0.00025 * grp + 0.00010 * n)
