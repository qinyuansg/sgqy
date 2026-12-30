"""Wide sleeve of Ibis. The rig has no joints for cloth that hangs from the arms, so it is hung beforehand: one flat cut settles under its own weight on the posed man
in poses that the game really shows (both arms, the right one mirrored), then one bind shape with one set of skin weights is fitted to all these shapes.
The lower part takes shares of the chest and the collar bone and so stays below the arm, however it is raised.
wide.npz keeps the poses (turns of the joints, way of the hips) and the fitted sleeve. `couriers.py wide` hangs and fits again (needs a stored Ibis for his other clothes)."""
import os
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial.transform import Rotation

from . import body, native, surf, tailor, wear
from .surf import Mesh, Relief, gridfaces, ss, unit, weld

FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wide.npz')
JN = list(body.JOINTS)
UP = [-1 if body.PARENT[j] is None else JN.index(body.PARENT[j]) for j in JN]
FLIP = np.diag([-1.0, 1, 1])
SWAP = [JN.index(j.translate(str.maketrans('LR', 'RL')) if j[-1] in 'LR' or j[:3] in ('skL', 'skR') else j) for j in JN]
FIT = ('armL', 'foreL', 'clavL', 'chest')                                             # joints that may carry the sleeve
NU, NV, T0 = 80, 42, -.34                                                             # columns, rows, start of the tube on the arm (0 shoulder, 1 elbow)
# how much a pose counts: the ones seen most and nearest come first
COUNT = dict(hip=1.0, aim=1.7, aimup=.5, aimdown=.6, run2=1.0, strafe=.5, crouch=.8, slide=.05, climb2=.25, climb3=.25, reload=.5, throw=.3, lobby=1.4, wave=.4, salute=.4, letter=.4)
BOX = np.array([-.95, .42, -.85]), np.array([.40, 1.85, .70])


# ------------------------------------------------------------------ poses

def turns(M, J):
    """Joint matrices (k, 3, 4) -> turns of the joints against their parents (rotation vectors), way of the hips. J = joints in the bind pose"""
    R = M[:, :, :3]
    r = [Rotation.from_matrix(R[i] if p < 0 else R[p].T @ R[i]).as_rotvec() for i, p in enumerate(UP)]
    return np.array(r), M[0, :, :3] @ np.asarray(J[0]) + M[0, :, 3] - np.asarray(J[0])


def matrices(r, root, J, s=1.0):
    """Joint matrices on the way from the bind pose (s = 0) to the pose (1)"""
    Q, P, J = [], [], np.asarray(J, float)
    for i, p in enumerate(UP):
        L = Rotation.from_rotvec(r[i] * s).as_matrix()
        Q.append(L if p < 0 else Q[p] @ L)
        P.append(J[i] + root * s if p < 0 else P[p] + Q[p] @ (J[i] - J[p]))
    Q, P = np.array(Q), np.array(P)
    return np.concatenate([Q, (P - np.einsum('jab,jb->ja', Q, J))[:, :, None]], 2)


def stored(J, names):
    """Joint matrices of some of the stored poses. J = joints in the bind pose"""
    with np.load(FILE) as s:
        k = [str(n) for n in s['names']]
        return [matrices(s['turn'][k.index(n)], s['root'][k.index(n)], J) for n in names]


def mirrored(r, root):
    """The same pose seen in a mirror: the right arm becomes the left one"""
    return r[SWAP] * (1, -1, -1), root * (-1, 1, 1)


def move(M, V, W):
    A = np.einsum('nj,jab->nab', W, M)
    return np.einsum('nab,nb->na', A[:, :, :3], V) + A[:, :, 3]


# ------------------------------------------------------------------ the cut

