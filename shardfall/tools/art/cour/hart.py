"""Hart: indigo folded mask with gold antlers, pleated indigo robe, gold lamellar shoulder and hip plates, violet cords and ribbon."""
import math
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter, minimum_filter
from . import hang, ibis, surf, tailor, wear
from .ibis import facets, flatten, orient
from .surf import Mesh, Relief, TAU, sheet, spline, ss, tube, unit
from .wear import blend, one

SCARF = ((-.0148, 1.6315, .0740), (.0192, 1.6275, .0740))                             # where the two free ends of the ribbon start: under the bow
SCARFJOINT = 'head'
ROBE = ('skirt',), .42                                                                   # what hangs behind, height of the hem


# ------------------------------------------------------------------ mask

MASK = dict(  # right half of the stag's face; front view measured in the line-up painting, depth after the head below it
    H0=(0, 1.808, -.066), H1=(0, 1.770, -.158), H2=(0, 1.708, -.206), N0=(0, 1.634, -.283), N1=(0, 1.607, -.287), N2=(0, 1.598, -.262), N3=(0, 1.602, -.160), HB=(0, 1.812, .010),
    A0=(.054, 1.797, -.060), A1=(.064, 1.800, .010), B2=(.072, 1.765, -.084), b1=(.0285, 1.706, -.190), n0=(.0150, 1.632, -.279), n1=(.0150, 1.607, -.281),
    e0=(.0290, 1.688, -.188), e1=(.068, 1.727, -.114), e2=(.062, 1.702, -.128), T=(.079, 1.748, -.040), C1=(.0860, 1.698, -.080), C2=(.067, 1.664, -.106), C3=(.0320, 1.641, -.188),
    S1=(.088, 1.700, -.012), S2=(.083, 1.758, .018), S3=(.058, 1.640, -.046), S4=(.084, 1.666, .012), c2=(.054, 1.676, -.136))
GILT_M = [('HB', 'H0'), ('H0', 'H1'), ('H1', 'H2'), ('H2', 'N0'), ('A0', 'B2'), ('B2', 'b1'), ('b1', 'n0'), ('n0', 'n1'), ('b1', 'e1'), ('e1', 'e2'), ('e2', 'e0'), ('e0', 'b1'), ('n0', 'N0')]   # gilded edges of the face
GILT_E = [('p', 'q'), ('q', 'r'), ('r', 't'), ('t', 'd'), ('d', 'f'), ('f', 'g'), ('m2', 'd'), ('m1', 'f')]        # and of the ears: round the hollow and two folds in it
EARS = dict(a=(.074, 1.788, -.012), b=(.128, 1.803, -.010), c=(.163, 1.801, -.004), t=(.202, 1.793, .002), p=(.077, 1.752, -.034), q=(.131, 1.785, -.037), r=(.165, 1.788, -.023), d=(.153, 1.735, -.006),
            f=(.122, 1.726, -.013), g=(.078, 1.736, -.018), m1=(.118, 1.757, .010), m2=(.157, 1.764, .010), k1=(.120, 1.766, .040), k2=(.156, 1.770, .030))


def mask():
    """Right half (x >= 0) of the stag's face: (V, T, materials). Large planes: forehead, blade of the nose, pale cheeks; slanting eye in a pocket below the brow"""
    P = dict(MASK)
    inn = lambda n, d: np.array(P[n]) + np.array(d)
    P.update(i0=inn('e0', (.004, .003, .012)), i1=inn('b1', (.002, -.005, .013)), i2=inn('e1', (-.009, -.006, .009)), i3=inn('e2', (-.007, .001, .010)))
    F = ['HB H0 A0 A1', 'H0 H1 A0', 'H1 B2 A0', 'H1 H2 b1', 'H1 b1 B2', 'H2 N0 n0 b1', 'B2 b1 e1', 'B2 e1 T', 'A0 B2 T', 'A0 T S2 A1',
         ('i0 i1 i2 i3', 'eye'), ('e0 b1 i1 i0', 'maskin'), ('b1 e1 i2 i1', 'maskin'), ('e1 e2 i3 i2', 'maskin'), ('e2 e0 i0 i3', 'maskin'),
         'b1 n0 e0', ('e0 n0 n1 C3', 'pale'), ('e0 C3 c2', 'pale'), ('e0 c2 e2', 'paper'), ('c2 C3 C2', 'pale'), ('e2 c2 C2 C1', 'pale'), ('e1 e2 C1', 'pale'), ('e1 C1 T', 'paper'), 'T C1 S1', 'T S1 S2', 'C1 C2 S3', 'C1 S3 S4 S1', 'S1 S4 S2',
         ('N0 N1 n1 n0', 'nose'), ('N1 N2 n1', 'nose'), 'n1 N2 N3 C3', 'C3 N3 S3 C2']
    V, T, K = facets(P, F, False)
    names = list(P)
    I = {n: i for i, n in enumerate(names)}
    g = V[T].mean(1)
    c = np.stack([0 * g[:, 0], np.clip(g[:, 1], 1.60, 1.76), np.clip(g[:, 2] + .06, -.20, -.03)], 1)
    T = orient(V, T, c)
    w = np.array([K[i] == 'maskin' for i in range(len(K))])                               # walls of the eye pocket look at its middle
    T[w] = orient(V, T[w].copy(), V[[I[n] for n in ('b1', 'e0', 'e1', 'e2', 'i0', 'i1', 'i2', 'i3')]].mean(0))[:, ::-1]
    n = Mesh(V, T).normals()
    q = np.isin(T, [I[k] for k in ('S1', 'S2', 'S3', 'S4', 'A1', 'HB')]).any(1)
    Vi = V - n * .0045
    Vi[np.abs(V[:, 0]) < 1e-9, 0] = 0
    e = tailor.border(T)
    e = e[~((np.abs(V[e[:, 0], 0]) < 1e-9) & (np.abs(V[e[:, 1], 0]) < 1e-9))]
    e = e[np.isin(e, np.unique(T[q])).all(1)]
    R = np.concatenate([np.stack([e[:, 1], e[:, 0], e[:, 0] + len(V)], 1), np.stack([e[:, 1], e[:, 0] + len(V), e[:, 1] + len(V)], 1)])
    T2 = np.concatenate([T, T[q][:, ::-1] + len(V), R])
    K = np.concatenate([K, np.full(q.sum(), 'maskin', object), np.full(len(R), 'paper', object)])
    V = np.concatenate([V, Vi])
    # ear: a long folded leaf held out sideways; its upper edge is turned over to the front, below it lies the dark hollow
    Ve, Te, Ke = facets(EARS, ['a b q p', 'b c r q', 'c t r', ('p q m1', 'earin'), ('q r m2 m1', 'earin'), ('r t m2', 'earin'), ('t d m2', 'earin'), ('d f m1 m2', 'earin'), ('f g m1', 'earin'), ('g p m1', 'earin'), 'a p g',
                               'b a k1', 'c b k1 k2', 't c k2', 'd t k2', 'f d k2 k1', 'g f k1', 'a g k1'], False)
    Te = ibis.closed(Ve, Te)
    V, T, K = np.concatenate([V, Ve]), np.concatenate([T2, Te + len(V)]), np.concatenate([K, Ke])
    u, i = np.unique(T, return_inverse=True)
    return V[u], i.reshape(-1, 3), K


def antler(low=True):
    """Right antler, carved in flat planes: strong beam that runs outwards and turns up, brow tine, large inner tine, two small ones"""
    B = [((.048, 1.786, -.046), (.068, 1.822, -.044), (.106, 1.845, -.026), (.156, 1.856, -.002), (.202, 1.866, .014), (.238, 1.880, .020), (.258, 1.910, .016), (.256, 1.948, .008), (.246, 1.988, -.004)),
         ((.058, 1.816, -.050), (.074, 1.852, -.076), (.088, 1.896, -.094)), ((.186, 1.862, .010), (.214, 1.902, .010), (.208, 1.942, .002), (.174, 1.974, -.008), (.126, 2.008, -.022)),
         ((.118, 1.848, -.020), (.140, 1.880, -.036), (.130, 1.922, -.046)), ((.200, 1.866, .016), (.218, 1.916, .036), (.224, 1.958, .042))]
    R = [(.0225, .0200, .0180, .0166, .0156, .0150, .0132, .0098, .0008), (.0140, .0100, .0006), (.0150, .0142, .0130, .0094, .0006), (.0100, .0074, .0006), (.0118, .0092, .0006)]
    out = []
    for i, (P, r) in enumerate(zip(B, R)):
        out.append(tube(np.array(P), np.array(r), 5, 'antler', up=(0, 0, 1), caps=False, flat=1.18, phase=.4 + i, chart=0))
    return surf.join(out)


# ------------------------------------------------------------------ robe

COLLAR = np.array([(.012, 1.546, .084), (-.048, 1.546, .064), (-.080, 1.532, .006), (-.076, 1.500, -.058), (-.044, 1.446, -.108), (.006, 1.384, -.130), (.056, 1.316, -.126), (.092, 1.236, -.112)])
SECOND = np.array([(.012, 1.572, .074), (-.044, 1.573, .056), (-.071, 1.566, .004), (-.064, 1.536, -.052), (-.028, 1.476, -.100), (.016, 1.412, -.124)])
GILT = np.array([(.012, 1.592, .064), (-.038, 1.593, .048), (-.061, 1.588, .002), (-.054, 1.562, -.046), (-.017, 1.504, -.090), (.018, 1.446, -.112)])


