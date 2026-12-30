"""Moonfall Orchard: tile sets made from CC0 scans (stone, plaster, moss, gravel, pebbles, bark, timber, lantern paper, carved stele).

    build(['slab', ...])     writes sub/hollow/<name>_a.jpg and _n.jpg when they are missing or their recipe changed
"""
import hashlib, inspect, json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from ff import img, mat, ph

B = 'sub/hollow/'
SETS = {}
METRES = {}          # tile size in metres of every set (m= for the geometry helpers)


def tile(m, qa=74, qn=66, half=0):
    """m = metres per repeat, qa and qn = JPEG quality of colour and normal picture, half = normal picture at half size"""
    def deco(fn):
        SETS[fn.__name__] = (fn, qa, qn, half)
        METRES[fn.__name__] = m
        return fn
    return deco


def _n(x, y=None, z=None):
    v = np.stack([x, y, z], -1) if y is not None else x
    return (v / np.linalg.norm(v, axis=-1, keepdims=True)).astype(np.float32)


def _hgt(h, metres):
    """normal of a height map in metres covering `metres` across"""
    return img.normal_from_height(h, h.shape[0] / metres)


def _roll(a, y, x):
    return np.roll(a, (y, x), (0, 1))


def _lin(r, g, b):
    return np.array([r, g, b], np.float32)


@tile(1.7)
def slab():
    """Dark weathered slate of the paving: split layers, fine pits, pale lichen dots"""
    a, n, r, h = img.scan(ph.tex('dark_rock_02'), 512, ao=0.75)
    a2, n2, r2, h2 = img.scan(ph.tex('mossy_rock'), 512, ao=0.6)
    l = img.lum(a) / img.lum(a).mean()
    l = np.power(l, 0.75)
    f = img.noise(512, 3, 11, 5)
    col = img.mix(_lin(.092, .102, .118), _lin(.135, .132, .125), img.smooth(-.25, .35, f)) * l[..., None]
    # lichen: pale discs from the rock scan
    k = img.lum(a2) / img.lum(a2).mean()
    li = img.smooth(1.25, 1.9, k) * img.smooth(-.05, .3, img.noise(512, 5, 12, 4))
    col = img.mix(col, _lin(.27, .29, .26), li * 0.65)
    pit = img.smooth(.36, .12, img.worley(512, 58, 13) + img.noise(512, 70, 16, 4) * .34) * img.smooth(-.05, .4, img.noise(512, 7, 14, 4))
    col = col * (1 - 0.34 * pit)[..., None]
    n = img.add_n(img.scale_n(n, .74), img.scale_n(n2, .8), 0.40)
    n = img.add_n(n, _hgt(-pit * 0.0022 + img.noise(512, 64, 15, 3) * 0.0006, 1.7), 1.0)
    rg = np.clip(0.50 + (r - r.mean()) * 0.9 + (r2 - r2.mean()) * 0.5 + li * 0.25 + pit * 0.2, 0.30, 0.95)
    return np.clip(col, 0, 1), n, rg


@tile(2.1)
def rock():
    """Garden boulders: grey stone, crusts of lichen, fissures"""
    a, n, r, h = img.scan(ph.tex('mossy_rock'), 512, ao=0.8)
    a2, n2, r2, h2 = img.scan(ph.tex('rock_wall_02'), 512, ao=0.7)
    c = img.recolor(a, (.128, .135, .125), 0.62, 0.95)
    d = img.recolor(a2, (.115, .112, .100), 0.55, 0.9)
    t = img.smooth(-.12, .25, img.noise(512, 3, 21, 5))
    col = img.mix(c, d, t * 0.75)
    n = img.add_n(img.scale_n(n, 1.25), n2, 0.8)
    return np.clip(col, 0, 1), n, np.clip(0.74 + (r - r.mean()) * 0.7, 0.35, 1)


@tile(1.9, 72, 72, 1)
def wall():
    """Fitted stone wall of the planting beds, moss and soil in the joints"""
    a, n, r, h = img.scan(ph.tex('japanese_stone_wall'), 512, ao=0.9)
    a2, n2, _, _ = img.scan(ph.tex('mossy_rock'), 512, ao=0.5)
    m, _, _, _ = img.scan(ph.tex('moss_wood'), 512, ao=0.4)
    c = img.recolor(a, (.135, .142, .145), 0.45, 0.95)
    k = img.lum(a2) / img.lum(a2).mean()
    c = c * img.mix(1.0, np.clip(k, .5, 1.6)[..., None], 0.5)
    hb = img.blur(h, 14)
    low = img.smooth(0.015, -0.05, h - hb)                               # joints lie deeper than their surroundings
    f = img.noise(512, 5, 31, 5)
    moss = np.clip(low * 1.1 + img.smooth(.15, .45, f) * 0.55, 0, 1) * img.smooth(-.45, .1, f)
    green = img.recolor(m, (.050, .066, .022), 0.7, 1.0)
    c = img.mix(c, _lin(.03, .028, .022), low * 0.55)
    c = img.mix(c, green, moss * 0.8)
    n = img.add_n(img.scale_n(n, 1.2), _hgt(img.noise(512, 40, 32, 3) * 0.004, 1.9), moss * 0.9 + 0.15) if False else _mixn(img.scale_n(n, 1.25), _hgt(img.noise(512, 40, 32, 3) * 0.004, 1.9), moss * 0.6)
    n = img.add_n(n, n2, 0.4)
    return np.clip(c, 0, 1), n, np.clip(0.70 + (r - r.mean()) * 0.8 + moss * 0.22, 0.3, 1)