def cut(fig, nu=NU, nv=NV, top=1.16, front=1.02, back=1.16, corner=.060, deep=(.215, .235, .300, .385, .440), r=(.096, .088, .080, .076, .074)):
    """Flat pattern (across, along) and a first shape on the hanging arm. u = 0 / 1 lowest line, .25 in front, .5 on the arm; the edge is cut back in the bend of the elbow"""
    A, E, _ = fig.limb('L')
    ax, L = unit(E - A), np.linalg.norm(E - A)
    U, V = np.meshgrid(np.arange(nu) / nu, np.linspace(0, 1, nv))
    s, sg = np.abs(U - .5) * 2, np.where(U < .5, 1.0, -1.0)
    kn = np.linspace(0, 1, len(deep))
    H, R = np.interp(V, kn, deep), np.interp(V, kn, r)
    t1 = top + (np.where(sg > 0, front, back) - top) * np.sin(np.clip(s * H / (np.pi * R), 0, 1) * np.pi)
    Y = (t1 - T0) * L * V + corner * s ** 1.7 * V ** 1.5
    up = unit(np.array([0, 1.0, 0]) - ax * ax[1])
    fr = unit(np.cross(ax, up))
    fr = fr if fr[2] < 0 else -fr
    q = s * H
    a, d = np.minimum(q / R, np.pi / 2), np.maximum(q - np.pi * R / 2, 0)
    f = np.clip(d / np.maximum(H - np.pi * R / 2, 1e-6), 0, 1)
    z = np.where(d <= 0, R * np.sin(a), R * (1 - f) ** .9 * (1 - .25 * f) + .010 * np.sin(np.pi * f) + .004)
    h = np.where(d <= 0, R * np.cos(a), 0)
    P = A + ax * (T0 * L + Y)[..., None] + up * h[..., None] + fr * (sg * z)[..., None] - np.array([0, 1.0, 0]) * d[..., None]
    return np.stack([-sg * q, Y], -1), P


def carried(fig, P):
    """Weights at the armhole: shoulder, then the upper arm"""
    A, E, _ = fig.limb('L')
    sh = 1 - ss(-.28, .16, (P - A) @ (E - A) / ((E - A) @ (E - A)))
    return wear.blend(len(P), armL=1 - sh, clavL=sh * .62, chest=sh * .38)


# ------------------------------------------------------------------ hanging it

class Dressed:
    """The man and what he wears besides the sleeves, as distance fields of a pose"""
    LAYERS = (('robe', 'sash', 'scarf_low', 'scarf_top'), ('trousers', 'f1', 'b1', 'hip', 'i0'))

    def __init__(s, fig, parts):
        s.fig, s.sets = fig, []
        for names in s.LAYERS:
            V, F, W, n = [], [], [], 0
            for p in parts:
                if p.name.replace('_r', '') in names:
                    v, f, w = np.asarray(p.low.V, float), np.asarray(p.low.F), np.asarray(p.low.W, float)
                    add, c = [], len(v)
                    for l in tailor.loops(f):                                              # close open ends
                        v, w = np.concatenate([v, v[l].mean(0)[None]]), np.concatenate([w, w[l].mean(0)[None]])
                        add += [[l[(i + 1) % len(l)], l[i], c] for i in range(len(l))]
                        c += 1
                    F.append(np.concatenate([f, np.array(add, int).reshape(-1, 3)]) + n)
                    V.append(v)
                    W.append(w)
                    n += len(v)
            s.sets.append((np.concatenate(V), np.concatenate(F), np.concatenate(W)))

    def fields(s, M, mirror, cell=.012):
        out = []
        for V, F, W in [(s.fig.V, s.fig.F, s.fig.W)] + s.sets:
            if mirror:
                V, F, W = V @ FLIP, F[:, ::-1], W[:, SWAP]
            out.append(native.Mesh(move(M, V, W), F).sdf(cell, lo=BOX[0], hi=BOX[1], band=.07))
        return out


