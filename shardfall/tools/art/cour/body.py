"""Anatomical base: the MakeHuman base mesh with its body targets (CC0), shaped to 1.78 m and put into the game's bind pose.

    b = body.load()      -> dict(V, Q, W, names, pos ...) in game coordinates, metres, soles of the bare feet at y = SOLE

The result is cached as a small file beside this module (body.npz), so the art script runs without the original sources.
Regenerate it with  python -I tools/art/couriers.py body  (needs the folder FF_MH with makehuman.whl and npm/md.tgz).
"""
import io, json, math, os, tarfile, tempfile, zipfile
import numpy as np

MH = os.environ.get('FF_MH') or os.path.join(tempfile.gettempdir(), 'mh')
FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.npz')
SOLE = 0.022            # thickness of the boot sole under the bare foot
HEIGHT = 1.752          # bare height; with soles and hood 1.78

FINGERS = 'th in mi ri pi'.split()
JN = ('hips spine chest neck head clavL armL foreL handL clavR armR foreR handR thighL shinL footL toeL thighR shinR footR toeR').split()
FJ = [f + str(k) + s for s in 'LR' for f in FINGERS for k in (1, 2, 3)]


def _source():
    """vertices (19158, 3) in MakeHuman units, quads of the body, uv per corner, weights, bone names, joint cubes, targets"""
    with tarfile.open(os.path.join(MH, 'npm', 'md.tgz')) as t:
        d = json.loads(t.extractfile('package/public/data/models/human_full_size.json').read().decode('utf-8-sig'))
    V = np.array(d['vertices'], float).reshape(-1, 3)
    uv = np.array(d['uvs'][0], float).reshape(-1, 2)
    F = np.array(d['faces'], int).reshape(-1, 10)        # type, 4 vertices, material, 4 uvs
    names = [m['DbgName'] for m in d['materials']]
    body = F[:, 5] == names.index('body')
    W, J = np.array(d['skinWeights'], float).reshape(-1, 4), np.array(d['skinIndices'], int).reshape(-1, 4)
    bones = d['bones']
    cubes = d['metadata']['joint_pos_idxs']
    with zipfile.ZipFile(os.path.join(MH, 'makehuman.whl')) as z:
        T = np.load(io.BytesIO(z.read('makehuman/data/targets.npz')), allow_pickle=False)
    return V, F[body][:, 1:5], uv[F[body][:, 6:10]], W, J, bones, cubes, T


def _quat(axis, ang):
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    x, y, z = a
    c, s = math.cos(ang), math.sin(ang)
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


rot = _quat


