"""
Impulse response of each court, computed by following sound rays through its blueprint.

Energy travels in seven octave bands. At every bounce a surface keeps its absorbed share, throws one part back like a
mirror and scatters the rest (Lambert); the scattered part is sent to the listener directly if the way is free, mirrored
rays are counted when they pass through a one-metre sphere around him. What reaches the sky is gone. The result is an
echogram per band (ms by ms); shaped noise with the growing echo density of a real place turns it into sound.
Levels are physical: 0 dB is the direct sound one metre from its source.
"""
import json
import os

import numpy as np
from scipy import signal

from dsp import N, SR

BANDS = np.array([125, 250, 500, 1000, 2000, 4000, 8000.])
C = 340.0

# absorption per band, share of scattered energy
MAT = {
    'stone': ([.02, .02, .03, .04, .05, .05, .06], .30), 'sandstone': ([.03, .04, .05, .06, .08, .10, .13], .40),
    'cliff': ([.05, .06, .07, .08, .10, .13, .17], .60), 'canyon': ([.05, .06, .07, .08, .10, .13, .17], .22),       # worn smooth by water
    'wood': ([.15, .11, .10, .08, .08, .09, .11], .25),
    'bronze': ([.02, .02, .02, .03, .03, .04, .05], .30), 'ceramic': ([.01, .01, .02, .02, .03, .04, .05], .45),
    'plaster': ([.02, .02, .03, .04, .05, .06, .07], .15), 'cloth': ([.10, .30, .48, .55, .60, .60, .58], .30),
    'sand': ([.15, .30, .38, .46, .55, .72, .85], .60),                                                       # dry and loose, wind-packed below
    'snow': ([.30, .52, .78, .88, .92, .94, .95], .60), 'swept': ([.08, .14, .23, .27, .30, .31, .33], .40),        # paving with snow in the joints
    'grass': ([.11, .24, .50, .62, .75, .85, .90], .50), 'gravel': ([.12, .25, .45, .55, .60, .65, .70], .60),
    'water': ([.01, .01, .01, .02, .02, .03, .03], .10), 'roof': ([.06, .06, .07, .08, .09, .10, .12], .45),
    'leaves': ([.10, .14, .22, .34, .46, .58, .66], .95), 'paper': ([.25, .20, .15, .12, .12, .15, .20], .15),
    'air': ([1.] * 7, 0.)}


def air_loss(temp, hum):
    """dB per metre after ISO 9613-1."""
    t, f = temp + 273.15, BANDS
    psat = 10 ** (-6.8346 * (273.16 / t) ** 1.261 + 4.6151)
    h = hum * psat
    fo = 24 + 4.04e4 * h * (.02 + h) / (.391 + h)
    fn = (t / 293.15) ** -.5 * (9 + 280 * h * np.exp(-4.17 * ((t / 293.15) ** (-1 / 3) - 1)))
    return 8.686 * f ** 2 * (1.84e-11 * (t / 293.15) ** .5 + (t / 293.15) ** -2.5 * (
        .01275 * np.exp(-2239.1 / t) / (fo + f * f / fo) + .1068 * np.exp(-3352 / t) / (fn + f * f / fn)))


