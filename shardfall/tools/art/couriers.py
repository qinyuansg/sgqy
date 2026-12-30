"""The two couriers Ibis and Hart, their first-person arms and the pictures of the free scarf tails.

    couriers.py ibis hart hands_ibis hands_hart scarf [size=1024] [ss=2] [ka=] [kn=] [reuse=1] [bake=0|1|2] [stop=1]     build, bake, export below minigame/sub/core
    couriers.py body                                                                               the base body again from its sources
    couriers.py wide                                                                               the wide sleeves of Ibis hung and fitted again (needs a stored Ibis)

Pictures for checks: cour/looks.py

Run with the Python that has bpy. Sources: MakeHuman base mesh (CC0), everything else is sculpted here.
"""
import os, pickle, sys, tempfile, time

os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
os.environ.setdefault('OMP_WAIT_POLICY', 'passive')
os.environ.setdefault('OMP_NUM_THREADS', os.environ.get('FF_THREADS', '3'))

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ.setdefault('FF_TMP', os.environ.get('COURIERS_TMP') or tempfile.gettempdir())
import numpy as np                                                                     # noqa: E402
from cour import bakery, body, native, wear                                            # noqa: E402
from ff import mat                                                                     # noqa: E402

GAME = os.path.normpath(os.path.join(HERE, '..', '..'))
mat.OUT = os.environ.get('COURIERS_OUT') or os.path.join(GAME, 'minigame')


def frame(j, p, q=(0, 0, 0, 1)):
    return {'j': int(j), 'p': [round(float(x), 5) for x in p], 'q': [round(float(x), 6) for x in q]}


def sockets(fig, mod):
    """Named frames {name: {j: joint index, p: position in the bind pose, q: rotation x y z w}}"""
    j = body.JOINTS.index
    a = getattr(mod, 'SCARFJOINT', 'chest')
    s = {'head': frame(j('head'), (0, 1.72, -.03)), 'chest': frame(j('chest'), (0, 1.33, -.13)), 'back': frame(j('chest'), (0, 1.36, .150)),
         'scarfA': frame(j(a), mod.SCARF[0]), 'scarfB': frame(j(a), mod.SCARF[1])}
    for k, (n, p, q) in grips(fig).items():
        s[k] = frame(j(n), p, q)
    return s


def grips(fig):
    from scipy.spatial.transform import Rotation
    out = {}
    for s in 'LR':
        P, Q = palm(fig, s)
        out['grip' + s] = ('hand' + s, P, Rotation.from_matrix(Q).as_quat())
    return out


def palm(fig, s):
    """Centre of the closed hand and the axes of a held gun in the bind pose: -z along the forearm, y towards the thumb side"""
    W, H = fig.j['hand' + s], fig.H
    k = np.mean([np.asarray(H['finger%d-1.L' % i]) for i in (2, 3, 4, 5)], 0)
    if s == 'R':
        k = k * (-1, 1, 1)
    th = np.asarray(H['finger1-2.L']) * ((1, 1, 1) if s == 'L' else (-1, 1, 1))
    f = bakery.unit(W - fig.j['fore' + s])
    n = np.array([1.0 if s == 'L' else -1.0, -.8, 0])                                  # palm normal (towards the thigh)
    z = -f
    y = th - W
    y = bakery.unit(y - z * (y @ z))
    # y must be the thumb side but square to the palm
    n = bakery.unit(n - z * (n @ z))
    y2 = bakery.unit(np.cross(n, z) * np.sign(np.cross(n, z) @ y))
    x = np.cross(y2, z)
    P = W + (k - W) * .72 + n * .030
    return P, np.stack([x, y2, z], 1)


