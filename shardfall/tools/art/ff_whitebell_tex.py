"""Whitebell Pass: picture sheets. Tiles come from CC0 scans, ornaments are drawn here (all patterns are our own).

    lac   trim sheet, 2 m x 2 m, wood grain along u: worn vermilion lacquer in strips (see LAC)
    deco  picture sheet: banners, silk, screens, plaque, door, chest, rope, tassel, lantern skin, tile ends (see DECO)
    met   metal sheet: bell, gong, gilded plates, thunder band, medallions (see MET)
    slate ashlar rock snow roof bark   ordinary tiles
Every function returns nothing and writes <base>_a.jpg / <base>_n.jpg below mat.OUT; run() skips what already exists.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from ff import img, mat, ph

B = 'sub/court/'
GOLD = np.array([.60, .385, .13], np.float32)          # gold paint and leaf as a matte colour
OCHRE = np.array([.46, .29, .105], np.float32)         # ground under the lacquer
WOOD = np.array([.15, .092, .055], np.float32)
LACQ = np.array([.250, .0200, .0138], np.float32)

# strips of the lacquer sheet: name -> (first row, last row) of 1024; 512 texels = 1 m
LAC = {'field': (0, 410), 'beam': (410, 533), 'beamg': (533, 656), 'panel': (656, 830), 'skirt': (830, 932), 'dark': (932, 1024)}
# cells of the picture sheet: name -> (x0, y0, x1, y1) in texels of 1024
DECO = {'silk': (0, 0, 1024, 96), 'rope': (0, 96, 1024, 144), 'plum': (0, 144, 232, 720), 'flag': (232, 144, 392, 560), 'scrA': (392, 144, 812, 334), 'scrB': (392, 334, 812, 524),
        'plaque': (392, 524, 812, 666), 'door': (812, 144, 1024, 480), 'chest': (812, 480, 1024, 620), 'skin': (812, 620, 1024, 780), 'tassel': (232, 560, 312, 720),
        'end': (312, 560, 392, 640), 'drip': (312, 640, 392, 720), 'frieze': (0, 720, 812, 800), 'floor': (0, 800, 512, 1024), 'plaster': (512, 800, 1024, 1024), 'cord': (392, 666, 812, 720)}
MET = {'body': (0, 0, 1024, 470), 'nao': (0, 470, 1024, 610), 'lip': (0, 610, 1024, 730), 'gong': (0, 730, 294, 1024), 'plate': (294, 730, 1024, 826), 'lei': (294, 826, 1024, 890),
       'gold': (294, 890, 662, 1024), 'medal': (662, 890, 796, 1024), 'dark': (796, 890, 1024, 1024)}


def cell(sheet, name, inset=1.5, size=1024):
    """(u0, v0, u1, v1) of a sheet cell with v up"""
    c = sheet[name]
    if len(c) == 2:
        return (0.0, 1 - (c[1] - inset) / size, 1.0, 1 - (c[0] + inset) / size)
    return ((c[0] + inset) / size, 1 - (c[3] - inset) / size, (c[2] - inset) / size, 1 - (c[1] + inset) / size)


# ------------------------------------------------------------------ small tools

def nz(h, w, cy, cx, seed, oc=5):
    """noise crop: tiles along x when w is the full width"""
    n = img.noise((max(h, 8), w), (max(1, cy), max(1, cx)), seed, oc)
    return n[:h]


def draw(w, h, fn, ss=4):
    """fn(ImageDraw, scale) in texel units -> float mask (h, w)"""
    im = Image.new('L', (w * ss, h * ss), 0)
    fn(ImageDraw.Draw(im), ss)
    return np.asarray(im.resize((w, h), Image.BOX), np.float32) / 255


def line(d, pts, w, s, fill=255):
    p = [(x * s, y * s) for x, y in pts]
    d.line(p, fill=fill, width=max(1, int(round(w * s))), joint='curve')
    r = w * s / 2
    for x, y in (p[0], p[-1]):
        d.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def bez(p0, p1, p2, p3, n=24):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = (np.asarray(p, float) for p in (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def taper(d, pts, w0, w1, s, fill=255, mid=None):
    """stroke whose width runs w0 -> (mid) -> w1"""
    pts = np.asarray(pts, float)
    n = len(pts)
    t = np.linspace(0, 1, n)
    w = np.interp(t, [0, .45, 1], [w0, mid, w1]) if mid is not None else w0 + (w1 - w0) * t
    g = np.gradient(pts, axis=0)
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    q = np.stack([-g[:, 1], g[:, 0]], 1) * w[:, None] / 2
    poly = np.concatenate([pts + q, (pts - q)[::-1]]) * s
    d.polygon([tuple(p) for p in poly], fill=fill)
    for i, r in ((0, w0 / 2), (n - 1, w1 / 2)):
        x, y = pts[i] * s
        d.ellipse((x - r * s, y - r * s, x + r * s, y + r * s), fill=fill)


def dome(m, r):
    """soft raised relief from a mask: 0 at the edge, 1 inside"""
    from scipy.ndimage import distance_transform_edt
    return np.clip(distance_transform_edt(m > .5) / r, 0, 1) ** .6


def nrm(h, px_per_m):
    """height in metres -> normal, no wrapping in y"""
    dy, dx = np.gradient(h.astype(np.float32))
    n = np.stack([-dx * px_per_m, dy * px_per_m, np.ones_like(h)], -1)
    return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(np.float32)


def save(name, a, n, r, qa=80, qn=80, sn=None):
    """sn = smaller size of the normal/roughness picture"""
    os.makedirs(os.path.join(mat.OUT, B), exist_ok=True)
    p = os.path.join(mat.OUT, B + name)
    k = np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(r, 0, 1)], -1)
    if sn and sn != k.shape[0]:
        k = img.resize(k, sn)
    s1, s2 = img.save_jpg(p + '_a.jpg', img.to_srgb(a), qa, 2), img.save_jpg(p + '_n.jpg', k, qn, 0)
    print('[tex] %s %d + %d KB, mean %s rough %.2f' % (name, s1 // 1024, s2 // 1024, np.round(a.reshape(-1, 3).mean(0), 3), float(r.mean())), flush=True)


def tile(name, id, size, mean, sat=None, con=1.0, rk=1.0, rb=0.0, ao=.5, nk=1.0, qa=80, qn=78, fn=None, rot=0, sn=None):
    a, n, r, h = img.scan(ph.tex(id), size, ao=ao, rot=rot)
    a = img.recolor(a, mean, sat, con)
    n, r = img.scale_n(n, nk), np.clip(r * rk + rb, 0, 1)
    if fn:
        a, n, r = fn(a, n, r, h)
    save(name, np.clip(a, 0, 1), n, r, qa, qn, sn)


# ------------------------------------------------------------------ lacquer

def chips_scan(size=1024):
    """Real peeling paint: (score of bare wood 0..1, wood detail, normal) tiled 2 x 2 over the sheet"""
    t = ph.tex('wood_peeling_paint_weathered')
    a, n = img.load(t['diff'], size // 2), img.load(t['nor'], size // 2, color=False)[..., :3] * 2 - 1
    s = np.clip((a[..., 0] - a[..., 2] * 1.05) / np.maximum(img.lum(a), .02) * .55 + .1, 0, 1)
    d = img.lum(a) / img.lum(a).mean()
    return np.tile(s, (2, 2)), np.tile(d, (2, 2)), np.tile(n, (2, 2, 1))


def lacquer():
    S = 1024
    ppm = 512.0
    score, det, ns = chips_scan(S)
    score2 = np.roll(np.roll(score[:, ::-1], 300, 0), 137, 1)
    w = ph.tex('rough_wood')
    wa, wn, wr, wh = img.scan(w, 512, ao=.6, rot=1)                                     # grain along u
    wl = img.lum(wa) / img.lum(wa).mean()
    wl = np.tile(wl, (2, 2)); wn = np.tile(wn, (2, 2, 1))
    A, H, R, N = np.zeros((S, S, 3), np.float32), np.zeros((S, S), np.float32), np.zeros((S, S), np.float32), np.zeros((S, S, 3), np.float32)
    N[..., 2] = 1
    yy = np.arange(S)[:, None]
    lo = img.noise(S, (6, 3), 11, 4)
    mid = img.noise(S, (26, 9), 12, 4)
    streak = img.noise((S, S), (90, 4), 13, 4)
    fine = img.noise(S, (256, 64), 14, 2)

    def paint(y0, y1, chip_bias, edge=0.0, edge_w=9.0, gold=None, base=LACQ, seed=0, dull=0.0):
        """one strip: lacquer over ochre ground over wood. chip_bias higher = more damage; edge = extra wear at the strip borders; dull = weathered blind, no longer glossy"""
        s = np.s_[y0:y1]
        h = y1 - y0
        y = np.arange(h)[:, None] + .5
        de = np.minimum(y, h - y)                                                       # texels to the nearest border
        sc = np.roll(score, seed * 97, 1)[s] * .62 + np.roll(score2, seed * 61, 1)[s] * .38
        k = sc + lo[s] * .42 + mid[s] * .26 + chip_bias + edge * np.exp(-de / edge_w)
        chip = img.smooth(.80, .86, k)                                                   # paint gone, ochre visible
        bare = img.smooth(1.02, 1.16, k)                                                  # ochre gone too
        c = base * (1 + .36 * lo[s] + .26 * mid[s] + .16 * streak[s])[..., None]
        c = c * img.mix(1.0, np.clip(det[s], .5, 1.6), .16)[..., None]
        fade = img.smooth(.05, .55, lo[s] * .7 + streak[s] * .5)                         # sun-bleached, dusty areas
        c = img.mix(c, c * 1.12 + np.array([.028, .013, .010]), fade * .55)
        grime = img.smooth(-.1, -.6, mid[s] + lo[s] * .4)
        c = img.mix(c, c * np.array([.50, .62, .66]), grime * .7)
        old = img.smooth(.08, .50, np.roll(mid, 211, 1)[s] * .8 + np.roll(lo, 97, 1)[s] * .5)       # the lacquer has turned brown and blind in places
        c = img.mix(c, np.array([.088, .0125, .0095]) * (1 + .3 * streak[s])[..., None], old * .52)
        hair = img.smooth(.42, .62, fine[s] * .75 + streak[s] * .75) * img.smooth(-.2, .4, mid[s])     # rubbed scratches along the grain
        c = c + hair[..., None] * np.array([.050, .020, .013])
        hgt = np.zeros((h, S), np.float32)
        ro = .28 + dull + .12 * fade + .07 * mid[s] + .16 * grime + .14 * old + .06 * hair
        if gold is not None:                                                             # painted ornaments
            g = gold * np.clip(1.25 - img.smooth(.25, .62, sc * .7 + mid[s] * .55 + .12) * 1.25, 0, 1)
            c = img.mix(c, img.mix(GOLD * .50, GOLD * 1.04, img.smooth(-.45, .30, mid[s] + streak[s] * .5 + lo[s] * .4)) * (1 + .18 * fine[s])[..., None], g)
            ro = img.mix(ro, .34, g)
            hgt = hgt + g * .0009
        oc = img.mix(OCHRE * .42, GOLD * .92, img.smooth(-.32, .30, mid[s] * .8 + streak[s] * .45 + fine[s] * .5)) * np.clip(.55 + .45 * det[s], .4, 1.3)[..., None]
        wd = WOOD * np.clip(wl[s], .3, 2)[..., None]
        c = img.mix(c, img.mix(oc, wd, bare), chip)
        rim = np.clip(chip * (1 - chip) * 4, 0, 1)
        c = c * (1 - .45 * rim)[..., None]
        ro = img.mix(ro, .62 + .16 * bare, chip)
        hgt = hgt - chip * .0011 - bare * .0009
        n = nrm(hgt, ppm)
        n = img.add_n(n, ns[s], .22)
        # worn round edge
        if edge:
            e = np.clip(1 - de / 7.0, 0, 1) ** 1.5 * np.sign(h / 2 - y) * .75
            n = np.stack([n[..., 0], n[..., 1] + e, n[..., 2]], -1)
            n /= np.linalg.norm(n, axis=-1, keepdims=True)
        A[s], R[s], N[s] = np.clip(c, 0, 1), ro, n

    # plain field, plain beam
    paint(*LAC['field'], chip_bias=.10, seed=0, dull=.05)
    paint(*LAC['beam'], chip_bias=.06, edge=.62, seed=1, dull=.36)
    # beam with painted border and cloud scrolls
    y0, y1 = LAC['beamg']
    h = y1 - y0

    def orn(d, s):
        for y in (15, h - 15):
            d.line([(0, y * s), (S * s, y * s)], fill=255, width=int(2.4 * s))
        for y in (22, h - 22):
            d.line([(0, y * s), (S * s, y * s)], fill=150, width=int(1.2 * s))
        for k in range(4):
            x = 128 + k * 256
            cy = h / 2
            for sg in (-1, 1):                                                           # scroll pair
                for r, a0, a1 in ((21, 200, 520), (13, 180, 470), (6, 0, 360)):
                    cx = x + sg * 30
                    b = [cx - r, cy - r, cx + r, cy + r]
                    a = (a0, a1) if sg > 0 else (180 - a1, 180 - a0)
                    d.arc([v * s for v in b], a[0], a[1], fill=255, width=int(2.6 * s))
                line(d, bez((x + sg * 50, cy + 6), (x + sg * 66, cy + 20), (x + sg * 84, cy - 22), (x + sg * 108, cy)), 2.4, s)
                line(d, bez((x + sg * 52, cy - 8), (x + sg * 66, cy - 22), (x + sg * 76, cy + 14), (x + sg * 92, cy + 12)), 2.0, s)
            for a in range(5):                                                           # small plum blossom
                t = a * 2 * math.pi / 5 - math.pi / 2
                d.ellipse([(x + 6.5 * math.cos(t) - 5) * s, (cy + 6.5 * math.sin(t) - 5) * s, (x + 6.5 * math.cos(t) + 5) * s, (cy + 6.5 * math.sin(t) + 5) * s], fill=255)
            d.ellipse([(x - 2.5) * s, (cy - 2.5) * s, (x + 2.5) * s, (cy + 2.5) * s], fill=0)
    paint(y0, y1, chip_bias=.04, edge=.62, gold=draw(S, h, orn), seed=2, dull=.34)
    # railing panel: gold scallop waves in a frame, two panels per 2 m
    y0, y1 = LAC['panel']
    h = y1 - y0

    def waves(d, s):
        for k in range(2):
            x0 = k * 512
            by = h - 24
            for cx, r in ((x0 + 176, 82), (x0 + 336, 82), (x0 + 100, 100), (x0 + 256, 126), (x0 + 412, 100)):
                d.pieslice([(cx - r) * s, (by - r) * s, (cx + r) * s, (by + r) * s], 180, 360, fill=0)
                for q in (1.0, .83, .66, .49, .31):
                    rr = r * q
                    d.arc([(cx - rr) * s, (by - rr) * s, (cx + rr) * s, (by + rr) * s], 180, 360, fill=255, width=int(2.7 * s))
                for a in np.linspace(math.pi, 2 * math.pi, 13)[1:-1]:
                    d.line([((cx + math.cos(a) * r * .33) * s, (by + math.sin(a) * r * .33) * s), ((cx + math.cos(a) * r * .47) * s, (by + math.sin(a) * r * .47) * s)], fill=200, width=int(1.6 * s))
                    d.line([((cx + math.cos(a) * r * .68) * s, (by + math.sin(a) * r * .68) * s), ((cx + math.cos(a) * r * .81) * s, (by + math.sin(a) * r * .81) * s)], fill=170, width=int(1.4 * s))
            d.rectangle([(x0 + 2) * s, (by + 1) * s, (x0 + 510) * s, (h - 2) * s], fill=0)
            d.line([((x0 + 25) * s, by * s), ((x0 + 487) * s, by * s)], fill=220, width=int(2 * s))
            for a, b in ((x0 - 8, x0 + 24), (x0 + 488, x0 + 512)):
                d.rectangle([a * s, 0, b * s, h * s], fill=0)
            d.rectangle([(x0 + 14) * s, 13 * s, (x0 + 498) * s, (h - 13) * s], outline=255, width=int(2.6 * s))
            d.rectangle([(x0 + 21) * s, 20 * s, (x0 + 491) * s, (h - 20) * s], outline=150, width=int(1.2 * s))
    paint(y0, y1, chip_bias=.02, edge=.40, gold=draw(S, h, waves), seed=3, dull=.42)
    # column foot: remains of gold leaf climbing up from the lower border
    y0, y1 = LAC['skirt']
    h = y1 - y0
    yb = (np.arange(h)[:, None] + .5) / h                                                 # 0 top, 1 bottom
    g = img.smooth(.42, .60, yb * .95 + nz(h, S, 5, 40, 21, 4) * .85 + nz(h, S, 14, 120, 22, 3) * .30 + .02)
    g2 = img.smooth(.55, .63, nz(h, S, 9, 80, 23, 4) * .9 + yb * .55)
    paint(y0, y1, chip_bias=.12, gold=np.clip(np.maximum(g, g2 * .9), 0, 1), seed=4)
    # aged timber
    y0, y1 = LAC['dark']
    s = np.s_[y0:y1]
    c = np.array([.105, .066, .043]) * np.clip(wl[s] ** 1.1, .2, 2.4)[..., None] * (1 + .3 * lo[s] + .2 * streak[s])[..., None]
    h = y1 - y0
    y = np.arange(h)[:, None] + .5
    de = np.minimum(y, h - y)
    n = wn[s].copy()
    n[..., 1] += np.clip(1 - de / 6.0, 0, 1) ** 1.5 * np.sign(h / 2 - y) * .7
    A[s], R[s], N[s] = np.clip(c * (1 - .35 * np.exp(-de / 5))[..., None], 0, 1), .62 + .12 * mid[s], n / np.linalg.norm(n, axis=-1, keepdims=True)
    save('lac', A, N, R, 74, 80, 512)


# ------------------------------------------------------------------ ornament drawings (masks in texels)

def plum_flower(d, cx, cy, r, s, f=255, rot=0.0, hole=0):
    """five round petals with stamens"""
    for a in range(5):
        t = a * 2 * math.pi / 5 - math.pi / 2 + rot
        x, y, q = cx + r * .52 * math.cos(t), cy + r * .52 * math.sin(t), r * .46
        d.ellipse([(x - q) * s, (y - q) * s, (x + q) * s, (y + q) * s], fill=f)
    for a in range(5):
        t = a * 2 * math.pi / 5 - math.pi / 2 + rot + math.pi / 5
        d.line([(cx * s, cy * s), ((cx + r * .82 * math.cos(t)) * s, (cy + r * .82 * math.sin(t)) * s)], fill=hole, width=max(1, int(r * .045 * s)))
    for a in range(10):
        t = a * 2 * math.pi / 10 + rot
        x, y, q = cx + r * .36 * math.cos(t), cy + r * .36 * math.sin(t), r * .035
        d.line([(cx * s, cy * s), (x * s, y * s)], fill=hole, width=max(1, int(r * .025 * s)))
        d.ellipse([(x - q) * s, (y - q) * s, (x + q) * s, (y + q) * s], fill=hole)
    q = r * .11
    d.ellipse([(cx - q) * s, (cy - q) * s, (cx + q) * s, (cy + q) * s], fill=hole)


def plum_branch(d, x0, y0, x1, y1, s, seed, w=5.0, n=7, fr=11, f=255):
    """gnarled branch with blossoms and buds from one point to another"""
    rng = np.random.default_rng(seed)
    p = np.array([x0, y0], float)
    q = np.array([x1, y1], float)
    L = np.linalg.norm(q - p)
    pts = [p]
    for i in range(1, n + 1):
        pts.append(p + (q - p) * i / n + rng.normal(0, L * .035, 2))
    taper(d, np.array(pts), w, w * .35, s, f)
    for i in range(1, n + 1):
        a = math.atan2(*(q - p)[::-1]) + rng.choice((-1, 1)) * rng.uniform(.5, 1.1)
        l = L * rng.uniform(.10, .24) * (1.15 - i / n * .5)
        e = pts[i] + l * np.array([math.cos(a), math.sin(a)])
        m = (pts[i] + e) / 2 + rng.normal(0, l * .10, 2)
        taper(d, [pts[i], m, e], w * .5, w * .22, s, f)
        if rng.random() < .8:
            plum_flower(d, *e, fr * rng.uniform(.75, 1.1), s, f, rng.uniform(0, 6))
        if rng.random() < .6:
            plum_flower(d, *(m + rng.normal(0, 3, 2)), fr * rng.uniform(.55, .8), s, f, rng.uniform(0, 6))
        for _ in range(2):
            b = e + rng.normal(0, fr * 1.1, 2)
            r = fr * .2
            d.ellipse([(b[0] - r) * s, (b[1] - r) * s, (b[0] + r) * s, (b[1] + r) * s], fill=f)


def cloud_scroll(d, x, y, k, s, w=2.6, f=255, flip=1):
    """ruyi cloud with a trailing tail"""
    for cx, r, a0, a1 in ((0, 11, 150, 480), (17, 14, 170, 500), (36, 10, 190, 520)):
        for q in (1, .55):
            rr = r * k * q
            X = x + flip * cx * k
            b = (a0, a1) if flip > 0 else (180 - a1, 180 - a0)
            d.arc([(X - rr) * s, (y - rr) * s, (X + rr) * s, (y + rr) * s], b[0], b[1], fill=f, width=max(1, int(w * s)))
    line(d, bez((x + flip * 44 * k, y + 5 * k), (x + flip * 66 * k, y + 16 * k), (x + flip * 84 * k, y - 10 * k), (x + flip * 112 * k, y + 3 * k)), w, s, f)
    line(d, bez((x - flip * 9 * k, y + 8 * k), (x + flip * 20 * k, y + 24 * k), (x + flip * 60 * k, y + 14 * k), (x + flip * 92 * k, y + 14 * k)), w * .8, s, f)


def feather(d, p0, p1, w, bend, s, f=255, rib=0):
    """one plume from p0 to p1: a leaf shape with a middle rib"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    v = p1 - p0
    q = np.array([-v[1], v[0]]) * bend
    pts = bez(p0, p0 + v * .33 + q, p0 + v * .66 + q, p1, 16)
    taper(d, pts, w * .35, w * .12, s, f, mid=w)
    d.line([(x * s, y * s) for x, y in pts[1:-1]], fill=rib, width=max(1, int(w * .14 * s)))


