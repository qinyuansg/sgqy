"""Second half of the arsenal and the small props.

    arms2.py look  [names]    pictures of the detailed models before baking
    arms2.py draft [names]    quick bake of single models with pictures of the finished game file
    arms2.py one   [names]    full bake of single models with pictures of the finished game file
    arms2.py bake  [names]    full bake of single models or of everything
    arms2.py final [names]    full bake, then pack
    arms2.py pack             write arms2.bin, props.bin and the licence list from the finished bakes and check them
    arms2.py check            read the finished files back and compare them with the order
    arms2.py view  [names]    pictures of the finished files on parchment and in three lights; without names: boards with all of them
    arms2.py player [names]   the finished weapons as the player holds them; with names: in all three lights

Bakes, decals and pictures of the work in progress go to the folder FF_ARMS (default: arms2 in the system's folder for temporary files).
"""
import sys, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TMP = os.environ.setdefault('FF_ARMS', os.path.join(tempfile.gettempdir(), 'arms2'))
os.environ.setdefault('FF_TMP', os.path.join(TMP, 'tmp'))
import json, math, time
import numpy as np
from ff import img, mat, ph, rend
import ff_prop as W
mat.OUT = os.path.join(ROOT, 'minigame')


def builders():
    import arms2_bows as B
    r = {'Swallowtail': B.swallowtail}
    for m, names in (('arms2_bows', ('Sparrow',)), ('arms2_guns', ('ThreeEye', 'Firecrow', 'Cicada', 'Gavel')), ('arms2_hand', ('Papercut', 'Toll')), ('arms2_throw', ('Throwables',)), ('arms2_props', ('Props',))):
        try:
            q = __import__(m)
        except ImportError:
            continue
        for n in names:
            if hasattr(q, n.lower()):
                r[n] = getattr(q, n.lower())
    return r


EYE = (-0.17, 0.185, 0.34)                                                         # camera relative to the grip in the first-person view


def corners(objs):
    """Vertices of the objects in game coordinates"""
    r = []
    for o in objs:
        me = o.data
        a = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', a)
        M = np.array(o.matrix_world)
        a = a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        r.append(np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1))
    return np.concatenate(r)


