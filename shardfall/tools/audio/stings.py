"""
Stings: the score answers a single moment. They go into a container of their own (sub/score/stings.bin, see build.py) and are
placed by the director in js/audio.js: `name` begins at once or on a beat, `name~` is its part with a pitch and waits for the next
eighth note. All of them stand on D and A, which fits every chord of the score. Mono: the loops around them are wide enough.
"""
import numpy as np

import orchestra as O
from bodies import paper, small_bell, temple_bell, whoosh
from dsp import N, SR, add, axis, bp, burst, colour, drift, edges, hp, hump, lin, lp, norm, rms1, sat, swell, thump, zeros
from score import E, flat, hit

STINGS = {}
_h = {}


def sting(name, sec, kbps=32, sr=24000):
    def reg(f):
        STINGS[name] = (f, sec, kbps, sr)
        return f
    return reg


def hall():
    if not _h:
        q = np.random.default_rng(1965)
        _h['far'] = O.hall(q, 3.2, wide=.3)
        _h['yard'] = O.hall(q, 1.5, ((125, .9), (250, 1.2), (500, 1.2), (1000, 1.1), (2000, .9), (4000, .7), (8000, .45)), .009, .5, .3, 100)
    return _h


class Stage:
    """A few seconds in the same two rooms as the score."""

    def __init__(self, sec):
        self.sec = sec
        self.dry, self.far, self.yard = (np.zeros(N(sec)) for _ in range(3))

    def put(self, x, at, wet=.4, yard=0.0):
        x = x.mean(1) if x.ndim > 1 else x
        add(self.dry, x, at, np.sqrt(max(0, 1 - wet - yard)))
        add(self.far, x, at, np.sqrt(wet))
        add(self.yard, x, at, np.sqrt(yard))

    def out(self, drive=1.2, low=34, snap=0.0):
        """snap: how far the first hundredths of a second stand out of what the rooms make of them."""
        h = hall()
        y = self.dry * (1 + snap * np.exp(-axis(self.sec) / .03)) + O.through(self.far, h['far'], self.sec).mean(1) * 1.25 + O.through(self.yard, h['yard'], self.sec).mean(1) * 1.25
        y = sat(norm(hp(y, low, 2)), drive)
        m = N(min(1.2, self.sec * .4))
        y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 1.6
        return norm(y)


def big(r, f, hard, n=4, sec=2.0, t60=1.1):
    return O.crew(r, lambda: O.great(r, f * r.uniform(.96, 1.04), sec, t60, hard), n, .008)


def low(r, m, sec, peak, rough=.7, top=1700):
    """The growl, with its octave."""
    a = O.horn(r, float(m), sec, peak, 3, rough, top)
    b = O.horn(r, float(m + 12), sec, peak, 2, rough * .7, top * 1.3, 'cello')
    n = min(len(a), len(b))
    return norm(a[:n]) + .55 * norm(b[:n])


def women(r, chord, sec, vowel='a', up=.35, down=1.2):
    """Several, not quite together."""
    y = zeros(sec)
    for m in chord:
        for k in range(2):
            x = O.sing(r, [(r.uniform(.02, .10), sec - down - .15, m + r.normal(0, .05), vowel, r.uniform(.75, 1))], sec, vib=(5 + .3 * k, .3, .6), breath=.22, tilt=1.1,
                       attack=up, release=down, effort=.5)
            add(y, flat(x, -20), 0)
    return y


@sting('round', 2.4, 40, 32000)
def round_(r):
    """The gate opens: two blows, the second one earlier than one thinks."""
    s = Stage(2.4)
    s.put(hit(big(r, 50, .6), 0), 0, .25, .1)
    s.put(hit(big(r, 58, .5, 3), -4), 2.5 * E, .25, .1)
    s.put(hit(O.chains(r, .5, 16, 1700, True), -15), 2.5 * E, .3)
    s.put(hit(low(r, 38, 2.0, .3, .5), -9), 0, .4)
    return s.out(snap=.8)


@sting('kill', .8, 40, 32000)
def kill(r):
    """Skin, breath, nothing else."""
    s = Stage(.8)
    s.put(hit(O.frame(r, 'slap', 92, .9), 0), 0, .08, .12)
    s.put(hit(big(r, 66, .6, 2, .8, .34), -3), 0, .08, .12)
    s.put(hit(edges(O.gasp(r, .34, True, .85), .003, .12), -13), .02, .3)
    return s.out(snap=1.5)


