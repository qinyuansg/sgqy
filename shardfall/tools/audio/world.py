"""
The world: impacts on every material, bells and gongs, footsteps, water, the couriers' paper bodies,
details of the landscape and the loops that have a place in it.
"""
import numpy as np

from bodies import (clink, cloth, creak, drum, flap, gong, grit, hand_gong, paper, pluck, punch, small_bell, solid, splash,
                    stone, temple_bell, whoosh, wood)
from dsp import (N, add, axis, bp, bubbles, burst, colour, contact, crackle, decay, drift, edges, finish, ground,
                 hump, kit, loop, lp, mic, modal, norm, pings, reso, rms1, sat, shelf, sound, swell, thump, zeros)


# ----------------------------------------------------------------- impacts

def splinters(r, sec, g=1.0, lo=900, hi=2600):
    """The bamboo dart bursts, its pieces come down a moment later."""
    y = zeros(sec)
    for i in range(r.integers(5, 9)):
        add(y, wood(r, .07, r.uniform(lo, hi), .00012, .07, 320, 14), abs(r.normal(0, .014)), g * r.uniform(.2, .8))
    for i in range(r.integers(3, 6)):
        add(y, wood(r, .06, r.uniform(lo, hi), .0002, .08, 300, 12), r.uniform(.13, max(.15, sec - .07)), g * r.uniform(.03, .10))
    return y


def quiver(r, sec=.42, f=74):
    """A dart that stays stuck: its shaft swings like a clamped rod and drums on what holds it."""
    f *= r.uniform(.88, 1.14)
    y = modal(sec, f * np.array([1, 6.27, 17.5]), [1, .22, .05], [.34, .16, .06], r)
    y = sat(norm(y), 5) * decay(sec, .36, .004)                          # it rattles in its hole, hence the overtones
    return norm(bp(y, 60, 2400, 1))


def debris(r, sec, rate, lo, hi, g, t60=(.001, .005)):
    """Chips and dust: single grains over a thin continuous trickle."""
    e = [0, .15, 1, .8, .45, .2, .08, 0]
    return (norm(crackle(r, sec, rate, lo, hi, t60, 1.9, e, 9)) + .45 * norm(crackle(r, sec, 4200, lo * 1.3, hi, (.0004, .0015), 2.6, [.6, 1, .8, .5, .3, .15, .05, 0], 5))) * g


@sound('hit_stone', 4, 56)
def hit_stone(r, i):
    y = zeros(.42)
    add(y, stone(r, .12, r.uniform(900, 1500), .00009), 0, 1)
    add(y, burst(r, .06, 500, 3800, .035), 0, .45)
    add(y, splinters(r, .42), .001, .55)
    add(y, debris(r, .4, 160, 1800, 9000, .15), .012)
    return finish(mic(y, 130, 15500, 1, 1.4), floor=-46)


@sound('hit_sandstone', 4, 48)
def hit_sandstone(r, i):
    y = zeros(.46)
    add(y, solid(r, .09, 520 * r.uniform(.85, 1.15), 300, .09, .00022, 24, .003, .04), 0, .28)
    add(y, burst(r, .08, 260, 2600, .045), 0, .95)
    add(y, splinters(r, .4, .7), .001, .32)
    add(y, norm(crackle(r, .45, 2600, 1400, 8500, (.0006, .002), 2.4, [0, 1, .7, .45, .25, .1, 0], 6)), .008, .34)      # sand running down
    return finish(mic(y, 110, 14000, 0, 1.3), floor=-46)


@sound('hit_wood', 4, 48)
def hit_wood(r, i):
    y = zeros(.5)
    add(y, wood(r, .3, r.uniform(215, 330), .0005, .045, 150, 34), 0, 1)
    add(y, burst(r, .05, 700, 6000, .018), 0, .45)
    add(y, thump(.16, 130, .10, 1.2, .007), 0, .45)
    add(y, quiver(r), .004, .34)
    return finish(mic(y, 75, 14500, .5, 1.4), floor=-46)


@sound('hit_bronze', 3, 56)
def hit_bronze(r, i):
    y = zeros(1.1)
    f = r.uniform(640, 980)
    q = np.array([1, 1.73, 2.21, 2.9, 3.62, 4.45, 5.3, 6.8, 8.2, 9.9])
    add(y, norm(modal(1.1, f * q * r.uniform(.98, 1.02, 10), contact(f * q, .00009) * np.exp(r.normal(0, .4, 10)), 1.05 * q ** -.75, r)), 0, 1)
    add(y, stone(r, .05, 2300, .00005), 0, .5)
    add(y, splinters(r, .4, .5), .001, .3)
    return finish(mic(y, 130, 15500, .5, 1.2), floor=-44)


@sound('hit_ceramic', 3, 56)
def hit_ceramic(r, i):
    y = zeros(.6)
    f = r.uniform(330, 560)                                              # fired clay jar as tall as a man
    q = np.array([1, 1.34, 1.9, 2.55, 3.4, 4.3, 5.6, 7.2, 9.1])
    add(y, norm(modal(.6, f * q * r.uniform(.98, 1.02, 9), contact(f * q, .00012) * np.array([.7, 1, .9, .8, .7, .6, .4, .3, .2]), .30 * q ** -.8, r)), 0, 1)
    add(y, burst(r, .03, 1500, 11000, .010), 0, .6)
    add(y, debris(r, .5, 110, 2300, 9500, .24, (.003, .014)), .008)
    add(y, splinters(r, .4, .5), .001, .25)
    return finish(mic(y, 120, 15500, 1, 1.3), floor=-46)


@sound('hit_plaster', 3, 48)
def hit_plaster(r, i):
    y = zeros(.45)
    add(y, burst(r, .10, 180, 1500, .06), 0, 1)
    add(y, thump(.14, 145, .09, 1.2, .007), 0, .55)
    add(y, burst(r, .02, 1500, 8000, .008), 0, .35)
    add(y, quiver(r, .3, 88), .004, .16)
    add(y, debris(r, .42, 260, 900, 6500, .24, (.001, .006)), .012)
    return finish(mic(y, 85, 13500, 0, 1.3), floor=-44)


@sound('hit_snow', 4, 48)
def hit_snow(r, i):
    y = zeros(.38)
    add(y, burst(r, .14, 160, 1100, .08), 0, 1)
    add(y, thump(.14, 105, .10, .9, .009), 0, .5)
    add(y, grit(r, .3, 5200, 900, 6800, [1, .8, .35, .15, .05, 0], (.0008, .003), 2.3), .001, .55)
    return finish(mic(y, 75, 11500, 0, 1.3), floor=-42)