def figure():
    keep = os.path.join(native.CACHE, 'figure.pkl')
    src = [os.path.join(HERE, 'cour', n) for n in ('body.py', 'wear.py', 'body.npz')]
    if os.path.exists(keep) and os.path.getmtime(keep) > max(os.path.getmtime(p) for p in src[::2]):
        return pickle.load(open(keep, 'rb')).ready()
    f = wear.Figure()
    m, f.mesh = f.mesh, None
    pickle.dump(f, open(keep, 'wb'))
    f.mesh = m
    return f


def stored(name, build, size, reuse, **ao):
    """Geometry with vertex occlusion and texture layout, from the cache if reuse"""
    from cour import hands
    keep = os.path.join(native.CACHE, name + '_parts.pkl')
    if reuse and os.path.exists(keep):
        parts, arm = pickle.load(open(keep, 'rb'))
        bakery.SIDES = hands.NAMES if arm else body.JOINTS
        return parts, arm
    t0 = time.time()
    r = build()
    parts, arm = r if isinstance(r, tuple) else (r, None)
    if arm:
        arm.mesh = None
    bakery.log('%s: %d parts, %d triangles in %.0f s' % (name, len(parts), sum(len(p.low.F) for p in parts), time.time() - t0))
    bakery.log('  ' + ' '.join('%s:%d' % (p.name, len(p.low.F)) for p in parts if not p.share))
    bakery.vertex_ao(parts, **ao)
    bakery.pack(parts, size)
    pickle.dump((parts, arm), open(keep + '.tmp', 'wb'))
    os.replace(keep + '.tmp', keep)
    return parts, arm


def pictures(base, bake, ka, kn, fn):
    """bake=1: new pictures from fn(); 2: encode the stored ones again; 0: leave the files. ka, kn = thousand bytes of the colour and the normal picture"""
    keep = os.path.join(native.CACHE, base.replace('/', '_') + '_maps.npz')
    if bake == 1:
        t = fn()
        np.savez(keep, **{k: np.asarray(v, np.float16) for k, v in t.items() if k != 'mask'})
    elif bake == 2:
        t = {k: v.astype(np.float32) for k, v in np.load(keep).items()}
    if bake:
        bakery.finish(base, t, ka, kn)


def behind(fig, mod, parts, wide=.11, apart=0.0, room=None):
    """How far the robe stands out behind, for the cloth of the game: z at the hips, at the second robe joints, at the hem; height of the hem.
    The free tails lie there on round shapes (cloth.js, radius 15 cm above, 12 cm below): these are moved out until they cover the robe so far (wide) to either side.
    apart = two shapes side by side, so far from the middle; a single one cannot carry a broad tail that hangs beside the middle.
    room = not further out than this behind the outline of the body (its middle 20 cm): the game takes the entry `back` for that outline"""
    names, hem = mod.ROBE
    b = np.random.default_rng(0).dirichlet((1, 1, 1), 60)
    P = np.concatenate([np.einsum('kc,fcx->fkx', b, p.low.V[p.low.F]).reshape(-1, 3) for p in parts if p.name in names])
    h, k = fig.j['hips'][1], fig.j['skB2'][1]
    y = np.array([h - .03, k + .05, min(hem, k) + .05])
    x, py, pz = P[(np.abs(P[:, 0]) < wide) & (P[:, 2] > .05) & (P[:, 1] > hem) & (P[:, 1] < h)].T
    r = np.where(py > y[1], .15, .12)
    need = pz + r - np.sqrt(r * r - np.maximum(np.abs(x) - apart, 0) ** 2)              # where the middle of the shape has to be at this height
    t = np.clip(np.interp(-py, -y, [0, 1, 2]), 0, 2)
    w = np.maximum(1 - np.abs(t[:, None] - np.arange(3)), 0)
    z = np.array([.10, .10, .10])
    for _ in range(4000):
        d = need - w @ z
        j = d.argmax()
        if d[j] < .001:
            break
        z += d[j] * .1 * w[j]
    if room is not None:
        A = np.concatenate([np.concatenate([p.low.V, np.einsum('kc,fcx->fkx', b, p.low.V[p.low.F]).reshape(-1, 3)]) for p in parts])
        A = A[np.abs(A[:, 0]) < .1]
        z = np.minimum(z, [A[np.abs(A[:, 1] - v) < .04, 2].max() + room for v in (y[0], y[1], hem + .06)])
    return [round(float(v), 3) for v in z] + [hem] + ([apart] if apart else [])