def phoenix(d, ox, oy, k, s, flip=1, f=255):
    """Flying phoenix, about 330 x 230 units at k = 1, facing right (flip = -1: left)"""
    P = lambda x, y: (ox + flip * x * k, oy + y * k)
    # tail plumes
    for i, (ex, ey, b) in enumerate(((-168, 62, .16), (-186, 22, .10), (-172, -22, -.06), (-128, 92, .20))):
        e = P(ex, ey)
        feather(d, P(-18, 12), e, 15 * k, b * flip, s, f)
        for r, c in ((9, f), (5.5, 0), (2.6, f)):
            d.ellipse([(e[0] - r * k) * s, (e[1] - r * k) * s, (e[0] + r * k) * s, (e[1] + r * k) * s], fill=c)
    # far wing, near wing: three layers of feathers
    for (bx, by), a0, a1, L, n, w in (((22, -8), -150, -82, 96, 9, 13), ((6, 0), -196, -96, 128, 12, 16)):
        for lay, q in ((0, 1.0), (1, .68), (2, .42)):
            for j in range(n):
                a = math.radians(a0 + (a1 - a0) * j / (n - 1))
                l = L * q * (.72 + .28 * math.sin(math.pi * (j + .8) / (n + .6)))
                sx, sy = bx + 26 * (1 - j / (n - 1)) * .9 - 8, by - 6 + 5 * j / (n - 1)
                feather(d, P(sx, sy), P(sx + math.cos(a) * l, sy + math.sin(a) * l), w * (1 if lay == 0 else .82), .10 * flip, s, f)
    # body, neck, head
    body = [P(x, y) for x, y in ((-34, 12), (-12, 16), (14, 12), (36, 0), (52, -20), (60, -42), (66, -58))]
    taper(d, bez(body[0], body[2], body[3], body[6], 24), 10 * k, 9 * k, s, f, mid=34 * k)
    for i in range(9):                                                                     # scales
        t = i / 8
        c = bez(body[0], body[2], body[3], body[6], 9)[i]
        r = 7.5 * k * (1 - abs(t - .4))
        d.arc([(c[0] - r) * s, (c[1] - r) * s, (c[0] + r) * s, (c[1] + r) * s], 20, 160, fill=0, width=max(1, int(1.3 * k * s)))
    hd = P(70, -64)
    r = 9.5 * k
    d.ellipse([(hd[0] - r) * s, (hd[1] - r) * s, (hd[0] + r) * s, (hd[1] + r) * s], fill=f)
    d.polygon([(x * s, y * s) for x, y in (P(76, -70), P(99, -60), P(77, -56))], fill=f)    # beak
    r = 2.2 * k
    e = P(72, -66)
    d.ellipse([(e[0] - r) * s, (e[1] - r) * s, (e[0] + r) * s, (e[1] + r) * s], fill=0)
    for i, (ex, ey) in enumerate(((46, -104), (60, -110), (74, -106))):                    # crest
        taper(d, bez(P(66, -72), P(60 + i * 3, -84), P(ex + 4, ey + 10), P(ex, ey), 12), 2.4 * k, 6 * k, s, f)
    for i, (ex, ey) in enumerate(((10, 62), (26, 58))):                                    # legs
        taper(d, bez(P(4 + i * 8, 20), P(6 + i * 8, 34), P(ex - 6, ey - 12), P(ex, ey), 10), 6 * k, 2.6 * k, s, f)
        for q in (-9, 0, 9):
            line(d, [P(ex, ey), P(ex + q, ey + 10)], 2.2 * k, s, f)


