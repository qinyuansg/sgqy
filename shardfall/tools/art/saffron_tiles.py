"""Picture sets of the Saffron Works court: scans recoloured to red canyon sandstone, drawn dye prints, liquid, weave, brass, plants.

Called by saffron.py; every set is only made again when its file is missing or when 'tiles' is given on the command line.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from ff import cards, geo, img, mat, ph, rend
import ff_saffron as fs

B = 'sub/foundry/'
SAFFRON, CRIMSON, INDIGO = (0.70, 0.30, 0.022), (0.36, 0.018, 0.014), (0.022, 0.026, 0.085)


def out(name):
    return os.path.join(mat.OUT, B + name)


def put(name, a, n, r, qa=76, qn=60):
    k = img.save_set(out(name), np.clip(a, 0, 1), n, np.clip(r, 0, 1), qa, qn)
    fs.log('tile %-8s %4d KB  mean %s' % (name, k // 1024, a.reshape(-1, 3).mean(0).round(3)))


def flat_n(h, w=None):
    n = np.zeros((h, w or h, 3), np.float32)
    n[..., 2] = 1
    return n


def noise1(size, cells, seed, octaves=4):
    return img.noise(size, cells, seed, octaves)


# ------------------------------------------------------------------ scans

def cliff():
    a, n, r, h = img.scan(ph.tex('cliff_side'), 512, ao=0.35)
    l = img.blur(img.lum(a), 26)                             # single light stones would show how often the picture repeats
    c = img.blur(a, 40)
    a = a * ((l.mean() / l) ** 0.72)[..., None] * (c.reshape(-1, 3).mean(0) / c * (img.lum(c) / img.lum(c).mean())[..., None]) ** 0.6
    a = img.recolor(a, (0.335, 0.150, 0.088), 0.85, 0.92)
    put('cliff', a, img.scale_n(img.blur(n, 0.5), 1.15), 0.62 + 0.36 * r, 74, 58)
    ph.used_for('cliff_side', 'canyon rock')


def flag():
    a, n, r, h = img.scan(ph.tex('sandstone_cracks'), 512, ao=0.5)
    b, nb, rb, hb = img.scan(ph.tex('rock_05'), 512, ao=0.6)
    l = img.lum(a) / img.lum(a).mean()
    k = img.lum(b) / img.lum(b).mean()
    iron = img.smooth(-0.05, 0.45, noise1(512, 3, 11) + 0.25 * noise1(512, 13, 12))
    c = np.array([0.400, 0.212, 0.132], np.float32) * img.mix(np.ones(3), np.array([0.70, 0.52, 0.50]), iron * 0.55)
    c = c * (0.25 + 0.75 * np.power(l, 1.7))[..., None] * (0.72 + 0.28 * np.power(k, 1.2))[..., None]
    n = img.add_n(img.scale_n(n, 1.5), nb, 0.45)
    wear = img.smooth(0.1, 0.6, noise1(512, 5, 14))
    put('flag', c, img.scale_n(img.blur(n, 0.5), 1.0), 0.60 + 0.28 * (r - r.mean()) - 0.16 * wear + 0.1 * (1 - l), 76, 62)
    ph.used_for('sandstone_cracks', 'paving, steps, vats, masonry')
    ph.used_for('rock_05', 'pits and grain of the paving')


def timber():
    a, n, r, h = img.scan(ph.tex('rough_wood'), 512, ao=0.6)
    l = img.lum(a)
    l = l / l.mean()
    warm = img.smooth(-0.3, 0.5, noise1(512, (2, 6), 21))
    c = img.mix(np.array([0.092, 0.054, 0.034], np.float32)[None, None], np.array([0.135, 0.070, 0.036], np.float32)[None, None], warm) * np.power(l, 1.25)[..., None]
    c = img.mix(c, c * [1.15, 1.12, 1.10] + 0.012, img.smooth(1.2, 2.0, l))
    put('timber', c, img.scale_n(img.blur(n, 0.4), 1.0), 0.50 + 0.4 * r, 74, 58)
    ph.used_for('rough_wood', 'all timber')


def plaster():
    a, n, r, h = img.scan(ph.tex('red_plaster_weathered'), 512, ao=0.5)
    b, nb, rb, hb = img.scan(ph.tex('clay_block_wall'), 512, ao=0.7)
    l, k = img.lum(a) / img.lum(a).mean(), img.lum(b) / img.lum(b).mean()
    c = img.recolor(a, (0.42, 0.235, 0.150), 0.55, 1.1) * (0.45 + 0.55 * np.power(k, 1.3))[..., None]
    put('plaster', c, img.scale_n(img.add_n(n, nb, 0.8), 0.9), 0.80 + 0.12 * (r - 0.5), 72, 54)
    ph.used_for('red_plaster_weathered', 'mud plaster')
    ph.used_for('clay_block_wall', 'cracks in the mud plaster')


def sand():
    a, n, r, h = img.scan(ph.tex('gravelly_sand'), 256, ao=0.3)
    a = img.recolor(a, (0.50, 0.310, 0.185), 0.75, 0.85)
    put('sand', a, img.scale_n(n, 0.8), 0.86 + 0.1 * (r - 0.5), 76, 72)
    ph.used_for('gravelly_sand', 'drifted sand')


def linen():
    a, n, r, h = img.scan(ph.tex('hessian_230'), 256, ao=0.4)
    l = img.lum(a) / img.lum(a).mean()
    slub = 1 + 0.17 * noise1(256, (2, 40), 31) + 0.17 * noise1(256, (40, 2), 32) + 0.10 * noise1(256, (3, 3), 33)
    r = np.random.default_rng(34)
    for i in range(9):                                       # single thick threads
        p, q = int(r.integers(256)), r.uniform(-0.16, 0.20)
        k = 1 + q * np.clip(1.2 + noise1(256, (1, 6), 40 + i)[0], 0, 1.6)
        if i % 2:
            slub[p] *= k
        else:
            slub[:, p] *= k
    c = np.clip(0.60 * (0.45 + 0.55 * np.power(l, 0.75)) * slub, 0.05, 0.98)[..., None] * np.array([1.0, 0.985, 0.955])
    put('linen', c, img.scale_n(n, 0.75), np.full((256, 256), 0.72), 72, 70)
    ph.used_for('hessian_230', 'weave of canopies and hanging cloth')


# ------------------------------------------------------------------ drawn sets

def plume(w, h, k=1.0):
    """The works' mark: a plume of feathered blades rising from a knot. Returns coverage 0..1 of size (h, w)."""
    S = 5
    im = Image.new('L', (w * S, h * S), 0)
    d = ImageDraw.Draw(im)
    W, H = w * S, h * S * 0.86
    cx, by = W / 2, h * S * 0.95
    for i, (a, L) in enumerate(((0, 1.0), (0.17, 0.95), (0.35, 0.86), (0.55, 0.74), (0.77, 0.60), (1.02, 0.44))):
        for sg in ((1, -1) if i else (1,)):
            t = np.linspace(0, 1, 60)
            x = cx + sg * (a * W * 0.50) * t ** 1.7 * k
            y = by - H * L * (t - 0.16 * a * t ** 3)
            tx, ty = np.gradient(x), np.gradient(y)
            l = np.hypot(tx, ty)
            tx, ty = tx / l, ty / l
            q = W * (0.0060 + 0.0135 * np.sin(np.pi * np.clip(t * 0.98, 0, 1)) ** 1.4)
            d.polygon([(x[j] - ty[j] * q[j], y[j] + tx[j] * q[j]) for j in range(60)] + [(x[j] + ty[j] * q[j], y[j] - tx[j] * q[j]) for j in range(59, -1, -1)], fill=255)
            for j in range(17, 60, 2):                       # barbs
                e = (j - 15) / 44.0
                b = W * 0.085 * math.sin(math.pi * min(e * 0.92 + 0.06, 1)) ** 0.7 * (0.75 + 0.25 * L)
                for s2 in (1, -1):
                    c, z = math.cos(0.50), math.sin(0.50) * s2
                    ux, uy = tx[j] * c - ty[j] * z, tx[j] * z + ty[j] * c
                    p0, p1 = (x[j], y[j]), (x[j] + ux * b, y[j] + uy * b)
                    m = (-uy * W * 0.0052, ux * W * 0.0052)
                    d.polygon([(p0[0] - m[0], p0[1] - m[1]), (p0[0] + m[0], p0[1] + m[1]), p1], fill=255)
    for j in range(3):
        yy = by - H * (0.055 + 0.030 * j)
        d.line([(cx - W * 0.075, yy), (cx + W * 0.075, yy)], fill=255, width=int(W * 0.016))
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255


