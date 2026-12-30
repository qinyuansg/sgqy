"""
Physical bodies and materials that all sounds of the game are built from.

Partial ratios are measured or textbook values: temple bells after acoustic surveys of large East Asian bells,
bars and plates after Euler-Bernoulli / Kirchhoff theory, skins after an air-loaded kettledrum. The internal damping
of a material is its loss factor eta: T60 = 2.2 / (eta * f), so high partials die first, as they do in nature.
"""
import numpy as np

from dsp import (SR, N, add, axis, bp, bubbles, burst, colour, contact, crackle, decay, drift, edges, hp, hump, lp,
                 modal, norm, reso, rms1, sat, shock, swell, thump, zeros)


# ------------------------------------------------------------------ solids

def solid(r, sec, f0, gap, eta, tau, n=48, tmin=.004, tmax=1.2, tilt=0.0, spread=.35, rise=0.0):
    """
    A struck object of any shape: modes about `gap` Hz apart from f0 up (plates have constant modal density),
    excited by a contact of `tau` seconds, damped by the loss factor eta.
    """
    k = np.arange(n)
    f = f0 + gap * (k + spread * r.uniform(-1, 1, n) * (k > 0)) * (1 + k / n * .5)
    a = contact(f, tau) * np.exp(r.normal(0, .55, n)) * (f / f0) ** tilt
    return modal(sec, f, a, np.clip(2.2 / (eta * f), tmin, tmax), r, rise)


def wood(r, sec=.35, f0=320, tau=.0004, eta=.05, gap=165, n=34):
    return norm(solid(r, sec, f0, gap, eta, tau, n, .004, .4))


def stone(r, sec=.12, f0=900, tau=.00012, eta=.035):
    """A slab set in the ground: a dry click, hardly any ring."""
    y = solid(r, sec, f0, 330, eta, tau, 40, .003, .05)
    add(y, burst(r, .05, 1500, 11000, .016), 0, .9 * np.max(np.abs(y)))
    return norm(y)


def clink(r, sec, f, eta=.004, tau=.00006, n=14, tmax=.5):
    """Small metal part: catch, pawl, buckle, coin."""
    k = np.arange(n)
    ratio = np.array([1, 1.42, 2.08, 2.76, 3.31, 4.2, 5.4, 6.1, 7.3, 8.93, 10.2, 11.6, 13.3, 15])[:n]
    ff = f * ratio * r.uniform(.985, 1.015, n)
    a = contact(ff, tau) * np.exp(r.normal(0, .5, n)) / (1 + k * .16)
    return norm(modal(sec, ff, a, np.clip(2.2 / (eta * ff), .006, tmax), r))


def latch(r, f=2300, body=420, gap=.011, sec=.22, metal=.6):
    """Two parts snapping together: a leading tick, the main stop, a small bounce."""
    y = zeros(sec)
    for at, g in ((0, .35), (gap, 1), (gap + r.uniform(.014, .024), .25)):
        add(y, clink(r, .12, f * r.uniform(.94, 1.06), .012), at, metal * g)
        add(y, wood(r, .14, body * r.uniform(.96, 1.04), .00025, .07), at + .0004, (1 - metal * .5) * g)
        add(y, burst(r, .02, 1800, 9000, .009), at, .5 * g)
    return norm(y)


def ratchet(r, times, f=2100, body=520, sharp=.7):
    """Pawl falling from tooth to tooth at the given times (list of (t, gain))."""
    y = zeros(times[-1][0] + .16)
    for t, g in times:
        add(y, clink(r, .07, f * r.uniform(.93, 1.07), .02, .00007, 9), t, g * sharp)
        add(y, wood(r, .09, body * r.uniform(.93, 1.07), .0003, .09, 210, 18), t, g * .7)
        add(y, burst(r, .012, 2500, 10000, .005), t, g * .4)
    return norm(y)


def creak(r, sec, f=420, rate=95, strain=None):
    """Timber under load: stick-slip pulses (rate per second) ringing through the beam."""
    y = zeros(sec)
    t = .002
    f1, f2, f3 = f, f * 2.13 * r.uniform(.95, 1.05), f * 3.7 * r.uniform(.95, 1.05)
    dr = drift(r, sec, 5, .7, 1.35)
    env = strain if strain is not None else swell(sec, .45, 1.2, 1.2)
    hit = zeros(sec)
    while t < sec - .01:
        i = min(N(t), len(env) - 1)
        e = env[i]
        g = e * r.uniform(.45, 1)
        if g > .02:
            hit[N(t)] += g * r.choice([-1, 1], p=[.2, .8])
        t += 1 / (rate * dr[i] * (.55 + .75 * e)) * r.uniform(.72, 1.28)
    hit = lp(hit, 5200, 1)
    for ff, q, g in ((f1, 13, 1), (f2, 16, .8), (f3, 18, .5), (f * 5.9, 15, .3), (f * 9.1, 12, .16)):
        y += reso(hit, ff, q) * g
    y += .1 * hp(hit, 1500, 1)
    return norm(y)