class Relief:
    """height picture built from layers: every new part lies on top of the older ones, with its own rounded profile"""

    def __init__(s, w, h, k=2):
        s.k, s.H = k, np.zeros((h * k, w * k), np.float32)

    def _box(s, lo, hi):
        a, b = np.maximum(np.floor(lo).astype(int), 0), np.minimum(np.ceil(hi).astype(int) + 1, s.H.shape[::-1])
        if (b <= a).any():
            return None
        y, x = np.mgrid[a[1]:b[1], a[0]:b[0]]
        return np.s_[a[1]:b[1], a[0]:b[0]], np.stack([x + .5, y + .5], -1)

    def stroke(s, pts, w, base=.0, top=1.0, rim=.35, rib=0.0, barb=0.0, step=7.0, tilt=0.0):
        """ridge along a curve. w = half widths along it (one value or a list), rib = groove in the middle, barb = fine lines like those of a feather,
        tilt = one side lies higher than the other"""
        from scipy.spatial import cKDTree
        p = np.asarray(pts, float) * s.k
        c = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        t = np.linspace(0, c[-1], max(4, int(c[-1] / 1.5)))
        q = np.stack([np.interp(t, c, p[:, i]) for i in (0, 1)], 1)
        w = np.interp(t / c[-1], np.linspace(0, 1, np.size(w)), np.atleast_1d(w)) * s.k
        g = np.gradient(q, axis=0)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        b = s._box(q.min(0) - w.max() - 1, q.max(0) + w.max() + 1)
        if b is None:
            return
        sl, P = b
        d, i = cKDTree(q).query(P.reshape(-1, 2), distance_upper_bound=w.max() + 2)
        ok = np.isfinite(d)
        ix = i[ok]
        v = P.reshape(-1, 2)[ok] - q[ix]
        side = v[:, 0] * -g[ix, 1] + v[:, 1] * g[ix, 0]
        u = np.where((ix == 0) | (ix == len(q) - 1), d[ok], np.abs(side)) / np.maximum(w[ix], .3)
        z = rim + (top - rim) * np.sqrt(np.clip(1 - u ** 2, 0, 1)) + tilt * np.clip(side / np.maximum(w[ix], .3), -1, 1)
        if rib:
            z = z - rib * np.exp(-(side / np.maximum(w[ix] * .16, .8)) ** 2)
        if barb:
            z = z - barb * (.5 + .5 * np.sin((t[ix] - np.abs(side) * 1.1) / s.k * 2 * np.pi / step)) * np.clip(u * 3 - .3, 0, 1)
        h = s.H[sl].reshape(-1)
        m = np.zeros(len(h), bool)
        m[np.flatnonzero(ok)[u < 1]] = True
        zz = np.zeros(len(h), np.float32)
        zz[ok] = base + z
        h[m] = zz[m]
        s.H[sl] = h.reshape(s.H[sl].shape)

    def disc(s, x, y, r, base=.0, top=1.0, rim=.3, hole=0.0):
        """round boss; hole = share of the radius that is sunk again"""
        b = s._box(np.array([x - r, y - r]) * s.k - 1, np.array([x + r, y + r]) * s.k + 1)
        if b is None:
            return
        sl, P = b
        u = np.hypot(P[..., 0] - x * s.k, P[..., 1] - y * s.k) / (r * s.k)
        z = rim + (top - rim) * (np.sqrt(np.clip(1 - u ** 2, 0, 1)) if not hole else np.clip(np.sin(np.pi * np.clip((u - hole) / (1 - hole), 0, 1)), 0, 1) ** .6)
        z = np.where(u < hole, rim * .4, z)
        s.H[sl] = np.where(u < 1, base + z, s.H[sl])

    def flower(s, x, y, r, base=.0, rot=0.0, top=.9):
        """plum blossom: five petals, stamens, eye"""
        for a in range(5):
            t = a * 2 * math.pi / 5 - math.pi / 2 + rot
            s.disc(x + r * .54 * math.cos(t), y + r * .54 * math.sin(t), r * .45, base, top, .35)
        for a in range(10):
            t = a * math.pi / 5 + rot
            e = (x + r * .42 * math.cos(t), y + r * .42 * math.sin(t))
            s.stroke([(x, y), e], r * .030, base, top * 1.1, top * .9)
            s.disc(*e, r * .06, base, top * 1.25, top)
        s.disc(x, y, r * .15, base, top * 1.3, top * .8)

    def cloud(s, x, y, k, flip=1, w=3.2, base=0.0, top=.8):
        """scroll cloud with a tail"""
        for cx, r, a0, a1 in ((0, 13, 140, 500), (20, 17, 165, 520), (43, 12, 185, 540)):
            a = np.radians(np.linspace(a0, a1 + 160, 40))
            q = np.linspace(1, .18, 40) * r * k
            s.stroke(np.stack([x + flip * (cx * k + q * np.cos(a)), y + q * np.sin(a)], 1), [w, w, w * .8], base, top, .3)
        P = lambda a, b: (x + flip * a * k, y + b * k)
        s.stroke(bez(P(50, 8), P(76, 20), P(96, -13), P(132, 4), 30), [w, w * 1.1, w * .3], base, top, .3)
        s.stroke(bez(P(-9, 12), P(24, 28), P(70, 18), P(108, 18), 30), [w * .8, w, w * .3], base, top, .3)

    def get(s):
        h, w = s.H.shape
        return img.resize(s.H, (h // s.k, w // s.k))


def firebird(r, ox, oy, k, flip=1):
    """phoenix in full flight on a Relief, about 600 x 400 units, breast at (0, 0), facing right (flip = -1: left)"""
    P = lambda x, y: (ox + flip * x * k, oy + y * k)

    def plume(a, b, c, d, w, base, barb=.22, n=40, eye=0, tip=.12, tilt=.10):
        q = bez(P(*a), P(*b), P(*c), P(*d), n)
        r.stroke(q, np.array(w) * k, base, 1.0, .42, .40, barb, 6.5 * k, tilt * flip)
        if eye:
            e = q[-1]
            g = q[-1] - q[-4]
            a0 = math.atan2(g[1], g[0])
            for o in (-2.0, 2.0, -1.45, 1.45, -.9, .9, -.42, .42, 0):                      # drop-shaped end: a fan of small feathers
                t, l = a0 + o, eye * (2.5 - .52 * abs(o)) * k
                r.stroke([e, (e[0] + l * .55 * math.cos(t + .12 * o), e[1] + l * .55 * math.sin(t + .12 * o)), (e[0] + l * math.cos(t), e[1] + l * math.sin(t))], [eye * .34 * k, eye * .42 * k, 0], base + .02 + .04 * (2 - abs(o)), .8, .35, .3, .12, 3.4 * k)
            r.disc(*e, eye * .80 * k, base + .25, 1.0, .45)
            r.disc(*e, eye * .56 * k, base + .25, .9, .3, .45)
            r.disc(*e, eye * .22 * k, base + .35, 1.1, .7)
    # long tail, five plumes in waves
    for b, c, d, w, e in (((-150, -20), (-190, -150), (-330, -96), 11, 15), ((-170, 80), (-250, 20), (-318, 128), 11, 14), ((-140, 10), (-240, -80), (-372, 12), 13, 18), ((-130, 96), (-170, 176), (-256, 160), 10, 12)):
        plume((-66, 26), b, c, d, [7, w, w * 1.05, w * .8, 5], .0, .24, 60, e)
    for b, c, d, w in (((-120, 60), (-150, 110), (-226, 78), 8), ((-120, 0), (-150, -60), (-212, -34), 8), ((-90, 70), (-96, 128), (-158, 146), 7)):
        plume((-58, 26), b, c, d, [5, w, w, 0], .12, .22)
    # far wing, then the near one: long feathers, two rows of coverts, scales on the shoulder
    for (bx, by), a0, a1, L, n, w, up in (((22, -26), -108, -22, 196, 10, 13.5, .0), ((-10, -22), -186, -84, 232, 12, 15.5, .25)):
        for lay, (q, m, ww) in enumerate(((1.0, n, 1.0), (.60, n - 1, .92), (.36, n - 2, .80))):
            for j in range(m):
                f = j / (m - 1)
                a = math.radians(a0 + (a1 - a0) * f)
                l = L * q * (.64 + .36 * math.sin(math.pi * (.16 + .74 * (f if by < -24 else 1 - f))))
                sx, sy = bx + (f - .5) * 40, by + abs(f - .5) * 16
                dx, dy = math.cos(a), math.sin(a)
                bend = .16 * l * (1 if a0 < -150 else -1)
                e = (sx + dx * l - dy * bend * .6, sy + dy * l + dx * bend * .6)
                plume((sx, sy), (sx + dx * l * .35 + dy * bend, sy + dy * l * .35 - dx * bend), (sx + dx * l * .7 + dy * bend, sy + dy * l * .7 - dx * bend), e,
                      np.array([.35, .9, 1.0, .85, .15]) * w * ww, up + .14 * lay, .20 if lay < 2 else .1, 30)
        for i in range(5):
            for j in range(3):
                x, y = bx - 22 + i * 11 + (j % 2) * 5, by - 8 + j * 9
                r.disc(*P(x, y), 8.5 * k, up + .42, .95, .4)
    # body and neck: overlapping scales on a rounded trunk
    B_ = bez((-84, 32), (-20, 60), (52, 26), (86, -18), 40)
    N_ = bez((80, -10), (112, -58), (62, -92), (112, -134), 40)
    r.stroke([P(*q) for q in B_], np.array([5, 22, 31, 33, 26, 18]) * k, .45, 1.0, .3)
    r.stroke([P(*q) for q in N_], np.array([20, 15, 12, 10.5, 9.5]) * k, .50, 1.0, .3)
    for C, wd, m, sc in ((B_, [5, 21, 30, 32, 25, 17], 15, 8.0), (N_, [18, 14, 11, 9.5, 8.5], 14, 6.0)):
        for i in range(m):
            t = i / (m - 1)
            p = np.array([np.interp(t, np.linspace(0, 1, 40), C[:, j]) for j in (0, 1)])
            g = np.array([np.interp(min(t + .03, 1), np.linspace(0, 1, 40), C[:, j]) - np.interp(max(t - .03, 0), np.linspace(0, 1, 40), C[:, j]) for j in (0, 1)])
            g /= np.linalg.norm(g)
            w = np.interp(t, np.linspace(0, 1, len(wd)), wd)
            c = max(1, int(w * 1.7 / (sc * 1.35)))
            for j in range(c):
                o = ((j + .5) / c - .5) * 1.75 * w + (sc * .6 if i % 2 and c > 2 else 0)
                if abs(o) < w * .92:
                    h = math.sqrt(1 - (o / w) ** 2 * .9)
                    r.disc(*P(p[0] - g[1] * o, p[1] + g[0] * o), sc * k, .30 + .48 * h, .78, .36)
    # head: beak, eye, crest, wattle
    for b, c, d, w in (((96, -160), (52, -150), (26, -176), 5.0), ((102, -168), (62, -178), (36, -214), 5.5), ((110, -170), (84, -200), (72, -236), 5.0)):
        plume((110, -138), b, c, d, [2.2, w, w * 1.1, .8], .45, .15, 24)
    r.stroke([P(*q) for q in bez((107, -124), (100, -108), (111, -100), (101, -88), 14)], np.array([2.2, 3.6, 0]) * k, .5, .9, .4)
    r.stroke([P(*q) for q in bez((122, -140), (133, -143), (142, -137), (146, -128), 14)], np.array([5.6, 4.0, .6]) * k, .60, 1.0, .4)
    r.stroke([P(*q) for q in ((122, -133), (131, -131), (138, -127))], np.array([3.6, 2.6, .5]) * k, .52, .9, .4)
    r.stroke([P(*q) for q in ((103, -134), (113, -138), (123, -137))], np.array([9, 10.5, 7]) * k, .62, 1.0, .3)
    r.disc(*P(115, -140), 3.8 * k, .95, .9, .3, .5)
    r.disc(*P(115, -140), 1.7 * k, 1.1, .9, .5)


def crane(d, ox, oy, k, s, f=255, flip=1):
    """crane in flight"""
    P = lambda x, y: (ox + flip * x * k, oy + y * k)
    taper(d, bez(P(-26, 6), P(-8, 12), P(10, 6), P(24, -2), 14), 4 * k, 6 * k, s, f, mid=17 * k)
    taper(d, bez(P(20, 0), P(36, -6), P(42, -14), P(60, -12), 14), 6 * k, 3 * k, s, f)
    line(d, [P(60, -12), P(78, -7)], 2.0 * k, s, f)
    for y in (4, 9):
        line(d, bez(P(-24, y), P(-38, y + 3), P(-50, y + 6), P(-68, y + 4)), 1.8 * k, s, f)
    for a0, a1, L, n in ((-152, -98, 62, 8), (-128, -62, 54, 7)):
        for j in range(n):
            a = math.radians(a0 + (a1 - a0) * j / (n - 1))
            l = L * (.7 + .3 * math.sin(math.pi * (j + .6) / n))
            feather(d, P(-10 + 3 * j, 0), P(-10 + 3 * j + math.cos(a) * l, math.sin(a) * l), 9 * k, .08 * flip, s, f)


# ------------------------------------------------------------------ picture sheet

SERIF = os.environ.get('FF_SERIF', os.path.join(os.path.dirname(ph.CACHE), 'ui', 'ttf', 'noto-serif-sc-chinese-simplified-900-normal.ttf'))      # Noto Serif SC 900 (SIL OFL 1.1)


def text_mask(txt, w, h):
    """carved characters, written right to left"""
    n, k = len(txt), 4
    im = Image.new('L', (w * k, h * k), 0)
    d = ImageDraw.Draw(im)
    fs = int(min(h * .98, w / n * .98) * k)
    f = ImageFont.truetype(SERIF, fs)
    for i, c in enumerate(txt[::-1]):
        b = d.textbbox((0, 0), c, font=f)
        d.text(((i + .5) * w * k / n - (b[0] + b[2]) / 2, h * k / 2 - (b[1] + b[3]) / 2), c, font=f, fill=255)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(fs * .007)), np.float32) / 255
    j = img.resize(img.noise(256, 24, 5, 3), a.shape) * .16                              # the chisel does not follow the brush exactly
    return img.resize(img.smooth(.52, .84, a + j), (h, w))                               # a little leaner than the type, so that the narrow gaps stay open


