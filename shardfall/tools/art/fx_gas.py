"""Small gas solver and volume light transport for the effect atlases (pure numpy / scipy, deterministic).

Gas:    incompressible flow on a periodic grid (spectral pressure projection, MacCormack advection, vorticity confinement,
        buoyancy, prescribed expansion) that carries millions of tracer points. Tracers have no numerical diffusion, so
        filaments stay as crisp as in a photograph of real smoke.
sixway: light transport through the tracer density for light from the right, left, top, bottom, back and front:
        exact single scattering plus multiple scattering solved with discrete ordinates (26 directions). No Monte Carlo noise.

Axes: x right, y up, z towards the viewer; arrays are [x, y, z]. The box is 1 unit wide.
"""
import math
import os

import numpy as np
from scipy import fft as sfft
from scipy.ndimage import gaussian_filter, map_coordinates

WORK = int(os.environ.get('FF_THREADS', '2'))
F = np.float32


def samp(a, p):
    """Trilinear lookup in a periodic grid, p = (3, n) in grid units."""
    return map_coordinates(a, p, order=1, mode='grid-wrap', prefilter=False)


def turbulence(n, seed, k0=2.0, k1=24.0, slope=-5 / 3):
    """Divergence-free random velocity with a Kolmogorov-like spectrum, rms 1."""
    rng = np.random.default_rng(seed)
    k = np.meshgrid(sfft.fftfreq(n, 1 / n), sfft.fftfreq(n, 1 / n), sfft.rfftfreq(n, 1 / n), indexing='ij')
    kk = np.sqrt(k[0] ** 2 + k[1] ** 2 + k[2] ** 2)
    kk[0, 0, 0] = 1
    amp = np.where((kk >= k0 * 0.7) & (kk <= k1), kk ** ((slope - 2) / 2), 0)
    h = [sfft.rfftn(rng.standard_normal((n, n, n)).astype(F), workers=WORK) * amp for _ in range(3)]
    d = (k[0] * h[0] + k[1] * h[1] + k[2] * h[2]) / kk ** 2
    u = np.stack([sfft.irfftn(h[i] - k[i] * d, s=(n, n, n), workers=WORK).astype(F) for i in range(3)])
    return u / math.sqrt(float((u ** 2).sum(0).mean()))


