"""Whitebell Pass: everything beyond the yard, painted into the sky panorama.

Real terrain (eroded heightfields, metres) is projected column by column onto the panorama, lit by the same sun, then haze, a sea of
clouds marched through its density, forests, distant temples and a photographed sky are laid over each other by distance.
Azimuth runs clockwise from north (-z), 0..360 degrees; column i of the picture looks at (i + .5) / W * 360.

    build(sun, exposure, W)   -> writes pano.npz (linear radiance) into the cache folder and returns it
"""
import math, os
import numpy as np
from ff import img, pano, ph
from ff_whitebell import fbm, ridged, smooth, unit, vnoise

RAD = math.pi / 180
EYE = 1.62
_job = None


def _call(i):
    return _job(i)


def each(f, items):
    """[f(i) for i in items], shared among FF_THREADS processes"""
    global _job
    n = min(int(os.environ.get('FF_THREADS', 1)), len(items))
    if n < 2:
        return [f(i) for i in items]
    import multiprocessing
    _job = f                                                                             # the children inherit it
    with multiprocessing.get_context('fork').Pool(n) as p:
        return p.map(_call, items, 1)


# ------------------------------------------------------------------ terrain

def swiss(X, Z, f, seed, oc=9, warp=.18, gain=.5):
    """ridged fractal whose finer octaves are pushed down the slopes of the coarser ones: gullies run off the ridges"""
    s, a, tot = np.zeros(X.shape), 1.0, 0.0
    dx, dz = np.zeros(X.shape), np.zeros(X.shape)
    e = .02
    for o in range(oc):
        x, z = (X * f + warp * dx) , (Z * f + warp * dz)
        P = lambda u, v: np.stack([u, np.full_like(u, o * 7.3), v], -1)
        n = vnoise(P(x, z), 1.0, seed + o)
        gx, gz = (vnoise(P(x + e, z), 1.0, seed + o) - n) / e, (vnoise(P(x, z + e), 1.0, seed + o) - n) / e
        r = 1 - np.abs(n)
        k = np.clip(s * 1.1, .25, 1) if o else 1.0
        s = s + a * (r * r) * k
        sg = np.sign(n)
        dx, dz = dx * 2.0 + a * k * -gx * sg, dz * 2.0 + a * k * -gz * sg
        tot += a
        a *= gain
        f *= 2.0
    return s / tot


def horn(X, Z, x, z, h, r, seed, arms=3, sharp=1.22):
    """peak with a few buttresses"""
    dx, dz = X - x, Z - z
    d = np.hypot(dx, dz)
    q = np.stack([X / r, 0 * X + seed, Z / r], -1)
    ph_ = np.arctan2(dx, dz) + .55 * fbm(q, 1.6, 3, seed)
    a = .5 + .5 * np.cos(arms * ph_ + seed * 1.3) * (.7 + .3 * np.cos(ph_ + seed))
    k = d / (r * (.70 + .62 * a)) * (1 + .22 * fbm(q, 2.2, 4, seed + 3))
    return h * np.maximum(1 - k, 0) ** sharp


def streaks(h, seed, sigma, steps, pre=2.0):
    """noise drawn out along the line of fall, mean 0 and deviation 1: rock ribs and couloirs that run straight down the faces"""
    from scipy.ndimage import gaussian_filter, map_coordinates
    n = h.shape[0]
    gz, gx = np.gradient(gaussian_filter(h, pre))
    l = np.maximum(np.hypot(gx, gz), 1e-6)
    gx, gz = (gx / l).astype(np.float32), (gz / l).astype(np.float32)
    w = gaussian_filter(np.random.default_rng(seed).normal(size=h.shape).astype(np.float32), sigma, mode='wrap')
    out = w.copy()
    y0, x0 = np.mgrid[0:n, 0:n].astype(np.float32)
    for sg in (-1, 1):
        y, x = y0.copy(), x0.copy()
        for k in range(steps):
            dx, dy = map_coordinates(gx, [y, x], order=1, mode='nearest'), map_coordinates(gz, [y, x], order=1, mode='nearest')
            y += sg * dy * 1.4
            x += sg * dx * 1.4
            out += map_coordinates(w, [y, x], order=1, mode='wrap') * (.5 + .5 * math.cos(math.pi * (k + 1) / (steps + 1)))
    return (out - out.mean()) / out.std()


