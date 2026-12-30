"""Python side of native.c (compiled once with the system C compiler, cached outside the repository)."""
import ctypes as C, hashlib, os, subprocess, tempfile
import numpy as np

TMP = os.environ.get('FF_COUR') or os.path.join(tempfile.gettempdir(), 'couriers')
CACHE = os.path.join(TMP, 'cache')
THREADS = int(os.environ.get('FF_THREADS', '2'))
_lib = None


def lib():
    global _lib
    if _lib is None:
        os.makedirs(CACHE, exist_ok=True)
        src = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'native.c')
        so = os.path.join(CACHE, 'native-%s.so' % hashlib.md5(open(src, 'rb').read()).hexdigest()[:10])
        if not os.path.exists(so):
            t = tempfile.mktemp(suffix='.so', dir=CACHE)
            subprocess.run([os.environ.get('CC', 'cc'), '-O3', '-march=native', '-ffast-math', '-fno-finite-math-only', '-fopenmp', '-shared', '-fPIC', src, '-o', t, '-lm'], check=True)
            os.replace(t, so)
        os.environ.setdefault('OMP_NUM_THREADS', str(THREADS))
        _lib = C.CDLL(so)
        _lib.mesh_new.restype = C.c_void_p
    return _lib


def _f(a):
    return np.ascontiguousarray(a, np.float32)


def _i(a):
    return np.ascontiguousarray(a, np.int32)


def _p(a):
    return a.ctypes.data_as(C.c_void_p)


class Mesh:
    """Triangle soup with fast queries. F may contain only triangles."""

    def __init__(self, V, F):
        self.V, self.F = _f(V).reshape(-1, 3), _i(F).reshape(-1, 3)
        self.h = C.c_void_p(lib().mesh_new(_p(self.V), len(self.V), _p(self.F), len(self.F)))
        a, b, c = (self.V[self.F[:, k]] for k in range(3))
        n = np.cross(b - a, c - a)
        self.N = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20)

    def __del__(self):
        try:
            lib().mesh_free(self.h)
        except Exception:
            pass

    def ray(self, o, d, t1=1e9, t0=0.0, face=0):
        """nearest hit: (t or -1, triangle or -1, (u, v))"""
        o, d = _f(o).reshape(-1, 3), _f(d).reshape(-1, 3)
        n = len(o)
        t, tri, uv = np.empty(n, np.float32), np.empty(n, np.int32), np.empty((n, 2), np.float32)
        t1 = _f(np.broadcast_to(np.asarray(t1, np.float32), (n,)))
        lib().mesh_ray(self.h, n, _p(o), _p(d), C.c_float(t0), _p(t1), int(face), _p(t), _p(tri), _p(uv))
        return t, tri, uv

    def ao(self, p, n, rays=64, dist=0.12, bias=0.0015):
        p, n = _f(p).reshape(-1, 3), _f(n).reshape(-1, 3)
        out = np.empty(len(p), np.float32)
        lib().mesh_ao(self.h, len(p), _p(p), _p(n), int(rays), C.c_float(dist), C.c_float(bias), _p(out))
        return out

    def near(self, p, maxd=1.0):
        """(distance, triangle or -1, (u, v))"""
        p = _f(p).reshape(-1, 3)
        n = len(p)
        d, tri, uv = np.empty(n, np.float32), np.empty(n, np.int32), np.empty((n, 2), np.float32)
        lib().mesh_near(self.h, n, _p(p), C.c_float(maxd), _p(d), _p(tri), _p(uv))
        return d, tri, uv

    def lerp(self, tri, uv, A, per_corner=False):
        """Interpolate vertex values A (or corner values (nf, 3, ...)) at hits"""
        A = np.asarray(A)
        k = A[tri] if per_corner else A[self.F[tri]]
        w = np.stack([1 - uv[:, 0] - uv[:, 1], uv[:, 0], uv[:, 1]], 1)
        return np.einsum('ij,ij...->i...', w, k)

    def winding(self, p):
        p = _f(p).reshape(-1, 3)
        w = np.empty(len(p), np.float32)
        lib().mesh_winding(self.h, len(p), _p(p), _p(w))
        return w

    def sdf(self, cell=0.007, pad=0.06, band=0.08, lo=None, hi=None):
        lo = self.V.min(0) - pad if lo is None else np.asarray(lo, float)
        hi = self.V.max(0) + pad if hi is None else np.asarray(hi, float)
        n = _i(np.ceil((hi - lo) / cell).astype(int) + 1)
        g = np.empty(int(np.prod(n.astype(np.int64))), np.float32)
        o = _f(lo)
        lib().mesh_sdf(self.h, _p(o), C.c_float(cell), _p(n), C.c_float(band), _p(g))
        return Sdf(o, cell, n, g)