class Gas:
    def __init__(self, n=88):
        self.n = n
        self.u = np.zeros((3, n, n, n), F)
        self.T = np.zeros((n, n, n), F)                        # temperature above the air around it
        self.X = np.stack(np.meshgrid(*[np.arange(n, dtype=F)] * 3, indexing='ij'))
        self.C = (self.X + 0.5) / n                             # cell centres 0..1
        k = np.meshgrid(sfft.fftfreq(n), sfft.fftfreq(n), sfft.rfftfreq(n), indexing='ij')
        self.k = [np.sin(2 * np.pi * c).astype(F) for c in k]   # central differences, so the projection fits the grid
        self.k2 = sum(c * c for c in self.k)
        self.k2[self.k2 < 1e-6] = 1
        self.p = np.zeros((3, 0), F)
        self.w = np.zeros(0, F)
        self.t = 0.0
        self.floor = False

    def ball(self, c, r, soft=0.35):
        """Soft sphere mask around c (0..1), radius r"""
        d = np.sqrt(sum((self.C[i] - c[i]) ** 2 for i in range(3)))
        return np.clip((r - d) / (r * soft) + 0.5, 0, 1).astype(F)

    def seed(self, n, fn, w=1.0):
        """Add n tracers at fn(n) -> (3, n) box coordinates"""
        q = np.asarray(fn(n), F) * self.n - 0.5
        self.p = np.concatenate([self.p, q], 1)
        self.w = np.concatenate([self.w, np.full(q.shape[1], w, F)])

    def project(self, q=None):
        """Remove the divergence, or set it to q (expanding gas)."""
        n = self.n
        h = [sfft.rfftn(self.u[i], workers=WORK) for i in range(3)]
        d = 1j * (self.k[0] * h[0] + self.k[1] * h[1] + self.k[2] * h[2])
        if q is not None:
            d = d - sfft.rfftn((q - q.mean()) / n, workers=WORK)
        d /= self.k2
        for i in range(3):
            self.u[i] = sfft.irfftn(h[i] + 1j * self.k[i] * d, s=(n, n, n), workers=WORK)

    def confine(self, eps, dt):
        """Give back the small eddies that the advection smears out."""
        u, g = self.u, lambda a, ax: 0.5 * (np.roll(a, -1, ax) - np.roll(a, 1, ax))
        w = np.stack([g(u[2], 1) - g(u[1], 2), g(u[0], 2) - g(u[2], 0), g(u[1], 0) - g(u[0], 1)])
        m = np.sqrt((w ** 2).sum(0)) + 1e-6
        N = np.stack([g(m, 0), g(m, 1), g(m, 2)])
        N /= np.sqrt((N ** 2).sum(0)) + 1e-6
        self.u += (eps * dt * self.n) * np.stack([N[1] * w[2] - N[2] * w[1], N[2] * w[0] - N[0] * w[2], N[0] * w[1] - N[1] * w[0]])

    def advect(self, a, dt):
        """MacCormack: second order, limited by the values around the departure point."""
        s = dt * self.n
        back = (self.X - s * self.u).reshape(3, -1)
        fwd = (self.X + s * self.u).reshape(3, -1)
        a1 = samp(a, back).reshape(a.shape)
        a0 = samp(a1, fwd).reshape(a.shape)
        b = a1 + 0.5 * (a - a0)
        bad = np.abs(b - a1) > 0.6 * (np.abs(a1) + 0.05 * float(np.abs(a).max()))
        return np.where(bad, a1, b).astype(F)

    def step(self, dt, buoy=0.0, eps=0.0, cool=0.0, drag=0.0, expand=None, fine=None, fine_amp=0.0):
        """fine = (3, m, m, m) turbulence below the grid scale that only the tracers feel, scaled by the local speed"""
        n = self.n
        new = [self.advect(self.u[i], dt) for i in range(3)]
        self.T = self.advect(self.T, dt) * math.exp(-cool * dt)
        self.u = np.stack(new) * math.exp(-drag * dt)
        self.u[1] += (buoy * dt) * self.T
        if eps:
            self.confine(eps, dt)
        if self.floor:                                          # mirror plane at y = 0.5: gas slides along it
            m = self.u[:, :, ::-1]
            self.u[0], self.u[1], self.u[2] = (self.u[0] + m[0]) / 2, (self.u[1] - m[1]) / 2, (self.u[2] + m[2]) / 2
        self.project(expand)
        p, s = self.p, dt * n
        if p.shape[1]:
            v1 = np.stack([samp(self.u[i], p) for i in range(3)])
            q = p + 0.5 * s * v1
            v = np.stack([samp(self.u[i], q) for i in range(3)])
            if fine is not None:
                m = fine.shape[1]
                sp = np.sqrt((v ** 2).sum(0)) + 0.02
                pf = q * (m / n * 2.0) + np.array([[13.1], [7.7], [3.3]], F) * self.t * 9
                v += np.stack([samp(fine[i], pf) for i in range(3)]) * (fine_amp * sp)
            self.p = (p + s * v).astype(F)
        self.t += dt

    def density(self, res, blur=0.6, y0=0.0, y1=1.0, zoom=1.0, c=(0.5, 0.5, 0.5)):
        """Tracer density on a res^3 grid that shows the box region around c with side 1 / zoom."""
        q = ((self.p + 0.5) / self.n - np.array(c, F)[:, None]) * zoom + 0.5
        q = q * res - 0.5
        i = np.floor(q).astype(np.int32)
        f = (q - i).astype(F)
        out = np.zeros(res ** 3, F)
        for a in range(8):
            o = [(a >> b) & 1 for b in range(3)]
            j = [i[b] + o[b] for b in range(3)]
            ok = np.ones(i.shape[1], bool)
            for b in range(3):
                ok &= (j[b] >= 0) & (j[b] < res)
            w = self.w.copy()
            for b in range(3):
                w *= f[b] if o[b] else 1 - f[b]
            out += np.bincount(((j[0] * res + j[1]) * res + j[2])[ok], w[ok], res ** 3).astype(F)
        d = out.reshape(res, res, res)
        if not blur:
            return d
        # thin veils hold few tracers per cell: smooth them more than the dense parts
        near, wide = gaussian_filter(d, blur), gaussian_filter(d, blur * 3)
        k = np.clip(wide / max(float(np.percentile(wide[wide > 1e-4], 80)), 1e-6), 0, 1) ** 0.7
        return near * k + wide * (1 - k)


# ------------------------------------------------------------------ light