class Place:
    def __init__(self, temp=15, hum=60):
        self.b, self.bm, self.c, self.cm, self.thin = [], [], [], [], []
        self.air = air_loss(temp, hum)

    def box(self, lo, hi, m, thin=1.0):
        """thin < 1: only that share of the rays is stopped (foliage, hanging cloth)."""
        self.b.append(list(lo) + list(hi))
        self.bm.append(m)
        self.thin.append(thin)

    def cyl(self, x, z, r, y0, y1, m):
        self.c.append((x, z, r, y0, y1))
        self.cm.append(m)

    def solids(self, level, swap=None):
        for o in level['solids']:
            m = (swap or {}).get(o.get('role'), (swap or {}).get(o['surf'], o['surf']))
            if o['surf'] == 'air':
                continue
            if o['k'] == 'box':
                self.box(o['min'], o['max'], m, .6 if o.get('soft') else 1)
            else:
                self.cyl(o['x'], o['z'], o['r'], o['y0'], o['y1'], m)

    def ready(self):
        names = self.bm + self.cm
        self.alpha = np.array([MAT[m][0] for m in names])
        self.scat = np.array([MAT[m][1] for m in names])
        self.B = np.array(self.b, float)
        self.CY = np.array(self.c, float).reshape(-1, 5)
        self.T = np.array(self.thin + [1.0] * len(self.c))
        return self

    def hit(self, o, d, r=None):
        """Nearest surface: distance, index, normal."""
        inv = 1 / np.where(np.abs(d) < 1e-9, 1e-9, d)
        t1 = (self.B[None, :, :3] - o[:, None]) * inv[:, None]
        t2 = (self.B[None, :, 3:] - o[:, None]) * inv[:, None]
        lo = np.minimum(t1, t2)
        near, far = lo.max(2), np.maximum(t1, t2).min(2)
        t = np.where((near > 1e-4) & (far >= near), near, 1e9)
        if r is not None:
            t = np.where(r.random(t.shape) < self.T[:len(self.b)][None], t, 1e9)
        if len(self.CY):
            q = self.CY
            ox, oz = o[:, None, 0] - q[None, :, 0], o[:, None, 2] - q[None, :, 1]
            dx, dz = d[:, None, 0], d[:, None, 2]
            a = np.maximum(dx * dx + dz * dz, 1e-9)
            b = ox * dx + oz * dz
            disc = b * b - a * (ox * ox + oz * oz - q[None, :, 2] ** 2)
            tc = np.where(disc > 0, (-b - np.sqrt(np.maximum(disc, 0))) / a, 1e9)
            y = o[:, None, 1] + tc * d[:, None, 1]
            t = np.concatenate([t, np.where((tc > 1e-4) & (y >= q[None, :, 3]) & (y <= q[None, :, 4]), tc, 1e9)], 1)
        k = t.argmin(1)
        dist = t[np.arange(len(k)), k]
        nrm = np.zeros_like(o)
        isb = k < len(self.b)
        i = np.nonzero(isb)[0]
        ax = lo[i, k[i]].argmax(1)
        nrm[i, ax] = -np.sign(d[i, ax])
        j = np.nonzero(~isb & (dist < 1e8))[0]
        if len(j):
            p = o[j] + d[j] * dist[j, None]
            q = self.CY[k[j] - len(self.b)]
            nrm[j, 0], nrm[j, 2] = (p[:, 0] - q[:, 0]) / q[:, 2], (p[:, 2] - q[:, 1]) / q[:, 2]
        return dist, k, nrm

    def echogram(self, src, ears, r, n=24000, sec=3.0, bounces=160, floor=True):
        """
        Energy arriving at the ears per ms and band, without the direct sound; 1.0 = direct sound at 1 m.
        floor=False also leaves out the first bounce off the ground, which the dry sounds already contain.
        """
        out = np.zeros((int(sec * 1000), 7))
        i = np.arange(n) + r.random()
        ph, y = np.pi * (1 + 5 ** .5) * i + r.random() * 6.3, 1 - 2 * i / n
        s = np.sqrt(1 - y * y)
        d = np.stack([s * np.cos(ph), y, s * np.sin(ph)], 1)
        o = np.tile(np.array(src, float), (n, 1))
        e = np.full((n, 7), 1.0 / n)
        path = np.zeros(n)
        ears = np.atleast_2d(np.array(ears, float))
        t0 = np.linalg.norm(ears - np.array(src), axis=1)                 # time zero = arrival of the direct sound

        def put(ear, dist, en):
            ms = ((dist - t0[ear]) / C * 1000).astype(int)
            ok = (ms >= 0) & (ms < len(out))
            loss = 10 ** (-self.air[None] * dist[ok, None] / 10)
            np.add.at(out, ms[ok], en[ok] * loss * 4 * np.pi / len(ears))

        mirror = np.zeros(n, bool)                                        # rays that have only just been scattered are counted by the direct link
        for k in range(bounces):
            dist, idx, nrm = self.hit(o, d, r)
            seg = np.minimum(dist, 900)
            if k:
                rad = 1 + .02 * path                                      # few rays are left after a long way: listen in a wider sphere
                vol = 4 / 3 * np.pi * rad ** 3
                for w in range(len(ears)):
                    v = ears[w] - o
                    b = np.sum(v * d, 1)
                    h2 = np.sum(v * v, 1) - b * b
                    c = np.sqrt(np.maximum(rad ** 2 - h2, 0))
                    a0, a1 = np.clip(b - c, 0, seg), np.clip(b + c, 0, seg)
                    m = (h2 < rad ** 2) & (a1 > a0) & mirror
                    put(w, path[m] + b[m], e[m] * ((a1 - a0) / vol)[m, None])
            live = dist < 800
            o, d, e, path, idx, nrm, dist = o[live], d[live], e[live], path[live], idx[live], nrm[live], dist[live]
            if len(o) < 20:
                break
            o = o + d * dist[:, None] + nrm * 1e-3
            path = path + dist
            e = e * (1 - self.alpha[idx])
            sc = self.scat[idx]
            count = np.ones(len(o), bool) if floor or k else ~((nrm[:, 1] > .9) & (o[:, 1] < .3))
            for w in range(len(ears)):                                    # scattered part, straight to the ears
                v = ears[w] - o
                l = np.linalg.norm(v, axis=1)
                u = v / l[:, None]
                cs = np.sum(u * nrm, 1)
                m = np.nonzero((cs > 0) & (l > .3) & count)[0]
                free, _, _ = self.hit(o[m], u[m], r)
                m = m[free > l[m] - .01]
                put(w, path[m] + l[m], e[m] * (sc[m] * cs[m] / np.pi / np.maximum(l[m], .8) ** 2)[:, None])
            diff = r.random(len(o)) < sc
            g = r.normal(size=(len(o), 3))
            g /= np.linalg.norm(g, axis=1)[:, None]
            lam = nrm + g
            lam /= np.maximum(np.linalg.norm(lam, axis=1), 1e-6)[:, None]
            d = np.where(diff[:, None], lam, d - 2 * np.sum(d * nrm, 1)[:, None] * nrm)
            mirror = ~diff & count
            keep = e.sum(1) * n > 1e-7
            o, d, e, path, mirror = o[keep], d[keep], e[keep], path[keep], mirror[keep]
        return out