@sting('kill~', 1.7)
def kill_tone(r):
    """A held string and a struck pipe, one note. The game plays it a step higher for every further kill."""
    s = Stage(1.7)
    for m, db in ((50, -3), (57, -8)):
        s.put(hit(O.strings(r, float(m), 1.0, 'cello', 2, .7, .02, .75, shake=.06, accent=1.2, dark=.45), db), 0, .35)
    s.put(hit(O.pipe(r, 587.3, 1.2, .9, .35), -9), 0, .4)
    s.put(hit(small_bell(r, 1.4, 293.7, 1.4, kind='bowl'), -8), 0, .4)
    return s.out(1.4)


@sting('multi', 1.4, 40, 32000)
def multi(r):
    s = Stage(1.4)
    s.put(hit(big(r, 52, .8, 4, 1.4, .8), 0), 0, .2, .15)
    s.put(hit(O.frame(r, 'slap', 90, 1), -5), 0, .1, .2)
    s.put(hit(O.scrape_metal(r, .55, 300, (40, 120)), -10), .03, .4)
    s.put(hit(big(r, 62, .6, 3, 1, .6), -5), 1.5 * E, .2, .15)
    return s.out(snap=1.5)


@sting('multi~', 2.6)
def multi_tone(r):
    s = Stage(2.6)
    s.put(hit(low(r, 38, 1.9, .55, .9, 2000), 0), 0, .4)
    s.put(hit(women(r, (62, 69), 1.9, 'a', .12, .9), -7), 0, .75)
    s.put(hit(O.pipe(r, 440, 1.2, 1.0, .5), -9), 0, .4)
    return s.out(1.5)


@sting('death', 2.0)
def death(r):
    """One blow from inside, the breath goes, the heart stumbles."""
    s = Stage(2.0)
    s.put(hit(big(r, 42, .3, 3, 1.8, 1.2), 0), 0, .25)
    s.put(hit(O.gasp(r, 1.1, True, .8), -9), .10, .35)
    s.put(hit(sat(thump(.4, 60, .22, 1.0), 2), -9), .95, .1)
    s.put(hit(sat(thump(.4, 66, .16, 1.0), 2), -15), 1.25, .1)
    return s.out(snap=.8)


@sting('death~', 3.2)
def death_tone(r):
    """The reed sighs a half step down, the string under it lets go."""
    s = Stage(3.2)
    s.put(flat(O.reed(r, [(.0, .55, 58, 'open', .9), (.55, 1.5, 57, 'low', .7)], 2.5, release=.9, attack=.12), -18), 0, .7)
    s.put(hit(O.strings(r, [(0, 38), (.5, 38), (2.2, 36.2)], 2.6, 'bass', 3, .5, .1, 1.4, dark=.6), -8), 0, .4)
    return s.out(1.2)


@sting('win', 1.8, 40, 32000)
def win(r):
    s = Stage(1.8)
    s.put(hit(big(r, 50, .8, 4, 1.8, 1.0), 0), 0, .3, .1)
    s.put(hit(O.chains(r, .5, 20, 2000, True), -13), .0, .3)
    s.put(hit(big(r, 58, .6, 4, 1.4, .8), -3), 2 * E, .3, .1)
    s.put(hit(big(r, 58, .7, 4, 1.4, .8), -2), 3 * E, .3, .1)
    return s.out(snap=1)


@sting('win~', 4.2)
def win_tone(r):
    """The door to the open: a wide fifth with the ninth in it, women above, no triumph."""
    s = Stage(4.2)
    for m, db, k in ((38, -4, 'bass'), (45, -6, 'cello'), (57, -8, 'cello'), (64, -11, 'viola')):
        s.put(hit(O.strings(r, float(m), 3.4, k, 3, .45, .5, 1.6, shake=.08, dark=.5), db), 0, .45)
    s.put(hit(women(r, (62, 69, 76), 3.4, 'a', .4, 1.5), -4), 3 * E, .8)
    s.put(hit(O.great(r, 48, 2.4, 1.6, .3), -5), 6 * E, .3)
    return s.out(1.3)