DIRS = [(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z]
QUAD = {1: 1 / 21, 2: 4 / 105, 3: 9 / 280}                      # Lebedev weights: axes, edges, corners


def _sweep(J, ext, d):
    """Radiance travelling along direction d through sources J with extinction ext per voxel."""
    ax = [i for i in range(3) if d[i]][0]
    J, E = np.moveaxis(J, ax, 0), np.moveaxis(ext, ax, 0)
    o = [d[i] for i in range(3) if i != ax]
    ln = math.sqrt(sum(abs(v) for v in d))
    T = np.exp(-E * ln)
    out = np.empty_like(J)
    n = J.shape[0]
    I = np.zeros_like(J[0])
    for i in (range(n) if d[ax] > 0 else range(n - 1, -1, -1)):
        if o[0] or o[1]:
            K = np.zeros_like(I)
            a, b = o
            K[max(a, 0):I.shape[0] + min(a, 0), max(b, 0):I.shape[1] + min(b, 0)] = I[max(-a, 0):I.shape[0] + min(-a, 0), max(-b, 0):I.shape[1] + min(-b, 0)]
            I = K
        I = I * T[i] + J[i] * (1 - T[i])
        out[i] = I
    return np.moveaxis(out, 0, ax)


def hg(c, g):
    return (1 - g * g) / (4 * math.pi * (1 + g * g - 2 * g * c) ** 1.5)


def _down(a, k):
    n = a.shape[0] // k
    return a.reshape(n, k, n, k, n, k).mean((1, 3, 5))


def _up(a, k):
    from scipy.ndimage import zoom
    return zoom(a, k, order=1, mode='nearest', grid_mode=True)


LIGHTS = {'right': (1, 0, 0), 'left': (-1, 0, 0), 'top': (0, 1, 0), 'bottom': (0, -1, 0), 'front': (0, 0, 1), 'back': (0, 0, -1)}


def sixway(rho, tau=6.0, albedo=0.97, g=0.45, iters=22, half=2, lights=tuple(LIGHTS), bits=None):
    """rho: density [x, y, z] (z towards the viewer). tau: optical depth through the 99.5th percentile column.
    Returns {name: (h, w) image, 'alpha': opacity}. Images are radiance (premultiplied, over black) relative to a white matte
    wall that faces the light. bits = extinction of small opaque bodies in the cloud (grains, clumps), which reflect like matte balls."""
    col = rho.sum(2)
    ext = rho * (tau / max(np.percentile(col[col > 0], 99.5), 1e-6))
    share = 0.0
    if bits is not None:
        ext = ext + bits
        share = bits / (ext + 1e-6)
    # full extinction for opacity and single scattering, reduced extinction for the diffuse part (similarity rule)
    def view(e):
        od = np.cumsum(e[:, :, ::-1], 2)[:, :, ::-1]
        return np.exp(-(od - e)) * (1 - np.exp(-e)), od[:, :, 0]
    W, od = view(ext)
    out = {'alpha': (1 - np.exp(-od)).T[::-1]}
    er = _down(ext, half) * (1 - g)
    Wr, _ = view(ext * (1 - g))
    e2 = er * half
    a2 = albedo * (1 - g) / (1 - albedo * g)
    E = math.pi                                                 # irradiance of a light that makes a white wall read 1
    for name in lights:
        s = LIGHTS[name]
        ax = [i for i in range(3) if s[i]][0]
        fl = (lambda a: np.flip(a, ax)) if s[ax] > 0 else (lambda a: a)
        def beam(e):
            c = np.cumsum(fl(e), ax)
            return np.exp(-(fl(c) - e * 0.5))                   # light that arrives unscattered
        J0 = a2 * beam(e2) * E / (4 * math.pi)
        J = J0.copy()
        for _ in range(iters):
            phi = np.zeros_like(J)
            for d in DIRS:
                phi += QUAD[sum(abs(v) for v in d)] * _sweep(J, e2, d)
            Jn = J0 + a2 * phi
            done = float(np.abs(Jn - J).max()) < 0.003
            J = Jn
            if done:
                break
        c = -s[2]                                               # cosine between the light's travel and the way to the viewer
        # first bounce with the real phase function, averaged over a cone so that the forward peak stays usable off axis
        ph = 0.5 * hg(c, g) + 0.5 * hg(c * 0.7, g)
        shot = W * beam(ext)
        ball = {0: 0.42, 1: 0.70, -1: 0.05}[int(round(-c))]     # matte ball lit from the side, the front, behind
        img = (shot * (1 - share)).sum(2) * (albedo * ph * E) + (shot * share).sum(2) * ball * albedo + (Wr * _up(J - J0, half)).sum(2)
        out[name] = img.T[::-1]
    return out