def wheel(w, h):
    """The works' water wheel for the crimson cloth: twelve spokes, the ring of braces between them, buckets in the rim. Built like the real one, so that nobody takes it for a sun with rays"""
    S = 4
    im = Image.new('L', (w * S, h * S), 0)
    d = ImageDraw.Draw(im)
    cx, cy, R = w * S / 2, h * S * 0.55, w * S * 0.44
    P = lambda r, a: (cx + R * r * math.cos(a), cy + R * r * math.sin(a))
    for r in (1.0, 0.82, 0.20, 0.09):
        d.arc([cx - R * r, cy - R * r, cx + R * r, cy + R * r], 0, 360, fill=255, width=int(w * S * 0.014))
    for i in range(12):
        a, b = i * math.pi / 6, (i + 1) * math.pi / 6
        d.line([P(0.20, a), P(0.82, a)], fill=255, width=int(w * S * 0.017))
        d.line([P(0.54, a), P(0.54, b)], fill=255, width=int(w * S * 0.011))
    for i in range(24):                                      # the buckets lean with the turn
        a = i * math.pi / 12
        d.line([P(0.82, a + 0.07), P(1.0, a - 0.09)], fill=255, width=int(w * S * 0.013))
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255


FONTS = os.environ.get('FF_FONTS', os.path.join(os.path.dirname(ph.CACHE), 'ui', 'plaque'))      # Ma Shan Zheng (SIL OFL 1.1), one file per character


def glyph(ch, w, h, size=0.8, cy=0.5):
    """A character written with the brush, white on black"""
    im = Image.new('L', (w * 4, h * 4), 0)
    ft = ImageFont.truetype(os.path.join(FONTS, 'ma-shan-zheng_%04X.ttf' % ord(ch)), int(w * 4 * size))
    d = ImageDraw.Draw(im)
    b = d.textbbox((0, 0), ch, font=ft)
    d.text((w * 2 - (b[0] + b[2]) / 2, h * 4 * cy - (b[1] + b[3]) / 2), ch, font=ft, fill=255)
    im = im.filter(ImageFilter.GaussianBlur(w * 0.02))
    a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
    n = img.noise((h, w), (16, 4), 77, 4)
    return img.smooth(0.42, 0.62, a + 0.16 * n)              # edges bleed a little into the cloth