def rt(echo, lo=-5, hi=-25):
    """Reverberation time per band from the backward integral (T20 by default)."""
    e = np.cumsum(echo[::-1], 0)[::-1]
    db = 10 * np.log10(np.maximum(e / np.maximum(e[0], 1e-30), 1e-12))
    out = []
    for b in range(7):
        a, c = np.argmax(db[:, b] < lo), np.argmax(db[:, b] < hi)
        out.append(60 / (lo - hi) * (c - a) / 1000 if c > a else 0)
    return np.array(out)


def render(echo, r, sec, dens0=700, dens1=9000, ramp=.12):
    """
    Two decorrelated channels of sparse noise whose bands follow the echogram. A click carries as much energy per hertz
    everywhere, so a band's echo gets the band's share of the spectrum: the result is what a flat microphone would record.
    """
    n = N(sec)
    t = np.arange(n) / SR
    ms = np.minimum((t * 1000).astype(int), len(echo) - 1)
    # smooth the statistical noise of the tracer more and more with time, keep the early echoes sharp
    e = echo.copy()
    for k in range(20, len(e)):
        w = int(1.5 * min(1 + k / 36, 14 + max(0, k - 500) / 18))         # single slaps stay sharp, a mountain is no mirror: its echo swells
        h = np.hanning(2 * w + 3)[1:-1][w - min(w, k):][:len(echo) - max(0, k - w)]
        e[k] = h @ echo[max(0, k - w):k + w + 1] / h.sum()
    rate = dens0 + (dens1 - dens0) * np.clip(t / ramp, 0, 1) ** 2
    out = []
    for ch in range(2):
        hit = r.random(n) < rate / SR
        x = np.where(hit, r.choice([-1.0, 1.0], n), 0) * np.sqrt(SR / rate)
        y = np.zeros(n)
        for b, f in enumerate(BANDS):
            lo, hi = f / 2 ** .5, f * 2 ** .5 if b < 6 else SR / 2
            sos = signal.butter(3, [lo, hi], 'bp', fs=SR, output='sos') if b < 6 else signal.butter(3, lo, 'hp', fs=SR, output='sos')
            z = signal.sosfilt(sos, x) * np.sqrt(e[ms, b])
            y += z * np.sqrt((hi - lo) / (SR / 2) * e[:, b].sum() / (np.sum(z ** 2) + 1e-12))
        out.append(y)
    y = np.stack(out, 1)
    return signal.sosfilt(signal.butter(2, 90, 'hp', fs=SR, output='sos'), y, axis=0)


# ------------------------------------------------------------------ the places
# Each returns the geometry, how long to follow the rays, and how much of that the impulse response for everyday sounds
# keeps (nobody hears the mountain answer a footstep; the tails of shots and bells use the whole echogram).