def robe(fig):
    rl = Relief(1.0, 1.0, .004, wrap=True)
    rng = np.random.default_rng(12)
    rl.crumple(6, 9, .0050, 33, slant=-.1)
    for sg in (1, -1):
        c = .5
        for x0, y0, x1, y1, w, h in ((.09, .13, .19, .60, .034, .0085), (.15, .12, .215, .52, .032, -.0075), (.05, .12, .12, .55, .030, -.006), (.20, .12, .235, .44, .030, .0085),
                                     (.255, .12, .25, .42, .028, -.007), (.225, .60, .10, .42, .035, -.0065), (.21, .68, .07, .56, .032, .006),
                                     (.31, .12, .285, .45, .030, .008), (.37, .12, .33, .55, .034, -.007), (.43, .12, .38, .62, .034, .008), (.485, .12, .45, .6, .03, -.006)):
            rl.ridge([(c + sg * x0, y0), (c + sg * (x0 + x1) / 2 + rng.normal(0, .01), (y0 + y1) / 2), (c + sg * x1, y1)], w, h, ends=(.12, .5), side=rng.uniform(-.4, .4))
    rl.done(.007)
    m = wear.dome(fig, lambda u, v: .017 + .009 * np.exp(-((v - .31) / .066) ** 2) - .004 * ss(.10, .0, v) - .006 * ss(.40, .52, v) * ss(.13, .07, np.abs(u - .5)), y0=1.17, top=1.550, flat=(1.18, 1.46, .92))
    k = ss(1.450, 1.485, m.V[:, 1]) * ss(.064, .046, np.abs(m.V[:, 0])) * (m.V[:, 2] < 0)      # the neck opening leaves the throat free
    m.V[:, 2] += k * np.maximum(throat(m.V) + .007 - m.V[:, 2], 0)
    hd = hood(fig)
    near = tailor.solid_sdf([(m.V, m.F, 0), (hd.V, hd.F, .0035)], cell=.007, band=.09)
    u, v = m.a['uv'].T
    surf.push(m, rl.at(u, v) * ss(.06, .16, v) * ss(1, .85, v) * (1 - .85 * np.exp(-((v - .13) / .055) ** 2)))
    f = (-1, 1, 1)
    wd, w2, w3 = (.050, .056, .062, .066, .066, .064), (.040, .044, .050, .052, .046), (.034, .038, .044, .048, .040)
    B = lambda P, w, o, t, mt: wear.ribbon(fig, P, w, o, t, mt, mt, sdf=near)
    c = [B(COLLAR, wd, (.0180, .0190, .0190, .0190, .0195, .0185, .0105, .0045), .0055, 'collar'), B(COLLAR * f, wd, (.0115, .0125, .0125, .0125, .0130, .0120, .0055, .0010), .0055, 'collar'),
         B(SECOND, w2, (.0110, .0115, .0115, .0105, .0085, .0060), .003, 'second'), B(SECOND * f, w2, (.0085, .0090, .0090, .0080, .0060, .0030), .003, 'second'), B(GILT, w3, (.0075, .0080, .0080, .0070, .0055, .0040), .002, 'gilt'),
         B(GILT * f, w3, (.0055, .0060, .0060, .0050, .0035, .0020), .002, 'gilt')]
    return m, c


def sleeve(fig, seed=3, nx=84, ny=108):
    """Full sleeve that is gathered into the bracer: cut wide and long, held at the armhole and at the bracer, settled on the bent arm. u = .25 is the bend of the elbow, .5 the underside"""
    off = lambda u, v: np.interp(v, [0, .06, .30, .60, .85, .96, 1.0], [.010, .012, .018, .020, .020, .014, .007])
    m = wear.tight_sleeve(fig, -.34, 1.425, off, nu=nx, nv=ny)
    X = hang.rings(m, nx)
    W = wear.sleeve_weights(fig, m, bend=.45)                                            # soft bend: the arm that holds a gun is folded by 140 degrees
    v = np.linspace(0, 1, ny)
    girth = np.linalg.norm(np.diff(np.concatenate([X, X[:, :1]], 1), axis=1), axis=2).sum(1)
    wide = np.interp(v, [0, .10, .28, .62, .86, 1.0], [girth[0] * 1.04, girth[int(.1 * ny)] * 1.10, .405, .440, .440, .370])
    row = np.linalg.norm(np.diff(X, axis=0), axis=2).mean(1)
    long = row * np.interp(v[1:], [0, .14, .30, .60, .80, 1.0], [1.0, 1.03, 1.07, 1.12, 1.12, 1.08])
    p = hang.pose.Poser(hang.rig_of(fig))
    p.at('armL', (-.42, -.84, -.34)).at('foreL', (.14, -.34, -.93))
    m = hang.tube(fig, X, W, wide, long, 'robe', p.t, bend=9e-5, seed=seed, mu=.6, clear=np.interp(v, [.70, .86, .985, 1.0], [0, .010, .010, 0]))
    rl = Relief(1.0, 1.0, .004, wrap=True)                                               # fine creases the simulation is too coarse for
    rl.crumple(13, 11, .0022, seed, slant=.25)
    rng = np.random.default_rng(seed)
    J = lambda s=.012: rng.normal(0, s)
    # and drag folds that fan out from the bend of the elbow, up the arm and along the forearm
    for u1, v1, bow, w, h in ((.60, .40, .05, .040, .0062), (.52, .30, .04, .034, -.0050), (.40, .24, .02, .036, .0058), (.27, .28, -.01, .030, -.0044), (.12, .30, -.03, .036, .0056), (-.02, .40, -.05, .034, -.0048),
                              (-.12, .52, -.05, .034, .0052), (.68, .54, .06, .032, -.0048), (.62, .80, -.03, .030, .0052), (.38, .92, .0, .028, .0046), (-.08, .82, .03, .028, .0048)):
        b = np.array([u1 + J(), v1 + J()])
        a = np.array([.25 + J(.022), .735 + J(.020)])
        a = a + (b - a) * rng.uniform(.06, .24)                                          # they do not all start at one point
        m_ = (a + b) / 2 + (J(), bow)
        rl.ridge([a, a * .6 + m_ * .4, m_, b], w * rng.uniform(.8, 1.05), h * rng.uniform(.9, 1.3), ends=(.30, .50), side=rng.uniform(-.75, .75))
    x = 0.0
    while x < .97:                                                                       # gathers above the bracer
        wd = rng.uniform(.06, .11)
        rl.ridge([(x, 1.0), (x + rng.normal(0, .02), .93), (x + rng.normal(0, .05), rng.uniform(.84, .90))], wd * .5, -.0050 * rng.uniform(.6, 1.2), ends=(0, .7))
        x += wd
    rl.done(.0036)
    uv = m.a['uv']
    surf.push(m, rl.at(uv[:, 0], uv[:, 1]) * ss(.03, .18, uv[:, 1]) * ss(1.0, .965, uv[:, 1]))
    return m


def bracer(fig):
    """Leather guard on the forearm with two gilded borders"""
    m = wear.tight_sleeve(fig, 1.40, 1.90, (.0125, .0095, .0080, .0075, .0085), mat='bracer', nu=90, nv=60)
    uv = m.a['uv']
    b = .0026 * (ss(.09, .06, uv[:, 1]) + ss(.91, .94, uv[:, 1]))
    q = np.abs((uv[:, 0] * 1.0 + uv[:, 1] * .55) % 1.0 - .5)
    b = b + .0020 * ss(.060, .045, q)                                                    # strap that winds round it
    surf.push(m, b)
    return surf.solid(surf.hem(m), .0035)


# ------------------------------------------------------------------ armour

