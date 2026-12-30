"""Takes the blue out of the three older courts, not the colour: skies pale as bone, brass and silver, same light, same mountains.

    python regrade.py [court|foundry|hollow ...]      writes minigame/sub/<id>/sky.jpg

The painted skies of the second edition are read from the history of the repository (commit FROM), so this can be run again with other numbers at any time.
What the game needs to match (haze, light of the sky, a factor for the baked light) stands in minigame/js/looks.js.
"""
import io, math, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
GAME = os.path.dirname(os.path.dirname(HERE))
FROM = '77f35bd'

lin = lambda s: np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= 0.0031308, l * 12.92, 1.055 * np.maximum(l, 0) ** (1 / 2.4) - 0.055)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def original(id):
    d = subprocess.run(['git', '-C', HERE, 'show', '%s:shardfall/minigame/sub/%s/sky.jpg' % (FROM, id)], stdout=subprocess.PIPE, check=True).stdout
    return np.asarray(Image.open(io.BytesIO(d)).convert('RGB'), np.float32) / 255


def noise(h, w, cy, cx, seed):
    """Smooth noise that closes around the circle, -1..1"""
    out = np.zeros((h, w), np.float32)
    rng = np.random.default_rng(seed)
    a = 1.0
    for o in range(5):
        g = rng.normal(size=(cy + 3, cx)).astype(np.float32)
        y, x = np.meshgrid(np.linspace(1, cy + 1, h), np.arange(w) / w * cx, indexing='ij')
        g = np.concatenate([g, g[:, :3]], 1)
        out += a * map_coordinates(g, [y, x], order=3, mode='nearest')
        a *= 0.5
        cy, cx = cy * 2, cx * 2
    return out / 2.2


def view(a, el0, el1, sun):
    """Azimuth from the sun and height of every pixel, degrees; angle to the sun."""
    h, w = a.shape[:2]
    az, el = np.meshgrid((np.arange(w) + 0.5) / w * 2 * np.pi, np.radians(el1 - (np.arange(h) + 0.5) / h * (el1 - el0)))
    d = np.stack([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], -1)
    s = np.array(sun) / np.linalg.norm(sun)
    return np.degrees(el), np.degrees(np.arccos(np.clip(d @ s, -1, 1)))


def tone(l, stops):
    """Lightness 0..1 (display) -> colour: a strip of a few fixed colours"""
    x = np.array([s[0] for s in stops])
    return np.stack([np.interp(l, x, [s[1][i] for s in stops]) for i in range(3)], -1)


def court(a):
    """Bone-white sky with thin high cloud, mountains of cold ash. Cold is a grey without colour here, never a blue."""
    el, t = view(a, -26, 62, (0.8383, 0.499, -0.2196))
    h, w = el.shape
    L = srgb(lin(a) @ np.array([0.2126, 0.7152, 0.0722], np.float32))
    air = smooth(0.06, 0.30, a[..., 2] - a[..., 0]) * smooth(-2, 6, el)                 # what was blue
    air = gaussian_filter(air, 2.0, mode=('nearest', 'wrap'))
    cloud = noise(h, w, 9, 7, 3) * 0.6 + 0.5 * noise(h, w, 26, 10, 4)
    pale = 0.735 + 0.13 * np.exp(-(t / 26) ** 1.4) + 0.045 * np.clip(cloud, -1, 1.5) * smooth(4, 26, el) - 0.055 * smooth(18, 62, el)
    old = 0.80 + (L - 0.80) * 0.55                                                      # what is left of the old white clouds: hardly more than a thickness of the air
    l = L * (1 - air) + pale * air
    high = smooth(17, 30, el)
    l = l * (1 - high) + (0.72 * (pale + 0.10 * (old - 0.80)) + 0.28 * old) * high
    # the peaks stand in more air: darkest tones lifted
    l = 0.20 + 0.80 * l
    c = tone(l, [(0, (.17, .165, .155)), (0.35, (.36, .352, .335)), (0.6, (.615, .60, .572)), (0.8, (.825, .806, .765)), (0.92, (.935, .918, .875)), (1, (1, .99, .955))])
    return c