def simulate(fig, on, r, root, mirror, steps=12):
    """Shape of the cut on a pose (rows, columns, 3): the man moves from the bind pose into it while the armhole is held"""
    if mirror:
        r, root = mirrored(r, root)
    flat, P = cut(fig)
    nv, nu = NV, NU
    P1 = np.concatenate([P, P[:, :1]], 1).reshape(-1, 3)
    M = np.concatenate([flat, flat[:, :1] * (-1, 1)], 1)
    h = float(np.sqrt(np.linalg.norm(np.diff(M, axis=1), axis=2).mean() * np.linalg.norm(np.diff(M, axis=0), axis=2).mean()))
    c = tailor.Cloth(h, dens=.34, bend=4e-5)
    ix = c.add(M.reshape(-1, 2), gridfaces(nu + 1, nv), P1).reshape(nv, nu + 1)
    c.sew(ix[:, 0], ix[:, -1])
    hold = ix[:max(2, int(.12 * nv))].ravel()
    Wh, k = carried(fig, P1[hold]), dict(thick=.005, mu=.30, selfr=h * .6, sub=12)
    c.pin(hold)
    c.run(on.fields(matrices(r, root, fig.J, 0), mirror), frames=24, damp=3, vmax=2, **k)
    for i in range(steps):
        T = matrices(r, root, fig.J, (i + 1) / steps)
        D = on.fields(T, mirror)
        c.pin(hold, move(T, P1[hold], Wh))
        c.run(D, frames=5, damp=2, vmax=4, **k)
        c.x[hold] = move(T, P1[hold], Wh)
    c.run(D, frames=50, damp=1.5, vmax=2, **k)
    c.run(D, frames=20, damp=8, vmax=1, **k)
    Q = c.x.reshape(nv, nu + 1, 3)
    return np.concatenate([(Q[:, :1] + Q[:, -1:]) / 2, Q[:, 1:-1]], 1)


# ------------------------------------------------------------------ one shape and one set of weights for all poses

def shares(v):
    """Nearest point with no share below 0 and the sum 1"""
    u = -np.sort(-v, 1)
    s = np.cumsum(u, 1) - 1
    i = np.arange(1, v.shape[1] + 1)
    k = (u - s / i > 0).sum(1)
    return np.maximum(v - (s[np.arange(len(v)), k - 1] / k)[:, None], 0)


def soft(q, s):
    return gaussian_filter(q.reshape(NV, NU, -1), (s, s, 0), mode=('nearest', 'wrap', 'nearest')).reshape(NV * NU, -1)


def fit(fig, Y, M, count, D, rounds=14, clear=10):
    """Y (poses, rows, columns, 3) simulated shapes, M (poses, joints, 3, 4), D distance fields of the poses. Alternates between shape and weights, then frees the shape from the man"""
    P = cut(fig)[1].reshape(-1, 3)
    A, Y, c = M[:, [JN.index(j) for j in FIT]], Y.reshape(len(Y), -1, 3), np.asarray(count) / np.sum(count)
    w0 = carried(fig, P)[:, [JN.index(j) for j in FIT]].astype(float)
    w0 /= w0.sum(1, keepdims=True)
    x, w = P.copy(), w0.copy()
    free = ss(.10, .30, np.repeat(np.linspace(0, 1, NV), NU))[:, None]
    for _ in range(rounds):
        q = np.einsum('nj,kjab->knab', w, A)
        R = q[..., :3]
        H = np.einsum('k,knba,knbc->nac', c, R, R) + .03 * np.eye(3)
        g = np.einsum('k,knba,knb->na', c, R, Y - q[..., 3]) + .03 * soft(x, 1.0)
        x = P * (1 - free) + np.linalg.solve(H, g[..., None])[..., 0] * free
        B = np.einsum('kjab,nb->knja', A[..., :3], x) + A[:, None, :, :, 3]
        G = np.einsum('k,knja,knla->njl', c, B, B) + .02 * np.eye(len(FIT))
        h = np.einsum('k,knja,kna->nj', c, B, Y) + .02 * soft(w, 1.2)
        L = np.linalg.eigvalsh(G)[:, -1][:, None]
        for _ in range(160):
            w = shares(w - (np.einsum('njl,nl->nj', G, w) - h) / L)
        w = w0 * (1 - free) + soft(w, .7) * free
        w /= w.sum(1, keepdims=True)
    q = np.einsum('nj,kjab->knab', w, A)
    R, t = q[..., :3], q[..., 3]
    pose = lambda x: np.einsum('knab,nb->kna', R, x) + t
    I = np.linalg.pinv(R)
    for _ in range(clear):                                                              # smooth moves out of the man and his clothes
        z, S, n = pose(x), np.zeros_like(x), np.zeros(len(x))
        for k in range(len(A)):
            for f, deep, m in ((D[k][0], .05, 1.0), (D[k][1], .03, .6), (D[k][2], .03, .4)):
                d, N = f.at(z[k])
                o = np.clip(.006 - d, 0, deep) * (d > -deep) * m * c[k] ** .5
                S += np.einsum('nab,nb->na', I[k], unit(N) * o[:, None])
                n += (o > 0) * c[k] ** .5
        x = x + soft(S / np.maximum(n, c.min() ** .5)[:, None] * free, 1.6)
    return x, w, np.sqrt(((pose(x) - Y) ** 2).sum(2).mean(1)), pose(x)