def shoulder(fig, cloth, big=1.0):
    """Left shoulder: flared indigo guard with a gilded rim over three folded gold plates that overlap downwards. Returns [(name, detailed mesh, triangles)]"""
    A = fig.j['armL'] + (.014, -.006, .000)
    up = unit(np.array([.60, .80, 0]))                                                   # towards the neck and up
    out_ = unit(np.array([-.80, .60, 0]))
    fr = np.array([0, 0, -1.0])
    res = []

    def patch(t0, t1, knots, r, nu, nv, mat, low=0.0, sq=1.0, turn=0.0):
        """t = angle from the axis towards the arm, knots = azimuths of the folds (deg, front positive), r = radius along v, low = how much further down the middle reaches (deg)"""
        kn = np.radians(knots)
        x = np.linspace(0, 1, len(kn))

        def fn(u, v):
            t = np.radians(t0 + (t1 - t0) * v)
            R = np.interp(v, np.linspace(0, 1, np.size(r)), np.atleast_1d(r))
            i = np.clip(np.searchsorted(x, u, side='right') - 1, 0, len(x) - 2)
            f = (u - x[i]) / (x[i + 1] - x[i])
            P = []
            for q in (kn[i], kn[i + 1]):                                                 # straight between the folds: bent sheet metal
                tt = t + np.radians(low) * np.cos(q * 1.15) * v
                d = up * np.cos(tt)[:, None] + (out_ * np.cos(q + turn)[:, None] + fr * np.sin(q + turn)[:, None] * sq) * np.sin(tt)[:, None]
                P.append(A + d * R[:, None])
            return P[0] * (1 - f)[:, None] + P[1] * f[:, None]
        m = sheet(fn, nu, nv, mat=mat, center=.5)
        if (m.normals() * (m.V - A)).sum() < 0:
            m.flip()
        for _ in range(3):
            d, n = cloth.at(m.V)
            m.V += unit(n) * np.clip(.005 - d, 0, .02)[:, None]
        return m
    k3 = (-96, -58, -20, 18, 56, 92)
    rows = ((34, 62, (.108, .117, .1235), 5, 1.0), (52, 80, (.112, .121, .1295), 7, .97), (70, 98, (.116, .127, .137), 9, .92), (88, 121, (.121, .135, .152), 13, .84))
    for i, (t0, t1, r, lw, wd) in enumerate(rows):
        m = patch(t0, t1, [q * wd for q in k3], r, 110, 36, 'plate', low=lw * big, turn=.05)
        uv = m.a['uv']
        e = np.minimum(uv[:, 0], 1 - uv[:, 0])
        h = .0034 * ss(.78, .86, uv[:, 1]) * ss(1.02, .97, uv[:, 1]) + .0020 * ss(.035, .015, e) - .0024 * np.exp(-((uv[:, 1] - .72) / .030) ** 2) * ss(.03, .08, e) - .0016 * np.exp(-((uv[:, 1] - .50) / .022) ** 2) * ss(.03, .08, e)
        surf.push(m, h)
        res.append(('plate%d' % i, surf.solid(surf.hem(m), .0045), 52))
    # the guard: a stiff cape that starts at the collar, lies over the plates like the brim of a hat and drops in front and outside
    b = unit(np.array([-.16, .987, .02]))
    az = np.array((-124, -94, -62, -31, 0, 31, 62, 92, 120.0))
    kn = np.radians(az)
    top = A + (.018, .170, .002)
    far = lambda q: np.interp(np.degrees(q), az, (.112, .128, .148, .158, .158, .148, .126, .108, .100))              # reach and fall by direction: long and low outside, short in front so that the plates show
    fall = lambda q: np.interp(np.degrees(q), az, (.058, .092, .116, .126, .124, .110, .088, .066, .052))

    def cape(u, v):
        x = np.linspace(0, 1, len(kn))
        i = np.clip(np.searchsorted(x, u, side='right') - 1, 0, len(x) - 2)
        f = (u - x[i]) / (x[i + 1] - x[i])
        s = .04 + .96 * v
        P = []
        for q in (kn[i], kn[i + 1]):
            y = .010 * ss(.84, 1.0, v) - fall(q) * s ** 1.7                                       # the rim turns up a little
            P.append(top + (0, 1.0, 0) * y[:, None] + (np.array([-1.0, 0, 0]) * np.cos(q)[:, None] + np.array([0, 0, -1.0]) * np.sin(q)[:, None]) * (far(q) * s)[:, None])
        return P[0] * (1 - f)[:, None] + P[1] * f[:, None]
    m = sheet(cape, 130, 64, mat='pad', center=.5)
    if (m.normals() @ b).sum() < 0:
        m.flip()
    under = tailor.solid_sdf([(p.V, p.F, 0) for _, p, _ in res], cell=.005, band=.05)
    for _ in range(4):
        for q, gap in ((cloth, .006), (under, .007)):
            d, _ = q.at(m.V)
            h = np.clip(gap - d, 0, .02).reshape(64, 130)
            m.V += b * gaussian_filter(np.maximum(h, maximum_filter(h, (5, 9))), (3, 6)).ravel()[:, None]
    uv = m.a['uv']
    e = np.minimum(uv[:, 0], 1 - uv[:, 0]) * 1.3
    surf.push(m, .0050 * ss(.955, .985, uv[:, 1]) + .0035 * ss(.05, .02, e) + .0030 * np.exp(-((uv[:, 1] - .62) / .030) ** 2))
    res.append(('pad', surf.solid(surf.hem(m), .0075, 'padin'), 200))
    return res


def tasset(fig, th, y0, rows=4, w0=.130, w1=.178, L=.250, flare=15, on=(), n=4, rx=.205, rz=.163):
    """Hanging hip guard: rows of gilded plates on a cloth backing. Returns the detailed mesh (one closed slab per row)"""
    a = math.radians(th)
    o = np.array([-math.sin(a) * rx, y0, -math.cos(a) * rz + .010])
    nn = unit(np.array([-math.sin(a) / rx, 0, -math.cos(a) / rz]))
    s = unit(np.cross((0, 1.0, 0), nn))
    fl = math.radians(flare)
    dn = np.array([0, -math.cos(fl), 0]) + nn * math.sin(fl)
    N = np.cross(dn, s)
    N = N if N @ nn > 0 else -N
    out = []
    H = L / rows
    # the plane must clear everything below it
    def plane(u, v):
        x = (u - .5) * np.interp(v, [0, 1], [w0, w1])
        return o + dn * (v * L)[:, None] + s * x[:, None] + N * (-.001 - 1.4 * x * x)[:, None]
    G = sheet(plane, 24, 40, center=.5)
    if len(on):
        k = ((wear.over(G.copy(), on, .0060, rows=False).V - G.V) * N).sum(1)
        tv = G.a['uv'][:, 1]
        a_, b_ = 0.0, 0.0
        for _ in range(80):                                                              # stiff: moved and tilted only
            q = k - (a_ + (b_ - a_) * tv)
            i = np.argmax(q)
            if q[i] < 1e-4:
                break
            a_, b_ = a_ + q[i] * (1 - tv[i]), b_ + q[i] * tv[i]
        o = o + N * a_
        dn = unit(dn * L + N * (b_ - a_))
        N = np.cross(dn, s)
        N = N if N @ nn > 0 else -N
    for r in range(rows):
        t0, t1 = r * H - (.012 if r else 0), (r + 1) * H

        def fn(u, v, t0=t0, t1=t1, r=r):
            t = t0 + (t1 - t0) * v
            w = np.interp(t, [0, L], [w0, w1])
            x = (u - .5) * w
            z = .0035 + .008 * v - 1.4 * x * x * (np.abs(x) > 0)
            return o + dn * t[:, None] + s * x[:, None] + N * z[:, None]
        m = sheet(fn, 110, 46, mat='lame', center=.5)
        if (m.normals() * N).sum() < 0:
            m.flip()
        uv = m.a['uv']
        q = (uv[:, 0] * n) % 1.0
        gap = np.minimum(q, 1 - q)
        inner = (uv[:, 0] > .04) & (uv[:, 0] < .96)
        h = -.0040 * ss(.050, .018, gap) * inner + .0016 * ss(.90, .95, uv[:, 1])
        w = np.interp((t0 + t1) / 2, [0, L], [w0, w1])
        for i in range(n):                                                               # rivets
            for cx in ((.22,) if i % 2 else (.78,)):
                d = np.hypot(((uv[:, 0] * n - i) - cx) * w / n, (uv[:, 1] - .80) * (t1 - t0))
                h = h + .0030 * np.sqrt(np.clip(1 - (d / .0052) ** 2, 0, 1))
        m.a['gap'] = ss(.050, .018, gap) * inner
        surf.push(m, h)
        m = surf.solid(surf.hem(m), .0045)
        out.append(m)
    return out


# ------------------------------------------------------------------ skirt

PLEATS = 18
TOP = 1.158


def pleat_edges():
    """Angles (turns) of the pleats: visible folds with slightly different widths"""
    rng = np.random.default_rng(8)
    w = rng.uniform(.78, 1.24, PLEATS)
    return np.concatenate([[0], np.cumsum(w / w.sum())])


