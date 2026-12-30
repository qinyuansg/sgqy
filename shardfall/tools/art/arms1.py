"""Hero arms from the kit: Sunspindle, Bellmouth, GaleFan, Inkneedle, their projectiles and the Golden Crane.

    python -I tools/art/arms1.py look  sun fp side      quick pictures with the game's shading (no path tracer)
    python -I tools/art/arms1.py draft                  arms.bin and arm_*.jpg painted without oversampling
    python -I tools/art/arms1.py final                  the same with double resolution painting, fitted to the size budget; licence list
    python -I tools/art/arms1.py check                  read arms.bin back and test the limits
    python -I tools/art/arms1.py show Sunspindle fp:snow pictures of the exported files, drawn with the game's formulas
Set ARMS_TMP to keep caches and pictures somewhere else than <system temp>/arms1; ARMS_KEEP=1 reuses painted pictures although the sources changed (for looks).
"""
import sys, os, time, tempfile, importlib, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import numpy as np
from ff import img, mat, ph, sfa
import ff_arms1 as F, ff_arms1_pack as K, ff_arms1_paint as T, ff_arms1_view as V

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.abspath(os.path.join(HERE, '..', '..'))
mat.OUT = os.path.join(GAME, 'minigame')
TMP = os.environ.get('ARMS_TMP') or os.path.join(tempfile.gettempdir(), 'arms1')
os.makedirs(TMP, exist_ok=True)

CAMS = {'side': ((-0.86, 0.36, -0.52), (0, 0.08, -0.20), 40), 'fp': ((-0.14, 0.29, 0.33), (-0.14, 0.235, -1.2), 56), 'top': ((0.0, 1.0, -0.17), (0, 0.1, -0.20), 45), 'back': ((-0.35, 0.30, 0.55), (0, 0.10, -0.15), 45),
        'right': ((0.86, 0.3, -0.45), (0, 0.08, -0.20), 40), 'near': ((-0.30, 0.24, 0.10), (0, 0.13, -0.10), 45), 'front': ((-0.45, 0.22, -0.95), (0, 0.1, -0.3), 40), 'under': ((-0.5, -0.25, -0.35), (0, 0.06, -0.2), 45)}

# where the first-person view of the game holds them: right grip in front of the eye, x, y, z (m), pitch, yaw, roll (degrees)
HELD = {'sun': (0.23, -0.212, -0.435, 0, 6.5, 8), 'bell': (0.27, -0.285, -0.56, 1.5, 5, 10), 'fan': (0.25, -0.245, -0.54, 6, -26, 44), 'ink': (0.215, -0.235, -0.43, 1.5, 5, 7)}

# parts that come out of their seat while loading: what the weapon hides of them at rest is shaded by the part itself only
BARE = {'sun': ('Drum',), 'bell': ('Carrier', 'Breech', 'Shell'), 'ink': ('Bolt',)}


def cameras(key):
    """name -> eye, target, vertical field of view and, for some, the placing of the weapon"""
    c = dict(CAMS, **getattr(mod(key), 'CAMS', {}))
    if key in HELD:
        x, y, z, pitch, yaw, roll = HELD[key]
        c['game'] = ((0, 0, 0), (0, 0, -1), 56, mod('fan').place((x, y, z), ((0, 0, 1), roll), ((1, 0, 0), pitch), ((0, 1, 0), yaw)))
    return c


def lights(name):
    c = dict(cache=TMP)
    if name == 'studio':
        return V.Light('brown_photostudio_02', yaw=160, amb=0.40, sun=((-0.35, 0.85, -0.62), (1.55, 1.40, 1.20)), clamp=22.0, **c)
    # the suns of the three courts, colour times exposure of the court; the view looks along -z
    if name == 'snow':
        return V.Light('snow_field_puresky', yaw=40, amb=0.46, sun=((0.84, 0.50, -0.22), (1.98, 1.74, 1.43)), ground=(0.62, 0.66, 0.74), **c)
    if name == 'canyon':
        return V.Light('belfast_sunset_puresky', yaw=250, amb=0.38, sun=((0.66, 0.60, 0.46), (2.02, 1.46, 0.90)), ground=(0.48, 0.28, 0.18), **c)
    if name == 'moon':
        return V.Light('kloppenheim_02_puresky', yaw=120, amb=0.16, sun=((-0.45, 0.62, -0.30), (0.99, 1.23, 1.71)), ground=(0.16, 0.18, 0.21), **c)


