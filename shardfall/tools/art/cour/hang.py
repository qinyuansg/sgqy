"""Cloth hung by simulation: sleeves and trouser legs are cut as tubes with surplus length and width, held at both ends, settle under their own weight round the
posed body and are then carried back into the bind pose (inverse of the skinning), so that the skin shows exactly these folds when the limb takes that pose."""
import numpy as np

from . import body, native, pose, surf, tailor
from .surf import Mesh, gridfaces, weld


def rig_of(fig):
    return pose.Rig(body.JOINTS, [body.PARENT[j] for j in body.JOINTS], fig.J)


def back(rig, V, W, turns, root=(0, 0, 0)):
    """Posed points -> bind pose, with the same weights that posed them"""
    R, P = rig.world(turns, root)
    A = np.einsum('nj,jab->nab', W, R)
    b = W @ (P - np.einsum('jab,jb->ja', R, rig.pos))
    return np.linalg.solve(A, (V - b)[:, :, None])[:, :, 0]


def tube(fig, X0, W, width, length, mat, turns=None, root=(0, 0, 0), extra=(), bend=4e-5, dens=.34, frames=70, sub=14, grow=(.80, .90, 1.0), thick=.0045, seed=1, noise=.0012, wind=(0, 0, 0),
         drag=0.0, mu=.35, hold=None, clear=0.0):
    """X0 (rows, columns, 3) closed rings in the bind pose, first and last row are held; W (rows * columns, joints); width = girth of the cloth along the rows,
    length = length of the cloth along the rows' direction (number, or array of the distances between rows). Returns a Mesh in the bind pose with W, flat coordinates = the pattern.
    clear = extra distance to the body per row (a bracer or a boot that lies under the cloth there)."""
    ny, nx = X0.shape[:2]
    rig = rig_of(fig)
    turns = turns or {}
    X = rig.move(X0.reshape(-1, 3), W, turns, root).reshape(ny, nx, 3)
    B = rig.move(fig.V, fig.W, turns, root)
    sd = [native.Mesh(B, fig.F).sdf(cell=.007, pad=.05, band=.08)] + list(extra)
    width = np.broadcast_to(np.asarray(width, float), (ny,))
    dy = np.full(ny - 1, length / (ny - 1)) if np.isscalar(length) else np.asarray(length, float)
    y = np.concatenate([[0], np.cumsum(dy)])
    u = np.arange(nx + 1) / nx
    M = np.stack([(u[None] - .5) * width[:, None], np.broadcast_to(y[:, None], (ny, nx + 1))], -1)
    F = gridfaces(nx + 1, ny)
    rng = np.random.default_rng(seed)
    P = np.concatenate([X, X[:, :1]], 1)
    N = np.zeros_like(P)
    N[:, :-1] = P[:, :-1] - X.mean(1)[:, None]
    n = rng.normal(0, 1, (ny, nx))
    for _ in range(4):
        n = (n + np.roll(n, 1, 1) + np.roll(n, -1, 1) + np.roll(n, 1, 0) + np.roll(n, -1, 0)) / 5
    n = n / n.std() * noise
    n[0] = n[-1] = 0
    P[:, :-1] += surf.unit(N[:, :-1]) * n[:, :, None]
    P[:, -1] = P[:, 0]
    h = float(np.sqrt(width.mean() / nx * dy.mean()))
    c = tailor.Cloth(h, dens=dens, bend=bend)
    ix = c.add(M.reshape(-1, 2), F, P.reshape(-1, 3)).reshape(ny, nx + 1)
    c.sew(ix[:, 0], ix[:, -1])
    c.pin(np.concatenate([ix[0], ix[-1]]) if hold is None else ix[hold].ravel())
    c.tk = np.repeat(np.broadcast_to(np.asarray(clear, float), (ny,)), nx + 1)
    full = c.m.copy()
    k = dict(thick=thick, mu=mu, selfr=h * .75, wind=wind, drag=drag)
    for g in grow:                                                                       # let the surplus grow, so that it buckles gently
        c.m = full * g
        c.run(sd, frames=10, sub=sub, damp=4.0, vmax=1.5, **k)
    c.m = full
    c.run(sd, frames=frames, sub=sub, damp=1.2, vmax=2.0, **k)
    c.run(sd, frames=18, sub=sub, damp=9.0, vmax=1.0, **k)
    Q = c.x.reshape(ny, nx + 1, 3)
    Q = np.concatenate([(Q[:, :1] + Q[:, -1:]) / 2, Q[:, 1:-1]], 1)
    V = back(rig, Q.reshape(-1, 3), W, turns, root).reshape(ny, nx, 3)
    V = np.concatenate([V, V[:, :1]], 1).reshape(-1, 3)
    v = y / y[-1]
    a = {'uv': np.stack([np.tile(u, ny), np.repeat(v, nx + 1)], 1)}
    ww = np.concatenate([W.reshape(ny, nx, -1), W.reshape(ny, nx, -1)[:, :1]], 1).reshape(ny * (nx + 1), -1)
    m = Mesh(V, F, M.reshape(-1, 2), 0, mat, a, ww)
    m = weld(m, lab=(np.arange(ny)[:, None] * (nx + 1) + np.arange(nx + 1) % nx).ravel())
    ctr = X0.mean(1)[np.round(m.a['uv'][:, 1] * 0 + np.arange(len(m.V)) // nx).astype(int)]
    if (m.normals() * (m.V - ctr)).sum() < 0:
        m.flip()
    return m


def rings(m, nx):
    """Welded sheet with nx columns -> (rows, columns, 3)"""
    return m.V.reshape(-1, nx, 3)


def follow(src):
    """Weights of the simulated piece for a light mesh made from it"""
    def f(m):
        _, t, uv = native.Mesh(src.V, src.F).near(m.V, .2)
        b = np.concatenate([1 - uv.sum(1, keepdims=True), uv], 1)
        w = (src.W[src.F[t]] * b[:, :, None]).sum(1)
        return w / w.sum(1, keepdims=True)
    return f