def court(level):
    """Whitebell Pass: paving swept out of the snow, a bell pavilion, then nothing but snowfields and far rock faces."""
    p = Place(-4, 70)
    p.solids(level, {'floor': 'swept', 'step': 'swept', 'dais': 'swept'})
    p.box([-400, -3, -400], [400, -.05, 400], 'snow')
    for g in roofs(level):
        p.box([g[0], g[4], g[1]], [g[2], g[4] + .6, g[3]], 'roof')
    p.box([-15.6, -3, -17.5], [-15.0, 1.1, 17.5], 'stone')                # parapet to the valley
    p.box([-14, -3, -19.5], [14, 4.5, -18.5], 'plaster')                  # monastery wall behind the gate
    p.box([-236, -3, -190], [-228, 95, 170], 'cliff')                     # the mountain across the valley answers after 1.3 s
    p.box([-120, -3, -305], [210, 130, -297], 'cliff')
    p.box([70, -3, -140], [90, 45, 160], 'snow')
    return p.ready(), 3.0, 1.1


def roofs(level):
    """Pavilions: groups of tall columns carry a roof the blueprint leaves out, because nobody can reach it."""
    col = [o for o in level['solids'] if o.get('role') == 'column']
    out = []
    for sx, sz in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        c = [o for o in col if o['x'] * sx > 3 and o['z'] * sz > 0]
        if len(c) > 3:
            x, z = [o['x'] for o in c], [o['z'] for o in c]
            out.append((min(x) - .8, min(z) - .8, max(x) + .8, max(z) + .8, c[0]['y1']))
    return out


def foundry(level):
    """Saffron Works: dye vats at the bottom of a red canyon 58 m wide and 46 m deep, open at one end."""
    p = Place(29, 25)
    p.solids(level)
    for w in level['water']:
        p.box([w['min'][0], w['bed'], w['min'][1]], [w['max'][0], w['y'], w['max'][1]], 'water')
    p.box([-90, -3, -60], [90, -.05, 160], 'gravel')
    p.box([-39, -3, -60], [-31, 44, 140], 'canyon')
    p.box([27, -3, -60], [35, 48, 140], 'canyon')
    p.box([-39, -3, -40], [35, 40, -32], 'canyon')
    p.box([-20, -3, 21], [6, 6.5, 24], 'sandstone')                       # drying house
    return p.ready(), 3.0, 2.5


def hollow(level):
    """Moonfall Orchard: garden walls, stone paths, blossoming trees, earth and moss; the sound stays close."""
    p = Place(12, 80)
    p.solids(level)
    for w in level['water']:
        p.box([w['min'][0], w['bed'], w['min'][1]], [w['max'][0], w['y'], w['max'][1]], 'water')
    p.box([-120, -3, -120], [120, -.9, 120], 'grass')
    p.box([-120, -.9, 16], [120, -.02, 120], 'grass')
    p.box([-120, -.9, -120], [120, -.02, -16], 'grass')
    for x in (-15.2, 14.7):
        p.box([x, -.9, -17], [x + .5, 2.7, 17], 'plaster')
    for o in level['solids']:
        if o.get('role') == 'trunk':
            p.box([o['x'] - 2.1, 3.1, o['z'] - 2.1], [o['x'] + 2.1, 5.6, o['z'] + 2.1], 'leaves', .5)
    for x0, x1, z0, z1 in ((-60, 60, 22, 30), (-60, 60, -30, -22), (-32, -22, -30, 30), (22, 32, -30, 30)):       # woods around it
        p.box([x0, -1, z0], [x1, 9, z1], 'leaves', .75)
    return p.ready(), 1.6, 1.2


def sunken(level):
    """Sunken Bell: a hall without a roof, 30 by 34 m between walls that are 26 m high and lean outwards, one slit in the north, sand outside."""
    p = Place(34, 15)
    p.solids(level)
    p.box([-400, -3, -400], [400, -.62, 400], 'sand')
    p.box([-60, -3, -140], [60, 3, -42], 'sand')                          # the dune in front of the slit
    return p.ready(), 3.0, 2.6


def lobby():
    """The menu: the last slabs of a causeway on the crest of a dune, a sea of sand below, the great wall 470 m away (tools/art/crest.py)."""
    p = Place(26, 20)
    p.box([-2.6, -1, -4.5], [2.6, 0, 6.5], 'sandstone')                   # slabs
    p.box([-14, -9, -12], [14, -.12, 14], 'sand')                         # the crest
    p.box([-60, -30, -80], [60, -9, 60], 'sand')
    p.box([-700, -48, -700], [700, -30, 700], 'sand')
    p.box([-356, -48, -520], [-44, 130, -456], 'cliff')
    p.box([68, -48, -520], [260, 124, -456], 'cliff')
    p.box([-.2, -10, -40], [1.0, -2, -38.8], 'sandstone')                 # the first post of the causeway
    return p.ready(), 3.4, 0.9