def _mixn(a, b, t):
    return _n(a * (1 - t[..., None]) + b * t[..., None])


@tile(1.0, 72, 80, 1)
def moss():
    """Cushion moss: the top layer of nearly every surface"""
    s = 512
    m, mn, mr, _ = img.scan(ph.tex('moss_wood'), s, ao=0.3)
    c2, _, _, _ = img.scan(ph.tex('concrete_moss'), s, ao=0.3)
    w1, w2 = img.worley(s, 9, 41), img.worley(s, 19, 42)
    o = img.smooth(-.30, .35, img.noise(s, 5, 46, 4))                    # cushions swell in places and lie flat in others
    h = (np.clip(1 - w1 * 1.05, 0, 1) ** 0.8) * 0.016 * o + (np.clip(1 - w2, 0, 1) ** 0.7) * 0.008 + img.noise(s, 9, 47, 4) * 0.011 + img.noise(s, 50, 43, 3) * 0.0035
    fuzz = np.random.default_rng(44).random((s, s)).astype(np.float32)
    fuzz = img.blur(fuzz, 0.8)
    fuzz = (fuzz - fuzz.mean()) / fuzz.std()
    t = np.clip((h - h.min()) / np.ptp(h), 0, 1)
    f = img.noise(s, 4, 45, 5)
    dark, mid, tip = _lin(.011, .018, .006), _lin(.038, .062, .017), _lin(.098, .132, .036)      # greener than by day: most of it is seen in lantern light
    c = img.mix(img.mix(dark, mid, img.smooth(.05, .5, t)), tip, img.smooth(.5, 1.0, t + fuzz * 0.13) * 0.8)
    c = img.mix(c, c * _lin(1.25, .95, .6), img.smooth(.05, .5, f) * 0.6)
    k = img.lum(m) / img.lum(m).mean()
    c = c * np.clip(1 + fuzz * 0.20, .4, 1.8)[..., None] * img.mix(1.0, np.clip(k, .5, 1.6)[..., None], 0.5)
    n = _hgt(h + fuzz * 0.0011, 1.0)
    return np.clip(c, 0, 1), img.scale_n(n, 0.8), np.clip(0.88 + fuzz * 0.03, 0, 1)


@tile(1.5, 68, 72, 1)
def gravel():
    """Raked pale gravel: furrows 7.5 cm apart run along u"""
    s = 512
    a, n, r, h = img.scan(ph.tex('pebble_ground_01'), s, ao=0.8)
    a2, n2, r2, h2 = img.scan(ph.tex('clean_pebbles'), s, ao=0.6)
    c = img.recolor(a, (.235, .232, .222), 0.35, 1.1)
    k = img.lum(a2) / img.lum(a2).mean()
    c = c * np.clip(k, .45, 1.7)[..., None] ** 0.8
    y = (np.arange(s) + 0.5) / s
    wob = img.noise(s, 4, 51, 4) * 0.10
    ph_ = (y[:, None] * 20 + wob * 1.6) * 2 * math.pi
    ridge = (0.5 + 0.5 * np.cos(ph_)) ** 1.5
    ridge = ridge * img.smooth(-.75, -.1, img.noise(s, 6, 52, 4))
    c = c * (0.70 + 0.42 * ridge)[..., None]
    rn = _hgt(ridge * 0.016 + img.noise(s, 90, 53, 2) * 0.0022, 1.5)
    n = img.add_n(rn, img.add_n(n, n2, 1.0), 1.0)
    return np.clip(c, 0, 1), n, np.clip(0.86 + (r - r.mean()) * 0.5, 0.5, 1)


@tile(1.35, 68, 72, 1)
def pebbles():
    """River bed: rounded stones under water and in the gutters"""
    a, n, r, h = img.scan(ph.tex('ganges_river_pebbles'), 512, ao=1.0)
    c = img.recolor(a, (.105, .108, .104), 0.55, 1.0)
    hh = h - img.blur(h, 20)
    c = c * img.smooth(-.12, .06, hh)[..., None] ** 0.5
    return np.clip(c, 0, 1), img.scale_n(n, 1.3), np.clip(0.42 + (r - r.mean()), 0.15, 1)


@tile(1.1, 74, 56)
def bark():
    """Old plum bark: twisting plates, grey lichen"""
    a, n, r, h = img.scan(ph.tex('bark_willow'), 512, ao=0.9)
    a2, _, _, _ = img.scan(ph.tex('mossy_rock'), 512, ao=0.3)
    c = img.recolor(a, (.052, .043, .038), 0.7, 1.05)
    k = img.lum(a2) / img.lum(a2).mean()
    f = img.noise(512, 5, 61, 5)
    li = img.smooth(1.15, 1.75, k) * img.smooth(.02, .32, f)
    c = img.mix(c, _lin(.17, .185, .155), li * 0.7)
    c = img.mix(c, _lin(.035, .046, .016), img.smooth(.18, .5, -f) * 0.55)
    from scipy.ndimage import gaussian_filter
    d = h - gaussian_filter(h, 14, mode='wrap')          # deep black furrows between light plates
    c = c * np.clip(.86 + .46 * d / max(float(d.std()), 1e-6), .16, 1.55)[..., None]
    return np.clip(c, 0, 1), img.scale_n(n, 1.35), np.clip(0.80 + (r - r.mean()) * 0.6 + li * 0.1, 0.4, 1)


@tile(0.7, 72, 70)
def wood():
    """Aged dark timber of lantern frames and brackets (grain runs up the picture)"""
    s = 256
    a, n, r, h = img.scan(ph.tex('rough_wood'), s, ao=0.8)
    c = img.recolor(a, (.066, .036, .022), 0.6, 1.1)
    return np.clip(c, 0, 1), img.scale_n(n, 1.2), np.clip(0.52 + (r - r.mean()) * 0.8, 0.2, 1)


