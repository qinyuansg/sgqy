"""Sand sea and brass sky of our own making: dunes that a wind has really piled up, haze that swallows them, and huge plain buildings far away.
Everything is computed, nothing is scanned: used by the crest (lobby), the Sunken Bell and the key pictures.

    field(n, seed)          heights of a periodic tile of dunes, crest to trough about 1; the wind blows towards +x
    Air(...)                colour of the sky and of the haze for any direction: milk and brass, never blue
    View(...)               a panorama of dunes, buildings and sky, rendered from one point (float light, before the display curve)

Units: metres, game axes (x, y up, z to the back), directions towards the sun.
"""
import math, os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from ff import img

CACHE = os.environ.get('FF_TMP', '/tmp/ff_dunes')


# ------------------------------------------------------------------ dunes

def _shadow(h, t):
    """Height below which the air stands still behind the crests (periodic along x, the shadow falls by t per cell)."""
    n = h.shape[1]
    s = h[:, 0].copy()
    out = np.empty_like(h)
    for k in range(2 * n):
        s = np.maximum(h[:, k % n], s - t)
        if k >= n:
            out[:, k - n] = s
    return out


def _slide(h, tan, rounds=3):
    """Sand steeper than it can stand runs down."""
    for _ in range(rounds):
        d = np.zeros_like(h)
        for ay, ax, l in ((0, 1, 1), (1, 0, 1), (1, 1, 1.4142), (1, -1, 1.4142)):
            o = np.roll(h, (-ay, -ax), (0, 1))
            f = h - o
            f = np.sign(f) * np.maximum(np.abs(f) - tan * l, 0) * 0.16
            d -= f
            d += np.roll(f, (ay, ax), (0, 1))
        h = h + d
    return h


def field(n=448, seed=1, steps=1200, sand=13.0, hop=4, swing=2):
    """Sand grains hop downwind, come to rest in the lee, and what is too steep slides: cells of 1, periodic. Returns heights in cells."""
    path = os.path.join(CACHE, 'dunes_%d_%d_%d_%g_%d_%d.npy' % (n, seed, steps, sand, hop, swing))
    if os.path.exists(path):
        return np.load(path)
    h = sand + 9 * img.noise(n, 9, seed, 3) + 5 * img.noise(n, 4, seed + 1, 2)
    h = np.maximum(h.astype(np.float32), 0)
    rng = np.random.default_rng(seed)
    side = 0
    for i in range(steps):
        if i % 140 == 0:                                      # the wind swings: crests become sinuous and grow together
            side = swing if side <= 0 else -swing
        calm = _shadow(h, 0.27)                               # tan 15 degrees
        lee = calm > h + 0.02
        up = np.clip((np.roll(h, -2, 1) - np.roll(h, 2, 1)) * 0.5, -0.3, 1.0)
        e = np.where(lee, 0, 0.10 * (1 + 0.03 * h + 1.6 * up)) * (0.8 + 0.4 * rng.random(h.shape, np.float32))
        e = np.minimum(e, h * 0.5)
        h = h - e
        for k in range(7):
            e = np.roll(e, (side if k == 0 else 0, hop - (i + k) % 3 + 1), (0, 1))
            stay = np.where(lee, 1.0, np.clip(0.45 - 0.9 * up, 0.04, 0.6) if k < 6 else 1.0) * e
            h = h + stay
            e = e - stay
        h = _slide(h, 0.62, 5)
    h = _slide(h, 0.62, 40)
    os.makedirs(CACHE, exist_ok=True)
    np.save(path, h.astype(np.float32))
    return h.astype(np.float32)


# ------------------------------------------------------------------ air

def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def towards(az, el):
    """Direction with this azimuth (degrees clockwise from -z) and height."""
    a, e = math.radians(az), math.radians(el)
    return np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])


