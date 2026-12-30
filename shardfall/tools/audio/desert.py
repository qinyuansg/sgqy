"""
What the open desert does to a court: a storm of sand, an eclipse, the great bell, a heart that beats too loud; and the lasting
sounds of the Sunken Bell and of the dune that carries the lobby.
"""
import numpy as np

import orchestra as O
from bodies import creak, flap, stone, temple_bell, wood
from blows import drop
from dsp import (N, SR, add, axis, bp, burst, colour, crackle, drift, edges, finish, hp, hump, loop, lp, mic, modal, norm, reso, rms1, sat, sound, swell,
                 thump, zeros)
from journey import grains


def blowing(r, sec, v, low=260, top=1150, hiss=.35):
    """Air full of sand at the speed v(t) 0..1: pitch, loudness and hiss all follow the speed; made for loops as well (v joins at its ends)."""
    x = np.linspace(0, sec, len(v))
    at = lambda t: np.interp(t % sec, x, v)
    y = rms1(colour(r, sec + 1, lambda f, t: hump(f, low + (top - low) * at(t), .85) * (.2 + .8 * at(t)) ** 1.6 + .35 * hump(f, 130 + 60 * at(t), .55) * (.4 + .6 * at(t))
                    + hiss * hump(f, 3600 + 3400 * at(t), .65) * (.1 + .9 * at(t)) ** 2.4))
    return y


@sound('storm_loop', 1, 56, loop=7.6)
def storm_loop(r, i):
    """Inside it: a roar without a direction, sand that hisses on stone and cloth, a sleeve that beats."""
    n, sec = 7.6, 8.6
    v = loop(drift(r, n + 2, .55, .25, 1) * .75 + .25 * drift(r, n + 2, 3.2, 0, 1), n, 2)
    y = blowing(r, n, v)
    vv = np.interp(np.arange(len(y)) / SR % n, np.linspace(0, n, len(v)), v)
    y += .55 * norm(crackle(r, len(y) / SR, 7000, 2400, 10500, (.0004, .0014), 2.5, None, 5))[:len(y)] * vv ** 2
    t = .1
    while t < n - .3:
        g = float(np.interp(t, np.linspace(0, n, len(v)), v))
        add(y, flap(r, r.uniform(.07, .12), r.uniform(150, 290), .5), t, 1.3 * g ** 2 * r.uniform(.4, 1))
        t += r.uniform(.10, .26) / (.4 + g)
    return norm(loop(mic(y, 75, 15000, 0, 0), n, 1.0), .7)


@sound('storm_come', 1, 40, 32000)
def storm_come(r, i):
    """A wall comes over the dunes. First one feels it, then one hears it, then it is here."""
    sec = 4.4
    t = axis(sec)
    u = np.clip(t / 3.05, 0, 1)
    far = rms1(colour(r, sec, lambda f, q: hump(f, 95 + 330 * np.clip(q / 3, 0, 1) ** 2, .75) + .5 * hump(f, 1500 + 3200 * np.clip(q / 3, 0, 1) ** 3, .9) * np.clip(q / 3, 0, 1) ** 4))
    y = far * (.05 + u ** 2.6) * np.exp(-np.clip(t - 3.1, 0, 9) / .75) * drift(r, sec, 9, .7, 1)
    y = norm(y)
    add(y, sat(thump(1.0, 43, .7, 1.4, .02), 2.4), 3.02, .75)
    add(y, burst(r, .5, 120, 1300, .3, .012), 3.02, .75)
    add(y, grains(r, 1.3, [.3, 1, .8, .5, .3, .15, .05, 0], 1500, 9500, 11000), 3.02, .6)
    for k in range(6):
        add(y, flap(r, .1, r.uniform(150, 260), .5), 3.05 + .12 * k + r.uniform(0, .05), .45 * .85 ** k)
    return finish(edges(mic(y, 38, 14000, 0, 1.6), .15, .5), floor=-48, tail=.4)


@sound('eclipse_come', 1, 32, 24000)
def eclipse_come(r, i):
    """The warmth goes out of the air. The wind lies down, stone and bronze contract and tick, and something very large turns over."""
    sec = 4.8
    t = axis(sec)
    fall = np.clip(1 - t / 2.2, 0, 1)
    y = rms1(colour(r, sec, lambda f, q: hump(f, 260 + 1500 * np.clip(1 - q / 2.2, 0, 1) ** 1.4, .8))) * fall ** 1.6 * np.minimum(1, t / .25) * .30
    f = 88 - 52 * np.clip(t / 2.6, 0, 1) ** .8
    p = 2 * np.pi * np.cumsum(f) / SR
    y = norm(y)
    turn = O.strings(r, [(0, 45), (.3, 45), (2.7, 33), (sec, 33)], sec - .2, 'bass', 3, .55, 1.1, 2.0, shake=.12, dark=.7).mean(1)
    add(y, norm(turn), .05, .75)
    add(y, .5 * np.sin(p) * drift(r, sec, 3, .6, 1) * swell(sec, .5, 1.6, 1.6), 0, 1)
    add(y, O.bowed_metal(r, 3.4, (210, 1500), 7, .4, (50, 57), .4, .22), .9, .45)
    for k in range(7):
        add(y, stone(r, .08, r.uniform(1300, 2900), .0001), 1.0 + 3.0 * r.random(), r.uniform(.05, .16))
    add(y, creak(r, .7, 190, 21), 2.5, .14)
    return finish(edges(mic(y, 32, 10500, 0, 1.4), .05, .8), floor=-48, tail=.6)


