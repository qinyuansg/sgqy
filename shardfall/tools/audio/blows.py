"""
What it feels like to land a blow, and to take one. Every sound here is heard a hundred times an evening, so each is dry and
short, says one thing, and leaves the top end to the thing it says. What has a pitch has it in the key of the score (D, F, A, C).
"""
import numpy as np

from bodies import clink, creak, drum, flap, paper, punch, small_bell, solid, stone, whoosh, wood
from dsp import (N, add, bp, burst, colour, contact, crackle, drift, edges, finish, hump, lp, mic, modal, norm, rms1, sat, sound, swell, thump,
                 zeros)


def tear(r, sec, stiff=1.0, late=.5):
    """A sheet torn in one go: the fibres part faster and faster, the last ones snap."""
    e = [.25, .5, .7, 1, .9, .35, .08, 0] if late > .4 else [1, .9, .6, .35, .2, .1, .04, 0]
    y = norm(crackle(r, sec, 2600, 1300 * stiff, 9000 * stiff, (.0005, .0022), 1.7, e, 8))
    x = np.linspace(0, sec, len(e))
    rip = rms1(colour(r, sec, lambda f, t: hump(f, (1500 + 2400 * t / sec) * stiff, .8) + .3 * hump(f, 700, .7), 512)) * np.interp(np.linspace(0, sec, N(sec)), x, e)
    return norm(y + .30 * rip * drift(r, sec, 70, .3, 1))


def drop(sec=.42, f=48, start=2.6, t60=.36, drive=2.4):
    """Something heavy lets go: a tone that falls, driven so that a small loudspeaker hears it fall as well."""
    return norm(lp(sat(thump(sec, f, t60, start, .032), drive), 900, 1))


# ------------------------------------------------------------- the rival is hit

@sound('hit_body', 3, 48)
@punch(116, .30, .30, .15, .06)
def hit_light(r, i):
    """Grazed: the sheet is pierced."""
    y = zeros(.26)
    add(y, burst(r, .05, 260, 1700, .030), 0, .8)
    add(y, tear(r, .16, 1.15, 0), 0, .75)
    add(y, modal(.12, np.array([235, 390, 560]) * r.uniform(.94, 1.06), [1, .6, .4], [.07, .05, .04], r), 0, .3)
    return finish(mic(y, 110, 15500, 1, 1.3), floor=-42)


@sound('hit_body', 3, 48, hard=.45)
@punch(98, .50, .35, .2, .09)
def hit_solid(r, i):
    """Square on: many layers and a slat behind them."""
    y = zeros(.34)
    add(y, burst(r, .08, 200, 1500, .048), 0, 1)
    add(y, wood(r, .16, 340 * r.uniform(.95, 1.05), .0005, .075, 190, 18), .0006, .55)
    add(y, tear(r, .2, 1.0, 0), 0, .65)
    return finish(mic(y, 85, 15000, .5, 1.6), floor=-42)


@sound('hit_body', 3, 48, hard=.8)
@punch(76, .72, .45, .25, .15)
def hit_heavy(r, i):
    """Right through: the body gives way, and what was behind it flies on."""
    y = zeros(.55)
    add(y, burst(r, .12, 160, 1300, .075), 0, 1.1)
    add(y, wood(r, .22, 255 * r.uniform(.95, 1.05), .0006, .07, 150, 22), .0006, .65)
    add(y, wood(r, .14, 610 * r.uniform(.95, 1.05), .0002, .05, 260, 16), .011, .35)
    add(y, tear(r, .30, .85, 0), 0, .7)
    add(y, paper(r, .34, 420, [0, 1, .5, .25, .1, 0], .9), .16, .14)
    return finish(mic(y, 65, 14500, 0, 1.8), floor=-42)


@sound('hit_mask', 3, 56)
@punch(120, .42, .55, .2, .08)
def hit_mask(r, i):
    """The lacquered mask: fired clay cracks, its bronze rim answers with one short partial."""
    y = zeros(.72)
    f = 1240 * r.uniform(.96, 1.04)
    q = np.array([1, 1.47, 2.09, 2.83, 3.71, 4.9])
    add(y, norm(modal(.2, f * q, contact(f * q, .00007) * np.exp(r.normal(0, .3, 6)), .055 * q ** -.6, r)), 0, .8)
    add(y, stone(r, .06, 2100 * r.uniform(.95, 1.05), .00005), 0, .7)
    add(y, wood(r, .16, 720 * r.uniform(.98, 1.02), .0002, .035, 330, 18), 0, .55)
    add(y, small_bell(r, .7, 1174.7, .42, .00008, 'hand'), .0015, .34)
    for k in range(4):                                                   # splinters of it
        add(y, clink(r, .08, r.uniform(3200, 5600), .02, .00005, 7), .03 + .022 * k + r.uniform(0, .012), .10 * .8 ** k)
    return finish(mic(y, 120, 15800, 1.5, 1.4), floor=-46)