def deco():
    S = 1024
    A, R, H = np.full((S, S, 3), .1, np.float32), np.full((S, S), .6, np.float32), np.zeros((S, S), np.float32)
    score, det, ns = chips_scan(S)
    w = img.scan(ph.tex('rough_wood'), 512, ao=.6)
    wl = img.lum(w[0]) / img.lum(w[0]).mean()
    wl = np.tile(wl, (2, 2))                                                             # grain up the sheet
    n1, n2, n3 = img.noise(S, 5, 41, 5), img.noise(S, 22, 42, 4), img.noise(S, 200, 43, 2)
    weave = np.sin(np.arange(S)[:, None] * math.pi / 1.5) * .5 + np.sin(np.arange(S)[None, :] * math.pi / 1.5) * .5

    def put(name, c, r, h=0.0):
        x0, y0, x1, y1 = DECO[name]
        A[y0:y1, x0:x1], R[y0:y1, x0:x1], H[y0:y1, x0:x1] = np.clip(c, 0, 1), r, h

    def box(name):
        x0, y0, x1, y1 = DECO[name]
        return x1 - x0, y1 - y0, np.s_[y0:y1, x0:x1]

    def cloth(s, base, fold=.10):
        c = np.asarray(base, np.float32) * (1 + fold * n1[s] + .10 * n2[s] + .05 * n3[s] + .035 * weave[s])[..., None]
        return c

    def wear(s, a=.5):
        return np.clip(1.15 - a * img.smooth(.1, .5, n2[s] * .8 + n3[s] * .35 + .12), 0, 1)
    RED, CREAM = np.array([.33, .020, .016]), np.array([.62, .50, .345])
    # long silk ribbon: gold branches at intervals and a woven border
    W, h, s = box('silk')

    def silk(d, k):
        for y in (6, h - 6):
            d.line([(0, y * k), (W * k, y * k)], fill=235, width=int(2.6 * k))
        for i, sd in enumerate((5, 9)):
            plum_branch(d, 60 + i * 512, h * .72, 330 + i * 512, h * .30, k, sd, 5, 6, 11)
            cloud_scroll(d, 390 + i * 512, h * .5, .75, k, 2.4)
    g = draw(W, h, silk) * wear(s, .55)
    c = cloth(s, np.array([.315, .0195, .0155]), .20)
    put('silk', img.mix(c, GOLD * .95, g), .52 - .16 * g, g * .0006)
    # braided rope: three strands
    W, h, s = box('rope')
    x, y = np.meshgrid(np.arange(W), (np.arange(h) + .5) / h * 2 - 1)
    z = np.zeros((h, W), np.float32)
    for k in range(3):
        ph_ = x / 1024 * 2 * math.pi * 12 + k * 2 * math.pi / 3
        cy, dep = .52 * np.sin(ph_), .55 + .45 * np.cos(ph_)
        q = np.clip(1 - ((y - cy) / .50) ** 2, 0, 1) ** .5
        z = np.maximum(z, np.where(q > 0, q * .6 + dep * .5, 0))
    fib = np.sin(x * .9 + y * 16) * .5 + .5
    c = np.array([.56, .375, .135]) * (.30 + .75 * np.clip(z, 0, 1.1))[..., None] * (.82 + .25 * fib)[..., None] * (1 + .25 * n2[s])[..., None]
    put('rope', c, .58, z * .010)
    # plum-and-cream banner
    W, h, s = box('plum')

    def pl(d, k):
        """stencilled plum blossom: five separate round petals (a notch at the tip would make it a cherry), stamens, a short stem with two leaves"""
        cx, cy, R_ = W / 2, h * .37, W * .335
        for a in range(5):
            t = a * 2 * math.pi / 5 - math.pi / 2
            e, q = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)])
            o = np.array([cx, cy])
            f = lambda r, w: o + e * R_ * r + q * R_ * w
            side = [bez(f(.24, sg * .02), f(.42, sg * .16), f(.50, sg * .50), f(.80, sg * .40), 14) for sg in (1, -1)]
            top = [bez(f(.80, sg * .40), f(.97, sg * .34), f(1.05, sg * .18), f(1.05, 0), 10) for sg in (1, -1)]
            poly = np.concatenate([side[0], top[0], top[1][::-1], side[1][::-1]])
            d.polygon([tuple(p * k) for p in poly], fill=255)
            for dt, r in ((-.20, .50), (0, .62), (.20, .50)):                              # stamens left open in the petal
                p = o + R_ * r * np.array([math.cos(t + dt), math.sin(t + dt)])
                d.line([tuple((o + (p - o) * .34) * k), tuple(p * k)], fill=0, width=int(1.7 * k))
                d.ellipse([(p[0] - 3) * k, (p[1] - 3) * k, (p[0] + 3) * k, (p[1] + 3) * k], fill=0)
        d.ellipse([(cx - 7) * k, (cy - 7) * k, (cx + 7) * k, (cy + 7) * k], fill=255)
        y0 = cy + R_ * .93
        taper(d, bez((cx, y0), (cx - 3, y0 + 18), (cx + 7, y0 + 32), (cx - 1, y0 + 56)), 5, 2, k)
        feather(d, (cx + 1, y0 + 22), (cx + 27, y0 + 8), 10, .2, k)
        feather(d, (cx + 2, y0 + 36), (cx - 22, y0 + 26), 9, -.2, k)
    x_ = (np.arange(W)[None, :] + .5) / W
    y_ = (np.arange(h)[:, None] + .5) / h
    old = np.clip(1.12 - .75 * img.smooth(.05, .5, n2[s] * .8 + n3[s] * .45 + n1[s] * .5 + .02), .12, 1)
    g = draw(W, h, pl) * old

    def brd(d, k):
        d.rectangle([0, 0, W * k, h * k], fill=255)
        d.rectangle([25 * k, 22 * k, (W - 25) * k, (h - 34) * k], fill=0)
    b = draw(W, h, brd)

    def brg(d, k):
        d.rectangle([28 * k, 25 * k, (W - 28) * k, (h - 37) * k], outline=255, width=int(2 * k))
        d.rectangle([5 * k, 5 * k, (W - 5) * k, (h - 7) * k], outline=255, width=int(2 * k))
    bg = draw(W, h, brg) * wear(s, .7)
    yy = np.linspace(0, 1, h)[:, None]
    c = cloth(s, CREAM)
    run = nz(h, S, 3, 90, 87, 4)[:, :W]                                                    # rain has carried dirt down the cloth
    stain = img.smooth(.10, .75, n1[s] * .8 + y_ * .62 - .22)
    c = img.mix(c, c * np.array([.66, .52, .38]), stain * .75)
    c = img.mix(c, c * np.array([.58, .50, .44]), img.smooth(.10, .55, run - .2 * (1 - y_)) * .45)
    c = img.mix(c, np.array([.235, .036, .028]) * (1 + .35 * n2[s] + .15 * n3[s])[..., None], g * .94)
    c = img.mix(c, cloth(s, np.array([.235, .022, .017]), .3) * (1 - .3 * stain)[..., None], b)
    c = img.mix(c, GOLD * .75, bg * .8)
    c = c * (1 - .20 * img.smooth(.02, .0, np.minimum(np.minimum(x_, 1 - x_), np.minimum(y_, 1 - y_))))[..., None]
    put('plum', c, .78, (g + bg) * .0005 + n3[s] * .0002)
    # red banner with gold emblem
    W, h, s = box('flag')

    def fl(d, k):
        d.rectangle([7 * k, 7 * k, (W - 7) * k, (h - 9) * k], outline=255, width=int(2.4 * k))
        d.rectangle([13 * k, 13 * k, (W - 13) * k, (h - 15) * k], outline=170, width=int(1.2 * k))
        plum_flower(d, W / 2, h * .34, 36, k)
        for i, sg in enumerate((1, -1)):
            feather(d, (W / 2, h * .34 + 40), (W / 2 + sg * 44, h * .34 + 58), 14, .2 * sg, k)
            cloud_scroll(d, W / 2 - sg * 32, h * (.62 + .10 * i), .62, k, 2.3, 255, sg)
        for i in range(5):
            x = 24 + i * 28
            d.pieslice([(x - 16) * k, (h - 44) * k, (x + 16) * k, (h - 12) * k], 180, 360, outline=200, width=int(1.8 * k))
    g = draw(W, h, fl) * wear(s, .6)
    y_ = (np.arange(h)[:, None] + .5) / h
    c = cloth(s, np.array([.265, .021, .016]), .28)
    c = img.mix(c, np.array([.30, .060, .042]) * (1 + .2 * n2[s])[..., None], img.smooth(.0, .6, n1[s] * .9 + .25 - y_ * .5) * .55)
    c = img.mix(c, c * np.array([.50, .45, .42]), img.smooth(.1, .7, y_ * .8 - .25 + n1[s] * .5) * .55)
    put('flag', img.mix(c, GOLD * .85, g * .92), .66 - .2 * g, g * .0005)
    # screens: raised gold lacquer on black-red ground

    def framed(name, fn, ground, seed):
        W, h, s = box(name)

        def fr(d, k):
            d.rectangle([5 * k, 5 * k, (W - 5) * k, (h - 5) * k], outline=255, width=int(3 * k))
            d.rectangle([12 * k, 12 * k, (W - 12) * k, (h - 12) * k], outline=180, width=int(1.3 * k))
            for x, y, a in ((12, 12, 0), (W - 12, 12, 90), (W - 12, h - 12, 180), (12, h - 12, 270)):
                d.pieslice([(x - 17) * k, (y - 17) * k, (x + 17) * k, (y + 17) * k], a, a + 90, outline=235, width=int(2.4 * k))
            fn(d, k, W, h)
        g0 = draw(W, h, fr)
        g = g0 * wear(s, .45)
        sc = np.roll(score, seed * 131, 0)[s] + n1[s] * .4 + n2[s] * .25
        chip = img.smooth(.86, .92, sc + .02)
        c = np.asarray(ground) * (1 + .25 * n1[s] + .15 * n2[s])[..., None]
        c = img.mix(c, GOLD * (1 + .2 * n2[s])[..., None], g)
        c = img.mix(c, OCHRE * .8 * (1 + .3 * n2[s])[..., None], chip)
        z = dome(g0, 2.5) * (g0 > .4) * .0016 - chip * .0010
        put(name, c, img.mix(.26 + .1 * np.clip(n1[s] + .4, 0, 1), .36, g) + chip * .3, z)
    framed('scrA', lambda d, k, W, h: (plum_branch(d, 26, h - 30, W - 60, 40, k, 21, 9, 8, 17), plum_branch(d, 150, h - 70, W - 40, h - 44, k, 33, 5, 6, 13),
                                       cloud_scroll(d, W - 150, 44, .8, k, 2.4, 200, -1)), (.040, .011, .010), 1)
    framed('scrB', lambda d, k, W, h: (crane(d, 120, 78, 1.0, k), crane(d, 292, 118, .82, k, 255, -1), cloud_scroll(d, 40, h - 40, .95, k, 2.6), cloud_scroll(d, W - 44, 40, .9, k, 2.6, 255, -1),
                                       cloud_scroll(d, W - 60, h - 38, .8, k, 2.6, 255, -1)), (.036, .010, .010), 2)
    # plaque over the gate
    W, h, s = box('plaque')
    m = np.zeros((h, W), np.float32)
    m[24:h - 24, 34:W - 34] = text_mask('白钟隘', W - 68, h - 48)

    def pq(d, k):
        d.rectangle([4 * k, 4 * k, (W - 4) * k, (h - 4) * k], outline=255, width=int(8 * k))
        d.rectangle([18 * k, 18 * k, (W - 18) * k, (h - 18) * k], outline=170, width=int(1.6 * k))
    f = draw(W, h, pq)
    g = np.maximum(m, f) * wear(s, .30)
    c = img.mix(np.array([.020, .017, .019]) * (1 + .4 * n1[s] + .2 * n2[s])[..., None], GOLD * 1.05 * (1 + .15 * n2[s])[..., None], g)
    put('plaque', c, img.mix(.34, .32, g), m * .004 + f * .003)
    # gate door: planks, studs, ring plate
    W, h, s = box('door')

    def dr(d, k):
        for j in range(7):
            for i in range(5):
                x, y, r = 22 + i * 42, 28 + j * 46, 8.5
                if 2 < j < 5 and i == 4:
                    continue
                d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)
    g = draw(W, h, dr)

    def rg(d, k):
        x, y = W - 22, 190
        d.ellipse([(x - 19) * k, (y - 19) * k, (x + 19) * k, (y + 19) * k], fill=255)
        d.ellipse([(x - 12) * k, (y - 2) * k, (x + 12) * k, (y + 26) * k], outline=0, width=int(3 * k))
    g2 = draw(W, h, rg)
    xx = np.arange(W)[None, :]
    seam = np.exp(-(((xx + 21) % 42 - 21) / 1.3) ** 2)
    sc = np.roll(score.T, 77, 0)[s] + n1[s] * .4 + n2[s] * .25
    chip = img.smooth(.80, .88, sc)
    c = LACQ * .92 * (1 + .3 * n1[s] + .2 * n2[s])[..., None]
    c = img.mix(c, OCHRE * .7 * np.clip(wl[s], .4, 1.6)[..., None], chip) * (1 - .6 * seam)[..., None]
    c = img.mix(c, GOLD * .92 * (1 + .3 * n2[s])[..., None], np.maximum(g, g2))
    put('door', c, img.mix(.36 + .3 * chip, .33, np.maximum(g, g2)), dome(g, 8) * .010 + g2 * .004 - seam * .002 - chip * .001)
    # chest front: black-brown lacquer with brass straps
    W, h, s = box('chest')

    def ch(d, k):
        d.rectangle([2 * k, 2 * k, (W - 2) * k, (h - 2) * k], outline=255, width=int(5 * k))
        for x, y in ((2, 2), (W - 30, 2), (2, h - 26), (W - 30, h - 26)):
            d.rectangle([x * k, y * k, (x + 28) * k, (y + 24) * k], fill=255)
        for x in (54, W - 54):
            d.rectangle([(x - 6) * k, 0, (x + 6) * k, h * k], fill=255)
        d.ellipse([(W / 2 - 23) * k, (h * .42 - 23) * k, (W / 2 + 23) * k, (h * .42 + 23) * k], fill=255)
        d.rectangle([(W / 2 - 8) * k, (h * .42 - 5) * k, (W / 2 + 8) * k, (h * .42 + 13) * k], fill=60)
        d.line([(0, h * .30 * k), (W * k, h * .30 * k)], fill=0, width=int(2 * k))
    g = draw(W, h, ch)
    c = np.array([.150, .020, .014]) * (1 + .3 * n1[s] + .3 * n2[s])[..., None]
    c = img.mix(c, OCHRE * .6, img.smooth(.88, .94, score[s] + n2[s] * .4))
    gc = np.array([.44, .275, .095]) * (1 + .35 * n2[s])[..., None]
    put('chest', img.mix(c, gc, g), img.mix(.33, .38, g), dome(g, 3) * .002)
    # lantern skin: oiled red silk with gold emblem, ribs
    W, h, s = box('skin')
    g = draw(W, h, lambda d, k: (plum_flower(d, W * .25, h * .5, 34, k), plum_flower(d, W * .75, h * .5, 34, k)))
    yy = np.abs(np.linspace(-1, 1, h))[:, None]
    rib = np.exp(-(((np.arange(W)[None, :] + 0) % (W / 12) - W / 24) / 1.2) ** 2)
    c = np.array([.40, .036, .019]) * (1 + .25 * n1[s] + .12 * n2[s] - .35 * rib)[..., None]
    c = img.mix(c, GOLD, g * .95)
    band = (yy > .86).astype(np.float32)
    put('skin', img.mix(c, GOLD * .8, band), .55, rib * .001)
    # tassel (hangs down), roof tile end and drip tile, painted frieze
    W, h, s = box('tassel')
    x, y = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, (np.arange(h) + .5) / h)
    st = np.sin(x * 40 + np.sin(y * 7) * .6) * .5 + .5
    c = np.array([.58, .39, .14]) * (.35 + .65 * st)[..., None] * (1 + .3 * n2[s])[..., None]
    k = np.exp(-((y - .13) / .035) ** 2) + np.exp(-((y - .20) / .02) ** 2)
    c = img.mix(c, np.array([.40, .03, .02]), np.clip(k, 0, 1))
    put('tassel', c, .6, st * .003)
    W, h, s = box('end')

    def en(d, k):
        for r in (37, 31):
            d.ellipse([(40 - r) * k, (40 - r) * k, (40 + r) * k, (40 + r) * k], outline=255, width=int(3 * k))
        plum_flower(d, 40, 40, 25, k)
    g = draw(W, h, en)
    clay = np.array([.105, .110, .112])
    put('end', clay * (.75 + .5 * g + .3 * n2[s])[..., None], .48, dome(g, 3) * .004)
    W, h, s = box('drip')
    g = draw(W, h, lambda d, k: (d.arc([6 * k, -50 * k, 74 * k, 66 * k], 0, 180, fill=255, width=int(4 * k)), cloud_scroll(d, 24, 22, .5, k, 3)))
    put('drip', clay * (.70 + .5 * g + .3 * n2[s])[..., None], .48, dome(g, 3) * .004)
    W, h, s = box('frieze')

    def fz(d, k):
        d.rectangle([0, 3 * k, W * k, (h - 3) * k], outline=255, width=int(3 * k))
        for i in range(6):
            x = W * (i + .5) / 6
            d.line([((x - W / 12) * k, 3 * k), ((x - W / 12) * k, h * k)], fill=255, width=int(3 * k))
            cloud_scroll(d, x - 40, h / 2, .8, k, 2.6, 255, 1) if i % 2 == 0 else (plum_flower(d, x, h / 2, 25, k), cloud_scroll(d, x + 30, h / 2 + 8, .3, k, 2), cloud_scroll(d, x - 30, h / 2 + 8, .3, k, 2, 255, -1))
    g = draw(W, h, fz) * wear(s, .5)
    ix = (np.arange(W) * 6 // W % 2)[None, :, None]
    c = np.where(ix == 0, np.array([.045, .085, .090]), np.array([.200, .018, .013])) * (1 + .3 * n1[s] + .3 * n2[s])[..., None]
    put('frieze', img.mix(c, GOLD, g), .42, g * .001)
    # deck boards (grain along u), lime plaster wall with stains
    W, h, s = box('floor')
    t = img.scan(ph.tex('dark_wooden_planks'), 512, ao=.7)
    c = img.recolor(t[0], (.115, .080, .058), .8)[:h, :W]
    put('floor', c, np.clip(t[2][:h, :W] * .9, .3, 1), (t[3][:h, :W] - .5) * .006)
    W, h, s = box('plaster')
    t = img.scan(ph.tex('rock_08'), 512, ao=.4)
    yy = np.linspace(0, 1, h)[:, None]
    c = img.recolor(t[0], (.36, .335, .30), .5, .8)[:h, :W]
    c = c * (1 - .45 * img.smooth(.62, 1.0, yy + n1[s] * .18) - .22 * img.smooth(.3, .0, yy + n1[s] * .15))[..., None]
    drip = img.smooth(.18, .5, nz(h, S, 2, 60, 77, 3)[:, :W] * 1.2) * img.smooth(.75, .1, yy)
    put('plaster', c * (1 - .12 * drip)[..., None], .86, (t[3][:h, :W] - .5) * .004)
    W, h, s = box('cord')
    x, y = np.meshgrid(np.arange(W), (np.arange(h) + .5) / h * 2 - 1)
    tw = np.abs(np.sin(x * .16 + y * 1.6))
    put('cord', np.array([.40, .022, .018]) * (.35 + .8 * tw)[..., None], .6, tw * .003)
    save('deco', A, nrm(H, 512), R, 74, 74, 512)


# ------------------------------------------------------------------ metal sheet

def metal():
    S = 1024
    ppm = S / math.pi                                                                     # the bell: u 0..1 = half the circumference (3.14 m)
    A, R, H = np.zeros((S, S, 3), np.float32), np.full((S, S), .5, np.float32), np.zeros((S, S), np.float32)
    n1, n2, n3 = img.noise(S, (5, 5), 61, 5), img.noise(S, (24, 24), 62, 4), img.noise(S, (150, 150), 63, 2)
    run = img.noise(S, (5, 70), 64, 4)                                                     # vertical streaks of corrosion
    t = img.scan(ph.tex('rusty_metal_02'), 512, ao=.3)
    sd = np.tile(img.lum(t[0]) / img.lum(t[0]).mean(), (2, 2))
    st = np.tile(t[3], (2, 2)) - .5
    DARK, HI, VERD = np.array([.060, .072, .052]), np.array([.52, .335, .145]), np.array([.085, .165, .135])

    def bronze(name, h, amt=1.0, hi=HI, dark=DARK, verd=VERD, hs=.010):
        """h = relief 0..1: raised parts are rubbed bright, hollows keep dirt and verdigris"""
        x0, y0, x1, y1 = MET[name]
        s = np.s_[y0:y1, x0:x1]
        from scipy.ndimage import gaussian_filter
        hb, h2 = gaussian_filter(h, 7, mode=('nearest', 'wrap')), gaussian_filter(h, 2.2, mode=('nearest', 'wrap'))
        up = np.clip((h - hb) * 1.25 + (h - h2) * 2.6 + h * .20, 0, 1)
        pit = np.clip((h2 - h) * 5 + (hb - h) * 1.2, 0, 1)
        rub = np.clip(up * (1.05 + .5 * n2[s]) + .12 * n1[s], 0, 1) * amt
        c = np.asarray(dark) * (1 + .35 * n1[s] + .35 * n2[s])[..., None] * np.clip(sd[s], .5, 1.6)[..., None]
        v = img.smooth(.05, .55, run[s] * .8 + n1[s] * .55 - up * .5 + .06)
        c = img.mix(c, np.asarray(verd) * (1 + .4 * n2[s])[..., None], v * .62)
        c = img.mix(c, np.asarray(hi) * (1 + .22 * n2[s] + .1 * n3[s])[..., None], np.clip(rub, 0, .95))
        c = c * (1 - .68 * pit)[..., None]
        A[s] = np.clip(c, 0, 1)
        R[s] = np.clip(.44 + .16 * n2[s] + .22 * v - .16 * rub, .2, .9)
        H[s] = h * hs + st[s] * .0012 + n3[s] * .0003

    def size(name):
        x0, y0, x1, y1 = MET[name]
        return x1 - x0, y1 - y0
    # bell body with one large phoenix per half
    W, h = size('body')

    r = Relief(W, h, 2)
    for x, y, k, f in ((92, 92, 1.25, 1), (930, 398, 1.3, -1), (770, 60, 1.0, 1), (956, 178, 1.05, -1), (196, 424, .95, 1), (330, 50, .8, 1), (640, 420, 1.0, 1)):
        r.cloud(x, y, k, f, 3.6)
    for x, y, q, o in ((880, 292, 30, 0), (66, 214, 24, .6), (838, 188, 17, 1.0), (112, 336, 19, .3), (560, 404, 17, .2)):
        r.flower(x, y, q, 0, o)
    firebird(r, 536, 250, .96)
    z = np.clip(r.get() / 1.5, 0, 1)

    def lines(d, k):
        for y in (8, 18, h - 20, h - 9):
            d.line([(0, y * k), (W * k, y * k)], fill=255, width=int(4.5 * k))
        for x in (0, W):                                                                   # vertical seams of the mould
            d.line([(x * k, 0), (x * k, h * k)], fill=170, width=int(7 * k))
    l = draw(W, h, lines, 3)
    bronze('body', np.maximum(z, l * .62), hs=.017)
    # shoulder: framed fields with rows of bosses
    W, h = size('nao')

    def nao(d, k):
        for y in (4, h - 5):
            d.line([(0, y * k), (W * k, y * k)], fill=255, width=int(5 * k))
        for i in range(4):
            x0, x1 = i * 256 + 16, i * 256 + 240
            d.rectangle([x0 * k, 16 * k, x1 * k, (h - 16) * k], outline=235, width=int(5 * k))
            for a in range(5):
                for b in range(3):
                    x, y, r = x0 + 32 + a * 40, 36 + b * 34, 11.5
                    d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)
                    d.ellipse([(x - r * .45) * k, (y - r * .45) * k, (x + r * .45) * k, (y + r * .45) * k], fill=150)
    m = draw(W, h, nao, 3)
    bronze('nao', dome(m, 6) * m)
    # lip: band of lotus petals over a plain flared rim
    W, h = size('lip')

    r = Relief(W, h, 2)
    for y in (5, h - 6):
        r.stroke([(-9, y), (W + 9, y)], 3.2, 0, .9, .3)
    n = 16

    def petal(x, w, base, inner):
        """hanging petal with a turned-up rim and a pointed tip"""
        t = np.linspace(0, 1, 26)
        hw = np.interp(t, [0, .25, .5, .72, .88, 1], [.86, .98, 1.0, .80, .40, 0]) * w
        y = 12 + t * (h - 30)
        r.stroke(np.stack([np.full(26, x), y], 1), hw, base, .55, .30)
        for sg in (-1, 1):
            r.stroke(np.stack([x + sg * np.maximum(hw - 2.6, 0), y - 2.2 * t], 1), [2.6, 2.8, 2.2], base, .95, .45)
        if inner:
            r.stroke(np.stack([np.full(26, x), 14 + t * (h - 62)], 1), hw * .46, base + .12, .95, .35, .25)
    for i in range(-1, n + 1):
        petal((i + .5) * W / n + W / n / 2, W / n * .44, 0, False)
    for i in range(n):
        petal(i * W / n + W / n / 2, W / n * .47, .35, True)
    bronze('lip', np.clip(r.get() / 1.4, 0, 1))
    # gong: hammered disc with turned rings and four plum branches
    W, h = size('gong')
    c0 = W / 2

    r = Relief(W, h, 3)
    rng = np.random.default_rng(50)
    for w_, q in ((141, 3.0), (127, 1.6), (39, 2.0)):
        a = np.linspace(0, 2 * np.pi, 120)
        r.stroke(np.stack([c0 + w_ * np.cos(a), c0 + w_ * np.sin(a)], 1), q, 0, .75, .3)
    for a in range(4):                                                                     # four flowering branches around the boss
        t = a * math.pi / 2 + .35
        P = lambda q, o: (c0 + q * math.cos(t + o), c0 + q * math.sin(t + o))
        L = bez(P(44, .1), P(74, -.18), P(88, .42), P(119, .22), 20)
        r.stroke(L, [3.4, 2.8, 1.4], 0, .85, .3)
        for u, o, l, fr in ((.30, .95, 20, 10), (.52, -.85, 25, 12), (.70, .9, 21, 9), (.86, -.7, 16, 7)):
            p = L[int(u * 19)]
            g = L[min(int(u * 19) + 1, 19)] - L[int(u * 19) - 1]
            an = math.atan2(g[1], g[0]) + o
            e = p + l * np.array([math.cos(an), math.sin(an)])
            r.stroke(bez(p, p + (e - p) * .4 + rng.normal(0, 2, 2), p + (e - p) * .7, e, 10), [2.0, 1.1], 0, .8, .3)
            r.flower(*e, fr, .05, rng.uniform(0, 6))
            for _ in range(2):
                b = e + rng.normal(0, fr * 1.1, 2)
                if 50 < np.hypot(*(b - c0)) < 118:
                    r.disc(*b, 2.2, .05, .9, .4)
        r.flower(*L[-1], 11, .05, rng.uniform(0, 6))
    m = np.clip(r.get(), 0, 1)
    y, x = np.mgrid[0:h, 0:W] + .5 - c0
    r = np.hypot(x, y)
    ang = np.arctan2(y, x)
    turn = np.sin(r * 1.35 + n2[:h, :W] * 1.2) * .5 + .5
    boss = np.clip(1 - (r / 30) ** 2, 0, 1) ** .5
    x0, y0, x1, y1 = MET['gong']
    s = np.s_[y0:y1, x0:x1]
    from scipy.ndimage import gaussian_filter
    pit = np.clip((gaussian_filter(m, 2.5) - m) * 3.2, 0, 1)
    z = np.maximum(m * .62, boss)
    c = np.array([.35, .235, .095]) * (1 + .25 * n1[s] + .25 * n2[s] + .14 * turn)[..., None]
    c = img.mix(c, np.array([.115, .085, .040]), img.smooth(-.1, .55, n1[s] * .9 + run[s] * .5 + img.smooth(96, 142, r) * .45 - .05) * .85)
    c = img.mix(c, np.array([.70, .47, .19]), np.clip(z * .95 + img.smooth(60, 20, r) * .20, 0, .95))
    c = c * (1 - .5 * np.exp(-((r - 122) / 5) ** 2) - .5 * np.exp(-((r - 33) / 3.5) ** 2))[..., None] * (1 - .62 * pit)[..., None]
    A[s], R[s], H[s] = np.clip(c, 0, 1), np.clip(.34 + .12 * n2[s] + .08 * turn, .18, .8), z * .012 + turn * .0005 + n2[s] * .0012
    # gilded plates: engraved scrolls, plain worn gold, thunder band, medallion

    def gilt(name, m, hs=.004, deep=.10, inv=False):
        x0, y0, x1, y1 = MET[name]
        s = np.s_[y0:y1, x0:x1]
        g = np.array([.86, .575, .235])
        c = g * (1 + .20 * n1[s] + .18 * n2[s] + .06 * n3[s])[..., None]
        z = dome(m, 3) * np.clip(m, 0, 1)
        c = img.mix(c, np.array([.19, .105, .040]) * (1 + .3 * n2[s])[..., None], np.clip((z if inv else 1 - z) * .85 * (.8 + .5 * n1[s]), 0, 1) if m.any() else 0)
        w = img.smooth(.34, .52, n1[s] * .5 + n2[s] * .65 + .10)                           # worn to the red ground
        c = img.mix(c, np.array([.20, .030, .018]), w * .85)
        A[s], R[s], H[s] = np.clip(c, 0, 1), np.clip(.30 + .12 * n2[s] + .35 * w, .15, .9), (-z if inv else z) * hs + n2[s] * .0008 - w * .0006
    W, h = size('plate')

    def plate(d, k):
        for y in (5, h - 6):
            d.line([(0, y * k), (W * k, y * k)], fill=255, width=int(5 * k))
        for i in range(5):
            x = (i + .5) * W / 5
            plum_flower(d, x, h / 2, 26, k)
            for sg in (-1, 1):
                cloud_scroll(d, x + sg * 34, h / 2 + 3, .42, k, 3.4, 255, sg)
    gilt('plate', draw(W, h, plate))
    gilt('gold', np.zeros(size('gold')[::-1], np.float32))
    W, h = size('lei')

    def lei(d, k):
        for y in (4, h - 5):
            d.line([(0, y * k), (W * k, y * k)], fill=255, width=int(4 * k))
        n = 18
        p = W / n
        for i in range(n):
            x = i * p
            q = [(4, 52), (4, 13), (36, 13), (36, 46), (13, 46), (13, 23), (27, 23), (27, 36)]
            line(d, [(x + a * p / 41, b) for a, b in q], 3.6, k)
    m = draw(W, h, lei)
    bronze('lei', dome(m, 3) * m, dark=DARK * 1.7)
    W, h = size('medal')

    def med(d, k):
        c = W / 2
        for r, w in ((62, 6), (50, 3)):
            d.ellipse([(c - r) * k, (c - r) * k, (c + r) * k, (c + r) * k], outline=255, width=int(w * k))
        plum_flower(d, c, c, 42, k)
    gilt('medal', draw(W, h, med), .006)
    bronze('dark', np.zeros(size('dark')[::-1], np.float32) + .15, dark=DARK * 1.8)
    n = nrm(H, ppm)
    save('met', A, n, R, 72, 76, 512)