def prints():
    """Eight lengths of printed and tied cloth, 256 x 512 each, four across, two rows"""
    W, H = 256, 512
    cells = []
    y = np.linspace(0, 1, H)[:, None]
    x = np.linspace(0, 1, W)[None]

    def base(c, seed, k=0.12):
        n = img.noise((H, W), (8, 2), seed, 3) * k + img.noise((H, W), (3, 40), seed + 1, 2) * 0.05
        return np.asarray(c, np.float32)[None, None] * (1 + n)[..., None]

    def hem(c, line=None):
        e = np.minimum(np.minimum(x, 1 - x) * W, np.minimum(y, 1 - y) * H * 1.05)
        c = c * (1 - 0.30 * np.exp(-((e - 8.0) / 2.0) ** 2))[..., None]
        if line is not None:                                 # two woven bands near the lower edge
            k = np.exp(-((y - 0.925) / 0.0045) ** 2) + np.exp(-((y - 0.945) / 0.0022) ** 2)
            c = img.mix(c, np.asarray(line, np.float32), np.broadcast_to(np.clip(k, 0, 1) * 0.7, (H, W)))
        return c

    def worn(m, seed):                                       # printed by hand: pale spots, soft edges
        return np.clip(m * (0.90 + 0.35 * img.noise((H, W), (24, 12), seed, 3)), 0, 1)
    m = np.zeros((H, W), np.float32)
    m[int(H * 0.09):int(H * 0.09) + 400] = plume(W, 400)
    cells.append(hem(img.mix(base(SAFFRON, 1), np.array([0.90, 0.74, 0.40]), worn(m, 71) * 0.78), (0.86, 0.68, 0.34)))
    cells.append(hem(img.mix(base(CRIMSON, 2), np.array([0.74, 0.42, 0.11]), worn(m, 72) * 0.80), (0.70, 0.40, 0.11)))
    g = np.zeros((H, W), np.float32)
    g[56:56 + 200] = glyph('染', W, 200, 0.56)
    ring = np.hypot((x - 0.5) * W, y * H - 156)
    g = np.maximum(g, img.smooth(3.4, 1.8, np.abs(ring - 96)) * np.ones((H, W), np.float32))
    cells.append(hem(img.mix(base(SAFFRON, 3), np.array(INDIGO) * 0.9, worn(g, 73) * 0.93), np.array(INDIGO)))
    f = np.zeros((H, W), np.float32)
    for k in range(2):
        f[k * W:(k + 1) * W] = wheel(W, W)
    cells.append(hem(img.mix(base(CRIMSON, 4), np.array([0.74, 0.44, 0.12]), worn(f, 74) * 0.76)))
    white = np.array([0.66, 0.64, 0.58], np.float32)
    ind = np.array(INDIGO, np.float32)

    def tied(profile, seed, amp=0.10):                       # dye creeps along the threads: ragged gradient
        st = img.noise((H, W), (2, 40), seed, 3) * amp + img.noise((H, W), (6, 12), seed + 3, 3) * amp * 0.5
        d = np.clip(profile(np.clip(y + st, 0, 1), x), 0, 1)
        d = np.clip(d + 0.05 * img.noise((H, W), (24, 48), seed + 5, 2), 0, 1)[..., None] ** 0.8
        return hem((white[None, None] ** (1 - d)) * (ind[None, None] ** d) * (1 + 0.10 * img.noise((H, W), (4, 48), seed + 6, 2))[..., None])
    cells.append(tied(lambda y, x: 1 - img.smooth(0.22, 0.42, y) * img.smooth(0.86, 0.62, y), 11))
    cells.append(tied(lambda y, x: img.smooth(0.18, 0.62, y), 12))
    cells.append(tied(lambda y, x: np.clip(np.abs(((y * 7) % 1) * 2 - 1) * 1.6 - 0.35, 0, 1) * 0.55 + 0.45 * np.clip(np.abs(((x * 3 + np.floor(y * 7) * 0.5) % 1) * 2 - 1) * 1.7 - 0.2, 0, 1) + 0.12, 13, 0.02))
    d = np.clip(np.abs((((x + y * H / W) * 3) % 1) - 0.5) * 2, 0, 1), np.clip(np.abs((((x - y * H / W) * 3) % 1) - 0.5) * 2, 0, 1)
    lat = np.minimum(img.smooth(0.10, 0.20, d[0]), img.smooth(0.10, 0.20, d[1]))
    cells.append(hem((white[None, None] ** (1 - lat[..., None] * 0.96)) * (ind[None, None] ** (lat[..., None] * 0.96))))
    a = np.concatenate([np.concatenate(cells[:4], 1), np.concatenate(cells[4:], 1)], 0)
    q = np.arange(1024)
    a = np.clip(a * (1 + 0.05 * np.sin(q * math.pi * 0.70)[None] * np.sin(q * math.pi * 0.64)[:, None])[..., None], 0, 1)
    k = img.save_jpg(out('print_a.jpg'), img.to_srgb(a), 74, 2)
    k += img.save_jpg(out('print_n.jpg'), np.broadcast_to(np.array([0.5, 0.5, 0.75], np.float32), (32, 32, 3)), 80, 2)
    fs.log('tile print    %4d KB' % (k // 1024))


def dye():
    """Four liquids seen from above (256 px each): indigo, crimson, saffron, clear water with foam."""
    S = 256
    y, x = (np.mgrid[0:S, 0:S] + 0.5) / S * 2 - 1
    r, th = np.hypot(x, y), np.arctan2(y, x)
    A, R, NN = np.zeros((512, 512, 3), np.float32), np.zeros((512, 512), np.float32), flat_n(512)
    col = [((0.010, 0.010, 0.050), (0.42, 0.43, 0.56)), ((0.170, 0.006, 0.008), (0.72, 0.34, 0.30)), ((0.52, 0.180, 0.006), (0.86, 0.62, 0.26)), ((0.035, 0.20, 0.18), (0.80, 0.86, 0.84))]
    for q, (c, f) in enumerate(col):
        tw = th + 2.6 * np.log(r + 0.16) + q
        p = np.stack([np.cos(tw) * r * 3.0, np.sin(tw) * r * 3.0, np.full_like(r, q * 5.0)], -1).reshape(-1, 3)
        st = np.stack([r * 7.0 + 1.1 * fs.fbm(p, 0.9, 3, seed=3 + q).reshape(S, S), tw * 1.4 / 1.0, np.full_like(r, q)], -1).reshape(-1, 3)
        u = np.stack([st[:, 0], np.cos(tw.ravel()) * 2.2, np.sin(tw.ravel()) * 2.2 + q * 9], 1)
        n1 = fs.fbm(u, 1.0, 5, 0.55, seed=40 + q).reshape(S, S)
        n2 = fs.fbm(p, 1.3, 4, seed=50 + q).reshape(S, S)
        foam = img.smooth(0.10, 0.34, n1 + 0.45 * n2 - 0.10) * img.smooth(1.05, 0.55, r + 0.2 * n2) * 0.9
        edge = img.smooth(0.84, 0.97, r + 0.05 * n2) * 0.55 * (n1 * 0.5 + 0.75)
        fm = np.clip(foam * (0.35 + 0.65 * img.smooth(-0.3, 0.4, n1)) + edge, 0, 1)
        fine = fs.fbm(p, 9.0, 3, seed=60).reshape(S, S)
        fm = np.clip(fm * (1 + 0.5 * fine), 0, 1)
        i, j = q // 2, q % 2
        s = np.s_[i * S:(i + 1) * S, j * S:(j + 1) * S]
        A[s] = img.mix(np.asarray(c, np.float32)[None, None] * (1 + 0.35 * n2)[..., None], np.asarray(f, np.float32)[None, None], fm * 0.85)
        R[s] = 0.03 + 0.42 * fm
        NN[s] = img.normal_from_height(np.pad(n1 * 0.6 + n2 * 0.5, 0), 2.2)
    NN[:2], NN[-2:], NN[:, :2], NN[:, -2:] = (0, 0, 1), (0, 0, 1), (0, 0, 1), (0, 0, 1)
    put('dye', A, NN, R, 80, 62)


def craft():
    """Strips that repeat along u: bamboo weave (v 0.5..1), rope (0.25..0.5), reed mat (0..0.25)"""
    W = 512
    r = np.random.default_rng(8)
    A, H, R = np.zeros((W, W, 3), np.float32), np.zeros((W, W), np.float32), np.full((W, W), 0.62, np.float32)
    y, x = np.mgrid[0:256, 0:W].astype(np.float32)
    c = 32                                                   # strip width: about 2.4 cm
    i, j = (x // c).astype(int), (y // c).astype(int)
    over = ((i + j) % 4) < 2                                 # twill: over two, under two
    fx, fy = (x % c) / c - 0.5, (y % c) / c - 0.5
    kh, kv = r.uniform(0.72, 1.18, 8), r.uniform(0.72, 1.18, 16)
    gh = img.noise((256, W), (128, 8), 3, 2)
    gv = img.noise((256, W), (4, 256), 4, 2)
    hh = np.sqrt(np.clip(1 - (2 * np.abs(fy) / 0.97) ** 4, 0, 1))
    hv = np.sqrt(np.clip(1 - (2 * np.abs(fx) / 0.97) ** 4, 0, 1))
    run_h = np.sin(np.clip((((i + j) % 4) + fx + 0.5) / 2, 0, 1) * math.pi)
    run_v = np.sin(np.clip((((i + j) % 4 - 2) + fy + 0.5) / 2, 0, 1) * math.pi)
    hgt = np.where(over, hh * (0.35 + 0.65 * run_h), hv * (0.35 + 0.65 * run_v))
    tone = np.where(over, kh[j % 8] * (1 + 0.16 * gh), kv[i % 16] * (1 + 0.16 * gv))
    A[:256] = np.array([0.47, 0.285, 0.130])[None, None] * (tone * (0.16 + 0.84 * np.clip(hgt * 1.25, 0, 1)))[..., None]
    H[:256] = hgt * 0.004
    yr, xr = np.mgrid[0:128, 0:W].astype(np.float32)
    ph_ = (xr / 64 + yr / 128 * 3) % 1                       # three strands twist around
    s = np.sin(ph_ * math.pi)
    fib = np.sin((xr / 64 * 9 - yr / 128 * 17) * math.pi * 2 * 0.9) * 0.5 + 0.5
    n = img.noise((128, W), (32, 64), 9, 2)
    A[256:384] = np.array([0.46, 0.315, 0.165])[None, None] * ((0.22 + 0.78 * s ** 0.7) * (0.80 + 0.20 * fib) * (1 + 0.22 * n))[..., None]
    H[256:384] = s ** 0.8 * 0.006 + fib * 0.0008
    k = 8                                                    # reeds lie along u, sewn every quarter tile
    jr = (yr // k).astype(int)
    fr = np.abs((yr % k) / k - 0.5) * 2
    tn = r.uniform(0.62, 1.25, 16)[jr]
    n = img.noise((128, W), (64, 6), 10, 3)
    sew = np.exp(-(((xr % 128) - 64) / 3.0) ** 2)
    hr = np.sqrt(np.clip(1 - fr ** 3, 0, 1))
    A[384:] = np.array([0.42, 0.30, 0.155])[None, None] * (tn * (0.25 + 0.75 * hr) * (1 + 0.25 * n) * (1 - 0.55 * sew))[..., None]
    H[384:] = hr * 0.003 * (1 - 0.6 * sew)
    n = np.empty((W, W, 3), np.float32)
    for a, b in ((0, 256), (256, 384), (384, 512)):
        n[a:b] = img.normal_from_height(H[a:b], 700)
    put('craft', A, n, R, 76, 58)


def brass():
    """Embossed rim plate, 1024 x 256 for 1.92 x 0.46 m: blades and scrolls beaten into worn brass, nails along both edges"""
    W, Hh, S = 1024, 256, 2
    im = Image.new('L', (W * S, Hh * S), 0)
    d = ImageDraw.Draw(im)
    r = np.random.default_rng(12)

    def leaf(x, y, a, L, w, cv):
        t = np.linspace(0, 1, 26)
        ang = a + cv * t ** 1.3
        px = x + np.concatenate([[0], np.cumsum(np.cos(ang[:-1]))]) / 25 * L
        py = y + np.concatenate([[0], np.cumsum(np.sin(ang[:-1]))]) / 25 * L
        wd = w * np.sin(np.pi * np.clip(t, 0, 1) ** 0.70) + 1.5
        nx, ny = -np.sin(ang), np.cos(ang)
        d.polygon([(px[i] + nx[i] * wd[i], py[i] + ny[i] * wd[i]) for i in range(26)] + [(px[i] - nx[i] * wd[i], py[i] - ny[i] * wd[i]) for i in range(25, -1, -1)], fill=205)
        d.line([(px[i], py[i]) for i in range(24)], fill=70, width=5)
    for k in range(2):                                       # two large plumes per plate, turned in turn, scrolls between them
        x0, up = (k + 0.5) * W * S / 2, k % 2 == 0
        y0 = Hh * S * (0.86 if up else 0.14)
        s = -1 if up else 1
        for a in (-1.38, -1.08, -0.78, -0.50, -0.24, 0, 0.24, 0.50, 0.78, 1.08, 1.38):
            leaf(x0, y0, s * math.pi / 2 + a, Hh * S * (0.68 + 0.13 * abs(a)), 13 + 3 * abs(a), 0.55 * a)
        d.ellipse([x0 - 26, y0 - 26, x0 + 26, y0 + 26], fill=240)
        d.arc([x0 - 52, y0 - 52, x0 + 52, y0 + 52], 0, 360, fill=190, width=9)
        for q in (-1, 1):
            c, e = x0 + q * W * S * 0.200, Hh * S * (0.30 if up else 0.70)
            for rr in (62, 34):
                d.arc([c - rr, e - rr, c + rr, e + rr], 0, 360, fill=200, width=9)
            d.ellipse([c - 11, e - 11, c + 11, e + 11], fill=230)
    for yy in (0.055, 0.945):
        d.line([(0, yy * Hh * S), (W * S, yy * Hh * S)], fill=210, width=12)
    d.line([(3, 0), (3, Hh * S)], fill=0, width=10)
    rel = np.asarray(im.resize((W, Hh), Image.LANCZOS), np.float32) / 255
    rel = img.blur(rel, 1.6) * 0.75 + img.blur(rel, 0.7) * 0.25
    ham = np.zeros((Hh, W), np.float32)
    yy, xx = np.mgrid[0:Hh, 0:W]
    for _ in range(620):                                     # hammer marks
        cx, cy, rr = r.uniform(0, W), r.uniform(0, Hh), r.uniform(9, 17)
        x0, x1, y0, y1 = int(max(cx - rr, 0)), int(min(cx + rr, W)), int(max(cy - rr, 0)), int(min(cy + rr, Hh))
        q = ((xx[y0:y1, x0:x1] - cx) ** 2 + (yy[y0:y1, x0:x1] - cy) ** 2) / rr ** 2
        ham[y0:y1, x0:x1] = np.maximum(ham[y0:y1, x0:x1], np.clip(1 - q, 0, 1))
    nails = np.zeros((Hh, W), np.float32)
    for k in range(12):
        for v in (0.105, 0.895):
            q = np.hypot(xx - (k + 0.5) * W / 12, yy - v * Hh)
            nails = np.maximum(nails, np.sqrt(np.clip(1 - (q / 7.5) ** 2, 0, 1)))
    h = rel * 0.0060 - ham * 0.0012 + nails * 0.007 + 0.0040 * img.noise((Hh, W), (2, 7), 18, 2) + 0.0006 * img.noise((Hh, W), (8, 32), 15, 4)
    n = img.normal_from_height(h, W / 1.92)
    cav = np.clip((img.blur(rel, 5) - rel) / 0.26, 0, 1) + 0.55 * np.clip(1 - rel * 1.6, 0, 1)    # dirt in the hollows
    cav = np.clip(cav, 0, 1)
    pat = img.smooth(0.05, 0.5, img.noise((Hh, W), (3, 12), 16, 5) + cav * 0.9 - 0.12)
    ton = 1 + 0.14 * img.noise((Hh, W), (4, 16), 17, 3)
    a = np.array([0.86, 0.560, 0.200], np.float32)[None, None] * ton[..., None]
    a = img.mix(a, np.array([0.145, 0.078, 0.028]), np.clip(cav * 0.85 + pat * 0.30, 0, 0.93))
    a = img.mix(a, np.array([0.13, 0.15, 0.095]), img.smooth(0.62, 0.95, pat) * 0.30)
    put('brass', a, n, 0.24 + 0.24 * pat + 0.30 * cav, 78, 68)


# ------------------------------------------------------------------ plants and decals (mask pictures)

def _twig_sage(r, h, mats, n=8, spread=0.20, side=4, plume=0.016):
    """Dry sage: stems fork into upright sprigs that are thick with tiny scale leaves, straw pale at the tips"""
    stem, leaf = mats
    b1, b2 = fs.Build('st', stem, 3), fs.Build('lf', leaf, 4)

    def sprig(p, s0, thick):
        """leaves along the points p from the share s0 of its length on"""
        k = len(p) - 1
        L = float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())
        m = int(L * (1 - s0) / 0.0042) + 6
        for q in range(m):
            s = s0 + (1 - s0) * (q + r.uniform(0, 1)) / m
            i = min(int(s * k), k - 1)
            c = p[i] + (p[i + 1] - p[i]) * (s * k - i)
            ax = (p[i + 1] - p[i]) / max(np.linalg.norm(p[i + 1] - p[i]), 1e-6)
            e = (s - s0) / (1 - s0)
            w = thick * (0.45 + 0.75 * math.sin(math.pi * min(e * 0.80 + 0.12, 1)))
            a = r.uniform(0, 2 * math.pi)
            o = np.cross(ax, [math.cos(a), 0.2, math.sin(a)])
            o /= max(np.linalg.norm(o), 1e-6)
            tip = c + o * w * r.uniform(0.6, 1.15) + ax * w * r.uniform(0.5, 1.3)
            t = np.array([0.62, 0.62, 0.60]) * (1 - e) + np.array([1.55, 1.42, 1.22]) * e
            b2.tube([c, c + (tip - c) * 0.6, tip], [0.0016, 0.0034, 0.0010], 4, caps=False, tint=np.clip(t * r.uniform(0.70, 1.08), 0, 2.1))
    for k in range(n):
        a = (k + r.uniform(0.1, 0.9)) / n * 2 - 1
        top = np.array([a * spread + r.normal(0, 0.012), h * r.uniform(0.70, 1.0) * (1 - 0.30 * a * a), r.normal(0, 0.05)])
        t = np.linspace(0, 1, 9)[:, None]
        p = np.array([a * 0.035, 0, 0]) * (1 - t) + top * t + np.array([1.0, 0, 0]) * (0.05 * a * np.sin(t * math.pi)) + r.normal(0, 0.005, (9, 3)) * t
        b1.tube(p, np.linspace(0.0060, 0.0014, 9), 5, caps=False)
        sprig(p, 0.52, plume)
        for j in range(side):
            s = r.uniform(0.16, 0.66)
            i = min(int(s * 8), 7)
            c = p[i] + (p[i + 1] - p[i]) * (s * 8 - i)
            L = h * r.uniform(0.16, 0.34)
            sd = r.choice([-1, 1])
            d = np.array([sd * r.uniform(0.25, 0.75), 1.0, r.normal(0, 0.35)])
            d /= np.linalg.norm(d)
            u = np.linspace(0, 1, 6)[:, None]
            q = c + d * L * u + np.array([-sd * 0.16, 0.10, 0]) * L * u * u
            q[:, 0] = np.clip(q[:, 0], -0.232, 0.232)
            b1.tube(q, np.linspace(0.0032, 0.0011, 6), 4, caps=False)
            sprig(q, 0.22, plume * 0.86)
    return [b1.done(), b2.done()]


def _tuft(r, h, m, n=46, spread=0.5):
    b = fs.Build('gr', m, 5)
    for k in range(n):
        a = r.normal(0, 0.42)
        L = h * r.uniform(0.45, 1.0)
        t = np.linspace(0, 1, 6)
        x = r.normal(0, 0.02) + np.sin(a * t * 1.3) * L * 0.75
        y = L * t * np.cos(a * t * 0.9)
        z = np.full(6, r.uniform(-0.05, 0.05))
        w = 0.0042 * (1 - t) + 0.0006
        P = np.stack([np.stack([x - w, y, z], 1), np.stack([x + w, y, z], 1)], 1)
        b.sheet(P, np.zeros((6, 2, 2)), tint=(np.array([1, 1, 1.0]) * r.uniform(0.55, 1.1)).tolist() + [0])
    return [b.done()]


def plants():
    """Eight cells, four across: sage, sage, tall sage, tuft / tuft, dry bush, creeper, twig"""
    import bpy
    tan = mat.make('pl_tan', None, tint=(0.30, 0.215, 0.120), rough=(0, .8))
    sg = mat.make('pl_sage', None, tint=(0.40, 0.335, 0.205), rough=(0, .8), trans=0.25)
    sg2 = mat.make('pl_sage2', None, tint=(0.33, 0.31, 0.185), rough=(0, .8), trans=0.25)
    gr = mat.make('pl_grass', None, tint=(0.56, 0.42, 0.205), rough=(0, .8), two=1, trans=0.3)
    ol = mat.make('pl_olive', None, tint=(0.150, 0.170, 0.065), rough=(0, .7), two=1, trans=0.3)
    r = np.random.default_rng(31)
    cl = []
    cl.append((_twig_sage(r, 0.90, (tan, sg), 7, 0.185, 5), 0.24, (0, 0.47)))
    cl.append((_twig_sage(r, 0.86, (tan, sg2), 8, 0.19, 4), 0.24, (0, 0.47)))
    cl.append((_twig_sage(r, 0.78, (tan, sg), 9, 0.20, 4), 0.24, (0, 0.47)))
    cl.append((_tuft(r, 0.92, gr, 60), 0.24, (0, 0.47)))
    cl.append((_tuft(r, 0.72, gr, 80), 0.24, (0, 0.47)))
    # small-leaved canyon bush
    b1, b2 = fs.Build('bs', tan, 6), fs.Build('bl', ol, 7)
    for k in range(12):
        a = r.uniform(-1, 1)
        top = np.array([a * 0.20, r.uniform(0.5, 0.9), r.normal(0, 0.06)])
        t = np.linspace(0, 1, 6)[:, None]
        p = top * t + np.array([a * 0.06, 0, 0]) * np.sin(t * math.pi) + r.normal(0, 0.012, (6, 3)) * t
        b1.tube(p, np.linspace(0.006, 0.002, 6), 4, caps=False)
        for q in range(46):
            s = r.uniform(0.25, 1)
            c = np.array([np.interp(s * 5, range(6), p[:, i]) for i in range(3)]) + r.normal(0, 0.028, 3)
            d = r.normal(size=3)
            d /= np.linalg.norm(d)
            e = np.cross(d, [0.3, 0.2, 1])
            e /= np.linalg.norm(e)
            L = r.uniform(0.012, 0.024)
            b2.quad([c - e * L * 0.45, c + d * L * 0.9 - e * 0.001, c + e * L * 0.45, c - d * L * 0.7], tint=(np.array([1, 1, 1.0]) * r.uniform(0.5, 1.25)).tolist() + [0])
    cl.append(([b1.done(), b2.done()], 0.24, (0, 0.47)))
    # creeper hanging down a wall
    b1, b2 = fs.Build('cs', tan, 8), fs.Build('cv', ol, 9)
    for k in range(9):
        x = r.uniform(-0.17, 0.17)
        n = 9
        p = np.stack([x + np.cumsum(r.normal(0, 0.016, n)), 0.95 - np.linspace(0, r.uniform(0.45, 0.92), n), r.normal(0, 0.012, n)], 1)
        b1.tube(p, 0.0028, 4, caps=False)
        for q in range(44):
            s = r.uniform(0, n - 1.01)
            c = p[int(s)] + (p[int(s) + 1] - p[int(s)]) * (s % 1) + r.normal(0, 0.014, 3)
            L = r.uniform(0.012, 0.022)
            a = r.uniform(-0.9, 0.9)
            d, e = np.array([math.sin(a), -math.cos(a), 0]), np.array([math.cos(a), math.sin(a), r.normal(0, 0.5)])
            b2.quad([c, c + d * L * 0.6 + e * L * 0.42, c + d * L * 1.2, c + d * L * 0.6 - e * L * 0.42], tint=(np.array([1, 1, 1.0]) * r.uniform(0.5, 1.3)).tolist() + [0])
    cl.append(([b1.done(), b2.done()], 0.24, (0, 0.47)))
    cl.append((_twig_sage(r, 0.60, (tan, sg), 11, 0.205, 3, 0.014), 0.24, (0, 0.47)))
    cells = cards.atlas(B + 'plants', cl, 4, 2, 512, 20, qa=74)
    m = img.load(out('plants_n.jpg'), None, False)[..., 0]    # only the mask counts: grey is smaller and sharper
    k = img.save_jpg(out('plants_n.jpg'), np.repeat(np.clip(m, 0, 1)[..., None], 3, 2), 66, 2)
    fs.log('tile plants mask %d KB' % (k // 1024))
    for ob, _, _ in cl:
        for o in ob:
            geo.remove(o)
    for n in ('pl_tan', 'pl_sage', 'pl_sage2', 'pl_grass', 'pl_olive'):
        mat.REG.pop(n)
    return cells


def decals():
    """Mask pictures, 256 px each: splash, runs of dye, carved lattice, dirt patch"""
    S = 256
    A, M, R = np.full((512, 512, 3), 0.80, np.float32), np.zeros((512, 512), np.float32), np.full((512, 512), 0.35, np.float32)
    r = np.random.default_rng(21)
    y, x = (np.mgrid[0:S, 0:S] + 0.5) / S
    n = img.noise(S, 4, 41, 5)
    # splash: a pool with thrown drops
    d = np.hypot(x - 0.5, y - 0.5)
    th = np.arctan2(y - 0.5, x - 0.5)
    m = img.smooth(0.0, 0.03, 0.20 + 0.10 * n + 0.05 * np.sin(th * 7 + 3 * n) - d)
    for _ in range(90):
        a, q = r.uniform(0, 2 * math.pi), 0.18 + abs(r.normal(0, 0.13))
        rr = r.uniform(0.004, 0.017) * (1.2 - q)
        cx, cy = 0.5 + q * math.cos(a), 0.5 + q * math.sin(a)
        if max(abs(cx - 0.5), abs(cy - 0.5)) > 0.46:
            continue
        u, v = (x - cx) * math.cos(a) + (y - cy) * math.sin(a), -(x - cx) * math.sin(a) + (y - cy) * math.cos(a)
        m = np.maximum(m, img.smooth(1.0, 0.75, np.hypot(u / (rr * 2.2), v / rr)))
    M[:S, :S] = m
    # runs from a rim (top) downwards
    m = img.smooth(0.0, 0.02, 0.10 + 0.05 * img.noise((S, S), (1, 9), 5, 3) - y)
    for _ in range(34):
        cx, L, w = r.uniform(0, 1), r.uniform(0.15, 0.92) ** 1.4, r.uniform(0.006, 0.019)
        dx = np.abs((x - cx - 0.012 * np.sin(y * 9 + cx * 20) + 0.5) % 1 - 0.5)
        ww = w * (0.55 + 0.6 * np.clip(1 - y / max(L, 0.05), 0, 1)) + w * 0.9 * np.exp(-((y - L) / 0.02) ** 2)
        m = np.maximum(m, img.smooth(1.0, 0.6, dx / ww) * (y < L + 0.012))
    M[:S, S:] = m
    # lattice screen: frame, stepped cross pattern
    k, bar = 8, 0.115
    u, v = x * k, y * k
    g = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v)))
    m = (g < bar / 1.0 * 0.55).astype(np.float32)
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u % 1 - 0.5, v % 1 - 0.5
    cr = np.minimum(np.abs(fu), np.abs(fv)) < bar * 0.45
    dm = np.abs(np.abs(fu) + np.abs(fv) - 0.36) < bar * 0.55
    m = np.maximum(m, np.where((iu + iv) % 2 == 0, cr, dm))
    e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    m = np.where(e < 0.035, 1, m)
    M[S:, :S] = img.blur(m.astype(np.float32), 0.6)
    wd = np.array([0.135, 0.070, 0.038], np.float32)
    A[S:, :S] = wd[None, None] * (0.55 + 0.6 * img.blur(m.astype(np.float32), 3.0) * (1 + 0.2 * img.noise(S, (4, 64), 6, 2)))[..., None]
    R[S:, :S] = 0.7
    # dust and drips: a soft speckled patch for dirt under walls
    d = np.hypot(x - 0.5, y - 0.5)
    M[S:, S:] = img.smooth(0.06, 0.16, img.noise(S, 14, 47, 4) * 0.55 + 0.40 - d * 1.05) * 1.0
    k = img.save_jpg(out('decal_a.jpg'), img.to_srgb(A), 74, 2)
    k += img.save_jpg(out('decal_n.jpg'), np.repeat(np.clip(M, 0, 1)[..., None], 3, 2), 66, 2)
    fs.log('tile decal    %4d KB' % (k // 1024))


def _lace(H, W, cells, seed, thin=3.0):
    """Threads of white water that part and meet again: the crests of a noise drawn out by the fall. 0..1, runs on in both directions"""
    q = np.zeros((H, W), np.float32)
    for i, (cy, cx, k) in enumerate(cells):
        n = img.noise((H, W), (cy, cx), seed + 11 * i, 2) + 0.25 * img.noise((H, W), (cy * 3, cx), seed + 11 * i + 5, 1)
        q = np.maximum(q, k * np.clip(1 - thin * np.abs(n), 0, 1) ** 1.5 * (0.55 + 0.45 * img.smooth(-0.25, 0.25, img.noise((H, W), (cy + 1, max(2, cx // 2)), seed + 11 * i + 7, 1))))
    return q


def _slits(H, W, n, w, l, seed, edge=0.0):
    """Openings between the strands: long, pointed above and below; edge = share of them that lies near the sides"""
    r = np.random.default_rng(seed)
    y, x = (np.arange(H) + 0.5) / H, ((np.arange(W) + 0.5) / W)[None]
    q = np.zeros((H, W), np.float32)
    for i in range(n):
        c = r.uniform(0.04, 0.96) if r.random() > edge else abs(r.integers(0, 2) - r.uniform(0.02, 0.16))
        y0, L, ww = r.random(), l * r.uniform(0.6, 1.4), w * r.uniform(0.6, 1.5)
        t = ((y - y0) % 1.0) / min(L, 0.95)
        e = np.where(t < 1, np.sin(np.clip(t, 0, 1) * np.pi) ** 0.7, 0) * ww
        d = np.abs(x - c - 0.25 * w * np.sin((y * 2 + r.random()) * 2 * np.pi)[:, None])
        q = np.maximum(q, np.clip((e[:, None] - d) * W / 2.5 + 0.5, 0, 1) * (e[:, None] > 0.3 / W))
    return q


def _torn(v, wide):
    """A sheet of water ends in strands at both sides, not in a straight edge: the brightest strands of its own picture v reach out farthest."""
    n = v.shape[1]
    u = (np.arange(n) + 0.5) / n
    e = np.clip(np.minimum(u, 1 - u) / wide, 0, 1)[None]
    for k in range(5):
        v = (np.roll(v, 3 * 2 ** k, 0) + np.roll(v, -3 * 2 ** k, 0) + 2 * v) / 4      # long strands; the picture repeats downwards
    rank = np.stack([(v[:, max(0, i - n // 8):i + n // 8] < v[:, i:i + 1]).mean(1) for i in range(n)], 1)
    return np.clip((e * 1.25 - (1 - rank) * 0.95 - 0.03) / 0.10, 0, 1)


def fall():
    """Falling water, repeats downwards (2 m). Left quarter: a dense jet with torn edges; second quarter: loose strands with air between
    them (0.64 m wide); right half: a sheet of clear water laced with white and a few slits (1.28 m wide)"""
    H, W = 256, 128
    c = np.array([(0.055, 0.085, 0.088), (0.30, 0.365, 0.365), (0.98, 0.99, 0.98)], np.float32)
    x = np.abs((np.arange(W) + 0.5) / W * 2 - 1)[None]
    big = img.noise((H, W), (2, 8), 43, 3)
    st = 0.55 * img.noise((H, W), (2, 22), 54, 2) + 0.60 * img.noise((H, W), (3, 48), 65, 2) + 0.30 * img.noise((H, W), (12, 60), 87, 1)
    drops = img.noise((H, W), (40, 56), 98, 1)
    m0 = img.smooth(-0.10, 0.10, 0.80 - 1.30 * x ** 2.0 + 0.8 * st + 0.35 * big + 0.25 * drops * x)
    v = st + 0.35 * big + 0.30 * (0.5 - x)
    a0 = img.mix(img.mix(c[0][None, None], c[1][None, None], img.smooth(-0.45, 0.08, v)), c[2][None, None], img.smooth(0.02, 0.55, v + 0.18 * drops))

    def water(s):
        k = np.array([(0.030, 0.052, 0.060), (0.20, 0.265, 0.290), (0.95, 0.99, 1.0)], np.float32)
        return img.mix(img.mix(k[0][None, None], k[1][None, None], img.smooth(0.05, 0.52, s)), k[2][None, None], img.smooth(0.46, 0.98, s))
    # strands: what lies between the threads is air
    e = np.minimum((np.arange(W) + 0.5) / W, 1 - (np.arange(W) + 0.5) / W)[None]
    grain = img.noise((H, W), (5, 40), 7, 2)
    s = np.maximum(_lace(H, W, ((1, 5, 1.0), (1, 10, 0.95)), 70, 2.7), _lace(H, W, ((2, 17, 0.62),), 91, 2.4)) + 0.16 * grain
    m1 = img.smooth(0.40, 0.60, img.blur(s, 0.7) + 0.08 * img.noise((H, W), (7, 14), 9, 2)) * img.smooth(0.0, 0.06, e)
    a1 = water(np.clip(0.15 + 0.95 * s, 0, 1))
    # sheet
    W2 = 2 * W
    veil = img.smooth(-0.35, 0.65, img.noise((H, W2), (1, 11), 17, 3))
    grain = 0.6 * img.noise((H, W2), (2, 40), 23, 2) + 0.4 * img.noise((H, W2), (5, 84), 24, 1)
    s = np.maximum(_lace(H, W2, ((1, 9, 0.95), (1, 19, 0.90)), 40, 3.6), _lace(H, W2, ((2, 41, 0.75),), 62, 2.8)) * (0.62 + 0.50 * veil) + 0.19 * veil + 0.34 * grain
    s = np.clip(s, 0, 1)
    h = _slits(H, W2, 11, 0.014, 0.40, 9, 0.35)
    e = np.minimum((np.arange(W2) + 0.5) / W2, 1 - (np.arange(W2) + 0.5) / W2)[None]
    side = img.smooth(-0.012, 0.012, e - 0.030 - 0.026 * img.noise((H, W2), (5, 3), 27, 3))
    m2 = side * (1 - h)
    a2 = water(np.clip(s + 0.35 * img.blur(h, 2.0) * (1 - h), 0, 1))                                       # thick rims along the slits
    m2 = m2 * _torn(a2.mean(2), 0.24)
    A, M = np.concatenate([a0, a1, a2], 1), np.concatenate([m0, m1, m2], 1)
    k = img.save_jpg(out('fall_a.jpg'), img.to_srgb(A), 78, 2) + img.save_jpg(out('fall_n.jpg'), np.repeat(M[..., None], 3, 2), 72, 2)
    fs.log('tile fall     %4d KB' % (k // 1024))


SETS = dict(fall=fall, cliff=cliff, flag=flag, timber=timber, plaster=plaster, sand=sand, linen=linen, print=prints, dye=dye, craft=craft, brass=brass, plants=plants, decal=decals)
CELLS = [(c / 4, 1 - (r + 1) / 2, (c + 1) / 4, 1 - r / 2) for r in range(2) for c in range(4)]          # plants atlas


def ensure(force=()):
    """Make missing picture sets (all named in force again)"""
    for k, f in SETS.items():
        if k in force or 'all' in force or not os.path.exists(out(k + '_a.jpg')):
            f()


def sheet(path):
    """Contact sheet of all sets for checking"""
    T = []
    for k in SETS:
        for s in ('_a.jpg', '_n.jpg'):
            p = out(k + s)
            if os.path.exists(p):
                im = Image.open(p).convert('RGB')
                w, h = im.size
                q = 300 / max(w, h)
                c = Image.new('RGB', (304, 304))
                c.paste(im.resize((int(w * q), int(h * q)), Image.LANCZOS), (0, 0))
                T.append(c)
    c = 8
    S = Image.new('RGB', (c * 304, (len(T) + c - 1) // c * 304), (30, 30, 30))
    for i, t in enumerate(T):
        S.paste(t, (i % c * 304, i // c * 304))
    S.save(path, quality=88)
