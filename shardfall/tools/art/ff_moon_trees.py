"""Moonfall Orchard: old plum trees in blossom. Real five-petal flowers, buds and twigs are modelled and photographed into the card
atlas; the trees grow from a gnarled trunk through zigzag limbs into cloud shaped pads of twigs."""
import hashlib, inspect, json, math, os
import numpy as np
import bpy
from ff import cards, geo, img, mat, rend
import ff_moon_geo as mg

UP = np.array([0, 1.0, 0])


def _unit(v):
    v = np.asarray(v, float)
    return v / max(np.linalg.norm(v), 1e-9)


def _frame(n, roll=0.0):
    """Two axes perpendicular to n"""
    n = _unit(n)
    a = np.cross(n, [0, 1.0, 0.02] if abs(n[1]) < .95 else [1.0, 0, 0])
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    return a * math.cos(roll) + b * math.sin(roll), b * math.cos(roll) - a * math.sin(roll)


class Bag(mg.Pieces):
    """Pieces with plain colours for the photographs"""

    def surf(self, v, f, col):
        v = np.asarray(v, float)
        t = np.array([[q[0], q[k], q[k + 1]] for q in f for k in range(1, len(q) - 1)])
        self.add(v, f, mg.vnormals(v, t), np.zeros((len(v), 2)), np.concatenate([np.broadcast_to(np.asarray(col, float), (len(v), 3)), np.zeros((len(v), 1))], 1))


_mat = {}


def _plain(name, rough=.55, trans=0.0):
    if name not in _mat or _mat[name].name not in bpy.data.materials:
        _mat[name] = mat.make('photo ' + name, None, (1, 1, 1), (0, rough), two=1, trans=trans)
    return _mat[name]


# ------------------------------------------------------------------ flowers

def petal(B, c, n, d, L, rng, open_=.35, pink=0.0, W=.54):
    """One petal starting at c, growing along d in the flower plane with normal n"""
    side = np.cross(n, d)
    nu, nv = 5, 4
    V, C = [], []
    curl = rng.normal(0, .10)
    tw = rng.normal(0, .16)
    k0 = rng.uniform(.92, 1.06)
    for i in range(nu + 1):
        s = i / nu
        w = L * W * (max(0.0, math.sin(math.pi * min(1, .06 + .94 * s) ** 1.32)) ** .62) * k0
        if i == nu:
            w = L * W * .46
        for j in range(nv + 1):
            t = (j / nv) * 2 - 1
            notch = .05 * L * (1 - abs(t)) * (i == nu)
            x = L * s * (1 - .10 * t * t * (s > .7)) - notch
            h = L * (open_ * s + .22 * s * s - (.34 + curl) * max(0, s - .55) ** 1.4 * 1.2) + w * t * t * .34 + w * t * tw + rng.normal(0, .012) * L * s
            V.append(c + d * x + side * (t * w) + n * h)
            e = min(1, s * 1.35)
            rim = np.array([.92, .845, .865]) * (1 - pink) + np.array([.90, .60, .69]) * pink
            base = np.array([.80, .40, .50])
            col = base + (rim - base) * (e * e * (3 - 2 * e))
            col = col * (1 - .06 * (1 - abs(t)) * (j % 2))
            C.append(col * rng.uniform(.96, 1.02))
    f = [[i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1] for i in range(nu) for j in range(nv)]
    B.surf(V, f, C)


def ball(B, c, r, col, ax=UP, stretch=1.0, n=6, m=4):
    a, b = _frame(ax)
    ax = _unit(ax)
    V, F = [c - ax * r * stretch], []
    for i in range(1, m):
        p = -math.pi / 2 + math.pi * i / m
        for j in range(n):
            q = j / n * 2 * math.pi
            V.append(c + ax * r * stretch * math.sin(p) + (a * math.cos(q) + b * math.sin(q)) * r * math.cos(p))
    V.append(c + ax * r * stretch)
    for j in range(n):
        k = (j + 1) % n
        F.append([0, 1 + k, 1 + j])
        for i in range(m - 2):
            F.append([1 + i * n + j, 1 + i * n + k, 1 + (i + 1) * n + k, 1 + (i + 1) * n + j])
        F.append([1 + (m - 2) * n + j, 1 + (m - 2) * n + k, len(V) - 1])
    B.surf(V, F, col)


def stick(B, pts, r0, r1, col, seg=5):
    p = np.asarray(pts, float)
    n = len(p)
    t = np.gradient(p, axis=0) if n > 2 else np.repeat((p[1] - p[0])[None], n, 0)
    V = []
    a, b = _frame(t[0])
    for i in range(n):
        ti = _unit(t[i])
        a = _unit(a - ti * (a @ ti))
        b = np.cross(ti, a)
        r = r0 + (r1 - r0) * i / max(1, n - 1)
        for j in range(seg):
            q = j / seg * 2 * math.pi
            V.append(p[i] + (a * math.cos(q) + b * math.sin(q)) * r)
    f = [[i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j] for i in range(n - 1) for j in range(seg)]
    B.surf(V, f, col)