def between(a, b):
    """Shortest rotation taking direction a to direction b"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    ax = np.cross(a, b)
    s = np.linalg.norm(ax)
    if s < 1e-9:
        return np.eye(3)
    return _quat(ax / s, math.atan2(s, a @ b))


def shape(T, V, male=1.0, muscle=0.62, weight=0.42, prop=0.8, tall=0.0, asian=0.5, extra=()):
    """Blend the macro targets the way MakeHuman does"""
    V = V.copy()

    def add(name, k):
        if abs(k) > 1e-4:
            i = T['targets/' + name + '.index'].astype(int)
            V[i] += T['targets/' + name + '.vector'].astype(float) * (k * 1e-3)
    g = {'male': male, 'female': 1 - male}
    mu = {'minmuscle': max(0, 1 - 2 * muscle), 'maxmuscle': max(0, 2 * muscle - 1)}
    mu['averagemuscle'] = 1 - mu['minmuscle'] - mu['maxmuscle']
    we = {'minweight': max(0, 1 - 2 * weight), 'maxweight': max(0, 2 * weight - 1)}
    we['averageweight'] = 1 - we['minweight'] - we['maxweight']
    for s, a in g.items():
        add('macrodetails/asian-%s-young' % s, a * asian)
        add('macrodetails/caucasian-%s-young' % s, a * (1 - asian))
        for m, b in mu.items():
            for w, c in we.items():
                k = a * b * c
                add('macrodetails/universal-%s-young-%s-%s' % (s, m, w), k)
                add('macrodetails/height/%s-young-%s-%s-%s' % (s, m, w, 'maxheight' if tall > 0 else 'minheight'), k * abs(tall))
                add('macrodetails/proportions/%s-young-%s-%s-%s' % (s, m, w, 'idealproportions' if prop > 0 else 'uncommonproportions'), k * abs(prop))
    for n, k in extra:
        add(n, k)
    return V


def _merge(name):
    """MakeHuman bone -> game joint (fingers keep their own joints fF k side)"""
    s = '' if '.' not in name else name[-1]
    b = name.split('.')[0]
    if b.startswith('finger'):
        f, k = int(b[6]), int(b[8])
        return FINGERS[f - 1] + str(k) + s
    if b.startswith('metacarpal') or b == 'wrist':
        return 'hand' + s
    if b.startswith('toe'):
        return 'toe' + s
    t = {'root': 'hips', 'pelvis': 'hips', 'spine05': 'hips', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest', 'breast': 'chest',
         'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck', 'clavicle': 'clav' + s, 'shoulder01': 'clav' + s, 'upperarm01': 'arm' + s, 'upperarm02': 'arm' + s,
         'lowerarm01': 'fore' + s, 'lowerarm02': 'fore' + s, 'upperleg01': 'thigh' + s, 'upperleg02': 'thigh' + s, 'lowerleg01': 'shin' + s, 'lowerleg02': 'shin' + s,
         'foot': 'foot' + s}
    return t.get(b, 'head')


class Base:
    """Shaped body in its original pose: V (n, 3) game coordinates in metres, Q quads, bones with heads, parents and weights"""

    def __init__(self, **shp):
        V, Q, uv, W, J, bones, cubes, T = _source()
        V = shape(T, V, **shp)
        used = np.unique(Q)
        lo, hi = V[used][:, 1].min(), V[used][:, 1].max()
        k = HEIGHT / (hi - lo)

        def conv(p):
            p = np.asarray(p, float)
            return np.stack([-p[..., 0] * k, (p[..., 1] - lo) * k + SOLE, -p[..., 2] * k], -1)
        nn = [b['name'] for b in bones]
        names = [n[:-8] for n in nn if n.endswith('____head')]
        heads = np.array([conv(V[cubes[n + '____head']].mean(0)) for n in names])
        self.tail = {n: conv(V[cubes[n + '____tail']].mean(0)) for n in names if n + '____tail' in cubes}
        par = []
        for n in names:
            p = bones[nn.index(n + '____head')]['parent']
            par.append(names.index(nn[p].replace('____head', '')) if p >= 0 else -1)
        w = np.zeros((len(V), len(names)), np.float32)
        col = np.array([names.index(n[:-8]) if n.endswith('____head') else names.index(n) for n in nn])
        np.add.at(w, (np.repeat(np.arange(len(V)), 4), col[J.ravel()]), W.ravel())
        re = np.full(len(V), -1)
        re[used] = np.arange(len(used))
        self.V, self.Q, self.uv = conv(V)[used], re[Q], uv
        self.names, self.par, self.heads = names, par, heads
        w = w[used]
        self.W = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
        self.joints = JN + FJ
        self.Wj = np.zeros((len(used), len(self.joints)), np.float32)
        for i, n in enumerate(names):
            self.Wj[:, self.joints.index(_merge(n))] += self.W[:, i]

    def pose(self, turns):
        """turns = {bone: world-space 3x3 rotation about its head, applied on top of its parent's}. Returns (V, heads, R per bone)."""
        n = len(self.names)
        R, P = np.zeros((n, 3, 3)), np.zeros((n, 3))
        order = sorted(range(n), key=lambda i: self._depth(i))
        for i in order:
            p = self.par[i]
            if p < 0:
                R[i], P[i] = np.eye(3), self.heads[i]
            else:
                R[i], P[i] = R[p], R[p] @ (self.heads[i] - self.heads[p]) + P[p]
            t = turns.get(self.names[i])
            if t is not None:
                R[i] = (t(R[i], P[i]) if callable(t) else t) @ R[i]
        # skinning
        V = np.zeros_like(self.V)
        for i in range(n):
            w = self.W[:, i:i + 1]
            k = w[:, 0] > 0
            if k.any():
                V[k] += w[k] * ((self.V[k] - self.heads[i]) @ R[i].T + P[i])
        return V, P, R

    def _depth(self, i):
        d = 0
        while self.par[i] >= 0:
            i = self.par[i]
            d += 1
        return d


def _palm(H, s):
    """palm normal and finger direction from joint heads (dict name -> position), s = 'L' or 'R'"""
    w, i, m, p = (np.asarray(H[n + s]) for n in ('wrist.', 'finger2-1.', 'finger3-1.', 'finger5-1.'))
    f = m - w
    f = f / np.linalg.norm(f)
    a = p - i                                                    # from the index to the little finger
    n = np.cross(f, a)
    n = n / np.linalg.norm(n)
    return (-n if s == 'L' else n), f


CURL = {'relaxed': dict(th=(8, 14, 12), **{'in': (24, 26, 16)}, mi=(30, 32, 20), ri=(34, 36, 22), pi=(36, 36, 22), spread=1.0),
        'soft': dict(th=(12, 18, 16), **{'in': (38, 40, 24)}, mi=(44, 46, 28), ri=(48, 48, 30), pi=(50, 48, 30), spread=0.6)}


def arrange(b, arm, fore, hand, palm, curl, legs=True, dx=0.112, toe=7.0, twist=(0.25, 0.6, 1.0)):
    """Put arms, hands, fingers and legs where they belong.
    arm, fore, hand = unit directions for the LEFT side (x negative) of upper arm, forearm and hand; palm = palm normal of the left hand;
    the right side mirrors. curl = angles per finger joint (degrees)."""
    turns = {}
    ix = {n: i for i, n in enumerate(b.names)}
    hd = {n: b.heads[i] for n, i in ix.items()}
    for s, sx in (('L', 1.0), ('R', -1.0)):
        M = np.array([sx, 1, 1.0])
        da, df, dh, pn = (np.asarray(v, float) * M / np.linalg.norm(v) for v in (arm, fore, hand, palm))
        a0 = hd['lowerarm01.' + s] - hd['upperarm01.' + s]
        Ra = between(a0, da)
        f0 = Ra @ (hd['wrist.' + s] - hd['lowerarm01.' + s])
        Rf = between(f0, df)
        n0, h0 = _palm(hd, s)
        # hand: full frame target
        z = dh - 0
        nn = pn - z * (pn @ z)
        nn /= np.linalg.norm(nn)
        T = np.stack([z, nn, np.cross(z, nn)], 1)
        nm = n0 - h0 * (n0 @ h0)
        nm /= np.linalg.norm(nm)
        B = np.stack([h0, nm, np.cross(h0, nm)], 1)
        Rh = T @ B.T                                             # world rotation of the hand
        Rl = Rf @ Ra
        Rr = Rh @ Rl.T                                           # what the wrist adds
        # split off the twist about the forearm and give the forearm its share
        c = ((np.trace(Rr) - 1) / 2)
        ax = np.array([Rr[2, 1] - Rr[1, 2], Rr[0, 2] - Rr[2, 0], Rr[1, 0] - Rr[0, 1]])
        q = np.concatenate([[math.sqrt(max(0, 1 + 2 * c + 1)) / 2], ax / (4 * max(math.sqrt(max(0, 1 + 2 * c + 1)) / 2, 1e-6))])
        tw = 2 * math.atan2(q[1:] @ df, q[0])
        tw = (tw + math.pi) % (2 * math.pi) - math.pi
        turns['upperarm01.' + s] = Ra
        turns['lowerarm01.' + s] = _quat(df, tw * twist[0]) @ Rf
        turns['lowerarm02.' + s] = _quat(df, tw * (twist[1] - twist[0]))
        turns['wrist.' + s] = (lambda Rh: lambda R, P: Rh @ R.T)(Rh)
        # fingers: flexion about the axis across the palm
        across = np.cross(z, nn) * (1 if s == 'L' else 1)
        for k, f in enumerate(FINGERS):
            for j in range(3):
                bn = 'finger%d-%d.%s' % (k + 1, j + 1, s)
                tail = b.tail[bn]
                d0 = Rh @ (tail - hd[bn])
                d0 /= np.linalg.norm(d0)
                if f == 'th':
                    axis = np.cross(d0, 0.75 * nn - 0.65 * across * (1 if s == 'L' else -1) + 0 * z)
                else:
                    axis = np.cross(d0, nn)
                axis /= np.linalg.norm(axis)
                ang = math.radians(curl[f][j])

                def turn(R, P, axis=axis, ang=ang, Rh=Rh):
                    A = R @ Rh.T                                 # what the parents already added
                    return _quat(A @ axis, ang)
                turns[bn] = turn
        if legs:
            hip, kn, an = hd['upperleg01.' + s], hd['lowerleg01.' + s], hd['foot.' + s]
            t = np.array([-sx * dx, an[1], hip[2] + 0.022])
            L1, L2 = np.linalg.norm(kn - hip), np.linalg.norm(an - kn)
            t[1] = hip[1] - math.sqrt(max((L1 + L2 - 0.0012) ** 2 - (t[0] - hip[0]) ** 2 - (t[2] - hip[2]) ** 2, 1e-6))
            d = t - hip
            D = np.linalg.norm(d)
            u = d / D
            c1 = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)
            fw = np.array([-sx * 0.10, 0, -1.0])
            fw = fw - u * (fw @ u)
            fw /= np.linalg.norm(fw)
            k = hip + u * (L1 * c1) + fw * (L1 * math.sqrt(max(0, 1 - c1 * c1)))
            Rt = between(kn - hip, k - hip)
            turns['upperleg01.' + s] = Rt
            Rs = between(Rt @ (an - kn), t - k)
            turns['lowerleg01.' + s] = Rs
            ft = b.tail['foot.' + s] - an
            cur = math.atan2(-ft[0], -ft[2])                     # yaw, positive = towards -x
            want = math.radians(toe) * sx
            turns['foot.' + s] = (lambda y: lambda R, P: _quat((0, 1, 0), y) @ R.T)(want - cur)
    V, P, R = b.pose(turns)
    H = {n: P[i] for n, i in ix.items()}
    return V, H, {n: R[i] for n, i in ix.items()}


