"""Unique textures for characters, weapons and hero props: transfer a detailed model onto a light one.

    t = hilo.maps(low, highs, size=1024, cage=0.012)   -> dict(albedo, normal, rough, metal, ao, em)
    hilo.save('sub/core/ibis', t)                       -> ibis_a.jpg, ibis_n.jpg (AO is multiplied into the albedo a little)

low needs a clean UV map 'UV' without overlaps (see unwrap()). Its tangents must be exported with hilo.tangents(low),
which are the same MikkTSpace tangents the bake uses.
"""
import os, time
import numpy as np
import bpy
from . import bake, geo, img, mat, rend


def unwrap(o, size=1024, pad=4, seams_angle=60):
    """Automatic UV layout for unique textures (xatlas), written to 'UV'."""
    import xatlas
    me = o.data
    geo.edit(o, lambda bm: __import__('bmesh').ops.triangulate(bm, faces=bm.faces[:]))
    me = o.data
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    at = xatlas.Atlas()
    at.add_mesh(co.reshape(-1, 3), vi.reshape(-1, 3).astype(np.uint32))
    c, p = xatlas.ChartOptions(), xatlas.PackOptions()
    c.max_iterations = 4
    c.normal_deviation_weight = 1.5
    p.resolution, p.padding, p.bilinear = size, pad, True
    at.generate(c, p)
    vm, ix, uv = at.get_mesh(0)
    l = me.uv_layers.get('UV') or me.uv_layers.new(name='UV')
    s = np.array([at.width, at.height], float) / max(at.width, at.height)
    l.data.foreach_set('uv', (uv * s)[ix.ravel()].astype(np.float32).ravel())
    return at.utilization


def tangents(o):
    """(tangent xyz, sign) per triangle corner in the corner order of bake._faces for a triangulated single object"""
    me = o.data
    me.calc_tangents(uvmap='UV')
    n = len(me.loops)
    t, s = np.empty(n * 3, np.float32), np.empty(n, np.float32)
    me.loops.foreach_get('tangent', t)
    me.loops.foreach_get('bitangent_sign', s)
    mw = np.array(o.matrix_world)[:3, :3]
    t = t.reshape(-1, 3) @ mw.T
    t = np.stack([t[:, 0], t[:, 2], -t[:, 1]], 1)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    me.calc_loop_triangles()
    li = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('loops', li)
    return np.concatenate([t, s[:, None]], 1)[li]


def _emit(ms, socket):
    """Rewire Principled materials so that they glow with one of their inputs; returns an undo list."""
    undo = []
    for m in ms:
        nt = m.node_tree
        bs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']
        out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
        old = out.inputs[0].links[0].from_socket if out.inputs[0].links else None
        e = nt.nodes.new('ShaderNodeEmission')
        if bs:
            i = bs[0].inputs[socket]
            if i.links:
                nt.links.new(i.links[0].from_socket, e.inputs[0])
            else:
                v = i.default_value
                e.inputs[0].default_value = tuple(v)[:3] + (1,) if hasattr(v, '__len__') else (v, v, v, 1)
            if socket == 'Emission Color':
                e.inputs[1].default_value = bs[0].inputs['Emission Strength'].default_value
        nt.links.new(e.outputs[0], out.inputs[0])
        undo.append((nt, out, old, e))
    return undo


def maps(low, highs, size=1024, cage=0.012, ray=0.0, spp=16, ao_spp=64, ao_dist=0.12, want=('albedo', 'normal', 'rough', 'metal', 'ao', 'em'), ss=1):
    """Returns arrays with row 0 = top, already padded between charts. highs may contain low itself (self-bake)."""
    t0 = time.time()
    sc = bpy.context.scene
    S = size * ss
    im = bpy.data.images.new('hilo', S, S, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    lm = bpy.data.materials.new('hilo_low')
    lm.use_nodes = True
    nt = lm.node_tree
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = im
    nt.nodes.active = t
    old = [s.material for s in low.material_slots]
    low_as_high = low in highs
    if low_as_high:
        src = geo.copy(low, 'hilo_src')
        highs = [src if h is low else h for h in highs]
    low.data.materials.clear()
    low.data.materials.append(lm)
    low.data.polygons.foreach_set('material_index', np.zeros(len(low.data.polygons), np.int32))
    hid = {o: o.hide_render for o in bpy.data.objects}
    for o in bpy.data.objects:
        o.hide_render = o not in highs and o is not low
    ms = {s.material for h in highs for s in h.material_slots if s.material}
    b = sc.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin, b.use_clear = True, cage, ray, 0, False
    res = {}

    def run(typ, n, **k):
        im.pixels.foreach_set(np.full(S * S * 4, -9, np.float32))
        im.update()
        sc.cycles.samples = n
        sc.cycles.use_adaptive_sampling = False
        sc.render.use_persistent_data = False
        bpy.context.view_layer.update()
        bpy.ops.object.select_all(action='DESELECT')
        for h in highs:
            h.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type=typ, use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=ray, margin=0, use_clear=False, **k)
        a = bake._read(im)
        return a[..., :3], a[..., 3] > -8

    def fin(a, ok):
        a = bake.fill(np.where(ok[..., None], a, 0).astype(np.float32), ok)
        return img.resize(a, size) if ss > 1 else a
    if 'normal' in want:
        a, ok = run('NORMAL', max(4, spp // 2), normal_space='TANGENT')
        n = fin(a, ok) * 2 - 1
        res['normal'] = (n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)).astype(np.float32)
        res['mask'] = ok
    for key, sock in (('albedo', 'Base Color'), ('rough', 'Roughness'), ('metal', 'Metallic'), ('em', 'Emission Color')):
        if key not in want:
            continue
        undo = _emit(ms, sock)
        a, ok = run('EMIT', spp)
        for n_, out, o_, e in undo:
            if o_:
                n_.links.new(o_, out.inputs[0])
            n_.nodes.remove(e)
        a = fin(a, ok)
        res[key] = a if key in ('albedo', 'em') else a[..., 0]
    if 'ao' in want:
        w = sc.world
        rend.world_color((1, 1, 1), 1)
        sc.world.light_settings.distance = ao_dist
        a, ok = run('AO', ao_spp)
        res['ao'] = np.clip(fin(a, ok)[..., 0], 0, 1)
        sc.world = w
    for o, v in hid.items():
        try:
            o.hide_render = v
        except ReferenceError:
            pass
    if low_as_high:
        geo.remove(src)
    low.data.materials.clear()
    for m in old:
        low.data.materials.append(m)
    bpy.data.images.remove(im)
    sc.cycles.use_adaptive_sampling = True
    print('[hilo] %s %d px: %.1f s' % (low.name, size, time.time() - t0), flush=True)
    return res


def save(base, t, qa=86, qn=88, ao=0.7):
    """Write <base>_a.jpg / _n.jpg. AO darkens the albedo by the given share (the rest of the occlusion is a vertex value)."""
    al = t['albedo'] * img.mix(1.0, t['ao'], ao)[..., None] if 'ao' in t else t['albedo']
    n = img.save_set(os.path.join(mat.OUT, base), al, t['normal'], t['rough'], qa, qn)
    print('[hilo] %s %.0f KB' % (base, n / 1024), flush=True)
    return n
