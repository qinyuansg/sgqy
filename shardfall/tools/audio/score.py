"""
The score. Everything runs on the grid of the owner's kit, 24 bars of 1.25 s in 6/8, and in its key, so any two pieces can
sound together and change over on any beat:

    sand     16 bars  breath, a low bowed string, metal far away: the air between two shots
    pulse     8 bars  a heart, and something dry that ticks
    voice    24 bars  a woman in a very large room, and a reed that answers her; follows the chords of the kit
    war      16 bars  the drums: a steady pulse, and accents that never fall where one expects them
    blaze    24 bars  strings bowed until they growl, struck pipes; follows the chords of the kit
    boss     12 bars  wardens: reeds as thick as an arm, bronze, chains, in a mode with a flat second and fifth
    road     24 bars  open country: wide strings, a hum, a soft drum at walking pace; follows the chords of the kit
    eclipse  12 bars  a finger on the rim of a glass, and the lowest note there is
    veil     24 bars  the kit's own song (lute, strings, flute). With road it is the menu, over the drums of war it is the kit's
                      RedThread: the piece the last point of a match is played to
    fold      9 s     the kit's LastFold, the end
    mix      24 bars  one ready mix for players that cannot mix

The game mixes the pieces (js/audio.js, "director"). Loops of 8, 12, 16 and 24 bars side by side: it takes 48 bars until the
same moment comes back. Pieces that hold one harmony (sand, pulse, war, eclipse) stay on D and A, under every chord there is.
"""
import numpy as np

import orchestra as O
from bodies import cloth, gong, small_bell, temple_bell, wood
from dsp import (KIT, N, SR, add, axis, bp, burst, colour, drift, edges, hp, hump, kit_wav, lin, lp, norm, reso, rms1, sat,
                 shelf, swell, thump, zeros)

BAR = 1.25
E = BAR / 6                                                                    # an eighth note
BARS = 24
# two bars each: root, fifth and colour notes of the kit's harmony (score/source/loom.py in the kit)
CHORDS = [(38, 45, 50, 57, 64), (34, 41, 50, 53, 60), (36, 43, 50, 55, 64), (38, 45, 53, 57, 62), (41, 48, 53, 57, 60), (36, 43, 50, 55, 62),
          (34, 41, 50, 57, 60), (33, 40, 50, 55, 64), (38, 45, 53, 57, 64), (43, 50, 55, 57, 65), (34, 41, 50, 57, 62), (36, 43, 50, 55, 64)]


def kit_music(name, ch=2):
    return kit_wav('%s/../score/%s.wav' % (KIT['path'], name), SR, ch)


def flat(x, db):
    """Something that lasts, at a level (rms)."""
    return x / max(np.sqrt(np.mean(np.square(x))) * (2 ** .5 if np.ndim(x) > 1 else 1), 1e-9) * lin(db)


def hit(x, db):
    """A blow, at a level (peak)."""
    return x / np.max(np.abs(x)) * lin(db)


def master(y, loud, drive=1.0, low=30, peak=-1.6):
    """Loop y at a loudness; what sticks out is rounded off, not cut."""
    import look
    y = O.circle(lambda x: hp(x, low, 2), y)
    for _ in range(4):
        y = y * lin(loud - look.lufs(y, SR))
        top = lin(peak)
        knee = .55 * top
        a = np.abs(y)
        y = np.sign(y) * np.where(a > knee, knee + (top - knee) * np.tanh((a - knee) * drive / (top - knee)), a)
    return y


# ------------------------------------------------------------------ calm

