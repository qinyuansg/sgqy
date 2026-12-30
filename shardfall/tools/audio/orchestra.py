"""
The instruments of the score: things nobody can quite place. Strings bowed until they growl, a reed, a voice in no
language, metal and glass under a bow, skins, sticks and chains, and the hall all of them stand in.

Everything is built like the real object: the string is a digital waveguide with a bow that sticks and slips on it, voice
and reed are a pulsing source behind the resonances of a throat or a bore, metal is a set of slowly beating modes. Notes are
MIDI numbers and may lie between the keys. `r` is a numpy Generator, times are seconds.
"""
import numpy as np

from bodies import clink, drum, wood
from dsp import (N, SR, add, axis, bp, burst, colour, contact, decay, drift, edges, hp, hump, lin, lp, modal, norm, reso,
                 rms1, sat, shelf, swell, thump, zeros)


def hz(m):
    return 440 * 2 ** ((np.asarray(m, float) - 69) / 12)


# ------------------------------------------------------------- space and mixing

def hall(r, sec=4.6, t60=((125, 2.6), (250, 3.6), (500, 3.8), (1000, 3.3), (2000, 2.6), (4000, 1.7), (8000, .9)), pre=.032, near=.35, wide=.62, low=130):
    """
    Stereo impulse response of a colossal stone hall. Each band dies at its own pace, the echoes get denser with time, the
    lows arrive the same on both sides. near: share of the first distinct echoes. A sound of rms 1 comes back with rms 1.
    low: what lies deeper stays out of the hall, or every drum would stand in mud.
    """
    n = N(sec)
    t = np.arange(n) / SR
    late = np.zeros((n, 2))
    both = r.standard_normal(n)
    for f, d in t60:
        lo, hi = max(30, f / 2 ** .5), min(f * 2 ** .5, 15000)
        same = 1 - wide * (1 - np.clip(1.25 - np.log2(f / 63) * .4, 0, .95))
        for ch in (0, 1):
            x = np.sqrt(same) * both + np.sqrt(1 - same) * r.standard_normal(n)
            z = bp(x, lo, hi, 2)
            late[:, ch] += z / np.sqrt(np.mean(z ** 2)) * np.sqrt(f) * 10 ** (-3 * t / d) * np.sqrt(3 / f)
    up = np.clip((t - pre) / .09, 0, 1) ** 1.5                                # a big room answers late and swells up
    late *= up[:, None]
    first = np.zeros((n, 2))
    for k in range(26):
        at = pre * .5 + .105 * r.random() ** .8
        for ch in (0, 1):
            first[N(at + r.uniform(-.004, .004)), ch] += r.choice([-1, 1]) * r.uniform(.3, 1) * np.exp(-at / .06)
    first = lp(first, 5200, 1)
    late /= np.sqrt(np.sum(late ** 2) / 2)
    first /= np.sqrt(np.sum(first ** 2) / 2)
    y = late * np.sqrt(1 - near) + first * np.sqrt(near)
    y[-N(.4):] *= np.linspace(1, 0, N(.4))[:, None]
    return hp(y, low, 2)


def around(x, h):
    """x (loop, stereo) in the hall h: the end of the loop rings on into its beginning."""
    n = len(x)
    k = np.zeros((n, 2))
    for a in range(0, len(h), n):
        k[:len(h[a:a + n])] += h[a:a + n]
    H, X = np.fft.rfft(k, axis=0), np.fft.rfft(x, axis=0)
    # each side is fed mostly by its own half of the players
    X = np.stack([.8 * X[:, 0] + .2 * X[:, 1], .2 * X[:, 0] + .8 * X[:, 1]], 1)
    return np.fft.irfft(X * H, n, axis=0)


def through(x, h, sec=None):
    """A single sound x (mono or stereo) in the hall, with its tail."""
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    n = N(sec) if sec else len(x) + len(h)
    m = len(x) + len(h)
    y = np.fft.irfft(np.fft.rfft(x, m, axis=0) * np.fft.rfft(h, m, axis=0), m, axis=0)
    return y[:n]


