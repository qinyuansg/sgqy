"""
Weapons: shots, reloading, melee, throwables. Shots are dry; the court they are fired in is added by the game's reverb.
The kit's recordings (Sunspindle, Bellmouth, Inkneedle, Gale Fan) carry the character, the models add mechanism and weight.
"""
import numpy as np

from bodies import (block, clink, cloth, creak, flap, latch, paper, punch, ratchet, report, small_bell, snap, stone, thump,
                    whoosh, wood)
from dsp import (N, add, axis, bubbles, burst, colour, contact, crackle, drift, edges, finish, ground, hump, kit,
                 loop, lp, mic, modal, norm, pings, rms1, sat, sound, swell, zeros)


def tube(r, sec, f, t60, n=6):
    """Air and metal of a short barrel, closed at the breech: odd harmonics."""
    k = np.arange(n) * 2 + 1
    return norm(modal(sec, f * k * r.uniform(.99, 1.01, n), 1 / k ** .7, t60 / k ** .6, r))


# ------------------------------------------------------------------- shots

@sound('shot_pulsar', 4, 56)
@punch(82, .55, .5)
def shot_pulsar(r, i):
    y = zeros(.5)
    add(y, norm(snap(r, .45, 150, 228, 300, 1.1, .5, 1.15)), 0, .85)
    # the kit's gears stop dead after 0.16 s; the gain glides over that edge
    fade = np.interp(axis(.42), [0, .07, .15, .18, .22, .42], [1, .95, .38, .62, .7, 0])
    add(y, kit('sunspindle_0%d' % (i % 3 + 1), [1, 1, 1, .965][i])[:N(.42)] * fade, .0045, .62)
    t = .040 + r.uniform(0, .006)                                        # brass gear turning the next dart into place
    add(y, ratchet(r, [(t + .0115 * j * r.uniform(.94, 1.06), .6 + .13 * j) for j in range(4)], 2700, 640), 0, .20)
    y = mic(ground(y, 1.2, 1.4, 1.6, .5), 75, 15500, 1.5, 1.7)
    return finish(y, floor=-46)


@sound('shot_hornet', 5)
@punch(118, .62, .30, .2, .07)
def shot_hornet(r, i):
    y = zeros(.3)
    add(y, norm(snap(r, .24, 255, 330, 560, .45, .35, 1.0)), 0, .8)
    add(y, wood(r, .14, 610 * r.uniform(.95, 1.05), .0002, .055, 230, 28), .0015, .6)       # lever and magazine box, both hardwood
    add(y, wood(r, .14, 440 * r.uniform(.95, 1.05), .0004, .07, 190, 24), r.uniform(.021, .027), .42)
    add(y, burst(r, .012, 1800, 9000, .006), .024, .2)
    y = mic(ground(y, 1.2, 1.4, 1.6, .5), 110, 15500, 1, 1.6)
    return finish(y, floor=-44)


@sound('shot_breaker', 3, 56)
@punch(66, .75, .5, .3, .17)
def shot_breaker(r, i):
    y = zeros(1.7)
    add(y, norm(report(r, 1.3, .04, .0027, 1.25, .5, .5, 3.2, 74, .7)), 0, .95)
    add(y, kit('bellmouth_0%d' % (i + 1))[:N(1.7)], .0005, .62)
    bell = small_bell(r, 1.1, 612 * r.uniform(.98, 1.02), 1.0, .0003)     # the muzzle is a bronze bell, and it answers
    add(y, bell, .004, .13)
    for j in range(3):                                                   # its clapper dances on
        add(y, clink(r, .2, 2350 * r.uniform(.95, 1.05), .006), .09 + .075 * j + r.uniform(0, .02), .06 / (1 + j))
    y = mic(y, 45, 14500, 0, 1.4)
    return finish(y, floor=-40, tail=.12)


@sound('shot_tricore', 4, 56)
@punch(94, .75, .3, .3, .11)
def shot_tricore(r, i):
    y = zeros(.62)
    add(y, norm(report(r, .6, .014, .0014, .9, .5, .35, 2.8, 118, .5)), 0, 1)
    add(y, tube(r, .3, 384 * r.uniform(.97, 1.03), .13), .001, .22)
    add(y, clink(r, .25, 1780 * r.uniform(.98, 1.02), .005, .00012), .002, .10)
    add(y, latch(r, 2500, 480), .05, .05)
    return finish(mic(y, 60, 15000, .5, 1.3), floor=-48)