class Air:
    """Dust in low sun. All colours linear, before the display curve."""
    def __init__(self, sun, low=(0.335, 0.258, 0.172), high=(0.118, 0.094, 0.066), glow=(1.0, 0.79, 0.545), power=1.0, aside=0.42, den=1 / 900.0, hf=1 / 90.0, bands=0.10, disc=0.75, seed=4):
        self.sun, self.low, self.high, self.glow, self.power = unit(sun), np.array(low), np.array(high), np.array(glow), power
        self.aside, self.den, self.hf, self.bands, self.disc, self.seed = aside, den, hf, bands, disc, seed
        self.n1 = img.noise((256, 1024), (5, 3), seed, 4)

    def veil(self, d, parts=False):
        """What dust shines like in the directions d (.., 3), a long way through it."""
        y = np.clip(d[..., 1], -0.2, 1)
        c = np.clip(d @ self.sun, -1, 1)
        t = np.degrees(np.arccos(c))
        k = np.clip(1 - np.exp(-np.clip(y, 0, 1) * 4.2), 0, 1)[..., None]
        base = self.low * (1 - k) + self.high * k
        # away from the sun the dust turns to umber
        f = self.aside + (1 - self.aside) * np.exp(-(t / 38.0) ** 1.5)
        g = 0.50 * np.exp(-t / 4.0) + 0.55 * np.exp(-t / 11.0) + 0.20 * np.exp(-t / 34.0)
        base, g = base * f[..., None], g[..., None] * self.glow * self.power
        return (base, g) if parts else base + g

    def sky(self, d):
        """The sky with thin layers of dust in it and the pale disc."""
        base, g = self.veil(d, True)
        az, el = np.arctan2(d[..., 0], -d[..., 2]) / (2 * math.pi), np.degrees(np.arcsin(np.clip(d[..., 1], -1, 1)))
        n = map_coordinates(self.n1, [np.clip(el * 9.0 + 30 * np.sin(2 * math.pi * az), -999, 999) % 256, (az * 1024) % 1024], order=1, mode='grid-wrap')
        base = base * (1 + self.bands * n * np.exp(-np.maximum(el, 0) / 22))[..., None]
        t = np.degrees(np.arccos(np.clip(d @ self.sun, -1, 1)))
        s = np.clip((self.disc - t) / 0.05 + 0.5, 0, 1)[..., None]
        return base + g + s * self.glow * 4 * self.power

    def through(self, r, y0, y1):
        """Share of light that arrives over the distance r between the heights y0 and y1."""
        a, b = np.clip(y0 * self.hf, -3, 8), np.clip(y1 * self.hf, -3, 8)
        k = np.where(np.abs(b - a) > 1e-3, (np.exp(-a) - np.exp(-b)) / np.where(np.abs(b - a) > 1e-3, b - a, 1), np.exp(-(a + b) / 2))
        return np.exp(-self.den * r * k)


# ------------------------------------------------------------------ buildings: leaning walls and nothing else

