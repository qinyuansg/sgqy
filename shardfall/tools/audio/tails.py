"""
What a loud event leaves behind in each court: its sound, convolved with the echogram of the place.

Phones have no convolver, and a small delay network cannot do a mountain. So the tails of shots, blasts, bells and hard
clashes are computed here; the game plays them as a second, stereo layer together with the dry sound, and louder in
proportion the further away the source is.

One liberty is taken. Between a powder shot and the wind there are some 100 dB in nature and 25 in the game's mix. The
echoes have to shrink by the same rule, or the mountain would answer below the level of the wind: `squeeze` compresses
the echogram the way a recorder's limiter does. How much depends on how loud the event is in reality.
"""
import numpy as np
from scipy import signal

import look
import rooms
from dsp import N, SOUNDS, SR, lin

# kind: sources [(sound, layer, variation)], loudness in nature 0..1, longest tail in s; courts that have it (None = all)
KINDS = {
    'powder': ([('shot_verdict', 0, 0), ('shot_tricore', 0, 1)], 1.0, 2.5, None),
    'blast': ([('cracker', 0, 0)], 1.0, 2.5, None),
    'rocket': ([('shot_comet', 0, 0)], .7, 1.8, None),
    'string': ([('shot_pulsar', 0, 1)], .25, 1.0, None),
    'clang': ([('parry', 0, 0)], .4, 1.3, None),
    'bell': ([('bell_hit', 2, 0)], .8, 2.6, ('court', 'sunken')),
    'gong': ([('gong_hit', 2, 0)], .8, 2.4, ('court', 'sunken')),
}
# court: ratio of the squeeze, ms after which the far echo begins, its loudest 50 ms below the direct sound in dB
PLACE = {'court': (1.6, 1150, -26), 'foundry': (1.45, 90, -18), 'hollow': (1.25, 0, 0), 'sunken': (1.35, 0, 0)}
KBPS, RATE = 64, 32000


def squeeze(e, ratio, far, slap, loud):
    """Echogram with its decay flattened by `ratio` (scaled by loud) and the far echo brought up to `slap` dB."""
    k = 1 + (ratio - 1) * loud
    tot = np.convolve(e.mean(1), np.ones(50), 'same')                     # energy in 50 ms around each moment
    db = 10 * np.log10(np.maximum(tot, 1e-12))
    ref = db[:60].max()
    up = np.clip((ref - np.minimum(db, ref)) * (1 - 1 / k), 0, 24)
    if far:
        gain = max(0, slap - (30 if far > 500 else 6) * (1 - loud) - db[far:].max())           # a far mountain answers only loud events
        ease = np.clip((np.arange(len(e)) - far) / min(60, far / 9), 0, 1)
        up = up * (1 - ease) + gain * ease
    return e * 10 ** (up / 10)[:, None]


def dry(name, layer, i, rng):
    """The same take of the sound that the game plays."""
    x = SOUNDS[name][layer]['f'](rng('%s/%d/%d' % (name, layer, i)), i)
    return x


def tail(x, e, loud, place, r, sec):
    """Stereo tail of x; same scale as x."""
    y = rooms.render(squeeze(e, *PLACE[place], loud), r, min(len(e) / 1000, sec + .1))
    n = N(sec)
    out = np.stack([signal.fftconvolve(x, y[:, c])[:n] for c in (0, 1)], 1)
    if len(out) < n:
        out = np.vstack([out, np.zeros((n - len(out), 2))])
    out = signal.sosfilt(signal.butter(2, 120, 'hp', fs=SR, output='sos'), out, axis=0)       # phones cannot, headphones need not
    # stop where nothing is left to hear, and never abruptly
    ms = np.sqrt(np.convolve((out ** 2).mean(1), np.ones(N(.02)) / N(.02), 'same'))
    last = np.nonzero(ms > ms.max() * lin(-46))[0][-1]
    n = min(n, max(N(.4), last + N(.1)))
    f = min(N(.5), n // 2)
    out = out[:n]
    out[-f:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, f)))[:, None]
    return out


def build(place, e, rng):
    """All tails of a court: kind -> [loudness below the event in dB, [take, ...]] with equally loud takes."""
    res = {}
    for kind, (src, loud, sec, only) in KINDS.items():
        if only and place not in only:
            continue
        takes = []
        for s in src:
            x = dry(*s, rng)
            y = tail(x, e, loud, place, rng('tail/%s/%s/%s' % (place, kind, s[0])), sec)
            takes.append((y, look.loudest(y, SR) - look.loudest(x, SR)))
        res[kind] = (float(np.mean([t[1] for t in takes])), [t[0] for t in takes])
    return res
