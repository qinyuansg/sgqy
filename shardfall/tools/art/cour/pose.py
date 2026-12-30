"""Reads an exported courier back and poses it with the game's own maths: rotations about the joint positions of the bind pose."""
import math
import numpy as np
from ff import sfa

TAU = 2 * math.pi


def rot(axis, deg):
    """Rotation matrix; axis = 'x' 'y' 'z' or a vector, degrees, right hand rule"""
    a = dict(x=(1, 0, 0), y=(0, 1, 0), z=(0, 0, 1)).get(axis, axis) if isinstance(axis, str) else axis
    a = np.asarray(a, float) / np.linalg.norm(a)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def swing(a, b):
    """Shortest rotation that turns direction a into b"""
    a, b = np.asarray(a, float) / np.linalg.norm(a), np.asarray(b, float) / np.linalg.norm(b)
    v = np.cross(a, b)
    n = np.linalg.norm(v)
    if n < 1e-9:
        return np.eye(3)
    return rot(v / n, math.degrees(math.atan2(n, a @ b)))


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def unoct(q):
    p = q.astype(float) / 127
    z = 1 - np.abs(p).sum(1)
    t = np.maximum(-z, 0)[:, None]
    p = p - np.where(p >= 0, 1, -1) * t
    return unit(np.concatenate([p, z[:, None]], 1))


class Rig:
    """Joints with parents and bind positions; all joints have identity rotation in the bind pose"""

    def __init__(s, names, parent, pos):
        """parent = index or name or None / -1"""
        s.names = list(names)
        s.parent = [-1 if p is None else s.names.index(p) if isinstance(p, str) else int(p) for p in parent]
        s.pos = np.asarray(pos, float)

    def world(s, turns=None, root=(0, 0, 0)):
        """turns = {joint: local rotation matrix}, root = offset of the root (or {root joint: offset}). Returns joint rotations and positions."""
        R, P = [], []
        for i, n in enumerate(s.names):
            L = (turns or {}).get(n, np.eye(3))
            p = s.parent[i]
            if p < 0:
                R.append(L)
                P.append(s.pos[i] + np.asarray(root.get(n, (0, 0, 0)) if isinstance(root, dict) else root, float))
            else:
                R.append(R[p] @ L)
                P.append(P[p] + R[p] @ (s.pos[i] - s.pos[p]))
        return np.array(R), np.array(P)

    def move(s, V, W, turns=None, root=(0, 0, 0)):
        """Skinned points: W (n, joints)"""
        R, P = s.world(turns, root)
        X = np.zeros_like(V)
        for i in range(len(s.names)):
            k = W[:, i] > 0
            if k.any():
                X[k] += W[k, i:i + 1] * ((V[k] - s.pos[i]) @ R[i].T + P[i])
        return X


class Skin(Rig):
    """An exported skin read back from its file"""

    def __init__(s, path):
        s.doc, blob = sfa.load(path)
        k = s.doc['skel']
        Rig.__init__(s, k['names'], k['parent'], k['pos'])
        s.tex, s.mats = s.doc['tex'], s.doc['mats']
        V, N, T, U, C, J, K, F, M = ([] for _ in range(9))
        n = 0
        for m in s.doc['meshes']:
            q = m['q']
            g = lambda k: sfa.stream(blob, m[k])
            V.append(np.array(q[:3]) + g('p') * q[3])
            N.append(unoct(g('nr')))
            t = g('tn')
            T.append(np.concatenate([unoct(t[:, :2]), np.where(t[:, 2:3] > 0, -1.0, 1.0)], 1))
            U.append(g('uv') / 32767 * m['us'] + np.array(m['uo']))
            C.append(g('c') / 255)
            J.append(g('j').astype(int))
            K.append(g('w') / 255)
            i = g('i').reshape(-1, 3).astype(int)
            F.append(i + n)
            M.append(np.full(len(i), m['mat']))
            n += len(V[-1])
        s.V, s.N, s.T, s.uv, s.col, s.J, s.K, s.F, s.M = (np.concatenate(x) for x in (V, N, T, U, C, J, K, F, M))

    def pose(s, turns=None, root=(0, 0, 0)):
        R, P = s.world(turns, root)
        d = s.V[:, None] - s.pos[s.J]
        X = np.einsum('nkij,nkj->nki', R[s.J], d) + P[s.J]
        return (X * s.K[..., None]).sum(1), unit((np.einsum('nkij,nj->nki', R[s.J], s.N) * s.K[..., None]).sum(1))


# ------------------------------------------------------------------ test poses

