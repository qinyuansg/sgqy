"""Does what the player sees match what the player bumps into?"""
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from . import bake


def solids(objs, bp, tol=0.06, top=2.6, limit=12):
    """Report visible geometry sticking out of the blueprint solids and solids without visible surface.
    Skips cloth ('soft'), leaf cards (lm 'point'), and objects tagged free=1 (small debris, grass)."""
    dg = bpy.context.evaluated_depsgraph_get()
    sol = [s for s in bp['solids'] if not s.get('player') and not s.get('soft')]
    H = bp['half']
    bad = []
    V, F, k = [], [], 0
    for o in objs:
        if o.type != 'MESH' or o.get('kind', 'static') != 'static':
            continue
        for p in bake._faces(o, dg):
            V.append(p['pos'])
            F.append(np.arange(len(p['pos'])).reshape(-1, 3) + k)
            k += len(p['pos'])
            if o.get('free') or o.get('lm') == 'point':
                continue
            q = p['pos'].reshape(-1, 3, 3)
            q = np.concatenate([p['pos'], q.mean(1), (q[:, 0] + q[:, 1]) / 2, (q[:, 1] + q[:, 2]) / 2])
            m = (np.abs(q[:, 0]) < H[0]) & (np.abs(q[:, 2]) < H[1]) & (q[:, 1] < top) & (q[:, 1] > 0.12)
            q = q[m]
            if not len(q):
                continue
            d = np.full(len(q), 9.0)
            for s in sol:
                if s['k'] == 'box':
                    e = np.maximum(np.maximum(np.array(s['min']) - q, q - np.array(s['max'])), 0)
                    d = np.minimum(d, np.linalg.norm(e, axis=1))
                else:
                    r = np.maximum(np.hypot(q[:, 0] - s['x'], q[:, 2] - s['z']) - s['r'], 0)
                    y = np.maximum(np.maximum(s['y0'] - q[:, 1], q[:, 1] - s['y1']), 0)
                    d = np.minimum(d, np.hypot(r, y))
            i = d.argmax()
            if d[i] > tol:
                bad.append((float(d[i]), o.name, q[i].round(2).tolist(), int((d > tol).sum())))
    bad.sort(reverse=True)
    print('[check] %d objects stick out of the collision by more than %.0f cm' % (len(bad), tol * 100))
    for b in bad[:limit]:
        print('   %.2f m  %s at %s (%d points)' % b)
    V, F = np.concatenate(V), np.concatenate(F)
    t = BVHTree.FromPolygons(V.tolist(), F.tolist())
    miss = []
    for n, s in enumerate(sol):
        probes = []                                   # (surface point, direction towards the solid)
        if s['k'] == 'box':
            a, b = np.array(s['min'], float), np.array(s['max'], float)
            c, e = (a + b) / 2, b - a
            for ax in range(3):
                o1, o2 = [i for i in range(3) if i != ax]
                for sg in (-1, 1):
                    if ax == 1 and sg < 0:
                        continue
                    for u in (-0.4, 0, 0.4):
                        for v in (-0.4, 0, 0.4):
                            q, d = c.copy(), np.zeros(3)
                            q[ax] += sg * e[ax] / 2
                            q[o1] += u * e[o1]
                            q[o2] += v * e[o2]
                            d[ax] = -sg
                            probes.append((q, d))
        else:
            a, b = np.array([s['x'] - s['r'], s['y0'], s['z'] - s['r']]), np.array([s['x'] + s['r'], s['y1'], s['z'] + s['r']])
            for t_ in np.linspace(0, 2 * np.pi, 12, endpoint=False):
                d = np.array([-np.sin(t_), 0, -np.cos(t_)])
                for v in (0.1, 0.5, 0.9):
                    probes.append((np.array([s['x'], s['y0'] + v * (s['y1'] - s['y0']), s['z']]) - d * s['r'], d))
                probes.append((np.array([s['x'], s['y1'], s['z']]) - d * s['r'] * 0.5, np.array([0, -1.0, 0])))
        tot = hit = 0
        for q, d in probes:
            if q[1] > top or q[1] < 0.05 or abs(q[0]) > H[0] or abs(q[2]) > H[1]:
                continue
            st = q - d * 0.25
            if bake.inside(st[None], sol, 0.0)[0]:
                continue
            tot += 1
            hit += t.ray_cast(st.tolist(), d.tolist(), 0.25 + 0.15)[0] is not None
        if tot and hit / tot < 0.7:
            miss.append((hit / tot, n, s.get('role', '?'), a.round(2).tolist(), b.round(2).tolist()))
    miss.sort()
    print('[check] %d solids are (partly) invisible' % len(miss))
    for b in miss[:limit]:
        print('   %.0f %% visible: solid %d %s %s - %s' % (b[0] * 100, *b[1:]))
    return bad, miss