# ------------------------------------------------------------------ ordinary tiles

def slate():
    """sawn and foot-worn slabs of dense grey stone, 2 m, no joints: mineral grain and faint clouds from scans, damp"""
    a, n, r, h = img.scan(ph.tex('seaside_rock'), 512, ao=.6)
    a2, n2, r2, h2 = img.scan(ph.tex('rock_08'), 512, ao=.5)
    l, l2 = img.lum(a), img.lum(a2)
    g, g2 = l / img.blur(l, 18), l2 / img.blur(l2, 30)                                    # grain without the big stains, those would repeat
    v, f = img.noise(512, 3, 72, 5), img.noise(512, 150, 73, 2)
    c = np.array([.092, .099, .110]) * (g ** .70 * g2 ** .60 * (1 + .13 * v + .08 * f))[..., None]
    rust = img.smooth(.22, .60, img.noise(512, 6, 75, 5))
    c = img.mix(c, c * np.array([1.16, 1.0, .82]), rust * .55)
    pit = img.smooth(.93, .72, g2)
    nn = img.scale_n(img.add_n(img.scale_n(n, .55), n2, .38), .95)
    ro = np.clip(.52 + .10 * v + .55 * (r - img.blur(r, 18)) + .10 * f + .16 * pit, .30, .88)
    save('slate', np.clip(c, 0, 1), nn, ro, 80, 74)