@sound('shot_farsight', 3, 56)
@punch(78, .80, .3, .3, .14)
def shot_farsight(r, i):
    y = zeros(1.25)
    t = axis(.0011)                                                      # faster than sound: the dart drags an N-shaped crack
    add(y, lp(np.concatenate([1 - 2 * t / .0011, np.zeros(200)]), 14000, 1), 0, .5)
    add(y, norm(report(r, 1.2, .012, .0016, 1.15, .75, .4, 3.4, 92, .75)), .0006, .95)
    add(y, kit('inkneedle_0%d' % (i + 1)), .0016, .42)                   # the nib spits ink
    add(y, tube(r, .4, 143, .2, 9), .002, .16)
    add(y, latch(r, 2100, 390), .085, .05)
    return finish(mic(ground(y, 1.0, 1.45, 1.6, .5), 50, 15500, 1, 1.4), floor=-52)


@sound('shot_comet', 2, 56, parts=[.16, .3, .47, .66])
@punch(70, .85, .75, .15, .17)
def shot_comet(r, i):
    y = zeros(1.15)
    add(y, latch(r, 1900, 420), 0, .3)
    add(y, norm(report(r, .5, .05, .0034, .8, .4, .3, 2.2, 88, .7)), .018, .62)               # lifting charge
    t = axis(1.1)
    v = np.minimum(1, t / .16)
    jet = colour(r, 1.1, lambda f, tt: hump(f, (380 + 1100 * np.interp(tt, t, v)) * np.exp(-tt / .9), 1.25) + .16 * hump(f, 4600 * np.exp(-tt / .7), 1))
    e = (1 - np.exp(-t / .03)) * np.exp(-t / .17) * drift(r, 1.1, 70, .45, 1)
    add(y, norm(rms1(jet) * e), .022, .75)
    add(y, norm(crackle(r, 1.0, 420, 1200, 9000, (.0006, .003), 1.4, [1, 1, .7, .4, .2, .1])), .03, .30)
    add(y, flap(r, .11, 230, .6), .05, .25)                              # paper wings snap open
    return finish(mic(ground(y, 1.0), 55, 14500, 0, 1.5), floor=-46)


@sound('shot_sidekick', 4)
@punch(104, .66, .25, .2, .08)
def shot_sidekick(r, i):
    y = zeros(.36)
    add(y, norm(snap(r, .32, 205, 292, 455, .65, .45, 1.1)), 0, 1)
    add(y, clink(r, .1, 3300 * r.uniform(.96, 1.04), .014), .0055, .16)
    return finish(mic(ground(y, 1.2, 1.4, 1.6, .5), 95, 15500, 1.5, 1.6), floor=-46)


@sound('shot_zip', 5)
@punch(126, .55, .2, .2, .06)
def shot_zip(r, i):
    y = zeros(.24)
    add(y, clink(r, .08, 2600 * r.uniform(.95, 1.05), .022, .00008), 0, .5)                    # escapement
    add(y, wood(r, .12, 700 * r.uniform(.95, 1.05), .0002, .08, 260, 20), .0006, .5)
    n = 22                                                               # coil spring running free: a dense, quickly damped row of modes
    f = 210 * (1 + .42 * np.arange(n)) * r.uniform(.98, 1.02, n)
    add(y, norm(modal(.2, f, contact(f, .00025) * np.exp(r.normal(0, .3, n)), .15 * (f / 210) ** -.45, r)), .001, .55)
    add(y, burst(r, .06, 1400, 8000, .022), .0022, .55)                  # needle and its puff of air
    add(y, thump(.1, 190, .06, 1.2, .006), .002, .4)
    return finish(mic(y, 130, 15500, 1, 1.5), floor=-42)


