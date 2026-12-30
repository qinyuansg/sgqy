"""From Blender objects to a finished scene file: light map atlas, light baking, probes, packing.

    lay = bake.Layout(objs, size=1024)                     # chart layout of everything light mapped
    res = bake.light(lay, sun=(dir, col), spp=64, grid=..) # Cycles: light map, sun mask, probes
    bake.export('court', objs, lay, res, env=..., ...)     # writes sub/<id>/scene.bin, lm.jpg, sun.jpg

Light is measured on invisible white copies of the surfaces floating 1.5 mm above them, so every material keeps its real
colour for the bounced light. Units: see CONTRACT section 5 and 6.
"""
import json, math, os, time
import numpy as np
import bpy
from . import geo, img, mat, rend, sfa

GAME = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def log(*a):
    print('[bake]', *a, flush=True)


# ------------------------------------------------------------------ mesh -> arrays

def _faces(o, dg):
    """Triangle corner arrays of an object in game coordinates: list of dict(mat, pos, nrm, uv, tint, wind) per material"""
    ev = o.evaluated_get(dg)
    me = ev.to_mesh()
    try:
        me.calc_loop_triangles()
        nt = len(me.loop_triangles)
        if not nt:
            return []
        li = np.empty(nt * 3, np.int32)
        me.loop_triangles.foreach_get('loops', li)
        mi = np.empty(nt, np.int32)
        me.loop_triangles.foreach_get('material_index', mi)
        nl = len(me.loops)
        vi = np.empty(nl, np.int32)
        me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        mw = np.array(o.matrix_world)
        p = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
        nr = np.empty(nl * 3, np.float32)
        me.corner_normals.foreach_get('vector', nr)
        nr = nr.reshape(-1, 3) @ np.linalg.inv(mw[:3, :3])
        nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
        uv = np.zeros(nl * 2, np.float32)
        if 'UV' in me.uv_layers:
            me.uv_layers['UV'].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)

        def attr(name, prop, d, default):
            a = me.attributes.get(name)
            if a is None:
                return np.tile(np.asarray(default, np.float32), (nl, 1))
            v = np.empty(len(a.data) * d, np.float32)
            a.data.foreach_get(prop, v)
            v = v.reshape(-1, d)
            return v if a.domain == 'CORNER' else v[vi]
        tint = attr('tint', 'color', 4, (1, 1, 1, 0))
        wnd = attr('wind', 'value', 1, (0,))[:, 0]
        if mw[:3, :3].shape and np.linalg.det(mw[:3, :3]) < 0:
            li = li.reshape(-1, 3)[:, ::-1].ravel()
        pg = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)[vi]
        ng = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)
        out = []
        for k in np.unique(mi):
            s = li.reshape(-1, 3)[mi == k].ravel()
            a, b, c = pg[s[0::3]], pg[s[1::3]], pg[s[2::3]]
            keep = np.repeat(np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10, 3)
            s = s[keep]
            if not len(s):
                continue
            m = o.material_slots[k].material if k < len(o.material_slots) else None
            out.append({'obj': o, 'mat': m.name.split('.')[0] if m else None, 'pos': pg[s].astype(np.float32), 'nrm': ng[s].astype(np.float32),
                        'uv': uv[s].astype(np.float64), 'tint': tint[s], 'wind': wnd[s]})
        return out
    finally:
        ev.to_mesh_clear()


def tangents(pos, nrm, uv):
    """Per-corner tangents (xyz, sign) averaged over corners that share position, normal and uv."""
    p, w = pos.reshape(-1, 3, 3).astype(np.float64), uv.reshape(-1, 3, 2)
    e1, e2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    d1, d2 = w[:, 1] - w[:, 0], w[:, 2] - w[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    r = np.where(np.abs(det) > 1e-12, 1 / np.where(np.abs(det) > 1e-12, det, 1), 0)[:, None]
    T = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r
    B = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) * r
    T, B = np.repeat(T, 3, 0), np.repeat(B, 3, 0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12)
    B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-12)
    side = np.sign(np.repeat(det, 3)) >= 0
    key = np.concatenate([np.round(pos * 5000), np.round(nrm * 200), np.round(uv * 4000), side[:, None]], 1).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    n = inv.max() + 1
    Ts, Bs = np.zeros((n, 3)), np.zeros((n, 3))
    np.add.at(Ts, inv, T)
    np.add.at(Bs, inv, B)
    T, B = Ts[inv], Bs[inv]
    T = T - nrm * (T * nrm).sum(1, keepdims=True)
    L = np.linalg.norm(T, axis=1, keepdims=True)
    alt = np.cross(nrm, np.where(np.abs(nrm[:, :1]) < 0.8, [[1.0, 0, 0]], [[0, 1.0, 0]]))
    T = np.where(L > 1e-6, T / np.maximum(L, 1e-9), alt / np.maximum(np.linalg.norm(alt, axis=1, keepdims=True), 1e-9))
    s = np.where((np.cross(nrm, T) * B).sum(1) < 0, -1.0, 1.0)
    return np.concatenate([T, s[:, None]], 1).astype(np.float32)


