"""The two painted pictures of the desert, rendered from the scenes of the game: the card of the Sunken Bell and the crest for title and loading.

    python keys.py sunken|crest [width] [samples]      writes minigame/sub/keys/key9_sunken.jpg or minigame/art/keyA_crest.jpg (width below 1500: only a trial in TMP)

One idea in each: something enormous, and one courier with a red scarf as its measure.
"""
import math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
import bpy
from ff import rend, mat, geo, img
import dunes as D

GAME = os.path.dirname(os.path.dirname(HERE))
TMP = os.environ.get('FF_TMP') or os.path.join(tempfile.gettempdir(), 'shardfall_crest')
RED = (0.50, 0.040, 0.018)


def courier(at, yaw, wind, walk=True, long=1.0):
    """Ibis from the files of the game, on his feet at the point `at`, looking to the azimuth yaw; the scarf flies to the azimuth wind."""
    from cour import pose, strips
    s = pose.Skin(os.path.join(mat.OUT, 'sub/core/ibis.bin'))
    p = pose.poses(s)['stand']
    if walk:
        p.at('thighL', (-.06, -.93, -.36)).at('shinL', (-.02, -.99, .10)).at('thighR', (.05, -.95, .30)).at('shinR', (.02, -.80, .60)).at('footR', (.02, -.75, -.45))
        p.at('armL', (-.24, -.93, .28)).at('foreL', (-.10, -.97, -.12)).at('armR', (.24, -.93, -.26)).at('foreR', (.10, -.86, -.50))
        p.turn('chest', 'x', -7).turn('head', 'x', 4)
        p.skirt()
    V, N = s.pose(p.t, p.root)
    a = math.radians(-yaw)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    low = V[:, 1].min()
    pose.blender(s, V @ R.T + np.array(at) - (0, low, 0), N @ R.T)
    m = mat.make('scarf', None, tint=RED, rough=(0, 0.9), two=1)
    W, P = s.world(p.t, p.root)
    w = np.array([math.sin(math.radians(wind)), 0, -math.cos(math.radians(wind))])
    for i, (k, up) in enumerate(((1.0, 0.10), (0.72, -0.10))):
        q = s.doc['sock']['scarf' + 'AB'[i]]
        o = R @ (W[q['j']] @ (np.array(q['p']) - s.pos[q['j']]) + P[q['j']]) + np.array(at) - (0, low, 0)
        side = np.array([-w[2], 0, w[0]])
        t = np.linspace(0, 1, 9)
        L = 2.1 * k * long
        path = o + w * (t * L)[:, None] + np.array([0, 1, 0]) * (up * t * L - 0.22 * t ** 2 * L + 0.10 * np.sin(t * 8 + i) * t)[:, None] + side * (0.10 * np.sin(t * 6.5 + 2 * i) * t)[:, None]
        V, F, uv, _ = strips.ribbon(path, [10, 25, -10, 20, -15, 18, -12, 14, 0], [0.13, 0.16, 0.18, 0.18, 0.18, 0.17, 0.16, 0.14, 0.12], face=side)
        geo.mesh('scarf%d' % i, V, F, m, uv=uv[F], smooth=180)


def finish(rgb, name, w, expo=1.0, quality=88):
    """Display curve of the game, a little bloom from what is brighter than white, fine grain."""
    from scipy.ndimage import gaussian_filter
    hot = np.maximum(rgb - 1.2, 0)
    glow = sum(np.stack([gaussian_filter(np.minimum(hot[..., i], 3), s * w / 1536) for i in range(3)], -1) * k for s, k in ((6, 0.10), (30, 0.10), (110, 0.10)))
    a = img.display((rgb + glow).astype(np.float32), expo)
    a = a + np.random.default_rng(3).normal(0, 0.006, a.shape[:2] + (1,))
    if w < 1500:
        return img.save_jpg(os.path.join(TMP, name + '.jpg'), a, 90)
    p = os.path.join(GAME, 'minigame', *(('art',) if name == 'keyA_crest' else ('sub', 'keys')), name + '.jpg')
    while True:
        n = img.save_jpg(p, a, quality)
        if n <= 196 * 1024:
            return print('%s: %d x %d, quality %d, %.0f KB' % (name, a.shape[1], a.shape[0], quality, n / 1024))
        quality -= 3


def camera(eye, az, el, fov):
    a, e = math.radians(az), math.radians(el)
    return rend.camera(eye, (eye[0] + math.sin(a) * math.cos(e), eye[1] + math.sin(e), eye[2] - math.cos(a) * math.cos(e)), fov)