def make(fig, parts, log=print):
    """Hang the cut in all stored poses, fit, store"""
    s = np.load(FILE)
    on, Y, M, D, c, K = Dressed(fig, parts), [], [], [], [], []
    for i, n in enumerate(s['names']):
        for mirror in (False, True):
            keep = os.path.join(native.CACHE, 'wide_%s_%d.npy' % (n, mirror))
            if not os.path.exists(keep):
                np.save(keep, simulate(fig, on, s['turn'][i], s['root'][i], mirror))
            r = (s['turn'][i], s['root'][i]) if not mirror else mirrored(s['turn'][i], s['root'][i])
            Y.append(np.load(keep))
            M.append(matrices(*r, fig.J))
            D.append(on.fields(M[-1], mirror))
            c.append(COUNT[str(n)])
            K.append('%s %s' % (n, 'LR'[mirror]))
    x, w, e, _ = fit(fig, np.array(Y), np.array(M), c, D)
    log('sleeve, distance from the hung cloth (cm): ' + ', '.join('%s %.1f' % (k, v * 100) for k, v in zip(K, e)))
    np.savez_compressed(FILE, names=s['names'], turn=s['turn'], root=s['root'], x=x.astype(np.float32), w=w.astype(np.float32))


# ------------------------------------------------------------------ the finished piece

def folds(seed, amp):
    """Folds that fan out from the arm to the edge, drag folds at the armpit, fine creases"""
    f = Relief(1.0, 1.0, .005, wrap=True)
    rng = np.random.default_rng(seed)
    for sg in (1, -1):
        for k, x in enumerate((.10, .16, .225, .30, .37)):
            a, b = .5 + sg * x, .5 + sg * (x + rng.uniform(-.02, .05))
            y0, y1 = rng.uniform(.20, .42), rng.uniform(.95, 1.05)
            f.ridge([(a, y0), ((a + b) / 2 + rng.normal(0, .012), (y0 + y1) / 2), (b, y1)], rng.uniform(.030, .045), amp * rng.uniform(.7, 1.15) * (1 if k % 2 else -1), ends=(.45, .02), side=rng.uniform(-.45, .45))
        f.ridge([(.5 + sg * .42, .10), (.5 + sg * .28, .30), (.5 + sg * .16, .50)], .040, -amp * .8, ends=(.15, .6))
        f.ridge([(.5 + sg * .36, .08), (.5 + sg * .20, .24), (.5 + sg * .06, .40)], .036, amp * .8, ends=(.15, .6), side=.4)
    f.crumple(5, 9, amp * .30, seed + 1, slant=.12)
    f.done(.008)
    return f


