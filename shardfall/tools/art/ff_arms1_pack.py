"""Small meshes for arms.bin: the stream layout of ff.sfa.add_mesh, with vertex data rounded to what the eye can see and triangles
walked in strips, so that neighbouring numbers differ little and the file packs well."""
import numpy as np
from ff import sfa


def walk(tri, nv):
    """Order of the triangles so that each one shares its corners with those just before it"""
    n = len(tri)
    own = [[] for _ in range(nv)]
    for t, q in enumerate(tri.tolist()):
        for v in q:
            own[v].append(t)
    T = tri.tolist()
    done = np.zeros(n, bool)
    out, cache = [], []
    nxt = 0
    while len(out) < n:
        best, bs = -1, -1.0
        for age, v in enumerate(reversed(cache)):
            for t in own[v]:
                if not done[t]:
                    s = 0.0
                    for w in T[t]:
                        if w in cache:
                            s += 1.0 - 0.02 * (len(cache) - 1 - cache.index(w))
                    s -= 0.004 * sum(len([k for k in own[w] if not done[k]]) for w in T[t])           # finish corners that few triangles still need
                    if s > bs:
                        best, bs = t, s
            if best >= 0 and age > 5:
                break
        if best < 0:
            while done[nxt]:
                nxt += 1
            best = nxt
        done[best] = True
        q = T[best]
        # start with the corners already known, newest last in the list stays close
        k = max(range(3), key=lambda i: (q[i] in cache, q[(i + 1) % 3] in cache))
        q = q[k:] + q[:k]
        out.append(q)
        for v in q:
            if v in cache:
                cache.remove(v)
            cache.append(v)
        del cache[:-14]
    return np.array(out)


def add_mesh(w, mat, pos, nrm, tan, uv, col, name='', step=0.00012, tex=8192):
    """Corner data (three per triangle) -> mesh descriptor. step = rounding of positions (m), tex = steps of the picture coordinate per picture"""
    lo, hi = pos.min(0), pos.max(0)
    ext = float(max((hi - lo).max(), 1e-6))
    k = 2 ** int(np.clip(np.ceil(np.log2(ext / step)), 5, 15))
    qp = np.round((pos - lo) / ext * k).astype(np.int64)
    qn = sfa.oct_encode(nrm).astype(np.int64)
    qt = np.clip(np.round(sfa.oct_encode(tan[:, :3]) / 4.0), -31, 31).astype(np.int64)
    sg = (tan[:, 3] < 0).astype(np.int64)
    u = np.array(uv, float)
    u[:, 1] = 1 - u[:, 1]
    uo = np.floor((u.min(0) + u.max(0)) / 2)
    us = float(max(np.abs(u - uo).max(), 1e-6))
    ku = 2 ** int(np.clip(np.ceil(np.log2(us * tex)), 5, 14))
    qu = np.round((u - uo) / us * ku).astype(np.int64)
    qc = np.clip(np.round(np.asarray(col) * 255), 0, 255).astype(np.int64)
    qc[:, 0] = np.minimum(np.round(qc[:, 0] / 8.0) * 8, 255)
    A = np.concatenate([qp, qn, qt, sg[:, None], qu, qc], 1)
    U, inv = np.unique(A, axis=0, return_inverse=True)
    tri = inv.ravel().reshape(-1, 3)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    # start from a spatially sorted list so that separate pieces follow each other in space
    c = U[tri][:, :, :3].mean(1)
    tri = tri[np.lexsort((c[:, 0] // max(k // 8, 1), c[:, 1] // max(k // 8, 1), c[:, 2] // max(k // 8, 1)))]
    tri = walk(tri, len(U))
    order = {}
    for v in tri.ravel().tolist():
        order.setdefault(v, len(order))
    tri = np.array([order[v] for v in tri.ravel().tolist()]).reshape(-1, 3)
    U = U[np.array(list(order))]
    assert len(U) < 65536
    f = lambda a, s: np.clip(np.round(a * (65535.0 / s)), 0, 65535).astype(np.uint16)
    P = f(U[:, :3], k)
    d = {'mat': mat, 'nv': int(len(U)), 'ni': int(tri.size), 'fl': 0, 'q': [float(x) for x in lo] + [ext / 65535.0], 'us': us, 'uo': [float(uo[0]), float(uo[1])]}
    pp = lo + P * (ext / 65535.0)
    d['bb'] = [round(float(x), 4) for x in list(pp.min(0)) + list(pp.max(0))]
    if name:
        d['name'] = name
    d['p'] = w.add(P, 'u16')
    d['nr'] = w.add(U[:, 3:5].astype(np.int8), 'i8')
    d['tn'] = w.add(np.concatenate([U[:, 5:7] * 4, U[:, 7:8]], 1).astype(np.int8), 'i8')
    d['uv'] = w.add(np.clip(np.round(U[:, 8:10] / ku * 32767), -32767, 32767).astype(np.int16), 'i16')
    d['c'] = w.add(U[:, 10:14].astype(np.uint8), 'u8')
    d['i'] = w.add(tri.reshape(-1).astype(np.uint16), 'u16')
    return d