# ------------------------------------------------------------------ the couriers' body

A40 = (math.cos(math.radians(40)), math.sin(math.radians(40)))
SHAPE = dict(male=1.0, muscle=0.62, weight=0.42, prop=0.8, tall=0.0, asian=0.5,
             extra=(('measure/measure-shoulder-dist-decr', 2.0), ('measure/measure-hips-circ-decr', 0.4), ('armslegs/l-upperarm-shoulder-muscle-decr', 0.4),
                    ('armslegs/r-upperarm-shoulder-muscle-decr', 0.4), ('measure/measure-upperarm-length-incr', 0.6)))


def save():
    """Write body.npz from the original sources"""
    b = Base(**SHAPE)
    o = np.argsort(-b.W, 1)[:, :6]
    k = np.take_along_axis(b.W, o, 1)
    np.savez_compressed(FILE, V=(b.V * 20000).round().astype(np.int32), Q=b.Q.astype(np.uint16), uv=(b.uv * 16000).round().astype(np.int16), names=np.array(b.names),
                        par=np.array(b.par, np.int16), heads=b.heads.astype(np.float32), tail_names=np.array(list(b.tail)), tails=np.array(list(b.tail.values()), np.float32),
                        wi=o.astype(np.uint8), wv=np.round(k * 65535).astype(np.uint16),
                        note=np.array('Shaped from the MakeHuman base mesh and body targets (MakeHuman team, CC0 1.0).'))
    return os.path.getsize(FILE)