def skirt(fig, block, fine=True):
    """Skirt from the sash to the calf: broad flat pleats with dark gaps between them, every pleat cut off at its own slant. u = turn (0 back, .25 left, .5 front, .75 right).
    fine = detailed mesh, else the light one with four points per pleat"""
    E = pleat_edges()
    hem_ = lambda a: .440 - .050 * np.cos((a - .60) * TAU) + .016 * np.sin(a * TAU * 3 + .8)   # lower on the right and in front
    nv = 90 if fine else 7
    vs = np.linspace(0, 1, nv) if fine else np.array([0, .10, .26, .44, .62, .81, 1.0])
    f = np.array([0, .02, .05, .15, .27, .39, .51, .63, .71, .745, .765, .785, .81, .86, .92, .965, .985]) if fine else np.array([0, .76, .79, .97])
    us = np.concatenate([a + (b - a) * f for a, b in zip(E[:-1], E[1:])] + [[1.0]])
    rng = np.random.default_rng(3)
    big, lean, slant = rng.uniform(.78, 1.22, PLEATS), rng.normal(0, .011, PLEATS), rng.normal(0, .022, PLEATS)

    def ring(a, s, r, y):
        k = s ** .95 * .205 + .016 * np.sin(np.pi * np.clip(s * 1.5, 0, 1))
        r = r + (.012 * np.sin(a * 5 + .7) + .010 * np.sin(a * 3 + 2)) * s ** 1.5             # long soft waves of the whole skirt
        return np.stack([-np.sin(a) * (.162 + k + r), y, np.cos(a) * (.122 + k * .96 + r) + .012 + .012 * s], 1)

    def fn(u, v):
        k = np.clip(np.searchsorted(E, u % 1.0, side='right') - 1, 0, PLEATS - 1)
        q = (u % 1.0 - E[k]) / (E[k + 1] - E[k])
        e0, e1 = E[k], E[k] + (E[k + 1] - E[k]) * .765
        y1 = hem_((e0 + e1) / 2) + slant[k] * (np.clip(q / .765, 0, 1) - .5) * 2
        y = TOP + (y1 - TOP) * v
        s = np.clip((TOP - y) / .73, 0, 1.1)
        A = (.0050 + .036 * s ** .8) * big[k]
        base = lean[k] * s
        P0, P1 = ring(e0 * TAU, s, base + A * .30, y), ring(e1 * TAU, s, base + A, y)          # the flat face between its two edges
        t = np.clip(q / .765, 0, 1)[:, None]
        F = P0 * (1 - t) + P1 * t
        G = ring(u * TAU, s, base - A * .55, y + .022 * ss(.75, 1, v))                        # the gap lies deeper and ends higher
        w = ss(.763, .787, q) * ss(1.0, .965, q)
        return F * (1 - w)[:, None] + G * w[:, None]
    m = sheet(fn, 0, 0, u=us, v=vs, mat='skirt', center=.5)
    n = len(us)
    if not fine:                                                                         # the hidden folds need less room in the picture
        g = np.empty((len(vs) * n, 2))
        g[m.F.ravel()] = m.m.reshape(-1, 2)
        g = g.reshape(len(vs), n, 2)
        d = np.diff(g[..., 0], axis=1)
        d[:, 1::4] *= .45
        d[:, 3::4] *= .45
        x = np.concatenate([np.zeros((len(vs), 1)), np.cumsum(d, 1)], 1)
        g[..., 0] = x - x[:, n // 2:n // 2 + 1]
        m.m = g.reshape(-1, 2)[m.F]
        flat = g
    lab = (np.arange(len(vs))[:, None] * n + np.arange(n) % (n - 1)).ravel()
    m = surf.weld(m, lab=lab)
    if (m.normals() * (m.V - (0, 0, .012)) * (1, 0, 1)).sum() < 0:
        m.flip()
    if block is not None:
        d, g = block.at(m.V)
        g = unit(g * (1, 0, 1))
        m.V += g * np.clip(.008 - d, 0, .03)[:, None] * ss(.0, .08, m.a['uv'][:, 1])[:, None]
    if not fine:
        m.flat = flat
    return m


def lined(lo, hi):
    """Skirt with its lining. The light one gets a lining of only two rows in the lower half: nobody can look further up"""
    H = surf.solid(surf.hem(hi), .004, 'skirtin')
    L = surf.solid(lo, .004, 'skirtin')
    v = L.a['uv'][:, 1]
    k = (np.array(L.mat) != 'skirtin') & (np.array(lo.a['uv'][:, 1])[L.F % len(lo.V)].max(1) > .05)      # outer face and the rim at the hem
    n = lo.flat.shape[1]
    I = lambda r, c: len(lo.V) + r * (n - 1) + c % (n - 1)
    for r0, d in ((2, .012), (4, .014)):                                                # its long flat pieces stay behind the bent face
        q = [I(r0, c) for c in range(n - 1)]
        L.V[q] -= unit((L.V[q] - (0, 0, .012)) * (1, 0, 1)) * d
    F, G = [], []
    for r0, r1 in ((2, 4), (4, 6)):
        for c in range(n - 1):
            q = ((r0, c), (r0, c + 1), (r1, c + 1), (r1, c))
            for t in ((0, 1, 2), (0, 2, 3)):
                F.append([I(*q[i]) for i in t])
                G.append([lo.flat[q[i]] for i in t])
    F, G = np.array(F), np.array(G)
    N = L.V[F].mean(1) * (1, 0, 1)
    if (np.cross(L.V[F[:, 1]] - L.V[F[:, 0]], L.V[F[:, 2]] - L.V[F[:, 0]]) * N).sum() > 0:                # looks inwards
        F, G = F[:, ::-1], G[:, ::-1]
    F = np.concatenate([L.F[k], F])
    G = np.concatenate([L.m[k], G])
    C = np.concatenate([L.chart[k], np.full(len(F) - k.sum(), int(L.chart.max()))])
    K = np.concatenate([np.asarray(L.mat, object)[k], np.full(len(F) - k.sum(), 'skirtin', object)])
    u, i = np.unique(F, return_inverse=True)
    return Mesh(L.V[u], i.reshape(-1, 3), G, C, K, {q: w[u] for q, w in L.a.items()}), H


# ------------------------------------------------------------------ belt

def waist(fig):
    r = Relief(1, 1, .004, wrap=True)
    for y, h in ((.20, -.0045), (.40, -.004), (.62, -.005), (.84, -.0045)):
        r.ridge([(0, y), (.25, y + .05), (.5, y - .03), (.75, y + .04), (1.0, y)], .08, h, ends=(0, 0), side=.6)
    r.crumple(3, 14, .0016, 6)
    r.done(.004)
    sash = wear.band(fig, 1.128, 1.290, (.0225, .0275, .0275, .0205, .0070), nu=190, nv=50, mat='sash', relief=lambda u, v: r.at(u, v))
    b = wear.band(fig, 1.190, 1.247, (.0335, .0345, .0345, .0335), nu=150, nv=16, mat='belt', tilt=.003)
    belt = surf.solid(b, .004)
    belt.light = wear.ringlight(b, 25, (0, 1), .005)
    ropes = [wear.band(fig, y, y + .021, (.0365, .0365), nu=240, nv=12, mat='rope', tilt=t, bulge=.0085, relief=lambda u, v: .0026 * (ibis.plait(u * ibis.ROPE[0], v)[0] - .5)) for y, t in ((1.136, .010), (1.160, -.007))]
    return sash, belt, ropes


KNOT = 1.219


def buckle(belt):
    """Gold cord knot in the shape of a butterfly, laid from a doubled cord"""
    c = ibis.front(belt, KNOT, 0.0, .005)
    P = lambda x, y, z=0: c + np.array([x, y, -z])
    m = []
    for sx in (1, -1):
        for L in ([(.004, .006, .006), (.014, .032, .004), (.036, .042, .002), (.050, .026, .000), (.036, .008, .003)], [(.004, -.004, .006), (.026, -.006, .003), (.046, -.020, .000), (.038, -.040, .001), (.014, -.030, .004)]):
            C = spline([P(sx * x, y, z) for x, y, z in L], 44, closed=True)
            i = C.mean(0)
            for k, rr in ((0.0, .0056), (.24, .0044)):                                 # two strands side by side
                m.append(tube(C + (i - C) * k + np.array([0, 0, -.0010 * (k > 0)]), rr, 8, 'gold', up=(0, 0, 1), closed=True, flat=.8))
    m.append(tube(np.array([P(-.016, .001, .010), P(0, .002, .014), P(.016, .001, .010)]), .0100, 10, 'cord', up=(0, 1, 0)))
    return surf.join(m), c


CORD = .0092


def hanging(fig, c, on, grip):
    """Violet cords from the knot: one to the grip of the fan, two that end in tassels, and the loop with the third tassel below the fan. grip = (start, end) of the fan's handle"""
    P = lambda x, y, z=0: c + np.array([x, y, -z])
    co, ta = [], []
    mt = ('cord', 'gold', 'fringe')
    a, b = grip
    q = np.array([P(.008, -.012, .008), P(.024, -.050, .012), (P(.050, -.080, .012) + b) / 2, b + (0, .006, -.004)])
    co.append(tube(spline(rest(spline(q, 40), on, CORD + .002), 40), CORD, 10, 'cord', up=(0, 0, 1)))
    for pts, L, r in (([(.000, -.012, .008), (-.006, -.070, .012), (-.004, -.150, .016), (-.012, -.215, .018), (-.018, -.258, .018)], .128, .030), ([(-.010, -.010, .008), (-.030, -.040, .012), (-.042, -.066, .014), (-.046, -.082, .014)], .140, .033)):
        q = rest(spline([P(*p) for p in pts], 46), on, CORD + .003)
        co.append(tube(q, CORD, 10, 'cord', up=(0, 0, 1)))
        ta.append(wear.tassel(q[-1], L, r, mats=mt, head=.0185))
    o = unit(a * (1, 0, 1))                                                              # below the fan: a loop, then the tassel
    e = a - (0, .012, 0)
    q = rest(spline(np.array([e, e + (.020, -.045, 0), e + (.030, -.090, 0), e + (.026, -.128, 0)]), 40), on, CORD + .004)
    co.append(tube(q, CORD, 10, 'cord', up=(0, 0, 1)))
    q3 = rest(spline(np.array([e + (.004, 0, 0), e + (.040, -.040, 0), e + (.054, -.084, 0), e + (.034, -.112, 0)]), 40), on, CORD + .010)
    co.append(tube(q3, CORD * .9, 10, 'cord', up=(0, 0, 1)))
    ta.append(wear.tassel(q[-1] + o * .004, .130, .031, mats=mt, head=.0185))
    return co, ta


def rest(P, on, gap):
    """Cord that lies on the pieces below it (horizontal rays from outside)"""
    o = surf.join([Mesh(q.V, q.F) for q in on])
    w = wear.native.Mesh(o.V, o.F)
    P = np.asarray(P, float).copy()
    for _ in range(3):
        n = unit((P - (0, 0, .012)) * (1, 0, 1))
        h, t, _ = w.ray(P + n * .2, -n, .24)
        k = np.where(t >= 0, .2 - h, -.03) + gap
        k = np.maximum(k, np.convolve(np.pad(k, 4, mode='edge'), np.ones(9) / 9, 'valid'))
        P = P + n * np.clip(k, -.02, .10)[:, None]
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    return P


FAN = dict(R=.226, r0=.088, n=14, spread=(8, 125), lean=.20, at=(.208, 1.093, -.205))                         # radius of the leaf, where it starts, folds, angles (0 = up, 90 = outwards), its pin


def fan(on, R=FAN['R'], r0=FAN['r0'], n=FAN['n'], spread=FAN['spread'], lean=FAN['lean'], at=FAN['at']):
    """Open folding fan at the right hip, seen from the front like in the painting; so far aside that the arm swings past it in the poses of the game; zigzag leaf and dark ribs, front and back"""
    o = np.array(at, float)
    N = unit(np.array([.20, lean, -.97]))                                                # leans forward at the top
    up = unit(np.array([0, 1.0, 0]) - N * N[1])
    bk = np.cross(N, up)
    bk = bk if bk[0] > 0 else -bk
    q = np.radians(np.linspace(*spread, 2 * n + 1))                                       # 0 = up, 90 = outwards
    d = up * np.cos(q)[:, None] + bk * np.sin(q)[:, None]
    zz = np.where(np.arange(2 * n + 1) % 2, .0045, -.0045)[:, None]
    fl = np.stack([np.sin(q), np.cos(q)], 1)
    rows = [(.010, .10), (r0, .55), (r0, 1.0), (R, 1.0)]
    V = np.concatenate([o + d * r + N * zz * k for r, k in rows])
    M = np.concatenate([fl * r for r, k in rows])
    k = 2 * n + 1
    F, K = [], []
    for r, mt in ((0, 'fanrib'), (2, 'fanpaper')):
        for i in range(k - 1):
            A, B, C, D = r * k + i, r * k + i + 1, (r + 1) * k + i + 1, (r + 1) * k + i
            F += [(A, B, C), (A, C, D)]
            K += [mt] * 2
    F = np.array(F)
    m = Mesh(V, F, M[F], 0, np.array(K, object))
    if (m.normals() * N).sum() < 0:
        m.flip()
    s = 0
    w = wear.native.Mesh(*(lambda z: (z.V, z.F))(surf.join([Mesh(q_.V, q_.F) for q_ in on])))
    h, t, _ = w.ray(m.V + N * .25, -N, .5)
    s = np.max(np.where(t >= 0, .25 - h, -1)) + .008                                       # nothing sticks through it
    m.V = m.V + N * np.clip(s, 0, .08)
    e = np.minimum(np.abs(np.linalg.norm(m.m, axis=-1) - R), 1)
    b = m.copy()
    b.flip()
    b.chart = b.chart + 1
    b.V = b.V - N * .0012
    return surf.join([m, b]), m.V[:k].mean(0), N


def handle(a, b, on):
    """Handle of the fan, wrapped in cord, stuck through the belt in front: from the pin a to b. Returns (mesh, end)"""
    q = rest(spline(np.array([a, (a + b) / 2, b]), 24), on, .0135)
    q[0] = a
    d = unit(q[-1] - q[0])
    m = [tube(spline(q, 40), .0112, 10, 'cord', up=(0, 1, 0)), wear.lathe([(.004, -.004), (.0135, -.002), (.0145, .004), (.0135, .010), (.006, .012)], q[-1], d, 14, 'gold'), wear.lathe([(.006, .0), (.0140, .002), (.0140, .012), (.006, .014)], q[0] + d * .016, d, 14, 'gold')]
    return surf.join(m), q[-1]


# ------------------------------------------------------------------ the whole courier

def cut(m, n):
    """Divide wide flat pieces into n charts from left to right"""
    x = m.m[..., 0].mean(1)
    m.chart = m.chart * n + np.clip(((x - x.min()) / np.ptp(x) * n).astype(int), 0, n - 1)
    return m


def drape(m, fig):
    """One rule for skirt, panels, hip guards and cords, so that the layers stay in order"""
    return wear.skirt_weights(m, front=(38, 90), leg=.5, back=(102, 150), fig=fig)


def yoke(m, fig, sash, sk, y0=1.170, h=.135, c=.010):
    """Turns a plain ring round the hips (its flat layout stays) into a cap on the pleats, from under the cord out to their upper edge. The skirt stands off behind:
    without the cap one looks through the waist from above as soon as the trunk bends. Returns the weights: those of the sash inside, those of the skirt outside"""
    s = np.clip((y0 - m.V[:, 1]) / h, 0, 1)
    th = np.arctan2(m.V[:, 0], m.V[:, 2] - c)
    A, Y = np.linspace(-np.pi, np.pi, 181), np.linspace(1.100, 1.170, 36)
    a, y = np.meshgrid(A, Y, indexing='ij')
    D = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    O = np.stack([0 * a, y, 0 * a + c], -1)
    hit = lambda q, o, d: (lambda t: np.where(t < 0, np.nan, t))(wear.native.Mesh(q.V, q.F).ray(o.reshape(-1, 3), d.reshape(-1, 3), .4)[0]).reshape(o.shape[:-1])
    out = .4 - hit(sk, O + D * .4, -D)                                                   # pleats from outside
    top = np.array([Y[~np.isnan(r)].max() if (~np.isnan(r)).any() else Y[0] for r in out])
    top = gaussian_filter(minimum_filter(top, 7, mode='wrap'), 2, mode='wrap') - .002
    rim = np.array([np.interp(t, Y[~np.isnan(r)], r[~np.isnan(r)]) if (~np.isnan(r)).any() else .15 for t, r in zip(top, out)])
    rim = gaussian_filter(maximum_filter(rim, 9, mode='wrap'), 2, mode='wrap') - .003
    inn = .4 - hit(sash, O[:, 26] + D[:, 26] * .4, -D[:, 26]) - .003                      # sash at the height of the cord, 1.152
    at = lambda q: np.interp(th, A, q)
    r = at(inn) * (1 - s) + at(rim) * s
    m.V = np.stack([np.sin(th) * r, 1.152 * (1 - s) + at(top) * s, np.cos(th) * r + c], 1)
    w = ss(.10, .90, s)[:, None]
    return fig.weights(m.V) * (1 - w) + drape(m, fig) * w


def backing(parts):
    """Padding between the back edge of the mask and the hood"""
    from .bakery import Part
    P = {p.name: p for p in parts}
    both = surf.join([P['mask'].low, P['mask_r'].low])
    m = wear.padding(both, P['hood'].low, [(.058, 1.640, -.054), (.084, 1.666, .001), (.083, 1.758, .007), (.064, 1.800, -.001), (0, 1.812, -.001)])
    parts.append(Part('padding', m, None, 1.0, smooth=60, share=('hood', wear.plain(P['hood'].low))))


def build(fig):
    from . import bakery
    from .bakery import Part
    bakery.SIDES = wear.JN
    parts = []

    def add(name, hi, tris, W, den=1.0, mirror=False, low=None, **k):
        lo = surf.light(hi, tris) if low is None else low
        lo.W = W(lo) if callable(W) else W
        if hi is not None and hi is not lo:
            bakery.cavity(hi)
        p = Part(name, lo, hi, den, **k)
        parts.append(p)
        if mirror:
            parts.append(p.mirrored())
        return p
    head = lambda m: one(len(m.V), 'head')
    soft = lambda m: fig.weights(m.V)
    V, T, K = mask()
    lo = flatten(V, T, K)
    lo.mat = K
    hi = surf.rounded(lo, .0035, 2, deg=8)
    e = np.array([(D_[a], D_[b]) for D_, L_ in ((MASK, GILT_M), (EARS, GILT_E)) for a, b in L_])
    hi.a['gd'] = surf.seg_dist(hi.V, e[:, 0], e[:, 1])                                     # distance to the gilded edges
    add('mask', hi, 0, head, 1.5, True, low=lo, smooth=12, cage=.006, dm={'maskin': .4, 'eye': 1.0, 'earin': .8})
    al = antler()
    f = flatten(al.V, al.F, 'antler')
    hi = surf.rounded(f, .004, 2, deg=16)
    add('antler', hi, 0, head, .95, True, low=f, smooth=20, cage=.004, metal=.55)
    add('hood', hood(fig), 220, lambda m: fig.weights(m.V), .85, cage=.02)
    D, cols = robe(fig)
    SL = wear.tuck(sleeve(fig), D, .14)
    cl = tailor.solid_sdf([(D.V, D.F, 0), (SL.V, SL.F, 0)], cell=.010, band=.12)
    add('robe', D, 700, soft, 1.0, cage=.02, mask=1.0)
    for n, c, t in zip(('collar_l', 'collar_r', 'second_l', 'second_r', 'gilt_l', 'gilt_r'), cols, (120, 120, 70, 70, 60, 60)):
        add(n, c, t, soft, 1.0, mask=.5)
    add('sleeve', SL, 800, hang.follow(SL), 1.25, True, cage=.014, mask=1.0, ao=.55)
    add('bracer', bracer(fig), 120, lambda m: wear.sleeve_weights(fig, m), 1.15, True, cage=.005)
    for n, m, t in shoulder(fig, cl):
        a = .42 if n == 'pad' else .60 + .115 * int(n[-1])
        add(n, m, t, lambda q, a=a: blend(len(q.V), armL=a, clavL=1 - a), 1.1, True, cage=.005, metal=0.0 if n == 'pad' else .3, dm={'padin': .8}, mask=.5 if n == 'pad' else 0)
    sash, belt, ropes = waist(fig)
    wst = soft
    add('sash', sash, 250, wst, .85, cage=.012, mask=.5)
    add('belt', belt, 0, wst, 1.1, low=belt.light, cage=.006)
    for i, r in enumerate(ropes):
        add('rope%d' % i, r, 120, wst, 1.0, cage=.010)
    ring = len(parts)
    bk, c = buckle(belt)
    at = lambda q: lambda m: np.repeat(fig.weights(np.asarray(q)[None]), len(m.V), 0)
    add('buckle', bk, 380, at(c + (0, 0, .03)), 1.1, cage=.0035, metal={'gold': .8})
    # legs, skirt
    TR = legs(fig)
    add('leg', TR, 230, lambda m: wear.leg_weights(fig, m), .55, True, cage=.02)
    both = surf.join([TR, TR.mirror()])
    bl = tailor.solid_sdf([(both.V, both.F, 0), (sash.V, sash.F, 0)], cell=.010, band=.10)
    S = skirt(fig, bl)
    lo2, hi2 = lined(skirt(fig, bl, False), S)
    lo2 = cut(lo2, 3)
    S.light = lo2
    sk = lambda m: drape(m, fig)
    stiff = lambda m: np.repeat(sk(m).mean(0, keepdims=True), len(m.V), 0)
    add('skirt', hi2, 0, sk, .95, low=lo2, cage=.014, smooth=38, mask={'skirt': 1.0, 'skirtin': .5}, dm={'skirtin': .28})
    lap = wear.band(fig, 1.035, 1.170, (.010, .013, .013, .010), nu=72, nv=10, mat='robe')   # the robe goes on under the skirt
    lo = surf.light(lap, 96)
    yoke(lap, fig, sash, hi2)
    add('lap', lap, 0, yoke(lo, fig, sash, hi2), .30, low=lo, cage=.010, mask=1.0)
    parts.insert(ring, parts.pop())
    st = tailor.solid_sdf([(S.V, S.F, 0), (both.V, both.F, 0), (sash.V, sash.F, 0)], cell=.010, band=.10)
    hl = lambda a, b: (lambda u: a + (b - a) * u)
    pn = wear.panel((-52, -10), 1.118, .625, .215, flare=17, fold=((.35, 14), (.75, -12)), hemline=hl(1.0, .95), rx=.186, rz=.146, push=[(st, .007)], on=[S], mat='panel', lining='tan', nu=48, nv=84, light=((0, .35, .75, 1), 5))
    add('panel', pn, 0, sk, 1.25, low=pn.light, cage=.007, mask={'panel': 1.0, 'tan': .5}, dm={'tan': .4})
    p2 = wear.panel((56, 122), 1.118, .600, .350, flare=19, fold=((.30, 18), (.62, -44)), hemline=lambda u: np.interp(u, [0, .4, .8, 1], [.80, .93, 1.10, 1.02]), rx=.186, rz=.146, push=[(st, .008)], on=[S], mat='panel2', lining='tan', nu=56, nv=80, light=((0, .30, .46, .62, .80, 1), 5))
    add('panel2', p2, 0, sk, .95, low=p2.light, cage=.007, mask={'panel2': 1.0, 'tan': .5}, dm={'tan': .8})
    t1 = tasset(fig, -36, 1.104, on=[S, pn])
    t2 = tasset(fig, 100, 1.104, on=[S, p2], rows=4, L=.255, w0=.105, w1=.150)
    fn, pv, pn_ = fan([S, sash, belt] + t1)
    add('fan', None, 0, lambda m: blend(len(m.V), hips=1.0), .9, low=fn, smooth=20)
    pin = wear.lathe([(.002, .010), (.0085, .008), (.010, .002), (.006, -.012)], pv, pn_, 10, 'gold')
    add('fanpin', pin, 36, lambda m: blend(len(m.V), hips=1.0), .8, cage=.004, metal=.8)
    hd, end = handle(pv - pn_ * .006, np.array([c[0] + .010, pv[1] + .010, c[2]]), [S, pn, sash, belt] + t1)
    add('handle', hd, 74, lambda m: blend(len(m.V), hips=1.0), .9, cage=.004, metal={'gold': .8})
    co, ta = hanging(fig, c, [S, pn, sash] + t1, (pv, end))
    hold = lambda m: at(c + (0, 0, .03))(m) * ss(1.02, 1.16, m.V[:, 1])[:, None] + sk(m) * (1 - ss(1.02, 1.16, m.V[:, 1]))[:, None]
    add('cords', surf.join(co), 330, hold, 1.0, cage=.004)
    for i, t in enumerate(ta):
        add('tassel%d' % i, t, 80, stiff, 1.1, cage=.008, metal={'gold': .8})
    for n, t in (('tr', t1), ('tl', t2)):
        for i, m in enumerate(t):
            add('%s%d' % (n, i), m, 40, stiff, 1.1, cage=.005, metal=.2)
    add('tab', ibis.tab(fig, tailor.solid_sdf([(S.V, S.F, 0), (sash.V, sash.F, 0)], cell=.008, band=.10), -.060, 1.122, .0165, .096), 16, stiff, 1.0, cage=.004)
    for n, m, t, d, k in boots(fig):
        add(n, m, t, lambda q: ibis.foot_weights(fig, q), d, True, **k)
    ha = ibis.hand(fig, cover=9.0, cut=.05)
    lo = surf.light(ha, 480)
    surf.carry(ha, lo, ['glove'])
    h2 = ibis.finehand(ha)
    hm = flatten(h2.V, h2.F, 'hand')
    h2.m, h2.chart = hm.m, hm.chart
    lw = flatten(lo.V, lo.F, 'hand')
    lw.W, lw.a = lo.W, lo.a
    bakery.cavity(h2)
    p = Part('hand', lw, h2, 1.0, smooth=70, cage=.006)
    parts += [p, p.mirrored()]
    # ribbon round the back of the head
    for n, m, t in ribbonband(fig):
        add(n, m, t, head, 1.0, cage=.006)
    backing(parts)
    return parts


def throat(V):
    """z of the front of the neck at the height and side position of the points"""
    zf = np.interp(V[:, 1], [1.46, 1.50, 1.53, 1.56, 1.60, 1.64, 1.68, 1.72], [-.084, -.081, -.078, -.075, -.078, -.100, -.128, -.16])
    return -.012 + (zf + .012) * np.sqrt(np.clip(1 - (V[:, 0] / .068) ** 2, 0, 1))


def hood(fig):
    """Dark hood: head, neck and the high collar of the under robe"""
    def fn(u, v):
        a = u * TAU
        y = 1.448 + v * .345
        c = np.stack([0 * a, np.minimum(y, 1.700), np.interp(y, [1.45, 1.54, 1.62, 1.70], [.000, .002, -.025, -.036])], 1)
        b = np.clip((y - 1.700) / .093, 0, 1) * math.pi / 2 * .97
        d = np.stack([-np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)], 1)
        h, t, _ = fig.mesh.ray(c + d * .20, -d, .20)
        return c + d * (np.where(t >= 0, .20 - h, .055) + .006 + .005 * ss(1.632, 1.585, y) - .013 * ss(1.560, 1.525, y))[:, None]            # below the collars it goes under the robe
    m = sheet(fn, 150, 110, wrap=True, mat='hood', center=.5)
    y = m.V[:, 1]                                                                         # the chin disappears: the throat runs straight up into the mask
    m.V[:, 2] = np.where((m.V[:, 2] < -.012) & (y > 1.49), np.maximum(m.V[:, 2], throat(m.V)), m.V[:, 2])
    m.V = tailor.smooth(m.V, m.F, .5, 14)
    u, v = m.a['uv'].T
    q = (v * 9.5 + .6 * np.sin(u * TAU + 1) + .25 * np.sin(u * TAU * 2)) % 1.0
    front = m.V[:, 2] < -.02
    w = np.abs(m.V[:, 0])
    surf.push(m, (.0042 * q ** 1.3 * ss(1.0, .88, q)) * ss(.50, .36, v) * np.where(front, ss(.042, .058, w), 1))         # wound cloth
    surf.push(m, -.0050 * ss(.0420, .0380, w) * front * ss(1.500, 1.530, m.V[:, 1]) * ss(1.665, 1.645, m.V[:, 1]))        # open in front: a dark slit between two edges
    k = ss(1.545, 1.60, m.V[:, 1]) * ss(.045, -.015, m.V[:, 2])                           # the mask covers this part
    m.V[:, 0] *= 1 - .20 * k
    m.V[:, 2] = -.03 + (m.V[:, 2] + .03) * (1 - .26 * k * (m.V[:, 2] < -.03))
    if (m.normals() * (m.V - (0, 1.62, -.02))).sum() < 0:
        m.flip()
    return m