@sound('shot_verdict', 3, 56)
@punch(62, .85, .45, .3, .17)
def shot_verdict(r, i):
    y = zeros(1.35)
    add(y, norm(report(r, 1.3, .028, .0026, 1.2, .55, .45, 3.6, 80, .75)), 0, 1)
    f = 742 * r.uniform(.985, 1.015)                                     # thick bronze barrel
    add(y, modal(1, f * np.array([1, 2.31, 2.76, 4.1, 5.4]), [1, .6, .4, .3, .2], [.75, .45, .4, .25, .18], r), .002, .055)
    add(y, tube(r, .3, 268, .16), .001, .25)
    add(y, latch(r, 1500, 330), .11, .05)
    return finish(mic(ground(y, 1.0, 1.4, 1.6, .5), 45, 14500, 0, 1.5), floor=-52)


# --------------------------------------------------------------- reloading

def handling(r, sec, g=.12):
    """Sleeve and glove noise under every reload."""
    return cloth(r, sec, 1500, drift(r, sec, 4, 0, 1) ** 2 * swell(sec, .4, .6, .8)) * g


def pour(r, sec, lo=2600, hi=9500):
    """Fine powder or shot running into a barrel."""
    return norm(crackle(r, sec, 5200, lo, hi, (.0005, .002), 2.6, [0, .8, 1, .9, .5, .1, 0], 6))


def rattle(r, sec, n, f=900, wooden=True):
    y = zeros(sec)
    for t in np.sort(r.random(n)) * (sec - .12):
        add(y, wood(r, .1, f * r.uniform(.8, 1.25), .0002, .06, 240, 18) if wooden else clink(r, .12, f * r.uniform(.85, 1.2), .012), t, r.uniform(.3, 1))
    return norm(y)


def scrape(r, sec, f0, f1, wooden=.5):
    """A rod or a dart pushed along a tube; the resonance climbs as the air column gets shorter."""
    y = colour(r, sec, lambda f, tt: hump(f, f0 + (f1 - f0) * tt / sec, .35) + .5 * hump(f, 3000, 1.0)) * drift(r, sec, 45, .3, 1) * swell(sec, .5, .8, .8)
    return norm(rms1(y) + wooden * norm(creak(r, sec, f0, 130)) * 2)


@sound('load_pulsar', 1, 48, parts=True)
def load_pulsar(r, i):
    y = zeros(1.75)
    add(y, latch(r, 2400, 470), .02, .5)
    add(y, paper(r, .26, 1000, [0, .7, 1, .6, 0]), .12, .30)
    add(y, scrape(r, .20, 700, 1100, .3), .26, .22)
    add(y, latch(r, 1900, 360), .47, .75)
    add(y, kit('sunspindle_draw'), .66, .95)
    add(y, latch(r, 2700, 520), 1.36, .55)
    add(y, handling(r, 1.6), 0, 1)
    return finish(mic(y, 90, 15000, 1, 1.2))


@sound('load_hornet', 1, 48, parts=True)
def load_hornet(r, i):
    y = zeros(1.5)
    add(y, latch(r, 2900, 620, .02), .02, .6)
    add(y, rattle(r, .42, 11, 820), .16, .55)                            # a handful of short bolts into the box
    add(y, wood(r, .2, 330, .0008, .05), .62, .8)
    add(y, latch(r, 2600, 540), .64, .5)
    add(y, creak(r, .30, 520, 120), .80, .35)
    add(y, latch(r, 2200, 400, .016), 1.12, 1)
    add(y, handling(r, 1.4), 0, 1)
    return finish(mic(y, 100, 15000, 1, 1.2))


@sound('load_breaker', 1, 48, parts=True)
def load_breaker(r, i):
    y = zeros(2.1)
    add(y, latch(r, 1500, 300), .02, .55)
    add(y, small_bell(r, .5, 1180, .5), .03, .08)
    add(y, pour(r, .34), .20, .34)
    add(y, rattle(r, .30, 13, 2300, False), .52, .34)                    # nine balls roll down the bell
    add(y, kit('bellmouth_ready'), .92, 1)
    add(y, handling(r, 1.9), 0, 1)
    return finish(mic(y, 70, 15000, .5, 1.2))