# ------------------------------------------------------------------ bronze

# (ratio to the hum, level, share of the hum's decay, onset in s) of a large East Asian temple bell: hum, the strong strike
# note a tenth above it, then the inharmonic crown of the blow
BELL = np.array([
    [1.00, .55, 1.00, .05], [2.62, 1.00, .62, .012], [2.98, .30, .40, .008], [4.05, .42, .38, .005], [4.86, .62, .34, .004],
    [5.72, .30, .27, .003], [6.35, .20, .24, .002], [7.44, .52, .22, .002], [8.31, .24, .18, .001], [9.42, .20, .16, .001],
    [10.35, .42, .145, .001], [11.6, .18, .12, .001], [13.5, .34, .10, 0], [14.9, .15, .085, 0], [16.9, .26, .07, 0],
    [18.8, .12, .06, 0], [20.6, .20, .05, 0], [23.1, .10, .042, 0], [24.8, .15, .036, 0], [27.9, .08, .03, 0], [29.3, .11, .026, 0],
    [33.8, .08, .02, 0], [38.9, .06, .016, 0], [44.5, .045, .012, 0], [50.2, .03, .01, 0]])


def temple_bell(r, sec, hum=92.0, t60=26.0, tau=.004, low=1.0, split=.0035):
    """
    Bell of about 3 t. Every partial is a doublet (the casting is never perfectly round), which gives the slow beat.
    tau = contact time of the striker: 5 ms for a padded log, 0.05 ms for a steel point. low scales hum and strike note.
    """
    y = zeros(sec)
    f = hum * BELL[:, 0] * np.exp(r.normal(0, .002, len(BELL)))
    a = BELL[:, 1] * contact(f, tau)
    a[:2] *= low
    d = np.maximum(BELL[:, 2] * t60, .05)
    for i in range(len(f)):
        s = split * r.uniform(.5, 1.4) * (1 if i > 1 else .55)
        k = r.uniform(.45, .8)
        y += modal(sec, [f[i] * (1 - s / 2), f[i] * (1 + s / 2)], [a[i], a[i] * k], [d[i], d[i] * r.uniform(.8, 1)], r, BELL[i, 3])
    return y


def gong(r, sec, f0=62.0, t60=9.0, tau=.004, hard=.5, n=230, top=9000, bloom=.22):
    """
    Large suspended gong. Struck softly it hums on a few modes; struck hard the vibration leaks into hundreds of
    high modes within a few tenths of a second (the bloom), each wavering because the modes keep trading energy.
    """
    y = zeros(sec)
    t = axis(sec)
    f = f0 * np.concatenate([[1, 1.52, 1.98, 2.44, 2.9, 3.46], np.sort(np.exp(r.uniform(np.log(3.9), np.log(top / f0), n)))])
    for i, fi in enumerate(f):
        x = np.log2(fi / f0)
        d = t60 * (fi / f0) ** -.40 * r.uniform(.75, 1.2)
        base = (1.0 if i < 6 else .42) * np.exp(-.10 * x * x) * contact(fi, tau) * np.exp(r.normal(0, .4))
        late = hard * .55 * np.exp(-.5 * ((x - 4.1) / 1.45) ** 2) * np.exp(r.normal(0, .45))
        m = min(len(t), N(d * 1.25))
        tt = t[:m]
        wav = 1 + .35 * np.sin(2 * np.pi * r.uniform(.7, 5.5) * tt + r.uniform(0, 6.28))
        up = 1 - np.exp(-tt / (bloom * r.uniform(.5, 1.5) * (.35 + .16 * x)))
        dip = 1 - .012 * hard * np.exp(-tt / .35)                                       # hard blows start flat and rise
        s = np.sin(2 * np.pi * fi * np.cumsum(dip) / SR + r.uniform(0, 6.28))
        y[:m] += s * wav * np.exp(-6.908 * tt / d) * (base + late * up)
    return y