PLACES = {'court': court, 'foundry': foundry, 'hollow': hollow, 'sunken': sunken}


def pairs(name):
    """Source and listeners: one's own weapon in four places, then opponents across the court."""
    if name == 'lobby':
        return [((.6, 1.3, 3.8), [(.3, 1.0, 4.6)]), ((0, 1.2, 0), [(.3, 1.0, 4.6)]), ((-1.9, .2, -1), [(.3, 1.0, 4.6)])]
    own = [((x + .3, 1.45, z - .5), [(x, 1.62, z)]) for x, z in ((3.4, 2.6), (0, 8.2), (0, -7.4), (-3.2, -3.4))]
    if name == 'sunken':                                                  # the bell lies in the middle, the floor steps up on both sides
        return own + [((0, 1.45, -8.5), [(3.4, 1.62, 9), (-3.6, 1.62, 4)]), ((-5, 1.6, 9), [(4.2, 1.62, -4), (3.4, 1.62, 9)])]
    far = [((0, 1.45, -8.5), [(3, 1.62, 8), (-4, 1.62, 3)]), ((-9, 1.45, 8.5), [(4, 1.62, -3), (3, 1.62, 8)])]
    return own + far


def measure(name, levels, r, n=24000):
    """
    Echograms of a place: the average over many positions (statistics, delay network), and one's own weapon at a single
    spot with more rays. Only the single spot has distinct slaps from this wall and that; averaged they turn into fog.
    Its first 50 ms are taken from the average, for they depend on the nearest pillar.
    """
    if name == 'lobby':
        p, sec, keep = lobby()
    else:
        with open(os.path.join(levels, name + '.json')) as f:
            p, sec, keep = PLACES[name](json.load(f))
    at = pairs(name)
    one = sum(p.echogram(at[0][0], at[0][1], r, n, sec, floor=False) for _ in range(5)) / 5
    e = (one + sum(p.echogram(s, ears, r, n, sec, floor=False) for s, ears in at[1:])) / len(at)
    e[:3] = 0
    one[:50] = e[:50]
    return e, one, keep


def summary(e):
    """Figures for people: level and late level (after 80 ms) against the direct sound at 1 m, decay per band."""
    tot = e.mean(1)
    return dict(level=round(10 * np.log10(tot.sum()), 1), late=round(10 * np.log10(tot[80:].sum()), 1), rt=[round(float(v), 2) for v in rt(e[:1000], -3, -18)])


def selftest():
    """A closed box must decay as Eyring predicts, and its steady level must match diffuse field theory."""
    r = np.random.default_rng(5)
    res = []
    for m, dims in (('plaster', (9, 5, 7)), ('wood', (9, 5, 7)), ('cloth', (8, 4, 6))):
        p = Place(20, 50)
        a, b, c = dims
        for lo, hi in (([-1, -1, -1], [a + 1, 0, c + 1]), ([-1, b, -1], [a + 1, b + 1, c + 1]), ([-1, 0, -1], [0, b, c + 1]), ([a, 0, -1], [a + 1, b, c + 1]),
                       ([0, 0, -1], [a, b, 0]), ([0, 0, c], [a, b, c + 1])):
            p.box(lo, hi, m)
        p.ready()
        p.scat[:] = .8
        e = p.echogram((2, 2, 2), [(6, 3, 5)], r, 16000, 6 if m == 'plaster' else 3, 400)
        v, s = a * b * c, 2 * (a * b + b * c + a * c)
        al = np.array(MAT[m][0])
        want = 24 * np.log(10) / C * v / (-s * np.log(1 - al) + 4 * p.air / 4.343 * v)
        got = rt(e)
        lev = 10 * np.log10(e.sum(0)) - 10 * np.log10(16 * np.pi * (1 - al) / (-s * np.log(1 - al) + 4 * p.air / 4.343 * v))
        res.append((m, want, got, lev))
    return res


if __name__ == '__main__':
    for m, want, got, lev in selftest():
        print('%-8s Eyring %s\n         traced %s\n         level error dB %s' % (m, np.round(want, 2), np.round(got, 2), np.round(lev, 1)))