def mod(key):
    return importlib.import_module('ff_arms1_' + key)


def oct_dec(o):
    o = np.clip(np.asarray(o, float) / 127, -1, 1)
    z = 1 - np.abs(o).sum(1)
    f = (1 - np.abs(o[:, ::-1])) * np.where(o >= 0, 1.0, -1.0)
    v = np.concatenate([np.where((z < 0)[:, None], f, o), z[:, None]], 1)
    return v / np.linalg.norm(v, axis=1, keepdims=True)


KEEP = ('steel', 'hole', 'glass', 'ink', 'lens', 'ocular', 'nibin', 'feed', 'blued', 'ivory', 'paper')       # never recoloured by a finish
GLOW = ('maki', 'gleaf', 'leafgold')                                                                          # inlays that may shine in the rarest finishes


def finish_marks(models):
    """Vertex marks for the cosmetics: mask 1 on lacquer and on metal fittings (the game tints metal and non-metal apart), 1 in the fourth channel on gold inlay"""
    keep, glow = [F.MT.index(n) for n in KEEP if n in F.MT], [F.MT.index(n) for n in GLOW if n in F.MT]
    for m in models:
        for n in m.nodes:
            for s in (n['std'], n['thin']):
                if s is None or not len(s):
                    continue
                s.mk[s.me > 0.3] = 1
                s.mk[np.isin(s.mt, keep)] = 0
                s.em[:] = np.isin(s.mt, glow)[:, None]


def close_seams(d, limit=0.23):
    """A barrel is two mirrored halves that share one place in the picture, and each half was shaded for itself: along the middle line light broke off at a hard edge.
    Where both sides lean away from that line by the same small angle (sine up to `limit`) the surface goes on smoothly, and both get the normal in between"""
    p, n, t = d['pos'], d['nrm'].copy(), d['tan'].copy()
    seen = {}
    for i in np.nonzero((np.abs(p[:, 0]) < 1e-6) & (np.abs(n[:, 0]) > 0.005) & (np.abs(n[:, 0]) < limit))[0]:
        seen.setdefault((round(p[i, 1] / 4e-6), round(p[i, 2] / 4e-6)), []).append(i)
    m = np.array([i for l in seen.values() for i in l if any(np.abs(d['nrm'][i] * [-1, 1, 1] - d['nrm'][k]).max() < 0.004 for k in l)], int)
    n[m, 0] = 0
    n[m] /= np.linalg.norm(n[m], axis=1, keepdims=True)
    q = t[m, :3] - n[m] * (t[m, :3] * n[m]).sum(1, keepdims=True)
    t[m, :3] = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
    return dict(d, nrm=n, tan=t), len(m)