def hand_gong(r, sec, f0=560, t60=.9, rise=.15, tau=.0005, n=26):
    """
    The small gong of the opera, struck with a bamboo slat: its flat centre gives way under the blow and tightens again,
    so all its modes jump up by two semitones in the first tenth of a second.
    """
    y = zeros(sec)
    t = axis(sec)
    up = np.cumsum(1 - rise * np.exp(-t / .045)) / SR
    q = np.concatenate([[1, 1.59, 2.14, 2.65, 3.16], np.sort(np.exp(r.uniform(np.log(3.4), np.log(17), n)))])
    for i, f in enumerate(f0 * q * np.exp(r.normal(0, .006, len(q)))):
        a = (1 if i < 5 else .6) * contact(f, tau) * q[i] ** -.12 * np.exp(r.normal(0, .3))
        for k in (0, r.uniform(.002, .006)):                                   # never perfectly round: every mode beats
            y += a * np.sin(2 * np.pi * f * (1 + k) * up + r.uniform(0, 6.28)) * np.exp(-6.908 * t / (t60 * q[i] ** -.42 * r.uniform(.8, 1.2)))
    add(y, burst(r, .012, 1800, 11000, .006), 0, .5 * np.max(np.abs(y)))
    return norm(y * np.minimum(1, t / .0006))


def small_bell(r, sec, f=1400, t60=1.6, tau=.00012, kind='hand'):
    """
    Hand bell, wind bell or bowl; partials of thin cups, all split into slow beats. A bowl is struck with a wooden stick
    that suits its size (tau does not matter): the second mode sounds as strong as the first, the beats run deep. Wind
    bells are cast thick and rough, a ritual bell ('clang') is thick at the rim as well: their higher modes nearly drown the lowest.
    """
    sets = {'hand': ([1, 2.41, 3.0, 4.52, 5.93, 7.9, 9.7], [1, .62, .35, .4, .25, .16, .1], (.0012, .0038), .34, -.95),
            'wind': ([1, 2.32, 2.76, 4.25, 5.4, 6.63, 8.93], [.8, 1, .85, .75, .55, .4, .3], (.0015, .007), .5, -.62),
            'clang': ([1, 1.51, 2.0, 2.41, 3.0, 3.72, 4.52, 5.93, 7.9, 9.7, 12.1], [.6, .35, .55, 1, .85, .6, .7, .5, .4, .3, .2], (.0015, .006), .5, -.6),
            'bowl': ([1, 2.77, 5.18, 8.14, 11.6, 15.5], [1, 1, .6, .3, .15, .08], (.0022, .0048), .5, -.6)}
    q, a, split, twin, fade = sets[kind]
    q = np.array(q, float)
    ff = f * q * np.exp(r.normal(0, .004, len(q)))
    if kind == 'bowl':
        tau = .14 / f
    y = zeros(sec)
    for i in range(len(q)):
        s = r.uniform(*split)
        d = t60 * q[i] ** fade
        c = a[i] * contact(ff[i], tau)
        y += modal(sec, [ff[i], ff[i] * (1 + s)], [c, c * twin], [d, d * .9], r)
    add(y, burst(r, .012, 2500, 11000, .005), 0, .25 * np.max(np.abs(y)))
    return norm(y)


# ------------------------------------------------------------ strings, skins, wind

def pluck(r, m, sec=1.8, bright=1.0, at=.16, t60=2.2, bend=0.0):
    """Silk-and-steel lute string: stiff partials, two polarisations, plectrum noise and the wooden body around it."""
    f = 440 * 2 ** ((m - 69) / 12)
    k = np.arange(1, 26)
    ff = f * k * np.sqrt(1 + .00011 * k * k)
    a = np.sin(np.pi * k * at * r.uniform(.92, 1.08)) / k ** (1.15 / bright)
    d = t60 * (f / 220) ** -.35 / (1 + .16 * k + .012 * k * k)
    y = modal(sec, ff, a, d, r, 0, bend) + .55 * modal(sec, ff * 1.0013, a, d * .7, r)
    w = zeros(sec)
    add(w, burst(r, .03, 900, 7000, .011), 0, .5)
    add(w, wood(r, .25, 205, .0006, .035, 118, 26), .0006, .55)
    y = norm(y) + .35 * w[:len(y)]
    for f0, q, g in ((210, 5, .5), (420, 7, .35), (760, 8, .25), (1900, 5, .12)):       # resonances of belly and back
        y += g * reso(y, f0, q)
    return norm(edges(y, .0004, .06))