class Sdf:
    """Signed distance on a grid; negative inside."""

    def __init__(self, o, cell, n, g):
        self.o, self.cell, self.n, self.g = _f(o), float(cell), _i(n), _f(g)

    def at(self, p):
        p = _f(p).reshape(-1, 3)
        d, g = np.empty(len(p), np.float32), np.zeros((len(p), 3), np.float32)
        lib().sdf_sample(_p(self.g), _p(self.o), C.c_float(self.cell), _p(self.n), len(p), _p(p), _p(d), _p(g))
        return d, g


class Cfg(C.Structure):
    _fields_ = [(n, C.c_int) for n in 'nv ne nb nt npin frames sub selfon nsdf nf collide_every'.split()] + \
               [(n, C.c_float) for n in 'dt gx gy gz damp thick mu selfr selfmu wx wy wz drag vmax'.split()]


def cloth(x, v, w, e, L, ec, b, br, bc, t, tl, pin, pt0, pt1, pc, sdfs, tk, rx, tri, frames=60, sub=16, dt=1 / 60, g=(0, -9.81, 0), damp=0.6,
          thick=0.004, mu=0.35, selfr=0.0, selfmu=0.2, wind=(0, 0, 0), drag=0.0, vmax=4.0):
    """See native.c. Returns new (x, v)."""
    x, v = _f(x).copy(), _f(v).copy()
    w, e, L, ec = _f(w), _i(e).reshape(-1, 2), _f(L), _f(ec).reshape(-1, 2)
    b, br, bc = _i(b).reshape(-1, 4), _f(br), _f(bc)
    t, tl = _i(t).reshape(-1, 2), _f(tl)
    pin, pt0, pt1, pc = _i(pin), _f(pt0).reshape(-1, 3), _f(pt1).reshape(-1, 3), _f(pc)
    tk, rx, tri = _f(tk), _f(rx), _i(tri).reshape(-1, 3)
    c = Cfg(len(x), len(e), len(b), len(t), len(pin), frames, sub, int(selfr > 0), len(sdfs), len(tri), 1, dt, g[0], g[1], g[2], damp, thick, mu, selfr, selfmu,
            wind[0], wind[1], wind[2], drag, vmax)
    ptr = (C.c_void_p * max(1, len(sdfs)))(*[s.g.ctypes.data for s in sdfs])
    so = _f(np.concatenate([s.o for s in sdfs]) if sdfs else np.zeros(3))
    sc = _f([s.cell for s in sdfs] or [1])
    sn = _i(np.concatenate([s.n for s in sdfs]) if sdfs else np.zeros(3))
    bad = lib().cloth(C.byref(c), _p(x), _p(v), _p(w), _p(e), _p(L), _p(ec), _p(b), _p(br), _p(bc), _p(t), _p(tl), _p(pin), _p(pt0), _p(pt1), _p(pc),
                      ptr, _p(so), _p(sc), _p(sn), _p(tk), _p(rx), _p(tri))
    if bad:
        raise RuntimeError('cloth simulation became unstable')
    return x, v


def raster(uv, W, H):
    """uv (nt, 3, 2) in 0..1 with v down: (triangle or -1 (H, W), bary (H, W, 2))"""
    uv = _f(uv).reshape(-1, 6)
    tri, bary = np.empty((H, W), np.int32), np.zeros((H, W, 2), np.float32)
    lib().raster(len(uv), _p(uv), int(W), int(H), _p(tri), _p(bary))
    return tri, bary
