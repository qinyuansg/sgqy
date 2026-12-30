"""
Music. The kit's two phase-locked stems (Veil and Footwork, 24 bars of 1.25 s in 6/8) are mixed by the game, so menu,
battle and boss fight are three balances of the same loop and can change on any beat. The boss stem is added here:
eight bars of low bowed strings, war drums and a dark gong on the same grid.
"""
import numpy as np

from bodies import drum, gong, wood
from dsp import KIT, N, SR, axis, bp, drift, edges, hp, kit_wav, norm, reso, rms1, sat, zeros

BAR = 1.25
BARS = 24
BOSS = 8


def kit_music(name, ch=2):
    return kit_wav('%s/../score/%s.wav' % (KIT['path'], name), SR, ch)


def ring(sec):
    """Mixer for a loop: whatever sounds beyond the end is folded back to the start."""
    y = np.zeros((N(sec), 2))

    def put(x, at, pan=0.0, g=1.0):
        i = (N(at) + np.arange(len(x))) % len(y)
        a = (pan + 1) * np.pi / 4
        np.add.at(y[:, 0], i, x * g * np.cos(a) * 1.414)
        np.add.at(y[:, 1], i, x * g * np.sin(a) * 1.414)
    return y, put


def bowed(r, m, sec, press=.5):
    """Low bowed string: Helmholtz saw through a wooden body, unsteady as a slow bow is."""
    t = axis(sec)
    f = 440 * 2 ** ((m - 69) / 12) * (1 + .0035 * np.sin(2 * np.pi * 4.6 * t) * np.clip(t / .8, 0, 1) + .003 * drift(r, sec, 6, -1, 1))
    p = 2 * np.pi * np.cumsum(f) / SR
    y = zeros(sec)
    for k in range(1, 30):
        if f[0] * k > 6000:
            break
        y += np.sin(k * p + .3 * k) / k ** (1.35 - .3 * press) * (1 + .3 * drift(r, sec, 5, -1, 1))
    hair = rms1(bp(r.standard_normal(len(t)), 700, 4200, 1)) * .05
    y = norm(y) + hair
    b = sum(g * reso(y, c, q) for c, q, g in ((118, 4, .6), (215, 5, .8), (410, 5, .7), (930, 4, .5), (1900, 3, .3)))
    return norm(b)


def boss(r):
    y, put = ring(BOSS * BAR)
    e8 = BAR / 6
    for bar in range(BOSS):
        t = bar * BAR
        for k, g in ((0, 1), (3, .62), (5, .40)) if bar % 2 == 0 else ((0, .9), (2, .35), (3, .70), (4, .42), (5, .5)):
            put(drum(r, 1.1, 70 * r.uniform(.99, 1.01), .55, .75), t + k * e8 + r.uniform(0, .006), r.uniform(-.15, .15), .62 * g)
        put(drum(r, .6, 158, .25, .8), t + 1 * e8, -.4, .13)
        put(drum(r, .6, 171, .25, .8), t + 4 * e8 + .004, .45, .15)
        if bar % 4 == 3:
            for k in range(6):
                put(drum(r, .5, 128 + 6 * k, .24, .7), t + BAR / 2 + k * e8 / 2, -.3 + .12 * k, .14 + .035 * k)
        put(wood(r, .2, 410, .0005, .05, 190, 18), t + 2 * e8, .3, .09)
    line = [(0, 4, (38, 45, 50)), (4, 2, (39, 46, 51)), (6, 2, (38, 44, 50))]                   # D minor leaning on its flat second and fifth
    for bar, n, notes in line:
        sec = n * BAR + .5
        env = np.minimum(1, axis(sec) / .45) * np.minimum(1, (sec - axis(sec)) / .55) * (.72 + .28 * drift(r, sec, 1.2, 0, 1))
        for j, m in enumerate(notes):
            put(bowed(r, m, sec, .4 + .15 * j) * env, bar * BAR, (-.35, .1, .4)[j], .125 - .02 * j)
    for bar, n, notes in ((0, 2, (62, 69)), (2, 2, (62, 70)), (4, 2, (63, 70)), (6, 2, (62, 68))):       # tremolo above, so that a phone has something to play
        sec = n * BAR + .3
        t = axis(sec)
        shake = .45 + .55 * np.abs(np.sin(np.pi * 6 * t / BAR)) ** .7
        env = np.minimum(1, t / .5) * np.minimum(1, (sec - t) / .4) * (.55 + .45 * np.sin(np.pi * np.clip(t / sec, 0, 1)))
        for j, m in enumerate(notes):
            put(bowed(r, m, sec, .9) * env * shake, bar * BAR, (.55, -.55)[j], .115)
    g = norm(gong(r, 5.0, 74, 7, .002, .7, 170))
    put(edges(g, 0, 2.0), 0, 0, .30)
    put(edges(norm(gong(r, 3.0, 98, 5, .003, .3, 120)), 0, 1.2), 4 * BAR, -.2, .16)
    return .92 * sat(hp(np.concatenate([y[-N(.5):], y]), 48, 2)[N(.5):] * 1.15, 1.2)


def stems():
    """name -> (samples, bar length of the loop or 0)"""
    v, f = kit_music('Veil')[:N(BARS * BAR)], kit_music('Footwork')[:N(BARS * BAR)]
    return v, f


def thread():
    """The kit's own mix of RedThread for players that cannot mix stems themselves."""
    return kit_music('RedThread')[:N(BARS * BAR)]


def fold():
    return kit_music('LastFold')