def ribbonband(fig):
    """The violet ribbon that holds the mask: band round the back of the head and the knot"""
    skull = tailor.solid_sdf([(*wear.compact(fig.V, fig.F[(fig.V[:, 1] > 1.50)[fig.F].all(1)]), .008)], cell=.007, band=.08)
    P = np.array([(-.104, 1.672, -.006), (-.094, 1.655, .045), (-.055, 1.632, .098), (0, 1.620, .118), (.055, 1.632, .098), (.094, 1.655, .045), (.104, 1.672, -.006)])
    b = wear.ribbon(fig, P, (.030, .034, .040, .042, .040, .034, .030), .004, .003, 'ribbon', 'ribbon', sdf=skull, nw=9, bulge=.003)
    k = fig.onto(np.array([[0, 1.618, .110]]), .014, skull, 30)[0]
    n = [tube(spline([k + (-.012, .010, .004), k + (.010, .011, .010), k + (.013, -.009, .008), k + (-.010, -.012, .008)], 36, closed=True), .0105, 12, 'ribbon', up=(0, 0, 1), closed=True, flat=.8)]
    for sx in (1, -1):                                                                   # two flat loops
        n.append(tube(spline([k + (sx * .006, .002, .002), k + (sx * .030, .020, .006), k + (sx * .058, .020, .006), k + (sx * .064, -.002, .000), k + (sx * .040, -.010, .004), k + (sx * .008, -.004, .010)], 44),
                      np.interp(np.linspace(0, 1, 44), [0, .3, .6, 1], [.007, .012, .012, .007]), 12, 'ribbon', up=(0, 0, 1), flat=.30))
    return [('band', b, 70), ('bow', surf.join(n), 150)]


