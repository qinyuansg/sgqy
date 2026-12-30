"""
Building blocks for physical sound models. Everything is mono float64 at 44.1 kHz unless said otherwise.

Conventions: `r` is a numpy Generator (every sound gets its own seed, so a rebuild gives the same files),
times are seconds, frequencies Hz, decays are T60 (time to fall by 60 dB).
"""
import os
import subprocess
import wave

import numpy as np
from scipy import signal

SR = 44100
NYQ = SR / 2


def N(sec):
    return int(round(sec * SR))


def axis(sec):
    return np.arange(N(sec)) / SR


def zeros(sec):
    return np.zeros(N(sec))


def add(y, x, at=0.0, g=1.0):
    """Mix x into y, starting at `at` seconds; what sticks out is cut off."""
    i = N(at)
    a, b = max(0, -i), min(len(x), len(y) - i)
    if b > a:
        y[i + a:i + b] += g * x[a:b]
    return y


def lin(d):
    return 10.0 ** (d / 20)


def norm(x, peak=1.0):
    return x * (peak / max(np.max(np.abs(x)), 1e-12))


def rms1(x):
    return x / max(np.sqrt(np.mean(x ** 2)), 1e-12)


# ---------------------------------------------------------------- filters

def _sos(kind, f, o):
    f = np.clip(np.asarray(f, float), 5, NYQ * .985)
    return signal.butter(o, f, kind, fs=SR, output='sos')


def lp(x, f, o=2):
    return signal.sosfilt(_sos('lp', f, o), x, axis=0)


def hp(x, f, o=2):
    return signal.sosfilt(_sos('hp', f, o), x, axis=0)


def bp(x, lo, hi, o=2):
    return signal.sosfilt(_sos('bp', (lo, min(hi, NYQ * .98)), o), x, axis=0)


def _biquad(x, b, a):
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def shelf(x, f, gain, high=True):
    """First-order-ish shelf, gain in dB above (or below) f."""
    a, w = 10 ** (gain / 40), 2 * np.pi * f / SR
    c, s = np.cos(w), np.sin(w) / 2 * 2 ** .5
    k, h = 2 * a ** .5 * s, 1 if high else -1
    b = [a * ((a + 1) + h * (a - 1) * c + k), -2 * h * a * ((a - 1) + h * (a + 1) * c), a * ((a + 1) + h * (a - 1) * c - k)]
    d = [(a + 1) - h * (a - 1) * c + k, 2 * h * ((a - 1) - h * (a + 1) * c), (a + 1) - h * (a - 1) * c - k]
    return _biquad(x, b, d)


def reso(x, f, q):
    """Two-pole resonance with unit peak gain."""
    w = 2 * np.pi * min(f, NYQ * .97) / SR
    al = np.sin(w) / (2 * q)
    return _biquad(x, [al, 0, -al], [1 + al, -2 * np.cos(w), 1 - al])


def colour(r, sec, mag, block=1024):
    """
    Noise with a spectrum that moves: mag(f, t) gives the wanted magnitude (f column, t row).
    This is how wind, water, jets and cloth are made: their energy band follows the speed of the flow.
    """
    n = N(sec)
    hop = block // 4
    pad = np.concatenate([np.zeros(block), r.standard_normal(n + block), np.zeros(2 * block)])
    win = np.hanning(block + 1)[:-1]
    f = np.fft.rfftfreq(block, 1 / SR)[:, None]
    k = (len(pad) - block) // hop
    idx = np.arange(block)[:, None] + hop * np.arange(k)[None, :]
    t = np.clip((hop * np.arange(k) - block / 2) / SR, 0, sec)[None, :]
    s = np.fft.rfft(pad[idx] * win[:, None], axis=0) * mag(f, t)
    fr = np.fft.irfft(s, block, axis=0) * win[:, None]
    y = np.zeros(len(pad))
    for i in range(k):
        y[i * hop:i * hop + block] += fr[:, i]
    return y[block:block + n] / 1.5


def hump(f, c, w):
    """Log-normal band around c, w octaves wide (one sigma)."""
    return np.exp(-.5 * (np.log2(np.maximum(f, 1) / c) / w) ** 2)


# -------------------------------------------------------------- envelopes

def decay(sec, t60, rise=0.0):
    t = axis(sec)
    e = np.exp(-6.908 * t / t60)
    if rise > 0:
        e *= 1 - np.exp(-t / rise * 3)
    return e


