"""
What a scholar's desk and a small ensemble can sound like: interface, match announcements, rewards.
Lacquer, paper, seal stone, coins, bronze and a lute tuned to the score's D minor pentatonic. Nothing electronic.
"""
import numpy as np

from bodies import (block, clink, cloth, drum, flap, gong, latch, paper, pluck, ratchet, small_bell, solid,
                    temple_bell, wood)
from dsp import (N, add, burst, colour, drift, edges, finish, hump, kit, lp, mic, norm, rms1, sound, swell, thump,
                 zeros)

D4, F4, G4, A4, C5, D5, F5, G5, A5, C6, D6 = 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86


def stamp(r, g=1.0):
    """A stone seal pressed through ink paste onto paper on a wooden desk."""
    y = zeros(.45)
    add(y, thump(.25, 122, .13, 1.1, .009), 0, .7)
    add(y, wood(r, .3, 230, .0010, .055, 130, 24), 0, .55)
    add(y, burst(r, .08, 300, 2400, .04), 0, .55)
    add(y, paper(r, .12, 900, [1, .5, .2, 0], .8), .002, .20)
    suck = rms1(colour(r, .16, lambda f, t: hump(f, 1400, .8))) * swell(.16, .3, 1, 2)               # the paste lets go
    add(y, norm(suck), .06, .07)
    return norm(y) * g


def coins(r, n, sec, f=3300):
    y = zeros(sec + .4)
    t = 0
    for k in range(n):
        add(y, clink(r, .28, f * r.uniform(.86, 1.16), .0045, .00006), t, r.uniform(.4, 1) * (1 - .5 * k / n))
        t += r.exponential(sec / n * .8) + .008
    return norm(y)


# --------------------------------------------------------------- interface

@sound('tap', 3, 56)
def tap(r, i):
    """Fingertip on a lacquered tray."""
    y = zeros(.14)
    add(y, wood(r, .12, 520 * [1, 1.06, .95][i], .0007, .055, 260, 14), 0, 1)
    add(y, burst(r, .012, 900, 5200, .006), 0, .35)
    add(y, solid(r, .04, 1900, 600, .05, .0002, 8, .003, .02), 0, .15)
    return finish(mic(y, 170, 12000), floor=-44)


@sound('back', 2, 56)
def back(r, i):
    y = zeros(.26)
    s = rms1(colour(r, .17, lambda f, t: hump(f, 3400 - 9000 * t, .8))) * swell(.17, .35, 1, 1.4) * drift(r, .17, 60, .4, 1)
    add(y, norm(s), 0, .5)
    add(y, wood(r, .12, 390, .0009, .07, 200, 14), .10, .5)
    return finish(mic(y, 170, 12500), start=.002, floor=-42)


@sound('card', 3, 56)
def card(r, i):
    """A stiff card slides over the table and is set down."""
    y = zeros(.3)
    s = rms1(colour(r, .15, lambda f, t: hump(f, 4300, .8))) * swell(.15, .6, 1.4, .8) * drift(r, .15, 60, .5, 1)
    add(y, norm(s), 0, .36)
    add(y, burst(r, .03, 700, 7500, .014), .14, .6)
    add(y, wood(r, .12, 460 * r.uniform(.95, 1.05), .0006, .07, 230, 14), .14, .6)
    return finish(mic(y, 170, 14000), start=.003, floor=-42)


@sound('equip', 2, 56)
def equip(r, i):
    y = zeros(.55)
    add(y, cloth(r, .3, 1600), 0, .22)
    add(y, latch(r, 2000, 380), .07, .9)
    add(y, clink(r, .3, 2300, .006), .098, .22)
    return finish(mic(y, 110, 14500, .5, 1.2), floor=-42)


@sound('error', 1, 48)
def error(r, i):
    """Two dull knocks: this drawer is locked."""
    y = zeros(.4)
    for t, g in ((0, 1), (.115, .8)):
        add(y, wood(r, .16, 205, .0016, .10, 120, 14), t, g)
        add(y, thump(.12, 135, .07, .8, .008), t, .4 * g)
    return finish(mic(y, 110, 7000, 0, 1.4), floor=-42)


@sound('buy', 1, 56, parts=True)
def buy(r, i):
    y = zeros(1.0)
    add(y, coins(r, 7, .26), 0, .55)
    add(y, stamp(r), .36, 1)
    return finish(mic(y, 100, 15000), floor=-44)


