"""Keeps the scene file of the orchard small: coarser numbers where nobody can see it, before the common exporter writes them.

Steps chosen so that the error stays below what a texel shows: positions of the big static meshes 2-4 mm, light map
positions 1/8 texel, picture positions 1/3 texel, shades 1/40, leaf cards carry no tangents (their second picture is a mask).
"""
import json
import math
import struct
import zlib
import numpy as np
from ff import bake, mat, sfa

LEAF = ('leaf', 'glow')


def _q(a, step):
    return np.round(np.asarray(a, np.float64) / step) * step


def shades(lay, steps=40):
    """tint (stored as square root), moss amount, wind and normals of every part"""
    for p in lay.parts:
        leaf = mat.REG[p['mat']]['sh'] in LEAF
        t = np.clip(p['tint'], 0, 1).astype(np.float64)
        if not mat.REG[p['mat']]['gear']:
            k = 22 if leaf else steps
            t[:, :3] = _q(np.sqrt(t[:, :3]), 1 / k) ** 2
        t[:, 3] = _q(t[:, 3], 1 / 10)
        if not mat.REG[p['mat']].get('top'):             # no moss layer: the fourth value is never read
            t[:, 3] = 0
        p['tint'] = t.astype(np.float32)
        p['wind'] = _q(p['wind'], 1 / 12).astype(np.float32)
        n = p['nrm'].astype(np.float64)
        c = 12.0 if leaf else 40.0 if p['mat'] in ('plaster', 'tile', 'carve') else 24.0
        if p['lm'] not in bake.PLANES:
            n = _q(n, 1 / c)
        L = np.linalg.norm(n, axis=1, keepdims=True)
        p['nrm'] = np.where(L > .2, n / np.maximum(L, 1e-6), p['nrm']).astype(np.float32)


class Tight(sfa.Writer):
    """Rounds the integers of position and picture streams, so that their low bytes hold little noise, and starts a new
    deflate block with every byte plane (a tenth smaller, same format)"""
    pos, uv, luv = 8, 8, 8

    def __init__(self):
        super().__init__()
        self.cuts = []

    def add(self, arr, typ, filt=1):
        a = np.asarray(arr)
        if a.ndim == 2 and len(a):
            d = a.shape[1]
            r = self.pos if (typ, d) == ('u16', 3) else self.luv if (typ, d) == ('u16', 2) else self.uv if (typ, d) == ('i16', 2) else 1
            if r > 1:
                a = np.clip(np.round(a.astype(np.float64) / r) * r, *((0, 65535) if typ == 'u16' else (-32767, 32767)))
        s = super().add(a, typ, filt)
        k = np.dtype(sfa.TYPES[typ]).itemsize
        self.cuts += [s['o'] + j * s['n'] for j in range(s['d'] * k + 1)] if s['f'] else [s['o']]
        return s

    def save(self, path, doc):
        js = json.dumps(doc, separators=(',', ':'), ensure_ascii=True).encode('ascii')
        js += b' ' * ((-(len(js) + 4)) % 4)
        blob = b''.join(self.parts)
        cuts = sorted(set(c for c in self.cuts if 0 < c < len(blob))) + [len(blob)]
        best = None
        for strategy in (zlib.Z_DEFAULT_STRATEGY, zlib.Z_FILTERED):
            for least in (500, 1000, 2000):
                c = zlib.compressobj(9, zlib.DEFLATED, -15, 9, strategy)
                z = [c.compress(struct.pack('<I', len(js)) + js), c.flush(zlib.Z_BLOCK)]
                a = last = 0
                for b in cuts:
                    z.append(c.compress(blob[a:b]))
                    a = b
                    if b - last >= least:
                        z.append(c.flush(zlib.Z_BLOCK))
                        last = b
                z.append(c.flush())
                z = b''.join(z)
                if best is None or len(z) < len(best):
                    best = z
        assert zlib.decompress(best, -15)[-len(blob):] == blob
        with open(path, 'wb') as f:
            f.write(b'SFA1' + struct.pack('<I', 4 + len(js) + len(blob)) + best)
        return 8 + len(best)