@tile(4.0, 68, 74, 1)
def plaster():
    """Lime plaster of the garden walls, 4 m wide and 4 m high; v = 0 is the foot of the wall, v = 0.9 the eave (3.6 m).
    Rain streaks under the tiles, splash dirt, algae and moss at the foot, hairline cracks, old repairs."""
    s = 1024
    a, n, r, h = img.scan(ph.tex('worn_mossy_plasterwall'), 1024, ao=0.6)
    b, bn, br, _ = img.scan(ph.tex('plastered_wall_04'), 1024, ao=0.3)
    w, wn, wr, wh = img.scan(ph.tex('white_rough_plaster'), 1024, ao=0.6)
    k = img.lum(a)
    k2 = np.clip(k / np.percentile(k, 80), 0, 1.15)                      # 1 = clean plaster, 0 = black growth
    half = img.resize(np.tile(k2, (2, 2)), s)                            # finer copy (2 m per picture)
    green = np.clip(a[..., 1] / np.maximum(a[..., 0], 1e-3) - 1.0, 0, .5) * 2
    greenh = img.resize(np.tile(green, (2, 2)), s)
    y = 1 - (np.arange(s) + 0.5) / s                                     # 0 foot .. 1 top
    Y = np.repeat(y[:, None], s, 1)
    M = Y * 4.0                                                          # metres above the ground
    f1, f2, f3 = img.noise(s, 3, 71, 6), img.noise(s, 6, 72, 5), img.noise(s, (2, 28), 73, 5)
    f4 = img.noise(s, (3, 80), 74, 4)
    # rain: streaks from the eave, a faint rhythm of 20 cm under every tile gutter
    x = (np.arange(s) + 0.5) / s
    comb = (0.5 + 0.5 * np.cos(x * 20 * 2 * np.pi)) ** 3
    top = 3.6 - M
    reach = 0.55 + 0.9 * np.clip(f3 + 0.25, 0, 1.2) + 0.35 * comb[None, :]
    rain = np.clip(1 - top / np.maximum(reach, 0.1), 0, 1) * (top > -0.3) * np.clip(0.55 + f3 * 1.0 + f4 * 0.7, 0, 1)
    rain = np.maximum(rain, np.clip(1 - np.abs(top) / 0.10, 0, 1) * 0.7)
    foot = np.clip(1 - M / (0.45 + 0.65 * np.clip(f1 + f2 * 0.6 + 0.35, 0, 1.4)), 0, 1)
    rise = np.exp(-((M - (0.95 + f1 * 0.7)) / 0.05) ** 2) * img.smooth(-.1, .25, f2)     # tide mark of the damp
    white = img.mix(_lin(.60, .585, .545), _lin(.50, .485, .445), img.smooth(-.3, .4, f1 + f2 * 0.4))
    trow = img.lum(b) / img.lum(b).mean()
    col = white * np.clip(trow, .8, 1.2)[..., None] ** 1.5
    grime = np.clip((1 - half) * (0.42 + 0.9 * rain + 0.8 * foot), 0, 1)
    col = img.mix(col, _lin(.115, .108, .09), grime * 0.85)
    col = img.mix(col, col * _lin(.46, .45, .44), rain * 0.62)
    col = img.mix(col, _lin(.21, .185, .135), foot * 0.52)
    col = img.mix(col, _lin(.075, .092, .040), np.clip(greenh * 1.2 + 0.25, 0, 1) * foot ** 1.3 * 0.85)
    col = img.mix(col, _lin(.30, .27, .21), rise * 0.35)
    # flaked patches: a darker ground coat shows
    fl = img.smooth(0.30, 0.22, img.lum(w) / np.percentile(img.lum(w), 90) * 0.5 + 0.16 * f2 + 0.08) * img.smooth(.0, .35, f2 + f1 * 0.5)
    fl = fl * img.smooth(3.3, 2.7, M)
    col = img.mix(col, _lin(.235, .205, .160) * np.clip(trow, .7, 1.3)[..., None], fl * 0.8)
    # hairline cracks
    wv = img.worley(s, 5, 75, 2) - img.worley(s, 5, 75, 1)
    wv = wv + img.noise(s, 24, 76, 4) * 0.05
    cr = img.smooth(0.020, 0.004, np.abs(wv)) * img.smooth(.08, .3, img.noise(s, 4, 77, 4))
    col = img.mix(col, _lin(.12, .11, .095), cr * 0.75)
    ht = -fl * 0.0035 - cr * 0.003 + img.noise(s, 7, 78, 4) * 0.004 + (half - 1) * 0.0012 + img.noise(s, 60, 79, 3) * 0.0006
    nn = img.add_n(_hgt(ht, 4.0), img.scale_n(img.resize(np.tile(wn, (2, 2, 1)), s), 1.0), 0.35)
    rg = np.clip(0.86 - 0.12 * trow + grime * 0.05, 0.5, 1)
    return np.clip(col, 0, 1), _n(nn), rg


def _disc(X, Y, x, y, r, soft=0.8):
    return np.clip((r - np.hypot(X - x, Y - y)) / soft + 0.5, 0, 1)