class Weapon:
    """Geometry, atlas, pictures and draw data of one weapon with its projectile"""

    def __init__(self, key, ss=2, size=None, paint=True):
        t0 = time.time()
        self.key, self.m = key, mod(key)
        self.B = self.m.make()
        self.models = self.B['models']
        if key != 'crane':
            finish_marks(self.models)
        sw, sh = size or self.m.SIZE
        parts = []
        for i, m in enumerate(self.models):
            for s in m.soups():
                s = s.pick(slice(None))
                s.p = s.p + [5.0 * i, 0, 0]
                parts.append(s)
        self.world = F.join(parts)
        t1 = time.time()
        self.at = F.Atlas(self.B['sw'] + parts, (sw, sh), pad=3, ss=ss, cache=os.path.join(TMP, 'pack_%s.npz' % key))
        self.img = None
        t2 = time.time()
        keep = os.path.join(TMP, 'paint_%s_%dx%d_%d.npz' % (key, sw, sh, ss))
        src = hashlib.sha1(b''.join(open(os.path.join(HERE, f), 'rb').read() for f in ('ff_arms1.py', 'ff_arms1_orn.py', 'ff_arms1_paint.py', 'ff_arms1_%s.py' % key))).hexdigest()
        if paint and os.path.exists(keep):                              # the same sources were painted before
            with np.load(keep) as z:
                if str(z['src']) == src or os.environ.get('ARMS_KEEP'):
                    self.img = z['a'], z['n'], z['r']
                    print('[%s] painted before, build %.1f, layout %.1f s' % (key, t1 - t0, t2 - t1), flush=True)
        if paint and self.img is None:
            self.p = T.Paint(self.at, self.world, os.path.join(TMP, 'ao_%s_%d.npz' % (key, ss)), seed=len(key))
            t3 = time.time()
            self.m.paint(self.p, self.B)
            t4 = time.time()
            self.img = self.p.finish()
            np.savez(keep, a=self.img[0], n=self.img[1], r=self.img[2], src=src)
            print('[%s] build %.1f, layout %.1f, occlusion %.1f, paint %.1f, finish %.1f s' % (key, t1 - t0, t2 - t1, t3 - t2, t4 - t3, time.time() - t4), flush=True)
        if hasattr(self.m, 'seal'):
            self.m.seal(self.models)                                     # small changes for the drawn model that the painting must not see
        self.draw = {}

    def mats(self):
        """name -> preview material"""
        a, n, r = self.img
        nr = np.concatenate([n[..., :2] * 0.5 + 0.5, r[..., None]], -1)
        return {k: dict(a=a, n=nr, rough=(1, 0), metal=1.0, two=v.get('two', 0), trans=v.get('trans', 0)) for k, v in self.m.MATS.items()}

    def items(self, mi=0, clip=None, t=0.0, ao=True, mats=None):
        m = self.models[mi]
        if mi not in self.draw:
            world = F.join(m.soups())
            d = []
            for n, M in zip(m.nodes, m.pose()):
                for k in ('std', 'thin'):
                    s = n[k]
                    if s is None or not len(s):
                        d.append(None)
                        continue
                    o = None
                    if ao:
                        nn = s.normals().reshape(-1, 3) @ M[:3, :3].T
                        q, far = s.p.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], getattr(self.m, 'AO_DIST', 0.10)
                        o = 0.10 + 0.90 * F.occlusion(q, nn, world, far, 40)
                        if n['name'] in BARE.get(self.key, ()):
                            u = s.copy()
                            u.p = q.reshape(-1, 3, 3)
                            o = np.where(o < 0.30, 0.10 + 0.90 * F.occlusion(q, nn, u, far, 40), o)
                    r, k = close_seams(F.arrays(s, self.at, o))
                    if k:
                        print('  %s: %d corners on the middle line now shaded with both halves' % (n['name'], k), flush=True)
                    d.append(r)
            self.draw[mi] = d
        ms = mats or self.mats()
        self._ms = ms
        out, P = [], m.pose(clip, t)
        for i, n in enumerate(m.nodes):
            for j, k in enumerate(('std', 'thin')):
                d = self.draw[mi][i * 2 + j]
                if d:
                    out.append(dict(d, mat=ms[k], M=P[i]))
        return out


    def export(self, w, doc, first):
        """streams of all models of this weapon into a writer; first = index of this weapon's first material"""
        ids = {}
        for mi, m in enumerate(self.models):
            self.items(mi)
            idx = {n['name']: i for i, n in enumerate(m.nodes)}
            nodes = []
            for i, n in enumerate(m.nodes):
                pa = idx[n['parent']] if n['parent'] else -1
                assert pa < i, 'parents first: ' + n['name']
                base = m.nodes[pa]['pivot'] if pa >= 0 else np.zeros(3)
                r = np.asarray(n['rest'], float)
                ms = []
                for j, k in enumerate(('std', 'thin')):
                    d = self.draw[mi][i * 2 + j]
                    if d:
                        ids.setdefault(k, first + len(ids))
                        ms.append(K.add_mesh(w, ids[k], d['pos'] - n['pivot'], d['nrm'], d['tan'], d['uv'], d['col'], n['name'] + ('' if k == 'std' else '~')))
                nodes.append({'name': n['name'], 'p': pa, 't': [round(float(x), 5) for x in n['pivot'] - base], 'r': [round(float(x), 6) for x in r / np.linalg.norm(r)], 's': [1, 1, 1], 'm': ms})
            clips = {}
            for c, q in m.clips.items():
                tr = []
                for node, kind, t, v in q['tr']:
                    v = np.array(v, np.float32).reshape(len(t), -1)
                    if kind == 't':
                        v = v + np.asarray(nodes[idx[node]]['t'], np.float32)
                    if kind == 's':
                        v = np.broadcast_to(v, (len(t), 3)).astype(np.float32)
                    if kind == 'r':
                        v = v / np.linalg.norm(v, axis=1, keepdims=True)
                        for i in range(1, len(v)):
                            if (v[i] * v[i - 1]).sum() < 0:
                                v[i] = -v[i]
                    tr.append({'n': idx[node], 'k': kind, 't': w.add(np.asarray(t, np.float32), 'f32'), 'v': w.add(v, 'f32')})
                clips[c] = {'dur': q['dur'], 'tr': tr}
            doc[m.name] = {'nodes': nodes, 'clips': clips, 'sock': {s: idx[s] for s in m.sock}}
        return ids