class Poser:
    """Collects joint rotations. Bones are aimed in world space: at(joint, direction) turns the bone that starts in the joint."""
    END = {'arm': 'fore', 'fore': 'hand', 'thigh': 'shin', 'shin': 'foot', 'foot': 'toe', 'spine': 'chest', 'chest': 'neck', 'neck': 'head'}

    def __init__(s, rig):
        s.rig, s.t, s.root = rig, {}, np.zeros(3)

    def ix(s, j):
        return s.rig.names.index(j)

    def turn(s, j, axis, deg):
        """Add a rotation about an axis of the parent's frame"""
        s.t[j] = rot(axis, deg) @ s.t.get(j, np.eye(3))
        return s

    def bone(s, j):
        side = j[-1] if j[-1] in 'LR' else ''
        return s.rig.pos[s.ix(s.END[j[:-1] if side else j] + side)] - s.rig.pos[s.ix(j)]

    def hold(s, j, M):
        """Give a joint the world rotation M"""
        R, _ = s.rig.world(s.t, s.root)
        p = s.rig.parent[s.ix(j)]
        s.t[j] = (R[p].T if p >= 0 else np.eye(3)) @ M
        return s

    def at(s, j, d, twist=0.0):
        """Point a bone along the world direction d; twist (deg) about the bone"""
        R, _ = s.rig.world(s.t, s.root)
        p = s.rig.parent[s.ix(j)]
        Rp = R[p] if p >= 0 else np.eye(3)
        return s.hold(j, rot(np.asarray(d, float), twist) @ swing(Rp @ s.bone(j), d) @ Rp)

    def reach(s, side, target, pole, a='arm', b='fore', c='hand'):
        """Two bones to a target point; pole = direction in which the elbow (knee) goes"""
        R, P = s.rig.world(s.t, s.root)
        A = P[s.ix(a + side)]
        L1, L2 = np.linalg.norm(s.bone(a + side)), np.linalg.norm(s.bone(b + side))
        d = np.asarray(target, float) - A
        D = min(np.linalg.norm(d), (L1 + L2) * .999)
        u = d / np.linalg.norm(d)
        k = (L1 ** 2 + D ** 2 - L2 ** 2) / (2 * L1 * D)
        p = np.asarray(pole, float)
        p = unit(p - u * (p @ u))
        e = A + u * L1 * k + p * L1 * math.sqrt(max(0, 1 - k * k))
        s.at(a + side, e - A)
        s.at(b + side, A + u * D - e)
        return s

    def skirt(s, knee=.132, ankle=.100, sway=(0, 0)):
        """The rule for the game: every skirt joint hangs along gravity, never closer to the body than in the bind pose, and is turned outwards
        until its line passes outside both knees (upper joints) or knees and ankles (lower joints). All angles are measured in the frame of the hips."""
        R, P = s.rig.world(s.t, s.root)
        H = R[0]
        g = H.T @ np.array([0, -1.0, 0])                                                 # gravity seen from the hips
        pts = [[(H.T @ (P[s.ix(j + sd)] - P[0]), r) for sd in 'LR'] for j, r in (('shin', knee), ('foot', ankle))]

        def need(A, o, L, balls):
            """Smallest angle (deg, 0 = straight down, + = outwards along o) that clears the balls"""
            q = -90.0
            for c, r in balls:
                f, u = (c - A) @ o, A[1] - c[1]
                D = math.hypot(f, u)
                if u > -L * .8 and f > -r and D < L + r:                                 # in front of the joint and not above the panel
                    q = max(q, math.degrees(math.atan2(f, u) + math.asin(min(1, r / max(D, r)))))
            return q
        for k, o in (('F', (0, 0, -1.0)), ('B', (0, 0, 1.0)), ('L', (-1.0, 0, 0)), ('R', (1.0, 0, 0))):
            o = np.array(o)
            j, j2 = s.ix('sk' + k), s.ix('sk' + k + '2')
            A = s.rig.pos[j] - s.rig.pos[0]
            b = s.rig.pos[j2] - s.rig.pos[j]
            L = np.linalg.norm(b)
            rest = math.degrees(math.atan2(b @ o, -b[1]))
            hang = math.degrees(math.atan2(g @ o, -g[1]))
            side = k in 'LR'
            q = max(rest, min(hang, 100), min(need(A, o, L, pts[0] if not side else pts[0]['LR'.index(k):][:1]), 38 if side else 125))
            dirn = lambda q: np.array([0, -math.cos(math.radians(q)), 0]) + o * math.sin(math.radians(q))
            B = A + dirn(q) * L
            q2 = max(min(rest, q), min(hang, 100), min(need(B, o, .34, pts[1] if not side else pts[1]['LR'.index(k):][:1]), 60 if side else 125))
            ax = np.cross((0, -1.0, 0), o)
            s.t['sk' + k] = rot(ax, q - rest)
            s.t['sk' + k + '2'] = rot(ax, q2 - q)
        return s