WOOD = np.array([.060, .040, .036])


def blossom(B, c, n, D, rng, pink=None, stamens=True):
    """Open flower with its heart at c, facing n, diameter D"""
    n = _unit(n)
    a, b = _frame(n, rng.uniform(0, 6.28))
    L = D * .5
    pink = rng.uniform(0, .55) if pink is None else pink
    op = rng.uniform(.10, .55)
    for i in range(5):
        q = i / 5 * 2 * math.pi + rng.normal(0, .05)
        d = a * math.cos(q) + b * math.sin(q)
        petal(B, c + d * L * .06 + n * L * .012 * (i % 2), n, d, L * rng.uniform(.92, 1.05), rng, op, pink)
    for i in range(5):                                   # sepals behind
        q = (i + .5) / 5 * 2 * math.pi
        d = a * math.cos(q) + b * math.sin(q)
        s = np.cross(n, d)
        B.surf([c - n * L * .08 - s * L * .10, c - n * L * .08 + s * L * .10, c + d * L * .36 - n * L * .02 + s * L * .07, c + d * L * .42, c + d * L * .36 - n * L * .02 - s * L * .07], [[0, 1, 2, 3, 4]], (.20, .035, .045))
    ball(B, c + n * L * .05, L * .13, (.62, .50, .14), n)
    if stamens:
        for i in range(20):
            q = i / 20 * 2 * math.pi + rng.normal(0, .12)
            k = rng.uniform(.25, .52)
            h = rng.uniform(.30, .46)
            d = a * math.cos(q) + b * math.sin(q)
            e = c + d * L * k + n * L * h
            stick(B, [c + n * L * .05, c + d * L * k * .55 + n * L * h * .75, e], L * .020, L * .015, (.92, .80, .78), 3)
            ball(B, e, L * .046, (.90, .60, .10), n, 1, 4, 3)


def bud(B, c, d, r, rng):
    d = _unit(d)
    k = rng.random()
    ball(B, c + d * r * .8, r, np.array([.78, .27, .38]) * (1 - k * .35) + np.array([.86, .62, .68]) * k * .35, d, 1.18, 7, 5)
    ball(B, c + d * r * .15, r * .80, (.17, .035, .045), d, .8, 6, 4)


def spur(B, p, d, rng, D, nf, facing, buds=1, spread=.022):
    """Short shoot with a few flowers and buds"""
    for i in range(nf):
        q = p + _unit(rng.normal(0, 1, 3) + d * .8) * rng.uniform(.4, 1.0) * spread * 1.6
        f = _unit(facing * rng.uniform(.5, 1.5) + rng.normal(0, .62, 3) + _unit(q - p) * .5)
        stick(B, [p, (p + q) / 2 + rng.normal(0, .002, 3), q], .0013, .0011, (.17, .06, .05), 3)
        blossom(B, q, f, D * rng.uniform(.82, 1.10), rng)
    for i in range(buds):
        q = p + _unit(rng.normal(0, 1, 3) + d * 1.2) * spread * rng.uniform(.7, 1.6)
        stick(B, [p, q], .0012, .0012, (.17, .06, .05), 3)
        bud(B, q, q - p + d * .01, D * rng.uniform(.13, .19), rng)