class Loop:
    """A stem that runs in a circle: dry stage and send to the hall. What sticks out at the end begins again."""

    def __init__(self, sec):
        self.n = N(sec)
        self.dry, self.send = np.zeros((self.n, 2)), np.zeros((self.n, 2))

    def put(self, x, at, pan=0.0, g=1.0, wet=.5):
        """pan -1..1; g: level of the source; wet: how much of it is heard through the hall only."""
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            late = int(abs(pan) * .0005 * SR)                                 # the far ear hears it later
            l, q = np.cos(a) * 1.414, np.sin(a) * 1.414
            i = (N(at) + np.arange(len(x))) % self.n
            for ch, ga in ((0, l), (1, q)):
                j = (i + (late if (pan > 0) == (ch == 0) else 0)) % self.n
                np.add.at(self.dry[:, ch], j, x * g * ga * (1 - wet) ** .5)
                np.add.at(self.send[:, ch], j, x * g * ga * wet ** .5)
        else:
            i = (N(at) + np.arange(len(x))) % self.n
            for ch in (0, 1):
                np.add.at(self.dry[:, ch], i, x[:, ch] * g * (1 - wet) ** .5)
                np.add.at(self.send[:, ch], i, x[:, ch] * g * wet ** .5)

    def out(self, h, wet=1.0):
        return self.dry + wet * around(self.send, h)


def circle(f, x):
    """Apply a filter to a loop as if it had been running for ever."""
    n = len(x)
    k = min(n, N(2))
    return f(np.concatenate([x[-k:], x]))[k:]


def morph(x, mag, block=2048):
    """Filter that moves: mag(f, t) is the wanted magnitude (f column in Hz, t row in s)."""
    hop = block // 4
    pad = np.concatenate([np.zeros(block), x, np.zeros(2 * block)])
    win = np.hanning(block + 1)[:-1]
    f = np.fft.rfftfreq(block, 1 / SR)[:, None]
    k = (len(pad) - block) // hop
    idx = np.arange(block)[:, None] + hop * np.arange(k)[None, :]
    t = np.clip((hop * np.arange(k) - block / 2) / SR, 0, len(x) / SR)[None, :]
    fr = np.fft.irfft(np.fft.rfft(pad[idx] * win[:, None], axis=0) * mag(f, t), block, axis=0) * win[:, None]
    y = np.zeros(len(pad))
    for i in range(k):
        y[i * hop:i * hop + block] += fr[:, i]
    return y[block:block + len(x)] / 1.5


# ------------------------------------------------------------------- the bow

def bow(r, m, sec, press=.6, speed=.22, at=.13, up=.09, down=.12, shake=.10, dark=.55, accent=0.0):
    """
    A bowed string: two waves run to nut and bridge and back, the hair drags the string along until it slips. The attack
    scratches, the tone wanders, and with much pressure it breaks into a growl; none of that is painted on, it is what the
    model does. m: note, or list of (time, note) to glide through. at: where the bow touches (share of the length).
    """
    n = N(sec)
    t = axis(sec)
    if isinstance(m, (int, float)):
        m = [(0, m)]
    ts, ms = zip(*m)
    note = np.interp(t, ts, ms)
    wob = np.clip(t / .5, 0, 1) * np.sin(2 * np.pi * np.cumsum(4.7 + .7 * drift(r, sec, 1.5, -1, 1)) / SR)
    f = hz(note + shake * wob + .05 * drift(r, sec, 3, -1, 1))
    e = np.minimum(1, t / up) * np.minimum(1, np.maximum(0, sec - t) / down)
    e = e ** .7 * (.86 + .14 * drift(r, sec, 5, 0, 1)) * (1 + accent * np.exp(-t / .07))
    v = (speed * e * (1 + .03 * lp(r.standard_normal(n), 900, 1) * 8)).tolist()
    slope = np.clip(5 - 4 * press * (.93 + .14 * drift(r, sec, 7, 0, 1)) * (1 + .35 * accent * np.exp(-t / .05)), .6, 5).tolist()
    total = SR / f - 2.0 - .5 * 2                                              # loss filters delay the wave a little
    near = (total * at).tolist()
    far = (total * (1 - at)).tolist()
    size = int(max(total)) + 8
    A, B = [0.0] * size, [0.0] * size                                         # bow -> bridge -> bow, bow -> nut -> bow
    out = [0.0] * n
    z = 0.0
    w = 0
    a1 = dark                                                                 # one-pole loss at the bridge
    b0 = (1 - a1) * .965
    for i in range(n):
        d = w - near[i]
        if d < 0:
            d += size
        k = int(d)
        fr = d - k
        x = A[k] * (1 - fr) + A[k + 1 if k + 1 < size else 0] * fr
        z = b0 * x + a1 * z
        d = w - far[i]
        if d < 0:
            d += size
        k = int(d)
        fr = d - k
        y = B[k] * (1 - fr) + B[k + 1 if k + 1 < size else 0] * fr
        br, nu = -z, -.985 * y
        dv = v[i] - (br + nu)
        q = (dv * slope[i])
        q = (q if q > 0 else -q) + .75
        q = q * q
        q = 1 / (q * q)
        if q > 1:
            q = 1.0
        nv = dv * q
        B[w] = br + nv
        A[w] = nu + nv
        out[i] = x
        w += 1
        if w == size:
            w = 0
    y = np.array(out)
    return hp(y - y.mean(), 24, 1)