@sting('lose', 1.4)
def lose(r):
    s = Stage(1.4)
    s.put(hit(big(r, 40, .25, 3, 1.4, 1.0), 0), 0, .35)
    s.put(hit(paper(r, .7, 500, [0, 1, .6, .4, .2, 0], .8), -17), .05, .3)
    return s.out()


@sting('lose~', 4.0)
def lose_tone(r):
    s = Stage(4.0)
    s.put(hit(O.strings(r, [(0, 46), (1.1, 46), (1.35, 45), (2.4, 45), (2.7, 43), (3.2, 41)], 3.3, 'cello', 3, .5, .25, 1.4, shake=.12, dark=.55), -5), 0, .5)
    s.put(hit(O.strings(r, 34.0, 1.4, 'bass', 3, .5, .2, .5, dark=.6), -5), 0, .35)
    s.put(hit(O.strings(r, 33.0, 2.2, 'bass', 3, .5, .2, 1.2, dark=.6), -5), 1.25, .35)
    s.put(flat(O.reed(r, [(0, .9, 65, 'open', .8), (.9, .5, 64, 'open', .7), (1.4, 1.4, 62, 'low', .6)], 3.2, release=.9), -20), .4, .8)
    return s.out(1.2)


@sting('boon', 2.8)
def boon(r):
    """Something is given: breath in, a glass begins to sing, one soft step on a skin."""
    s = Stage(2.8)
    s.put(hit(O.great(r, 60, 1.4, .8, .2), -3), 0, .35)
    s.put(hit(O.glass(r, 74, 2.4, .5, 1.6), -7), 0, .7)
    s.put(hit(O.glass(r, 81, 2.2, .6, 1.5), -10), 1.5 * E, .75)
    s.put(hit(O.strings(r, 50.0, 2.2, 'cello', 3, .3, .5, 1.3, dark=.6), -8), 0, .5)
    s.put(hit(O.sing(r, [(.05, .5, 69, 'm', .6), (.55, 1.0, 74, 'u', .8)], 2.3, breath=.25, attack=.3, release=.9), -8), 0, .85)
    return s.out(1.1)


@sting('warden', 4.6)
def warden(r):
    """A gate of bronze falls shut, and what stands before it draws breath."""
    s = Stage(4.6)
    s.put(hit(big(r, 40, .7, 5, 2.4, 1.6), 0), 0, .3, .1)
    s.put(hit(edges(temple_bell(r, 4.0, 73.4, 10, .0022, .9), .001, 2), -4), .0, .5)
    s.put(hit(O.chains(r, 1.1, 40, 1500, True), -13), .06, .35)
    s.put(hit(low(r, 39, 2.1, .5, 1.0, 2200), -3), 3 * E, .4)
    s.put(hit(low(r, 38, 2.0, .3, 1.0, 1900), -4), 3 * E + 1.7, .4)
    s.put(hit(O.scrape_metal(r, 1.2, 150, (18, 70), 30, .8), -11), 1.0, .5)
    return s.out(1.6)


@sting('eclipse', 5.0)
def eclipse(r):
    """The light goes: everything high sinks and thins out, then one low note that is hardly there."""
    s = Stage(5.0)
    t = axis(2.8)
    x = O.bowed_metal(r, 2.8, (420, 5200), 12, .25, (57, 62, 69), .3, .25)
    s.put(hit(x * np.exp(-t / 1.4), -2), 0, .7)
    s.put(hit(O.sing(r, [(.05, .5, 74, 'a', .9), (.55, 1.6, 73, 'o', .7), (2.15, 1.2, 69, 'u', .45)], 4.0, attack=.25, release=1.1, breath=.25, effort=.45), -6), .1, .9)
    s.put(hit(np.sin(2 * np.pi * 36.7 * axis(3.2)) * swell(3.2, .3, 1.5, 1.6) + .35 * np.sin(2 * np.pi * 73.4 * axis(3.2)) * swell(3.2, .3, 1.5, 1.6), -4), 1.6, .1)
    s.put(hit(O.great(r, 38, 2.6, 1.8, .15), -4), 0, .4)
    return s.out(1.3, 28)


