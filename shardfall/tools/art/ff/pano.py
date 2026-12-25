"""Far scenery: eroded terrain and the sky panorama picture."""
import math, os
import numpy as np
import bpy
from . import geo, img, mat, rend


def heightfield(n=512, seed=0, ridge=0.75, octaves=8, cells=4, warp=0.35):
    """Mountain heights 0..1 on an n x n tileable grid: domain-warped ridged noise."""
    def warp_(a, dx, dy):
        from scipy.ndimage import map_coordinates
        y, x = np.mgrid[0:n, 0:n].astype(np.float32)
        return map_coordinates(a, [y + dy * n, x + dx * n], order=1, mode='wrap')
    out, amp, tot, w = np.zeros((n, n), np.float32), 1.0, 0.0, 1.0
    c = cells
    for o in range(octaves):
        if c > n // 2:
            break
        a = img.noise(n, c, seed * 31 + o, 1)
        r = (1 - np.abs(a) * 1.4).clip(0, 1) ** 2 * ridge + (a * 0.5 + 0.5) * (1 - ridge)
        out += amp * r * w
        w = np.clip(r * 1.6, 0, 1) if o else np.clip(out * 1.3, 0, 1)
        tot += amp
        amp *= 0.5
        c *= 2
    out /= tot
    if warp:
        out = warp_(out, img.noise(n, cells, seed + 501, 3) * warp / cells, img.noise(n, cells, seed + 502, 3) * warp / cells)
    return (out - out.min()) / (out.max() - out.min())


def erode(h, steps=60, rain=1.0, talus=0.012):
    """Cheap erosion: water routed downhill carves valleys, slopes steeper than talus slide. h in 0..1."""
    h = h.astype(np.float32).copy()
    n = h.shape[0]
    sh = [(0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)]
    dist = np.array([1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414], np.float32)
    for s in range(steps):
        nb = np.stack([np.roll(h, d, (0, 1)) for d in sh])
        dr = (h[None] - nb) / dist[:, None, None]
        k = dr.argmax(0)
        mx = np.maximum(dr.max(0), 0)
        # accumulate flow with a few relaxation passes along steepest descent
        if s % 6 == 0:
            flow = np.ones_like(h)
            order = np.argsort(-h, axis=None)
            tgt = np.empty(n * n, np.int64)
            yy, xx = np.mgrid[0:n, 0:n]
            dy, dx = np.array([-a for a, _ in sh])[k], np.array([-b for _, b in sh])[k]
            tgt = (((yy + dy) % n) * n + (xx + dx) % n).ravel()
            f = flow.ravel()
            ok = mx.ravel() > 0
            # process in height bands: good enough and vectorised
            for band in np.array_split(order, 160):
                b = band[ok[band]]
                np.add.at(f, tgt[b], f[b])
            flow = f.reshape(n, n)
        h -= np.minimum(0.0016 * rain * np.sqrt(flow) * mx * 8, mx * 0.45)
        ex = np.maximum(mx - talus, 0) * 0.35
        h -= ex
        t = np.zeros_like(h)
        for i, d in enumerate(sh):
            t += np.where(np.roll(k, (-d[0], -d[1]), (0, 1)) == i, np.roll(ex, (-d[0], -d[1]), (0, 1)), 0)
        h += t
    return h


def terrain(name, h, size, height, center, material, step=1, m=40.0, base=0.0, smooth=True, clear=None):
    """Mesh from a heightfield. size = metres across, center = (x, y of the zero level, z).
    clear = (radius, depth, slope) keeps the ground below the court: under -depth within radius, rising at most by slope outside."""
    a = h[::step, ::step]
    n = a.shape[0]
    x = (np.arange(n) / (n - 1) - 0.5) * size
    X, Z = np.meshgrid(x, x)
    Y = a * height + center[1] - base
    if clear:
        d = np.hypot(X + center[0], Z + center[2])
        lim = -clear[1] + np.maximum(d - clear[0], 0) * clear[2]
        Y = np.minimum(Y, lim)
    v = np.stack([X + center[0], Y, Z + center[2]], -1).reshape(-1, 3)
    i = np.arange(n * n).reshape(n, n)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(q.size)
    me.loops.foreach_set('vertex_index', q.ravel().astype(np.int32))
    me.polygons.add(len(q))
    me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(q), 4, np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.full(len(q), smooth))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.append(material)
    l = me.uv_layers.new(name='UV')
    l.data.foreach_set('uv', (v[q.ravel()][:, [0, 2]] * [1, -1] / m).astype(np.float32).ravel())
    geo.settint(o, (1, 1, 1, 1))
    geo.tag(o, kind='skip')
    return o


def panorama(path, el0=-10, el1=60, w=4096, spp=64, eye=(0, 1.62, 0), exposure=1.0, hide=(), q=86, crop_rows=None):
    """Render the 360 degree picture used by the game's sky. Objects in hide do not appear. Returns the 'sky' entry for bake.export."""
    sc = bpy.context.scene
    old = sc.camera
    hid = [(o, o.hide_render) for o in hide]
    for o in hide:
        o.hide_render = True
    cam = rend.camera(eye, (eye[0], eye[1], eye[2] + 1))
    c = cam.data
    c.type = 'PANO'
    t = c if hasattr(c, 'panorama_type') else c.cycles
    t.panorama_type = 'EQUIRECTANGULAR'
    t.latitude_min, t.latitude_max = math.radians(el0), math.radians(el1)
    t.longitude_min, t.longitude_max = -math.pi, math.pi
    h = int(round(w * (el1 - el0) / 360 / 8)) * 8
    f = rend.frame(w, h, spp)
    out = img.display(f['rgb'], exposure)
    n = img.save_jpg(os.path.join(mat.OUT, path), out, q, 0 if q > 90 else 2)
    print('[pano] %s %dx%d %.0f KB' % (path, w, h, n / 1024), flush=True)
    bpy.data.objects.remove(cam)
    sc.camera = old
    for o, v in hid:
        o.hide_render = v
    return {'img': path, 'el0': el0, 'el1': el1, 'yaw': 0}, f