BODY = {'bass': ((42, 2.5, 1.0), (72, 3, 1.6), (98, 9, 1.0), (118, 8, .7), (203, 7, .8), (310, 6, .5), (480, 5, .35), (900, 3, .18), (1900, 2.5, .08)),
        'cello': ((98, 8, .7), (184, 9, .9), (222, 8, .8), (420, 6, .6), (620, 5, .4), (1150, 3, .25), (2300, 2.5, .15)),
        'viola': ((225, 8, .9), (360, 8, .8), (560, 6, .6), (840, 5, .5), (1500, 3, .35), (2700, 2.5, .25))}


def body(x, kind):
    y = .16 * lp(x, 3500, 1)
    for f, q, g in BODY[kind]:
        y = y + g * reso(x, f, q)
    return y


def strings(r, m, sec, kind='cello', players=3, press=.55, up=.25, down=.35, **k):
    """A small section; nobody starts, tunes and presses alike. Returns stereo."""
    y = np.zeros((N(sec + .12), 2))
    for p in range(players):
        d = r.uniform(-.07, .07)
        mm = m + d if isinstance(m, (int, float)) else [(a, b + d) for a, b in m]
        x = norm(rms1(body(bow(r, mm, sec, press * r.uniform(.92, 1.08), r.uniform(.19, .25), r.uniform(.09, .15), up * r.uniform(.8, 1.3), down, **k), kind)))
        a = (.75 * (2 * p / max(1, players - 1) - 1) + 1) * np.pi / 4 if players > 1 else np.pi / 4
        i = N(r.uniform(0, .035))
        y[i:i + len(x), 0] += x * np.cos(a)
        y[i:i + len(x), 1] += x * np.sin(a)
    return y / players ** .5


def horn(r, m, sec, peak=.6, players=2, rough=.5, top=1500, kind='bass'):
    """
    The low string that growls like a horn: bowed far too hard, and the harder it is bowed the more it opens its mouth.
    """
    x = strings(r, m, sec, kind, players, .62 + .22 * rough, .35, .4, shake=.05, dark=.48)
    n = len(x)
    t = np.arange(n) / SR
    sec = n / SR
    e = swell(sec, peak, 1.4, 1.5)[:n]
    e = np.pad(e, (0, n - len(e)))
    out = []
    for ch in (0, 1):
        purr = 1 - rough * .55 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(23 + 5 * drift(r, sec, 3, -1, 1)[:n]) / SR + ch * .7)) * e ** 2     # the player's throat
        y = sat(x[:, ch] * purr * (.6 + 2.6 * e), 1.3)
        cut = 130 + top * e ** 1.6
        y = morph(y, lambda f, tt: 1 / (1 + (f / np.interp(tt, t, cut)) ** 3) + .5 * hump(f, 420 * (1 + .25 * np.interp(tt, t, e)), .35) * np.interp(tt, t, e))
        out.append(y * (.12 + .88 * e))
    return norm(np.stack(out, 1))