def stroke(img_, pts, w0, w1, val=1.0):
    """brush line with changing width into a float picture (pixels)"""
    h, w = img_.shape
    p = np.asarray(pts, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    m = max(2, int(d[-1] / 0.6))
    u = np.linspace(0, d[-1], m)
    q = np.stack([np.interp(u, d, p[:, i]) for i in (0, 1)], 1)
    R = np.linspace(w0, w1, m)
    for (x, y), r in zip(q, R):
        x0, x1, y0, y1 = int(max(0, x - r - 2)), int(min(w, x + r + 3)), int(max(0, y - r - 2)), int(min(h, y + r + 3))
        if x1 <= x0 or y1 <= y0:
            continue
        Y, X = np.mgrid[y0:y1, x0:x1]
        img_[y0:y1, x0:x1] = np.maximum(img_[y0:y1, x0:x1], _disc(X, Y, x, y, r) * val)


PAPER = np.array([2.9, 1.02, .55], np.float32)           # brightest paper, in units of the display curve's input
THREADS = (.012, .012, .098, .275)                       # place of the silk threads in the picture of the paper: u0, v0, u1, v1


def unshow(c):
    """display colour -> input of the display curve (scene light times exposure)"""
    y = np.minimum(np.power(c, 2.2), .97)
    a, b = 2.51 - 2.43 * y, .03 - .59 * y
    return (np.sqrt(b * b + .56 * a * y) - b) / (2 * a)


@tile(1.0, 84, 60)
def paper():
    """Lantern paper, glued on ribs: the whole picture is one side panel. Long fibres, a painted plum spray, warm at the middle."""
    s = 256
    rng = np.random.default_rng(80)
    fib = np.zeros((s, s), np.float32)
    for i in range(150):
        x, y, t = rng.random() * s, rng.random() * s, rng.normal(0, 0.9)
        l = rng.uniform(8, 46)
        pts = [(x, y)]
        for j in range(6):
            t += rng.normal(0, .25)
            pts.append((pts[-1][0] + math.cos(t) * l / 6, pts[-1][1] + math.sin(t) * l / 6))
        stroke(fib, pts, 0.5, 0.35, rng.uniform(.3, 1))
    cloud = img.noise(s, 4, 81, 5)
    ink, pink = np.zeros((s, s), np.float32), np.zeros((s, s), np.float32)
    # painted branch, rising from the lower left
    main = [(52, 214), (72, 188), (84, 168), (104, 150), (112, 128), (132, 112), (146, 92), (168, 80), (182, 60)]
    stroke(ink, main, 4.2, 1.2)
    tw = [([(84, 168), (74, 150), (78, 132), (68, 116)], 2.0, .7), ([(112, 128), (100, 112), (104, 96), (94, 80)], 1.8, .6), ([(104, 150), (126, 150), (142, 140), (162, 138)], 2.0, .6),
          ([(132, 112), (150, 114), (166, 106), (184, 108)], 1.6, .5), ([(146, 92), (140, 74), (146, 58)], 1.4, .5)]
    for p, a, b in tw:
        stroke(ink, p, a, b)
    core = np.zeros_like(ink)
    Y, X = np.mgrid[0:s, 0:s].astype(np.float32)
    for (x, y, r) in [(70, 118, 9), (76, 142, 8), (95, 82, 10), (103, 100, 7), (160, 138, 10), (142, 141, 7), (182, 108, 8), (165, 105, 9), (146, 60, 9), (182, 62, 10), (128, 110, 8), (88, 164, 7)]:
        a0 = rng.random() * 6
        for k in range(5):
            t = a0 + k * 2 * math.pi / 5
            pink[:] = np.maximum(pink, _disc(X, Y, x + math.cos(t) * r * .62, y + math.sin(t) * r * .62, r * .52, 1.4))
        core[:] = np.maximum(core, _disc(X, Y, x, y, r * .25, 1.2))
    # colours as they should be seen on the screen, from the pink rim to the flame behind the paper
    seen = lambda *c: np.array(c, np.float32) / 255
    g = np.exp(-(((X - s / 2) / (s * .40)) ** 2 + ((Y - s * .67) / (s * .37)) ** 2))
    g = np.clip(g * (1 + cloud * .16 + (fib - .2) * .16), 0, 1)
    c = seen(206, 108, 92)
    for t, q in ((.34, (236, 146, 112)), (.68, (249, 192, 138)), (1.0, (253, 228, 176))):
        c = img.mix(c, seen(*q), img.smooth(t - .36, t, g))
    c = img.mix(c, c * seen(226, 104, 112), pink * .92)
    c = img.mix(c, seen(128, 30, 34), core * .9)
    c = img.mix(c, seen(104, 46, 36), ink * .93)
    edge = np.minimum(np.minimum(X, s - 1 - X), np.minimum(Y, s - 1 - Y)) / s
    c = c * (1 - .26 * img.smooth(.07, -.01, edge))[..., None]
    c = np.clip(unshow(np.clip(c, 0, 1)) / PAPER, 0, 1)
    # silk threads of the tassels, in the corner that the panels leave free: columns 0 to 28, the lowest 76 rows
    k = np.random.default_rng(86).uniform(.0, 1, 28)
    x = np.arange(28) + 1.1 * np.sin(np.linspace(0, 5, 76))[:, None] * np.linspace(0, 1, 76)[:, None]
    k = np.interp(x, np.arange(28), np.where(np.arange(28) % 2, .32, .82) + .18 * k)
    c[-76:, :28] = k[..., None]
    n = _hgt(fib * 0.0004 + cloud * 0.002, 0.35)
    return np.clip(c, 0, 1), n, np.full((s, s), 0.7, np.float32)


BRUSH = os.environ.get('FF_BRUSH', os.path.join(os.path.dirname(ph.CACHE), 'ui', 'ttf', 'ma-shan-zheng-chinese-simplified-400-normal.ttf'))
ph._used['ma-shan-zheng'] = dict(asset='Ma Shan Zheng (typeface)', author='The MaShanZheng Project Authors', licence='SIL Open Font License 1.1', url='https://github.com/googlefonts/mashanzheng',
                                 used_for='Moonfall Orchard court: outlines of the poem on the stele, drawn into a picture')
# Lin Bu (967-1028), 山园小梅: plum blossom in moonlight, the best known lines about it. Standard characters, checked one by one: whatever looks like writing is read
POEM = '山园小梅 众芳摇落独暄妍 占尽风情向小园 疏影横斜水清浅 暗香浮动月黄昏 霜禽欲下先偷眼 粉蝶如知合断魂 幸有微吟可相狎 不须檀板共金樽'


@tile(1.0, 72, 62)
def carve():
    """Face of the stele: a plum branch before the moon in low relief above the weathered columns of a poem, read from the right."""
    s = 512
    rng = np.random.default_rng(90)
    a, n, r, h = img.scan(ph.tex('mossy_rock'), s, ao=0.6)
    a2, n2, _, _ = img.scan(ph.tex('dark_rock_02'), s, ao=0.6)
    Y, X = np.mgrid[0:s, 0:s].astype(np.float32)
    wear = img.smooth(-.30, .22, img.noise(s, 4, 91, 6) + 0.10)          # whole patches are washed away
    leaf = img.smooth(-.42, .30, img.noise(s, 7, 95, 6) + img.noise(s, 40, 96, 3) * .35)      # where gold leaf has stayed
    lay = [Image.new('L', (s * 4, s * 4), 0) for _ in range(2)]          # the cut, and what is left of its gold
    f = ImageFont.truetype(BRUSH, 28 * 4)
    for c, line in enumerate(POEM.split()):
        for j, ch in enumerate(line):                                    # every character is worn as a whole: half of one would be a wrong one
            x, y = 450 - c * 48.5, 277 + j * 28.6
            q = np.s_[int(y) - 12:int(y) + 12, int(x) - 12:int(x) + 12]
            b, w = f.getbbox(ch), .35 + .65 * float(wear[q].mean())
            for im, v in zip(lay, (w, w * (.25 + .75 * float(leaf[q].mean())))):
                ImageDraw.Draw(im).text((x * 4 - (b[0] + b[2]) / 2, y * 4 - (b[1] + b[3]) / 2), ch, font=f, fill=int(255 * v))
    cut, gilt = (img.blur(np.asarray(im.resize((s, s), Image.BOX), np.float32) / 255, 0.5) for im in lay)
    rel = np.zeros((s, s), np.float32)
    moon = _disc(X, Y, 330, 138, 74, 5)
    rel += moon * 0.45
    br = np.zeros_like(rel)
    stroke(br, [(70, 236), (120, 214), (165, 196), (205, 160), (260, 150), (310, 118), (372, 108), (420, 78)], 9, 3)
    for p, w0, w1 in [([(165, 196), (150, 150), (166, 112), (150, 76)], 6, 2), ([(205, 160), (250, 186), (300, 190), (350, 212)], 5, 2), ([(260, 150), (262, 110), (290, 76)], 4, 1.6),
                      ([(310, 118), (350, 146), (398, 150)], 4, 1.6), ([(372, 108), (384, 76), (376, 54)], 3, 1.4)]:
        stroke(br, p, w0, w1)
    fl = np.zeros_like(rel)
    for (x, y, rr) in [(150, 78, 15), (164, 110, 13), (148, 146, 14), (290, 76, 15), (263, 108, 12), (350, 210, 15), (300, 190, 13), (398, 150, 15), (352, 146, 12), (420, 78, 15), (376, 56, 13), (120, 214, 14), (232, 154, 13), (372, 108, 13)]:
        a0 = rng.random() * 6
        for k in range(5):
            t = a0 + k * 2 * math.pi / 5
            d = np.hypot(X - x - math.cos(t) * rr * .62, Y - y - math.sin(t) * rr * .62)
            fl = np.maximum(fl, np.sqrt(np.clip(1 - (d / (rr * .56)) ** 2, 0, 1)))
        fl = np.maximum(fl, _disc(X, Y, x, y, rr * .28, 2) * 1.0)
    rel = np.maximum(rel, np.maximum(np.clip(br, 0, 1) ** 0.6 * 0.8, fl))
    e = np.minimum(np.minimum(X, s - 1 - X), np.minimum(Y, s - 1 - Y))
    frame = img.smooth(14, 17, e) * img.smooth(27, 24, e)                # incised border
    sep = np.exp(-((Y - 248) / 1.8) ** 2) * (X > 34) * (X < 478)
    rel = img.blur(rel * img.mix(1.0, wear, 0.5), 1.0)
    ht = rel * 0.011 - cut * 0.0052 - frame * 0.005 - sep * 0.004
    k = np.clip(img.lum(a) / img.lum(a).mean(), .4, 2)
    k2 = np.clip(img.lum(a2) / img.lum(a2).mean(), .5, 1.6)
    c = _lin(.152, .156, .150) * (k ** 0.45 * k2 ** 0.4)[..., None]
    c = c * (1 - 0.50 * np.clip(cut, 0, 1))[..., None] * (0.86 + 0.34 * np.clip(rel, 0, 1))[..., None]
    drip = np.clip(img.noise(s, (2, 24), 92, 5) + 0.1, 0, 1) * img.smooth(0.95, 0.15, Y / s)
    c = c * (1 - 0.55 * drip)[..., None]
    g = img.smooth(.72, 1.0, Y / s + img.noise(s, 5, 93, 5) * 0.22)
    c = img.mix(c, _lin(.045, .058, .022), g * 0.75)
    # remains of gold leaf on the branch, the border and in the strokes
    gold = np.clip(np.maximum(np.clip(br, 0, 1) ** .6 * .75, fl) + frame * .8 + sep * .8, 0, 1) * leaf
    gold = np.maximum(gold, gilt * .85) * (1 - .8 * g)
    c = img.mix(c, _lin(.56, .345, .105) * (k ** .3)[..., None], gold * .78)
    nn = img.add_n(_hgt(ht, 1.8), img.add_n(n, n2, 0.6), 0.75)
    return np.clip(c, 0, 1), nn, np.clip(0.72 + (r - r.mean()) * 0.6 + g * 0.2 - gold * .28, 0.3, 1)


# ------------------------------------------------------------------ banner, bamboo culm, falling water

def _scales(X, Y, w, rings=4):
    """overlapping wave scales (seigaiha): distance picture 0..1 with bright arcs"""
    best = np.zeros_like(X)
    done = np.zeros_like(X, bool)
    for row in range(-1, int(Y.max() / (w * .25)) + 3)[::-1]:            # lower rows cover upper ones
        y0 = row * w * .25
        off = (row % 2) * w / 2
        cx = np.round((X - off) / w) * w + off
        d = np.hypot(X - cx, Y - y0) / (w / 2)
        ins = (d < 1) & ~done & (Y <= y0 + 1e-6)
        t = d * rings
        arc = img.smooth(.20, .34, np.abs(t - np.round(t)))
        best = np.where(ins, 1 - arc, best)
        done |= ins
    return best


def banner():
    """Hanging banner 0.62 x 1.86 m: dull red silk, gold waves below, a plum blossom above"""
    h, w = 768, 256
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    X, Y = X / w * .62, Y / w * .62
    f1, f2 = img.noise(768, 5, 101, 5)[:, :w], img.noise(768, 60, 102, 3)[:, :w]
    weave = (np.sin(X * 2 * np.pi / .0032) * np.sin(Y * 2 * np.pi / .0032)) * .06
    red = _lin(.215, .016, .017) * (1 + f1 * .35 + weave)[..., None]
    ivory = _lin(.52, .46, .36) * (1 + f1 * .16 + weave)[..., None]
    wave = _scales(X, Y, .155) * img.smooth(1.05, 1.34, Y + .05 * np.sin(X * 9) + f1 * .03)
    gold = _lin(.58, .36, .115) * (1 + f2 * .25)[..., None]
    c = red
    top = img.smooth(.345, .335, Y + .03 * np.sin(X * 10.1 + 1))
    c = img.mix(c, ivory, top)
    edge = np.minimum(X, .62 - X)
    line = img.smooth(.0045, .002, np.abs(edge - .030)) + img.smooth(.004, .002, np.abs(Y - .352 + .03 * np.sin(X * 10.1 + 1)))
    g = np.clip(np.maximum(wave, line), 0, 1)
    # blossom crest
    cx, cy, r = .31, .60, .105
    fl = np.zeros_like(X)
    for k in range(5):
        t = k * 2 * np.pi / 5 - np.pi / 2
        d = np.hypot(X - cx - np.cos(t) * r * .60, Y - cy - np.sin(t) * r * .60) / (r * .50)
        fl = np.maximum(fl, img.smooth(1.0, .94, d) * (1 - .75 * img.smooth(.78, .70, d) * img.smooth(.30, .40, d)))
    fl = np.maximum(fl, img.smooth(.020, .017, np.hypot(X - cx, Y - cy)))
    ringd = np.abs(np.hypot(X - cx, Y - cy) - r * 1.42)
    fl = np.maximum(fl, img.smooth(.005, .003, ringd))
    g = np.maximum(g, fl) * np.clip(.80 + f1 * .9, .25, 1)
    c = img.mix(c, gold, g)
    dirt = np.clip(img.smooth(1.5, 1.92, Y) * .35 + img.smooth(.03, 0, edge) * .25 + np.clip(f1, 0, 1) * .25, 0, 1)
    c = c * (1 - .5 * dirt)[..., None]
    ht = f2 * .0003 + weave * .0006 + g * .0008
    n = img.normal_from_height(ht, w / .62)
    rg = np.clip(.72 - .28 * g, .2, 1)
    # power of two pictures: squeezed from 768 to 512 rows
    return img.resize(np.clip(c, 0, 1).astype(np.float32), (512, w)), _n(img.resize(n.astype(np.float32), (256, w // 2))), img.resize(rg.astype(np.float32), (256, w // 2))


def gilt():
    """Worn gold leaf on the dark lip of the moon gate: u runs along the ring (0.8 m), v across the band"""
    h, w = 64, 512
    f1, f2, f3 = (img.noise(512, c, sd, 5)[:h * 8:8] if c < 0 else img.noise(512, c, sd, 5)[:h, :w] for c, sd in ((9, 131), (34, 132), (90, 133)))
    y = np.abs((np.arange(h) + .5) / h - .5)[:, None] * 2
    keep = img.smooth(-.16, .14, f1 * .55 + f2 * .60 + f3 * .55 + .15 - .22 * y ** 3)
    leaf = img.mix(_lin(.40, .215, .060), _lin(.72, .455, .160), img.smooth(-.4, .5, f2 + f3 * .8)) * np.clip(1 + f3 * .3, .5, 1.3)[..., None]
    base = _lin(.055, .050, .052) * np.clip(1 + f2 * .6, .4, 1.6)[..., None]
    c = img.mix(base, leaf, keep)
    n = img.normal_from_height(keep * .0009 + f3 * .0004, w / .8)
    r = np.clip(.62 - .34 * keep + f2 * .12, .12, .9)
    return np.clip(c, 0, 1).astype(np.float32), n, r.astype(np.float32)


def culm():
    """Bamboo stem: 4 joints per picture"""
    h, w = 256, 64
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    f = img.noise(256, 9, 111, 5)[:, :w]
    y = (Y / h * 4) % 1
    ring = np.exp(-((y - .5) / .025) ** 2)
    pale = np.exp(-((y - .57) / .05) ** 2)
    c = img.mix(_lin(.085, .125, .040), _lin(.16, .165, .06), img.smooth(-.2, .5, f))
    c = c * (1 - .35 * ring)[..., None] + pale[..., None] * _lin(.10, .11, .09)
    n = img.normal_from_height(ring * .004 + f * .0004, 256 / 1.3)
    return np.clip(c, 0, 1), n, np.clip(.34 + ring * .3 + f * .1, .1, 1).astype(np.float32)


def falls():
    """Running water for card material: a dark clear sheet with white threads (colour) and its torn edges (mask). Repeats from top to
    bottom; three ribbons side by side"""
    from scipy.ndimage import gaussian_filter
    s = 256
    fine, mid, wide, spot = img.noise(s, (2, 64), 121, 3), img.noise(s, (2, 22), 122, 3), img.noise(s, (2, 7), 123, 2), img.noise(s, (7, 30), 124, 3)
    X = np.broadcast_to(((np.arange(s) + .5) / s).astype(np.float32), (s, s))
    t = np.clip(.36 + fine * .75 + mid * .75 + wide * .40 + spot * .25, 0, 1)
    w = np.clip(gaussian_filter(t, (1.2, .5), mode='wrap') ** 1.6, 0, 1)
    v = _lin(.045, .068, .104) * (1 - w[..., None]) + _lin(.50, .58, .68) * w[..., None]
    side = np.full((s, s), 9.0, np.float32)
    for a, b in ((0, .5), (.5, .8), (.8, 1)):
        k = np.minimum(X - a, b - X)
        side = np.where((X >= a) & (X < b), np.minimum(k, 9), side)
    edge = .028 + .040 * np.clip(img.noise(s, (3, 5), 125, 2) + .4, 0, 1.4) + .020 * mid
    gap = mid * .8 + fine * .5 + .30 * wide
    m = np.minimum((side - edge) * 26 + .5, 1.05 - 3.6 * np.maximum(gap - .22 - side * 1.6, 0))
    m = gaussian_filter(np.clip(m, 0, 1), (1.6, .6), mode='wrap')
    return np.clip(v, 0, 1).astype(np.float32), m.astype(np.float32)


def small(base='sub/hollow/'):
    """Writes banner, culm and falls"""
    size = 0
    a, n, r = banner()
    size += img.save_jpg(os.path.join(mat.OUT, base + 'banner_a.jpg'), img.to_srgb(a), 80, 2)
    size += img.save_jpg(os.path.join(mat.OUT, base + 'banner_n.jpg'), np.dstack([n[..., :2] * .5 + .5, r]), 74, 0)
    a, n, r = gilt()
    size += img.save_jpg(os.path.join(mat.OUT, base + 'gilt_a.jpg'), img.to_srgb(a), 82, 2)
    size += img.save_jpg(os.path.join(mat.OUT, base + 'gilt_n.jpg'), np.dstack([n[..., :2] * .5 + .5, r]), 78, 0)
    a, n, r = culm()
    size += img.save_jpg(os.path.join(mat.OUT, base + 'culm_a.jpg'), img.to_srgb(a), 80, 2)
    size += img.save_jpg(os.path.join(mat.OUT, base + 'culm_n.jpg'), np.dstack([n[..., :2] * .5 + .5, r]), 76, 0)
    a, m = falls()
    size += img.save_jpg(os.path.join(mat.OUT, base + 'falls_a.jpg'), img.to_srgb(a), 76, 2)
    size += img.save_jpg(os.path.join(mat.OUT, base + 'falls_n.jpg'), np.dstack([m, np.full_like(m, .9), np.full_like(m, .35)]), 55, 2)
    print('[tex] banner, culm, falls %d KB' % (size // 1024), flush=True)


def windows(el0, el1, green, plum, base='sub/hollow/'):
    """What the four lattice windows of the garden wall show: crags in the mist, bamboo, a twig in blossom, a far lantern and the depth of
    the wall. Upper half: south face (west and east window), lower half: north face. green, plum = cells of the two atlases"""
    from scipy.ndimage import map_coordinates
    load = lambda n: np.asarray(Image.open(os.path.join(mat.OUT, base + n + '.jpg')).convert('RGB'), np.float32) / 255
    pano, ga, pa, pn = load('sky'), load('green_n')[..., 0], load('plum_a'), load('plum_n')[..., 0]
    s = 256
    Y, X = np.mgrid[0:s, 0:s].astype(np.float32)
    X, Y = (X + .5) / s * 2 - 1, 1 - (Y + .5) / s * 2
    out = np.zeros((2 * s, 2 * s, 3), np.float32)

    def paste(a, cell, size, x, y, turn):
        """part of an atlas, turned and put with its middle at (x, y) of a window; returns a picture of the window's size"""
        n = a.shape[0]
        q = a[int((1 - cell[3]) * n):int((1 - cell[1]) * n), int(cell[0] * n):int(cell[2] * n)]
        im = Image.fromarray((np.clip(q, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).rotate(turn, Image.BICUBIC, expand=True)
        w = Image.new(im.mode, (s, s))
        w.paste(im, (int((x + 1) / 2 * s - im.width / 2), int((1 - y) / 2 * s - im.height / 2)))
        return np.asarray(w, np.float32) / 255
    for i, (az, r, c) in enumerate(((-29, 0, 0), (29, 0, 1), (-140, 1, 1), (140, 1, 0))):       # seen from the north the east window is on the left
        rng = np.random.default_rng(60 + i)
        u, v = ((az + X * 11) / 360 % 1) * pano.shape[1], (el1 - 3.3 - Y * 11) / (el1 - el0) * pano.shape[0]
        p = np.stack([map_coordinates(pano[..., k], [v, u], order=1, mode='grid-wrap') for k in range(3)], -1)
        p = unshow(np.clip(p, 0, 1)) * .9
        x, y, k = rng.uniform(-.5, .5), rng.uniform(-.15, .1), .075                             # lantern far away
        d = np.hypot(X - x, (Y - y) * .8)
        p = p + np.exp(-(d / .25) ** 2)[..., None] * _lin(.16, .065, .02)
        p = img.mix(p, _lin(1.0, .50, .18), img.smooth(k, k * .55, d))
        ink = np.zeros((s, s), np.float32)
        for j in range(4):
            x0, lean = rng.uniform(-.85, .85), rng.uniform(-.22, .22)
            stroke(ink, [((x0 + lean * t + 1) / 2 * s, (1 - (-1.05 + 2.1 * t)) / 2 * s) for t in (0, .3, .6, 1)], 3.0, 2.0)
            for _ in range(4):
                t = rng.uniform(.25, 1)
                ink = np.maximum(ink, paste(ga, green['bamboo'], int(rng.integers(66, 118)), x0 + lean * t + rng.uniform(-.2, .2), -1.05 + 2.1 * t - .1, rng.uniform(-40, 40)))
        p = img.mix(p, p * .16 + _lin(.006, .012, .013), ink * .92)
        cell, size, x, y, turn = plum[['spray', 'wide', 'weep', 'dense'][i]], int(rng.integers(150, 190)), rng.choice([-.55, .55]), .52, rng.uniform(0, 360)
        w = paste(pn, cell, size, x, y, turn)
        p = img.mix(p, np.power(paste(pa, cell, size, x, y, turn), 2.2) * _lin(.52, .36, .46), img.smooth(.35, .65, w))
        P = np.stack([X, Y], -1) * .534                  # metres; the wall is half a metre thick
        grain = 1 + .25 * img.noise(s, 14, 64 + i, 2)
        shade = np.ones((s, s), np.float32)
        for a in (0, 180, 45, 135, 90, 225, 315, 270):
            n = np.array([math.cos(math.radians(a)), math.sin(math.radians(a))], np.float32)
            d = .480 - P @ n
            w = .034 + .012 * max(0.0, float(n[1])) + .022 * max(0.0, float(-n[1]))
            shade = np.minimum(shade, 1 - .45 * np.exp(-np.maximum(d - w, 0) / .045))
            k = float(np.clip(-n[1] * 1.25, 0, 1))
            col = _lin(.026, .029, .042) * (1 - k) + (_lin(.20, .235, .33) if i < 2 else _lin(.075, .072, .085)) * k        # the moon reaches the sills of the south face
            m = img.smooth(w + .002, w - .002, d)
            p = img.mix(p * 1.0, col * grain[..., None], m)
            shade = np.where(m > .5, 1, shade)
        p = p * shade[..., None]
        out[r * s:(r + 1) * s, c * s:(c + 1) * s] = p
    n = img.save_jpg(os.path.join(mat.OUT, base + 'pane_a.jpg'), img.to_srgb(np.clip(out, 0, 1)), 66, 2)
    img.save_jpg(os.path.join(mat.OUT, base + 'pane_n.jpg'), np.tile(_lin(.5, .5, .7), (32, 32, 1)), 60, 0)
    print('[tex] windows %d KB' % (n // 1024), flush=True)


# ------------------------------------------------------------------

def build(names=None, force=False, cache=None):
    """Write the sets that are missing or whose recipe changed."""
    cache = cache or os.path.join(os.environ.get('FF_TMP', '/tmp'), 'hollow_tex.json')
    old = json.load(open(cache)) if os.path.exists(cache) else {}
    size = 0
    for k in names or SETS:
        fn, qa, qn, half = SETS[k]
        sig = hashlib.md5((inspect.getsource(fn) + str((qa, qn, 3, half))).encode()).hexdigest()
        p = os.path.join(mat.OUT, B + k)
        if force or old.get(k) != sig or not os.path.exists(p + '_a.jpg'):
            a, n, r = fn()
            if k not in ('carve', 'paper'):              # grain below the size of a texel only costs bytes
                from scipy.ndimage import gaussian_filter
                n = gaussian_filter(n, (.55, .55, 0), mode='wrap')
                n = n / np.linalg.norm(n, axis=-1, keepdims=True)
                r = gaussian_filter(r, .9, mode='wrap')
            if half:
                k2 = n.shape[0] // 2
                n, r = _n(img.resize(n, k2)), img.resize(r, k2)
            img.save_set(p, a, n, r, qa, qn)
            old[k] = sig
            json.dump(old, open(cache, 'w'))
        z = os.path.getsize(p + '_a.jpg') + os.path.getsize(p + '_n.jpg')
        size += z
        print('[tex] %-8s %4d KB' % (k, z // 1024), flush=True)
    print('[tex] together %d KB' % (size // 1024), flush=True)
    return size