def weld(pos, nrm=None, tol=1e-4):
    k = np.round(pos / tol).astype(np.int64)
    if nrm is not None:
        k = np.concatenate([k, np.round(nrm * 50).astype(np.int64)], 1)
    _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    return first, inv.ravel()


def kind(o):
    return o.get('kind', 'static')


# ------------------------------------------------------------------ light map layout

PLANES = {'top': (0, 2, 1, 1), 'bottom': (0, 2, 1, -1), '+x': (2, 1, 0, 1), '-x': (2, 1, 0, -1), '+z': (0, 1, 2, 1), '-z': (0, 1, 2, -1)}


class Layout:
    """Assigns a light map position to every corner of every static object."""

    def __init__(self, objs, size=1024, pad=3, density=None, sun_mult=2, max_tpm=48):
        """size = atlas size in light map texels. density = texels per metre (None = as high as fits, at most max_tpm)."""
        import xatlas
        t0 = time.time()
        dg = bpy.context.evaluated_depsgraph_get()
        self.size, self.sun_mult = size, sun_mult
        self.parts = []
        for o in objs:
            if o.type != 'MESH' or kind(o) in ('skip', 'occluder'):
                continue
            for p in _faces(o, dg):
                p['lm'] = o.get('lm', 'auto') if kind(o) == 'static' else 'none'
                p['s'] = float(o.get('lms', 1.0))
                p['g'] = o.get('lmg', '') or p['lm']
                p['kind'], p['fl'] = kind(o), int(o.get('fl', 2))
                p['luv'] = None
                self.parts.append(p)
        planar, auto, points = {}, [], []
        for p in self.parts:
            if p['lm'] in PLANES:
                planar.setdefault((p['lm'], p['g'], p['s']), []).append(p)
            elif p['lm'] == 'auto':
                auto.append(p)
            elif p['lm'] == 'point':
                points.append(p)
        meshes, rects = [], []
        for (mode, g, s), ps in planar.items():
            a, b, c, _ = PLANES[mode]
            lo = np.min([p['pos'][:, [a, b]].min(0) for p in ps], 0)
            hi = np.max([p['pos'][:, [a, b]].max(0) for p in ps], 0)
            rects.append((ps, a, b, lo, hi, s))
        npt = 0
        for p in points:
            _, inv = weld(p['pos'])
            lab = _loose(inv.reshape(-1, 3))
            p['part'] = lab
            npt += lab.max() + 1
        area = sum(np.prod(hi - lo) * s * s for _, _, _, lo, hi, s in rects)
        amesh = []
        by = {}
        for p in auto:
            by.setdefault(p['obj'].name, []).append(p)
        for ps in by.values():
            pos = np.concatenate([p['pos'] for p in ps])
            nrm = np.concatenate([p['nrm'] for p in ps])
            first, inv = weld(pos, nrm)
            tri = inv.reshape(-1, 3)
            amesh.append((ps, pos[first] * ps[0]['s'], tri, nrm[first]))
            q = pos.reshape(-1, 3, 3) * ps[0]['s']
            area += 0.5 * np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1).sum()
        PT = 3                                   # texels per leaf card block side
        pcols = int(math.ceil(math.sqrt(max(npt, 1)))) if npt else 0
        tpm = density or min(max_tpm, math.sqrt(size * size * 0.80 / max(area, 1e-6)))
        for it in range(14):
            at = xatlas.Atlas()
            for ps, a, b, lo, hi, s in rects:
                w, h = (hi - lo) * s
                at.add_mesh(np.array([[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], np.float32), np.array([[0, 1, 2], [0, 2, 3]], np.uint32))
            if npt:
                w = pcols * PT / tpm
                h = math.ceil(npt / pcols) * PT / tpm
                at.add_mesh(np.array([[0, 0, 0], [w, 0, 0], [w, h, 0], [0, h, 0]], np.float32), np.array([[0, 1, 2], [0, 2, 3]], np.uint32))
            for ps, v, tri, n in amesh:
                at.add_mesh(v.astype(np.float32), tri.astype(np.uint32), n.astype(np.float32))
            co, pk = xatlas.ChartOptions(), xatlas.PackOptions()
            co.max_iterations = 1
            co.normal_seam_weight = 2.0
            co.normal_deviation_weight = 2.0
            pk.resolution, pk.texels_per_unit, pk.padding = size, tpm, pad
            pk.bilinear, pk.rotate_charts, pk.rotate_charts_to_axis = True, True, True
            pk.max_chart_size = size
            at.generate(co, pk)
            if at.atlas_count == 1 and at.width <= size and at.height <= size:
                break
            tpm *= 0.93
        else:
            raise RuntimeError('light map layout does not fit')
        self.tpm = tpm
        W = np.array([at.width, at.height], float) / size
        k = 0
        for ps, a, b, lo, hi, s in rects:
            vm, ix, uv = at.get_mesh(k)
            k += 1
            q = np.zeros((4, 2))
            q[vm] = uv * W
            ex, ey = q[1] - q[0], q[3] - q[0]
            for p in ps:
                t = (p['pos'][:, [a, b]] - lo) / np.maximum(hi - lo, 1e-9)
                p['luv'] = q[0] + t[:, :1] * ex + t[:, 1:] * ey
        self.cards = None
        if npt:
            vm, ix, uv = at.get_mesh(k)
            k += 1
            q = np.zeros((4, 2))
            q[vm] = uv * W
            ex, ey = (q[1] - q[0]) / pcols, (q[3] - q[0]) / math.ceil(npt / pcols)
            cen, nor, own = [], [], []
            for pi, p in enumerate(points):
                n = p['part'].max() + 1
                cnt = np.bincount(p['part'], minlength=n) * 3
                pt = np.repeat(p['part'], 3)
                c = np.stack([np.bincount(pt, p['pos'][:, i], n) for i in range(3)], 1) / cnt[:, None]
                m = np.stack([np.bincount(pt, p['nrm'][:, i], n) for i in range(3)], 1)
                cen.append(c)
                nor.append(m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6))
                own += [(pi, i) for i in range(n)]
            cen, nor = np.concatenate(cen), np.concatenate(nor)
            order = np.argsort(_morton(cen))
            slot = np.empty(npt, int)
            slot[order] = np.arange(npt)
            org = q[0] + (slot % pcols)[:, None] * ex + (slot // pcols)[:, None] * ey
            self.cards = (cen, nor, org, ex, ey)
            j = 0
            for p in points:
                n = p['part'].max() + 1
                p['luv'] = (org[j:j + n] + 0.5 * ex + 0.5 * ey)[np.repeat(p['part'], 3)]
                j += n
        for ps, v, tri, n in amesh:
            vm, ix, uv = at.get_mesh(k)
            k += 1
            luv = (uv * W)[ix.ravel()]
            j = 0
            for p in ps:
                p['luv'] = luv[j:j + len(p['pos'])]
                j += len(p['pos'])
        log('layout: %d parts, %d tris, %.1f texels/m, %d leaf cards, use %.0f %%, %.1f s' % (
            len(self.parts), sum(len(p['pos']) // 3 for p in self.parts), tpm, npt, 100 * at.utilization if np.isscalar(at.utilization) else 100 * at.get_utilization(0), time.time() - t0))


def _loose(tri):
    """label of the connected part each triangle belongs to"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = tri.max() + 1
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    _, l = np.unique(lab[tri[:, 0]], return_inverse=True)
    return l.ravel()


def _morton(p):
    q = ((p - p.min(0)) / max((p.max(0) - p.min(0)).max(), 1e-6) * 1023).astype(np.int64)
    out = np.zeros(len(p), np.int64)
    for b in range(10):
        for a in range(3):
            out |= ((q[:, a] >> b) & 1) << (3 * b + a)
    return out


# ------------------------------------------------------------------ baking

def _target(name, pos, luv, image, nrm=None, lift=0.0015):
    """Invisible white measuring surface"""
    me = bpy.data.meshes.new(name)
    n = len(pos)
    p = pos + (nrm * lift if nrm is not None else 0)
    v = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).astype(np.float32)
    me.vertices.add(n)
    me.vertices.foreach_set('co', v.ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    me.polygons.add(n // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(n // 3, 3, np.int32))
    me.update(calc_edges=True)
    l = me.uv_layers.new(name='LM')
    l.data.foreach_set('uv', luv.astype(np.float32).ravel())
    if nrm is not None:
        me.polygons.foreach_set('use_smooth', np.ones(n // 3, bool))
        me.normals_split_custom_set(np.stack([nrm[:, 0], -nrm[:, 2], nrm[:, 1]], 1).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for a in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + a, False)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, df = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeBsdfDiffuse')
    df.inputs[0].default_value = (1, 1, 1, 1)
    df.name = 'df'
    nt.links.new(df.outputs[0], out.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = image
    t.name = 'target'
    nt.nodes.active = t
    me.materials.append(m)
    return o


def _image(name, w, h):
    im = bpy.data.images.new(name, w, h, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    return im


def _read(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)[::-1]          # row 0 = top


def _bake(objs, images, kind_, passes, spp):
    sc = bpy.context.scene
    for im in images:
        im.pixels.foreach_set(np.full(im.size[0] * im.size[1] * 4, -1, np.float32))
        im.update()
    sc.cycles.samples = spp
    sc.cycles.use_adaptive_sampling = False
    sc.render.use_persistent_data = False           # a kept render session would ignore the new targets
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    t = time.time()
    if kind_ == 'DIFFUSE':
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=0, use_clear=False)
    else:
        bpy.ops.object.bake(type=kind_, margin=0, use_clear=False)
    sc.cycles.use_adaptive_sampling = True
    sc.render.use_persistent_data = True
    out = [_read(im) for im in images]
    log('%s %s %d spp: %.1f s, mean %s' % (kind_, '+'.join(sorted(passes)) if passes else '', spp, time.time() - t,
                                           ' / '.join('%.3f' % (a[a[..., 3] > -0.5][:, :3].mean() if (a[..., 3] > -0.5).any() else -1) for a in out)))
    if any(not (a[..., 3] > -0.5).any() for a in out):
        raise RuntimeError('a bake wrote nothing')
    return out


def fill(a, ok):
    """Fill unknown texels: nearest value close to a chart, smooth far away (keeps JPEG small)."""
    from scipy.ndimage import distance_transform_edt
    d, (iy, ix) = distance_transform_edt(~ok, return_indices=True)
    near = a[iy, ix]
    lv = [(np.where(ok[..., None], a, 0).astype(np.float32), ok.astype(np.float32))]
    while min(lv[-1][1].shape) > 1:
        c, w = lv[-1]
        h2, w2 = c.shape[0] // 2, c.shape[1] // 2
        w4 = w[:h2 * 2, :w2 * 2].reshape(h2, 2, w2, 2)
        c4 = (c[:h2 * 2, :w2 * 2] * w[:h2 * 2, :w2 * 2, None]).reshape(h2, 2, w2, 2, -1)
        s = w4.sum((1, 3))
        lv.append((c4.sum((1, 3)) / np.maximum(s, 1e-6)[..., None], (s > 0).astype(np.float32)))
    c = lv[-1][0]
    for cc, w in lv[-2::-1]:
        up = np.repeat(np.repeat(c, 2, 0), 2, 1)
        up = np.pad(up, ((0, max(0, cc.shape[0] - up.shape[0])), (0, max(0, cc.shape[1] - up.shape[1])), (0, 0)), 'edge')[:cc.shape[0], :cc.shape[1]]
        c = np.where(w[..., None] > 0, cc, up)
    return np.where((d < 5)[..., None], near, c)


def inside(pts, solids, shrink=0.02):
    """Which points lie inside a blueprint solid"""
    r = np.zeros(len(pts), bool)
    for s in solids:
        if s.get('player') or s.get('soft'):
            continue
        if s['k'] == 'box':
            a, b = np.array(s['min']) + shrink, np.array(s['max']) - shrink
            r |= ((pts > a) & (pts < b)).all(1)
        else:
            r |= (np.hypot(pts[:, 0] - s['x'], pts[:, 2] - s['z']) < s['r'] - shrink) & (pts[:, 1] > s['y0'] + shrink) & (pts[:, 1] < s['y1'] - shrink)
    return r


def light(lay, sun=None, spp=64, sun_spp=16, grid=None, solids=(), denoise=True):
    """Bake. sun = (direction towards it, colour) or None; the lamp made by rend.sun() must be in the scene.
    grid = dict(o=[x, y, z], d=[dx, dy, dz], n=[nx, ny, nz]) of probes. Returns dict(L, S, probes, psun)."""
    t0 = time.time()
    sc = bpy.context.scene
    suns = [o for o in bpy.data.objects if o.type == 'LIGHT' and o.data.type == 'SUN']
    size = lay.size
    pos, nrm, luv = [], [], []
    for p in lay.parts:
        if p['luv'] is None or p['lm'] == 'point':
            continue
        q = p
        if p['lm'] in PLANES:                          # planar charts: measure only faces that look the right way
            a, b, c, s = PLANES[p['lm']]
            f = p['pos'].reshape(-1, 3, 3)
            n = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
            k = np.repeat(n[:, c] * s > 0.35, 3)
            q = {'pos': p['pos'][k], 'nrm': p['nrm'][k], 'luv': p['luv'][k]}
        pos.append(q['pos']); nrm.append(q['nrm']); luv.append(q['luv'])
    if lay.cards is not None:
        cen, nor, org, ex, ey = lay.cards
        up = nor * 0.35 + np.array([0, 1.0, 0])
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        a = np.cross(up, [1.0, 0, 0.01])
        a /= np.linalg.norm(a, axis=1, keepdims=True)
        b = np.cross(up, a)
        h = 0.05
        c = [cen - a * h - b * h, cen + a * h - b * h, cen + a * h + b * h, cen - a * h + b * h]
        t = [org, org + ex, org + ex + ey, org + ey]
        fl = (np.cross(c[1] - c[0], c[2] - c[0]) * up).sum(1) < 0
        idx = np.where(fl[:, None], [[0, 2, 1, 0, 3, 2]], [[0, 1, 2, 0, 2, 3]])
        C, T = np.stack(c, 1), np.stack(t, 1)
        r = np.arange(len(cen))[:, None]
        pos.append(C[r, idx].reshape(-1, 3)); luv.append(T[r, idx].reshape(-1, 2)); nrm.append(np.repeat(up, 6, 0))
    pos, nrm, luv = np.concatenate(pos), np.concatenate(nrm), np.concatenate(luv)
    imL = _image('LM', size, size)
    tgt = _target('LMTARGET', pos, luv, imL, nrm)
    objs, ims = [tgt], [imL]
    probes = None
    if grid:
        go, gd, n = np.array(grid['o'], float), np.array(grid['d'], float), grid['n']
        ix = np.stack(np.meshgrid(np.arange(n[0]), np.arange(n[1]), np.arange(n[2]), indexing='ij'), -1).reshape(-1, 3)
        P = go + ix * gd
        bad = inside(P, solids, -0.06) | (P[:, 1] < 0.02)
        side = int(math.ceil(math.sqrt(len(P) * 6)))
        K = 3
        w = side * K
        F = [((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
             ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]
        pp, pn, pu = [], [], []
        for f, (nn, a, b) in enumerate(F):
            nn, a, b = np.array(nn, float), np.array(a, float), np.array(b, float)
            c = P + nn * 0.01
            h = 0.03
            q = np.stack([c - a * h - b * h, c + a * h - b * h, c + a * h + b * h, c - a * h + b * h], 1)
            s = np.arange(len(P)) * 6 + f
            g = np.stack([s % side, s // side], 1).astype(float)
            t = np.stack([g, g + [1, 0], g + [1, 1], g + [0, 1]], 1) / side
            e = [0, 1, 2, 0, 2, 3]
            pp.append(q[:, e].reshape(-1, 3)); pu.append(t[:, e].reshape(-1, 2)); pn.append(np.tile(nn, (len(P) * 6, 1)))
        imP = _image('PR', w, w)
        prb = _target('PRTARGET', np.concatenate(pp), np.concatenate(pu), imP, np.concatenate(pn), 0)
        objs.append(prb)
        ims.append(imP)
    r = _bake(objs, ims, 'DIFFUSE', {'INDIRECT'}, spp)
    for s in suns:
        s.hide_render = True
    r2 = _bake(objs, ims, 'DIFFUSE', {'DIRECT'}, spp)
    for s in suns:
        s.hide_render = False
    ok = r2[0][..., 3] > -0.5
    free = np.ones_like(ok)
    L = np.maximum(r[0][..., :3], 0) + np.maximum(r2[0][..., :3], 0)
    PL = np.maximum(r[1][..., :3], 0) + np.maximum(r2[1][..., :3], 0) if grid else None
    # texels buried in a solid (floor under a column) must not darken their neighbours
    if solids:
        ps = _bake([tgt], [imL], 'POSITION', None, 1)[0]
        ns = _bake([tgt], [imL], 'NORMAL', None, 1)[0]
        q = np.stack([ps[..., 0], ps[..., 2], -ps[..., 1]], -1).reshape(-1, 3)
        k = ns[..., :3].reshape(-1, 3) * 2 - 1
        k = np.stack([k[:, 0], k[:, 2], -k[:, 1]], 1)
        free = ~inside(q + k * 0.03, solids).reshape(size, size)
        ok &= free
    L = fill(L, ok)
    if denoise:
        L = np.maximum(rend.denoise_map(L), 0)
        L = fill(L, ok)
    out = {'L': L, 'ok': ok, 'S': None, 'probes': None, 'psun': None}
    if sun:
        m = size * lay.sun_mult
        imS = _image('SM', m, m)
        d = rend.G(sun[0]).normalized()
        others = [o for o in bpy.data.objects if o.type == 'LIGHT' and o not in suns]
        for o in others:
            o.hide_render = True
        w = sc.world
        sc.world = None
        for o, im in zip(objs, [imS] + ims[1:]):
            nt = o.data.materials[0].node_tree
            nt.nodes['target'].image = im
            nv = nt.nodes.new('ShaderNodeCombineXYZ')
            for i in range(3):
                nv.inputs[i].default_value = d[i]
            nt.links.new(nv.outputs[0], nt.nodes['df'].inputs['Normal'])
        r3 = _bake(objs, [imS] + ims[1:], 'DIFFUSE', {'DIRECT'}, sun_spp)
        # Cycles dims a surface that is lit from far beside its true normal, although it was told to look at the sun: measure
        # once more with nothing in the way, the share is what remains of that
        away = [o for o in bpy.data.objects if o.type == 'MESH' and o not in objs and not o.hide_render]
        for o in away:
            o.hide_render = True
        r4 = _bake(objs, [imS] + ims[1:], 'DIFFUSE', {'DIRECT'}, 4)
        for o in away:
            o.hide_render = False
        r3 = [np.concatenate([a[..., :3] / np.maximum(b[..., :3].max(-1, keepdims=True), 0.02 * max(sun[1])) * max(sun[1]), a[..., 3:]], -1) for a, b in zip(r3, r4)]
        sc.world = w
        for o in others:
            o.hide_render = False
        k = max(sun[1])
        sm = r3[0][..., :3].max(-1) / k
        oks = r3[0][..., 3] > -0.5
        sm = fill(np.clip(sm, 0, 1)[..., None], oks & np.repeat(np.repeat(free, lay.sun_mult, 0), lay.sun_mult, 1))[..., 0]
        out['S'] = sm
        if grid:
            out['psun'] = np.clip(r3[1][..., :3].max(-1) / k, 0, 1)
    if grid:
        def cells(a):
            c = a[::-1].reshape(side, K, side, K, -1).mean((1, 3)).reshape(side * side, -1)
            return c[:len(P) * 6].reshape(len(P), 6, -1)
        pc = cells(PL)
        ps = cells(out['psun'][..., None])[:, :, 0].max(1) if sun else np.zeros(len(P))
        if bad.any() and not bad.all():
            from scipy.spatial import cKDTree
            _, j = cKDTree(P[~bad] * [1, 1.6, 1]).query(P[bad] * [1, 1.6, 1])
            pc[bad], ps[bad] = pc[~bad][j], ps[~bad][j]
        out['probes'], out['psun'] = pc, ps
        out['grid'] = {'o': [float(x) for x in go], 'd': [float(x) for x in gd], 'n': [int(x) for x in n]}
    for o in objs:
        geo.remove(o)
    log('light done in %.1f s' % (time.time() - t0))
    return out


def preview(lay, res, sun=None):
    """Replace the scene's static look by the baked result (self-lit copies), to compare with the real render.
    Returns the created objects; the originals are hidden from rendering."""
    im = _image('PV', lay.size, lay.size)
    a = np.concatenate([res['L'], np.ones(res['L'].shape[:2] + (1,), np.float32)], -1)[::-1]
    im.pixels.foreach_set(np.ascontiguousarray(a, np.float32).ravel())
    im.update()
    ims = None
    if res['S'] is not None:
        m = res['S'].shape[0]
        ims = _image('PVS', m, m)
        a = np.repeat(res['S'][::-1, :, None], 4, 2)
        ims.pixels.foreach_set(np.ascontiguousarray(a, np.float32).ravel())
        ims.update()
    out = []
    for i, p in enumerate(lay.parts):
        if p['luv'] is None:
            continue
        o = _target('PV%d' % i, p['pos'], p['luv'], im, p['nrm'], 0)
        o.visible_camera = True
        l = o.data.uv_layers.new(name='UV')
        l.data.foreach_set('uv', p['uv'].astype(np.float32).ravel())
        nt = o.data.materials[0].node_tree
        N, K = nt.nodes.new, nt.links.new
        t = nt.nodes['target']
        u = N('ShaderNodeUVMap'); u.uv_map = 'LM'; K(u.outputs[0], t.inputs[0])
        c = t.outputs[0]
        if ims and sun:
            ts = N('ShaderNodeTexImage'); ts.image = ims; K(u.outputs[0], ts.inputs[0])
            g = N('ShaderNodeNewGeometry'); d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'
            d.inputs[1].default_value = rend.G(sun[0]).normalized(); K(g.outputs['Normal'], d.inputs[0])
            mm = N('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.use_clamp = True; K(d.outputs['Value'], mm.inputs[0]); K(ts.outputs[0], mm.inputs[1])
            sc_ = N('ShaderNodeVectorMath'); sc_.operation = 'SCALE'; sc_.inputs[0].default_value = sun[1]; K(mm.outputs[0], sc_.inputs['Scale'])
            ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; K(c, ad.inputs[0]); K(sc_.outputs[0], ad.inputs[1]); c = ad.outputs[0]
        r = mat.REG[p['mat']]
        if r['a']:
            ta = N('ShaderNodeTexImage'); ta.image = mat._img(r['a'], False); uu = N('ShaderNodeUVMap'); uu.uv_map = 'UV'; K(uu.outputs[0], ta.inputs[0])
            ml = N('ShaderNodeVectorMath'); ml.operation = 'MULTIPLY'; K(c, ml.inputs[0]); K(ta.outputs[0], ml.inputs[1]); c = ml.outputs[0]
        ml = N('ShaderNodeVectorMath'); ml.operation = 'MULTIPLY'; K(c, ml.inputs[0]); ml.inputs[1].default_value = r['tint']; c = ml.outputs[0]
        e = N('ShaderNodeEmission'); K(c, e.inputs[0])
        K(e.outputs[0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0].inputs[0])
        out.append(o)
        p['obj'].hide_render = True
    return out


# ------------------------------------------------------------------ writing

def save_maps(res, base, qa=84, qs=80):
    """lm.jpg and sun.jpg under base; returns (lm dict, sun dict) for the scene document (paths relative to mat.OUT)"""
    L = res['L']
    rng = float(np.percentile(L[res['ok']].max(-1), 99.7)) if res['ok'].any() else 1.0
    n1 = img.save_jpg(os.path.join(mat.OUT, base, 'lm.jpg'), np.power(np.clip(L / rng, 0, 1), 1 / 2.2), qa, 0)
    lm = {'img': base + '/lm.jpg', 'range': round(rng, 4)}
    su, n2 = None, 0
    if res['S'] is not None:
        n2 = img.save_jpg(os.path.join(mat.OUT, base, 'sun.jpg'), res['S'], qs, 0)
        su = {'img': base + '/sun.jpg'}
    log('lm.jpg %.0f KB (range %.2f), sun.jpg %.0f KB' % (n1 / 1024, rng, n2 / 1024))
    return lm, su


def add_parts(w, parts, mats, name='', pivot=(0, 0, 0), cells=1):
    """Pack triangle parts into meshes, grouped by material, flags and floor cell. mats = list the material indices refer to."""
    groups = {}
    for p in parts:
        if p['mat'] is None:
            raise RuntimeError('object %s has no material' % p['obj'].name)
        if p['mat'] not in mats:
            mats.append(p['mat'])
        groups.setdefault((p['mat'], p['fl'], p['luv'] is not None), []).append(p)
    out = []
    for (m, fl, has), ps in sorted(groups.items(), key=lambda k: (k[0][0], k[0][1])):
        g = mat.REG[m]['gear']
        c = {k: np.concatenate([p[k] for p in ps]) for k in ('pos', 'nrm', 'uv', 'tint', 'wind')}
        luv = np.concatenate([p['luv'] for p in ps]) if has else None
        nt = len(c['pos']) // 3
        cell = np.zeros(nt, int)
        if cells > 1 and nt > 2500:
            q = c['pos'].reshape(-1, 3, 3).mean(1)
            cell = np.clip(((q[:, 0] + 14) / 28 * cells).astype(int), 0, cells - 1) * cells + np.clip(((q[:, 2] + 16) / 32 * cells).astype(int), 0, cells - 1)
        for k in np.unique(cell):
            s = np.repeat(cell == k, 3)
            col = c['tint'][s].copy()
            if not g:
                col[:, :3] = np.sqrt(np.clip(col[:, :3], 0, 1))
            n = s.sum()
            out += sfa.add_mesh(w, mats.index(m), np.arange(n).reshape(-1, 3), c['pos'][s] - pivot, c['nrm'][s], tangents(c['pos'][s], c['nrm'][s], c['uv'][s]),
                                c['uv'][s], None if luv is None else luv[s], np.clip(col, 0, 1), extra=c['wind'][s] if c['wind'][s].any() else None, name=name + m, flags=fl)
    return out


def tex_doc(mats):
    """(tex list, material dicts with texture indices) for a document"""
    tex, md = [], []

    def ti(f):
        if f is None:
            return -1
        if f not in tex:
            tex.append(f)
        return tex.index(f)
    for m in mats:
        g = dict(mat.REG[m])
        g['a'], g['n'] = ti(g['a']), ti(g['n'])
        if g.get('top'):
            t = dict(g['top'])
            t['a'], t['n'] = ti(t['a']), ti(t['n'])
            g['top'] = t
        md.append(g)
    return tex, md


def export(id, lay, res, env, base=None, macro=None, sky=None, lights=(), glows=(), pivots=None, emit=(), water=(), cells=2, name='scene.bin', extra=None):
    """Write the scene document. env, lights, glows, emit, water, sky, macro: as in CONTRACT section 5. pivots = {dyn id: [x, y, z]}
    or {dyn id: {'pivot': [x, y, z], 'kind': 'lantern', 'mass': kg, 'len': metres from the pivot to the centre of mass, 'r': radius}}."""
    base = base or 'sub/' + id
    w = sfa.Writer()
    mats = []
    meshes = add_parts(w, [p for p in lay.parts if p['kind'] == 'static'], mats, cells=cells)
    dyn = []
    for k in sorted({p['kind'][4:] for p in lay.parts if p['kind'].startswith('dyn:')}):
        pv = (pivots or {}).get(k, [0, 0, 0])
        info = dict(pv) if isinstance(pv, dict) else {'pivot': pv}
        pv = np.asarray(info['pivot'], float)
        info['pivot'] = [round(float(x), 4) for x in pv]
        dyn.append(dict(info, id=k, meshes=add_parts(w, [p for p in lay.parts if p['kind'] == 'dyn:' + k], mats, pivot=pv)))
    tex, md = tex_doc(mats)
    lm, su = save_maps(res, base)
    doc = {'v': 1, 'kind': 'scene', 'id': id, 'tex': tex, 'mats': md, 'meshes': meshes, 'lm': lm, 'env': env, 'lights': list(lights), 'glows': list(glows),
           'dyn': dyn, 'emit': list(emit), 'water': list(water)}
    if su:
        doc['sun'] = su
    if macro:
        doc['macro'] = macro
    if sky:
        doc['sky'] = sky
    if res['probes'] is not None:
        pr = res['probes']
        rng = float(np.percentile(pr, 99.8)) or 1.0
        doc['probes'] = dict(res['grid'], range=round(rng, 4),
                             c=w.add((np.sqrt(np.clip(pr / rng, 0, 1)) * 255 + 0.5).astype(np.uint8).reshape(len(pr), 18), 'u8'),
                             s=w.add((np.clip(res['psun'], 0, 1) * 255 + 0.5).astype(np.uint8).reshape(-1, 1), 'u8'))
    if extra:
        doc.update(extra)
    path = os.path.join(mat.OUT, base, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    w.save(path, doc)
    tri = sum(m['ni'] // 3 for m in meshes) + sum(m['ni'] // 3 for d in dyn for m in d['meshes'])
    d = os.path.join(mat.OUT, base)
    log('%s: %d KB, %d meshes, %d tris; folder %.2f MB' % (name, os.path.getsize(path) // 1024, len(meshes) + sum(len(d['meshes']) for d in dyn), tri,
                                                          sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d)) / 1048576))
    return doc


def blueprint(id):
    """Court blueprint (solids, water, dyn, sounds, spawns, perches) in game coordinates"""
    return json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'levels', id + '.json')))