# ------------------------------------------------------------- throat and reed

# formants: frequency, bandwidth, level dB of a low woman's voice
VOWEL = {'a': ((800, 1150, 2800, 3500, 4950), (120, 110, 140, 150, 170), (0, -4, -20, -36, -60)),
         'o': ((450, 800, 2830, 3500, 4950), (70, 80, 100, 130, 135), (0, -9, -16, -28, -55)),
         'u': ((325, 700, 2530, 3500, 4950), (50, 60, 170, 180, 200), (0, -12, -30, -40, -64)),
         'e': ((400, 1600, 2700, 3300, 4950), (60, 80, 120, 150, 200), (0, -24, -30, -35, -60)),
         'm': ((270, 950, 2200, 3300, 4700), (90, 200, 300, 350, 400), (0, -26, -38, -46, -64))}
REED = {'low': ((330, 640, 1250, 2300, 3600), (160, 170, 260, 500, 800), (0, -4, -15, -27, -40)),
        'open': ((480, 980, 1500, 2700, 3900), (170, 220, 320, 600, 900), (0, -3, -9, -21, -36))}


def _tube(f, shapes, w):
    """
    What the resonances of a throat, one behind the other, leave at the frequencies f while they move from shape to shape;
    w: list of weights over time.
    """
    F = np.exp(sum(wi[:, None] * np.log(np.array(s[0], float))[None] for s, wi in zip(shapes, w)))
    B = sum(wi[:, None] * np.array(s[1], float)[None] for s, wi in zip(shapes, w))
    y = np.ones_like(f)
    for i in range(F.shape[1]):
        y = y * F[:, i] ** 2 / np.sqrt((F[:, i] ** 2 - f ** 2) ** 2 + (B[:, i] * f) ** 2)
    return y


def line(r, notes, sec, vib, slide, attack, release):
    """
    What a singer or player means to do, every 1.5 ms: time, pitch, loudness, shapes with their weights over time.
    notes = [(start, length, note, shape, loudness[, note it is entered from])]; notes that touch are one breath. Vibrato comes
    late and never beats evenly, pitch slides from note to note. vib = rate, depth in semitones, s until it is full.
    """
    hop = 64
    m = N(sec) // hop + 2
    tt = np.arange(m) * hop / SR
    pitch, loud, since = np.zeros(m), np.zeros(m), np.full(m, 9.0)
    names = sorted({x[3] for x in notes})
    w = {k: np.zeros(m) for k in names}
    end, ease = -9, lambda u: .5 - .5 * np.cos(np.pi * np.clip(u, 0, 1))
    for j, q in enumerate(notes):
        s, d, note, shape, g = q[:5]
        a = tt >= s
        new = s > end + .05
        last = j + 1 == len(notes) or notes[j + 1][0] > s + d + .05
        glide = 1 - np.exp(-np.maximum(tt - s, 0) / (slide if d > .25 else .028))
        if new:                                                               # a new breath: come in from below
            start = q[5] if len(q) > 5 else note - r.uniform(.6, 1.4)
            pitch[a] = note + (start - note) * (1 - glide[a])
        else:
            pitch[a] = pitch[a] + (note - pitch[a]) * glide[a]
        if d > .3:
            since[a] = tt[a] - s
        arch = g * (.84 + .16 * np.sin(np.pi * np.clip((tt - s) / d, 0, 1)))
        if new:
            loud[a] = arch[a] * ease((tt[a] - s) / attack)
        else:
            u = ease((tt[a] - s) / .09)
            loud[a] = loud[a] * (1 - u) + arch[a] * u
        if last:
            loud[a] *= ease((s + d - tt[a]) / min(release, .8 * d))
        for k in names:
            w[k][a] += ((k == shape) - w[k][a]) * (1 - np.exp(-(tt[a] - s) / .10))
        end = s + d
    k0 = np.searchsorted(tt, notes[0][0])
    for k in names:
        w[k][:k0 + 1] = float(k == notes[0][3])
    pitch[:k0 + 1] = pitch[k0 + 1]
    tot = np.maximum(sum(w.values()), 1e-6)
    loud = np.convolve(loud, np.hanning(17) / np.hanning(17).sum(), 'same')
    slow = lambda rate, a: np.interp(tt, axis(sec), drift(r, sec, rate, -a, a))
    dep = vib[1] * np.clip((since - .15) / vib[2], 0, 1) ** 1.5 * (1 + slow(1.3, .3)) * (since < 8)
    ph = 2 * np.pi * np.cumsum(vib[0] * (1 + slow(2.2, .09))) * hop / SR
    pitch = pitch + dep * np.sin(ph) + slow(4, .07) + slow(17, .035) + slow(60, .02)
    amp = loud * (1 + .16 * np.sin(ph + .6) * dep / max(vib[1], 1e-6)) * (1 + slow(9, .08) + slow(45, .05))
    return tt, pitch, loud, amp, names, [w[k] / tot for k in names]


