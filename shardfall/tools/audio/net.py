"""
The small reverb network that phones run instead of a convolution, fitted to the ray trace of each place.

WeChat's audio engine has delays, gains and simple filters, but no convolver. js/audio.js builds this from them:

    in -> smear, stages 1..3 -+-> stages 4..7 -> shelf -> 8 single echo loops -> out
                              +-> first echoes (delay, gain), alternately for the left and the right ear -> out

Stage of the smear: L, R -> L + R, (L - R) delayed. Seven of them turn a click into two different bursts of 64 echoes with
exactly the energy of the click at every frequency (Golay's complementary pairs with free delays). Every loop is a delay
whose end is fed back through a gain and a high shelf.

Crossed loops or all-passes would need fewer parts, but browsers and probably phones hand on a sound that runs in a circle
one block of 128 samples late, and only on some of the paths. That upsets their balance (+3 dB per all-pass, measured) and
can even make them howl. The smear has no circles, and a single loop only gets longer; the game takes the block off again.

The structure is simulated here and its numbers are fitted so that level, decay time and colour per octave band follow the
echogram. The game reads them as `net` in the room table of sfx.bin:

    smear    seconds of the stages; `split` of them come before the first echoes
    tap      [seconds, gain] of the first echoes              eq     [Hz, dB] of the shelf in front of the loops
    line     [seconds, gain, dB of the high shelf] per pass   fs     corner of those shelves in Hz
    out      gain of the loops

Loops 1, 2, 5, 6 go to both ears, the others with opposite sign to the right one: the ears hear different sounds.
Loud events do not come through here, they bring their own tail (tails.py).
"""
import numpy as np
from scipy import signal

from dsp import SR
from rooms import BANDS, rt

BLOCK = 128
SMEAR, SPLIT = (.0007, .0013, .0023, .0041, .0067, .0109, .0163), 3
LINES = (.0311, .0373, .0439, .0523, .0341, .0407, .0481, .0577)       # seconds; no common divisors, so no pitch builds up
EARLY = 70                                        # ms that the first echoes cover


def shelf(f0, g, sr=SR):
    """High shelf as the Web Audio specification defines it (slope 1)."""
    a, w = 10 ** (g / 40), 2 * np.pi * min(f0, sr * .49) / sr
    c, al = np.cos(w), np.sin(w) / 2 * 2 ** .5
    b = [a * ((a + 1) + (a - 1) * c + 2 * a ** .5 * al), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - 2 * a ** .5 * al)]
    d = [(a + 1) - (a - 1) * c + 2 * a ** .5 * al, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - 2 * a ** .5 * al]
    return np.array(b) / d[0], np.array(d) / d[0]


def late(x, sec):
    m = round(sec * SR)
    return np.concatenate([np.zeros(m), x[:len(x) - m]])