class Body(Base):
    """The stored body"""

    def __init__(self):
        z = np.load(FILE, allow_pickle=False)
        self.V, self.Q, self.uv = z['V'].astype(float) / 20000, z['Q'].astype(int), z['uv'].astype(float) / 16000
        self.names, self.par, self.heads = [str(n) for n in z['names']], [int(p) for p in z['par']], z['heads'].astype(float)
        self.tail = {str(n): t.astype(float) for n, t in zip(z['tail_names'], z['tails'])}
        w = np.zeros((len(self.V), len(self.names)), np.float32)
        np.put_along_axis(w, z['wi'].astype(int), z['wv'].astype(np.float32) / 65535, 1)
        self.W = w / w.sum(1, keepdims=True)
        self.joints = JN + FJ
        self.Wj = np.zeros((len(self.V), len(self.joints)), np.float32)
        for i, n in enumerate(self.names):
            self.Wj[:, self.joints.index(_merge(n))] += self.W[:, i]


JOINTS = ('hips spine chest neck head clavL armL foreL handL clavR armR foreR handR thighL shinL footL toeL thighR shinR footR toeR '
          'skF skB skL skR skF2 skB2 skL2 skR2').split()
PARENT = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'skF': 'hips', 'skB': 'hips', 'skL': 'hips', 'skR': 'hips',
          'skF2': 'skF', 'skB2': 'skB', 'skL2': 'skL', 'skR2': 'skR'}
