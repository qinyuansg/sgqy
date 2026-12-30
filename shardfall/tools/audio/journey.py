"""
The road from court to court: sheets that are offered, picked and folded, the paper soldiers that stand up out of the sand, small
powers that burn, toll and fly, and the wardens.
"""
import numpy as np

import orchestra as O
from bodies import clink, cloth, creak, drum, flap, paper, punch, small_bell, splash, stone, temple_bell, whoosh, wood
from blows import drop, tear
from dsp import (N, add, axis, bp, burst, colour, crackle, decay, drift, edges, finish, hump, loop, lp, mic, modal, norm, rms1, sat, sound, swell,
                 thump, zeros)


def crease(r, sec=.13, stiff=1.0, press=.5):
    """One fold: the sheet bends, the nail runs along the edge, and it is flat."""
    y = zeros(sec + .06)
    add(y, paper(r, sec, 1500 * stiff, [0, .7, 1, .5, .15, 0], stiff), 0, .8)
    nail = rms1(colour(r, sec * .7, lambda f, t: hump(f, (2600 + 2600 * t / sec) * stiff, .45))) * swell(sec * .7, .7, 1, 1)
    add(y, norm(nail), sec * .3, .34)
    add(y, burst(r, .03, 500, 3500, .012), sec * .95, press)
    return norm(y)


def grains(r, sec, env, lo=1500, hi=9000, rate=8000, power=2.6):
    """Sand that runs, falls or is thrown."""
    return norm(crackle(r, sec, rate, lo, hi, (.0004, .0016), power, env, 5))


@sound('fold_offer', 1, 40, 32000)
def fold_offer(r, i):
    """Three sheets are laid down one beside the other."""
    y = zeros(2.0)
    for k in range(3):
        t = .02 + .19 * k
        slide = rms1(colour(r, .16, lambda f, tt: hump(f, 2100 + 1800 * tt / .16, .8))) * swell(.16, .6, 1.2, 1)
        add(y, norm(slide), t, .30)
        add(y, burst(r, .05, 260, 2400, .02), t + .15, .55)
        add(y, wood(r, .14, 300 + 40 * k, .0006, .07, 150, 16), t + .151, .5)
    add(y, small_bell(r, 1.4, 440, 1.5, kind='bowl'), .55, .34)
    add(y, small_bell(r, 1.3, 659.3, 1.2, kind='bowl'), .555, .13)
    return finish(mic(y, 85, 14500, 0, 1.1), floor=-46, tail=.2)


@sound('fold_pick', 2, 48)
@punch(92, .28, .15, 0, .09)
def fold_pick(r, i):
    """This one: taken up, folded twice, pressed. The bowl under it is touched."""
    y = zeros(1.35)
    add(y, flap(r, .09, 330, .5), 0, .55)
    add(y, crease(r, .12, 1.0), .055, .7)
    add(y, crease(r, .10, 1.12), .175, .8)
    add(y, drum(r, .5, 110, .22, .25), .275, .45)
    for f, g in ((587.3, .42), ([880, 783.99][i], .18)):
        add(y, small_bell(r, 1.05, f, 1.1, kind='bowl'), .277, g)
    return finish(mic(y, 60, 15000, .5, 1.2), floor=-46, tail=.15)


@sound('fold_level', 1, 48)
def fold_level(r, i):
    """The same sheet again, folded finer: four creases that climb, then it stands by itself."""
    y = zeros(1.9)
    for k in range(4):
        add(y, crease(r, .10 - .012 * k, .9 + .13 * k), .095 * k * (1 - .05 * k), .55 + .1 * k)
    add(y, flap(r, .10, 420, .9), .35, .5)
    add(y, drum(r, .6, 96, .3, .4), .40, .6)
    for f, t, g in ((587.3, .40, .42), (880, .455, .28), (1174.7, .51, .16)):
        add(y, small_bell(r, 1.4, f, 1.4, kind='bowl'), t, g)
    return finish(mic(y, 60, 15000, .5, 1.2), floor=-47, tail=.2)


@sound('road_step', 3, 40, 32000)
def road_step(r, i):
    """One stage further: a long stride into loose sand, the pack shifts, a buckle."""
    y = zeros(.95)
    add(y, thump(.24, 92, .14, .8, .014), 0, .8)
    add(y, burst(r, .2, 150, 900, .12, .01), 0, .6)
    add(y, grains(r, .55, [0, .8, .7, 1, .6, .35, .2, .1, .04, 0]), .01, .55)
    add(y, cloth(r, .5, 1200), .10, .40)
    add(y, clink(r, .2, 2300 * r.uniform(.9, 1.1), .009), .23 + r.uniform(0, .05), .09)
    add(y, thump(.2, 104, .12, .8, .012), .36, .45)
    add(y, grains(r, .5, [0, .7, 1, .5, .25, .1, .04, 0]), .36, .35)
    return finish(edges(mic(y, 65, 13500, 0, 1.2), .002, .1), floor=-42)