class Block:
    """A convex mass whose walls lean back; openings are gaps between blocks. at = (x, z) of the middle, half = (a, b) = half its size at the height foot, top = height,
    turn = degrees, lean = degrees of the four sides (+a, -a, +b, -b), tip = how far the top falls from -a to +a, metres; door = (a, half its width, height of its lintel), worn = depth of the bites in the crown."""
    def __init__(self, at, half, foot, top, turn=0, lean=(8, 8, 8, 8), tip=0, col=(0.40, 0.285, 0.18), step=7.0, seed=0, door=None, worn=0.0):
        self.at, self.foot, self.top, self.col, self.step, self.seed, self.door, self.worn = at, foot, top, np.array(col), step, seed, door, worn
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        self.A, self.B = np.array([c, 0, s]), np.array([-s, 0, c])
        t = [math.tan(math.radians(x)) for x in lean]
        k = tip / (2 * half[0])
        P = [((1, t[0], 0), half[0] + t[0] * foot), ((-1, t[1], 0), half[0] + t[1] * foot), ((0, t[2], 1), half[1] + t[2] * foot), ((0, t[3], -1), half[1] + t[3] * foot),
             ((k, 1, 0), top - tip / 2), ((0, -1, 0), 400.0)]
        self.P = [(unit(n), d / np.linalg.norm(n)) for n, d in P]

    def local(self, p):
        q = p - np.array([self.at[0], 0, self.at[1]])
        return np.stack([q @ self.A, q[..., 1], q @ self.B], -1)

    @staticmethod
    def span(P, o, d):
        """Where rays enter and leave a convex body, and through which plane they enter."""
        t0, t1, i0 = np.full(d.shape[:-1], -1e9), np.full(d.shape[:-1], 1e9), np.zeros(d.shape[:-1], int)
        for i, (n, k) in enumerate(P):
            dn, on = d @ n, k - o @ n
            dn = np.where(np.abs(dn) < 1e-9, 1e-9, dn)
            t = on / dn
            a, b = (dn < 0) & (t > t0), (dn > 0) & (t < t1)
            t0, i0, t1 = np.where(a, t, t0), np.where(a, i, i0), np.where(b, t, t1)
        return t0, t1, i0

    def hit(self, o, d):
        """Rays from o in the directions d (world): distance (1e9: none), normal, place in the frame of the block."""
        q, e = self.local(o), np.stack([d @ self.A, d[..., 1], d @ self.B], -1)
        t0, t1, i0 = self.span(self.P, q, e)
        ok = (t1 > t0) & (t0 > 0)
        if self.worn:                                         # the crown has crumbled: bites along the upper edge
            p = q + e * t0[..., None]
            c = img.noise(512, 24, 90 + self.seed, 5)
            b = map_coordinates(c, [np.zeros(p.shape[:-1]) + 100, (p[..., 0] * 0.9) % 512], order=1, mode='grid-wrap')
            b2 = map_coordinates(c, [np.zeros(p.shape[:-1]) + 300, (p[..., 0] * 0.17) % 512], order=1, mode='grid-wrap')
            ok &= p[..., 1] < self.top - self.worn * np.clip(0.4 + b + 1.6 * np.clip(b2, 0, 1), 0, 3)
        n = np.array([n for n, _ in self.P])[i0]
        w = n[..., :1] * self.A + n[..., 1:2] * np.array([0, 1.0, 0]) + n[..., 2:] * self.B
        return np.where(ok, t0, 1e9), w, q + e * np.where(ok, t0, 0)[..., None]

    def shade(self, sun, length=9000.0):
        """The body of air in its shadow: planes in world coordinates."""
        from scipy.spatial import ConvexHull
        V, P = [], self.P
        for i in range(6):
            for j in range(i):
                for k in range(j):
                    m = np.array([P[i][0], P[j][0], P[k][0]])
                    if abs(np.linalg.det(m)) > 1e-6:
                        v = np.linalg.solve(m, [P[i][1], P[j][1], P[k][1]])
                        if all(n @ v < d + 1e-6 for n, d in P):
                            V.append(v[0] * self.A + v[2] * self.B + np.array([self.at[0], v[1], self.at[1]]))
        V = np.array(V)
        H = ConvexHull(np.vstack([V, V - np.asarray(sun) * length]), qhull_options='QJ').equations
        return [(h[:3], -h[3]) for h in H]

    def skin(self, p):
        """Albedo: courses of rammed earth, stains that run down, holes of the scaffolding in rows"""
        n = img.noise(512, 6, 40 + self.seed, 5)
        w = p[..., 0] + p[..., 2] * 0.73
        u, v = w / self.step, p[..., 1] / self.step
        at = lambda y, x: map_coordinates(n, [y % 512, x % 512], order=1, mode='grid-wrap')
        a, b, c = at(v * 26, u * 15), at(v * 3.2, u * 44 + 200), at(v * 11 + 60, u * 7 + 90)
        rows = np.floor(v)
        tone = at(rows * 77.7, rows * 31.3 + u * 1.5)                                     # every lift was rammed from another load of earth
        course = np.exp(-((v % 1 - 0.5) / 0.05) ** 2)
        hole = np.exp(-(((u * 1.0) % 1 - 0.5) / 0.055) ** 2 - ((v % 1 - 0.78) / 0.055) ** 2)
        k = 1 + 0.16 * a + 0.30 * b + 0.42 * c + 0.22 * tone - 0.16 * course - 0.75 * hole
        if self.door:
            k = np.where((np.abs(p[..., 0] - self.door[0]) < self.door[1]) & (p[..., 1] < self.door[2]) & (p[..., 2] > 0), 0.12, k)
        return self.col * np.clip(k, 0.05, 2)[..., None]