def ashlar():
    """dressed blocks with worn arrises for retaining walls and the bridge, 3 m"""
    def fn(a, n, r, h):
        m = img.smooth(.12, .5, img.noise(512, 6, 81, 5) + .15)
        a = img.mix(a, a * np.array([.62, .72, .40]) * 1.05, m * .30)                      # algae
        return a, n, np.clip(r, .45, 1)
    tile('ashlar', 'large_sandstone_blocks', 512, (.150, .148, .140), .42, .85, ao=.7, nk=1.15, fn=fn, qn=74)


def split(n, gx, gy, seed, warp=.16):
    """repeating picture of split stone: (height with one tilted plane per block, cracks 0..1, random number of the block)"""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n] / n
    x = (x + warp / gx * img.noise(n, 4 * gx, seed + 1, 4)) * gx
    y = (y + warp / gy * img.noise(n, 4 * gy, seed + 2, 4)) * gy
    J, T, V, O = rng.random((gy, gx, 2)), rng.normal(0, 1, (gy, gx, 2)), rng.random((gy, gx)), rng.random((gy, gx))
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    d1, d2 = np.full((n, n), 9.0), np.full((n, n), 9.0)
    H, R = np.zeros((n, n)), np.zeros((n, n))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            cx, cy = ix + a, iy + b
            q = J[cy % gy, cx % gx]
            dx, dy = x - cx - q[..., 0], y - cy - q[..., 1]
            d = np.hypot(dx + .35 * dy, dy * .8)
            k = d < d1
            t = T[cy % gy, cx % gx]
            h = O[cy % gy, cx % gx] + t[..., 0] * dx * .55 + t[..., 1] * dy * .55
            d2 = np.where(k, d1, np.minimum(d2, d))
            H, R, d1 = np.where(k, h, H), np.where(k, V[cy % gy, cx % gx], R), np.where(k, d, d1)
    return H, d2 - d1, R


