"""Image toolkit for tile sets. Arrays are float32 (H, W, 3) or (H, W), colours linear, row 0 = top of the image.

A material's pictures: <name>_a.jpg = sRGB albedo, <name>_n.jpg = normal x, normal y (OpenGL), roughness.
"""
import os
import numpy as np
from PIL import Image


def to_lin(s):
    s = np.asarray(s, np.float32)
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4).astype(np.float32)


def to_srgb(l):
    l = np.clip(np.asarray(l, np.float32), 0, 1)
    return np.where(l <= 0.0031308, l * 12.92, 1.055 * np.power(l, 1 / 2.4) - 0.055).astype(np.float32)


def hexc(h):
    """'#c23a22' or 0xc23a22 -> linear rgb"""
    if isinstance(h, str):
        h = int(h.lstrip('#'), 16)
    return to_lin(np.array([(h >> 16 & 255), (h >> 8 & 255), h & 255], np.float32) / 255)


def load(path, size=None, color=True):
    """Colour picture -> linear floats; color=False keeps the stored values (normals, masks)."""
    im = Image.open(path)
    if im.mode in ('I;16', 'I;16B', 'I'):
        a = np.asarray(im, np.float32) / 65535.0
        if size:
            a = resize(a, size)
        return a
    im = im.convert('RGB' if color or im.mode not in ('L',) else 'L')
    if size:
        s = (size, size) if np.isscalar(size) else (size[1], size[0])
        a = np.asarray(im, np.float32) / 255
        a = to_lin(a) if color else a
        return resize(a, (s[1], s[0]))
    a = np.asarray(im, np.float32) / 255
    return to_lin(a) if color else a


def resize(a, size):
    """Area-averaging reduction (or smooth enlargement) to (H, W) or a square size."""
    h, w = (size, size) if np.isscalar(size) else size
    if a.shape[0] == h and a.shape[1] == w:
        return a
    f = Image.BOX if a.shape[0] >= 2 * h and a.shape[0] % h == 0 and a.shape[1] % w == 0 else Image.LANCZOS
    ch = [a] if a.ndim == 2 else [a[..., i] for i in range(a.shape[2])]
    out = [np.asarray(Image.fromarray(np.asarray(c, np.float32), 'F').resize((w, h), f), np.float32) for c in ch]
    return out[0] if a.ndim == 2 else np.stack(out, -1)


# ------------------------------------------------------------------ noise (all tileable)

def noise(size, cells, seed=0, octaves=5, gain=0.5, lac=2):
    """Tileable gradient noise, roughly -1..1. cells = features across the tile (int or (y, x))."""
    h, w = (size, size) if np.isscalar(size) else size
    cy, cx = (cells, cells) if np.isscalar(cells) else cells
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        rng = np.random.default_rng(seed * 7919 + o)
        ang = rng.random((cy, cx)) * 2 * np.pi
        gx, gy = np.cos(ang), np.sin(ang)
        y = (np.arange(h) + 0.5) / h * cy
        x = (np.arange(w) + 0.5) / w * cx
        yi, xi = np.floor(y).astype(int), np.floor(x).astype(int)
        fy, fx = (y - yi)[:, None], (x - xi)[None, :]
        u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)

        def g(a, b, dy, dx):
            iy, ix = (yi + a) % cy, (xi + b) % cx
            return gx[iy][:, ix] * dx + gy[iy][:, ix] * dy
        n = (g(0, 0, fy, fx) * (1 - u) + g(0, 1, fy, fx - 1) * u) * (1 - v) + (g(1, 0, fy - 1, fx) * (1 - u) + g(1, 1, fy - 1, fx - 1) * u) * v
        out += (amp * n * 1.5).astype(np.float32)
        tot += amp
        amp *= gain
        cy, cx = cy * lac, cx * lac
        if cy > h or cx > w:
            break
    return out / tot


def worley(size, cells, seed=0, k=1):
    """Tileable cell noise: distance to the k-th nearest point (0..~1, in cell units)."""
    h, w = (size, size) if np.isscalar(size) else size
    rng = np.random.default_rng(seed)
    py, px = rng.random((cells, cells)), rng.random((cells, cells))
    y, x = (np.arange(h) + 0.5) / h * cells, (np.arange(w) + 0.5) / w * cells
    yi, xi = np.floor(y).astype(int), np.floor(x).astype(int)
    d = []
    for a in range(-1, 2):
        for b in range(-1, 2):
            iy, ix = (yi + a) % cells, (xi + b) % cells
            dy = (yi + a)[:, None] + py[iy][:, ix] - y[:, None]
            dx = (xi + b)[None, :] + px[iy][:, ix] - x[None, :]
            d.append(np.sqrt(dx * dx + dy * dy))
    d = np.sort(np.stack(d), 0)
    return d[k - 1].astype(np.float32)


