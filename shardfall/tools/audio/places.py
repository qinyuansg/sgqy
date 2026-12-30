"""
Ambience beds: 28 s of stereo per place. In three courts the kit's loop is the ground, my layers add what its broad wind lacks:
needles and leaves, sand, insects; the Sunken Bell and the lobby's dune are computed altogether. Single events (crow, bell, creak) are played by the game at random places.
"""
import numpy as np

from bodies import flap
from dsp import KIT, N, SR, axis, bp, colour, crackle, drift, hp, hump, kit_wav, loop, lp, norm, rms1, shelf, zeros

LEN = 28.0


def wide(r, make, both=.45):
    """Two channels that share part of their signal, like a spaced pair of microphones."""
    m, a, b = make(), make(), make()
    return np.stack([both * m + a, both * m + b], 1) / (1 + both ** 2) ** .5


def put(y, x, at, pan, g):
    """Add a mono event at a position (-1 left, 1 right); what passes the end continues at the beginning."""
    n = len(y)
    i = (N(at) + np.arange(len(x))) % n
    a = (pan + 1) * np.pi / 4
    late = int(abs(pan) * .0006 * SR)                                     # the far ear hears it later
    for ch, ga in ((0, np.cos(a)), (1, np.sin(a))):
        lag = late if (pan > 0) == (ch == 0) else 0
        np.add.at(y[:, ch], (i + lag) % n, g * ga * x)


def gusts(r, sec, rate, lo):
    """Slow curve that joins at its ends."""
    return loop(drift(r, sec + 3, rate, lo, 1), sec, 3)


def needles(r, sec, v, f, w=.8, air=.2):
    """Noise whose pitch and loudness follow the wind speed v (0..1), made longer than needed so that it can be looped."""
    x = np.linspace(0, sec, len(v))
    long = lambda t: np.interp(t % sec, x, v)

    def one():
        y = colour(r, sec + 2, lambda fr, t: hump(fr, f * (.45 + .75 * long(t)), w) + air * hump(fr, f * 2.7 * (.5 + .7 * long(t)), .8))
        return loop(rms1(y), sec, 2) * v ** 2.2
    return wide(r, one)


def cricket(r, f, pulse, n, gap, sec):
    """Wing strokes of one insect: n short pulses, a pause, again. Returns (time, sound) pairs for the whole loop."""
    out = []
    t = r.uniform(0, gap)
    while t < sec:
        y = zeros(n * pulse + .02)
        for k in range(n):
            d = pulse * .62
            tt = axis(d)
            fi = f * (1 - .012 * tt / d) * r.uniform(.998, 1.002)
            s = np.sin(2 * np.pi * fi * tt) * np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 1.4 * (.7 + .3 * k / n)
            i = N(k * pulse)
            y[i:i + len(s)] += s
        out.append((t, y))
        t += gap * r.uniform(.93, 1.08)
        if r.random() < .06:
            t += r.uniform(1, 3)                                         # and sometimes it listens
    return out


def bed_court(r, kit):
    """Whitebell Pass, clear morning: cold wind in the pines below the wall, loose snow hissing over the paving."""
    v = gusts(r, LEN, .45, .15)
    y = kit * .9
    y += needles(r, LEN, v, 1500) * .062
    y += needles(r, LEN, np.roll(v, N(1.3)), 5200, .6, 0) * .020          # snow dust follows the gust
    for k in range(13):                                                  # a banner far away on the gate
        t = r.uniform(0, LEN)
        for j in range(r.integers(2, 6)):
            put(y, lp(flap(r, .12, r.uniform(200, 300), .3), 2400, 1), t + j * r.uniform(.14, .24), -.6, .020 * r.uniform(.5, 1))
    return y


def bed_foundry(r, kit):
    """Saffron Works, late sun: hot air along the cliff, sand grains, two cicadas that will not stop."""
    v = gusts(r, LEN, .30, .2)
    y = kit * .9
    y += needles(r, LEN, v, 720, 1.0) * .060
    sand = wide(r, lambda: loop(norm(crackle(r, LEN + 2, 900, 2500, 10000, (.0004, .0015), 2.4, None, 6)), LEN, 2), .2)
    y += sand * np.roll(v, N(.8))[:, None] ** 3 * .11
    t = axis(LEN)
    for f, rate, pan, g, seed in ((4350, 88, -.75, .017, 1), (4920, 96, .55, .012, 2)):
        q = np.random.default_rng(seed)
        song = loop(drift(q, LEN + 3, .22, -.5, 1), LEN, 3).clip(0) ** .7
        rate = round(rate * LEN) / LEN                                   # whole number of wing beats per loop
        am = (.5 + .5 * np.sin(2 * np.pi * rate * t)) ** 2 * (.8 + .2 * np.sin(2 * np.pi * round(7 * LEN) / LEN * t))
        n = loop(rms1(bp(q.standard_normal(N(LEN + 2)), f * .95, f * 1.06, 2)), LEN, 2)
        put(y, n * am * song, 0, pan, g)
    return y


