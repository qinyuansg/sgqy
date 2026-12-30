"""Tile sets of the lobby pavilion: rain-dark deck boards and old vermilion lacquer, both cut from scans.

    deck()      lobby_deck: four real boards, one above the other, grain along u (2 m long, each board BOARD_V high)
    lacquer()   lobby_lacq: lacquer over fine wood, grain along v (0.8 m x 0.8 m), chips taken from a scan of peeling paint
"""
import os
import numpy as np
from ff import img, mat, ph

B = 'sub/core/lobby_'
DECK_U = 2.0                      # metres covered by the deck picture along the grain
DECK_ROWS = ((107, 317), (331, 547), (1022, 1235), (1483, 1698))      # boards of the scan, seams left out


def _out(name):
    return os.path.join(mat.OUT, B + name)


def rot_n(n, k):
    """Quarter turns of a normal map (picture and vectors)"""
    n = np.rot90(n, k).copy()
    for _ in range(k % 4):
        n = np.stack([-n[..., 1], n[..., 0], n[..., 2]], -1)
    return n


def deck(q=(76, 74)):
    """Boards of an old walkway, turned so that the grain runs along u."""
    t = ph.tex('weathered_planks', '2k')
    a, n = img.load(t['diff']), img.load(t['nor'], color=False)[..., :3] * 2 - 1
    arm, h = img.load(t['arm'], color=False), img.load(t['disp'], color=False)
    h = h if h.ndim == 2 else h[..., 0]
    a, arm, h, n = np.rot90(a).copy(), np.rot90(arm).copy(), np.rot90(h).copy(), rot_n(n, 1)
    A, N, R = [], [], []
    for y0, y1 in DECK_ROWS:
        s = np.s_[y0:y1]
        c, o, r = a[s], arm[s][..., 0], arm[s][..., 1]
        l = img.lum(c)
        # the scan's yellow wear is calmed down: feet and rain leave grey-brown wood
        c = img.mix(l[..., None] * np.array([1.12, 1.0, 0.86], np.float32), c, 0.45)
        m = np.median(l)
        k = np.minimum(1.0, 1.9 * m / np.maximum(l, 1e-4)) ** 0.75
        c = c * k[..., None] * img.mix(1.0, o, 0.8)[..., None]
        size = (128, 1024)
        A.append(img.resize(c.astype(np.float32), size))
        nn = img.resize(n[s].astype(np.float32), size)
        N.append(nn / np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-5))
        R.append(img.resize(r.astype(np.float32), size))
    A, N, R = np.concatenate(A), np.concatenate(N), np.concatenate(R)
    A = img.recolor(A, (0.066, 0.050, 0.041), con=1.12)
    R = np.clip(0.50 + (R - R.mean()) * 1.1, 0.25, 0.85)
    # the joint between two boards lies on the edge of every row. As a part of the picture it fades into the smaller picture sizes with
    # the distance; a modelled gap of a few millimetres would flicker
    y = (np.arange(A.shape[0]) + 0.5) % 128
    y = np.minimum(y, 128 - y)[:, None]
    wob = img.resize(img.noise(256, (4, 64), 77, 3), (A.shape[0], A.shape[1])) * 0.7
    gap = img.smooth(4.4, 1.4, y + wob)
    A = A * (1 - 0.90 * gap[..., None])
    side = np.where((np.arange(A.shape[0]) % 128) < 64, 1.0, -1.0)[:, None]
    N = N.copy()
    N[..., 1] *= 1 - 0.8 * np.exp(-((y - 2.0) / 5.0) ** 2)                             # the scan has steep flanks here, which would glitter in thin lines
    N[..., 1] += side * 0.05 * np.exp(-((y - 5.0) / 2.4) ** 2)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    R = np.clip(R + 0.35 * gap + 0.30 * np.exp(-((y - 5.0) / 3.0) ** 2), 0.25, 0.95)
    n = img.save_set(_out('deck'), A, img.scale_n(N, 1.15), R, *q)
    print('[tex] lobby_deck %.0f KB, rough %.2f' % (n / 1024, R.mean()))
    return A, N, R


def chips(size, k=0.5, seed=5):
    """Mask of missing paint (1 = bare wood), grain along v, from a scan of weathered painted boards. k = share kept."""
    t = ph.tex('wood_peeling_paint_weathered', '1k')
    a = np.rot90(img.load(t['diff'])).copy()
    r = a[..., 0] / np.maximum(a.sum(-1), 1e-4)
    m = img.resize(np.clip((r - 0.36) / 0.12, 0, 1).astype(np.float32), size)
    zone = img.noise(size, 3, seed, 4) + 0.35 * img.noise(size, 11, seed + 1, 3)
    return m * img.smooth(0.18 - k * 0.3, 0.42 - k * 0.3, zone), m