def legs(fig):
    """Dark trousers tucked into the boots below the knee, where they bag over the strap (left leg)"""
    f = Relief(1.0, 1.0, .004, wrap=True)
    rng = np.random.default_rng(8)
    for k in range(7):                                                                   # folds that run into the boot
        x = (k + .5) / 7 + rng.normal(0, .015)
        f.ridge([(x, .055), (x + rng.normal(0, .02), .12), (x + rng.normal(0, .04), .24)], rng.uniform(.035, .055), rng.uniform(.005, .009) * (1 if k % 2 else -1), ends=(.1, .6), side=rng.uniform(-.4, .4))
    f.ridge([(.36, .145), (.5, .115), (.64, .150)], .05, .006, ends=(.3, .3))
    f.crumple(4, 10, .0022, 5)
    f.done(.006)
    ys = np.array([.285, .305, .318, .332, .352, .385, .43, .50, .62, .90])
    return wear.shin(fig, y0=.285, y1=.90, off=lambda u, v: np.interp(.285 + .615 * v, ys, [-.013, -.011, -.005, .010, .021, .026, .023, .018, .017, .016]), mat='legging', nu=84, nv=130,
                     relief=lambda u, v: f.at(u, v) * ss(.05, .09, v))


def boots(fig):
    """Left boot with a cuff strap, a crossed strap with buckle and gilded sole"""
    b = {n: (n, m, t, d, k) for n, m, t, d, k in ibis.boots(fig, style='hart')}
    return [b[n] for n in b]