def sing(r, notes, sec, vib=(5.3, .42, .45), slide=.075, breath=.16, tilt=1.0, attack=.13, release=.35, effort=.6, table=VOWEL):
    """
    A voice (see line). The folds are a pulsing source that loses its highs the softer it is, the throat its filter, and air
    goes through the narrow gap in puffs.
    """
    n = N(sec)
    tt, pitch, loud, amp, names, ws = line(r, notes, sec, vib, slide, attack, release)
    f0 = hz(pitch)
    x, at = np.arange(n), np.arange(len(tt)) * 64
    up = lambda v: np.interp(x, at, v)
    phase = 2 * np.pi * np.cumsum(up(f0)) / SR
    shapes = [table[k] for k in names]
    y = np.zeros(n)
    press = np.clip(effort + .8 * (amp - .7), .05, 1.2)
    top = 11000
    for k in range(1, int(top / f0[loud > .001].min()) + 1):
        fk = f0 * k
        a = k ** -(.55 + tilt * (1.45 - press)) * _tube(fk, shapes, ws) * np.clip((top - fk) / 1500, 0, 1)
        y += up(a * amp) * np.sin(k * phase + r.uniform(0, 6.28))
    # breath: noise through the same resonances, let through once per cycle
    air, z = np.zeros(n), r.standard_normal(n)
    mean = [sum((wi * loud).sum() * np.array(s[j], float) for s, wi in zip(shapes, ws)) / max(loud.sum(), 1e-6) for j in range(3)]
    for f, b, g in zip(*mean):
        air += reso(z, f, max(.8, f / (3.2 * b))) * 10 ** (.5 * g / 20)
    air += .35 * bp(z, 3000, 9500, 1)
    puff = .45 + .55 * (.5 + .5 * np.sin(phase)) ** 2
    rise = np.clip(np.gradient(loud, tt), 0, 6) / 6
    y = y / np.sqrt(np.mean(y[up(loud) > .2] ** 2))
    y = y + breath * rms1(air) * (up(np.minimum(1, loud * 1.6)) * puff * .8 + 1.1 * up(rise))
    return norm(hp(y, 70, 2))