def lacquer(q=(80, 78), size=512):
    t = ph.tex('fine_grained_wood', '1k')
    a, n, r, _ = img.scan(t, size, ao=0.5)
    l = img.lum(a)
    l = l / np.maximum(img.blur(l, 40), 1e-4)                         # keep the detail, drop the large blotches
    bare, crack = chips(size, 0.42)
    fine = img.noise((size, size), (3, 40), 21, 4)                     # runs of rain and wiping, stretched along v
    cloud = img.noise(size, 4, 22, 4)
    deep, top = np.array([0.215, 0.016, 0.010], np.float32), np.array([0.43, 0.050, 0.022], np.float32)
    c = img.mix(deep, top, np.clip(0.55 + 0.55 * cloud + 0.35 * fine + (l - 1) * 0.35, 0, 1))
    thin = np.clip(crack - 1.15 * img.blur(crack, 5), 0, 1)
    hair = np.maximum(img.smooth(0.25, 0.8, thin), 0.28 * crack) * (1 - bare)      # hairline cracks everywhere, darker than the lacquer
    c = img.mix(c, c * np.array([0.42, 0.50, 0.55], np.float32), hair * 0.75)
    edge = np.clip(img.blur(bare, 2.2) * 2.2 - bare * 1.6, 0, 1)       # chipped rim shows the orange ground coat
    c = img.mix(c, np.array([0.46, 0.155, 0.055], np.float32), edge * 0.55)
    wood = img.recolor(a, (0.115, 0.072, 0.045), 0.8, 1.2)
    c = img.mix(c, wood, bare)
    h = -0.35 * bare - 0.12 * hair
    nn = img.add_n(img.scale_n(n, 0.35), img.normal_from_height(img.blur(h, 0.7), 1.3), 1.0)
    rr = 0.27 + 0.10 * np.clip(cloud + 0.5 * fine, -0.6, 1) + 0.38 * bare + 0.15 * hair + (r - r.mean()) * 0.25
    k = img.save_set(_out('lacq'), c, nn, np.clip(rr, 0.12, 0.9), *q)
    print('[tex] lobby_lacq %.0f KB, mean %s' % (k / 1024, c.reshape(-1, 3).mean(0).round(3)))
    return c, nn, rr


def brass(q=(80, 82), size=256):
    """Old cast brass, 0.35 m a tile: rubbed bright on high spots, brown patina and a breath of verdigris in the hollows"""
    a, b, c = img.noise(size, 5, 41, 5), img.noise(size, 22, 42, 4), img.noise(size, 60, 43, 2)
    dents = np.clip(0.42 - img.worley(size, 17, 9), 0, 1) ** 1.5
    k = np.clip(0.5 + 0.9 * a + 0.5 * b, 0, 1)
    col = img.mix(np.array([0.30, 0.165, 0.060], np.float32), np.array([0.78, 0.50, 0.185], np.float32), k)
    col = img.mix(col, np.array([0.20, 0.17, 0.10], np.float32), img.smooth(0.30, 0.62, img.noise(size, 7, 47, 5)) * 0.55)
    rng = np.random.default_rng(4)
    from PIL import Image, ImageDraw
    im = Image.new('L', (size * 2, size * 2), 0)
    d = ImageDraw.Draw(im)
    for i in range(140):
        x, y = rng.uniform(0, size * 2, 2)
        t, L = rng.uniform(0, 6.28), rng.uniform(8, 70)
        d.line([x, y, x + np.cos(t) * L, y + np.sin(t) * L], fill=int(rng.uniform(60, 230)), width=1)
    scr = img.resize(np.asarray(im, np.float32) / 255, size)
    h = 0.5 * a + 0.12 * b - 1.1 * dents - 0.10 * scr
    n = img.normal_from_height(img.blur(h, 0.8), 1.5)
    r = 0.46 - 0.20 * k + 0.05 * c + 0.12 * scr
    s = img.save_set(_out('brass'), col * (1 + 0.25 * scr)[..., None], n, np.clip(r, 0.16, 0.8), *q)
    print('[tex] lobby_brass %.0f KB' % (s / 1024))


def stone(q=(80, 82), size=256):
    """Dark dressed stone, 0.9 m a tile: plinths, kerb, and (with its own tint) the grey roof tiles"""
    t = ph.tex('rock_face_03', '1k')
    a, n, r, h = img.scan(t, size, ao=0.8)
    l = img.lum(a)
    a = a / np.maximum(img.blur(l, size / 7), 1e-3)[..., None] * l.mean()
    a = img.mix(img.lum(a)[..., None] * np.array([1.0, 1.0, 0.99], np.float32), a, 0.35)
    s = img.save_set(_out('stone'), img.recolor(a, (0.105, 0.105, 0.104), con=0.9), img.scale_n(n, 0.8), np.clip(0.55 + (r - r.mean()) * 1.2, 0.2, 0.9), *q)
    print('[tex] lobby_stone %.0f KB' % (s / 1024))


def tiles():
    deck()
    lacquer()
    brass()
    stone()
    ph.used_for('rock_face_03', 'lobby: stone plinths, kerb and roof tiles')
    ph.used_for('weathered_planks', 'lobby: deck boards, dark timber')
    ph.used_for('fine_grained_wood', 'lobby: wood under the vermilion lacquer')
    ph.used_for('wood_peeling_paint_weathered', 'lobby: chips and cracks of the lacquer')