KEYS = ('sun', 'bell', 'fan', 'ink', 'crane')
OUT = 'sub/arms/'
BUDGET = 950000                                                       # bytes for arms.bin and its pictures
SHARE = {'sun': 1.04, 'bell': 0.96, 'fan': 0.76, 'ink': 1.0, 'crane': 0.24}
USED = {'black_walnut_veneer_01': 'arms: grain of the Sunspindle grip', 'black_walnut_veneer_02': 'arms: grain of the Bellmouth and Inkneedle stocks', 'smoked_walnut_veneer': 'arms: grain of the Inkneedle scope tube',
        'rusty_metal_04': 'arms: shape of the patina on the Bellmouth', 'crepe_georgette': 'arms: weave of the silk on the Inkneedle grip'}


def calm(q, ok, near):
    """Unused room between the pieces of an atlas: beyond `near` texels soft colours instead of streaks, which saves bytes"""
    from scipy import ndimage as ndi
    w = np.clip((ndi.distance_transform_edt(~ok) - near) / near, 0, 1)[..., None]
    return q * (1 - w) + np.stack([ndi.gaussian_filter(q[..., i], 9) for i in range(q.shape[-1])], -1) * w


def normal_jpeg(q, ok, fine, rise=2.3):
    """Normals and roughness (0..1) as an ordinary JPEG. A file has one table for all its blocks of 8 x 8 texels, so it is a fine one, and what a block does not need is rounded away
    beforehand. The slow changes across a block keep nearly all their steps, because a step from block to block shows as a chequer in the reflections of plain lacquer; of the quick
    ones a block keeps every step to every fourth, the fewer the rougher even its calmest quarter is: noise is lost in cords and chasing, but not beside a sharp fold on a smooth
    board. fine: texels that keep every step; rise: how much coarser the steps get towards the quickest changes"""
    import io
    from PIL import Image
    from scipy import ndimage as ndi
    from scipy.fft import dctn, idctn
    H, W = ok.shape
    cut = lambda x: x.reshape(H // 8, 8, W // 8, 8).transpose(0, 2, 1, 3)
    dev = lambda x: np.sqrt(np.maximum(ndi.uniform_filter(x * x, 3) - ndi.uniform_filter(x, 3) ** 2, 0))
    d = np.sort(cut(np.where(ok, 2 * np.hypot(dev(q[..., 0]), dev(q[..., 1])), 9.0)).reshape(H // 8, W // 8, 64), -1)
    n = cut(ok).sum((2, 3))
    d = np.take_along_axis(d, (np.maximum(n - 1, 0) // 4)[..., None], -1)[..., 0]
    k = np.where(n > 0, np.interp(d, (0.01, 0.08), (1, 4)), 9.0)
    k[cut(fine).any((2, 3))] = 1
    f = np.hypot(*np.mgrid[0:8, 0:8])
    s = np.round(1 + (k[..., None, None] - 1) * np.clip(f / 2, 0, 1))
    s[..., 0, 0] = np.where(n > 0, 1, 2)
    M = np.array([[0.299, 0.587, 0.114], [-0.168736, -0.331264, 0.5], [0.5, -0.418688, -0.081312]])
    y = q * 255 @ M.T - [128, 0, 0]
    tables, out = [], []
    for i, z in enumerate((1, 2, 1)):
        t = np.round(z + z * rise * f)
        c = dctn(cut(y[..., i]), axes=(2, 3), norm='ortho') / (s * t)
        c = np.sign(c) * np.floor(np.abs(c) + np.where(f > 1.5, 0.3, 0.5)) * s * t      # small ripples go to nothing
        out.append(idctn(c, axes=(2, 3), norm='ortho').transpose(0, 2, 1, 3).reshape(H, W))
        tables.append(t.ravel().astype(int).tolist())
    p = (np.stack(out, -1) + [128, 0, 0]) @ np.linalg.inv(M).T
    b = io.BytesIO()
    Image.fromarray(np.clip(np.round(p), 0, 255).astype(np.uint8)).save(b, 'JPEG', qtables=tables, subsampling=0, optimize=True)
    return b.getvalue()


def fit_pictures(ws, room):
    """Choose the JPEG quality of the colours so that all pictures together use the room that is left; returns bytes used"""
    import io
    from PIL import Image

    def pack(a, q, sub):
        b = io.BytesIO()
        Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(b, 'JPEG', quality=q, subsampling=sub, optimize=True)
        return b.getvalue()
    tot, used = sum(SHARE[w.key] for w in ws), 0
    left = room
    for k, w in enumerate(ws):
        a, n, r = w.img
        A = img.to_srgb(a)
        N = np.concatenate([n[..., :2] * 0.5 + 0.5, r[..., None]], -1)
        h, b = N.shape[0] // 2, N.shape[1] // 2
        n2 = n.reshape(h, 2, b, 2, 3).mean((1, 3))
        l = np.linalg.norm(n2, axis=-1)
        r2 = np.sqrt(np.clip((r * r).reshape(h, 2, b, 2).mean((1, 3)) + (1 - l) * 0.9, 0, 1))
        N = np.concatenate([n2[..., :2] / np.maximum(l, 1e-6)[..., None] * 0.5 + 0.5, r2[..., None]], -1)
        S = w.at.H // A.shape[0]
        ok = w.at.ok.reshape(A.shape[0], S, A.shape[1], S).any((1, 3))
        full = ok.reshape(h, 2, b, 2).all((1, 3))
        fine = np.zeros((h, b), bool)
        at = w.at
        z = at.H // h
        for c, rad in getattr(w.m, 'FINE', ()):                         # places on the weapon, centre and radius
            fine |= (at.ok & (np.linalg.norm(at.P - np.array(c, np.float32), axis=-1) < rad)).reshape(h, z, b, z).any((1, 3))
        A, N = calm(A, ok, 5), calm(N, ok.reshape(h, 2, b, 2).any((1, 3)), 3)
        fn = normal_jpeg(N, full, fine, 1.6 if w.key == 'crane' else 2.3)
        room_w = left * SHARE[w.key] / tot
        best = None
        for q in range(40, 93):
            fa = pack(A, q, 2)
            if len(fa) + len(fn) > room_w and best:
                break
            best = (fa, fn, q)
        for s, f in (('a', best[0]), ('n', best[1])):
            with open(os.path.join(mat.OUT, OUT, 'arm_%s_%s.jpg' % (w.key, s)), 'wb') as o:
                o.write(f)
        z = len(best[0]) + len(best[1])
        print('[arms] arm_%s: colour %d x %d q%d %.0f KB, normal %d x %d %.0f KB, %d blocks with every step' % (w.key, A.shape[1], A.shape[0], best[2], len(best[0]) / 1000, N.shape[1], N.shape[0], len(best[1]) / 1000, fine.reshape(h // 8, 8, b // 8, 8).any((1, 3)).sum()), flush=True)
        used += z
        left -= z
        tot -= SHARE[w.key]
    return used


def build(ss, keys=KEYS):
    ws = [Weapon(k, ss) for k in keys]
    w, doc, tex, md = sfa.Writer(), {}, [], []
    for q in ws:
        ia = len(tex)
        tex += [OUT + 'arm_%s_%s.jpg' % (q.key, s) for s in 'an']
        ids = q.export(w, doc, len(md))
        for k in ids:
            v = q.m.MATS[k]
            md.append(dict(name='arm_%s%s' % (q.key, '' if k == 'std' else '_' + k), sh=v.get('sh', 'std'), a=ia, n=ia + 1, tint=[1, 1, 1], rough=[1, 0], metal=1, em=[0, 0, 0], two=v.get('two', 0), gear=1, wet=0, wind=0, cut=0.5, trans=v.get('trans', 0)))
    os.makedirs(os.path.join(mat.OUT, OUT), exist_ok=True)
    fn = os.path.join(mat.OUT, OUT, 'arms.bin')
    w.save(fn, {'v': 1, 'kind': 'models', 'tex': tex, 'mats': md, 'meshes': [], 'models': doc})
    z = os.path.getsize(fn)
    u = fit_pictures(ws, BUDGET - z)
    print('[arms] arms.bin %.0f KB, pictures %.0f KB, together %.0f of %.0f KB' % (z / 1000, u / 1000, (z + u) / 1000, BUDGET / 1000), flush=True)
    if set(keys) == set(KEYS):
        for k, s in USED.items():
            ph._log(k, 'texture')                                       # also when the pictures were painted in an earlier run
            ph.used_for(k, s)
        ph.licence(os.path.join(GAME, 'docs', 'licences', 'arms1.json'))
    return ws


def check():
    """Read the exported file back and hold it against the limits of the contract"""
    from PIL import Image
    doc, blob = sfa.load(os.path.join(mat.OUT, OUT, 'arms.bin'))
    want = {'Sunspindle': 9000, 'Bellmouth': 9000, 'GaleFan': 9000, 'Inkneedle': 9000, 'SunDart': 250, 'InkDart': 250, 'BellShot': 250, 'PaperCrane': 1200}
    bad = [k for k in want if k not in doc['models']]
    for k, m in doc['models'].items():
        t = sum(q['ni'] // 3 for n in m['nodes'] for q in n['m'])
        lo, hi = np.full(3, 1e9), np.full(3, -1e9)
        W = []
        for n in m['nodes']:
            M = np.eye(4)
            M[:3, :3] = F.qmat(n['r'])
            M[:3, 3] = n['t']
            W.append(W[n['p']] @ M if n['p'] >= 0 else M)
            for q in n['m']:
                p = sfa.stream(blob, q['p']).reshape(-1, 3) * q['q'][3] + q['q'][:3]
                p = p @ W[-1][:3, :3].T + W[-1][:3, 3]
                lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
                i = sfa.stream(blob, q['i'])
                assert i.max() < q['nv']
        for c, v in m['clips'].items():
            for r in v['tr']:
                a = sfa.stream(blob, r['t']).ravel()
                if abs(float(a[-1]) - v['dur']) > 1e-3 or (np.diff(a) <= 0).any():
                    bad.append('%s %s times' % (k, c))
        mats = sorted(set(q['mat'] for n in m['nodes'] for q in n['m']))
        print('%-11s %5d tris (limit %d), %2d nodes, %d materials, size %s, clips %s' % (k, t, want.get(k, 0), len(m['nodes']), len(mats), np.round(hi - lo, 3).tolist(), {c: round(v['dur'], 2) for c, v in m['clips'].items()}))
        for s, i in m['sock'].items():
            print('      socket %-12s node %2d  at %s' % (s, i, np.round(W[i][:3, 3], 4).tolist()))
        if t > want.get(k, 0) or len(m['nodes']) > 29:
            bad.append(k)
    tot = os.path.getsize(os.path.join(mat.OUT, OUT, 'arms.bin'))
    for f in doc['tex']:
        g = os.path.join(mat.OUT, f)
        s = Image.open(g).size
        tot += os.path.getsize(g)
        print('%-28s %s %.0f KB' % (f, s, os.path.getsize(g) / 1000))
        if any(x & (x - 1) for x in s):
            bad.append(f)
    print('together %.1f KB of %.0f KB' % (tot / 1000, BUDGET / 1000))
    if tot > BUDGET:
        bad.append('size')
    print('PASS' if not bad else 'FAIL: %s' % bad)
    return not bad


class Exported:
    """The files as the game reads them: quantised streams, JPEG pictures, node hierarchy and clips"""

    def __init__(self):
        self.doc, self.blob = sfa.load(os.path.join(mat.OUT, OUT, 'arms.bin'))
        self.mesh, self.pic = {}, {}

    def picture(self, i, col):
        if i not in self.pic:
            from PIL import Image
            a = np.asarray(Image.open(os.path.join(mat.OUT, self.doc['tex'][i])).convert('RGB'), np.float32) / 255
            self.pic[i] = img.to_lin(a) if col else a
        return self.pic[i]

    def material(self, i):
        m = self.doc['mats'][i]
        return dict(a=self.picture(m['a'], True), n=self.picture(m['n'], False), rough=m['rough'], tint=m['tint'], metal=m['metal'], two=m['two'], trans=m['trans'])

    def geometry(self, q):
        k = q['p']['o']
        if k not in self.mesh:
            g = lambda f: sfa.stream(self.blob, q[f])
            i = g('i').ravel()

            tn = g('tn')
            uv = g('uv').reshape(-1, 2) / 32767.0 * q['us'] + q['uo']
            uv[:, 1] = 1 - uv[:, 1]
            self.mesh[k] = dict(pos=(g('p').reshape(-1, 3) * q['q'][3] + q['q'][:3])[i], nrm=oct_dec(g('nr'))[i], tan=np.c_[oct_dec(tn[:, :2]), np.where(tn[:, 2] > 0, -1.0, 1.0)][i], uv=uv[i], col=(g('c') / 255.0)[i])
        return self.mesh[k]

    def items(self, name, clip=None, t=0.0):
        m = self.doc['models'][name]
        loc = [dict(t=np.array(n['t'], float), r=np.array(n['r'], float), s=np.array(n['s'], float)) for n in m['nodes']]
        for r in (m['clips'][clip]['tr'] if clip else []):
            ts, v = sfa.stream(self.blob, r['t']).ravel(), sfa.stream(self.blob, r['v'])
            x = np.array([np.interp(t, ts, v[:, j]) for j in range(v.shape[1])])
            loc[r['n']][r['k']] = x / np.linalg.norm(x) if r['k'] == 'r' else x
        W, out = [], []
        for n, l in zip(m['nodes'], loc):
            M = np.eye(4)
            M[:3, :3], M[:3, 3] = F.qmat(l['r']) * l['s'], l['t']
            W.append(W[n['p']] @ M if n['p'] >= 0 else M)
            for q in n['m']:
                out.append(dict(self.geometry(q), mat=self.material(q['mat']), M=W[-1]))
        self.world = dict(zip([n['name'] for n in m['nodes']], W))
        return out


KEY = {'Sunspindle': 'sun', 'SunDart': 'sun', 'Bellmouth': 'bell', 'BellShot': 'bell', 'GaleFan': 'fan', 'Inkneedle': 'ink', 'InkDart': 'ink', 'PaperCrane': 'crane'}


def show(name, views, size=(1280, 720), out='show', **kw):
    """Pictures of exported models: view[:light[:clip:time]]"""
    E, r = Exported(), []
    cams = cameras(KEY[name])
    for v in views:
        q = v.split(':')
        lt = q[1] if len(q) > 1 and q[1] else ('snow' if q[0].startswith(('fp', 'game')) else 'studio')
        clip, t = (q[2], float(q[3])) if len(q) > 3 else (None, 0)
        cam = cams[q[0]]
        it = E.items(name, clip, t)
        if len(cam) > 3:
            it = [dict(x, M=np.asarray(cam[3]) @ x['M']) for x in it]
        im = V.shoot(it, lights(lt), *cam[:3], *size, 1.0, back=(0.40, 0.325, 0.235) if lt == 'studio' else None, **kw)
        fn = os.path.join(TMP, '%s_%s_%s_%s%s.jpg' % (out, name, q[0], lt, '_%s%g' % (clip, t) if clip else ''))
        img.save_jpg(fn, im, 91)
        print('[show] ' + fn, flush=True)
        r.append(fn)
    return r


def look(key, views, ss=1):
    w = Weapon(key, ss)
    ms = w.mats()
    a, n, r = w.img
    img.save_jpg(os.path.join(TMP, 'tex_%s_a.jpg' % key), img.to_srgb(a), 90)
    img.save_jpg(os.path.join(TMP, 'tex_%s_n.jpg' % key), np.concatenate([n[..., :2] * 0.5 + 0.5, r[..., None]], -1), 90, 0)
    cams = cameras(key)
    for v in views:
        q = v.split(':')                                     # view[:light[:clip:time[:model]]]
        lt = q[1] if len(q) > 1 and q[1] else ('snow' if q[0].startswith(('fp', 'game')) else 'studio')
        clip, t = (q[2], float(q[3])) if len(q) > 3 else (None, 0)
        mi = int(q[4]) if len(q) > 4 else 0
        e, c, f = cams[q[0]][:3]
        W = cams[q[0]][3] if len(cams[q[0]]) > 3 else None                       # placing of the weapon in front of the camera
        t0 = time.time()
        it = w.items(mi, clip, t, mats=ms)
        if W is not None:
            it = [dict(x, M=np.asarray(W) @ x['M']) for x in it]
        im = V.shoot(it, lights(lt), e, c, f, 1280, 720, 1.0, back=(0.40, 0.325, 0.235) if lt == 'studio' else None)
        fn = os.path.join(TMP, 'look_%s_%s_%s%s.jpg' % (key, q[0], lt, '_%s%g' % (clip, t) if clip else ''))
        img.save_jpg(fn, im, 91)
        print('[look] %s %.1f s' % (fn, time.time() - t0), flush=True)


if __name__ == '__main__':
    cmd, args = sys.argv[1] if len(sys.argv) > 1 else 'look', sys.argv[2:]
    if cmd == 'look':
        look(args[0], args[1:] or ['fp', 'side'], int(os.environ.get('ARMS_SS', '1')))
    elif cmd in ('draft', 'final'):
        build(2 if cmd == 'final' else 1, args or KEYS)
        check() if not args else None
    elif cmd == 'show':
        show(args[0], args[1:] or ['fp', 'art'])
    elif cmd == 'check':
        sys.exit(0 if check() else 1)