# ------------------------------------------------------------------ the view

class View:
    """eye in metres; field = heights in cells of `cell` metres, wind = azimuth it blows to, shift = metres (x, z) that move the tile, base = level of the troughs"""
    def __init__(self, eye, air, dunes, cell=4.0, wind=80.0, shift=(0, 0), base=-50.0, blocks=(), clear=(60.0, -8.0, 0.10), sand=(0.50, 0.355, 0.215), light=(3.2, 2.45, 1.55), shade=0.42, smoke=0.75):
        self.eye, self.air, self.blocks, self.base, self.shift, self.clear, self.shade, self.smoke = np.asarray(eye, float), air, list(blocks), base, shift, clear, shade, smoke
        self.veils = img.noise((256, 1024), (6, 12), 11, 5)
        self.sand, self.light = np.array(sand), np.array(light)
        w = math.radians(wind)
        self.X, self.Y = np.array([math.sin(w), -math.cos(w)]), np.array([math.cos(w), math.sin(w)])      # downwind and across, in (x, z)
        # finer grid: rounded backs, sharp crests
        up = 3
        h = zoom(np.pad(dunes, 8, mode='wrap'), up, order=3, mode='nearest')[8 * up:-8 * up, 8 * up:-8 * up]
        soft = gaussian_filter(h, 2.2, mode='wrap')
        gx = np.roll(soft, -1, 1) - np.roll(soft, 1, 1)
        crest = np.clip(-gx * 1.2, 0, 1)
        h = soft * (1 - crest) + h * crest
        self.h = _slide(h.astype(np.float32), 0.64 / up, 12) * cell
        self.c = cell / up
        self.gy, self.gx = [(np.roll(self.h, -1, a) - np.roll(self.h, 1, a)) / (2 * self.c) for a in (0, 1)]
        self.low = gaussian_filter(self.h, 30, mode='wrap')
        self.lit = self._lit()
        self.dark = [b.shade(air.sun) for b in self.blocks]

    def _lit(self):
        """Which points of the tile the sun reaches over the other dunes, with a soft edge."""
        s = self.air.sun
        t = s[1] / math.hypot(s[0], s[2])
        f = np.array([s[0], s[2]]) / math.hypot(s[0], s[2])
        dx, dy = f @ self.X, f @ self.Y                      # columns run downwind, rows across
        out = np.full(self.h.shape, 9.0, np.float32)
        r = 1.5
        while r * self.c * t < self.h.max() - self.h.min():
            o = map_coordinates(self.h, np.indices(self.h.shape, dtype=np.float32) + np.array([dy * r, dx * r], np.float32)[:, None, None], order=1, mode='grid-wrap')
            out = np.minimum(out, (self.h + r * self.c * t - o) / (0.6 + r * self.c * 0.012))
            r *= 1.07
        return np.clip(out + 0.5, 0, 1)

    def at(self, a, x, z):
        p, q = np.atleast_1d(x) + self.shift[0], np.atleast_1d(z) + self.shift[1]
        u, v = (p * self.X[0] + q * self.X[1]) / self.c, (p * self.Y[0] + q * self.Y[1]) / self.c
        return map_coordinates(a, [v % a.shape[0], u % a.shape[1]], order=1, mode='grid-wrap')

    def ground(self, x, z, h=None):
        """Height of the sand; round the eye it stays below a flat cone."""
        r = np.hypot(x - self.eye[0], z - self.eye[2])
        h = (self.at(self.h, x, z) if h is None else h) + self.base
        lim = self.clear[1] - np.maximum(self.clear[0] - r, 0) * self.clear[2] + np.maximum(r - self.clear[0], 0) * 0.6
        k = 6.0
        return -k * np.logaddexp(-h / k, -lim / k)

    def seen(self, p):
        """1 where nothing built stands between the points p and the sun."""
        s, out = np.broadcast_to(self.air.sun, p.shape), np.ones(p.shape[:-1])
        for b in self.blocks:
            t0, t1, _ = b.span(b.P, b.local(p), np.stack([s @ b.A, s[..., 1], s @ b.B], -1))
            out = np.where((t1 > t0) & (t1 > 0), 0, out)
        return out

    def beam(self, d, dist):
        """Share of the dust on the way that the sun reaches, seen from the eye in the directions d: the shadows of the buildings stand in the air."""
        k, whole, out = self.air.den * 1.1, 1 - np.exp(-self.air.den * 1.1 * dist), np.ones(dist.shape)
        for P in self.dark:
            t0, t1, _ = Block.span(P, self.eye, d)
            t0, t1 = np.clip(t0, 0, dist), np.clip(t1, 0, dist)
            out = out * (1 - np.where(t1 > t0, np.exp(-k * t0) - np.exp(-k * t1), 0) / np.maximum(whole, 1e-6))
        return out

    def render(self, az, el, ss=2, far=14000.0, near=12.0):
        """az, el = (first, last) degrees, size = (columns, rows): float picture, top row first."""
        (a0, a1, nc), (e1, e0, nr) = az, el
        nc, nr = nc * ss, nr * ss
        A = np.radians(a0 + (np.arange(nc) + 0.5) / nc * (a1 - a0))
        E = np.radians(e1 + (np.arange(nr) + 0.5) / nr * (e0 - e1))
        out = np.zeros((nr, nc, 3), np.float32)
        R = near * np.exp(np.arange(int(math.log(far / near) / 0.0016)) * 0.0016)
        for c0 in range(0, nc, 512):
            out[:, c0:c0 + 512] = self._strip(A[c0:c0 + 512], E, R)
        return out.reshape(nr // ss, ss, nc // ss, ss, 3).mean((1, 3))

    def _strip(self, A, E, R):
        e, air = self.eye, self.air
        S, C = np.sin(A), np.cos(A)
        H = np.stack([self.ground(e[0] + r * S, e[2] - r * C) for r in R])
        T = (H - e[1]) / R[:, None]
        M = np.maximum.accumulate(T, 0)
        tan = np.tan(E)
        d = np.stack([np.cos(E)[:, None] * S, np.broadcast_to(np.sin(E)[:, None], (len(E), len(A))), -np.cos(E)[:, None] * C], -1)
        K = np.stack([np.searchsorted(M[:, i], tan) for i in range(len(A))], 1)                         # first step whose ground reaches the ray
        hitg = K < len(R)
        k = np.clip(K, 1, len(R) - 1)
        j = np.arange(len(A))[None, :]
        lo, hi = M[k - 1, j], T[k, j]
        f = np.clip((tan[:, None] - lo) / np.maximum(hi - lo, 1e-9), 0, 1)
        r = R[k - 1] + (R[k] - R[k - 1]) * f                                                            # along the ground
        dist = np.where(hitg, r / np.cos(E)[:, None], 1e9)
        nrm, alb, own = np.zeros(d.shape), np.zeros(d.shape), np.zeros(dist.shape, int)
        for i, b in enumerate(self.blocks):
            t, n, q = b.hit(e, d)
            m = t < dist
            if m.any():
                dist = np.where(m, t, dist)
                own[m] = i + 1
                nrm[m], alb[m] = n[m], b.skin(q[m])
        sky = air.sky(d)
        far = dist > 1e8
        p = e + d * np.where(far, 0, dist)[..., None]
        g = (own == 0) & ~far
        lit = np.ones(dist.shape)
        if g.any():
            x, z = p[g][:, 0], p[g][:, 2]
            gu, gv = self.at(self.gx, x, z), self.at(self.gy, x, z)
            dd = dist[g]
            # ripples close by, pushed by the wind
            u, v = (x * self.X[0] + z * self.X[1]), (x * self.Y[0] + z * self.Y[1])
            rip = np.sin(u * 5.2 + 1.4 * np.sin(v * 0.55) + 0.9 * np.sin(v * 0.21 + u * 0.13)) * 0.16 * np.exp(-dd / 60)
            n = np.stack([-(gu + rip) * self.X[0] - gv * self.Y[0], np.ones_like(gu), -(gu + rip) * self.X[1] - gv * self.Y[1]], -1)
            nrm[g] = n / np.linalg.norm(n, axis=-1, keepdims=True)
            tone = self.at(self.h - self.low, x, z) / (self.h.max() * 0.5)
            alb[g] = self.sand * (1 + 0.10 * np.clip(tone, -1, 1))[:, None]
            lit[g] = self.at(self.lit, x, z)
        s = air.sun
        vis = np.where(far, 1, lit * self.seen(p + nrm * 0.3))
        nl = np.clip(nrm @ s, 0, 1)
        up = nrm[..., 1:2] * 0.5 + 0.5
        # light from the sky (brighter where the sun stands) and from the sand
        amb = self.shade * (air.low * 0.62 * up + air.high * 0.4 + self.sand * 0.18 * (1 - up) + air.glow * air.power * 0.20 * np.clip(0.35 + 0.65 * (nrm @ unit([s[0], 0.25, s[2]])), 0, 1)[..., None])
        col = alb * (amb + self.light * (nl * vis)[..., None])
        # grains glitter towards the sun
        h = unit(s)[None, None] - d
        h = h / np.linalg.norm(h, axis=-1, keepdims=True)
        gl = np.clip((nrm * h).sum(-1), 0, 1) ** 26 * (own == 0)
        col = col + self.light * (0.10 * gl * vis)[..., None]
        base, glow = air.veil(d, True)
        dd = np.where(far, 6000.0, dist)
        sun = self.beam(d, dd)
        beam = base * (0.60 + 0.40 * sun)[..., None] + glow * (0.15 + 0.85 * sun)[..., None]
        t = air.through(dist, e[1], p[..., 1])[..., None]
        out = np.where(far[..., None], sky * (beam / (base + glow)), col * t + beam * (1 - t))
        return self._smoke(out, dist, A, E, d, base, glow, sun) if self.smoke else out

    def _smoke(self, out, dist, A, E, d, base, glow, sun):
        """Sand that the wind takes off the crests: wherever the ground ends against something farther away."""
        n = self.veils
        r0, e0, on = np.full(len(A), 1e6), np.zeros(len(A)), np.zeros(len(A), bool)
        for j in range(len(E) - 1, 0, -1):                    # from the bottom of the picture upwards
            a, b = dist[j], dist[j - 1]
            new = (b > a * 1.12) & (a < 2500) & (a > 25)
            r0, e0, on = np.where(new, a, r0), np.where(new, E[j], e0), on | new
            h = np.maximum(E[j - 1] - e0, 0) * r0                          # metres above the crest
            x = A * r0
            k = map_coordinates(n, [(r0 * 0.9 + h * 9) % 256, (x * 1.1 - h * 26) % 1024], order=1, mode='grid-wrap')
            g = map_coordinates(n, [(r0 * 0.31) % 256, (x * 0.35 - h * 8 + 400) % 1024], order=1, mode='grid-wrap')
            o = self.smoke * np.clip(0.1 + 2.0 * k, 0, 1) * np.clip(2.6 * g - 0.1, 0, 1) * np.exp(-h / (1.5 + 3.5 * np.clip(g + 0.2, 0, 1))) * on * (b > r0)
            o = o[:, None] * np.exp(-self.air.den * r0 * 0.5)[:, None]
            out[j - 1] = out[j - 1] * (1 - o) + o * (base[j - 1] * 1.25 + glow[j - 1] * (0.25 + 1.1 * sun[j - 1])[:, None])
        return out


# ------------------------------------------------------------------ sand close by

def ripples(size=512, waves=17, seed=0, spread=2.2, turn=0.0):
    """Tileable wind ripples, 0..1: noise with one wavelength only, so they fork and end like real ones. The wind blows to the azimuth `turn` (0 = up the picture = -z)."""
    rng = np.random.default_rng(seed)
    f = np.fft.fft2(rng.normal(size=(size, size)))
    ky, kx = np.meshgrid(np.fft.fftfreq(size) * size, np.fft.fftfreq(size) * size, indexing='ij')
    t = math.radians(turn)
    along, across = kx * math.sin(t) - ky * math.cos(t), kx * math.cos(t) + ky * math.sin(t)
    f *= np.exp(-((np.abs(along) - waves) / spread) ** 2 - (across / 3.4) ** 2)
    a = np.fft.ifft2(f)
    r, q = np.real(a), np.real(np.fft.ifft2(f * 1j * np.sign(along)))
    ph_, amp = np.arctan2(q, r), np.hypot(r, q)
    amp = np.clip(amp / amp.mean(), 0, 1.4)
    # long back, short steep front
    s = 0.5 + 0.5 * np.sin(ph_ + 0.55 * np.sin(ph_))
    return (0.5 + (s - 0.5) * np.clip(amp, 0.25, 1)).astype(np.float32)


def sand_tile(base, size=512, m=2.0, mean=(0.50, 0.375, 0.24), seed=0, waves=17, high=0.008, qa=80, qn=82, turn=0.0):
    """Tile set of rippled sand, m metres across. Returns its size in bytes."""
    rip = ripples(size, waves, seed, turn=turn)
    big, fine = img.noise(size, 3, seed + 5, 3), img.noise(size, 128, seed + 6, 2)
    h = rip * high + big * 0.004 + fine * 0.00045
    nrm = img.normal_from_height(h, size / m)
    # coarse dark grains gather on the crests
    a = np.array(mean, np.float32) * (1 + 0.10 * big + 0.11 * fine - 0.10 * (rip - 0.5))[..., None]
    a = a * np.stack([1 + 0.02 * big, np.ones_like(big), 1 - 0.05 * big], -1)
    return img.save_set(base, np.clip(a, 0, 1), nrm, np.clip(0.88 - 0.05 * rip, 0, 1), qa, qn)


# ------------------------------------------------------------------ into Blender

def use_world(a, name='SkyLight'):
    """Full circle (el 90 .. -90, azimuth 0 in column 0, clockwise) as light of the scene."""
    import bpy
    from ff import rend
    h, w = a.shape[:2]
    b = np.roll(a, w // 4, 1)[::-1]
    im = bpy.data.images.new(name, w, h, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([b, np.ones((h, w, 1), np.float32)], -1).astype(np.float32).ravel())
    im.update()
    im.pack()
    world = rend.world_color((1, 1, 1), 1.0)
    nt = world.node_tree
    t = nt.nodes.new('ShaderNodeTexEnvironment')
    t.image = im
    nt.links.new(t.outputs[0], [n for n in nt.nodes if n.type == 'BACKGROUND'][0].inputs[0])


def terrain(name, X, Z, Y, mat, turn=0.0, m=2.0, tint=None, **tags):
    """Ground mesh over the corner grid X, Z (rows run along +z, columns along +x). The picture is turned so that ripples lie across a wind blowing to the azimuth `turn`."""
    from ff import geo
    nz, nx = X.shape
    V = np.stack([X, Y, Z], -1).reshape(-1, 3)
    i = np.arange(nz * nx).reshape(nz, nx)
    F = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    o = geo.mesh(name, V, F.tolist(), mat, uv=lie(V, turn, m)[F.ravel()], smooth=180, **tags)
    if tint is not None:
        geo.settint(o, tint)
    return o


def lie(p, turn, m):
    """Place in the picture of ground at the points p: v runs downwind."""
    a = math.radians(turn)
    return np.stack([(p[:, 0] * math.cos(a) + p[:, 2] * math.sin(a)) / m, (p[:, 0] * math.sin(a) - p[:, 2] * math.cos(a)) / m], -1)