# ------------------------------------------------------------------ paint

def rag(a, b, seed):
    """Torn gold leaf along the hem of a panel: irregular patches with ragged upper edges"""
    rng = np.random.default_rng(seed)
    x = b[0] + .012
    while x < b[2] - .02:
        l, h = rng.uniform(.008, .040), rng.uniform(.003, .013)
        t = np.linspace(0, 1, 9)
        up = np.stack([x + l * t, b[3] - .0115 - h * np.sin(np.pi * t) ** .5 * rng.uniform(.35, 1.0, 9)], 1)
        a.poly(np.concatenate([up, [(x + l, b[3] - .008), (x, b[3] - .008)]]), 235)
        x += l + rng.uniform(.004, .040)


def art_for(parts):
    from .paint import Art
    P = {p.name: p for p in parts}
    A = {}

    def box(n, chart=0, pad=.01):
        o = P[n].hi or P[n].low
        q = o.m[o.chart == chart].reshape(-1, 2)
        return (*(q.min(0) - pad), *(q.max(0) + pad))
    b = box('panel')
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    X, Y = lambda t: b[0] + w * t, lambda t: b[1] + h * t
    a.plum(X(.42), Y(.985), -1.80, h * .23, seed=4, w=.0062, leaf=.044, depth=1)
    a.plum(X(.33), Y(.80), -.80, h * .22, seed=9, w=.0050, leaf=.042, depth=1)
    a.plum(X(.66), Y(.975), -.85, h * .09, seed=12, w=.0044, leaf=.040, depth=0)
    rag(a, b, 6)
    A['panel'] = a.done()
    b = box('panel2')
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    a.plum(b[0] + w * .32, b[3] - h * .10, -1.05, h * .24, seed=4, w=.0058, leaf=.044, depth=1)
    a.plum(b[0] + w * .60, b[3] - h * .05, -1.9, h * .13, seed=9, w=.0046, leaf=.038, depth=1)
    rag(a, b, 7)
    A['panel2'] = a.done()
    b = box('bracer')                                                                    # gilded borders with a torn inner edge, and cracks mended with gold
    a = Art(*b)
    w, h = b[2] - b[0], b[3] - b[1]
    rng = np.random.default_rng(6)
    for y0, sg in ((b[1] + .010, 1), (b[3] - .010, -1)):
        x = np.linspace(b[0], b[2], 60)
        a.stroke(np.stack([x, np.full(60, y0 + sg * .0045)], 1), .0100, .0100, .0100, smooth=False)
        for k in range(16):
            x0 = rng.uniform(b[0], b[2])
            a.stroke([(x0 - .010, y0 + sg * .009), (x0, y0 + sg * rng.uniform(.012, .020)), (x0 + .011, y0 + sg * .009)], .0030, .0052, .0022, smooth=False)
    for k in range(3):
        p = np.array([b[0] + w * (k + .4) / 3, b[1] + h * .16])
        cr = [p.copy()]
        for _ in range(5):
            p = p + (rng.normal(.016, .012), h * .135 * rng.uniform(.7, 1.2))
            cr.append(p.copy())
        a.stroke(cr, .0014, .0030, .0014, smooth=False)
        q = cr[2 + k % 2]
        a.stroke([q, q + (-.020, h * .10), q + (-.031, h * .24)], .0024, .0018, .0008, smooth=False)
    A['bracer'] = a.done()
    b = box('fan')
    a = Art(*b)
    for q in (FAN['spread'][0] + 1.0, FAN['spread'][1] - 1.0):
        q = math.radians(q)
        a.stroke([(FAN['r0'] * math.sin(q), FAN['r0'] * math.cos(q)), (FAN['R'] * math.sin(q), FAN['R'] * math.cos(q))], .0034, .0034, .0034, smooth=False)
    k = FAN['R'] / .27
    q = math.radians(sum(FAN['spread']) / 2 - 38)                                        # the branch lies along the middle of the leaf
    turn = lambda x, y: (k * (x * math.cos(q) + y * math.sin(q)), k * (y * math.cos(q) - x * math.sin(q)))
    a.spray([turn(*z) for z in ((.178, .012), (.140, .062), (.088, .098), (.045, .138), (.018, .176))], leaf=.036, n=8, w=.0036, seed=4)
    A['fan'] = a.done()
    return A