@sound('unlock', 1, 40, 32000)
def unlock(r, i):
    """Key in a sliding bronze lock, the shackle springs, a wind bell answers."""
    y = zeros(1.9)
    add(y, ratchet(r, [(0, .4), (.05, .5), (.09, .7)], 2300, 540), 0, .5)
    add(y, latch(r, 1750, 340, .012), .20, 1)
    add(y, small_bell(r, 1.6, 1174.7, 1.5, .0003, 'wind'), .25, .34)
    add(y, small_bell(r, 1.5, 1760, 1.2, .0003, 'wind'), .36, .20)
    return finish(mic(y, 110, 15000), floor=-44, tail=.15)


@sound('claim', 1, 48)
def claim(r, i):
    y = zeros(1.3)
    add(y, stamp(r), 0, 1)
    add(y, small_bell(r, 1.2, 1174.7, 1.1, kind='bowl'), .03, .26)
    return finish(mic(y, 95, 15000), floor=-44, tail=.12)


@sound('capsule', 1, 56)
def capsule(r, i):
    """A folded paper packet is opened; something inside rolls about."""
    y = zeros(1.25)
    for k, t in enumerate((0, .17, .32, .46)):
        add(y, paper(r, .22, 1300, [0, 1, .6, .3, 0], .9 + .08 * k), t, .7)
        add(y, flap(r, .08, 380 + 60 * k, .2), t + .03, .25)
    for t in (.60, .70, .79, .86, .92):
        add(y, wood(r, .1, r.uniform(780, 1150), .0003, .06, 260, 14), t, r.uniform(.2, .5))
    return finish(mic(y, 120, 14500), floor=-42)


def chord(r, y, notes, at, step, g=.5, bright=1.15, t60=1.8):
    for k, m in enumerate(notes):
        add(y, pluck(r, m, 1.9, bright, .14, t60), at + step * k, g * (.85 + .15 * r.random()))


def reveal(k, sec, notes):
    def f(r, i):
        y = zeros(sec)
        add(y, paper(r, .24, 1100, [0, 1, .7, .3, 0]), 0, .45)
        add(y, stamp(r), .13, .85)
        if k > 0:
            add(y, small_bell(r, 1.4, [0, 880, 1174.7, 1174.7][k], .8 + .4 * k, kind='bowl'), .15, .30)
        if notes:
            chord(r, y, notes, .17, .085, .42)
        if k > 1:
            add(y, small_bell(r, 1.6, 1760, 1.5, .0003, 'wind'), .17 + .085 * len(notes), .22)
        if k > 2:
            add(y, drum(r, .9, 104, .45, .6), .13, .55)
            g = norm(gong(r, sec - .13, 165, 4.2, .0012, 1.0, 170))
            add(y, edges(g, 0, .9), .13, .34)
        return finish(mic(y, 85, 15000), floor=-46, tail=.15)
    return f


sound('reveal0', 1, 48)(reveal(0, .7, ()))
sound('reveal1', 1, 48)(reveal(1, 1.5, (A4, D5)))
sound('reveal2', 1, 48)(reveal(2, 1.9, (A4, D5, F5, A5)))
sound('reveal3', 1, 40, 32000)(reveal(3, 2.4, (D4, A4, D5, F5, A5, D6)))


@sound('levelup', 1, 48)
def levelup(r, i):
    y = zeros(2.2)
    add(y, drum(r, .8, 128, .38, .5), 0, .5)
    chord(r, y, (D5, F5, G5, A5, D6), 0, .10, .5)
    add(y, small_bell(r, 1.7, 587.3, 1.7, kind='bowl'), .40, .42)
    return finish(mic(y, 85, 15000), floor=-46, tail=.15)


@sound('story', 1, 40, 32000)
def story(r, i):
    """A loaded brush draws one stroke, the seven-string answers."""
    y = zeros(2.3)
    b = rms1(colour(r, .75, lambda f, t: hump(f, 1500 + 900 * t, 1.0) + .2 * hump(f, 420, .8))) * swell(.75, .3, .9, 1.4) * drift(r, .75, 24, .45, 1)
    add(y, norm(b), 0, .40)
    add(y, pluck(r, D4 - 12, 2.0, .8, .22, 3.2, .03), .42, .75)
    add(y, pluck(r, A4 - 12, 1.7, .8, .22, 2.6), .62, .42)
    return finish(mic(y, 75, 13500), start=.004, floor=-44, tail=.2)