class Ground:
    """square heightfield: n x n samples over size metres around centre (x, z)"""

    def __init__(s, n, size, centre, fn, seed, steps=36, rough=.24, f=None, cache=None, rain=1.0, ribs=26):
        s.n, s.size, s.c = n, size, centre
        x = np.linspace(-.5, .5, 65) * size
        import hashlib
        tag = hashlib.md5(np.asarray(fn(*np.meshgrid(x + centre[0], x + centre[1])), np.float32).tobytes() + repr((size, steps, rough, f, rain, ribs, 4)).encode()).hexdigest()[:10]
        key = os.path.join(cache, 'ground_%d_%d_%s.npy' % (seed, n, tag)) if cache else None
        if key and os.path.exists(key):
            s.h = np.load(key)
        else:
            x = (np.arange(n) / (n - 1) - .5) * size
            X, Z = np.meshgrid(x + centre[0], x + centre[1])
            b = fn(X, Z)
            w = swiss(X, Z, f or 6.0 / size, seed)
            w = (w - w.mean()) / w.std()
            w2 = swiss(X + 900, Z - 700, (f or 6.0 / size) * 3.4, seed + 50, 7, .22)
            w2 = (w2 - w2.mean()) / w2.std()
            h = b * (1 + rough * np.clip(w, -2.2, 2.2) + rough * .20 * np.clip(w2, -2.2, 2.2)) + ribs * w
            lo, hi = h.min(), h.max()
            g = np.pad((h - lo) / (hi - lo), 0).astype(np.float32)
            slope = size / n / (hi - lo)                                                  # 1 = 45 degrees in units of the eroder
            g = pano.erode(g, steps, rain * (n / 512) ** .3, talus=slope * 1.12)
            s.h = (g * (hi - lo) + lo).astype(np.float32)
            if key:
                np.save(key, s.h)
        from scipy.ndimage import gaussian_filter, map_coordinates
        s.mc = map_coordinates
        c = size / (n - 1)
        # rock ribs with snow gullies between them, wide ones and narrow ones
        gz, gx = np.gradient(gaussian_filter(s.h, 18 / c), c)
        st = np.hypot(gx, gz)
        k = smooth(.30, 1.0, st)
        crest = lambda q, m: m - 1.45 * np.abs(q)                                         # sharp crests, round hollows
        r1 = crest(streaks(s.h, seed + 60, 25 / c, int(230 / c), 22 / c), 1.15)
        r2 = crest(streaks(s.h, seed + 61, 11 / c, int(130 / c), 14 / c), 1.15)
        r3 = crest(streaks(s.h, seed + 62, max(.65, 4.5 / c), int(70 / c), 8 / c), 1.15)
        s.h = (s.h + k * (13.0 * r1 + 7.0 * r2 + 3.0 * r3) * min(1.0, size / 8000)).astype(np.float32)
        s.steep = st.astype(np.float32)
        s.rib = gaussian_filter(.52 * r1 + .50 * r2 + .48 * r3, .4).astype(np.float32)
        s.gz, s.gx = np.gradient(s.h, c)
        s.low = gaussian_filter(s.h, 14) - s.h                                          # positive in hollows
        s.low2 = gaussian_filter(s.h, 4) - s.h

    def ix(s, x, z):
        return [(z - s.c[1]) / s.size * (s.n - 1) + (s.n - 1) / 2, (x - s.c[0]) / s.size * (s.n - 1) + (s.n - 1) / 2]

    def at(s, a, x, z, order=1, cval=-3000.0):
        return s.mc(a, s.ix(x, z), order=order, mode='constant', cval=cval)

    def shadow(s, sun, steps=170):
        """share of sunlight at every sample (soft edge)"""
        d = unit(np.asarray(sun, float))
        hd = np.hypot(d[0], d[2])
        t = d[1] / hd                                                                   # rise per metre walked
        c = s.size / (s.n - 1)
        out = np.ones_like(s.h)
        yy, xx = np.mgrid[0:s.n, 0:s.n].astype(np.float32)
        L = 1.5
        k = 0
        dist = 0.0
        while dist < 2600 and k < steps:
            dist += L * c
            L = min(L * 1.03, 6)
            q = s.mc(s.h, [yy + d[2] / hd * dist / c, xx + d[0] / hd * dist / c], order=1, mode='constant', cval=-3000)
            over = q - (s.h + t * dist)
            out = np.minimum(out, np.clip(.5 - over / (.018 * dist + 6), 0, 1))
            k += 1
        return out


# ------------------------------------------------------------------ clouds

def volume(cache):
    """tileable 128^3 cauliflower noise 0..1 in three sizes"""
    f = os.path.join(cache, 'puff128.npy')
    if os.path.exists(f):
        return np.load(f)
    from scipy.spatial import cKDTree
    n = 128
    g = (np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing='ij'), -1).reshape(-1, 3) + .5) / n
    out = 0
    for c, a, sd in ((4, .54, 1), (9, .29, 2), (19, .17, 3)):
        r = np.random.default_rng(sd)
        i = np.stack(np.meshgrid(*[np.arange(c)] * 3, indexing='ij'), -1).reshape(-1, 3)
        p = ((i + r.random(i.shape)) / c) % 1.0
        d, _ = cKDTree(p, boxsize=1.0).query(g, workers=2)
        d = d * c
        out = out + a * (1 - np.clip(d / 1.05, 0, 1)) ** 1.0
    out = out.reshape(n, n, n).astype(np.float32)
    out = (out - out.min()) / (out.max() - out.min())
    np.save(f, out)
    return out