def twig(seed, H=.72, D=.050, side=6, dense=1.0, lean=0.0, droop=0.0, depth=.12, width=.30):
    """A blossoming twig standing on the origin, about H tall, seen from +z"""
    rng = np.random.default_rng(seed)
    B = Bag()
    p, d = np.array([0, 0, 0.0]), _unit([lean * .4, 1, 0])
    path = [p]
    n = 9
    for i in range(n):
        d = _unit(d + rng.normal(0, .20, 3) * [1, .4, .6] + np.array([lean * .10, .05 - droop * .02 * i, 0]))
        p = p + d * H / n
        path.append(p)
    path = np.array(path)
    stick(B, path, .0070, .0018, WOOD)
    F = np.array([0, .1, 1.0])

    def along(pp, dens, D):
        L = np.linalg.norm(np.diff(pp, axis=0), axis=1).sum()
        m = max(1, int(L / .040 * dens))
        for k in range(m):
            t = (k + rng.uniform(.1, .9)) / m * (len(pp) - 1)
            i = min(int(t), len(pp) - 2)
            q = pp[i] + (pp[i + 1] - pp[i]) * (t - i)
            e = _unit(pp[i + 1] - pp[i])
            if rng.random() < .86:
                spur(B, q, _unit(e * .3 + rng.normal(0, .7, 3) + F * .25), rng, D, int(rng.choice([1, 1, 2, 2, 3])), F, int(rng.random() < .45))
            else:
                spur(B, q, _unit(rng.normal(0, 1, 3)), rng, D, 0, F, 2)
    along(path[1:], dense * .8, D)
    for s in range(side):
        i = 1 + int((s + rng.uniform(0, .8)) / side * (n - 2))
        sg = 1 if s % 2 else -1
        a = rng.uniform(.55, 1.05)
        d = _unit(_unit(path[i + 1] - path[i]) * math.cos(a) + np.array([sg, 0, 0]) * math.sin(a) + np.array([0, 0, rng.normal(0, depth * 3)]))
        l = width * rng.uniform(.55, 1.1) * (1 - .45 * i / n)
        q = [path[i]]
        k = 5
        for j in range(k):
            d = _unit(d + rng.normal(0, .22, 3) + np.array([0, .10 - droop * .10, 0]))
            q.append(q[-1] + d * l / k)
        q = np.array(q)
        stick(B, q, .0040, .0013, WOOD * 1.15, 4)
        along(q, dense, D)
        spur(B, q[-1], d, rng, D, int(rng.random() < .5), F, 2)
    spur(B, path[-1], d, rng, D, 1, F, 2)
    return B


def pom(seed, R=.23, D=.050, n=34):
    """Dense cushion of flowers seen from outside the crown"""
    rng = np.random.default_rng(seed)
    B = Bag()
    for i in range(7):
        a = rng.uniform(0, 6.28)
        e = np.array([math.cos(a) * R * .8, math.sin(a) * R * .8, .01])
        stick(B, [np.array([0, -.03, -.10]), e * .5 + rng.normal(0, .02, 3) - [0, 0, .04], e + rng.normal(0, .02, 3)], .005, .0014, WOOD, 4)
    for i in range(n):
        r, a = R * math.sqrt((i + .5) / n) * rng.uniform(.88, 1.12), i * 2.39996
        p = np.array([math.cos(a) * r * 1.05, math.sin(a) * r * .92, .10 * (1 - (r / R) ** 2) + rng.normal(0, .015)])
        f = _unit(np.array([p[0] * 2.4, p[1] * 2.4, .55]) + rng.normal(0, .30, 3))
        blossom(B, p, f, D * rng.uniform(.80, 1.08), rng)
        if rng.random() < .35:
            bud(B, p + rng.normal(0, .02, 3) + f * .008, f + rng.normal(0, .3, 3), D * .15, rng)
    return B


def fallen(seed, R=.5, n=46, whole=4, drift=0.0):
    """Petals and a few whole flowers lying on the ground, seen from above (+z)"""
    rng = np.random.default_rng(seed)
    B = Bag()
    cl = rng.normal(0, .22, (5, 2))
    for i in range(n):
        p = cl[rng.integers(5)] + rng.normal(0, .10, 2) if rng.random() < drift else rng.uniform(-.46, .46, 2) * [1, 1]
        if np.abs(p).max() > .47:
            continue
        a = rng.uniform(0, 6.28)
        nrm = _unit(np.array([0, 0, 1]) + rng.normal(0, .16, 3))
        d = _unit(np.cross(np.cross(nrm, [math.cos(a), math.sin(a), 0]), nrm))
        petal(B, np.array([p[0], p[1], .002 + rng.random() * .004]), nrm, d, .026 * rng.uniform(.8, 1.15), rng, rng.uniform(-.05, .25), rng.uniform(.1, .8))
    for i in range(whole):
        p = rng.uniform(-.38, .38, 2)
        blossom(B, np.array([p[0], p[1], .006]), _unit(np.array([0, 0, 1]) + rng.normal(0, .3, 3)), .050 * rng.uniform(.85, 1.05), rng)
    return B


# atlas cells: name -> (row by row from the top left)
CELLS = ['dense', 'wide', 'weep', 'pom', 'pom2', 'hero', 'spray', 'fall', 'drift']