def drum(r, sec=1.1, f=96, t60=.55, hard=.5, wide=1.0):
    """Barrel drum, thick skin: air-loaded membrane modes that drop slightly in pitch, stick and shell."""
    q = np.array([1, 1.51, 1.99, 2.44, 2.9, 3.36, 3.84, 4.4, 5.1, 5.9, 6.8, 7.9])
    a = np.array([.8, .8, .75, .75, .6, .52, .45, .38, .3, .24, .18, .14]) * np.exp(r.normal(0, .25, 12))
    t = axis(sec)
    y = zeros(sec)
    for qi, ai in zip(q, a):
        fi = f * qi * r.uniform(.99, 1.01)
        d = t60 * qi ** -.75
        s = np.sin(2 * np.pi * fi * (t + .07 * .045 * (1 - np.exp(-t / .045))) + r.uniform(0, 6.28)) * np.exp(-6.908 * t / d)
        y += ai * (1 if qi < 2 else .55 + hard * .6) * s
    y = norm(y)
    add(y, burst(r, .12, 280, 1500, .09), 0, .5 * wide)
    add(y, burst(r, .05, 1500, 7000, .022), 0, .2 + .35 * hard)
    add(y, wood(r, .2, 260, .0006, .05), .001, .2)
    return norm(sat(edges(y, .0004, .05), 1.3))


def block(r, f=880, sec=.3, t60=.07):
    """Hollow wood block or fish drum: one clear cavity note, a rough edge, no sustain."""
    q = np.array([1, 1.62, 2.41, 3.35, 4.6, 6.1])
    y = modal(sec, f * q * r.uniform(.98, 1.02, 6), np.array([1, .4, .5, .26, .2, .1]) * contact(f * q, .00025), t60 * q ** -.9, r)
    add(y, wood(r, .12, 380, .0004, .08), 0, .3)
    add(y, burst(r, .015, 1500, 9000, .006), 0, .25)
    return norm(y)


def flute(r, notes, sec, breath=.5):
    """Bamboo flute. notes: (start, length, midi, slide-in semitones). Edge tone plus turbulent air, blown harder at the start."""
    t = axis(sec)
    f, g = np.zeros(len(t)), np.zeros(len(t))
    for s, d, m, sl in notes:
        i, j = N(s), min(N(s + d), len(t))
        u = t[i:j] - s
        f[i:j] = m - sl * np.exp(-u / .045)
        g[i:j] = np.minimum(1, u / .06) * np.minimum(1, (d - u) / .11).clip(0) ** .7 * (1 - .18 * u / d)
    held = f.copy()
    for i in range(1, len(held)):
        if held[i] == 0:
            held[i] = held[i - 1]
    held[held == 0] = notes[0][2]
    g = np.convolve(g, np.hanning(N(.02)) / np.sum(np.hanning(N(.02))), 'same')
    vib = np.sin(2 * np.pi * (5.1 * t + .4 * np.sin(1.7 * t))) * np.clip(t / .5, 0, 1)
    hz = 440 * 2 ** ((held + .13 * vib + .05 * drift(r, sec, 9, -1, 1) - 69) / 12)
    p = 2 * np.pi * np.cumsum(hz) / SR
    a = g * (1 + .1 * vib)
    y = a * (np.sin(p) + .34 * a * np.sin(2 * p + .3) + .16 * a ** 2 * np.sin(3 * p + 1) + .05 * a ** 3 * np.sin(4 * p))
    n = r.standard_normal(len(t))
    c = float(np.median(hz))
    air = .5 * rms1(reso(n, c * 1.02, 7)) + .5 * rms1(bp(n, 900, 6500, 1))
    puff = np.zeros(len(t))
    for s, d, m, sl in notes:
        add(puff, decay(.2, .12, .01), s)
    return norm(y + breath * air * (.10 * g + .20 * puff * np.minimum(1, g + .2)))


# ------------------------------------------------------ paper, cloth, water, air

def paper(r, sec, rate=900, env=None, stiff=1.0, body=.35):
    """Handmade paper being bent: many sharp fractures over a dry rustle."""
    e = env if env is not None else [0, 1, .7, .4, 0]
    full = np.interp(np.linspace(0, 1, N(sec)), np.linspace(0, 1, len(e)), e)
    y = crackle(r, sec, rate, 900 * stiff, 9500 * stiff, (.0006, .0035), 1.5, e, 9)
    y = norm(y)
    rub = colour(r, sec, lambda f, t: hump(f, 3400 * stiff, 1.0) + .25 * hump(f, 900 * stiff, .8))
    y += body * rms1(rub) * .28 * full * drift(r, sec, 34, .25, 1)
    return norm(y)


