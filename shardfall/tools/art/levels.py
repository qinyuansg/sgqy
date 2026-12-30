"""
Court blueprints: the single source of truth for collision, scale and gameplay anchors.

The Foldfire kit supplies three 28 x 32 m floor plans (levels/*.json), the fourth court is drawn here. This script refines them
for a shooter: round columns and vats become real cylinders, the moon gate gets a circular opening,
water can be waded, and a few extra pieces break the straight line of sight between the two starts.

    python3 levels.py <Foldfire folder>     writes levels/<id>.json and ../../minigame/js/maps.js
Every length is in metres, +Y up, -Z forward. Artists must match solids within 6 cm.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def r3(v):
    return round(float(v), 3)


class Level:
    def __init__(self, lid, kit, src):
        self.d = {'id': lid, 'kit': kit, 'half': [14, 16], 'solids': [], 'water': [], 'dyn': [], 'sounds': []}
        self.src = src['boxes'] if src else []

    def box(self, c, s, surf, role, **k):
        o = {'k': 'box', 'min': [r3(c[i] - s[i] / 2) for i in range(3)], 'max': [r3(c[i] + s[i] / 2) for i in range(3)],
             'surf': surf, 'role': role}
        o.update(k)
        self.d['solids'].append(o)
        return o

    def mm(self, a, b, surf, role, **k):
        return self.box([(a[i] + b[i]) / 2 for i in range(3)], [b[i] - a[i] for i in range(3)], surf, role, **k)

    def cyl(self, x, z, r, y0, y1, surf, role, **k):
        o = {'k': 'cyl', 'x': r3(x), 'z': r3(z), 'r': r3(r), 'y0': r3(y0), 'y1': r3(y1), 'surf': surf, 'role': role}
        o.update(k)
        self.d['solids'].append(o)
        return o

    def bounds(self):
        # stops people, never projectiles: the view past the railings is open
        for c, s in (([-14.25, 3, 0], [0.5, 8, 33]), ([14.25, 3, 0], [0.5, 8, 33]),
                     ([0, 3, -16.25], [29, 8, 0.5]), ([0, 3, 16.25], [29, 8, 0.5])):
            self.box(c, s, 'air', 'bounds', player=1)

    def kit(self, role):
        return [b for b in self.src if b['role'] == role]

    def spawns(self, a=((0, 13), (-2.6, 13.4), (2.6, 13.4))):
        # places (x, z) of side a; b has the same ones seen from the other end. No dart may fly from one side to the other: test_world.js
        self.d['spawns'] = {'a': [[x, 0, z, 0] for x, z in a],
                            'b': [[-x, 0, -z, r3(math.pi)] for x, z in a]}


def court(src):
    L = Level('court', '01_WhitebellPass', src)
    L.bounds()
    L.mm([-14, -0.6, -16], [14, 0, 16], 'stone', 'floor')
    for b in L.kit('dais'):
        L.box(b['center'], b['size'], 'stone', 'dais')
    for b in L.kit('step'):
        L.box(b['center'], b['size'], 'stone', 'step')
    for b in L.kit('timber'):                                # round lacquer columns on stone plinths
        c, s = b['center'], b['size']
        L.cyl(c[0], c[2], s[0] / 2, c[1] - s[1] / 2, c[1] + s[1] / 2, 'wood', 'column')
    for i, b in enumerate(L.kit('cover')):                   # lacquer sound screens
        L.box(b['center'], b['size'], 'wood', 'screen', id='screen%d' % i)
    for b in L.kit('pole'):
        L.cyl(b['center'][0], b['center'][2], 0.16, 0, 7.2, 'wood', 'pole')
    L.cyl(0, 0.85, 0.78, 0, 2.35, 'bronze', 'burner', id='burner')            # incense burner, blocks the start-to-start line
    L.box([9.4, 0.6, 4.6], [2.2, 1.2, 1.1], 'wood', 'chests', id='chests')
    L.box([10.2, 0.4, 10.6], [2.8, 0.8, 2.4], 'stone', 'planter', id='planter')
    L.cyl(10.2, 10.6, 0.2, 0.8, 3.2, 'wood', 'trunk')
    L.box([-4.8, 0.55, -11.4], [2.0, 1.1, 1.5], 'snow', 'rock', id='rock')
    L.cyl(-6.4, 11.6, 0.32, 0, 1.9, 'stone', 'lantern', id='lampA')
    L.cyl(4.6, -12.4, 0.32, 0, 1.9, 'stone', 'lantern', id='lampB')
    L.spawns(((0.5, 13), (-0.5, 11.5), (-0.5, 14.5)))
    L.d['perches'] = [[-6, 0, 0], [5, 0, 1.4], [0, 0, -7.2], [0, 0, 8.6]]
    L.d['dyn'] = [
        {'id': 'bell', 'kind': 'bell', 'pivot': [8.96, 5.9, -6.4], 'r': 1.0, 'top': 5.55, 'lip': 3.3, 'mass': 3200, 'surf': 'bronze'},
        {'id': 'gongA', 'kind': 'gong', 'pivot': [-10.36, 3.35, 5.5], 'r': 0.75, 'cy': 2.4, 'th': 0.08, 'axis': 'x', 'mass': 60, 'surf': 'bronze'},
        {'id': 'gongB', 'kind': 'gong', 'pivot': [-10.36, 3.35, -5.5], 'r': 0.75, 'cy': 2.4, 'th': 0.08, 'axis': 'x', 'mass': 60, 'surf': 'bronze'}]
    L.d['sounds'] = [{'id': 'wind', 'p': [16, 4, 4], 'r': 26}, {'id': 'brazier', 'p': [0, 1.6, 0.85], 'r': 7}]
    return L.d


def foundry(src):
    L = Level('foundry', '02_SaffronWorks', src)
    L.bounds()
    L.mm([-14, -0.6, -16], [14, 0, 16], 'sandstone', 'floor')
    for b in L.kit('dais'):
        L.box(b['center'], b['size'], 'sandstone', 'dais')
    for b in L.kit('step'):
        L.box(b['center'], b['size'], 'sandstone', 'step')
    # basin: a rim you can hop over, wading water inside
    bx0, bx1, bz0, bz1, h, t = -14.0, -5.18, -6.385, -2.875, 0.58, 0.34
    L.mm([bx0, 0, bz0], [bx1, h, bz0 + t], 'sandstone', 'basin')
    L.mm([bx0, 0, bz1 - t], [bx1, h, bz1], 'sandstone', 'basin')
    L.mm([bx1 - t, 0, bz0 + t], [bx1, h, bz1 - t], 'sandstone', 'basin')
    L.d['water'].append({'id': 'basin', 'min': [bx0, bz0 + t], 'max': [bx1 - t, bz1 - t], 'y': 0.42, 'bed': 0.0, 'flow': [0.35, 0]})
    # waterwheel (axle along Z) as horizontal slices of the disc
    wx, wy, wz, R = -9.62, 4.02, -4.63, 3.66
    ys = [0.4, 0.9, 1.6, 2.6, 5.44, 6.44, 7.14, 7.64]
    for a, b in zip(ys[:-1], ys[1:]):
        m = min(max(wy, a), b) if a < wy < b else (b if b < wy else a)
        w = math.sqrt(max(R * R - (m - wy) ** 2, 0.04))
        L.mm([wx - w, a, wz - 0.62], [wx + w, b, wz + 0.62], 'wood', 'wheel', id='wheel')
    for i, b in enumerate(L.kit('vat')):
        c = b['center']
        L.cyl(c[0], c[2], 1.12, 0, 1.3, 'ceramic', 'vat', id='vat%d' % i)
    L.cyl(-10.52, 10.44, 1.1, 1.3, 1.33, 'wood', 'lid')      # the last one has a cover of woven bamboo
    for b in L.kit('pole'):
        L.cyl(b['center'][0], b['center'][2], 0.105, 0, 5.4, 'wood', 'pole')
    # dyed cloth on drying frames: hides you, stops nothing
    for i, (x0, x1, z) in enumerate(((-2.7, 0.5, 1.4), (-0.5, 2.7, -1.2))):
        L.cyl(x0, z, 0.06, 0, 3.0, 'wood', 'frame')
        L.cyl(x1, z, 0.06, 0, 3.0, 'wood', 'frame')
        L.mm([x0 + 0.08, 0.55, z - 0.03], [x1 - 0.08, 2.85, z + 0.03], 'cloth', 'cloth', soft=1, id='cloth%d' % i)
    L.box([-10.9, 0.55, 3.6], [2.2, 1.1, 1.3], 'wood', 'crates', id='crates')
    # bales and bolts on a pallet between the frames, too high to climb: cloth that stops everything and blocks the start-to-start lines
    L.box([0, 0.94, 0.1], [1.6, 1.88, 0.68], 'cloth', 'bales', id='bales')
    L.spawns(((0, 13), (-1, 11.5), (-1, 14.5)))
    L.d['perches'] = [[-6, 0, 0.6], [6.4, 0, 0], [0, 0, -6], [0, 0, 7.4]]
    L.d['dyn'] = [{'id': 'wheel', 'kind': 'wheel', 'pivot': [wx, wy, wz], 'r': R, 'axis': 'z', 'rpm': 5.5, 'surf': 'wood'}]
    L.d['sounds'] = [{'id': 'wheel', 'p': [wx, 2.0, wz], 'r': 16}, {'id': 'water', 'p': [-8.0, 0.5, wz], 'r': 10}]
    return L.d


def hollow(src):
    L = Level('hollow', '03_MoonfallOrchard', src)
    L.bounds()
    L.mm([-14, -0.6, 2], [14, 0, 16], 'stone', 'floor')
    L.mm([-14, -0.6, -16], [14, 0, -2], 'stone', 'floor')
    L.mm([-14, -0.85, -2], [14, -0.42, 2], 'stone', 'bed')
    L.d['water'].append({'id': 'stream', 'min': [-14, -2], 'max': [14, 2], 'y': -0.075, 'bed': -0.42, 'flow': [0.55, 0]})
    for b in L.kit('bridge'):
        L.box(b['center'], b['size'], 'stone', 'bridge')
    # moon gate: circular opening, centre (0, 1.95), radius 2.35, cut by the path
    cz, th, cy, R, outer = -9.36, 0.9, 1.95, 2.35, 3.7
    ys = [0, 0.3, 0.7, 1.3, 2.6, 3.2, 3.6, 3.9, 4.12, 4.3]
    for a, b in zip(ys[:-1], ys[1:]):
        m = (a + b) / 2
        w = math.sqrt(max(R * R - (m - cy) ** 2, 0))
        for s in (-1, 1):
            x0, x1 = sorted((s * w, s * outer))
            L.mm([x0, a, cz - th / 2], [x1, b, cz + th / 2], 'plaster', 'gate')
    L.mm([-outer, 4.3, cz - th / 2], [outer, 5.3, cz + th / 2], 'plaster', 'gate')
    for s in (-1, 1):                                        # side walls stop short of the edge: two flanking passages
        x0, x1 = sorted((s * outer, s * 10.6))
        L.mm([x0, 0, cz - 0.34], [x1, 3.6, cz + 0.34], 'plaster', 'wall')
    for i, b in enumerate(L.kit('cover')):
        L.box(b['center'], b['size'], 'stone', 'planter', id='bed%d' % i)
    for b in L.kit('tree'):
        L.cyl(b['center'][0], b['center'][2], 0.3, 1.18, 3.3, 'wood', 'trunk')
    L.box([0, 0.6, 4.9], [2.5, 1.2, 1.7], 'stone', 'rock', id='rock')         # lantern rock, blocks the start-to-start line
    L.cyl(0, 4.9, 0.36, 1.2, 2.7, 'stone', 'lantern', id='lamp')
    L.box([0, 1.1, -5.4], [1.9, 2.2, 0.5], 'stone', 'stele', id='stele')
    L.spawns(((0.5, 12.5), (3.5, 12.5), (1, 14.5)))
    L.d['perches'] = [[-6, 0.233, 0], [6, 0.233, 0], [0, 0, -7.4], [0, 0, 7.8]]
    L.d['sounds'] = [{'id': 'stream', 'p': [-7, 0, 0], 'r': 12}, {'id': 'stream', 'p': [7, 0, 0], 'r': 12}]
    return L.d


# ------------------------------------------------------------------ Sunken Bell, our own plan (no sheet of the kit)

LEAN = math.tan(math.radians(7.5))                           # the walls lean back from their feet
FOOT = (14.9, 16.9)                                          # where the inner faces of the long walls and of the end walls meet the floor
SUN = (50.0, 20.0)                                           # the sun stands 50 degrees west of north, 20 degrees high ...
SLIT = (-12.53, 1.7)                                         # ... and its light reaches the bell through a slit in the west wall: middle and width along z
GATE = (8.0, 15.0)                                           # half the width and the height of the gateway in the north wall
BELL = dict(at=(-0.35, -0.12), lip=-0.45, h=5.2, tilt=21.0, to=(0.94, 0.34),       # middle of its mouth, tilt in degrees and where to
            # (metres above the lip, radius)
            shape=((0, 2.44), (0.35, 2.27), (0.9, 2.08), (1.7, 1.90), (2.7, 1.77), (3.6, 1.68), (4.15, 1.57), (4.55, 1.36), (4.85, 1.02), (5.08, 0.55), (5.2, 0.0)))


def bell_section(y, n=360):
    """Outline of the tilted bell at the height y: points (x, z) all around its axis"""
    a, l = math.radians(BELL['tilt']), math.hypot(*BELL['to'])
    ux, uz, c, s = BELL['to'][0] / l, BELL['to'][1] / l, math.cos(a), math.sin(a)
    pr, out = BELL['shape'], []
    for i in range(n):
        t = 2 * math.pi * i / n
        # along the generator at the angle t: height rises, find where it crosses y (from the top: the outside of the dome)
        for (h0, r0), (h1, r1) in list(zip(pr[:-1], pr[1:]))[::-1]:
            y0, y1 = (BELL['lip'] + h * c - r * math.cos(t) * s for h, r in ((h0, r0), (h1, r1)))
            if (y0 - y) * (y1 - y) <= 0 and y0 != y1:
                k = (y - y0) / (y1 - y0)
                h, r = h0 + (h1 - h0) * k, r0 + (r1 - r0) * k
                u, v = h * s + r * math.cos(t) * c, r * math.sin(t)      # in the direction it leans, and across
                out.append((BELL['at'][0] + ux * u - uz * v, BELL['at'][1] + uz * u + ux * v))
                break
    return out


def sunken(src):
    L = Level('sunken', '', src)
    L.bounds()
    L.mm([-14, -0.6, -16], [14, 0, 16], 'sandstone', 'floor')

    def pair(f):                                             # everything stands twice, the second time turned by half a circle: equal chances for both sides
        f(lambda a, b, *r, **k: L.mm(a, b, *r, **k))
        f(lambda a, b, *r, **k: L.mm([-b[0], a[1], -b[2]], [-a[0], b[1], -a[2]], *r, **k))
    # the walls, in slices: each stands where the leaning face is at half its height
    ys = [-0.6, 0.5, 1.5, 2.5, 3.5, 5, 7, 10, 15, 26]
    for y0, y1 in zip(ys[:-1], ys[1:]):
        d = LEAN * max(0, (y0 + y1) / 2)
        x, z, X, Z = FOOT[0] + d, FOOT[1] + d, 18.0, 20.0
        s0, s1 = SLIT[0] - SLIT[1] / 2, SLIT[0] + SLIT[1] / 2
        L.mm([x, y0, -Z], [X, y1, Z], 'sandstone', 'wall')
        if y0 < 0:
            L.mm([-X, y0, -Z], [-x, y1, Z], 'sandstone', 'wall')
        else:
            L.mm([-X, y0, -Z], [-x, y1, s0], 'sandstone', 'wall')
            L.mm([-X, y0, s1], [-x, y1, Z], 'sandstone', 'wall')
        L.mm([-X, y0, z], [X, y1, Z], 'sandstone', 'wall')
        g = GATE[0] - 0.06 * max(0, (y0 + y1) / 2) if y1 <= GATE[1] else 0
        L.mm([-X, y0, -Z], [-g, y1, -z], 'sandstone', 'wall')
        L.mm([g, y0, -Z], [X, y1, -z], 'sandstone', 'wall')
    # sand lies against them, and comes in through the gateway: out of reach, but darts stand in it
    for s in (-1, 1):
        for i in range(4):
            a, b = sorted((s * (14.0 + 0.25 * i), s * 15.3))
            L.mm([a, -0.6, -17.3], [b, 0.1 + 0.2 * i, 17.3], 'sand', 'drift')
            a, b = sorted((s * (16.0 + 0.25 * i), s * 17.3))
            L.mm([-15.3, -0.6, a], [15.3, 0.1 + 0.2 * i, b], 'sand', 'drift')
    # the bell: slices of a tilted body, each a round one
    y, d = 0.0, 0.3
    while True:
        p = bell_section(y + d / 2) if y else bell_section(0.02) + bell_section(d)
        if len(p) < 300:
            break
        # half way between the smallest circle around the slice and the largest one inside it
        cx, cz = (min(q[0] for q in p) + max(q[0] for q in p)) / 2, (min(q[1] for q in p) + max(q[1] for q in p)) / 2
        r = [math.hypot(q[0] - cx, q[1] - cz) for q in p]
        L.cyl(cx, cz, (min(r) + max(r)) / 2 + (0.08 if y < 0.5 else 0), y, y + d, 'bronze', 'bell', id='fallen')
        y += d

    def half(box):
        box([-14, 0, 4.6], [-8.6, 1.12, 10.6], 'sandstone', 'dais')                 # a low platform with stairs on two sides
        for i in range(1, 6):
            box([-8.6, 0, 7.2], [-8.6 + 0.3 * (6 - i), 1.12 / 6 * i, 10.0], 'sandstone', 'step')
            box([-13.4, 0, 4.6 - 0.3 * (6 - i)], [-10.8, 1.12 / 6 * i, 4.6], 'sandstone', 'step')
        box([3.1, 0, 6.8], [5.7, 1.2, 8.1], 'sandstone', 'fallen')                  # blocks one can climb
        box([-5.6, 0, 2.4], [-4.3, 1.2, 4.8], 'sandstone', 'fallen')
        box([9.7, 0, 10.8], [11.5, 1.2, 12.6], 'sandstone', 'fallen')
        for i in range(5):                                                          # a slab that leans, higher than a man
            box([8.2 + 0.07 * i, 0.6 * i, 2.0], [9.1 + 0.07 * i, 0.6 * (i + 1), 5.2], 'sandstone', 'stele')
    pair(half)
    L.spawns(((0, 12.6), (-1.2, 14.2), (1.2, 14.2)))
    L.d['perches'] = [[-4.8, 0, -3.4], [4.8, 0, 3.4], [1.2, 0, -7.6], [-1.2, 0, 7.6]]          # open floor for more than three metres around each
    L.d['dyn'] = [{'id': 'plate' + n, 'kind': 'gong', 'pivot': [r3(11.7 * s), 7.4, r3(0.5 * s)], 'r': 0.8, 'cy': 2.7, 'th': 0.09, 'axis': 'x', 'mass': 70, 'surf': 'bronze'}
                  for n, s in (('A', -1), ('B', 1))]
    L.d['sounds'] = [{'id': 'wind', 'p': [0, 5, -18], 'r': 30}, {'id': 'sandfall', 'p': [-9.4, 0.4, 2.2], 'r': 9}, {'id': 'sandfall', 'p': [6.4, 0.4, 13.8], 'r': 9}]
    return L.d


def js(v):
    if isinstance(v, dict):
        return '{' + ', '.join('%s: %s' % (k, js(x)) for k, x in v.items()) + '}'
    if isinstance(v, (list, tuple)):
        return '[' + ', '.join(js(x) for x in v) + ']'
    if isinstance(v, str):
        return "'" + v + "'"
    return repr(int(v)) if float(v) == int(v) else repr(v)


def main():
    kit = sys.argv[1]
    os.makedirs(os.path.join(HERE, 'levels'), exist_ok=True)
    out = ["'use strict';", '/**', ' * Court blueprints. Generated by tools/art/levels.py: edit that file, not this one.',
           ' * solids: box {min, max} or cyl {x, z, r, y0, y1}; player = stops people only, soft = blocks sight only.', ' */', 'module.exports = {']
    levels = []
    for fn, name in ((court, '01_WhitebellPass'), (foundry, '02_SaffronWorks'), (hollow, '03_MoonfallOrchard'), (sunken, None)):
        d = fn(json.load(open(os.path.join(kit, 'levels', name + '.json'))) if name else None)
        json.dump(d, open(os.path.join(HERE, 'levels', d['id'] + '.json'), 'w'), indent=1)
        body = ['  %s: {' % d['id']]
        items = [(k, v) for k, v in d.items() if k != 'id']
        for i, (k, v) in enumerate(items):
            tail = ',' if i < len(items) - 1 else ''
            if k == 'solids':
                body.append('    solids: [')
                body += ['      ' + js(s) + (',' if j < len(v) - 1 else '') for j, s in enumerate(v)]
                body.append('    ]' + tail)
            else:
                body.append('    %s: %s%s' % (k, js(v), tail))
        body.append('  }')
        levels.append('\n'.join(body))
        print(d['id'], len(d['solids']), 'solids')
    out.append(',\n'.join(levels))
    out.append('};')
    open(os.path.join(HERE, '..', '..', 'minigame', 'js', 'maps.js'), 'w').write('\n'.join(out) + '\n')


if __name__ == '__main__':
    main()