def reed(r, notes, sec, vib=(4.7, .22, .5), slide=.06, breath=.05, attack=.07, release=.16, even=.35, soft=.34):
    """
    A wide double reed on a short wooden pipe (see line): the wave in the bore opens and shuts the reed, and the reed feeds the
    wave. Lips and mouth round it off: the player leans into a note by letting more of the reed swing.
    """
    n = N(sec)
    tt, pitch, loud, amp, names, ws = line(r, notes, sec, vib, slide, attack, release)
    x, at = np.arange(n), np.arange(len(tt)) * 64
    up = lambda v: np.interp(x, at, v)
    f0 = up(hz(pitch))
    wait = (SR / f0 / 2 - 1.5 - soft / (1 - soft) * .5).tolist()
    noise = 1 + breath * lp(r.standard_normal(n), 5000, 1) * 3
    e = up(amp)
    blow = (np.where(e > .004, .58 + .38 * e, .58 * e / .004) * noise).tolist()
    size = int(max(wait)) + 8
    D, out = [0.0] * size, [0.0] * n
    z, w = 0.0, 0
    for i in range(n):
        d = w - wait[i]
        if d < 0:
            d += size
        k = int(d)
        fr = d - k
        v = D[k] * (1 - fr) + D[k + 1 if k + 1 < size else 0] * fr
        z = (1 - soft) * v + soft * z
        b = blow[i]
        p = -.95 * z - b
        q = .7 - .3 * p
        if q > 1:
            q = 1.0
        elif q < -1:
            q = -1.0
        v = b + p * q
        D[w] = v
        out[i] = v
        w += 1
        if w == size:
            w = 0
    y = hp(np.array(out), 60, 2)
    y = y / max(np.sqrt(np.mean(y[e > .1] ** 2)), 1e-9)
    y = y + even * hp(y * y, 90, 1)                                            # two blades of cane never close symmetrically
    low, open_ = REED['low'], REED['open']
    lean = np.clip(amp, 0, 1)
    wide = sum(wi * (k == 'open') for k, wi in zip(names, ws))

    def mouth(ff, t):
        a = np.interp(t, tt, lean)
        o = np.interp(t, tt, wide) if np.ndim(wide) else 0 * a
        tot = 0
        for (F0, F1), (B0, B1), (G0, G1) in zip(zip(low[0], open_[0]), zip(low[1], open_[1]), zip(low[2], open_[2])):
            c, b = F0 + (F1 - F0) * o, 1.6 * (B0 + (B1 - B0) * o)
            tot = tot + 10 ** ((G0 + (G1 - G0) * o) / 20) / (1 + ((ff - c) / b) ** 2)
        return (.16 + tot) / (1 + (ff / (1300 + 3000 * a)) ** 2)
    y = morph(y, mouth)
    env = up(loud)
    y = norm(y) * np.minimum(1, env * 1.5) ** .6
    y += .035 * breath / .05 * rms1(bp(r.standard_normal(n), 900, 7000, 1)) * env ** .5 * np.max(np.abs(y)) * drift(r, sec, 14, .5, 1)
    return norm(y)


# ------------------------------------------------------------- metal and glass

def bowed_metal(r, sec, f=(180, 4200), n=9, peak=.5, near=None, rough=.35, bend=.10):
    """
    Bronze and steel plates under a bow: modes come and go one after another, each a pair that beats, some sag as if the
    plate were dipped in water. near: notes whose octaves and fifths the modes prefer, so that it leans on the key.
    """
    y = zeros(sec)
    t = axis(sec)
    fs = np.exp(r.uniform(np.log(f[0]), np.log(f[1]), n))
    if near is not None:
        c = np.concatenate([hz(near) * 2.0 ** o for o in range(-1, 6)])
        fs = np.array([c[np.argmin(np.abs(np.log(c / q)))] * np.exp(r.normal(0, .006)) if r.random() < .7 else q for q in fs])
    for q in fs:
        p = np.clip(peak + r.normal(0, .16), .12, .88)
        e = swell(sec, p, r.uniform(1.4, 3), r.uniform(1, 2.5)) * (.55 + .45 * drift(r, sec, 2.2, 0, 1))
        b = 1 + bend * .06 * (drift(r, sec, .7, -1, 1)) - .012 * bend * r.random() * t / sec
        ph = 2 * np.pi * np.cumsum(q * b) / SR
        g = (f[0] / q) ** .25 * np.exp(r.normal(0, .5))
        s = np.sin(ph + r.uniform(0, 6)) + .7 * np.sin(ph * (1 + r.uniform(.0008, .003)) + r.uniform(0, 6)) + .22 * np.sin(2.003 * ph)
        grab = 1 + rough * lp(r.standard_normal(len(t)), 90, 1) * 6               # hair catching the edge
        y += g * e * s * grab
    hair = rms1(colour(r, sec, lambda ff, tt: hump(ff, 2600, .9))) * swell(sec, peak, 2, 2) * .02 * np.max(np.abs(y))
    return norm(y + hair)