def swell(sec, peak, up=2.0, down=2.0):
    """0 -> 1 -> 0 with the top at `peak` (0..1 of the length)."""
    u = np.linspace(0, 1, N(sec))
    a = np.clip(u / max(peak, 1e-6), 0, 1)
    b = np.clip((1 - u) / max(1 - peak, 1e-6), 0, 1)
    return np.sin(a * np.pi / 2) ** up * np.sin(b * np.pi / 2) ** down


def drift(r, sec, rate, lo=0.0, hi=1.0):
    """Smooth random curve between lo and hi with about `rate` turns per second."""
    m = max(4, int(sec * rate) + 4)
    p = r.random(m)
    x = np.linspace(0, m - 3, N(sec)) + 1
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return lo + (hi - lo) * (p[i] * (1 - f) + p[np.minimum(i + 1, m - 1)] * f)


def edges(x, a=.0005, b=.01):
    x = x.copy()
    i, j = N(a), N(b)
    if i:
        x[:i] *= np.linspace(0, 1, i)
    if j:
        x[-j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    return x


# ---------------------------------------------------------------- sources

def modal(sec, f, a, t60, r=None, rise=0.0, bend=0.0):
    """Ringing body: partials f with amplitudes a and decays t60. bend > 0: pitch starts that much higher and settles."""
    y = zeros(sec)
    f, a, t60 = np.broadcast_arrays(np.atleast_1d(np.asarray(f, float)), a, t60)
    for i in range(len(f)):
        if f[i] > NYQ * .92 or a[i] == 0:
            continue
        n = min(len(y), N(t60[i] * 1.3) + 8)
        t = np.arange(n) / SR
        ph = 2 * np.pi * f[i] * (t + (bend * .02 * (1 - np.exp(-t / .02)) if bend else 0))
        s = np.sin(ph + (r.uniform(0, 2 * np.pi) if r is not None else 0)) * np.exp(-6.908 * t / t60[i])
        if rise:
            s *= 1 - np.exp(-3 * t / rise)
        y[:n] += a[i] * s
    return y


def contact(f, tau):
    """Spectrum of a half-sine force pulse of length tau: short and hard excites high partials, long and soft does not."""
    x = 2 * np.asarray(f, float) * tau
    return np.abs(np.cos(np.pi * x / 2) / np.where(np.abs(1 - x * x) < 1e-3, 1e-3, 1 - x * x)) * (1 / (1 + (x / 6) ** 2))


def thump(sec, f, t60, lift=1.6, tl=.012):
    """Soft low blow: pitch drops from f*(1+lift) to f."""
    t = axis(sec)
    return np.sin(2 * np.pi * f * (t + lift * tl * (1 - np.exp(-t / tl)))) * np.exp(-6.908 * t / t60) * (1 - np.exp(-t / .0008))


def burst(r, sec, lo, hi, t60, rise=.0002, o=1):
    """Band of noise that dies away."""
    return bp(r.standard_normal(N(sec)), lo, hi, o) * decay(sec, t60, rise)


def shock(sec, tp, b=1.6):
    """Friedlander blast wave: sudden pressure step, positive phase tp seconds long, then a shallow suction."""
    t = axis(sec)
    return (1 - t / tp) * np.exp(-b * t / tp)


def pings(sec, at, f, t60, a, r, chirp=0.0):
    """Many tiny damped oscillators: grains, chips, drops. chirp > 0 lets the pitch rise (bubbles)."""
    y = zeros(sec)
    at, f, t60, a = np.broadcast_arrays(np.atleast_1d(np.asarray(at, float)), f, t60, a)
    for i in range(len(at)):
        n = N(min(t60[i] * 1.1, .5)) + 4
        k = N(at[i])
        n = min(n, len(y) - k)
        if n <= 4 or k < 0 or f[i] > NYQ * .9:
            continue
        t = np.arange(n) / SR
        w = 2 * np.pi * f[i] * (t + chirp * t * t / (2 * t60[i]))
        y[k:k + n] += a[i] * np.sin(w + r.uniform(0, 6.283)) * np.exp(-6.908 * t / t60[i]) * np.minimum(1, t / .0002)
    return y


def crackle(r, sec, rate, lo, hi, t60=(.002, .008), power=1.4, env=None, top=30):
    """
    Fractures of paper, snow, twigs, embers: clicks at random times whose energies follow a power law
    (many faint, few strong), each colouring a short resonance between lo and hi.
    """
    n = r.poisson(rate * sec)
    y = zeros(sec)
    if not n:
        return y
    at = r.random(n) * sec
    a = np.minimum((1 - r.random(n)) ** (-1 / power), top) / 6
    if env is not None:
        a = a * np.interp(at / sec, np.linspace(0, 1, len(env)), env)
    f = np.exp(r.uniform(np.log(lo), np.log(hi), n))
    d = np.exp(r.uniform(np.log(t60[0]), np.log(t60[1]), n))
    y += pings(sec, at, f, d, a, r)
    # the click itself: one or two samples wide, softened by the band limits
    imp = np.zeros(len(y))
    k = np.minimum((at * SR).astype(int), len(y) - 1)
    np.add.at(imp, k, a * r.choice([-1, 1], n))
    return y + 1.5 * bp(imp, lo, hi, 1)


def bubbles(r, sec, rate, rmin=.0008, rmax=.007, power=2.2, env=None, rise=.12, big=.95, ring=.55):
    """
    Water: air bubbles ring at 3.26/radius (Minnaert), small ones far more often than big ones. Near the surface they
    lose energy faster than deep ones (ring < 1). big: how much louder large bubbles are.
    """
    n = r.poisson(rate * sec)
    if not n:
        return zeros(sec)
    u = r.random(n)
    k = 1 - power
    rad = (rmin ** k + u * (rmax ** k - rmin ** k)) ** (1 / k)
    f = 3.26 / rad * r.uniform(.95, 1.05, n)
    t60 = ring * 6.908 / (np.pi * f * (.0136 + .00045 * np.sqrt(f)) + .5)        # radiation, thermal and viscous losses
    a = (rad / rmax) ** big * np.exp(r.normal(0, .6, n))
    at = r.random(n) * sec
    if env is not None:
        a = a * np.interp(at / sec, np.linspace(0, 1, len(env)), env)
    return pings(sec, at, f, np.minimum(t60, .12), a, r, chirp=rise)


# ------------------------------------------------ microphone, room, master

def sat(x, drive=1.0):
    """Soft saturation of tape and preamplifiers; also gives low sounds harmonics a phone can play."""
    return np.tanh(x * drive) / np.tanh(drive)


def mic(x, low=70, high=15500, air=0.0, drive=0.0):
    """What a condenser microphone and its preamplifier leave of the sound."""
    x = hp(x, low, 2)
    x = lp(x, high, 3)
    if air:
        x = shelf(x, 5200, air)
    if drive:
        x = sat(norm(x), drive)
    return x


def ground(x, dist=2.0, src=1.4, ear=1.6, refl=.6, cut=4000):
    """Adds the reflection from the floor, which every real outdoor recording has."""
    d0 = np.hypot(dist, src - ear)
    d1 = np.hypot(dist, src + ear)
    y = np.concatenate([x, np.zeros(N(.03))])
    add(y, lp(x, cut, 1), (d1 - d0) / 343, refl * d0 / d1)
    return y


def early(x, r, size=6.0, amount=.25, cut=5000, n=9):
    """A few scattered reflections from nearby walls and posts; size = metres to the nearest ones."""
    y = np.concatenate([x, np.zeros(N(size * 5 / 343))])
    d = lp(x, cut, 1)
    for i in range(n):
        path = size * (1 + 3.6 * (i + r.random()) / n)
        add(y, d if i % 2 else lp(d, cut * .6, 1), path / 343, amount * r.choice([-1, 1]) * r.uniform(.6, 1) * size / path)
    return y


def trim(x, floor=-58, tail=.03, keep=0.0):
    """Cut silence from the end, never earlier than `keep` seconds, and fade the last bit."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(441) / 441, 'same'))
    k = np.nonzero(e > np.max(e) * lin(floor))[0]
    n = min(len(x), max(N(keep), (k[-1] if len(k) else 0) + N(tail)))
    return edges(x[:n], 0, min(tail, n / SR * .4))


def finish(x, peak=-3.0, floor=-58, tail=.03, keep=0.0, start=.0003):
    if len(x) < N(1.4):
        floor = max(floor, -43)                                           # below that the court's reverb covers a short sound
    x = trim(np.asarray(x, float), floor, tail, keep)
    x = edges(x, start, 0)
    return norm(x, lin(peak))


def onsets(x, gap=.09, rise=9.0, floor=-34.0):
    """Moments (s) at which something new happens in a longer clip: the level jumps by `rise` dB within a few ms."""
    h = N(.002)
    n = len(x) // h
    e = np.sqrt(np.add.reduceat(x[:n * h] ** 2, np.arange(0, n * h, h)) / h) + 1e-6
    d = 20 * np.log10(e / e.max())
    out = []
    for k in range(N(.06) // h, n - 4):
        now = d[k:k + 3].max()
        before = 10 * np.log10(np.mean(10 ** (d[k - 10:k - 1] / 10)))
        if now > floor and now - before > rise and (not out or (k - out[-1]) * h > N(gap)):
            out.append(k)
    return [round(k * h / SR - .001, 3) for k in out]


def loop(x, sec, fade=1.0):
    """Turn a longer take into a seamless loop of exactly `sec` seconds: its end melts into its own beginning."""
    n, m = N(sec), N(fade)
    y = x[:n].copy()
    u = np.linspace(0, np.pi / 2, m)
    w = (np.sin(u), np.cos(u)) if x.ndim == 1 else (np.sin(u)[:, None], np.cos(u)[:, None])
    y[:m] = y[:m] * w[0] + x[n:n + m] * w[1]
    return y


def wrap(x, margin):
    """Repeat the end before the start and the start after the end, so a loop survives any decoder delay."""
    m = N(margin)
    k = int(np.ceil(m / len(x)))
    big = np.concatenate([x] * (2 * k + 1))
    a = k * len(x) - m
    return big[a:a + len(x) + 2 * m]


# ------------------------------------------------------------------- files

def wav(path, x, sr=SR):
    x = np.asarray(x)
    d = (np.clip(x, -1, 1) * 32767).round().astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setparams((1 if x.ndim == 1 else x.shape[1], 2, sr, len(x), 'NONE', ''))
        w.writeframes(d.tobytes())


def kit_wav(path, sr=SR, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', 'aresample=resampler=soxr:precision=28', '-f', 'f32le', '-ac', str(ch), '-ar', str(sr), '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').astype(np.float64)
    return x if ch == 1 else x.reshape(-1, ch)


def mp3(x, kbps, sr=SR, out=None, low=None):
    """
    Constant bit rate, no tags and no gapless header: every decoder then adds the same delay to every clip,
    and the game measures that delay once with a calibration click (see audio.js).
    """
    x = np.asarray(x, dtype='<f4')
    ch = 1 if x.ndim == 1 else x.shape[1]
    cmd = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-']
    if sr != SR:
        cmd += ['-af', 'aresample=resampler=soxr:precision=28', '-ar', str(sr)]
    cmd += ['-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, '-compression_level', '0', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1']
    if ch == 2:
        cmd += ['-joint_stereo', '1']
    if low:
        cmd += ['-cutoff', str(low)]
    data = subprocess.run(cmd + ['-f', 'mp3', '-'], input=x.tobytes(), capture_output=True, check=True).stdout
    if out:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'wb') as f:
            f.write(data)
    return data


# --------------------------------------------------- the user's kit and the list of sounds

KIT = {'path': ''}
_kit = {}


def kit(name, speed=1.0):
    """A sound of the Foldfire kit (mono), optionally a little faster or slower."""
    if name not in _kit:
        _kit[name] = kit_wav(os.path.join(KIT['path'], name + '.wav'))
    x = _kit[name]
    if speed != 1:
        x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
    return x.copy()


SOUNDS = {}


def sound(name, n=1, kbps=64, sr=SR, loop=0.0, hard=0.0, parts=False):
    """
    Register a sound: n variations made by f(r, i). hard: this layer is used when the caller's volume (the force of
    the blow) is at least that much. loop: seconds of the seamless loop (the function returns exactly that length).
    parts: a row of separate noises (True: the latches of a reload, found by onsets()) or the course of a long rustle (moments
    in s); the game varies pitch and level of every part, so that few takes are enough. Not for things that ring.
    """
    def reg(f):
        SOUNDS.setdefault(name, []).append(dict(f=f, n=n, kbps=kbps, sr=sr, loop=loop, hard=hard, parts=parts))
        return f
    return reg