def views(p, w=640, h=400, fov=26, which=(('left', 100, 14), ('back', 38, 30), ('front', 142, 16), ('right', -70, 22))):
    """Cameras that show all points p from the given sides; yaw 0 = from behind, 90 = from the left flank; fov = vertical"""
    p = p[::max(1, len(p) // 20000)]
    out = []
    t = math.tan(math.radians(fov) / 2) * 0.93
    for name, yaw, pitch in which:
        a, b = math.radians(yaw), math.radians(pitch)
        d = np.array([-math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
        r = np.cross([0, 1, 0], d)
        r /= np.linalg.norm(r)
        u = np.cross(d, r)
        c = (p.min(0) + p.max(0)) / 2
        for _ in range(3):                                                         # centre the outline
            x, y, z = (p - c) @ r, (p - c) @ u, (p - c) @ d
            D = max((z + np.abs(x) / (t * w / h)).max(), (z + np.abs(y) / t).max())
            X, Y = x / (D - z), y / (D - z)
            c = c + r * (X.max() + X.min()) / 2 * D + u * (Y.max() + Y.min()) / 2 * D
        out.append((name, tuple(c + d * D), tuple(c), fov))
    return out


def look(names):
    B = builders()
    for n in names:
        t = time.time()
        rend.reset()
        k = B[n]()
        for q in (k if isinstance(k, list) else [k]):
            print('built %.0f s' % (time.time() - t), flush=True)
            fs = q.look(os.path.join(TMP, 'look_%s_%%s.jpg' % q.name), views(corners([o for p in q.parts if not p.get('strip') for o in p['lo'] + p['hi']])), 640, 400, 14)
            W.sheet(os.path.join(TMP, 'look_%s.jpg' % q.name), fs)
            q.arrays().pack()
        print('done %.0f s' % (time.time() - t), flush=True)


def bake(names, draft):
    B = builders()
    for n in names:
        rend.reset()
        k = B[n]()
        for q in (k if isinstance(k, list) else [k]):
            q.arrays().pack()
            q.bake(ss=1, spp=4, ao_spp=16) if draft else q.bake(ss=1, spp=8, ao_spp=40)
            q.save()


SIDES = (('left', 100, 14), ('back', 38, 30), ('front', 142, 16), ('right', -70, 22))


def pictures(path, names, tag='', w=640, h=400, spp=20, lights=tuple(W.LIGHTS), sides=SIDES):
    for n in names:
        rend.reset()
        o = W.place(path, n)
        fs = W.stage(os.path.join(TMP, tag + n + '_%s.jpg'), views(corners(o), w, h, which=sides), w, h, spp)
        W.sheet(os.path.join(TMP, tag + n + '.jpg'), fs)
        if not lights:
            continue
        fs = []
        for l in lights:
            rend.reset()
            W.place(path, n)
            ex, _ = W.light(l)
            p = os.path.join(TMP, tag + n + '_fp_%s.jpg' % l)
            W.shot(p, EYE, (EYE[0], EYE[1], EYE[2] - 1), 56, w, h, spp, ex)
            fs.append(p)
        W.sheet(os.path.join(TMP, tag + n + '_fp.jpg'), fs, len(fs))


def player(path, names, lights, w=640, h=360, spp=16, tag='final_player_'):
    """What the player sees: camera 0.35 m behind and above the grip, 56 degrees; one picture for every weapon and light"""
    out = []
    for n in names:
        for l in lights if isinstance(lights, (list, tuple)) else lights[n]:
            rend.reset()
            W.place(path, n)
            ex, _ = W.light(l)
            out.append(os.path.join(TMP, tag + '%s_%s.jpg' % (n, l)))
            W.shot(out[-1], EYE, (EYE[0], EYE[1], EYE[2] - 1), 56, w, h, spp, ex)
    return out


def family(path, names, out, cols=5, w=960, h=600, spp=24, pitch=38, yaw=24):
    """All small models of a file side by side in one picture"""
    rend.reset()
    objs, size = [], []
    for n in names:
        o = W.place(path, n)
        p = corners(o)
        objs.append((o, (p.min(0) + p.max(0)) / 2, p.min(0)[1]))
        size.append(max(np.ptp(p[:, 0]), np.ptp(p[:, 2])))
    x = z = row = 0.0
    from ff_prop import Matrix
    for i in range(0, len(names), cols):
        g = range(i, min(i + cols, len(names)))
        d = max(size[j] for j in g)
        z += d / 2
        x = -sum(size[j] * 1.12 for j in g) / 2
        for j in g:
            x += size[j] * 0.56
            o, c, y = objs[j]
            for q in o:
                q.matrix_world = Matrix.Translation(rend.G((x - c[0], -y, z - c[2]))) @ q.matrix_world
            x += size[j] * 0.56
        z += d / 2 + 0.012
    import bpy
    bpy.context.view_layer.update()
    return W.stage(out, views(corners([q for o, _, _ in objs for q in o]), w, h, which=(('all', yaw, pitch),)), w, h, spp)


def board(path, names, out, cols=3, w=1440, h=900, spp=32, yaw=100, pitch=12):
    """Models side by side on parchment, each one scaled to its cell, seen from the left flank like the concept sheet"""
    from ff_prop import Matrix, obj
    rend.reset()
    a, b = math.radians(yaw), math.radians(pitch)
    d = np.array([-math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
    r = np.cross([0, 1, 0], d)
    r /= np.linalg.norm(r)
    u = np.cross(d, r)
    rows = -(-len(names) // cols)
    W_, cw, ch = w / h, w / h / cols, 1.0 / rows
    for i, n in enumerate(names):
        o = W.place(path, n)
        p = corners(o)
        x, y, z = p @ r, p @ u, p @ d
        s = min(cw * 0.86 / np.ptp(x), ch * 0.80 / np.ptp(y))
        c = r * (x.max() + x.min()) / 2 + u * (y.max() + y.min()) / 2 + d * z.min()
        t = r * ((i % cols + 0.5) * cw - W_ / 2) + u * (0.5 - (i // cols + 0.5) * ch)
        for q in o:
            q.matrix_world = Matrix.Translation(rend.G(t)) @ Matrix.Scale(s, 4) @ Matrix.Translation(-rend.G(c)) @ q.matrix_world
    obj('wall', [r * x + u * y - d * 0.035 for x, y in ((-3, -3), (3, -3), (3, 3), (-3, 3))], [[0, 1, 2, 3]], W.parchment(), [(-3, -3), (3, -3), (3, 3), (-3, 3)], None, False)
    rend.world_hdri(ph.hdri('brown_photostudio_02', '1k'), 0.8, yaw + 60)
    rend.sun(tuple(-r * 0.45 + u * 0.95 + d * 0.85), (1.75, 1.6, 1.4), 9)
    W.shot(out, tuple(d * 4), (0, 0, 0), 2 * math.degrees(math.atan(0.5 / 4)), w, h, spp, 0.62)
    return out


ARMS = ['Swallowtail', 'ThreeEye', 'Firecrow', 'Sparrow', 'Cicada', 'Gavel', 'Papercut', 'Toll', 'Throwables']
PROPS = ['BoltLong', 'BoltShort', 'Needle', 'BoltHead', 'BoltTail', 'PaperScrap1', 'PaperScrap2', 'PaperScrap3', 'PetalSingle', 'SnowClump', 'Splinter1', 'Splinter2', 'StoneChip1', 'StoneChip2', 'CeramicShard1', 'CeramicShard2']
SCANS = {'smoke_speckled_veneer': 'streaks of the ebony grips and stocks (recoloured, baked)', 'rosewood_veneer1': 'grain of the rosewood parts of Sparrow and Gavel (recoloured, baked)', 'ash_veneer': 'grain of the ash shaft of Toll (recoloured, baked)',
         'bamboo_veneer': 'fibres of bamboo culms, spars and bolt shafts (recoloured, baked)', 'rough_wood': 'grain of the mallet head of Toll (recoloured, baked)'}
PREVIEW = {'brown_photostudio_02': 'light for preview pictures only, not part of the game files', 'snowy_hillside_02': 'light for preview pictures only, not part of the game files', 'goegap': 'light for preview pictures only, not part of the game files',
           'moonlit_golf': 'light for preview pictures only, not part of the game files'}


ROOM = int(1.44 * 1024 * 1024)                                                     # all files together; the order allows 1.45 MB


def pack():
    """Write arms2.bin, props.bin and the licence list from the finished bakes, then check them"""
    done = lambda n: os.path.exists(os.path.join(TMP, 'cache', n + '.npz'))
    miss = [n for n in ARMS + ['Props'] if not done(n)]
    if miss:
        print('[pack] not baked yet: ' + ' '.join(miss), flush=True)
    kits = [W.load_kit(n) for n in ARMS if done(n)]
    size = 0
    for i in (0, 1):                                                               # first round: how much room do the meshes leave for the pictures?
        if i:
            W.write_pictures([d['pic'] for d in kits + ([W.load_kit('Props')] if done('Props') else [])], ROOM - size)
        W.export('sub/arms/arms2.bin', kits)
        size = os.path.getsize(os.path.join(mat.OUT, 'sub/arms/arms2.bin'))
        if done('Props'):
            W.export('sub/arms/props.bin', [W.load_kit('Props')])
            size += os.path.getsize(os.path.join(mat.OUT, 'sub/arms/props.bin'))
    for i, t in SCANS.items():
        ph.tex(i, '1k')
        ph.used_for(i, t)
    for i, t in PREVIEW.items():
        ph.hdri(i, '1k')
        ph.used_for(i, t)
    ph.licence(os.path.join(ROOT, 'docs', 'licences', 'arms2.json'))
    check()


NODES = {'Swallowtail': 'Muzzle Sight GripR GripL Mag', 'ThreeEye': 'Muzzle Sight GripR GripL Mag', 'Firecrow': 'Muzzle Sight GripR GripL Mag', 'Sparrow': 'Muzzle Sight GripR GripL Mag', 'Cicada': 'Muzzle Sight GripR GripL Mag',
         'Gavel': 'Muzzle Sight GripR GripL Mag', 'Papercut': 'Sight GripR GripL Mag', 'Toll': 'Sight GripR GripL Mag', 'Firecracker': 'Sight GripR GripL Mag', 'SoulBell': 'Sight GripR GripL Mag', 'TeaGourd': 'Sight GripR GripL Mag',
         'PaperEcho': 'Sight GripR GripL Mag'}


def tangents(x, blob):
    """Area whose stored tangents point along the texture's u axis with the right hand, and the whole area (thin edges without a picture area of their own and poles do not count as errors below 8 %)"""
    from ff import sfa
    ix = sfa.stream(blob, x['i'])[:, 0].astype(int)
    p = (sfa.stream(blob, x['p']) * x['q'][3])[ix].reshape(-1, 3, 3)
    uv = (sfa.stream(blob, x['uv']) / 32767.0 * x['us'] * [1, -1])[ix].reshape(-1, 3, 2)
    n, tn = W._oct(sfa.stream(blob, x['nr']))[ix].reshape(-1, 3, 3), sfa.stream(blob, x['tn'])[ix]
    t, side = W._oct(tn[:, :2]).reshape(-1, 3, 3), np.where(tn[:, 2] > 0, -1.0, 1.0).reshape(-1, 3, 1)
    a, b, u, v = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0], uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    s = np.sign(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0])[:, None]
    T, B = (a * v[:, 1:] - b * u[:, 1:]) * s, (b * u[:, :1] - a * v[:, :1]) * s
    T, B = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12), B / np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-12)
    ar = np.linalg.norm(np.cross(a, b), axis=1)
    ok = ((t * T[:, None]).sum(2) > 0.3).all(1) & ((np.cross(n, t) * side * B[:, None]).sum(2) > 0).all(1)
    return float(ar[ok].sum()), float(ar.sum())


def check():
    """Read the files back and compare them with the order"""
    from ff import sfa
    ok, total, seen = True, 0, set()

    def say(good, text):
        nonlocal ok
        ok &= bool(good)
        print('[check] %s %s' % ('ok  ' if good else 'FAIL', text), flush=True)
    for f, lim in (('arms2.bin', None), ('props.bin', 80)):
        p = os.path.join(mat.OUT, 'sub/arms', f)
        if not os.path.exists(p):
            say(False, f + ' is missing')
            continue
        d, blob = sfa.load(p)
        total += os.path.getsize(p)
        say(d['kind'] == 'models', f + ' kind models, %d models, %d pictures' % (len(d['models']), len(d['tex'])))
        for t in d['tex']:
            if t not in seen:
                seen.add(t)
                q = os.path.join(mat.OUT, t)
                say(os.path.exists(q), t + (' %.0f KB' % (os.path.getsize(q) / 1024) if os.path.exists(q) else ' missing'))
                total += os.path.getsize(q) if os.path.exists(q) else 0
        for n, m in d['models'].items():
            tris = sum(x['ni'] // 3 for q in m['nodes'] for x in q['m'])
            names = [q['name'] for q in m['nodes']]
            lo, hi = np.full(3, 9.0), np.full(3, -9.0)
            M_ = W._pose(m, blob, None, 0)
            bad = 0
            for i, q in enumerate(m['nodes']):
                for x in q['m']:
                    v = (x['q'][:3] + sfa.stream(blob, x['p']) * x['q'][3]) @ M_[i][:3, :3].T + M_[i][:3, 3]
                    ix = sfa.stream(blob, x['i'])[:, 0].astype(int)
                    bad += int(ix.max() >= len(v)) + int(not np.isfinite(v).all())
                    lo, hi = np.minimum(lo, v.min(0)), np.maximum(hi, v.max(0))
            good = area = 0.0
            for q in m['nodes']:
                for x in q['m']:
                    a, b = tangents(x, blob)
                    good, area = good + a, area + b
            bad += int(good < 0.92 * area)
            for c, k in m['clips'].items():
                for tr in k['tr']:
                    t, v = sfa.stream(blob, tr['t'])[:, 0], sfa.stream(blob, tr['v'])
                    bad += int((np.diff(t) <= 0).any()) + int(t[0] != 0) + int(abs(t[-1] - k['dur']) > 1e-4) + int(len(t) != len(v)) + int(not np.isfinite(v).all())
            need = NODES.get(n, '').split()
            if lim:
                rng = tris <= lim
            elif n in ('Firecracker', 'SoulBell', 'TeaGourd', 'PaperEcho'):
                rng = 600 <= tris <= 1800
            elif n == 'FirecrowRocket':
                rng = tris <= 3000
            else:
                rng = 2800 <= tris <= 6000
            say(rng and not bad and all(x in names and x in m['sock'] for x in need), '%-15s %5d triangles, size %s, tangents %.1f %%, sockets %s, clips %s' % (n, tris, ' x '.join('%.3f' % x for x in hi - lo), 100 * good / area, ' '.join(m['sock']) or '-', ' '.join(m['clips']) or '-'))
    say(total <= 1.45 * 1024 * 1024, 'together %.0f KB of %.0f KB' % (total / 1024, 1.45 * 1024))
    return ok


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'final'
    names = sys.argv[2:]
    if cmd == 'look':
        look(names or ARMS)
    elif cmd in ('draft', 'one', 'again'):
        for n in names:
            if cmd != 'again':
                bake([n], cmd == 'draft')
            d = W.load_kit(n)
            f, m = os.path.join(TMP, 'tmp', n + '.bin'), [q['name'] for q in d['nodes'] if q['parent'] is None]
            W.export(f, [d])
            if cmd == 'one':
                continue
            if len(m) > 1:
                family(f, m, os.path.join(TMP, 'draft_%s_%%s.jpg' % n), 2 if n == 'Throwables' else 5)
            else:
                pictures(f, m, 'draft_', 640, 400, 12, ('snow',), SIDES[:2])
    elif cmd == 'bake':
        bake(names or ARMS + ['Props'], False)
    elif cmd == 'final':
        bake(names or ARMS + ['Props'], False)
        pack()
    elif cmd == 'pack':
        pack()
    elif cmd == 'check':
        sys.exit(0 if check() else 1)
    elif cmd == 'player':
        f = 'sub/arms/arms2.bin'
        L = {n: (('snow', 'canyon', 'moon')[i % 3],) for i, n in enumerate(ARMS[:8])} if not names else {n: ('snow', 'canyon', 'moon') for n in names}
        fs = player(f, list(L), L)
        W.sheet(os.path.join(TMP, 'final_player%s.jpg' % ('' if not names else '_' + '_'.join(names))), fs, 3 if names else 2)
    elif cmd == 'view':
        if names and names[0] != 'boards':
            pictures('sub/arms/arms2.bin', names, 'final_', 640, 400, 20)
        else:
            f = 'sub/arms/arms2.bin'
            board(f, ARMS[:8] + ['FirecrowRocket'], os.path.join(TMP, 'final_board_weapons.jpg'))
            board(f, ['Firecracker', 'SoulBell', 'TeaGourd', 'PaperEcho'], os.path.join(TMP, 'final_board_throwables.jpg'), 4, 1440, 640)
            family('sub/arms/props.bin', PROPS, os.path.join(TMP, 'final_%s_props.jpg'), 5, 1200, 750, 32)