class Clouds:
    SWELL, FALL, DENSE, SUN, FILL, DEEP = 400, 14., .036, .43, .70, .85
    R, N = 14500.0, 2048

    def __init__(s, cache, sun):
        from scipy.ndimage import gaussian_filter, map_coordinates
        s.v, s.mc, s.sun = volume(cache), map_coordinates, unit(np.asarray(sun, float))
        s.k = (s.N - 1) / (2 * s.R)
        c = np.arange(s.N) / s.k - s.R

        def field(i):
            z = c[i * 128:(i + 1) * 128]
            x, z = np.meshgrid(c, z)
            p, r, az = np.stack([x, 0 * x, z], -1), np.hypot(x, z), np.arctan2(x, -z)
            top = -92 + 46 * fbm(p, 1 / 1500., 3, 5) + 24 * fbm(p, 1 / 420., 3, 6) + 42 * smooth(2200, 6000, r) - 30 * smooth(500, 120, r)   # height of the cloud sea (m)
            # banks clinging to the mountain flanks in the north and south
            m = smooth(-.16, .30, fbm(p, 1 / 1050., 3, 15) + .06) * smooth(1150, 1700, r) * smooth(5200, 3500, r)
            m = m * np.clip(1.3 - np.abs(np.where(z < 0, az, np.abs(az) - np.pi)) / .95, 0, 1)
            return np.stack([top, m, s.noise(x, np.full_like(x, -180.0), z, 1150.0)]).astype(np.float32)
        s.top, s.bank, s.flat = np.concatenate(each(field, list(range(s.N // 128))), 1)
        s.flat = gaussian_filter(s.flat, 4.0)                                             # domes, not cones

    def noise(s, x, y, z, L):
        k = 128.0 / L
        return s.mc(s.v, [(x * k) % 128, (y * k) % 128, (z * k) % 128], order=1, mode='grid-wrap')

    def density(s, x, y, z, fine=1, hull=False):
        """extinction per metre; fine 0 = bodies only, 1 = billows, 2 = small billows, too; hull: also whether cloud may be anywhere near"""
        g = [(z + s.R) * s.k, (x + s.R) * s.k]
        top, m, flat = (s.mc(a, g, order=1, mode='nearest') for a in (s.top, s.bank, s.flat))
        n = .72 * flat + .28 * s.noise(x, y * 1.35, z, 1150.0)                              # mostly the same at every height: no balls float over the sea
        S = top + s.SWELL * (n - .45)
        T = -60 + 400 * m + 260 * (n - .5) * m
        if fine:                                                                          # billows bulge out of the big swell in every direction
            n2 = s.noise(x + 31, y * 1.15, z + 77, 330.0) - .42
            S = S + 170 * n2
            T = T + 110 * n2
            if fine > 1:
                n3 = s.noise(x - 11, y * 1.1, z + 5, 97.0) - .42
                S = S + 46 * n3
                T = T + 40 * n3
        d = np.maximum(np.clip((S - y) / s.FALL, 0, 1), np.clip((T - y) / 55.0, 0, 1) * m * .8)
        if fine:
            d = np.maximum(d, .016 * smooth(45, -5, y - S))                                # damp air just above it: hills sink into the sea softly
        return (d * s.DENSE, (S + 45 > y) | ((m > .02) & (T + 25 > y))) if hull else d * s.DENSE

    def march(s, D, tmax, steps, sky, sunc, haze, seed=3):
        """D (n, 3) directions, tmax (n,) -> colour (n, 3) and transmittance (n,). haze(t, D, y) = (colour, transmittance)"""
        n = len(D)
        o = np.array([0, EYE, 0])
        col, T = np.zeros((n, 3), np.float32), np.ones(n, np.float32)
        ylo, yhi = -420.0, 330.0
        dy = np.where(np.abs(D[:, 1]) < 1e-5, 1e-5, D[:, 1])
        ta, tb = (ylo - o[1]) / dy, (yhi - o[1]) / dy
        t0, t1 = np.maximum(np.minimum(ta, tb), 90.0), np.minimum(np.maximum(ta, tb), np.minimum(tmax, 14000.0))
        cosv = D @ s.sun
        hg = lambda g: (1 - g * g) / (1 + g * g - 2 * g * cosv) ** 1.5
        phase = .55 * hg(.62) + .45 * hg(-.18)
        jit = np.random.default_rng(seed).random(n)
        # first pass: where does the cloud begin and where does it end the view
        L0 = t1 - t0
        ratio = np.maximum(t1 / np.maximum(t0, 1), 1.0001)
        tau, a0, b0, seen = np.zeros(n), t1.copy(), t1.copy(), np.zeros(n, bool)
        for i in range(steps):
            u0, u1 = t0 * ratio ** (i / steps), t0 * ratio ** ((i + 1) / steps)
            a = np.nonzero((L0 > 0) & (tau < 5))[0]
            if not len(a):
                break
            t = u0[a] + (u1 - u0)[a] * .5
            p = o + D[a] * t[:, None]
            d, near = s.density(p[:, 0], p[:, 1], p[:, 2], 1, True)
            d = d * (u1 - u0)[a]
            hit = a[~seen[a] & near]
            seen[hit] = True
            a0[hit] = np.maximum(t0, t0 * ratio ** ((i - 1) / steps))[hit]
            tau[a] += d
            end = a[tau[a] >= 5]
            b0[end] = np.minimum(t1, t0 * ratio ** ((i + 2) / steps))[end]
        # second pass: light, in small steps between the two
        L0 = np.where(seen, np.maximum(b0 - a0, 0), 0)
        ratio = np.maximum(b0 / np.maximum(a0, 1), 1.0001)
        prev = a0.copy()
        more = steps * 3 // 2
        for i in range(more):
            t = a0 * ratio ** ((i + jit) / more)
            nxt = a0 * ratio ** ((i + 1) / more)
            dt = np.maximum(nxt - prev, 0)
            prev = nxt
            a = (L0 > 0) & (T > .012)
            if not a.any():
                break
            p = o + D[a] * t[a][:, None]
            d = s.density(p[:, 0], p[:, 1], p[:, 2], 2)
            b = d > 1e-5
            if not b.any():
                continue
            idx = np.nonzero(a)[0][b]
            p, d, tt, ds = p[b], d[b], t[idx], dt[idx]
            tau = 0
            for k, l in enumerate((22, 58, 130, 260)):
                w = (22, 36, 72, 130)[k]
                e = p + s.sun * l
                tau = tau + s.density(e[:, 0], e[:, 1], e[:, 2], int(k < 2)) * w
            ms = np.exp(-tau) * np.minimum(phase[idx], 2.2) * .62 + .30 * np.exp(-tau * .35) + .10 * np.exp(-tau * .09)
            amb = np.clip((p[:, 1] + 190) / 230, .25, 1.0)
            if s.DEEP:                                                                   # between the billows the sky is hidden
                amb = amb * (1 - s.DEEP * (1 - np.exp(-(s.density(p[:, 0], p[:, 1] + 60, p[:, 2], 0) * 60 + s.density(p[:, 0], p[:, 1] + 150, p[:, 2], 0) * 90) * .8)))
            L = sunc * (ms * s.SUN)[:, None] + sky * (amb * s.FILL)[:, None]
            hz, ht = haze(tt, D[idx], p[:, 1])
            L = L * ht[:, None] + hz * (1 - ht)[:, None]
            tr = np.exp(-d * ds)
            col[idx] += (T[idx] * (1 - tr))[:, None] * L.astype(np.float32)
            T[idx] *= tr.astype(np.float32)
        return col, T


# ------------------------------------------------------------------ the photographed sky

def load_sky(sun, W, H=None, name='kloofendal_48d_partly_cloudy_puresky', src_el=48.0, cache=None):
    """function (azimuth, elevation in degrees) -> radiance. The picture is turned and squeezed so that its sun stands where ours does."""
    import bpy
    p = ph.hdri(name, '4k' if W > 3000 else '2k')
    im = bpy.data.images.load(p, check_existing=True)
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1, :, :3].copy()                                              # row 0 = zenith
    l = a.max(-1)
    up = l[:h // 2]
    iy, ix = np.unravel_index(np.argmax(img.blur(up, 2)), up.shape)
    el_s, u_s = 90 - (iy + .5) / h * 180, (ix + .5) / w
    d = unit(np.asarray(sun, float))
    az, el = math.degrees(math.atan2(d[0], -d[2])) % 360, math.degrees(math.asin(d[1]))
    a = np.minimum(a, 60)
    from scipy.ndimage import map_coordinates
    print('[sky] photographed sun at %.1f deg, ours az %.1f el %.1f' % (el_s, az, el), flush=True)

    def f(A, E):
        """angles in degrees"""
        E = np.asarray(E, float)
        e2 = np.where(E < el, E * el_s / el, el_s + (E - el) * (90 - el_s) / (90 - el))
        y = np.clip((90 - np.clip(e2, .4, 90)) / 180 * h - .5, 0, h - 1)
        x = ((np.asarray(A, float) - az) / 360 + u_s) * w - .5
        return np.stack([map_coordinates(a[..., k], [y, x % w], order=1, mode='grid-wrap') for k in range(3)], -1)
    return f


def finish_sky(c, A, E, sun, sunc):
    """grade: lighter, cooler blue that pales towards the horizon; own soft glow around the sun instead of the photographed disc"""
    d = unit(np.asarray(sun, float))
    D = dirs(A, E)
    ct = np.clip(D @ d, -1, 1)
    l = img.lum(c)[..., None]
    c = c * 1.18
    blue = np.array([.21, .39, .74]) * 1.0
    pale = np.array([.66, .80, .98])
    base = pale + (blue - pale) * (smooth(-2, 46, E) ** .75)[..., None]
    white = np.clip((c.min(-1) / np.maximum(c.max(-1), 1e-4) - .50) / .34, 0, 1)[..., None]    # clouds are grey, the open sky is blue
    cl = np.minimum(l * 1.45, 1.9) * np.array([1.0, .985, .97])
    open_ = c * .45 + base * .62
    out = open_ * (1 - white) + (cl * .88 + base * .10) * white
    g = .85 * np.exp((ct - 1) * 420) + .42 * np.exp((ct - 1) * 42) + .17 * np.exp((ct - 1) * 6.5)
    out = np.minimum(out, 3.0) + sunc / sunc.max() * (g * 2.6)[..., None]
    k = np.exp(-np.clip(E, 0, 90) / 5.5)[..., None] * .55                                     # haze on the horizon
    hz = np.array([.78, .87, .98]) * 1.02 + np.array([.62, .40, .12]) * (np.clip(ct, 0, 1) ** 3)[..., None] * .7
    return out * (1 - k) + hz * k


def dirs(A, E):
    a, e = np.asarray(A) * RAD, np.asarray(E) * RAD
    return np.stack([np.sin(a) * np.cos(e), np.sin(e) * np.ones_like(a), -np.cos(a) * np.cos(e)], -1)


# ------------------------------------------------------------------ composition

def scenes(cache, q=1.0, names=('alp', 'foot', 'isle', 'south', 'east')):
    """the mountains, near to far"""
    at = lambda az, r: (r * math.sin(az * RAD), -r * math.cos(az * RAD))
    n = lambda k: int(k * q)
    G = []
    add = lambda nm, *a, **k: nm in names and G.append((nm, Ground(*a, **k)))

    def north(X, Z):
        h = 0
        for i, (az, el, r, w, arms) in enumerate(((4.5, 23.5, 4300, 2700, 3), (9.2, 19.6, 4500, 1900, 3), (-2.0, 14.4, 4100, 1500, 3), (-14.5, 17.6, 4000, 2300, 3), (-20.5, 12.6, 4150, 1700, 4), (-8.0, 9.6, 3700, 1100, 3),
                                                  (23.0, 20.2, 3900, 2350, 3), (29.5, 14.2, 4150, 1700, 3), (15.6, 11.4, 3750, 1200, 3), (-33, 15.0, 4600, 2500, 3), (40, 14.2, 4600, 2500, 4), (-26.0, 9.2, 3900, 1300, 3),
                                                  (35, 10.0, 4000, 1400, 3), (56, 11.0, 5200, 2500, 3), (-51, 13.2, 4700, 2600, 3), (-42, 10.0, 4300, 1700, 4), (48, 8.4, 4500, 1700, 3))):
            x, z = at(az, r)
            h = np.maximum(h, horn(X, Z, x, z, r * math.tan(el * RAD) * 1.02 + 150, w, 11 + i, arms, 1.10))
        return h - 150 - 320 * smooth(2500, 1750, np.hypot(X, Z))
    add('alp', n(1400), 8200, (0, -4100), north, 21, 46, .185, 7 / 8200, cache, ribs=30)

    def foot(X, Z):
        h = 0
        for i, (az, el, r, w, arms) in enumerate(((17.5, 9.2, 1180, 520, 3), (24, 7.0, 1300, 520, 4), (-7, 5.4, 1500, 560, 3), (3, 3.2, 1700, 500, 3), (33, 6.6, 1250, 560, 3), (-20, 7.2, 1500, 600, 4), (-32, 9.0, 1300, 600, 3), (45, 5.2, 1500, 560, 3))):
            x, z = at(az, r)
            h = np.maximum(h, horn(X, Z, x, z, r * math.tan(el * RAD) + 130, w, 31 + i, arms, 1.0))
        return h - 160 - 150 * smooth(1000, 640, np.hypot(X, Z))
    add('foot', n(900), 2700, (0, -1450), foot, 22, 30, .16, 9 / 2700, cache)

    def isle(X, Z):
        h = 0
        for i, (az, el, r, w, arms) in enumerate(((112, 7.4, 1250, 400, 3), (119, 3.8, 1120, 300, 3), (132, 6.6, 1600, 500, 4), (150, 5.0, 1500, 430, 3), (101, 3.6, 1550, 400, 3), (141, 3.0, 1250, 300, 3))):
            x, z = at(az, r)
            h = np.maximum(h, horn(X, Z, x, z, r * math.tan(el * RAD) + 130, w, 91 + i, arms, 1.0))
        return h - 160 - 150 * smooth(900, 560, np.hypot(X, Z))
    add('isle', n(760), 2300, at(124, 1330), isle, 25, 30, .17, 9 / 2700, cache)

    def south(X, Z):
        h = 0
        for i, (az, el, r, w, arms) in enumerate(((186, 14.5, 5200, 2500, 3), (168, 11.5, 5000, 2300, 4), (204, 16.0, 4700, 2600, 3), (150, 8.5, 5600, 2300, 3), (222, 13.0, 4600, 2300, 3), (176, 9.0, 4300, 1700, 3), (194, 9.5, 4100, 1500, 4), (137, 7.0, 5600, 2000, 3))):
            x, z = at(az, r)
            h = np.maximum(h, horn(X, Z, x, z, r * math.tan(el * RAD) * .95, w, 51 + i, arms))
        return h - 150
    add('south', n(1000), 8600, (0, 4500), south, 23, 40, .185, 7 / 8600, cache, ribs=30)

    def east(X, Z):
        h = 0
        for i, (az, el, r, w, arms) in enumerate(((66, 7.0, 8800, 3300, 3), (80, 5.2, 9600, 3300, 4), (94, 6.4, 9000, 3200, 3), (108, 5.0, 9800, 3200, 3), (120, 6.8, 9200, 3300, 3), (73, 3.8, 7600, 2300, 3), (101, 3.4, 7600, 2300, 3), (88, 2.6, 7000, 2000, 4), (130, 5.0, 8400, 2800, 3))):
            x, z = at(az, r)
            h = np.maximum(h, horn(X, Z, x, z, r * math.tan(el * RAD) * .95, w, 71 + i, arms))
        return h - 150
    add('east', n(900), 15000, (6800, 0), east, 24, 30, .20, 9 / 15000, cache)
    return G


def project(g, A, E, r0, r1, m=1500):
    """first hit of every pixel: distance (inf = none). A (W,) azimuths, E (H,) elevations from high to low, degrees"""
    r = r0 * (r1 / r0) ** (np.arange(m) / (m - 1))
    W, H = len(A), len(E)
    out = np.full((H, W), np.inf, np.float32)
    te = np.tan(E * RAD)
    B = 256
    for s in range(0, W, B):
        a = A[s:s + B, None] * RAD
        x, z = np.sin(a) * r, -np.cos(a) * r
        h = g.at(g.h, x, z)
        t = (h - EYE) / r
        mx = np.maximum.accumulate(t, 1)
        for j in range(len(a)):
            if mx[j, -1] < te[-1]:
                continue
            k = np.searchsorted(mx[j], te, 'left')
            ok = k < m
            k1 = np.clip(k, 1, m - 1)
            t0, t1 = mx[j, k1 - 1], t[j, k1]
            f = np.where(t1 > t0, (te - t0) / np.maximum(t1 - t0, 1e-9), 0).clip(0, 1)
            out[:, s + j] = np.where(ok, r[k1 - 1] + (r[k1] - r[k1 - 1]) * f, np.inf)
    return out


def shade_ground(g, x, z, sh, sun, sunc, sky, forest=0.0, seed=0, snowline=0.0, hold=1.75):
    """radiance of the terrain at points (x, z)"""
    c = g.size / g.n
    gx, gz = g.at(g.gx, x, z, cval=0), g.at(g.gz, x, z, cval=0)
    h = g.at(g.h, x, z)
    p = np.stack([x, h, z], -1)
    # finer relief than the grid holds: ribs and gullies following the slope
    f1 = 1 / (c * 7.0)
    n1, n2 = ridged(p * [1, .45, 1], f1, 4, seed + 1), fbm(p * [1, .6, 1], f1 * 2.4, 3, seed + 2)
    e = c * .8
    dx, dz = ridged((p + [e, 0, 0]) * [1, .45, 1], f1, 4, seed + 1) - n1, ridged((p + [0, 0, e]) * [1, .45, 1], f1, 4, seed + 1) - n1
    k = .55 * c * 2.2 / e
    st = np.hypot(gx, gz)
    amp = np.clip(st, .15, 1.1)
    N = unit(np.stack([-(gx + dx * k * amp), np.ones_like(gx), -(gz + dz * k * amp)], -1))
    up = N[..., 1]
    hol = g.at(g.low, x, z, cval=0) / (c * 9) + .7 * g.at(g.low2, x, z, cval=0) / (c * 3)
    # snow lies on everything that is not too steep; on the faces it keeps to the gullies and the rock ribs stand out
    face = smooth(.62, 1.55, g.at(g.steep, x, z, cval=0) + .22 * n2 - .10 * np.clip((h - snowline) / 900, -1, 1.2))
    far_ = fbm(p, 1 / 620.0, 2, seed + 15)                                                  # some faces hold more snow than others
    rib = g.at(g.rib, x, z, cval=0) + .95 * (n1 - .5) + .50 * n2 - .40 * np.clip(hol, -1, 1)
    t = hold - 2.1 * face + .75 * far_
    cov = 1 - smooth(t - .19, t + .19, rib)
    ledge = vnoise(np.stack([x * .010, (h + .30 * x) * .085, z * .010], -1), 1.0, seed + 16) + .5 * n2   # dusted ledges in the rock
    cov = np.maximum(cov, .62 * smooth(.28, .62, ledge) * smooth(1.9, .9, face * 1.4 + .2))
    cov = np.minimum(cov, smooth(.16, .32, up))
    rock = np.array([.112, .110, .114]) * (1 + .55 * n2 + .55 * (n1 - .5))[..., None]
    band = vnoise(np.stack([x * .004, (h + .35 * x) * .022, z * .004], -1), 1.0, seed + 6)     # tilted layers
    rock = rock * (1 + .20 * band)[..., None]
    snow = np.array([.80, .84, .90]) * (.96 + .05 * n2)[..., None]
    alb = rock * (1 - cov)[..., None] + snow * cov[..., None]
    if forest:
        fo = smooth(-.22, .12, fbm(p, 1 / 240., 4, seed + 9) + .25) * smooth(.52, .66, up + .04 * n2) * forest
        tr = np.clip(.5 + .36 * vnoise(p, 1 / 9.0, seed + 12) + .24 * vnoise(p, 1 / 4.0, seed + 13), 0, 1)
        green = np.array([.030, .044, .035]) * (.6 + .9 * tr)[..., None] + np.array([.30, .34, .40]) * (smooth(.50, .95, tr) * .42)[..., None]     # crowns dusted with snow
        alb = alb * (1 - fo)[..., None] + green * fo[..., None]
    d = unit(np.asarray(sun, float))
    nl = np.clip(N @ d, 0, 1) * g.at(sh, x, z, cval=1.0)
    ao = np.clip(.62 + .38 * up - .22 * np.clip(hol, -.4, 1), .25, 1)
    bounce = .16 * (1 - up) + .05
    L = alb * (sunc * nl[..., None] + sky * ao[..., None] + sunc * bounce[..., None] * .55)
    return L, h


PARTS = (('alp', 1700, 7600, 0, 500, 1.9), ('foot', 520, 2700, 1.0, 150, 1.1), ('isle', 480, 2700, 1.0, 150, 1.1), ('south', 2200, 8600, 0, 500, 1.74), ('east', 4300, 13500, 0, 500, 1.74))
SS = 2                                                                                   # samples per texel and direction for everything solid


def ranges(cache, q, d):
    """the five ranges with the shadows the sun d throws; finished ones are kept"""
    import hashlib, inspect
    tag = hashlib.md5((''.join(inspect.getsource(o) for o in (scenes, Ground, horn, streaks, swiss)) + repr((q, np.round(d, 4).tolist()))).encode()).hexdigest()[:10]
    fields = ('h', 'gx', 'gz', 'steep', 'rib', 'low', 'low2')

    def one(k):
        f = os.path.join(cache, 'range_%s_%s.npz' % (PARTS[k][0], tag))
        if not os.path.exists(f):
            g = scenes(cache, q, (PARTS[k][0],))[0][1]
            np.savez(f + '.tmp.npz', sh=g.shadow(d).astype(np.float32), n=g.n, size=g.size, c=g.c, **{a: getattr(g, a).astype(np.float32) for a in fields})
            os.replace(f + '.tmp.npz', f)
            print('[sky] range', PARTS[k][0], flush=True)
        return f
    from scipy.ndimage import map_coordinates
    out = []
    for f in each(one, list(range(len(PARTS)))):
        z, g = np.load(f), Ground.__new__(Ground)
        g.n, g.size, g.c, g.mc = int(z['n']), float(z['size']), tuple(z['c']), map_coordinates
        for a in fields + ('sh',):
            setattr(g, a, z[a])
        out.append(g)
    return out


def land(cols, W, E, G, wood, sprites, d, sunc, sky, haze):
    """solid things in the columns cols[0]..cols[1] of a picture W wide -> colour times cover, cover, distance of the nearest and of the farthest sample, share of near ones"""
    n, H = cols[1] - cols[0], len(E)
    A = ((np.arange(n * SS) + .5) / SS + cols[0]) / W * 360
    Es = (E[:, None] + (E[0] - E[1]) * (.5 - (np.arange(SS) + .5) / SS)).ravel()
    t = np.stack([project(g, A, Es, p[1], p[2]) for p, g in zip(PARTS, G)])
    who, Z = t.argmin(0), t.min(0)
    out = np.zeros(Z.shape + (3,), np.float32)
    for k, (g, (nm, _, _, forest, line, hold)) in enumerate(zip(G, PARTS)):
        j, i = np.nonzero((who == k) & np.isfinite(Z))
        if not len(j):
            continue
        r, a = Z[j, i], A[i] * RAD
        L, h = shade_ground(g, np.sin(a) * r, -np.cos(a) * r, g.sh, d, sunc, sky, forest, 100 + len(nm), line, hold)
        hz, ht = haze(r, dirs(A[i], Es[j]), h, 1.0)
        out[j, i] = L * ht[:, None] + hz * (1 - ht)[:, None]
    X0 = cols[0] * SS
    for w in wood:
        trees(out, Z, w, X0, W * SS, Es, d, sunc, sky, haze)
    for sp in sprites:
        paste(out, Z, sp, X0, W * SS, Es, haze)
    hit = np.isfinite(Z)
    mean = lambda a: a.reshape(H, SS, n, SS, -1).mean((1, 3))
    z = np.where(hit, Z, 1e9).reshape(H, SS, n, SS)
    lo, hi = z.min((1, 3)), z.max((1, 3))
    near = (z < np.sqrt(lo * np.minimum(hi, 2e4))[:, None, :, None]).mean((1, 3))
    return mean(out * hit[..., None]).astype(np.float32), mean(hit.astype(np.float32))[..., 0], lo.astype(np.float32), hi.astype(np.float32), near.astype(np.float32)


EDGES = (0, 560, 760, 1000, 1350, 1900, 3000, 5200, 9000, 16000, 1e9)                   # distances that are smoothed together
LAYERS = len(EDGES) - 1


def build(sun, W=4096, el0=-26.0, el1=62.0, cache='.', q=1.0, sprites=None, steps=60, part=None):
    """-> dict(rgb (H, W, 3) linear, el0, el1); part = (azimuth from, to, elevation from, to): a cut-out for tests"""
    from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, minimum_filter
    sd, sunc = np.asarray(sun[0], float), np.asarray(sun[1], float)
    d = unit(sd)
    H = int(round(W * (el1 - el0) / 360 / 8)) * 8
    E = el1 - (np.arange(H) + .5) / H * (el1 - el0)
    c0, c1 = 0, W
    if part:
        c0, c1 = (int(round(a / 360 * W / 16)) * 16 for a in part[:2])
        E = E[(E > part[2]) & (E < part[3])]
        E = E[:len(E) // 8 * 8]
    n, h = c1 - c0, len(E)
    A = (np.arange(c0, c1) + .5) / W * 360
    AA, EE = np.meshgrid(A, E)
    D = dirs(AA, EE).astype(np.float32)
    S = finish_sky(load_sky(sd, W)(AA, np.maximum(EE, 0)), AA, np.maximum(EE, 0), sd, sunc).astype(np.float32)
    skyc = np.array([.40, .54, .80])                                                      # light of the open sky on a white level surface
    print('[sky] photograph graded', flush=True)

    def haze(t, D_, y, damp=0.0):
        """colour of the air and share of light that gets through t metres; thicker low down. damp = mist that hangs in the valleys, for solid things"""
        c = np.clip(D_ @ d, 0, 1)
        col = np.array([.50, .655, .90]) * .98 + np.array([1.05, .74, .36]) * (c ** 4)[..., None] * .62 + np.array([.12, .10, .06]) * (c ** 1.2)[..., None]
        y_ = np.clip(y, 4, 3000)
        a = t * (1 / 45000.0 + 1 / 12500.0 * 750.0 / y_ * (1 - np.exp(-y_ / 750.0)))
        if not damp:
            return col, np.exp(-a)
        b = damp * t / 2300.0 * np.exp(-np.clip(np.asarray(y) + 50, 0, None) / 140.0)
        white = np.array([.74, .82, .94]) + np.array([.62, .46, .24]) * (c ** 4)[..., None]
        k = (b / (a + b))[..., None]
        return col * (1 - k) + white * k, np.exp(-a - b)
    G = ranges(cache, q, d)
    wood = [plant(G[1], (-42, 58), 7000 if q == 1 else 1500, 8), plant(G[2], (92, 158), 7000 if q == 1 else 1500, 9)]
    sps = []
    for sp in sprites or ():
        sp = dict(sp)
        if 'el' not in sp:                                                                # stands on the skyline of the hill in that direction
            a = sp['az'] + np.linspace(-.3, .3, 41) * sp['wdeg']
            e = np.linspace(20, -12, 1200)
            t = np.minimum(project(G[1], a % 360, e, 520, sp['far']), project(G[2], a % 360, e, 480, sp['far']))
            j = np.argmax(np.isfinite(t), 0)
            sp['el'], sp['r'] = float(e[int(np.percentile(j, 60))]) - sp.get('sink', .15), float(np.median(t[j, np.arange(len(a))])) * .97
        print('[sky] building at az %.1f el %.2f, %.0f m away' % (sp['az'], sp['el'], sp['r']), flush=True)
        sps.append(sp)
    B = 128 if W > 1500 else 64
    bl = [(c, min(c + B, c1)) for c in range(c0, c1, B)]
    C, cov, lo, hi, near = (np.concatenate(v, 1) for v in zip(*each(lambda i: land(bl[i], W, E, G, wood, sps, d, sunc, skyc, haze), list(range(len(bl))))))
    print('[sky] land done', flush=True)
    low = D[..., 1] < 0                                                                   # what lies below the clouds without ground: bright mist
    S[low] = haze(np.full(int(low.sum()), 5000.0), D[low], np.zeros(int(low.sum())))[0]
    out = S * (1 - cov[..., None]) + C
    # clouds at half the size of the picture, and once more one by one wherever a ridge stands before something farther away
    cl = Clouds(cache, sd)

    def march(D_, t_):
        m = max(1, -(-len(D_) // 24000))
        c, T = np.zeros((len(D_), 3), np.float32), np.ones(len(D_), np.float32)
        for i, (a, b) in enumerate(each(lambda i: cl.march(D_[i::m], t_[i::m], steps, skyc, sunc, haze, i), list(range(m)))):
            c[i::m], T[i::m] = a, b
        return np.concatenate([c, T[:, None]], 1)
    k = 2 if W > 1500 else 1
    h_, w_ = h // k, n // k
    a2, e2 = np.meshgrid(A.reshape(w_, k).mean(1), E.reshape(h_, k).mean(1))
    z2 = hi.reshape(h_, k, w_, k).max((1, 3))
    C4 = np.zeros((h_, w_, 4), np.float32)
    C4[..., 3] = 1
    m = e2 < 13.5
    C4[m] = march(dirs(a2[m], e2[m]), z2[m])
    wrap = 'nearest' if part else 'wrap'
    C4 = gaussian_filter(C4, (.6, .6, 0), mode=('nearest', wrap, 'nearest'))               # grain of the random starting points
    if k > 1:
        Y_, X_ = np.meshgrid(np.clip((np.arange(h) + .5) / k - .5, 0, h_ - 1), (np.arange(n) + .5) / k - .5, indexing='ij')
        X_ = np.clip(X_, 0, w_ - 1) if part else X_ % w_
        C4 = np.stack([map_coordinates(C4[..., c], [Y_, X_], order=1, mode='grid-wrap') for c in range(4)], -1)
        m = (maximum_filter(hi, 5, mode=('nearest', wrap)) > 1.08 * minimum_filter(lo, 5, mode=('nearest', wrap))) & (EE < 13.4)
        far = march(D[m].astype(float), hi[m])
        two = hi[m] > 1.02 * lo[m]
        nr = far.copy()
        nr[two] = march(D[m][two].astype(float), lo[m][two])

        def calm(v, z):
            """same grain filter as the rest of the clouds, only among pixels of the same ridge"""
            o, g_ = np.zeros((h, n, 4), np.float32), np.zeros((h, n), np.float32)
            z = np.minimum(z, 1e8)
            for lay_ in range(LAYERS):
                w = np.zeros((h, n), np.float32)
                j = (z >= EDGES[lay_]) & (z < EDGES[lay_ + 1])
                w[m] = j
                q_ = np.zeros((h, n, 4), np.float32)
                q_[m] = v * j[:, None]
                s_ = gaussian_filter(w, 1.3, mode=('nearest', wrap), truncate=2.4)
                q_ = gaussian_filter(q_, (1.3, 1.3, 0), mode=('nearest', wrap, 'nearest'), truncate=2.4)
                on = w > 0
                o[on], g_[on] = q_[on], s_[on]
            return o[m] / np.maximum(g_[m], 1e-4)[:, None]
        far, nr = calm(far, hi[m]), calm(nr, np.where(two, lo[m], hi[m]))
        new = nr * near[m][:, None] + far * (1 - near[m])[:, None]
        k = smooth(0, .16, nr[:, 3:])                                                     # a ridge that the clouds hide changes nothing
        C4[m] = C4[m] * (1 - k) + new * k
        print('[sky] clouds: %d + %d + %d rays' % (h_ * w_, m.sum(), two.sum()), flush=True)
    # folds of the cloud sea deeper and as blue as the sky that lights them
    a = 1 - C4[..., 3:]
    c = C4[..., :3] / np.maximum(a, 1e-3)
    l = img.lum(c)[..., None]
    f = np.clip(l / 1.05, .05, 1.15) ** .50 * (1 + np.clip(1 - l / 1.05, 0, 1) * .28 * np.array([-1.0, -.15, .75]))
    f = 1 + (f - 1) * smooth(9, -3, EE)[..., None] * smooth(.05, .5, a)
    out = out * C4[..., 3:] + c * f * a
    # towards the lower and upper border the picture calms down, the game repeats its last rows
    if not part:
        lo_ = out[-h // 40:].mean((0, 1), keepdims=True)
        k = smooth(el0 + 6.5, el0 + .3, EE)[..., None]
        out = out * (1 - k) + lo_ * k
        hi_ = out[:h // 60].mean((0, 1), keepdims=True)
        k = smooth(el1 - 9, el1 - .3, EE)[..., None]
        out = out * (1 - k) + hi_ * k
    print('[sky] clouds done', flush=True)
    return dict(rgb=out.astype(np.float32), el0=el0, el1=el1)


# ------------------------------------------------------------------ trees and buildings far away

def stamp(rng, n=48):
    """conifer with snow on its tiers: premultiplied colour and alpha, height n"""
    w = n // 2
    y, x = np.mgrid[0:n, 0:w]
    v = (y + .5) / n
    u = (x + .5) / w * 2 - 1
    a, s = np.zeros((n, w)), np.zeros((n, w))
    tiers = rng.integers(6, 9)
    for i in range(tiers):
        t0 = .04 + .86 * i / tiers
        t1 = t0 + .30
        r = (.12 + .80 * (i + 1) / tiers) * rng.uniform(.75, 1.1)
        k = np.clip((v - t0) / (t1 - t0), 0, 1)
        jag = 1 + .30 * np.sin(u * rng.uniform(9, 16) + rng.uniform(0, 6))
        c = rng.uniform(-.07, .07)
        in_ = (np.abs(u - c) < r * k ** .8 * jag) & (v > t0) & (v < t1 * (1 - .10 * np.abs(u)))
        a[in_] = 1
        s[in_ & (k < .55 + .25 * np.sin(u * 7 + i))] = 1
        s[in_ & (k > .7)] = 0
    a[(np.abs(u) < .06) & (v > .8)] = 1
    return a, s


def plant(g, sector, n, seed):
    """conifers on the milder slopes of a range: azimuth, distance, height of the ground, sunlight, size, shape, tint; far ones first"""
    rng = np.random.default_rng(seed)
    az, r = rng.uniform(*sector, n * 9), rng.uniform(600, 1750, n * 9)
    x, z = np.sin(az * RAD) * r, -np.cos(az * RAD) * r
    h = g.at(g.h, x, z)
    up = 1 / np.sqrt(1 + g.at(g.gx, x, z, cval=9) ** 2 + g.at(g.gz, x, z, cval=9) ** 2)
    ok = (up > .60) & (h > -60) & (fbm(np.stack([x, h, z], -1), 1 / 240., 4, 113) + .32 > 0)
    i = np.nonzero(ok)[0][:n]
    i = i[np.argsort(-r[i])]
    m = len(i)
    return dict(az=az[i], r=r[i], h=h[i], lit=g.at(g.sh, x[i], z[i], cval=1), ht=rng.uniform(9, 19, m), kind=rng.integers(7, size=m), tint=rng.uniform(.6, 1.4, m), st=[stamp(rng) for _ in range(7)])


def trees(out, Z, w, X0, W, E, d, sunc, sky, haze):
    """draws the planted trees into a strip of the picture that begins at column X0 of W"""
    H, n = Z.shape
    dE = E[0] - E[1]
    x = ((w['az'] % 360) / 360 * W - X0 + W / 2) % W - W / 2
    for j in np.nonzero((x > -30) & (x < n + 30))[0]:
        r, h, ht = w['r'][j], w['h'][j], w['ht'][j]
        eb, et = math.degrees(math.atan((h - EYE - .5) / r)), math.degrees(math.atan((h + ht - EYE) / r))
        y1, y0 = (E[0] - eb) / dE, (E[0] - et) / dE
        nh = max(2, int(round(y1 - y0)))
        nw = max(1, int(round(nh * .5)))
        x0, y0 = int(x[j]) - nw // 2, int(round(y0))
        l, q = max(0, -x0), min(nw, n - x0)
        if y0 < 0 or y0 + nh >= H or q - l < 1:
            continue
        a, s = w['st'][w['kind'][j]]
        a, s = img.resize(a.astype(np.float32), (nh, nw))[:, l:q], img.resize(s.astype(np.float32), (nh, nw))[:, l:q] * .55
        sl = np.s_[y0:y0 + nh, x0 + l:x0 + q]
        a = np.clip(a * 1.25, 0, 1) * (Z[sl] > r * .985)
        side = (np.linspace(-.5, .5, nw)[None, :] * np.sign(math.sin(math.atan2(d[0], -d[2]) - w['az'][j] * RAD) or 1))[:, l:q]
        sunl = w['lit'][j] * np.clip(.42 + .8 * side, 0, 1)
        alb = np.array([.022, .036, .024]) * w['tint'][j] * (1 - s[..., None]) + np.array([.50, .55, .63]) * s[..., None]
        L = alb * (sunc * sunl[..., None] + sky * .62)
        hz, tr = haze(np.array([r]), dirs(w['az'][j], eb)[None], np.array([h]), 1.0)
        L = L * tr[0] + hz[0] * (1 - tr[0])
        out[sl] = out[sl] * (1 - a[..., None]) + L * a[..., None]
        Z[sl] = np.where((a > .5) & (Z[sl] > r), r, Z[sl])


def paste(out, Z, sp, X0, W, E, haze):
    """sp = dict(rgba (h, w, 4) linear premultiplied, az, el = middle of the lower edge in degrees, wdeg = width in degrees, r = distance, y = height), into a strip that begins at column X0 of W"""
    H, n = Z.shape
    dE = E[0] - E[1]
    a = sp['rgba']
    nw = max(2, int(round(sp['wdeg'] / 360 * W)))
    nh = max(2, int(round(nw * a.shape[0] / a.shape[1])))
    x0, y1 = int(round(((sp['az'] % 360) / 360 * W - X0 + W / 2) % W - W / 2 - nw / 2)), int(round((E[0] - sp['el']) / dE))
    y0 = y1 - nh
    r0, r1, l, q = max(0, y0), min(H, y1), max(0, -x0), min(nw, n - x0)
    if q <= l or r1 <= r0:
        return
    b = np.clip(img.resize(a.astype(np.float32), (nh, nw)), 0, None)[r0 - y0:r1 - y0, l:q]
    sl = np.s_[r0:r1, x0 + l:x0 + q]
    al = np.clip(b[..., 3], 0, 1) * (Z[sl] > sp['r'])
    hz, tr = haze(np.array([sp['r']]), dirs(sp['az'] % 360, sp['el'])[None], np.array([sp.get('y', 0.0)]), .6)
    col = b[..., :3] * tr[0] + hz[0] * (1 - tr[0]) * b[..., 3:4]
    out[sl] = out[sl] * (1 - al[..., None]) + col * (al / np.maximum(b[..., 3], 1e-4))[..., None]
    Z[sl] = np.where(al > .5, sp['r'], Z[sl])


def sphere(p, h=1024):
    """full panorama (2 h x h) for lighting the scene in Blender: row 0 = zenith, column 0 = west"""
    r, el0, el1 = p['rgb'], p['el0'], p['el1']
    H, W = r.shape[:2]
    from scipy.ndimage import map_coordinates
    e = 90 - (np.arange(h) + .5) / h * 180
    a = ((np.arange(2 * h) + .5) / (2 * h) - .25) * 360
    y = np.clip((el1 - e) / (el1 - el0) * H - .5, 0, H - 1)
    Y, X = np.meshgrid(y, (a / 360 * W - .5) % W, indexing='ij')
    o = np.stack([map_coordinates(r[..., k], [Y, X], order=1, mode='grid-wrap') for k in range(3)], -1)
    k = smooth(el0 - 2, el0 - 45, e)[:, None, None]                                        # straight down: shadowed mist
    return (o * (1 - k * .55)).astype(np.float32)