@sound('kill_confirm', 4, 48)
def kill_confirm(r, i):
    """Done: one dry tear, something heavy lets go, and a bowl is touched. Loud only in its first tenth of a second."""
    y = zeros(1.25)
    add(y, burst(r, .012, 2500, 11000, .006, .0001), 0, .45)
    add(y, drum(r, .4, 128 * r.uniform(.98, 1.02), .17, .7), 0, .62)
    add(y, tear(r, .17, [1.0, 1.15, .9, 1.05][i], 0), .001, .72)
    add(y, tear(r, .13, [1.2, .95, 1.1, 1.0][i]), .075, .30)
    add(y, drop(.46, 46, 2.7, .36), .012, .60)
    add(y, small_bell(r, 1.1, [587.3, 440, 698.5, 587.3][i], 1.15, kind='bowl'), .055, .30)
    if i == 3:
        add(y, small_bell(r, 1.0, 880, .9, kind='bowl'), .060, .13)
    return finish(mic(y, 42, 15000, .5, 1.3), floor=-46, tail=.12)


@sound('kill_multi', 2, 48)
def kill_multi(r, i):
    """More than one: the tear runs on through the next sheet, the floor drops further, and it is bronze that answers."""
    y = zeros(1.9)
    add(y, burst(r, .012, 2500, 11000, .006, .0001), 0, .5)
    for t, g in ((0, 1), (.092, .8), (.171, .62)):
        add(y, drum(r, .5, (120 - 14 * (t > 0)) * r.uniform(.98, 1.02), .2, .8), t, .55 * g)
        add(y, tear(r, .16, r.uniform(.9, 1.15), 0), t, .55 * g)
    add(y, drop(.8, 38, 3.0, .62, 2.8), .012, .85)
    for f, g, k in ((293.7, .42, 'clang'), ([440, 523.3][i], .28, 'clang'), (880, .13, 'bowl')):
        add(y, small_bell(r, 1.7, f, 1.7, .0002, k), .171, g)
    return finish(mic(y, 36, 15000, .5, 1.5), floor=-48, tail=.15)


# ------------------------------------------------------------------ the shield

@sound('block', 4, 48)
@punch(108, .35, .30, .1, .07)
def block_(r, i):
    """Oiled paper on a lattice, stretched like a drum: it takes the dart and throws it off."""
    y = zeros(.5)
    f = 172 * r.uniform(.94, 1.07)
    q = np.array([1, 1.59, 2.14, 2.65, 3.5, 4.6])
    add(y, norm(modal(.4, f * q, [1, .9, .8, .6, .4, .25], .22 * q ** -.8, r, 0, .35)), 0, 1)
    add(y, wood(r, .16, 820 * r.uniform(.95, 1.05), .0002, .05, 300, 18), .0005, .42)
    add(y, burst(r, .05, 700, 6000, .018), 0, .5)
    add(y, paper(r, .22, 900, [1, .6, .35, .15, .05, 0], 1.2), .004, .28)
    return finish(mic(y, 95, 15000, 1, 1.4), floor=-44)


@sound('shield_break', 2, 48)
@punch(72, .60, .45, .15, .15)
def shield_break(r, i):
    """The lattice goes, the sheet tears from edge to edge, the pieces fall."""
    y = zeros(1.25)
    for k in range(7):
        add(y, wood(r, .16, r.uniform(420, 1250), .00018, .05, 270, 18), 0 if k == 0 else r.exponential(.035), 1 if k == 0 else r.uniform(.25, .6))
    add(y, tear(r, .42, .85), .010, .85)
    add(y, flap(r, .16, 190, .6), .05, .4)
    add(y, drop(.5, 52, 2.2, .34), .005, .5)
    for k in range(9):
        add(y, wood(r, .08, r.uniform(700, 2000), .0002, .08, 300, 12), .26 + .7 * r.random() ** 1.4, r.uniform(.04, .16))
    add(y, paper(r, .8, 260, [0, 1, .7, .4, .2, .1, 0], .9), .34, .12)
    return finish(mic(y, 60, 15000, .5, 1.5), floor=-46, tail=.1)