@sound('load_tricore', 1, 48, parts=True)
def load_tricore(r, i):
    y = zeros(1.85)
    add(y, latch(r, 1800, 420), .02, .7)
    for j in range(3):
        t = .24 + .30 * j
        add(y, paper(r, .10, 1100, [0, 1, .6, 0]), t, .26)
        add(y, scrape(r, .11, 500 + 120 * j, 900 + 120 * j, .15), t + .05, .24)
        add(y, latch(r, 2100 + 150 * j, 460 + 40 * j, .008), t + .16, .5)
    add(y, latch(r, 1600, 330, .018), 1.26, 1)
    add(y, ratchet(r, [(1.44, .5), (1.475, .7), (1.51, 1)], 2300, 520), 0, .55)
    add(y, handling(r, 1.7), 0, 1)
    return finish(mic(y, 80, 15000, 1, 1.2))


@sound('load_farsight', 1, 48, parts=True)
def load_farsight(r, i):
    y = zeros(2.35)
    add(y, latch(r, 2000, 360), .02, .8)
    add(y, scrape(r, .16, 900, 620, .1), .10, .25)
    add(y, clink(r, .3, 2750, .004), .34, .22)                           # glass vial against its brass ring
    add(y, kit('inkneedle_refill'), .46, .85)
    add(y, bubbles(r, .35, 40, .002, .006, 1.9, [0, 1, .8, .3], .3), 1.02, .10)
    add(y, scrape(r, .15, 620, 950, .1), 1.52, .28)
    add(y, latch(r, 1700, 340, .014), 1.72, 1)
    add(y, handling(r, 2.1), 0, 1)
    return finish(mic(y, 80, 15000, 1, 1.2))


@sound('load_comet', 1, 48, parts=True)
def load_comet(r, i):
    y = zeros(2.45)
    add(y, paper(r, .35, 1100, [0, .8, .5, 1, .3, 0]), .04, .5)
    add(y, scrape(r, .55, 330, 620, .5), .42, .5)                        # the crow slides down its bamboo tube
    add(y, wood(r, .3, 180, .0012, .05), .98, .9)
    add(y, flap(r, .12, 260, .5), 1.16, .35)
    add(y, latch(r, 1500, 300, .02), 1.42, .8)
    add(y, burst(r, .03, 2200, 9000, .012), 1.78, .35)                   # striker, then the fuse takes
    fz = rms1(colour(r, .5, lambda f, t: hump(f, 5200, .9))) * swell(.5, .25, 1, 1) * drift(r, .5, 60, .3, 1)
    add(y, norm(fz), 1.80, .14)
    add(y, norm(crackle(r, .5, 260, 2500, 9500, (.0005, .002), 1.5)), 1.80, .16)
    add(y, handling(r, 2.2), 0, 1)
    return finish(mic(y, 70, 15000, .5, 1.2))


@sound('load_sidekick', 1, 48, parts=True)
def load_sidekick(r, i):
    y = zeros(1.15)
    add(y, cloth(r, .2, 1600), 0, .15)
    add(y, creak(r, .34, 460, 105), .10, .55)
    add(y, latch(r, 2600, 470), .47, 1)
    add(y, paper(r, .12, 900, [0, 1, .5, 0]), .62, .22)
    add(y, latch(r, 3100, 700, .006), .80, .5)
    add(y, handling(r, 1.1), 0, 1.1)
    return finish(mic(y, 90, 15000, 1, 1.2))


@sound('load_zip', 1, 48, parts=True)
def load_zip(r, i):
    y = zeros(1.2)
    add(y, latch(r, 3000, 640), .01, .5)
    t, ts = .14, []                                                      # key turning a mainspring in two strokes, stiffer each time
    for stroke in range(2):
        for j in range(13):
            ts.append((t, r.uniform(.45, .8) + .02 * j))
            t += (.030 - .0009 * j + .004 * stroke) * r.uniform(.92, 1.08)
        t += .10
    add(y, ratchet(r, ts, 3000, 760, .9), 0, .8)
    add(y, latch(r, 2500, 520, .008), t + .01, .8)
    add(y, handling(r, 1.1), 0, .8)
    return finish(mic(y, 110, 15000, 1, 1.2))


