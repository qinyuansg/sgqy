#!/usr/bin/env python3
"""
Builds the pictures of the main package (minigame/art) for the menus:

  key<n>_*.jpg   the concept paintings, scaled, graded a little and compressed
  icon_ink.png   one atlas with paper grain, brush strokes, seals, ornaments and the courier emblems

The loader fetches files in alphabetical order and never repeats or mipmaps names that start with "icon" or "key",
so these names also decide that the atlas and the title painting arrive first.

  python3 tools/ui/build_art.py --paintings <folder with 01_*.png ... 08_*.png> [--only atlas|keys]

Needs numpy, scipy and Pillow. The regions of the atlas are written to minigame/js/ui_atlas.js, so ui.js never
has to know pixel positions. Everything here is deterministic: the same input gives the same files.
"""
import argparse
import glob
import io
import json
import os

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..', '..', 'minigame'))

# name -> (painting number, width, jpeg quality, saturation, contrast)
KEYS = {
    'key1_title': ('01', 1280, 71, 1.00, 1.02),
    'key2_court': ('02', 1152, 68, 1.00, 1.00),
    'key3_foundry': ('03', 1152, 66, 0.98, 1.00),
    'key4_hollow': ('04', 1152, 67, 0.98, 1.00),
    'key5_duo': ('05', 1152, 74, 1.00, 1.03),
    'key7_echo': ('07', 1152, 69, 1.00, 1.02),
    'key8_fan': ('08', 1088, 65, 0.98, 1.00),
}


FIRST = ('key1_title', 'key5_duo')         # stay in the main package, the others go to sub/keys


def no_blue(im, amount=1.0):
    """The world of this edition has no blue: skies turn to bone, shadows to ash, night to silver. Red, gold, skin and blossom stay as they were painted."""
    a = np.asarray(im, np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    l = a @ np.array([0.30, 0.55, 0.15], np.float32)
    cold = np.clip((b - np.maximum(r * 0.985, g * 0.985)) / 0.10, 0, 1)                      # blue and violet
    pink = np.clip((r - g) / 0.16, 0, 1) * np.clip((r - b + 0.10) / 0.10, 0, 1)              # blossom keeps its red
    k = ndi.gaussian_filter(np.clip(cold * (1 - pink) + 0.55 * np.clip((b - r) / 0.12, 0, 1), 0, 1), 1.1) * amount
    x = np.array([0, 0.25, 0.5, 0.75, 1.0])
    ash = np.stack([np.interp(l, x, v) for v in ((0.035, 0.262, 0.522, 0.782, 1.0), (0.030, 0.242, 0.486, 0.740, 0.972), (0.027, 0.230, 0.462, 0.706, 0.940))], -1)
    out = a * (1 - k[..., None]) + ash * k[..., None]
    out[..., 2] = np.minimum(out[..., 2], np.maximum(out[..., 0], out[..., 1]) * (1.0 + 0.10 * (1 - amount)))
    out = out * np.array([1.0, 0.985, 0.945])                                               # and a little of the late sun over everything
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))