# ------------------------------------------------------------------ fire, bells, wings

@sound('ignite', 2, 48)
@punch(84, .35, .2, 0, .12)
def ignite(r, i):
    """Paper takes fire: a breath is drawn, then the flame stands."""
    y = zeros(.95)
    e = swell(.7, .22, 1.2, 2.4)
    x = np.linspace(0, .7, len(e))
    puff = colour(r, .7, lambda f, t: hump(f, 170 + 520 * np.interp(t, x, e), .95) + .10 * hump(f, 3000, .9))
    add(y, norm(rms1(puff) * e * drift(r, .7, 30, .45, 1)), .015, 1)
    add(y, burst(r, .03, 1800, 9000, .012), 0, .4)
    add(y, norm(crackle(r, .85, 240, 1500, 9000, (.0006, .003), 1.5, [0, 1, .9, .6, .4, .25, .1, 0])), .04, .5)
    return finish(mic(y, 65, 14500, 0, 1.4), floor=-42, tail=.1)


@sound('burn', 1, 40, 32000, loop=4.4)
def burn(r, i):
    """It burns on: a flame that flutters some ten times a second, fibres that burst."""
    sec = 5.2
    fl = rms1(colour(r, sec, lambda f, t: hump(f, 330, .95) + .13 * hump(f, 2600, .9))) * drift(r, sec, 12, .25, 1) * drift(r, sec, 2, .6, 1)
    y = .22 * fl + .7 * norm(crackle(r, sec, 46, 1200, 8000, (.0008, .004), 1.5, None, 6)) + .28 * norm(crackle(r, sec, 300, 2200, 9500, (.0004, .002), 2.0, None, 5))
    return norm(loop(mic(y, 100, 14000), 4.4, .8), .7)


@sound('toll_small', 2, 40, 32000)
@punch(76, .55, .25, 0, .18)
def toll_small(r, i):
    """A bell no bigger than a bucket, and the ring of air that leaves it."""
    y = zeros(2.3)
    add(y, small_bell(r, 2.2, [293.7, 349.2][i], 2.4, .0003, 'clang'), 0, 1)
    add(y, small_bell(r, 1.8, [587.3, 698.5][i], 1.5, .0002, 'clang'), .002, .28)
    e = swell(.6, .12, 1, 2.2)
    x = np.linspace(0, .6, len(e))
    ring = colour(r, .6, lambda f, t: hump(f, 240 + 1100 * np.exp(-t / .16), .8))
    add(y, norm(rms1(ring) * e), .004, .62)
    add(y, grains(r, .7, [0, .3, 1, .6, .35, .15, .05, 0], 1600, 8000, 3000), .06, .14)       # dust jumps off the floor
    return finish(mic(y, 55, 14000, 0, 1.4), floor=-48, tail=.3)


@sound('crane_dart', 3, 48)
def crane_dart(r, i):
    """A folded bird leaves the hand: four wing beats, each closer to the next, and its own thin whistle."""
    y = zeros(.72)
    t, gap = 0, .085
    for k in range(5):
        add(y, flap(r, .075, 300 + 60 * k, .7), t, [.34, .5, .62, .5, .34][k])
        add(y, norm(rms1(colour(r, .07, lambda f, q: hump(f, 1100, .9))) * swell(.07, .45, 1.4, 1.6)), max(0, t - .014), [.5, .62, .7, .55, .4][k])      # the air under the wing
        t += gap
        gap *= .80
    add(y, whoosh(r, .5, 700, 3300 * r.uniform(.93, 1.08), .35, .55, .3, 1.6, 2.6), .03, .30)
    tt = axis(.42)
    f = (1750 + 900 * np.clip(tt / .12, 0, 1) - 700 * tt) * r.uniform(.96, 1.05)
    air = rms1(colour(r, .42, lambda ff, q: hump(ff, np.interp(q, tt, f), .10), 512)) * swell(.42, .3, 1.5, 2) * (1 + .4 * np.sin(2 * np.pi * 31 * tt))
    add(y, norm(air), .07, .30)
    add(y, paper(r, .3, 800, [.5, 1, .6, .3, 0], 1.3), 0, .34)
    return finish(mic(y, 170, 15500, 1, 1.2), floor=-40)