@sound('hit_cloth', 3, 48)
def hit_cloth(r, i):
    y = zeros(.42)
    add(y, flap(r, .13, r.uniform(240, 360), .5), 0, 1)
    add(y, thump(.12, 135, .08, 1, .007), 0, .5)
    add(y, burst(r, .03, 1500, 8000, .014), .001, .4)
    add(y, cloth(r, .36, 1500, swell(.36, .2, 1, 2)), .03, .32)
    return finish(mic(y, 85, 14000), floor=-42)


@sound('hit_water', 3, 56)
def hit_water(r, i):
    y = zeros(.62)
    add(y, burst(r, .05, 500, 5000, .025), 0, .8)
    add(y, norm(bubbles(r, .5, 420, .0012, .007, 2.2, [1, .8, .4, .15, 0], .35)), .008, .9)
    f = r.uniform(480, 760)                                              # the plop of the closing cavity
    add(y, pings(.2, [.022], [f], [.055], [1], r, .7), 0, .6)
    add(y, norm(bubbles(r, .55, 90, .0007, .002, 2.2, [0, 0, 1, .7, .3, 0])), 0, .22)
    return finish(mic(y, 150, 14500, 0, 1.2), floor=-46)


@sound('hit_paper', 3, 56)
def hit_paper(r, i):
    y = zeros(.34)
    add(y, burst(r, .05, 220, 1500, .035), 0, .8)                        # the taut sheet booms like a small drum
    add(y, modal(.16, np.array([205, 330, 470, 640]) * r.uniform(.9, 1.1), [1, .7, .5, .3], [.10, .08, .06, .05], r), 0, .35)
    add(y, paper(r, .3, 1500, [1, .9, .4, .25, .1, 0], 1.0), 0, .75)
    return finish(mic(y, 110, 15000, .5, 1.2), floor=-42)


@sound('hit_leaf', 3, 56)
def hit_leaf(r, i):
    y = zeros(.5)
    rustle = colour(r, .5, lambda f, t: hump(f, 4000, .9) + .25 * hump(f, 1300, .8))
    add(y, norm(rms1(rustle) * swell(.5, .1, .7, 2.4) * drift(r, .5, 38, .1, 1)), 0, .7)
    add(y, norm(crackle(r, .5, 520, 1600, 9000, (.0008, .003), 1.6, [1, .8, .5, .3, .15, 0])), 0, .6)
    add(y, burst(r, .03, 900, 6000, .012), 0, .5)
    return finish(mic(y, 200, 15500), floor=-42)


@sound('hit_sand', 3, 48)
def hit_sand(r, i):
    y = zeros(.4)
    add(y, burst(r, .09, 150, 1300, .05), 0, 1)
    add(y, thump(.12, 115, .08, 1, .007), 0, .5)
    add(y, norm(crackle(r, .38, 9000, 1800, 9500, (.0004, .0015), 2.8, [.6, 1, .5, .3, .15, .05, 0], 5)), .002, .5)
    return finish(mic(y, 85, 13500, 0, 1.2), floor=-42)


@sound('ricochet', 3, 56)
def ricochet(r, i):
    """A dart that glances off and tumbles away: its edges whistle and flutter, lower and lower as it leaves and slows down."""
    sec = .56
    t = axis(sec)
    f = r.uniform(1700, 2700) * (.46 + .54 * np.exp(-t / .17))
    spin = r.uniform(30, 52) * (.55 + .45 * np.exp(-t / .3)) * drift(r, sec, 14, .65, 1.35)
    turn = 2 * np.pi * np.cumsum(spin) / 44100
    nod = turn * r.uniform(.29, .45) + r.uniform(0, 6.28)                      # it staggers while it turns over
    am = (.12 + .88 * (.5 + .5 * np.sin(turn)) ** 1.6) * (.62 + .38 * np.sin(nod)) * drift(r, sec, 30, .7, 1)
    f = f * (1 + .035 * np.cos(turn))
    air = rms1(colour(r, sec, lambda ff, tt: hump(ff, np.interp(tt, t, f), .30) + .3 * hump(ff, np.interp(tt, t, f) * 2.2, .4), 512))
    edge = rms1(colour(r, sec, lambda ff, tt: hump(ff, np.interp(tt, t, f), .05) + .4 * hump(ff, np.interp(tt, t, f) * 1.52, .05), 512))
    y = zeros(sec)
    add(y, norm((air * am + .8 * edge * np.roll(am, N(.006))) * np.exp(-t / .14) * (1 - np.exp(-t / .006))), .004, .62)
    add(y, stone(r, .1, r.uniform(1500, 2400), .00006), 0, 1)
    add(y, clink(r, .2, r.uniform(2100, 3100), .009), 0, .35)
    return finish(mic(y, 200, 15500, 1), floor=-44)


@sound('whiz', 4, 56)
def whiz(r, i):
    """Passing dart. The recording keeps 60 ms of approach; the game starts it that long before the closest point."""
    y = kit('near_miss_0%d' % (i % 2 + 1), [1, 1, 1.16, 1.24][i])
    y = y[N(.134 / [1, 1, 1.16, 1.24][i] - .06):]
    fl = rms1(colour(r, .3, lambda f, t: hump(f, 3600 * (1.25 - .5 * np.clip(t / .12, 0, 1)), .5))) * swell(.3, .2, 2.5, 3)
    y = y[:N(.34)] * 1.0
    add(y, norm(fl), 0, .38)                                             # paper fletching hisses
    return finish(edges(mic(y, 160, 15500, 1), .008, .06), floor=-40)


# ------------------------------------------------------- bells, gongs, lanterns