def run(p, x):
    """Response of the network `p` to the mono signal x; two channels."""
    x = x[:len(x) // BLOCK * BLOCK]
    n = len(x)
    out, L, R = np.zeros((n, 2)), x, np.zeros(n)
    for i, t in enumerate(p['smear']):
        L, R = L + R, late(L - R, t)
        if i == p['split'] - 1:
            for k, (s, g) in enumerate(p['tap']):
                out[:, k % 2] += late(R if k % 2 else L, s) * g
    feed = [signal.lfilter(*shelf(*p['eq']), v) for v in (L, R)]
    side = np.zeros((2, n))
    for j, (s, g, db) in enumerate(p['line']):
        m, (b, a), z = round(s * SR), shelf(p['fs'], db), np.zeros(2)
        o = np.zeros(n + m)                       # what leaves the delay, written m samples ahead
        for i in range(0, n, BLOCK):
            back, z = signal.lfilter(b, a, o[i:i + BLOCK], zi=z)
            o[i + m:i + m + BLOCK] = feed[j % 2][i:i + BLOCK] + back * g
        side[j // 2 % 2] += o[:n]
    out[:, 0] += (side[0] + side[1]) * p['out']
    out[:, 1] += (side[0] - side[1]) * p['out']
    return out


def bands(y):
    """Echogram of a response: energy per ms and octave band, per hertz like the ray tracer's (1.0 = a unit click)."""
    out = []
    for b, f in enumerate(BANDS):
        lo, hi = f / 2 ** .5, f * 2 ** .5 if b < 6 else SR / 2
        sos = signal.butter(3, [lo, hi], 'bp', fs=SR, output='sos') if b < 6 else signal.butter(3, lo, 'hp', fs=SR, output='sos')
        z = (signal.sosfilt(sos, y, axis=0) ** 2).mean(1) / ((hi - lo) / (SR / 2))
        out.append(np.bincount(np.arange(len(z)) * 1000 // SR, z))
    return np.stack(out, 1)


def density(y, win=.02):
    """Echo density after Abel and Huang: 1 = as dense as noise, near 0 = single echoes. One value per window."""
    n = int(win * SR)
    m = y[:len(y) // n * n, 0].reshape(-1, n)
    return (np.abs(m) > m.std(1)[:, None]).mean(1) / .3173


def click(sec):
    x = np.zeros(int(sec * SR))
    x[0] = 1
    return x


def fit(e):
    """Numbers of the network for the echogram e (from rooms.measure). The strong first echoes make a decay look shorter
    than the loops are, so the loops are stretched until the measured decay of the whole is right."""
    t = want = rt(e[:1000], -3, -18)
    for _ in range(4):
        p = solve(e, t)
        t = t * np.clip(want / np.maximum(rt(bands(run(p, click(3)))[:1000], -3, -18), .05), .7, 1.4) ** .8
    return p


def solve(e, t):
    """One step of the fit: loops with decay times t, then level and colour to match e."""
    mid = float((t[2] * t[3]) ** .5)
    # loss per second in the upper bands beyond that of the middle: choose the shelf that follows it best
    want = 60 / np.maximum(t[4:], .05) - 60 / mid
    best = None
    for fs in np.geomspace(1500, 7000, 24):
        for hf in np.linspace(.12, 1, 45) * mid:
            loss = 60 / hf - 60 / mid
            b, a = shelf(fs, -loss * .043)
            got = -20 * np.log10(np.abs(signal.freqz(b, a, worN=BANDS[4:], fs=SR)[1])) / .043
            err = np.sum(((got - want) / (60 / t[4:])) ** 2)
            if best is None or err < best[0]:
                best = (err, fs, loss)
    _, fs, loss = best
    # the longer a place rings, the closer its resonances must lie, or it sounds like a tin: it gets longer loops.
    # A dry one gets shorter ones, so that it is dense from the start
    size = float(np.clip(.75 + .6 * mid, .8, 1.3))
    line = [[s * size, 10 ** (-3 * s * size / mid), -loss * s * size] for s in LINES]
    p = dict(smear=[s * size for s in SMEAR], split=SPLIT, fs=round(float(fs)), line=line, out=2 ** (-len(SMEAR) / 2), eq=[2500, 0.0])
    tap, x, ahead = [], e.mean(1)[:EARLY].copy(), sum(p['smear'][:SPLIT]) / 2
    for _ in range(6):                            # the strongest first echoes
        i = int(x.argmax())
        tap.append([max(.0005, i / 1000 - ahead), float(np.sqrt(x[max(0, i - 2):i + 3].sum())) * 2 ** (-SPLIT / 2)])
        x[max(0, i - 4):i + 5] = 0
    p['tap'] = sorted(tap)
    imp = click(min(3, max(1.2, mid * 1.6)))
    hi = min(1000, int(1000 * mid))

    def gap(a, b, q):
        return 10 * np.log10(e[a:b].sum(0) / bands(run(q, imp))[a:b].sum(0))
    for _ in range(3):
        d = gap(EARLY, hi, dict(p, tap=[]))
        p['eq'][1] += float(np.clip(d[5:7].mean() - d[2:4].mean(), -6, 6))
        p['out'] *= float(10 ** (gap(EARLY, hi, dict(p, tap=[]))[1:6].mean() / 20))
    for _ in range(3):
        d = float(10 ** (np.clip(gap(0, EARLY, p)[1:6].mean(), -3, 3) / 20))
        p['tap'] = [[a, g * d] for a, g in p['tap']]

    def tidy(v):
        return [tidy(q) for q in v] if isinstance(v, (list, tuple)) else round(v, 5)
    return {k: tidy(v) for k, v in p.items()}