def scrape_metal(r, sec, f=230, rate=(28, 70), n=26, t60=.5):
    """An iron edge dragged over iron: it catches and jumps, faster and faster, and the whole thing rings with every jump."""
    hit = zeros(sec)
    u, k = 0.0, 0
    while u < sec - .01:
        a = u / sec
        g = np.sin(np.pi * np.clip(a, 0, 1)) ** .7 * r.uniform(.35, 1)
        hit[N(u)] += g * r.choice([-1, 1])
        u += 1 / (rate[0] + (rate[1] - rate[0]) * a ** 1.4) * r.uniform(.6, 1.45)
    hit = lp(hit, 6500, 1)
    y = zeros(sec)
    fs = f * np.sort(np.exp(r.uniform(0, np.log(24), n)))
    for q in fs:
        y += reso(hit, q, max(4, np.pi * q * t60 * r.uniform(.4, 1.2) / 6.9)) * (f / q) ** .35 * np.exp(r.normal(0, .5))
    return norm(hp(y, 120, 2))


def glass(r, m, sec, up=1.4, down=1.8, rub=5.2):
    """A wet finger on the rim of a glass: nearly a pure tone, but the finger sticks, and two rims are never the same."""
    t = axis(sec)
    y = zeros(sec)
    for d, g, p in ((0, 1, 0), (.055, .55, 1.3)):
        f = hz(m + d + .03 * drift(r, sec, .6, -1, 1))
        ph = 2 * np.pi * np.cumsum(f) / SR + p
        am = .80 + .20 * np.sin(2 * np.pi * np.cumsum(rub * (1 + .12 * drift(r, sec, .8, -1, 1))) / SR + p)
        y += g * am * (np.sin(ph) + .10 * np.sin(2 * ph + 1) + .035 * np.sin(3 * ph) + .02 * np.sin(4.7 * ph)) * (.75 + .25 * drift(r, sec, 1.1, 0, 1))
    e = np.clip(t / up, 0, 1) ** 1.5 * np.clip((sec - t) / down, 0, 1) ** 1.5
    rubs = rms1(reso(r.standard_normal(len(t)), float(hz(m)), 14)) * .10 + rms1(bp(r.standard_normal(len(t)), 5000, 9000, 1)) * .012
    return norm((y + rubs * drift(r, sec, 11, .2, 1)) * e)


def pipe(r, f=430, sec=.7, t60=.35, hard=.7, dead=0.0):
    """A length of steel pipe on two ropes, struck with a hammer. dead: a hand lies on it."""
    q = np.array([1, 2.756, 5.404, 8.933, 13.34, 18.6])
    ff = np.concatenate([f * q, f * q * 1.006])
    a = np.concatenate([contact(f * q, .0004 - .0003 * hard)] * 2) * np.tile([1, .9, .7, .5, .35, .2], 2) * np.exp(r.normal(0, .25, 12))
    d = np.tile(t60 * (1 - .8 * dead) * q ** -.55, 2)
    y = norm(modal(sec, ff, a, d, r))
    add(y, burst(r, .02, 1800, 9000, .007), 0, .5 * hard)
    add(y, thump(.1, 140, .05, 1), 0, .25)
    return norm(edges(y, .0003, .03))


# ------------------------------------------------------------- skins, sticks, chains

def great(r, f=48, sec=2.6, t60=1.7, hard=.3):
    """The biggest drum, soft mallet: a skin wider than a man is tall. It gives way under the blow, then the air in it speaks."""
    q = np.array([1, 1.59, 2.14, 2.30, 2.65, 2.92, 3.16, 3.50, 4.06, 4.6, 5.2, 5.98])
    a = np.array([1, .75, .55, .4, .38, .3, .26, .22, .18, .13, .1, .08]) * np.exp(r.normal(0, .22, 12))
    t = axis(sec)
    y = zeros(sec)
    sag = .10 + .10 * hard
    for i, (qi, ai) in enumerate(zip(q, a)):
        fi = f * qi * r.uniform(.992, 1.008)
        d = t60 * (qi ** -1.05) * r.uniform(.8, 1.15)
        ai = ai * (1 if i < 2 else .55 + 1.0 * hard)
        y += ai * np.sin(2 * np.pi * fi * (t + sag * .05 * (1 - np.exp(-t / .05))) + r.uniform(0, .8)) * np.exp(-6.908 * t / d) * (1 - np.exp(-t / (.0035 - .0025 * hard)))
    y = norm(y)
    felt = burst(r, .16, 70, 420 + 900 * hard, .10, .003)
    add(y, norm(felt), 0, .34 + .34 * hard)
    add(y, norm(burst(r, .05, 900, 5200, .02, .0006)), .001, .05 + .42 * hard ** 1.3)
    return norm(sat(edges(y, .0006, .3), 1.25 + .5 * hard))