# ------------------------------------------------------------------ operators

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    if t.ndim == 2 and (np.ndim(a) == 3 or np.ndim(b) == 3 or np.shape(a) == (3,) or np.shape(b) == (3,)):
        t = t[..., None]
    return np.asarray(a, np.float32) * (1 - t) + np.asarray(b, np.float32) * t


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def recolor(a, mean, sat=None, con=1.0):
    """Give an albedo a new average colour (linear rgb) while keeping its detail; con = contrast of the detail."""
    m = a.reshape(-1, 3).mean(0)
    l = lum(a) / max(lum(m[None, None])[0, 0], 1e-4)
    c = a / np.maximum(m, 1e-4)
    if sat is not None:
        c = mix(l[..., None], c, sat)
    c = np.power(np.maximum(c, 1e-3), con)
    c /= c.reshape(-1, 3).mean(0)
    return np.clip(c * np.asarray(mean, np.float32), 0, 1)


def normal_from_height(h, strength):
    """Tileable height (metres) -> tangent normal; strength = texels per metre."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)          # +y is up in the image
    return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(np.float32)


def dec_n(rgb):
    """Stored 0..1 normal map -> unit vectors"""
    n = rgb[..., :3] * 2 - 1
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-5)


def add_n(a, b, k=1.0):
    """Detail b on top of a (reoriented, simple)"""
    n = np.stack([a[..., 0] + b[..., 0] * k, a[..., 1] + b[..., 1] * k, a[..., 2]], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def scale_n(a, k):
    n = np.stack([a[..., 0] * k, a[..., 1] * k, a[..., 2]], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def blur(a, r):
    """Tileable gaussian blur, r in texels"""
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a, (r, r) + (0,) * (a.ndim - 2), mode='wrap')


# ------------------------------------------------------------------ files

def save_jpg(path, a, q=84, sub=2):
    """a = display values 0..1. sub: 0 keeps full colour resolution (normals), 2 halves it (albedo)."""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    u = np.clip(np.asarray(a) * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(u).save(path, quality=q, subsampling=sub, optimize=True, progressive=False)
    return os.path.getsize(path)


def save_png(path, a):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    Image.fromarray(np.clip(np.asarray(a) * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, optimize=True)


def save_set(base, albedo, normal, rough, qa=82, qn=86):
    """Write <base>_a.jpg and <base>_n.jpg. albedo linear, normal unit vectors, rough 0..1. Returns bytes."""
    n = np.stack([normal[..., 0] * 0.5 + 0.5, normal[..., 1] * 0.5 + 0.5, np.clip(rough, 0, 1)], -1)
    return save_jpg(base + '_a.jpg', to_srgb(albedo), qa, 2) + save_jpg(base + '_n.jpg', n, qn, 0)


def scan(ph_tex, size=512, crop=1.0, ao=0.6, rot=0):
    """Poly Haven texture dict -> (albedo linear, normal, rough, height) at the given size.
    crop < 1 uses only the upper-left part (no longer tileable: use only where the tile border is hidden)."""
    a = load(ph_tex['diff'])
    n = load(ph_tex['nor'], color=False)
    if 'arm' in ph_tex:
        arm = load(ph_tex['arm'], color=False)
        o, r = arm[..., 0], arm[..., 1]
    else:
        r = load(ph_tex['rough'], color=False)
        r = r if r.ndim == 2 else r[..., 0]
        o = np.ones_like(r)
    h = load(ph_tex['disp'], color=False) if 'disp' in ph_tex else np.zeros_like(r)
    h = h if h.ndim == 2 else h[..., 0]
    if crop < 1:
        k = int(a.shape[0] * crop)
        a, n, r, o, h = (x[:int(x.shape[0] * crop), :int(x.shape[1] * crop)] for x in (a, n, r, o, h))
    a, r, o, h = resize(a, size), resize(r, size), resize(o, size), resize(h, size)
    n = resize(n[..., :3] * 2 - 1, size)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-5)
    if rot:
        a, r, o, h = (np.rot90(x, rot).copy() for x in (a, r, o, h))
        n = np.rot90(n, rot).copy()
        for _ in range(rot % 4):
            n = np.stack([-n[..., 1], n[..., 0], n[..., 2]], -1)
    a = a * mix(1.0, o, ao)[..., None]
    return np.clip(a, 0, 1).astype(np.float32), n.astype(np.float32), r.astype(np.float32), h.astype(np.float32)


# ------------------------------------------------------------------ display transform (same curve as the game)

def aces(x):
    x = np.maximum(x, 0)
    return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def display(lin, exposure=1.0):
    """Scene radiance -> display values 0..1, as the game's shaders do it"""
    return np.power(aces(np.asarray(lin, np.float32) * exposure), 1 / 2.2).astype(np.float32)