def foundry(a):
    """Brass dust: the clouds are only a brighter layer of it, the cliffs lose their orange and stand in haze."""
    el, t = view(a, -12, 66, (0.65764, 0.59785, 0.45835))
    h, w = el.shape
    L = srgb(lin(a) @ np.array([0.2126, 0.7152, 0.0722], np.float32))
    warm = smooth(0.02, 0.16, a[..., 0] - a[..., 2])                                     # rock, sand and houses
    warm = gaussian_filter(warm, 1.0, mode=('nearest', 'wrap')) * smooth(31, 27, el)
    layer = noise(h, w, 10, 6, 8) * 0.6 + 0.5 * noise(h, w, 30, 9, 9)
    soft = gaussian_filter(L, (10, 16), mode=('nearest', 'wrap'))
    sky = 0.775 + 0.17 * np.exp(-(t / 24) ** 1.3) + 0.07 * np.exp(-np.clip(el, 0, 90) / 14) - 0.11 * smooth(12, 64, el) + 0.035 * np.clip(layer, -1, 1.5) + 0.13 * (soft - 0.66)
    c = tone(np.clip(sky, 0, 1), [(0.4, (.42, .33, .215)), (0.6, (.625, .52, .365)), (0.75, (.785, .69, .525)), (0.88, (.895, .82, .675)), (1, (.99, .95, .85))])
    # stone: half of its colour, and dust between it and the eye
    m = L[..., None] + (a - L[..., None]) * np.array([0.62, 0.62, 0.62])
    m = m * np.array([0.99, 0.985, 0.98])
    dust = 0.24 + 0.16 * smooth(8, 0, el)
    haze = np.array([.80, .69, .515])
    m = m * (1 - dust[..., None]) + haze * dust[..., None]
    return c * (1 - warm[..., None]) + m * warm[..., None]


def hollow(a):
    """A night of silver: every colour goes, the moon keeps a breath of bone."""
    el, t = view(a, -9, 61, (-0.2219, 0.515, -0.828))
    L = srgb(lin(a) @ np.array([0.33, 0.52, 0.15], np.float32))
    l = 0.095 + (L - 0.10) * (1.06 - 0.20 * smooth(0.45, 0.9, L))
    l = l + 0.04 * np.exp(-(t / 17) ** 1.2) * smooth(0.8, 0.5, l)
    # the disc itself: the only warm thing in the old sky
    disc = smooth(-0.02, 0.05, a[..., 0] - a[..., 2]) * (view(a, -9, 61, (-0.2419, 0.3839, -0.9028))[1] < 4)
    l = l + (0.80 + (L - 0.76) * 0.9 - l) * gaussian_filter(disc, 0.8)
    return tone(l, [(0, (.030, .029, .028)), (0.15, (.142, .140, .136)), (0.3, (.292, .289, .281)), (0.5, (.50, .494, .479)), (0.75, (.77, .755, .72)), (0.9, (.93, .912, .868))])


QUALITY = {'court': 80, 'foundry': 80, 'hollow': 82}
if __name__ == '__main__':
    for id in sys.argv[1:] or ['court', 'foundry', 'hollow']:
        a = original(id)
        n = a.shape
        b = np.clip(globals()[id](a), 0, 1)
        im = Image.fromarray((b * 255 + 0.5 + np.random.default_rng(1).normal(0, 0.35, b.shape[:2] + (1,))).clip(0, 255).astype(np.uint8))
        p = os.path.join(GAME, 'minigame', 'sub', id, 'sky.jpg')
        im.save(p, quality=QUALITY[id], subsampling=2, optimize=True, progressive=False)
        q = b[::4, ::4].reshape(-1, 3)
        print('%s: %d x %d, %.0f KB, blue in %.2f %% of it' % (id, n[1], n[0], os.path.getsize(p) / 1024, 100 * (q[:, 2] > q[:, 0] + 0.02).mean()))