def sand(r, h, yard):
    L = O.Loop(16 * BAR)
    for k in range(4):                                                         # one bow stroke of four bars after the other
        for m, db, p, pan in ((38, -24, .30, -.15), (45, -35, .28, .25), (50, -34, .25, -.3)):
            x = O.strings(r, m, 4 * BAR + 1.6, 'bass' if m < 45 else 'cello', 3, p, 1.3, 1.5, shake=.04, dark=.62)
            x = np.stack([lp(x[:, c], 900, 1) for c in (0, 1)], 1)
            L.put(flat(x, db + r.uniform(-1.5, 1)), k * 4 * BAR + r.uniform(-.1, .1), 0, 1, .2 if m == 38 else .6)
    for bar, sec, n, pan, db in ((1.6, 7.5, 9, -.6, -31), (6.2, 5.0, 6, .7, -34), (9.5, 8.0, 10, .45, -30.5), (13.4, 5.5, 7, -.4, -34)):
        x = O.bowed_metal(r, sec, (290, 3600), n, r.uniform(.45, .62), (50, 57, 64), .25, .16)
        L.put(flat(x, db), bar * BAR, pan, 1, .92)
    for bar, pan, db in ((0.4, -.2, -33), (5.3, .3, -35), (10.8, .1, -33)):      # it breathes, but not like a machine
        L.put(flat(O.gasp(r, 1.5, False), db - 3), bar * BAR, pan, 1, .4)
        L.put(flat(O.gasp(r, 2.9, True, .92), db), bar * BAR + 1.75, pan, 1, .5)
    L.put(flat(lp(O.scrape_metal(r, 1.9, 190, (14, 34)), 2600, 1), -39), 14.2 * BAR, .8, 1, .97)
    hiss = np.stack([colour(r, 16 * BAR + 2, lambda f, t: hump(f, 3600, .8) + .4 * hump(f, 700, .9)) * drift(r, 16 * BAR + 2, .5, .05, 1) ** 2 for _ in (0, 1)], 1)
    n, m = L.n, N(2)
    u = np.linspace(0, np.pi / 2, m)[:, None]
    z = hiss[:n].copy()
    z[:m] = z[:m] * np.sin(u) + hiss[n:n + m] * np.cos(u)
    return L.out(h) + flat(z, -41)


def heart(r, g=1.0, close=False):
    """Heard through the chest: two valves, and the blood behind them."""
    y = zeros(.62)
    for at, f, a, t60 in ((0, 56, 1.0, .24), (.29, 67, .62, .17)):
        x = O.great(r, f * r.uniform(.98, 1.02), .32, t60, .30)
        add(y, x, at, a)
        add(y, lp(burst(r, .09, 120, 420, .055, .004), 380, 2), at, 1.4 * a)
    return norm(sat(norm(y), 2.6)) * g


def pulse(r, h, yard):
    L = O.Loop(8 * BAR)
    for bar in range(8):
        L.put(hit(heart(r), -5 + r.uniform(-1, .5)), bar * BAR, 0, 1, .10)
        if bar in (3, 6, 7):
            L.put(hit(heart(r), -10), bar * BAR + 3 * E, 0, 1, .10)
    want = [1, 0, .5, .25, .7, .2, .85, .1, .55, .3, .75, .45]                 # how likely each sixteenth of a bar is struck
    for bar in range(8):
        for k in range(12):
            if r.random() < want[k] * (.35 if bar in (3, 7) else 1):
                x = O.stick(r, r.choice([1900, 2300, 2700]), .9)
                x = .4 * hp(x, 5200, 2) + .10 * x + .5 * norm(burst(r, .12, 5200, 12000, .012 + .01 * r.random()))
                L.put(hit(x, -15 - 9 * r.random() ** 1.5 + (3 if k in (0, 6) else 0)), (bar * 6 + k / 2) * E + r.normal(0, .003), 0, 1, .06)
    for bar, k in ((1, 5), (4, 2), (6, 4)):                                      # nails on a skin
        for j in range(5):
            L.put(hit(O.frame(r, 'brush'), -24 + j), (bar * 6 + k + j / 4) * E, 0, 1, .15)
    return L.out(yard)


SONG = [  # bar, eighth, length in eighths, note, shape, loudness: a line in D minor that waits a lot. Two phrases of a voice ...
    (1, 2, 7, 62, 'u', .55), (2, 3, 2, 64, 'o', .7), (2, 5, 8, 65, 'a', .85), (4, 1, .7, 67, 'a', .8), (4, 1.7, .7, 65, 'a', .75), (4, 2.4, 9, 62, 'o', .55),
    (7, 3, 3, 67, 'u', .6), (8, 0, 6, 69, 'a', .9), (9, 0, 5, 72, 'a', 1.0), (9, 5, .8, 74, 'a', 1.0), (9, 5.8, .8, 72, 'a', .95), (10, .6, 8, 69, 'a', .8), (11, 2.6, 3, 67, 'o', .6), (11, 5.6, 7, 65, 'u', .45)]
REPLY = [  # ... and what the reed has to say to it
    (14, 1, 6, 57, 'low', .6), (15, 1, 1.0, 58, 'low', .75), (15, 2, 4, 57, 'low', .7), (16, 0, 3, 60, 'open', .8), (16, 3, 8, 62, 'open', 1.0), (17, 5, .6, 63.5, 'open', .9), (17, 5.6, .6, 62, 'open', .9),
    (18, .2, 5, 60, 'open', .8), (18, 5.2, 9, 57, 'low', .6)]