def flap(r, sec=.12, f=260, snap=.5):
    """A sheet of cloth or paper catching the air: a puff, then a small crack when it goes taut."""
    y = colour(r, sec, lambda ff, t: hump(ff, f, .8) + .35 * hump(ff, f * 4.5, .8) + .1 * hump(ff, 4200, .8)) * swell(sec, .35, 1.6, 2)
    y = norm(y)
    add(y, burst(r, .03, 900, 7500, .014), sec * .42, snap)
    return norm(y)


def cloth(r, sec, centre=1700, env=None, speed=16):
    """Layers of silk and hemp sliding over each other: soft noise, brighter when it moves faster."""
    e = env if env is not None else swell(sec, .4, 1.3, 1.3)
    m = e * drift(r, sec, speed, .35, 1)
    k = np.interp
    y = colour(r, sec, lambda f, t: (hump(f, centre * (.7 + .6 * k(t, np.linspace(0, sec, len(m)), m)), 1.05)
                                     + .35 * hump(f, 420, .9) + .10 * hump(f, 7000, .6)))
    fib = crackle(r, sec, 420, 1500, 8000, (.0008, .003), 1.8)
    return norm(rms1(y) * m + .10 * norm(fib) * m)


def whoosh(r, sec, f0=300, f1=1400, peak=.45, wide=.75, hiss=.25, up=2.2, down=2.6):
    """Air parted by a moving edge: the eddy frequency (0.2 * speed / thickness) follows the speed of the stroke."""
    e = swell(sec, peak, up, down)
    x = np.linspace(0, sec, len(e))
    y = colour(r, sec, lambda f, t: hump(f, f0 + (f1 - f0) * np.interp(t, x, e), wide) + hiss * hump(f, 3.2 * (f0 + (f1 - f0) * np.interp(t, x, e)), .8))
    return norm(rms1(y) * e * drift(r, sec, 28, .75, 1))


def splash(r, sec, size=.6):
    """Something enters water: slap, crown of spray, the cavity closing, drops falling back."""
    y = zeros(sec)
    add(y, burst(r, .09, 250, 2600, .05), 0, .9 * size)
    add(y, thump(.16, 150 - 50 * size, .1, 1.0), .002, .8 * size)
    spray = colour(r, sec, lambda f, t: hump(f, 4200 - 1900 * np.minimum(t / .3, 1), 1.0) + .3 * hump(f, 900, .8))
    add(y, rms1(spray) * swell(sec, .10, 1, 3) * .30)
    add(y, norm(bubbles(r, sec, 900, .0010, .007 + .006 * size, 2.3, [.4, 1, .7, .4, .2, .05], .25)), .01, .85)
    add(y, norm(bubbles(r, sec, 260, .0007, .003, 2.2, [0, .1, .6, 1, .6, .2])), 0, .35)
    return norm(y)


def grit(r, sec, rate, lo, hi, env, t60=(.001, .006), power=1.7):
    """Loose grains crushed or dragged under a sole."""
    return norm(crackle(r, sec, rate, lo, hi, t60, power, env))


# --------------------------------------------------------------- black powder

def report(r, sec=1.2, bore=.02, tp=.0019, load=1.0, jet=.5, hiss=.35, drive=3.0, boom=95, body=.5):
    """
    Black powder shot: a blast wave with the ragged wavelets of a turbulent muzzle (long positive phase, so more bark
    than crack), a jet whose eddies grow from hiss to rumble as it slows down, the push of the gas bubble, the shot
    scattered back from the ground close by, and burning grains crackling behind it.
    """
    y = zeros(sec)
    for i in range(9):
        at = 0 if i == 0 else r.exponential(.0024)
        add(y, shock(.06, tp * r.uniform(.6, 1.5)), at, (1 if i == 0 else r.uniform(.15, .55)) * r.choice([1, 1, 1, -1]))
    add(y, lp(y.copy(), 3500, 1), .0066, -.42)                                                   # floor under the shooter
    y = lp(y, 12500, 1)
    st = lambda t: np.clip(.2 * (150 * load * np.exp(-t / .03) + 7) / bore, 170, 3600)           # Strouhal number 0.2
    noise = rms1(colour(r, sec, lambda f, t: hump(f, st(t), 1.2) + .3 * hump(f, 420, .9), 512))
    t = axis(sec)
    add(y, noise * (np.exp(-t / .013) + .30 * np.exp(-t / .055) + .03 * np.exp(-t / .2)) * (1 - np.exp(-t / .0004)), 0, jet)
    near = rms1(colour(r, sec, lambda f, t: hump(f, 520 * np.exp(-t / .5), 1.15), 512)) * drift(r, sec, 60, .4, 1)
    add(y, near * (np.exp(-t / .035) + .14 * np.exp(-t / .12)), .004, body)
    add(y, thump(sec, boom, .24 * load, 2.2, .012), .001, .8 * load)
    add(y, thump(sec, boom * 2.7, .16, 1.2, .01), .0012, .5 * load)
    y = sat(norm(y), drive)
    grains = crackle(r, min(sec, .5), 520, 1800, 9000, (.0006, .003), 1.5, [0, .8, 1, .6, .35, .15, .05])
    add(y, norm(grains), .012, .08 * hiss)
    smoke = rms1(colour(r, sec, lambda f, t: hump(f, 2400, 1.2))) * decay(sec, .45, .03)
    add(y, smoke, .01, .04 * hiss)
    return y