def rock():
    def fn(a, n, r, h):
        from scipy.ndimage import gaussian_filter
        for gx, gy, sd, k in ((5, 4, 90, 1.0), (12, 9, 95, .55)):                         # blocks of a metre and of a hand's length: what the reduced cliffs have lost
            H, e, R = split(512, gx, gy, sd)
            open_ = img.smooth(-.45, .30, img.noise(512, 5, sd + 7, 3))                   # joints gape here and are tight there
            c = (1 - img.smooth(0, .030 * (12 / gx) ** .5 + .05 * open_, e)) * (.35 + .65 * open_)
            z = gaussian_filter(H * .17 / gx * 4 * k - c * .024 * k, .9, mode='wrap')
            n = img.add_n(n, nrm(np.pad(z, 1, 'wrap'), 128.0)[1:-1, 1:-1], .85)
            a = a * ((1 - .62 * k * c) * (1 + .30 * k * (R - .5)))[..., None]
        m = img.smooth(.10, .42, img.noise(512, 7, 82, 6) * .9 + (h - h.mean()) * .4)
        g = np.array([.075, .085, .022])
        a = img.mix(a, g * (1 + .8 * img.noise(512, 90, 83, 3))[..., None], m * .42)
        return a, n, np.clip(r * .95, .4, 1)
    tile('rock', 'rock_face_03', 512, (.165, .160, .150), .38, 1.05, ao=.75, nk=1.25, fn=fn, qn=72)