@sound('load_verdict', 1, 48, parts=True)
def load_verdict(r, i):
    y = zeros(2.05)
    add(y, latch(r, 1500, 310), .02, .6)
    add(y, pour(r, .28), .20, .34)
    add(y, paper(r, .14, 1000, [0, 1, .5, 0]), .52, .25)
    add(y, clink(r, .2, 1500, .012), .66, .3)
    for j in range(2):                                                   # ramrod, twice
        add(y, scrape(r, .15, 480 + 90 * j, 860 + 130 * j, .1), .82 + .24 * j, .4)
        add(y, wood(r, .2, 240, .0011, .07), .97 + .24 * j, .55)
    add(y, latch(r, 1350, 280, .026), 1.58, 1)
    add(y, handling(r, 1.9), 0, 1)
    return finish(mic(y, 65, 15000, .5, 1.2))


@sound('dry', 3)
def dry(r, i):
    y = zeros(.2)
    add(y, clink(r, .1, 2500 * r.uniform(.93, 1.07), .016), 0, .55)
    add(y, wood(r, .13, 460 * r.uniform(.95, 1.05), .0003, .06), .0008, .8)
    add(y, clink(r, .08, 3100, .02), .028 + r.uniform(0, .006), .2)
    return finish(mic(y, 110, 15000, 1))


# ------------------------------------------------------------------- melee

@sound('swing_shiv', 3, 56)
def swing_shiv(r, i):
    sec = .20 + .012 * i
    y = whoosh(r, sec, 700, 2700 * r.uniform(.92, 1.08), .42, .55, .35, 3, 3.2)
    y = np.concatenate([y, np.zeros(N(.08))])
    add(y, cloth(r, .24, 1700), 0, .22)
    add(y, paper(r, .10, 1200, [0, 1, .4, 0], 1.3), sec * .3, .14)       # the blade is stiff paper on a bronze spine
    return finish(mic(y, 160, 15500, 1), start=.004)


@sound('swing_arcblade', 3, 56)
def swing_arcblade(r, i):
    y = zeros(.74)
    add(y, kit('galefan_open_0%d' % (i + 1)), 0, .9)
    add(y, whoosh(r, .34, 260, 1500 * r.uniform(.92, 1.08), .5, .7, .3), .05, .8)
    for j in range(9):                                                   # ribs fanning out past the thumb
        add(y, block(r, 1500 - 60 * j, .06, .02), .012 + .011 * j, .10)
    add(y, edges(kit('galefan_close'), .09, .02), .37, .22)
    return finish(mic(y, 90, 15500, 1, 1.2), floor=-48)


@sound('swing_quake', 3, 48)
def swing_quake(r, i):
    y = zeros(.62)
    add(y, cloth(r, .3, 1300), 0, .28)
    add(y, creak(r, .16, 300, 70), .05, .10)
    add(y, whoosh(r, .5, 110, 520 * r.uniform(.93, 1.07), .62, .7, .28, 2.6, 2.6), .06, 1)
    add(y, whoosh(r, .42, 60, 260, .62, .6, 0), .10, .55)
    return finish(mic(y, 60, 14000, 0, 1.3), start=.004)


@sound('slam', 2, 48)
@punch(58, .55, .5, .2, .20)
def slam(r, i):
    """Bronze mallet head on paving: the ground jumps, slabs crack, the head tolls."""
    y = zeros(1.7)
    add(y, norm(sat(thump(.6, 72, .30, 2.2, .014), 3.2)), 0, .55)
    add(y, norm(sat(thump(.4, 168, .17, 1.6, .010), 2.5)), 0, .50)
    for at, g in ((0, 1), (.011, .5), (.026, .35)):
        add(y, stone(r, .15, 540 * r.uniform(.9, 1.2), .0003, .02), at, .8 * g)
    add(y, burst(r, .3, 260, 2600, .16), 0, .95)
    f = 338 * r.uniform(.98, 1.02)
    q = np.array([1, 1.58, 2.3, 2.96, 4.05, 5.2, 6.7])
    add(y, norm(modal(1.6, f * q, np.array([1, .8, 1, .6, .5, .35, .2]) * contact(f * q, .0003), 1.5 * q ** -.7, r)), .0005, .62)
    add(y, norm(crackle(r, .7, 340, 1200, 8000, (.001, .006), 1.5, [.3, .8, 1, .6, .3, .1, 0])), .03, .32)
    return finish(mic(y, 45, 14500, 0, 1.6), floor=-50)