def build_keys(folder, out):
    total = 0
    for name, (num, w, q, sat, con) in KEYS.items():
        src = glob.glob(os.path.join(folder, num + '_*.png'))
        if not src:
            raise SystemExit('painting %s_*.png not found in %s' % (num, folder))
        im = Image.open(src[0]).convert('RGB')
        im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
        im = no_blue(im)
        im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(sat)).enhance(con)
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, optimize=True, subsampling=2)
        with open(os.path.join(out if name in FIRST else os.path.join(GAME, 'sub', 'keys'), name + '.jpg'), 'wb') as f:
            f.write(buf.getvalue())
        total += buf.tell()
        print('  %-12s %dx%d  %d KB' % (name, im.width, im.height, buf.tell() // 1024))
    return total


# ---------------------------------------------------------------- noise tools

def band(shape, lo, hi, rng):
    """Periodic noise whose wavelengths lie between lo and hi pixels, scaled to 0..1."""
    h, w = shape
    f = np.fft.fft2(rng.standard_normal((h, w)))
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None, :]
    r = np.hypot(fx, fy)
    keep = np.exp(-(r * lo / 1.2) ** 4) * (1 - np.exp(-(r * hi) ** 4))
    n = np.real(np.fft.ifft2(f * keep))
    n = n / (n.std() + 1e-9)
    return np.clip(0.5 + n * 0.22, 0, 1)


def streaks(h, w, along, across, rng):
    """Noise stretched along x: the tracks of single brush hairs."""
    n = rng.standard_normal((h, w))
    n = ndi.gaussian_filter1d(n, along, axis=1, mode='nearest')
    n = ndi.gaussian_filter1d(n, across, axis=0, mode='nearest')
    n = (n - n.mean()) / (n.std() + 1e-9)
    return np.clip(0.5 + n * 0.25, 0, 1)


def wave(n, length, rng):
    """Smooth random curve of n samples around 0 with the given wavelength."""
    k = ndi.gaussian_filter1d(rng.standard_normal(n + 400), length)[200:200 + n]
    return k / (np.abs(k).max() + 1e-9)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the parts

def paper_tile(n, rng):
    """R = fibres and fine grain, G = blotches used to roughen edges. Tiles seamlessly."""
    ss = 2
    fib = np.zeros((n * ss, n * ss), np.float32)
    im = Image.new('L', (n * ss * 3, n * ss * 3), 0)
    d = ImageDraw.Draw(im)
    for i in range(300):
        x, y = rng.uniform(0, n * ss, 2)
        a, length, bend = rng.uniform(0, np.pi), rng.uniform(14, 60) * ss, rng.uniform(-0.9, 0.9)
        pts = []
        for k in range(9):
            t = k / 8 - 0.5
            pts.append((x + np.cos(a + bend * t) * length * t, y + np.sin(a + bend * t) * length * t))
        v = int(rng.uniform(60, 255))
        for ox in (0, 1, 2):
            for oy in (0, 1, 2):
                d.line([(px + ox * n * ss, py + oy * n * ss) for px, py in pts], fill=v, width=1 if i % 4 else 2)
    fib = np.asarray(im, np.float32)[n * ss:2 * n * ss, n * ss:2 * n * ss] / 255
    fib = fib.reshape(n, ss, n, ss).mean((1, 3))
    sign = np.where(band((n, n), 20, 60, rng) > 0.5, 1.0, -1.0)
    fine, mid = band((n, n), 2.2, 6, rng), band((n, n), 24, 128, rng)
    g = 0.5 + (fine - 0.5) * 0.34 + (mid - 0.5) * 0.34 + fib * sign * 0.16
    blot = 0.62 * band((n, n), 14, 48, rng) + 0.38 * band((n, n), 5, 12, rng)
    r = np.round(np.clip(g, 0, 1) * 255 / 6) * 6            # few levels: the file stays small
    b = np.round(np.clip((blot - 0.5) * 1.5 + 0.5, 0, 1) * 255 / 10) * 10
    return np.dstack([r, b, np.full((n, n), 128.0)]).clip(0, 255).astype(np.uint8)


def stroke(w, h, rng, dry=0.55, body=0.36, start=0.05, tail=0.35, wobble=0.05, pool=0.10):
    """A single pull of a flat brush from left to right. dry = how much paper shows through towards the end."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = x / w, (y - h / 2) / h
    top = -body * (1 + 0.16 * wave(w, w * 0.05, rng)) + wobble * wave(w, w * 0.12, rng)
    bot = body * (1 + 0.16 * wave(w, w * 0.05, rng)) + wobble * wave(w, w * 0.12, rng)
    # ragged ends: every hair starts and stops at its own place
    hair = streaks(h, 64, 1, 0.8, rng)[:, 0] * 0.6 + streaks(h, 64, 1, 3.0, rng)[:, 0] * 0.4
    s0 = start * (0.25 + 1.5 * hair) + 0.5 * start * (np.abs(v[:, 0]) / body) ** 3
    s1 = 1 - tail * 0.55 * (0.05 + 1.5 * (1 - hair)) - 0.4 * tail * (np.abs(v[:, 0]) / body) ** 3
    px = 1.6
    edge = np.minimum((v - top[None, :]) * h, (bot[None, :] - v) * h) / px
    ends = np.minimum((u - s0[:, None]) * w, (s1[:, None] - u) * w) / (px * 2.4)
    a = np.clip(np.minimum(edge, ends) * 0.5 + 0.5, 0, 1)
    # ink runs out: hairs lift off one after the other
    st = 0.62 * streaks(h, w, 46, 0.7, rng) + 0.38 * streaks(h, w, 14, 1.3, rng)
    lack = dry * sstep(1 - tail * 2.2, 1.02, u) * 1.15 + dry * 0.10
    a *= sstep(lack - 0.10, lack + 0.12, st)
    # wet ink gathers at the rim
    tone = 1 - pool * sstep(1.0, 6.0, edge) * (0.55 + 0.9 * (streaks(h, w, 30, 1.5, rng) - 0.2))
    return np.clip(a * tone, 0, 1)


def seal(n, rng, inner=0.0, round_=False, wear=0.55, margin=0.06, rad=0.13):
    """Stamped cinnabar: uneven rim, small voids where the paste did not take. inner > 0 makes a frame of that width."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    px, py = (x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5
    hx = 0.5 - margin
    if round_:
        d = np.hypot(px, py) - hx
    else:
        qx, qy = np.abs(px) - hx + rad, np.abs(py) - hx + rad
        d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad
    rim = band((n, n), 12, 60, rng) - 0.5
    d2 = d + rim * 0.034
    a = sstep(0.007, -0.007, d2)
    if inner:
        a *= sstep(-inner - 0.007, -inner + 0.007, d2 + (band((n, n), 10, 50, rng) - 0.5) * 0.024)
    # a few islands where the paste did not take, and fine pinholes inside them
    isle, pin = band((n, n), 16, 70, rng), band((n, n), 3, 8, rng)
    a *= 1 - wear * sstep(0.74, 0.90, 0.62 * isle + 0.38 * pin + 0.06)
    a *= 0.88 + 0.12 * sstep(0.25, 0.6, band((n, n), 14, 60, rng))
    return np.clip(a, 0, 1)


def wash(w, h, rng):
    """Diluted ink that has dried on paper: soft, a little darker at the rim."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    px, py = (x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1
    n = band((h, w), 60, 240, rng) - 0.5
    r = (np.abs(px) ** 2.4 + np.abs(py) ** 2.4) ** (1 / 2.4) + n * 0.16
    a = sstep(0.98, 0.18, r)
    return np.clip(a, 0, 1)


def poly_mask(size, polys, ss=6):
    """polys: list of (tone 0..1, [(x, y) ...]) in a 200 x 200 field; later ones cover earlier ones, tone 0 cuts holes."""
    s = size * ss / 200.0
    im = Image.new('L', (size * ss, size * ss), 0)
    d = ImageDraw.Draw(im)
    for tone, pts in polys:
        d.polygon([(px * s, py * s) for px, py in pts], fill=int(round(tone * 255)))
    a = np.asarray(im, np.float32) / 255
    return a.reshape(size, ss, size, ss).mean((1, 3))


def mirror(polys, shade=0.0):
    return [(max(0.0, t - shade) if t else 0.0, [(200 - x, y) for x, y in p]) for t, p in polys]


def ibis():
    """White ibis mask from the front, folded from one sheet: crest of blades, eye slits, long beak."""
    half = [
        (0.70, [(22, 52), (66, 104), (76, 82)]),
        (0.84, [(46, 24), (72, 86), (88, 70)]),
        (0.62, [(46, 24), (88, 70), (84, 62)]),
        (0.98, [(100, 62), (76, 78), (62, 104), (80, 100), (100, 92)]),
        (0.80, [(62, 104), (72, 128), (90, 124), (100, 92), (80, 100)]),
        (0.90, [(72, 128), (100, 196), (100, 92), (90, 124)]),
        (0.00, [(70, 106), (92, 113), (84, 119), (74, 114)]),
    ]
    mid = [(0.94, [(100, 4), (86, 66), (100, 62)]), (0.70, [(100, 4), (114, 66), (100, 62)])]
    seam = [(0.0, [(99.2, 92), (100.8, 92), (100.8, 178), (99.2, 178)])]
    return half + mirror(half, 0.16) + mid + seam


def tine(x0, y0, x1, y1, w0, w1):
    dx, dy = x1 - x0, y1 - y0
    k = (dx * dx + dy * dy) ** 0.5
    nx, ny = -dy / k, dx / k
    return [(x0 + nx * w0, y0 + ny * w0), (x1 + nx * w1, y1 + ny * w1), (x1 - nx * w1, y1 - ny * w1), (x0 - nx * w0, y0 - ny * w0)]


def hart():
    """Dark hart mask from the front: antlers, ears, narrow muzzle."""
    half = [
        (0.96, tine(88, 84, 66, 56, 5.2, 4.6)),
        (0.96, tine(66, 57, 42, 40, 4.6, 3.8)),
        (0.96, tine(42, 41, 28, 8, 3.8, 0.8)),
        (0.88, tine(66, 57, 66, 22, 4.0, 0.8)),
        (0.88, tine(47, 43, 18, 40, 3.4, 0.7)),
        (0.88, tine(82, 76, 92, 48, 3.6, 0.8)),
        (0.74, [(34, 92), (70, 92), (72, 108), (56, 108)]),
        (0.52, [(42, 95), (68, 97), (68, 105), (57, 105)]),
        (0.98, [(100, 80), (78, 86), (68, 104), (76, 128), (90, 118), (100, 96)]),
        (0.78, [(76, 128), (86, 164), (100, 150), (100, 96), (90, 118)]),
        (0.92, [(86, 164), (90, 186), (100, 192), (100, 150)]),
        (0.00, [(75, 110), (92, 118), (86, 123), (77, 118)]),
    ]
    seam = [(0.0, [(99.2, 96), (100.8, 96), (100.8, 150), (99.2, 150)])]
    return half + mirror(half, 0.16) + seam


def crane():
    """Folded paper crane in flight, seen a little from below."""
    return [
        (0.62, [(96, 118), (176, 62), (112, 132)]),            # tail
        (0.80, [(96, 118), (176, 62), (100, 104)]),
        (0.70, [(92, 112), (150, 10), (120, 116)]),            # far wing
        (0.98, [(88, 116), (72, 8), (124, 104)]),              # near wing
        (0.82, [(88, 116), (72, 8), (60, 84)]),
        (0.92, [(62, 104), (122, 100), (100, 144)]),           # body
        (0.74, [(122, 100), (100, 144), (130, 122)]),
        (0.90, [(72, 104), (24, 74), (32, 87), (84, 126)]),     # neck
        (0.72, [(24, 74), (4, 92), (32, 86)]),                 # head
    ]


def blossom(size, ss=6):
    """Plum blossom: five round petals and a ring of stamens, as a line drawing."""
    n = size * ss
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    c, k = n / 2, n / 200.0
    for i in range(5):
        a = -np.pi / 2 + i * 2 * np.pi / 5
        px, py = c + np.cos(a) * 48 * k, c + np.sin(a) * 48 * k
        d.ellipse([px - 38 * k, py - 38 * k, px + 38 * k, py + 38 * k], fill=255)
    for i in range(5):
        a = -np.pi / 2 + i * 2 * np.pi / 5
        px, py = c + np.cos(a) * 48 * k, c + np.sin(a) * 48 * k
        d.ellipse([px - 29 * k, py - 29 * k, px + 29 * k, py + 29 * k], fill=70)
    for i in range(10):
        a = -np.pi / 2 + i * np.pi / 5 + 0.1
        r = (34 if i % 2 else 44) * k
        ex, ey = c + np.cos(a) * r, c + np.sin(a) * r
        d.line([(c, c), (ex, ey)], fill=255, width=int(4 * k))
        d.ellipse([ex - 6 * k, ey - 6 * k, ex + 6 * k, ey + 6 * k], fill=255)
    d.ellipse([c - 9 * k, c - 9 * k, c + 9 * k, c + 9 * k], fill=255)
    a = np.asarray(im, np.float32) / 255
    return a.reshape(size, ss, size, ss).mean((1, 3))


def corner(size, ss=8):
    """Corner of a gilt mount: two hairlines that fold over each other."""
    n = size * ss
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    k = n / 64.0
    lw = int(round(1.5 * k))
    d.line([(3 * k, 64 * k), (3 * k, 16 * k), (16 * k, 3 * k), (64 * k, 3 * k)], fill=255, width=lw, joint='curve')
    d.line([(9 * k, 40 * k), (9 * k, 9 * k), (40 * k, 9 * k)], fill=170, width=lw)
    d.polygon([(13 * k, 13 * k), (24 * k, 13 * k), (13 * k, 24 * k)], fill=235)
    a = np.asarray(im, np.float32) / 255
    a = a.reshape(size, ss, size, ss).mean((1, 3))
    y, x = np.mgrid[0:size, 0:size] / size
    return a * sstep(1.0, 0.55, np.maximum(x, y))


def hairline(w, h):
    """A rule that fades out at both ends, with a small folded lozenge in the middle."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u = np.abs((x + 0.5) / w * 2 - 1)
    mid = (h - 1) / 2
    line = np.clip(1.4 - np.abs(y - mid), 0, 1) * sstep(1.0, 0.25, u) * (u > 14.0 / w * 2)
    dx, dy = np.abs(x + 0.5 - w / 2), np.abs(y - mid)
    loz = np.clip(9.0 - dx - dy * 1.15, 0, 1) * np.where(x + 0.5 < w / 2, 1.0, 0.62)
    return np.clip(line + loz, 0, 1)


def build_atlas(out):
    W, H = 1024, 640
    sheet = np.zeros((H, W, 4), np.uint8)
    sheet[..., :3] = 255
    reg = {}

    def put(name, x, y, a):
        h, w = a.shape
        assert x + w <= W and y + h <= H, name
        assert not sheet[y:y + h, x:x + w, 3].any(), name + ' overlaps'
        sheet[y:y + h, x:x + w, 3] = np.round(np.clip(a, 0, 1) * 255 / 5) * 5
        reg[name] = [x, y, w, h]

    # the grain tile carries a wrapped border, so bilinear lookups at its rim stay seamless
    n, g = 256, 2
    t = np.pad(paper_tile(n, np.random.default_rng(11)), ((g, g), (g, g), (0, 0)), mode='wrap')
    sheet[0:n + 2 * g, 0:n + 2 * g, :3] = t
    sheet[0:n + 2 * g, 0:n + 2 * g, 3] = 255
    reg['grain'] = [g, g, n, n]

    put('stroke', 264, 0, stroke(640, 72, np.random.default_rng(5), dry=0.66, body=0.36, start=0.035, tail=0.34))
    put('line', 264, 76, stroke(512, 26, np.random.default_rng(8), dry=0.62, body=0.27, start=0.03, tail=0.42, wobble=0.10))
    put('block', 264, 106, stroke(400, 104, np.random.default_rng(21), dry=0.40, body=0.42, start=0.030, tail=0.13, wobble=0.018, pool=0.07))
    put('plate', 668, 106, stroke(356, 60, np.random.default_rng(33), dry=0.30, body=0.40, start=0.035, tail=0.12, wobble=0.02, pool=0.05))
    put('seal', 264, 214, seal(120, np.random.default_rng(3)))
    put('sealf', 388, 214, seal(120, np.random.default_rng(4), inner=0.055))
    put('sealr', 512, 214, seal(120, np.random.default_rng(6), round_=True))
    put('wash', 668, 172, wash(256, 128, np.random.default_rng(9)))
    put('hair', 0, 264, hairline(256, 15))
    put('corner', 930, 172, corner(64))
    put('plum', 0, 284, blossom(112))
    put('ibis', 116, 338, poly_mask(200, ibis()))
    put('hart', 320, 338, poly_mask(200, hart()))
    put('crane', 524, 338, poly_mask(200, crane()))

    used = max(r[1] + r[3] for r in reg.values()) + 2
    sheet = sheet[:used]
    path = os.path.join(out, 'icon_ink.png')
    Image.fromarray(sheet, 'RGBA').save(path, optimize=True)
    js = ["'use strict';",
          '/** Regions of art/icon_ink.png as [x, y, w, h] in pixels. Written by tools/ui/build_art.py. */',
          'module.exports = {', '  file: \'art/icon_ink.png\', w: %d, h: %d,' % (W, sheet.shape[0]), '  r: {']
    names = list(reg)
    for i, k in enumerate(names):
        js.append('    %s: %s%s' % (k, json.dumps(reg[k]), ',' if i < len(names) - 1 else ''))
    js += ['  }', '};', '']
    with open(os.path.join(GAME, 'js', 'ui_atlas.js'), 'w') as f:
        f.write('\n'.join(js))
    size = os.path.getsize(path)
    print('  icon_ink       %dx%d  %d KB' % (W, sheet.shape[0], size // 1024))
    return size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--paintings')
    ap.add_argument('--only', choices=['atlas', 'keys'])
    o = ap.parse_args()
    out = os.path.join(GAME, 'art')
    os.makedirs(out, exist_ok=True)
    total = 0
    if o.only != 'atlas':
        if not o.paintings:
            raise SystemExit('--paintings <folder> is required for the key pictures')
        total += build_keys(o.paintings, out)
    if o.only != 'keys':
        total += build_atlas(out)
    print('  total %d KB' % (total // 1024))


if __name__ == '__main__':
    main()
