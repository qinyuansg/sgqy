"""
Measure sounds and draw them, for people (and tools) that cannot listen.

    python3 look.py out.png a.wav b.mp3 ...        one row per sound: waveform, level in dB, log-frequency spectrogram, figures
    python3 look.py - a.wav ...                    figures only

Figures: peak dBFS, loudness (K-weighted, LUFS over the loud part), what is left on a phone speaker (loudness lost when
everything below 250 Hz is removed), spectral centroid, and the time the level needs to fall by 20 dB.
"""
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import signal

SR = 44100


def read(path, sr=SR, ch=1):
    """Any audio file as float32, mono (n,) or (n, 2)."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(sr), '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)


def db(v, floor=-120.0):
    return np.maximum(20 * np.log10(np.maximum(np.abs(v), 1e-9)), floor)


def kweight(x, sr=SR):
    """ITU-R BS.1770 weighting, derived for any sample rate."""
    def shelf(f0, g, q):
        a = 10 ** (g / 40)
        w = 2 * np.pi * f0 / sr
        c, al = np.cos(w), np.sin(w) / (2 * q)
        b = [a * ((a + 1) + (a - 1) * c + 2 * a ** .5 * al), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - 2 * a ** .5 * al)]
        d = [(a + 1) - (a - 1) * c + 2 * a ** .5 * al, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - 2 * a ** .5 * al]
        return np.array(b) / d[0], np.array(d) / d[0]
    b, a = shelf(1681.97, 4.0, 0.7072)
    x = signal.lfilter(b, a, x, axis=0)
    b, a = signal.butter(2, 38.1, 'hp', fs=sr)
    return signal.lfilter(b, a, x, axis=0)


def lufs(x, sr=SR, gate=True):
    """Integrated loudness; for short sounds the 400 ms blocks are padded so that a click is judged like a meter would."""
    y = kweight(x, sr)
    if y.ndim == 1:
        y = y[:, None]
    n, h = int(.4 * sr), int(.1 * sr)
    if len(y) < n:
        y = np.vstack([y, np.zeros((n - len(y), y.shape[1]))])
    e = np.array([np.sum(np.mean(y[i:i + n] ** 2, axis=0)) for i in range(0, len(y) - n + 1, h)])
    if gate:
        e = e[e > 10 ** ((-70 + .691) / 10)] if np.any(e > 10 ** ((-70 + .691) / 10)) else e
        r = np.mean(e) * 0.1
        e = e[e >= r]
    return -.691 + 10 * np.log10(max(np.mean(e), 1e-12))


def loudest(x, sr=SR, win=.05):
    """Highest loudness in a short window: how loud a one-shot feels."""
    y = kweight(x, sr)
    if y.ndim > 1:
        y = np.sqrt(np.sum(y ** 2, axis=1))
    n = max(1, int(win * sr))
    c = np.cumsum(np.concatenate([[0], np.concatenate([y, np.zeros(n)]) ** 2]))
    return -.691 + 10 * np.log10(max(np.max(c[n:] - c[:-n]) / n, 1e-12))


def phone(x, sr=SR):
    """The sound as a phone speaker plays it: nothing useful below 250 Hz."""
    return signal.sosfilt(signal.butter(4, 250, 'hp', fs=sr, output='sos'), x, axis=0)


def fall(x, sr=SR, drop=20):
    """Seconds from the peak until the level stays `drop` dB below it."""
    n = max(1, int(.01 * sr))
    e = db(np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')))
    i = int(np.argmax(e))
    k = np.nonzero(e[i:] > e[i] - drop)[0]
    return (k[-1] if len(k) else 0) / sr


def centroid(x, sr=SR):
    s = np.abs(np.fft.rfft(x)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / sr)
    return float(np.sum(f * s) / max(np.sum(s), 1e-20))


def figures(x, sr=SR):
    m = x if x.ndim == 1 else x.mean(axis=1)
    return dict(sec=len(m) / sr, peak=float(db(np.max(np.abs(x)))), loud=loudest(m, sr), lufs=lufs(x, sr),
                lost=loudest(m, sr) - loudest(phone(m, sr), sr), cen=centroid(m, sr), t20=fall(m, sr))


_MAP = np.array([[4, 4, 12], [30, 12, 70], [95, 20, 110], [170, 44, 90], [230, 95, 45], [250, 175, 60], [252, 252, 210]], float)


def colours(v):
    v = np.clip(v, 0, 1) * (len(_MAP) - 1)
    i = np.minimum(v.astype(int), len(_MAP) - 2)
    f = (v - i)[..., None]
    return (_MAP[i] * (1 - f) + _MAP[i + 1] * f).astype(np.uint8)


def spectro(x, w, h, sr=SR, f0=40.0, f1=18000.0, rng=85.0):
    nf, nz = (2048, 4096) if len(x) > sr * .6 else (768, 4096)
    win = np.hanning(nf)
    pad = np.concatenate([np.zeros(nf // 2), x, np.zeros(nf)])
    pos = (np.arange(w) * len(x) / w).astype(int)
    cols = np.array([np.abs(np.fft.rfft(pad[i:i + nf] * win, nz)) for i in pos]).T
    fr = np.geomspace(f1, f0, h)
    k = fr / (sr / nz)
    k0 = np.minimum(k.astype(int), cols.shape[0] - 2)
    t = (k - k0)[:, None]
    s = db(cols[k0] * (1 - t) + cols[k0 + 1] * t)
    return colours((s - s.max() + rng) / rng)


def row(name, x, sr=SR, w=900, h=170):
    m = x if x.ndim == 1 else x.mean(axis=1)
    im = Image.new('RGB', (w + 330, h + 18), (16, 16, 20))
    d = ImageDraw.Draw(im)
    f = figures(x, sr)
    d.text((4, 3), '%s   %.2f s  peak %.1f  loudest %.1f  lufs %.1f  phone -%.1f dB  centroid %d Hz  t20 %.0f ms' % (
        name, f['sec'], f['peak'], f['loud'], f['lufs'], f['lost'], f['cen'], f['t20'] * 1000), fill=(235, 235, 235))
    # left: waveform over envelope (dB, 60 dB range)
    n = 320
    e = np.array_split(m, n)
    mid = 18 + h // 4
    for i, c in enumerate(e):
        if len(c):
            d.line([(4 + i, mid - c.max() * h / 4), (4 + i, mid - c.min() * h / 4)], fill=(120, 190, 235))
            v = db(np.sqrt(np.mean(c ** 2)) * 1.414)
            y = 18 + h - (max(v, -60) + 60) / 60 * (h / 2 - 4)
            d.line([(4 + i, 18 + h), (4 + i, y)], fill=(200, 150, 80))
    im.paste(Image.fromarray(spectro(m, w, h, sr)), (328, 18))
    for fr in (100, 250, 1000, 4000, 10000):
        y = 18 + h * np.log(18000 / fr) / np.log(18000 / 40)
        d.line([(328, y), (334, y)], fill=(255, 255, 255))
        d.text((337, y - 6), str(fr), fill=(210, 210, 210))
    for t in np.arange(0, len(m) / sr, 10 ** np.floor(np.log10(len(m) / sr)) / (1 if len(m) / sr / 10 ** np.floor(np.log10(len(m) / sr)) > 4 else 2)):
        xx = 328 + t * sr / len(m) * w
        d.line([(xx, 18 + h - 6), (xx, 18 + h)], fill=(255, 255, 255))
        d.text((xx + 2, 18 + h - 13), ('%.3g' % t), fill=(210, 210, 210))
    return im


def sheet(path, items, **k):
    rows = [row(n, x, **k) for n, x in items]
    im = Image.new('RGB', (max(r.width for r in rows), sum(r.height + 4 for r in rows)))
    y = 0
    for r in rows:
        im.paste(r, (0, y))
        y += r.height + 4
    im.save(path)


if __name__ == '__main__':
    out, files = sys.argv[1], sys.argv[2:]
    items = [(p.split('/')[-1], read(p)) for p in files]
    print('%-26s %6s %6s %7s %6s %6s %7s %6s' % ('sound', 'sec', 'peak', 'loudest', 'lufs', 'phone', 'centr', 't20'))
    for n, x in items:
        f = figures(x)
        print('%-26s %6.2f %6.1f %7.1f %6.1f %6.1f %7d %6.0f' % (n, f['sec'], f['peak'], f['loud'], f['lufs'], -f['lost'], f['cen'], f['t20'] * 1000))
    if out != '-':
        sheet(out, items)