@sound('parry', 4, 56)
@punch(112, .30, .45, .2, .07)
def parry(r, i):
    y = zeros(.85)
    add(y, edges(kit('galefan_parry_0%d' % (i % 3 + 1), [1, 1, 1, 1.05][i])[:N(.85)], 0, .3), 0, .85)
    add(y, clink(r, .4, 2150 * r.uniform(.96, 1.04), .0035), 0, .30)     # dart point skating off bronze ribs
    add(y, paper(r, .12, 1500, [1, .7, .3, 0], 1.2), .002, .30)
    add(y, burst(r, .02, 2500, 12000, .008), 0, .35)
    return finish(mic(y, 80, 15500, 1, 1.2), floor=-50)


# -------------------------------------------------------------- throwables

@sound('throw', 3, 48)
def throw(r, i):
    y = zeros(.36)
    add(y, whoosh(r, .28, 320, 1150 * r.uniform(.9, 1.1), .45, .7, .25), .02, .8)
    add(y, cloth(r, .3, 1700), 0, .5)
    return finish(mic(y, 120, 15000), start=.004)


@sound('bounce', 3, 48)
def bounce(r, i):
    y = zeros(.3)
    add(y, wood(r, .2, 380 * r.uniform(.92, 1.08), .0005, .055), 0, .9)
    add(y, paper(r, .09, 1300, [1, .5, .1, 0]), .001, .4)
    add(y, thump(.12, 170, .07, 1), 0, .5)
    for j in range(3):
        add(y, block(r, r.uniform(900, 1500), .06, .02), r.uniform(.01, .06), .14)
    return finish(mic(y, 110, 15000, 0, 1.2))


def blast(r, sec, load, boom, drive):
    y = zeros(sec)
    add(y, norm(report(r, min(sec, 1.4), .07, .0042, load, .45, .4, drive, boom, .9)), 0, 1)
    t = axis(sec)                                                       # fireball and its smoke rolling outwards
    roll = colour(r, sec, lambda f, tt: hump(f, 150 + 700 * np.exp(-tt / .18), 1.25))
    add(y, norm(rms1(roll) * np.exp(-t / .24) * drift(r, sec, 24, .4, 1)), .006, .60)
    return y


@sound('cracker', 2, 56, parts=True)
@punch(56, .6, .8, .2, .22)
def cracker(r, i):
    y = blast(r, 2.1, 1.5, 58, 3.6)
    t = .055
    for j in range(13):                                                 # the rest of the bundle goes off in a ragged string
        add(y, norm(report(r, .25, .01, .0008, .5, .6, .2, 2.6, 210, .35)), t, r.uniform(.12, .42) * (1 - j / 18))
        t += r.exponential(.042) + .012
    add(y, paper(r, 1.3, 260, [0, .3, 1, .8, .5, .2, 0]), .55, .06)      # red paper raining down
    return finish(mic(y, 36, 14500, 0, 1.5), floor=-44, tail=.1)


@sound('rocket_blast', 2, 48, parts=[.17, .31, .48, .67, .9])
@punch(52, .6, .8, .2, .24)
def rocket_blast(r, i):
    y = blast(r, 2.0, 1.7, 50, 3.8)
    for j in range(16):                                                 # bamboo ribs and paper wings coming down
        add(y, wood(r, .12, r.uniform(500, 1300), .0002, .06, 240, 16), .18 + r.exponential(.32), r.uniform(.02, .12))
    add(y, paper(r, 1.2, 320, [0, .4, 1, .7, .4, .1, 0]), .35, .07)
    return finish(mic(y, 34, 14000, 0, 1.6), floor=-50)


@sound('rocket_loop', 1, 40, 32000, loop=2.0)
def rocket_loop(r, i):
    s = 2.6
    jet = rms1(colour(r, s, lambda f, t: hump(f, 950, 1.3) + .35 * hump(f, 4800, .9))) * drift(r, s, 55, .5, 1)
    rum = rms1(colour(r, s, lambda f, t: hump(f, 190, .7))) * drift(r, s, 22, .5, 1)
    y = jet * .20 + rum * .16 + .30 * norm(crackle(r, s, 260, 900, 8000, (.0006, .003), 1.5))
    return norm(loop(mic(y, 80, 14500), 2.0, .5), .7)