def make(who, size=1024, ss=2, ka=132, kn=131, reuse=False, bake=1, stop=0):
    """reuse = take the stored geometry; bake = 1 all, 2 only encode the stored pictures again, 0 only the model; stop=1 = only geometry and layout"""
    t0 = time.time()
    import importlib
    mod = importlib.import_module('cour.' + who)
    fig = figure()
    parts, _ = stored(who, lambda: mod.build(fig), size, reuse)
    if stop:
        return
    base = 'sub/core/' + who
    pictures(base, bake, ka, kn, lambda: bakery.bake(parts, mod.paints(fig, parts), size, ss))
    from cour import strips
    tail = 'scarf_' + who                                                                # the free tails: a material of their own that the game finds by its name
    if not os.path.exists(os.path.join(mat.OUT, 'sub/core', tail + '_a.jpg')):
        strips.save(who, mat.OUT)
    if tail not in mat.REG:
        mat.make(tail, 'sub/core/' + tail, sh='cloth', two=1, trans=.25)
    w, h = strips.SIZE[who]
    sock = sockets(fig, mod)
    side = max(abs(sock[k]['p'][0]) for k in ('scarfA', 'scarfB')) + w / 2                # so far to the side reach the tails
    bakery.export(base + '.bin', parts, body.JOINTS, body.PARENT, fig.J, (who, base, dict(metal=1.0, rough=(1.0, 0.0))), sock,
                  extra={'scarf': {'mat': tail, 'w': w, 'len': h, 'su': 1, 'sv': round(1 / h, 4), 'back': behind(fig, mod, parts, room=.03), 'pair': behind(fig, mod, parts, side, .06)}}, more=[tail])
    bakery.log('%s ready after %.0f s' % (who, time.time() - t0))


def make_hands(who, size=512, ss=3, ka=40, kn=49, reuse=False, bake=1, stop=0):
    from cour import hands
    t0 = time.time()
    parts, arm = stored('hands_' + who, lambda: hands.build(who), size, reuse, dist=.10, keep=.45)
    if stop:
        return
    base = 'sub/arms/hands_' + who
    pictures(base, bake, ka, kn, lambda: bakery.bake(parts, hands.paints(who, arm, parts), size, ss, ao_rays=40, ao_dist=.035))
    bakery.export(base + '.bin', parts, hands.NAMES, hands.PARENT, [arm.pos[n] for n in hands.NAMES], ('hands_' + who, base, dict(metal=1.0, rough=(1.0, 0.0))), hands.sockets(arm),
                  extra={'flex': hands.flexes(arm), 'grips': hands.grips(arm)})
    bakery.log('hands %s ready after %.0f s' % (who, time.time() - t0))


def main(a):
    kw = dict(x.split('=') for x in a if '=' in x)
    o = {k: int(v) for k, v in kw.items()}
    o['reuse'] = bool(o.get('reuse'))
    for n in [x for x in a if '=' not in x]:
        if n == 'body':
            bakery.log('body.npz %d bytes' % body.save())
        elif n == 'wide':
            from cour import wide
            wide.make(figure(), stored('ibis', None, 1024, True)[0], bakery.log)
        elif n == 'scarf':
            from cour import strips
            for w in ('ibis', 'hart'):
                bakery.log('scarf_%s %.0f KB' % (w, strips.save(w, mat.OUT)[0] / 1024))
        elif n.startswith('hands_'):
            make_hands(n[6:], **o)
        else:
            make(n, **o)


if __name__ == '__main__':
    main(sys.argv[1:])