def phrase(notes):
    """Bars and eighths -> seconds, with the small liberties a person takes."""
    first = notes[0][0] * 6 + notes[0][1]
    return first * E, [((b * 6 + k - first) * E + .05, d * E + .02, m, s, g) for b, k, d, m, s, g in notes]


def split(notes):
    """Cut a line where it breathes."""
    out, end = [[]], None
    for q in notes:
        at = q[0] * 6 + q[1]
        if end is not None and at > end + .5:
            out.append([])
        out[-1].append(q)
        end = at + q[2]
    return out


def voice(r, h, yard):
    L = O.Loop(BARS * BAR)
    for p in split(SONG):
        at, notes = phrase(p)
        sec = notes[-1][0] + notes[-1][1] + .4
        x = O.sing(r, notes, sec, vib=(5.1, .38, .5), breath=.20, tilt=1.05, release=.7, effort=.55)
        L.put(flat(x, -19), at, -.12, 1, .82)
        x = O.sing(r, [(a + .03, b, m - 12, 'm' if s == 'u' else s, g * .8) for a, b, m, s, g in notes], sec, vib=(4.6, .25, .7), breath=.3, tilt=1.35, release=.8, effort=.35)      # someone hums it an octave below
        L.put(flat(x, -31), at, .35, 1, .95)
    for p in split(REPLY):
        at, notes = phrase(p)
        x = O.reed(r, notes, notes[-1][0] + notes[-1][1] + .4, release=.5)
        L.put(flat(x, -22), at, .30, 1, .72)
    return L.out(h)


# ------------------------------------------------------------------ fight

def war(r, h, yard):
    L = O.Loop(16 * BAR)
    low = [((0, 1), (5, .7), (8, .85)), ((0, 1), (3, .55), (7, .9), (10, .7)), ((0, .95), (5, .75), (8, .9), (11, .5)), ((0, 1), (4.5, .8), (6, .6), (9.5, .85)),
           ((0, 1), (5, .8), (8, .9)), ((0, .9), (3, .6), (7, 1), (10, .8)), ((0, 1.1), (9, .5)), ((0, 1), (2, .6), (5, .85), (7, .7), (10, .95), (11, .6))]
    for p, hits in enumerate(low):
        for k, g in hits:
            x = O.crew(r, lambda: O.great(r, (r.uniform(38, 42) if k == 0 and p % 4 == 0 else r.uniform(58, 66)), 2.0, 1.0, .35 + .5 * g), 4, .008)
            L.put(hit(x, -7.5 + 20 * np.log10(g)), (p * 12 + k) * E, 0, 1, .32)
    group = [3, 3, 2, 2, 2, 2, 2, 3, 3, 2, 5, 4, 3, 3, 2, 2, 3, 2, 3, 3, 2, 4, 5, 3, 3, 3, 2, 2, 2, 3, 2, 2, 3, 2]      # where the accents of the middle drums fall
    strong, k = set(), 0
    for g in group:
        strong.add(k)
        k += g
    for k in range(96):                                                        # the pulse itself: three men who never stop, almost
        p = k // 12
        if p == 6 and k % 12 > 1:
            continue
        g = 1.0 if k in strong else (.34 if k % 3 else .5) * r.uniform(.7, 1.15)
        x = O.crew(r, lambda: O.frame(r, 'dum', r.uniform(82, 90), .3 + .6 * g), 3, .007)
        L.put(hit(x, -9.5 + 20 * np.log10(g)), k * E, -.15, 1, .28)
    for side, f, seed in ((-.65, 118, 0), (.6, 131, 1)):                       # two frame drums talk over each other
        for p in range(8):
            for k in range(24):
                on = (k + 3 * seed) % 3 == 1
                if r.random() > (.62 if on else .30) * (1.25 if p in (3, 7) else .4 if p == 6 else 1) * (.55 if (p + seed) % 2 else 1):
                    continue
                kind = r.choice(['tek', 'tek', 'dum', 'slap'], p=[.34, .34, .20, .12])
                x = O.frame(r, kind, f, r.uniform(.4, 1))
                L.put(hit(x, {'tek': -12.5, 'dum': -12, 'slap': -11}[kind] - 8 * r.random() ** 1.4), (p * 12 + k / 2) * E + r.normal(0, .005), side, 1, .13)
        for p in (1, 3, 5, 7):                                                 # a roll with the fingers into the next phrase
            n = 9 if seed else 7
            for j in range(n):
                L.put(hit(O.frame(r, 'tek', f * 1.1, .5), -23 + 10 * j / n), (p * 12 + 12 - (n - j) * .36) * E + r.normal(0, .003), side * .8, 1, .15)
    for p in (2, 5, 7):                                                        # sticks on the rims: four against the six
        for k in range(8):
            if r.random() < .85:
                x = O.crew(r, lambda: O.stick(r, r.uniform(980, 1250), .7), 4, .006)
                L.put(hit(x, -13 - 5 * r.random()), (p * 12 + 1.5 * k) * E, 0, 1, .2)
    for bar, k, pan, db, drop in ((3, 0, .5, -13, True), (8, 3, -.5, -16, True), (12, 0, .2, -10, True), (13, 3, -.3, -18, False), (15, 0, .6, -16, False)):
        L.put(hit(O.chains(r, 1.0 if drop else .4, 30 if drop else 14, r.uniform(1700, 2300), drop), db), (bar * 6 + k) * E, pan, 1, .3)
    for bar, db in ((7, -15), (15, -12)):                                      # iron on iron, up to the next blow
        x = O.scrape_metal(r, 1.22, 240, (26, 95))
        L.put(hit(x * np.linspace(.15, 1, len(x)) ** 1.6, db), bar * BAR, .3 if bar > 8 else -.4, 1, .45)
    for p, k in ((1, 7), (3, 6), (5, 7), (7, 10), (7, 11)):                      # and the men breathe out with the blow
        x = O.crew(r, lambda: edges(O.gasp(r, .26, True, r.uniform(.8, 1.0)), .004, .1), 4, .014)
        L.put(hit(x, -17), (p * 12 + k) * E, 0, 1, .4)
    return L.out(yard) + .22 * O.around(L.send, h)