def tubes(lay, area, scale=.75, want=lambda p: p['obj'].get('tube')):
    """Light map places for trunks and limbs: every tube becomes one upright strip inside the chart of the object `area`.
    (The common layout cuts a tube into several narrow charts and loses most of its room to their borders.)"""
    q = [p for p in lay.parts if p['obj'].name == area][0]
    lay.parts.remove(q)
    lo, hi = np.floor(q['luv'].min(0) * lay.size) + 1, np.ceil(q['luv'].max(0) * lay.size) - 1
    W, H = (hi - lo).astype(int)
    T = []
    for p in lay.parts:
        if not want(p):
            continue
        _, inv = bake.weld(p['pos'])
        lab = np.repeat(bake._loose(inv.reshape(-1, 3)), 3)
        p['luv'], p['lm'] = np.zeros((len(p['pos']), 2)), 'auto'
        f = p['pos'].reshape(-1, 3, 3)
        ar = .5 * np.linalg.norm(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), axis=1)
        for k in range(lab.max() + 1):
            m = lab == k
            uv = p['uv'][m]
            L = max(np.ptp(uv[:, 1]) * 1.1, .05)         # the bark picture is 1.1 m high
            T.append((p, m, uv.min(0), np.maximum(np.ptp(uv, axis=0), 1e-6), ar[m[::3]].sum() / L, L))
    s = lay.tpm * scale
    while True:
        R = sorted(((max(4, int(round(L * s))), max(4, int(round(c * s))), i) for i, (_, _, _, _, c, L) in enumerate(T)), reverse=True)
        at, x, y, row, ok = {}, 0, 0, 0, True
        for h, w, i in R:
            if x + w + 2 > W:
                x, y, row = 0, y + row + 2, 0
            if y + h > H:
                ok = False
                break
            at[i] = (x, y, w, h)
            x, row = x + w + 2, max(row, h)
        if ok:
            break
        s *= .94
    for i, (x, y, w, h) in at.items():
        p, m, u0, du, _, _ = T[i]
        t = (p['uv'][m] - u0) / du
        p['luv'][m] = (lo + [x + .5, y + .5] + t * [w - 1, h - 1]) / lay.size
    bake.log('%d tubes at %.1f texels/m in %d x %d' % (len(T), s, W, H))


_tan = bake.tangents


def install():
    """Use the tight writer and coarse tangents for the export of this process"""
    def tan(pos, nrm, uv):
        t = _tan(pos, nrm, uv)
        v = _q(t[:, :3], 1 / 8)
        L = np.linalg.norm(v, axis=1, keepdims=True)
        t[:, :3] = np.where(L > .2, v / np.maximum(L, 1e-6), t[:, :3])
        if uv[:, 0].min() >= -.001 and uv[:, 0].max() <= 1.001 and len(uv) > 3000 and np.ptp(uv[:, 1]) <= 1.002:
            t[:] = (1, 0, 0, 1)
        return t
    bake.tangents = tan
    sfa.Writer = Tight
    put = sfa.add_mesh

    def add_mesh(w, m, tri, pos, nrm, tan=None, uv=None, luv=None, col=None, extra=None, **k):
        leaf = mat.REG.get(k.get('name', ''), {}).get('sh') == 'leaf'
        w.pos, w.uv, w.luv = 24, 16 if leaf else 32, 1 if leaf else 32
        pos = np.asarray(pos, float)
        a = [nrm, tan, uv, luv, col, extra]
        size = np.ptp(pos, axis=0).max()
        if size > 3:                                     # one grid for the whole court, so that no cracks open between the meshes
            G = .008 if leaf else .005
            pos = np.round(pos / G) * G
            lo, ext = pos.min(0), 65535 * G / 2 ** int(math.floor(math.log2(65535 * G / (np.ptp(pos, axis=0).max()))))
            pos = np.concatenate([pos, [lo, lo + ext]])  # two loose points fix the scale; loose points are not written
            a = [None if q is None else np.concatenate([q, q[:1], q[:1]]) for q in map(lambda q: None if q is None else np.asarray(q), a)]
            w.pos = 1
        return put(w, m, tri, pos, *a[:5], extra=a[5], **k)
    sfa.add_mesh = add_mesh


def weigh(path):
    """Compressed bytes per kind of stream and per material of a finished file"""
    doc, blob = sfa.load(path)
    kinds, mats = {}, {}
    meshes = doc['meshes'] + [m for d in doc['dyn'] for m in d['meshes']]
    for m in meshes:
        for k in ('p', 'nr', 'tn', 'uv', 'lu', 'c', 'e', 'i'):
            if k in m:
                s = m[k]
                raw = blob[s['o']:s['o'] + s['n'] * s['d'] * np.dtype(sfa.TYPES[s['t']]).itemsize]
                z = len(zlib.compress(raw, 9))
                kinds[k] = kinds.get(k, 0) + z
                nm = doc['mats'][m['mat']]['name']
                a = mats.setdefault(nm, [0, 0, 0])
                a[0] += z
                if k == 'i':
                    a[1] += m['ni'] // 3
                    a[2] += m['nv']
    print('streams KB:', {k: round(v / 1024) for k, v in kinds.items()})
    for k, (z, t, v) in sorted(mats.items(), key=lambda q: -q[1][0]):
        print('  %-10s %4d KB %6d tris %6d verts  %.1f B/vert %.1f B/tri' % (k, z // 1024, t, v, z / max(v, 1), z / max(t, 1)))