def crew(r, make, n=4, spread=.011):
    """Several players on the same beat. Returns stereo."""
    xs = [make() for _ in range(n)]
    y = np.zeros((max(len(x) for x in xs) + N(.06), 2))
    for i, x in enumerate(xs):
        k = N(abs(r.normal(0, spread)))
        a = (.8 * (2 * i / max(1, n - 1) - 1) * r.uniform(.7, 1) + 1) * np.pi / 4
        y[k:k + len(x), 0] += x * np.cos(a)
        y[k:k + len(x), 1] += x * np.sin(a)
    return y / np.max(np.abs(y))


def frame(r, kind='dum', f=104, hard=.6):
    """Frame drum held in the hand: dum = palm in the middle, tek = finger on the rim, slap = flat hand, brush = nails."""
    if kind == 'dum':
        y = drum(r, .7, f * r.uniform(.985, 1.015), .42, .25 + .3 * hard, .8)
        return norm(y)
    if kind == 'tek':
        sec = .16
        q = f * np.array([6.8, 9.1, 11.7, 14.6, 18.3, 23, 29]) * r.uniform(.96, 1.04, 7)
        y = modal(sec, q, np.array([.7, 1, .8, .7, .5, .4, .3]) * np.exp(r.normal(0, .3, 7)), r.uniform(.025, .06, 7), r)
        y = norm(y)
        add(y, burst(r, .03, 1500, 9000, .012), 0, .7 * hard)
        add(y, thump(.12, f * 1.9, .06, .5), 0, .22)
        return norm(y)
    if kind == 'slap':
        y = drum(r, .4, f * 1.35, .14, .9, 1.4)
        add(y, burst(r, .05, 700, 6500, .024), 0, .8)
        return norm(y)
    y = rms1(colour(r, .22, lambda ff, tt: hump(ff, 3200, 1.0))) * swell(.22, .3, 1.2, 1.8) * drift(r, .22, 90, .2, 1)
    return norm(y)


def stick(r, f=1150, hard=.6):
    y = wood(r, .12, f * r.uniform(.97, 1.03), .00022 - .00012 * hard, .035, 420, 18)
    add(y, burst(r, .010, 2500, 11000, .004), 0, .5 * hard)
    return norm(y)


def chains(r, sec=.9, n=26, f=2100, drop=True):
    """A heavy chain let down in a heap, or shaken once."""
    y = zeros(sec + .3)
    u = np.sort(r.random(n) ** (1.7 if drop else 1.0)) * sec
    for a in u:
        g = r.uniform(.25, 1) * (1 - .75 * a / sec)
        add(y, clink(r, .22, f * r.uniform(.55, 1.5), .012, .0001, 11), a, g)
        if r.random() < .5:
            add(y, burst(r, .03, 300, 2500, .012), a, .35 * g)
    return norm(edges(y, 0, .1))


def gasp(r, sec, out=True, dark=1.0):
    """Breath through an open mouth, close by: the hiss of the lips over the hollow of the throat."""
    c = (480, 1350, 2700) if out else (700, 1900, 3600)
    e = swell(sec, .30 if out else .62, 1.3, 1.6)
    x = np.linspace(0, sec, len(e))
    y = colour(r, sec, lambda f, t: (hump(f, c[0] * dark, .30) + .55 * hump(f, c[1] * dark, .22) + .28 * hump(f, c[2] * dark, .22)
                                     + .10 * hump(f, 6200, .6)) * (.4 + .6 * np.interp(t, x, e)))
    return norm(rms1(y) * e * drift(r, sec, 20, .8, 1))
