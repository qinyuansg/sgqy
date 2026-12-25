"""Foliage: modelled twigs, blossoms and leaves are photographed into a picture atlas, trees are built from bent cards."""
import math, os
import numpy as np
import bpy
from . import geo, img, mat, rend


def atlas(base, clusters, cols, rows, size=1024, spp=48, pad=0.04, ao=0.55, qa=84, dirt=None):
    """clusters = list of (objects, half width, (centre x, y)) modelled around the origin and seen from +z, one per atlas cell
    (row by row from the top left). Writes <base>_a.jpg (colour) and <base>_n.jpg (R mask, G thickness, B roughness).
    Returns a list of cells (u0, v0, u1, v1), v up."""
    sc = bpy.context.scene
    w0, ft = sc.world, sc.render.film_transparent
    cw, ch = size // cols, size // rows
    A, M, T = np.zeros((size, size, 3), np.float32), np.zeros((size, size), np.float32), np.ones((size, size), np.float32)
    lights = [o for o in bpy.data.objects if o.type == 'LIGHT']
    vis = {o: o.hide_render for o in bpy.data.objects}
    for o in bpy.data.objects:
        o.hide_render = True
    rend.world_color((1, 1, 1), 1.0)
    sc.render.film_transparent = True
    cells = []
    for i, (objs, half, cen) in enumerate(clusters):
        for o in objs:
            o.hide_render = False
        cam = rend.camera((cen[0], cen[1], 10), (cen[0], cen[1], 0), ortho=2 * half * (1 + pad) * max(1, ch / cw) if ch >= cw else 2 * half * (1 + pad))
        f = rend.frame(cw * 2, ch * 2, spp, denoise=True)
        al = f['albedo']
        a = f['alpha'][..., None]
        col = np.where(a > 0.02, al / np.maximum(a, 0.02), 0)
        sh = np.where(a > 0.02, img.lum(f['rgb'])[..., None] / np.maximum(img.lum(al)[..., None], 1e-3), 1)
        col = col * img.mix(1.0, np.clip(sh, 0, 1.15), ao)
        r, c = i // cols, i % cols
        s = np.s_[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        A[s] = img.resize((col * a).astype(np.float32), (ch, cw)) / np.maximum(img.resize(a[..., 0].astype(np.float32), (ch, cw))[..., None], 0.05)
        M[s] = img.resize(a[..., 0].astype(np.float32), (ch, cw))
        T[s] = img.resize(np.clip(sh[..., 0], 0, 1).astype(np.float32), (ch, cw))
        cells.append((c / cols, 1 - (r + 1) / rows, (c + 1) / cols, 1 - r / rows))
        for o in objs:
            o.hide_render = True
        bpy.data.objects.remove(cam)
    from .bake import fill
    ok = M > 0.35
    A = fill(A, ok)
    T = fill(T[..., None], ok)[..., 0]
    out = os.path.join(mat.OUT, base)
    n = img.save_jpg(out + '_a.jpg', img.to_srgb(A), qa, 2)
    # keep thin parts visible in the distance: widen the mask slightly
    n += img.save_jpg(out + '_n.jpg', np.stack([np.clip(img.smooth(0.12, 0.88, M), 0, 1), T, np.full_like(M, 0.6)], -1), 82, 0)
    for o, v in vis.items():
        try:
            o.hide_render = v
        except ReferenceError:
            pass
    sc.world, sc.render.film_transparent = w0, ft
    print('[cards] %s %d cells %.0f KB' % (base, len(cells), n / 1024), flush=True)
    return cells


def card(cell, w, h, bend=0.15, nx=2, ny=2, anchor=(0.5, 0.0)):
    """One bent card standing on its anchor (fraction of width, height), facing +z, as (verts, faces, uv) lists."""
    u0, v0, u1, v1 = cell
    V, F, U = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            a, b = i / nx, j / ny
            x, y = (a - anchor[0]) * w, (b - anchor[1]) * h
            V.append((x, y, -bend * w * (4 * (a - 0.5) ** 2) - bend * h * 0.6 * b * b))
    for j in range(ny):
        for i in range(nx):
            q = [j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i]
            F.append(q)
            U += [(u0 + (u1 - u0) * (k % (nx + 1)) / nx, v0 + (v1 - v0) * (k // (nx + 1)) / ny) for k in q]
    return np.array(V, float), F, U


def place(name, items, material, puff=None, **tags):
    """Many cards in one mesh. items = list of dict(cell, w, h, pos, dir (where the card's top points), face (normal direction), bend, tint).
    puff = (centre, amount): bend normals away from a crown centre so the tree is lit as a volume."""
    P, F, U, C, W, k = [], [], [], [], [], 0
    for it in items:
        v, f, u = card(it['cell'], it['w'], it['h'], it.get('bend', 0.15), it.get('nx', 2), it.get('ny', 2), it.get('anchor', (0.5, 0.0)))
        up = np.asarray(it.get('dir', (0, 1, 0)), float)
        up /= np.linalg.norm(up)
        fc = np.asarray(it.get('face', (0, 0, 1)), float)
        r = np.cross(up, fc)
        r /= max(np.linalg.norm(r), 1e-6)
        fc = np.cross(r, up)
        P.append(np.asarray(it['pos'], float) + v[:, :1] * r + v[:, 1:2] * up + v[:, 2:] * fc)
        F += [[q + k for q in x] for x in f]
        U += u
        t = it.get('tint', (1, 1, 1))
        C += [t] * (4 * len(f))
        W += [it.get('w0', 0.4) + 0.6 * (v[q][1] / max(it['h'], 1e-6)) for x in f for q in x]
        k += len(v)
    P = np.concatenate(P)
    o = geo.mesh(name, P, F, material, uv=U, smooth=180, lm=tags.pop('lm', 'point'), **tags)
    geo.settint(o, lambda p, n: np.concatenate([np.array(C, np.float32), np.zeros((len(C), 1), np.float32)], 1))
    geo.wind(o, np.clip(np.array(W, np.float32), 0, 1))
    if puff:
        c, a = np.asarray(puff[0], float), puff[1]
        d = P - c
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        me = o.data
        n = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('normal', n)
        n = n.reshape(-1, 3)
        d = np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1)
        n = np.where((n * d).sum(1, keepdims=True) < 0, -n, n) * (1 - a) + d * a
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        me.normals_split_custom_set_from_vertices(n.tolist())
    return o