def drape(posers, js, hold=1.5, wind=(0, 0), back=None):
    """Turn the robe joints of the posers {name: Poser or list of Posers played at 60 Hz} the way the game's own cloth does. js = its file cloth.js"""
    import json
    import os
    import subprocess

    def flat(p):
        R, P = p.rig.world(p.t, p.root)
        return np.concatenate([R, (P - np.einsum('nij,nj->ni', R, p.rig.pos))[:, :, None]], 2).ravel().tolist()
    seq = {k: v if isinstance(v, list) else [v] for k, v in posers.items()}
    rig = next(iter(seq.values()))[0].rig
    q = dict(pos=rig.pos.tolist(), poses={k: [flat(p) for p in v] for k, v in seq.items()}, hold=hold, wind=wind)
    if back is not None:
        q['back'] = list(back)
    r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'robe.js'), js], input=json.dumps(q), capture_output=True, text=True, check=True)
    for k, m in json.loads(r.stdout).items():
        p = seq[k][-1]
        M = np.array(m).reshape(8, 3, 4)[:, :, :3]
        H = p.rig.world(p.t, p.root)[0][0]
        for i, n in enumerate('FBLR'):
            p.t['sk' + n], p.t['sk' + n + '2'] = H.T @ M[i], M[i].T @ M[4 + i]
    return posers