def plum_atlas(base='sub/hollow/plum', size=1024, spp=40, force=False):
    """Photograph the twigs. Returns {name: cell}"""
    cells = {k: (i % 3 / 3 * (1023 / 1024), 1 - (i // 3 + 1) / 3 * (1023 / 1024), (i % 3 + 1) / 3 * (1023 / 1024), 1 - (i // 3) / 3 * (1023 / 1024)) for i, k in enumerate(CELLS)}
    src = ''.join(inspect.getsource(f) for f in (petal, blossom, bud, spur, twig, pom, fallen, plum_atlas, ball, stick))
    sig = hashlib.md5((src + str((size, spp))).encode()).hexdigest()
    st = os.path.join(os.environ.get('FF_TMP', '/tmp'), 'plum_atlas.json')
    if not force and os.path.exists(os.path.join(mat.OUT, base + '_a.jpg')) and os.path.exists(st) and json.load(open(st)) == sig:
        return cells
    jobs = [(twig(11, .70, .060, 10, 1.25, 0, 0, .12, .42), .37, (0, .36)), (twig(23, .64, .060, 9, 1.05, .4, 0, .14, .48), .37, (.05, .35)),
            (twig(35, .74, .056, 9, .85, -.2, 1.2, .10, .30), .39, (-.02, .375)), (pom(41, .235, .060, 44), .275, (0, 0)), (pom(53, .20, .062, 27), .275, (0, 0)),
            (twig(65, .36, .054, 4, .85, .25, 0, .10, .17), .21, (.03, .20)), (twig(77, .60, .058, 7, .95, -.5, .4, .12, .44), .37, (-.08, .34)),
            (fallen(81, .5, 40, 4, .35), .5, (0, 0)), (fallen(93, .5, 90, 6, .85), .5, (0, 0))]
    cl = []
    m = _plain('petal', .6, .25)
    for i, (B, half, cen) in enumerate(jobs):
        o = B.obj('photo%d' % i, m, kind='skip')
        cl.append(([o], half, cen))
    out = cards.atlas(base, cl, 3, 3, size, spp, .02, .62, 82)
    for (o,), _, _ in cl:
        geo.remove(o)
    json.dump(sig, open(st, 'w'))
    return dict(zip(CELLS, out))


HALF = {'dense': .37, 'wide': .37, 'weep': .39, 'pom': .275, 'pom2': .275, 'hero': .21, 'spray': .37, 'fall': .5, 'drift': .5}
FOOT = {'dense': (.5, .015), 'wide': (.42, .03), 'weep': (.525, .02), 'spray': (.61, .04), 'hero': (.43, .03), 'pom': (.5, .5), 'pom2': (.5, .5)}     # where the twig starts inside its picture


# ------------------------------------------------------------------ growing

class Tree:
    """Nodes: position, parent; limbs are traced from the pads back to the trunk"""

    def __init__(self):
        self.p, self.up, self.kids, self.C = [], [], [], None

    def node(self, p, parent):
        self.p.append(np.asarray(p, float))
        self.up.append(parent)
        self.kids.append([])
        if parent >= 0:
            self.kids[parent].append(len(self.p) - 1)
        return len(self.p) - 1

    def dir(self, i):
        u = self.up[i]
        return _unit(self.p[i] - self.p[u]) if u >= 0 else UP.copy()

    def path(self, a, target, rng, step=.22, gnarl=.05, start=None, end=None, sag=0.0):
        """Curved zigzag limb from node a to the target point; returns the node numbers"""
        p0, p3 = self.p[a], np.asarray(target, float)
        L = np.linalg.norm(p3 - p0)
        d0 = _unit((self.dir(a) if start is None else np.asarray(start, float)))
        d1 = _unit(end if end is not None else (p3 - p0) + UP * L * .35)
        n = max(1, int(round(L * 1.08 / step)))
        out, prev = [], a
        off = np.zeros(3)
        for k in range(1, n + 1):
            t = k / n
            b0, b1, b2, b3 = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
            q = b0 * p0 + b1 * (p0 + d0 * L * .36) + b2 * (p3 - d1 * L * .30) + b3 * p3
            off = off * .35 + rng.normal(0, gnarl, 3) * [1, .8, 1]
            q = q + off * math.sin(math.pi * min(1, t * 1.15)) ** .5 - UP * sag * math.sin(math.pi * t) if k < n else q
            prev = self.node(q, prev)
            out.append(prev)
        return out

    def radii(self, tip=.006, n=1.75):
        r = np.zeros(len(self.p))
        for i in range(len(self.p) - 1, -1, -1):
            r[i] = (sum(r[k] ** n for k in self.kids[i]) + (tip ** n * (.10 if self.kids[i] else 1))) ** (1 / n)
        return r

    def heir(self, i, floor=.35):
        """The child that carries a limb on: thick and straight ahead"""
        return max(self.kids[i], key=lambda q: self.r[q] * (floor + max(0.0, float(self.dir(i) @ self.dir(q)))))

    def chains(self):
        """Limbs as node lists, each beginning on the limb it leaves"""
        if self.C is None:
            self.C, todo = [], [(0, -1)]
            while todo:
                i, u = todo.pop()
                c = [u] if u >= 0 else []
                while True:
                    c.append(i)
                    if not self.kids[i]:
                        break
                    j = self.heir(i)
                    todo += [(q, i) for q in self.kids[i] if q != j]
                    i = j
                self.C.append(c)
        return self.C

    def ease(self, fixed, bend=.60, fat=5.0, fork=66.0, calm=3, rounds=400):
        """Corners become curves: no limb turns on less than bend metres or fat times its thickness, none leaves another at more than
        fork degrees. The ends of the twigs and the nodes up to `fixed` stay where they are."""
        p, r, up = np.array(self.p), self.r, np.array(self.up)
        T, S = [], []                                    # bends: node before, node, node after; first nodes behind a fork
        for c in self.chains():
            T += [(c[j - 1], c[j], c[j + 1]) for j in range(1, len(c) - 1) if c[j] > fixed]
            S += [j for j in c if j > fixed and self.kids[j] and (up[j] == fixed or c[0] > 0 and j == c[1])]
        a, b, d = np.array(T).T
        s = np.array(S)
        q = up[s]
        L0 = np.linalg.norm(p[s] - p[q], axis=1, keepdims=True)
        co, si = math.cos(math.radians(fork)), math.sin(math.radians(fork))
        unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6)
        for i in range(rounds):
            u, v = p[b] - p[a], p[d] - p[b]
            lu, lv = np.linalg.norm(u, axis=1), np.linalg.norm(v, axis=1)
            t = np.arccos(np.clip((unit(u) * unit(v)).sum(1), -1, 1))
            w = .5 * np.clip(1 - np.minimum((lu + lv) / 2 / np.maximum(bend, fat * r[b]), .62) / np.maximum(t, 1e-6), 0, 1)
            if i < calm:                                 # the small zigzag of the growth goes first
                w = np.maximum(w, .3)
            p[b] += w[:, None] * ((p[a] + p[d]) / 2 - p[b])              # towards the middle between its neighbours
            e, g = unit(p[q] - p[up[q]]), p[s] - p[q]                    # the first piece of a limb turns towards the one it leaves
            c = (unit(g) * e).sum(1, keepdims=True)
            l = np.minimum(np.linalg.norm(g, axis=1, keepdims=True), L0 * 1.2)
            p[s] += np.where(c < co, .10, 0) * (p[q] + (e * co + unit(unit(g) - e * c) * si) * l - p[s])
        self.p = list(p)


def grow(base, seed, R=1.9, H=5.0, y1=2.45, pads=8, lean=(0, 0), r0=.235, squash=1.0, limbs=None, twigs=26, avoid=None, bulk=1.0, reach=3):
    """Skeleton of one plum tree. base = foot of the trunk, R = crown radius, H = top of the crown (above ground 0), y1 = fork height,
    reach = how many of the last nodes of a limb bear twigs."""
    rng = np.random.default_rng(seed)
    T = Tree()
    x, y, z = base
    n = 7
    a = rng.uniform(0, 6.28)
    i = T.node((x, y - .06, z), -1)
    for k in range(1, n + 1):                            # trunk: slow spiral that stays inside its collision cylinder
        t = k / n
        s = .085 * math.sin(t * math.pi * 1.35) * bulk
        i = T.node((x + math.cos(a + t * 2.4) * s + lean[0] * t, y - .06 + (y1 - y + .06) * t, z + math.sin(a + t * 2.4) * s * .9 + lean[1] * t), i)
    top = i
    c0 = T.p[top]
    # cloud pads on a dome
    C = []
    ga = rng.uniform(0, 6.28)
    for k in range(pads):
        u = (k + .5) / pads
        rr = R * (.18 + .82 * math.sqrt(u)) * rng.uniform(.88, 1.08) * .80
        an = ga + k * 2.39996 + rng.normal(0, .22)
        yy = y1 + .55 + (H - y1 - .95) * (1 - .92 * (rr / (R * .84)) ** 1.7) + rng.normal(0, .16)
        q = np.array([c0[0] + math.cos(an) * rr, yy, c0[2] + math.sin(an) * rr * squash])
        e = np.array([rng.uniform(.62, .86), rng.uniform(.34, .48), rng.uniform(.60, .82)]) * (R / 1.9) ** .7
        C.append((q, e))
    for q, e in (limbs or []):
        C.append((np.asarray(q, float), np.asarray(e, float)))
    if avoid:
        C = [(q, e) for q, e in C if not avoid(q)]
    C.sort(key=lambda c: np.linalg.norm(c[0] - c0))
    pad_nodes = []
    limb = [top, T.up[top]]
    for q, e in C:
        best, bc = top, 1e9
        for i in limb:
            v = q - T.p[i]
            L = np.linalg.norm(v)
            turn = 1 - float(T.dir(i) @ v) / max(L, 1e-6)
            c = L * (1 + .55 * turn) + .10 * np.linalg.norm(T.p[i] - c0)
            if L > .25 and c < bc:
                best, bc = i, c
        v = q - T.p[best]
        st = _unit(T.dir(best) * .5 + _unit(v * [1, .25, 1]) * .9 + rng.normal(0, .25, 3))
        nodes = T.path(best, q - UP * e[1] * .45, rng, .24, .058, st)
        limb += nodes
        pad_nodes.append((nodes, q, e))
    # twigs inside the pads
    ends = []
    for nodes, q, e in pad_nodes:
        own = nodes[-reach:]
        m = int(twigs * (e[0] * e[2] / .52) ** .8)
        A = []
        for k in range(m):
            d = _unit(rng.normal(0, 1, 3) * [1, .8, 1] + UP * .25)
            A.append(q + d * e * rng.uniform(.62, 1.0))
        A.sort(key=lambda t: np.linalg.norm(t - T.p[nodes[-1]]))
        for t in A:
            i = min(own, key=lambda j: np.linalg.norm(T.p[j] - t) + (.15 if j in nodes else 0))
            L = np.linalg.norm(t - T.p[i])
            new = T.path(i, t, rng, .30, .045, _unit(T.dir(i) + (t - T.p[i]) * 1.5))
            own += new
            ends.append((new[-1], q, e))
    T.r = T.radii()
    k = r0 / T.r[0]
    T.r = np.maximum(T.r * k, .0040)
    for i in range(1, n + 1):                            # the trunk tapers on its way up
        T.r[i] = T.r[i] * (1 - .16 * i / n)
    for i in range(n, len(T.p)):                         # where a limb splits into twigs one of them carries on, so that it does not end like a log
        if T.kids[i]:
            j = T.heir(i, .35 if reach < 4 else .15)
            T.r[j] = max(T.r[j], T.r[i] * .74)
    T.ease(n)
    T.top, T.ends, T.n_trunk = top, ends, n + 1
    return T


def _corners(q, tol):
    """Numbers of the points of a dense curve that are needed to stay within tol of it"""
    keep = {0, len(q) - 1}
    todo = [(0, len(q) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        e = q[b] - q[a]
        L = max(np.linalg.norm(e), 1e-9)
        o = np.linalg.norm(np.cross(q[a + 1:b] - q[a], e / L), axis=1) / tol[a + 1:b]
        i = int(o.argmax())
        if o[i] > 1:
            i += a + 1
            keep.add(i)
            todo += [(a, i), (i, b)]
    return sorted(keep)


def _rings(w, q, turn, reach):
    """Places of the rings along the dense curve q (its length at every point: w): one for every `turn` degrees it bends and one at least
    every `reach` metres"""
    e = np.diff(q, axis=0)
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    a = np.degrees(np.arccos(np.clip((e[1:] * e[:-1]).sum(1), -1, 1)))
    a = np.convolve(np.pad(np.concatenate([[0], a, [0]]), 3, mode='edge'), np.ones(7) / 7, 'valid')
    c = np.concatenate([[0], np.cumsum((a[1:] + a[:-1]) / 2 / turn + np.diff(w) / reach)])
    return np.interp(np.linspace(0, c[-1], max(2, int(math.ceil(c[-1] - .25))) + 1), c, w)


def bark_mesh(P, T, seed, m=1.45, sides=14, flare=.42, rmin=.036, moss=.8, tint=(1, 1, 1), detail=1.0, limit=None, mid=None, thin=None, loose=1.0):
    """Trunk and limbs as fluted, knotty tubes. limit = (x, z, radius, height): stay inside a cylinder up to that height.
    thin, mid = pieces that receive the limbs with less than 4.5 and 8.5 cm radius, loose = how much wider apart the rings may lie"""
    from scipy.interpolate import Akima1DInterpolator
    from scipy.ndimage import gaussian_filter1d
    rng = np.random.default_rng(seed + 900)
    ph0 = rng.uniform(0, 6.28, 4)
    y0 = T.p[0][1]
    T.lines = []                                         # the limbs as they are drawn: rings, radii, is it the trunk
    C = T.chains()
    k = T.n_trunk                                        # the trunk ends inside the limb that carries it on, a tube of its own with fewer sides
    for ci, c in enumerate([C[0][:k + 1], C[0][k - 1:]] + C[1:]):
        c = [i for k, i in enumerate(c) if k == 0 or T.r[i] >= rmin * .55]
        if len(c) < 2 or T.r[c[min(1, len(c) - 1)]] < rmin:
            continue
        p, r = np.array([T.p[i] for i in c]), np.array([T.r[i] for i in c])
        trunk = ci == 0
        if not trunk:
            r[0] = min(r[0], r[1] * 1.45)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        thick = r[min(1, len(r) - 1)]
        w = np.linspace(0, d[-1], max(8, int(d[-1] / .03)))
        if len(d) > 4:
            q = np.stack([Akima1DInterpolator(d, p[:, i])(w) for i in range(3)], 1)
        else:
            q = np.stack([np.interp(w, d, p[:, i]) for i in range(3)], 1)
        if not trunk:                                    # what is left of a corner is spread along a hand's length of the limb
            g = gaussian_filter1d(q, .11 / w[1], axis=0, mode='nearest')
            q = g + (q[0] - g[0]) * (1 - w / w[-1])[:, None] + (q[-1] - g[-1]) * (w / w[-1])[:, None] if w[-1] > .3 else q
        if trunk:
            u = np.append(np.linspace(0, d[-2], int(13 * detail)), d[-1])
        else:
            u = _rings(w, q, 23 * loose, (1.1 if thick > .06 else 1.4) * loose)
        p, r = np.stack([np.interp(u, w, q[:, i]) for i in range(3)], 1), np.interp(u, d, r)
        if trunk:
            r[-1] *= .72
        else:                                            # ends in a point among the twigs, a short stump grows out into one
            e = p[-1] - p[-2]
            p[-1] = p[-1] + _unit(e) * max(0, 5.5 * r[-2] - np.linalg.norm(e))
            r[-1] *= .22
        T.lines.append((p.copy(), r.copy(), trunk))
        n = len(p)
        t = np.diff(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        t = np.concatenate([t[:1], t[:-1] + t[1:], t[-1:]])                  # every ring halves the angle between its neighbours
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        seg = min(3 + sum(r[min(1, n - 1)] > np.array([.036, .062, .10, .15])), max(4, sides - 6)) if not trunk else sides
        a = _frame(t[0])[0]
        V, N_, U, C = [], [], [], []
        rep = max(1, round(2 * math.pi * r[0] / m * 1.3)) if r[0] > .07 else 2 * math.pi * r[0] / m * 1.6
        for i in range(n):
            a = _unit(a - t[i] * (a @ t[i]))
            b = np.cross(t[i], a)
            for j in range(seg + 1):
                q = j / seg * 2 * math.pi
                o = a * math.cos(q) + b * math.sin(q)
                R = r[i]
                if R > .035:                             # flutes wind around the trunk, burls stand out
                    w = min(1, (R - .035) / .10)
                    R *= 1 + w * (.150 * math.sin(3 * q + u[i] * 3.4 + ph0[0]) + .085 * math.sin(5 * q - u[i] * 5.1 + ph0[1]) + .36 * float(mg.noise2(q * 1.1, u[i] * 2.4, .55, seed + 31, 2)) * math.sin(q / 2) ** 2)
                if trunk:
                    h = max(0.0, 1 - (p[i][1] - y0) / .34)
                    R *= 1 + flare * h ** 2 * (.62 + .38 * math.sin(4 * q + ph0[2]) + .20 * math.sin(7 * q + ph0[3]))
                v = p[i] + o * R
                if limit is not None and v[1] < limit[3]:
                    dx, dz = v[0] - limit[0], v[2] - limit[1]
                    l = math.hypot(dx, dz)
                    if l > limit[2]:
                        v = np.array([limit[0] + dx / l * limit[2], v[1], limit[1] + dz / l * limit[2]])
                V.append(v)
                N_.append(o)
                U.append((j / seg * rep, u[i] / m))
                g = .95 + .25 * float(mg.noise2(v[0] + v[1], v[2] - v[1], .25, seed + 5, 2))
                g *= .72 + .28 * min(1, (v[1] - y0) / .35) if trunk else 1
                low = max(0.0, 1.05 - (v[1] - y0) / .75) if trunk else 0      # moss climbs the foot of the trunk and grows on top of the limbs
                mo = float(np.clip((o[1] - .15) * 1.5 + .7 * mg.noise2(v[0] * 2, v[2] * 2 + v[1], .3, seed + 8, 2) + low + (.18 if r[i] > .09 else 0), 0, 1))
                C.append((tint[0] * g, tint[1] * g, tint[2] * g, mo * moss * min(1, r[i] / .03)))
        V = np.array(V)
        f = [[i * (seg + 1) + j, i * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j] for i in range(n - 1) for j in range(seg)]
        tri = np.array([[q[0], q[1], q[2]] for q in f] + [[q[0], q[2], q[3]] for q in f])
        nn = mg.vnormals(V, tri)
        for i in range(n):                               # close the seam
            k0, k1 = i * (seg + 1), i * (seg + 1) + seg
            nn[k0] = nn[k1] = _unit(nn[k0] + nn[k1])
        if (nn * np.array(N_)).sum(1).mean() < 0:
            f = [q[::-1] for q in f]
            nn = -nn
        (P if trunk else thin if thin is not None and thick < .045 else mid if mid is not None and thick < .085 else P).add(V, f, nn, U, C)
    return P


def turned(pos, d, face, eyes, least=.42):
    """Card at pos (d = up in its picture, face = its normal) turned so far that nobody near by sees it on its edge, where flowers
    become streaks. eyes = places people look from. Returns d, face"""
    e = eyes - pos
    for j in np.argsort((e ** 2).sum(1))[:4][::-1]:
        v, n = _unit(e[j]), _unit(face - d * (face @ d))
        if abs(n @ v) < least:
            d, face = _unit(d - v * (d @ v) * .6), _unit(n + v * (.55 if n @ v >= 0 else -.55))
    return d, face


def crown_cards(T, cells, seed, tint, size=1.0, density=1.0, keep=None, eyes=None, extra=1.0, single=.3):
    """Twig cards on the ends of all twigs, turned outwards and towards the places people look from (eyes), so that few are seen
    edge on; single = share of twigs that end in a few large flowers. Returns the items for cards.place"""
    rng = np.random.default_rng(seed + 500)
    cen = np.mean([q for _, q, _ in T.ends], 0) - UP * .5
    items = []
    t0 = np.asarray(tint, float)

    def put(name, pos, d, face, s, t, bend):
        w = HALF[name] * 2 * s
        if eyes is not None:
            d, face = turned(pos, d, face, eyes)
        items.append(dict(cell=cells[name], w=w, h=w, pos=pos + rng.normal(0, .003, 3), dir=d, face=face, bend=bend, tint=tuple(np.clip(t, 0, 1)), nx=1, ny=2 if name in ('weep', 'hero', 'spray') else 1, anchor=FOOT[name], w0=.3))
    for i, q, e in T.ends:
        if rng.random() > density:
            continue
        p = T.p[i]
        out = _unit((p - q) / e + _unit(p - cen) * .8)
        look = out * 0
        if eyes is not None:
            w = 1 / (4 + ((eyes - p) ** 2).sum(1))
            look = _unit(eyes[rng.choice(len(eyes), p=w / w.sum())] - p)
        deep = float(np.clip((np.linalg.norm((p - q) / e) - .62) / .38, 0, 1))       # inside the cushion it is darker
        d = _unit(T.dir(i) * .55 + out * .6 + rng.normal(0, .28, 3) + UP * .12)
        t = t0 * rng.uniform(.82, 1.04) * (.74 + .28 * deep) * (1 - .10 * max(0, -out[1])) * [1, rng.uniform(.90, 1.04), rng.uniform(.92, 1.05)]
        low = out[1] < -.25
        nm = rng.choice(['dense', 'wide', 'spray', 'weep'], p=[.36, .30, .20, .14] if not low else [.10, .15, .25, .50])
        if low:
            d = _unit(d * [1, .3, 1] - UP * rng.uniform(.25, .8))
        f = _unit(out * (.55 if eyes is not None else 1) + look * 1.05 + rng.normal(0, .40, 3))
        f = f if abs(f @ d) < .8 else _unit(np.cross(d, rng.normal(0, 1, 3)))
        s = size * rng.uniform(.80, 1.12)
        put(nm, p - d * .10 * s, d, f, s, t, rng.uniform(.05, .20))
        if rng.random() < .42 * extra and not low:               # cushion of flowers looking outwards
            o2 = _unit(out + look * .9)
            put(str(rng.choice(['pom', 'pom2'])), p + out * .03, _unit(np.cross(o2, rng.normal(0, 1, 3))), o2, s * rng.uniform(.95, 1.25), t, rng.uniform(.12, .22))
        elif rng.random() < .5 * extra:
            g = _unit(np.cross(d, f) + rng.normal(0, .3, 3))
            put(str(rng.choice(['dense', 'spray', 'wide'])), p - d * .16 * s, _unit(d + rng.normal(0, .4, 3)), g, s * .9, t, rng.uniform(.05, .2))
        if rng.random() < single and deep > .4 and out[1] < .55:     # a few large flowers stand out from the cushion
            d2 = _unit(out + rng.normal(0, .35, 3) + UP * .1)
            put('hero', p + out * .10 * s, d2, _unit(look + out * .2 + rng.normal(0, .3, 3)), s * rng.uniform(1.0, 1.25), t0 * rng.uniform(.92, 1.06), rng.uniform(.05, .2))
    if keep:
        items = [i for i in items if keep(i)]
    return items, cen