def rays(eye, az, el, fov, w, h):
    """Direction of every pixel, and how much longer its way is than the depth the renderer reports; fov = vertical"""
    a, e = math.radians(az), math.radians(el)
    f = np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])
    r = np.array([math.cos(a), 0, math.sin(a)])
    u = np.cross(r, f)
    t = math.tan(math.radians(fov) / 2)
    x, y = np.meshgrid(((np.arange(w) + 0.5) / w * 2 - 1) * t * w / h, (1 - (np.arange(h) + 0.5) / h * 2) * t)
    d = f + x[..., None] * r + y[..., None] * u
    return d / np.linalg.norm(d, axis=-1, keepdims=True), np.sqrt(1 + x ** 2 + y ** 2)


# ------------------------------------------------------------------ the hall

def sunken(w, spp):
    import sunken as C
    for o in C.build()[0]:
        if o.name.split('.')[0] == 'shaft':                    # here the blade of light is reckoned, see below
            o.hide_render = True
    C.world()
    x, z = 2.7, -6.6
    y = float(C.heap(np.array([[x]]), np.array([[z]]), C.bake.blueprint('sunken'))[0, 0])
    courier((x, max(y, 0.0), z), -22, 112)
    eye, az, el, fov = np.array([3.7, 0.95, 6.6]), -13.5, 11.0, 47.0
    camera(eye, az, el, fov)
    h = w * 9 // 16
    f = rend.frame(w, h, spp, extra=('z',))
    d, k = rays(eye, az, el, fov, w, h)
    dist = np.minimum(f['z'] * k, 200.0)
    # the haze of the hall, as the game lays it over everything
    c, a = C.fogged(eye, d, dist)
    p = f['rgb'] * (1 - a) + c * a
    # dust in the light that falls through the slit: how far every line of sight runs through it
    side = np.array([C.AZ, 0, -1]) / math.hypot(C.AZ, 1)
    q0, qd = side @ (eye - np.array([-C.FOOT[0], 0, C.SZ])), d @ side
    wide = C.SW / 2 / math.hypot(C.AZ, 1)
    t0, t1 = ((s * np.sign(qd) * wide - q0) / np.where(np.abs(qd) < 1e-5, 1e-5, qd) for s in (-1, 1))
    t0, t1 = np.clip(t0, 0, dist), np.clip(t1, 0, dist)
    dn, thick, wisp = -C.SUN[1] / -C.SUN[0], np.zeros(dist.shape), img.noise(256, (5, 5), 17, 4)
    from scipy.ndimage import map_coordinates
    for i in range(12):
        t = t0 + (t1 - t0) * (i + 0.5) / 12
        X, Y = eye[0] + d[..., 0] * t, eye[1] + d[..., 1] * t
        top = C.TOP - 1.2 + (X + C.X_(C.TOP)) * dn
        low = np.where(X < 0.4, 0, 4.2 + (X - 1.0) * dn)       # behind the bell stands its shadow
        n = map_coordinates(wisp, [(Y * 18 - X * 5) % 256, X * 14 % 256], order=1, mode='grid-wrap')
        thick += (X > -C.X_(8)) * img.smooth(0, 0.5, top - Y) * img.smooth(-0.2, 0.5, Y - low) * (0.75 + 0.5 * n) * (t1 - t0) / 12
    a = (1 - np.exp(-0.085 * thick))[..., None]
    finish(p * (1 - a) + 1.5 * np.array(C.SHAFT) * a, 'key9_sunken', w, 0.92)


# ------------------------------------------------------------------ the crest