def snow():
    """wind-packed fresh snow, 2 m"""
    a, n, r, h = img.scan(ph.tex('snow_02'), 512, ao=.2)
    d = img.lum(a) / img.lum(a).mean()
    v = img.noise(512, 5, 84, 5)
    f = img.noise(512, 128, 85, 2)
    dn = img.normal_from_height(img.noise(512, 9, 86, 5) * .010 + f * .0009, 256)
    c = np.array([.80, .835, .885]) * np.clip(.35 + .65 * d ** .45 + .03 * v + .025 * f, 0, 1.12)[..., None]
    nn = img.add_n(img.scale_n(n, .55), dn, .9)
    save('snow', np.clip(c, 0, .93), nn, np.clip(.62 + .10 * v + .12 * f, .4, .9), 76, 70, 256)


ROWS = 7                                                                                # rows of round tiles in 2 m of roof


def roof():
    """glazed grey roof, 2 m: 7 rows of round tiles running up the slope (v), pans between them, 8 courses"""
    S = 512
    y = (np.arange(S)[:, None] + .5) / S * 8
    x = (np.arange(S)[None, :] + .5) / S * ROWS
    q = (x - np.floor(x) - .5) * 2 / ROWS                                                  # metres from the middle of the round tile
    r = .070
    up = np.abs(q) < r
    fr, fp = y - np.floor(y), (y + .45) - np.floor(y + .45)                                # 1 = lower edge of a course; pans are laid half a course off
    f = np.where(up, fr, fp)
    a, n, ro, h = img.scan(ph.tex('grey_roof_tiles'), S, ao=.4)
    d = img.lum(a) / img.lum(a).mean()
    v, v2, v3 = img.noise(S, 5, 91, 5), img.noise(S, (8, 16), 92, 3), img.noise(S, 70, 93, 3)
    rng = np.random.default_rng(9)
    cy = np.where(up, np.floor(y), np.floor(y + .45) + 20).astype(int)
    cx = np.where(up, np.floor(x), np.floor(x + .5) % ROWS).astype(int) + 0 * cy
    ct = rng.uniform(.70, 1.28, (40, ROWS + 1))[cy, cx]
    c = np.array([.092, .102, .108]) * (ct * (1 + .25 * v + .18 * v3) * np.clip(d ** .4, .6, 1.4))[..., None]
    m = img.smooth(.15, .55, v * .8 + v2 * .5 + .25 * (~up))
    c = img.mix(c, np.array([.085, .090, .042]), m * .35)
    c = c * (1 - .70 * np.exp(-((1 - f) / .035) ** 2) + .25 * np.exp(-((f - .90) / .05) ** 2))[..., None]
    deep = np.clip((np.abs(q) - r) / (1 / ROWS - r), 0, 1)
    c = c * np.where(up, .70 + .42 * np.sqrt(np.clip(1 - (q / r) ** 2, 0, 1)), .34 + .52 * img.smooth(0, .8, deep))[..., None]
    H = np.where(up, np.sqrt(np.clip(r * r - q * q, 0, None)) * .85, -.010 - .014 * deep ** 2) + f * .010 + v3 * .0010 + v * .0012
    nn = img.normal_from_height(img.blur(H.astype(np.float32), .8), S / 2.0)
    save('roof', np.clip(c, 0, 1), nn, np.clip(.36 + .16 * v + .2 * m, .22, .85), 78, 74)


def bark():
    def fn(a, n, r, h):
        return a, n, np.clip(r, .6, 1)
    tile('bark', 'pine_bark', 256, (.120, .082, .058), .75, 1.05, ao=.8, nk=1.3, fn=fn, qa=78, qn=76)


ALL = {'lac': lacquer, 'deco': deco, 'met': metal, 'slate': slate, 'ashlar': ashlar, 'rock': rock, 'snow': snow, 'roof': roof, 'bark': bark}


def run(names=None, force=False):
    for k, f in ALL.items():
        if names and k not in names:
            continue
        if force or not os.path.exists(os.path.join(mat.OUT, B + k + '_n.jpg')):
            f()
    for i, t in (('wood_peeling_paint_weathered', 'chipped lacquer mask'), ('rough_wood', 'aged timber grain'), ('dark_wooden_planks', 'gallery deck boards'), ('rock_08', 'slate slabs, plaster'),
                 ('seaside_rock', 'grain of the slate slabs'), ('rusty_metal_02', 'surface of old bronze'), ('large_sandstone_blocks', 'dressed stone walls'), ('rock_face_03', 'cliffs and boulders'),
                 ('snow_02', 'snow'), ('grey_roof_tiles', 'roof tile variation'), ('pine_bark', 'pine bark')):
        ph.tex(i)
        ph.used_for(i, 'Whitebell Pass: ' + t)