def paints(fig, parts):
    from . import mats as M
    from .paint import GOLD, INDIGO, VIOLET
    O, f, sd = wear.foot_frame(fig)
    A = art_for(parts)
    by = lambda c: A.get(c.part)
    ind = dict(base=np.array(INDIGO) * 1.10, top=(.070, .067, .124), worn=(.150, .140, .186))
    night = (.0190, .0182, .0315)
    old = (.60, .325, .130)                                                              # gold of the thin edges
    line = (.52, .270, .105)                                                             # and of the mask

    def lame(c):                                                                         # old gilded slats: brushed along their length, chipped, dark joints
        x, y = c.m.T
        n2, n3 = M.T('n2').at(x, y), M.T('n3').at(x, y)
        gr = M.T('scratch').at(y * .9, x * 2.2)
        r = M.metal((.60, .365, .165), (.25, .125, .050), rough=.60)(c)
        g = c.get('gap')
        C = r['c'] * (.74 + .46 * gr)[:, None]
        C = M.mix(C, (.095, .048, .022), ss(.665, .72, n3 * .55 + n2 * .45) * .8)
        C = M.mix(C, (.020, .012, .009), g * .92)
        return dict(c=C, r=np.clip(r['r'] + .10 * (gr - .5) + g * .35, .2, 1), g=r['g'] + M.slope(lambda a, b: M.T('scratch').at(b * .9, a * 2.2), c.m) * .00035)

    def plate(c):                                                                        # gilded plates: engraved lines along them, brown in the grooves
        r = M.metal((.62, .365, .160), (.20, .098, .040), rough=.54)(c)
        x, y = c.m.T
        n2, n3 = M.T('n2').at(x, y), M.T('n3').at(x, y)
        s = M.T('streak').at(y * .30, x * 2.4)
        C = r['c'] * (.62 + .62 * s)[:, None]
        C = M.mix(C, (.085, .042, .020), ss(.60, .74, n3 * .5 + n2 * .5) * .55)
        return dict(c=C, r=np.clip(r['r'] + .10 * (.5 - s), .2, 1), g=r['g'] + M.slope(lambda a, b: M.T('streak').at(b * .30, a * 2.4), c.m) * .0007)

    def skirt_(c):                                                                       # rubbed edges of the pleats, dark gaps
        r = cloth_(c)
        u = c.a['uv'][:, 0] % 1.0
        E = pleat_edges()
        k = np.clip(np.searchsorted(E, u, side='right') - 1, 0, PLEATS - 1)
        q = (u - E[k]) / (E[k + 1] - E[k])
        n2, n3 = M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        w = (E[k + 1] - E[k]) * 1.6
        gap = ss(.772, .800, q) * ss(1.0, .975, q)
        C = r['c'] * (1 - .62 * gap)[:, None]
        e = np.minimum(np.abs(q - .757), np.abs(q - .012)) * w
        C = M.mix(C, (.125, .105, .140), ss(.0021, .0007, e + (n3 - .5) * .002) * ss(.42, .58, n2 * .6 + n3 * .4) * .6)
        return dict(c=C, r=r['r'], g=r['g'])

    def sash_(c):                                                                        # its lowest wraps are violet
        a, b = dark_(c), violet(c)
        k = ss(1.172, 1.168, c.P[:, 1] + .007 * np.sin(c.P[:, 0] * 22 + 1))[:, None]
        return dict(c=M.mix(a['c'], b['c'] * .62, k[:, 0]), r=a['r'] * (1 - k[:, 0]) + b['r'] * k[:, 0], g=a['g'] * (1 - k) + b['g'] * k)

    def boot(c):
        r = M.leather((.042, .038, .054), (.155, .133, .152), tile='maze', rough=.62, amp=.0008, wear=.30)(c)
        P = c.P
        x, l, y = (P - O) @ f, (P - O) @ sd, P[:, 1]
        n2, n3 = M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        q = x + .50 * (y - .10) - 7.0 * l * l
        C, R, g = r['c'], r['r'], r['g']
        up_ = ss(.035, .06, y)
        for t in ibis.STEPS:
            C = C * (1 - .55 * ss(.0040, .0006, q - t) * (q > t - .0006) * up_)[:, None]
        k = np.max([ss(.0016, .0007, np.abs(q - t + .0024) + (n3 - .5) * .0012) for t in ibis.STEPS], 0) * up_ * ss(.34, .50, n2 * .6 + n3 * .4)
        k = np.maximum(k, ss(.0015, .0007, np.abs(x + .45 * (y - .05) + .001)) * ss(.16, .14, y) * ss(.30, .46, n2))
        lim = .028 + .044 * ss(.135, .212, x) + (n3 - .5) * .0024                          # gilded rand round the toes
        t = ss(.0007, -.0007, y - lim) * ss(.10, .13, x)
        C = C * (1 - .5 * ss(.0040, .0, y - lim) * (y > lim) * ss(.10, .13, x))[:, None]
        C, R, g = M.gild(c, k * (1 - t), None, C, R, g, tone=old)
        C = M.mix(C, np.array((.27, .150, .064)) * (.55 + .85 * n2)[:, None], t)
        return dict(c=C, r=R * (1 - t) + .5 * t, g=g)

    def sole(c):
        x, y = (c.P - O) @ f, c.P[:, 1]
        n2, n3 = M.T('n2').at(*c.m.T), M.T('n3').at(*c.m.T)
        toe, heel = ss(.105, .200, x), ss(-.02, -.074, x)
        lim = .0205 + .004 * toe - .010 * heel + (n3 - .5) * .003
        k = ss(lim - .0012, lim + .0012, y) * (1 - ss(-.022, -.018, x) * ss(.036, .030, x))
        k = np.maximum(k * (1 - ss(.196, .204, x) * ss(.036, .032, y)), ss(-.030, -.036, x) * ss(.010, .014, y))
        dark = np.array((.034, .031, .040)) * (.7 + .9 * n2)[:, None]
        C = M.mix(dark, np.array((.40, .235, .102)) * (.55 + .80 * n2)[:, None], k)
        C = M.mix(C, (.10, .065, .04), ss(.55, .8, n2 * .5 + n3 * .5) * .55 * k)
        return dict(c=C, r=.70 - .18 * k + .2 * (n2 - .5), g=M.slope(M.T('n3').at, c.m, .001) * .0006 + M.slope(M.T('scratch').at, c.m) * .0002)

    def eye(c):                                                                          # amber glint deep in the slit
        p = np.abs(c.P[:, :2])
        q = np.hypot((p[:, 0] - .0475 - .35 * (p[:, 1] - 1.7060)) * 1.9, (p[:, 1] - 1.7060) * .9)
        C = np.broadcast_to(np.array((.0030, .0027, .0031)), (len(q), 3)).copy()
        C = M.mix(C, (.40, .145, .022), ss(.0068, .0030, q) * .9)
        return dict(c=C, r=np.full(len(q), .80), g=None)

    def fanleaf(c):
        r = M.cloth(**ind, relief='fine', amp=.0004, hem=0, art=by, dirt=0)(c)
        d = FAN['R'] - np.hypot(*c.m.T)
        n2 = M.T('n2').at(*c.m.T)
        C, R, g = M.gild(c, ss(.0036, .0024, d) * ss(.25, .4, n2), None, r['c'], r['r'], r['g'], tone=old)
        return dict(c=C, r=R, g=g)

    def fanrib(c):
        q = np.degrees(np.arctan2(c.m[:, 0], c.m[:, 1]))
        a0, a1 = FAN['spread']
        k = np.abs(((q - a0) / ((a1 - a0) / (2 * FAN['n']))) % 1 - .5) * 2                                   # a rib on every fold
        k = ss(.75, .45, k)
        C = M.mix(np.array((.006, .006, .007)), np.array((.045, .040, .042)), k)
        return dict(c=C, r=.55 - .15 * k, g=None)

    def hood_(c):                                                                        # black inside the opening, its edges gilded
        r = night_(c)
        w, y = np.abs(c.P[:, 0]), c.P[:, 1]
        on = (c.P[:, 2] < -.02) * ss(1.500, 1.530, y) * ss(1.668, 1.650, y)
        n2 = M.T('n2').at(*c.m.T)
        C = r['c'] * (1 - .78 * ss(.0425, .0390, w) * on)[:, None]
        C, R, g = M.gild(c, ss(.0021, .0011, np.abs(w - .0428)) * on * ss(.30, .46, n2), None, C, r['r'], r['g'], tone=line)
        return dict(c=C, r=R, g=g)
    night_ = M.cloth(night, relief='grain', amp=.0005, hem=0, contrast=.4, groove=.80, wear=.3, dirt=0)
    glove = M.leather((.031, .030, .050), (.145, .130, .170), rough=.66, amp=.0005)
    tan = M.cloth((.215, .140, .076), top=(.30, .205, .115), worn=(.37, .27, .165), relief='linen', amp=.0006, hem=.0034, wear=.3, contrast=.4)
    violet = M.cloth(np.array(VIOLET) * (.70, .84, .64), top=(.150, .058, .200), worn=(.27, .12, .35), relief='weft', amp=.0007, hem=.0028, wear=.4, dirt=0)
    dark_ = M.cloth(night, top=(.036, .034, .062), relief='linen', amp=.0007, hem=.0020)
    cloth_ = M.cloth(np.array(INDIGO) * (.99, .97, 1.01), top=(.064, .060, .110), worn=(.150, .132, .165), relief='maze', amp=.0006, scale=.88, hem=.0030, contrast=.45, groove=.72, tone=old)
    vio = np.array(VIOLET) * (.92, 1.30, .84)                                             # cords: greyer than the ribbon in the painting
    return {
        'paper': M.paper(base=(.047, .049, .092), edge=line, stain=(.100, .078, .092), dark=(.026, .026, .050), relief=.00042, line=.0014, rough=.66, wear=.45),
        'pale': M.paper(base=(.140, .122, .168), edge=line, stain=(.21, .165, .175), dark=(.078, .068, .098), relief=.00042, line=.0014, rough=.68, wear=.5),
        'earin': M.paper(base=(.040, .038, .062), edge=line, stain=(.07, .058, .07), dark=(.020, .019, .032), relief=.0004, line=.0022),
        'maskin': M.plain((.014, .013, .021), .8), 'eye': eye, 'nose': M.leather((.012, .010, .011), (.05, .04, .04), rough=.42), 'antler': M.metal((.70, .425, .190), (.27, .140, .058), rough=.52, amp=.8),
        'hood': hood_, 'robe': M.cloth(**ind, relief='grain', amp=.0006, scale=1.1, hem=0, contrast=.40, groove=.78, dirt=0, wear=.45), 'collar': M.cloth(**ind, relief='grain', amp=.0005, contrast=.35, groove=.80, hem=.0026, tone=old),
        'second': M.cloth((.025, .024, .043), relief='grain', amp=.0005, contrast=.35, groove=.80, hem=.0018, tone=old), 'gilt': M.cloth((.225, .118, .052), top=(.300, .165, .076), worn=(.38, .235, .118), relief='grain', amp=.0004, hem=.0012, contrast=.5, groove=.80, wear=.25, dirt=0, fold=.25, tone=(.30, .160, .070)),
        'bracer': M.leather((.090, .066, .053), (.215, .158, .116), rough=.60, amp=.0007, wear=.4, tile='tool', art=by), 'plate': plate, 'lame': lame,
        'pad': M.cloth(**ind, relief='grain', amp=.0006, contrast=.35, groove=.80, hem=.0052, art=by, tone=(.60, .37, .205)), 'padin': M.cloth(night, relief='fine', amp=.0006, hem=.0052, tone=(.60, .37, .205)), 'sash': sash_,
        'belt': M.leather((.135, .074, .038), (.36, .215, .105), rough=.56, amp=.0004, hem=.0050, tone=old),
        'rope': M.braid(vio, ibis.ROPE[0]), 'cord': M.cord(vio, CORD, .0225, kind='twist'), 'gold': M.metal(), 'fringe': M.fringe(np.array(VIOLET) * (1.05, 1.45, .95)), 'tab': M.leather((.024, .023, .038), (.12, .105, .13), hem=.0034, amp=.0006, tone=old),
        'skirt': skirt_, 'skirtin': M.cloth(night, relief='linen', amp=.0004, hem=0, wear=0), 'panel': M.cloth(**ind, relief='maze', amp=.0006, scale=.88, contrast=.45, groove=.72, hem=.0032, art=by, tone=old),
        'panel2': M.cloth(**ind, relief='maze', amp=.0006, scale=.88, contrast=.45, groove=.72, hem=.0032, art=by, tone=old), 'tan': tan, 'fanpaper': fanleaf, 'fanrib': fanrib,
        'legging': M.cloth((.0245, .0230, .0365), relief='maze', amp=.0010, hem=0, dirt=0), 'boot': boot, 'tongue': M.leather((.040, .036, .054), (.150, .130, .150), hem=.0024, rough=.60, wear=.25, tile='maze', amp=.0008, tone=old),
        'strap': M.leather((.185, .102, .044), (.40, .245, .110), hem=.0026, rough=.54, amp=.0004, wear=.5, tone=old), 'sole': sole, 'hand': glove, 'ribbon': violet,
    }