def sleeve(fig, nu=160, nv=116, seed=5, amp=.0065, mat='robe'):
    """Left sleeve, detailed, with weights"""
    s = np.load(FILE)
    X, W = s['x'].reshape(NV, NU, 3).astype(float), s['w'].reshape(NV, NU, -1).astype(float)
    flat = cut(fig)[0]
    V, U = np.meshgrid(np.linspace(0, NV - 1, nv), np.arange(nu + 1) / nu * NU, indexing='ij')

    def fine(q):
        q = np.concatenate([q[:, -4:], q, q[:, :4]], 1)
        return np.stack([map_coordinates(q[..., k], [V.ravel(), U.ravel() + 4], order=3, mode='nearest') for k in range(q.shape[-1])], 1)
    P, w = fine(X), np.maximum(fine(W), 0)
    u, v = (np.arange(nu + 1) / nu)[None].repeat(nv, 0).ravel(), np.linspace(0, 1, nv).repeat(nu + 1)
    H = np.interp(v * (NV - 1), np.arange(NV), np.abs(flat[:, 0, 0]))
    along = np.stack([map_coordinates(np.concatenate([flat[..., 1], flat[:, :1, 1]], 1), [V.ravel(), U.ravel()], order=1, mode='nearest')], 1)[:, 0]
    m = Mesh(P, gridfaces(nu + 1, nv), np.stack([(u - .5) * 2 * H, along], 1), 0, mat, {'uv': np.stack([u, v], 1)}, wear.blend(len(P), **{j: w[:, k] for k, j in enumerate(FIT)}))
    m = weld(m, lab=(np.arange(nv)[:, None] * (nu + 1) + np.arange(nu + 1) % nu).ravel())
    A, E, _ = fig.limb('L')
    ax = unit(E - A)
    if (m.normals() * (m.V - A - ax * ((m.V - A) @ ax)[:, None]))[m.a['uv'][:, 1] < .5].sum() < 0:
        m.flip()
    f, (u, v) = folds(seed, amp), m.a['uv'].T
    k = np.abs(u - .5)
    return surf.push(m, f.at(u, v) * ss(.10, .30, v) * (.35 + .65 * ss(.02, .10, k)) * (1 - .85 * ss(.44, .5, k)))


def light(m, tris, inner='sleeve_in', thick=.003, deep=.13):
    """Light version of the plain sleeve: outer face, and from `deep` on a lining on the same triangles, so that the two can never cross; they meet at the edge"""
    e = tailor.border(m.F)
    v = m.a['uv'][:, 1]
    near = native.Mesh(m.V, m.F)
    edge = np.zeros(len(m.V))
    edge[np.unique(e)] = 1
    lo = surf.light(m, tris, weight=.25 + .10 * (v > .9) + .20 * edge)
    _, t, uv = near.near(lo.V, .05)
    b = np.concatenate([1 - uv.sum(1, keepdims=True), uv], 1)
    lo.a['uv'] = np.stack([np.zeros(len(lo.V)), (v[m.F[t]] * b).sum(1)], 1)
    rim = np.unique(tailor.border(lo.F))
    h = np.full(len(lo.V), thick)
    h[rim] = 0
    k = (lo.a['uv'][:, 1][lo.F] > deep).all(1)
    F = lo.F[k]
    n, N = len(lo.V), lo.normals()
    use, G = np.unique(F, return_inverse=True)
    r = Mesh(np.concatenate([lo.V, (lo.V - N * h[:, None])[use]]), np.concatenate([lo.F, G.reshape(-1, 3)[:, ::-1] + n]), np.concatenate([lo.m, lo.m[k][:, ::-1]]),
             np.concatenate([lo.chart, lo.chart[k] + int(lo.chart.max()) + 1]), np.concatenate([lo.mat, np.full(len(F), inner, object)]))
    return r