@sound('fuse_loop', 1, 48, loop=1.5)
def fuse_loop(r, i):
    s = 2.0
    y = rms1(colour(r, s, lambda f, t: hump(f, 5600, .8))) * drift(r, s, 48, .2, 1) * .12
    y = y + .5 * norm(crackle(r, s, 380, 2200, 10000, (.0004, .002), 1.5))
    return norm(loop(mic(y, 900, 15000), 1.5, .4), .7)


@sound('soul_bell', 1, 40, 32000)
def soul_bell(r, i):
    """Struck, then swung: a ritual bell big enough to feel, two notes a fourth apart beating against each other."""
    y = zeros(3.0)
    add(y, small_bell(r, 3, 466, 3.0, .00025, 'clang'), 0, 1)
    add(y, small_bell(r, 3, 622, 2.4, .0002, 'clang'), .004, .55)
    for t, g in ((.17, .42), (.33, .30), (.52, .2)):
        add(y, small_bell(r, 2, 466 * r.uniform(.998, 1.002), 2.2, .0003, 'clang'), t, g)
    add(y, norm(sat(thump(.5, 82, .3, 2.2, .014), 2)), 0, .55)
    add(y, burst(r, .25, 300, 2200, .14), 0, .4)
    return finish(mic(y, 45, 13500, 0, 1.2), floor=-50)


@sound('stunned', 1, 32, 24000)
def stunned(r, i):
    """Cotton in the ears: everything high is gone, a pulse and a low bowl remain. No ringing tone."""
    y = zeros(1.9)
    add(y, small_bell(r, 1.9, 262, 1.8, kind='bowl'), 0, .5)
    add(y, burst(r, .5, 180, 900, .35), 0, .8)
    for t, g in ((.06, 1), (.26, .7), (.78, .8), (.97, .55), (1.42, .5)):
        add(y, norm(sat(thump(.3, 74, .16, 1.2), 2.2)), t, .6 * g)
        add(y, burst(r, .1, 200, 700, .07), t, .3 * g)
    return finish(lp(mic(y, 60, 9000), 1500, 1), floor=-45)


@sound('gourd', 1, 48, parts=True)
def gourd(r, i):
    y = zeros(1.55)
    add(y, modal(.06, [620, 1240], [1, .4], [.05, .03], r, 0, .5), .05, .7)                    # cork
    add(y, burst(r, .04, 700, 6000, .02), .05, .45)
    add(y, cloth(r, .25, 1500), 0, .18)
    slosh = rms1(colour(r, .9, lambda f, t: hump(f, 700, .9))) * drift(r, .9, 7, 0, 1) ** 2
    add(y, norm(slosh), .15, .16)
    for j, t in enumerate((.22, .50, .80)):                              # each swallow lets one large bubble up the neck
        f = 330 + 45 * j
        add(y, pings(.3, [0, .035, .07], [f, f * 1.5, f * 1.12], [.12, .06, .10], [1, .4, .7], r, .55), t, .55)
        add(y, bubbles(r, .18, 70, .002, .007, 2, None, .4), t, .28)
    air = rms1(colour(r, .5, lambda f, t: hump(f, 1100, .5) + .5 * hump(f, 2600, .5))) * swell(.5, .35, 2, 2)
    add(y, norm(air), .98, .16)
    add(y, handling(r, 1.5), 0, .8)
    return finish(mic(y, 110, 14500))


# -------------------------------------------------------------- paper echo

@sound('echo_make', 2, 48)
def echo_make(r, i):
    y = kit('shadow_fold_0%d' % (i + 1))
    add(y, flap(r, .12, 300, .5), .02, .3)
    return finish(mic(y, 80, 15500, .5), floor=-48)


@sound('echo_swap', 2, 48)
def echo_swap(r, i):
    k = kit('swap_0%d' % (i + 1))[N(.145):]                              # the exchange itself is at 180 ms: keep only a short breath before it
    y = edges(k, .02, .05)
    add(y, paper(r, .4, 1300, [.2, 1, .7, .4, .1, 0]), .03, .35)
    return finish(mic(y, 60, 15500, .5, 1.2), floor=-48)