def snap(r, sec=.4, limb=170, string=230, stock=330, weight=1.0, buzz=.5, crisp=1.0):
    """
    Bow release: the nut lets go, the bolt hisses along its rail for about 5 ms, then the string is stopped dead and
    stock, limbs and string ring, the string falling in pitch as it relaxes.
    """
    y = zeros(sec)
    go = .0048 * r.uniform(.9, 1.1)
    add(y, clink(r, .05, 2900 * r.uniform(.95, 1.05), .02), 0, .16)
    add(y, burst(r, .010, 2500, 11000, .05) * np.linspace(.1, 1, N(.010)) ** 2, .0002, .22 * crisp)
    add(y, wood(r, sec * .8, stock * r.uniform(.97, 1.03), .00016, .045, 150, 44), go, 1.0)
    add(y, burst(r, .05, 900, 9500, .017), go, .85 * crisp)
    add(y, burst(r, .09, 260, 1500, .05), go, .7)
    add(y, thump(.2, limb * .62, .11, 1.5, .007), go, .75 * weight)
    t = axis(sec)
    k = np.arange(1, 9)
    glide = string * (t + .16 * .02 * (1 - np.exp(-t / .02)))
    tw = sum(np.sin(2 * np.pi * ki * glide + r.uniform(0, 6.28)) * np.exp(-6.908 * t / (.19 / ki ** .55)) / ki ** .8 for ki in k)
    tw *= 1 + .5 * np.sin(2 * np.pi * limb * .31 * t)                                       # the string slaps the limb tips
    add(y, norm(tw), go, .30 * buzz)
    li = modal(sec, limb * np.array([1, 2.76, 5.4, 8.9]) * r.uniform(.98, 1.02, 4), np.array([1, .5, .3, .15]), np.array([.16, .1, .06, .03]), r)
    add(y, norm(li), go, .32 * weight)
    return y


# ----------------------------------------------------------------- the blow

def punch(f=92, knock=.5, crack=.35, dip=.28, t60=.12, lift=1.5, clean=2.2):
    """
    Decorator: gives a shot or a blow weight without making it louder. Three things in the first sixty milliseconds: a dry
    crack of four milliseconds, a knock that falls to f (60 to 120 Hz: the chest) and is driven until its overtones reach
    200 to 400 Hz (the loudspeaker of a phone), and room for both, because what follows steps back by `dip`. The build then brings
    every clip to the loudness it had.
    """
    def wrap(make):
        def f_(r, i):
            y = make(r, i)
            top = np.max(np.abs(y))
            y = y / top
            sec = min(.22, 1.3 * t60 + .035)                              # a quick weapon stays short: at 1050 shots a minute they would pile up
            n = max(len(y), N(sec))
            y = np.concatenate([y, np.zeros(n - len(y))])
            t = np.arange(n) / SR
            y = y * (1 + .8 * np.exp(-t / .005)) * (1 - dip * np.clip((t - .035) / .05, 0, 1))
            k = thump(sec, f * r.uniform(.97, 1.03), t60, lift, .010)
            k = lp(sat(k, clean), 1100, 1)
            k[-N(.02):] *= np.linspace(1, 0, N(.02))
            add(y, k / np.max(np.abs(k)), 0, knock)
            add(y, burst(r, .02, 2300, 10500, .0075, .0001), 0, crack)
            return y / np.max(np.abs(y)) * top
        f_.__name__, f_.__doc__ = make.__name__, make.__doc__
        return f_
    return wrap