# ------------------------------------------------------------ announcements

@sound('count', 2, 48)
def count(r, i):
    """Temple block, the players hold their breath."""
    y = zeros(.45)
    add(y, block(r, 640, .4, .10), 0, 1)
    add(y, block(r, 1010, .3, .06), 0, .35)
    add(y, drum(r, .4, 165, .2, .2), 0, .22)
    return finish(mic(y, 130, 13500), floor=-44)


@sound('go', 1, 48)
def go(r, i):
    y = zeros(2.4)
    for t, g in ((0, 1), (.006, .6)):                                    # clapper boards
        add(y, wood(r, .2, 980, .00012, .035, 410, 22), t, .8 * g)
    add(y, drum(r, 1.0, 92, .5, .9), .004, 1)
    add(y, edges(norm(gong(r, 2.3, 165, 3.6, .001, 1.0, 170)), 0, 1.1), .004, .50)
    return finish(mic(y, 70, 15000, 0, 1.4), floor=-46, tail=.2)


@sound('round_win', 1, 40, 32000)
def round_win(r, i):
    y = zeros(2.6)
    add(y, drum(r, 1.0, 98, .5, .7), 0, .8)
    add(y, drum(r, .8, 130, .4, .6), .30, .55)
    chord(r, y, (A4, C5, D5), 0, .15, .55)
    chord(r, y, (D5, A5), .45, .004, .5)
    add(y, small_bell(r, 2.0, 587.3, 2.0, kind='bowl'), .45, .42)
    add(y, edges(norm(gong(r, 2.0, 165, 3.2, .0014, .7, 150)), 0, 1.0), .45, .26)
    return finish(mic(y, 75, 15000, 0, 1.2), floor=-46, tail=.2)


@sound('round_lose', 1, 40, 32000)
def round_lose(r, i):
    y = zeros(2.5)
    add(y, lp(drum(r, 1.0, 88, .5, .1), 700, 1), 0, .8)
    for t, m, g in ((.02, G4, .55), (.30, F4, .5), (.62, D4, .6)):
        add(y, pluck(r, m, 1.8, .8, .22, 2.0, -.02), t, g)
    add(y, lp(norm(temple_bell(r, 1.8, 146.8, 5, .003, .6)), 1600, 1) * np.linspace(1, 0, N(1.8)) ** 1.2, .62, .36)
    return finish(mic(y, 75, 12000), floor=-46, tail=.2)


@sound('victory', 1, 32, 24000)
def victory(r, i):
    """The kit's victory gong as it is, with a drum under its first stroke."""
    y = kit('victory_gong')
    add(y, drum(r, 1.0, 96, .5, .7), 0, .40)
    add(y, small_bell(r, 2.4, 587.3, 2.4, kind='bowl'), .01, .10)
    return finish(edges(y, 0, .4), floor=-52)


@sound('loss', 1, 32, 24000)
def loss(r, i):
    y = zeros(4.1)
    add(y, norm(temple_bell(r, 4.1, 110, 14, .0035, .8)) * np.cos(np.linspace(0, np.pi / 2, N(4.1))) ** .8, 0, .85)
    add(y, lp(drum(r, 1.0, 84, .5, .1), 600, 1), 0, .4)
    for t, m, g in ((.55, A4, .30), (1.0, F4, .28), (1.5, D4, .34)):
        add(y, pluck(r, m, 2.0, .75, .22, 2.4), t, g)
    return finish(mic(y, 65, 12000), floor=-50, tail=.4)


def medal(k):
    def f(r, i):
        y = zeros([1.0, 1.5, 2.4][k])
        add(y, kit('seal_0%d' % (1 if k == 0 else 2)), 0, .8)
        add(y, stamp(r), 0, .35)
        if k:
            add(y, drum(r, .8, [0, 124, 100][k], .4, .5 + .2 * k), 0, .45)
            chord(r, y, [(), (D5, A5), (D5, F5, A5, D6)][k], .05, .07, .36)
        if k == 2:
            add(y, small_bell(r, 2.0, 587.3, 2.0, kind='bowl'), .03, .34)
            add(y, edges(norm(gong(r, 2.3, 165, 3.6, .001, 1.0, 160)), 0, 1.0), 0, .24)
        return finish(mic(y, 80, 15000), floor=-46, tail=.15)
    return f


for _k in range(3):
    sound('medal%d' % (_k + 1), 1, 48)(medal(_k))