def bed_hollow(r, kit):
    """Moonfall Orchard at night: crickets near and far, leaves that barely move."""
    v = gusts(r, LEN, .28, .1)
    y = kit * .85
    y += needles(r, LEN, v, 2300, .9) * .022
    for f, pulse, n, gap, pan, g, cut in ((4480, .030, 4, .62, -.8, .048, 9000), (4120, .034, 3, .78, .65, .038, 8000), (3650, .041, 5, 1.15, .2, .022, 6000),
                                          (4800, .026, 7, 1.55, -.3, .020, 6500), (3050, .055, 2, 1.9, .9, .018, 5000)):
        for t, s in cricket(r, f, pulse, n, gap, LEN):
            put(y, lp(s, cut, 1), t, pan, g * r.uniform(.75, 1))
    trill = N(LEN)                                                       # a field of tree crickets beyond the wall, one soft carpet
    t = np.arange(trill) / SR
    for k in range(9):
        f, m = r.uniform(2550, 2950), round(r.uniform(42, 56) * LEN) / LEN
        f = round(f * LEN) / LEN
        a = np.sin(2 * np.pi * f * t + 6.28 * r.random()) * (.5 + .5 * np.sin(2 * np.pi * m * t + 6.28 * r.random())) ** 1.5
        put(y, a * loop(drift(r, LEN + 3, .3, .3, 1), LEN, 3), 0, r.uniform(-1, 1), .0026)
    return y


def bed_sunken(r, kit):
    """The Sunken Bell: the wind goes over the walls, thirty paces up, and hardly ever comes down; sand whispers; the stone hums along."""
    v = gusts(r, LEN, .22, .1) * .72 + .28 * .5
    y = needles(r, LEN, v, 430, .75, .05) * .30
    y += needles(r, LEN, np.roll(v, N(1.7)), 170, .5, 0) * .16
    y += wide(r, lambda: loop(rms1(colour(r, LEN + 2, lambda f, t: hump(f, 5200, .7) + .3 * hump(f, 2100, .7))), LEN, 2), .25) * .020 * (.35 + .65 * np.roll(v, N(2.6))[:, None])
    y += wide(r, lambda: loop(norm(crackle(r, LEN + 2, 700, 2400, 9000, (.0004, .0015), 2.4, None, 6)), LEN, 2), .15) * np.roll(v, N(1.1))[:, None] ** 2 * .10
    for at, sec, pan, g in ((3.1, 3.4, -.7, .030), (11.6, 4.2, .75, .036), (20.4, 2.8, -.3, .024)):               # a ledge lets go of some sand, far down the hall
        s = rms1(colour(r, sec, lambda f, t: hump(f, 3100, .8))) * np.sin(np.pi * np.linspace(0, 1, N(sec))) ** 2
        put(y, s, at, pan, g)
    return y


def bed_lobby(r, kit):
    """The crest of a dune: wind out of an empty country, wide and even; the sand that it carries over the edge hisses now left, now right."""
    v = gusts(r, LEN, .20, .25) * .62 + .38 * .5                         # never quite still: what swells and dies away sounds like surf
    y = needles(r, LEN, v, 360, .6, .02) * .26
    y += needles(r, LEN, np.roll(v, N(2.2)), 640, .16, 0) * .10          # a thin whistle over the crest
    y += needles(r, LEN, np.roll(v, N(4.1)), 210, .6, 0) * .15
    for shift, pan in ((.6, -.8), (3.4, .8)):
        g = np.roll(v, N(shift)) ** 1.6
        put(y, loop(rms1(colour(r, LEN + 2, lambda f, t: hump(f, 6100, .55) + .25 * hump(f, 2600, .7))), LEN, 2) * g, 0, pan, .014)
    y += wide(r, lambda: loop(norm(crackle(r, LEN + 2, 900, 2600, 10000, (.0004, .0014), 2.5, None, 6)), LEN, 2), .15) * np.roll(v, N(1.9))[:, None] ** 2.5 * .12
    return y


BEDS = {'court': ('monastery_loop', bed_court), 'foundry': ('mill_loop', bed_foundry), 'hollow': ('orchard_loop', bed_hollow), 'sunken': (None, bed_sunken),
        'lobby': (None, bed_lobby)}


def bed(name, r):
    k, f = BEDS[name]
    x = kit_wav('%s/%s.wav' % (KIT['path'], k), SR, 2)[:N(LEN)] if k else None
    y = f(r, x)
    # a bed that a phone can play: less below 160 Hz, where a small speaker only rattles
    y = np.concatenate([y[-N(1):], y])                                   # let the filters settle on the end of the loop
    return shelf(hp(y, 45, 2), 170, -4.5, False)[N(1):]