def let_go(y, sec, tail):
    """Bodies that ring longer than the clip fade out bending downwards, never with a cut."""
    n, m = len(y), N(tail)
    y[n - m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 1.5
    return y


@sound('bell_hit', 3, 32, 24000)
def bell_tick(r, i):
    y = temple_bell(r, 2.2, 92, 15, .00016, .30) * .8
    y = norm(y)
    add(y, clink(r, .2, 3100 * r.uniform(.9, 1.1), .006), 0, .30)
    add(y, stone(r, .06, 1800, .00006), 0, .30)
    add(y, splinters(r, .3, .4), .001, .14)
    return finish(mic(let_go(y, 2.2, 1.2), 70, 14500), floor=-52, tail=.2)


@sound('bell_hit', 2, 32, 24000, hard=.47)
def bell_strike(r, i):
    y = norm(temple_bell(r, 4.2, 92, 20, .0006, .65))
    add(y, stone(r, .1, 1100, .0002), 0, .25)
    add(y, burst(r, .06, 250, 2400, .03), 0, .22)
    return finish(mic(let_go(y, 4.2, 2.1), 55, 14500, 0, 1.2), floor=-54, tail=.3)


@sound('bell_hit', 1, 32, 24000, hard=.8)
def bell_toll(r, i):
    """The full toll: 3.2 t of bronze hit by a mallet. Attack like a struck gate, then hum and slow beating."""
    y = norm(temple_bell(r, 8.0, 92, 26, .0021, .95) + .55 * temple_bell(r, 8.0, 92, 22, .0005, .2))
    add(y, norm(sat(thump(.5, 88, .3, 1.4, .012), 2.5)), 0, .30)
    add(y, burst(r, .16, 200, 1800, .08), 0, .35)
    return finish(mic(let_go(y, 8, 3.5), 45, 14500, 0, 1.5), floor=-60, tail=.5)


@sound('gong_hit', 3, 32, 24000)
def gong_tick(r, i):
    y = norm(gong(r, 1.5, 118 * r.uniform(.99, 1.01), 4.2, .00018, .10, 150))
    add(y, clink(r, .15, 2700 * r.uniform(.9, 1.1), .01), 0, .28)
    add(y, splinters(r, .3, .4), .001, .14)
    return finish(mic(let_go(y, 1.5, .85), 90, 14500), floor=-48, tail=.2)


@sound('gong_hit', 2, 40, 24000, hard=.47)
def gong_strike(r, i):
    y = norm(gong(r, 3.4, 118, 6.0, .0009, .6))
    add(y, burst(r, .05, 300, 3000, .03), 0, .2)
    return finish(mic(let_go(y, 3.4, 1.8), 75, 14500, 0, 1.2), floor=-50, tail=.3)


@sound('gong_hit', 1, 40, 24000, hard=.8)
def gong_crash(r, i):
    y = norm(gong(r, 4.8, 118, 7.5, .0014, 1.25, 260))
    add(y, norm(sat(thump(.4, 105, .22, 1.4, .012), 2.5)), 0, .28)
    return finish(mic(let_go(y, 4.8, 2.6), 65, 15000, 0, 1.4), floor=-54, tail=.4)


@sound('lantern_hit', 3, 48)
def lantern_hit(r, i):
    y = zeros(.9)
    add(y, hit_paper(r, i), 0, .7)
    add(y, wood(r, .2, r.uniform(700, 900), .0003, .06, 240, 22), .001, .45)
    add(y, small_bell(r, .9, r.uniform(1750, 1950), .7, .0002, 'wind'), .003, .30)          # its bronze cap
    add(y, paper(r, .5, 240, [0, 1, .6, .4, .2, 0], .9), .10, .10)
    add(y, creak(r, .26, 760, 110), .20, .06)                            # and it swings on its hook
    return finish(mic(y, 110, 15000), floor=-46)


# --------------------------------------------------------------- footsteps

def foot(r, sec, heel, ball, gap=.062):
    """Weight comes down on the heel and rolls over to the ball of the foot."""
    y = zeros(sec)
    add(y, heel, 0, 1)
    add(y, ball, gap * r.uniform(.88, 1.12), 1)
    return y


def sole(r, f=125, g=1.0, slap=1.0):
    """Cloth shoe with a stitched sole: soft thud, light slap."""
    y = zeros(.2)
    add(y, thump(.2, f * r.uniform(.93, 1.08), .10, 1.0, .009), 0, .75 * g)
    add(y, burst(r, .07, 240, 1700, .034), 0, .70 * slap)
    add(y, burst(r, .02, 1500, 6500, .009), 0, .22 * slap)
    return y


@sound('step_stone', 4, 48)
def step_stone(r, i):
    y = kit('stone_0%d' % (i + 1))[:N(.34)] * .75
    y = shelf(y, 260, -5, False)                                         # the kit's thud is a little heavy for a running fight
    add(y, foot(r, .3, sole(r, 150, .4, .8), sole(r, 175, .25, .6) * .6), 0, .45)
    add(y, stone(r, .05, 1250 * r.uniform(.9, 1.1), .0003), .001, .10)
    add(y, grit(r, .22, 500, 1500, 7500, [1, .5, .8, .3, .1, 0]), .004, .12)
    return finish(edges(mic(y, 75, 14500, .5, 1.3), .0005, .05), floor=-42)


@sound('step_sandstone', 4, 48)
def step_sandstone(r, i):
    y = foot(r, .38, sole(r, 150, .55, 1.1), sole(r, 170, .3, .9) * .62)
    add(y, shelf(kit('stone_0%d' % (i + 1), .94), 260, -6, False)[:N(.25)], 0, .30)
    add(y, stone(r, .05, 820 * r.uniform(.9, 1.1), .0004), .001, .10)
    add(y, norm(crackle(r, .36, 8000, 1200, 8500, (.0005, .002), 2.5, [.8, .95, .4, .9, .6, .32, .16, .08, .035, .012, 0], 6)), 0, .55)
    return finish(edges(mic(y, 80, 14000, 0, 1.3), .0005, .05), floor=-42)


@sound('step_wood', 4, 48)
def step_wood(r, i):
    y = kit('wood_0%d' % (i + 1))[:N(.4)] * .8
    y = shelf(y, 230, -4, False)
    add(y, wood(r, .25, r.uniform(178, 215), .0011, .05, 112, 26), 0, .5)
    add(y, wood(r, .2, r.uniform(200, 260), .0009, .06, 130, 22), .062, .28)
    if i == 2:
        add(y, creak(r, .2, 510, 130), .07, .10)
    return finish(edges(mic(y, 75, 14000, .5, 1.3), .0005, .05), floor=-42)


@sound('step_snow', 5, 48)
def step_snow(r, i):
    """Settled snow at a few degrees below zero: two crunches of breaking crystals over a muffled thud."""
    y = zeros(.42)
    add(y, burst(r, .2, 130, 900, .13), .004, .55)
    add(y, thump(.2, 92, .13, .7, .012), .004, .40)
    a, b = r.uniform(.055, .075), r.uniform(.09, .12)
    add(y, grit(r, .13, 5200, 1000, 6200, [0, .5, 1, .8, .4, .1, 0], (.0008, .0035), 2.0), 0, .8)
    add(y, grit(r, .27, 4200, 1200, 7000, [0, .7, 1, .85, .5, .28, .14, .06, .02, 0], (.0008, .003), 2.0), a + .025, .9)
    sq = creak(r, b, r.uniform(1050, 1350), r.uniform(230, 290))          # cold snow squeaks under the ball of the foot
    add(y, sq, a + .02, .10)
    return finish(edges(mic(y, 80, 12500, 0, 1.3), .002, .06), floor=-40)


@sound('step_water', 4, 48)
def step_water(r, i):
    y = zeros(.55)
    add(y, burst(r, .06, 350, 3500, .035), 0, .7)
    add(y, thump(.12, 120, .08, 1, .008), 0, .3)
    s = rms1(colour(r, .5, lambda f, t: hump(f, 2900 * np.exp(-t / .5), 1.0))) * swell(.5, .12, 1, 2.6)
    add(y, norm(s), 0, .5)
    add(y, norm(bubbles(r, .5, 700, .0009, .0055, 2.3, [.3, 1, .7, .4, .2, 0], .3)), .01, .60)
    return finish(edges(mic(y, 110, 14000, 0, 1.2), .0005, .06), floor=-42)


@sound('step_sand', 4, 48)
def step_sand(r, i):
    y = foot(r, .46, sole(r, 108, .9, .5), sole(r, 125, .5, .4) * .6, .075)
    add(y, norm(crackle(r, .44, 9000, 1300, 8000, (.0004, .0015), 2.7, [0, .85, .7, .6, 1, .75, .4, .2, .1, .04, .015, 0], 5)), 0, .62)
    return finish(edges(mic(y, 75, 13000, 0, 1.2), .001, .06), floor=-40)


@sound('step_moss', 4, 48)
def step_moss(r, i):
    """A damp cushion on stone gives way for two hundredths of a second: nothing knocks, wet fibres are pressed together and let go."""
    y = foot(r, .42, .6 * thump(.22, 96 * r.uniform(.93, 1.08), .13, .8, .016), .4 * thump(.2, 112 * r.uniform(.93, 1.08), .11, .8, .016), .07)
    add(y, foot(r, .4, burst(r, .16, 170, 760, .10, .012), .6 * burst(r, .15, 200, 900, .09, .012), .07), .003, .9)
    press = rms1(colour(r, .34, lambda f, t: hump(f, 780, .85) + .10 * hump(f, 2300, .8))) * swell(.34, .2, 1.2, 1.8) * drift(r, .34, 46, .3, 1)
    add(y, norm(press), .008, .30)
    add(y, norm(bubbles(r, .3, 300, .0011, .0035, 2.3, [.1, .5, 1, .6, .4, .1, 0], .3)), .02, .07)
    return finish(edges(mic(y, 70, 9000, 0, 1.3), .002, .07), floor=-40)


@sound('step_gravel', 4, 48)
def step_gravel(r, i):
    """Pebbles of one to three centimetres: the heel drives them into each other, the ball of the foot pushes them aside, a few roll on."""
    y = .7 * foot(r, .46, sole(r, 118, .8, .5), .6 * sole(r, 135, .5, .4), .08)
    env = [0, .8, 1, .55, .45, .9, .8, .45, .25, .13, .07, .03, 0]
    add(y, norm(crackle(r, .44, 620, 1900, 5600, (.0008, .003), 1.4, env, 14)), .002, 1)
    add(y, norm(crackle(r, .44, 3600, 1700, 6000, (.0005, .0015), 2.4, env, 5)), .002, .28)
    return finish(edges(mic(y, 80, 13500, 0, 1.3), .001, .06), floor=-40)


STEPS = {'stone': step_stone, 'sandstone': step_sandstone, 'wood': step_wood, 'snow': step_snow, 'water': step_water, 'sand': step_sand}


def silk(i):
    """The kit's rustling robe, whole: its rustle dies away by itself, a cut would be heard."""
    return edges(kit('robe_0%d' % (i % 4 + 1))[:N(.46)], 0, .12)


def landing(surf):
    def f(r, i):
        """Both feet, all the weight, and the robe catching up."""
        y = zeros(.62)
        add(y, STEPS[surf](r, i), 0, 1)
        add(y, STEPS[surf](r, (i + 2) % 4), r.uniform(.010, .022), .85)
        add(y, thump(.3, {'snow': 88, 'sand': 84, 'water': 95}.get(surf, 98), .17, 1.3, .012), 0, .50)
        add(y, burst(r, .16, 170, 1100, .09), 0, .45)
        add(y, silk(i)[N(.05):], .02, .55)
        return finish(edges(mic(y, 60, 14000, 0, 1.5), .0005, .08), floor=-42)
    return f


def gliding(surf):
    """A slide on the hip and one heel: friction that slows down over nine tenths of a second."""
    lo, hi, rate, power, thud = {'stone': (520, 3400, 900, 1.8, .5), 'sandstone': (620, 5200, 4200, 2.2, .45), 'wood': (330, 2500, 500, 1.7, .6),
                                 'snow': (420, 3900, 6000, 2.3, .35), 'water': (600, 3600, 500, 2.0, .35), 'sand': (900, 6000, 9000, 2.7, .35),
                                 'moss': (260, 1500, 700, 2.6, .5), 'gravel': (1000, 2900, 2200, 1.7, .5)}[surf]

    def f(r, i):
        sec = .92
        t = axis(sec)
        v = np.clip(1 - t / sec, 0, 1) ** .7
        rub = colour(r, sec, lambda ff, tt: hump(ff, lo + (hi - lo) * .55 * (1 - tt / sec) ** .7, 1.05) + .35 * hump(ff, 190, .7))
        y = norm(rms1(rub) * v * drift(r, sec, 42, .45, 1)) * .8
        add(y, norm(crackle(r, sec, rate, lo * 1.6, hi * 2.2, (.0006, .003), power, [1, 1, .8, .6, .4, .2, 0], 9)), 0, .45)
        if surf == 'water':
            add(y, splash(r, .9, .5), 0, .8)
        if surf == 'gravel':
            add(y, norm(crackle(r, sec, 700, 1900, 5600, (.0008, .003), 1.4, [1, 1, .8, .6, .4, .2, 0], 14)), 0, 1)
        if surf == 'wood':
            for k in range(4):                                           # planks passing under the hip
                add(y, wood(r, .16, r.uniform(170, 230), .0012, .06, 120, 18), .04 + .17 * k * (1 + .12 * k), .30 * (1 - k * .18))
        add(y, thump(.2, 105, .12, 1, .01), 0, thud)
        add(y, silk(i + 1), .01, .6)
        return finish(edges(mic(y, 80, 14000), .003, .12), floor=-40)
    return f


for _s in STEPS:
    sound('land_' + _s, 3, 48)(landing(_s))
    sound('slide_' + _s, 1, 48, parts=[.07, .16, .27, .37, .49, .60, .72])(gliding(_s))
for _s in ('moss', 'gravel'):                                            # their landings are made from the steps, see LIKE in js/audio.js
    sound('slide_' + _s, 1, 48, parts=[.07, .16, .27, .37, .49, .60, .72])(gliding(_s))


@sound('jump', 3, 48)
def jump(r, i):
    y = zeros(.5)
    add(y, sole(r, 120, .7, .9), 0, .7)
    add(y, grit(r, .10, 1200, 900, 6000, [0, 1, .6, 0]), 0, .22)
    add(y, silk(i + 2), .02, 1)
    return finish(edges(mic(y, 80, 14500, .5), .001, .08), floor=-40)


@sound('mantle', 2, 48, parts=True)
def mantle(r, i):
    """Two hands on the edge, a pull, a knee over it."""
    y = zeros(.88)
    for t, g in ((0, 1), (.045, .8), (.41, .75)):
        add(y, burst(r, .07, 320, 2600, .035), t, .8 * g)
        add(y, thump(.14, 125, .09, 1, .008), t, .45 * g)
    add(y, cloth(r, .5, 1500, swell(.5, .45, 1, 1.2) * drift(r, .5, 16, .15, 1)), .08, .50)
    add(y, grit(r, .3, 900, 900, 6000, [0, .4, 1, .6, .2, 0]), .12, .22)
    add(y, silk(i), .38, .5)
    return finish(edges(mic(y, 80, 14500), .001, .08), floor=-42)


@sound('robe', 4, 48)
def robe(r, i):
    return finish(edges(mic(silk(i), 110, 15000, .5), .002, .05), floor=-42)


@sound('splash', 2, 48, parts=[.13, .26, .42, .6, .85])
def splash_big(r, i):
    return finish(edges(mic(splash(r, 1.25, 1.0), 60, 14500, 0, 1.3), .0005, .2), floor=-42)


@sound('wade', 3, 32, 24000)
def wade(r, i):
    sec = .66
    y = rms1(colour(r, sec, lambda f, t: hump(f, 620, .85) + .30 * hump(f, 2600, .9))) * swell(sec, .4, 1.3, 1.6) * drift(r, sec, 18, .45, 1)
    y = norm(y) * .55
    add(y, norm(bubbles(r, sec, 560, .0011, .009, 2.2, [.1, .6, 1, .8, .4, .1], .3)), 0, .85)
    return finish(edges(mic(y, 100, 13000), .01, .1), floor=-40)


# ------------------------------------------------------------ couriers of paper

@sound('flesh', 4, 56)
@punch(105, .5, .3, .2, .08)
def flesh(r, i):
    y = kit('paper_hit_0%d' % (i + 1))[:N(.36)] * .9
    add(y, burst(r, .07, 200, 1400, .04), 0, .35)
    add(y, paper(r, .35, 1300, [1, .85, .5, .3, .17, .09, .04, .015, 0], .9), .001, .34)
    return finish(edges(mic(y, 85, 15000, .5, 1.3), .0003, .06), floor=-42)


@sound('head', 3, 56)
@punch(112, .42, .35, .2, .08)
def head(r, i):
    """The lacquered mask cracks: a clean dry knock that stands out from every other hit."""
    y = zeros(.6)
    add(y, wood(r, .3, 690 * r.uniform(.97, 1.03), .00022, .028, 340, 24), 0, 1)
    add(y, wood(r, .2, 1180 * r.uniform(.97, 1.03), .00012, .035, 410, 20), .0009, .55)
    add(y, burst(r, .02, 1800, 11000, .009), 0, .5)
    add(y, thump(.16, 150, .10, 1.3, .008), 0, .45)
    add(y, paper(r, .3, 1300, [1, .8, .35, .15, 0], 1.1), .006, .30)
    add(y, small_bell(r, .6, 1568, .55, kind='bowl'), .002, .13)
    return finish(mic(y, 95, 15500, 1, 1.3), floor=-46)


@sound('tick', 4, 64)
def tick(r, i):
    """Hit confirmed: a slate stone set down on a thick wooden go board."""
    y = zeros(.16)
    add(y, solid(r, .05, 2650 * r.uniform(.97, 1.03), 900, .03, .00005, 12, .003, .02), 0, .34)
    add(y, wood(r, .14, 940 * r.uniform(.98, 1.02), .00022, .020, 380, 16), .0002, .9)
    add(y, wood(r, .14, 410, .0004, .05, 200, 14), .0002, .45)
    return finish(mic(y, 180, 14500, 0, 2.4), floor=-46)


@sound('hurt', 3, 48)
@punch(74, .6, .5, .2, .12)
def hurt(r, i):
    """The player is hit: felt in the chest first, then the sleeve tears."""
    y = zeros(.5)
    add(y, norm(sat(thump(.3, 142, .15, 1.6, .011), 3.5)), 0, .62)
    add(y, burst(r, .12, 240, 1300, .075), 0, 1.1)
    add(y, wood(r, .14, 330, .0009, .09, 170, 16), 0, .35)
    add(y, paper(r, .24, 1200, [1, .8, .4, .15, 0], .85), .004, .60)
    add(y, cloth(r, .34, 1200, swell(.34, .2, 1, 2)), .02, .35)
    return finish(mic(y, 65, 12500, 0, 1.4), floor=-42)


@sound('kill', 3, 48)
@punch(80, .55, .45, .2, .14)
def kill(r, i):
    """The opera's full stop: drum, clapper and the small gong, while the paper tears."""
    y = zeros(1.2)
    add(y, drum(r, .8, 150, .32, .6), 0, .75)
    add(y, wood(r, .2, 760, .0002, .03, 330, 20), 0, .5)
    add(y, hand_gong(r, 1.1, [545, 575, 560][i], .85), .010, .50)
    add(y, paper(r, .6, 800, [.2, 1, .7, .5, .3, .1, 0]), .03, .30)
    return finish(mic(y, 80, 15000, .5, 1.2), floor=-46)


@sound('defeat', 2, 48, parts=[.12, .235, .335, .43, .51, .58])
def defeat(r, i):
    """A courier folds up: creases run through the sheet, ever quicker, then it drops to the ground."""
    y = zeros(1.55)
    t = 0
    for k in range(7):
        d = .17 - .014 * k
        add(y, paper(r, d, 1500, [0, 1, .6, .2, 0], .85 + .06 * k), t, .75 - .05 * k)
        add(y, flap(r, .08, 300 + 40 * k, .3), t + .01, .42)
        t += d * .72
    add(y, burst(r, .12, 170, 1000, .06), t + .05, .42)
    add(y, thump(.16, 120, .09, 1), t + .05, .3)
    add(y, paper(r, .5, 260, [0, .8, .5, .3, .1, 0], .9), t + .05, .26)
    add(y, small_bell(r, 1.0, 587, 1.1, kind='bowl'), t + .02, .16)
    return finish(mic(y, 85, 15000), floor=-44)


# --------------------------------------------------------------- golden crane

def trumpet(r, sec, f0, roll=30, open_=1.0):
    """A crane's windpipe is a metre long and coiled: bright harmonic call that rolls at the start."""
    t = axis(sec)
    u = t / sec
    f = f0 * (1 + .16 * np.sin(np.pi * np.clip(u * 1.5, 0, 1)) - .10 * u + .012 * drift(r, sec, 26, -1, 1))
    p = 2 * np.pi * np.cumsum(f) / 44100
    y = zeros(sec)
    for k in range(1, 13):
        fk = f0 * k
        a = sum(g / (1 + ((fk - c) / w) ** 2) for c, w, g in ((950, 260, 1), (1900, 330, .75), (2950, 500, .42), (4300, 700, .16)))
        y += a * np.sin(k * p + r.uniform(0, 6.28)) * (1 + .15 * drift(r, sec, 40, -1, 1))
    am = 1 - .72 * (.5 + .5 * np.cos(2 * np.pi * roll * t)) * np.exp(-((u - .12) / .22) ** 2)
    e = np.minimum(1, t / .018) * np.clip((1 - u) / .22, 0, 1) ** 1.3 * (.75 + .25 * np.sin(np.pi * u))
    air = rms1(bp(r.standard_normal(len(t)), 900, 5200, 1)) * .10 * np.max(np.abs(y))
    return norm((y + air) * am * e) * open_


@sound('crane_call', 2, 40, 24000)
def crane_call(r, i):
    y = zeros(2.5)
    t = 0
    for d, f, g in [((.62, 560, 1), (.34, 610, .8), (.46, 575, .9)), ((.40, 590, .8), (.72, 550, 1))][i]:
        add(y, trumpet(r, d, f * r.uniform(.99, 1.01)), t, g)
        t += d + r.uniform(.07, .12)
    far = zeros(2.5)                                                     # it comes from the sky: thin air, late echoes
    for k in range(26):
        add(far, lp(y, 5200 - 130 * k, 1), .02 + .035 * k * r.uniform(.8, 1.2), .20 * np.exp(-k / 9) * r.choice([-1, 1]))
    return finish(mic(lp(y, 7500, 1) + far, 260, 12500), floor=-38, tail=.2)


@sound('crane_wing', 3, 48)
def crane_wing(r, i):
    """One beat of wings three paces wide, made of many sheets."""
    y = zeros(.56)
    d = r.uniform(.20, .24)
    dn = colour(r, d, lambda f, t: hump(f, 330 * r.uniform(.98, 1.02), .8) + .35 * hump(f, 1500, .8)) * swell(d, .55, 1.6, 1.4)
    add(y, norm(dn), 0, 1)
    add(y, thump(.16, 105, .11, .8, .012), d * .5, .4)
    up = colour(r, .2, lambda f, t: hump(f, 620, .8) + .3 * hump(f, 2600, .8)) * swell(.2, .4, 1.4, 2)
    add(y, norm(up), .26, .38)
    add(y, paper(r, .52, 620, [0, .6, 1, .4, .6, .35, .16, .06, 0], 1.0), .02, .34)
    return finish(edges(mic(y, 75, 14500), .004, .06), floor=-40)


@sound('crane_land', 1, 48)
def crane_land(r, i):
    y = zeros(1.9)
    for k in range(4):
        add(y, crane_wing(r, 0), .15 * k * (1 - .05 * k), .85 - .17 * k)
    for t, g in ((.60, 1), (.69, .7)):
        add(y, wood(r, .2, 420, .0005, .05, 200, 20), t, .42 * g)
    add(y, paper(r, .7, 420, [0, 1, .6, .4, .2, .1, 0]), .62, .34)
    add(y, small_bell(r, 1.2, 1174.7, 1.3, kind='bowl'), .62, .26)
    add(y, small_bell(r, 1.2, 1760, 1.0, kind='bowl'), .70, .15)
    return finish(mic(y, 80, 15000), floor=-46, tail=.1)


@sound('crane_get', 1, 56)
def crane_get(r, i):
    """Caught: five quick notes on the lute, open bronze, a rush of gilded paper."""
    y = zeros(2.6)
    for k, m in enumerate((74, 77, 81, 84, 86)):
        add(y, pluck(r, m, 1.8, 1.25, .13, 1.7), .058 * k, .50 + .07 * k)
    add(y, small_bell(r, 2.3, 587.3, 2.3, kind='bowl'), .23, .50)
    add(y, small_bell(r, 2.0, 1174.7, 1.6, kind='bowl'), .235, .28)
    add(y, drum(r, .8, 118, .4, .5), .23, .42)
    add(y, paper(r, .8, 900, [0, .4, 1, .7, .4, .2, 0], 1.1), .12, .24)
    add(y, whoosh(r, .5, 500, 2400, .6), 0, .20)
    return finish(mic(y, 75, 15500, .5, 1.2), floor=-48, tail=.15)


@sound('over_end', 1, 48)
def over_end(r, i):
    y = zeros(1.7)
    for k, m in enumerate((81, 77, 74)):
        add(y, pluck(r, m, 1.3, .9, .2, 1.2), .12 * k, .5)
    add(y, small_bell(r, 1.4, 440, 1.5, kind='bowl'), .24, .5)
    add(y, paper(r, .7, 520, [0, 1, .7, .5, .2, 0], .8), .1, .32)
    return finish(mic(y, 90, 13000), floor=-46, tail=.1)


# ---------------------------------------------------------- details of the land

def distant(r, x, low=3200, tail=.9, wet=.5, early_=.02):
    """Something heard across a valley: soft highs and a haze of late echoes."""
    y = np.concatenate([lp(x, low, 2), np.zeros(N(tail))])
    d = lp(x, low * .6, 1)
    for k in range(34):
        add(y, d, early_ + tail * .9 * r.random() ** 1.5, wet * .22 * np.exp(-k / 14) * r.choice([-1, 1]))
    return y


@sound('amb_crow', 3, 32, 24000)
def amb_crow(r, i):
    y = zeros(1.6)
    t = 0
    for k in range([2, 3, 1][i]):
        d = r.uniform(.24, .34) * (1.4 if i == 2 else 1)
        tt = axis(d)
        u = tt / d
        f = r.uniform(470, 520) * (1 + .10 * np.sin(np.pi * u) - .08 * u) * (1 + .03 * drift(r, d, 90, -1, 1))
        p = np.cumsum(f) / 44100
        src = 2 * (p % 1) - 1 + .7 * r.standard_normal(len(tt)) * drift(r, d, 60, .2, 1)
        src *= .6 + .4 * np.sign(np.sin(2 * np.pi * 73 * tt)) * drift(r, d, 20, 0, 1)
        c = reso(src, 1420, 3.2) + .8 * reso(src, 2050, 5) + .35 * reso(src, 3300, 5)
        add(y, norm(c * swell(d, .25, .7, 1)), t, r.uniform(.75, 1))
        t += d + r.uniform(.14, .22)
    return finish(mic(distant(r, y[:N(t + .02)], 3600, .6), 350, 8000), floor=-40, tail=.2)


@sound('amb_kite', 2, 32, 24000)
def amb_kite(r, i):
    """A black kite over the canyon: one long whistle, then a trill that comes down."""
    d, n = .55 + .1 * i, 9 + 2 * i
    w = .062
    sec = d + n * w + .1
    t = axis(sec)
    f = np.where(t < d, 2300 + 500 * np.sin(np.pi * np.clip(t / d, 0, 1) * .8), 0.0)
    tr = t >= d
    k = np.clip((t - d) / (n * w), 0, 1)
    f[tr] = (2650 - 700 * k[tr]) * (1 + .055 * np.sin(2 * np.pi * (t[tr] - d) / w))
    g = np.where(t < d, np.minimum(1, t / .06), (.55 + .45 * np.sin(2 * np.pi * (t - d) / w + 1)) * (1 - k) ** .5)
    p = 2 * np.pi * np.cumsum(f) / 44100
    y = g * (np.sin(p) + .12 * np.sin(2 * p) + .03 * np.sin(3 * p)) * drift(r, sec, 30, .8, 1)
    y += .05 * rms1(bp(r.standard_normal(len(t)), 1800, 4500, 1)) * g
    return finish(mic(distant(r, y, 4200, .7, .8), 500, 9000), floor=-38, tail=.3)


@sound('amb_owl', 2, 24, 24000)
def amb_owl(r, i):
    """Scops owl in the orchard: one soft hoot."""
    d = .30
    t = axis(d)
    f = [655, 690][i] * (1 - .05 * (t / d) + .02 * np.exp(-t / .03))
    p = 2 * np.pi * np.cumsum(f) / 44100
    y = (np.sin(p) + .06 * np.sin(2 * p) + .02 * np.sin(3 * p)) * swell(d, .35, 1.1, 1.3)
    y += .02 * rms1(bp(r.standard_normal(len(t)), 400, 1500, 1)) * swell(d, .3)
    return finish(mic(distant(r, y, 2500, .8, .7), 300, 6000), floor=-38, tail=.2)


@sound('amb_drip', 4, 40, 32000)
def amb_drip(r, i):
    y = zeros(.35)
    f = [980, 1350, 760, 1720][i]
    add(y, burst(r, .012, 1500, 9000, .004), 0, .35)
    add(y, pings(.3, [.004, .031], [f, f * 1.6], [.10, .05], [1, .3], r, .5), 0, 1)
    return finish(mic(y, 300, 13000), floor=-46)


@sound('amb_creak', 3, 32, 24000)
def amb_creak(r, i):
    sec = [.85, 1.25, .6][i]
    y = creak(r, sec, [310, 235, 480][i], [62, 48, 95][i])
    add(y, wood(r, .2, 190, .0015, .06, 110, 18), sec * .7, .25)
    return finish(mic(ground(y, 3), 120, 10000), floor=-40)


@sound('amb_snow', 1, 32, 24000, parts=[.2, .42, .66, .9, 1.15])
def amb_snow(r, i):
    """A slab of snow slides off an eave and lands softly."""
    y = zeros(2.0)
    s = rms1(colour(r, 1.1, lambda f, t: hump(f, 1500 + 900 * t, 1.0))) * swell(1.1, .6, 1.6, 1.7) * drift(r, 1.1, 30, .5, 1)
    add(y, norm(s), 0, .55)
    add(y, grit(r, 1.1, 700, 1100, 5500, [0, .5, 1, .7, .5, .3, .15, .06, 0], (.0008, .003), 2.4), .55, .16)      # loose grains trickle after it
    for k in range(5):
        t = 1.02 + r.exponential(.07)
        add(y, burst(r, .25, 110, 900, .16), t, r.uniform(.4, 1))
        add(y, grit(r, .25, 4200, 900, 6000, [1, .7, .4, .2, 0], (.0008, .003), 2.2), t, r.uniform(.2, .5))
    return finish(mic(y, 85, 10500), floor=-40, tail=.2)


@sound('amb_pebble', 2, 32, 24000, parts=True)
def amb_pebble(r, i):
    """Pebbles come down the canyon wall; each bounce is shorter than the last."""
    y = zeros(1.7)
    for k in range(4 + i):
        t, dt, g = r.uniform(0, .4), r.uniform(.22, .34), r.uniform(.5, 1)
        f = r.uniform(1100, 2600)
        while dt > .02 and t < 1.4:
            add(y, stone(r, .08, f * r.uniform(.95, 1.05), .00015, .03), t, g)
            t += dt
            dt *= r.uniform(.66, .82)
            g *= .74
    add(y, norm(crackle(r, 1.5, 700, 1200, 7000, (.0006, .002), 2.2, [0, .6, 1, .6, .4, .2, .1, 0], 8)), .1, .22)
    return finish(mic(distant(r, y, 6500, .5, .5), 200, 10500), floor=-40, tail=.2)


@sound('amb_leaf', 2, 32, 24000, parts=[.25, .5, .8, 1.1])
def amb_leaf(r, i):
    sec = 1.8
    y = rms1(colour(r, sec, lambda f, t: hump(f, 3900, .8) + .3 * hump(f, 1500, .7))) * swell(sec, .4, 1.5, 1.8) * drift(r, sec, 13, .2, 1)
    y = norm(y) * .6 + .5 * norm(crackle(r, sec, 190, 2000, 8500, (.0008, .003), 1.8, [0, .5, 1, .8, .4, .1, 0]))
    return finish(edges(mic(y, 350, 12000), .1, .3), floor=-38)


@sound('amb_chime', 3, 32, 24000)
def amb_chime(r, i):
    """Bronze wind bells under the eaves: one swings, its clapper meets the left and the right side in turn; the next one stirs."""
    y = zeros(2.3)
    f = [1318, 1175, 1568][i]
    t, g = 0, 1
    for k in range([4, 3, 5][i]):
        add(y, small_bell(r, 2.3, f * (1 if k % 2 else 1.004), 1.6, r.uniform(.00012, .00022), 'wind'), t, g * r.uniform(.5, 1))
        t += r.uniform(.21, .33)
        g *= .74
    add(y, lp(small_bell(r, 1.8, f * [.841, 1.189, .794][i], 1.4, .0002, 'wind'), 5000, 1), r.uniform(.5, .8), .28)
    add(y, paper(r, .7, 90, [0, 1, .5, .3, 0], 1.1), 0, .05)
    return finish(mic(y, 400, 12500), floor=-46, tail=.3)


@sound('amb_fish', 2, 32, 24000)
def amb_fish(r, i):
    y = zeros(.8)
    add(y, pings(.3, [0, .05], [390 - 60 * i, 610], [.13, .08], [1, .5], r, .6), .01, .8)
    add(y, splash(r, .7, .25), 0, .6)
    return finish(mic(y, 170, 11000), floor=-40)


@sound('amb_flap', 2, 32, 24000, parts=[.2, .42, .63, .88, 1.12])
def amb_flap(r, i):
    """Wet dyed cloth, six metres of it, lifted by a gust."""
    y = zeros(1.6)
    t = 0
    for k in range(5):
        add(y, flap(r, .24, r.uniform(130, 210), .35), t, [.6, 1, .8, .6, .35][k])
        t += r.uniform(.19, .29)
    add(y, cloth(r, 1.5, 900, swell(1.5, .4, 1, 1.4)), 0, .4)
    return finish(mic(y, 85, 10000), floor=-40)


# ------------------------------------------------------------- loops in a place

@sound('loop_wind', 1, 40, 24000, loop=4.2)
def loop_wind(r, i):
    """
    Raw material of the wind: noise in which nothing ever happens; audio.js gives it the pitch and the loudness that belong
    to the speed of the wind. It is made of waves that fit the loop a whole number of times, so there is no seam.
    """
    n = N(4.2)
    f = np.fft.rfftfreq(n, 1 / 44100)
    a = np.maximum(f, 500) ** -.5 / np.sqrt((1 + (100 / np.maximum(f, 1)) ** 6) * (1 + (f / 10500) ** 16))
    return norm(np.fft.irfft(a * np.exp(2j * np.pi * r.random(len(f))), n), .7)


@sound('loop_flag', 1, 32, 24000, loop=4.0)
def loop_flag(r, i):
    """Prayer flags on a line: every sheet snaps at its own pace (vortex shedding, 3-6 per second)."""
    sec = 5.0
    y = rms1(colour(r, sec, lambda f, t: hump(f, 700, 1.0) + .4 * hump(f, 2600, .9))) * drift(r, sec, 6, .3, 1) * .10
    for v in range(5):
        t = r.uniform(0, .3)
        while t < sec - .2:
            add(y, flap(r, r.uniform(.07, .13), r.uniform(240, 460), r.uniform(.2, .7)), t, r.uniform(.12, .5) / (1 + v * .3))
            t += r.uniform(.16, .36)
    return norm(loop(mic(y, 130, 11000), 4.0, .8), .7)


@sound('loop_wheel', 1, 32, 24000, loop=5.45)
def loop_wheel(r, i):
    """Half a turn of the water wheel at 5.5 rpm: eight buckets empty themselves, the oak axle groans once."""
    turn, sec = 5.45, 6.45
    y = rms1(colour(r, sec, lambda f, t: hump(f, 900, 1.1) + .3 * hump(f, 3400, .8))) * drift(r, sec, 7, .6, 1) * .10
    for k in range(10):
        t = k * turn / 8 + r.uniform(-.03, .03) * (0 < k < 8)
        q = np.random.default_rng(900 + k % 8)                           # bucket k sounds the same after half a turn, so the seam closes
        add(y, norm(bubbles(q, .75, 620, .0013, .010, 2.0, [0, 1, .8, .5, .3, .1, 0], .25)), max(t, 0), .34)
        s = rms1(colour(q, .7, lambda f, tt: hump(f, 1500, .9))) * swell(.7, .3, 1, 2)
        add(y, norm(s), max(t, 0), .22)
        add(y, wood(q, .3, q.uniform(120, 170), .002, .07, 90, 18), max(t, 0) + .06, .22)
    add(y, creak(r, 1.15, 172, 27), 1.9, .20)
    add(y, creak(r, .7, 240, 40), 3.6, .12)
    y = lp(y, 9000, 1)
    return norm(loop(mic(y, 70, 11000, 0, 1.2), turn, .9), .7)


def stream(r, sec, deep, bright, hiss):
    y = rms1(colour(r, sec, lambda f, t: hump(f, 520, 1.1) + .28 * hump(f, 2600, 1.0))) * drift(r, sec, 9, .7, 1) * hiss
    y += deep * norm(bubbles(r, sec, 230, .0024, .010, 1.9, None, .25, .9, .7)) * drift(r, sec, 5, .5, 1)
    y += bright * norm(bubbles(r, sec, 900, .0008, .0034, 2.0, None, .2)) * drift(r, sec, 7, .5, 1)
    return y


@sound('loop_channel', 1, 32, 24000, loop=4.5)
def loop_channel(r, i):
    """The mill race: fast water between planks."""
    y = stream(r, 5.6, .42, .30, .20)
    y += .25 * reso(y, 270, 3)
    return norm(loop(mic(y, 90, 12500), 4.5, 1.0), .7)


@sound('loop_brook', 1, 32, 24000, loop=5.0)
def loop_brook(r, i):
    """A garden brook over pebbles: single bubbles sing."""
    return norm(loop(mic(stream(r, 6.1, .50, .42, .07), 150, 13000), 5.0, 1.0), .7)


@sound('loop_embers', 1, 32, 24000, loop=4.5)
def loop_embers(r, i):
    """Charcoal and incense in a bronze burner."""
    sec = 5.5
    y = rms1(colour(r, sec, lambda f, t: hump(f, 260, .9) + .10 * hump(f, 2300, 1))) * drift(r, sec, 11, .3, 1) * .09
    y += .75 * norm(crackle(r, sec, 14, 700, 5000, (.002, .010), 1.5, None, 5))
    y += .30 * norm(crackle(r, sec, 110, 2000, 9500, (.0005, .002), 1.8, None, 6))
    return norm(loop(mic(y, 110, 12500), 4.5, .9), .7)


@sound('loop_lantern', 1, 24, 24000, loop=4.6)
def loop_lantern(r, i):
    """A flame behind paper: the sheet breathes, the wick ticks. Nothing in it stands out, or the ear would find the loop."""
    sec = 5.4
    y = rms1(colour(r, sec, lambda f, t: hump(f, 230, .8) + .16 * hump(f, 1300, .9))) * drift(r, sec, 9, .45, 1) * .12
    y += .22 * norm(crackle(r, sec, 11, 1500, 6000, (.001, .004), 2.4))
    return norm(loop(mic(y, 140, 11000), 4.6, .8), .7)