@sound('sand_burst', 2, 48)
@punch(62, .75, .2, .1, .2)
def sand_burst(r, i):
    """The ground is thrown up from below: a dull blow, a curtain of sand, and it all comes down again."""
    y = zeros(1.35)
    add(y, burst(r, .3, 90, 700, .18, .004), 0, 1)
    up = colour(r, .8, lambda f, t: hump(f, 900 + 2300 * np.minimum(t / .10, 1) * np.exp(-t / .5), 1.0))
    add(y, norm(rms1(up) * swell(.8, .10, 1, 2.4)), .004, .75)
    add(y, grains(r, 1.3, [.5, 1, .55, .30, .42, .5, .32, .16, .07, .02, 0], 1300, 9000, 11000), .004, .7)
    return finish(mic(y, 48, 14000, 0, 1.5), floor=-42, tail=.15)


# ----------------------------------------------------------------- soldiers and wardens

@sound('paper_soldier_rise', 2, 40, 32000)
def soldier_rise(r, i):
    """Sand runs off a sheet that straightens itself; the last crease snaps out, and it stands."""
    y = zeros(1.45)
    add(y, grains(r, 1.3, [0, .4, 1, .9, .7, .5, .3, .15, .06, 0], 1300, 8000, 9000), 0, .5)
    add(y, creak(r, .5, 330, 62), .10, .20)
    t, d = .12, .20
    for k in range(5):
        add(y, crease(r, d * .8, .72 + .09 * k, .3), t, .34 + .13 * k)
        t += d
        d *= .80
    add(y, flap(r, .13, 210, 1.0), t, 1)
    add(y, drum(r, .4, 118, .16, .5), t + .055, .5)
    return finish(mic(y, 75, 14500, 0, 1.3), floor=-42, tail=.1)


@sound('paper_soldier_step', 4, 40, 32000)
def soldier_step(r, i):
    """He weighs next to nothing: a stiff corner is set down, a little sand gives way."""
    y = zeros(.24)
    add(y, burst(r, .04, 380, 2600, .018), 0, .7)
    add(y, wood(r, .09, 620 * r.uniform(.88, 1.12), .0004, .10, 220, 12), 0, .38)
    add(y, paper(r, .13, 1100, [1, .6, .3, .1, 0], 1.0), .002, .5)
    add(y, grains(r, .2, [0, 1, .6, .3, .1, 0], 1700, 8000, 5000), .01, .26)
    return finish(edges(mic(y, 170, 14500), .0005, .04), floor=-38)


@sound('refold', 1, 48)
def refold(r, i):
    """Torn, trodden, and folded once more: creases gather speed, breath comes back, two notes a fifth apart, and he is there."""
    y = zeros(2.75)
    t, d = 0, .27
    for k in range(9):
        add(y, crease(r, max(.06, d * .75), .72 + .055 * k, .25), t, .22 + .075 * k)
        t += d
        d *= .83
    e = np.linspace(0, 1, N(t)) ** 2.4
    air = rms1(colour(r, t, lambda f, q: hump(f, 380 + 1500 * (q / t) ** 2, .8)))[:len(e)] * e
    add(y, norm(air), 0, .42)
    add(y, edges(O.gasp(r, .8, False), .01, .05), t - .78, .40)
    add(y, flap(r, .14, 200, 1.0), t - .02, .8)
    add(y, drum(r, .8, 84, .42, .55), t + .02, .95)
    add(y, drop(.5, 52, 1.6, .4), t + .02, .5)
    for f, g in ((293.7, .42), (440, .30), (880, .10)):
        add(y, small_bell(r, 1.2, f, 1.5, kind='bowl'), t + .02, g)
    return finish(mic(y, 50, 15000, .5, 1.3), floor=-46, tail=.3)


@sound('warden_enter', 1, 40, 32000)
def warden_enter(r, i):
    """Two steps of somebody who weighs as much as a gate; plates settle; he breathes out behind bronze."""
    y = zeros(3.5)
    for t, g in ((0, 1), (.80, .9)):
        add(y, norm(sat(thump(.7, 47, .42, 1.8, .018), 2.6)), t, .95 * g)
        add(y, burst(r, .22, 110, 900, .13), t, .75 * g)
        add(y, stone(r, .12, 620, .0004, .03), t, .40 * g)
        add(y, grains(r, .8, [0, 1, .5, .3, .15, .05, 0], 1200, 7500, 4000), t + .01, .20 * g)
        add(y, O.chains(r, .45, 16, 1500, True), t + .05, .30 * g)
    add(y, edges(temple_bell(r, 2.4, 98, 7, .0009, .5), .002, 1.4), .82, .30)
    breath = O.gasp(r, 1.25, True, .62)
    for f, q in ((146, 7), (262, 9), (415, 9)):                           # the mask is a bell itself
        breath = breath + .5 * norm(bp(breath, f * .93, f * 1.07, 1))
    add(y, norm(breath), 1.62, .42)
    add(y, cloth(r, 1.0, 900), .3, .22)
    return finish(mic(y, 40, 13500, 0, 1.6), floor=-46, tail=.3)