def poses(rig):
    """{name: Poser} for checking the skin"""
    o = {}
    p = o['stand'] = Poser(rig)                                                          # relaxed, weight on the right leg
    p.turn('hips', 'y', -8).turn('chest', 'y', 6).turn('head', 'y', 8).turn('head', 'x', -4)
    p.at('armL', (-.22, -.97, .05)).at('foreL', (-.10, -.96, -.26)).at('armR', (.22, -.97, .06)).at('foreR', (.10, -.95, -.30))
    p.at('thighL', (-.10, -1, -.10)).at('shinL', (-.03, -1, .10)).at('thighR', (.06, -1, .02)).at('shinR', (.02, -1, .05))
    p.hold('footL', rot('y', 10)).hold('footR', rot('y', -6))
    p.skirt()
    p = o['aim'] = Poser(rig)                                                            # long weapon at the shoulder, both hands
    p.root = np.array([0, -.035, 0])
    p.turn('hips', 'y', -28).turn('spine', 'y', 4).turn('spine', 'x', -6).turn('chest', 'x', -5).turn('neck', 'y', 14).turn('head', 'y', 12).turn('head', 'x', 4)
    p.turn('clavR', 'y', 8)
    p.reach('R', (.13, 1.355, -.255), (.7, -.7, .15)).reach('L', (.045, 1.335, -.55), (-.35, -1, .1))
    p.at('thighL', (-.10, -1, -.34)).at('shinL', (-.02, -1, .10)).at('thighR', (.18, -1, .22)).at('shinR', (.05, -1, .30))
    p.hold('footL', rot('y', 6)).hold('footR', rot('y', -40))
    p.skirt()
    p = o['crouch'] = Poser(rig)                                                         # deep crouch
    p.root = np.array([0, -.46, .06])
    p.turn('hips', 'x', -14).turn('spine', 'x', -16).turn('chest', 'x', -10).turn('neck', 'x', 14).turn('head', 'x', 16)
    p.reach('L', (-.115, .115, -.22), (-.35, .2, -1), 'thigh', 'shin', 'foot').reach('R', (.13, .13, .12), (.40, .1, -1), 'thigh', 'shin', 'foot')
    p.hold('footL', np.eye(3)).hold('footR', rot('x', -24)).turn('toeR', 'x', 24)
    p.reach('R', (.15, .82, -.34), (.8, -.5, .2)).reach('L', (.02, .84, -.56), (-.6, -.8, .1))
    p.skirt()
    p = o['run'] = Poser(rig)                                                            # stride, opposite arms
    p.root = np.array([0, -.05, 0])
    p.turn('hips', 'x', -8).turn('hips', 'y', 10).turn('spine', 'x', -6).turn('chest', 'y', -22).turn('neck', 'y', 6).turn('head', 'y', 6).turn('head', 'x', 8)
    p.at('thighL', (-.05, -.62, -.78)).at('shinL', (-.02, -.93, .36)).at('thighR', (.05, -.84, .54)).at('shinR', (.02, -.30, .95))
    p.at('footR', (.02, -.75, .30)).at('armL', (-.30, -.72, .62)).at('foreL', (-.05, -.35, -.93)).at('armR', (.25, -.80, -.55)).at('foreR', (-.25, .42, -.87))
    p.skirt()
    p = o['jump'] = Poser(rig)
    p.root = np.array([0, .30, 0])
    p.turn('hips', 'x', 6).turn('spine', 'x', -4).turn('head', 'x', -6)
    p.at('thighL', (-.10, -.45, -.89)).at('shinL', (-.04, -.95, .30)).at('footL', (0, -.7, -.5)).at('thighR', (.10, -.95, .28)).at('shinR', (.03, -.75, .66)).at('footR', (0, -.9, -.2))
    p.turn('clavL', 'z', -10).turn('clavR', 'z', 10).at('armL', (-.92, .18, -.30)).at('foreL', (-.75, .45, -.50)).at('armR', (.88, -.05, -.42)).at('foreR', (.55, .50, -.70))
    p.skirt()
    p = o['overhead'] = Poser(rig)                                                       # both arms up
    p.turn('spine', 'x', 5).turn('chest', 'x', 6).turn('head', 'x', 10)
    p.turn('clavL', 'z', -26).turn('clavR', 'z', 26).at('armL', (-.30, .94, -.14)).at('foreL', (.20, .96, -.20)).at('armR', (.30, .94, -.14)).at('foreR', (-.20, .96, -.20))
    p.skirt()
    p = o['slide'] = Poser(rig)                                                          # on the left hip, right leg stretched forwards
    p.root = np.array([0, -.74, .10])
    p.turn('hips', 'x', 34).turn('spine', 'x', -8).turn('chest', 'x', -12).turn('neck', 'x', -8).turn('head', 'x', -4)
    p.at('thighR', (.16, -.10, -.98)).at('shinR', (.05, -.16, -.99)).at('footR', (.05, .60, -.80)).at('thighL', (-.48, .10, -.87)).at('shinL', (.62, -.32, .72)).at('footL', (.55, -.45, .20))
    p.at('armL', (-.70, -.62, .36)).at('foreL', (-.62, -.76, -.10)).at('armR', (.45, -.50, -.74)).at('foreR', (-.10, .10, -.99))
    p.skirt()
    p = o['ibis05'] = Poser(rig)                                                         # as painted in the line-up: paper plane in the right hand, left hand on the hip
    p.root = np.array([0, -.040, 0])
    p.turn('hips', 'y', 4).turn('spine', 'z', -2).turn('chest', 'y', 4).turn('neck', 'y', -20).turn('head', 'y', -28).turn('head', 'x', -8)
    p.at('thighL', (-.30, -1, -.10)).at('shinL', (-.13, -1, .10)).at('thighR', (.27, -1, -.06)).at('shinR', (.11, -1, .08))
    p.hold('footL', rot('y', 24)).hold('footR', rot('y', -22))
    p.reach('L', (-.235, .985, -.100), (-1, .15, .55)).hold('handL', rot('y', -55) @ rot('z', -30) @ rot('x', -8))
    p.at('armR', (.62, -.72, -.32)).at('foreR', (.16, .93, -.26))
    p.skirt()
    p = o['hart05'] = Poser(rig)                                                         # as painted in the line-up: arms crossed
    p.root = np.array([0, -.035, 0])
    p.turn('hips', 'y', 14).turn('chest', 'y', 4).turn('neck', 'y', -4).turn('head', 'y', -5).turn('head', 'x', -5)
    p.at('thighL', (-.24, -1, -.06)).at('shinL', (-.10, -1, .08)).at('thighR', (.24, -1, -.10)).at('shinR', (.10, -1, .10))
    p.hold('footL', rot('y', 20)).hold('footR', rot('y', -18))
    p.turn('clavL', 'y', -10).turn('clavR', 'y', 10)
    p.reach('R', (-.020, 1.318, -.292), (.95, -.55, -.10)).reach('L', (.045, 1.248, -.222), (-.95, -.50, .05))
    p.skirt()
    return o


# ------------------------------------------------------------------ pictures

def blender(skin, V=None, N=None, name='courier', offset=(0, 0, 0)):
    """Blender object of a (posed) skin with its pictures"""
    import bpy
    from ff import mat
    V, N = (skin.V, skin.N) if V is None else (V, N)
    V = V + np.asarray(offset, float)
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], skin.F.tolist())
    l = me.uv_layers.new(name='UV')
    vi = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get('vertex_index', vi)
    l.data.foreach_set('uv', (np.stack([skin.uv[:, 0], 1 - skin.uv[:, 1]], 1)[vi]).astype(np.float32).ravel())
    c = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', skin.col.astype(np.float32).ravel())
    for k, m in enumerate(skin.mats):
        nm = 'look_' + m['name']
        if nm not in bpy.data.materials:
            a = skin.tex[m['a']][:-6] if m['a'] >= 0 else None
            mat.make(nm, a, tint=m['tint'], rough=m['rough'], metal=m['metal'], gear=1)
        me.materials.append(bpy.data.materials[nm])
    me.polygons.foreach_set('material_index', skin.M.astype(np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o