@sting('storm', 3.6)
def storm(r):
    """A wall of dust, and the strings that lean against it."""
    s = Stage(3.6)
    e = swell(3.2, .55, 1.8, 1.8)
    x = np.linspace(0, 3.2, len(e))
    s.put(hit(rms1(colour(r, 3.2, lambda f, t: hump(f, 300 + 1500 * np.interp(t, x, e), .9))) * e * drift(r, 3.2, 14, .5, 1), -9), 0, .4)
    for m, db in ((38, -3), (39, -7), (45, -6), (51, -12)):
        y = O.strings(r, m + 0.0, 3.0, 'bass' if m < 42 else 'cello', 3, .75, .9, 1.3, shake=.15, dark=.42)
        y = y * (1 - .55 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(11 + 4 * drift(r, len(y) / SR, 2, -1, 1))[:len(y)] / SR)))[:, None]
        s.put(hit(y, db), .1, .45)
    s.put(hit(big(r, 46, .5, 4, 2.0, 1.3), -1), 6 * E, .35)
    return s.out(1.6)


@sting('toll', 3.8)
def toll(r):
    """Under the great bell: everybody who can play low plays, and lets the bell have the rest."""
    s = Stage(3.8)
    s.put(hit(low(r, 38, 3.0, .12, .8, 1500), -2), 0, .45)
    s.put(hit(O.strings(r, [(0, 45), (1.2, 45), (2.6, 44)], 3.0, 'cello', 3, .6, .05, 2.0, dark=.5), -8), 0, .5)
    s.put(hit(big(r, 41, .5, 4, 2.4, 1.6), 0), 0, .3)
    s.put(hit(women(r, (57, 62), 3.0, 'o', .5, 1.6), -9), .1, .9)
    return s.out(1.5)


@sting('crane', 2.6)
def crane(r):
    """A call from high up."""
    s = Stage(2.6)
    s.put(flat(O.reed(r, [(0, .20, 69, 'open', .8), (.20, .42, 74, 'open', 1), (.62, .8, 72, 'low', .6)], 1.8, attack=.04, release=.5), -18), 0, .65)
    s.put(hit(O.glass(r, 86, 2.2, .4, 1.6), -13), E, .8)
    s.put(hit(O.strings(r, 57.0, 1.9, 'cello', 3, .35, .4, 1.1, dark=.55), -11), 0, .5)
    s.put(hit(O.great(r, 62, 1.2, .8, .2), -6), 0, .35)
    return s.out(1.1)


@sting('last', 3.6)
def last(r):
    """The last point: three blows, and one voice that has waited for this."""
    s = Stage(3.6)
    for k, g in ((0, 0), (2.5, -4), (4, -2)):
        s.put(hit(big(r, 50 if k == 0 else 58, .7, 4, 1.6, 1.0), g), k * E, .3, .1)
    s.put(hit(O.sing(r, [(0, .26, 72, 'a', .9), (.26, 1.5, 74, 'a', 1), (1.76, .3, 72, 'a', .8), (2.06, .8, 69, 'o', .6)], 3.4, vib=(5.4, .42, .4), attack=.07, release=.7, effort=.75), -3), 0, .75)
    s.put(hit(low(r, 38, 2.6, .35, .8, 1800), -5), 0, .4)
    return s.out(1.4)


@sting('break', 1.5, 40, 32000)
def break_(r):
    """The silence breaks."""
    s = Stage(1.5)
    s.put(hit(big(r, 47, .95, 5, 1.5, .9), 0), 0, .2, .15)
    s.put(hit(O.crew(r, lambda: O.frame(r, 'slap', 88, 1), 4, .006), -4), 0, .1, .25)
    s.put(hit(O.crew(r, lambda: O.stick(r, 1000, .9), 4, .005), -9), 0, .1, .25)
    s.put(hit(O.pipe(r, 293.7, 1.2, .7, .8), -10), 0, .4)
    return s.out(1.7, snap=1.6)


@sting('first', 1.3, 40, 32000)
def first(r):
    s = Stage(1.3)
    s.put(hit(big(r, 60, .5, 3, 1.2, .7), 0), 0, .2, .15)
    for k, g in ((1.5, -9), (2, -7), (2.5, -5)):
        s.put(hit(O.frame(r, 'tek', 116, .7), g), k * E, .1, .25)
    s.put(hit(O.frame(r, 'dum', 88, .7), -4), 3 * E, .1, .25)
    return s.out(snap=.8)


def render(name, r):
    f, sec = STINGS[name][:2]
    y = f(r)
    assert abs(len(y) - N(sec)) < 2, name
    return y
