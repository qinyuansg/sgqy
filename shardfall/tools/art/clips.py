"""
Courier animation clips: writes minigame/sub/core/clips.bin (kind 'clips').

  python -I tools/art/clips.py [folder with the Swat_*.bvh takes] [out file]

Three sources:
  1. motion capture: idle and slow walking (100STYLE, "Swat" style), retargeted to our skeleton;
  2. running at game speed (3.4 to 7.4 m/s, forwards, sideways, backwards): the capture room was too small for that,
     so the legs are solved from published joint-angle curves of running under exact ground contact;
  3. keyframed actions on top of two-bone IK (slide, landings, melee, greetings...).

Skeleton space: metres, +Y up, -Z forward, L = -X. Every joint has identity rotation in the bind pose, clips store
the rotation of each joint relative to its parent and the offset of the hips from their bind position.
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ff import sfa  # noqa: E402

JOINTS = ('hips spine chest neck head clavL armL foreL handL clavR armR foreR handR thighL shinL footL toeL thighR shinR footR toeR '
          'skF skB skL skR skF2 skB2 skL2 skR2').split()
J = {n: i for i, n in enumerate(JOINTS)}
NJ = len(JOINTS)
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19, 0, 0, 0, 0, 21, 22, 23, 24]

# reference proportions (leg 0.92 m, 1.78 m tall); the game retargets to the real courier skeletons at run time
_POS = {
    'hips': (0, 1.0, 0.0), 'spine': (0, 1.105, 0.018), 'chest': (0, 1.275, 0.03), 'neck': (0, 1.5, 0.03), 'head': (0, 1.6, 0.005),
    'clavL': (-0.025, 1.45, -0.01), 'armL': (-0.185, 1.445, 0.022), 'foreL': (-0.407, 1.259, 0.028), 'handL': (-0.602, 1.095, 0.014),
    'thighL': (-0.092, 0.92, 0.0), 'shinL': (-0.098, 0.495, -0.006), 'footL': (-0.1, 0.085, 0.022), 'toeL': (-0.108, 0.024, -0.112),
    'skF': (0, 0.98, -0.115), 'skB': (0, 0.98, 0.12), 'skL': (-0.15, 0.98, 0), 'skR': (0.15, 0.98, 0),
    'skF2': (0, 0.7, -0.135), 'skB2': (0, 0.7, 0.14), 'skL2': (-0.17, 0.7, 0), 'skR2': (0.17, 0.7, 0)}
for _n in ('clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe'):
    _p = _POS[_n + 'L']
    _POS[_n + 'R'] = (-_p[0], _p[1], _p[2])
POS = np.array([_POS[n] for n in JOINTS], float)
LEG = 0.92
X, Y, Z = np.eye(3)
FWD, LEFT = -Z, -X
RAD = np.pi / 180


# ------------------------------------------------------------------ rotations

def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def axis_rot(axis, a):
    """Rotation matrices about an axis (3,) by angles a (radians, any shape)."""
    k = unit(axis)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    a = np.asarray(a, float)[..., None, None]
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * (K @ K)


def m2q(R):
    """Matrices -> quaternions x, y, z, w (w >= 0)."""
    R = np.asarray(R, float)
    t = np.stack([1 + R[..., 0, 0] - R[..., 1, 1] - R[..., 2, 2], 1 - R[..., 0, 0] + R[..., 1, 1] - R[..., 2, 2],
                  1 - R[..., 0, 0] - R[..., 1, 1] + R[..., 2, 2], 1 + R[..., 0, 0] + R[..., 1, 1] + R[..., 2, 2]], -1)
    i = np.argmax(t, -1)
    q = np.empty(R.shape[:-2] + (4,))
    a = [np.stack(v, -1) for v in (
        (t[..., 0], R[..., 0, 1] + R[..., 1, 0], R[..., 0, 2] + R[..., 2, 0], R[..., 2, 1] - R[..., 1, 2]),
        (R[..., 0, 1] + R[..., 1, 0], t[..., 1], R[..., 1, 2] + R[..., 2, 1], R[..., 0, 2] - R[..., 2, 0]),
        (R[..., 0, 2] + R[..., 2, 0], R[..., 1, 2] + R[..., 2, 1], t[..., 2], R[..., 1, 0] - R[..., 0, 1]),
        (R[..., 2, 1] - R[..., 1, 2], R[..., 0, 2] - R[..., 2, 0], R[..., 1, 0] - R[..., 0, 1], t[..., 3]))]
    for k in range(4):
        q[i == k] = a[k][i == k]
    q = unit(q)
    return np.where(q[..., 3:] < 0, -q, q)


def q2m(q):
    q = unit(q)
    x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def rotvec(R):
    q = m2q(R)
    s = np.linalg.norm(q[..., :3], axis=-1, keepdims=True)
    a = 2 * np.arctan2(s, q[..., 3:])
    return q[..., :3] / np.maximum(s, 1e-12) * a


def rv2m(v):
    v = np.asarray(v, float)
    a = np.linalg.norm(v, axis=-1, keepdims=True)
    k = v / np.maximum(a, 1e-12)
    return q2m(np.concatenate([k * np.sin(a / 2), np.cos(a / 2)], -1))


def euler(yaw=0, pitch=0, roll=0):
    """Degrees. yaw + = left, pitch + = lean/look up (backwards), roll + = lean to the right side."""
    return axis_rot(Y, np.asarray(yaw) * RAD) @ axis_rot(X, np.asarray(pitch) * RAD) @ axis_rot(-Z, np.asarray(roll) * RAD)


def mix(A, B, t):
    """Shortest rotation from A towards B."""
    return A @ rv2m(rotvec(np.swapaxes(A, -1, -2) @ B) * t)


def heading(R):
    """Yaw (radians) of the forward axis of a world rotation."""
    f = -R[..., :, 2]
    return np.arctan2(-f[..., 0], -f[..., 2])


# -------------------------------------------------------------- forward kinematics

class Motion:
    """World rotations W (n, NJ, 3, 3) and hip positions (n, 3); dt between samples."""

    def __init__(self, W, hip, dt):
        self.W, self.hip, self.dt = np.asarray(W, float), np.asarray(hip, float), dt

    @property
    def n(self):
        return len(self.hip)

    def local(self):
        L = self.W.copy()
        for j in range(1, NJ):
            L[:, j] = np.swapaxes(self.W[:, PARENT[j]], 1, 2) @ self.W[:, j]
        return L

    def pos(self):
        P = np.zeros((self.n, NJ, 3))
        P[:, 0] = self.hip
        for j in range(1, NJ):
            p = PARENT[j]
            P[:, j] = P[:, p] + self.W[:, p] @ (POS[j] - POS[p])
        return P

    def copy(self):
        return Motion(self.W.copy(), self.hip.copy(), self.dt)


def from_local(L, hip, dt):
    W = np.array(L, float)
    for j in range(1, NJ):
        W[:, j] = W[:, PARENT[j]] @ W[:, j]
    return Motion(W, hip, dt)


def basis(e1, e3):
    """Orthonormal frame (columns) with first axis e1 and third axis close to e3."""
    a = unit(e1)
    c = unit(e3 - (e3 * a).sum(-1, keepdims=True) * a)
    return np.stack([a, np.cross(c, a), c], -1)


CHAIN = {'legL': ('thighL', 'shinL', 'footL', -X), 'legR': ('thighR', 'shinR', 'footR', -X),
         'armL': ('armL', 'foreL', 'handL', None), 'armR': ('armR', 'foreR', 'handR', None)}


def ik(chain, root, target, pole, stretch=0.998):
    """Two-bone IK. root, target, pole: (3,) world; pole = direction the knee or elbow points to.
    Returns world rotations of the two bones and the reached end position."""
    a, b, c, h0 = CHAIN[chain]
    va, vb = POS[J[b]] - POS[J[a]], POS[J[c]] - POS[J[b]]
    la, lb = np.linalg.norm(va), np.linalg.norm(vb)
    if h0 is None:                      # elbows: bent towards +z in the bind pose
        h0 = np.cross(Z, unit(va + vb))
    d = target - root
    L = np.linalg.norm(d)
    d = d / max(L, 1e-9)
    L = np.clip(L, abs(la - lb) * 1.02 + 1e-4, (la + lb) * stretch)
    pole = pole - d * (pole @ d)
    pl = np.linalg.norm(pole)
    pole = pole / pl if pl > 1e-6 else unit(np.cross(d, X))
    ca = np.clip((la * la + L * L - lb * lb) / (2 * la * L), -1, 1)
    k = root + d * la * ca + pole * la * np.sqrt(1 - ca * ca)
    e = root + d * L
    n = np.cross(pole, d)
    Ra = basis(k - root, n) @ basis(va, h0).T
    Rb = basis(e - k, n) @ basis(vb, h0).T
    return Ra, Rb, e


# ---------------------------------------------------------------- motion capture

def read_bvh(path):
    names, parent, off, chan, stack, cur = [], [], [], [], [], -1
    with open(path) as f:
        for line in f:
            t = line.split()
            if t[0] in ('ROOT', 'JOINT'):
                names.append(t[1]); parent.append(stack[-1] if stack else -1); off.append(None); chan.append([])
                cur = len(names) - 1
            elif t[0] == 'End':
                cur = -2
            elif t[0] == '{':
                stack.append(cur)
            elif t[0] == '}':
                stack.pop()
            elif t[0] == 'OFFSET' and cur >= 0:
                off[cur] = [float(v) for v in t[1:4]]
            elif t[0] == 'CHANNELS':
                chan[cur] = t[2:]
            elif t[0] == 'Frames:':
                n = int(t[1])
            elif t[0] == 'Frame':
                dt = float(t[2])
                break
        data = np.array(f.read().split(), float).reshape(n, -1)
    W, P, c = np.empty((n, len(names), 3, 3)), np.empty((n, len(names), 3)), 0
    for j in range(len(names)):
        t, R = np.tile(off[j], (n, 1)), np.tile(np.eye(3), (n, 1, 1))
        for ch in chan[j]:
            if ch.endswith('position'):
                t[:, 'XYZ'.index(ch[0])] = data[:, c]
            else:
                R = R @ axis_rot(np.eye(3)['XYZ'.index(ch[0])], data[:, c] * RAD)
            c += 1
        p = parent[j]
        W[:, j] = R if p < 0 else W[:, p] @ R
        P[:, j] = t if p < 0 else P[:, p] + (W[:, p] @ t[..., None])[..., 0]
    return {k: i for i, k in enumerate(names)}, W, P * 0.01, dt


def retarget(path):
    """BVH take -> Motion on our skeleton plus foot data. The source bones lie along their local x axis (right side: -x),
    y = forward for the trunk and z = hinge axis of elbow and knee, so the bind-pose frame of each bone follows from anatomy."""
    ix, S, P, dt = read_bvh(path)
    G = np.diag([-1.0, 1, -1])          # source faces +z, we face -z
    S, P = G @ S, P @ G
    n = len(P)

    def trunk(t):                       # neutral upright posture: bone x axis tilted forwards by t degrees
        c, s = np.cos(t * RAD), np.sin(t * RAD)
        x, y = Y * c + FWD * s, FWD * c - Y * s
        return np.stack([x, y, np.cross(x, y)], 1)

    def limb(d, sgn, hinge):            # x along the bone direction d (left) or against it (right), z = hinge
        x = unit(d) * sgn
        z = unit(hinge - x * (hinge @ x))
        return np.stack([x, np.cross(z, x), z], 1)

    def bone(a, b):
        return unit(POS[J[b]] - POS[J[a]])
    C = {'hips': trunk(-3), 's1': trunk(12), 's2': trunk(12), 'chest': trunk(15), 'n1': trunk(40), 'n2': trunk(40), 'head': trunk(0)}
    W = np.tile(np.eye(3), (n, NJ, 1, 1))

    def rel(src, c):
        return S[:, ix[src]] @ c.T
    W[:, J['hips']] = rel('Hips', C['hips'])
    W[:, J['spine']] = mix(rel('Spine1', C['s1']), rel('Spine2', C['s2']), 0.5)
    W[:, J['chest']] = rel('Chest', C['chest'])
    W[:, J['neck']] = mix(rel('Neck1', C['n1']), rel('Neck2', C['n2']), 0.5)
    W[:, J['head']] = rel('Head', C['head'])
    sole = FWD * np.cos(22.9 * RAD) - Y * np.sin(22.9 * RAD)        # ankle to ball of the foot when standing flat
    for s, full, sg in (('L', 'Left', 1), ('R', 'Right', -1)):
        arm = bone('arm' + s, 'hand' + s)
        elbow = np.cross(arm, FWD)
        W[:, J['clav' + s]] = rel(full + 'Shoulder', limb(bone('clav' + s, 'arm' + s), sg, -Y * sg))
        for t, src in (('arm', 'Arm'), ('fore', 'ForeArm'), ('hand', 'Hand')):
            W[:, J[t + s]] = rel(full + src, limb(arm, sg, elbow))
        W[:, J['thigh' + s]] = rel(full + 'Leg', limb(bone('thigh' + s, 'shin' + s), sg, LEFT))
        W[:, J['shin' + s]] = rel(full + 'Shin', limb(bone('shin' + s, 'foot' + s), sg, LEFT))
        cf = limb(sole, sg, LEFT)
        W[:, J['foot' + s]] = rel(full + 'Foot', cf)
        W[:, J['toe' + s]] = rel(full + 'ToeBase', cf @ axis_rot(Z, -4.73 * RAD))
    k = LEG / 0.945                     # hip height of the performer (thigh 0.437 + shin 0.432 + ankle 0.076)
    hip = (P[:, ix['LeftLeg']] + P[:, ix['RightLeg']]) / 2 * k
    m = Motion(W, hip, dt)
    hip = hip - (m.pos()[:, [J['thighL'], J['thighR']]].mean(1) - hip)
    m.hip = hip
    feet = {s: (P[:, ix[f + 'Foot']] * k, P[:, ix[f + 'ToeBase']] * k) for s, f in (('L', 'Left'), ('R', 'Right'))}
    return m, feet


# ------------------------------------------------------------- mocap gait cycles

NS = 32                                 # samples per locomotion cycle


def smooth(x, w):
    """Running mean over w samples (reflecting ends)."""
    w = int(w) | 1
    p = np.concatenate([2 * x[:1] - x[w // 2:0:-1], x, 2 * x[-1:] - x[-2:-w // 2 - 1:-1]])
    k = np.ones(w) / w
    return np.stack([np.convolve(p[:, c], k, 'valid') for c in range(x.shape[1])], 1)


def contacts(ankle, toe, dt):
    """Per-frame ground contact of one foot from the height and speed of ankle and ball."""
    sp = [np.linalg.norm(np.gradient(p, dt, axis=0), axis=1) for p in (ankle, toe)]
    on = ((sp[1] < 0.55) & (toe[:, 1] < 0.05)) | ((sp[0] < 0.6) & (ankle[:, 1] < 0.105))
    for want in (True, False):          # drop specks shorter than 3 frames
        i = 0
        while i < len(on):
            k = i
            while k < len(on) and on[k] == on[i]:
                k += 1
            if on[i] == want and k - i < 3 and i > 0:
                on[i:k] = not want
            i = k
    return on


def cycles(m, feet):
    """All gait cycles of a take, from left plant to left plant, with the right plant at half time: root travel and turning removed.
    Returns a list of dicts: local rotations W, hip offset, feet, velocity in the moving frame, cycle time, turn, contact windows."""
    dt, n = m.dt, m.n
    on = {s: contacts(feet[s][0], feet[s][1], dt) for s in 'LR'}
    plant = {s: np.nonzero(on[s][1:] & ~on[s][:-1])[0] + 1 for s in 'LR'}
    lift = {s: np.nonzero(~on[s][1:] & on[s][:-1])[0] + 1 for s in 'LR'}
    out = []
    for a, b in zip(plant['L'][:-1], plant['L'][1:]):
        r = [p for p in plant['R'] if a < p < b]
        if len(r) != 1 or not 0.5 < (b - a) * dt < 2.0 or a < 20 or b > n - 20:
            continue
        r = r[0]
        span = b - a
        yaw = np.unwrap(heading(m.W[:, 0]))
        ys = smooth(yaw[:, None], span)[:, 0]
        cs = smooth(m.hip, span)
        t = np.concatenate([np.linspace(a, r, NS // 2, endpoint=False), np.linspace(r, b, NS // 2 + 1)])     # NS + 1 samples

        def at(x):
            i = np.clip(np.floor(t).astype(int), 0, n - 2)
            f = (t - i).reshape((-1,) + (1,) * (x.ndim - 1))
            return x[i] * (1 - f) + x[i + 1] * f
        q = m2q(m.W[a - 1:b + 2])
        for i in range(1, len(q)):
            q[i] = np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -q[i], q[i])
        i = np.clip(np.floor(t).astype(int) - a + 1, 0, len(q) - 2)
        f = (t - np.floor(t))[:, None, None]
        W = q2m(q[i] * (1 - f) + q[i + 1] * f)
        U = axis_rot(Y, -at(ys[:, None])[:, 0])
        c = at(cs)
        c[:, 1] = 0
        hip = (U @ (at(m.hip) - c)[..., None])[..., 0]
        v = (U @ at(np.gradient(cs, dt, axis=0))[..., None])[..., 0].mean(0)
        ft = {s: [(U @ (at(p) - c)[..., None])[..., 0] for p in feet[s]] for s in 'LR'}

        def ph(k):                      # frame -> phase
            return (k - a) / (r - a) * 0.5 if k <= r else 0.5 + (k - r) / (b - r) * 0.5
        lo = [k for k in lift['L'] if a < k <= b][:1]
        ro = [k for k in lift['R'] if k <= r][-1:]
        out.append({'W': U[:, None] @ W, 'hip': hip, 'feet': ft, 'v': v, 'T': span * dt, 'turn': ys[b] - ys[a],
                    'off': (ph(lo[0]) if lo else 0.6, (ph(ro[0]) if ro and ro[0] > a else 0.1)), 'at': a * dt})
    return out


def pick(cs, want, k=5, vmin=0.0, turn=40):
    """The k cycles closest to each other among those moving in direction want (unit vector in the hip frame, None = any)."""
    ok = [c for c in cs if abs(c['turn']) < turn * RAD and np.hypot(c['v'][0], c['v'][2]) > vmin and
          (want is None or unit(np.array([c['v'][0], 0, c['v'][2]])) @ want > 0.8)]
    ft = [np.concatenate([(c['feet'][s][i][:-1] - 0).ravel() * 3 for s in 'LR' for i in (0, 1)] + [rotvec(c['W'][:-1, :5]).ravel(), [c['T'] * 4]]) for c in ok]
    D = np.array([[np.abs(a - b).mean() for b in ft] for a in ft])
    best = min(range(len(ok)), key=lambda i: np.sort(D[i])[:k].mean() + 0.02 * abs(ok[i]['turn']))
    sel = np.argsort(D[best])[:k]
    return [ok[i] for i in sel]


def average(sel):
    """Mean of similar cycles, seam closed, travel along the mean velocity."""
    q = np.stack([m2q(c['W']) for c in sel])
    q = np.where((q * q[:1]).sum(-1, keepdims=True) < 0, -q, q)
    W = q2m(q.mean(0))
    hip = np.mean([c['hip'] for c in sel], 0)
    ft = {s: [np.mean([c['feet'][s][i] for c in sel], 0) for i in (0, 1)] for s in 'LR'}
    ramp = np.linspace(-0.5, 0.5, NS + 1)
    d = rotvec(np.swapaxes(W[0], -1, -2) @ W[-1])
    W = W @ rv2m(-ramp[:, None, None] * d)
    hip = hip - ramp[:, None] * (hip[-1] - hip[0])
    for s in 'LR':
        ft[s] = [p - ramp[:, None] * (p[-1] - p[0]) for p in ft[s]]
    v = np.mean([c['v'] for c in sel], 0)
    T = float(np.mean([c['T'] for c in sel]))
    off = np.mean([c['off'] for c in sel], 0)
    return {'W': W[:-1], 'hip': hip[:-1], 'feet': {s: [p[:-1] for p in ft[s]] for s in 'LR'}, 'v': v, 'T': T, 'off': off}


# ----------------------------------------------------------- building poses

BALL = {s: POS[J['toe' + s]] - POS[J['foot' + s]] for s in 'LR'}       # ankle -> ball of the foot
BALL_Y = POS[J['toeL']][1]
HIPJ = (POS[J['thighL']] + POS[J['thighR']]) / 2 - POS[J['hips']]       # hips joint -> midpoint of the hip joints


def flat_foot(yaw, pitch):
    """World rotation of a foot: yaw (+ left) and pitch (+ toes up) in degrees."""
    return axis_rot(Y, yaw * RAD) @ axis_rot(X, pitch * RAD)


def set_leg(W, P, s, ball, foot, toe_pitch, pole):
    """Solve one leg of one frame so that the ball of the foot sits at `ball` with foot rotation `foot`; toe_pitch in degrees (0 = flat)."""
    ankle = ball - foot @ BALL[s]
    root = P[0] + W[0] @ (POS[J['thigh' + s]] - POS[0])
    a, b, e = ik('leg' + s, root, ankle, pole)
    W[J['thigh' + s]], W[J['shin' + s]], W[J['foot' + s]] = a, b, foot
    yaw = np.arctan2(-foot[2, 0], foot[0, 0])                       # from the side axis: a foot that hangs down (heel up) has no direction on the ground
    W[J['toe' + s]] = axis_rot(Y, yaw) @ axis_rot(X, toe_pitch * RAD) if toe_pitch is not None else foot


def free_arm(W, s, flex, abd=9, rot=12, elbow=25, pron=0, wrist=0, shrug=0):
    """Hanging arm relative to the chest (degrees): flex = upper arm forwards, abd = away from the body, rot = inward turn, elbow = bend."""
    k = 1 if s == 'L' else -1
    d = unit(POS[J['hand' + s]] - POS[J['arm' + s]])
    C = W[J['chest']]
    W[J['clav' + s]] = C @ axis_rot(Z, k * shrug * RAD * -1) @ axis_rot(Y, k * np.clip(-flex, -40, 40) * 0.12 * RAD)
    A = C @ axis_rot(X, flex * RAD) @ axis_rot(Z, k * (50 - abd) * RAD) @ axis_rot(d, -k * rot * RAD)
    F = A @ axis_rot(np.cross(d, FWD), elbow * RAD) @ axis_rot(d, -k * pron * RAD)
    W[J['arm' + s]], W[J['fore' + s]] = A, F
    W[J['hand' + s]] = F @ axis_rot(np.cross(d, FWD), wrist * RAD)


def swing_arms(W, ph, amp, mean=-6, elbow=32, ebend=10, abd=10, rot=14):
    """Natural arm swing over a cycle: each arm goes with the opposite leg (left leg is furthest forward just before phase 0)."""
    for i, p in enumerate(ph):
        for s, o in (('L', 0.5), ('R', 0.0)):
            c = np.cos(2 * np.pi * (p - o + 0.04))
            free_arm(W[i], s, mean + amp * c, abd, rot, elbow + ebend * c, 20)


def settle_head(W, look=0.0, keep=0.35):
    """The head stays level: keep a part of its own movement around the forward direction."""
    h, nk = J['head'], J['neck']
    mean = W[:, h].copy()
    d = rotvec(np.swapaxes(W[:1, h], 1, 2) @ W[:, h])
    m = W[0, h] @ rv2m(d.mean(0))
    W[:, h] = axis_rot(X, look * RAD) @ rv2m(rotvec(mean @ m.T) * keep)
    c = W[:, J['chest']]
    nr = W[:, nk]
    nm = nr[0] @ rv2m(rotvec(np.swapaxes(nr[:1], 1, 2) @ nr).mean(0))
    W[:, nk] = mix(mix(c, W[:, h], 0.45), nr @ nm.T, 0.0)


def mocap_loop(sel, want, arm=16, look=0):
    """Averaged capture cycles -> locomotion loop travelling along `want` (unit vector, None: keep) with slip-free feet."""
    a = average(sel)
    v = np.array([a['v'][0], 0, a['v'][2]])
    sp = np.linalg.norm(v)
    U = np.eye(3)
    if want is not None:
        U = axis_rot(Y, np.arctan2(-want[0], -want[2]) - np.arctan2(-v[0], -v[2]))
    W, hip = U @ a['W'], a['hip'] @ U.T
    v = U @ v
    ph = np.arange(NS) / NS
    m = Motion(W, hip, a['T'] / NS)
    con = {}
    for s in 'LR':
        ank, ball = (p @ U.T for p in a['feet'][s])
        # stance of the ball of the foot: low and moving roughly with the ground (the body of the performer speeds up and slows down)
        gv = np.linalg.norm((np.roll(ball, -1, 0) - np.roll(ball, 1, 0)) / (2 * m.dt) + v, axis=1)
        on = (gv < 0.95) & (ball[:, 1] < ball[:, 1].min() + 0.014)
        k0 = 0 if s == 'L' else NS // 2
        run = [(k0 + i) % NS for i in range(-3, NS - 3)]
        i0 = next(i for i in range(NS) if on[run[i]] and on[run[i + 1]])
        i1 = next((i for i in range(i0, NS) if not on[run[i]]), NS)
        st = [run[i] for i in range(i0, i1)]
        t = np.array([(k - st[0]) % NS for k in range(NS)]) * m.dt
        line = (ball[st] + v * t[st][:, None]).mean(0)
        lock = line - v * t[:, None]
        lock[:, 1] = BALL_Y
        w = np.zeros(NS)
        for i, k in enumerate(st):
            w[k] = min(1, (i + 1) / 2, (len(st) - i) / 2)
        base = ball.copy()
        base[:, 1] += BALL_Y - np.min(ball[:, 1])
        b2 = base + (lock - base) * w[:, None]
        # spread the correction into the swing so that the path stays smooth
        corr = b2 - base
        e0, e1 = st[-1], st[0]
        gap = (e1 - e0) % NS
        for i in range(1, gap):
            u = i / gap
            lift = 0.022 * np.sin(np.pi * u) ** 2                # these fighters step over snow and thresholds: a little more clearance
            u = u * u * (3 - 2 * u)
            corr[(e0 + i) % NS] = corr[e0] * (1 - u) + corr[e1] * u + [0, lift, 0]
        ball = base + corr
        P0 = m.pos()
        for i in range(NS):
            foot = W[i, J['foot' + s]]
            pole = P0[i, J['shin' + s]] - (P0[i, J['thigh' + s]] + P0[i, J['foot' + s]]) / 2
            fw = -W[i, J['foot' + s]][:, 2]
            pole = unit(pole) + 0.35 * unit(np.array([fw[0], 0.0, fw[2]])) + 0.15 * -W[i, 0][:, 2]
            d = unit(-foot[:, 2])
            pitch = np.degrees(np.arcsin(np.clip(d[1], -1, 1)))
            tp = pitch if ball[i, 1] > BALL_Y + 0.05 else pitch * np.clip((ball[i, 1] - BALL_Y) / 0.05, 0, 1)
            if pitch > 0:
                tp = pitch
            set_leg(W[i], [hip[i]], s, ball[i], foot, tp, pole)
        con[s] = [ph[st[0]], ph[st[0]] + (len(st) - 1) / NS]
    settle_head(W, look)
    if arm:
        swing_arms(W, ph, arm)
    # hips travel is stored relative to the bind position; keep the pelvis centred over the mean of the feet
    return finish(m, 1, v, a['T'], con)


def finish(m, loop, v=(0, 0, 0), dur=None, con=None, **k):
    W, hip = m.W, m.hip - POS[0]
    for j in range(J['skF'], NJ):
        W[:, j] = W[:, 0]
    return dict({'m': Motion(W, hip + POS[0], m.dt), 'loop': loop, 'v': np.asarray(v, float), 'dur': dur or m.dt * (m.n - 1), 'con': con}, **k)


# ------------------------------------------------------------------- running

"""
Legs of a runner in the sagittal plane. Input: published curves of thigh, knee and ankle angle over one cycle (degrees,
phase 0 = touchdown). The solver finds the closest smooth curves for which the ball of the foot stands still on ground that
passes by at speed v, the body flies on a true ballistic path between the steps and the swinging foot clears the floor.
"""
L1, L2 = np.linalg.norm(POS[J['shinL']] - POS[J['thighL']]), np.linalg.norm(POS[J['footL']] - POS[J['shinL']])
F_BALL, F_HEEL, F_TIP = np.array([0.134, -0.061]), np.array([-0.045, -0.083]), np.array([0.204, -0.079])
NG, NH = 64, 8                          # samples and harmonics of the solver
PHG = np.arange(NG) / NG
HARM = np.stack([np.ones(NG)] + [f(2 * np.pi * k * PHG) for k in range(1, NH + 1) for f in (np.cos, np.sin)], 1)
JERK = np.stack([np.zeros(NG)] + [f(2 * np.pi * k * PHG) * k ** 3 for k in range(1, NH + 1) for f in (np.cos, np.sin)], 1)


def bounce(T, beta, g=9.81):
    """Height of the body over a cycle (two steps): free flight, then a half-sine push of the standing leg."""
    tc, ts = beta * T, T / 2
    tf = max(ts - tc, 0)
    t = (PHG % 0.5) * T
    A, v0 = g * ts * np.pi / 2 / tc, -g * tf / 2
    y = v0 * t - g * t * t / 2 + A * tc / np.pi * (t - tc / np.pi * np.sin(np.pi * t / tc))
    u = t - tc
    y = np.where(t < tc, y, v0 * tc - g * tc * tc / 2 + A * tc * tc / np.pi - v0 * u - g * u * u / 2)
    return y - y.mean()


def solve_leg(v, T, beta, thigh, knee, ankle, y0, osc=0.62, flat=(0.12, 0.4), toe=0.78, back=False, clear=0.03):
    from scipy.interpolate import CubicSpline
    from scipy.optimize import least_squares

    def curve(tab):
        a = np.array(tab, float)
        return CubicSpline(np.append(a[:, 0], a[0, 0] + 1), np.append(a[:, 1], a[0, 1]), bc_type='periodic')(PHG) * RAD
    ref = [curve(thigh), curve(knee), curve(ankle)]
    vy = bounce(T, beta) * osc
    st, s = PHG < beta - 1e-9, PHG / beta
    fl, land, roll = st & (s >= flat[0]) & (s <= flat[1]), st & (s < flat[0]), st & (s > flat[1])
    if back:                            # backwards the forefoot lands first and the heel leaves last
        land, roll = np.zeros_like(st), land
        fl2 = st & (s > flat[1])
    P = HARM.shape[1]
    tp = 0 if back else 40 * RAD * np.clip((s - toe) / (1 - toe), 0, 1) ** 1.5 * st      # at the end the foot rolls over the toes
    dx, dy = 0.07 * (1 - np.cos(tp)), 0.07 * np.sin(tp)
    sg = -1 if back else 1

    def turn(p, a):
        c, k = np.cos(a), np.sin(a)
        return np.stack([p[0] * c - p[1] * k, p[0] * k + p[1] * c], -1)

    def fk(x):
        t, k, a = HARM @ x[:P], HARM @ x[P:2 * P], HARM @ x[2 * P:3 * P]
        shin = t - k
        foot = shin + a
        ank = np.stack([L1 * np.sin(t) + L2 * np.sin(shin), x[-2] + vy - L1 * np.cos(t) - L2 * np.cos(shin)], -1)
        return t, k, a, foot, ank

    def res(x):
        t, k, a, foot, ank = fk(x)
        ball, heel, tip = ank + turn(F_BALL, foot), ank + turn(F_HEEL, foot), ank + turn(F_TIP, foot)
        line = x[-1] - sg * v * T * PHG
        low = np.minimum(np.minimum(heel[:, 1], ball[:, 1] - 0.022), tip[:, 1])
        need = clear * np.sin(np.pi * np.clip((PHG - beta) / (1 - beta), 0, 1))
        r = [(ball[:, 0] - line - dx)[st] * 30, (ball[:, 1] - BALL_Y - dy)[fl | roll] * 30, foot[fl] * 12,
             np.minimum(ball[:, 1] - BALL_Y, heel[:, 1] - 0.002)[land] * 30, np.maximum(foot[roll], 0) * 10,
             np.maximum(need - low, 0)[~st] * 20, t - ref[0], (k - ref[1]) * 0.8, (a - ref[2]) * 0.8,
             np.maximum(4 * RAD - k, 0) * 20, [(x[-2] - y0) * 1.5]]
        if back:
            r += [np.minimum(ball[:, 1] - BALL_Y, heel[:, 1] - 0.002)[fl2] * 30, np.minimum(foot[fl2], 0) * 10]
        return np.concatenate(r + [JERK @ x[i * P:(i + 1) * P] * 0.0033 for i in range(3)])
    x0 = np.concatenate([np.linalg.lstsq(HARM, r, rcond=None)[0] for r in ref] + [[y0, sg * v * T * beta / 2]])
    x = least_squares(res, x0, max_nfev=80).x
    t, k, a, foot, ank = fk(x)
    line = x[-1] - sg * v * T * PHG
    ball = ank + turn(F_BALL, foot)
    # make the contact exact, spreading the last millimetres of the correction over the swing
    e = np.where(st, line + dx - ball[:, 0], 0)
    i0, i1 = np.nonzero(st)[0][[0, -1]]
    for i in range(i1 + 1, NG):
        u = (i - i1) / (NG - i1 + i0)
        u = u * u * (3 - 2 * u)
        e[i] = e[i1] * (1 - u) + e[i0] * u
    ball[:, 0] += e
    return {'ball': ball, 'pitch': foot, 'hy': x[-2] + vy, 'v': v, 'T': T, 'beta': beta, 'st': st, 'tp': tp + np.zeros(NG), 'back': back}


GAITS = {
    'jog': dict(v=3.3, T=.72, beta=.345, flat=(.12, .42), y0=.872,
                thigh=[(0, 29), (.09, 22), (.18, 8), (.27, -8), (.36, -20), (.41, -22), (.5, -12), (.6, 8), (.7, 27), (.8, 38), (.9, 36)],
                knee=[(0, 14), (.07, 28), (.15, 40), (.22, 38), (.30, 25), (.36, 17), (.42, 28), (.5, 58), (.58, 84), (.64, 90), (.72, 78), (.82, 42), (.92, 12), (.97, 9)],
                ankle=[(0, 4), (.05, 4), (.12, 14), (.2, 22), (.27, 18), (.33, -5), (.37, -18), (.42, -18), (.5, -8), (.6, -2), (.75, 2), (.9, 6)]),
    'run': dict(v=5.2, T=.66, beta=.262, flat=(.12, .40), y0=.870,
                thigh=[(0, 33), (.07, 24), (.14, 8), (.21, -10), (.28, -26), (.33, -29), (.40, -20), (.5, 5), (.6, 32), (.7, 50), (.78, 54), (.86, 49), (.94, 39)],
                knee=[(0, 17), (.05, 28), (.11, 40), (.16, 40), (.22, 27), (.28, 17), (.34, 32), (.42, 70), (.5, 100), (.56, 110), (.63, 104), (.72, 75), (.82, 38), (.91, 14), (.96, 10)],
                ankle=[(0, 3), (.04, 5), (.1, 17), (.16, 23), (.21, 12), (.26, -12), (.29, -24), (.34, -24), (.42, -12), (.5, -6), (.6, 0), (.75, 4), (.9, 6)]),
    'sprint': dict(v=7.2, T=.58, beta=.22, flat=(.2, .36), y0=.868,
                   thigh=[(0, 34), (.06, 24), (.12, 7), (.18, -12), (.235, -27), (.29, -31), (.36, -22), (.45, 8), (.55, 42), (.65, 65), (.73, 70), (.81, 64), (.9, 48)],
                   knee=[(0, 22), (.05, 32), (.1, 38), (.15, 33), (.2, 22), (.235, 17), (.29, 35), (.37, 82), (.45, 118), (.51, 128), (.58, 120), (.68, 88), (.78, 52), (.88, 24), (.95, 15)],
                   ankle=[(0, -2), (.04, 5), (.1, 20), (.14, 22), (.19, 2), (.23, -20), (.26, -28), (.31, -26), (.4, -12), (.5, -4), (.65, 2), (.85, 4), (.95, 0)]),
    'side': dict(v=4.7, T=.65, beta=.28, flat=(.12, .42), y0=.862,
                 thigh=[(0, 31), (.07, 23), (.15, 7), (.22, -9), (.29, -23), (.34, -26), (.41, -18), (.5, 4), (.6, 28), (.7, 44), (.78, 48), (.86, 45), (.94, 36)],
                 knee=[(0, 18), (.05, 29), (.11, 41), (.17, 41), (.23, 28), (.29, 18), (.35, 32), (.43, 66), (.5, 90), (.57, 99), (.64, 93), (.73, 68), (.82, 37), (.91, 16), (.96, 12)],
                 ankle=[(0, 3), (.04, 5), (.1, 17), (.17, 23), (.22, 12), (.27, -10), (.3, -21), (.35, -21), (.42, -11), (.5, -5), (.6, 0), (.75, 4), (.9, 6)]),
    'back': dict(v=4.1, T=.62, beta=.32, flat=(.3, .72), y0=.838, back=True, osc=.6,
                 thigh=[(0, -6), (.08, -4), (.16, 5), (.24, 18), (.32, 30), (.38, 35), (.46, 34), (.55, 24), (.66, 8), (.78, -8), (.88, -13), (.95, -10)],
                 knee=[(0, 34), (.08, 38), (.16, 36), (.24, 26), (.32, 16), (.38, 22), (.46, 46), (.54, 66), (.62, 74), (.7, 70), (.8, 52), (.9, 36)],
                 ankle=[(0, -8), (.06, 8), (.14, 24), (.22, 20), (.3, 4), (.36, -4), (.46, -4), (.6, 0), (.75, -4), (.9, -14), (.96, -14)]),
}


def run_loop(r, move=0.0, pel=0.0, lean=8.0, width=0.035, yawp=6.0, yawt=11.0, roll=4.5, arm=(-14, 38), elbow=(88, 14), abd=12, feet=0.6,
             toe_out=5, side_lean=0.0):
    """Sagittal leg solution -> full-body loop running towards `move` (degrees, + = left) with the pelvis turned by `pel`."""
    idx = np.arange(NS) * (NG // NS)
    ph = np.arange(NS) / NS
    U = axis_rot(Y, move * RAD)
    d, lat = U @ FWD, U @ LEFT
    W = np.tile(np.eye(3), (NS, NJ, 1, 1))
    c1 = lambda p0: np.cos(2 * np.pi * (ph - p0))
    c2 = lambda p0: np.cos(4 * np.pi * (ph - p0))
    b = r['beta']
    rl = roll * c1(b * 0.55)                                   # the free side of the pelvis drops
    turn = 1 if not r['back'] else -1
    W[:, 0] = euler(pel - yawp * turn * c1(-0.06), -lean * 0.35 - 2 + 1.5 * c2(b * 0.8), rl)
    T3 = euler(yawt * turn * c1(-0.03), -lean - 1.8 * c2(b * 0.75), -rl * 0.45 + side_lean)
    W[:, J['spine']] = mix(W[:, 0], T3, 0.45)
    W[:, J['chest']] = T3
    W[:, J['head']] = euler(yawt * 0.12 * turn * c1(-0.03), -lean * 0.12 + 0.8 * c2(b * 0.75), side_lean * 0.3)
    W[:, J['neck']] = mix(T3, W[:, J['head']], 0.5)
    hj = np.stack([0.010 * c1(b * 0.5) * LEFT[i] for i in range(3)], 1)
    hj[:, 1] = r['hy'][idx]
    hip = hj - W[:, 0] @ HIPJ
    con = {}
    for s, o, k in (('L', 0, 1), ('R', NS // 2, -1)):
        for i in range(NS):
            q = idx[(i - o) % NS]
            p = q / NG
            u = np.clip((p - b) / (1 - b), 0, 1)
            w = width + 0.035 * np.sin(np.pi * u) ** 2
            x, y = r['ball'][q]
            ball = d * x + lat * k * w
            ball[1] = y
            yw = move * feet + pel * (1 - feet) if not r['back'] else pel
            yw += k * toe_out
            pitch = r['pitch'][q] / RAD
            foot = axis_rot(Y, yw * RAD) @ axis_rot(X, pitch * RAD)
            # toes: flat on the ground while they carry, then they catch up with the foot
            tp = min(r['tp'][q] / RAD * -1, 0) if r['st'][q] else None
            if tp is None:
                e = np.clip((p - b) / 0.14, 0, 1)
                e = e * e * (3 - 2 * e)
                tp = (-40 if not r['back'] else 0) * (1 - e) + pitch * e + 8 * np.sin(np.pi * e)
                if pitch < 0:                                  # the toes level out just before they touch the ground
                    e = np.clip((p - 0.84) / 0.16, 0, 1)
                    tp *= 1 - e * e * (3 - 2 * e)
            elif pitch > 0:
                tp = pitch
            pole = axis_rot(Y, (yw * 0.5 + pel * 0.5) * RAD) @ FWD
            set_leg(W[i], [hip[i]], s, ball, foot, tp, pole)
        con[s] = [o / NS, o / NS + b]
    for i, p in enumerate(ph):
        for s, o in (('L', 0.5), ('R', 0.0)):
            c = np.cos(2 * np.pi * (p - o + 0.02))
            f = arm[0] + arm[1] * c
            free_arm(W[i], s, f, abd - 0.10 * f, 16 + 0.22 * f, elbow[0] + elbow[1] * c, 25)
    v = d * r['v'] * (-1 if r['back'] else 1)
    return finish(Motion(W, hip, r['T'] / NS), 1, v, r['T'], con)


def low_loop(v, T, beta, move=0.0, pel=0.0, hip_y=0.56, lean=38.0, lift=0.10, width=0.075, head=-4, bob=0.012, feet=0.5, spread=0.0, arm=(8, 14), elbow=(60, 8),
             abd=18, knee_out=0.25, reach=0.0, pitch0=6, pitch1=-38):
    """Walking with deeply bent legs (crouched, or wading with lifted knees). v = speed, hip_y = height of the hip joints."""
    ph = np.arange(NS) / NS
    U = axis_rot(Y, move * RAD)
    d, lat = U @ FWD, U @ LEFT
    fw = np.cos(move * RAD)
    W = np.tile(np.eye(3), (NS, NJ, 1, 1))
    c1 = lambda p0: np.cos(2 * np.pi * (ph - p0))
    c2 = lambda p0: np.cos(4 * np.pi * (ph - p0))
    W[:, 0] = euler(pel - 6 * fw * c1(-0.05), -lean * 0.45 + 1.0 * c2(0.1), 3 * c1(beta * 0.5))
    T3 = euler(7 * fw * c1(-0.03), -lean - 1.2 * c2(0.15), -2 * c1(beta * 0.5))
    W[:, J['spine']], W[:, J['chest']] = mix(W[:, 0], T3, 0.45), T3
    W[:, J['head']] = euler(0, head + 0.6 * c2(0.15), 0)
    W[:, J['neck']] = mix(T3, W[:, J['head']], 0.5)
    hj = np.zeros((NS, 3))
    hj[:, 0] = 0.018 * c1(beta * 0.5) * LEFT[0]
    hj[:, 1] = hip_y - bob * c2(0.04)
    hj[:, 2] = reach
    hip = hj - W[:, 0] @ HIPJ
    S, con = v * T, {}
    for s, o, k in (('L', 0.0, 1), ('R', 0.5, -1)):
        for i in range(NS):
            p = (ph[i] - o) % 1.0
            if p < beta:
                x, y = S * (beta / 2 - p), 0.0
                pitch = pitch0 * max(0, 1 - p / (0.14 * beta)) if fw > -0.5 else pitch1 * 0.45 * max(0, 1 - p / (0.35 * beta))
                e = np.clip((p / beta - 0.55) / 0.45, 0, 1)
                if fw > -0.5:
                    pitch += pitch1 * e ** 1.6
            else:
                u = (p - beta) / (1 - beta)
                # the foot leaves and arrives with the speed of the ground
                m0 = m1 = -S * (1 - beta)
                a, b_ = S * -beta / 2, S * beta / 2
                h00, h10, h01, h11 = 2 * u ** 3 - 3 * u * u + 1, u ** 3 - 2 * u * u + u, -2 * u ** 3 + 3 * u * u, u ** 3 - u * u
                x = h00 * a + h10 * m0 * 0.6 + h01 * b_ + h11 * m1 * 0.45
                y = lift * np.sin(np.pi * u ** 0.85) ** 1.4
                p1 = pitch1 if fw > -0.5 else 0
                p0 = pitch0 if fw > -0.5 else pitch1 * 0.45
                e = u * u * (3 - 2 * u)
                pitch = p1 * (1 - e) + p0 * e + (-10 if fw > -0.5 else 4) * np.sin(np.pi * u) ** 2
            ball = d * x + lat * k * (width + 0.02 * np.sin(np.pi * np.clip((p - beta) / (1 - beta), 0, 1)))
            ball[2] += spread * -k
            yw = move * feet * (1 if fw > -0.5 else 0) + pel * (1 - feet) + k * 9
            foot = axis_rot(Y, yw * RAD) @ axis_rot(X, pitch * RAD)
            ball[1] = BALL_Y + y
            if pitch > 0 and p < beta:
                ball[1] += 0.18 * np.sin(pitch * RAD)
            tp = pitch if pitch > 0 else pitch * np.clip(y / 0.06, 0, 1)
            pole = axis_rot(Y, (yw * 0.5 + pel * 0.5) * RAD) @ FWD + lat * k * knee_out * abs(fw) + LEFT * k * knee_out * 0.5
            set_leg(W[i], [hip[i]], s, ball, foot, tp, pole)
        con[s] = [o, o + beta]
    for i, p in enumerate(ph):
        for s, o in (('L', 0.5), ('R', 0.0)):
            c = np.cos(2 * np.pi * (p - o + 0.03)) * (fw if abs(fw) > 0.3 else 0.3)
            free_arm(W[i], s, lean + arm[0] + arm[1] * c, abd, 18, elbow[0] + elbow[1] * c, 25)
    return finish(Motion(W, hip, T / NS), 1, d * v, T, con)


# ------------------------------------------------------------- keyframed actions

F0 = {s: unit(POS[J['hand' + s]] - POS[J['arm' + s]]) for s in 'LR'}               # hand axis and palm normal in the bind pose
N0 = {s: unit(np.cross(Z, F0[s]) * (1 if s == 'L' else -1)) for s in 'LR'}


def hand_rot(s, f, n):
    """Rotation of a hand whose fingers point along f and whose palm faces n."""
    return basis(f, n) @ basis(F0[s], N0[s]).T


class Act:
    """Keyframed action. Every channel has its own keys (so parts of the body can lead or lag) joined by monotone cubics.

    Angles in degrees as (yaw, pitch, roll) of the character frame; + yaw = left, + pitch = back/up, + roll = to the right.
    hip offset of the hips | pel, ch, hd rotation of pelvis, chest, head | fL fR ball of the foot: x, height, z | aL aR foot (yaw, pitch)
    sL sR 1 = the foot simply continues the shin (legs off the ground), aL pitch is then the ankle angle | kL kR knee direction
    qL qR free arm (flex, abd, turn, elbow, pron, wrist, shrug) | hL hR wrist position from the chest joint, in the chest frame
    gL gR fingers + palm vectors (6) | eL eR elbow direction | iL iR weight of the wrist target over the free arm."""
    REST = {'hip': (0, 0, 0), 'pel': (0, 0, 0), 'ch': (0, 0, 0), 'hd': (0, 0, 0),
            'fL': (-0.108, 0, -0.112), 'fR': (0.108, 0, -0.112), 'aL': (6, 0), 'aR': (-6, 0), 'sL': (0,), 'sR': (0,),
            'kL': (-0.2, 0, -1), 'kR': (0.2, 0, -1), 'qL': (3, 9, 14, 17, 12, 4, 0), 'qR': (3, 9, 14, 17, 12, 4, 0),
            'hL': (-0.2, -0.3, -0.2), 'hR': (0.2, -0.3, -0.2), 'gL': (0, 0, -1, 1, 0, 0), 'gR': (0, 0, -1, -1, 0, 0),
            'eL': (-0.7, -0.7, 0.3), 'eR': (0.7, -0.7, 0.3), 'iL': (0,), 'iR': (0,)}

    def __init__(self, dur, loop=0, fps=30, base=None, **rest):
        self.dur, self.loop, self.fps = dur, loop, fps
        self.rest = dict(self.REST)
        if base:
            self.rest.update(base)
        self.rest.update(rest)
        self.keys, self.wave = {}, []

    def at(self, t, **ch):
        for c, v in ch.items():
            self.keys.setdefault(c, []).append((t, np.atleast_1d(np.asarray(v, float))))
        return self

    def osc(self, ch, amp, cycles, phase=0.0):
        """Adds amp * sin(2 pi (cycles t / dur + phase)): breathing, sway."""
        self.wave.append((ch, np.atleast_1d(np.asarray(amp, float)), cycles, phase))
        return self

    def curve(self, c, t):
        from scipy.interpolate import PchipInterpolator
        k = sorted(self.keys.get(c, []), key=lambda a: a[0])
        rest = np.atleast_1d(np.asarray(self.rest[c], float))
        if not k:
            v = np.tile(rest, (len(t), 1))
        elif len(k) == 1:
            v = np.tile(k[0][1], (len(t), 1))
        else:
            x, y = np.array([a[0] for a in k]), np.array([a[1] for a in k])
            if self.loop:
                x, y = np.concatenate([x - self.dur, x, x + self.dur]), np.concatenate([y, y, y])
            v = PchipInterpolator(x, y, axis=0, extrapolate=False)(np.clip(t, x[0], x[-1]))
        for ch, a, n, p in self.wave:
            if ch == c:
                v = v + a * np.sin(2 * np.pi * (n * t / self.dur + p))[:, None]
        return v

    def build(self, **extra):
        n = int(round(self.dur * self.fps)) + (0 if self.loop else 1)
        t = np.arange(n) * (self.dur / (n if self.loop else n - 1))
        C = {c: self.curve(c, t) for c in self.rest}
        W = np.tile(np.eye(3), (n, NJ, 1, 1))
        e = lambda v: euler(v[:, 0], v[:, 1], v[:, 2])
        W[:, 0] = e(C['pel'])
        W[:, J['chest']] = e(C['ch'])
        W[:, J['spine']] = mix(W[:, 0], W[:, J['chest']], 0.45)
        W[:, J['head']] = e(C['hd'])
        W[:, J['neck']] = mix(W[:, J['chest']], W[:, J['head']], 0.5)
        hip = POS[0] + C['hip']
        for i in range(n):
            for s in 'LR':
                p = C['f' + s][i]
                ball = np.array([p[0], p[1] + BALL_Y, p[2]])
                yaw, pitch = C['a' + s][i]
                own = C['s' + s][i][0]
                foot = flat_foot(yaw, pitch)
                tp = 0 if pitch < 0 and p[1] < 0.03 else (pitch if pitch > 0 else pitch * min(1, p[1] / 0.08))
                pole = C['k' + s][i]
                set_leg(W[i], [hip[i]], s, ball, foot, tp, pole)
                if own > 0:                                         # the foot follows the shin, the shin follows the ankle and that one the foot: approached in small steps
                    for _ in range(80):
                        foot = mix(foot, mix(flat_foot(yaw, pitch), W[i, J['shin' + s]] @ axis_rot(X, pitch * RAD), own), 0.3)
                        set_leg(W[i], [hip[i]], s, ball, foot, tp, pole)
                    W[i, J['toe' + s]] = mix(W[i, J['toe' + s]], foot @ axis_rot(X, 6 * RAD), own)
                free_arm(W[i], s, *C['q' + s][i])
                w = C['i' + s][i][0]
                if w > 0:
                    self.arm(W, hip, i, s, C, w)
        return finish(Motion(W, hip, self.dur / max(n - 1, 1)), self.loop, dur=self.dur, **extra)

    @staticmethod
    def arm(W, hip, i, s, C, w):
        B = W[i, J['chest']]
        P = Motion(W[i:i + 1], hip[i:i + 1], 1).pos()[0]
        tgt = P[J['chest']] + B @ C['h' + s][i]
        # the shoulder girdle follows a far or high reach
        d = tgt - P[J['arm' + s]]
        far = np.clip((np.linalg.norm(d) - 0.42) / 0.16, 0, 1) * 0.35
        up = np.clip(unit(d) @ B[:, 1], 0, 1) * 0.35
        cl = POS[J['arm' + s]] - POS[J['clav' + s]]
        c0 = B @ cl
        W[i, J['clav' + s]] = mix(np.eye(3), rv2m(np.cross(unit(c0), unit(d))), 0.5 * max(far, up)) @ B
        root = Motion(W[i:i + 1], hip[i:i + 1], 1).pos()[0][J['arm' + s]]
        a, b, _ = ik('arm' + s, root, tgt, B @ C['e' + s][i])
        g = C['g' + s][i]
        H = B @ hand_rot(s, g[:3], g[3:])
        fore = twist(b, H, unit(POS[J['hand' + s]] - POS[J['fore' + s]]), 0.55)
        for name, R in (('arm', a), ('fore', fore), ('hand', H)):
            j = J[name + s]
            W[i, j] = mix(W[i, j], R, w)


def twist(R, target, axis, k):
    """Turn R about its own (bind space) axis by the share k of the twist that would bring it closest to target."""
    q = m2q(R.T @ target)
    a = 2 * np.arctan2(q[:3] @ axis, q[3])
    a = (a + np.pi) % (2 * np.pi) - np.pi
    return R @ axis_rot(axis, a * k)


STAND = {'hip': (0.022, -0.012, 0.0), 'pel': (4, -3, 2.0), 'ch': (1, 0, -0.5), 'hd': (0, -1, 0),
         'fL': (-0.14, 0, -0.16), 'fR': (0.115, 0, -0.055), 'aL': (17, 0), 'aR': (-10, 0), 'kL': (-0.35, 0, -1), 'kR': (0.2, 0, -1),
         'qL': (2, 9, 18, 20, 14, 5, 0), 'qR': (0, 9, 18, 18, 14, 5, 0)}


def breathe(a, n, k=1.0):
    """n breaths over the clip: ribs, shoulders and a little pelvis."""
    a.osc('ch', (0, 0.9 * k, 0), n).osc('hip', (0, 0.0025 * k, 0), n, -0.06)
    for s in 'LR':
        a.osc('q' + s, (0.6 * k, 0.5 * k, 0, 0.8 * k, 0, 0, 1.1 * k), n, -0.04)
    return a


def actions():
    A = {}
    # ---- standing about (lobby); the weight rests on the right leg
    a = Act(6.4, 1, 10, STAND)
    a.osc('hip', (0.006, 0, 0.003), 1, 0.1).osc('pel', (0.8, 0, 0.5), 1, 0.05).osc('ch', (1.2, 0, 0.3), 1, 0.2).osc('hd', (1.6, 0.6, 0), 1, 0.35).osc('hd', (0, 0.5, 0.4), 2, 0.1)
    A['stand'] = breathe(a, 2)

    # ---- crouched, right heel up
    a = Act(4.0, 1, 10, dict(hip=(0.0, -0.455, 0.02), pel=(-12, -14, 0), ch=(-4, -27, 0), hd=(0, -3, 0), fL=(-0.13, 0, -0.36), fR=(0.15, 0, 0.16),
                             aL=(6, 0), aR=(-14, -52), kL=(-0.35, 0.1, -1), kR=(0.45, -0.2, -1), qL=(38, 14, 16, 62, 20, 0, 0), qR=(30, 16, 16, 66, 20, 0, 0)))
    a.osc('hip', (0.004, 0, 0.002), 1, 0.2).osc('ch', (0.8, 0, 0.4), 1, 0.1)
    A['crouch_idle'] = breathe(a, 1)

    # ---- sliding on the left hip, left shin folded under the leading right leg
    a = Act(0.4, 0, 30)
    a.at(0, hip=(0, -0.30, 0.02), pel=(-8, 6, -4), ch=(-6, -8, -2), hd=(0, -2, 0), fL=(-0.10, 0.10, 0.10), fR=(0.10, 0.04, -0.52), aL=(-10, -40), aR=(-6, 14),
         kL=(-0.5, 0.1, -1), kR=(0.25, 0.4, -1), qL=(-10, 28, 10, 40, 10, 0, 0), qR=(14, 24, 10, 50, 10, 0, 0), sL=0.5, sR=0)
    a.at(0.07, fL=(-0.05, 0.16, -0.08))                                 # the left foot passes below the hips as long as there is room
    a.at(0.13, hip=(-0.02, -0.56, 0.05), pel=(-14, 24, -12), ch=(-10, 4, -6), fL=(0.05, 0.09, -0.24), fR=(0.12, 0.08, -0.74), aL=(-30, -30), aR=(-10, 40), sL=1, sR=0)
    a.at(0.27, hip=(-0.03, -0.815, 0.09), pel=(-18, 38, -18), ch=(-12, 18, -8), hd=(0, 0, -2), fL=(0.10, 0.035, -0.28), fR=(0.15, 0.115, -0.77), aL=(-60, -25), aR=(-14, 58),
         kL=(-1, 0.25, -0.5), kR=(0.35, 1, -0.4), qL=(-28, 40, 10, 34, 10, 0, 4), qR=(20, 26, 10, 60, 10, 0, 0))
    a.at(0.4, hip=(-0.03, -0.805, 0.09), pel=(-18, 36, -17), ch=(-12, 16, -8), fR=(0.15, 0.11, -0.79), aR=(-14, 56), qL=(-26, 38, 10, 36, 10, 0, 4), qR=(20, 26, 10, 60, 10, 0, 0))
    A['slide'] = a

    # ---- in the air: jump_up runs from take-off to the highest point, fall from there to a fast drop
    a = Act(0.36, 0, 30)
    a.at(0, pel=(-4, -8, 0), ch=(4, -12, 0), hd=(0, 2, 0), hip=(0, 0.015, 0), fL=(-0.10, 0.015, 0.10), aL=(4, -58), fR=(0.10, 0.24, -0.30), aR=(-5, -14),
         qL=(38, 14, 18, 70, 20, 0, 2), qR=(-24, 16, 10, 62, 20, 0, 0))
    a.at(0.12, fL=(-0.10, 0.12, 0.20), aL=(4, -56), fR=(0.10, 0.33, -0.31), aR=(-5, -10), ch=(5, -10, 0), qL=(46, 18, 18, 72, 20, 0, 4))
    a.at(0.36, pel=(-3, -9, 0), ch=(2, -11, 0), hd=(0, 0, 0), hip=(0, 0, 0), fL=(-0.115, 0.22, 0.11), aL=(4, -40), fR=(0.115, 0.29, -0.27), aR=(-5, -14),
         qL=(20, 30, 14, 58, 20, 0, 5), qR=(2, 30, 12, 56, 20, 0, 3))
    A['jump_up'] = a
    a = Act(0.6, 0, 20)
    a.at(0, pel=(-3, -9, 0), ch=(2, -11, 0), fL=(-0.115, 0.22, 0.11), aL=(4, -40), fR=(0.115, 0.29, -0.27), aR=(-5, -14), qL=(20, 30, 14, 58, 20, 0, 5), qR=(2, 30, 12, 56, 20, 0, 3))
    a.at(0.25, pel=(-2, -6, 0), ch=(1, -9, 0), hd=(0, -4, 0), fL=(-0.13, 0.12, 0.03), aL=(5, -30), fR=(0.13, 0.17, -0.20), aR=(-6, -14), qL=(8, 44, 12, 42, 20, 0, 8), qR=(-4, 42, 12, 42, 20, 0, 7))
    a.at(0.6, pel=(0, -4, 0), ch=(0, -10, 0), hd=(0, -10, 0), hip=(0, 0.01, 0), fL=(-0.15, 0.015, -0.03), aL=(7, -22), fR=(0.15, 0.03, -0.15), aR=(-7, -14), qL=(-6, 58, 10, 34, 20, 0, 12), qR=(-14, 56, 10, 34, 20, 0, 11))
    A['fall'] = a

    # ---- landings: used as an offset on top of standing or running
    a = Act(0.42, 0, 30)
    a.at(0, hip=(0, -0.01, 0), pel=(0, -2, 0), ch=(0, -5, 0), hd=(0, 0, 0), qL=(-4, 30, 12, 34, 14, 0, 6), qR=(-6, 28, 12, 34, 14, 0, 6))
    a.at(0.09, hip=(0, -0.125, 0.015), pel=(0, -10, 0)).at(0.12, ch=(0, -17, 0), qL=(6, 16, 14, 30, 14, 0, -3), qR=(4, 16, 14, 30, 14, 0, -3)).at(0.13, hd=(0, -7, 0))
    a.at(0.25, hip=(0, -0.05, 0.005), pel=(0, -5, 0), ch=(0, -8, 0)).at(0.42, hip=(0, 0, 0), pel=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), qL=a.rest['qL'], qR=a.rest['qR'])
    A['land_soft'] = a
    a = Act(0.9, 0, 30, fL=(-0.15, 0, -0.18), fR=(0.15, 0, -0.08), aL=(10, 0), aR=(-12, 0), kL=(-0.4, 0, -1), kR=(0.45, 0, -1))
    a.at(0, hip=(0, -0.03, 0), pel=(0, -4, 0), ch=(0, -8, 0), hd=(0, -6, 0), qL=(-6, 50, 12, 32, 14, 0, 10), qR=(-10, 48, 12, 32, 14, 0, 10))
    a.at(0.15, hip=(0, -0.40, 0.09), pel=(0, -26, 0)).at(0.19, ch=(0, -46, 0), qL=(34, 24, 14, 30, 14, 0, -4), qR=(30, 24, 14, 30, 14, 0, -4)).at(0.22, hd=(0, -26, 0))
    a.at(0.33, hip=(0, -0.38, 0.09), pel=(0, -25, 0), ch=(0, -43, 0)).at(0.42, hd=(0, -12, 0), qL=(36, 18, 14, 36, 14, 0, 0), qR=(32, 18, 14, 36, 14, 0, 0))
    a.at(0.62, hip=(0, -0.13, 0.03), pel=(0, -11, 0)).at(0.66, ch=(0, -17, 0)).at(0.9, hip=(0, 0, 0), pel=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), qL=a.rest['qL'], qR=a.rest['qR'])
    A['land_hard'] = a

    # ---- over a ledge; time runs with the climb of the simulation, whose body rises during the first two thirds
    a = Act(1.0, 0, 20, iL=1, iR=1, gL=(0.1, 0.25, -1, 0, -1, -0.1), gR=(-0.1, 0.25, -1, 0, -1, -0.1), eL=(-0.8, -0.3, 0.4), eR=(0.8, -0.3, 0.4))
    a.at(0, hip=(0, -0.05, 0.02), pel=(0, -10, 0), ch=(0, -16, 0), hd=(0, 6, 0), fL=(-0.10, 0, 0.12), aL=(4, -38), fR=(0.12, 0.26, -0.22), aR=(-8, -10), hL=(-0.2, 0.02, -0.48), hR=(0.2, 0.02, -0.48))
    a.at(0.30, hip=(0, 0.0, 0.03), pel=(2, -30, 0), ch=(2, -44, 0), hd=(0, -6, 0), fL=(-0.12, 0.05, 0.36), aL=(4, -66), fR=(0.14, 0.36, -0.10), aR=(-10, -26), hL=(-0.21, -0.22, -0.42), hR=(0.21, -0.22, -0.42))
    a.at(0.52, hip=(0.02, -0.18, 0.04), pel=(6, -38, 4), ch=(4, -52, 2), hd=(0, -16, 0), fL=(-0.13, 0.18, 0.46), aL=(4, -72), fR=(0.15, 0.17, -0.20), aR=(-12, -6), hL=(-0.21, -0.42, -0.30), hR=(0.21, -0.42, -0.30))
    a.at(0.68, hip=(0.03, -0.38, -0.02), pel=(6, -30, 4), ch=(4, -44, 2), fL=(-0.13, 0.24, 0.28), aL=(4, -58), fR=(0.15, 0.0, -0.20), aR=(-12, 0), kR=(0.3, 0, -1), hL=(-0.22, -0.40, -0.26), hR=(0.22, -0.36, -0.28))
    a.at(0.85, hip=(0.02, -0.27, -0.02), pel=(0, -18, 0), ch=(0, -28, 0), fL=(-0.13, 0.13, -0.10), aL=(5, -22), fR=(0.14, 0.0, -0.05), aR=(-10, -8), hL=(-0.24, -0.34, -0.22), hR=(0.24, -0.3, -0.24))
    a.at(1.0, hip=(0, -0.10, 0), pel=(0, -9, 0), ch=(0, -14, 0), hd=(0, -4, 0), fL=(-0.12, 0.0, -0.34), aL=(6, 4), fR=(0.12, 0.0, 0.10), aR=(-8, -24), hL=(-0.24, -0.34, -0.2), hR=(0.24, -0.3, -0.24))
    A['mantle'] = a
    return A


HOLD_MALLET = ((-0.32, -0.69, -0.64), (-0.91, 0.42, 0))                          # right hand on the handle: fingers, palm in the frame of the weapon (js/anim.js CARRY.mallet.R)
MALLET = 0.29                                                                    # between the two grips of the handle; the left hand holds the rear one


def glide(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def mix3(a, b, t):
    return tuple(np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t)


def interp(x, y):
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(np.asarray(x, float), np.asarray(y, float), axis=0)


def grasp(q, p, hold):
    """Right wrist and hand of somebody who holds a weapon (rotation q in the frame of the chest) at the point p, measured from the middle of the shoulders."""
    f, n = (q @ unit(np.array(v, float)) for v in hold)
    return dict(hR=np.array([0, POS[J['armR']][1] - POS[J['chest']][1], 0]) + p - 0.082 * f - 0.028 * n, gR=(*f, *n))


def melee():
    A = {}
    low = dict(hip=(0, -0.055, 0), pel=(-10, -6, 0), fL=(-0.13, 0, -0.32), fR=(0.14, 0, 0.05), aL=(4, 0), aR=(-24, -8), kL=(-0.25, 0, -1), kR=(0.4, 0, -1), iR=1,
               qL=(24, 16, 16, 72, 22, 0, 0), hd=(0, -2, 0), eR=(0.8, -0.7, 0.35))
    # Every stroke starts from rest in the pose in which the weapon is carried (js/anim.js CARRY) and gathers speed up to the moment it lands.
    def carried(ch, off, ypr, hold):
        B = euler(*ch)
        return grasp(B.T @ euler(*ypr), B.T @ np.array(off), hold)
    still = lambda t, **k: a.at(t - 0.03, **k).at(t, **k)
    # ---- paper knife: forehand cut, then the backhand on the way back (0.36 s each, the blade lands after 0.08 s)
    a = Act(0.72, 0, 60, low)
    f_, g_ = (-0.1, 0.35, -1, -0.95, -0.2, 0.1), (-0.75, 0.15, -0.6, -0.4, -0.9, 0.2)
    ready = carried((-14, -8, 0), (0.20, -0.17, -0.31), (8, 12, 0), ((0, -0.35, -0.95), (-1, 0, 0)))
    still(0, ch=(-14, -8, 0), pel=(-10, -6, 0), hip=(0, -0.055, 0), **ready)
    a.at(0.09, ch=(4, -13, -1), hR=(0.08, 0.09, -0.53), gR=f_, hip=(0, -0.07, -0.035), pel=(-6, -8, 0)).at(0.185, ch=(24, -14, -4), hR=(-0.23, -0.05, -0.40), gR=g_, pel=(1, -8, 0), hip=(0, -0.075, -0.045))
    a.at(0.27, ch=(24, -11, -3), hR=(-0.24, -0.06, -0.34), hip=(0, -0.065, -0.03))
    still(0.36, ch=(21, -9, -2), hR=(-0.21, 0.0, -0.31), gR=(-0.8, 0.35, -0.42, -0.32, -0.92, 0.2), pel=(0, -7, 0), hip=(0, -0.06, -0.01))
    a.at(0.45, ch=(4, -13, 0), hR=(0.05, 0.10, -0.54), gR=(-0.35, 0.2, -1, -0.25, -0.95, 0), hip=(0, -0.075, -0.04), pel=(-6, -9, 0))
    a.at(0.545, ch=(-24, -11, 3), hR=(0.39, 0.06, -0.34), gR=(0.55, 0.15, -0.8, -0.35, -0.93, -0.1), pel=(-13, -7, 0)).at(0.60, ch=(-23, -9, 3), hR=(0.385, 0.01, -0.30))
    a.at(0.72, ch=(-14, -8, 0), hip=(0, -0.055, 0), pel=(-10, -6, 0), **ready)
    for t, y in ((0, 0), (0.09, 8), (0.2, -12), (0.36, 0), (0.45, 6), (0.56, 10), (0.72, 0)):
        a.at(t, qL=(24 + y, 16, 16, 72 - y, 22, 0, 0))
    A['swing_knife'] = (a, dict(ev={'hit': [0.08, 0.44], 'half': 0.36}))
    # ---- war fan: wide forehand sweep with a lunge step (0.62 s, lands after 0.14 s)
    a = Act(0.62, 0, 60, low)
    ready = carried((-16, -6, 0), (0.21, -0.19, -0.31), (6, 26, 0), ((0, -0.2, -1), (-1, 0, 0)))
    still(0, ch=(-16, -6, 0), hip=(0, -0.055, 0), pel=(-10, -6, 0), fL=(-0.13, 0, -0.32), aL=(4, 0), aR=(-24, -8), **ready)
    a.at(0.055, ch=(-24, -5, 2), hR=(0.30, -0.02, -0.22), gR=(0.22, 0.42, -0.88, -0.95, 0.2, -0.1), pel=(-14, -5, 0), hip=(0.01, -0.06, 0.01)).at(0.075, fL=(-0.13, 0.055, -0.42), aL=(4, 8))
    a.at(0.15, ch=(0, -13, 0), hR=(0.11, 0.02, -0.55), gR=(-0.15, 0.25, -1, -0.6, -0.8, 0), pel=(-6, -10, 0), hip=(0, -0.125, -0.10)).at(0.17, fL=(-0.13, 0, -0.62), aL=(4, 0))
    a.at(0.26, ch=(33, -16, -5), hR=(-0.33, -0.05, -0.33), gR=(-0.9, 0.15, -0.35, -0.2, -0.95, 0.2), hip=(0, -0.16, -0.17), pel=(8, -12, 0), aR=(-24, -30)).at(0.37, ch=(32, -13, -4), hR=(-0.33, -0.04, -0.28), hip=(0, -0.13, -0.13))
    a.at(0.38, fL=(-0.13, 0, -0.62)).at(0.48, fL=(-0.13, 0.03, -0.46)).at(0.62, ch=(-16, -6, 0), hip=(0, -0.055, 0), pel=(-10, -6, 0), fL=(-0.13, 0, -0.32), aR=(-24, -8), **ready)
    a.at(-0.03, qL=(24, 16, 16, 72, 22, 0, 0)).at(0, qL=(24, 16, 16, 72, 22, 0, 0)).at(0.17, qL=(-22, 33, 10, 42, 22, 0, 0)).at(0.31, qL=(-30, 38, 10, 34, 22, 0, 0)).at(0.62, qL=(24, 16, 16, 72, 22, 0, 0))
    A['swing_fan'] = (a, dict(ev={'hit': [0.14]}))
    # ---- the fan snaps open in front of the body and is held (parry): fingers forward, thumb up, so the leaf faces the enemy and covers chest and chin
    a = Act(0.5, 0, 60, low)
    shield = dict(hR=(0.06, 0.0, -0.43), gR=(-0.1, 0.14, -1, -1, -0.12, 0.08), ch=(0, -5, 0), hip=(0, -0.08, 0.04), pel=(-12, -4, 0), qL=(-20, 26, 10, 60, 22, 0, 2))
    still(0, ch=(-16, -6, 0), hip=(0, -0.055, 0), pel=(-10, -6, 0), qL=(24, 16, 16, 72, 22, 0, 0), **ready)
    a.at(0.11, **shield).at(0.3, **shield).at(0.5, ch=(-16, -6, 0), hip=(0, -0.055, 0), pel=(-10, -6, 0), qL=(24, 16, 16, 72, 22, 0, 0), **ready)
    A['fan_open'] = (a, dict(ev={'open': [0.05]}))
    # ---- bell mallet: lifted from the right shoulder over the head, driven into the ground in front (1.1 s, lands after 0.42 s).
    #      Given is the way of the mallet, middle between the hands from the middle of the shoulders and direction of the handle in the frame of the
    #      chest; the hand follows from the way it holds it. The swing gathers speed until it lands, a heavy thing is not flicked.
    a = Act(1.1, 0, 60, low, iL=0)
    a.at(0, ch=(-20, -6, 0)).at(0.10, ch=(-27, 1, 3)).at(0.19, ch=(-26, 11, 4)).at(0.31, ch=(-14, -9, 2)).at(0.42, ch=(4, -46, 0)).at(0.49, ch=(5, -50, 0)).at(0.66, ch=(4, -46, 0)).at(0.88, ch=(-10, -21, 1)).at(1.1, ch=(-20, -6, 0))
    a.at(0, hip=(0, -0.055, 0), pel=(-10, -6, 0), hd=(0, -2, 0)).at(0.19, hip=(0.01, 0.02, 0.03), pel=(-16, 4, 0), hd=(0, 4, 0)).at(0.31, hip=(0, -0.07, -0.07), pel=(-9, -8, 0)).at(0.42, hip=(0, -0.31, -0.16), pel=(0, -28, 0), hd=(0, -20, 0))
    a.at(0.50, hip=(0, -0.35, -0.165), pel=(0, -30, 0)).at(0.66, hip=(0, -0.32, -0.15), pel=(0, -27, 0), hd=(0, -12, 0)).at(0.88, hip=(0, -0.13, -0.05), pel=(-6, -12, 0)).at(1.1, hip=(0, -0.055, 0), pel=(-10, -6, 0), hd=(0, -2, 0))
    a.at(0, fL=(-0.13, 0, -0.32), aL=(4, 0), aR=(-24, -8)).at(0.05, fL=(-0.13, 0, -0.32)).at(0.18, fL=(-0.13, 0.07, -0.38), aL=(4, 6)).at(0.30, fL=(-0.13, 0.035, -0.56), aR=(-24, -24)).at(0.37, fL=(-0.13, 0, -0.60), aL=(4, 0)).at(0.42, aR=(-24, -42))
    a.at(0.66, fL=(-0.13, 0, -0.60), aR=(-24, -42)).at(0.86, fL=(-0.13, 0.04, -0.44)).at(1.0, fL=(-0.13, 0, -0.32)).at(1.1, fL=(-0.13, 0, -0.32), aR=(-24, -8))
    T, chest = np.arange(67) / 60, euler(*a.curve('ch', np.array([0.0]))[0])
    ready, top = chest.T @ euler(-118, 52, 83), euler(4, 130, 4)
    way = interp((12, 45, 75, 105, 130), ((-0.03, -0.35, -0.44), (-0.01, 0.0, -0.53), (0.0, 0.25, -0.50), (0.03, 0.40, -0.40), (0.03, 0.43, -0.31)))
    rest = chest.T @ np.array([0.25, -0.18, -0.34]) + ready @ np.array([0, 0, -MALLET / 2])
    hip, pel, ch = (a.curve(c, T) for c in ('hip', 'pel', 'ch'))

    def lowest(i, el, u):
        """Height of the lowest point of the drum (30 cm long across the handle, radius 10 cm, 72 cm from the middle between the hands)."""
        A, B = euler(*pel[i]), euler(*ch[i])
        P = POS[0] + hip[i] + A @ (POS[1] - POS[0]) + mix(A, B, 0.45) @ (POS[2] - POS[1])
        q = B @ euler(4 - 9 * u, el, 4 - 4 * u)
        c = P + B @ (np.array([0, POS[J['armR']][1] - POS[J['chest']][1], 0]) + way(max(el, 12))) + q @ np.array([0, 0, -0.72])
        return c[1] - 0.15 * abs(q[1, 1]) - 0.10 * np.sqrt(1 - q[1, 1] ** 2)

    def onto(i, y):
        a, b = -40.0, 60.0
        for _ in range(30):
            a, b = ((a + b) / 2, b) if lowest(i, (a + b) / 2, 1) < y else (a, (a + b) / 2)
        return a
    lands = onto(25, -0.045)
    for i, t in enumerate(T):
        u = np.clip((t - 0.18) / 0.24, 0, 1) ** 2
        el = 130 - (130 - lands) * u if t < 0.42 else onto(i, -0.045 + 0.035 * np.exp(-((t - 0.465) / 0.022) ** 2))           # wood on stone: it bounces a little and stays on the ground (4.5 cm: the fighters stand a little higher than this figure)
        q, p = euler(4 - 9 * u, el, 4 - 4 * u), way(max(el, 12))
        up, back = glide(t / 0.18), glide((t - 0.62) / 0.46)
        if up < 1:
            q, p = mix(ready, top, up), rest + (way(130) - rest) * up
        elif back > 0:
            q, p = mix(q, ready, back), p + (rest - p) * back + np.array([0.02, 0.03, -0.10]) * np.sin(np.pi * back)
        a.at(t, **grasp(q, p + q @ np.array([0, 0, -MALLET / 2]), HOLD_MALLET))
        a.at(t, eR=mix3((0.3, -1.2, -0.3), (1, -0.2, -0.6), up) if up < 1 else mix3(mix3((1, -0.2, -0.6), (0.7, -0.9, 0.3), u), (0.3, -1.2, -0.3), back))
    A['swing_mallet'] = (a, dict(ev={'hit': [0.42]}))
    return A


def reactions():
    A = {}
    # ---- flick with the left hand: from the weapon in an arc up beside the jaw, lets go after 0.17 s in front of the face, swings through
    a = Act(0.7, 0, 60, iL=1)
    for t in (-0.03, 0):
        a.at(t, ch=(-14, -5, 0), hL=(-0.08, -0.10, -0.38), gL=(0.1, 0.45, -0.9, 0.9, 0, -0.2), eL=(-0.8, -0.7, 0.3))
    a.at(0.065, hL=(-0.17, 0.01, -0.29), gL=(0.0, 0.8, -0.6, 0.75, -0.1, -0.5)).at(0.09, ch=(-2, -1, 0)).at(0.112, hL=(-0.27, 0.16, -0.23), gL=(-0.12, 0.95, -0.35, 0.5, -0.15, -0.85), eL=(-1, -0.45, 0.35))
    a.at(0.17, ch=(-10, -7, 0), hL=(-0.26, 0.31, -0.41), gL=(-0.05, 0.6, -0.85, 0.25, -0.8, -0.6), eL=(-0.9, -0.6, 0.2)).at(0.215, ch=(-18, -11, 0), hL=(-0.21, 0.20, -0.54), gL=(0.05, 0.1, -1, 0.2, -1, -0.2))
    a.at(0.34, ch=(-25, -13, 2), hL=(-0.05, -0.16, -0.45), gL=(0.3, -0.5, -0.85, 0.5, -0.5, 0.7), eL=(-0.9, -0.5, 0.2))
    a.at(0.47, ch=(-22, -11, 1), hL=(0.0, -0.25, -0.35)).at(0.7, ch=(-10, -5, 0), hL=(-0.10, -0.25, -0.32), gL=(0.2, 0.1, -1, 0.9, -0.3, 0.1))
    A['throw'] = (a, dict(ev={'go': [0.17]}))
    # ---- a gulp from the gourd in the left hand (1.2 s); the hand leaves sideways, below the beak of the mask, before the head comes down
    a = Act(1.2, 0, 24, iL=1, eL=(-0.9, -0.6, 0.1))
    a.at(0, hL=(-0.22, -0.34, -0.12), gL=(0.2, -0.6, -0.8, 0.9, -0.1, 0.3), ch=(0, -3, 0), hd=(0, -6, 0), iL=0.2).at(0.12, iL=1)
    a.at(0.26, hL=(-0.13, 0.15, -0.24), gL=(0.45, 0.8, 0.1, 0.55, -0.3, 0.9), hd=(3, 4, -2)).at(0.42, hL=(-0.11, 0.235, -0.20), gL=(0.55, 0.65, 0.45, 0.4, -0.7, 0.7), hd=(3, 21, -3), ch=(1, 4, 0))
    a.at(0.74, hL=(-0.115, 0.24, -0.185), gL=(0.55, 0.65, 0.42, 0.4, -0.7, 0.7)).at(0.82, hd=(3, 23, -3), ch=(1, 5, 0)).at(0.86, hL=(-0.215, 0.15, -0.20), gL=(0.35, 0.75, -0.25, 0.7, -0.2, 0.7))
    a.at(0.98, hL=(-0.225, 0.0, -0.24)).at(1.03, hd=(0, 2, 0), ch=(0, -1, 0))
    a.at(1.2, hL=(-0.22, -0.32, -0.14), gL=(0.2, -0.6, -0.8, 0.9, -0.1, 0.3), hd=(0, 0, 0), ch=(0, 0, 0), iL=0.2)
    A['drink'] = (a, {})
    # ---- hits: small additions to whatever the body is doing; the head comes a moment later
    zero = dict(qL=(0, 50, 0, 0, 0, 0, 0), qR=(0, 50, 0, 0, 0, 0, 0), aL=(0, 0), aR=(0, 0))

    def hit(chest, head, hip):
        a, c, h, p = Act(0.42, 0, 30, zero), np.array(chest, float), np.array(head, float), np.array(hip, float)
        a.at(0, ch=c * 0, hd=c * 0, hip=p * 0, pel=c * 0).at(0.05, ch=c, pel=c * 0.35, hip=p).at(0.045, hd=-h * 0.7).at(0.12, hd=h).at(0.15, ch=c * 0.45, pel=c * 0.2, hip=p * 0.6)
        a.at(0.24, hd=h * 0.1, ch=-c * 0.14, pel=c * 0, hip=p * 0.1).at(0.33, hd=-h * 0.1, ch=-c * 0.05).at(0.42, ch=c * 0, hd=c * 0, hip=p * 0, pel=c * 0)
        return a, dict(add=1)
    A['hit_front'] = hit((3, 11, 0), (0, 9, 0), (0, -0.012, 0.03))
    A['hit_back'] = hit((-3, -12, 0), (0, -11, 0), (0, -0.015, -0.035))
    A['hit_left'] = hit((-9, 2, 9), (-6, 0, 9), (0.03, -0.012, 0))
    A['hit_right'] = hit((9, 2, -9), (6, 0, -9), (-0.03, -0.012, 0))
    # ---- numbed by the soul bell: swaying, one hand at the temple
    a = Act(2.4, 1, 15, iL=1, hip=(0, -0.05, 0), ch=(4, -13, 0), hd=(4, -13, -4), hL=(-0.125, 0.30, -0.10), gL=(0.55, 0.75, 0.25, 0.75, -0.55, 0.1), eL=(-0.9, -0.35, -0.5), qR=(8, 16, 16, 40, 14, 0, 0))
    a.osc('hip', (0.035, 0, 0.01), 2).osc('hip', (0, 0.018, 0.012), 4, 0.1).osc('pel', (3, 0, -3), 2, 0.02).osc('ch', (5, 0, 5.5), 2, -0.06).osc('ch', (0, 3, 0), 4, 0.05)
    a.osc('hd', (7, 0, 9), 2, -0.16).osc('hd', (0, 5, 0), 4, -0.05).osc('hd', (4, 0, 3), 1, 0.3)
    A['stagger'] = (a, {})
    return A


def lobby():
    A = {}
    q = STAND['qL']
    # ---- a wave with the left hand
    a = Act(2.6, 0, 20, STAND, iL=0, eL=(-0.7, -0.75, 0.1))
    a.at(0, iL=0, hL=(-0.24, -0.38, -0.16), gL=(-0.1, -0.9, -0.3, 0.9, 0, 0.2), hd=STAND['hd'], ch=STAND['ch']).at(0.22, iL=1).at(0.45, hL=(-0.40, 0.31, -0.20), gL=(-0.12, 0.98, -0.1, 0.1, 0.1, -1), ch=(4, 1, -2), hd=(-2, 1, 4), pel=(5, -3, 2.6))
    for i, t in enumerate((0.68, 0.90, 1.12, 1.34, 1.56)):
        k = 1 if i % 2 == 0 else -1
        a.at(t, hL=(-0.40 - 0.06 * k, 0.32, -0.21), gL=(-0.12 - 0.34 * k, 0.94, -0.1, 0.1, 0.1, -1))
    a.at(1.7, ch=(4, 1, -2), hd=(-2, 1, 4), hL=(-0.39, 0.28, -0.21), gL=(-0.1, 0.96, -0.15, 0.2, 0.1, -1), pel=(5, -3, 2.6), iL=1).at(2.25, iL=1).at(2.4, hL=(-0.25, -0.36, -0.17), gL=(-0.1, -0.9, -0.3, 0.9, 0, 0.2))
    a.at(2.6, iL=0, ch=STAND['ch'], hd=STAND['hd'], pel=STAND['pel'], hL=(-0.24, -0.38, -0.16))
    A['wave'] = (a, {})
    # ---- fist and palm: the left hand lies over the right fist in front of the chest, a slight bow, hold, back. Hands with loosely
    #      curled fingers: fist = middle of the right fist; the left palm looks back at the chest and rests on it
    a = Act(3.2, 0, 20, STAND, eL=(-1, -0.45, 0.25), eR=(1, -0.45, 0.25), hd=(0, 0, 0))
    lf, ln, rf, rn = (np.array(v) for v in ((0.86, 0.42, -0.28), (0.35, -0.10, 0.93), (-0.82, 0.22, -0.53), (-0.44, -0.83, 0.33)))
    lp, rp, fist = (*lf, *ln), (*rf, *rn), np.array([0.0, 0.03, -0.365])
    wl, wr, near, lift = fist - 0.048 * ln - 0.082 * lf, fist - 0.08 * rf - 0.012 * rn, np.array([0, -0.02, 0.02]), np.array([0, 0.0, -0.025])          # the beak of the mask must clear the hands in the bow
    a.at(0, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), gL=(0.2, -0.6, -0.8, 0.9, -0.2, 0.2), gR=(-0.2, -0.6, -0.8, -0.9, -0.2, 0.2), hip=STAND['hip'], pel=STAND['pel'], ch=STAND['ch'], fL=STAND['fL'], aL=STAND['aL'])
    a.at(0.18, iL=1, iR=1).at(0.40, hL=(-0.26, -0.08, -0.34), hR=(0.27, -0.10, -0.33), fL=(-0.115, 0.03, -0.14))
    a.at(0.55, fL=(-0.095, 0, -0.09), aL=(8, 0), pel=(0, -2, 0), hip=(0, -0.004, 0.005))
    a.at(0.85, hL=wl + near, hR=wr + near, gL=lp, gR=rp, ch=(0, 2, 0), hd=(0, 1, 0)).at(1.05, hL=wl, hR=wr, ch=(0, 1, 0), hd=(0, 1, 0), pel=(0, -2, 0), hip=(0, -0.004, 0.005))
    a.at(1.45, ch=(0, -17, 0), pel=(0, -9, 0), hip=(0, -0.006, 0.035)).at(1.50, hd=(0, -13, 0)).at(1.85, ch=(0, -17.5, 0), pel=(0, -9, 0), hd=(0, -13, 0), hip=(0, -0.006, 0.035), hL=wl + lift, hR=wr + lift)
    a.at(2.30, ch=(0, 1, 0), pel=(0, -2, 0), hd=(0, 1, 0), hip=(0, -0.004, 0.005), hL=wl + near, hR=wr + near, gL=lp, gR=rp, fL=(-0.095, 0, -0.09), aL=(8, 0))
    a.at(2.62, fL=(-0.115, 0.03, -0.14)).at(2.80, hL=(-0.25, -0.2, -0.3), hR=(0.26, -0.2, -0.3), fL=STAND['fL'], aL=STAND['aL'], iL=1, iR=1)
    a.at(3.2, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), gL=(0.2, -0.6, -0.8, 0.9, -0.2, 0.2), gR=(-0.2, -0.6, -0.8, -0.9, -0.2, 0.2), hip=STAND['hip'], pel=STAND['pel'], ch=STAND['ch'], hd=(0, 0, 0))
    A['salute'] = (a, {})
    # ---- folds a letter twice and presents it with both hands
    a = Act(5.0, 0, 15, STAND, eL=(-1, -0.6, 0.2), eR=(1, -0.6, 0.2))
    down_l, down_r = (0.2, -0.6, -0.8, 0.9, -0.2, 0.2), (-0.2, -0.6, -0.8, -0.9, -0.2, 0.2)
    hold_l, hold_r = (0.55, 0.15, -0.8, 0.45, 0.6, 0.45), (-0.55, 0.15, -0.8, -0.45, 0.6, 0.45)
    a.at(0, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), gL=down_l, gR=down_r, ch=STAND['ch'], hd=STAND['hd'], pel=STAND['pel'], hip=STAND['hip']).at(0.2, iL=1, iR=1)
    a.at(0.6, hL=(-0.13, -0.12, -0.32), hR=(0.13, -0.12, -0.32), gL=hold_l, gR=hold_r, ch=(0, -5, 0), hd=(0, -20, 0))
    a.at(0.95, hR=(0.15, -0.10, -0.31)).at(1.2, hR=(0.03, -0.04, -0.33), gR=(-0.8, 0.1, -0.5, -0.1, -0.95, 0.2)).at(1.4, hR=(0.0, -0.10, -0.34)).at(1.55, hR=(0.12, -0.12, -0.32), gR=hold_r)
    a.at(1.85, hR=(0.03, -0.05, -0.33), gR=(-0.8, 0.1, -0.5, -0.1, -0.95, 0.2)).at(2.05, hR=(0.01, -0.10, -0.33)).at(2.3, hL=(-0.10, -0.12, -0.31), hR=(0.10, -0.12, -0.31), gL=hold_l, gR=hold_r, ch=(0, -5, 0), hd=(0, -20, 0), pel=(1, -3, 1))
    a.at(2.75, hL=(-0.085, -0.02, -0.46), hR=(0.085, -0.02, -0.46), gL=(0.3, 0.12, -1, 0.3, 0.95, 0.1), gR=(-0.3, 0.12, -1, -0.3, 0.95, 0.1), hd=(0, -2, 0), ch=(0, 0, 0))
    a.at(3.15, ch=(0, -13, 0), pel=(1, -7, 0.5), hd=(0, -12, 0), hip=(0.01, -0.012, 0.025), hL=(-0.085, 0.0, -0.48), hR=(0.085, 0.0, -0.48)).at(3.75, ch=(0, -13, 0), pel=(1, -7, 0.5), hd=(0, -11, 0), hip=(0.01, -0.012, 0.025), hL=(-0.085, 0.0, -0.48), hR=(0.085, 0.0, -0.48),
         gL=(0.3, 0.12, -1, 0.3, 0.95, 0.1), gR=(-0.3, 0.12, -1, -0.3, 0.95, 0.1))
    a.at(4.3, ch=(0, 0, 0), hd=(0, -1, 0), hL=(-0.16, -0.2, -0.34), hR=(0.16, -0.2, -0.34), iL=1, iR=1, pel=STAND['pel'], hip=STAND['hip'])
    a.at(5.0, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), gL=down_l, gR=down_r, ch=STAND['ch'], hd=STAND['hd'])
    A['letter'] = (a, dict(ev={'fold': [1.3, 1.95], 'give': [2.9]}))
    # ---- after a victory: feet apart, chest open, left fist on the hip
    a = Act(5.6, 1, 10, STAND, hip=(0.0, -0.022, 0.0), pel=(3, -1, 0), ch=(2, 6, 0), hd=(0, 7, 0), fL=(-0.21, 0, -0.17), fR=(0.21, 0, -0.07), aL=(20, 0), aR=(-22, 0), kL=(-0.5, 0, -1), kR=(0.5, 0, -1),
            iL=1, hL=(-0.255, -0.30, -0.055), gL=(0.75, -0.45, -0.5, 0.25, -0.6, 0.75), eL=(-1, 0.05, 0.42), qR=(-3, 14, 18, 24, 14, 4, 0))
    a.osc('hip', (0.006, 0, 0), 1).osc('hd', (3, 1.0, 0), 1, 0.2)
    A['victory'] = (breathe(a, 2, 1.7), {})
    # ---- after a defeat: head low, shoulders forward, slow breath, a small shake of the head
    a = Act(6.0, 1, 10, STAND, hip=(0.03, -0.035, 0.01), pel=(4, -7, 2.5), ch=(3, -20, -2), hd=(2, -38, 1), qL=(17, 6, 26, 10, 14, 0, -5), qR=(16, 6, 26, 10, 14, 0, -5))
    for t, y in ((0, 2), (2.6, 2), (3.0, 7), (3.5, -4), (4.0, 5), (4.5, 1), (6.0, 2)):
        a.at(t, hd=(y, -38 - 1.5 * abs(y - 2) / 5, 1))
    a.keys['hd'].pop()                  # the last key repeats the first one
    A['dejected'] = (breathe(a, 2, 1.5), {})
    # ---- idle: tugs at the cuff of the left glove, turns the hand, lets go
    a = Act(5.2, 0, 15, STAND, eL=(-1, -0.7, 0.15), eR=(1, -0.6, 0.2))
    lh, rh = (0.62, 0.10, -0.75, 0.15, -0.97, 0.05), (-0.85, 0.12, -0.3, 0.2, -0.75, 0.6)
    a.at(0, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), gL=down_l, gR=down_r, ch=STAND['ch'], hd=STAND['hd']).at(0.25, iL=1, iR=1)
    a.at(0.75, hL=(-0.07, -0.14, -0.33), hR=(0.10, -0.10, -0.30), gL=lh, gR=rh, ch=(3, -4, 0), hd=(6, -22, 2)).at(1.1, hR=(0.055, -0.115, -0.31)).at(1.3, hR=(0.055, -0.115, -0.31), hL=(-0.07, -0.14, -0.33))
    a.at(1.5, hR=(0.03, -0.09, -0.27), hL=(-0.065, -0.15, -0.345)).at(1.75, hR=(0.055, -0.115, -0.31), hL=(-0.07, -0.14, -0.33)).at(2.0, hR=(0.025, -0.085, -0.265), hL=(-0.06, -0.15, -0.35)).at(2.3, hR=(0.055, -0.115, -0.305), hL=(-0.07, -0.14, -0.33), gL=lh)
    a.at(2.8, gL=(0.35, 0.62, -0.7, 0.2, 0.55, 0.8), hL=(-0.09, -0.08, -0.33), hR=(0.17, -0.20, -0.28), gR=(-0.6, -0.2, -0.75, -0.3, -0.85, 0.4)).at(3.3, gL=(0.30, 0.66, -0.7, 0.2, 0.55, 0.8), hL=(-0.09, -0.07, -0.33), hd=(6, -20, 2), ch=(3, -4, 0))
    a.at(3.75, gL=(0.5, 0.05, -0.85, 0.35, -0.9, 0.1), hL=(-0.13, -0.18, -0.31)).at(4.3, iL=1, iR=1, hd=(0, -3, 0), ch=STAND['ch'], hL=(-0.2, -0.32, -0.24), hR=(0.21, -0.33, -0.23), gL=down_l, gR=down_r)
    a.at(5.2, iL=0, iR=0, hL=(-0.22, -0.36, -0.2), hR=(0.22, -0.36, -0.2), hd=STAND['hd'])
    A['lobby_glove'] = (a, {})
    # ---- idle: looks up to the lanterns, follows one across, comes back
    a = Act(6.0, 0, 12, STAND)
    a.at(0, hd=STAND['hd'], ch=STAND['ch'], hip=STAND['hip'], pel=STAND['pel']).at(0.7, hd=(16, 10, 2)).at(1.2, ch=(7, 5, 1)).at(1.35, hd=(26, 24, 5), hip=(0.026, -0.012, 0.008))
    a.at(2.3, hd=(24, 26, 5), ch=(8, 6, 1)).at(3.3, hd=(-6, 27, -1), ch=(0, 6, 0), pel=(1, -2, 1)).at(4.0, hd=(-16, 25, -4), ch=(-4, 6, 0)).at(4.6, hd=(-14, 22, -3), ch=(-4, 5, 0), hip=(0.018, -0.012, 0.006))
    a.at(5.4, hd=(-2, 1, 0)).at(6.0, hd=STAND['hd'], ch=STAND['ch'], hip=STAND['hip'], pel=STAND['pel'])
    breathe(a, 2)
    A['lobby_look'] = (a, {})
    return A


# ------------------------------------------------------------------ all clips

def idle_loop(m, feet, lo=4.0, hi=5.6, fps=15):
    """Best closing stretch of the standing take; the feet stay where they are on average."""
    P = m.pos()
    X_ = np.concatenate([P[:, :21].reshape(m.n, -1), np.gradient(P[:, :21], axis=0).reshape(m.n, -1) * 6], 1).astype('f4')
    best = min(((np.abs(X_[a] - X_[a + L]).mean(), a, L) for L in range(int(lo / m.dt), int(hi / m.dt)) for a in range(10, m.n - L - 10)))
    _, a, L = best
    W, hip = m.W[a:a + L + 1].copy(), m.hip[a:a + L + 1].copy()
    ramp = np.linspace(-0.5, 0.5, L + 1)
    W = W @ rv2m(-ramp[:, None, None] * rotvec(np.swapaxes(W[0], -1, -2) @ W[-1]))
    hip -= ramp[:, None] * (hip[-1] - hip[0])
    n = int(round(L * m.dt * fps))
    i = np.arange(n) * L / n
    k = np.floor(i).astype(int)
    f = i - k
    W = mix(W[k], W[k + 1], f[:, None, None])
    hip = hip[k] * (1 - f)[:, None] + hip[k + 1] * f[:, None]
    P = Motion(W, hip, 1).pos()
    c = (P[:, J['toeL']] + P[:, J['toeR']]).mean(0) / 2             # stand over the middle of the feet
    c = np.array([c[0], 0, c[2] + 0.112])
    hip = hip - c
    for s, turn_out in (('L', 8), ('R', -26)):
        ball = feet[s][1][a:a + L].mean(0) - c
        ball[1] = BALL_Y
        yaw = np.degrees(np.median(heading(m.W[a:a + L, J['foot' + s]])))
        for q in range(n):
            pole = axis_rot(Y, yaw * RAD) @ FWD + 0.4 * -W[q, 0][:, 2]
            set_leg(W[q], [hip[q]], s, ball, flat_foot(yaw, 0), 0, pole)
    lean = euler(0, -9)                 # the performer leans back against the weight of his rifle; ours are lighter
    W[:, J['spine']], W[:, J['chest']] = mix(np.eye(3), lean, 0.5) @ W[:, J['spine']], lean @ W[:, J['chest']]
    settle_head(W, 0, 0.5)
    for q in range(n):
        b = np.sin(2 * np.pi * 2 * q / n)
        free_arm(W[q], 'L', 9 + 0.5 * b, 11 + 0.5 * b, 18, 30 + b, 16, 5, 1.2 * b)
        free_arm(W[q], 'R', 4 + 0.5 * b, 11 + 0.5 * b, 18, 28 + b, 16, 5, 1.2 * b)
    return finish(Motion(W, hip, L * m.dt / n), 1, dur=L * m.dt)


def build(src):
    take = {n: retarget(os.path.join(src, 'Swat_%s.bvh' % n)) for n in ('ID', 'FW', 'FR', 'BW', 'BR', 'SW', 'SR')}
    cyc = {n: cycles(*take[n]) for n in take if n != 'ID'}
    out = {'idle': idle_loop(*take['ID'])}
    side = lambda x, f: unit(LEFT * x + FWD * f)
    for name, t, want, along, k, vmin, turn in (
            ('walk_f', 'FW', None, FWD, 5, 0.85, 30), ('trot_f', 'FR', None, FWD, 5, 1.2, 45),
            ('walk_b', 'BW', None, Z, 5, 0.5, 45), ('trot_b', 'BR', None, Z, 5, 0.85, 45),
            ('walk_l', 'SW', side(0.9, 0.3), LEFT, 4, 0.55, 45), ('walk_r', 'SW', side(-0.8, 0.5), -LEFT, 4, 0.55, 45),
            ('trot_l', 'SR', side(0.9, 0.4), LEFT, 4, 0.7, 55), ('trot_r', 'SR', side(-0.8, 0.6), -LEFT, 4, 0.7, 55)):
        out[name] = mocap_loop(pick(cyc[t], want, k, vmin, turn), along)
    R = {k: solve_leg(**g) for k, g in GAITS.items()}
    out['jog_f'] = run_loop(R['jog'], lean=6, yawp=5, yawt=9, arm=(-12, 28), elbow=(80, 12))
    out['run_f'] = run_loop(R['run'], lean=9)
    out['sprint_f'] = run_loop(R['sprint'], lean=13, yawp=8, yawt=14, arm=(-9, 42), elbow=(90, 18))
    out['run_b'] = run_loop(R['back'], lean=12, yawp=4, yawt=7, width=0.06, arm=(-6, 18), elbow=(75, 8))
    out['run_l'] = run_loop(R['side'], move=90, pel=40, lean=7, arm=(-10, 22), elbow=(80, 10))
    out['run_r'] = run_loop(R['side'], move=-90, pel=-50, lean=7, arm=(-10, 22), elbow=(80, 10))
    low = dict(v=2.1, T=0.70, beta=0.55, hip_y=0.605, lean=43)
    out['crouch_f'] = low_loop(**low)
    out['crouch_b'] = low_loop(move=180, **low)
    out['crouch_l'] = low_loop(move=90, pel=25, **low)
    out['crouch_r'] = low_loop(move=-90, pel=-35, **low)
    out['wade'] = low_loop(2.7, 0.80, 0.43, hip_y=0.83, lean=14, lift=0.30, width=0.09, head=-3, bob=0.02, arm=(-6, 20), elbow=(70, 8), knee_out=0.2)
    for group in (actions(), melee(), reactions(), lobby()):
        for name, a in group.items():
            a, extra = a if isinstance(a, tuple) else (a, {})
            out[name] = a.build(**extra)
    return out


def save(path, out):
    w, clips = sfa.Writer(), {}
    for name, c in out.items():
        q = m2q(c['m'].local())
        d = {'n': c['m'].n, 'loop': c['loop'], 'vel': [round(float(c['v'][0]), 4), round(float(c['v'][2]), 4)], 'dur': round(float(c['dur']), 4),
             'q': w.add(np.round(q.reshape(-1, 4) * 32767), 'i16'), 'h': w.add(np.round(c['m'].hip - POS[0], 5), 'f32')}
        if c.get('con'):
            d['con'] = {s: [round(float(x), 4) for x in v] for s, v in c['con'].items()}
        for k in ('ev', 'add'):
            if c.get(k):
                d[k] = c[k]
        clips[name] = d
    return w.save(path, {'v': 1, 'kind': 'clips', 'fps': 30, 'joints': JOINTS, 'parent': PARENT, 'pos': POS.round(5).tolist(), 'clips': clips})


if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(HERE))
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'minigame', 'sub', 'core', 'clips.bin')
    clips = build(src)
    size = save(dst, clips)
    print('%d clips, %d frames, %d bytes' % (len(clips), sum(c['m'].n for c in clips.values()), size))