def crest(w, spp):
    from scipy.interpolate import CubicSpline
    rend.reset()
    h, az, el, fov, wide = w * 9 // 16, 0.0, 4.5, 29.5, 50.0
    xc = CubicSpline([-8, 0, 13, 29, 45, 70, 105, 150], [-3, 0, -3.0, 2.2, 3.4, -3, 8, 24])
    yc = CubicSpline([-8, 0, 13, 29, 45, 60, 105, 150], [0.6, 0, -1.7, 0.9, 4.4, 3.2, -6, -16])
    eye = np.array([-0.5, 2.3, 0.0])
    air = D.Air(D.towards(-15.5, 9.5), low=(0.47, 0.370, 0.270), high=(0.245, 0.196, 0.146), glow=(1.0, 0.80, 0.58), aside=0.55, den=1 / 800.0, disc=0.55, bands=0.08)
    at = lambda a, r: (eye[0] + math.sin(math.radians(a)) * r, eye[2] - math.cos(math.radians(a)) * r)
    B = [D.Block(at(13.5, 1250), (105, 60), -40, 178, 13, lean=(8, 8, 9, 9), tip=-9, worn=2.5, step=12),
         D.Block(at(23.2, 1330), (62, 60), -40, 150, 13, lean=(8, 8, 9, 9), tip=12, worn=2.5, step=12, seed=3)]
    v = D.View(eye, air, D.field(448, 5) * 0.42, cell=2.2, wind=75, shift=(300, 640), base=-30, blocks=B, clear=(150, -9, 0.05), light=(3.4, 2.7, 1.85), sand=(0.48, 0.385, 0.275), smoke=0.5)
    n = 24
    q = v.render((az - wide * 0.62, az + wide * 0.62, int(w * 1.3)), (el + 24, el - 22, int(w * 1.3 * 46 / (wide * 1.24))), ss=2, near=130)
    # behind everything: the finished distance, looked up by direction
    d, k = rays(eye, az, el, fov, w, h)
    from scipy.ndimage import map_coordinates
    A, E = np.degrees(np.arctan2(d[..., 0], -d[..., 2])), np.degrees(np.arcsin(d[..., 1]))
    c = [(el + 24 - E) / 46 * q.shape[0] - 0.5, (A - az + wide * 0.62) / (wide * 1.24) * q.shape[1] - 0.5]
    back = np.stack([map_coordinates(q[..., i], c, order=1, mode='nearest') for i in range(3)], -1)
    v.smoke, v.air.disc = 0, 0
    D.use_world(np.minimum(v.render((0, 360, 512), (89.9, -89.9, 256), ss=1), 2.2).astype(np.float32))
    v.air.disc = 0.55
    rend.sun(air.sun, (4.4, 3.5, 2.4), 0.8)
    # the dune: one line, light on one side of it and shade on the other
    D.sand_tile(os.path.join(TMP, 'keysand'), 2048, 9.0, (0.50, 0.385, 0.268), 21, 46, 0.013, 90, 92, 82)      # nine metres before it repeats
    out, mat.OUT = mat.OUT, TMP
    sand = mat.make('sand', 'keysand')
    mat.OUT = out
    s = np.sign(np.linspace(-1, 1, 261)) * np.abs(np.linspace(-1, 1, 261)) ** 2.3 * 110
    t = np.concatenate([np.linspace(-7, 60, 420), np.linspace(60.4, 150, 160)])[::-1]
    S_, T = np.meshgrid(s, t)
    N = img.noise(512, 5, 21, 4)
    lie = lambda x, z, m: map_coordinates(N, [(z / m * 512) % 512, (x / m * 512) % 512], order=1, mode='grid-wrap')
    X, Z = xc(T) + S_, -T
    wob = lie(X, Z, 70.0)
    l = np.maximum(-S_, 0)
    r = np.maximum(S_, 0)
    drop = np.where(S_ < 0, 0.235 * l - 0.0007 * np.minimum(l, 90) ** 2 + 0.7 * wob * img.smooth(0, 14, l), 0.61 * r)
    N = img.blur(N, 7)
    foot = -13 + 3.0 * lie(X, Z, 120.0)
    Y = yc(T) - drop
    Y = foot + 3.0 * np.logaddexp(0, (Y - foot) / 3.0)
    D.terrain('dune', X, Z, Y, sand, 0.0, 9.0)
    g = 45.0
    ax = float(xc(g))
    top = float(foot[np.abs(t - g).argmin(), 130] + 3.0 * np.logaddexp(0, (yc(g) - foot[np.abs(t - g).argmin(), 130]) / 3.0))
    courier((ax, top - 0.04, -g), -14, 82, long=1.25)
    camera(eye, az, el, fov)
    bpy.context.scene.render.film_transparent = True
    f = rend.frame(w, h, spp, extra=('z',))
    a = f['alpha'][..., None]
    dist = np.minimum(f['z'] * k, 400.0)
    base, glow = air.veil(d, True)
    T_ = air.through(dist * 2.2, eye[1] * np.ones(dist.shape), eye[1] + d[..., 1] * dist)[..., None]
    near = f['rgb'] * T_ + (base + 0.55 * glow) * (1 - T_) * a
    # sand that smokes off the edge, to the lee side
    line = np.argmax(f['alpha'] > 0.5, 0)
    y, x = np.mgrid[0:h, 0:w] / (w / 1536.0)
    up = line[None] / (w / 1536.0) - y
    m = map_coordinates(img.noise((256, 512), (7, 5), 31, 5), [(y * 0.9 + 0.12 * x) % 256, (x * 0.42) % 512], order=1, mode='grid-wrap')
    hem = np.where(up > 0, np.exp(-np.maximum(up, 0) / 15.0), 0) * np.clip(0.45 + 1.3 * m, 0, 1.4) * img.smooth(520, 800, x) * img.smooth(1130, 930, x)
    sm = (0.34 * hem)[..., None]
    p = near + back * (1 - a)
    finish(p * (1 - sm) + (base + 1.4 * glow) * sm, 'keyA_crest', w)


if __name__ == '__main__':
    mode, a = sys.argv[1], [int(x) for x in sys.argv[2:]]
    mat.OUT = os.path.join(GAME, 'minigame')
    globals()[mode](*(a + [1536, 160][len(a):]))