for _s in 'LR':
    PARENT.update({'clav' + _s: 'chest', 'arm' + _s: 'clav' + _s, 'fore' + _s: 'arm' + _s, 'hand' + _s: 'fore' + _s,
                   'thigh' + _s: 'hips', 'shin' + _s: 'thigh' + _s, 'foot' + _s: 'shin' + _s, 'toe' + _s: 'foot' + _s})


def skeleton(H):
    """Joint positions of the game skeleton in the bind pose from the posed bone heads"""
    P = {'hips': (0, 0.992, 0.012), 'spine': (0, 1.082, 0.028), 'chest': (0, 1.245, 0.040), 'neck': (0, 1.515, 0.002), 'head': (0, 1.612, -0.026),
         'skF': (0, 0.965, -0.115), 'skB': (0, 0.965, 0.120), 'skL': (-0.165, 0.965, 0.005), 'skR': (0.165, 0.965, 0.005),
         'skF2': (0, 0.530, -0.205), 'skB2': (0, 0.530, 0.215), 'skL2': (-0.265, 0.530, 0.010), 'skR2': (0.265, 0.530, 0.010)}
    for s in 'LR':
        m = 1 if s == 'L' else -1
        o = 'L'

        def h(n):
            return np.asarray(H[n + '.' + o]) * (m, 1, 1)
        P['clav' + s], P['arm' + s], P['fore' + s], P['hand' + s] = h('clavicle'), h('upperarm01'), h('lowerarm01'), h('wrist')
        P['thigh' + s], P['shin' + s], P['foot' + s] = h('upperleg01'), h('lowerleg01'), h('foot')
        P['toe' + s] = np.mean([h('toe%d-1' % k) for k in (1, 2, 3, 4)], 0)
    return np.array([np.asarray(P[j], float) for j in JOINTS])


def bind(b=None, curl='soft'):
    """The bind pose of the contract: (V, H, joints (30, 3), body)"""
    b = b or Body()
    c, s = A40
    fore = np.array([-c, -s, -0.13])
    hand = np.array([-c + 0.02, -s, -0.10])
    V, H, R = arrange(b, (-c, -s, 0.0), fore, hand, (s, -c, 0.10), CURL[curl])
    return V, H, skeleton(H), b


def merged(b, fingers=False):
    """Skin weights of the body on JOINTS (fingers fold into the hand)"""
    W = np.zeros((len(b.V), len(JOINTS)), np.float32)
    for i, n in enumerate(b.joints):
        W[:, JOINTS.index(n if n in JOINTS else 'hand' + n[-1])] += b.Wj[:, i]
    return W