@sound('heartbeat', 2, 32, 24000)
def heartbeat(r, i):
    """One's own: heard through the bones, not through the air. Its overtones reach a phone."""
    y = zeros(.62)
    for at, f, a, t60 in ((0, 58, 1, .20), (.25 + .02 * i, 70, .62, .14)):
        add(y, sat(thump(.3, f * r.uniform(.98, 1.02), t60, .9, .016), 2.8), at, a)
        add(y, burst(r, .12, 110, 420, .06, .006), at, .9 * a)
    return finish(lp(mic(y, 38, 6000), 900, 1), floor=-42)


@sound('toll_great', 1, 40, 32000)
def toll_great(r, i):
    """
    The bell in the sand, as high as a house: the log meets it, for a moment there is only pressure, then the hum comes up through
    the floor and stays. Hum and strike note are A and D, two octaves under the voices.
    """
    sec = 10.5
    y = norm(temple_bell(r, sec, 56, 42, .0034, 1.25, .0045) + .30 * temple_bell(r, sec, 56, 26, .0008, .25, .004))
    add(y, norm(temple_bell(r, 7.0, 112, 30, .0011, .8, .0035)), .001, .42)                            # the octave above carries it out of a small loudspeaker
    add(y, norm(sat(thump(.7, 44, .45, 1.5, .02), 2.8)), 0, .55)
    add(y, burst(r, .2, 90, 900, .1, .002), 0, .28)
    add(y, wood(r, .3, 150, .0016, .06, 90, 20), 0, .40)
    add(y, grains(r, 2.6, [0, .2, 1, .8, .5, .3, .15, .06, 0], 1500, 8000, 3500), .25, .07)               # sand runs off its shoulders
    n = N(5.5)
    y[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 1.5
    return finish(mic(y, 34, 13500, 0, 1.9), floor=-62, tail=.6)


# --------------------------------------------------------- the Sunken Bell, and the dune

@sound('loop_sandfall', 1, 40, 32000, loop=5.2)
def loop_sandfall(r, i):
    """A thread of sand from a ledge high above, for a thousand years: it never pauses, it only gets thicker and thinner."""
    sec = 6.2
    g = drift(r, sec, 1.1, .55, 1) * drift(r, sec, 7, .8, 1)
    fall = rms1(colour(r, sec, lambda f, t: hump(f, 5200, .60) + .22 * hump(f, 1700, .8)))
    y = .16 * fall * g + .55 * norm(crackle(r, sec, 15000, 2600, 10500, (.0003, .0010), 3.0, None, 4)) * g
    y += .05 * rms1(colour(r, sec, lambda f, t: hump(f, 420, .7))) * g                            # the cone it falls on
    return norm(loop(mic(y, 240, 14500), 5.2, 1.0), .7)


@sound('loop_gap', 1, 32, 24000, loop=7.0)
def loop_gap(r, i):
    """The slit between two walls thirty paces high is a flute for the wind: a breath that finds a pitch, loses it and finds another."""
    n = 7.0
    v = loop(drift(r, n + 2, .5, .15, 1), n, 2)
    x = np.linspace(0, n, len(v))
    at = lambda t: np.interp(t % n, x, v)
    y = rms1(colour(r, n + 1, lambda f, t: hump(f, 170 + 260 * at(t), .55) * (.15 + at(t)) ** 1.5 + .16 * hump(f, 1500 + 900 * at(t), .8) * at(t) ** 2))
    tone = zeros(n + 1)
    noise = r.standard_normal(len(tone))
    w = np.interp(np.arange(len(tone)) / SR % n, x, v)
    for f, c in ((146.8, .45), (220, .62), (293.7, .85)):
        tone += rms1(reso(noise, f, 26)) * np.exp(-((w - c) / .13) ** 2)
    return norm(loop(mic(.6 * y + .5 * tone, 85, 10500), n, 1.0), .7)


@sound('amb_sand', 2, 32, 24000, parts=[.3, .62, .95])
def amb_sand(r, i):
    """A ledge is full: a handful of sand slides off and spreads on the floor."""
    sec = 1.9
    y = .55 * grains(r, sec, [0, .3, 1, .8, .55, .35, .2, .1, .04, 0], 1500, 8500, 8000)
    s = rms1(colour(r, sec, lambda f, t: hump(f, 2300 - 500 * t, .9) + .25 * hump(f, 600, .8))) * swell(sec, .28, 1.4, 2.2) * drift(r, sec, 12, .6, 1)
    return finish(edges(mic(y + .4 * norm(s), 170, 11500), .05, .4), floor=-38, tail=.2)


@sound('amb_hum', 1, 24, 24000)
def amb_hum(r, i):
    """The wind finds the mouth of the great bell, and it hums in its sleep."""
    sec = 5.2
    y = zeros(sec)
    for f, a in ((56, .8), (56.3, .6), (146.8, 1), (147.3, .7), (227, .30), (272, .16)):
        y += a * np.sin(2 * np.pi * f * axis(sec) + r.uniform(0, 6.28)) * drift(r, sec, 1.2, .6, 1)
    y += .5 * rms1(colour(r, sec, lambda f, t: hump(f, 210, .6)))
    return finish(mic(norm(y) * swell(sec, .45, 1.6, 1.6), 45, 9000), floor=-40, tail=.5, start=.05)