def blaze(r, h, yard):
    L, D = O.Loop(BARS * BAR), O.Loop(BARS * BAR)
    beat = [(1, 0, 0, .8, 0, 0), (1, 0, .7, 0, .8, 0), (1, 0, 0, .8, 0, .6), (.9, .5, 0, 1, 0, .7)]
    for bar in range(BARS):
        c = CHORDS[bar // 2]
        acc = beat[(bar * 7 + bar // 4) % 4]
        for k in range(6):
            g = max(acc[k], .42)
            for octave, db, kind, n in ((0, -11, 'bass', 2), (12, -13.5, 'cello', 2)):
                if octave and bar % 8 in (0, 1) and not acc[k]:
                    continue
                m = c[0] + octave + (12 if c[0] < 36 else 0) + (7 if k == 5 and bar % 4 == 3 else 0)
                x = O.strings(r, m + 0.0, .13 + .06 * g, kind, n, .5 + .35 * g, .012, .05, shake=0, accent=1.2 * g, dark=.38)
                x = x * (1 + 1.4 * np.exp(-np.arange(len(x)) / SR / .035))[:, None]
                D.put(hit(x, db + 26 * np.log10(g)), (bar * 6 + k) * E + r.normal(0, .003), 0, 1, .22)
    for bar, bars, db in ((2, 2, -15), (6, 2, -16.5), (10, 2, -14), (14, 2, -12.5), (17, 1, -17), (18, 2, -14.5), (22, 2, -11)):      # the long growl
        c = CHORDS[bar // 2]
        root = c[0] if c[0] < 41 else c[0] - 12
        x = O.horn(r, root + 0.0, bars * BAR + .5, .72, 3, .8, 1700)
        L.put(hit(x, db), bar * BAR, 0, 1, .42)
        x = O.horn(r, root + 12.0, bars * BAR + .4, .76, 2, .5, 2100, 'cello')
        L.put(hit(x, db - 6), bar * BAR + .05, .2, 1, .5)
    pat = [1, 0, .4, .7, 0, .45, .9, 0, .35, .8, .3, 0]
    for bar in range(BARS):                                                     # hammers on pipes, one of them held by a hand
        if bar % 8 < 2:
            continue
        for k in range(12):
            g = pat[(k + 5 * (bar % 3)) % 12] * r.uniform(.75, 1.1)
            if g < .2 or r.random() < .12:
                continue
            x = O.pipe(r, (440 if k % 3 else 587.3) * (1 if bar % 4 < 3 else .75) * r.uniform(.995, 1.005), .5, .32, .35 + .5 * g, .75 - .5 * g)
            D.put(hit(x, -12 + 20 * np.log10(g)), (bar * 6 + k / 2) * E + r.normal(0, .003), 0, 1, .3)
    return L.out(h) + D.out(yard) + .15 * O.around(D.send, h)


def boss(r, h, yard):
    L = O.Loop(12 * BAR)
    for bar, n, m, g in ((0, 2, 38, .8), (2, 2, 39, .95), (4, 1.5, 38, .8), (6, 2, 44, 1.0), (8, 2, 39, .9), (10, 1.5, 38, .75)):       # it speaks in two-bar breaths
        for d, db, pan in ((0, -20, -.2), (.09, -21, .25), (-12, -20, 0), (7 if m != 44 else 6, -27, .1)):
            nn = [(.04, .5, m + d - 1, 'low', g * .8), (.54, n * BAR - .75, m + d, 'open', g)]
            x = O.reed(r, nn, n * BAR + .2, vib=(3.6, .16, .9), breath=.035, attack=.12, release=.5, even=.5, slide=.13)
            t = axis(n * BAR + .2)
            x = x * (1 - .32 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(19 + 4 * drift(r, n * BAR + .2, 3, -1, 1)) / SR)))[:len(x)]
            L.put(flat(sat(norm(x), 1.4), db), bar * BAR + r.uniform(0, .03), pan, 1, .4)
    for bar in range(12):                                                        # a step with a limp
        for k, g in ((0, 1), (3.5, .55)) if bar % 4 != 3 else ((0, 1), (2, .5), (3.5, .7), (5, .6)):
            x = O.crew(r, lambda: O.great(r, r.uniform(40, 46), 2.2, 1.5, .3 + .3 * g), 3, .012)
            L.put(hit(x, -4 + 20 * np.log10(g)), (bar * 6 + k) * E, 0, 1, .35)
        x = O.pipe(r, 196 * r.uniform(.99, 1.01), .9, .6, .5)
        L.put(hit(x, -13), (bar * 6 + 3.5) * E, .3, 1, .5)
    for bar, hum, db in ((0, 73.4, -7), (6, 77.8, -9)):                        # bronze, as large as a gate
        x = temple_bell(r, 6.0, hum, 12, .0030, .9)
        L.put(hit(edges(x, .001, 3.0), db), bar * BAR, -.1, 1, .55)
    for bar, db in ((3, -11), (9, -10), (11, -13)):
        L.put(hit(O.chains(r, 1.3, 40, 1500, False), db), bar * BAR, .4 if bar == 9 else -.4, 1, .35)
    for bar in (5, 11):
        x = O.scrape_metal(r, 1.22, 150, (18, 60), 30, .8)
        L.put(hit(x * np.linspace(.2, 1, len(x)) ** 1.4, -12), bar * BAR, 0, 1, .45)
    return L.out(h)


# ------------------------------------------------------------------ the road

def road(r, h, yard):
    L = O.Loop(BARS * BAR)
    for j, c in enumerate(CHORDS):
        at = j * 2 * BAR - .35
        sec = 2 * BAR + 1.5
        for m, db, kind, pan in ((c[0] + (12 if c[0] < 36 else 0), -24, 'bass', 0), (c[1] + 12, -28, 'cello', -.2), (c[3], -28.5, 'cello', .3), (c[4], -30, 'viola', -.4), (c[2] + 12 if j % 3 == 1 else c[4] + 12, -35, 'viola', .4)):
            x = O.strings(r, m + 0.0, sec, kind, 3, .26, 1.0, 1.35, shake=.07, dark=.66)
            x = np.stack([lp(x[:, q], 2300, 1) for q in (0, 1)], 1)
            L.put(flat(x, db + r.uniform(-1, 1)), at + r.uniform(0, .12), pan, 1, .2 if kind == 'bass' else .62)
    hum = [(0, 0, 11, 69, 'm', .5), (2, 0, 6, 69, 'm', .55), (3, 0, 6, 70, 'u', .6), (4, 0, 12, 67, 'u', .6),
           (8, 0, 9, 69, 'u', .6), (9, 3, 3, 72, 'o', .7), (10, 0, 12, 74, 'o', .75), (12, 0, 9, 69, 'u', .55),
           (16, 0, 9, 69, 'u', .6), (17, 3, 3, 72, 'o', .7), (18, 0, 6, 74, 'o', .8), (19, 0, 6, 72, 'o', .75), (20, 0, 9, 74, 'u', .6), (21, 3, 9, 72, 'm', .5)]
    for p in split(hum):                                                       # three women, far off
        at, notes = phrase(p)
        sec = notes[-1][0] + notes[-1][1] + .5
        for k, (d, db, pan) in enumerate(((0, -28, -.5), (-12, -31, .1), (0.06, -29, .6))):
            x = O.sing(r, [(a + r.uniform(0, .05), b, m + d, s, g) for a, b, m, s, g in notes], sec, vib=(5 + .2 * k, .26, .7), breath=.28, tilt=1.3, attack=.35, release=1.0, effort=.35)
            L.put(flat(x, db), at, pan, 1, .92)
    for bar in range(BARS):                                                    # walking pace
        L.put(hit(O.great(r, 62, 1.4, .8, .08), -17 - (2 if bar % 2 else 0)), bar * BAR, 0, 1, .4)
        if bar % 2:
            L.put(hit(O.great(r, 74, 1.0, .55, .10), -23), (bar * 6 + 4) * E, .15, 1, .4)
        if bar % 4 == 3:
            for j in range(3):
                L.put(hit(O.frame(r, 'brush'), -33 + 2 * j), (bar * 6 + 3 + j) * E, .5, 1, .4)
    for bar, m, pan in ((3.5, 81, .6), (11, 86, -.6), (15.5, 81, -.3), (21, 88, .5)):
        L.put(flat(O.glass(r, m, 4.6, 1.8, 2.2), -39), bar * BAR, pan, 1, .9)
    return L.out(h)


def eclipse(r, h, yard):
    L = O.Loop(12 * BAR)
    for bar, sec, m, db, pan in ((0, 9.5, 81, -24, -.3), (4.5, 9.0, 86, -29, .5), (7.5, 9.0, 81.0, -25, .2), (2.5, 6, 88, -35, .1)):
        L.put(flat(O.glass(r, m, sec, 2.6, 3.0), db), bar * BAR, pan, 1, .6)
    for bar, g in ((0, 0), (6, -3)):
        t = axis(6.5)
        x = (np.sin(2 * np.pi * 36.7 * t) + .35 * np.sin(2 * np.pi * 73.4 * t + 1) + .06 * np.sin(2 * np.pi * 110.1 * t)) * swell(6.5, .3, 1.6, 1.5) * drift(r, 6.5, 2, .85, 1)
        L.put(flat(x, -20 + g), bar * BAR, 0, 1, .12)
    L.put(flat(O.bowed_metal(r, 8, (1500, 5200), 6, .5, (57, 64), .15, .1), -42), 5 * BAR, -.7, 1, .95)
    return L.out(h)


# ------------------------------------------------------------------ all of them

# name -> (function, loudness of the file in LUFS, channels, kbit/s, highest frequency kept)
STEMS = {'sand': (sand, -21, 2, 64, 12500), 'pulse': (pulse, -20, 1, 56, 14500), 'voice': (voice, -19, 1, 56, 11000), 'war': (war, -15.5, 2, 112, 15000),
         'blaze': (blaze, -16, 1, 64, 13500), 'boss': (boss, -16.5, 1, 64, 13500), 'road': (road, -19, 2, 64, 11000), 'eclipse': (eclipse, -22, 2, 56, 10000)}


def halls():
    """The same two for every piece: the great one, and a stone yard for whatever has to stay dry."""
    q = np.random.default_rng(1965)
    return O.hall(q), O.hall(q, 1.7, ((125, .9), (250, 1.2), (500, 1.2), (1000, 1.1), (2000, .9), (4000, .7), (8000, .45)), .009, .5, 1.0, 100)


def stem(name, r):
    """One piece, mastered; stereo even if the file will not be."""
    f, loud = STEMS[name][:2]
    y = f(r, *halls())
    if STEMS[name][2] == 1:
        y = np.repeat(y.mean(1)[:, None], 2, 1)
    return master(y, loud)


def veil():
    return kit_music('Veil')[:N(BARS * BAR)]


def fold():
    return kit_music('LastFold')


def mix(stems):
    """For players that cannot mix stems: the fight as it sounds most of the time. stems: name -> loop."""
    n = N(BARS * BAR)
    y = np.zeros((n, 2))
    for name, g in (('sand', .55), ('pulse', .7), ('voice', .30), ('war', .62)):
        x = stems[name]
        y += g * np.concatenate([x] * int(np.ceil(n / len(x))))[:n]
    return master(y, -17)
